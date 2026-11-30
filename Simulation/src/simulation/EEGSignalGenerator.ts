import type { EEGChannel, IntentLabel } from '../types';
import { EEG_CHANNELS, EEG_CHANNELS_10_20 } from '../types';

// Frequency bands relevant to motor imagery
const ALPHA_LOW = 8;
const ALPHA_HIGH = 12;
const BETA_LOW = 13;
const BETA_HIGH = 30;
const MU_CENTER = 10;

interface ChannelConfig {
  baseAmplitude: number;
  noiseLevel: number;
  alphaWeight: number;
  betaWeight: number;
  muSensitivity: number; // How much this channel responds to motor imagery
  hemisphereWeight: number; // -1 left, 0 center, 1 right
}

const CHANNEL_CONFIGS: Record<string, ChannelConfig> = {
  Fp1: { baseAmplitude: 18, noiseLevel: 6, alphaWeight: 0.2, betaWeight: 0.4, muSensitivity: 0.1, hemisphereWeight: -1 },
  Fp2: { baseAmplitude: 18, noiseLevel: 6, alphaWeight: 0.2, betaWeight: 0.4, muSensitivity: 0.1, hemisphereWeight: 1 },
  F3:  { baseAmplitude: 20, noiseLevel: 5, alphaWeight: 0.3, betaWeight: 0.5, muSensitivity: 0.3, hemisphereWeight: -1 },
  Fz:  { baseAmplitude: 20, noiseLevel: 4, alphaWeight: 0.3, betaWeight: 0.4, muSensitivity: 0.2, hemisphereWeight: 0 },
  F4:  { baseAmplitude: 20, noiseLevel: 5, alphaWeight: 0.3, betaWeight: 0.5, muSensitivity: 0.3, hemisphereWeight: 1 },
  FC3: { baseAmplitude: 26, noiseLevel: 4, alphaWeight: 0.5, betaWeight: 0.5, muSensitivity: 0.85, hemisphereWeight: -1 },
  FC4: { baseAmplitude: 26, noiseLevel: 4, alphaWeight: 0.5, betaWeight: 0.5, muSensitivity: 0.85, hemisphereWeight: 1 },
  C3:  { baseAmplitude: 30, noiseLevel: 5, alphaWeight: 0.6, betaWeight: 0.4, muSensitivity: 0.95, hemisphereWeight: -1 },
  Cz:  { baseAmplitude: 25, noiseLevel: 4, alphaWeight: 0.5, betaWeight: 0.3, muSensitivity: 0.4, hemisphereWeight: 0 },
  C4:  { baseAmplitude: 30, noiseLevel: 5, alphaWeight: 0.6, betaWeight: 0.4, muSensitivity: 0.95, hemisphereWeight: 1 },
  CP3: { baseAmplitude: 26, noiseLevel: 4, alphaWeight: 0.5, betaWeight: 0.4, muSensitivity: 0.85, hemisphereWeight: -1 },
  CP4: { baseAmplitude: 26, noiseLevel: 4, alphaWeight: 0.5, betaWeight: 0.4, muSensitivity: 0.85, hemisphereWeight: 1 },
  T3:  { baseAmplitude: 22, noiseLevel: 5, alphaWeight: 0.4, betaWeight: 0.4, muSensitivity: 0.3, hemisphereWeight: -1 },
  T4:  { baseAmplitude: 22, noiseLevel: 5, alphaWeight: 0.4, betaWeight: 0.4, muSensitivity: 0.3, hemisphereWeight: 1 },
  P3:  { baseAmplitude: 22, noiseLevel: 4, alphaWeight: 0.7, betaWeight: 0.3, muSensitivity: 0.4, hemisphereWeight: -1 },
  Pz:  { baseAmplitude: 22, noiseLevel: 4, alphaWeight: 0.6, betaWeight: 0.3, muSensitivity: 0.3, hemisphereWeight: 0 },
  P4:  { baseAmplitude: 22, noiseLevel: 4, alphaWeight: 0.7, betaWeight: 0.3, muSensitivity: 0.4, hemisphereWeight: 1 },
  O1:  { baseAmplitude: 35, noiseLevel: 5, alphaWeight: 0.8, betaWeight: 0.2, muSensitivity: 0.1, hemisphereWeight: -1 },
  O2:  { baseAmplitude: 35, noiseLevel: 5, alphaWeight: 0.8, betaWeight: 0.2, muSensitivity: 0.1, hemisphereWeight: 1 },
};

export class EEGSignalGenerator {
  private sampleRate: number;
  private time: number = 0;
  private buffers: Map<string, number[]> = new Map();
  private bufferSize: number;
  private currentIntent: IntentLabel = 'IDLE';
  private intentTransition: number = 0; // 0-1 smooth transition

  constructor(sampleRate: number = 256, windowSeconds: number = 4) {
    this.sampleRate = sampleRate;
    this.bufferSize = sampleRate * windowSeconds;

    for (const ch of EEG_CHANNELS_10_20) {
      this.buffers.set(ch, new Array(this.bufferSize).fill(0));
    }
  }

  setIntent(intent: IntentLabel): void {
    this.currentIntent = intent;
    this.intentTransition = 0;
  }

  /** Generate one batch of samples (call at ~60fps with samplesPerFrame = sampleRate/60) */
  generateSamples(count: number): Record<string, number[]> {
    // Smooth intent transition
    this.intentTransition = Math.min(1, this.intentTransition + 0.02 * count);

    const result: Record<string, number[]> = {};

    for (const ch of EEG_CHANNELS_10_20) {
      const config = CHANNEL_CONFIGS[ch];
      if (!config) continue;
      const buffer = this.buffers.get(ch) || new Array(this.bufferSize).fill(0);
      const newSamples: number[] = [];

      for (let i = 0; i < count; i++) {
        const t = this.time + i / this.sampleRate;
        const sample = this.generateSample(ch, config, t);
        newSamples.push(sample);
      }

      // Shift buffer and append new samples
      const updated = [...buffer.slice(count), ...newSamples];
      this.buffers.set(ch, updated);
      result[ch] = updated;
    }

    this.time += count / this.sampleRate;
    return result;
  }

  private generateSample(channel: string, config: ChannelConfig, t: number): number {
    // Base oscillations
    let signal = 0;

    // Alpha band (8-12 Hz)
    const alphaFreq = ALPHA_LOW + Math.sin(t * 0.1) * 2;
    signal += config.alphaWeight * config.baseAmplitude *
      Math.sin(2 * Math.PI * alphaFreq * t + channel.charCodeAt(0) * 0.5);

    // Beta band (13-30 Hz)
    const betaFreq = BETA_LOW + Math.sin(t * 0.3) * 8;
    signal += config.betaWeight * config.baseAmplitude * 0.5 *
      Math.sin(2 * Math.PI * betaFreq * t + channel.charCodeAt(1) * 0.3);

    // Mu rhythm (motor cortex specific, ~10 Hz)
    const muAmplitude = this.getMuModulation(config, t);
    signal += muAmplitude * Math.sin(2 * Math.PI * MU_CENTER * t);

    // Low frequency drift
    signal += 3 * Math.sin(2 * Math.PI * 0.5 * t + channel.charCodeAt(0));

    // High frequency components
    signal += config.baseAmplitude * 0.15 *
      Math.sin(2 * Math.PI * 40 * t) * (0.3 + 0.7 * Math.random());

    // Noise
    signal += (Math.random() - 0.5) * 2 * config.noiseLevel;

    // Occasional eye-blink artifact (mainly frontal)
    if (channel.startsWith('F') && Math.random() < 0.0003) {
      signal += 80 * Math.exp(-((t % 1) * 10));
    }

    return signal;
  }

  private getMuModulation(config: ChannelConfig, t: number): number {
    const transition = this.intentTransition;

    let baselineMu = config.muSensitivity * config.baseAmplitude * 0.7;

    if (this.currentIntent === 'IDLE') {
      return baselineMu;
    }

    if (this.currentIntent === 'UNCERTAIN') {
      // Slight, noisy change
      return baselineMu * (1 + 0.1 * Math.sin(t * 3) * transition);
    }

    // Motor imagery: Event-Related Desynchronization (ERD)
    // Left hand imagery → ERD on contralateral (right, C4) side
    // Right hand imagery → ERD on contralateral (left, C3) side
    const isLeftImagery = this.currentIntent === 'LEFT_HAND';
    const contralateralSide = isLeftImagery ? 1 : -1; // 1=right, -1=left

    if (config.hemisphereWeight * contralateralSide > 0) {
      // Contralateral channel: mu suppression (ERD)
      return baselineMu * (1 - 0.6 * transition);
    } else if (config.hemisphereWeight * contralateralSide < 0) {
      // Ipsilateral channel: slight increase (ERS)
      return baselineMu * (1 + 0.2 * transition);
    }

    return baselineMu;
  }

  getBuffers(): Record<string, number[]> {
    const result: Record<string, number[]> = {};
    for (const ch of EEG_CHANNELS_10_20) {
      const buf = this.buffers.get(ch);
      if (buf) result[ch] = [...buf];
    }
    return result;
  }

  getElectrodeVoltages(): Record<string, number> {
    const voltages: Record<string, number> = {};
    for (const ch of EEG_CHANNELS_10_20) {
      const buf = this.buffers.get(ch);
      if (buf && buf.length > 0) {
        voltages[ch] = buf[buf.length - 1];
      } else {
        voltages[ch] = 0;
      }
    }
    return voltages;
  }

  reset(): void {
    this.time = 0;
    this.currentIntent = 'IDLE';
    this.intentTransition = 0;
    for (const ch of EEG_CHANNELS_10_20) {
      this.buffers.set(ch, new Array(this.bufferSize).fill(0));
    }
  }
}

export const eegGenerator = new EEGSignalGenerator(256, 4);
