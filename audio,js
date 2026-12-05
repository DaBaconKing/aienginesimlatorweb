// Physically-inspired engine audio: each cylinder firing launches a decaying exhaust "thump"
// (3 partials, phase-modulated for growl). Pulses overlap, get low-passed by load/RPM, then
// saturated. Layered on top: intake noise, turbo/blower whine, BOV hiss, decel pops, diesel clatter.
const WORKLET = `
class Eng extends AudioWorkletProcessor {
  constructor() {
    super();
    this.p = {rpm:800,thr:0,cut:0,cyl:8,base:58,odd:.3,clk:0,whF:2000,whA:0,pops:0,lim:7000};
    this.ph=0; this.i=0; this.pl=[]; this.l1=0; this.l2=0; this.nz=0; this.wp=0; this.ws=0;
    this.bov=0; this.b1=0; this.b2=0; this.pop=0; this.pp=0;
    this.port.onmessage = e => { Object.assign(this.p, e.data.p); if (e.data.bov) this.bov = 1; };
  }
  process(inp, out) {
    const o = out[0][0], p = this.p, dt = 1/sampleRate, T = 6.2832;
    const fr = p.rpm/60*p.cyl/2*dt, load = .25+.75*p.thr, rn = Math.min(1, p.rpm/p.lim);
    const kc = Math.min(.9, T*(450+3200*load+p.rpm*.45)*dt), drive = 1.1+2*load;
    for (let s = 0; s < o.length; s++) {
      this.ph += fr;
      if (this.ph >= 1) {
        this.ph -= 1; this.i++;
        if (!p.cut || Math.random() < .25) {
          const k = this.i & 1;
          this.pl.push({t:0, a:(.55+.45*load)*(1-p.odd*Math.random()), f:p.base*(1+p.odd*.22*(k-.5)), d:28+p.rpm/120});
        }
      }
      let v = 0;
      for (let j = 0; j < this.pl.length; j++) {
        const q = this.pl[j]; q.t += dt;
        const e = Math.exp(-q.t*q.d), w = T*q.f*q.t;
        v += q.a*e*(Math.sin(w+2.2*e) + .5*Math.sin(2.01*w+e) + .28*Math.sin(3.03*w));
        if (p.clk && q.t < .003) v += p.clk*q.a*(Math.random()*2-1);
      }
      while (this.pl.length && this.pl[0].t > .14) this.pl.shift();
      this.l1 += kc*(v*.45-this.l1); this.l2 += kc*(this.l1-this.l2);
      v = this.l2*2.2;
      const n = Math.random()*2-1;
      this.nz += .18*(n-this.nz); v += this.nz*(.05+.45*p.thr)*rn*.5;
      v = Math.tanh(v*drive)*.7;
      this.wp += p.whF*dt; if (this.wp > 1) this.wp -= 1;
      this.ws += .5*(n-this.ws);
      v += (Math.sin(T*this.wp)+.15*Math.sin(T*this.wp*2))*p.whA + (n-this.ws)*p.whA*.15;
      this.b1 += .3*(n-this.b1); this.b2 += .05*(n-this.b2);
      v += (this.b1-this.b2)*this.bov*this.bov*1.1;
      if (p.pops && Math.random() < .00007) this.pop = 1;
      this.pp += .12*(n-this.pp); v += this.pp*this.pop*2.2; this.pop *= .9993;
      o[s] = v*.8;
    }
    this.bov = Math.max(0, this.bov - dt*o.length*2.4);
    return true;
  }
}
registerProcessor('eng', Eng);`;

let audioCtx = null, audioOn = false, engNode = null, masterGain = null, prevBov = false;

async function toggleAudio() {
  const btn = document.getElementById('audioBtn');
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      await audioCtx.audioWorklet.addModule(url);
    } catch (err) {
      console.error(err); audioCtx = null; btn.textContent = 'Audio unavailable'; return;
    }
    engNode = new AudioWorkletNode(audioCtx, 'eng', { outputChannelCount: [1] });
    const comp = audioCtx.createDynamicsCompressor();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = parseFloat(document.getElementById('vol').value);
    // short synthetic room reverb so it sounds like a space, not a speaker
    const len = audioCtx.sampleRate * 0.35, ir = audioCtx.createBuffer(2, len, audioCtx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random()*2-1) * Math.exp(-i/len*9); }
    const verb = audioCtx.createConvolver(), wet = audioCtx.createGain(), dry = audioCtx.createGain();
    verb.buffer = ir; wet.gain.value = 0.22; dry.gain.value = 0.9;
    engNode.connect(dry); engNode.connect(verb); verb.connect(wet);
    dry.connect(comp); wet.connect(comp); comp.connect(masterGain); masterGain.connect(audioCtx.destination);
  }
  audioOn = !audioOn;
  audioOn ? audioCtx.resume() : audioCtx.suspend();
  btn.textContent = audioOn ? '🔊 Sound On' : '🔇 Enable Sound';
  btn.classList.toggle('on', audioOn);
}

function setVolume(v) { if (masterGain) masterGain.gain.setTargetAtTime(parseFloat(v), audioCtx.currentTime, 0.05); }

function updateAudio() {
  if (!audioOn || !engNode) return;
  const c = currentCar, s = c.snd || {};
  const bovNow = state.bovTimer > 0.42, spool = Math.max(0, (state.turboRpm - 35000) / 115000);
  const whF = c.blower ? state.rpm / 60 * 15 : 1400 + (state.turboRpm / 150000) * 5200;
  const whA = c.blower ? (0.015 + 0.05 * state.throttle) * Math.min(1, state.rpm / state.redline * 1.3)
                       : spool * spool * 0.05 * (s.tw || 0.6) * (0.4 + 0.6 * state.throttle);
  const pops = (state.throttle < 0.08 && state.rpm > 3000 && state.turboRpm > 50000) || state.limiterCut ? 1 : 0;
  engNode.port.postMessage({
    bov: bovNow && !prevBov,
    p: { rpm: state.rpm, thr: state.throttle, cut: state.limiterCut ? 1 : 0, cyl: c.cyl, base: s.base, odd: s.odd,
         clk: s.clk, whF, whA, pops, lim: state.redline }
  });
  prevBov = bovNow;
}