// Starlight Salvage — sounds, synthesized live with WebAudio.
// No audio files: every sound is an oscillator or filtered noise built in code.
export function createSoundBank() {
  const bank = { ctx: null, muted: false, thrustNodes: null };

  /** Create the audio context on the first real gesture (browsers demand one). */
  function ensure() {
    if (bank.ctx) return bank.ctx;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      bank.ctx = new Ctor();
    } catch {
      bank.ctx = null;
    }
    return bank.ctx;
  }

  function tone(freq, seconds, type, gainValue, slideTo) {
    const ctx = ensure();
    if (!ctx || bank.muted) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // Sound is garnish: a failed note never breaks the game.
    }
  }

  function noise(seconds, filterFreq, gainValue) {
    const ctx = ensure();
    if (!ctx || bank.muted) return;
    try {
      const length = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
    } catch {
      // See above.
    }
  }

  return {
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      bank.muted = !bank.muted;
      if (bank.muted) this.stopThrust();
      return bank.muted;
    },
    get muted() {
      return bank.muted;
    },
    startThrust() {
      const ctx = ensure();
      if (!ctx || bank.muted || bank.thrustNodes) return;
      try {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 52;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 240;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.15);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start();
        bank.thrustNodes = { osc, gain };
      } catch {
        bank.thrustNodes = null;
      }
    },
    stopThrust() {
      if (!bank.thrustNodes || !bank.ctx) {
        bank.thrustNodes = null;
        return;
      }
      try {
        const { osc, gain } = bank.thrustNodes;
        gain.gain.exponentialRampToValueAtTime(0.0001, bank.ctx.currentTime + 0.12);
        osc.stop(bank.ctx.currentTime + 0.15);
      } catch {
        // Ignore.
      }
      bank.thrustNodes = null;
    },
    scanPing() {
      tone(880, 0.7, 'sine', 0.12, 1760);
      tone(1320, 0.5, 'sine', 0.06, 1980);
    },
    dockClunk() {
      tone(140, 0.18, 'square', 0.1, 90);
      noise(0.12, 500, 0.08);
    },
    pickupChime() {
      tone(523, 0.16, 'sine', 0.12);
      setTimeout(() => tone(659, 0.16, 'sine', 0.12), 90);
      setTimeout(() => tone(784, 0.28, 'sine', 0.12), 180);
    },
    collisionThud() {
      noise(0.25, 300, 0.22);
      tone(70, 0.25, 'sine', 0.18, 40);
    },
    alarm() {
      tone(620, 0.22, 'square', 0.07, 620);
      setTimeout(() => tone(620, 0.22, 'square', 0.07, 620), 260);
    },
    victoryArpeggio() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.4, 'sine', 0.12), i * 140);
      });
    },
  };
}
