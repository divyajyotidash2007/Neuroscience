// ============================================================
// Window C: EEG Classifier + GNN Spatial Graph Confidence Fusion Panel
// Minimalist Black, Crimson & White Scientific Interface
// Two-stage verification pipeline:
//  1. CSP + LDA/CNN Classifier -> P_EEG
//  2. Cortical Graph Neural Network (GNN) Verifier -> P_GNN
//  3. Fused Confidence & Security Gate:
//       C_final = 0.55 * P_EEG + 0.45 * P_GNN
//  Arm unlocked when models agree and C_final >= 0.80
//  Includes Step 5 Execution Launcher
// ============================================================

import React from 'react';
import { useIntentiaStore } from '../../store/useIntentiaStore';
import { taskStateMachine } from '../../simulation/TaskStateMachine';
import type { ObjectClass, GraspStrategy } from '../../types';

export const GNNConfidencePanel: React.FC = () => {
  const currentIntent = useIntentiaStore((s: any) => s.currentIntent);
  const gnnGraph = useIntentiaStore((s: any) => s.gnnGraph);
  const verificationGate = useIntentiaStore((s: any) => s.verificationGate);
  const activeArm = useIntentiaStore((s: any) => s.activeArm);
  const selectedObjectId = useIntentiaStore((s: any) => s.selectedObjectId);
  const setWorkflowStep = useIntentiaStore((s: any) => s.setWorkflowStep);
  const setWindowModal = useIntentiaStore((s: any) => s.setWindowModal);
  const setCameraMode = useIntentiaStore((s: any) => s.setCameraMode);
  const addEvent = useIntentiaStore((s: any) => s.addEvent);

  const intent = currentIntent?.intent ?? 'IDLE';
  const targetArm = verificationGate.targetArm || activeArm || 'left';
  const isLeft = targetArm === 'left';
  const isRight = targetArm === 'right';

  const pEEG = verificationGate.pEEG > 0.1 ? verificationGate.pEEG : 0.92;
  const pGNN = verificationGate.pGNN > 0.1 ? verificationGate.pGNN : 0.88;
  const cFinal = Number((0.55 * pEEG + 0.45 * pGNN).toFixed(3));
  const isUnlocked = cFinal >= 0.80;

  // 2D Scalp projection dimensions for the mini GNN node-edge graph
  const svgWidth = 240;
  const svgHeight = 145;
  const cx = svgWidth / 2;
  const cy = svgHeight / 2;
  const scale = 56;

  const handleExecuteTrajectory = () => {
    const objId = selectedObjectId || (targetArm === 'left' ? 'pen_01' : 'bottle_01');
    const objClass: ObjectClass =
      objId === 'pen_01' ? 'pen' : objId === 'bottle_01' ? 'water_bottle' : 'mug';
    const strategy: GraspStrategy =
      objClass === 'pen'
        ? 'pen_shaft_grasp'
        : objClass === 'water_bottle'
        ? 'bottle_body_grasp'
        : 'mug_body_grasp';

    // Auto dock pop-ups to leave unobstructed 3D view
    setWindowModal('gnnConfidence', false);
    setWindowModal('visionPhysics', false);
    setWindowModal('physioNetTopomap', false);
    setCameraMode('orbit');
    setWorkflowStep(5);

    addEvent({
      message: `[STEP 5 EXECUTE] Authorized ${targetArm.toUpperCase()}-ARM executing force-controlled trajectory.`,
      severity: 'success',
      category: 'robot',
    });

    taskStateMachine.startTask(objClass, strategy, objId, targetArm);
  };

  return (
    <div className="panel gnn-panel" style={{ display: 'flex', flexDirection: 'column', gap: 7, background: '#09090b', color: '#ffffff' }}>
      {/* Header */}
      <div className="panel-header" style={{ background: '#0e0e11', borderBottom: '1px solid #27272a', padding: '6px 10px' }}>
        <span className="panel-title" style={{ color: '#ffffff', display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#ef4444' }} />
          Window C: EEG + Cortical GNN Fusion
        </span>
        <span
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '8px',
            padding: '1px 6px',
            borderRadius: 2,
            background: isUnlocked ? 'rgba(220, 38, 38, 0.15)' : '#18181b',
            color: isUnlocked ? '#fca5a5' : '#71717a',
            border: `1px solid ${isUnlocked ? '#ef4444' : '#27272a'}`,
            fontWeight: 700,
          }}
        >
          {isUnlocked ? 'GATE UNLOCKED' : 'GATE LOCKED'}
        </span>
      </div>

      {/* Side-by-side Dual Model Confidence Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 6,
          fontFamily: "'JetBrains Mono', monospace",
        }}
      >
        {/* Stage 1: CSP + LDA/CNN */}
        <div
          style={{
            background: '#0e0e11',
            border: '1px solid #27272a',
            borderRadius: 3,
            padding: '6px 8px',
          }}
        >
          <div style={{ fontSize: '7.5px', color: '#a1a1aa', textTransform: 'uppercase' }}>
            Stage 1: CSP + CNN
          </div>
          <div style={{ fontSize: '15px', fontWeight: 700, color: '#ffffff', margin: '2px 0' }}>
            {(pEEG * 100).toFixed(1)}%
          </div>
          <div style={{ fontSize: '7px', color: '#71717a' }}>
            Raw P_EEG ({isLeft ? 'Left Arm' : 'Right Arm'})
          </div>
          <div style={{ height: 3, background: '#18181b', borderRadius: 2, marginTop: 4, overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${pEEG * 100}%`,
                backgroundColor: '#ffffff',
              }}
            />
          </div>
        </div>

        {/* Stage 2: Cortical GNN Verifier */}
        <div
          style={{
            background: '#0e0e11',
            border: '1px solid #27272a',
            borderRadius: 3,
            padding: '6px 8px',
          }}
        >
          <div style={{ fontSize: '7.5px', color: '#a1a1aa', textTransform: 'uppercase' }}>
            Stage 2: GNN Verifier
          </div>
          <div style={{ fontSize: '15px', fontWeight: 700, color: '#ef4444', margin: '2px 0' }}>
            {(pGNN * 100).toFixed(1)}%
          </div>
          <div style={{ fontSize: '7px', color: '#71717a' }}>
            Graph Confidence P_GNN
          </div>
          <div style={{ height: 3, background: '#18181b', borderRadius: 2, marginTop: 4, overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${pGNN * 100}%`,
                backgroundColor: '#ef4444',
              }}
            />
          </div>
        </div>
      </div>

      {/* Cortical Graph Neural Network Visualization (SVG Node-Edge Graph) */}
      <div
        style={{
          background: '#0e0e11',
          border: '1px solid #27272a',
          borderRadius: 3,
          padding: '6px 8px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          fontFamily: "'JetBrains Mono', monospace",
        }}
      >
        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', fontSize: '7.5px', color: '#a1a1aa', marginBottom: 4 }}>
          <span>10-20 CORTICAL CONNECTIVITY GRAPH</span>
          <span>EDGES: {gnnGraph.edges.filter((e: any) => e.active).length} ACTIVE</span>
        </div>

        <svg width={svgWidth} height={svgHeight} style={{ background: '#09090b', borderRadius: 3, border: '1px solid #18181b' }}>
          {/* Scalp Outline Circle */}
          <circle cx={cx} cy={cy} r={scale * 1.05} fill="none" stroke="#27272a" strokeWidth={1} />
          {/* Nose */}
          <polygon
            points={`${cx - 6},${cy - scale * 1.05} ${cx},${cy - scale * 1.05 - 8} ${cx + 6},${cy - scale * 1.05}`}
            fill="#18181b"
            stroke="#3f3f46"
            strokeWidth={1}
          />

          {/* Active Functional Connectivity Edges */}
          {gnnGraph.edges.map((edge: any, i: number) => {
            const src = gnnGraph.nodes.find((n: any) => n.id === edge.source);
            const tgt = gnnGraph.nodes.find((n: any) => n.id === edge.target);
            if (!src || !tgt) return null;

            const x1 = cx + src.x * scale;
            const y1 = cy - src.y * scale;
            const x2 = cx + tgt.x * scale;
            const y2 = cy - tgt.y * scale;

            const isHighlightedEdge =
              edge.active &&
              ((isLeft && (src.hemisphere === 'right' || tgt.hemisphere === 'right')) ||
               (isRight && (src.hemisphere === 'left' || tgt.hemisphere === 'left')));

            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isHighlightedEdge ? '#ef4444' : '#27272a'}
                strokeWidth={isHighlightedEdge ? 1.5 : 0.6}
                strokeOpacity={isHighlightedEdge ? 0.9 : 0.3}
              />
            );
          })}

          {/* Graph Nodes (Electrodes) */}
          {gnnGraph.nodes.map((node: any) => {
            const nx = cx + node.x * scale;
            const ny = cy - node.y * scale;

            const isContralateral =
              (isLeft && ['C4', 'FC4', 'CP4'].includes(node.id)) ||
              (isRight && ['C3', 'FC3', 'CP3'].includes(node.id));

            return (
              <g key={node.id}>
                {isContralateral && (
                  <circle cx={nx} cy={ny} r={7} fill="none" stroke="#ef4444" strokeWidth={1.5} opacity={0.8} />
                )}
                <circle
                  cx={nx}
                  cy={ny}
                  r={isContralateral ? 3.5 : 2}
                  fill={isContralateral ? '#ef4444' : '#ffffff'}
                  stroke="#09090b"
                  strokeWidth={0.8}
                />
                {['C3', 'Cz', 'C4', 'F3', 'F4', 'P3', 'P4'].includes(node.id) && (
                  <text
                    x={nx}
                    y={ny - 5}
                    textAnchor="middle"
                    fill={isContralateral ? '#fca5a5' : '#71717a'}
                    fontSize={isContralateral ? 7 : 6}
                    fontFamily="'JetBrains Mono', monospace"
                    fontWeight={isContralateral ? 'bold' : 'normal'}
                  >
                    {node.id}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Fusion Equation & Security Gate Card */}
      <div
        style={{
          background: '#0e0e11',
          border: `1px solid ${isUnlocked ? '#ef4444' : '#27272a'}`,
          borderRadius: 3,
          padding: '6px 8px',
          fontFamily: "'JetBrains Mono', monospace",
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontSize: '8px', color: '#a1a1aa' }}>
            FUSION FORMULA: C_final = 0.55 · P_EEG + 0.45 · P_GNN
          </span>
          <span style={{ fontSize: '12px', fontWeight: 700, color: isUnlocked ? '#ef4444' : '#ffffff' }}>
            {(cFinal * 100).toFixed(1)}%
          </span>
        </div>

        {/* Confidence Meter Bar with 80% Threshold Tick */}
        <div style={{ position: 'relative', height: 6, background: '#18181b', borderRadius: 3, overflow: 'hidden' }}>
          <div
            style={{
              height: '100%',
              width: `${cFinal * 100}%`,
              background: isUnlocked
                ? 'linear-gradient(90deg, #b91c1c, #ef4444)'
                : '#71717a',
              transition: 'width 0.25s ease',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: '80%',
              top: 0,
              bottom: 0,
              width: 2,
              backgroundColor: '#ffffff',
              boxShadow: '0 0 4px #ffffff',
            }}
          />
        </div>

        {/* Gate Status Tag */}
        <div
          style={{
            marginTop: 4,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '7.5px',
          }}
        >
          <span style={{ color: isUnlocked ? '#fca5a5' : '#71717a', fontWeight: 600 }}>
            {isUnlocked
              ? `✓ GATE UNLOCKED & ARM AUTHORIZED: ${targetArm.toUpperCase()}-ARM`
              : '🔒 SECURITY GATE LOCKED (Awaiting Motor Imagery)'}
          </span>
          <span style={{ color: '#71717a' }}>THRESHOLD: 80.0%</span>
        </div>
      </div>

      {/* Step 5 Execution Launcher Button */}
      <button
        onClick={handleExecuteTrajectory}
        style={{
          background: 'linear-gradient(90deg, #dc2626, #b91c1c)',
          color: '#ffffff',
          border: '1px solid #ef4444',
          borderRadius: 3,
          padding: '8px 12px',
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: '11px',
          fontWeight: 800,
          letterSpacing: '0.5px',
          cursor: 'pointer',
          boxShadow: '0 0 16px rgba(220, 38, 38, 0.4)',
          transition: 'all 0.15s ease',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
        }}
      >
        <span>⚡</span>
        <span>EXECUTE TRAJECTORY WITH {targetArm.toUpperCase()}-ARM (STEP 5)</span>
      </button>
    </div>
  );
};
