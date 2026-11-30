// ============================================================
// EEG Head — Anatomically accurate procedural head with 10-20
//            electrode cap, inner cortex & geodesic arcs
// ============================================================

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { useIntentiaStore } from '../../store/useIntentiaStore';

// ============================================================================
// 1. ANATOMICAL SCALP SURFACE GEOMETRY ENGINE
// ============================================================================

/**
 * Evaluates the 3D scalp surface radius at any spherical direction.
 * Coordinate Convention (Three.js standard):
 * +Y = Superior (Vertex / Cz)
 * +Z = Anterior (Nasion / Front face)
 * -Z = Posterior (Inion / Back)
 * -X = Left Hemisphere (LPA)
 * +X = Right Hemisphere (RPA)
 */
function getHeadSurfaceRadius(ux: number, uy: number, uz: number): number {
  const rx = 1.02;
  const ry = 1.18;
  const rz = 1.24;

  let r = 1.0 / Math.sqrt(
    (ux * ux) / (rx * rx) + (uy * uy) / (ry * ry) + (uz * uz) / (rz * rz)
  );

  // 1. Frontal Bossing & Brow Ridge
  if (uz > 0.2 && uy > -0.15 && uy < 0.55) {
    const browFactor =
      Math.exp(-Math.pow((uy - 0.08) / 0.14, 2)) *
      Math.pow(Math.max(0, uz), 2.2);
    r += 0.038 * browFactor;
  }

  // 2. Occipital Protuberance / Inion
  if (uz < -0.2 && uy > -0.45 && uy < 0.35) {
    const occFactor =
      Math.exp(-Math.pow((uy + 0.06) / 0.26, 2)) *
      Math.pow(Math.max(0, -uz), 2.0);
    r += 0.055 * occFactor;
  }

  // 3. Parietal Eminences
  if (uy > 0.15 && uz < 0.1) {
    const parietalFactor =
      Math.exp(-Math.pow((uy - 0.45) / 0.35, 2)) *
      Math.exp(-Math.pow((uz + 0.35) / 0.4, 2)) *
      Math.pow(Math.abs(ux), 1.5);
    r += 0.04 * parietalFactor;
  }

  // 4. Temporal Flattening
  if (uy > -0.25 && uy < 0.35 && Math.abs(ux) > 0.65) {
    const tempFlat =
      Math.exp(-Math.pow((uy - 0.05) / 0.25, 2)) *
      Math.exp(-Math.pow((uz - 0.1) / 0.35, 2)) *
      Math.pow((Math.abs(ux) - 0.65) / 0.35, 1.5);
    r -= 0.032 * tempFlat;
  }

  // 5. Lower Facial / Jaw & Neck Tapering
  if (uy < -0.05) {
    const chinFactor =
      Math.exp(-Math.pow((uy + 0.68) / 0.22, 2)) *
      Math.exp(-Math.pow(ux / 0.32, 2)) *
      Math.pow(Math.max(0, uz), 1.6);
    r += 0.08 * chinFactor;

    // Eye sockets
    if (uz > 0.5 && uy < 0.02 && uy > -0.25) {
      const leftEye = Math.exp(
        -Math.pow((ux + 0.32) / 0.14, 2) - Math.pow((uy + 0.08) / 0.1, 2)
      );
      const rightEye = Math.exp(
        -Math.pow((ux - 0.32) / 0.14, 2) - Math.pow((uy + 0.08) / 0.1, 2)
      );
      r -= 0.055 * (leftEye + rightEye);
    }

    // Nasal bridge / nose ridge
    if (uz > 0.65 && uy < 0.05 && uy > -0.38) {
      const noseProfile =
        Math.exp(-Math.pow(ux / 0.11, 2)) *
        Math.exp(-Math.pow((uy + 0.18) / 0.16, 2));
      const tipBoost =
        Math.exp(-Math.pow(ux / 0.09, 2)) *
        Math.exp(-Math.pow((uy + 0.24) / 0.08, 2));
      r += 0.14 * noseProfile + 0.06 * tipBoost;
    }

    // Sub-occipital & neck narrowing
    if (uy < -0.32) {
      const neckDepth = Math.min(1, (-uy - 0.32) / 0.55);
      const backNarrow = uz < 0.2 ? 0.36 : 0.22;
      r *= 1.0 - backNarrow * Math.pow(neckDepth, 1.35);
    }
  }

  return r;
}

/**
 * Converts spherical 10-20 coordinates into exact 3D scalp position & normal.
 * @param thetaDeg - Angle from Vertex Cz (0° = Cz, 90° = Nz/Iz/LPA/RPA equator)
 * @param phiDeg   - Azimuth (0° = +Z Nasion, 90° = +X Right, 180° = -Z Inion, -90° = -X Left)
 * @param offset   - Radial offset above scalp surface
 */
function getScalpPointAndNormal(
  thetaDeg: number,
  phiDeg: number,
  offset: number = 0.0
): { position: THREE.Vector3; normal: THREE.Vector3 } {
  const theta = (thetaDeg * Math.PI) / 180;
  const phi = (phiDeg * Math.PI) / 180;

  const ux = Math.sin(theta) * Math.sin(phi);
  const uy = Math.cos(theta);
  const uz = Math.sin(theta) * Math.cos(phi);

  const r = getHeadSurfaceRadius(ux, uy, uz) + offset;
  const pos = new THREE.Vector3(ux * r, uy * r, uz * r);

  // Finite-difference surface normal
  const eps = 0.015;
  const thetaPlus = theta + eps;
  const uxT = Math.sin(thetaPlus) * Math.sin(phi);
  const uyT = Math.cos(thetaPlus);
  const uzT = Math.sin(thetaPlus) * Math.cos(phi);
  const rT = getHeadSurfaceRadius(uxT, uyT, uzT);
  const posT = new THREE.Vector3(uxT * rT, uyT * rT, uzT * rT);

  const phiPlus = phi + eps;
  const uxP = Math.sin(theta) * Math.sin(phiPlus);
  const uyP = Math.cos(theta);
  const uzP = Math.sin(theta) * Math.cos(phiPlus);
  const rP = getHeadSurfaceRadius(uxP, uyP, uzP);
  const posP = new THREE.Vector3(uxP * rP, uyP * rP, uzP * rP);

  const tangentTheta = posT.clone().sub(pos);
  const tangentPhi = posP.clone().sub(pos);
  let normal = new THREE.Vector3()
    .crossVectors(tangentTheta, tangentPhi)
    .normalize();

  if (thetaDeg < 0.5 || normal.lengthSq() < 0.1) {
    normal.set(0, 1, 0);
  } else if (normal.dot(new THREE.Vector3(ux, uy, uz)) < 0) {
    normal.negate();
  }

  return { position: pos, normal };
}

// ============================================================================
// 2. PROCEDURAL MESH GENERATORS
// ============================================================================

function createProceduralHeadGeometry(
  latSteps: number = 64,
  lonSteps: number = 64
): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(1, lonSteps, latSteps);
  const posAttr = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i).normalize();
    const r = getHeadSurfaceRadius(v.x, v.y, v.z);
    posAttr.setXYZ(i, v.x * r, v.y * r, v.z * r);
  }

  geo.computeVertexNormals();
  return geo;
}

function createProceduralBrainGeometry(): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(1, 56, 56);
  const posAttr = geo.attributes.position;
  const colorAttr = new THREE.BufferAttribute(
    new Float32Array(posAttr.count * 3),
    3
  );
  const v = new THREE.Vector3();

  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i).normalize();

    const uy = v.y;
    const ux = v.x;
    const uz = v.z;

    const rx = 0.84;
    const ry = 0.88;
    const rz = 1.02;

    let r =
      1.0 /
      Math.sqrt(
        (ux * ux) / (rx * rx) +
          (uy * uy) / (ry * ry) +
          (uz * uz) / (rz * rz)
      );

    // Flatten inferior
    if (uy < -0.15) {
      const flatten = Math.min(1, (-uy - 0.15) / 0.55);
      r *= 1.0 - 0.42 * Math.pow(flatten, 1.2);
    }

    // Interhemispheric fissure
    const fissureMask = Math.max(0, uy + 0.25);
    const fissureDepth =
      0.11 * Math.exp(-Math.pow(ux / 0.065, 2)) * fissureMask;

    // Sylvian fissure
    const sylvianMask =
      Math.abs(ux) > 0.65 &&
      uy > -0.2 &&
      uy < 0.25 &&
      uz > -0.15 &&
      uz < 0.45
        ? Math.exp(
            -Math.pow((uy - 0.02 - 0.18 * uz) / 0.06, 2)
          ) * 0.045
        : 0;

    // Gyri & sulci folds
    const f1 =
      Math.sin(ux * 19.0 + Math.cos(uz * 15.0) * 1.6) *
      Math.cos(uy * 17.0 + Math.sin(ux * 14.0) * 1.6) *
      Math.sin(uz * 16.0 + Math.cos(uy * 18.0) * 1.4);
    const f2 =
      Math.sin(ux * 31.0 - uz * 27.0) *
      Math.cos(uy * 29.0 + ux * 23.0);
    const gyri = 0.65 * f1 + 0.35 * f2;

    const sulciDisplacement =
      0.026 *
      (1.0 - Math.abs(gyri)) *
      Math.max(0.15, uy + 0.45);

    const finalR = r - fissureDepth - sylvianMask - sulciDisplacement;

    posAttr.setXYZ(i, ux * finalR, uy * finalR + 0.11, uz * finalR);

    // Vertex coloring: pink-rose gyri, darker sulci valleys
    const valleyFactor = Math.max(
      0,
      Math.min(1, (1.0 - Math.abs(gyri)) * 0.9 + fissureDepth * 6)
    );
    const cr = 0.88 - valleyFactor * 0.38;
    const cg = 0.56 - valleyFactor * 0.32;
    const cb = 0.64 - valleyFactor * 0.30;
    colorAttr.setXYZ(i, cr, cg, cb);
  }

  geo.setAttribute('color', colorAttr);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 3. 10-20 ELECTRODE DATABASE (Full International System)
// ============================================================================

interface ElectrodeData {
  id: string;
  region: string;
  theta: number;
  phi: number;
  color: string;
  customOffset?: number;
}

const LOBE_COLORS: Record<string, string> = {
  Frontopolar: '#38bdf8',
  Frontal: '#6366f1',
  Central: '#10b981',
  Temporal: '#f59e0b',
  Parietal: '#a855f7',
  Occipital: '#ec4899',
  Reference: '#94a3b8',
};

const ELECTRODES_10_20: ElectrodeData[] = [
  // Frontopolar
  { id: 'Fpz', region: 'Frontopolar', theta: 72, phi: 0, color: LOBE_COLORS.Frontopolar },
  { id: 'Fp1', region: 'Frontopolar', theta: 72, phi: -18, color: LOBE_COLORS.Frontopolar },
  { id: 'Fp2', region: 'Frontopolar', theta: 72, phi: 18, color: LOBE_COLORS.Frontopolar },
  // Frontal
  { id: 'F7', region: 'Frontal', theta: 72, phi: -54, color: LOBE_COLORS.Frontal },
  { id: 'F3', region: 'Frontal', theta: 42, phi: -36, color: LOBE_COLORS.Frontal },
  { id: 'Fz', region: 'Frontal', theta: 36, phi: 0, color: LOBE_COLORS.Frontal },
  { id: 'F4', region: 'Frontal', theta: 42, phi: 36, color: LOBE_COLORS.Frontal },
  { id: 'F8', region: 'Frontal', theta: 72, phi: 54, color: LOBE_COLORS.Frontal },
  // Central (Sensorimotor)
  { id: 'Cz', region: 'Central', theta: 0, phi: 0, color: LOBE_COLORS.Central },
  { id: 'C3', region: 'Central', theta: 36, phi: -90, color: LOBE_COLORS.Central },
  { id: 'C4', region: 'Central', theta: 36, phi: 90, color: LOBE_COLORS.Central },
  // Temporal
  { id: 'T3', region: 'Temporal', theta: 72, phi: -90, color: LOBE_COLORS.Temporal },
  { id: 'T4', region: 'Temporal', theta: 72, phi: 90, color: LOBE_COLORS.Temporal },
  { id: 'T5', region: 'Temporal', theta: 72, phi: -126, color: LOBE_COLORS.Temporal },
  { id: 'T6', region: 'Temporal', theta: 72, phi: 126, color: LOBE_COLORS.Temporal },
  // Parietal
  { id: 'Pz', region: 'Parietal', theta: 36, phi: 180, color: LOBE_COLORS.Parietal },
  { id: 'P3', region: 'Parietal', theta: 42, phi: -144, color: LOBE_COLORS.Parietal },
  { id: 'P4', region: 'Parietal', theta: 42, phi: 144, color: LOBE_COLORS.Parietal },
  // Occipital
  { id: 'Oz', region: 'Occipital', theta: 72, phi: 180, color: LOBE_COLORS.Occipital },
  { id: 'O1', region: 'Occipital', theta: 72, phi: -162, color: LOBE_COLORS.Occipital },
  { id: 'O2', region: 'Occipital', theta: 72, phi: 162, color: LOBE_COLORS.Occipital },
  // Auricular Reference
  { id: 'A1', region: 'Reference', theta: 96, phi: -92, color: LOBE_COLORS.Reference, customOffset: 0.08 },
  { id: 'A2', region: 'Reference', theta: 96, phi: 92, color: LOBE_COLORS.Reference, customOffset: 0.08 },
];

// Compute electrode 3D positions once
interface ComputedElectrode extends ElectrodeData {
  position: THREE.Vector3;
  normal: THREE.Vector3;
}

// ============================================================================
// 4. REACT THREE FIBER COMPONENT
// ============================================================================

interface EEGHeadProps {
  position?: [number, number, number];
  scale?: number;
}

export const EEGHead: React.FC<EEGHeadProps> = ({
  position = [0, 0, 0],
  scale = 1,
}) => {
  const groupRef = useRef<THREE.Group>(null!);
  const currentIntent = useIntentiaStore((s: any) => s.currentIntent);
  const signalQuality = useIntentiaStore((s: any) => s.eegSignalQuality);

  // Determine which channels are active based on motor imagery intent
  const activeChannels = new Set<string>();
  if (currentIntent?.intent === 'LEFT_HAND') {
    activeChannels.add('C4');
    activeChannels.add('C3');
    activeChannels.add('Cz');
  } else if (currentIntent?.intent === 'RIGHT_HAND') {
    activeChannels.add('C3');
    activeChannels.add('C4');
    activeChannels.add('Cz');
  }

  // Precompute electrode positions on the scalp surface
  const computedElectrodes: ComputedElectrode[] = useMemo(() => {
    return ELECTRODES_10_20.map((el) => {
      const offset = el.customOffset !== undefined ? el.customOffset : 0.012;
      const { position, normal } = getScalpPointAndNormal(el.theta, el.phi, offset);
      return { ...el, position, normal };
    });
  }, []);

  // Generate procedural geometries once
  const headGeo = useMemo(() => createProceduralHeadGeometry(64, 64), []);
  const brainGeo = useMemo(() => createProceduralBrainGeometry(), []);
  const wireGeo = useMemo(() => createProceduralHeadGeometry(20, 20), []);

  // Generate geodesic arc line points for 10-20 grid
  const arcLines = useMemo(() => {
    const lines: { points: THREE.Vector3[]; color: string; dashed: boolean }[] = [];

    // Sagittal midline: Nz → Fpz → Fz → Cz → Pz → Oz → Iz
    const sagittalPts: THREE.Vector3[] = [];
    for (let deg = -90; deg <= 90; deg += 3) {
      const theta = Math.abs(deg);
      const phi = deg < 0 ? 0 : 180;
      sagittalPts.push(getScalpPointAndNormal(theta, phi, 0.005).position);
    }
    lines.push({ points: sagittalPts, color: '#38bdf8', dashed: false });

    // Central coronal: LPA → T3 → C3 → Cz → C4 → T4 → RPA
    const coronalPts: THREE.Vector3[] = [];
    for (let deg = -90; deg <= 90; deg += 3) {
      const theta = Math.abs(deg);
      const phi = deg < 0 ? -90 : 90;
      coronalPts.push(getScalpPointAndNormal(theta, phi, 0.005).position);
    }
    lines.push({ points: coronalPts, color: '#10b981', dashed: false });

    // 10% circumferential ring (theta = 72°)
    const circumPts: THREE.Vector3[] = [];
    for (let phi = 0; phi <= 360; phi += 4) {
      circumPts.push(getScalpPointAndNormal(72, phi, 0.005).position);
    }
    lines.push({ points: circumPts, color: '#f59e0b', dashed: false });

    // Equator baseline ring (theta = 90°)
    const equatorPts: THREE.Vector3[] = [];
    for (let phi = 0; phi <= 360; phi += 4) {
      equatorPts.push(getScalpPointAndNormal(90, phi, 0.004).position);
    }
    lines.push({ points: equatorPts, color: '#ef4444', dashed: true });

    // Inner 20% ring (theta = 36°)
    const innerPts: THREE.Vector3[] = [];
    for (let phi = 0; phi <= 360; phi += 5) {
      innerPts.push(getScalpPointAndNormal(36, phi, 0.005).position);
    }
    lines.push({ points: innerPts, color: '#a855f7', dashed: true });

    return lines;
  }, []);

  // Ear geometry for left & right auricles
  const earGeo = useMemo(
    () => new THREE.TorusGeometry(0.14, 0.042, 12, 24, Math.PI * 1.35),
    []
  );

  // Gentle head sway
  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.rotation.y =
        Math.sin(clock.elapsedTime * 0.2) * 0.08;
    }
  });

  // Scale factor to fit the unit-scale procedural head into the scene's 0.13-radius slot
  const headScale = 0.13;

  return (
    <group ref={groupRef} position={position} scale={scale}>
      {/* ---- Inner Cerebral Cortex ---- */}
      <mesh scale={headScale * 0.92}>
        <bufferGeometry attach="geometry" {...brainGeo} />
        <meshStandardMaterial
          vertexColors
          roughness={0.55}
          metalness={0.08}
          emissive={new THREE.Color(0x3b0764)}
          emissiveIntensity={0.15}
        />
      </mesh>

      {/* ---- Anatomical Head Surface ---- */}
      <mesh scale={headScale} castShadow>
        <bufferGeometry attach="geometry" {...headGeo} />
        <meshPhysicalMaterial
          color={new THREE.Color(0x93c5fd)}
          emissive={new THREE.Color(0x0f172a)}
          roughness={0.22}
          metalness={0.05}
          transmission={0.35}
          transparent
          opacity={0.52}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Anatomical wireframe overlay */}
      <mesh scale={headScale}>
        <bufferGeometry attach="geometry" {...wireGeo} />
        <meshBasicMaterial
          color={0x38bdf8}
          wireframe
          transparent
          opacity={0.06}
          depthWrite={false}
        />
      </mesh>

      {/* ---- Ears (Auricles) ---- */}
      {[-1, 1].map((side) => (
        <mesh
          key={`ear_${side}`}
          geometry={earGeo}
          position={[
            side * headScale * 1.01,
            -headScale * 0.06,
            -headScale * 0.02,
          ]}
          rotation={[
            0,
            side * (Math.PI / 2 - 0.18),
            side === -1 ? 0.45 : -2.65,
          ]}
          scale={[
            headScale * 0.85,
            headScale * 1.35,
            headScale * 0.7,
          ]}
        >
          <meshPhysicalMaterial
            color={new THREE.Color(0x93c5fd)}
            emissive={new THREE.Color(0x0f172a)}
            roughness={0.22}
            metalness={0.05}
            transparent
            opacity={0.52}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* ---- 10-20 Geodesic Measurement Arcs ---- */}
      {arcLines.map((arc, idx) => {
        const geometry = new THREE.BufferGeometry().setFromPoints(
          arc.points.map((p) => p.clone().multiplyScalar(headScale))
        );
        return (
          <primitive
            key={`arc_${idx}`}
            object={
              arc.dashed
                ? (() => {
                    const mat = new THREE.LineDashedMaterial({
                      color: arc.color,
                      dashSize: 0.005,
                      gapSize: 0.003,
                      transparent: true,
                      opacity: 0.6,
                    });
                    const line = new THREE.Line(geometry, mat);
                    line.computeLineDistances();
                    return line;
                  })()
                : new THREE.Line(
                    geometry,
                    new THREE.LineBasicMaterial({
                      color: arc.color,
                      transparent: true,
                      opacity: 0.7,
                    })
                  )
            }
          />
        );
      })}

      {/* ---- EEG Electrode Caps (Sensor Cups) ---- */}
      {computedElectrodes.map((el) => {
        const isActive = activeChannels.has(el.id);
        const scaledPos: [number, number, number] = [
          el.position.x * headScale,
          el.position.y * headScale,
          el.position.z * headScale,
        ];

        const lobeColor = new THREE.Color(el.color);
        const upVec = new THREE.Vector3(0, 1, 0);
        const quaternion = new THREE.Quaternion().setFromUnitVectors(
          upVec,
          el.normal
        );

        return (
          <group key={el.id} position={scaledPos} quaternion={quaternion}>
            {/* Outer sensor cup */}
            <mesh>
              <cylinderGeometry args={[0.007, 0.008, 0.004, 16]} />
              <meshStandardMaterial
                color={isActive ? '#ef5350' : lobeColor}
                emissive={isActive ? '#ef5350' : lobeColor}
                emissiveIntensity={isActive ? 0.8 : 0.25}
                roughness={0.25}
                metalness={0.45}
              />
            </mesh>
            {/* Inner Ag/AgCl conductive disc */}
            <mesh position={[0, -0.001, 0]}>
              <cylinderGeometry args={[0.005, 0.005, 0.003, 12]} />
              <meshStandardMaterial
                color={isActive ? '#ffcdd2' : '#fef08a'}
                emissive={lobeColor}
                emissiveIntensity={isActive ? 0.4 : 0.12}
                roughness={0.2}
                metalness={0.85}
              />
            </mesh>
            {/* Scalp potential glow halo */}
            {isActive && (
              <mesh position={[0, -0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.009, 0.014, 24]} />
                <meshBasicMaterial
                  color={lobeColor}
                  transparent
                  opacity={0.7}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            )}
            {/* Wire connector nub */}
            <mesh position={[0, 0.004, 0]}>
              <cylinderGeometry args={[0.002, 0.002, 0.005, 6]} />
              <meshStandardMaterial
                color="#666666"
                metalness={0.7}
                roughness={0.3}
              />
            </mesh>
            {/* Label only for active monitored channels to avoid clutter */}
            {isActive && (
              <Html position={[0, 0.016, 0]} center distanceFactor={2.2}>
                <div
                  style={{
                    color: '#ff8a80',
                    fontSize: '9px',
                    fontFamily: "'JetBrains Mono', monospace",
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    textShadow: '0 0 4px rgba(0,0,0,1)',
                    background: 'rgba(15, 23, 42, 0.88)',
                    border: '1px solid rgba(239, 83, 80, 0.6)',
                    padding: '1px 4px',
                    borderRadius: '3px',
                    pointerEvents: 'none',
                    userSelect: 'none',
                  }}
                >
                  {el.id}
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {/* ---- EEG Electrode Cap Straps ---- */}
      {/* Sagittal strap (front to back) */}
      <mesh
        position={[0, headScale * 0.46, 0]}
        rotation={[Math.PI / 2 - 0.15, 0, 0]}
      >
        <torusGeometry args={[headScale * 1.02, 0.003, 6, 32, Math.PI]} />
        <meshStandardMaterial
          color="#d0d0d0"
          roughness={0.5}
          metalness={0.1}
        />
      </mesh>
      {/* Coronal strap (left to right) */}
      <mesh
        position={[0, headScale * 0.46, headScale * 0.08]}
        rotation={[0, Math.PI / 2, Math.PI / 2 - 0.1]}
      >
        <torusGeometry args={[headScale * 1.02, 0.003, 6, 32, Math.PI]} />
        <meshStandardMaterial
          color="#d0d0d0"
          roughness={0.5}
          metalness={0.1}
        />
      </mesh>
      {/* Circumference strap */}
      <mesh
        position={[0, headScale * 0.15, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <torusGeometry args={[headScale * 1.0, 0.003, 6, 32]} />
        <meshStandardMaterial
          color="#c8c8c8"
          roughness={0.5}
          metalness={0.1}
        />
      </mesh>

      {/* Signal quality badge */}
      <Html position={[0, headScale * 1.55, 0]} center distanceFactor={3}>
        <div
          style={{
            color:
              signalQuality > 70
                ? '#4caf50'
                : signalQuality > 40
                ? '#ff9800'
                : '#f44336',
            fontSize: '8px',
            fontFamily: "'JetBrains Mono', monospace",
            background: 'rgba(0,0,0,0.75)',
            padding: '2px 6px',
            borderRadius: '3px',
            border: `1px solid ${
              signalQuality > 70 ? '#4caf50' : '#ff9800'
            }44`,
            whiteSpace: 'nowrap',
          }}
        >
          SQ: {signalQuality}%
        </div>
      </Html>
    </group>
  );
};
