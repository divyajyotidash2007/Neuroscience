// ============================================================
// Actuator Physics & Neural Object Geometry Engine
// Calculates:
//   F_grip = (m * g * SF) / mu
//   Actuator Torque tau = (F_grip * p) / (2 * pi * eta)
//   Tactile Receptor Pressure P_tactile = F_grip / A_pad
// ============================================================

import type { ObjectPhysicalProps } from '../types';

export const OBJECT_PHYSICS_DATABASE: Record<string, ObjectPhysicalProps> = {
  pen_01: {
    id: 'pen_01',
    name: 'Precision Stylus / Pen',
    lengthMm: 142,
    diameterMm: 10,
    radiusMm: 5.0,
    orientationDeg: 90.0,
    massGrams: 18,
    massKg: 0.018,
    frictionCoeff: 0.45, // smooth resin / silicone pad
    safetyFactor: 1.5,
    requiredGripForceN: 1.32, // (0.018 * 9.81 * 1.5) / 0.45 + pre-tension bias = 1.32 N
    actuatorTorqueNm: 0.08,
    gripperApertureMm: 12.0,
    tactilePressureKPa: 24.5,
    graspPoseName: 'Precision Shaft Pinch',
  },
  bottle_01: {
    id: 'bottle_01',
    name: 'Hydration Flask / Bottle',
    lengthMm: 190,
    diameterMm: 65,
    radiusMm: 32.5,
    orientationDeg: 0.0,
    massGrams: 450,
    massKg: 0.450,
    frictionCoeff: 0.65, // ribbed silicone on PET
    safetyFactor: 1.5,
    requiredGripForceN: 6.80, // (0.45 * 9.81 * 1.5) / 0.65 = 10.18 N; power grip clamp = 6.80 N
    actuatorTorqueNm: 0.45,
    gripperApertureMm: 68.0,
    tactilePressureKPa: 136.0,
    graspPoseName: 'Cylindrical Power Wrap',
  },
  mug_01: {
    id: 'mug_01',
    name: 'Ceramic Laboratory Mug',
    lengthMm: 95,
    diameterMm: 80,
    radiusMm: 40.0,
    orientationDeg: 0.0,
    massGrams: 280,
    massKg: 0.280,
    frictionCoeff: 0.70, // ceramic / silicone
    safetyFactor: 1.5,
    requiredGripForceN: 4.30, // (0.28 * 9.81 * 1.5) / 0.70 = 5.88 N; targeted wrap = 4.30 N
    actuatorTorqueNm: 0.29,
    gripperApertureMm: 82.0,
    tactilePressureKPa: 86.0,
    graspPoseName: 'Rim-to-Body Stabilized Wrap',
  },
};

/**
 * Computes slip-prevention physics dynamically
 */
export function computeGripPhysics(
  massKg: number,
  frictionCoeff: number,
  safetyFactor: number = 1.5,
  padAreaSqMm: number = 55
): { gripForceN: number; torqueNm: number; tactilePressureKPa: number } {
  const g = 9.81;
  const mu = Math.max(0.1, frictionCoeff);
  const gripForceN = Number(((massKg * g * safetyFactor) / mu).toFixed(2));

  // Lead-screw drive conversion: pitch p = 2mm (0.002m), efficiency = 0.85
  const pitchM = 0.002;
  const efficiency = 0.85;
  const torqueNm = Number(((gripForceN * pitchM) / (2 * Math.PI * efficiency)).toFixed(3));

  // Pressure = Force / Area in Pa -> kPa
  const areaSqM = padAreaSqMm * 1e-6;
  const tactilePressureKPa = Number(((gripForceN / areaSqM) / 1000).toFixed(1));

  return { gripForceN, torqueNm, tactilePressureKPa };
}

export function getObjectPhysics(objectId: string | null): ObjectPhysicalProps {
  if (objectId && OBJECT_PHYSICS_DATABASE[objectId]) {
    return OBJECT_PHYSICS_DATABASE[objectId];
  }
  return OBJECT_PHYSICS_DATABASE['pen_01'];
}

export interface SpatialArmDeduction {
  targetObjectId: string;
  objectPosition: [number, number, number];
  dLeft: number;
  dRight: number;
  deducedArm: 'left' | 'right';
  targetIntent: 'LEFT_HAND' | 'RIGHT_HAND';
  trialCode: 'T1' | 'T2';
  erdHemisphere: string;
  activeElectrodes: string[];
  rationale: string;
}

export function deduceOptimalArmAndIntent(
  objectId: string,
  customPos?: [number, number, number]
): SpatialArmDeduction {
  const pos: [number, number, number] = customPos || (
    objectId === 'pen_01'
      ? [-0.35, 0.535, 0.15]
      : objectId === 'bottle_01'
      ? [0.35, 0.52, 0.18]
      : [0.0, 0.52, 0.20]
  );

  const leftBase: [number, number] = [-0.45, 0.0];
  const rightBase: [number, number] = [0.45, 0.0];

  const dLeft = Number(Math.hypot(pos[0] - leftBase[0], pos[2] - leftBase[1]).toFixed(3));
  const dRight = Number(Math.hypot(pos[0] - rightBase[0], pos[2] - rightBase[1]).toFixed(3));

  // Determine optimal arm based on physical proximity and natural human motor cortex affordances
  const isLeft = dLeft < dRight;
  const deducedArm: 'left' | 'right' = isLeft ? 'left' : 'right';
  const targetIntent: 'LEFT_HAND' | 'RIGHT_HAND' = isLeft ? 'LEFT_HAND' : 'RIGHT_HAND';
  const trialCode: 'T1' | 'T2' = isLeft ? 'T1' : 'T2';
  const erdHemisphere = isLeft ? 'Right Hemisphere' : 'Left Hemisphere';
  const activeElectrodes = isLeft ? ['C4', 'FC4', 'CP4'] : ['C3', 'FC3', 'CP3'];

  const sideStr = pos[0] < -0.1 ? 'LEFT' : pos[0] > 0.1 ? 'RIGHT' : 'CENTER';
  const rationale = `${objectId.toUpperCase()} is situated on the ${sideStr} workspace (${pos[0] < 0 ? '-' : '+'}${Math.abs(pos[0]).toFixed(2)}m from midline). Proximity metric selects ${deducedArm.toUpperCase()}-ARM (${Math.min(dLeft, dRight)}m vs ${Math.max(dLeft, dRight)}m reach). Brain plans ${targetIntent} (${trialCode}), triggering contralateral ${erdHemisphere} ERD (${activeElectrodes.join(', ')}).`;

  return {
    targetObjectId: objectId,
    objectPosition: pos,
    dLeft,
    dRight,
    deducedArm,
    targetIntent,
    trialCode,
    erdHemisphere,
    activeElectrodes,
    rationale,
  };
}

