/* S32 · Centre de surveillance maritime (démonstrateur). No framework, no server, no external request.
   Every number comes from data/console.json, data/key.json, data/geo.json and data/cells.json, built by
   scripts/09_app_data.py and scripts/14_console_data.py from the study's results and real Sentinel-1 passes.
   Souleymane Diouf · Projet de recherche indépendant. */
"use strict";
const NS = "http://www.w3.org/2000/svg";
const C_DARK = "#f47230", C_AIS = "#4c9cf0", C_X3 = "#19c39a", C_KC = "#ffffff", C_WARN = "#f2c14e";
const HIST = ["#3a2418", "#5a2f17", "#7d3a16", "#a24714", "#c85618", "#e9661f", "#f6884a", "#fbb185"];
const HBINS = [0, .1, .2, .3, .4, .5, .6, .7, 1.0001];
const EEZN = {SEN: "Sénégal", MRT: "Mauritanie", GMB: "Gambie", GNB: "Guinée-Bissau", GIN: "Guinée"};
const ZONEN = {"0-12nm": "côte (0-12 milles)", "12-50nm": "12-50 milles", ">50nm": "large (au-delà de 50 milles)"};
const fr = (v, d = 0) => v == null || isNaN(v) ? "–" : new Intl.NumberFormat("fr-FR", {minimumFractionDigits: d, maximumFractionDigits: d}).format(v).replace("-", "−");
const pct = (v, d = 0) => v == null || isNaN(v) ? "–" : fr(v * 100, d) + " %";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
function txt(parent, x, y, s, attrs = {}) { const t = el("text", {x, y, ...attrs}, parent); t.textContent = s; return t; }
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

let C, K, G, CELLS = null;
const S = {pi: 0, tx: 7, tk: 0, layers: {ga: true, gd: true, x: true, k: true}, sel: null, faMode: "off", playing: false, map: "passes", year: 2017};
const tip = document.createElement("div"); tip.className = "tip"; document.body.appendChild(tip);
function showTip(ev, html) { tip.innerHTML = html; tip.style.display = "block";
  const w = tip.offsetWidth, h = tip.offsetHeight; let x = ev.clientX + 14, y = ev.clientY + 14;
  if (x + w > innerWidth - 6) x = ev.clientX - w - 14; if (y + h > innerHeight - 6) y = ev.clientY - h - 14;
  tip.style.left = x + "px"; tip.style.top = y + "px"; }
function hideTip() { tip.style.display = "none"; }

Promise.all(["console", "key", "geo"].map(f => fetch(`data/${f}.json`).then(r => { if (!r.ok) throw new Error(f); return r.json(); })))
  .then(([c, k, g]) => { C = c; K = k; G = g; init(); })
  .catch(e => document.body.insertAdjacentHTML("afterbegin", `<p style="padding:20px;color:#f88">Les données n'ont pas pu être chargées (${e}). Ouvrez la page via un serveur web (GitHub Pages ou « python -m http.server »).</p>`));

const XT = i => C.tune.x3[i], KT = i => C.tune.k[i];
const xThr = () => XT(S.tx).t, kThr = () => KT(S.tk).t;
const STUDY_TX = () => C.tune.x3.findIndex(r => Math.abs(r.t - C.published.x3.t) < 1e-6);
const STUDY_TK = () => C.tune.k.findIndex(r => Math.abs(r.t - C.published.k.t) < 1e-6);

function init() {
  const sen = K.r1.find(r => r.eez === "SEN");
  $("#h-n").textContent = fr(sen.n);
  $("#h-share").textContent = `${pct(sen.share_corr)} (corrigé)`;
  S.tx = STUDY_TX(); S.tk = STUDY_TK();
  S.pi = Math.max(0, C.passes.findIndex(p => p.date === "2017-09-16"));
  buildTimeline(); buildMap(); buildStats(); buildTune(); bindRadar(); bindTour();
  selectPass(S.pi, {animate: !reduced});
}

/* ================= timeline ================= */
let TL;
function buildTimeline() {
  const W = 1000, H = 112, x0 = 14, x1 = 990, top = 16, base = 82;
  const t0 = Date.UTC(2017, 0, 1), t1 = Date.UTC(2027, 0, 1);
  const X = d => x0 + (Date.parse(d) - t0) / (t1 - t0) * (x1 - x0);
  const max = Math.max(...C.passes.map(p => p.g.length));
  const Y = n => (base - top) * n / max;
  const svg = el("svg", {viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": "45 passages, de 2017 à 2026"}, $("#tl"));
  for (let y = 2017; y <= 2027; y++) {
    const x = X(`${y}-01-01`);
    el("line", {x1: x, x2: x, y1: top - 6, y2: base + 4, stroke: "#26313d"}, svg);
    if (y < 2027) txt(svg, x + 4, base + 18, y, {"font-size": 11, fill: "#9aa8b6"});
  }
  el("line", {x1: x0, x2: x1, y1: base, y2: base, stroke: "#46586b"}, svg);
  const ev = X(C.zones.event);
  el("line", {x1: ev, x2: ev, y1: top - 8, y2: base + 22, stroke: C_WARN, "stroke-dasharray": "3 3"}, svg);
  txt(svg, ev - 4, top - 2, "carton jaune UE, 27 mai 2024", {"font-size": 10.5, fill: C_WARN, "text-anchor": "end"});
  const marker = el("g", {}, svg);
  TL = {svg, X, marker, groups: []};
  C.passes.forEach((p, i) => {
    const na = p.g.filter(v => v[2] === 1).length, nd = p.g.length - na, x = X(p.date);
    const g = el("g", {class: "bar-g", tabindex: 0, role: "button", "aria-label": `${p.date}, ${ZONEN[p.zk]}, ${na} avec AIS, ${nd} sans AIS`}, svg);
    el("rect", {class: "hit", x: x - 5, y: top - 4, width: 10, height: base - top + 8, fill: "transparent"}, g);
    if (!p.g.length) el("rect", {x: x - 2, y: base - 3, width: 4, height: 3, fill: "#5d6b79"}, g);
    el("rect", {x: x - 2.5, y: base - Y(na), width: 5, height: Y(na), fill: C_AIS}, g);
    el("rect", {x: x - 2.5, y: base - Y(na) - Y(nd), width: 5, height: Math.max(Y(nd) - .8, 0), fill: C_DARK}, g);
    g.addEventListener("click", () => { stopPlay(); selectPass(i, {animate: !reduced}); });
    g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); stopPlay(); selectPass(i, {animate: !reduced}); } });
    g.addEventListener("mousemove", e => showTip(e, `<b>${dateFr(p.date)}</b> · ${p.utc} UTC<br>${ZONEN[p.zk]}, secteur ${p.sector}<br><span style="color:#1757ac">■</span> ${na} avec AIS · <span style="color:#c85618">■</span> ${nd} sans AIS`));
    g.addEventListener("mouseleave", hideTip);
    TL.groups.push(g);
  });
  $("#prev").onclick = () => { stopPlay(); selectPass((S.pi + C.passes.length - 1) % C.passes.length, {animate: !reduced}); };
  $("#next").onclick = () => { stopPlay(); selectPass((S.pi + 1) % C.passes.length, {animate: !reduced}); };
  $("#play").onclick = () => S.playing ? stopPlay() : startPlay();
}
function markTimeline() {
  TL.groups.forEach((g, i) => g.classList.toggle("sel", i === S.pi));
  const p = C.passes[S.pi], x = TL.X(p.date);
  TL.marker.innerHTML = "";
  el("path", {d: `M${x - 5},104 l5,-7 l5,7 Z`, fill: C_WARN}, TL.marker);
}
function dateFr(d) { return new Date(d + "T00:00:00Z").toLocaleDateString("fr-FR", {day: "numeric", month: "long", year: "numeric", timeZone: "UTC"}); }

/* ================= playback ================= */
let playTimer = null;
function startPlay() {
  S.playing = true; $("#play").setAttribute("aria-pressed", "true"); $("#play").textContent = "❚❚ Pause";
  const step = () => {
    if (!S.playing) return;
    const n = (S.pi + 1) % C.passes.length;
    selectPass(n, {animate: true, onDone: () => { playTimer = setTimeout(step, 1100 * speed()); }});
  };
  step();
}
function stopPlay() { S.playing = false; clearTimeout(playTimer); $("#play").setAttribute("aria-pressed", "false"); $("#play").textContent = "▶ Rejouer les passages"; }
const speed = () => +$("#speed").value;

/* ================= radar viewport ================= */
let sweepRaf = null;
function bindRadar() {
  $$(".layers input").forEach(i => i.addEventListener("change", () => { S.layers[i.dataset.l] = i.checked; drawDetections(false); }));
  $("#i-prev").onclick = () => stepSel(-1); $("#i-next").onclick = () => stepSel(1);
}
function pass() { return C.passes[S.pi]; }
function proj(p, lon, lat) { const b = p.bbox; return [(lon - b[0]) / (b[2] - b[0]) * 640, (b[3] - lat) / (b[3] - b[1]) * 640]; }
function ascending(p) { return +p.utc.slice(0, 2) >= 12; }

function selectPass(i, opt = {}) {
  S.pi = i; S.sel = null;
  const p = pass();
  const img = $("#r-img");
  img.alt = `Image radar Sentinel-1 du ${dateFr(p.date)}, ${ZONEN[p.zk]}, secteur ${p.sector}`;
  const go = () => { drawDetections(opt.animate, opt.onDone); };
  if (img.getAttribute("src") !== p.img) { img.onload = go; img.src = p.img; } else go();
  $("#r-title").textContent = `Passage ${String(i + 1).padStart(2, "0")}/45 · ${dateFr(p.date)}`;
  const b = p.bbox;
  $("#r-meta").innerHTML = `${fr(b[1], 2)}-${fr(b[3], 2)}° N · ${fr(-b[2], 2)}-${fr(-b[0], 2)}° O · ${fr(p.sea_km2)} km² de mer<br>Contains modified Copernicus Sentinel data ${p.date.slice(0, 4)} · polarisation VV`;
  markTimeline(); markMap(); renderInspector();
}

function visible(p) {
  const out = [];
  p.g.forEach((v, j) => { const t = v[2] ? "ga" : "gd"; if (S.layers[t]) out.push({t, j, v}); });
  if (S.layers.x) p.x.forEach((v, j) => { if (v[2] >= xThr() - 1e-9) out.push({t: "x", j, v}); });
  if (S.layers.k) p.k.forEach((v, j) => { if (v[2] >= kThr() - 1e-9) out.push({t: "k", j, v}); });
  const order = {gd: 0, ga: 1, x: 2, k: 3};
  return out.sort((a, b) => order[a.t] - order[b.t] || b.v[1] - a.v[1]);
}

function drawDetections(animate, onDone) {
  cancelAnimationFrame(sweepRaf);
  const p = pass(), svg = $("#r-svg");
  svg.innerHTML = "";
  const gK = el("g", {}, svg), gX = el("g", {}, svg), gG = el("g", {}, svg);
  const items = visible(p);
  S.items = items;
  const nodes = items.map(it => {
    const [x, y] = proj(p, it.v[0], it.v[1]);
    const parent = it.t === "k" ? gK : it.t === "x" ? gX : gG;
    const g = el("g", {class: "det", tabindex: 0, role: "button", transform: `translate(${x.toFixed(1)},${y.toFixed(1)})`,
                       "aria-label": label(it)}, parent);
    el("circle", {class: "ring", r: 15, fill: "none", stroke: "none", opacity: 0}, g);
    if (it.t === "ga") el("circle", {r: 5, fill: C_AIS, stroke: "#06121f", "stroke-width": 1.2}, g);
    if (it.t === "gd") el("circle", {r: 5.5, fill: C_DARK, stroke: "#1a0b03", "stroke-width": 1.2}, g);
    if (it.t === "x") el("rect", {x: -7.5, y: -7.5, width: 15, height: 15, transform: "rotate(45)", fill: "none", stroke: C_X3, "stroke-width": 2}, g);
    if (it.t === "k") el("circle", {r: 11, fill: "none", stroke: C_KC, "stroke-width": 1.6, opacity: .9}, g);
    el("circle", {r: 16, fill: "transparent"}, g);
    g.addEventListener("click", () => { stopPlay(); select(it); });
    g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(it); } });
    g.addEventListener("mousemove", e => showTip(e, label(it)));
    g.addEventListener("mouseleave", hideTip);
    it.node = g;
    return {g, y};
  });
  scaleBar(svg, p);
  updateCounts(p);
  const st = $("#r-status");
  const head = `${p.utc} UTC · ${p.sat} · orbite ${ascending(p) ? "ascendante" : "descendante"} · ${ZONEN[p.zk]}`;
  if (!animate) { st.textContent = head; if (S.sel) highlight(); onDone && onDone(); return; }
  // sweep along the satellite track: ascending passes scan south to north (bottom to top)
  nodes.forEach(n => n.g.style.opacity = 0);
  const band = el("rect", {x: 0, width: 640, height: 26, fill: "rgba(242,193,78,.10)"}, svg);
  const line = el("line", {x1: 0, x2: 640, stroke: C_WARN, "stroke-width": 1.5, opacity: .9}, svg);
  const up = ascending(p), dur = 2300 * speed(), t0 = performance.now();
  st.innerHTML = `<span class="live">ACQUISITION</span> · ${head}`;
  const frame = now => {
    const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const y = up ? 640 - e * 640 : e * 640;
    line.setAttribute("y1", y); line.setAttribute("y2", y);
    band.setAttribute("y", up ? y : y - 26);
    nodes.forEach(n => { if ((up && n.y >= y) || (!up && n.y <= y)) { if (n.g.style.opacity === "0") { n.g.style.transition = "opacity .25s"; n.g.style.opacity = 1; } } });
    if (k < 1) sweepRaf = requestAnimationFrame(frame);
    else { band.remove(); line.remove(); nodes.forEach(n => n.g.style.opacity = 1); st.textContent = head + " · analyse terminée"; onDone && onDone(); }
  };
  sweepRaf = requestAnimationFrame(frame);
}

function scaleBar(svg, p) {
  const kmPx = 640 / ((p.bbox[2] - p.bbox[0]) * 111.32 * Math.cos((p.bbox[1] + p.bbox[3]) / 2 * Math.PI / 180));
  const w = 2 * kmPx, x = 640 - 16 - w, y = 622, g = el("g", {"font-family": "Consolas, monospace", "font-size": 12, fill: "#e8edf2"}, svg);
  el("rect", {x: x - 8, y: y - 22, width: w + 16, height: 30, fill: "rgba(8,12,16,.72)", rx: 3}, g);
  el("rect", {x, y: y - 3, width: w / 2, height: 4, fill: "#e8edf2"}, g);
  el("rect", {x: x + w / 2, y: y - 3, width: w / 2, height: 4, fill: "none", stroke: "#e8edf2", "stroke-width": 1}, g);
  txt(g, x, y - 8, "0"); txt(g, x + w, y - 8, "2 km", {"text-anchor": "end"});
}
function label(it) {
  const v = it.v;
  if (it.t === "ga") return "Écho radar GFW, avec AIS";
  if (it.t === "gd") return "Écho radar GFW, sans AIS";
  if (it.t === "x") return `xView3 · score ${fr(v[2], 2)} · ~${fr(v[5])} m`;
  return `K-CFAR · contraste ${fr(v[2], 1)} dB · ~${fr(v[3])} m`;
}

function updateCounts(p) {
  const na = p.g.filter(v => v[2] === 1).length, nd = p.g.length - na;
  const nx = p.x.filter(v => v[2] >= xThr() - 1e-9).length, nk = p.k.filter(v => v[2] >= kThr() - 1e-9).length;
  $("#r-counts").innerHTML = [
    [na, "GFW avec AIS", C_AIS], [nd, "GFW sans AIS", C_DARK], [nx, `xView3 (score ≥ ${fr(xThr(), 2)})`, C_X3], [nk, `K-CFAR (≥ ${fr(kThr())} dB)`, C_KC]]
    .map(([n, l, c]) => `<div class="cnt" style="border-top:2px solid ${c}"><b>${n}</b><span>${l}</span></div>`).join("");
}

/* ================= inspector ================= */
function select(it) { S.sel = {t: it.t, j: it.j}; highlight(); renderInspector(); }
function highlight() {
  (S.items || []).forEach(it => it.node && it.node.classList.toggle("on", S.sel && it.t === S.sel.t && it.j === S.sel.j));
}
function stepSel(d) {
  const items = S.items || []; if (!items.length) return;
  let k = S.sel ? items.findIndex(it => it.t === S.sel.t && it.j === S.sel.j) : -1;
  k = (k + d + items.length) % items.length; select(items[k]); items[k].node && items[k].node.focus({preventScroll: true});
}
const km = v => v == null ? "–" : v < 1 ? `${fr(v * 1000, 0)} m` : `${fr(v, 1)} km`;
function renderInspector() {
  const box = $("#insp"), p = pass();
  if (!S.sel) {
    box.innerHTML = `<p class="muted" style="grid-column:1/-1;margin:0">Cliquez sur un écho dans l'image radar, ou utilisez ‹ ›, pour l'inspecter. Les positions sont arrondies ; aucun navire n'est identifié.</p>`;
    return;
  }
  const {t, j} = S.sel, v = p[t === "ga" || t === "gd" ? "g" : t][j];
  const gate = C.gate_km;
  let title, rows = [], verdict, cls = "";
  const pos = `${fr(v[1], 2)}° N · ${fr(-v[0], 2)}° O`;
  if (t === "ga" || t === "gd") {
    title = t === "ga" ? "Écho radar avec AIS" : "Écho radar sans AIS";
    const cx = v[4] != null && v[4] <= gate, ck = v[5] != null && v[5] <= gate;
    rows = [["Source", "Global Fishing Watch"], ["Position", `<span class="mono">${pos}</span>`], ["Distance à la côte", km(v[3])],
            ["xView3 le plus proche", v[4] == null ? "aucun" : km(v[4]) + (cx ? " ✓" : "")], ["K-CFAR le plus proche", v[5] == null ? "aucun" : km(v[5]) + (ck ? " ✓" : "")]];
    const conf = [cx && "le modèle xView3", ck && "notre K-CFAR"].filter(Boolean);
    if (t === "ga") { cls = "ais"; verdict = "Ce navire émettait son AIS : il est <b>suivi publiquement</b>."; }
    else { cls = "dark"; verdict = conf.length ? `Aucun AIS ne correspond, et l'écho est confirmé par ${conf.join(" et ")} : un objet réel, <b>non suivi publiquement</b> à cet instant.` :
                                   "Aucun AIS ne correspond, mais aucun autre détecteur ne le confirme à moins de 1,2 km : à prendre avec prudence."; }
  } else {
    const isX = t === "x";
    title = isX ? "Détection du modèle xView3" : "Détection de notre K-CFAR";
    const dG = isX ? v[7] : v[5], flag = isX ? v[8] : v[6], dO = isX ? v[9] : v[7];
    rows = [["Position", `<span class="mono">${pos}</span>`], ["Distance à la côte", km(isX ? v[6] : v[4])], ["Longueur estimée", `~${fr(isX ? v[5] : v[3])} m`]];
    if (isX) rows.push(["Score de confiance", fr(v[2], 2)], ["Probabilité « navire »", pct(v[3])], ["Probabilité « pêche »", pct(v[4])]);
    else rows.push(["Contraste du pic", `${fr(v[2], 1)} dB`]);
    rows.push(["Écho GFW le plus proche", dG == null ? "aucun ce jour-là" : `${km(dG)}${flag === 1 ? " · avec AIS" : flag === 0 ? " · sans AIS" : ""}`],
              [isX ? "K-CFAR le plus proche" : "xView3 le plus proche", dO == null ? "aucun" : km(dO)]);
    if (flag === 1) { cls = "ais"; verdict = "Correspond à un écho GFW <b>avec AIS</b> : navire suivi publiquement."; }
    else if (flag === 0) { cls = "dark"; verdict = "Correspond à un écho GFW <b>sans AIS</b> : deux détecteurs indépendants voient le même objet."; }
    else verdict = "Absent de GFW à moins de 1,2 km : navire manqué par GFW, petit bateau, ou fausse alerte (vagues, bouée, plateforme)." +
                   (p.zk === ">50nm" ? " Au large, c'est souvent une fausse alerte." : "");
  }
  box.innerHTML = `<canvas width="132" height="132" aria-label="Agrandissement de l'image radar autour de l'écho"></canvas>
    <div><h3>${title}</h3><dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl></div>
    <div class="verdict ${cls}">${verdict}</div>`;
  const cv = box.querySelector("canvas"), ctx = cv.getContext("2d"), img = $("#r-img");
  const [x, y] = proj(p, v[0], v[1]), half = 22;
  const draw = () => {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, x - half, y - half, half * 2, half * 2, 0, 0, 132, 132);
    ctx.strokeStyle = C_WARN; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(66, 8); ctx.lineTo(66, 50); ctx.moveTo(66, 82); ctx.lineTo(66, 124); ctx.moveTo(8, 66); ctx.lineTo(50, 66); ctx.moveTo(82, 66); ctx.lineTo(124, 66); ctx.stroke();
    ctx.fillStyle = "rgba(8,12,16,.75)"; ctx.fillRect(0, 116, 132, 16); ctx.fillStyle = "#d7e0e8"; ctx.font = "10px Consolas, monospace";
    ctx.fillText(`${fr(half * 2 * (p.bbox[2] - p.bbox[0]) / 640 * 107.6, 1)} km de côté`, 5, 128);
  };
  if (img.complete) draw(); else img.addEventListener("load", draw, {once: true});
}

/* ================= detector tuning ================= */
function buildTune() {
  const rx = $("#t-x"), rk = $("#t-k");
  rx.max = C.tune.x3.length - 1; rk.max = C.tune.k.length - 1;
  rx.value = S.tx; rk.value = S.tk;
  rx.addEventListener("input", () => { S.tx = +rx.value; tuneChanged(); });
  rk.addEventListener("input", () => { S.tk = +rk.value; tuneChanged(); });
  $("#t-reset").onclick = () => { S.tx = STUDY_TX(); S.tk = STUDY_TK(); rx.value = S.tx; rk.value = S.tk; tuneChanged(); };
  const P = C.published, g = m => Math.max(Math.abs(P.x3.gap[m]), Math.abs(P.k.gap[m]));
  $("#gap").innerHTML = `Au réglage de l'étude, l'écart avec les résultats publiés est de ${fr(Math.max(g("rd"), g("ra")) * 100, 1)} point et ${fr(g("off_km"), 1)} fausse alerte pour 1 000 km².`;
  tuneChanged(true);
}
function meters(row, study, key) {
  const fa = S.faMode === "off" ? row.off_km : row.only_km, faS = S.faMode === "off" ? study.off_km : study.only_km;
  const sel = `<select aria-label="Zone des fausses alertes" data-fa="${key}"><option value="off"${S.faMode === "off" ? " selected" : ""}>au large, /1 000 km²</option><option value="all"${S.faMode === "all" ? " selected" : ""}>toutes zones, /1 000 km²</option></select>`;
  return `<div class="meter">sans AIS retrouvés<b>${pct(row.rd)}</b><span class="d">IC ${pct(row.rd_ci[0])}-${pct(row.rd_ci[1])}</span></div>
          <div class="meter">avec AIS retrouvés<b>${pct(row.ra, 1)}</b><span class="d">étude : ${pct(study.ra, 1)}</span></div>
          <div class="meter">${S.faMode === "off" ? "fausses alertes probables" : "absents de GFW"}<b>${fr(fa, 1)}</b>${sel}</div>`;
}
function tuneChanged(first) {
  const rX = XT(S.tx), rK = KT(S.tk), sX = XT(STUDY_TX()), sK = KT(STUDY_TK());
  $("#o-x").textContent = `≥ ${fr(rX.t, 2)}`; $("#o-k").textContent = `≥ ${fr(rK.t)} dB`;
  $("#m-x").innerHTML = meters(rX, sX, "x"); $("#m-k").innerHTML = meters(rK, sK, "k");
  $$("select[data-fa]").forEach(s => s.addEventListener("change", () => { S.faMode = s.value; tuneChanged(); }));
  drawRoc();
  if (!first) { drawDetections(false); renderInspector(); }
}
function drawRoc() {
  const svg = $("#roc"); svg.innerHTML = "";
  const W = 320, H = 180, l = 38, r = 12, t = 24, b = 32;
  const fa = row => S.faMode === "off" ? row.off_km : row.only_km;
  const all = [...C.tune.x3, ...C.tune.k];
  const xmax = Math.ceil(Math.max(...all.map(fa)) / 5) * 5, ymin = 0;
  const X = v => l + v / xmax * (W - l - r), Y = v => t + (1 - (v - ymin) / (1 - ymin)) * (H - t - b);
  for (let v = 0; v <= 1.0001; v += .25) { el("line", {x1: l, x2: W - r, y1: Y(v), y2: Y(v), stroke: "#26313d"}, svg); txt(svg, l - 5, Y(v) + 4, pct(v), {"font-size": 10, fill: "#9aa8b6", "text-anchor": "end"}); }
  for (let v = 0; v <= xmax; v += xmax / 4) txt(svg, X(v), H - b + 14, fr(v), {"font-size": 10, fill: "#9aa8b6", "text-anchor": "middle"});
  txt(svg, (l + W - r) / 2, H - 4, S.faMode === "off" ? "fausses alertes probables au large, pour 1 000 km²" : "échos absents de GFW, toutes zones, pour 1 000 km²", {"font-size": 10.5, fill: "#9aa8b6", "text-anchor": "middle"});
  txt(svg, l, t - 12, "navires sans AIS retrouvés", {"font-size": 10.5, fill: "#9aa8b6"});
  [["x3", C_X3, S.tx, STUDY_TX(), "xView3"], ["k", C_KC, S.tk, STUDY_TK(), "K-CFAR"]].forEach(([key, col, cur, st, name]) => {
    const rows = C.tune[key];
    el("path", {d: rows.map((rw, i) => `${i ? "L" : "M"}${X(fa(rw)).toFixed(1)},${Y(rw.rd).toFixed(1)}`).join(""), fill: "none", stroke: col, "stroke-width": 1.5, opacity: .75}, svg);
    rows.forEach(rw => el("circle", {cx: X(fa(rw)), cy: Y(rw.rd), r: 1.8, fill: col, opacity: .7}, svg));
    const s = rows[st]; el("circle", {cx: X(fa(s)), cy: Y(s.rd), r: 6, fill: "none", stroke: col, "stroke-width": 1, "stroke-dasharray": "2 2"}, svg);
    const c = rows[cur]; el("circle", {cx: X(fa(c)), cy: Y(c.rd), r: 4.5, fill: col, stroke: "#0e141b", "stroke-width": 1.5}, svg);
    // direct label: xView3 at the end of its curve (empty corner), K-CFAR next to its current point
    const e = rows.reduce((a, rw) => fa(rw) > fa(a) ? rw : a);
    if (key === "x3") txt(svg, X(fa(e)) + 7, Y(e.rd) + 4, name, {"font-size": 11, "font-weight": 600, fill: col});
    else txt(svg, X(fa(c)) + 8, Y(c.rd) + 13, name, {"font-size": 11, "font-weight": 600, fill: col});
  });
}

/* ================= situation map ================= */
let MAP;
const VIEW = {lon0: -20.6, lon1: -15.4, lat0: 11.95, lat1: 16.95};
function mpx(lon, lat) { return [(lon - G.ext[0]) * G.KX, (G.ext[3] - lat) * G.K]; }
function buildMap() {
  const [vx0, vy0] = mpx(VIEW.lon0, VIEW.lat1), [vx1, vy1] = mpx(VIEW.lon1, VIEW.lat0);
  const svg = el("svg", {viewBox: `${vx0} ${vy0} ${vx1 - vx0} ${vy1 - vy0}`, role: "img", "aria-label": "Carte de la ZEE du Sénégal avec les emplacements des 45 images radar"}, $("#mapbox"));
  el("rect", {x: vx0, y: vy0, width: vx1 - vx0, height: vy1 - vy0, fill: "#0f1b26"}, svg);
  const BF = {200: "#12202d", 1000: "#132434", 2000: "#14283a", 4000: "#152b40"};
  G.bathy.forEach(b => el("path", {d: b.d, fill: BF[b.depth]}, svg));
  const gH = el("g", {}, svg);
  el("path", {d: G.land, fill: "#232c35", stroke: "#3a4652", "stroke-width": .7}, svg);
  G.eez.forEach(z => el("path", {d: z.d, fill: "none", stroke: z.iso === "SEN" ? "#e8edf2" : "#5d6b79", "stroke-width": z.iso === "SEN" ? 1.5 : .9,
                                  "stroke-dasharray": z.iso === "SEN" ? "none" : "4 3"}, svg));
  const gL = el("g", {"font-family": "Segoe UI, Arial, sans-serif"}, svg);
  // labels placed to avoid the pass footprints: Dakar to the north-west of its dot, Gambia EEZ label moved offshore
  const CITY_DX = {Dakar: [-5, -5, "end"], Ziguinchor: [-5, 4, "end"]};
  G.cities.forEach(c => { el("circle", {cx: c.p[0], cy: c.p[1], r: 2.2, fill: "#e8edf2"}, gL);
    const [dx, dy, anc] = CITY_DX[c.n] || [5, 4, "start"];
    txt(gL, c.p[0] + dx, c.p[1] + dy, c.n, {"font-size": 11, fill: "#c9d3dc", stroke: "#232c35", "stroke-width": 3, "paint-order": "stroke", "text-anchor": anc}); });
  G.eezlabels.forEach(c => { const p = c.n === "Gambie" ? mpx(-18.75, 13.25) : c.p;
    txt(gL, p[0], p[1], c.n, {"text-anchor": "middle", "font-size": 11, "font-style": "italic", fill: "#8796a5", stroke: "#0f1b26", "stroke-width": 3, "paint-order": "stroke"}); });
  txt(svg, vx1 - 6, vy1 - 6, "ZEE : Marine Regions v12, Flanders Marine Institute (CC BY 4.0)", {"font-size": 7.5, fill: "#9aa8b6", stroke: "#0f1b26", "stroke-width": 2.5, "paint-order": "stroke", "text-anchor": "end"});
  // scale bar 50 km + north arrow
  const w = 50 / (111.32 * Math.cos(14.5 * Math.PI / 180)) * G.KX, sx = vx0 + 12, sy = vy1 - 14;
  el("rect", {x: sx, y: sy, width: w, height: 3, fill: "#9aa8b6"}, svg);
  txt(svg, sx, sy - 4, "50 km", {"font-size": 10, fill: "#9aa8b6"});
  el("path", {d: `M${sx + w + 18},${sy - 16} l-5,19 l5,-5 l5,5 Z`, fill: "#9aa8b6"}, svg); txt(svg, sx + w + 18, sy - 19, "N", {"font-size": 10, fill: "#9aa8b6", "text-anchor": "middle"});
  // footprints: one per site, three dates each
  const gF = el("g", {}, svg), sites = {};
  C.passes.forEach((p, i) => { const k = p.bbox.join(); (sites[k] = sites[k] || []).push(i); });
  const fps = Object.values(sites).map(ix => {
    const b = C.passes[ix[0]].bbox, [x0, y0] = mpx(b[0], b[3]), [x1, y1] = mpx(b[2], b[1]);
    const nd = ix.reduce((s, i) => s + C.passes[i].g.filter(v => !v[2]).length, 0);
    const g = el("g", {class: "fp", tabindex: 0, role: "button", "aria-label": `Emplacement de ${ix.length} images, ${nd} échos sans AIS`}, gF);
    const r = el("rect", {x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill: nd ? "rgba(244,114,48,.35)" : "rgba(154,168,182,.18)", stroke: nd ? C_DARK : "#9aa8b6", "stroke-width": 1}, g);
    const pick = () => { stopPlay(); const k = ix.indexOf(S.pi); selectPass(ix[(k + 1) % ix.length], {animate: !reduced}); };
    g.addEventListener("click", pick); g.addEventListener("keydown", e => { if (e.key === "Enter") pick(); });
    g.addEventListener("mousemove", e => showTip(e, `${ix.length} images : ${ix.map(i => C.passes[i].date.slice(0, 4)).join(", ")}<br>${nd} échos GFW sans AIS au total<br><i>cliquer pour parcourir</i>`));
    g.addEventListener("mouseleave", hideTip);
    return {ix, r};
  });
  const leg = el("g", {}, svg);
  MAP = {svg, gH, gF, fps, leg, vx0, vy0};
  $$(".seg button").forEach(b => b.addEventListener("click", () => setMapMode(b.dataset.m)));
  $("#year").addEventListener("input", () => { S.year = +$("#year").value; drawHist(); });
  $("#y-play").onclick = playYears;
  setMapMode("passes");
}
function markMap() {
  if (!MAP) return;
  MAP.fps.forEach(f => { const on = f.ix.includes(S.pi); f.r.setAttribute("stroke-width", on ? 2.6 : 1); f.r.setAttribute("stroke", on ? C_WARN : f.r.getAttribute("fill").includes("244") ? C_DARK : "#9aa8b6"); });
}
async function setMapMode(m) {
  S.map = m;
  $$(".seg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m));
  $("#yearbar").hidden = m !== "hist";
  MAP.gF.style.display = m === "passes" ? "" : "none";
  if (m === "hist") {
    if (!CELLS) { $("#map-hint").textContent = "Chargement de l'historique…"; CELLS = await fetch("data/cells.json").then(r => r.json()); }
    drawHist();
  } else {
    MAP.gH.innerHTML = ""; MAP.leg.innerHTML = "";
    $("#map-hint").textContent = "15 emplacements, 3 dates chacun. En orange, ceux où GFW a vu des navires sans AIS. Cliquez sur un carré pour parcourir ses images.";
  }
}
function drawHist() {
  if (!CELLS || S.map !== "hist") return;
  const y = S.year, j = y - CELLS.years[0];
  $("#o-year").textContent = y;
  MAP.gH.innerHTML = "";
  const CW = .1 * G.KX, CH = .1 * G.K, frag = document.createDocumentFragment();
  let D = 0, N = 0;
  for (let i = 0; i < CELLS.id.length; i++) {
    const lon = CELLS.lon[i], lat = CELLS.lat[i];
    if (lon < VIEW.lon0 - .1 || lon > VIEW.lon1 || lat < VIEW.lat0 - .1 || lat > VIEW.lat1) continue;
    const d = CELLS.d[i][j], m = CELLS.m[i][j], n = d + m;
    if (CELLS.eez[i] === "SEN") { D += d; N += n; }
    if (n < 10) continue;
    const s = d / n; let c = HIST[HIST.length - 1];
    for (let b = 0; b < HBINS.length - 1; b++) if (s < HBINS[b + 1]) { c = HIST[b]; break; }
    const r = document.createElementNS(NS, "rect"); const [x, yy] = mpx(lon - .05, lat + .05);
    r.setAttribute("x", x.toFixed(1)); r.setAttribute("y", yy.toFixed(1)); r.setAttribute("width", (CW + .3).toFixed(1)); r.setAttribute("height", (CH + .3).toFixed(1)); r.setAttribute("fill", c);
    frag.appendChild(r);
  }
  MAP.gH.appendChild(frag);
  MAP.leg.innerHTML = "";
  const lx = MAP.vx0 + 10, ly = MAP.vy0 + 10, sw = 15;
  el("rect", {x: lx - 6, y: ly - 6, width: sw * 8 + 12, height: 40, fill: "#0f1b26", opacity: .85, rx: 3}, MAP.leg);
  txt(MAP.leg, lx, ly + 6, "part sans AIS, " + y, {"font-size": 10, fill: "#c9d3dc"});
  HIST.forEach((c, i) => el("rect", {x: lx + i * sw, y: ly + 11, width: sw - 1, height: 7, fill: c}, MAP.leg));
  [0, 4, 8].forEach(i => txt(MAP.leg, lx + i * sw, ly + 29, i === 8 ? "70 %+" : `${i * 10} %`, {"font-size": 9, fill: "#9aa8b6", "text-anchor": i ? "middle" : "start"}));
  $("#map-hint").textContent = `${y} : ${fr(N)} détections radar dans la ZEE du Sénégal, dont ${pct(D / N)} sans AIS (part observée). Carrés de 0,1° avec au moins 10 détections.`;
}
let yearTimer = null;
function playYears() {
  if (yearTimer) { clearInterval(yearTimer); yearTimer = null; $("#y-play").textContent = "▶"; return; }
  $("#y-play").textContent = "❚❚";
  if (S.year >= 2026) S.year = 2016;
  yearTimer = setInterval(() => {
    S.year++; $("#year").value = S.year; drawHist();
    if (S.year >= 2026) { clearInterval(yearTimer); yearTimer = null; $("#y-play").textContent = "▶"; }
  }, 900);
}

/* ================= zone statistics ================= */
function buildStats() {
  const row = (name, v, lo, hi, n, sen) => `<div class="st-row${sen ? " sen" : ""}" title="${fr(n)} détections"><span>${name}</span>
      <span class="st-bar"><i style="width:${v * 100}%"></i>${lo != null ? `<u style="left:${lo * 100}%;width:${(hi - lo) * 100}%"></u>` : ""}</span><span class="v">${pct(v)}</span></div>`;
  const z = C.zones;
  const eez = [...z.eez].sort((a, b) => (b.eez === "SEN") - (a.eez === "SEN") || b.share_corr - a.share_corr);
  const BL = {"0-6 nm": "0-6 milles", "6-12 nm": "6-12 milles", "12-50 nm": "12-50 milles", "50-200 nm": "50-200 milles"};
  const BB = {"[0, 25)": "0-25 km", "[25, 50)": "25-50 km", "[50, 100)": "50-100 km", "[100, 200)": "100-200 km"};
  $("#stats").innerHTML =
    `<div class="st-h">Par ZEE (corrigé)</div>` + eez.map(r => row(EEZN[r.eez], r.share_corr, r.share_corr_lo, r.share_corr_hi, r.n, r.eez === "SEN")).join("") +
    `<div class="st-h">Sénégal · distance à la côte</div>` + z.band.map(r => row(BL[r.band] || r.band, r.share, r.wilson_lo, r.wilson_hi, r.n)).join("") +
    `<div class="st-h">Sénégal · distance à la frontière maritime</div>` + z.border.map(r => row(BB[r.border_bin] || r.border_bin, r.share, r.wilson_lo, r.wilson_hi, r.n)).join("") +
    `<div class="st-h">Après le carton jaune (mai 2024)</div><p style="margin:2px 0 0;font-size:12.5px">${fr(z.did.theta * 100, 0)} % sur la part sans AIS par rapport aux voisins, <b>non démontré</b> (IC 95 % ${fr(z.did.ci[0] * 100, 0)} % à +${fr(z.did.ci[1] * 100, 0)} %). Seul un effet d'au moins ${z.mde} serait détectable.</p>`;
}

/* ================= guided tour ================= */
function bindTour() {
  const first = C.passes.findIndex(p => p.date === "2017-09-16");
  const off = C.passes.map((p, i) => [i, p]).filter(([, p]) => p.zk === ">50nm")
    .sort((a, b) => b[1].k.filter(v => v[6] === -1).length - a[1].k.filter(v => v[6] === -1).length)[0][0];
  const P = C.passes[first], na = P.g.filter(v => v[2]).length, nd = P.g.length - na;
  const lowX = C.tune.x3.findIndex(r => Math.abs(r.t - .3) < 1e-6);
  const sen = C.zones.eez.find(r => r.eez === "SEN"), b0 = C.zones.border[0];
  const setLayers = l => { $$(".layers input").forEach(i => { i.checked = l.includes(i.dataset.l); S.layers[i.dataset.l] = i.checked; }); };
  const steps = [
    {t: "Un passage du satellite", p: `${dateFr(P.date)}, ${P.utc} UTC : Sentinel-1 survole la côte au large de Dakar. Le radar voit les coques métalliques, de jour comme de nuit. Chaque point est un écho de navire.`,
     f: "#radar", a: () => { setLayers(["ga", "gd"]); selectPass(first, {animate: !reduced}); }},
    {t: "Qui émet son AIS ?", p: `Global Fishing Watch croise chaque écho avec les positions AIS. Ici, ${na} échos correspondent à un navire qui émettait (bleu), ${nd} à aucun (orange) : ceux-là ne sont pas suivis publiquement.`,
     f: "#radar", a: () => { setLayers(["ga", "gd"]); selectPass(first); }},
    {t: "Vérifier avec deux autres détecteurs", p: "L'étude a relu les mêmes images avec le modèle xView3 (losanges verts) et notre K-CFAR (cercles blancs). L'inspecteur montre un écho sans AIS : vu par les trois, c'est un objet réel.",
     f: ".inspector", a: () => { setLayers(["ga", "gd", "x", "k"]); selectPass(first);
       const it = S.items.find(it => it.t === "gd" && it.v[4] != null && it.v[4] <= C.gate_km && it.v[5] != null && it.v[5] <= C.gate_km) || S.items.find(it => it.t === "gd"); if (it) select(it); }},
    {t: "Au large, le piège des fausses alertes", p: `Loin des côtes, il y a peu de navires. Notre K-CFAR y lance ${fr(C.published.k.off_km, 1)} fausses alertes probables pour 1 000 km², contre ${fr(C.published.x3.off_km, 1)} pour xView3. Les deux retrouvent pourtant 81 % des navires sans AIS.`,
     f: "#radar", a: () => { setLayers(["ga", "gd", "x", "k"]); selectPass(off, {animate: !reduced}); }},
    {t: "À vous de régler", p: `Baissez le seuil de xView3 à 0,30 : il retrouve ${pct(C.tune.x3[lowX].rd)} des navires sans AIS, mais les fausses alertes au large passent à ${fr(C.tune.x3[lowX].off_km, 1)} pour 1 000 km². Chaque réglage est un compromis.`,
     f: ".tune", a: () => { S.tx = lowX; $("#t-x").value = lowX; tuneChanged(); }},
    {t: "Sur dix ans", p: `De 2017 à 2026, ${pct(sen.share_corr)} des détections radar dans la ZEE du Sénégal sont sans AIS (corrigé). Près des frontières maritimes (moins de 25 km), la part monte à ${pct(b0.share)}. Rejouez les années sur la carte.`,
     f: ".map", a: () => { $("#t-reset").click(); setMapMode("hist").then(() => { if (!yearTimer) { S.year = 2016; playYears(); } }); }},
  ];
  let k = 0;
  const box = $("#tourbox");
  const show = () => {
    $$(".focus-ring").forEach(e => e.classList.remove("focus-ring"));
    const s = steps[k]; stopPlay(); if (k < 4) $("#t-reset").click(); s.a();
    $("#tb-n").textContent = `Visite · ${k + 1}/${steps.length}`; $("#tb-t").textContent = s.t; $("#tb-p").textContent = s.p;
    const f = $(s.f); f.classList.add("focus-ring"); f.scrollIntoView({behavior: reduced ? "auto" : "smooth", block: "nearest"});
    $("#tb-prev").disabled = k === 0; $("#tb-next").textContent = k === steps.length - 1 ? "Terminer" : "Suivant";
  };
  const close = () => { box.hidden = true; $$(".focus-ring").forEach(e => e.classList.remove("focus-ring")); };
  $("#tour").onclick = () => { k = 0; box.hidden = false; show(); $("#tb-next").focus(); };
  $("#tb-next").onclick = () => { if (k < steps.length - 1) { k++; show(); } else close(); };
  $("#tb-prev").onclick = () => { if (k > 0) { k--; show(); } };
  $("#tb-x").onclick = close;
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !box.hidden) close(); });
}
