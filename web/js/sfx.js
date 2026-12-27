// sfx.js — short plucked-string sounds and a light buzz for exercise feedback.
// Synthesised, so there are no files to download. Can be turned off in Profile.

const KEY = "kimura.sound_off";
let ctx = null;

export function soundOn() {
  try { return localStorage.getItem(KEY) !== "1"; } catch { return true; }
}
export function setSound(on) {
  try { on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, "1"); } catch { /* private mode */ }
}

function pluck(freq, at, length, volume, type = "triangle") {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq * 1.012, t);
  osc.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

// Notes of the In scale (D Eb G A Bb), the one koto pieces are tuned to.
const SOUNDS = {
  tap: () => pluck(880, 0, 0.07, 0.05),
  right: () => { pluck(587.3, 0, 0.35, 0.13); pluck(880, 0.09, 0.5, 0.13); },
  wrong: () => { pluck(196, 0, 0.3, 0.12); pluck(155.6, 0.11, 0.4, 0.1); },
  finish: () => [293.7, 440, 587.3, 622.3, 880, 1174.7].forEach((f, i) => pluck(f, i * 0.11, 0.9, 0.12)),
};
const BUZZ = { right: 18, wrong: [28, 50, 28], finish: [18, 60, 18, 60, 40] };

export function play(name) {
  if (!soundOn()) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    SOUNDS[name]();
  } catch { /* no audio on this device */ }
  try { if (BUZZ[name] && navigator.vibrate) navigator.vibrate(BUZZ[name]); } catch { /* not allowed */ }
}
