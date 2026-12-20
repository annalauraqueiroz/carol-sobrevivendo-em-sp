const MUTE_KEY = 'carol_sp_muted';

class RetroAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  private getCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    return this.muted;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.08,
    delay = 0,
    slideTo?: number
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }

      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // ignore WebAudio errors on restricted mobile browsers
    }
  }

  playClick() {
    this.tone(520, 0.05, 'square', 0.05);
  }

  playJump() {
    this.tone(240, 0.14, 'square', 0.07, 0, 560);
  }

  playCoin() {
    this.tone(660, 0.07, 'square', 0.07, 0);
    this.tone(990, 0.12, 'square', 0.07, 0.06);
  }

  playHit() {
    this.tone(170, 0.16, 'sawtooth', 0.09, 0, 65);
  }

  playBuy() {
    this.tone(523, 0.07, 'triangle', 0.09, 0);
    this.tone(659, 0.07, 'triangle', 0.09, 0.07);
    this.tone(784, 0.13, 'triangle', 0.09, 0.14);
  }

  playSuccess() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => this.tone(n, 0.1, 'square', 0.06, idx * 0.08));
  }

  playVictory() {
    const notes = [523, 659, 784, 659, 784, 1046];
    notes.forEach((n, idx) => this.tone(n, 0.14, 'square', 0.07, idx * 0.1));
  }

  playGameOver() {
    const notes = [392, 349, 311, 261];
    notes.forEach((n, idx) => this.tone(n, 0.2, 'sawtooth', 0.07, idx * 0.16));
  }
}

export const audio = new RetroAudio();
