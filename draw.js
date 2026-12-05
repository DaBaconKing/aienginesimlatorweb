const eCtx = document.getElementById('engineCanvas').getContext('2d');
const dCtx = document.getElementById('drivetrainCanvas').getContext('2d');
const v8Cyls = [
  { bank: -1, p: 0, off: 0, fire: 0 }, { bank: 1, p: 0, off: 0, fire: Math.PI * 3.5 },
  { bank: -1, p: 1, off: Math.PI * 0.5, fire: Math.PI * 2.5 }, { bank: 1, p: 1, off: Math.PI * 0.5, fire: Math.PI },
  { bank: -1, p: 2, off: Math.PI * 1.5, fire: Math.PI * 0.5 }, { bank: 1, p: 2, off: Math.PI * 1.5, fire: Math.PI * 2 },
  { bank: -1, p: 3, off: Math.PI, fire: Math.PI * 3 }, { bank: 1, p: 3, off: Math.PI, fire: Math.PI * 1.5 }
];

function drawGear(ctx, x, y, r, teeth, ang, col, act) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = act ? col : '#334155';
  for (let i = 0; i < teeth; i++) { ctx.rotate((Math.PI * 2) / teeth); ctx.fillRect(-1.5, -r - 3, 3, 4); }
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = act ? col : '#1e293b'; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = act ? '#f8fafc' : '#475569'; ctx.stroke();
  ctx.restore();
}

function drawAll() {
  eCtx.clearRect(0, 0, 460, 275);
  for (let p = 3; p >= 0; p--) {
    const cx = 145 + p * 13, cy = 205 + p * 6;
    v8Cyls.filter(c => c.p === p).forEach(c => {
      const tilt = c.bank * 0.66, th = state.crankAngle + c.off;
      const px = cx + Math.sin(th) * 19, py = cy - Math.cos(th) * 19;
      const ax = Math.sin(tilt), ay = -Math.cos(tilt), rx = px - cx, ry = py - cy;
      const wDist = (rx * ax + ry * ay) + Math.sqrt(Math.max(0, 4096 - Math.pow(rx * ay - ry * ax, 2)));
      eCtx.save(); eCtx.translate(cx, cy); eCtx.rotate(tilt);
      eCtx.fillStyle = 'rgba(22,32,51,0.85)'; eCtx.fillRect(-17, -118, 34, 80);
      eCtx.strokeStyle = p === 0 ? '#64748b' : '#334155'; eCtx.strokeRect(-17, -118, 34, 80);
      const cp = (state.crankAngle - c.fire + Math.PI * 8) % (Math.PI * 4);
      if (cp < 0.4 && (state.throttle > 0.05 || state.rpm > 700) && !state.limiterCut) {
        eCtx.fillStyle = 'rgba(251,146,60,' + ((1 - cp / 0.4) * 0.9) + ')';
        eCtx.fillRect(-15, -116, 30, Math.max(0, 116 - wDist - 10));
      }
      eCtx.fillStyle = p === 0 ? '#e2e8f0' : '#94a3b8'; eCtx.fillRect(-15, -wDist - 10, 30, 15);
      eCtx.restore();
      eCtx.strokeStyle = '#94a3b8'; eCtx.lineWidth = 3.5; eCtx.beginPath();
      eCtx.moveTo(cx + ax * wDist, cy + ay * wDist); eCtx.lineTo(px, py); eCtx.stroke();
      eCtx.strokeStyle = '#64748b'; eCtx.lineWidth = 5; eCtx.beginPath();
      eCtx.moveTo(cx, cy); eCtx.lineTo(px, py); eCtx.stroke();
    });
  }

  const tx = 365, ty = 125, bRat = Math.max(0, state.boostPsi) / state.maxBoost;
  eCtx.strokeStyle = bRat > 0.4 ? 'rgba(249,115,22,' + (0.4 + bRat * 0.6) + ')' : '#475569';
  eCtx.lineWidth = 8; eCtx.beginPath(); eCtx.moveTo(235, 130); eCtx.lineTo(tx - 35, ty); eCtx.stroke();
  eCtx.strokeStyle = bRat > 0.05 ? '#38bdf8' : '#334155';
  eCtx.beginPath(); eCtx.moveTo(tx, ty - 38); eCtx.lineTo(tx, 55); eCtx.lineTo(165, 55); eCtx.lineTo(165, 95); eCtx.stroke();

  if (state.bovTimer > 0) {
    eCtx.fillStyle = 'rgba(56,189,248,' + (state.bovTimer * 2) + ')';
    eCtx.beginPath(); eCtx.arc(275, 42, 14, 0, Math.PI * 2); eCtx.fill();
    eCtx.fillStyle = '#38bdf8'; eCtx.font = 'bold 10px sans-serif'; eCtx.textAlign = 'center'; eCtx.fillText('BOV VENT!', 275, 24);
  }
  eCtx.beginPath(); eCtx.arc(tx, ty, 40, 0, Math.PI * 2); eCtx.fillStyle = '#1e293b'; eCtx.fill();
  eCtx.lineWidth = 4; eCtx.strokeStyle = bRat > 0.5 ? '#f59e0b' : '#38bdf8'; eCtx.stroke();
  eCtx.save(); eCtx.translate(tx, ty); eCtx.rotate(state.turboAngle);
  for (let b = 0; b < 8; b++) {
    eCtx.rotate(Math.PI / 4); eCtx.fillStyle = '#cbd5e1'; eCtx.beginPath();
    eCtx.moveTo(0, 0); eCtx.lineTo(8, -28); eCtx.lineTo(-4, -30); eCtx.closePath(); eCtx.fill();
  }
  eCtx.restore();
  eCtx.fillStyle = '#94a3b8'; eCtx.font = 'bold 10px sans-serif'; eCtx.textAlign = 'center';
  eCtx.fillText('TWIN-SCROLL TURBO', tx, 185); eCtx.fillText('5.0L COYOTE V8', 155, 258);
}
