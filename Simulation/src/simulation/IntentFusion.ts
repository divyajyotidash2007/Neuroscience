// ============================================================
// Intent Fusion — Combines EEG intent + eye-gaze + perception
// ============================================================

import type { IntentPrediction, GazeState, DetectedObject, ObjectClass, GazeTarget } from '../types';

export interface FusionInput {
  intentPrediction: IntentPrediction;
  gazeState: GazeState;
  detectedObjects: DetectedObject[];
  selectedObjectId: string | null;
}

export interface FusionResult {
  shouldExecute: boolean;
  intent: IntentPrediction['intent'];
  targetObjectId: string | null;
  targetObjectClass: ObjectClass | null;
  fusedConfidence: number;
  reason: string;
  gazeConfirmed: boolean;
}

/**
 * Intent Fusion Module
 *
 * Combines EEG motor-imagery classification with eye-gaze context
 * and perception data to produce an actionable robot command.
 *
 * Fusion logic:
 * 1. If intent is IDLE or UNCERTAIN → no action.
 * 2. If intent is LEFT_HAND or RIGHT_HAND → check gaze target.
 * 3. If gaze points to a detected object → confirm target.
 * 4. If gaze is absent or conflicting → use selected object or reduce confidence.
 * 5. Output: intent + target + fused confidence + execution decision.
 */
export class IntentFusionEngine {
  private confidenceThreshold = 0.6;

  fuse(input: FusionInput): FusionResult {
    const { intentPrediction, gazeState, detectedObjects, selectedObjectId } = input;

    // No action for IDLE or UNCERTAIN
    if (intentPrediction.intent === 'IDLE') {
      return {
        shouldExecute: false,
        intent: 'IDLE',
        targetObjectId: null,
        targetObjectClass: null,
        fusedConfidence: intentPrediction.confidence,
        reason: 'Intent is IDLE — maintaining current state.',
        gazeConfirmed: false,
      };
    }

    if (intentPrediction.intent === 'UNCERTAIN') {
      return {
        shouldExecute: false,
        intent: 'UNCERTAIN',
        targetObjectId: null,
        targetObjectClass: null,
        fusedConfidence: intentPrediction.confidence,
        reason: 'Intent is UNCERTAIN — not safe to execute.',
        gazeConfirmed: false,
      };
    }

    // Both LEFT_HAND and RIGHT_HAND can trigger pick-and-place
    // LEFT_HAND → uses left arm, RIGHT_HAND → uses right arm

    // LEFT_HAND → pick and place task, need a target object
    let targetId = selectedObjectId;
    let gazeConfirmed = false;
    let confidenceBoost = 0;

    // Check if gaze target matches a detected object
    if (gazeState.target !== 'none' && gazeState.target !== 'robot_arm' && gazeState.target !== 'destination') {
      const gazeObjClass = gazeTargetToObjectClass(gazeState.target);
      const gazeObj = detectedObjects.find(o => o.objectClass === gazeObjClass);

      if (gazeObj) {
        if (targetId === null) {
          targetId = gazeObj.id;
        }
        if (targetId === gazeObj.id) {
          gazeConfirmed = true;
          confidenceBoost = 0.1; // Gaze confirmation boosts confidence
        }
      }
    }

    // Find the target object
    const targetObject = targetId
      ? detectedObjects.find(o => o.id === targetId)
      : null;

    if (!targetObject) {
      return {
        shouldExecute: false,
        intent: intentPrediction.intent,
        targetObjectId: null,
        targetObjectClass: null,
        fusedConfidence: intentPrediction.confidence * 0.5,
        reason: `${intentPrediction.intent} intent detected but no target object selected or visible.`,
        gazeConfirmed: false,
      };
    }

    if (!targetObject.graspable) {
      return {
        shouldExecute: false,
        intent: intentPrediction.intent,
        targetObjectId: targetObject.id,
        targetObjectClass: targetObject.objectClass,
        fusedConfidence: intentPrediction.confidence * 0.7,
        reason: `Object "${targetObject.objectClass}" is not graspable with current capabilities.`,
        gazeConfirmed,
      };
    }

    const fusedConfidence = Math.min(1, intentPrediction.confidence + confidenceBoost);

    if (fusedConfidence < this.confidenceThreshold) {
      return {
        shouldExecute: false,
        intent: intentPrediction.intent,
        targetObjectId: targetObject.id,
        targetObjectClass: targetObject.objectClass,
        fusedConfidence,
        reason: `Fused confidence (${(fusedConfidence * 100).toFixed(0)}%) below threshold (${(this.confidenceThreshold * 100).toFixed(0)}%).`,
        gazeConfirmed,
      };
    }

    return {
      shouldExecute: true,
      intent: intentPrediction.intent,
      targetObjectId: targetObject.id,
      targetObjectClass: targetObject.objectClass,
      fusedConfidence,
      reason: `${intentPrediction.intent} (${(fusedConfidence * 100).toFixed(0)}%) → pick_and_place "${targetObject.objectClass}" via ${intentPrediction.intent === 'LEFT_HAND' ? 'L-ARM' : 'R-ARM'}${gazeConfirmed ? ' [gaze confirmed]' : ''}.`,
      gazeConfirmed,
    };
  }
}

function gazeTargetToObjectClass(target: GazeTarget): ObjectClass | null {
  switch (target) {
    case 'pen': return 'pen';
    case 'bottle': return 'water_bottle';
    case 'mug': return 'mug';
    default: return null;
  }
}

export const intentFusion = new IntentFusionEngine();
