// explain.js: animated explainers on the project page.
//   1. #x-why       cross-section of the slot: orderly winding, and what a wire stall does (gap, crossover)
//   2. #x-channels  channel A (front view, lag) and channel B (profile view, gaps), step by step
//   3. #x-px        how the profile looks at 2-20 px per wire, with the measured sweep results
//   4. #x-loop      the closed loop on the Raspberry Pi and the real-time run on T02
// 1 and 2 are schematic drawings. 3 and 4 show numbers from data/*.json (exported from coilcv).
const C = {
  ink: "#22201c", muted: "#6b665c", line: "#ddd6c8", paper: "#f5f1e8", card: "#fbf9f4",
  copper: "#c27a3a", copperD: "#8a4f1f", blue: "#2c6fbb", green: "#1a9850", red: "#d73027",
  purple: "#7b3fa0", brass: "#d8b04a", brassD: "#9c7a24", flange: "#cfcbc2", dark: "#2d2c2a", orange: "#b35806",
};
const MONO = "IBM Plex Mono, Menlo, monospace";
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (id) => document.getElementById(id);
const load = (f) => fetch(`data/${f}.json`).then((r) => r.json());
const txt = (x, y, s, o = {}) =>
  `<text x="${x}" y="${y}" font-family="${o.font || MONO}" font-size="${o.size || 11}" font-weight="${o.w || 400}" fill="${o.fill || C.ink}" text-anchor="${o.anchor || "start"}">${s}</text>`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// run frame(dt) only while the element is on screen; with reduced motion draw once
function animate(root, frame) {
  let vis = false, last = 0, raf = 0;
  const tick = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.25);      // >= 0: the first rAF stamp can precede `last`
    last = now;
    frame(dt);
    if (vis) raf = requestAnimationFrame(tick);
  };
  frame(0);
  if (reduce) return;
  new IntersectionObserver(([e]) => {
    vis = e.isIntersecting;
    cancelAnimationFrame(raf);
    if (vis) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }).observe(root);
}

// ---------------------------------------------------------------------------------------------
// 1. Why gaps matter: the slot in cross-section
// ---------------------------------------------------------------------------------------------
function why() {
  const root = $("x-why");
  if (!root) return;
  const svg = root.querySelector("svg"), info = root.querySelector(".x-live");
  const d = 30, N = 10, h = (d * Math.sqrt(3)) / 2, W = N * d + d / 2, x0 = (640 - W) / 2, yb = 268;
  const X = (layer, i) => x0 + (layer % 2 ? d : d / 2) + i * d;
  const Y = (layer) => yb - d / 2 - layer * h;
  const SKIP = N - 2;                              // layer 2 goes right to left; this groove is at 0.86 of the slot

  function plan(defect) {
    const s = [];
    for (let i = 0; i < N; i++) s.push({ x: X(0, i), y: Y(0), layer: 0 });
    for (let i = N - 1; i >= 0; i--) s.push({ x: X(1, i), y: Y(1), layer: 1, skip: defect && i === SKIP });
    for (let i = 0; i < N; i++) {
      if (defect && i === SKIP) s.push({ x: X(1, SKIP), y: Y(1), layer: 2, bad: true });   // falls into the empty groove
      else s.push({ x: X(2, i), y: Y(2), layer: 2 });
    }
    return s;
  }

  let defect = false, seq = plan(false), t = 0;
  const STEP = 0.3, HOLD = 3;
  const buttons = root.querySelectorAll("[data-mode]");
  buttons.forEach((b) => (b.onclick = () => {
    defect = b.dataset.mode === "defect";
    seq = plan(defect);
    t = 0;
    buttons.forEach((x) => x.setAttribute("aria-pressed", x === b));
    if (reduce) frame(0);
  }));

  function frame(dt) {
    t += dt;
    const total = seq.length * STEP;
    if (t > total + HOLD) t = 0;
    const done = reduce ? seq.length : Math.min(seq.length, Math.floor(t / STEP));
    const cur = seq[Math.min(done, seq.length - 1)];
    const prev = seq[Math.max(0, done - 1)];
    const f = reduce ? 1 : clamp((t - done * STEP) / STEP, 0, 1);
    const nx = done >= seq.length ? cur.x : prev.x + (cur.x - prev.x) * f;   // nozzle above the slot

    let s = "";
    s += `<rect x="${x0 - 14}" y="70" width="14" height="${yb - 70 + 12}" fill="${C.flange}" stroke="${C.ink}" stroke-width="1.2"/>`;
    s += `<rect x="${x0 + W}" y="70" width="14" height="${yb - 70 + 12}" fill="${C.flange}" stroke="${C.ink}" stroke-width="1.2"/>`;
    s += `<rect x="${x0 - 14}" y="${yb}" width="${W + 28}" height="12" fill="${C.flange}" stroke="${C.ink}" stroke-width="1.2"/>`;
    s += txt(x0 - 20, 84, "flange", { anchor: "end", fill: C.muted }) + txt(x0 + W / 2, yb + 30, "coil former", { anchor: "middle", fill: C.muted });
    const placed = seq.slice(0, done);
    for (const p of placed) {
      if (p.skip) continue;
      s += `<circle cx="${p.x}" cy="${p.y}" r="${d / 2 - 0.8}" fill="${p.bad ? C.red : C.copper}" stroke="${p.bad ? "#8e1d17" : C.copperD}" stroke-width="1.3"/>`;
    }
    const skipDone = defect && placed.some((p) => p.skip);
    const sunk = defect && placed.some((p) => p.bad);
    if (skipDone && !sunk) {
      const gx = X(1, SKIP), gy = Y(1);
      s += `<circle cx="${gx}" cy="${gy}" r="${d / 2 - 1}" fill="none" stroke="${C.red}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
      s += `<path d="M${gx - d / 2} ${gy - d / 2 - 8} v-6 h${d} v6" fill="none" stroke="${C.red}" stroke-width="1.4"/>`;
      s += txt(gx, gy - d / 2 - 20, "gap G", { anchor: "middle", fill: C.red, w: 600 });
    }
    if (sunk) {
      const gx = X(1, SKIP), gy = Y(1);
      s += `<path d="M${gx} ${gy - 12} L${gx - 30} ${Y(2) - 40}" stroke="${C.red}" stroke-width="1"/>`;
      s += txt(gx - 34, Y(2) - 58, "crossover: the next layer", { fill: C.red, w: 600, anchor: "end" }) +
        txt(gx - 34, Y(2) - 44, "falls into the gap", { fill: C.red, w: 600, anchor: "end" });
    }
    // nozzle and the free wire to the turn being laid
    if (done < seq.length) {
      const wireBad = cur.skip;
      s += `<line x1="${nx}" y1="46" x2="${cur.x}" y2="${cur.y - d / 2}" stroke="${wireBad ? C.red : C.copper}" stroke-width="2"/>`;
    }
    s += `<path d="M${nx - 11} 22 h22 l-7 24 h-8 z" fill="${C.brass}" stroke="${C.brassD}" stroke-width="1.3"/>`;
    s += txt(nx + 16, 34, "wire guide", { fill: C.muted });
    svg.innerHTML = s;

    const layer = (cur || prev).layer;
    const inLayer = placed.filter((p) => p.layer === layer && !p.skip).length;
    const l2 = placed.filter((p) => p.layer === 1 && !p.skip).length;
    const l2done = placed.filter((p) => p.layer === 1).length === N;
    info.innerHTML = done >= seq.length
      ? (defect ? `<b class="bad">Layer 2 holds ${l2} turns instead of ${N}; layer 3 is no longer orderly.</b> Every layer above repeats the error.`
                : `<b class="ok">Orderly winding:</b> each turn lies in the groove of the layer below, ${N} turns per layer, no gaps.`)
      : `layer <b>${layer + 1}</b>/3 · turns in this layer <b>${inLayer}</b>${defect && l2done && layer === 2 ? ` · layer 2 ended with ${l2}/${N}` : ""}${cur.skip ? ` · <b class="bad">the wire stalls: the guide moves on, a groove stays empty</b>` : ""}`;
  }
  animate(root, frame);
}

// ---------------------------------------------------------------------------------------------
// 2. Channel A and channel B, step by step
// ---------------------------------------------------------------------------------------------
const CAP_A = [
  "The front camera films the free wire span between the coil and the wire guide (green box: analysis band).",
  "A temporal median of 300 frames is the static scene. Subtracting it leaves only what moves: the bright wire.",
  "In every image row of the band, the brightest residual gives the wire centre with sub-pixel precision.",
  "A robust line through the row centres gives the contact point x<sub>c</sub>. The brass colour gives the guide x<sub>n</sub>. Lag λ = x<sub>c</sub> − x<sub>n</sub>.",
  "Δλ is the lag minus the median lag of the layer. |Δλ| &gt; 0.5 mm for ≥ 0.3 s is a <b>displacement event</b>: the wire stopped following the guide.",
];
const CAP_B = [
  "The profile camera looks along the layer, against a matte plate: the turns appear as a row of bumps.",
  "Grey (10), slice-grey equalisation (11)–(14), median (15) and Otsu (16) give a clean black-and-white silhouette.",
  "Canny (17)–(20) finds the edges; the upper envelope is the top contour of the turns (23).",
  "Extrema with radius m (25)–(32) split the contour into arcs; perpendicular bisectors of each arc meet in the turn centre (33)–(43).",
  "s<sub>i</sub> is the distance between neighbouring centres. G<sub>i</sub> = k·s<sub>i</sub> − d<sub>D</sub> (44)–(47). If G<sub>i</sub> &gt; G<sub>max</sub>, the turn is a <b>gap defect</b> D<sub>i</sub> = 1.",
];

function channels() {
  const root = $("x-channels");
  if (!root) return;
  const A = root.querySelector(".x-a svg"), B = root.querySelector(".x-b svg");
  const capA = root.querySelector(".x-a .x-cap"), capB = root.querySelector(".x-b .x-cap");
  const stepBtns = root.querySelectorAll("[data-step]"), playBtn = root.querySelector("[data-play]");
  let step = 0, auto = !reduce, stepT = 0;
  const STEP_S = 5.5;
  const setStep = (i) => {
    step = i;
    stepT = 0;
    stepBtns.forEach((b) => b.setAttribute("aria-pressed", +b.dataset.step === i));
    capA.innerHTML = `<b>A${i + 1}.</b> ${CAP_A[i]}`;
    capB.innerHTML = `<b>B${i + 1}.</b> ${CAP_B[i]}`;
    drawB();
  };
  stepBtns.forEach((b) => (b.onclick = () => { auto = false; playBtn.textContent = "▶ play"; setStep(+b.dataset.step); }));
  playBtn.onclick = () => { auto = !auto; playBtn.textContent = auto ? "❚❚ pause" : "▶ play"; };

  // ---- channel A: front view, the guide traverses, the wire follows; a stall at 0.86 of the slot
  const sL = 94, sR = 326, yCoil = 112, yTip = 225, LAG = 6, TH = 10;   // TH px = 0.5 mm (schematic)
  let ta = 0, xc = 110, stall = 0, stalled = false, over = 0, hist = [], evOn = false;
  const xn = (t) => {                              // triangle wave over the slot, period 9 s
    const u = (t % 9) / 9, s = u < 0.5 ? u * 2 : 2 - u * 2;
    return 100 + s * 220;
  };
  function drawA(dt) {
    ta += dt;
    const x = xn(ta), dir = xn(ta + 0.01) >= x ? 1 : -1;
    const pos = (x - sL) / (sR - sL);
    if (dir > 0 && pos > 0.86 && !stalled && stall <= 0) { stall = 1.7; stalled = true; }
    if (dir < 0) stalled = false;
    if (stall > 0) stall -= dt;
    else xc += (x - dir * LAG - xc) * Math.min(1, dt * 7);
    const dev = xc - x + dir * LAG;
    over = Math.abs(dev) > TH ? over + dt : 0;
    evOn = over >= 0.3;
    hist.push({ t: ta, dev, ev: evOn });
    while (hist.length && hist[0].t < ta - 9) hist.shift();

    let s = `<rect width="420" height="285" fill="${C.dark}"/>`;
    s += `<rect x="80" y="20" width="14" height="100" fill="${C.flange}"/><rect x="326" y="20" width="14" height="100" fill="${C.flange}"/>`;
    s += `<rect x="${sL}" y="50" width="${sR - sL}" height="${yCoil - 50}" fill="${C.copper}"/>`;
    for (let i = sL + 6; i < sR; i += 6) s += `<line x1="${i}" y1="50" x2="${i}" y2="${yCoil}" stroke="${C.copperD}" stroke-width="1"/>`;
    s += `<path d="M${x - 12} 250 L${x} ${yTip} L${x + 12} 250 Z" fill="${C.brass}"/><rect x="${x - 14}" y="250" width="28" height="35" fill="${C.brass}"/>`;
    const wire = `<line x1="${xc}" y1="${yCoil}" x2="${x}" y2="${yTip}" stroke="${step >= 1 ? "#fff8ec" : "#e7a56a"}" stroke-width="${step >= 1 ? 2.4 : 2}"/>`;
    if (step === 0) {
      s += wire + `<rect x="${sL}" y="124" width="${sR - sL}" height="92" fill="none" stroke="${C.green}" stroke-width="1.8" stroke-dasharray="6 4"/>`;
      s += txt(sL + 4, 140, "analysis band", { fill: C.green }) + txt(x + 18, 270, "guide", { fill: C.brass });
    } else {
      s += `<rect width="420" height="285" fill="#000" opacity="0.78"/>` + wire;
      s += txt(10, 18, "residual = frame − background", { fill: "#bbb" });
    }
    const at = (y) => xc + ((x - xc) * (y - yCoil)) / (yTip - yCoil);
    if (step >= 2) for (let y = 130; y <= 210; y += 10) s += `<circle cx="${at(y).toFixed(1)}" cy="${y}" r="2.8" fill="#6fb3ff"/>`;
    if (step >= 3) {
      s += `<line x1="${xc}" y1="${yCoil - 14}" x2="${x}" y2="${yTip}" stroke="#6fb3ff" stroke-width="1.2" stroke-dasharray="5 4"/>`;
      s += `<circle cx="${xc}" cy="${yCoil}" r="4" fill="none" stroke="#fff" stroke-width="1.5"/>` + txt(xc - 8, yCoil - 18, "x<tspan baseline-shift='sub' font-size='8'>c</tspan>", { fill: "#fff", anchor: "end" });
      s += `<line x1="${x}" y1="${yTip}" x2="${x}" y2="${yCoil + 10}" stroke="${C.purple}" stroke-dasharray="3 3"/>`;
      s += `<line x1="${xc}" y1="${yCoil + 10}" x2="${x}" y2="${yCoil + 10}" stroke="#c99bea" stroke-width="2"/>`;
      s += txt((xc + x) / 2, yCoil + 26, "λ", { fill: "#c99bea", anchor: "middle", size: 14, w: 600 });
      s += txt(x + 8, yTip + 4, "x<tspan baseline-shift='sub' font-size='8'>n</tspan>", { fill: "#fff" });
    }
    if (step >= 4) {
      const y0 = 292, hh = 34, mid = y0 + hh / 2, sc = (hh / 2 - 2) / 40;
      s += `<rect x="0" y="${y0}" width="420" height="${hh}" fill="${C.card}" stroke="${C.line}"/>`;
      s += `<rect x="0" y="${mid - TH * sc}" width="420" height="${2 * TH * sc}" fill="${C.green}" opacity="0.15"/>`;
      const X = (t) => 420 - ((ta - t) / 9) * 420;
      let pts = "";
      for (const p of hist) pts += `${X(p.t).toFixed(1)},${(mid - clamp(p.dev, -40, 40) * sc).toFixed(1)} `;
      for (const p of hist) if (p.ev) s += `<rect x="${X(p.t).toFixed(1)}" y="${y0}" width="2.5" height="${hh}" fill="${C.red}" opacity="0.25"/>`;
      s += `<polyline points="${pts}" fill="none" stroke="${C.purple}" stroke-width="1.6"/>`;
      s += txt(4, y0 + 10, "Δλ, last 9 s · band ±0.5 mm", { size: 9, fill: C.muted });
      if (evOn) s += `<rect x="250" y="8" width="160" height="22" rx="11" fill="${C.red}"/>` + txt(330, 23, "DISPLACEMENT EVENT", { fill: "#fff", anchor: "middle", w: 600, size: 10 });
    }
    A.innerHTML = s;
  }

  // ---- channel B: profile silhouette, 10 turns, one gap between turns 6 and 7
  const r = 17, P = 34, GP = 14, cy = 120, cx = Array.from({ length: 10 }, (_, i) => 50 + i * P + (i >= 6 ? GP : 0));
  const xs = [], ys = [];
  for (let px = 30; px <= 390; px += 1) {
    let y = cy;
    for (const c of cx) if (Math.abs(px - c) < r) y = Math.min(y, cy - Math.sqrt(r * r - (px - c) ** 2));
    xs.push(px); ys.push(y);
  }
  const contour = xs.map((x, i) => `${x},${ys[i].toFixed(1)}`).join(" ");
  function drawB() {
    const binary = step >= 1;
    let s = `<rect width="420" height="330" fill="${binary ? "#fff" : "#e6e1d6"}"/>`;
    if (!binary) s += `<rect x="0" y="0" width="420" height="330" fill="url(#plate)"/>`;
    const fill = binary ? "#111" : C.copper, edge = binary ? "#111" : C.copperD;
    s += `<rect x="30" y="${cy}" width="360" height="70" fill="${binary ? "#111" : "#7a4a22"}"/>`;
    for (const c of cx) s += `<circle cx="${c}" cy="${cy}" r="${r}" fill="${fill}" stroke="${edge}" stroke-width="1.2"/>`;
    if (!binary) for (const c of cx) s += `<ellipse cx="${c - 5}" cy="${cy - 7}" rx="5" ry="3" fill="#f3c995" opacity="0.7"/>`;
    if (step >= 2) {
      const len = 900;
      s += `<polyline points="${contour}" fill="none" stroke="${C.orange}" stroke-width="2.6" stroke-dasharray="${len}" stroke-dashoffset="${step === 2 && !reduce ? len : 0}">` +
        (step === 2 && !reduce ? `<animate attributeName="stroke-dashoffset" from="${len}" to="0" dur="2.2s" fill="freeze"/>` : "") + `</polyline>`;
    }
    if (step >= 3) {
      for (let i = 0; i < cx.length - 1; i++) {
        const vx = i === 5 ? (cx[5] + r + cx[6] - r) / 2 : (cx[i] + cx[i + 1]) / 2;
        const vy = i === 5 ? cy : cy - Math.sqrt(r * r - ((cx[i + 1] - cx[i]) / 2) ** 2);
        s += `<path d="M${vx - 4} ${vy - 9} h8 l-4 6 z" fill="${C.purple}"/>`;
      }
      // the bisector construction on turn 3
      const c = cx[2], p1 = [c - 14, cy - 10], p2 = [c, cy - r], p3 = [c + 14, cy - 10];
      const bis = (a, b) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; return `<line x1="${mx}" y1="${my}" x2="${c + (mx - c) * -0.9}" y2="${cy + (my - cy) * -0.9}" stroke="${C.blue}" stroke-width="1.2" stroke-dasharray="3 2"/>`; };
      s += `<polyline points="${p1} ${p2} ${p3}" fill="none" stroke="${C.blue}" stroke-width="1.4"/>` + bis(p1, p2) + bis(p2, p3);
      for (const x of cx) s += `<circle cx="${x}" cy="${cy}" r="3.4" fill="${C.blue}" stroke="#fff" stroke-width="1"/>`;
      s += txt(cx[2], cy - 48, "centre = bisectors meet", { fill: C.blue, anchor: "middle", size: 10 });
    }
    if (step >= 4) {
      for (let i = 0; i < cx.length - 1; i++) {
        const gap = i === 5, y = 206 + (i % 2) * 12, col = gap ? C.red : C.green;
        s += `<line x1="${cx[i]}" y1="${y}" x2="${cx[i + 1]}" y2="${y}" stroke="${col}" stroke-width="${gap ? 2.4 : 1.4}"/>`;
        s += `<line x1="${cx[i]}" y1="${y - 4}" x2="${cx[i]}" y2="${y + 4}" stroke="${col}"/><line x1="${cx[i + 1]}" y1="${y - 4}" x2="${cx[i + 1]}" y2="${y + 4}" stroke="${col}"/>`;
      }
      const k = 0.2 / P, G = (k * (P + GP) - 0.2).toFixed(3);
      s += txt(36, 252, `s<tspan baseline-shift='sub' font-size='8'>i</tspan> = ${P} px → G<tspan baseline-shift='sub' font-size='8'>i</tspan> = k·s<tspan baseline-shift='sub' font-size='8'>i</tspan> − d<tspan baseline-shift='sub' font-size='8'>D</tspan> = 0.000 mm  ok`, { fill: C.green, size: 11 });
      s += txt(36, 274, `s<tspan baseline-shift='sub' font-size='8'>6</tspan> = ${P + GP} px → G<tspan baseline-shift='sub' font-size='8'>6</tspan> = ${G} mm &gt; G<tspan baseline-shift='sub' font-size='8'>max</tspan> = 0.042 mm → D<tspan baseline-shift='sub' font-size='8'>6</tspan> = 1`, { fill: C.red, size: 11, w: 600 });
      s += txt(36, 296, `here d_D = 0.2 mm = ${P} px, so k = ${k.toFixed(4)} mm/px`, { fill: C.muted, size: 9.5 });
    }
    s = `<defs><linearGradient id="plate" x1="0" x2="1"><stop offset="0" stop-color="#eeeae0"/><stop offset="1" stop-color="#d9d3c6"/></linearGradient></defs>` + s;
    B.innerHTML = s;
  }

  setStep(0);
  animate(root, (dt) => {
    if (auto) { stepT += dt; if (stepT > STEP_S) setStep((step + 1) % 5); }
    drawA(dt);
  });
}

// ---------------------------------------------------------------------------------------------
// 3. How many pixels per wire: the same profile at the camera's resolution + the measured sweep
// ---------------------------------------------------------------------------------------------
async function pixels() {
  const root = $("x-px");
  if (!root) return;
  const [prof, trk] = await Promise.all([load("profile_sweep"), load("tracker_sweep")]);
  const canvas = root.querySelector("canvas"), ctx = canvas.getContext("2d"), slider = root.querySelector("input"), out = root.querySelector(".x-read");
  const pxList = [...new Set(prof.rows.map((r) => r.px_per_wire))].sort((a, b) => a - b);
  slider.max = pxList.length - 1;
  slider.value = 0;
  const D = 0.2, GAP = 0.06, cx = Array.from({ length: 10 }, (_, i) => 0.18 + i * D + (i >= 6 ? GAP : 0));
  const Wmm = 2.36, Hmm = 0.4, cyy = 0.24;
  const inside = (x, y) => {
    if (y >= cyy && x > 0.06 && x < 2.3) return true;
    for (const c of cx) if ((x - c) ** 2 + (y - cyy) ** 2 < (D / 2) ** 2) return true;
    return false;
  };
  function draw() {
    const n = pxList[+slider.value], k = D / n;
    const w = Math.ceil(Wmm / k), h = Math.ceil(Hmm / k);
    const img = new ImageData(w, h);
    const ss = 4;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let cov = 0;
      for (let a = 0; a < ss; a++) for (let b = 0; b < ss; b++) cov += inside((i + (a + 0.5) / ss) * k, (j + (b + 0.5) / ss) * k);
      cov /= ss * ss;
      const v = 232 * (1 - cov) + 40 * cov, o = 4 * (j * w + i);
      img.data[o] = v; img.data[o + 1] = v * 0.97; img.data[o + 2] = v * 0.92; img.data[o + 3] = 255;
    }
    const off = new OffscreenCanvas(w, h);
    off.getContext("2d").putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
    // where the gap really is
    const sx = canvas.width / Wmm, gx = (cx[5] + D / 2) * sx, gw = GAP * sx;
    ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
    ctx.strokeRect(gx, 4, gw, canvas.height - 8);
    ctx.setLineDash([]);

    const rows = prof.rows.filter((r) => r.px_per_wire === n);
    const mean = (f) => rows.reduce((a, r) => a + (r[f] ?? 0), 0) / rows.length;
    const g6 = rows.find((r) => Math.abs(r.gap_true_mm - GAP) < 1e-9);
    const tr = trk.rows.filter((r) => r.glare === 0 && r.blur_px < 1)
      .reduce((b, r) => (Math.abs(r.px_per_wire - n) < Math.abs(b.px_per_wire - n) ? r : b));
    const turns = mean("centres"), fd = mean("false_defects");
    const ok = turns >= 9.95 && fd <= 0.2 && g6.detect_rate >= 0.99;
    const verdict = n < 6 ? `<span class="bad">gap method fails: the turns are not resolved</span>`
      : ok ? `<span class="ok">gap method reliable</span>` : `<span class="bad">turns found, but false defects or missed gaps</span>`;
    out.innerHTML =
      `<div><span>pixels per wire</span><b>${n}</b><small>k = ${k.toFixed(3)} mm/px${n === 2 ? " · our lab recordings: 1.7–2.0" : n === 10 ? " · thesis target ≥ 10" : ""}</small></div>` +
      `<div><span>turns found (of 10)</span><b>${turns.toFixed(1)}</b></div>` +
      `<div><span>false gap defects / image</span><b>${fd.toFixed(2)}</b></div>` +
      `<div><span>0.06 mm gap detected</span><b>${Math.round(g6.detect_rate * 100)} %</b></div>` +
      `<div><span>channel A: wire position RMSE</span><b>${(tr.pos_rmse_mm * 1000).toFixed(1)} µm</b><small>at ${tr.px_per_wire.toFixed(1)} px/wire</small></div>` +
      "";
    root.querySelector(".x-verdict").innerHTML = `Channel B: ${verdict}. Channel A: <span class="ok">tracks the wire</span> at every scale shown.`;
  }
  slider.oninput = draw;
  draw();
}

// ---------------------------------------------------------------------------------------------
// 4. The closed loop on the Raspberry Pi, driven by the real-time run on T02
// ---------------------------------------------------------------------------------------------
async function loop() {
  const root = $("x-loop");
  if (!root) return;
  const edge = await load("edge");
  const svg = root.querySelector("svg"), run = edge.runtime;
  const [on0, on1] = run.reference_event_s, tDef = run.defect_state_from_s;
  let tBack = null;
  for (let i = 0; i < run.t.length; i++) if (run.t[i] > tDef && run.speed_factor[i] >= 0.999 && run.speed_factor[i - 1] < 0.999) { tBack = run.t[i]; break; }
  const T0 = 26, T1 = 40, x0 = 70, x1 = 870;
  const X = (t) => x0 + ((t - T0) / (T1 - T0)) * (x1 - x0);
  const midY = 205, sc = 26, Yd = (v) => midY - clamp(v, -2, 2) * sc, Ys = (v) => 312 - v * 34;
  const at = (t) => { let i = 0; while (i + 1 < run.t.length && run.t[i + 1] <= t) i++; return i; };
  const fps = edge.variants.find((v) => v.variant === edge.chosen).fps_cm4;

  // static part of the timeline
  let base = `<rect x="${X(on0)}" y="150" width="${X(on1) - X(on0)}" height="170" fill="${C.red}" opacity="0.08"/>`;
  base += `<rect x="${x0}" y="${Yd(0.5)}" width="${x1 - x0}" height="${Yd(-0.5) - Yd(0.5)}" fill="${C.green}" opacity="0.1"/>`;
  base += `<line x1="${x0}" x2="${x1}" y1="${midY}" y2="${midY}" stroke="${C.line}"/>`;
  base += txt(x0 - 8, Yd(0.5) + 4, "+0.5", { anchor: "end", size: 9, fill: C.green }) + txt(x0 - 8, Yd(-0.5) + 4, "−0.5", { anchor: "end", size: 9, fill: C.green });
  base += txt(x0 - 8, 160, "Δλ, mm", { anchor: "end", size: 9, fill: C.muted }) + txt(x0 - 8, Ys(1) + 4, "speed ×1", { anchor: "end", size: 9, fill: C.muted }) + txt(x0 - 8, Ys(0.5) + 4, "×0.5", { anchor: "end", size: 9, fill: C.muted });
  for (let t = T0; t <= T1; t += 2) base += txt(X(t), 330, `${t} s`, { anchor: "middle", size: 9, fill: C.muted });
  const anno = [[on0, "onset (coilcv)", C.ink], [tDef, `DEFECT on the Pi, +${(tDef - on0).toFixed(1)} s`, C.red]];
  if (tBack) anno.push([tBack, "back to ×1", C.green]);
  anno.forEach(([t, s, col], i) => { base += `<line x1="${X(t)}" x2="${X(t)}" y1="${152 + i * 13}" y2="320" stroke="${col}" stroke-dasharray="3 3"/>` + txt(X(t) + 4, 160 + i * 13, `${s} · ${t.toFixed(1)} s`, { size: 9.5, fill: col, w: 600 }); });

  const box = (x, y, w, h, title, sub, col, fillc = C.card) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fillc}" stroke="${col}" stroke-width="1.8"/>` +
    txt(x + w / 2, y + 22, title, { anchor: "middle", w: 600, size: 12, font: "Noto Sans, sans-serif" }) + txt(x + w / 2, y + 40, sub, { anchor: "middle", size: 10, fill: C.muted });
  const flow = (xa, xb, y, u, col) => `<line x1="${xa}" y1="${y}" x2="${xb}" y2="${y}" stroke="${C.ink}" stroke-width="1.4" marker-end="url(#arr)"/>` +
    `<circle cx="${xa + (xb - xa) * u}" cy="${y}" r="4" fill="${col}"/>`;

  let tc = T0, u = 0;
  animate(root, (dt) => {
    tc += dt;
    u = (u + dt * 0.9) % 1;
    if (tc > T1 + 1.5) tc = T0;
    if (reduce) tc = 33;
    const i = at(Math.min(tc, T1)), st = run.status[i], sp = run.speed_factor[i], bad = st === "DEFECT";
    const col = bad ? C.red : C.blue;
    let s = `<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="${C.ink}"/></marker></defs>`;
    s += box(20, 20, 150, 56, "Camera", "front view, ROI", C.ink);
    s += box(240, 14, 240, 68, "Raspberry Pi CM4", `YOLO11n 224 px · ${fps} fps`, col, bad ? "#fbe3e0" : C.card);
    s += txt(360, 74, `${st}${run.dev_mm[i] != null ? ` · Δλ ${run.dev_mm[i] >= 0 ? "+" : ""}${run.dev_mm[i].toFixed(2)} mm` : ""}`, { anchor: "middle", w: 600, size: 10.5, fill: col });
    s += box(550, 20, 160, 56, "Motor control", `spindle + traverse ×${sp.toFixed(2)}`, sp < 0.99 ? C.red : C.ink);
    s += box(760, 20, 120, 56, "Winder", sp < 0.99 ? "slowed down" : "programmed speed", C.ink);
    s += flow(170, 238, 48, u, C.ink) + flow(480, 548, 48, u, col) + flow(710, 758, 48, u, sp < 0.99 ? C.red : C.ink);
    s += `<path d="M820 76 V110 H95 V80" fill="none" stroke="${C.muted}" stroke-width="1.2" stroke-dasharray="5 4" marker-end="url(#arr)"/>`;
    s += txt(458, 126, "the camera sees the result: wire and guide positions", { anchor: "middle", size: 10, fill: C.muted });
    s += base;
    let dots = "", sp_pts = "";
    for (let j = 0; j < run.t.length; j++) {
      const t = run.t[j];
      if (t < T0 || t > T1) continue;
      if (t <= tc) {
        if (run.dev_mm[j] != null) dots += `<circle cx="${X(t).toFixed(1)}" cy="${Yd(run.dev_mm[j]).toFixed(1)}" r="2.3" fill="${run.status[j] === "DEFECT" ? C.red : C.blue}"/>`;
        sp_pts += `${X(t).toFixed(1)},${Ys(run.speed_factor[j]).toFixed(1)} `;
      }
    }
    s += dots + `<polyline points="${sp_pts}" fill="none" stroke="${C.ink}" stroke-width="1.8"/>`;
    s += `<line x1="${X(Math.min(tc, T1))}" x2="${X(Math.min(tc, T1))}" y1="146" y2="320" stroke="${col}" stroke-width="1.5"/>`;
    svg.innerHTML = s;
  });
}

why();
channels();
pixels();
loop();
