const state = {
  rpm: 750, idleRpm: 750, redline: 7400, revLimiter: 7250, limiterCut: false,
  throttle: 0, brake: 0, speedMph: 0, mode: 'P', gear: 1, shiftCooldown: 0,
  turboRpm: 12000, boostPsi: -18.0, maxBoost: 16.5, bovTimer: 0,
  crankAngle: 0, turboAngle: 0, transInAngle: 0, transOutAngle: 0, wheelAngle: 0,
  torque: 0, wheelHp: 0, tcLocked: false, temp: 165.0, rotorTemp: 120.0
};
const gearRatios = { R: -3.40, 1: 4.17, 2: 2.34, 3: 1.52, 4: 1.14, 5: 0.87, 6: 0.69 };
const tireCircumferenceMiles = 0.00125, keys = { w: false, s: false };

document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'w' || e.code === 'KeyW') keys.w = true;
  if (k === 's' || e.code === 'KeyS') keys.s = true;
  if (k === '1') setMode('P'); if (k === '2') setMode('R');
  if (k === '3') setMode('N'); if (k === '4') setMode('D'); if (k === '5') setMode('M');
  if ((k === 'q' || e.code === 'KeyQ') && !e.repeat) paddleDown();
  if ((k === 'e' || e.code === 'KeyE') && !e.repeat) paddleUp();
});
document.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if (k === 'w' || e.code === 'KeyW') keys.w = false;
  if (k === 's' || e.code === 'KeyS') keys.s = false;
});

function setMode(m) {
  if ((m === 'P' || m === 'R') && state.speedMph > 3) return;
  if ((m === 'D' || m === 'M') && (state.mode === 'P' || state.mode === 'R' || state.mode === 'N')) state.gear = 1;
  state.mode = m;
  document.querySelectorAll('.shift-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('btn-' + m).classList.add('active');
}

function paddleUp() {
  if (state.mode === 'D') setMode('M');
  if (state.mode === 'M' && state.gear < 6) {
    const old = gearRatios[state.gear++];
    state.rpm = Math.max(state.idleRpm, state.rpm * (gearRatios[state.gear] / old));
  }
}

function paddleDown() {
  if (state.mode === 'D') setMode('M');
  if (state.mode === 'M' && state.gear > 1) {
    const nextRpm = state.rpm * (gearRatios[state.gear - 1] / gearRatios[state.gear]);
    if (nextRpm < state.redline - 150) {
      state.gear--;
      state.rpm = Math.min(state.revLimiter - 100, nextRpm + (state.redline * 0.05));
    }
  }
}

function updatePhysics(dt) {
  const prevBoost = state.boostPsi, fd = currentCar.finalDrive;
  state.throttle += (((keys.w || dyno.active) ? 1 : 0) - state.throttle) * Math.min(1, dt * 11);
  state.brake += (((keys.s && !dyno.active) ? 1 : 0) - state.brake) * Math.min(1, dt * 9);

  // hard limiter: cut fuel for 50 ms, then allow 40 ms of power (stutter instead of a long dead gap)
  state.cutT = state.cutT || 0; state.holdT = state.holdT || 0;
  if (state.cutT > 0) { state.cutT -= dt; if (state.cutT <= 0) state.holdT = 0.04; }
  else if (state.holdT > 0) state.holdT -= dt;
  else if (state.rpm >= state.revLimiter) state.cutT = 0.05;
  state.limiterCut = state.cutT > 0;
  const thr = state.limiterCut ? 0 : state.throttle;

  const targetTurbo = 12000 + Math.min(1, (state.rpm / state.redline) * (0.15 + thr * 1.25)) * 138000;
  state.turboRpm += (targetTurbo - state.turboRpm) * Math.min(1, dt * (targetTurbo > state.turboRpm ? currentCar.spoolRate / (currentCar.turboSize || 1) : 2.2));
  const tPress = Math.max(0, (state.turboRpm - 42000) / 108000) * state.maxBoost * (0.85 + 0.15 * (currentCar.turboSize || 1));
  state.boostPsi += (((thr * tPress) + (-18.5 * (1 - thr))) - state.boostPsi) * Math.min(1, dt * 12);

  if (prevBoost > 3.5 && state.throttle < 0.25 && state.bovTimer <= 0) state.bovTimer = 0.45;
  if (state.bovTimer > 0) state.bovTimer -= dt;

  const n = state.rpm / 1000;
  const baseTorque = (currentCar.baseTq * (1 - 0.45 * Math.pow((n - currentCar.tqPeakRpm) / currentCar.tqPeakRpm, 2)) * thr) - ((state.rpm - state.idleRpm) * 0.008);
  const boostMult = 1 + (Math.max(0, state.boostPsi) / 14.7) * currentCar.boostMult;
  const tg = currentCar.timing || 0, bR = Math.max(0, state.boostPsi) / state.maxBoost;
  state.torque = Math.max(0, baseTorque) * boostMult * (1 + 0.012 * tg - 0.0011 * tg * tg - Math.max(0, tg - 6) * 0.03 * bR) * (currentCar.pwr || 1);
  state.wheelHp = (state.torque * state.rpm) / 5252 * 0.87; // after drivetrain loss

  state.temp = Math.max(160, Math.min(248, state.temp + (((state.rpm / state.redline) * (0.45 + state.throttle * 2.2)) - (0.45 + state.speedMph * 0.01)) * dt * 2.2));
  state.rotorTemp = Math.max(110, Math.min(1350, state.rotorTemp + ((state.brake * state.speedMph * 1.1 * currentCar.massMult) - ((0.35 + state.speedMph * 0.025) * (state.rotorTemp - 100) * 0.05)) * dt * 3));

  if (state.shiftCooldown > 0) state.shiftCooldown -= dt;
  let inRpm = 0, outRpm = 0;

  if (dyno.active) {
    dynoStep(dt); inRpm = outRpm = 0;
  } else if (state.mode === 'P' || state.mode === 'N') {
    state.tcLocked = false;
    state.rpm += ((baseTorque * boostMult * 78) / currentCar.massMult) * dt;
    state.speedMph = Math.max(0, state.speedMph - (0.2 + state.speedMph * 0.012 + state.brake * currentCar.brakeG) * dt);
    inRpm = state.mode === 'N' ? state.rpm * 0.35 : 0;
    outRpm = (state.speedMph / (tireCircumferenceMiles * 60)) * fd;
  } else {
    const ratio = state.mode === 'R' ? Math.abs(gearRatios.R) : gearRatios[state.gear];
    const totalRatio = ratio * fd;
    const coupled = (state.speedMph / (tireCircumferenceMiles * 60)) * totalRatio;
    state.tcLocked = ((state.mode === 'D' || state.mode === 'M') && state.gear >= 3 && state.speedMph > 35 && state.throttle < 0.45 && state.brake < 0.1);
    state.rpm = state.tcLocked ? coupled : state.rpm + (Math.max(state.idleRpm, coupled, thr * (state.idleRpm + 1600)) - state.rpm) * Math.min(1, dt * 8.5);

    const creep = (state.brake < 0.2 && state.speedMph < 7) ? 2.2 : 0;
    let accel = ((state.torque * totalRatio * (state.tcLocked ? 0.99 : 1.15) * 0.0082 * (currentCar.accK || 1)) / currentCar.massMult) + creep;
    const cap = (currentCar.grip || 1.1) * 21.94; // tire grip limit in mph/s (1 g = 21.94)
    state.spin = accel > cap; if (state.spin) accel = cap * 0.9;
    const drag = (currentCar.aeroDrag * (currentCar.aeroMult || 1) * state.speedMph * state.speedMph) + (state.speedMph > 0.1 ? 0.4 : 0) + (state.brake * currentCar.brakeG);
    state.speedMph = Math.max(0, state.speedMph + (accel - drag) * dt);

    if (state.mode === 'D' && state.shiftCooldown <= 0) {
      const upRpm = (state.redline * 0.32) + state.throttle * (state.redline * 0.62);
      const downRpm = (state.idleRpm * 1.6) + state.throttle * (state.redline * 0.24);
      if (state.rpm > upRpm && state.gear < 6 && state.speedMph > 10) {
        const old = gearRatios[state.gear++]; state.shiftCooldown = 0.5; state.rpm *= (gearRatios[state.gear] / old);
      } else if (state.rpm < downRpm && state.gear > 1) {
        const old = gearRatios[state.gear--]; state.shiftCooldown = 0.4; state.rpm *= (gearRatios[state.gear] / old);
      }
    } else if (state.mode === 'M' && state.rpm < state.idleRpm + 250 && state.gear > 1) {
      const old = gearRatios[state.gear--]; state.rpm *= (gearRatios[state.gear] / old);
    }

    outRpm = (state.speedMph / (tireCircumferenceMiles * 60)) * fd * (state.mode === 'R' ? -1 : 1);
    inRpm = Math.abs(outRpm) * ratio;
  }
  state.outRpm = outRpm;

  if (state.rpm < state.idleRpm) state.rpm = state.idleRpm;

  const wRpm = (state.speedMph / (tireCircumferenceMiles * 60)) * (state.mode === 'R' ? -1 : 1);
  const visRpm = 90 + 60 * Math.log(1 + state.rpm / 200); // compressed so the animation never strobes
  state.crankAngle = (state.crankAngle + ((visRpm / 60) * Math.PI * 2) * dt) % (Math.PI * 4);
  state.turboAngle = (state.turboAngle + ((state.turboRpm / 60) * 0.15) * dt) % (Math.PI * 2);
  state.transInAngle = (state.transInAngle + ((inRpm / 60) * Math.PI * 2) * dt) % (Math.PI * 2);
  state.transOutAngle = (state.transOutAngle + ((outRpm / 60) * Math.PI * 2) * dt) % (Math.PI * 2);
  const visW = Math.sign(wRpm) * 60 * Math.log(1 + Math.abs(wRpm) / 60);
  state.wheelAngle = (state.wheelAngle + ((visW / 60) * Math.PI * 2) * dt) % (Math.PI * 2);

}