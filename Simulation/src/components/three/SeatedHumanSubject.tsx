// ============================================================
// Seated Human Subject & Ergonomic Laboratory Chair
// Full-body articulated humanoid with:
//  - Ergonomic lab chair (pneumatic base, casters, mesh back, armrests)
//  - Articulated torso, thighs, calves, shoes, arms on armrests
//  - Anatomical head wearing 10-20 EEG cap with glowing electrodes
//  - Contralateral electrode ERD glow (C4/FC4/CP4 vs C3/FC3/CP3)
//  - Visible forehead-mounted eye-tracking & RGB-D camera rig (headCameraMountRef)
//  - Dual eye meshes with dynamic gaze rays targeting table objects
// ============================================================

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useIntentiaStore } from '../../store/useIntentiaStore';

// ---- Scalp surface radius calculation (10-20 standard) ----
function getHeadRadius(ux: number, uy: number, uz: number): number {
  const rx = 1.02;
  const ry = 1.18;
  const rz = 1.24;
  let r = 1.0 / Math.sqrt((ux * ux) / (rx * rx) + (uy * uy) / (ry * ry) + (uz * uz) / (rz * rz));

  // Brow ridge
  if (uz > 0.2 && uy > -0.15 && uy < 0.55) {
    r += 0.038 * Math.exp(-Math.pow((uy - 0.08) / 0.14, 2)) * Math.pow(Math.max(0, uz), 2.2);
  }
  // Occipital inion
  if (uz < -0.2 && uy > -0.45 && uy < 0.35) {
    r += 0.055 * Math.exp(-Math.pow((uy + 0.06) / 0.26, 2)) * Math.pow(Math.max(0, -uz), 2.0);
  }
  // Nose profile
  if (uz > 0.65 && uy < 0.05 && uy > -0.38) {
    r += 0.14 * Math.exp(-Math.pow(ux / 0.11, 2)) * Math.exp(-Math.pow((uy + 0.18) / 0.16, 2));
  }
  return r;
}

function getScalpPoint(thetaDeg: number, phiDeg: number, offset: number = 0.015): THREE.Vector3 {
  const theta = (thetaDeg * Math.PI) / 180;
  const phi = (phiDeg * Math.PI) / 180;
  const ux = Math.sin(theta) * Math.sin(phi);
  const uy = Math.cos(theta);
  const uz = Math.sin(theta) * Math.cos(phi);
  const r = getHeadRadius(ux, uy, uz) + offset;
  return new THREE.Vector3(ux * r, uy * r, uz * r);
}

// 10-20 Electrode specifications
interface ElectrodeNode {
  id: string;
  theta: number;
  phi: number;
  hemisphere: 'left' | 'center' | 'right';
  region: 'Frontal' | 'Central' | 'Parietal' | 'Occipital' | 'Temporal';
}

const ELECTRODES_10_20: ElectrodeNode[] = [
  { id: 'Fp1', theta: 72, phi: -18, hemisphere: 'left', region: 'Frontal' },
  { id: 'Fp2', theta: 72, phi: 18, hemisphere: 'right', region: 'Frontal' },
  { id: 'F3',  theta: 42, phi: -36, hemisphere: 'left', region: 'Frontal' },
  { id: 'Fz',  theta: 36, phi: 0, hemisphere: 'center', region: 'Frontal' },
  { id: 'F4',  theta: 42, phi: 36, hemisphere: 'right', region: 'Frontal' },
  { id: 'FC3', theta: 38, phi: -65, hemisphere: 'left', region: 'Central' },
  { id: 'FC4', theta: 38, phi: 65, hemisphere: 'right', region: 'Central' },
  { id: 'C3',  theta: 36, phi: -90, hemisphere: 'left', region: 'Central' },
  { id: 'Cz',  theta: 0,  phi: 0, hemisphere: 'center', region: 'Central' },
  { id: 'C4',  theta: 36, phi: 90, hemisphere: 'right', region: 'Central' },
  { id: 'CP3', theta: 38, phi: -115, hemisphere: 'left', region: 'Central' },
  { id: 'CP4', theta: 38, phi: 115, hemisphere: 'right', region: 'Central' },
  { id: 'T3',  theta: 72, phi: -90, hemisphere: 'left', region: 'Temporal' },
  { id: 'T4',  theta: 72, phi: 90, hemisphere: 'right', region: 'Temporal' },
  { id: 'P3',  theta: 42, phi: -144, hemisphere: 'left', region: 'Parietal' },
  { id: 'Pz',  theta: 36, phi: 180, hemisphere: 'center', region: 'Parietal' },
  { id: 'P4',  theta: 42, phi: 144, hemisphere: 'right', region: 'Parietal' },
  { id: 'O1',  theta: 72, phi: -162, hemisphere: 'left', region: 'Occipital' },
  { id: 'O2',  theta: 72, phi: 162, hemisphere: 'right', region: 'Occipital' },
];

// ---- Ergonomic Chair Component ----
export const ErgonomicChair: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  return (
    <group position={position}>
      {/* 5 Caster Wheeled Base */}
      <mesh position={[0, 0.04, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.07, 0.04, 16]} />
        <meshStandardMaterial color="#374151" metalness={0.7} roughness={0.3} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const angle = (i * 2 * Math.PI) / 5;
        const dx = Math.cos(angle) * 0.28;
        const dz = Math.sin(angle) * 0.28;
        return (
          <group key={i}>
            {/* Star spoke leg */}
            <mesh position={[dx * 0.5, 0.035, dz * 0.5]} rotation={[0, -angle, 0]} castShadow>
              <boxGeometry args={[0.28, 0.02, 0.03]} />
              <meshStandardMaterial color="#4b5563" metalness={0.8} roughness={0.25} />
            </mesh>
            {/* Caster Wheel */}
            <mesh position={[dx, 0.02, dz]} castShadow>
              <sphereGeometry args={[0.022, 12, 12]} />
              <meshStandardMaterial color="#111827" metalness={0.3} roughness={0.7} />
            </mesh>
          </group>
        );
      })}

      {/* Hydraulic Pneumatic Cylinder Column */}
      <mesh position={[0, 0.23, 0]} castShadow>
        <cylinderGeometry args={[0.026, 0.032, 0.38, 16]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.9} roughness={0.15} />
      </mesh>
      {/* Height adjustment lever */}
      <mesh position={[0.12, 0.40, -0.05]} rotation={[0, 0, -0.3]}>
        <cylinderGeometry args={[0.005, 0.005, 0.16, 8]} />
        <meshStandardMaterial color="#1f2937" metalness={0.5} roughness={0.4} />
      </mesh>

      {/* Seat Bottom Bracket */}
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[0.34, 0.025, 0.34]} />
        <meshStandardMaterial color="#1f2937" metalness={0.8} roughness={0.3} />
      </mesh>

      {/* Ergonomic Seat Cushion */}
      <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.46, 0.065, 0.44]} />
        <meshStandardMaterial color="#1e293b" metalness={0.15} roughness={0.75} />
      </mesh>
      {/* Seat Accent Stitching */}
      <mesh position={[0, 0.46, 0]}>
        <boxGeometry args={[0.465, 0.015, 0.445]} />
        <meshStandardMaterial color="#0284c7" metalness={0.3} roughness={0.4} />
      </mesh>

      {/* Backrest Support Spines */}
      <mesh position={[0, 0.65, -0.22]} rotation={[0.08, 0, 0]} castShadow>
        <boxGeometry args={[0.06, 0.42, 0.03]} />
        <meshStandardMaterial color="#374151" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* Contoured Ergonomic Mesh Backrest */}
      <mesh position={[0, 0.74, -0.20]} rotation={[0.06, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.44, 0.035]} />
        <meshStandardMaterial color="#0f172a" metalness={0.2} roughness={0.8} />
      </mesh>
      {/* Lumbar Support Pad */}
      <mesh position={[0, 0.60, -0.17]} rotation={[0.06, 0, 0]}>
        <boxGeometry args={[0.30, 0.10, 0.03]} />
        <meshStandardMaterial color="#1e293b" metalness={0.1} roughness={0.7} />
      </mesh>

      {/* Armrests */}
      <group position={[-0.24, 0.54, 0]}>
        <mesh position={[0, 0, 0]} castShadow>
          <cylinderGeometry args={[0.014, 0.014, 0.18, 12]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.09, 0]} castShadow>
          <boxGeometry args={[0.07, 0.025, 0.24]} />
          <meshStandardMaterial color="#111827" metalness={0.1} roughness={0.8} />
        </mesh>
      </group>

      <group position={[0.24, 0.54, 0]}>
        <mesh position={[0, 0, 0]} castShadow>
          <cylinderGeometry args={[0.014, 0.014, 0.18, 12]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.09, 0]} castShadow>
          <boxGeometry args={[0.07, 0.025, 0.24]} />
          <meshStandardMaterial color="#111827" metalness={0.1} roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
};

// ---- Seated Human Subject Component ----
export const SeatedHumanSubject: React.FC<{
  position?: [number, number, number];
  targetPosition?: [number, number, number];
}> = ({ position = [0, 0, -0.72], targetPosition = [-0.35, 0.535, 0.15] }) => {
  const currentIntent = useIntentiaStore((s: any) => s.currentIntent);
  const selectedObjectId = useIntentiaStore((s: any) => s.selectedObjectId);
  const cameraMode = useIntentiaStore((s: any) => s.cameraMode);
  const activePhysioNetAnnotation = useIntentiaStore((s: any) => s.activePhysioNetAnnotation);

  const headGroupRef = useRef<THREE.Group>(null!);
  const headCameraMountRef = useRef<THREE.Group>(null!);
  const leftEyeRayRef = useRef<THREE.Line>(null!);
  const rightEyeRayRef = useRef<THREE.Line>(null!);
  const chestRef = useRef<THREE.Group>(null!);

  const activeIntent = currentIntent?.intent ?? 'IDLE';
  const annotDesc = activePhysioNetAnnotation?.description;
  const isLeftERD = activeIntent === 'LEFT_HAND' || annotDesc === 'T1';
  const isRightERD = activeIntent === 'RIGHT_HAND' || annotDesc === 'T2';

  const headScale = 0.125;

  // Precompute electrode positions
  const electrodePoints = useMemo(() => {
    return ELECTRODES_10_20.map((el) => {
      const pt = getScalpPoint(el.theta, el.phi, 0.02);
      return {
        ...el,
        localPos: [pt.x * headScale, pt.y * headScale, pt.z * headScale] as [number, number, number],
      };
    });
  }, [headScale]);

  // Dynamic Gaze & Head Orientation tracking
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;

    // Gentle breathing motion on chest
    if (chestRef.current) {
      chestRef.current.scale.set(
        1.0 + Math.sin(t * 1.5) * 0.015,
        1.0 + Math.sin(t * 1.5) * 0.01,
        1.0 + Math.sin(t * 1.5) * 0.02
      );
    }

    // Dynamic Head Orientation: smoothly turns head/neck to look directly at the active target on table
    if (headGroupRef.current && targetPosition) {
      const dx = targetPosition[0] - position[0];
      const dz = targetPosition[2] - position[2];
      const targetYaw = Math.atan2(dx, dz);
      const lerpFactor = cameraMode === 'fpp' ? 0.08 : 0.04;

      headGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        headGroupRef.current.rotation.y,
        targetYaw * 0.65,
        lerpFactor
      );
      headGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        headGroupRef.current.rotation.x,
        0.18, // looking down at tabletop
        lerpFactor
      );
    }
  });

  // Eye and Gaze coordinates
  const eyeY = 1.08;
  const eyeZ = -0.62;
  const leftEyePos: [number, number, number] = [-0.035, eyeY, eyeZ];
  const rightEyePos: [number, number, number] = [0.035, eyeY, eyeZ];

  const relTarget: [number, number, number] = [
    targetPosition[0] - position[0],
    targetPosition[1] - position[1],
    targetPosition[2] - position[2],
  ];

  return (
    <group position={position}>
      {/* 1. Ergonomic Lab Chair */}
      <ErgonomicChair position={[0, 0, 0]} />

      {/* 2. Pelvis / Hips */}
      <mesh position={[0, 0.50, 0.02]} castShadow>
        <boxGeometry args={[0.32, 0.12, 0.28]} />
        <meshStandardMaterial color="#1e293b" metalness={0.2} roughness={0.7} />
      </mesh>

      {/* 3. Legs */}
      {/* Left Thigh & Calf */}
      <group position={[-0.10, 0.50, 0.14]}>
        <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.062, 0.068, 0.26, 16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.01, 0.14]} castShadow>
          <sphereGeometry args={[0.058, 16, 16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.22, 0.14]} castShadow>
          <cylinderGeometry args={[0.052, 0.046, 0.40, 16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.44, 0.18]} castShadow>
          <boxGeometry args={[0.09, 0.06, 0.20]} />
          <meshStandardMaterial color="#090d16" roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.475, 0.18]}>
          <boxGeometry args={[0.095, 0.015, 0.205]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.3} />
        </mesh>
      </group>

      {/* Right Thigh & Calf */}
      <group position={[0.10, 0.50, 0.14]}>
        <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.062, 0.068, 0.26, 16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.01, 0.14]} castShadow>
          <sphereGeometry args={[0.058, 16, 16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.22, 0.14]} castShadow>
          <cylinderGeometry args={[0.052, 0.046, 0.40, 16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.44, 0.18]} castShadow>
          <boxGeometry args={[0.09, 0.06, 0.20]} />
          <meshStandardMaterial color="#090d16" roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.475, 0.18]}>
          <boxGeometry args={[0.095, 0.015, 0.205]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.3} />
        </mesh>
      </group>

      {/* 4. Torso & Chest */}
      <group ref={chestRef} position={[0, 0.72, -0.02]}>
        <mesh position={[0, -0.10, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.15, 0.14, 16]} />
          <meshStandardMaterial color="#1e293b" metalness={0.2} roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.34, 0.24, 0.22]} />
          <meshStandardMaterial color="#0f172a" metalness={0.3} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.18, 0.08]}>
          <boxGeometry args={[0.18, 0.06, 0.06]} />
          <meshStandardMaterial color="#38bdf8" metalness={0.4} roughness={0.3} />
        </mesh>
        <mesh position={[-0.09, 0.12, 0.115]}>
          <boxGeometry args={[0.06, 0.04, 0.01]} />
          <meshStandardMaterial color="#0ea5e9" emissive="#0ea5e9" emissiveIntensity={0.6} />
        </mesh>
      </group>

      {/* 5. Shoulders & Arms on Armrests */}
      <group position={[-0.20, 0.82, -0.02]}>
        <mesh castShadow>
          <sphereGeometry args={[0.055, 16, 16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
        <mesh position={[-0.03, -0.11, 0.03]} rotation={[0.2, 0, 0.12]} castShadow>
          <cylinderGeometry args={[0.045, 0.042, 0.20, 14]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>
        <mesh position={[-0.04, -0.21, 0.05]} castShadow>
          <sphereGeometry args={[0.044, 14, 14]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
        <mesh position={[-0.035, -0.21, 0.16]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.038, 0.034, 0.20, 14]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>
        <mesh position={[-0.035, -0.21, 0.28]} castShadow>
          <boxGeometry args={[0.055, 0.025, 0.08]} />
          <meshStandardMaterial color="#e0a98b" roughness={0.5} />
        </mesh>
      </group>

      <group position={[0.20, 0.82, -0.02]}>
        <mesh castShadow>
          <sphereGeometry args={[0.055, 16, 16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
        <mesh position={[0.03, -0.11, 0.03]} rotation={[0.2, 0, -0.12]} castShadow>
          <cylinderGeometry args={[0.045, 0.042, 0.20, 14]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>
        <mesh position={[0.04, -0.21, 0.05]} castShadow>
          <sphereGeometry args={[0.044, 14, 14]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
        <mesh position={[0.035, -0.21, 0.16]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.038, 0.034, 0.20, 14]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>
        <mesh position={[0.035, -0.21, 0.28]} castShadow>
          <boxGeometry args={[0.055, 0.025, 0.08]} />
          <meshStandardMaterial color="#e0a98b" roughness={0.5} />
        </mesh>
      </group>

      {/* 6. Neck */}
      <mesh position={[0, 0.92, -0.01]} castShadow>
        <cylinderGeometry args={[0.05, 0.058, 0.10, 16]} />
        <meshStandardMaterial color="#deb887" roughness={0.5} />
      </mesh>

      {/* 7. Anatomical Head with 10-20 Cap, Electrodes & Forehead Camera Rig */}
      <group ref={headGroupRef} position={[0, 1.06, 0]}>
        {/* Head Mesh */}
        <mesh castShadow receiveShadow>
          <sphereGeometry args={[headScale * 1.05, 24, 24]} />
          <meshStandardMaterial color="#deb887" roughness={0.45} />
        </mesh>

        {/* Nose */}
        <mesh position={[0, -0.01, headScale * 1.06]} castShadow>
          <coneGeometry args={[0.015, 0.04, 12]} />
          <meshStandardMaterial color="#d4a373" roughness={0.45} />
        </mesh>

        {/* Ears */}
        <mesh position={[-headScale * 1.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.022, 0.007, 8, 16]} />
          <meshStandardMaterial color="#d4a373" roughness={0.5} />
        </mesh>
        <mesh position={[headScale * 1.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.022, 0.007, 8, 16]} />
          <meshStandardMaterial color="#d4a373" roughness={0.5} />
        </mesh>

        {/* 10-20 EEG Cap Surface Mesh */}
        <mesh scale={headScale * 1.08}>
          <sphereGeometry args={[1.0, 20, 20]} />
          <meshStandardMaterial color="#0f172a" wireframe transparent opacity={0.35} />
        </mesh>

        {/* ========================================================
            WEARABLE EYE-TRACKING & RGB-D CAMERA RIG (headCameraMountRef)
            Mounted on the forehead / brow of the 10-20 EEG cap
            ======================================================== */}
        <group ref={headCameraMountRef} position={[0, 0.042, headScale * 1.04]}>
          {/* Carbon Fiber Headband Harness */}
          <mesh position={[0, 0.005, -0.02]}>
            <torusGeometry args={[headScale * 1.04, 0.005, 8, 32, Math.PI]} />
            <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.3} />
          </mesh>

          {/* Central RGB-D Sensor Block */}
          <mesh position={[0, 0, 0.012]} castShadow>
            <boxGeometry args={[0.048, 0.018, 0.016]} />
            <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.2} />
          </mesh>

          {/* Central RGB-D Aperture Lens with Blue Glass Sheen */}
          <mesh position={[0, 0, 0.021]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.003, 16]} />
            <meshStandardMaterial color="#38bdf8" metalness={0.9} roughness={0.1} />
          </mesh>

          {/* Left Eye-Tracking Lens (angled slightly inward to subject's pupil) */}
          <group position={[-0.016, -0.003, 0.018]} rotation={[0.1, -0.15, 0]}>
            <mesh>
              <cylinderGeometry args={[0.004, 0.004, 0.004, 14]} />
              <meshStandardMaterial color="#0284c7" metalness={0.95} roughness={0.05} />
            </mesh>
            {/* Infrared Illuminator Ring */}
            <mesh position={[0, 0, 0.003]}>
              <ringGeometry args={[0.0042, 0.0055, 12]} />
              <meshBasicMaterial color="#ef4444" />
            </mesh>
          </group>

          {/* Right Eye-Tracking Lens (angled slightly inward to subject's pupil) */}
          <group position={[0.016, -0.003, 0.018]} rotation={[0.1, 0.15, 0]}>
            <mesh>
              <cylinderGeometry args={[0.004, 0.004, 0.004, 14]} />
              <meshStandardMaterial color="#0284c7" metalness={0.95} roughness={0.05} />
            </mesh>
            {/* Infrared Illuminator Ring */}
            <mesh position={[0, 0, 0.003]}>
              <ringGeometry args={[0.0042, 0.0055, 12]} />
              <meshBasicMaterial color="#ef4444" />
            </mesh>
          </group>

          {/* Active Sensor Status LED (Glowing cyan / amber) */}
          <mesh position={[0.02, 0.006, 0.02]}>
            <sphereGeometry args={[0.0025, 8, 8]} />
            <meshStandardMaterial
              color={cameraMode === 'fpp' ? '#38bdf8' : '#10b981'}
              emissive={cameraMode === 'fpp' ? '#38bdf8' : '#10b981'}
              emissiveIntensity={1.5}
            />
          </mesh>
        </group>

        {/* 10-20 Electrode Nodes with Contralateral Glow */}
        {electrodePoints.map((el) => {
          const isContralateralActive =
            (isLeftERD && ['C4', 'FC4', 'CP4'].includes(el.id)) ||
            (isRightERD && ['C3', 'FC3', 'CP3'].includes(el.id));

          const isIpsilateralActive =
            (isLeftERD && ['C3', 'FC3', 'CP3'].includes(el.id)) ||
            (isRightERD && ['C4', 'FC4', 'CP4'].includes(el.id));

          let nodeColor = '#64748b';
          let emissiveColor = '#000000';
          let emissiveIntensity = 0.1;
          let nodeScale = 1.0;

          if (isContralateralActive) {
            // Intense Desynchronization ERD glow
            nodeColor = isLeftERD ? '#38bdf8' : '#ef4444';
            emissiveColor = isLeftERD ? '#38bdf8' : '#ef4444';
            emissiveIntensity = 2.0;
            nodeScale = 1.6;
          } else if (isIpsilateralActive) {
            nodeColor = '#10b981';
            emissiveColor = '#10b981';
            emissiveIntensity = 0.5;
            nodeScale = 1.15;
          } else if (el.region === 'Central') {
            nodeColor = '#0284c7';
            emissiveColor = '#0284c7';
            emissiveIntensity = 0.3;
          }

          return (
            <group key={el.id} position={el.localPos} scale={nodeScale}>
              <mesh>
                <cylinderGeometry args={[0.007, 0.007, 0.003, 12]} />
                <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.2} />
              </mesh>
              <mesh position={[0, 0.003, 0]}>
                <sphereGeometry args={[0.0055, 12, 12]} />
                <meshStandardMaterial
                  color={nodeColor}
                  emissive={emissiveColor}
                  emissiveIntensity={emissiveIntensity}
                  roughness={0.2}
                />
              </mesh>
            </group>
          );
        })}

        {/* Dual Eye Meshes */}
        <group position={[-0.035, 0.01, headScale * 0.98]}>
          <mesh>
            <sphereGeometry args={[0.014, 14, 14]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.1} />
          </mesh>
          <mesh position={[0, 0, 0.008]}>
            <circleGeometry args={[0.007, 16]} />
            <meshStandardMaterial color="#0284c7" roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.009]}>
            <circleGeometry args={[0.0035, 16]} />
            <meshBasicMaterial color="#000000" />
          </mesh>
        </group>

        <group position={[0.035, 0.01, headScale * 0.98]}>
          <mesh>
            <sphereGeometry args={[0.014, 14, 14]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.1} />
          </mesh>
          <mesh position={[0, 0, 0.008]}>
            <circleGeometry args={[0.007, 16]} />
            <meshStandardMaterial color="#0284c7" roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.009]}>
            <circleGeometry args={[0.0035, 16]} />
            <meshBasicMaterial color="#000000" />
          </mesh>
        </group>
      </group>

      {/* 8. Visible Gaze Rays / Vectors */}
      {selectedObjectId && (
        <group>
          <line ref={leftEyeRayRef as any}>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[new Float32Array([...leftEyePos, ...relTarget]), 3]}
              />
            </bufferGeometry>
            <lineBasicMaterial color="#38bdf8" transparent opacity={0.65} linewidth={2} />
          </line>

          <line ref={rightEyeRayRef as any}>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[new Float32Array([...rightEyePos, ...relTarget]), 3]}
              />
            </bufferGeometry>
            <lineBasicMaterial color="#38bdf8" transparent opacity={0.65} linewidth={2} />
          </line>

          <mesh position={relTarget} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.015, 0.022, 24]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.8} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
    </group>
  );
};
