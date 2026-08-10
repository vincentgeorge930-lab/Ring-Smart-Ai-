// Web Audio API Synthesizer for Ring-Smart Security Siren, Chimes, and Beeps

class SecurityAudioSynthesizer {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  // Generate dual-tone security siren (800Hz - 1200Hz frequency modulation)
  public playSiren(durationSeconds: number = 3): { stop: () => void } {
    const ctx = this.getContext();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(800, now);

    // Frequency sweep modulation
    const cycles = Math.floor(durationSeconds * 2); // 2 sweeps per sec
    for (let i = 0; i < cycles; i++) {
      const startTime = now + i * 0.5;
      osc.frequency.exponentialRampToValueAtTime(1200, startTime + 0.25);
      osc.frequency.exponentialRampToValueAtTime(800, startTime + 0.5);
    }

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.exponentialRampToValueAtTime(0.3, now + 0.05);
    gain.gain.setValueAtTime(0.3, now + durationSeconds - 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSeconds);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSeconds);

    return {
      stop: () => {
        try {
          gain.gain.cancelScheduledValues(ctx.currentTime);
          gain.gain.setValueAtTime(0.001, ctx.currentTime);
          osc.stop(ctx.currentTime + 0.01);
        } catch (e) {}
      },
    };
  }

  // Play classic Ring/Doorbell Chime (523Hz C5 -> 659Hz E5)
  public playDoorChime(): void {
    const ctx = this.getContext();
    const now = ctx.currentTime;

    // Note 1: E5 (659Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now);
    gain1.gain.setValueAtTime(0.4, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 1.2);

    // Note 2: C5 (523.25Hz) after 0.25s delay
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(523.25, now + 0.3);
    gain2.gain.setValueAtTime(0.4, now + 0.3);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.3);
    osc2.stop(now + 1.8);
  }

  // Motion Warning Beep (High pitched double pulse)
  public playMotionBeep(): void {
    const ctx = this.getContext();
    const now = ctx.currentTime;

    const createPulse = (startTime: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1400, startTime);
      gain.gain.setValueAtTime(0.3, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.12);
    };

    createPulse(now);
    createPulse(now + 0.18);
  }

  // Full Security Guard Warning Sound: Horn + Deep Voice Speech
  public speakGuardWarning(warningText: string): void {
    // Play alert chime first
    this.playMotionBeep();

    setTimeout(() => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(warningText);
        utterance.pitch = 0.82; // Deep male guard tone
        utterance.rate = 0.95;  // Firm, deliberate pace

        const selectVoice = () => {
          const voices = window.speechSynthesis.getVoices();
          const maleVoices = voices.filter((v) => {
            const name = v.name.toLowerCase();
            return (
              (name.includes('charon') ||
                name.includes('orus') ||
                name.includes('fenrir') ||
                name.includes('david') ||
                name.includes('alex') ||
                name.includes('male') ||
                name.includes('google uk english male')) &&
              !name.includes('female') &&
              !name.includes('zira')
            );
          });
          if (maleVoices.length > 0) {
            utterance.voice = maleVoices[0];
          }
          window.speechSynthesis.speak(utterance);
        };

        if (window.speechSynthesis.getVoices().length > 0) {
          selectVoice();
        } else {
          window.speechSynthesis.onvoiceschanged = selectVoice;
        }
      }
    }, 350);
  }

  // Helper to generate a WAV file Blob programmatically for download
  public createSirenWavBlob(durationSec: number = 3): Blob {
    const sampleRate = 22050;
    const numSamples = sampleRate * durationSec;
    const buffer = new Float32Array(numSamples);

    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const freq = 800 + 400 * Math.abs(Math.sin(Math.PI * t * 2)); // 800 - 1200Hz sweep
      buffer[i] = Math.sin(2 * Math.PI * freq * t) * 0.5;
    }

    // Convert float samples to 16-bit PCM WAV
    const wavBuffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(wavBuffer);

    /* RIFF identifier */
    this.writeString(view, 0, 'RIFF');
    /* RIFF chunk length */
    view.setUint32(4, 36 + numSamples * 2, true);
    /* RIFF type */
    this.writeString(view, 8, 'WAVE');
    /* format chunk identifier */
    this.writeString(view, 12, 'fmt ');
    /* format chunk length */
    view.setUint32(16, 16, true);
    /* sample format (raw PCM) */
    view.setUint16(20, 1, true);
    /* channel count (1 = mono) */
    view.setUint16(22, 1, true);
    /* sample rate */
    view.setUint32(24, sampleRate, true);
    /* byte rate (sampleRate * 2) */
    view.setUint32(28, sampleRate * 2, true);
    /* block align */
    view.setUint16(32, 2, true);
    /* bits per sample */
    view.setUint16(34, 16, true);
    /* data chunk identifier */
    this.writeString(view, 36, 'data');
    /* data chunk length */
    view.setUint32(40, numSamples * 2, true);

    for (let i = 0; i < numSamples; i++) {
      const s = Math.max(-1, Math.min(1, buffer[i]));
      view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }

    return new Blob([view], { type: 'audio/wav' });
  }

  private writeString(view: DataView, offset: number, string: string) {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }
}

export const audioSynth = new SecurityAudioSynthesizer();
