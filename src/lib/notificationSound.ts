const SOUND_PREF_KEY = 'eptsp_admin_sound_enabled';

let sharedAudioCtx: AudioContext | null = null;
let lastPlayedAt = 0;

function getAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window &
    typeof globalThis & { webkitAudioContext?: new () => AudioContext };
  return win.AudioContext || win.webkitAudioContext || null;
}

function getOrCreateAudioContext(): AudioContext | null {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

export function isAdminSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SOUND_PREF_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setAdminSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors (private mode, quota, etc.)
  }
}

export function unlockNotificationAudio(): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {
      // Browser may still block until next gesture
    });
  }
}

/**
 * Plays a gentle two-note chat-style chime (Web Audio API, no external MP3 required).
 * Deduplicated slightly so simultaneous snapshots don't overlap harshly.
 */
export function playChatNotificationSound(options?: { force?: boolean }): boolean {
  if (!options?.force && !isAdminSoundEnabled()) return false;
  const nowMs = Date.now();
  if (!options?.force && nowMs - lastPlayedAt < 600) return false;

  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {
      // Silent fallback if autoplay blocked before user interaction
    });
  }

  try {
    const start = ctx.currentTime + 0.01;
    const playTone = (
      freq: number,
      offset: number,
      duration: number,
      peakGain: number,
      type: OscillatorType
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start + offset);

      gain.gain.setValueAtTime(0.0001, start + offset);
      gain.gain.linearRampToValueAtTime(peakGain, start + offset + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start + offset);
      osc.stop(start + offset + duration + 0.02);
    };

    // Classic pleasant two-note chat "ting-ping" chime (A5 -> E6)
    playTone(880, 0, 0.22, 0.14, 'sine');
    playTone(1318.51, 0.11, 0.34, 0.16, 'sine');
    playTone(1760, 0.11, 0.24, 0.04, 'triangle');

    lastPlayedAt = nowMs;
    return true;
  } catch {
    return false;
  }
}
