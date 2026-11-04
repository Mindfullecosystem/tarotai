/* ============================================================================
   Sintetizador Web Audio Procedural para el Santuario 3D de Arcana
   - Cero archivos externos (sin riesgo de 404)
   - Inicializado estrictamente tras gesto del usuario
   ============================================================================ */

export class SanctuaryAudio {
  private ctx: AudioContext | null = null;
  private droneGain: GainNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private muted = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    this.startDroneIfNeeded();
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    if (this.droneGain && this.ctx) {
      this.droneGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.035,
        this.ctx.currentTime,
        0.08
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private startDroneIfNeeded(): void {
    if (!this.ctx || this.droneOscA) return;
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(340, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(this.muted ? 0 : 0.035, now);

    const oscA = this.ctx.createOscillator();
    oscA.type = "sine";
    oscA.frequency.setValueAtTime(110, now); // A2

    const oscB = this.ctx.createOscillator();
    oscB.type = "triangle";
    oscB.frequency.setValueAtTime(164.81, now); // E3 quinta justa

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    oscA.start(now);
    oscB.start(now);

    this.droneGain = gain;
    this.droneOscA = oscA;
    this.droneOscB = oscB;
  }

  public playEssencePickup(comboStep = 0): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 587.33, 659.25, 783.99, 880];
    const freq = notes[comboStep % notes.length];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.22);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playAstralPulse(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(146.83, now + 0.45);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playCardAwaken(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880]; // A major celestial

    chord.forEach((freq, idx) => {
      if (!this.ctx) return;
      const start = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.1, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.65);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.68);
    });
  }

  public playShadowHit(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.28);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playVictoryRitual(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const fanfare = [440, 554.37, 659.25, 880, 1108.73];
    fanfare.forEach((f, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.1;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.9);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.95);
    });
  }

  public dispose(): void {
    try {
      this.droneOscA?.stop();
      this.droneOscB?.stop();
    } catch {
      // ignore
    }
    this.droneOscA = null;
    this.droneOscB = null;
    this.droneGain = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
