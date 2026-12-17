/**
 * Timer sounds, made with WebAudio so there is no file to load. Phones only
 * allow sound after a tap, so call unlockSound() from a button press first.
 */
let ctx: AudioContext | null = null;

const MUTE_KEY = "offseason:mute";

export function isMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // Private mode: the choice just doesn't stick.
  }
}

export function unlockSound() {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    // No WebAudio: the timer still shows and vibrates.
  }
}

function tone(freq: number, seconds: number, delay = 0) {
  if (!ctx || isMuted()) return;
  const at = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.35, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + seconds);
}

/** 3, 2, 1. */
export function tick() {
  tone(660, 0.12);
}

/** Time to work. */
export function goSound() {
  tone(990, 0.45);
  if ("vibrate" in navigator) navigator.vibrate([80, 40, 80]);
}

/** Set over, rest now. */
export function stopSound() {
  tone(520, 0.18);
  tone(390, 0.35, 0.2);
  if ("vibrate" in navigator) navigator.vibrate(200);
}
