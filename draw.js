const eCv = document.getElementById('engineCanvas'), dCv = document.getElementById('drivetrainCanvas');
const eCtx = eCv.getContext('2d'), dCtx = dCv.getContext('2d');
(function () { // crisp on retina screens
  const r = Math.min(2, window.devicePixelRatio || 1);
  [[eCv, eCtx], [dCv, dCtx]].forEach(([c, x]) => { const w = c.width, h = c.height; c.style.width = w + 'px'; c.width = w * r; c.height = h * r; x.scale(r, r); });
})();
const TAU = Math.PI * 2;
const v8Cyls = [
  { bank: -1, p: 0, off: 0, fire: 0 }, { bank: 1, p: 0, off: 0, fire: Math.PI * 3.5 },
  { bank: -1, p: 1, off: Math.PI * 0.5, fire: Math.PI * 2.5 }, { bank: 1, p: 1, off: Math.PI * 0.5, fire: Math.PI },
  { bank: -1, p: 2, off: Math.PI * 1.5, fire: Math.PI * 0.5 }, { bank: 1, p: 2, off: Math.PI * 1.5, fire: Math.PI * 2 },
  { bank: -1, p: 3, off: Math.PI, fire: Math.PI * 3 }, { bank: 1, p: 3, off: Math.PI, fire: Math.PI * 1.5 }
];
const i4Cyls = [ // 1-3-4-2 firing order, flat crank
  { bank: 0, p: 0, off: 0, fire: 0 }, { bank: 0, p: 1, off: Math.PI, fire: Math.PI * 3 },
  { bank: 0, p: 2, off: Math.PI, fire: Math.PI }, { bank: 0, p: 3, off: 0, fire: Math.PI * 2 }
];
const gBore = eCtx.createLinearGradient(-17, 0, 17, 0);
gBore.addColorStop(0, '#0a0f1a'); gBore.addColorStop(0.5, '#26334d'); gBore.addColorStop(1, '#0a0f1a');
const gPist = eCtx.createLinearGradient(-15, 0, 15, 0);
gPist.addColorStop(0, '#64748b'); gPist.addColorStop(0.45, '#e2e8f0'); gPist.addColorStop(1, '#64748b');

function drawGear(ctx, x, y, r, teeth, ang, col, act) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = act ? col : '#334155';
  for (let i = 0; i < teeth; i++) { ctx.rotate(TAU / teeth); ctx.fillRect(-1.5, -r - 3, 3, 4); }
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = act ? col : '#1e293b'; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = act ? '#f8fafc' : '#475569'; ctx.stroke();
  ctx.restore();
}

function pipe(pts, w, col, glow) {
  eCtx.save(); eCtx.lineJoin = 'round'; eCtx.lineCap = 'round';
  if (glow) { eCtx.shadowColor = '#f97316'; eCtx.shadowBlur = glow; }
  [[w, col], [w * 0.28, 'rgba(255,255,255,0.16)']].forEach(([lw, c]) => {
    eCtx.lineWidth = lw; eCtx.strokeStyle = c; eCtx.beginPath(); eCtx.moveTo(pts[0][0], pts[0][1]);
    pts.slice(1).forEach(q => eCtx.lineTo(q[0], q[1])); eCtx.stroke(); eCtx.shadowBlur = 0;
  });
  eCtx.restore();
}

function flow(pts, col, spd, n, t) { // dots travelling along a polyline
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
  eCtx.fillStyle = col;
  for (let k = 0; k < n; k++) {
    let u = ((k / n + t * spd) % 1) * L, i = 0;
    while (i < seg.length - 1 && u > seg[i]) { u -= seg[i]; i++; }
    const a = pts[i], b = pts[i + 1], f = u / seg[i];
    eCtx.beginPath(); eCtx.arc(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 2.3, 0, TAU); eCtx.fill();
  }
}

function drawTurbo(tx, ty, bRat, heat) {
  const spin = Math.min(1, state.turboRpm / 150000);
  const g = eCtx.createRadialGradient(tx - 10, ty - 12, 4, tx, ty, 50);
  g.addColorStop(0, '#3b4a66'); g.addColorStop(1, '#0f172a');
  eCtx.save(); eCtx.shadowColor = '#f97316'; eCtx.shadowBlur = 26 * heat * spin;
  eCtx.beginPath(); eCtx.arc(tx, ty, 46, 0, TAU); eCtx.fillStyle = g; eCtx.fill();
  eCtx.lineWidth = 3; eCtx.strokeStyle = bRat > 0.5 ? '#f59e0b' : '#38bdf8'; eCtx.stroke(); eCtx.restore();
  eCtx.beginPath(); eCtx.arc(tx, ty, 34, 0, TAU); eCtx.fillStyle = '#0b1220'; eCtx.fill();
  eCtx.save(); eCtx.translate(tx, ty); eCtx.rotate(state.turboAngle);
  eCtx.fillStyle = 'rgba(203,213,225,' + (1 - spin * 0.45) + ')';
  for (let b = 0; b < 10; b++) {
    eCtx.rotate(TAU / 10); eCtx.beginPath(); eCtx.moveTo(0, 0); eCtx.lineTo(9, -30); eCtx.lineTo(-3, -31); eCtx.closePath(); eCtx.fill();
  }
  eCtx.beginPath(); eCtx.arc(0, 0, 31, 0, TAU); eCtx.fillStyle = 'rgba(186,230,253,' + (spin * 0.22) + ')'; eCtx.fill();
  eCtx.beginPath(); eCtx.arc(0, 0, 5, 0, TAU); eCtx.fillStyle = '#e2e8f0'; eCtx.fill();
  eCtx.restore();
}

function drawBlower(bRat, now) {
  const run = [[165, 96], [165, 150]];
  pipe(run, 16, bRat > 0.05 ? '#38bdf8' : '#334155'); if (bRat > 0.03) flow(run, '#e0f2fe', 0.8, 3, now);
  eCtx.save(); eCtx.strokeStyle = '#0b1220'; eCtx.lineWidth = 5; eCtx.setLineDash([7, 5]); eCtx.lineDashOffset = -now * state.rpm * 0.03;
  eCtx.beginPath(); eCtx.moveTo(260, 65); eCtx.lineTo(256, 215); eCtx.moveTo(280, 65); eCtx.lineTo(284, 215); eCtx.stroke(); eCtx.restore();
  eCtx.fillStyle = '#64748b'; eCtx.fillRect(236, 61, 24, 8);
  [[270, 65, 10], [270, 215, 14]].forEach(([x, y, r]) => {
    eCtx.save(); eCtx.translate(x, y); eCtx.rotate(state.crankAngle * 0.35);
    eCtx.beginPath(); eCtx.arc(0, 0, r, 0, TAU); eCtx.fillStyle = '#334155'; eCtx.fill(); eCtx.strokeStyle = '#94a3b8'; eCtx.lineWidth = 2; eCtx.stroke();
    eCtx.beginPath(); eCtx.moveTo(-r + 3, 0); eCtx.lineTo(r - 3, 0); eCtx.stroke(); eCtx.restore();
  });
  const g = eCtx.createLinearGradient(0, 34, 0, 96);
  g.addColorStop(0, '#94a3b8'); g.addColorStop(0.5, '#cbd5e1'); g.addColorStop(1, '#475569');
  eCtx.save(); eCtx.shadowColor = '#38bdf8'; eCtx.shadowBlur = 16 * bRat;
  eCtx.beginPath(); eCtx.roundRect(88, 34, 154, 62, 8); eCtx.fillStyle = g; eCtx.fill();
  eCtx.lineWidth = 2; eCtx.strokeStyle = bRat > 0.5 ? '#f59e0b' : '#64748b'; eCtx.stroke(); eCtx.restore();
  [[142, 1, 0], [188, -1, Math.PI / 2]].forEach(([x, dir, ph]) => { // two meshing bi-lobe rotors
    eCtx.save(); eCtx.translate(x, 65); eCtx.rotate(state.crankAngle * 0.35 * dir + ph);
    eCtx.beginPath(); eCtx.ellipse(0, 0, 7, 27, 0, 0, TAU); eCtx.fillStyle = '#1e293b'; eCtx.fill();
    eCtx.strokeStyle = '#475569'; eCtx.lineWidth = 1.5; eCtx.stroke(); eCtx.restore();
  });
}

function drawAll() {
  const c = currentCar, I4 = c.cyl === 4, cyls = I4 ? i4Cyls : v8Cyls, now = performance.now() / 1000;
  const load = 0.3 + 0.7 * state.throttle, bRat = Math.max(0, state.boostPsi) / state.maxBoost;
  const heat = Math.min(1, state.rpm / state.redline * 0.55 + state.throttle * 0.5);
  const tt = Math.max(0, Math.min(1, (state.temp - 160) / 88));
  eCtx.clearRect(0, 0, 460, 275);

  // crankcase, outlined by coolant temperature (blue -> red)
  const bg = eCtx.createLinearGradient(0, 192, 0, 244); bg.addColorStop(0, '#26334d'); bg.addColorStop(1, '#0f172a');
  eCtx.beginPath(); eCtx.roundRect(I4 ? 74 : 108, I4 ? 194 : 192, I4 ? 256 : 130, 52, 10);
  eCtx.fillStyle = bg; eCtx.fill();
  eCtx.lineWidth = 2; eCtx.strokeStyle = 'rgb(' + ((56 + 199 * tt) | 0) + ',' + ((189 - 120 * tt) | 0) + ',' + ((248 - 200 * tt) | 0) + ')'; eCtx.stroke();

  for (let p = 3; p >= 0; p--) {
    const cx = I4 ? 100 + p * 68 : 145 + p * 13, cy = I4 ? 218 : 205 + p * 6;
    cyls.filter(q => q.p === p).forEach(q => {
      const tilt = q.bank * 0.66, th = state.crankAngle + q.off;
      const px = cx + Math.sin(th) * 19, py = cy - Math.cos(th) * 19;
      const ax = Math.sin(tilt), ay = -Math.cos(tilt), rx = px - cx, ry = py - cy;
      const wDist = (rx * ax + ry * ay) + Math.sqrt(Math.max(0, 4096 - Math.pow(rx * ay - ry * ax, 2)));
      const cp = (state.crankAngle - q.fire + Math.PI * 8) % (Math.PI * 4);
      const firing = !state.limiterCut && (state.throttle > 0.05 || state.rpm > 700);
      eCtx.save(); eCtx.translate(cx, cy); eCtx.rotate(tilt);
      eCtx.fillStyle = gBore; eCtx.fillRect(-17, -118, 34, 80);
      eCtx.strokeStyle = p === 0 ? '#7c8ba3' : '#334155'; eCtx.lineWidth = 1.5; eCtx.strokeRect(-17, -118, 34, 80);
      eCtx.fillStyle = '#1b2538'; eCtx.fillRect(-20, -131, 40, 14);
      eCtx.fillStyle = '#475569'; for (let k = 0; k < 4; k++) eCtx.fillRect(-20, -130 + k * 3.5, 40, 1.2);
      if (firing && cp < 1.1) { // combustion flash, bigger with load and boost
        const k = 1 - cp / 1.1, r = 10 + 26 * k * (0.6 + bRat * 0.8);
        const g = eCtx.createRadialGradient(0, -114, 0, 0, -114, r * 1.4);
        g.addColorStop(0, 'rgba(255,247,214,' + (0.95 * k * load) + ')');
        g.addColorStop(0.35, 'rgba(251,146,60,' + (0.8 * k * load) + ')'); g.addColorStop(1, 'rgba(239,68,68,0)');
        eCtx.fillStyle = g; eCtx.fillRect(-16, -117, 32, Math.max(0, 106 - wDist));
      }
      eCtx.fillStyle = gPist; eCtx.fillRect(-15, -wDist - 10, 30, 15);
      eCtx.fillStyle = '#0f172a'; eCtx.fillRect(-15, -wDist - 7, 30, 1.3); eCtx.fillRect(-15, -wDist - 4, 30, 1.3);
      eCtx.fillStyle = firing && cp < 0.3 ? '#fff' : '#94a3b8'; eCtx.fillRect(-2, -139, 4, 9); // spark plug
      eCtx.restore();
      eCtx.lineCap = 'round';
      eCtx.strokeStyle = '#94a3b8'; eCtx.lineWidth = 3.5; eCtx.beginPath();
      eCtx.moveTo(cx + ax * wDist, cy + ay * wDist); eCtx.lineTo(px, py); eCtx.stroke();
      eCtx.strokeStyle = '#64748b'; eCtx.lineWidth = 5; eCtx.beginPath(); eCtx.moveTo(cx, cy); eCtx.lineTo(px, py); eCtx.stroke();
      eCtx.fillStyle = '#e2e8f0'; eCtx.beginPath(); eCtx.arc(px, py, 4.5, 0, TAU); eCtx.fill();
      eCtx.fillStyle = '#334155'; eCtx.strokeStyle = '#94a3b8'; eCtx.lineWidth = 1.5;
      eCtx.beginPath(); eCtx.arc(cx, cy, 7, 0, TAU); eCtx.fill(); eCtx.stroke();
    });
  }

  // induction + exhaust plumbing
  const tx = I4 ? 392 : 365, ty = 125, exA = I4 ? [330, 170] : [235, 130];
  const exCol = 'rgb(' + ((71 + heat * 184) | 0) + ',' + ((85 - heat * 35) | 0) + ',' + ((105 - heat * 90) | 0) + ')';
  const exPts = c.blower ? [[70, 116], [46, 136], [6, 136]] : [exA, [tx - 38, ty]], fl = 0.25 + state.rpm / state.redline * 1.1;
  pipe(exPts, 9, exCol, heat > 0.3 ? heat * 14 : 0); flow(exPts, 'rgba(251,191,36,0.9)', fl, 6, now);
  if (c.blower) { drawBlower(bRat, now); }
  else {
    const inPts = I4 ? [[tx, ty - 40], [tx, 48], [100, 48]] : [[tx, ty - 40], [tx, 55], [165, 55], [165, 95]];
    pipe(inPts, 8, bRat > 0.05 ? '#38bdf8' : '#334155');
    if (bRat > 0.03) flow(inPts, '#e0f2fe', fl, 7, now);
    if (I4) { eCtx.fillStyle = '#334155'; eCtx.fillRect(84, 54, 236, 10); for (let p = 0; p < 4; p++) eCtx.fillRect(97 + p * 68, 64, 6, 14); }
    drawTurbo(tx, ty, bRat, heat);
  }
  if (state.bovTimer > 0) {
    const bx = I4 ? tx - 70 : 275;
    eCtx.fillStyle = 'rgba(56,189,248,' + Math.min(1, state.bovTimer * 2) + ')';
    eCtx.beginPath(); eCtx.arc(bx, 42, 14 * (1.4 - state.bovTimer), 0, TAU); eCtx.fill();
    eCtx.fillStyle = '#38bdf8'; eCtx.font = 'bold 10px sans-serif'; eCtx.textAlign = 'center'; eCtx.fillText('BOV VENT!', bx, 24);
  }
  eCtx.fillStyle = '#94a3b8'; eCtx.font = 'bold 10px sans-serif'; eCtx.textAlign = 'center';
  eCtx.fillText(c.name, I4 ? 205 : 170, 264);
  eCtx.fillText(c.induct || '', c.blower ? 163 : tx, c.blower ? 26 : 190);
}

function drawWheel(wx, wy, rimR) {
  const blur = Math.min(1, Math.max(0, (Math.abs(state.speedMph) - 25) / 90));
  const h = Math.max(0, Math.min(1, (state.rotorTemp - 250) / 1000));
  dCtx.save(); dCtx.translate(wx, wy);
  const g = dCtx.createRadialGradient(0, 0, rimR, 0, 0, 76);
  g.addColorStop(0, '#1a2233'); g.addColorStop(0.85, '#0b101b'); g.addColorStop(1, '#1e293b');
  dCtx.beginPath(); dCtx.arc(0, 0, 74, 0, TAU); dCtx.fillStyle = g; dCtx.fill();
  dCtx.lineWidth = 1.5; dCtx.strokeStyle = '#334155'; dCtx.stroke();
  dCtx.rotate(state.wheelAngle);
  dCtx.strokeStyle = '#2b3750'; dCtx.lineWidth = 2;
  for (let t = 0; t < 24; t++) { dCtx.rotate(TAU / 24); dCtx.beginPath(); dCtx.moveTo(67, 0); dCtx.lineTo(74, 0); dCtx.stroke(); }
  dCtx.beginPath(); dCtx.arc(0, 0, rimR, 0, TAU); dCtx.strokeStyle = currentCar.rimColor; dCtx.lineWidth = 4; dCtx.stroke();
  dCtx.save(); dCtx.shadowColor = '#ef4444'; dCtx.shadowBlur = h * 26; // brake rotor glows with heat
  dCtx.beginPath(); dCtx.arc(0, 0, rimR - 9, 0, TAU);
  dCtx.fillStyle = 'rgb(' + ((71 + 184 * h) | 0) + ',' + ((85 - 40 * h) | 0) + ',' + ((105 - 90 * h) | 0) + ')'; dCtx.fill(); dCtx.restore();
  dCtx.fillStyle = 'rgba(0,0,0,0.45)';
  for (let k = 0; k < 14; k++) { dCtx.rotate(TAU / 14); dCtx.beginPath(); dCtx.arc(rimR - 20, 0, 1.8, 0, TAU); dCtx.fill(); }
  dCtx.strokeStyle = 'rgba(' + (currentCar.rimColor === '#cbd5e1' ? '203,213,225' : '148,163,184') + ',' + (1 - blur * 0.8) + ')';
  dCtx.strokeStyle = currentCar.rimColor; dCtx.globalAlpha = 1 - blur * 0.8; dCtx.lineWidth = 6;
  for (let s = 0; s < 5; s++) { dCtx.rotate(TAU / 5); dCtx.beginPath(); dCtx.moveTo(0, 0); dCtx.lineTo(rimR - 2, 0); dCtx.stroke(); }
  dCtx.globalAlpha = blur * 0.3; dCtx.fillStyle = currentCar.rimColor; dCtx.beginPath(); dCtx.arc(0, 0, rimR - 2, 0, TAU); dCtx.fill();
  dCtx.globalAlpha = 1; dCtx.beginPath(); dCtx.arc(0, 0, 10, 0, TAU); dCtx.fillStyle = '#38bdf8'; dCtx.fill();
  dCtx.restore();
}