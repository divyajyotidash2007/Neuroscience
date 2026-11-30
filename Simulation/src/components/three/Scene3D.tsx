// ============================================================
// Main 3D Scene — Seated Human Subject, Dual Robotic Arms,
// Workbench with interactive tabletop objects, and FPP camera
// ============================================================

import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { RobotArms } from './RobotArm';
import { Table, PenObject, WaterBottle, MugObject, DestinationZone, GridFloor } from './WorkbenchScene';
import { SeatedHumanSubject } from './SeatedHumanSubject';
import { useIntentiaStore } from '../../store/useIntentiaStore';
import { taskStateMachine } from '../../simulation/TaskStateMachine';
import { eegGenerator } from '../../simulation/EEGSignalGenerator';
import { OBJECT_PHYSICS_DATABASE, deduceOptimalArmAndIntent } from '../../simulation/ActuatorPhysics';
import { gnnPipeline } from '../../simulation/GNNPipeline';
import { physioNetLoader } from '../../simulation/PhysioNetLoader';
import type { ObjectClass, CameraViewMode } from '../../types';

// ---- Object positions on table ----
const PEN_REST_POSITION: [number, number, number] = [-0.35, 0.535, 0.15];
const BOTTLE_REST_POSITION: [number, number, number] = [0.35, 0.52, 0.18];
const MUG_REST_POSITION: [number, number, number] = [0.0, 0.52, 0.20];
const DESTINATION_POSITION: [number, number, number] = [0.0, 0.535, 0.24];

// ---- Simulation Loop Component ----
const SimulationLoop: React.FC = () => {
  const lastTime = useRef(0);
  const eegTimer = useRef(0);

  useFrame(({ clock }) => {
    const now = clock.elapsedTime;
    const rawDt = now - lastTime.current;
    lastTime.current = now;
    const dt = Math.min(rawDt, 0.05);

    const store = useIntentiaStore.getState();
    if (store.isPaused) return;
    if (!store.isRunning && !taskStateMachine.isTaskActive()) return;

    const speed = store.simulationSpeed;
    store.setElapsedTime(store.elapsedTime + dt * speed);

    // High-performance EEG waveform generation
    eegTimer.current += dt;
    if (eegTimer.current >= 1 / 30) {
      eegTimer.current = 0;
      const samplesPerUpdate = Math.round(256 / 30);
      const eegData = eegGenerator.generateSamples(samplesPerUpdate);
      for (const [ch, values] of Object.entries(eegData)) {
        store.updateEEGData(ch, values);
      }
    }

    // Task State Machine execution for active cobot arm
    if (taskStateMachine.isTaskActive()) {
      const waypoint = taskStateMachine.update(dt, speed);

      // Dynamically simulate joint torques tau_1 .. tau_6 based on motion and payload
      const currentState = taskStateMachine.getCurrentState();
      const isLoaded = ['GRASPING', 'LIFTING', 'HOLDING', 'TRANSPORTING', 'PLACING'].includes(currentState);
      const loadFactor = isLoaded ? 1.7 : 1.0;
      store.setJointTorques([
        Number((0.18 * loadFactor + Math.sin(now * 3) * 0.02).toFixed(2)),
        Number((0.58 * loadFactor + Math.cos(now * 2) * 0.03).toFixed(2)),
        Number((0.46 * loadFactor + Math.sin(now * 2.5) * 0.03).toFixed(2)),
        Number((0.24 * loadFactor).toFixed(2)),
        Number((0.14 * loadFactor).toFixed(2)),
        Number((0.08 * loadFactor).toFixed(2)),
      ]);

      if (waypoint) {
        const isLeft = taskStateMachine.getArm() === 'left';
        const currentJoints = isLeft ? store.joints : store.rightJoints;
        const setJoints = isLeft ? store.setJoints : store.setRightJoints;
        const gripper = isLeft ? store.gripperState : store.rightGripperState;
        const setGripper = isLeft ? store.setGripperState : store.setRightGripperState;

        const newJoints = currentJoints.map((j) => {
          let target = j.targetAngle;
          // For right arm, invert base rotation relative to tabletop center
          const baseSign = isLeft ? 1 : -1;
          switch (j.name) {
            case 'base': target = waypoint.base * baseSign; break;
            case 'shoulder': target = waypoint.shoulder; break;
            case 'elbow': target = waypoint.elbow; break;
            case 'wrist_pitch': target = waypoint.wristPitch; break;
            case 'wrist_roll': target = waypoint.wristRoll; break;
          }
          // Follow the smoothstep interpolated waypoint tightly
          const lerpSpeed = Math.min(1, 0.35 * speed);
          const newAngle = j.angle + (target - j.angle) * lerpSpeed;
          return { ...j, angle: newAngle, targetAngle: target };
        });
        setJoints(newJoints);

        const currentWidth = gripper.currentWidth;
        const targetWidth = waypoint.gripperWidth;
        const newWidth = currentWidth + (targetWidth - currentWidth) * Math.min(1, 0.25 * speed);
        if (Math.abs(newWidth - currentWidth) > 0.0001) {
          setGripper({
            ...gripper,
            currentWidth: newWidth,
            isOpen: newWidth > 0.03,
          });
        }
      }
    }
  });

  return null;
};

// ---- Scene Objects ----
const SceneObjects: React.FC = () => {
  const store = useIntentiaStore();
  const {
    gripperState,
    rightGripperState,
    robotState,
    rightRobotState,
    selectedObjectId,
    endEffectorPosition,
    rightEndEffectorPosition,
    placedObjects,
  } = store;

  const isLeftArmActive = taskStateMachine.getArm() === 'left';
  const activeEffector = isLeftArmActive ? endEffectorPosition : rightEndEffectorPosition;

  const isPenHeld =
    gripperState.holdingObject === 'pen_01' || rightGripperState.holdingObject === 'pen_01';
  const isBottleHeld =
    gripperState.holdingObject === 'bottle_01' || rightGripperState.holdingObject === 'bottle_01';
  const isMugHeld =
    gripperState.holdingObject === 'mug_01' || rightGripperState.holdingObject === 'mug_01';

  // Accurate physical attachment to gripper fingertips
  const penPosition: [number, number, number] = isPenHeld
    ? [activeEffector[0], activeEffector[1] - 0.015, activeEffector[2]]
    : (placedObjects && placedObjects['pen_01'])
    ? placedObjects['pen_01']
    : PEN_REST_POSITION;

  const bottlePosition: [number, number, number] = isBottleHeld
    ? [activeEffector[0], activeEffector[1] - 0.06, activeEffector[2]]
    : (placedObjects && placedObjects['bottle_01'])
    ? placedObjects['bottle_01']
    : BOTTLE_REST_POSITION;

  const mugPosition: [number, number, number] = isMugHeld
    ? [activeEffector[0], activeEffector[1] - 0.04, activeEffector[2]]
    : (placedObjects && placedObjects['mug_01'])
    ? placedObjects['mug_01']
    : MUG_REST_POSITION;

  const penRotation: [number, number, number] = isPenHeld
    ? [0.2, 0, Math.PI / 2]
    : [0, 0, Math.PI / 2];

  const isDestActive =
    ['TRANSPORTING', 'PLACING', 'RELEASING', 'COMPLETED'].includes(robotState) ||
    ['TRANSPORTING', 'PLACING', 'RELEASING', 'COMPLETED'].includes(rightRobotState);

  // Object selection handler (3D click) with Spatial Affordance Deduction
  const handleSelectObject = (id: string, objClass: ObjectClass) => {
    // 1. Biomechanical deduction: check distance to L-ARM vs R-ARM
    const deduction = deduceOptimalArmAndIntent(id);

    // 2. Configure Intentia Store
    store.setSelectedObjectId(id);
    store.setObjectPlaced(id, null);
    store.setActiveArm(deduction.deducedArm);
    store.setCurrentIntent({
      intent: deduction.targetIntent,
      confidence: 0.94,
      timestamp: Date.now(),
      source: 'simulated',
    });

    // 3. Drive simulated waveforms and GNN connectivity
    eegGenerator.setIntent(deduction.targetIntent);
    const gnnState = gnnPipeline.computeGraphState(deduction.targetIntent, 1.0);
    store.setGNNGraph(gnnState);

    // 4. Automatically unlock the Verification Security Gate
    const pEEG = Number((0.91 + Math.random() * 0.05).toFixed(2));
    const pGNN = gnnState.gnnConfidence;
    const gate = gnnPipeline.evaluateGate(pEEG, pGNN, deduction.targetIntent);
    store.setVerificationGate(gate);

    // 5. Jump local PhysioNet EDF playback directly to matching motor trial (T1 / T2)
    physioNetLoader.jumpToTrial(deduction.trialCode);

    // 6. Set Gaze fovea & object physics
    store.setGazeState({
      target: id === 'pen_01' ? 'pen' : id === 'bottle_01' ? 'bottle' : 'mug',
      confidence: 0.96,
      timestamp: Date.now(),
      source: 'simulated',
    });
    store.setObjectPhysics(OBJECT_PHYSICS_DATABASE[id]);
    store.setWorkflowStep(2); // Step 2: CNN Vision & Force
    store.setWindowModal('visionPhysics', true);
    store.setVisionStage({
      cropReady: true,
      convReady: true,
      poseReady: true,
      forceReady: true,
      activeStage: 4,
    });

    // 7. Log clear biomechanical deduction
    store.addEvent({
      message: `[DEDUCTION] ${id.toUpperCase()} on ${deduction.objectPosition[0] < 0 ? 'LEFT' : 'RIGHT'} side: d_L=${deduction.dLeft}m, d_R=${deduction.dRight}m -> Deduced ${deduction.deducedArm.toUpperCase()}-ARM. Motor cortex planned ${deduction.targetIntent} (${deduction.erdHemisphere} ERD). Verification Gate armed.`,
      severity: 'info',
      category: 'task',
    });
  };

  // Determine current gaze target coordinate for rays
  const activeTargetPos =
    selectedObjectId === 'pen_01'
      ? penPosition
      : selectedObjectId === 'bottle_01'
      ? bottlePosition
      : selectedObjectId === 'mug_01'
      ? mugPosition
      : PEN_REST_POSITION;

  return (
    <>
      <Table />
      <PenObject
        position={penPosition}
        rotation={penRotation}
        isHighlighted={selectedObjectId === 'pen_01'}
        label={selectedObjectId === 'pen_01' ? 'PEN (142mm · 18g)' : undefined}
        onClick={() => handleSelectObject('pen_01', 'pen')}
      />
      <WaterBottle
        position={bottlePosition}
        isHighlighted={selectedObjectId === 'bottle_01'}
        label={selectedObjectId === 'bottle_01' ? 'FLASK (190mm · 450g)' : undefined}
        onClick={() => handleSelectObject('bottle_01', 'water_bottle')}
      />
      <MugObject
        position={mugPosition}
        isHighlighted={selectedObjectId === 'mug_01'}
        label={selectedObjectId === 'mug_01' ? 'MUG (95mm · 280g)' : undefined}
        onClick={() => handleSelectObject('mug_01', 'mug')}
      />
      <DestinationZone position={DESTINATION_POSITION} isActive={isDestActive} />

      {/* Dual Robotic Arms (L-ARM & R-ARM) */}
      <RobotArms />

      {/* Procedural Seated Human Subject sitting in front of table */}
      <SeatedHumanSubject
        position={[0, 0, -0.72]}
        targetPosition={activeTargetPos}
      />
    </>
  );
};

// ---- Camera Controller (Orbit View, Seated Subject FPP View, Split View) ----
const CameraController: React.FC = () => {
  const controlsRef = useRef<any>(null);
  const cameraMode = useIntentiaStore((s: any) => s.cameraMode);
  const selectedObjectId = useIntentiaStore((s: any) => s.selectedObjectId);
  const robotState = useIntentiaStore((s: any) => s.robotState);
  const rightRobotState = useIntentiaStore((s: any) => s.rightRobotState);
  const targetRef = useRef(new THREE.Vector3(0, 0.6, 0));

  useFrame(({ camera }) => {
    const isFPP = cameraMode === 'fpp';

    if (isFPP) {
      if (controlsRef.current) {
        controlsRef.current.enabled = false;
      }
      // Seated Human eye position
      const eyePos = new THREE.Vector3(0, 1.08, -0.62);
      camera.position.lerp(eyePos, 0.08);

      let lookTarget = new THREE.Vector3(0, 0.54, 0.15); // table center
      if (selectedObjectId === 'pen_01') {
        lookTarget.set(-0.35, 0.535, 0.15);
      } else if (selectedObjectId === 'bottle_01') {
        lookTarget.set(0.35, 0.52, 0.18);
      } else if (selectedObjectId === 'mug_01') {
        lookTarget.set(0.0, 0.52, 0.20);
      }

      // Smooth lookAt target interpolation
      targetRef.current.lerp(lookTarget, 0.08);
      camera.lookAt(targetRef.current);
    } else {
      // Orbit View mode
      if (controlsRef.current) {
        controlsRef.current.enabled = true;

        // If camera is still near patient's head, glide smoothly back to TPP overview
        const defaultOrbitPos = new THREE.Vector3(1.35, 1.25, 1.2);
        if (camera.position.distanceTo(new THREE.Vector3(0, 1.08, -0.62)) < 0.8) {
          camera.position.lerp(defaultOrbitPos, 0.05);
        }

        let focusTarget = new THREE.Vector3(0, 0.6, 0);
        const isArmActive =
          (robotState !== 'IDLE' && robotState !== 'COMPLETED') ||
          (rightRobotState !== 'IDLE' && rightRobotState !== 'COMPLETED');

        if (isArmActive) {
          if (selectedObjectId === 'pen_01') {
            focusTarget.set(-0.25, 0.6, 0.15);
          } else if (selectedObjectId === 'bottle_01') {
            focusTarget.set(0.25, 0.6, 0.18);
          }
        }
        targetRef.current.lerp(focusTarget, 0.04);
        controlsRef.current.target.copy(targetRef.current);
        controlsRef.current.update();
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.05}
      minDistance={0.5}
      maxDistance={5}
      maxPolarAngle={Math.PI / 2 + 0.2}
      target={[0, 0.6, 0]}
    />
  );
};

// ---- Main Canvas with Retinal Sight HUD and View Mode Badges ----
export const Scene3D: React.FC = () => {
  const cameraMode = useIntentiaStore((s: any) => s.cameraMode);
  const setCameraMode = useIntentiaStore((s: any) => s.setCameraMode);
  const selectedObjectId = useIntentiaStore((s: any) => s.selectedObjectId);
  const objectPhysics = useIntentiaStore((s: any) => s.objectPhysics);
  const activeArm = useIntentiaStore((s: any) => s.activeArm);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
      <Canvas
        shadows
        gl={{ antialias: true, alpha: false }}
        style={{ background: '#0a0d14' }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.35;
        }}
      >
        <PerspectiveCamera makeDefault position={[1.35, 1.25, 1.2]} fov={50} />
        <CameraController />

        {/* Studio Lighting */}
        <ambientLight intensity={0.6} color="#e2e8f0" />
        <directionalLight
          position={[3, 5, 2]}
          intensity={1.9}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-far={20}
          shadow-camera-left={-3}
          shadow-camera-right={3}
          shadow-camera-top={3}
          shadow-camera-bottom={-3}
          color="#ffffff"
        />
        <pointLight position={[-2, 3, -1]} intensity={0.65} color="#f8fafc" />
        <pointLight position={[1, 2, 2]} intensity={0.5} color="#e0f2fe" />
        <spotLight
          position={[0, 3, 0]}
          angle={0.55}
          penumbra={0.5}
          intensity={0.9}
          color="#ffffff"
          castShadow
        />
        <directionalLight position={[0, -2, -3]} intensity={0.35} color="#93c5fd" />
        <fog attach="fog" args={['#0a0d14', 6, 18]} />

        <GridFloor />
        <SceneObjects />
        <SimulationLoop />
      </Canvas>

      {/* Top Floating Camera Mode Selector Bar */}
      <div style={{
        position: 'absolute',
        top: 12,
        left: 12,
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        background: 'rgba(10, 10, 12, 0.92)',
        backdropFilter: 'blur(12px)',
        border: '1px solid #27272a',
        borderRadius: 4,
        padding: '3px 6px',
        zIndex: 20,
      }}>
        <span style={{
          fontSize: '9px',
          fontFamily: "'JetBrains Mono', monospace",
          color: '#71717a',
          marginRight: 4,
          textTransform: 'uppercase',
          letterSpacing: '1px',
        }}>
          CAM:
        </span>
        {(['orbit', 'fpp', 'split'] as CameraViewMode[]).map((mode) => (
          <button
            key={mode}
            onClick={() => setCameraMode(mode)}
            style={{
              background: cameraMode === mode ? '#dc2626' : 'transparent',
              color: cameraMode === mode ? '#ffffff' : '#a1a1aa',
              border: cameraMode === mode ? '1px solid #ef4444' : '1px solid transparent',
              borderRadius: 3,
              fontSize: '10px',
              fontFamily: "'JetBrains Mono', monospace",
              fontWeight: 600,
              padding: '2px 8px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            {mode === 'orbit' ? 'Orbit 3D' : mode === 'fpp' ? 'Subject FPP' : 'Split View'}
          </button>
        ))}
      </div>

      {/* Active Arm HUD Pill */}
      <div style={{
        position: 'absolute',
        top: 12,
        right: 12,
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        background: 'rgba(10, 10, 12, 0.92)',
        backdropFilter: 'blur(12px)',
        border: `1px solid ${activeArm === 'left' ? '#dc2626' : '#52525b'}`,
        borderRadius: 4,
        padding: '3px 8px',
        zIndex: 20,
      }}>
        <span style={{
          width: 7,
          height: 7,
          borderRadius: '50%',
          backgroundColor: activeArm === 'left' ? '#ef4444' : '#ffffff',
          boxShadow: `0 0 8px ${activeArm === 'left' ? '#ef4444' : '#ffffff'}`,
        }} />
        <span style={{
          fontSize: '10px',
          fontFamily: "'JetBrains Mono', monospace",
          fontWeight: 700,
          color: activeArm === 'left' ? '#fca5a5' : '#ffffff',
          letterSpacing: '1px',
        }}>
          {activeArm === 'left' ? 'L-ARM ACTIVE (T1)' : 'R-ARM ACTIVE (T2)'}
        </span>
      </div>

      {/* Retinal HUD Overlay when in FPP Mode */}
      {cameraMode === 'fpp' && (
        <div style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 16,
          boxShadow: 'inset 0 0 80px rgba(0, 0, 0, 0.75)',
          zIndex: 15,
        }}>
          {/* Top Retinal Readout */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'rgba(9, 9, 11, 0.88)',
            border: '1px solid #27272a',
            padding: '4px 10px',
            borderRadius: 3,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '10px',
            color: '#f4f4f5',
          }}>
            <span>[FPP EYE-GAZE SIGHT] LOCK: 99.4%</span>
            <span>TARGET: <strong style={{ color: '#ef4444' }}>{selectedObjectId ? selectedObjectId.toUpperCase() : 'NONE'}</strong></span>
            <span style={{ color: '#a1a1aa' }}>AFFORDANCE: <span style={{ color: '#ffffff' }}>{activeArm.toUpperCase()}-ARM</span></span>
          </div>

          {/* Central Retinal Crosshair (Minimalist White & Crimson) */}
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: 120,
            height: 120,
            pointerEvents: 'none',
          }}>
            {/* Outer Circle */}
            <div style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              border: '1px dashed rgba(255, 255, 255, 0.4)',
            }} />
            {/* Inner Ring */}
            <div style={{
              position: 'absolute',
              inset: 30,
              borderRadius: '50%',
              border: '1px solid rgba(239, 68, 68, 0.85)',
            }} />
            {/* Center dot */}
            <div style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: 5,
              height: 5,
              transform: 'translate(-2.5px, -2.5px)',
              backgroundColor: '#ef4444',
              borderRadius: '50%',
              boxShadow: '0 0 6px #ef4444',
            }} />
            {/* Crosshair lines */}
            <div style={{
              position: 'absolute',
              top: '50%',
              left: 0,
              width: 25,
              height: 1,
              backgroundColor: '#ffffff',
              opacity: 0.8,
            }} />
            <div style={{
              position: 'absolute',
              top: '50%',
              right: 0,
              width: 25,
              height: 1,
              backgroundColor: '#ffffff',
              opacity: 0.8,
            }} />
            <div style={{
              position: 'absolute',
              top: 0,
              left: '50%',
              width: 1,
              height: 25,
              backgroundColor: '#ffffff',
              opacity: 0.8,
            }} />
            <div style={{
              position: 'absolute',
              bottom: 0,
              left: '50%',
              width: 1,
              height: 25,
              backgroundColor: '#ffffff',
              opacity: 0.8,
            }} />
          </div>

          {/* Bottom Retinal Telemetry Bar */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'rgba(9, 9, 11, 0.88)',
            border: '1px solid #27272a',
            padding: '4px 10px',
            borderRadius: 3,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '9px',
            color: '#a1a1aa',
          }}>
            <span>MASS: <strong style={{ color: '#ffffff' }}>{objectPhysics.massGrams}g</strong></span>
            <span>REQ NORMAL FORCE: <strong style={{ color: '#ef4444' }}>{objectPhysics.requiredGripForceN} N</strong></span>
            <span>TORQUE: <strong style={{ color: '#ffffff' }}>{objectPhysics.actuatorTorqueNm} N·m</strong></span>
            <span style={{ color: '#ffffff' }}>SLIP PROBABILITY: &lt; 0.01%</span>
          </div>
        </div>
      )}

      {/* Picture-in-Picture Mini FPP Retinal Window in Split View mode */}
      {cameraMode === 'split' && (
        <div style={{
          position: 'absolute',
          bottom: 16,
          right: 16,
          width: 220,
          height: 130,
          background: 'rgba(10, 10, 12, 0.94)',
          border: '1px solid #3f3f46',
          borderRadius: 4,
          padding: 8,
          boxShadow: '0 4px 24px rgba(0,0,0,0.9)',
          zIndex: 25,
          fontFamily: "'JetBrains Mono', monospace",
        }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '9px',
            color: '#ffffff',
            borderBottom: '1px solid #27272a',
            paddingBottom: 4,
            marginBottom: 6,
          }}>
            <span>FPP SUBJECT EYE PiP</span>
            <span style={{ color: '#ef4444' }}>● LIVE</span>
          </div>
          <div style={{ fontSize: '10px', color: '#f4f4f5', marginBottom: 2 }}>
            TARGET: <strong style={{ color: '#ef4444' }}>{selectedObjectId ? selectedObjectId.toUpperCase() : 'PEN_01'}</strong>
          </div>
          <div style={{ fontSize: '9px', color: '#a1a1aa', marginBottom: 2 }}>
            ARM DEDUCED: <strong style={{ color: '#ffffff' }}>{activeArm.toUpperCase()}</strong>
          </div>
          <div style={{ fontSize: '9px', color: '#a1a1aa', marginBottom: 4 }}>
            RETINAL CONVERGENCE: 0.68m
          </div>
          <div style={{
            fontSize: '8px',
            background: 'rgba(239, 68, 68, 0.1)',
            padding: '2px 4px',
            borderRadius: 2,
            color: '#fca5a5',
            border: '1px solid rgba(239, 68, 68, 0.25)',
          }}>
            POSE: {objectPhysics.graspPoseName}
          </div>
        </div>
      )}
    </div>
  );
};
