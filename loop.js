function drawDrivetrain() {
  dCtx.clearRect(0, 0, 460, 205);
  dCtx.strokeStyle = state.tcLocked ? '#22c55e' : '#38bdf8'; dCtx.lineWidth = 2.5; dCtx.strokeRect(16, 57, 40, 76);
  drawGear(dCtx, 30, 79, 12, 8, state.crankAngle * 0.5, '#38bdf8', true);
  drawGear(dCtx, 42, 111, 12, 8, state.transInAngle, state.tcLocked ? '#22c55e' : '#f59e0b', state.mode === 'D' || state.mode === 'M' || state.mode === 'R');
  dCtx.strokeStyle = '#475569'; dCtx.lineWidth = 4; dCtx.beginPath();
  dCtx.moveTo(56, 72); dCtx.lineTo(255, 72); dCtx.moveTo(64, 118); dCtx.lineTo(275, 118); dCtx.stroke();

  const inGear = (state.mode === 'D' || state.mode === 'M');
  const gl = [
    { l:'R', r:3.40, i:9, o:17, a:state.mode==='R', c:'#f59e0b' },
    { l:'1', r:4.17, i:8, o:18, a:inGear&&state.gear===1, c:'#22c55e' },
    { l:'2', r:2.34, i:10, o:16, a:inGear&&state.gear===2, c:'#22c55e' },
    { l:'3', r:1.52, i:12, o:14, a:inGear&&state.gear===3, c:'#22c55e' },
    { l:'4', r:1.14, i:13, o:13, a:inGear&&state.gear===4, c:'#22c55e' },
    { l:'5', r:0.87, i:15, o:11, a:inGear&&state.gear===5, c:'#22c55e' },
    { l:'6', r:0.69, i:16, o:10, a:inGear&&state.gear===6, c:'#22c55e' }
  ];
  gl.forEach((g, idx) => {
    const gx = 76 + idx * 28;
    drawGear(dCtx, gx, 72, g.i, Math.round(g.i * 0.8), state.transInAngle, g.c, g.a);
    drawGear(dCtx, gx, 118, g.o, Math.round(g.o * 0.8), -state.transOutAngle * (g.r / 1.5), g.c, g.a);
    dCtx.fillStyle = g.a ? g.c : '#64748b'; dCtx.font = g.a ? 'bold 10px sans-serif' : '9px sans-serif';
    dCtx.textAlign = 'center'; dCtx.fillText(g.l, gx, 152);
  });

  const wx = 372, wy = 98, str = Math.sin(state.transOutAngle) * 3;
  dCtx.strokeStyle = '#64748b'; dCtx.lineWidth = 6; dCtx.beginPath(); dCtx.moveTo(275, 118); dCtx.lineTo(wx, wy); dCtx.stroke();
  dCtx.strokeStyle = '#38bdf8'; dCtx.lineWidth = 2; dCtx.beginPath(); dCtx.moveTo(285, 118 + str); dCtx.lineTo(wx - 45, wy + str); dCtx.stroke();

  const rimR = 68 - currentCar.tireProfile;
  dCtx.save(); dCtx.translate(wx, wy); dCtx.rotate(state.wheelAngle);
  dCtx.beginPath(); dCtx.arc(0, 0, 74, 0, Math.PI * 2); dCtx.fillStyle = '#0f172a'; dCtx.fill();
  dCtx.lineWidth = currentCar.tireProfile; dCtx.strokeStyle = '#1e293b'; dCtx.stroke();
  dCtx.strokeStyle = '#475569'; dCtx.lineWidth = 2;
  for (let t = 0; t < 12; t++) { dCtx.rotate(Math.PI / 6); dCtx.beginPath(); dCtx.moveTo(67, 0); dCtx.lineTo(75, 0); dCtx.stroke(); }
  dCtx.beginPath(); dCtx.arc(0, 0, rimR, 0, Math.PI * 2); dCtx.strokeStyle = currentCar.rimColor; dCtx.lineWidth = 4; dCtx.stroke();

  const heat = Math.max(0, (state.rotorTemp - 250) / 1000);
  dCtx.beginPath(); dCtx.arc(0, 0, rimR - 14, 0, Math.PI * 2);
  dCtx.fillStyle = heat > 0.05 ? 'rgba(239,68,68,' + (0.2 + heat * 0.8) + ')' : '#334155'; dCtx.fill();
  dCtx.strokeStyle = currentCar.rimColor; dCtx.lineWidth = 5;
  for (let s = 0; s < 5; s++) { dCtx.rotate((Math.PI * 2) / 5); dCtx.beginPath(); dCtx.moveTo(0, 0); dCtx.lineTo(rimR - 2, 0); dCtx.stroke(); }
  dCtx.beginPath(); dCtx.arc(0, 0, 10, 0, Math.PI * 2); dCtx.fillStyle = '#38bdf8'; dCtx.fill();
  dCtx.restore();

  dCtx.fillStyle = state.brake > 0.1 ? '#ef4444' : '#b91c1c'; dCtx.fillRect(wx - (rimR - 8), wy - 20, 16, 40);
  dCtx.strokeStyle = '#334155'; dCtx.lineWidth = 2; dCtx.beginPath(); dCtx.moveTo(300, 174); dCtx.lineTo(445, 174); dCtx.stroke();
  dCtx.fillStyle = '#94a3b8'; dCtx.font = 'bold 10px sans-serif'; dCtx.textAlign = 'center'; dCtx.fillText(currentCar.name, wx, 192);
}

setInterval(function() {
  updatePhysics(0.016);
  drawAll();
  drawDrivetrain();
  updateUI();
}, 16);
