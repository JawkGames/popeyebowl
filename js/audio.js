// Sesler (Web Audio). Ses düğmesi 3 dokunuş: 0 hepsi açık → 1 müzik kapalı → 2 hepsi kapalı → 0.
// Top yuvarlanma sesi döngüdür: sesi ve tonu topun hızına göre değişir.
import { read, save } from './save.js';
const CLIPS = ['click', 'release', 'pin', 'pinheavy', 'knock', 'crash', 'gutter', 'super', 'miss', 'pickup', 'popper', 'applause', 'birdie', 'bogey', 'tick', 'clear'];
export const audio = {
  mode: +read('sound', 0),
  clips: {},
  rate: 1,
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const c = (this.ctx = new AudioContext());
    this.fx = c.createGain();
    this.fx.connect(c.destination);
    const load = (id) =>
      fetch('assets/sounds/' + id + '.ogg')
        .then((r) => r.arrayBuffer())
        .then((b) => c.decodeAudioData(b));
    for (const id of CLIPS)
      load(id)
        .then((b) => (this.clips[id] = b))
        .catch(() => {});
    this.music = c.createGain();
    this.music.connect(c.destination);
    this.music.gain.value = this.mode ? 0 : 0.2;
    load('tide')
      .then((buffer) => {
        const loop = (this.loop = c.createBufferSource());
        loop.buffer = buffer;
        loop.loop = true;
        loop.playbackRate.value = this.rate;
        loop.connect(this.music);
        loop.start();
      })
      .catch(() => {});
    // yuvarlanma döngüsü
    this.rollGain = c.createGain();
    this.rollGain.gain.value = 0;
    this.rollGain.connect(this.fx);
    load('roll')
      .then((buffer) => {
        const r = (this.rollSrc = c.createBufferSource());
        r.buffer = buffer;
        r.loop = true;
        r.connect(this.rollGain);
        r.start();
      })
      .catch(() => {});
  },
  // her salonun kendi müzik hızı / tonu
  venue(rate) {
    this.rate = rate;
    if (this.loop) this.loop.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.4);
  },
  // k: 0 sessiz .. 1 en hızlı top; uzaklık (far 0..1) sesi kısar
  roll(k, far = 0) {
    if (!this.rollGain) return;
    const v = this.mode === 2 ? 0 : k * (1 - far * 0.55) * 0.9;
    this.rollGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.06);
    if (this.rollSrc) this.rollSrc.playbackRate.setTargetAtTime(0.75 + k * 0.5, this.ctx.currentTime, 0.1);
  },
  cycle() {
    this.mode = (this.mode + 1) % 3;
    save('sound', this.mode);
    if (this.music) this.music.gain.value = this.mode ? 0 : 0.2;
  },
  play(k, vol = 1, rate = 1) {
    if (this.mode === 2 || !this.ctx || !this.clips[k]) return;
    const a = this.ctx.createBufferSource();
    a.buffer = this.clips[k];
    a.playbackRate.value = rate;
    if (vol !== 1) {
      const g = this.ctx.createGain();
      g.gain.value = vol;
      a.connect(g);
      g.connect(this.fx);
    } else a.connect(this.fx);
    a.start();
  },
};
