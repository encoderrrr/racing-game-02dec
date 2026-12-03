// All sound is synthesized with WebAudio: an engine hum that follows speed, a
// skid hiss, countdown beeps, a boost whoosh and a finish fanfare. No audio
// files, no network. Everything here is a no-op until the player first presses
// a key or clicks, and it tolerates a browser with no audio at all.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 90;
      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = 0.4;
      engineOsc.connect(filter);
      engineOsc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();
      // Skid: looped white noise through a bandpass, silent until a drift.
      const noiseLen = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < noiseLen; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1400;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function tone(freq, seconds, type, volume, when = 0) {
    if (!ensure() || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.05);
    } catch { /* sound is decoration; a failure never stops the game */ }
  }

  return {
    /** Call from any key/click handler: audio needs a user gesture first. */
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    /** Engine hum follows the player's speed; call every frame. */
    engine(speedRatio, drifting) {
      if (!ctx || muted || !engineOsc) return;
      try {
        const freq = 55 + speedRatio * 165;
        engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.05);
        engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, ctx.currentTime, 0.05);
        engineGain.gain.setTargetAtTime(0.045 + speedRatio * 0.05, ctx.currentTime, 0.08);
        if (skidGain) skidGain.gain.setTargetAtTime(drifting ? 0.06 : 0, ctx.currentTime, 0.06);
      } catch { /* ignore */ }
    },
    engineOff() {
      if (engineGain) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      if (skidGain) skidGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    },
    countBeep(final) { tone(final ? 880 : 440, final ? 0.5 : 0.16, 'sine', 0.22); },
    lapChime() { tone(660, 0.12, 'sine', 0.18); tone(990, 0.22, 'sine', 0.18, 0.1); },
    boost() { tone(220, 0.35, 'sawtooth', 0.1); tone(440, 0.35, 'sawtooth', 0.08, 0.08); },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.2, i * 0.13));
    },
  };
}
