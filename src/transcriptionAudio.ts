/**
 * Offline Web Audio API synthesizer for base-by-base transcription chimes.
 * Generates soft musical tones locally with zero external audio assets or network calls.
 */

export type ChimeRole = 'normal' | 'tu' | 'start' | 'stop';

// Warm pentatonic frequencies (Hz) mapped to each mRNA nucleotide
const BASE_FREQUENCIES: Record<string, number> = {
  A: 523.25, // C5
  U: 587.33, // D5
  C: 659.25, // E5
  G: 783.99, // G5
};

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }

  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay resume errors if not triggered by user gesture
    });
  }

  return sharedAudioCtx;
}

/**
 * Unlock/resume the Web Audio context during a direct user click/tap.
 */
export function primeTranscriptionAudio(): void {
  getAudioContext();
}

/**
 * Play a gentle synthesized chime for a transcribed mRNA base.
 */
export function playBaseChime(
  mrnaBase: string,
  role: ChimeRole = 'normal',
  playbackSpeed: number = 1,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const freq = BASE_FREQUENCIES[mrnaBase] ?? 523.25;
  const duration = playbackSpeed >= 2 ? 0.13 : 0.2;

  const playTone = (
    frequency: number,
    startTime: number,
    length: number,
    type: OscillatorType,
    peakGain: number,
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + length);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + length + 0.015);
  };

  if (role === 'start') {
    // Uplifting two-note shimmer when the AUG start codon completes
    playTone(freq, now, duration * 1.15, 'sine', 0.1);
    playTone(freq * 1.5, now + 0.045, duration * 1.25, 'triangle', 0.075);
  } else if (role === 'stop') {
    // Crisp lower cadence when a stop codon (UAA/UAG/UGA) completes
    playTone(freq, now, duration, 'triangle', 0.09);
    playTone(freq * 0.75, now + 0.05, duration * 1.3, 'sine', 0.09);
  } else if (role === 'tu') {
    // Slightly brighter triangle overtone to call out T -> U conversion
    playTone(freq, now, duration, 'triangle', 0.095);
    playTone(freq * 2, now, duration * 0.55, 'sine', 0.03);
  } else {
    // Pure soft bell tone for standard A/C/G bases
    playTone(freq, now, duration, 'sine', 0.095);
  }
}

/**
 * Subtle confirmation chime when the student toggles sound On.
 */
export function playToggleOnChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(659.25, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.075, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.16);
}
