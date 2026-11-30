// ============================================================
// TopHUDBar.tsx — Floating Workflow Ribbon & Telemetry Dock
// Minimalist Black, Crimson & White Scientific Interface
// Features:
//  - 5-step interactive workflow ribbon:
//      Step 1: FPP Gaze Lock
//      Step 2: CNN Vision & Force
//      Step 3: PhysioNet EEG & Topomap
//      Step 4: GNN Fusion Gate
//      Step 5: Dual-Arm Execution
//  - Direct "⚡ EXECUTE TRAJECTORY" quick-action button
//  - Camera view mode toggles (Orbit 3D, Patient FPP, Split View)
//  - PhysioNet run selector (R05, R08, R12)
//  - Pop-Up Window dock pills (Vision, EEG, GNN, Console)
// ============================================================

import React from 'react';
import { useIntentiaStore } from '../../store/useIntentiaStore';
import { taskStateMachine } from '../../simulation/TaskStateMachine';
import type { SimulationWorkflowStep, CameraViewMode, PhysioNetRunId, ObjectClass, GraspStrategy } from '../../types';

export const TopHUDBar: React.FC = () => {
  const workflowStep = useIntentiaStore((s: any) => s.workflowStep);
  const setWorkflowStep = useIntentiaStore((s: any) => s.setWorkflowStep);
  const cameraMode = useIntentiaStore((s: any) => s.cameraMode);
  const setCameraMode = useIntentiaStore((s: any) => s.setCameraMode);
  const selectedDataset = useIntentiaStore((s: any) => s.selectedDataset);
  const setSelectedDataset = useIntentiaStore((s: any) => s.setSelectedDataset);
  const windowModals = useIntentiaStore((s: any) => s.windowModals);
  const toggleWindowModal = useIntentiaStore((s: any) => s.toggleWindowModal);
  const isConsoleOpen = useIntentiaStore((s: any) => s.isConsoleOpen);
  const setIsConsoleOpen = useIntentiaStore((s: any) => s.setIsConsoleOpen);
  const resetSimulation = useIntentiaStore((s: any) => s.resetSimulation);
  const addEvent = useIntentiaStore((s: any) => s.addEvent);
  const activeArm = useIntentiaStore((s: any) => s.activeArm);
  const selectedObjectId = useIntentiaStore((s: any) => s.selectedObjectId);

  const steps: { step: SimulationWorkflowStep; label: string; modalKey?: keyof typeof windowModals }[] = [
    { step: 1, label: '1. FPP Gaze Lock' },
    { step: 2, label: '2. CNN Vision & Force', modalKey: 'visionPhysics' },
    { step: 3, label: '3. PhysioNet EEG & Topomap', modalKey: 'physioNetTopomap' },
    { step: 4, label: '4. GNN Fusion Gate', modalKey: 'gnnConfidence' },
    { step: 5, label: '5. Dual-Arm Execution' },
  ];

  const handleExecuteTrajectory = () => {
    const store = useIntentiaStore.getState();
    const targetArm = store.activeArm || 'left';
    const objId = store.selectedObjectId || (targetArm === 'left' ? 'pen_01' : 'bottle_01');
    const objClass: ObjectClass =
      objId === 'pen_01' ? 'pen' : objId === 'bottle_01' ? 'water_bottle' : 'mug';
    const strategy: GraspStrategy =
      objClass === 'pen'
        ? 'pen_shaft_grasp'
        : objClass === 'water_bottle'
        ? 'bottle_body_grasp'
        : 'mug_body_grasp';

    // Auto dock modals & set camera to orbit for clean cinematic perspective
    store.setWindowModal('visionPhysics', false);
    store.setWindowModal('physioNetTopomap', false);
    store.setWindowModal('gnnConfidence', false);
    store.setCameraMode('orbit');
    store.setWorkflowStep(5);

    store.addEvent({
      message: `[STEP 5 EXECUTE] Authorized ${targetArm.toUpperCase()}-ARM executing physical pick-and-place for ${objId.toUpperCase()}.`,
      severity: 'success',
      category: 'robot',
    });

    taskStateMachine.startTask(objClass, strategy, objId, targetArm);
  };

  const handleStepClick = (s: SimulationWorkflowStep, modalKey?: keyof typeof windowModals) => {
    setWorkflowStep(s);
    if (s === 1) {
      setCameraMode('fpp');
      addEvent({
        message: 'Step 1: Patient FPP Eye-Gaze Camera active. Click any tabletop object to lock fovea.',
        severity: 'info',
        category: 'gaze',
      });
    } else if (s === 2) {
      toggleWindowModal('visionPhysics');
    } else if (s === 3) {
      setCameraMode('orbit');
      toggleWindowModal('physioNetTopomap');
      addEvent({
        message: 'Step 3: PhysioNet Annotated Stream active. Observe contralateral ERD.',
        severity: 'info',
        category: 'physionet',
      });
    } else if (s === 4) {
      toggleWindowModal('gnnConfidence');
    } else if (s === 5) {
      handleExecuteTrajectory();
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 10,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 45,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        background: 'rgba(10, 10, 12, 0.94)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid #27272a',
        borderRadius: 6,
        padding: '5px 12px',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.8), 0 0 12px rgba(220, 38, 38, 0.1)',
        maxWidth: '96vw',
        overflowX: 'auto',
      }}
    >
      {/* Brand Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <span
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '13px',
            fontWeight: 800,
            color: '#ffffff',
            letterSpacing: '2px',
          }}
        >
          <span style={{ color: '#ef4444' }}>I</span>NTENTIA
        </span>
        <span
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '8px',
            color: '#a1a1aa',
            background: '#18181b',
            padding: '1px 5px',
            borderRadius: 2,
            border: '1px solid #27272a',
          }}
        >
          LAB 3D
        </span>
      </div>

      <div style={{ width: 1, height: 18, background: '#27272a', flexShrink: 0 }} />

      {/* 5-Step Interactive Workflow Ribbon */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
        {steps.map(({ step, label, modalKey }) => {
          const isActive = workflowStep === step;
          const isDone = workflowStep > step;
          return (
            <button
              key={step}
              onClick={() => handleStepClick(step, modalKey)}
              style={{
                background: isActive
                  ? '#dc2626'
                  : isDone
                  ? '#1c1917'
                  : '#141417',
                color: isActive ? '#ffffff' : isDone ? '#e4e4e7' : '#a1a1aa',
                border: isActive
                  ? '1px solid #ef4444'
                  : isDone
                  ? '1px solid #3f3f46'
                  : '1px solid #27272a',
                borderRadius: 3,
                fontSize: '9px',
                fontFamily: "'JetBrains Mono', monospace",
                fontWeight: isActive ? 700 : 500,
                padding: '4px 7px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap',
              }}
            >
              {isDone ? `✓ ${label}` : label}
            </button>
          );
        })}
      </div>

      <div style={{ width: 1, height: 18, background: '#27272a', flexShrink: 0 }} />

      {/* Quick Action Button: EXECUTE ROBOT GRASP */}
      <button
        onClick={handleExecuteTrajectory}
        title="Execute physical trajectory with deduced arm"
        style={{
          background: 'linear-gradient(90deg, #dc2626, #991b1b)',
          color: '#ffffff',
          border: '1px solid #ef4444',
          borderRadius: 3,
          fontSize: '9.5px',
          fontFamily: "'JetBrains Mono', monospace",
          fontWeight: 800,
          padding: '4px 10px',
          cursor: 'pointer',
          flexShrink: 0,
          boxShadow: '0 0 10px rgba(220, 38, 38, 0.4)',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          whiteSpace: 'nowrap',
        }}
      >
        <span>⚡</span>
        <span>EXECUTE {activeArm.toUpperCase()}-ARM</span>
      </button>

      <div style={{ width: 1, height: 18, background: '#27272a', flexShrink: 0 }} />

      {/* Camera Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
        {(['orbit', 'fpp', 'split'] as CameraViewMode[]).map((mode) => (
          <button
            key={mode}
            onClick={() => setCameraMode(mode)}
            style={{
              background: cameraMode === mode ? '#ffffff' : 'transparent',
              color: cameraMode === mode ? '#09090b' : '#a1a1aa',
              border: cameraMode === mode ? '1px solid #ffffff' : '1px solid transparent',
              borderRadius: 2,
              fontSize: '8.5px',
              fontFamily: "'JetBrains Mono', monospace",
              fontWeight: 700,
              padding: '2px 5px',
              cursor: 'pointer',
            }}
          >
            {mode === 'orbit' ? 'Orbit' : mode === 'fpp' ? 'FPP' : 'Split'}
          </button>
        ))}
      </div>

      <div style={{ width: 1, height: 18, background: '#27272a', flexShrink: 0 }} />

      {/* Dataset Selector Dropdown */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
        <span style={{ fontSize: '8px', color: '#71717a', fontFamily: "'JetBrains Mono', monospace" }}>
          EDF:
        </span>
        {(['R05', 'R08', 'R12'] as PhysioNetRunId[]).map((run) => (
          <button
            key={run}
            onClick={() => setSelectedDataset(run)}
            style={{
              background: selectedDataset === run ? '#dc2626' : 'transparent',
              color: selectedDataset === run ? '#ffffff' : '#a1a1aa',
              border: selectedDataset === run ? '1px solid #ef4444' : '1px solid #27272a',
              borderRadius: 2,
              fontSize: '8px',
              fontFamily: "'JetBrains Mono', monospace",
              fontWeight: 600,
              padding: '2px 4px',
              cursor: 'pointer',
            }}
          >
            {run}
          </button>
        ))}
      </div>

      <div style={{ width: 1, height: 18, background: '#27272a', flexShrink: 0 }} />

      {/* Pop-Up Window Dock Pills */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
        <button
          onClick={() => toggleWindowModal('visionPhysics')}
          title="Toggle Neural Vision & Force Window"
          style={{
            background: windowModals.visionPhysics ? 'rgba(239, 68, 68, 0.15)' : 'transparent',
            color: windowModals.visionPhysics ? '#ef4444' : '#71717a',
            border: `1px solid ${windowModals.visionPhysics ? '#ef4444' : '#27272a'}`,
            borderRadius: 2,
            fontSize: '8.5px',
            fontFamily: "'JetBrains Mono', monospace",
            padding: '2px 5px',
            cursor: 'pointer',
          }}
        >
          ◈ Vision
        </button>

        <button
          onClick={() => toggleWindowModal('physioNetTopomap')}
          title="Toggle PhysioNet EEG & Topomap Window"
          style={{
            background: windowModals.physioNetTopomap ? 'rgba(239, 68, 68, 0.15)' : 'transparent',
            color: windowModals.physioNetTopomap ? '#ef4444' : '#71717a',
            border: `1px solid ${windowModals.physioNetTopomap ? '#ef4444' : '#27272a'}`,
            borderRadius: 2,
            fontSize: '8.5px',
            fontFamily: "'JetBrains Mono', monospace",
            padding: '2px 5px',
            cursor: 'pointer',
          }}
        >
          ◈ EEG
        </button>

        <button
          onClick={() => toggleWindowModal('gnnConfidence')}
          title="Toggle Cortical GNN Fusion Gate Window"
          style={{
            background: windowModals.gnnConfidence ? 'rgba(239, 68, 68, 0.15)' : 'transparent',
            color: windowModals.gnnConfidence ? '#ef4444' : '#71717a',
            border: `1px solid ${windowModals.gnnConfidence ? '#ef4444' : '#27272a'}`,
            borderRadius: 2,
            fontSize: '8.5px',
            fontFamily: "'JetBrains Mono', monospace",
            padding: '2px 5px',
            cursor: 'pointer',
          }}
        >
          ◈ GNN
        </button>

        <button
          onClick={() => setIsConsoleOpen(!isConsoleOpen)}
          title="Toggle Console Drawer"
          style={{
            background: isConsoleOpen ? '#27272a' : 'transparent',
            color: isConsoleOpen ? '#ffffff' : '#71717a',
            border: `1px solid ${isConsoleOpen ? '#3f3f46' : '#27272a'}`,
            borderRadius: 2,
            fontSize: '8.5px',
            fontFamily: "'JetBrains Mono', monospace",
            padding: '2px 5px',
            cursor: 'pointer',
          }}
        >
          ◈ Console
        </button>
      </div>

      {/* Reset Simulation Button */}
      <button
        onClick={resetSimulation}
        title="Reset entire simulation"
        style={{
          background: 'transparent',
          border: '1px solid #3f3f46',
          borderRadius: 2,
          color: '#ef4444',
          fontSize: '8.5px',
          fontFamily: "'JetBrains Mono', monospace",
          padding: '2px 6px',
          cursor: 'pointer',
          flexShrink: 0,
        }}
      >
        RESET
      </button>
    </div>
  );
};
