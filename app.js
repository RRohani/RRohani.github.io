// ===== EDIT THESE: buttons (label + points; negative = decreases score) =====
// bars: [1] = bar 1 only, [2] = bar 2 only, [1, 2] = both bars
const BUTTONS = [
  {label: "brush teeth, make bed, LLLT",          points:   2, bars: [1]},
  {label: "30 mins exercise",           points:   5, bars: [1]},
  {label: "sun protection",             points:   1, bars: [1]},
  {label: "30 mins deep research, exploration or operation work",         points:   3, bars: [2]},
  {label: "15 mins general admin work",          points:   1, bars: [2]},
  {label: "350 cals under 2,500",       points:   5, bars: [1]},
  {label: "brush teeth, hair serum, skin serum",  points:   2, bars: [1]},
  {label: "350 cals over 2,500",        points:  -5, bars: [1]},
  {label: "food after 8",    note: "(outside social setting)", points:  -5, bars: [1, 2]},
  {label: "food after 9",    note: "(outside social setting)", points: -10, bars: [1, 2]},
  {label: "food after 9.30", note: "(outside social setting)", points: -15, bars: [1, 2]},
  {label: "youtube video",   note: "(before 7 pm)",            points:  -5, bars: [1, 2]},
  {label: "youtube video",   note: "(after first or after 9 pm)",     points: -10, bars: [1, 2]},
  {label: "youtube video",   note: "(after second or after 9.30 pm)", points: -15, bars: [1, 2]},
  {label: "cigarette",       note: "(outside social setting)", points: -10, bars: [1]},
];
const MAX = 30;   // each bar tops out here
// ====================================================================================

const KEY = "dailyScore.v1";
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, "0");
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;

// state: { scores: {"YYYY-MM-DD": bar1}, scores2: {"YYYY-MM-DD": bar2}, undo: {date, stack:[[d1, d2]]} }
let state = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.scores) { s.scores2 = s.scores2 || {}; return s; } } catch (e) {}
  return { scores: {}, scores2: {}, undo: { date: dayKey(), stack: [] } };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

// Each day's score is written to history on every tap, so it is stored at day's end by
// construction. "Today" is simply the entry for the current date (0 if none) -> auto-reset at midnight.
let today = dayKey();
function rollover() {
  const k = dayKey();
  if (k !== today) { today = k; }
  if (state.undo.date !== today) state.undo = { date: today, stack: [] };
  render();
}
const score = () => state.scores[today] || 0;
const score2 = () => state.scores2[today] || 0;

function press(points, bars, src) {
  rollover();
  const d1 = bars.includes(1) ? Math.min(points, MAX - score()) : 0;    // bars stop at MAX
  const d2 = bars.includes(2) ? Math.min(points, MAX - score2()) : 0;
  state.scores[today] = score() + d1;
  state.scores2[today] = score2() + d2;
  state.undo.stack.push([d1, d2]);
  save(); render();
  fx(points, src);
}
function undo() {
  rollover();
  let p = state.undo.stack.pop();
  if (p === undefined) return;
  if (!Array.isArray(p)) p = [p, 0];
  state.scores[today] = score() - p[0];
  state.scores2[today] = score2() - p[1];
  save(); render();
}

// Re-zero sets both bars to 0 and is recorded on the undo stack, so "Undo last" restores it.
function rezero() {
  rollover();
  const s1 = score(), s2 = score2();
  if (!s1 && !s2) return;
  state.scores[today] = 0; state.scores2[today] = 0;
  state.undo.stack.push([-s1, -s2]);
  save(); render();
  if (!reduceMotion()) $("#bars").animate([{opacity:.2,transform:"scale(.9)"},{opacity:1,transform:"scale(1)"}], {duration: 350, easing:"ease-out"});
}

const PX = 4, NEG_CAP = 40, LABEL_ROOM = 8;   // px per point; bars draw down to -NEG_CAP
function render() {
  const v = [score(), score2()];
  const neg = Math.min(NEG_CAP, Math.max(LABEL_ROOM, -v[0], -v[1]));   // always leave room below zero for the numbers
  $("#bars").style.height = (MAX + neg) * PX + "px";
  $("#bars").style.setProperty("--zero", MAX * PX + "px");
  v.forEach((x, i) => {
    const fill = $("#fill" + (i + 1));
    const h = Math.min(Math.abs(x), x < 0 ? NEG_CAP : MAX) * PX;
    fill.style.height = h + "px";
    fill.style.top = x >= 0 ? (MAX * PX - h) + "px" : (MAX * PX) + "px";
    fill.className = "fill " + (x > 0 ? "pos" : x < 0 ? "neg" : "");
    $("#val" + (i + 1)).textContent = (x > 0 ? "+ " : x < 0 ? "- " : "") + Math.abs(x);
  });
  $("#date").textContent = new Date().toLocaleDateString(undefined, {weekday:"long", month:"long", day:"numeric"});
  $("#undo").disabled = !state.undo.stack.length;
  $("#rezero").disabled = !v[0] && !v[1];
  if ($("#tab-graph").classList.contains("active")) drawChart();
}


// ---- animations: direction (up/green vs down/red) and size (|points| up to 15) drive the effect
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function fxEl(css, parent = document.body) {
  const d = document.createElement("div");
  d.style.cssText = "position:fixed;pointer-events:none;z-index:20;" + css;
  parent.appendChild(d); return d;
}
// Celebration colours follow today's score (after the tap).
// Gains: green at 0 pts -> vibrant yellow near 60.  Losses: red at 0 pts -> dark purple near -60.
function fxPalette(pos, s) {
  const k = Math.min(1, Math.abs(s) / 60);
  if (pos) {
    const t = s > 0 ? k : 0;
    return { k: t, main: `hsl(${120 - 70*t} ${40 + 60*t}% ${38 + 14*t}%)`, alt: `hsl(${52 - 6*t} 100% ${52 + 12*t}%)` };
  }
  const u = s < 0 ? k : 0, hue = ((8 - 93*u) % 360 + 360) % 360;   // red -> magenta -> purple
  return { k: u, main: `hsl(${hue} ${65 - 5*u}% ${45 - 27*u}%)`, alt: `hsl(${hue} 70% ${Math.max(10, 30 - 20*u)}%)` };
}

function fx(points, src) {
  if (reduceMotion() || !points) return;
  const pos = points > 0, i = Math.min(1, Math.abs(points) / 15);
  const pal = fxPalette(pos, score() + score2()), col = pal.main;
  const dir = pos ? -1 : 1;                       // up for gains, down for losses
  const done = (a, el) => { a.onfinish = () => el.remove(); };

  // score number: bouncy pop for gains, shake for losses
  const sc = $("#bars");
  if (pos) sc.animate([{transform:"scale(1)"},{transform:`scale(${1.12 + .35*i})`},{transform:"scale(1)"}],
    {duration: 350 + 200*i, easing: "cubic-bezier(.2,1.6,.4,1)"});
  else { const a = 6 + 14*i;
    sc.animate([{transform:"translateX(0)"},{transform:`translateX(${-a}px)`},{transform:`translateX(${a}px)`},
      {transform:`translateX(${-a/2}px)`},{transform:"translateX(0)"}], {duration: 350 + 250*i, easing:"ease-out"}); }

  // pressed button squish
  if (src) src.animate([{transform:"scale(1)"},{transform:`scale(${pos ? 1.05 + .05*i : .93 - .04*i})`},{transform:"scale(1)"}], {duration: 260});

  // screen flash, stronger for bigger changes
  const fl = fxEl(`inset:0;background:${pos ? "#4f8a4b" : "#c2452d"};`);   // fixed green/red, covers the whole page
  done(fl.animate([{opacity: 0},{opacity: .08 + .27*i},{opacity: 0}], {duration: 450 + 300*i}), fl);

  // origin = the tapped button
  const r = src ? src.getBoundingClientRect() : {left: innerWidth/2, top: innerHeight/2, width: 0, height: 0};
  const cx = r.left + r.width/2, cy = r.top + r.height/2;

  // floating "+ 5" / "- 10" that rises or sinks; bigger = larger and travels further
  const t = fxEl(`left:${cx}px;top:${cy}px;font-weight:800;font-style:italic;color:${col};font-size:${20 + 26*i}px;text-shadow:0 0 2px rgba(59,42,30,.55),0 1px 0 #fffaf0,0 0 ${6 + 14*pal.k}px ${pal.alt};white-space:nowrap`);
  t.textContent = (pos ? "+ " : "- ") + Math.abs(points);
  const dist = 70 + 130*i;
  done(t.animate([
    {transform:"translate(-50%,-50%) scale(.6)", opacity: 0},
    {transform:`translate(-50%,calc(-50% + ${dir*dist*.3}px)) scale(1.15)`, opacity: 1, offset: .25},
    {transform:`translate(-50%,calc(-50% + ${dir*dist}px)) scale(1)`, opacity: 0}],
    {duration: 800 + 500*i, easing: "ease-out"}), t);

  // particles: sparks fly up and out for gains; heavy drops fall for losses
  const n = Math.round(3 + 24*i);
  for (let k = 0; k < n; k++) {
    const s = 5 + Math.random() * (4 + 6*i);
    const p = fxEl(`left:${cx}px;top:${cy}px;width:${s}px;height:${s}px;border-radius:${pos ? "50%" : "40% 40% 50% 50%"};background:${k % 3 === 0 ? pal.alt : col};box-shadow:0 0 ${3 + 10*pal.k}px ${pal.alt}`);
    const spread = (Math.random() - .5) * (pos ? 220 : 120) * (.5 + i);
    const fall = (60 + Math.random() * 120) * (.6 + i);
    done(p.animate([
      {transform:"translate(-50%,-50%) scale(1)", opacity: 1},
      {transform:`translate(calc(-50% + ${spread}px),calc(-50% + ${dir*fall}px)) scale(.3)`, opacity: 0}],
      {duration: 600 + Math.random()*500, easing: pos ? "cubic-bezier(.1,.7,.3,1)" : "cubic-bezier(.5,0,.9,.6)"}), p);
  }
  if (navigator.vibrate) navigator.vibrate(pos ? 10 + 30*i : [20 + 40*i, 30, 20 + 40*i]);
}

// ---- buttons
// positives in the left column, negatives in the right (each keeps its order from BUTTONS)
const cols = [0, 1].map(() => { const c = document.createElement("div"); c.className = "col"; $("#buttons").appendChild(c); return c; });
BUTTONS.forEach(b => {
  const el = document.createElement("button");
  el.className = "sc " + (b.points >= 0 ? "p" : "n");
  el.innerHTML = '<span class="lbl"></span><span class="note"></span><b></b>';
  el.querySelector(".lbl").textContent = b.label;
  el.querySelector(".note").textContent = b.note || "";
  el.querySelector("b").textContent = (b.points > 0 ? "+ " : "- ") + Math.abs(b.points) + " pts";
  el.onclick = () => press(b.points, b.bars, el);
  cols[b.points >= 0 ? 0 : 1].appendChild(el);
});
$("#undo").onclick = undo;
$("#rezero").onclick = rezero;

// ---- pages: "#graph" shows the graph page, anything else the main page
function route() {
  const g = location.hash === "#graph";
  $("#tab-today").classList.toggle("active", !g);
  $("#tab-graph").classList.toggle("active", g);
  document.body.classList.toggle("graph", g);
  window.scrollTo(0, 0);
  render();
}
addEventListener("hashchange", route);
$("#back").onclick = () => { location.hash = ""; };

// ---- chart
let range = 30;
document.querySelectorAll(".chip").forEach(c => c.onclick = () => {
  range = +c.dataset.range;
  document.querySelectorAll(".chip").forEach(x => x.classList.toggle("active", x === c));
  drawChart();
});
function series() {
  let rows = Object.keys(state.scores).sort().map(d => [d, state.scores[d] || 0, state.scores2[d] || 0]);
  if (!rows.some(r => r[0] === today)) rows.push([today, 0, 0]);
  if (range) rows = rows.slice(-range);
  return rows;
}
const BAR_COLORS = ["#d97757", "#4a7fb5"];
function drawChart() {
  const cv = $("#chart"), dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext("2d"); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  const rows = series(), v1 = rows.map(r => r[1]), v2 = rows.map(r => r[2]), all = v1.concat(v2);
  const L = 36, R = 12, T = 14, B = 26;
  let lo = Math.min(0, ...all), hi = Math.max(MAX, ...all);
  const pw = W - L - R, ph = H - T - B;
  const X = i => L + (rows.length === 1 ? pw / 2 : i * pw / (rows.length - 1));
  const Y = v => T + (hi - v) * ph / (hi - lo);
  g.font = "11px system-ui"; g.fillStyle = "#8f7a66"; g.strokeStyle = "#e6d5ba"; g.lineWidth = 1;
  const step = Math.max(1, Math.ceil((hi - lo) / 5));
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
    g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(W - R, Y(v)); g.stroke();
    g.textAlign = "right"; g.fillText(v, L - 6, Y(v) + 4);
  }
  g.strokeStyle = "#8f7a66"; g.beginPath(); g.moveTo(L, Y(0)); g.lineTo(W - R, Y(0)); g.stroke();
  g.setLineDash([4, 4]); g.beginPath(); g.moveTo(L, Y(MAX)); g.lineTo(W - R, Y(MAX)); g.stroke(); g.setLineDash([]);
  [v1, v2].forEach((vals, k) => {
    g.strokeStyle = BAR_COLORS[k]; g.lineWidth = 2.5; g.lineJoin = "round"; g.beginPath();
    vals.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke();
    g.fillStyle = BAR_COLORS[k]; vals.forEach((v, i) => { g.beginPath(); g.arc(X(i), Y(v), 3.5, 0, 7); g.fill(); });
  });
  g.fillStyle = "#8f7a66"; g.textAlign = "center";
  [0, rows.length - 1].forEach(i => { if (rows[i]) { g.textAlign = i ? "right" : "left"; g.fillText(rows[i][0].slice(5), X(i), H - 8); } });
  const st = (n, vals) => { const t = vals.reduce((a, b) => a + b, 0); return `${n}: total ${t} · avg ${(t / vals.length).toFixed(1)} · best ${Math.max(...vals)} · worst ${Math.min(...vals)}`; };
  $("#stats").innerHTML = `${rows.length} day(s)<br><span style="color:${BAR_COLORS[0]}">&#9679;</span> ${st("Bar 1", v1)}<br><span style="color:${BAR_COLORS[1]}">&#9679;</span> ${st("Bar 2", v2)}`;
}
addEventListener("resize", () => $("#tab-graph").classList.contains("active") && drawChart());

// ---- export / share
const csv = () => "date,bar1,bar2\n" + Object.keys(state.scores).sort().map(d => `${d},${state.scores[d]},${state.scores2[d] || 0}`).join("\n") + "\n";
const json = () => JSON.stringify(Object.fromEntries(Object.keys(state.scores).sort().map(d => [d, {bar1: state.scores[d], bar2: state.scores2[d] || 0}])), null, 2);
const msg = t => { $("#msg").textContent = t; };
function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$("#dl-csv").onclick = () => { download("daily-scores.csv", csv(), "text/csv"); msg("CSV downloaded."); };
$("#dl-json").onclick = () => { download("daily-scores.json", json(), "application/json"); msg("JSON downloaded."); };
$("#share").onclick = async () => {
  try {
    const file = new File([csv()], "daily-scores.csv", { type: "text/csv" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: "Daily scores" });
    else if (navigator.share) await navigator.share({ title: "Daily scores", text: csv() });
    else { await navigator.clipboard.writeText(csv()); msg("Sharing isn't supported here; CSV copied to clipboard."); }
  } catch (e) { if (e.name !== "AbortError") msg("Couldn't share: " + e.message); }
};

// ---- lifecycle
document.addEventListener("visibilitychange", () => !document.hidden && rollover());
setInterval(rollover, 30000);
route();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
