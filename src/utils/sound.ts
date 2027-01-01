let audioCtx: AudioContext | null = null;
let audioUnlocked = false;

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    try {
      audioCtx = new AudioContextCtor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockKitchenAudio(): void {
  const ctx = ensureAudioContext();
  if (!ctx || audioUnlocked) return;
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    audioUnlocked = true;
  } catch {
    // Ignore unlock failures on restricted browsers
  }
}

export function isKitchenAudioReady(): boolean {
  return !!audioCtx && audioCtx.state === 'running';
}

export function playKitchenBell(variant: 'new_order' | 'overdue' | 'success' = 'new_order'): void {
  const ctx = ensureAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  const now = ctx.currentTime;
  const playTone = (freq: number, start: number, duration: number, volume = 0.22) => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = variant === 'overdue' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.04);
    } catch {
      // Ignore Web Audio errors
    }
  };

  if (variant === 'new_order') {
    playTone(1046.5, now, 0.28, 0.26);
    playTone(1318.5, now + 0.18, 0.36, 0.26);
    playTone(1568, now + 0.38, 0.45, 0.2);
  } else if (variant === 'overdue') {
    playTone(440, now, 0.2, 0.14);
    playTone(392, now + 0.22, 0.25, 0.14);
  } else {
    playTone(784, now, 0.18, 0.18);
    playTone(1046.5, now + 0.14, 0.26, 0.18);
  }
}

export function speakIndonesian(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'id-ID';
    utterance.rate = 0.96;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors on restricted browsers
  }
}
