function updateUI() {
  document.getElementById('rpmDisplay').textContent = Math.round(state.rpm);
  document.getElementById('speedDisplay').textContent = Math.round(state.speedMph);
  document.getElementById('hpDisplay').textContent = Math.round(state.wheelHp);

  const bEl = document.getElementById('boostDisplay');
  bEl.textContent = (state.boostPsi > 0 ? '+' : '') + state.boostPsi.toFixed(1);
  bEl.style.color = state.boostPsi > 0.5 ? 'var(--amber)' : 'var(--accent)';

  const gTxt = document.getElementById('gearText');
  if (state.mode === 'D') {
    gTxt.textContent = 'AUTO DRIVE — D' + state.gear;
    gTxt.style.color = 'var(--green)';
  } else if (state.mode === 'M') {
    gTxt.textContent = 'MANUAL PADDLE — M' + state.gear;
    gTxt.style.color = 'var(--amber)';
  } else {
    gTxt.textContent = state.mode === 'P' ? 'PARK' : (state.mode === 'R' ? 'REVERSE' : 'NEUTRAL');
    gTxt.style.color = 'var(--accent)';
  }

  document.getElementById('rpmBar').style.width = Math.min(100, (state.rpm / state.redline) * 100) + '%';
  document.getElementById('boostBar').style.width = Math.max(0, Math.min(100, (state.boostPsi / state.maxBoost) * 100)) + '%';

  const bov = document.getElementById('bovBadge');
  bov.textContent = state.bovTimer > 0 ? 'BOV VENTING!' : (state.boostPsi > 1 ? 'SPOOLING' : 'BOV READY');
  bov.classList.toggle('active', state.bovTimer > 0);

  document.getElementById('throttleBar').style.width = (state.throttle * 100) + '%';
  document.getElementById('brakeBar').style.width = (state.brake * 100) + '%';
  document.getElementById('tcStatus').textContent = (state.spin && state.throttle > 0.3 && (state.mode === 'D' || state.mode === 'M')) ? 'Spin!' : state.tcLocked ? 'Locked' : (state.mode === 'P' || state.mode === 'N' ? 'Open' : 'Slip');
  document.getElementById('turboRpmVal').textContent = Math.round(state.turboRpm / 1000) + 'k RPM';
  document.getElementById('rotorTempVal').textContent = Math.round(state.rotorTemp) + '°F';
  document.getElementById('tempVal').textContent = Math.round(state.temp) + '°F';
}