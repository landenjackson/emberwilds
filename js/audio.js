// Sound: everything is synthesised in WebAudio — no files, no network.
// A wind-and-drone ambience bed, a slow generative melody, and one-shot effects
// for swings, hits, pickups, mounts, rest, rewards and the beacon fanfare.

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicOn = true;
    this.sfxOn = true;
    this.started = false;
    this.nextNoteT = 0;
    this.melodyStep = 0;
  }

  /** Must be called from a user gesture (the title screen click). */
  start() {
    if (this.started) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.32;
      this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.8;
      this.sfxBus.connect(this.master);
      this.startAmbience();
      this.started = true;
      this.nextNoteT = this.ctx.currentTime + 0.5;
    } catch {
      this.ctx = null; // a browser without WebAudio: play silent
    }
  }

  startAmbience() {
    const ctx = this.ctx;
    // wind: looped filtered noise
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brownish noise
      d[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0.24;
    src.connect(filter).connect(g).connect(this.musicBus);
    src.start();

    // low drone: two detuned sines a fifth apart
    for (const [freq, gain] of [[55, 0.05], [82.5, 0.035]]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.value = gain;
      osc.connect(og).connect(this.musicBus);
      osc.start();
    }
  }

  /** One tone with envelope; freq in Hz, dur in seconds. */
  tone(freq, dur, type = 'sine', gain = 0.2, when = 0, bus = null, slide = 0) {
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(bus ?? this.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** Filtered noise burst for swipes and thuds. */
  noise(dur, freq, gain = 0.25, when = 0) {
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t);
  }

  play(name) {
    if (!this.started || !this.sfxOn) return;
    switch (name) {
      case 'swing': this.noise(0.14, 1900, 0.16); break;
      case 'hit': this.noise(0.12, 240, 0.3); this.tone(90, 0.12, 'triangle', 0.22, 0, null, -30); break;
      case 'kill': this.noise(0.2, 500, 0.28); this.tone(140, 0.25, 'sawtooth', 0.12, 0, null, -80); break;
      case 'pickup': this.tone(660, 0.09, 'sine', 0.14); this.tone(990, 0.1, 'sine', 0.12, 0.06); break;
      case 'dash': this.noise(0.18, 900, 0.14); break;
      case 'hurt': this.tone(180, 0.2, 'sawtooth', 0.2, 0, null, -90); this.noise(0.15, 300, 0.2); break;
      case 'mount': this.noise(0.3, 700, 0.18); this.tone(220, 0.25, 'triangle', 0.14, 0.05, null, 120); break;
      case 'rest': this.tone(392, 0.3, 'sine', 0.14); this.tone(523, 0.4, 'sine', 0.12, 0.15); break;
      case 'reward': [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.14, i * 0.09)); break;
      case 'rekindle': // the fanfare: a rising arpeggio over a chord
        [262, 330, 392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.16, i * 0.12));
        [131, 165, 196].forEach((f) => this.tone(f, 1.6, 'sine', 0.1, 0.5));
        break;
      case 'quest': this.tone(587, 0.14, 'sine', 0.13); this.tone(880, 0.16, 'sine', 0.12, 0.1); break;
      case 'deny': this.tone(160, 0.16, 'square', 0.1); break;
    }
  }

  /** The generative melody: a sparse pentatonic line over slow warm chords. */
  updateMusic() {
    if (!this.ctx || !this.musicOn || !this.started) return;
    const t = this.ctx.currentTime;
    if (t < this.nextNoteT) return;
    const scale = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
    const chordRoots = [110, 87.3, 98, 73.4];
    const bar = Math.floor(t / 6) % chordRoots.length;

    if (this.melodyStep % 4 === 0) {
      // pad chord at the bar line
      const root = chordRoots[bar];
      for (const mult of [1, 1.5, 2]) {
        this.tone(root * mult, 5.5, 'sine', 0.045, 0.02, this.musicBus);
      }
    }
    if (Math.random() < 0.62) {
      const note = scale[Math.floor(Math.random() * scale.length)];
      this.tone(note, 1.1, 'triangle', 0.05, 0.01, this.musicBus);
    }
    this.melodyStep++;
    this.nextNoteT = t + 0.75 + Math.random() * 0.45;
  }

  toggleMusic() {
    this.musicOn = !this.musicOn;
    if (this.musicBus) this.musicBus.gain.value = this.musicOn ? 0.32 : 0;
    return this.musicOn;
  }
}
