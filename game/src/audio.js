// Emberfall Vale — tiny WebAudio chimes, all oscillators, no audio files.
// The context is only created after the player's first key press or click,
// so the title screen stays silent until they choose to play.

export function createAudio() {
  let ctx = null;
  let master = null;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return false;
    ctx = new Factory();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, start, length, type, volume) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const at = ctx.currentTime + start;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain);
    gain.connect(master);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  return {
    unlock() { ensureContext(); },
    step() { tone(180 + Math.random() * 40, 0, 0.07, 'triangle', 0.05); },
    shard() { tone(880, 0, 0.18, 'sine', 0.5); tone(1318, 0.07, 0.24, 'sine', 0.4); },
    questDone() {
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, i * 0.1, 0.34, 'triangle', 0.45));
    },
    beaconLit() {
      tone(392, 0, 0.5, 'sine', 0.5);
      tone(587, 0.12, 0.5, 'sine', 0.45);
      tone(784, 0.24, 0.7, 'sine', 0.4);
    },
    boardVehicle() { tone(330, 0, 0.14, 'square', 0.14); tone(495, 0.09, 0.18, 'square', 0.12); },
    bump() { tone(110, 0, 0.1, 'sine', 0.3); },
    festival() {
      [523, 659, 784, 1046, 784, 1046, 1318].forEach((freq, i) => tone(freq, i * 0.14, 0.4, 'triangle', 0.45));
    },
  };
}
