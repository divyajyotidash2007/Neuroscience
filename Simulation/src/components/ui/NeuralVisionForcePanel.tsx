// ============================================================
// Window D: FPP Eye-Gaze View & Neural Vision / Actuator Force Analyzer
// Minimalist Black, Crimson & White Scientific Interface
// Features:
// 1. Biomechanical Spatial Affordance Deduction (L-ARM vs R-ARM)
// 2. Beautiful Scientific Mathematical Equation Cards:
//    - Normal Grip Force: F_grip = (m * g * SF) / mu
//    - Tactile Receptor Pressure: P_tactile = F_grip / (2 * A_pad)
//    - Actuator Joint Torque: tau = (F_grip * p) / (2 * pi * eta)
// 3. Direct Trajectory Execution Trigger
// ============================================================

import React, { useState } from 'react';
import { useIntentiaStore } from '../../store/useIntentiaStore';
import {
  OBJECT_PHYSICS_DATABASE,
  deduceOptimalArmAndIntent,
} from '../../simulation/ActuatorPhysics';
import { gnnPipeline } from '../../simulation/GNNPipeline';
import { physioNetLoader } from '../../simulation/PhysioNetLoader';
import { eegGenerator } from '../../simulation/EEGSignalGenerator';
import { taskStateMachine } from '../../simulation/TaskStateMachine';
import type { ObjectClass, GraspStrategy } from '../../types';

export const NeuralVisionForcePanel: React.FC = () => {
  const selectedObjectId = useIntentiaStore((s: any) => s.selectedObjectId);
  const setSelectedObjectId = useIntentiaStore((s: any) => s.setSelectedObjectId);
  const setActiveArm = useIntentiaStore((s: any) => s.setActiveArm);
  const setCurrentIntent = useIntentiaStore((s: any) => s.setCurrentIntent);
  const setGNNGraph = useIntentiaStore((s: any) => s.setGNNGraph);
  const setVerificationGate = useIntentiaStore((s: any) => s.setVerificationGate);
  const setGazeState = useIntentiaStore((s: any) => s.setGazeState);
  const objectPhysics = useIntentiaStore((s: any) => s.objectPhysics);
  const setObjectPhysics = useIntentiaStore((s: any) => s.setObjectPhysics);
  const visionStage = useIntentiaStore((s: any) => s.visionStage);
  const setVisionStage = useIntentiaStore((s: any) => s.setVisionStage);
  const tactilePressureLive = useIntentiaStore((s: any) => s.tactilePressureLive);
  const cameraMode = useIntentiaStore((s: any) => s.cameraMode);
  const setCameraMode = useIntentiaStore((s: any) => s.setCameraMode);
  const setWorkflowStep = useIntentiaStore((s: any) => s.setWorkflowStep);
  const setWindowModal = useIntentiaStore((s: any) => s.setWindowModal);
  const addEvent = useIntentiaStore((s: any) => s.addEvent);

  const [activeTab, setActiveTab] = useState<'physics' | 'deduction' | 'network'>('physics');

  const currentId = selectedObjectId || 'pen_01';
  const currentPhys = objectPhysics || OBJECT_PHYSICS_DATABASE['pen_01'];
  const deduction = deduceOptimalArmAndIntent(currentId);

  const handleSelectObject = (id: string, objClass: ObjectClass) => {
    const ded = deduceOptimalArmAndIntent(id);
    setSelectedObjectId(id);
    setActiveArm(ded.deducedArm);
    setCurrentIntent({
      intent: ded.targetIntent,
      confidence: 0.95,
      timestamp: Date.now(),
      source: 'simulated',
    });

    eegGenerator.setIntent(ded.targetIntent);
    const gnnState = gnnPipeline.computeGraphState(ded.targetIntent, 1.0);
    setGNNGraph(gnnState);
    const gate = gnnPipeline.evaluateGate(0.92, gnnState.gnnConfidence, ded.targetIntent);
    setVerificationGate(gate);

    physioNetLoader.jumpToTrial(ded.trialCode);

    setGazeState({
      target: id === 'pen_01' ? 'pen' : id === 'bottle_01' ? 'bottle' : 'mug',
      confidence: 0.96,
      timestamp: Date.now(),
      source: 'simulated',
    });
    setObjectPhysics(OBJECT_PHYSICS_DATABASE[id]);
    setWorkflowStep(2);
    setVisionStage({
      cropReady: true,
      convReady: true,
      poseReady: true,
      forceReady: true,
      activeStage: 4,
    });

    addEvent({
      message: `[DEDUCTION] Selected ${id.toUpperCase()}: d_L=${ded.dLeft}m, d_R=${ded.dRight}m -> Brain deduces ${ded.deducedArm.toUpperCase()}-ARM. Planned intention: ${ded.targetIntent} (${ded.erdHemisphere} ERD).`,
      severity: 'info',
      category: 'task',
    });
  };

  const handleExecuteTrajectory = () => {
    const targetArm = deduction.deducedArm;
    const objId = currentId;
    const objClass: ObjectClass =
      objId === 'pen_01' ? 'pen' : objId === 'bottle_01' ? 'water_bottle' : 'mug';
    const strategy: GraspStrategy =
      objClass === 'pen'
        ? 'pen_shaft_grasp'
        : objClass === 'water_bottle'
        ? 'bottle_body_grasp'
        : 'mug_body_grasp';

    // Switch to Orbit view so user can watch robot pick up the object
    setCameraMode('orbit');
    setWorkflowStep(5);
    setWindowModal('visionPhysics', false);

    addEvent({
      message: `[EXECUTE] Authorized ${targetArm.toUpperCase()}-ARM executing physical pick-and-place for ${currentPhys.name}.`,
      severity: 'success',
      category: 'robot',
    });

    taskStateMachine.startTask(objClass, strategy, objId, targetArm);
  };

  return (
    <div className="panel vision-force-panel" style={{ display: 'flex', flexDirection: 'column', gap: 8, background: '#09090b', color: '#ffffff' }}>
      {/* Header */}
      <div className="panel-header" style={{ background: '#0e0e11', borderBottom: '1px solid #27272a', padding: '6px 10px' }}>
        <span className="panel-title" style={{ color: '#ffffff', display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#ef4444' }} />
          Window D: Neural Vision &amp; Actuator Force
        </span>
        <div style={{ display: 'flex', gap: 3 }}>
          {(['physics', 'deduction', 'network'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                background: activeTab === tab ? '#dc2626' : '#18181b',
                color: activeTab === tab ? '#ffffff' : '#a1a1aa',
                border: activeTab === tab ? '1px solid #ef4444' : '1px solid #27272a',
                borderRadius: 2,
                fontSize: '8px',
                fontFamily: "'JetBrains Mono', monospace",
                fontWeight: 600,
                padding: '2px 6px',
                cursor: 'pointer',
                textTransform: 'uppercase',
              }}
            >
              {tab === 'physics' ? 'Force Formula' : tab === 'deduction' ? 'Arm Deduction' : 'CNN Layers'}
            </button>
          ))}
        </div>
      </div>

      {/* Target Selector Pill Buttons */}
      <div
        style={{
          display: 'flex',
          gap: 4,
          background: '#0e0e11',
          padding: '4px',
          borderRadius: 3,
          border: '1px solid #27272a',
        }}
      >
        {[
          { id: 'pen_01', name: 'Pen (Left · 18g)', class: 'pen' as ObjectClass },
          { id: 'bottle_01', name: 'Flask (Right · 450g)', class: 'water_bottle' as ObjectClass },
          { id: 'mug_01', name: 'Mug (Center · 280g)', class: 'mug' as ObjectClass },
        ].map((item) => {
          const isSelected = currentId === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleSelectObject(item.id, item.class)}
              style={{
                flex: 1,
                background: isSelected ? '#dc2626' : '#18181b',
                color: isSelected ? '#ffffff' : '#a1a1aa',
                border: isSelected ? '1px solid #ef4444' : '1px solid #27272a',
                borderRadius: 2,
                fontSize: '9px',
                fontFamily: "'JetBrains Mono', monospace",
                fontWeight: isSelected ? 700 : 500,
                padding: '4px 2px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {item.name}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Force Physics & Scientific Formulas */}
      {activeTab === 'physics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {/* Formula Card 1: Normal Grip Force */}
          <div
            style={{
              background: '#0e0e11',
              border: '1px solid #27272a',
              borderRadius: 4,
              padding: '8px 10px',
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: '9px', color: '#ef4444', fontWeight: 700, letterSpacing: '0.5px' }}>
                1. NORMAL GRIP FORCE EQUATION (SLIP PREVENTION)
              </span>
              <span style={{ fontSize: '8px', color: '#a1a1aa' }}>COULOMB FRICTION MODEL</span>
            </div>

            {/* LaTeX Mathematical Formula Box */}
            <div
              style={{
                background: '#141417',
                border: '1px solid #27272a',
                borderRadius: 3,
                padding: '8px',
                textAlign: 'center',
                marginBottom: 6,
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff', letterSpacing: '1px' }}>
                F<sub>grip</sub> = <span style={{ textDecoration: 'underline' }}>m · g · SF</span> / &mu;
              </div>
              <div style={{ fontSize: '10px', color: '#a1a1aa', marginTop: 4 }}>
                = ({currentPhys.massKg} kg · 9.81 m/s² · {currentPhys.safetyFactor}) / {currentPhys.frictionCoeff} ={' '}
                <strong style={{ color: '#ef4444', fontSize: '13px' }}>{currentPhys.requiredGripForceN} N</strong>
              </div>
            </div>

            {/* Parameter Legend */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, fontSize: '8px', textAlign: 'center' }}>
              <div style={{ background: '#18181b', padding: '3px 2px', borderRadius: 2 }}>
                <div style={{ color: '#71717a' }}>MASS (m)</div>
                <div style={{ color: '#ffffff', fontWeight: 600 }}>{currentPhys.massKg} kg</div>
              </div>
              <div style={{ background: '#18181b', padding: '3px 2px', borderRadius: 2 }}>
                <div style={{ color: '#71717a' }}>GRAVITY (g)</div>
                <div style={{ color: '#ffffff', fontWeight: 600 }}>9.81 m/s²</div>
              </div>
              <div style={{ background: '#18181b', padding: '3px 2px', borderRadius: 2 }}>
                <div style={{ color: '#71717a' }}>SAFETY (SF)</div>
                <div style={{ color: '#ffffff', fontWeight: 600 }}>{currentPhys.safetyFactor}x</div>
              </div>
              <div style={{ background: '#18181b', padding: '3px 2px', borderRadius: 2 }}>
                <div style={{ color: '#71717a' }}>FRICTION (&mu;)</div>
                <div style={{ color: '#ffffff', fontWeight: 600 }}>{currentPhys.frictionCoeff}</div>
              </div>
            </div>
          </div>

          {/* Formula Card 2: Tactile Pressure & Joint Torque */}
          <div
            style={{
              background: '#0e0e11',
              border: '1px solid #27272a',
              borderRadius: 4,
              padding: '8px 10px',
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            <div style={{ fontSize: '9px', color: '#ffffff', fontWeight: 700, marginBottom: 6 }}>
              2. TACTILE SURFACE PRESSURE &amp; ACTUATOR STATICS
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 6 }}>
              {/* Pressure Card */}
              <div style={{ background: '#141417', border: '1px solid #27272a', borderRadius: 3, padding: '6px' }}>
                <div style={{ fontSize: '8px', color: '#a1a1aa', marginBottom: 2 }}>
                  P<sub>tactile</sub> = F<sub>grip</sub> / (2 · A<sub>pad</sub>)
                </div>
                <div style={{ fontSize: '11px', color: '#ef4444', fontWeight: 700 }}>
                  {currentPhys.tactilePressureKPa} kPa
                </div>
                <div style={{ fontSize: '7.5px', color: '#71717a', marginTop: 2 }}>
                  LIVE SENSOR: {tactilePressureLive > 0 ? `${tactilePressureLive} kPa [CONTACT]` : '0.0 kPa (Standby)'}
                </div>
              </div>

              {/* Torque Card */}
              <div style={{ background: '#141417', border: '1px solid #27272a', borderRadius: 3, padding: '6px' }}>
                <div style={{ fontSize: '8px', color: '#a1a1aa', marginBottom: 2 }}>
                  &tau;<sub>motor</sub> = (F<sub>grip</sub> · p) / (2&pi;&eta;)
                </div>
                <div style={{ fontSize: '11px', color: '#ffffff', fontWeight: 700 }}>
                  {currentPhys.actuatorTorqueNm} N·m
                </div>
                <div style={{ fontSize: '7.5px', color: '#71717a', marginTop: 2 }}>
                  APERTURE: {currentPhys.gripperApertureMm} mm
                </div>
              </div>
            </div>

            {/* Grasp Pose Badge */}
            <div
              style={{
                fontSize: '8.5px',
                background: '#18181b',
                border: '1px solid #27272a',
                padding: '4px 8px',
                borderRadius: 2,
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ color: '#a1a1aa' }}>GRASP STRATEGY:</span>
              <strong style={{ color: '#ffffff' }}>{currentPhys.graspPoseName}</strong>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Biomechanical Spatial Arm Deduction */}
      {activeTab === 'deduction' && (
        <div
          style={{
            background: '#0e0e11',
            border: '1px solid #27272a',
            borderRadius: 4,
            padding: '8px 10px',
            fontFamily: "'JetBrains Mono', monospace",
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '9px', color: '#ef4444', fontWeight: 700 }}>
              SPATIAL AFFORDANCE &amp; CORTICAL INTENTION DEDUCTION
            </span>
            <span style={{ fontSize: '8px', color: '#a1a1aa' }}>BIOMECHANICAL RULE</span>
          </div>

          {/* Metric Comparison Card */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <div
              style={{
                background: deduction.deducedArm === 'left' ? 'rgba(220, 38, 38, 0.15)' : '#141417',
                border: `1px solid ${deduction.deducedArm === 'left' ? '#ef4444' : '#27272a'}`,
                borderRadius: 3,
                padding: '6px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '8px', color: '#a1a1aa' }}>DISTANCE TO L-ARM</div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: deduction.deducedArm === 'left' ? '#ef4444' : '#ffffff' }}>
                {deduction.dLeft} m
              </div>
              <div style={{ fontSize: '7.5px', color: deduction.deducedArm === 'left' ? '#fca5a5' : '#71717a' }}>
                {deduction.deducedArm === 'left' ? '★ OPTIMAL REACH (CLOSER)' : 'SUB-OPTIMAL CROSS-BODY'}
              </div>
            </div>

            <div
              style={{
                background: deduction.deducedArm === 'right' ? 'rgba(220, 38, 38, 0.15)' : '#141417',
                border: `1px solid ${deduction.deducedArm === 'right' ? '#ef4444' : '#27272a'}`,
                borderRadius: 3,
                padding: '6px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '8px', color: '#a1a1aa' }}>DISTANCE TO R-ARM</div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: deduction.deducedArm === 'right' ? '#ef4444' : '#ffffff' }}>
                {deduction.dRight} m
              </div>
              <div style={{ fontSize: '7.5px', color: deduction.deducedArm === 'right' ? '#fca5a5' : '#71717a' }}>
                {deduction.deducedArm === 'right' ? '★ OPTIMAL REACH (CLOSER)' : 'SUB-OPTIMAL CROSS-BODY'}
              </div>
            </div>
          </div>

          {/* Neuro-Physiology Deduction Summary Box */}
          <div style={{ background: '#141417', border: '1px solid #27272a', borderRadius: 3, padding: '6px 8px', fontSize: '8.5px' }}>
            <div style={{ color: '#ef4444', fontWeight: 700, marginBottom: 2 }}>
              DEDUCED ARM: {deduction.deducedArm.toUpperCase()}-ARM &rarr; INTENTION: {deduction.targetIntent} ({deduction.trialCode})
            </div>
            <div style={{ color: '#a1a1aa', lineHeight: 1.4 }}>
              {deduction.rationale}
            </div>
            <div style={{ marginTop: 4, color: '#ffffff', fontSize: '8px' }}>
              <strong>Contralateral Scalp Activation:</strong> {deduction.erdHemisphere} desynchronization across{' '}
              <span style={{ color: '#ef4444' }}>{deduction.activeElectrodes.join(', ')}</span>.
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Animated CNN Layer Pipeline */}
      {activeTab === 'network' && (
        <div
          style={{
            background: '#0e0e11',
            border: '1px solid #27272a',
            borderRadius: 4,
            padding: '8px 10px',
            fontFamily: "'JetBrains Mono', monospace",
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            fontSize: '8.5px',
          }}
        >
          <div style={{ color: '#a1a1aa', textTransform: 'uppercase', marginBottom: 2 }}>
            Vision-to-Actuator Feedforward Pipeline:
          </div>

          {[
            { id: 'L1', title: 'FPP RGB-D Retinal Sensor', desc: `Target: ${currentPhys.name} at [${deduction.objectPosition.join(', ')}]`, ready: visionStage.cropReady },
            { id: 'L2', title: 'Conv2D Surface Geometry Extractor', desc: `Filter 64@3x3 · Ø=${currentPhys.diameterMm}mm, L=${currentPhys.lengthMm}mm`, ready: visionStage.convReady },
            { id: 'L3', title: 'Spatial Affordance & Reach Deductor', desc: `argmin(d_L, d_R) = ${deduction.deducedArm.toUpperCase()}-ARM (${Math.min(deduction.dLeft, deduction.dRight)}m)`, ready: visionStage.poseReady },
            { id: 'L4', title: 'Actuator Force & Torque Gate', desc: `F_grip=${currentPhys.requiredGripForceN}N · tau=${currentPhys.actuatorTorqueNm}N·m · Armed`, ready: visionStage.forceReady },
          ].map((layer) => (
            <div
              key={layer.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: layer.ready ? 'rgba(239, 68, 68, 0.08)' : '#141417',
                border: `1px solid ${layer.ready ? '#ef4444' : '#27272a'}`,
                padding: '4px 6px',
                borderRadius: 2,
              }}
            >
              <span style={{ color: '#ef4444', fontWeight: 700 }}>{layer.id}</span>
              <div style={{ flex: 1 }}>
                <div style={{ color: '#ffffff', fontWeight: 600 }}>{layer.title}</div>
                <div style={{ color: '#a1a1aa', fontSize: '7.5px' }}>{layer.desc}</div>
              </div>
              <span style={{ color: '#ffffff', fontSize: '8px', fontWeight: 700 }}>ONLINE</span>
            </div>
          ))}
        </div>
      )}

      {/* Action Buttons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 2 }}>
        {/* Primary Trajectory Execution Trigger */}
        <button
          onClick={handleExecuteTrajectory}
          style={{
            background: 'linear-gradient(90deg, #dc2626, #b91c1c)',
            color: '#ffffff',
            border: '1px solid #ef4444',
            borderRadius: 3,
            fontSize: '10.5px',
            fontFamily: "'JetBrains Mono', monospace",
            fontWeight: 800,
            padding: '8px 10px',
            cursor: 'pointer',
            boxShadow: '0 0 12px rgba(220, 38, 38, 0.4)',
            letterSpacing: '0.5px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <span>⚡</span>
          <span>EXECUTE TRAJECTORY WITH {deduction.deducedArm.toUpperCase()}-ARM (STEP 5)</span>
        </button>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
          <button
            onClick={() => {
              setWorkflowStep(3);
              setCameraMode('orbit');
              setWindowModal('visionPhysics', false);
              setWindowModal('physioNetTopomap', true);
            }}
            style={{
              background: '#141417',
              color: '#ffffff',
              border: '1px solid #27272a',
              borderRadius: 3,
              fontSize: '8.5px',
              fontFamily: "'JetBrains Mono', monospace",
              fontWeight: 600,
              padding: '5px',
              cursor: 'pointer',
            }}
          >
            &rarr; STEP 3: PHYSIONET EEG
          </button>
          <button
            onClick={() => setCameraMode(cameraMode === 'fpp' ? 'orbit' : 'fpp')}
            style={{
              background: '#141417',
              color: '#a1a1aa',
              border: '1px solid #27272a',
              borderRadius: 3,
              fontSize: '8.5px',
              fontFamily: "'JetBrains Mono', monospace",
              fontWeight: 600,
              padding: '5px',
              cursor: 'pointer',
            }}
          >
            {cameraMode === 'fpp' ? '👁 LAB ORBIT VIEW' : '👁 PATIENT FPP VIEW'}
          </button>
        </div>
      </div>
    </div>
  );
};
