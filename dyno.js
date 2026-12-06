// Chassis dyno: spins the engine through a full-throttle RPM sweep on rollers and plots wheel HP / torque.
const dyno = { active: false, t: 0, rpm: 0, data: [], res: null, prev: null, prevMode: 'P' };
const yCv = document.getElementById('dynoCanvas'), yCtx = yCv && yCv.getContext ? yCv.getContext('2d') : null;
if (yCtx) { const r = Math.min(2, window.devicePixelRatio || 1), w = yCv.width, h = yCv.height; yCv.style.width = w + 'px'; yCv.width = w * r; yCv.height = h * r; yCtx.scale(r, r); }
const DYNO_HOLD = 1.6, DYNO_SWEEP = 9;
const dynoLo = () => Math.max(currentCar.idle + 800, currentCar.limiter * 0.28), dynoHi = () => currentCar.limiter - 120;

function toggleDyno() { dyno.active ? endDyno(false) : startDyno(); }
function startDyno() {
  if (dyno.res) dyno.prev = dyno.res;
  dyno.active = true; dyno.t = 0; dyno.data = []; dyno.res = null; dyno.prevMode = state.mode;
  state.speedMph = 0; setMode('N'); dyno.rpm = dynoLo();
  document.getElementById('dynoBtn').textContent = '■ Stop Dyno';
}
function endDyno(done) {
  dyno.active = false; state.speedMph = 0; setMode(dyno.prevMode === 'D' || dyno.prevMode === 'M' ? 'N' : dyno.prevMode);
  document.getElementById('dynoBtn').textContent = '▶ Run Dyno';
  if (done && dyno.data.length > 5) {
    const hp = dyno.data.reduce((a, b) => b.hp > a.hp ? b : a), tq = dyno.data.reduce((a, b) => b.tq > a.tq ? b : a);
    dyno.res = { data: dyno.data, hp: hp.hp, hpRpm: hp.rpm, tq: tq.tq, tqRpm: tq.rpm };
  } else if (dyno.prev) { dyno.res = dyno.prev; dyno.prev = null; }
}
function clearDyno() { dyno.res = dyno.prev = null; if (!dyno.active) dyno.data = []; }

function dynoStep(dt) { // called from updatePhysics in place of the drivetrain
  dyno.t += dt;
  const lo = dynoLo(), hi = dynoHi();
  dyno.rpm = dyno.t < DYNO_HOLD ? lo : lo + (hi - lo) * Math.min(1, (dyno.t - DYNO_HOLD) / DYNO_SWEEP);
  state.rpm = dyno.rpm; state.tcLocked = false; state.spin = false;
  state.speedMph = dyno.rpm / currentCar.finalDrive * tireCircumferenceMiles * 60; // wheels spin on the rollers
  const last = dyno.data[dyno.data.length - 1];
  if (dyno.t > DYNO_HOLD && (!last || dyno.rpm - last.rpm >= 40)) dyno.data.push({ rpm: dyno.rpm, hp: state.wheelHp, tq: state.torque * 0.87 });
  if (dyno.t >= DYNO_HOLD + DYNO_SWEEP) endDyno(true);
}

function drawDyno() {
  if (!yCtx) return;
  const W = 420, H = 230, L = 40, R = 12, T = 14, B = 28, c = yCtx;
  const cur = dyno.active ? dyno.data : (dyno.res ? dyno.res.data : []), old = dyno.prev ? dyno.prev.data : [];
  const xMax = Math.ceil((currentCar.limiter + 200) / 1000) * 1000;
  let top = 100; [cur, old].forEach(a => a.forEach(p => { top = Math.max(top, p.hp, p.tq); }));
  const step = top > 800 ? 200 : top > 400 ? 100 : 50, yMax = Math.ceil(top * 1.08 / step) * step;
  const X = r => L + (r / xMax) * (W - L - R), Y = v => H - B - (v / yMax) * (H - B - T);
  c.clearRect(0, 0, W, H); c.font = '10px sans-serif'; c.lineWidth = 1;
  c.strokeStyle = '#1e293b'; c.fillStyle = '#64748b'; c.textAlign = 'right';
  for (let v = 0; v <= yMax; v += step) { c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(W - R, Y(v)); c.stroke(); c.fillText(v, L - 5, Y(v) + 3); }
  c.textAlign = 'center';
  for (let r = 0; r <= xMax; r += 1000) { c.beginPath(); c.moveTo(X(r), T); c.lineTo(X(r), H - B); c.stroke(); c.fillText(r / 1000 + 'k', X(r), H - B + 13); }
  const line = (a, key, col, dash) => {
    if (a.length < 2) return; c.save(); c.strokeStyle = col; c.lineWidth = dash ? 1.5 : 2.5; c.setLineDash(dash ? [4, 4] : []);
    c.beginPath(); a.forEach((p, i) => i ? c.lineTo(X(p.rpm), Y(p[key])) : c.moveTo(X(p.rpm), Y(p[key]))); c.stroke(); c.restore();
  };
  line(old, 'hp', '#78716c', 1); line(old, 'tq', '#475569', 1);
  line(cur, 'tq', '#38bdf8'); line(cur, 'hp', '#f59e0b');
  if (dyno.active && cur.length) { const p = cur[cur.length - 1]; c.fillStyle = '#fff'; c.beginPath(); c.arc(X(p.rpm), Y(p.hp), 3.5, 0, Math.PI * 2); c.fill(); }
  c.textAlign = 'left'; c.fillStyle = '#f59e0b'; c.fillText('Wheel HP', L + 6, T + 8); c.fillStyle = '#38bdf8'; c.fillText('Torque (lb-ft)', L + 60, T + 8);
  if (old.length) { c.fillStyle = '#78716c'; c.fillText('- - previous run', L + 140, T + 8); }
  if (!cur.length && !dyno.active) { c.fillStyle = '#64748b'; c.textAlign = 'center'; c.fillText('Press Run Dyno for a full-throttle pull', W / 2, H / 2); }
  const pk = k => cur.reduce((a, p) => p[k] > a.v ? { v: p[k], r: p.rpm } : a, { v: 0, r: 0 });
  const h = pk('hp'), t = pk('tq');
  document.getElementById('dynoHp').textContent = h.v ? Math.round(h.v) + ' @ ' + Math.round(h.r) : '-';
  document.getElementById('dynoTq').textContent = t.v ? Math.round(t.v) + ' @ ' + Math.round(t.r) : '-';
}