const CARS = {
  muscle: {
    name: '5.0L COYOTE TURBO V8', idle: 750, redline: 7400, limiter: 7250,
    baseTq: 265, tqPeakRpm: 4.6, maxBoost: 16.5, boostMult: 0.68, spoolRate: 3.5,
    finalDrive: 3.55, massMult: 1.0, brakeG: 23, aeroDrag: 0.00046, tireProfile: 14, rimColor: '#cbd5e1', pitchMult: 1.0
  },
  supercar: {
    name: '4.0L FLAT-PLANE TT V8', idle: 950, redline: 9000, limiter: 8850,
    baseTq: 250, tqPeakRpm: 6.2, maxBoost: 21.0, boostMult: 0.85, spoolRate: 4.8,
    finalDrive: 4.10, massMult: 0.76, brakeG: 32, aeroDrag: 0.00034, tireProfile: 9, rimColor: '#f59e0b', pitchMult: 1.35
  },
  hypercar: {
    name: '5.0L 1600HP JESKO ABSOLUT V8', idle: 1050, redline: 8500, limiter: 8400,
    baseTq: 430, tqPeakRpm: 5.5, maxBoost: 28.0, boostMult: 1.18, spoolRate: 5.5,
    finalDrive: 2.55, massMult: 0.72, brakeG: 38, aeroDrag: 0.00018, tireProfile: 8, rimColor: '#38bdf8', pitchMult: 1.45
  },
  truck: {
    name: '6.7L TURBO DIESEL HD', idle: 620, redline: 3800, limiter: 3650,
    baseTq: 540, tqPeakRpm: 2.1, maxBoost: 32.0, boostMult: 0.75, spoolRate: 2.6,
    finalDrive: 4.30, massMult: 1.65, brakeG: 16, aeroDrag: 0.00085, tireProfile: 22, rimColor: '#94a3b8', pitchMult: 0.62
  },
  suv: {
    name: '6.2L SUPERCHARGED SUV', idle: 700, redline: 6500, limiter: 6350,
    baseTq: 360, tqPeakRpm: 3.8, maxBoost: 14.5, boostMult: 0.62, spoolRate: 8.5,
    finalDrive: 3.70, massMult: 1.38, brakeG: 20, aeroDrag: 0.00068, tireProfile: 18, rimColor: '#38bdf8', pitchMult: 0.88
  },
  tuner: {
    name: '2.0L HIGH-BOOST TURBO I4', idle: 850, redline: 8500, limiter: 8350,
    baseTq: 155, tqPeakRpm: 5.4, maxBoost: 26.0, boostMult: 1.15, spoolRate: 2.8,
    finalDrive: 4.44, massMult: 0.78, brakeG: 26, aeroDrag: 0.00042, tireProfile: 11, rimColor: '#22c55e', pitchMult: 0.75
  }
};

Object.assign(CARS.muscle,   { cyl: 8, induct: 'TWIN-SCROLL TURBO', snd: { base: 60, odd: 0.45, clk: 0, tone: 1.0, atk: 1.0, tw: 0.6 } });
Object.assign(CARS.supercar, { cyl: 8, induct: 'TWIN TURBO',         snd: { base: 92, odd: 0.06, clk: 0, tone: 1.35, atk: 1.3, tw: 0.5 } });
Object.assign(CARS.hypercar, { cyl: 8, induct: 'TWIN TURBO',         snd: { base: 78, odd: 0.12, clk: 0, tone: 1.25, atk: 1.2, tw: 0.9 } });
Object.assign(CARS.truck,    { cyl: 8, induct: 'VGT TURBO',          snd: { base: 36, odd: 0.30, clk: 0.55, tone: 0.5, atk: 3.0, tw: 0.5 } });
Object.assign(CARS.suv,      { cyl: 8, induct: 'ROOTS SUPERCHARGER', blower: true, snd: { base: 52, odd: 0.40, clk: 0, tone: 0.9, atk: 1.0, tw: 0 } });
Object.assign(CARS.tuner,    { cyl: 4, induct: 'HIGH-BOOST TURBO',   snd: { base: 120, odd: 0.10, clk: 0, tone: 1.1, atk: 1.4, tw: 1.0 } });

let activeCarKey = 'muscle';
let currentCar = Object.assign({}, CARS.muscle);

function selectCar(carKey) {
  activeCarKey = carKey;
  currentCar = Object.assign({}, CARS[carKey]);
  state.idleRpm = currentCar.idle;
  state.redline = currentCar.redline;
  state.revLimiter = currentCar.limiter;
  state.maxBoost = currentCar.maxBoost;
  state.rpm = currentCar.idle;
  state.speedMph = 0;
  state.boostPsi = -18.0;
  state.turboRpm = 12000;
  state.rotorTemp = 120;

  // Sync sliders to car defaults
  document.getElementById('tune-boost').value = currentCar.maxBoost;
  document.getElementById('tune-rpm').value = currentCar.limiter;
  document.getElementById('tune-fd').value = currentCar.finalDrive;
  document.getElementById('tune-mass').value = currentCar.massMult;
  document.getElementById('tune-brake').value = currentCar.brakeG;
  applyTune();

  document.querySelectorAll('.car-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('car-' + carKey).classList.add('active');
}

function applyTune() {
  const boost = parseFloat(document.getElementById('tune-boost').value);
  const limiter = parseInt(document.getElementById('tune-rpm').value);
  const fd = parseFloat(document.getElementById('tune-fd').value);
  const mass = parseFloat(document.getElementById('tune-mass').value);
  const brake = parseInt(document.getElementById('tune-brake').value);

  currentCar.maxBoost = boost;
  state.maxBoost = boost;
  currentCar.limiter = limiter;
  state.revLimiter = limiter;
  currentCar.redline = limiter + 150;
  state.redline = limiter + 150;
  currentCar.finalDrive = fd;
  currentCar.massMult = mass;
  currentCar.brakeG = brake;

  document.getElementById('val-boost').textContent = boost.toFixed(1) + ' PSI';
  document.getElementById('val-rpm').textContent = limiter.toLocaleString() + ' RPM';
  document.getElementById('val-fd').textContent = fd.toFixed(2) + ' : 1';
  document.getElementById('val-mass').textContent = mass.toFixed(2) + 'x';
  document.getElementById('val-brake').textContent = brake + ' G-Units';
  document.getElementById('tachLabel').textContent = 'TACHOMETER (' + state.redline.toLocaleString() + ' REDLINE)';
  document.getElementById('boostLabel').textContent = 'BOOST (' + boost.toFixed(1) + ' PSI MAX)';
}

function resetTune() {
  selectCar(activeCarKey);
}