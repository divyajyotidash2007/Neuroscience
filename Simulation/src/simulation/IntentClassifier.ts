// ============================================================
// Intent Classifier — Simulated motor-imagery classification
// ============================================================

import type { IntentLabel, IntentPrediction } from '../types';

export interface ClassifierInput {
  eegData: Record<string, number[]>;
  sampleRate: number;
}

export interface ClassifierResult {
  intent: IntentLabel;
  confidence: number;
  probabilities: Record<IntentLabel, number>;
}

/**
 * Simulated intent classifier.
 * In production, this would be replaced by a real EEGNet / ShallowConvNet
 * inference call via FastAPI.
 *
 * THIS IS A SIMULATED CLASSIFIER — it does NOT perform real EEG analysis.
 */
export class SimulatedIntentClassifier {
  private forcedIntent: IntentLabel | null = null;
  private forcedConfidence: number = 0.9;

  /**
   * Force a specific intent for demonstration.
   * Set to null to return to random/idle classification.
   */
  forceIntent(intent: IntentLabel | null, confidence: number = 0.9): void {
    this.forcedIntent = intent;
    this.forcedConfidence = confidence;
  }

  /**
   * Classify EEG data and return an intent prediction.
   * In the simulated version, this uses forced intent or returns IDLE.
   */
  classify(input: ClassifierInput): ClassifierResult {
    if (this.forcedIntent) {
      const prob = this.generateProbabilities(this.forcedIntent, this.forcedConfidence);
      return {
        intent: this.forcedIntent,
        confidence: this.forcedConfidence,
        probabilities: prob,
      };
    }

    // Default: IDLE with high confidence
    return {
      intent: 'IDLE',
      confidence: 0.85,
      probabilities: {
        IDLE: 0.85,
        LEFT_HAND: 0.06,
        RIGHT_HAND: 0.05,
        UNCERTAIN: 0.04,
      },
    };
  }

  private generateProbabilities(
    primary: IntentLabel,
    confidence: number
  ): Record<IntentLabel, number> {
    const remaining = 1 - confidence;
    const others: IntentLabel[] = ['LEFT_HAND', 'RIGHT_HAND', 'IDLE', 'UNCERTAIN'].filter(
      (i) => i !== primary
    ) as IntentLabel[];

    const noise = others.map(() => Math.random());
    const noiseSum = noise.reduce((a, b) => a + b, 0);

    const probs: Record<IntentLabel, number> = {
      LEFT_HAND: 0,
      RIGHT_HAND: 0,
      IDLE: 0,
      UNCERTAIN: 0,
    };

    probs[primary] = confidence;
    others.forEach((label, i) => {
      probs[label] = (remaining * noise[i]) / noiseSum;
    });

    return probs;
  }

  /**
   * Create an IntentPrediction object from classification result.
   */
  createPrediction(result: ClassifierResult, source: 'simulated' | 'recorded' | 'model' = 'simulated'): IntentPrediction {
    return {
      intent: result.intent,
      confidence: result.confidence,
      timestamp: Date.now(),
      source,
    };
  }
}

export const intentClassifier = new SimulatedIntentClassifier();
