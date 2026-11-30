// ============================================================
// RobotArm — Realistic Industrial 6-DOF Collaborative Robot Arms
// Styled after Franka Emika Panda / UR5e cobots:
//  - Flanged cylindrical mounting base with bolts & LED torque-status ring
//  - Chamfered shoulder turret housing with anodized motor caps
//  - Contoured upper arm & forearm shells with dark metallic joint actuators
//  - 3-axis spherical wrist assembly
//  - Precision Robotiq-style parallel-jaw gripper with guide rails
//  - Inner silicone tactile sensor pads that glow with live contact force
// ============================================================

import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { useIntentiaStore } from '../../store/useIntentiaStore';

function lerpAngle(current: number, target: number, speed: number): number {
  const diff = target - current;
  return current + diff * Math.min(1, speed);
}

// ---- Articulated Joint Component ----
interface JointProps {
  children?: React.ReactNode;
  axis?: 'x' | 'y' | 'z';
  angle: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

const Joint: React.FC<JointProps> = ({
  children,
  axis = 'z',
  angle,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}) => {
  const ref = useRef<THREE.Group>(null!);

  useFrame(() => {
    if (!ref.current) return;
    const current =
      axis === 'x'
        ? ref.current.rotation.x
        : axis === 'y'
        ? ref.current.rotation.y
        : ref.current.rotation.z;
    const lerped = lerpAngle(current, angle, 0.35);
    if (axis === 'x') ref.current.rotation.x = lerped;
    else if (axis === 'y') ref.current.rotation.y = lerped;
    else ref.current.rotation.z = lerped;
  });

  return (
    <group ref={ref} position={position} rotation={rotation}>
      {children}
    </group>
  );
};

// ---- Robotiq-Style Parallel-Jaw Gripper with Silicone Tactile Pads ----
interface GripperProps {
  width: number;
  isOpen: boolean;
  side: 'left' | 'right';
  tactilePressure: number;
}

const RobotiqGripper: React.FC<GripperProps> = ({ width, isOpen, side, tactilePressure }) => {
  const leftJawRef = useRef<THREE.Group>(null!);
  const rightJawRef = useRef<THREE.Group>(null!);
  const gripRef = useRef<THREE.Group>(null!);

  const targetOffset = Math.max(0.008, Math.min(0.05, width / 2));

  useFrame(() => {
    if (leftJawRef.current && rightJawRef.current) {
      leftJawRef.current.position.x = lerpAngle(leftJawRef.current.position.x, -targetOffset, 0.25);
      rightJawRef.current.position.x = lerpAngle(rightJawRef.current.position.x, targetOffset, 0.25);
    }
    if (gripRef.current) {
      gripRef.current.updateWorldMatrix(true, false);
      const worldPos = new THREE.Vector3();
      gripRef.current.getWorldPosition(worldPos);
      if (side === 'left') {
        useIntentiaStore.getState().setEndEffectorPosition([worldPos.x, worldPos.y, worldPos.z]);
      } else {
        useIntentiaStore.getState().setRightEndEffectorPosition([worldPos.x, worldPos.y, worldPos.z]);
      }
    }
  });

  const isContact = tactilePressure > 0;
  // Tactile glow: green for safe grip, amber for medium, crimson for maximum grip
  const tactileGlowColor = isContact
    ? tactilePressure > 110
      ? '#ef4444'
      : tactilePressure > 50
      ? '#f59e0b'
      : '#10b981'
    : '#1e293b';

  const jawMetalColor = '#334155';
  const fingerTipColor = '#0f172a';

  return (
    <group position={[0, -0.015, 0]}>
      {/* 1. Gripper Flange Mount Base */}
      <mesh position={[0, 0.008, 0]} castShadow>
        <cylinderGeometry args={[0.034, 0.038, 0.016, 24]} />
        <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* 2. Main Robotiq Motor Body Housing */}
      <mesh position={[0, -0.016, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.076, 0.032, 0.048]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Beveled face plates */}
      <mesh position={[0, -0.016, 0.0245]}>
        <boxGeometry args={[0.07, 0.026, 0.002]} />
        <meshStandardMaterial color={side === 'left' ? '#b91c1c' : '#0284c7'} metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.016, -0.0245]}>
        <boxGeometry args={[0.07, 0.026, 0.002]} />
        <meshStandardMaterial color={side === 'left' ? '#b91c1c' : '#0284c7'} metalness={0.5} roughness={0.4} />
      </mesh>

      {/* 3. Linear Dual Guide Rails */}
      <mesh position={[0, -0.032, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.004, 0.004, 0.082, 16]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.15} />
      </mesh>

      {/* 4. Left Finger Carriage & Jaw */}
      <group ref={leftJawRef} position={[-targetOffset, -0.034, 0]}>
        {/* Guide Rail Slider Block */}
        <mesh position={[0, 0, 0]} castShadow>
          <boxGeometry args={[0.012, 0.014, 0.036]} />
          <meshStandardMaterial color={jawMetalColor} metalness={0.75} roughness={0.25} />
        </mesh>
        {/* Articulated Linkage Bar */}
        <mesh position={[0, -0.03, 0]} castShadow>
          <boxGeometry args={[0.01, 0.05, 0.022]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
        </mesh>
        {/* Fingertip Block */}
        <mesh position={[0, -0.062, 0]} castShadow>
          <boxGeometry args={[0.01, 0.016, 0.024]} />
          <meshStandardMaterial color={fingerTipColor} metalness={0.6} roughness={0.35} />
        </mesh>
        {/* Inner Silicone Tactile Sensor Pad (Faces right towards center) */}
        <mesh position={[0.0055, -0.054, 0]}>
          <boxGeometry args={[0.003, 0.028, 0.02]} />
          <meshStandardMaterial
            color={tactileGlowColor}
            emissive={isContact ? tactileGlowColor : '#000000'}
            emissiveIntensity={isContact ? 1.8 : 0.0}
            roughness={0.15}
          />
        </mesh>
      </group>

      {/* 5. Right Finger Carriage & Jaw */}
      <group ref={rightJawRef} position={[targetOffset, -0.034, 0]}>
        {/* Guide Rail Slider Block */}
        <mesh position={[0, 0, 0]} castShadow>
          <boxGeometry args={[0.012, 0.014, 0.036]} />
          <meshStandardMaterial color={jawMetalColor} metalness={0.75} roughness={0.25} />
        </mesh>
        {/* Articulated Linkage Bar */}
        <mesh position={[0, -0.03, 0]} castShadow>
          <boxGeometry args={[0.01, 0.05, 0.022]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
        </mesh>
        {/* Fingertip Block */}
        <mesh position={[0, -0.062, 0]} castShadow>
          <boxGeometry args={[0.01, 0.016, 0.024]} />
          <meshStandardMaterial color={fingerTipColor} metalness={0.6} roughness={0.35} />
        </mesh>
        {/* Inner Silicone Tactile Sensor Pad (Faces left towards center) */}
        <mesh position={[-0.0055, -0.054, 0]}>
          <boxGeometry args={[0.003, 0.028, 0.02]} />
          <meshStandardMaterial
            color={tactileGlowColor}
            emissive={isContact ? tactileGlowColor : '#000000'}
            emissiveIntensity={isContact ? 1.8 : 0.0}
            roughness={0.15}
          />
        </mesh>
      </group>

      {/* Central Grip Laser Sensor */}
      <mesh position={[0, -0.034, 0]}>
        <sphereGeometry args={[0.0035, 12, 12]} />
        <meshBasicMaterial color={isContact ? tactileGlowColor : '#0ea5e9'} />
      </mesh>

      {/* Exact World Position Anchor for Held Objects */}
      <group ref={gripRef} position={[0, -0.065, 0]} />
    </group>
  );
};

// ---- Industrial 6-DOF Single Robotic Arm Component ----
interface SingleCobotArmProps {
  side: 'left' | 'right';
  basePosition: [number, number, number];
  joints: { angle: number }[];
  gripperState: { isOpen: boolean; currentWidth: number };
  robotState: string;
  isActive: boolean;
  tactilePressure: number;
}

const SingleCobotArm: React.FC<SingleCobotArmProps> = ({
  side,
  basePosition,
  joints,
  gripperState,
  robotState,
  isActive,
  tactilePressure,
}) => {
  const baseAngle = joints[0]?.angle ?? 0;
  const shoulderAngle = joints[1]?.angle ?? -0.5;
  const elbowAngle = joints[2]?.angle ?? 0.8;
  const wristPitchAngle = joints[3]?.angle ?? -0.3;
  const wristRollAngle = joints[4]?.angle ?? 0;

  // Aesthetic colors (Franka Emika / UR5e Style)
  const shellWhite = '#f1f5f9';
  const jointDark = '#1e293b';
  const jointMotorMetal = '#334155';
  const boltMetal = '#94a3b8';
  const sideAccent = side === 'left' ? '#ef4444' : '#0284c7';

  // LED Status Ring Colors:
  // - IDLE: Cyan/Blue `#0284c7`
  // - APPROACHING / ALIGNING / TRANSPORTING: Amber pulsating `#f59e0b`
  // - GRASPING / LIFTING / HOLDING: Emerald green `#10b981`
  const isGrasping = ['GRASPING', 'LIFTING', 'HOLDING', 'TRANSPORTING', 'PLACING'].includes(robotState);
  const isMoving = isActive && !isGrasping;
  const statusLedColor = isGrasping ? '#10b981' : isMoving ? '#f59e0b' : '#0284c7';

  return (
    <group position={basePosition}>
      {/* ========================================================
          1. FLANGED BASE PEDESTAL WITH BOLTS & LED STATUS RING
          ======================================================== */}
      {/* Heavy Steel Base Flange */}
      <mesh position={[0, 0.008, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.096, 0.108, 0.016, 32]} />
        <meshStandardMaterial color={jointDark} metalness={0.8} roughness={0.2} />
      </mesh>

      {/* Hex Bolt Accents around base perimeter */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const rad = (i * 2 * Math.PI) / 8;
        const bx = Math.cos(rad) * 0.088;
        const bz = Math.sin(rad) * 0.088;
        return (
          <mesh key={i} position={[bx, 0.018, bz]} castShadow>
            <cylinderGeometry args={[0.005, 0.005, 0.006, 6]} />
            <meshStandardMaterial color={boltMetal} metalness={0.9} roughness={0.15} />
          </mesh>
        );
      })}

      {/* LED Torque & Status Ring (Smooth glow) */}
      <mesh position={[0, 0.024, 0]}>
        <torusGeometry args={[0.082, 0.004, 12, 36]} />
        <meshStandardMaterial
          color={statusLedColor}
          emissive={statusLedColor}
          emissiveIntensity={isActive ? 1.6 : 0.8}
          roughness={0.1}
        />
      </mesh>

      {/* HTML Floating Cobot Tag */}
      <Html position={[0, -0.015, 0.115]} center distanceFactor={4} occlude>
        <div
          style={{
            color: sideAccent,
            fontSize: '9px',
            fontFamily: "'JetBrains Mono', monospace",
            fontWeight: 700,
            letterSpacing: '1px',
            background: 'rgba(10, 15, 29, 0.92)',
            padding: '2px 6px',
            borderRadius: '3px',
            border: `1px solid ${sideAccent}88`,
            boxShadow: `0 0 8px ${sideAccent}44`,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          {side === 'left' ? 'L-ARM [FRANKA-01]' : 'R-ARM [FRANKA-02]'}
        </div>
      </Html>

      {/* ========================================================
          2. JOINT 1: BASE SWIVEL TURRET (Yaw: Y Axis)
          ======================================================== */}
      <Joint axis="y" angle={baseAngle} position={[0, 0.028, 0]}>
        {/* Base Turret Body (Franka white shell) */}
        <mesh position={[0, 0.038, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.068, 0.078, 0.076, 32]} />
          <meshStandardMaterial color={shellWhite} metalness={0.2} roughness={0.3} />
        </mesh>
        {/* Turret Anodized Metal Accent Band */}
        <mesh position={[0, 0.066, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.014, 32]} />
          <meshStandardMaterial color={jointDark} metalness={0.7} roughness={0.3} />
        </mesh>

        {/* ========================================================
            3. JOINT 2: SHOULDER MOTOR HOUSING (Pitch: X Axis)
            ======================================================== */}
        <Joint axis="x" angle={shoulderAngle} position={[0, 0.08, 0]}>
          {/* Heavy Shoulder Transverse Motor Cylinder */}
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.052, 0.052, 0.11, 28]} />
            <meshStandardMaterial color={jointMotorMetal} metalness={0.8} roughness={0.25} />
          </mesh>
          {/* End Cap Details */}
          <mesh position={[0.056, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.042, 0.042, 0.005, 24]} />
            <meshStandardMaterial color={sideAccent} metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[-0.056, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.042, 0.042, 0.005, 24]} />
            <meshStandardMaterial color={sideAccent} metalness={0.6} roughness={0.3} />
          </mesh>

          {/* ========================================================
              4. LINK 1: CONTOURED UPPER ARM SHELL
              ======================================================== */}
          <group position={[0, 0.12, 0]}>
            {/* Aerodynamic / Contoured Cobot Upper Arm Shell */}
            <mesh position={[0, 0, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.042, 0.048, 0.22, 28]} />
              <meshStandardMaterial color={shellWhite} metalness={0.2} roughness={0.25} />
            </mesh>
            {/* Black Anodized Side Groove / Cable Conduit Channel */}
            <mesh position={[0.04, 0, 0]}>
              <boxGeometry args={[0.008, 0.18, 0.03]} />
              <meshStandardMaterial color={jointDark} metalness={0.7} roughness={0.3} />
            </mesh>
            {/* Franka Brand Accent Ring */}
            <mesh position={[0, 0.08, 0]}>
              <torusGeometry args={[0.043, 0.0025, 8, 32]} />
              <meshStandardMaterial color={sideAccent} metalness={0.6} roughness={0.3} />
            </mesh>

            {/* ========================================================
                5. JOINT 3: ELBOW MOTOR HOUSING (Pitch: X Axis)
                ======================================================== */}
            <Joint axis="x" angle={elbowAngle} position={[0, 0.11, 0]}>
              {/* Elbow Transverse Actuator Drum */}
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.044, 0.044, 0.098, 28]} />
                <meshStandardMaterial color={jointMotorMetal} metalness={0.8} roughness={0.25} />
              </mesh>
              {/* Elbow Counterweight Bulb */}
              <mesh position={[0, 0, -0.032]} castShadow>
                <sphereGeometry args={[0.024, 16, 16]} />
                <meshStandardMaterial color={jointDark} metalness={0.7} roughness={0.3} />
              </mesh>

              {/* ========================================================
                  6. LINK 2: TAPERED FOREARM SHELL
                  ======================================================== */}
              <group position={[0, 0.10, 0]}>
                {/* Sleek Forearm Shell */}
                <mesh position={[0, 0, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[0.034, 0.042, 0.18, 24]} />
                  <meshStandardMaterial color={shellWhite} metalness={0.2} roughness={0.25} />
                </mesh>
                {/* Forearm Electronics Bay Inset */}
                <mesh position={[0, 0, 0.032]}>
                  <boxGeometry args={[0.028, 0.12, 0.006]} />
                  <meshStandardMaterial color={jointDark} metalness={0.6} roughness={0.4} />
                </mesh>

                {/* ========================================================
                    7. JOINT 4 & 5: 3-AXIS COMPACT SPHERICAL WRIST
                    ======================================================== */}
                {/* Wrist Pitch (X Axis) */}
                <Joint axis="x" angle={wristPitchAngle} position={[0, 0.09, 0]}>
                  {/* Wrist Pitch Articulator */}
                  <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                    <cylinderGeometry args={[0.032, 0.032, 0.076, 24]} />
                    <meshStandardMaterial color={jointMotorMetal} metalness={0.8} roughness={0.2} />
                  </mesh>

                  {/* Wrist Intermediate Spherical Link */}
                  <mesh position={[0, 0.03, 0]} castShadow>
                    <sphereGeometry args={[0.03, 20, 20]} />
                    <meshStandardMaterial color={shellWhite} metalness={0.3} roughness={0.25} />
                  </mesh>

                  {/* Wrist Roll / Tool Flange (Y Axis) */}
                  <Joint axis="y" angle={wristRollAngle} position={[0, 0.05, 0]}>
                    {/* Tool Flange Collar */}
                    <mesh position={[0, 0.012, 0]} castShadow>
                      <cylinderGeometry args={[0.028, 0.03, 0.02, 24]} />
                      <meshStandardMaterial color={jointDark} metalness={0.8} roughness={0.2} />
                    </mesh>

                    {/* ========================================================
                        8. PRECISION ROBOTIQ-STYLE PARALLEL-JAW GRIPPER
                        ======================================================== */}
                    <group position={[0, 0.024, 0]} rotation={[Math.PI, 0, 0]}>
                      <RobotiqGripper
                        width={gripperState.currentWidth}
                        isOpen={gripperState.isOpen}
                        side={side}
                        tactilePressure={tactilePressure}
                      />
                    </group>
                  </Joint>
                </Joint>
              </group>
            </Joint>
          </group>
        </Joint>
      </Joint>
    </group>
  );
};

// ---- Dual Industrial Collaborative Robot Arms (L-ARM and R-ARM) ----
export const RobotArms: React.FC = () => {
  const joints = useIntentiaStore((s: any) => s.joints);
  const gripperState = useIntentiaStore((s: any) => s.gripperState);
  const robotState = useIntentiaStore((s: any) => s.robotState);

  const rightJoints = useIntentiaStore((s: any) => s.rightJoints);
  const rightGripperState = useIntentiaStore((s: any) => s.rightGripperState);
  const rightRobotState = useIntentiaStore((s: any) => s.rightRobotState);

  const activeArm = useIntentiaStore((s: any) => s.activeArm);
  const tactilePressureLive = useIntentiaStore((s: any) => s.tactilePressureLive);

  const leftActive = robotState !== 'IDLE' && robotState !== 'COMPLETED';
  const rightActive = rightRobotState !== 'IDLE' && rightRobotState !== 'COMPLETED';

  return (
    <group position={[0, 0.52, 0]}>
      {/* L-ARM: Mounted on Left Workbench Side */}
      <SingleCobotArm
        side="left"
        basePosition={[-0.45, 0, 0]}
        joints={joints}
        gripperState={gripperState}
        robotState={robotState}
        isActive={leftActive || activeArm === 'left'}
        tactilePressure={activeArm === 'left' ? tactilePressureLive : 0}
      />

      {/* R-ARM: Mounted on Right Workbench Side */}
      <SingleCobotArm
        side="right"
        basePosition={[0.45, 0, 0]}
        joints={rightJoints || joints.map((j: any) => ({ ...j, angle: j.angle * 0.95 }))}
        gripperState={rightGripperState || gripperState}
        robotState={rightRobotState}
        isActive={rightActive || activeArm === 'right'}
        tactilePressure={activeArm === 'right' ? tactilePressureLive : 0}
      />
    </group>
  );
};

// Backward compat
export const RobotArm = RobotArms;
