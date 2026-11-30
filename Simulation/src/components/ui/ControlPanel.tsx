// ============================================================
// Control Panel — 6-Step Workflow Controller & Telemetry Driver
// Provides:
//  - Interactive 6-Step Workflow Tracker
//  - Left-Hand & Right-Hand Motor Imagery triggers
//  - Target object selection (Pen, Bottle, Mug)
//  - Physical Trajectory Execution trigger
//  - Simulation speed controls & Reset button
// ============================================================

import React, { useCallback } from 'react';
import { useIntentiaStore } from '../../store/useIntentiaStore';
import { taskStateMachine } from '../../simulation/TaskStateMachine';
import { eegGenerator } from '../../simulation/EEGSignalGenerator';
import { gnnPipeline } from '../../simulation/GNNPipeline';
import { OBJECT_PHYSICS_DATABASE } from '../../simulation/ActuatorPhysics';
import { graspPlanner } from '../../simulation/GraspPlanner';
import type { IntentLabel, ObjectClass, DetectedObject } from '../../types';

const SCENE_OBJECTS: DetectedObject[] = [
  {
    id: 'pen_01',
    objectClass: 'pen',
    position: [-0.35, 0.535, 0.15],
    rotation: [0, 0, Math.PI / 2],
    dimensions: [0.012, 0.16, 0.012],
    confidence: 0.96,
    boundingBox: { min: [-0.36, 0.53, 0.14], max: [-0.34, 0.56, 0.16] },
    graspable: true,
  },
  {
    id: 'bottle_01',
    objectClass: 'water_bottle',
    position: [0.35, 0.52, 0.18],
    rotation: [0, 0, 0],
    dimensions: [0.07, 0.19, 0.07],
    confidence: 0.94,
    boundingBox: { min: [0.315, 0.52, 0.145], max: [0.385, 0.71, 0.215] },
    graspable: true,
  },
  {
    id: 'mug_01',
    objectClass: 'mug',
    position: [0.0, 0.52, 0.20],
    rotation: [0, 0, 0],
    dimensions: [0.07, 0.08, 0.07],
    confidence: 0.92,
    boundingBox: { min: [-0.035, 0.52, 0.16], max: [0.035, 0.60, 0.24] },
    graspable: true,
  },
];

export const ControlPanel: React.FC = () => {
  const store = useIntentiaStore();
  const {
    isRunning,
    isPaused,
    simulationSpeed,
    workflowStep,
    selectedObjectId,
    activeArm,
    verificationGate,
    objectPhysics,
  } = store;

  const isTaskActive = taskStateMachine.isTaskActive();

  // Step 1 -> 2 -> 3: Motor Imagery Trigger & GNN Verification
  const handleTriggerMotorImagery = useCallback((intent: 'LEFT_HAND' | 'RIGHT_HAND') => {
    // 1. Ensure simulation is running
    store.setRunning(true);
    store.setPaused(false);
    store.setDetectedObjects(SCENE_OBJECTS);
    store.setWorkflowStep(2); // Step 2: Scalp Topomap & EEG Waveforms

    const armTarget = intent === 'LEFT_HAND' ? 'left' : 'right';
    store.setActiveArm(armTarget);

    // 2. Set EEG generator intent (drives contralateral ERD in waveforms)
    eegGenerator.setIntent(intent);

    store.addEvent({
      message: `Step 1: Motor Imagery triggered for ${intent.replace('_', ' ')}`,
      severity: 'info',
      category: 'intent',
    });

    // 3. Animate 500ms epoch buffering
    store.setEpochBufferProgress(20);
    setTimeout(() => store.setEpochBufferProgress(60), 200);
    setTimeout(() => {
      store.setEpochBufferProgress(100);

      // Compute GNN Graph & Feature extraction
      const gnnState = gnnPipeline.computeGraphState(intent, 1.0);
      store.setGNNGraph(gnnState);

      const pEEG = Number((0.90 + Math.random() * 0.05).toFixed(2));
      const pGNN = gnnState.gnnConfidence;
      const gateResult = gnnPipeline.evaluateGate(pEEG, pGNN, intent);

      store.setVerificationGate(gateResult);
      store.setCurrentIntent({
        intent,
        confidence: gateResult.cFinal,
        timestamp: Date.now(),
        source: 'model',
      });

      // Step 3: EEG + GNN Confidence Matching Unlocked
      store.setWorkflowStep(3);

      store.addEvent({
        message: `Step 3: Verification Gate Unlocked! C_final = ${(gateResult.cFinal * 100).toFixed(1)}% ≥ 80% → ${armTarget.toUpperCase()}-ARM Armed`,
        severity: 'success',
        category: 'intent',
      });

      // If an object is already selected, proceed to Step 5
      if (store.selectedObjectId) {
        store.setWorkflowStep(5);
      }
    }, 450);
  }, []);

  // Step 4: Eye-Gaze FPP Target Selection
  const handleSelectObject = useCallback((objectId: string, objClass: ObjectClass) => {
    store.setSelectedObjectId(objectId);
    const targetGaze = objectId === 'pen_01' ? 'pen' : objectId === 'bottle_01' ? 'bottle' : 'mug';

    store.setGazeState({
      target: targetGaze,
      confidence: 0.95,
      timestamp: Date.now(),
      source: 'simulated',
    });

    store.setObjectPhysics(OBJECT_PHYSICS_DATABASE[objectId]);
    store.setWorkflowStep(4);

    // Animate CNN vision layers (Step 5)
    setTimeout(() => {
      store.setVisionStage({
        cropReady: true,
        convReady: true,
        poseReady: true,
        forceReady: true,
        activeStage: 4,
      });
      store.setWorkflowStep(5); // Step 5: Neural Vision & Force Calculation
    }, 250);

    store.addEvent({
      message: `Step 4: Gaze target locked onto ${OBJECT_PHYSICS_DATABASE[objectId].name}. Switch to FPP camera view.`,
      severity: 'info',
      category: 'gaze',
    });
  }, []);

  // Step 6: Physical Execution (Inverse-Kinematics Trajectory on Armed Arm)
  const handleExecuteTrajectory = useCallback(() => {
    if (!verificationGate.isUnlocked) {
      store.addEvent({
        message: 'Cannot execute: Gate is locked. Trigger motor imagery first (Step 1-3).',
        severity: 'warning',
        category: 'task',
      });
      return;
    }

    const targetObjId = selectedObjectId || 'pen_01';
    const targetObj = SCENE_OBJECTS.find(o => o.id === targetObjId) || SCENE_OBJECTS[0];

    const strategy =
      targetObj.objectClass === 'pen'
        ? 'pen_shaft_grasp'
        : targetObj.objectClass === 'water_bottle'
        ? 'bottle_body_grasp'
        : 'mug_body_grasp';

    const arm = activeArm;

    if (!isTaskActive) {
      taskStateMachine.startTask(
        targetObj.objectClass,
        strategy,
        targetObj.id,
        arm
      );

      store.addEvent({
        message: `Step 6: Executing pick-and-place trajectory with ${arm.toUpperCase()}-ARM at ${objectPhysics.requiredGripForceN} N grip force.`,
        severity: 'info',
        category: 'robot',
      });
    }
  }, [verificationGate, selectedObjectId, activeArm, isTaskActive, objectPhysics]);

  const handleReset = useCallback(() => {
    taskStateMachine.reset();
    eegGenerator.reset();
    store.resetSimulation();
    store.setDetectedObjects(SCENE_OBJECTS);
    store.addEvent({ message: 'Simulation reset to neutral standby', severity: 'info', category: 'system' });
  }, []);

  const speeds = [0.5, 1, 2, 4];

  return (
    <div className="panel control-panel" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/* Header */}
      <div className="panel-header">
        <span className="panel-title">
          <span className="dot" style={{ backgroundColor: '#c62828' }} />
          Workflow & Simulation Controls
        </span>
        <button
          onClick={handleReset}
          style={{
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#fca5a5',
            borderRadius: 3,
            fontSize: '8px',
            fontFamily: "'JetBrains Mono', monospace",
            padding: '2px 6px',
            cursor: 'pointer',
          }}
        >
          RESET
        </button>
      </div>

      {/* 6-Step Workflow Tracker */}
      <div style={{
        background: '#090d16',
        border: '1px solid #1e293b',
        borderRadius: 3,
        padding: '6px 8px',
      }}>
        <div style={{
          fontSize: '8px',
          fontFamily: "'JetBrains Mono', monospace",
          color: '#94a3b8',
          textTransform: 'uppercase',
          marginBottom: 4,
          display: 'flex',
          justifyContent: 'space-between',
        }}>
          <span>Deterministic Workflow Progress</span>
          <span style={{ color: '#38bdf8' }}>STEP {workflowStep} / 6</span>
        </div>

        {/* Workflow Step Indicator Nodes */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative' }}>
          {[
            { num: 1, label: 'Trigger' },
            { num: 2, label: 'Scalp/EEG' },
            { num: 3, label: 'GNN Gate' },
            { num: 4, label: 'Gaze FPP' },
            { num: 5, label: 'Vision/Force' },
            { num: 6, label: 'Execute' },
          ].map((s) => {
            const isPassed = workflowStep >= s.num;
            const isCurrent = workflowStep === s.num;

            return (
              <div
                key={s.num}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  zIndex: 2,
                }}
              >
                <div style={{
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  background: isCurrent ? '#0284c7' : isPassed ? '#10b981' : '#1e293b',
                  color: '#ffffff',
                  fontSize: '9px',
                  fontWeight: 700,
                  fontFamily: "'JetBrains Mono', monospace",
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: isCurrent ? '0 0 8px #38bdf8' : 'none',
                }}>
                  {s.num}
                </div>
                <span style={{
                  fontSize: '7px',
                  color: isCurrent ? '#38bdf8' : isPassed ? '#cbd5e1' : '#64748b',
                  marginTop: 2,
                  fontFamily: "'JetBrains Mono', monospace",
                }}>
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step 1 Triggers: Motor Imagery Buttons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <button
          onClick={() => handleTriggerMotorImagery('LEFT_HAND')}
          style={{
            background: 'linear-gradient(90deg, #991b1b, #c62828)',
            border: '1px solid #ef4444',
            color: '#ffffff',
            padding: '8px 10px',
            borderRadius: 3,
            fontSize: '11px',
            fontFamily: "'JetBrains Mono', monospace",
            fontWeight: 700,
            cursor: 'pointer',
            textAlign: 'left',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxShadow: activeArm === 'left' && verificationGate.isUnlocked ? '0 0 10px rgba(239, 68, 68, 0.4)' : 'none',
          }}
        >
          <span>🫲 Trigger Left-Hand Imagery</span>
          <span style={{ fontSize: '9px', opacity: 0.9 }}>→ Arms L-ARM</span>
        </button>

        <button
          onClick={() => handleTriggerMotorImagery('RIGHT_HAND')}
          style={{
            background: 'linear-gradient(90deg, #075985, #0284c7)',
            border: '1px solid #38bdf8',
            color: '#ffffff',
            padding: '8px 10px',
            borderRadius: 3,
            fontSize: '11px',
            fontFamily: "'JetBrains Mono', monospace",
            fontWeight: 700,
            cursor: 'pointer',
            textAlign: 'left',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxShadow: activeArm === 'right' && verificationGate.isUnlocked ? '0 0 10px rgba(56, 189, 248, 0.4)' : 'none',
          }}
        >
          <span>🫱 Trigger Right-Hand Imagery</span>
          <span style={{ fontSize: '9px', opacity: 0.9 }}>→ Arms R-ARM</span>
        </button>
      </div>

      {/* Step 4 Triggers: Tabletop Object Gaze Targets */}
      <div style={{
        background: '#090d16',
        border: '1px solid #1e293b',
        borderRadius: 3,
        padding: '6px 8px',
      }}>
        <div style={{
          fontSize: '8px',
          fontFamily: "'JetBrains Mono', monospace",
          color: '#94a3b8',
          textTransform: 'uppercase',
          marginBottom: 4,
        }}>
          Step 4: Select Tabletop Gaze Target
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
          <button
            onClick={() => handleSelectObject('pen_01', 'pen')}
            style={{
              background: selectedObjectId === 'pen_01' ? '#0284c7' : '#1e293b',
              color: '#ffffff',
              border: selectedObjectId === 'pen_01' ? '1px solid #38bdf8' : '1px solid #334155',
              padding: '6px 2px',
              borderRadius: 2,
              fontSize: '9px',
              fontFamily: "'JetBrains Mono', monospace",
              cursor: 'pointer',
            }}
          >
            🖊️ Pen (18g)
          </button>
          <button
            onClick={() => handleSelectObject('bottle_01', 'water_bottle')}
            style={{
              background: selectedObjectId === 'bottle_01' ? '#0284c7' : '#1e293b',
              color: '#ffffff',
              border: selectedObjectId === 'bottle_01' ? '1px solid #38bdf8' : '1px solid #334155',
              padding: '6px 2px',
              borderRadius: 2,
              fontSize: '9px',
              fontFamily: "'JetBrains Mono', monospace",
              cursor: 'pointer',
            }}
          >
            🧴 Bottle (450g)
          </button>
          <button
            onClick={() => handleSelectObject('mug_01', 'mug')}
            style={{
              background: selectedObjectId === 'mug_01' ? '#0284c7' : '#1e293b',
              color: '#ffffff',
              border: selectedObjectId === 'mug_01' ? '1px solid #38bdf8' : '1px solid #334155',
              padding: '6px 2px',
              borderRadius: 2,
              fontSize: '9px',
              fontFamily: "'JetBrains Mono', monospace",
              cursor: 'pointer',
            }}
          >
            ☕ Mug (280g)
          </button>
        </div>
      </div>

      {/* Step 6 Trigger: Run Physical Trajectory Execution */}
      <button
        onClick={handleExecuteTrajectory}
        disabled={isTaskActive}
        style={{
          background: verificationGate.isUnlocked && !isTaskActive
            ? 'linear-gradient(90deg, #059669, #10b981)'
            : '#1e293b',
          border: `1px solid ${verificationGate.isUnlocked ? '#34d399' : '#334155'}`,
          color: verificationGate.isUnlocked ? '#ffffff' : '#64748b',
          padding: '10px 12px',
          borderRadius: 3,
          fontSize: '11px',
          fontFamily: "'JetBrains Mono', monospace",
          fontWeight: 700,
          cursor: verificationGate.isUnlocked && !isTaskActive ? 'pointer' : 'not-allowed',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          boxShadow: verificationGate.isUnlocked ? '0 0 12px rgba(16, 185, 129, 0.3)' : 'none',
        }}
      >
        <span>⚡ Step 6: Execute Robot Grasp</span>
        <span style={{ fontSize: '9px', opacity: 0.9 }}>
          {isTaskActive ? 'TRAJECTORY RUNNING...' : `${activeArm.toUpperCase()}-ARM`}
        </span>
      </button>

      {/* Simulation Speed & State Controls */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: '#090d16',
        padding: '4px 8px',
        borderRadius: 3,
        border: '1px solid #1e293b',
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: '9px',
      }}>
        <span style={{ color: '#94a3b8' }}>SIM SPEED:</span>
        <div style={{ display: 'flex', gap: 3 }}>
          {speeds.map((s) => (
            <button
              key={s}
              onClick={() => store.setSimulationSpeed(s)}
              style={{
                background: simulationSpeed === s ? '#0284c7' : '#1e293b',
                color: simulationSpeed === s ? '#ffffff' : '#94a3b8',
                border: 'none',
                borderRadius: 2,
                padding: '2px 5px',
                fontSize: '8px',
                cursor: 'pointer',
              }}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
