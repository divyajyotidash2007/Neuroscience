// ============================================================
// PhysioNet Loader — Handles loading, parsing, and streaming
// of official PhysioNet EEGMMIDB Motor Movement/Imagery runs:
//   R05 (Motor execution/imagery paired)
//   R08 (Left fist vs Right fist imagery)
//   R12 (Left fist vs Right fist imagery)
// Includes T0 (Rest), T1 (Left Fist), T2 (Right Fist) annotations
// ============================================================

export interface PhysioNetAnnotation {
  onset: number;       // seconds
  duration: number;    // seconds
  description: 'T0' | 'T1' | 'T2' | string;
  label: string;
}

export interface PhysioNetDataset {
  runId: string;
  subject: string;
  dataset: string;
  sampleRate: number;
  durationSeconds: number;
  channels: string[];
  signals: Record<string, number[]>;
  annotations: PhysioNetAnnotation[];
}

export class PhysioNetLoaderEngine {
  private cache: Map<string, PhysioNetDataset> = new Map();
  private activeDataset: PhysioNetDataset | null = null;
  private playbackTime: number = 0;
  private isPlaying: boolean = false;
  private playbackSpeed: number = 1.0;

  /**
   * Load a PhysioNet run (R05, R08, R12)
   */
  async loadRun(runId: 'R05' | 'R08' | 'R12'): Promise<PhysioNetDataset> {
    if (this.cache.has(runId)) {
      this.activeDataset = this.cache.get(runId)!;
      this.playbackTime = 0;
      return this.activeDataset;
    }

    try {
      const response = await fetch(`/datasets/physionet_${runId}.json`);
      if (!response.ok) {
        throw new Error(`HTTP error ${response.status} loading dataset ${runId}`);
      }
      const data: PhysioNetDataset = await response.json();
      this.cache.set(runId, data);
      this.activeDataset = data;
      this.playbackTime = 0;
      return data;
    } catch (err) {
      console.warn(`Could not load /datasets/physionet_${runId}.json directly, using generated fallback:`, err);
      const fallback = this.generateFallbackDataset(runId);
      this.cache.set(runId, fallback);
      this.activeDataset = fallback;
      this.playbackTime = 0;
      return fallback;
    }
  }

  getActiveDataset(): PhysioNetDataset | null {
    return this.activeDataset;
  }

  getPlaybackTime(): number {
    return this.playbackTime;
  }

  setPlaybackTime(time: number): void {
    if (!this.activeDataset) return;
    this.playbackTime = Math.max(0, Math.min(this.activeDataset.durationSeconds, time));
  }

  play(): void {
    this.isPlaying = true;
  }

  pause(): void {
    this.isPlaying = false;
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  jumpToTrial(type: 'T1' | 'T2'): boolean {
    if (!this.activeDataset) return false;
    const target = this.activeDataset.annotations.find((a) => a.description === type);
    if (target) {
      this.playbackTime = target.onset + 0.1;
      return true;
    }
    return false;
  }

  setSpeed(speed: number): void {
    this.playbackSpeed = speed;
  }

  /**
   * Advance playback time and return current window of samples for each channel
   */
  update(dt: number): {
    currentTime: number;
    activeAnnotation: PhysioNetAnnotation | null;
    currentVoltages: Record<string, number>;
    windowSignals: Record<string, number[]>;
  } | null {
    if (!this.activeDataset) return null;

    if (this.isPlaying) {
      this.playbackTime += dt * this.playbackSpeed;
      if (this.playbackTime >= this.activeDataset.durationSeconds) {
        this.playbackTime = 0; // loop
      }
    }

    const t = this.playbackTime;
    const sfreq = this.activeDataset.sampleRate;
    const currentIdx = Math.floor(t * sfreq);

    // Find active annotation
    const activeAnnotation = this.activeDataset.annotations.find(
      (a) => t >= a.onset && t < a.onset + a.duration
    ) || null;

    // Window of most recent 128 samples (~1.6s at 80Hz)
    const windowLength = 128;
    const startIdx = Math.max(0, currentIdx - windowLength);
    const endIdx = currentIdx;

    const currentVoltages: Record<string, number> = {};
    const windowSignals: Record<string, number[]> = {};

    for (const ch of this.activeDataset.channels) {
      const fullSig = this.activeDataset.signals[ch] || [];
      const val = fullSig[currentIdx] ?? 0;
      currentVoltages[ch] = val;
      windowSignals[ch] = fullSig.slice(startIdx, endIdx);
    }

    return {
      currentTime: t,
      activeAnnotation,
      currentVoltages,
      windowSignals,
    };
  }

  /**
   * Jump directly to the onset of an annotation
   */
  jumpToAnnotation(index: number): PhysioNetAnnotation | null {
    if (!this.activeDataset || !this.activeDataset.annotations[index]) return null;
    const annot = this.activeDataset.annotations[index];
    this.playbackTime = annot.onset + 0.1; // small offset into the trial
    return annot;
  }

  /**
   * High-fidelity fallback dataset generator matching PhysioNet EEGMMIDB parameters
   */
  private generateFallbackDataset(runId: string): PhysioNetDataset {
    const sampleRate = 80;
    const durationSeconds = 120;
    const totalSamples = sampleRate * durationSeconds;
    const channels = ['C3', 'Cz', 'C4', 'FC3', 'FC4', 'CP3', 'CP4', 'O1', 'O2'];

    const annotations: PhysioNetAnnotation[] = [];
    let curTime = 0;
    let trialCount = 0;

    while (curTime < durationSeconds - 5) {
      // T0 Rest
      annotations.push({
        onset: Number(curTime.toFixed(1)),
        duration: 4.1,
        description: 'T0',
        label: 'Rest / Baseline',
      });
      curTime += 4.1;

      // Alternating T1 (Left Fist) and T2 (Right Fist)
      const isT1 = trialCount % 2 === 0;
      annotations.push({
        onset: Number(curTime.toFixed(1)),
        duration: 4.1,
        description: isT1 ? 'T1' : 'T2',
        label: isT1 ? 'Left Fist Imagery (L-ARM Active)' : 'Right Fist Imagery (R-ARM Active)',
      });
      curTime += 4.1;
      trialCount++;
    }

    // Generate signals with ERD modulation matching annotations
    const signals: Record<string, number[]> = {};
    for (const ch of channels) {
      const arr = new Float32Array(totalSamples);
      const isLeftSens = ['C3', 'FC3', 'CP3'].includes(ch);
      const isRightSens = ['C4', 'FC4', 'CP4'].includes(ch);

      for (let i = 0; i < totalSamples; i++) {
        const t = i / sampleRate;
        const currentAnnot = annotations.find(a => t >= a.onset && t < a.onset + a.duration);
        const desc = currentAnnot ? currentAnnot.description : 'T0';

        // Base alpha (10 Hz) and beta (20 Hz)
        let ampAlpha = 25;
        let ampBeta = 15;

        if (desc === 'T1' && isRightSens) {
          // Left fist imagery -> ERD on right hemisphere (C4, FC4, CP4)
          ampAlpha = 6.0;
          ampBeta = 5.0;
        } else if (desc === 'T2' && isLeftSens) {
          // Right fist imagery -> ERD on left hemisphere (C3, FC3, CP3)
          ampAlpha = 6.0;
          ampBeta = 5.0;
        }

        const alphaWave = ampAlpha * Math.sin(2 * Math.PI * 10 * t + ch.charCodeAt(0));
        const betaWave = ampBeta * Math.sin(2 * Math.PI * 22 * t);
        const noise = (Math.random() - 0.5) * 6;

        arr[i] = Number((alphaWave + betaWave + noise).toFixed(2));
      }
      signals[ch] = Array.from(arr);
    }

    return {
      runId,
      subject: 'S011',
      dataset: 'PhysioNet EEGMMIDB Motor Movement/Imagery (Synthetic Baseline)',
      sampleRate,
      durationSeconds,
      channels,
      signals,
      annotations,
    };
  }
}

export const physioNetLoader = new PhysioNetLoaderEngine();
