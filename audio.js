// Physically-inspired engine audio: each cylinder firing launches a decaying exhaust "thump"
// (3 partials, phase-modulated for growl). Pulses overlap, get low-passed by load/RPM, then
// saturated. Layered on top: intake noise, turbo/blower whine, BOV hiss, decel pops, diesel clatter.
const WORKLET = `
class Eng extends AudioWorkletProcessor {
  constructor() {
    super();
    this.t = {rpm:800,thr:0,base:58,odd:.3,clk:0,tone:1,atk:1,whF:2000,whA:0,lim:7000};
    this.c = Object.assign({}, this.t); this.cut = 0; this.cyl = 8; this.pops = 0;
    this.N = 4096; this.b1 = new Float32Array(4096); this.b2 = new Float32Array(4096); this.w = 0;
    this.ph=0; this.i=0; this.pl=[]; this.f1=0; this.f2=0; this.o1=0; this.o2=0; this.dc=0;
    this.n1=0; this.n2=0; this.hp=0; this.wp=0; this.ws=0; this.bov=0; this.b3=0; this.b4=0; this.pop=0; this.pp=0;
    this.port.onmessage = e => {
      const p = e.data.p;
      for (const k in this.t) if (typeof p[k] === 'number') this.t[k] = p[k];
      this.cut = p.cut; this.cyl = p.cyl; this.pops = p.pops; if (e.data.bov) this.bov = 1;
    };
  }
  process(inp, out) {
    const o = out[0][0], dt = 1/sampleRate, T = 6.2832, c = this.c, N = this.N;
    for (const k in this.t) c[k] += (this.t[k]-c[k])*.2;
    const load = .25+.75*c.thr, rn = Math.min(1, c.rpm/c.lim), fr = c.rpm/60*this.cyl/2*dt;
    const D1 = Math.min(N-1, Math.round(sampleRate/c.base)), D2 = Math.min(N-1, Math.round(sampleRate/(c.base*1.62)));
    const damp = Math.min(.9, T*(900+2500*load*c.tone)*dt), tk = Math.min(.9, T*(700+4200*load)*c.tone*dt);
    const td = 14.4/Math.max(300, c.rpm), dk = Math.exp(-dt/td), rk = Math.exp(-dt/(.0008/c.atk)), kk = Math.exp(-dt/.0025);
    for (let s = 0; s < o.length; s++) {
      this.ph += fr;
      if (this.ph >= 1) {
        this.ph -= 1; const n = this.i++ % this.cyl;
        if (!this.cut || Math.random() < .08)
          this.pl.push({a:(.55+.45*load)*(1-c.odd*1.2*(((n*5+3)%this.cyl)/this.cyl))*(1-.08*Math.random()), e:1, r:1, k:1});
      }
      let x = 0, tick = 0;
      for (let j = 0; j < this.pl.length; j++) { const q = this.pl[j]; q.e *= dk; q.r *= rk; q.k *= kk; x += q.a*q.e*(1-q.r); tick += q.k*q.a; }
      while (this.pl.length && this.pl[0].e < .01) this.pl.shift();
      // two resonant exhaust pipes (feedback delay lines) = tuned exhaust boom
      const wi = this.w;
      this.f1 += damp*(this.b1[(wi-D1+N)%N]-this.f1); this.f2 += damp*(this.b2[(wi-D2+N)%N]-this.f2);
      const y1 = x+.56*this.f1, y2 = x+.5*this.f2;
      this.b1[wi] = y1; this.b2[wi] = y2; this.w = (wi+1)%N;
      let v = (y1+y2)*.3;
      this.dc += .0008*(v-this.dc); v -= this.dc;
      this.o1 += tk*(v-this.o1); this.o2 += tk*(this.o1-this.o2); v = this.o2*1.6;
      const n = Math.random()*2-1;
      this.n1 += .08*(n-this.n1); this.n2 += .01*(n-this.n2);
      v += (this.n1-this.n2)*(.03+.4*c.thr)*rn*.7;
      this.hp += .35*(n-this.hp); v += (n-this.hp)*tick*c.clk*.12;
      v = Math.tanh(v*(1+.7*load))*.75;
      this.wp += c.whF*dt; if (this.wp > 1) this.wp -= 1;
      this.ws += .5*(n-this.ws);
      v += (Math.sin(T*this.wp)+.15*Math.sin(T*this.wp*2))*c.whA + (n-this.ws)*c.whA*.12;
      this.b3 += .3*(n-this.b3); this.b4 += .05*(n-this.b4);
      v += (this.b3-this.b4)*this.bov*this.bov*1.1;
      if (this.pops && Math.random() < .00007) this.pop = 1;
      this.pp += .12*(n-this.pp); v += this.pp*this.pop*2; this.pop *= .9993;
      o[s] = v*.85;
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
    const len = audioCtx.sampleRate * 0.22, ir = audioCtx.createBuffer(2, len, audioCtx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += 0.12 * ((Math.random()*2-1) - lp); d[i] = lp * Math.exp(-i/len*8); } }
    const verb = audioCtx.createConvolver(), wet = audioCtx.createGain(), dry = audioCtx.createGain();
    verb.buffer = ir; wet.gain.value = 0.35; dry.gain.value = 0.9;
    engNode.connect(dry); engNode.connect(verb); verb.connect(wet);
    const hp = audioCtx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 32;
    const body = audioCtx.createBiquadFilter(); body.type = 'lowshelf'; body.frequency.value = 140; body.gain.value = 5;
    const lpf = audioCtx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 8500;
    dry.connect(comp); wet.connect(comp); comp.connect(hp); hp.connect(body); body.connect(lpf); lpf.connect(masterGain); masterGain.connect(audioCtx.destination);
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
         clk: s.clk, tone: s.tone, atk: s.atk, whF, whA, pops, lim: state.redline }
  });
  prevBov = bovNow;
}