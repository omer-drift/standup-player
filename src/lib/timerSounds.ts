/**
 * Timer cue tones via Web Audio API.
 * Soft countdown pings + metallic gong are synthesized; overtime uses a WAV sample.
 */

const BOO_URL = "/sounds/boo.wav";

let ctx: AudioContext | null = null;
let booBuffer: AudioBuffer | null = null;
let booLoadPromise: Promise<AudioBuffer | null> | null = null;
let booLoadFailed = false;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  return ctx;
}

async function loadBooBuffer(audio: AudioContext): Promise<AudioBuffer | null> {
  if (booBuffer) return booBuffer;
  if (booLoadFailed) return null;
  if (!booLoadPromise) {
    booLoadPromise = (async () => {
      try {
        const res = await fetch(BOO_URL);
        if (!res.ok) throw new Error(`Failed to fetch ${BOO_URL}: ${res.status}`);
        const arr = await res.arrayBuffer();
        // slice() so decodeAudioData can detach without breaking retries on some engines
        const decoded = await audio.decodeAudioData(arr.slice(0));
        booBuffer = decoded;
        return decoded;
      } catch {
        booLoadFailed = true;
        booLoadPromise = null;
        return null;
      }
    })();
  }
  return booLoadPromise;
}

function playBooViaHtmlAudio(): void {
  try {
    const el = new Audio(BOO_URL);
    el.volume = 0.9;
    void el.play().catch(() => {
      // Autoplay / missing file — stay silent.
    });
  } catch {
    // Ignore.
  }
}

/** Resume a suspended context (browsers require a prior user gesture). */
export async function unlockTimerAudio(): Promise<void> {
  const audio = getCtx();
  if (!audio) return;
  if (audio.state === "suspended") {
    try {
      await audio.resume();
    } catch {
      // Autoplay still blocked — cues stay silent until the next gesture.
    }
  }
  // Prefetch the overtime sample while the context is gesture-unlocked.
  void loadBooBuffer(audio);
}

function tone(
  audio: AudioContext,
  {
    frequency,
    duration,
    type = "sine",
    gain = 0.12,
    attack = 0.01,
    decay,
    detune = 0,
    delay = 0,
  }: {
    frequency: number;
    duration: number;
    type?: OscillatorType;
    gain?: number;
    attack?: number;
    decay?: number;
    detune?: number;
    delay?: number;
  },
): void {
  const now = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const env = audio.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  osc.detune.value = detune;
  const release = decay ?? duration * 0.85;
  env.gain.setValueAtTime(0, now);
  env.gain.linearRampToValueAtTime(gain, now + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(attack + 0.02, release));
  osc.connect(env);
  env.connect(audio.destination);
  osc.start(now);
  osc.stop(now + duration);
}

/** Soft bright ping — last 20s reminder. */
export function playPing20(): void {
  const audio = getCtx();
  if (!audio || audio.state === "suspended") return;
  tone(audio, { frequency: 880, duration: 0.18, gain: 0.1, type: "triangle" });
  tone(audio, { frequency: 1320, duration: 0.14, gain: 0.05, type: "sine", attack: 0.005 });
}

/** Slightly sharper double-tap — last 10s reminder. */
export function playPing10(): void {
  const audio = getCtx();
  if (!audio || audio.state === "suspended") return;
  tone(audio, { frequency: 988, duration: 0.12, gain: 0.11, type: "triangle", attack: 0.006 });
  tone(audio, { frequency: 1480, duration: 0.1, gain: 0.055, type: "sine", attack: 0.004 });
  tone(audio, {
    frequency: 1175,
    duration: 0.11,
    gain: 0.08,
    type: "triangle",
    attack: 0.006,
    delay: 0.11,
  });
  tone(audio, {
    frequency: 1760,
    duration: 0.09,
    gain: 0.04,
    type: "sine",
    attack: 0.004,
    delay: 0.11,
  });
}

export function playPing(at: 20 | 10 = 20): void {
  if (at === 10) playPing10();
  else playPing20();
}

/** Playful descending blip for 5…1 (higher number → higher pitch). */
export function playCountdown(second: number): void {
  const audio = getCtx();
  if (!audio || audio.state === "suspended") return;
  const clamped = Math.max(1, Math.min(5, second));
  // C5 → G4-ish ladder: bright, game-like, not harsh.
  const freqs = [0, 523.25, 587.33, 659.25, 783.99, 880];
  const frequency = freqs[clamped] ?? 660;
  tone(audio, {
    frequency,
    duration: 0.16,
    gain: 0.11,
    type: "triangle",
    attack: 0.008,
  });
  tone(audio, {
    frequency: frequency * 2,
    duration: 0.1,
    gain: 0.035,
    type: "sine",
    attack: 0.005,
  });
}

/**
 * Real-feeling gong at the deadline: inharmonic metallic partials,
 * bright strike, long shimmering decay.
 */
export function playGong(): void {
  const audio = getCtx();
  if (!audio || audio.state === "suspended") return;
  const now = audio.currentTime;
  const duration = 3.2;

  const master = audio.createGain();
  master.gain.setValueAtTime(0, now);
  master.gain.linearRampToValueAtTime(0.55, now + 0.008);
  master.gain.exponentialRampToValueAtTime(0.18, now + 0.35);
  master.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  master.connect(audio.destination);

  // Soft low shelf so the body blooms without clipping.
  const bodyFilter = audio.createBiquadFilter();
  bodyFilter.type = "lowpass";
  bodyFilter.frequency.setValueAtTime(4200, now);
  bodyFilter.frequency.exponentialRampToValueAtTime(900, now + 1.8);
  bodyFilter.Q.value = 0.7;
  bodyFilter.connect(master);

  // Inharmonic gong partials (non-integer ratios = metallic, not a soft chord).
  const partials: Array<[number, number, OscillatorType, number]> = [
    [55, 0.55, "sine", 0],
    [82.4, 0.42, "sine", 3],
    [110.5, 0.28, "triangle", -6],
    [147.2, 0.22, "sine", 8],
    [196.7, 0.16, "sine", -4],
    [247.9, 0.12, "triangle", 11],
    [331.4, 0.09, "sine", -9],
    [442.6, 0.07, "sine", 5],
    [590.1, 0.045, "triangle", -2],
    [787.3, 0.03, "sine", 14],
  ];

  for (const [freq, gain, type, detune] of partials) {
    const osc = audio.createOscillator();
    const g = audio.createGain();
    const lfo = audio.createOscillator();
    const lfoGain = audio.createGain();

    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = detune;

    // Slow shimmer / beating between partials.
    lfo.type = "sine";
    lfo.frequency.value = 0.35 + (freq % 17) * 0.04;
    lfoGain.gain.value = freq * 0.004;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    g.gain.value = gain;
    osc.connect(g);
    g.connect(bodyFilter);
    osc.start(now);
    osc.stop(now + duration);
    lfo.start(now);
    lfo.stop(now + duration);
  }

  // Strike transient: filtered noise burst + bright metallic ping.
  const noiseDuration = 0.18;
  const noiseBuffer = audio.createBuffer(
    1,
    Math.ceil(audio.sampleRate * noiseDuration),
    audio.sampleRate,
  );
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const noise = audio.createBufferSource();
  noise.buffer = noiseBuffer;
  const noiseFilter = audio.createBiquadFilter();
  noiseFilter.type = "bandpass";
  noiseFilter.frequency.value = 1800;
  noiseFilter.Q.value = 1.2;
  const noiseEnv = audio.createGain();
  noiseEnv.gain.setValueAtTime(0.22, now);
  noiseEnv.gain.exponentialRampToValueAtTime(0.0001, now + noiseDuration);
  noise.connect(noiseFilter);
  noiseFilter.connect(noiseEnv);
  noiseEnv.connect(master);
  noise.start(now);
  noise.stop(now + noiseDuration);

  // Bright attack partial that dies quickly (mallet hit).
  const strike = audio.createOscillator();
  const strikeEnv = audio.createGain();
  strike.type = "triangle";
  strike.frequency.setValueAtTime(920, now);
  strike.frequency.exponentialRampToValueAtTime(420, now + 0.12);
  strikeEnv.gain.setValueAtTime(0.2, now);
  strikeEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
  strike.connect(strikeEnv);
  strikeEnv.connect(master);
  strike.start(now);
  strike.stop(now + 0.22);
}

/**
 * Crowd "boo" sample every extra minute past the deadline (+1m, +2m, …).
 * Decoded once via Web Audio; HTMLAudioElement is a last-resort fallback.
 */
export function playBoo(): void {
  const audio = getCtx();
  if (!audio) {
    playBooViaHtmlAudio();
    return;
  }
  if (audio.state === "suspended") return;

  void loadBooBuffer(audio).then((buffer) => {
    const a = getCtx();
    if (!a || a.state === "suspended") return;
    if (!buffer) {
      playBooViaHtmlAudio();
      return;
    }
    try {
      const source = a.createBufferSource();
      source.buffer = buffer;
      const gain = a.createGain();
      gain.gain.value = 0.9;
      source.connect(gain);
      gain.connect(a.destination);
      source.start();
    } catch {
      playBooViaHtmlAudio();
    }
  });
}

export type TimerSoundKind = "ping" | "countdown" | "gong" | "boo";

export function playTimerSound(kind: TimerSoundKind, value?: number): void {
  void unlockTimerAudio().then(() => {
    switch (kind) {
      case "ping":
        playPing(value === 10 ? 10 : 20);
        break;
      case "countdown":
        playCountdown(value ?? 1);
        break;
      case "gong":
        playGong();
        break;
      case "boo":
        playBoo();
        break;
    }
  });
}
