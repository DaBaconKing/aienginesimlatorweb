// One canvas: a bare car frame (no body) with the engine, forced induction, transmission,
// driveshaft, differential and both wheels mounted on it. Hovering a part zooms it to the
// center of the canvas with a stat readout; everything else dims.
const ccv = document.getElementById('chassisCanvas'), cCtx = ccv.getContext('2d');
const BASE_W = 900, BASE_H = 300, CX = BASE_W / 2, CY = 150;
(function () { // scale the 900x300 drawing space up to the canvas's real (bigger) pixel size, then for DPR sharpness
  const r = Math.min(2, window.devicePixelRatio || 1), w = ccv.width, h = ccv.height;
  ccv.style.width = w + 'px'; ccv.width = w * r; ccv.height = h * r; cCtx.scale(r, r);
  cCtx.scale(w / BASE_W, h / BASE_H);
})();
const TAU = Math.PI * 2;
const v8Cyls = [
  { bank: -1, p: 0, off: 0, fire: 0 }, { bank: 1, p: 0, off: 0, fire: Math.PI * 3.5 },
  { bank: -1, p: 1, off: Math.PI * 0.5, fire: Math.PI * 2.5 }, { bank: 1, p: 1, off: Math.PI * 0.5, fire: Math.PI },
  { bank: -1, p: 2, off: Math.PI * 1.5, fire: Math.PI * 0.5 }, { bank: 1, p: 2, off: Math.PI * 1.5, fire: Math.PI * 2 },
  { bank: -1, p: 3, off: Math.PI, fire: Math.PI * 3 }, { bank: 1, p: 3, off: Math.PI, fire: Math.PI * 1.5 }
];
const i4Cyls = [
  { bank: 0, p: 0, off: 0, fire: 0 }, { bank: 0, p: 1, off: Math.PI, fire: Math.PI * 3 },
  { bank: 0, p: 2, off: Math.PI, fire: Math.PI }, { bank: 0, p: 3, off: 0, fire: Math.PI * 2 }
];
const gBore = cCtx.createLinearGradient(-17, 0, 17, 0);
gBore.addColorStop(0, '#0a0f1a'); gBore.addColorStop(0.5, '#26334d'); gBore.addColorStop(1, '#0a0f1a');
const gPist = cCtx.createLinearGradient(-15, 0, 15, 0);
gPist.addColorStop(0, '#64748b'); gPist.addColorStop(0.45, '#e2e8f0'); gPist.addColorStop(1, '#64748b');

function drawGear(x, y, r, teeth, ang, col, act) {
  cCtx.save(); cCtx.translate(x, y); cCtx.rotate(ang);
  cCtx.fillStyle = act ? col : '#334155';
  for (let i = 0; i < teeth; i++) { cCtx.rotate(TAU / teeth); cCtx.fillRect(-1.5, -r - 3, 3, 4); }
  cCtx.beginPath(); cCtx.arc(0, 0, r, 0, TAU);
  cCtx.fillStyle = act ? col : '#1e293b'; cCtx.fill();
  cCtx.lineWidth = 1.5; cCtx.strokeStyle = act ? '#f8fafc' : '#475569'; cCtx.stroke();
  cCtx.restore();
}
function pipe(pts, w, col, glow) {
  cCtx.save(); cCtx.lineJoin = 'round'; cCtx.lineCap = 'round';
  if (glow) { cCtx.shadowColor = '#f97316'; cCtx.shadowBlur = glow; }
  [[w, col], [w * 0.28, 'rgba(255,255,255,0.16)']].forEach(([lw, c]) => {
    cCtx.lineWidth = lw; cCtx.strokeStyle = c; cCtx.beginPath(); cCtx.moveTo(pts[0][0], pts[0][1]);
    pts.slice(1).forEach(q => cCtx.lineTo(q[0], q[1])); cCtx.stroke(); cCtx.shadowBlur = 0;
  });
  cCtx.restore();
}
function flow(pts, col, spd, n, t) {
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
  cCtx.fillStyle = col;
  for (let k = 0; k < n; k++) {
    let u = ((k / n + t * spd) % 1) * L, i = 0;
    while (i < seg.length - 1 && u > seg[i]) { u -= seg[i]; i++; }
    const a = pts[i], b = pts[i + 1], f = seg[i] ? u / seg[i] : 0;
    cCtx.beginPath(); cCtx.arc(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 2.3, 0, TAU); cCtx.fill();
  }
}

// ---- component artwork, each drawn in its own small local coordinate space ----
function artEngine() { // cylinder block + crankcase only, local origin near the block's center
  const c = currentCar, I4 = c.cyl === 4, cyls = I4 ? i4Cyls : v8Cyls;
  const load = 0.3 + 0.7 * state.throttle, bRat = Math.max(0, state.boostPsi) / state.maxBoost;
  const tt = Math.max(0, Math.min(1, (state.temp - 160) / 88));
  const ox = I4 ? 202 : 175, oy = I4 ? 170 : 165;
  cCtx.save(); cCtx.translate(-ox, -oy);
  const bg = cCtx.createLinearGradient(0, 192, 0, 244); bg.addColorStop(0, '#26334d'); bg.addColorStop(1, '#0f172a');
  cCtx.beginPath(); cCtx.roundRect(I4 ? 74 : 108, I4 ? 194 : 192, I4 ? 256 : 130, 52, 10);
  cCtx.fillStyle = bg; cCtx.fill();
  cCtx.lineWidth = 2; cCtx.strokeStyle = 'rgb(' + ((56 + 199 * tt) | 0) + ',' + ((189 - 120 * tt) | 0) + ',' + ((248 - 200 * tt) | 0) + ')'; cCtx.stroke();
  for (let p = 3; p >= 0; p--) {
    const cx = I4 ? 100 + p * 68 : 145 + p * 13, cy = I4 ? 218 : 205 + p * 6;
    cyls.filter(q => q.p === p).forEach(q => {
      const tilt = q.bank * 0.66, th = state.crankAngle + q.off;
      const px = cx + Math.sin(th) * 19, py = cy - Math.cos(th) * 19;
      const ax = Math.sin(tilt), ay = -Math.cos(tilt), rx = px - cx, ry = py - cy;
      const wDist = (rx * ax + ry * ay) + Math.sqrt(Math.max(0, 4096 - Math.pow(rx * ay - ry * ax, 2)));
      const cp = (state.crankAngle - q.fire + Math.PI * 8) % (Math.PI * 4);
      const firing = !state.limiterCut && (state.throttle > 0.05 || state.rpm > 700);
      cCtx.save(); cCtx.translate(cx, cy); cCtx.rotate(tilt);
      cCtx.fillStyle = gBore; cCtx.fillRect(-17, -118, 34, 80);
      cCtx.strokeStyle = p === 0 ? '#7c8ba3' : '#334155'; cCtx.lineWidth = 1.5; cCtx.strokeRect(-17, -118, 34, 80);
      cCtx.fillStyle = '#1b2538'; cCtx.fillRect(-20, -131, 40, 14);
      cCtx.fillStyle = '#475569'; for (let k = 0; k < 4; k++) cCtx.fillRect(-20, -130 + k * 3.5, 40, 1.2);
      if (firing && cp < 1.1) {
        const k = 1 - cp / 1.1, r = 10 + 26 * k * (0.6 + bRat * 0.8);
        const g = cCtx.createRadialGradient(0, -114, 0, 0, -114, r * 1.4);
        g.addColorStop(0, 'rgba(255,247,214,' + (0.95 * k * load) + ')');
        g.addColorStop(0.35, 'rgba(251,146,60,' + (0.8 * k * load) + ')'); g.addColorStop(1, 'rgba(239,68,68,0)');
        cCtx.fillStyle = g; cCtx.fillRect(-16, -117, 32, Math.max(0, 106 - wDist));
      }
      cCtx.fillStyle = gPist; cCtx.fillRect(-15, -wDist - 10, 30, 15);
      cCtx.fillStyle = '#0f172a'; cCtx.fillRect(-15, -wDist - 7, 30, 1.3); cCtx.fillRect(-15, -wDist - 4, 30, 1.3);
      cCtx.fillStyle = firing && cp < 0.3 ? '#fff' : '#94a3b8'; cCtx.fillRect(-2, -139, 4, 9);
      cCtx.restore();
      cCtx.lineCap = 'round';
      cCtx.strokeStyle = '#94a3b8'; cCtx.lineWidth = 3.5; cCtx.beginPath();
      cCtx.moveTo(cx + ax * wDist, cy + ay * wDist); cCtx.lineTo(px, py); cCtx.stroke();
      cCtx.strokeStyle = '#64748b'; cCtx.lineWidth = 5; cCtx.beginPath(); cCtx.moveTo(cx, cy); cCtx.lineTo(px, py); cCtx.stroke();
      cCtx.fillStyle = '#e2e8f0'; cCtx.beginPath(); cCtx.arc(px, py, 4.5, 0, TAU); cCtx.fill();
      cCtx.fillStyle = '#334155'; cCtx.strokeStyle = '#94a3b8'; cCtx.lineWidth = 1.5;
      cCtx.beginPath(); cCtx.arc(cx, cy, 7, 0, TAU); cCtx.fill(); cCtx.stroke();
    });
  }
  cCtx.restore();
}
function artTurbo() {
  const bRat = Math.max(0, state.boostPsi) / state.maxBoost, heat = Math.min(1, state.rpm / state.redline * 0.55 + state.throttle * 0.5);
  const spin = Math.min(1, state.turboRpm / 150000);
  const g = cCtx.createRadialGradient(-10, -12, 4, 0, 0, 50);
  g.addColorStop(0, '#3b4a66'); g.addColorStop(1, '#0f172a');
  cCtx.save(); cCtx.shadowColor = '#f97316'; cCtx.shadowBlur = 26 * heat * spin;
  cCtx.beginPath(); cCtx.arc(0, 0, 46, 0, TAU); cCtx.fillStyle = g; cCtx.fill();
  cCtx.lineWidth = 3; cCtx.strokeStyle = bRat > 0.5 ? '#f59e0b' : '#38bdf8'; cCtx.stroke(); cCtx.restore();
  cCtx.beginPath(); cCtx.arc(0, 0, 34, 0, TAU); cCtx.fillStyle = '#0b1220'; cCtx.fill();
  cCtx.save(); cCtx.rotate(state.turboAngle);
  cCtx.fillStyle = 'rgba(203,213,225,' + (1 - spin * 0.45) + ')';
  for (let b = 0; b < 10; b++) { cCtx.rotate(TAU / 10); cCtx.beginPath(); cCtx.moveTo(0, 0); cCtx.lineTo(9, -30); cCtx.lineTo(-3, -31); cCtx.closePath(); cCtx.fill(); }
  cCtx.beginPath(); cCtx.arc(0, 0, 31, 0, TAU); cCtx.fillStyle = 'rgba(186,230,253,' + (spin * 0.22) + ')'; cCtx.fill();
  cCtx.beginPath(); cCtx.arc(0, 0, 5, 0, TAU); cCtx.fillStyle = '#e2e8f0'; cCtx.fill();
  cCtx.restore();
}
function artBlower() {
  const bRat = Math.max(0, state.boostPsi) / state.maxBoost;
  cCtx.save(); cCtx.translate(-77, -65);
  const g = cCtx.createLinearGradient(0, 34, 0, 96);
  g.addColorStop(0, '#94a3b8'); g.addColorStop(0.5, '#cbd5e1'); g.addColorStop(1, '#475569');
  cCtx.save(); cCtx.shadowColor = '#38bdf8'; cCtx.shadowBlur = 16 * bRat;
  cCtx.beginPath(); cCtx.roundRect(0, 0, 154, 62, 8); cCtx.fillStyle = g; cCtx.fill();
  cCtx.lineWidth = 2; cCtx.strokeStyle = bRat > 0.5 ? '#f59e0b' : '#64748b'; cCtx.stroke(); cCtx.restore();
  [[54, 31, 1, 0], [100, 31, -1, Math.PI / 2]].forEach(([x, y, dir, ph]) => {
    cCtx.save(); cCtx.translate(x, y); cCtx.rotate(state.crankAngle * 0.35 * dir + ph);
    cCtx.beginPath(); cCtx.ellipse(0, 0, 7, 27, 0, 0, TAU); cCtx.fillStyle = '#1e293b'; cCtx.fill();
    cCtx.strokeStyle = '#475569'; cCtx.lineWidth = 1.5; cCtx.stroke(); cCtx.restore();
  });
  cCtx.restore();
}
function artTrans() {
  const inGear = (state.mode === 'D' || state.mode === 'M'), ox = 158, oy = 105;
  cCtx.save(); cCtx.translate(-ox, -oy);
  cCtx.strokeStyle = state.tcLocked ? '#22c55e' : '#38bdf8'; cCtx.lineWidth = 2.5; cCtx.strokeRect(16, 57, 40, 76);
  drawGear(30, 79, 12, 8, state.crankAngle * 0.5, '#38bdf8', true);
  drawGear(42, 111, 12, 8, state.transInAngle, state.tcLocked ? '#22c55e' : '#f59e0b', state.mode === 'D' || state.mode === 'M' || state.mode === 'R');
  const gl = [
    { l: 'R', r: 3.40, i: 9, o: 17, a: state.mode === 'R', c: '#f59e0b' },
    { l: '1', r: 4.17, i: 8, o: 18, a: inGear && state.gear === 1, c: '#22c55e' },
    { l: '2', r: 2.34, i: 10, o: 16, a: inGear && state.gear === 2, c: '#22c55e' },
    { l: '3', r: 1.52, i: 12, o: 14, a: inGear && state.gear === 3, c: '#22c55e' },
    { l: '4', r: 1.14, i: 13, o: 13, a: inGear && state.gear === 4, c: '#22c55e' },
    { l: '5', r: 0.87, i: 15, o: 11, a: inGear && state.gear === 5, c: '#22c55e' },
    { l: '6', r: 0.69, i: 16, o: 10, a: inGear && state.gear === 6, c: '#22c55e' }
  ];
  gl.forEach((g, idx) => {
    const gx = 76 + idx * 28;
    drawGear(gx, 72, g.i, Math.round(g.i * 0.8), state.transInAngle, g.c, g.a);
    drawGear(gx, 118, g.o, Math.round(g.o * 0.8), -state.transOutAngle * (g.r / 1.5), g.c, g.a);
    cCtx.fillStyle = g.a ? g.c : '#64748b'; cCtx.font = g.a ? 'bold 10px sans-serif' : '9px sans-serif';
    cCtx.textAlign = 'center'; cCtx.fillText(g.l, gx, 152);
  });
  cCtx.restore();
}
function artDiff() {
  const r1 = 20, r2 = 13, ang = -state.transOutAngle;
  drawGear(0, 0, r1, 16, ang, '#64748b', true);
  drawGear(0, -r1 - r2 + 4, r2, 10, ang * (r1 / r2), '#64748b', true);
}
function artShaft(len) {
  const now = performance.now() / 1000;
  cCtx.save(); cCtx.strokeStyle = '#64748b'; cCtx.lineWidth = 7; cCtx.lineCap = 'round';
  cCtx.beginPath(); cCtx.moveTo(-len, 0); cCtx.lineTo(len, 0); cCtx.stroke();
  cCtx.strokeStyle = '#1b2538'; cCtx.lineWidth = 7; cCtx.setLineDash([5, 6]);
  cCtx.lineDashOffset = -now * (state.outRpm || 0) * 0.4;
  cCtx.beginPath(); cCtx.moveTo(-len, 0); cCtx.lineTo(len, 0); cCtx.stroke(); cCtx.setLineDash([]);
  [-len, len].forEach(x => { cCtx.beginPath(); cCtx.arc(x, 0, 9, 0, TAU); cCtx.fillStyle = '#334155'; cCtx.fill(); cCtx.strokeStyle = '#94a3b8'; cCtx.lineWidth = 2; cCtx.stroke(); });
  cCtx.restore();
}
function artWheel(rimR) {
  const blur = Math.min(1, Math.max(0, (Math.abs(state.speedMph) - 25) / 90));
  const h = Math.max(0, Math.min(1, (state.rotorTemp - 250) / 1000));
  cCtx.save();
  const g = cCtx.createRadialGradient(0, 0, rimR, 0, 0, 76);
  g.addColorStop(0, '#1a2233'); g.addColorStop(0.85, '#0b101b'); g.addColorStop(1, '#1e293b');
  cCtx.beginPath(); cCtx.arc(0, 0, 74, 0, TAU); cCtx.fillStyle = g; cCtx.fill();
  cCtx.lineWidth = 1.5; cCtx.strokeStyle = '#334155'; cCtx.stroke();
  cCtx.rotate(state.wheelAngle);
  cCtx.strokeStyle = '#2b3750'; cCtx.lineWidth = 2;
  for (let t = 0; t < 24; t++) { cCtx.rotate(TAU / 24); cCtx.beginPath(); cCtx.moveTo(67, 0); cCtx.lineTo(74, 0); cCtx.stroke(); }
  cCtx.beginPath(); cCtx.arc(0, 0, rimR, 0, TAU); cCtx.strokeStyle = currentCar.rimColor; cCtx.lineWidth = 4; cCtx.stroke();
  cCtx.save(); cCtx.shadowColor = '#ef4444'; cCtx.shadowBlur = h * 26;
  cCtx.beginPath(); cCtx.arc(0, 0, rimR - 9, 0, TAU);
  cCtx.fillStyle = 'rgb(' + ((71 + 184 * h) | 0) + ',' + ((85 - 40 * h) | 0) + ',' + ((105 - 90 * h) | 0) + ')'; cCtx.fill(); cCtx.restore();
  cCtx.fillStyle = 'rgba(0,0,0,0.45)';
  for (let k = 0; k < 14; k++) { cCtx.rotate(TAU / 14); cCtx.beginPath(); cCtx.arc(rimR - 20, 0, 1.8, 0, TAU); cCtx.fill(); }
  cCtx.strokeStyle = currentCar.rimColor; cCtx.globalAlpha = 1 - blur * 0.8; cCtx.lineWidth = 6;
  for (let s = 0; s < 5; s++) { cCtx.rotate(TAU / 5); cCtx.beginPath(); cCtx.moveTo(0, 0); cCtx.lineTo(rimR - 2, 0); cCtx.stroke(); }
  cCtx.globalAlpha = blur * 0.3; cCtx.fillStyle = currentCar.rimColor; cCtx.beginPath(); cCtx.arc(0, 0, rimR - 2, 0, TAU); cCtx.fill();
  cCtx.globalAlpha = 1; cCtx.beginPath(); cCtx.arc(0, 0, 10, 0, TAU); cCtx.fillStyle = '#38bdf8'; cCtx.fill();
  cCtx.restore();
  cCtx.fillStyle = state.brake > 0.1 ? '#ef4444' : '#b91c1c'; cCtx.fillRect(-(rimR - 8), -20, 16, 40);
}

// ---- part registry: where each component sits on the frame, and how it hovers ----
const nf = (v, d) => (v == null || isNaN(v)) ? '-' : v.toFixed(d);
function parts() {
  const c = currentCar;
  return [
    { id: 'engine', shape: 'rect', x: 300, y: 150, hw: 95, hh: 85, base: 0.3, hover: 0.85,
      draw: artEngine, label: () => [c.name, Math.round(state.rpm).toLocaleString() + ' RPM  •  ' + Math.round(state.wheelHp) + ' whp'] },
    { id: 'induct', shape: 'circle', x: 430, y: 95, r: 46, base: 0.55, hover: 2.0,
      draw: c.blower ? artBlower : artTurbo,
      label: () => c.blower ? ['SUPERCHARGER', (state.rpm / 1000).toFixed(1) + 'k drive RPM  •  ' + nf(state.boostPsi, 1) + ' PSI']
                            : ['TURBOCHARGER', Math.round(state.turboRpm / 1000) + 'k RPM  •  ' + nf(state.boostPsi, 1) + ' PSI'] },
    { id: 'trans', shape: 'rect', x: 560, y: 170, hw: 145, hh: 50, base: 0.36, hover: 1.05,
      draw: artTrans, label: () => ['TRANSMISSION', (state.mode === 'R' ? 'REVERSE' : (state.mode === 'D' || state.mode === 'M') ? 'GEAR ' + state.gear : state.mode) + '  •  TC ' + (state.tcLocked ? 'Locked' : 'Slip')] },
    { id: 'shaft', shape: 'rect', x: 665, y: 196, hw: 55, hh: 18, base: 1, hover: 1,
      draw: () => artShaft(55), label: () => ['DRIVESHAFT', Math.round(Math.abs(state.outRpm || 0)) + ' RPM'] },
    { id: 'diff', shape: 'circle', x: 760, y: 170, r: 24, base: 1, hover: 2.6,
      draw: artDiff, label: () => ['DIFFERENTIAL', c.finalDrive.toFixed(2) + ' : 1 final drive'] },
    { id: 'wheelF', shape: 'circle', x: 140, y: 232, r: 68 - c.tireProfile, base: 1, hover: 1.7, inPlace: true,
      draw: () => artWheel(68 - c.tireProfile), label: () => ['FRONT WHEEL', Math.round(state.rotorTemp) + '°F rotor'] },
    { id: 'wheelR', shape: 'circle', x: 760, y: 232, r: 68 - c.tireProfile, base: 1, hover: 1.7, inPlace: true,
      draw: () => artWheel(68 - c.tireProfile), label: () => ['REAR WHEEL', Math.round(state.speedMph) + ' mph  •  ' + Math.round(state.rotorTemp) + '°F'] }
  ];
}

let hoverId = null;
ccv.addEventListener('mousemove', e => {
  const rect = ccv.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (BASE_W / rect.width), my = (e.clientY - rect.top) * (BASE_H / rect.height);
  let hit = null;
  for (const p of parts()) {
    if (p.shape === 'circle') { if (Math.hypot(mx - p.x, my - p.y) <= p.r * p.base + 8) hit = p.id; }
    else { if (Math.abs(mx - p.x) <= p.hw * p.base + 8 && Math.abs(my - p.y) <= p.hh * p.base + 8) hit = p.id; }
  }
  ccv.style.cursor = hit ? 'pointer' : 'default'; hoverId = hit;
});
ccv.addEventListener('mouseleave', () => { hoverId = null; });

function drawFrame() {
  cCtx.strokeStyle = '#26334d'; cCtx.lineWidth = 3;
  cCtx.strokeRect(60, 65, 780, 150);
  cCtx.beginPath(); cCtx.moveTo(300, 65); cCtx.lineTo(300, 215); cCtx.moveTo(620, 65); cCtx.lineTo(620, 215); cCtx.stroke();
  cCtx.strokeStyle = '#1b2538'; cCtx.lineWidth = 2;
  cCtx.beginPath(); cCtx.moveTo(40, 290); cCtx.lineTo(860, 290); cCtx.stroke();
  // static plumbing / connecting lines (don't move on hover, so parts stay visually linked)
  const c = currentCar, I4 = c.cyl === 4, bRat = Math.max(0, state.boostPsi) / state.maxBoost, now = performance.now() / 1000;
  const heat = Math.min(1, state.rpm / state.redline * 0.55 + state.throttle * 0.5);
  const exCol = 'rgb(' + ((71 + heat * 184) | 0) + ',' + ((85 - heat * 35) | 0) + ',' + ((105 - heat * 90) | 0) + ')';
  const fl = 0.25 + state.rpm / state.redline * 1.1;
  if (c.blower) {
    pipe([[353, 95], [353, 70], [300, 50], [250, 60]], 8, exCol, heat > 0.3 ? heat * 12 : 0);
    pipe([[430, 141], [430, 180], [330, 195]], 10, bRat > 0.05 ? '#38bdf8' : '#334155');
    if (bRat > 0.03) flow([[430, 141], [430, 180], [330, 195]], '#e0f2fe', fl, 5, now);
    cCtx.save(); cCtx.strokeStyle = '#0b1220'; cCtx.lineWidth = 5; cCtx.setLineDash([6, 5]); cCtx.lineDashOffset = -now * state.rpm * 0.03;
    cCtx.beginPath(); cCtx.moveTo(370, 60); cCtx.lineTo(395, 130); cCtx.stroke(); cCtx.setLineDash([]); cCtx.restore();
  } else {
    pipe([[365, 108], [395, 95]], 9, exCol, heat > 0.3 ? heat * 12 : 0); flow([[365, 108], [395, 95]], 'rgba(251,191,36,0.9)', fl, 4, now);
    const inPts = [[430, 68], [430, 50], [330, 50], [300, 70]];
    pipe(inPts, 7, bRat > 0.05 ? '#38bdf8' : '#334155'); if (bRat > 0.03) flow(inPts, '#e0f2fe', fl, 5, now);
  }
  pipe([[602, 170], [628, 185]], 5, '#475569'); // trans -> shaft
  pipe([[710, 196], [736, 185]], 5, '#475569'); // shaft -> diff
  pipe([[780, 185], [760, 215]], 6, '#475569'); // diff -> rear wheel (half-shaft)
  cCtx.strokeStyle = '#334155'; cCtx.lineWidth = 2; cCtx.setLineDash([6, 4]);
  cCtx.beginPath(); cCtx.moveTo(140, 232 - (68 - c.tireProfile)); cCtx.lineTo(300, 150); cCtx.stroke(); cCtx.setLineDash([]);
}

function drawChassis() {
  cCtx.clearRect(0, 0, BASE_W, BASE_H);
  drawFrame();
  const list = parts(), hp = list.find(p => p.id === hoverId);
  list.forEach(p => {
    if (p === hp) return;
    cCtx.save(); cCtx.translate(p.x, p.y); cCtx.scale(p.base, p.base); p.draw(); cCtx.restore();
  });
  if (hp) {
    cCtx.fillStyle = 'rgba(5,8,14,0.72)'; cCtx.fillRect(0, 0, BASE_W, BASE_H);
    const tx = hp.inPlace ? hp.x : CX, ty = hp.inPlace ? hp.y : CY;
    cCtx.save(); cCtx.translate(tx, ty); cCtx.scale(hp.hover, hp.hover); hp.draw(); cCtx.restore();
    cCtx.save(); cCtx.translate(tx, ty); cCtx.scale(hp.hover, hp.hover);
    if (hp.shape === 'circle') { cCtx.beginPath(); cCtx.arc(0, 0, hp.r + 6, 0, TAU); cCtx.strokeStyle = '#38bdf8'; cCtx.lineWidth = 1.5 / hp.hover; cCtx.stroke(); }
    cCtx.restore();
    const [title, stat] = hp.label();
    const bw = Math.max(170, title.length * 7.5 + 20);
    cCtx.fillStyle = 'rgba(19,27,46,0.95)'; cCtx.strokeStyle = '#38bdf8'; cCtx.lineWidth = 1.5;
    cCtx.beginPath(); cCtx.roundRect(BASE_W / 2 - bw / 2, 14, bw, 42, 8); cCtx.fill(); cCtx.stroke();
    cCtx.textAlign = 'center'; cCtx.fillStyle = '#38bdf8'; cCtx.font = 'bold 12px sans-serif'; cCtx.fillText(title, BASE_W / 2, 31);
    cCtx.fillStyle = '#cbd5e1'; cCtx.font = '11px sans-serif'; cCtx.fillText(stat, BASE_W / 2, 47);
  }
  cCtx.fillStyle = '#475569'; cCtx.font = '9px sans-serif'; cCtx.textAlign = 'center';
  cCtx.fillText('hover a part to inspect it', BASE_W / 2, BASE_H - 6);
}