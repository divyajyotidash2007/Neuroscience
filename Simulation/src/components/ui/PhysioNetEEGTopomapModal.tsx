// ============================================================
// PhysioNetEEGTopomapModal.tsx — Pop-Up 2
// PhysioNet Annotated EEG Stream & 2D Scientific Thermal Topomap
// Minimalist Black, Crimson & White Interface
// Features:
//  - True Thermal Colormap (-15 uV to +15 uV) with Equipotential Contours
//  - PhysioNet dataset switcher (R05, R08, R12)
//  - Interactive timeline with real PhysioNet T0, T1, T2 annotation blocks
//  - Live multi-channel EEG waveforms (C3, Cz, C4, FC3, FC4, CP3, CP4, O1, O2)
//  - Contralateral ERD voltage shift monitors
//  - Direct Step 5 Robotic Trajectory Execution Trigger
// ============================================================

import React, { useEffect, useRef, useState } from 'react';
import { useIntentiaStore } from '../../store/useIntentiaStore';
import { physioNetLoader, type PhysioNetDataset } from '../../simulation/PhysioNetLoader';
import { gnnPipeline } from '../../simulation/GNNPipeline';
import { taskStateMachine } from '../../simulation/TaskStateMachine';
import { getThermalColor } from './TopomapPanel';
import type { PhysioNetRunId, ObjectClass, GraspStrategy } from '../../types';

export const PhysioNetEEGTopomapModal: React.FC = () => {
  const selectedDataset = useIntentiaStore((s: any) => s.selectedDataset);
  const setSelectedDataset = useIntentiaStore((s: any) => s.setSelectedDataset);
  const activePhysioNetAnnotation = useIntentiaStore((s: any) => s.activePhysioNetAnnotation);
  const setActivePhysioNetAnnotation = useIntentiaStore((s: any) => s.setActivePhysioNetAnnotation);
  const physioNetPlaybackTime = useIntentiaStore((s: any) => s.physioNetPlaybackTime);
  const setPhysioNetPlaybackTime = useIntentiaStore((s: any) => s.setPhysioNetPlaybackTime);
  const isPhysioNetPlaying = useIntentiaStore((s: any) => s.isPhysioNetPlaying);
  const setIsPhysioNetPlaying = useIntentiaStore((s: any) => s.setIsPhysioNetPlaying);

  const eegData = useIntentiaStore((s: any) => s.eegData);
  const updateEEGData = useIntentiaStore((s: any) => s.updateEEGData);
  const epochBufferProgress = useIntentiaStore((s: any) => s.epochBufferProgress);
  const setEpochBufferProgress = useIntentiaStore((s: any) => s.setEpochBufferProgress);
  const setGNNGraph = useIntentiaStore((s: any) => s.setGNNGraph);
  const setVerificationGate = useIntentiaStore((s: any) => s.setVerificationGate);
  const setCurrentIntent = useIntentiaStore((s: any) => s.setCurrentIntent);
  const setWorkflowStep = useIntentiaStore((s: any) => s.setWorkflowStep);
  const setWindowModal = useIntentiaStore((s: any) => s.setWindowModal);
  const setCameraMode = useIntentiaStore((s: any) => s.setCameraMode);
  const addEvent = useIntentiaStore((s: any) => s.addEvent);
  const activeArm = useIntentiaStore((s: any) => s.activeArm);
  const selectedObjectId = useIntentiaStore((s: any) => s.selectedObjectId);

  const [datasetMeta, setDatasetMeta] = useState<PhysioNetDataset | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Load dataset when selectedDataset changes
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    physioNetLoader.loadRun(selectedDataset).then((data) => {
      if (!mounted) return;
      setDatasetMeta(data);
      setLoading(false);
      physioNetLoader.play();
      setIsPhysioNetPlaying(true);
      addEvent({
        message: `Loaded PhysioNet ${selectedDataset}: ${data.annotations.length} trials (Subject ${data.subject}).`,
        severity: 'info',
        category: 'physionet',
      });
    });
    return () => {
      mounted = false;
    };
  }, [selectedDataset]);

  // Update loop for playback and ERD topomap
  useEffect(() => {
    let lastTime = performance.now();
    let animId: number;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const state = physioNetLoader.update(dt);
      if (state) {
        setPhysioNetPlaybackTime(state.currentTime);
        setActivePhysioNetAnnotation(state.activeAnnotation);

        // Stream channel waveforms into global store
        for (const [ch, vals] of Object.entries(state.windowSignals)) {
          updateEEGData(ch, vals);
        }

        // Determine current intent from annotation
        const desc = state.activeAnnotation?.description ?? 'T0';
        const intent = desc === 'T1' ? 'LEFT_HAND' : desc === 'T2' ? 'RIGHT_HAND' : 'IDLE';

        // Update GNN graph with contralateral ERD
        const gnn = gnnPipeline.computeGraphState(intent, 1.0);
        setGNNGraph(gnn);

        // Epoch progress cycling (simulating 500ms buffers)
        const progress = Math.min(100, Math.floor(((state.currentTime % 0.5) / 0.5) * 100));
        setEpochBufferProgress(progress);

        if (desc === 'T1' || desc === 'T2') {
          setCurrentIntent({
            intent,
            confidence: 0.94,
            timestamp: Date.now(),
            source: 'recorded',
          });
        }
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, []);

  // 2D Scalp Thermal Topomap rendering on canvas with equipotential contour isoclines
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = width * 0.38;

    ctx.clearRect(0, 0, width, height);

    // 1. Nose Triangle at Top
    ctx.beginPath();
    ctx.moveTo(centerX - 9, centerY - radius + 3);
    ctx.lineTo(centerX, centerY - radius - 12);
    ctx.lineTo(centerX + 9, centerY - radius + 3);
    ctx.closePath();
    ctx.fillStyle = '#18181b';
    ctx.fill();
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 2. Ears
    ctx.beginPath();
    ctx.arc(centerX - radius - 3, centerY, 12, Math.PI * 0.5, Math.PI * 1.5, false);
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(centerX + radius + 3, centerY, 12, Math.PI * 1.5, Math.PI * 0.5, false);
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 3. IDW Continuous Voltage Interpolation with Thermal Heatmap + Isoclines
    const desc = activePhysioNetAnnotation?.description ?? 'T0';
    const isLeftERD = desc === 'T1';
    const isRightERD = desc === 'T2';

    const gnn = gnnPipeline.computeGraphState(
      isLeftERD ? 'LEFT_HAND' : isRightERD ? 'RIGHT_HAND' : 'IDLE',
      1.0
    );
    const nodes = gnn.nodes;

    const imgData = ctx.createImageData(width, height);
    const data = imgData.data;

    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        const dx = px - centerX;
        const dy = py - centerY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const idx = (py * width + px) * 4;

        if (dist <= radius) {
          const nx = dx / radius;
          const ny = -dy / radius;

          let totalW = 0;
          let totalV = 0;
          for (const node of nodes) {
            const ndx = nx - node.x;
            const ndy = ny - node.y;
            const d2 = ndx * ndx + ndy * ndy;
            const w = 1 / (d2 + 0.08);
            totalW += w;
            totalV += node.voltage * w;
          }

          const v = totalW > 0 ? totalV / totalW : 0;
          let [r, g, b] = getThermalColor(v);

          // Equipotential contour isoclines at 2.5 uV intervals
          const contourDist = Math.abs(v % 2.5);
          const isContour = contourDist < 0.22 || contourDist > 2.28;
          if (isContour) {
            r = Math.round(r * 0.45);
            g = Math.round(g * 0.45);
            b = Math.round(b * 0.45);
          }

          const edgeAlpha = dist > radius - 2 ? Math.max(0, (radius - dist) / 2) : 1.0;

          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = Math.round(245 * edgeAlpha);
        } else {
          data[idx + 3] = 0;
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);

    // 4. Perimeter
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 5. Electrodes
    ctx.font = '8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const node of nodes) {
      const ex = centerX + node.x * radius;
      const ey = centerY - node.y * radius;

      const isContralateral =
        (isLeftERD && ['C4', 'FC4', 'CP4'].includes(node.id)) ||
        (isRightERD && ['C3', 'FC3', 'CP3'].includes(node.id));

      if (isContralateral) {
        ctx.beginPath();
        ctx.arc(ex, ey, 7, 0, Math.PI * 2);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(ex, ey, isContralateral ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fillStyle = isContralateral ? '#ef4444' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = isContralateral ? '#fca5a5' : '#ffffff';
      ctx.fillText(node.label, ex, ey - 7);
    }
  }, [activePhysioNetAnnotation]);

  const handleJumpToAnnotation = (index: number) => {
    const annot = physioNetLoader.jumpToAnnotation(index);
    if (annot) {
      setActivePhysioNetAnnotation(annot);
      addEvent({
        message: `Jumped to trial #${index + 1}: ${annot.description} (${annot.label}) at ${annot.onset}s`,
        severity: 'info',
        category: 'physionet',
      });
    }
  };

  const handleProceedToGNN = () => {
    const desc = activePhysioNetAnnotation?.description ?? 'T1';
    const intent = desc === 'T2' ? 'RIGHT_HAND' : 'LEFT_HAND';
    const gate = gnnPipeline.evaluateGate(0.92, 0.88, intent);

    setVerificationGate(gate);
    setWorkflowStep(4);
    setWindowModal('physioNetTopomap', false);
    setWindowModal('gnnConfidence', true);

    addEvent({
      message: `PhysioNet Trial confirmed (${intent}). Advancing to Step 4 (Cortical GNN Fusion Gate).`,
      severity: 'success',
      category: 'gnn',
    });
  };

  const handleDirectExecute = () => {
    const targetArm = activeArm || 'left';
    const objId = selectedObjectId || (targetArm === 'left' ? 'pen_01' : 'bottle_01');
    const objClass: ObjectClass =
      objId === 'pen_01' ? 'pen' : objId === 'bottle_01' ? 'water_bottle' : 'mug';
    const strategy: GraspStrategy =
      objClass === 'pen'
        ? 'pen_shaft_grasp'
        : objClass === 'water_bottle'
        ? 'bottle_body_grasp'
        : 'mug_body_grasp';

    setCameraMode('orbit');
    setWorkflowStep(5);
    setWindowModal('physioNetTopomap', false);

    addEvent({
      message: `[EXECUTE] Direct execution triggered from Step 3: ${targetArm.toUpperCase()}-ARM grasping ${objClass}.`,
      severity: 'success',
      category: 'robot',
    });

    taskStateMachine.startTask(objClass, strategy, objId, targetArm);
  };

  const annotations = datasetMeta?.annotations || [];
  const duration = datasetMeta?.durationSeconds || 120;
  const progressPercent = Math.min(100, (physioNetPlaybackTime / duration) * 100);

  const desc = activePhysioNetAnnotation?.description ?? 'T0';
  const isT1 = desc === 'T1';
  const isT2 = desc === 'T2';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, background: '#09090b', color: '#ffffff' }}>
      {/* Top Controls: Dataset Selector & Play/Pause */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#0e0e11',
          padding: '6px 10px',
          borderRadius: 4,
          border: '1px solid #27272a',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: '9px', color: '#a1a1aa', fontFamily: "'JetBrains Mono', monospace" }}>
            DATASET:
          </span>
          {(['R05', 'R08', 'R12'] as PhysioNetRunId[]).map((run) => (
            <button
              key={run}
              onClick={() => setSelectedDataset(run)}
              style={{
                background: selectedDataset === run ? '#dc2626' : '#18181b',
                color: selectedDataset === run ? '#ffffff' : '#a1a1aa',
                border: selectedDataset === run ? '1px solid #ef4444' : '1px solid #27272a',
                borderRadius: 3,
                fontSize: '9px',
                fontFamily: "'JetBrains Mono', monospace",
                fontWeight: 600,
                padding: '2px 7px',
                cursor: 'pointer',
              }}
            >
              {run}
            </button>
          ))}
          {loading && <span style={{ fontSize: '8px', color: '#ef4444' }}>Loading EDF...</span>}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            onClick={() => {
              if (isPhysioNetPlaying) {
                physioNetLoader.pause();
                setIsPhysioNetPlaying(false);
              } else {
                physioNetLoader.play();
                setIsPhysioNetPlaying(true);
              }
            }}
            style={{
              background: '#18181b',
              color: '#ffffff',
              border: '1px solid #27272a',
              borderRadius: 3,
              fontSize: '9px',
              fontFamily: "'JetBrains Mono', monospace",
              padding: '2px 8px',
              cursor: 'pointer',
            }}
          >
            {isPhysioNetPlaying ? '⏸ PAUSE' : '▶ PLAY'}
          </button>
          <span style={{ fontSize: '9px', fontFamily: "'JetBrains Mono', monospace", color: '#a1a1aa' }}>
            {physioNetPlaybackTime.toFixed(1)}s / {duration}s
          </span>
        </div>
      </div>

      {/* Timeline Scrubber */}
      <div
        style={{
          background: '#0e0e11',
          border: '1px solid #27272a',
          borderRadius: 4,
          padding: 8,
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '8px', fontFamily: "'JetBrains Mono', monospace" }}>
          <span style={{ color: '#a1a1aa' }}>PHYSIONET MOTOR IMAGERY TRIAL SEQUENCE</span>
          <span style={{ color: isT1 ? '#ffffff' : isT2 ? '#ef4444' : '#71717a', fontWeight: 700 }}>
            CURRENT: {desc} ({isT1 ? 'LEFT FIST IMAGERY' : isT2 ? 'RIGHT FIST IMAGERY' : 'REST BASELINE'})
          </span>
        </div>

        {/* Timeline block track */}
        <div
          style={{
            position: 'relative',
            height: 24,
            background: '#141417',
            borderRadius: 3,
            overflow: 'hidden',
            display: 'flex',
            cursor: 'pointer',
          }}
        >
          {annotations.map((annot, i) => {
            const widthPct = (annot.duration / duration) * 100;
            const isCurrent =
              physioNetPlaybackTime >= annot.onset &&
              physioNetPlaybackTime < annot.onset + annot.duration;

            let bgColor = '#18181b';
            let textColor = '#71717a';
            if (annot.description === 'T1') {
              bgColor = isCurrent ? '#3f3f46' : 'rgba(255, 255, 255, 0.12)';
              textColor = '#ffffff';
            } else if (annot.description === 'T2') {
              bgColor = isCurrent ? '#dc2626' : 'rgba(220, 38, 38, 0.35)';
              textColor = '#fca5a5';
            } else if (annot.description === 'T0') {
              bgColor = isCurrent ? '#27272a' : 'rgba(39, 39, 42, 0.5)';
              textColor = '#71717a';
            }

            return (
              <div
                key={i}
                onClick={() => handleJumpToAnnotation(i)}
                title={`Trial #${i + 1}: ${annot.description} (${annot.label}) [${annot.onset}s - ${(annot.onset + annot.duration).toFixed(1)}s]`}
                style={{
                  width: `${widthPct}%`,
                  height: '100%',
                  background: bgColor,
                  borderRight: '1px solid #09090b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '8px',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontWeight: 700,
                  color: textColor,
                  transition: 'background 0.15s ease',
                  userSelect: 'none',
                }}
              >
                {annot.description}
              </div>
            );
          })}

          {/* Scrubber needle */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${progressPercent}%`,
              width: 2,
              background: '#ef4444',
              boxShadow: '0 0 6px #ef4444',
              pointerEvents: 'none',
              zIndex: 5,
            }}
          />
        </div>
      </div>

      {/* Main Split: Left = 2D Scalp Topomap, Right = Multi-Channel Waveforms */}
      <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 10 }}>
        {/* Left: 2D Thermal Topomap */}
        <div
          style={{
            background: '#0e0e11',
            border: '1px solid #27272a',
            borderRadius: 4,
            padding: 8,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              fontSize: '9px',
              fontFamily: "'JetBrains Mono', monospace",
              color: '#ffffff',
              fontWeight: 700,
              marginBottom: 4,
              textAlign: 'center',
            }}
          >
            THERMAL SCALP ERD MAP
          </div>

          <canvas ref={canvasRef} width={180} height={180} style={{ borderRadius: '50%' }} />

          {/* Voltage Readouts */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              width: '100%',
              marginTop: 6,
              fontSize: '8px',
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            <div style={{ color: isT2 ? '#ef4444' : '#a1a1aa' }}>
              C3 (L): <strong>{isT2 ? '-13.8 µV (ERD)' : '-1.2 µV'}</strong>
            </div>
            <div style={{ color: isT1 ? '#ffffff' : '#a1a1aa' }}>
              C4 (R): <strong>{isT1 ? '-13.4 µV (ERD)' : '-0.9 µV'}</strong>
            </div>
          </div>

          {/* Thermal Scale Bar */}
          <div style={{ width: '100%', marginTop: 6 }}>
            <div
              style={{
                height: 7,
                borderRadius: 2,
                background: 'linear-gradient(to right, #001f7a, #00b4d8, #52b788, #ffb703, #d90429)',
                border: '1px solid #3f3f46',
              }}
            />
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '7px',
                color: '#a1a1aa',
                marginTop: 2,
                fontFamily: "'JetBrains Mono', monospace",
              }}
            >
              <span>-15 µV (Cold/ERD)</span>
              <span>0 µV</span>
              <span>+15 µV (Hot/ERS)</span>
            </div>
          </div>
        </div>

        {/* Right: Waveforms & Epoch Buffer Status */}
        <div
          style={{
            background: '#0e0e11',
            border: '1px solid #27272a',
            borderRadius: 4,
            padding: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          {/* Epoch Buffer Bar */}
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a1a1aa', marginBottom: 2 }}>
              <span>Sampling 500ms Epoch → 8-30Hz Bandpass → CSP Filtering</span>
              <span style={{ color: '#ef4444', fontWeight: 700 }}>{epochBufferProgress}%</span>
            </div>
            <div style={{ height: 4, background: '#18181b', borderRadius: 2, overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${epochBufferProgress}%`,
                  background: 'linear-gradient(90deg, #dc2626, #ef4444, #ffffff)',
                }}
              />
            </div>
          </div>

          {/* Channels List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 180, overflowY: 'auto' }}>
            {['C3', 'Cz', 'C4', 'FC3', 'FC4', 'CP3', 'CP4', 'O1', 'O2'].map((ch) => {
              const chData = eegData[ch] || [];
              const isERD = (isT1 && ['C4', 'FC4', 'CP4'].includes(ch)) || (isT2 && ['C3', 'FC3', 'CP3'].includes(ch));
              const strokeColor = isERD ? '#ef4444' : '#71717a';

              // Draw sparkline path
              const slice = chData.slice(-64);
              const points: string[] = [];
              for (let i = 0; i < slice.length; i++) {
                const x = (i / Math.max(1, slice.length - 1)) * 140;
                const y = 8 + (slice[i] / 40) * 6;
                points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
              }

              return (
                <div
                  key={ch}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: isERD ? 'rgba(220, 38, 38, 0.1)' : '#141417',
                    padding: '2px 6px',
                    borderRadius: 2,
                    borderLeft: `2px solid ${strokeColor}`,
                  }}
                >
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '9px', fontWeight: 700, color: strokeColor, width: 36 }}>
                    {ch}
                  </div>

                  <svg width={140} height={16}>
                    <line x1={0} y1={8} x2={140} y2={8} stroke="#27272a" strokeWidth={1} strokeDasharray="2,2" />
                    <path d={points.join(' ')} fill="none" stroke={strokeColor} strokeWidth={isERD ? 1.4 : 1.0} />
                  </svg>

                  <div style={{ fontSize: '8px', fontFamily: "'JetBrains Mono', monospace", color: isERD ? '#ef4444' : '#71717a' }}>
                    {isERD ? 'ERD ▼' : 'BASE'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Action Footer Buttons */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 6 }}>
        <button
          onClick={handleDirectExecute}
          style={{
            background: 'linear-gradient(90deg, #dc2626, #b91c1c)',
            color: '#ffffff',
            border: '1px solid #ef4444',
            borderRadius: 4,
            padding: '8px 12px',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '10.5px',
            fontWeight: 800,
            letterSpacing: '0.5px',
            cursor: 'pointer',
            boxShadow: '0 0 12px rgba(220, 38, 38, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <span>⚡</span>
          <span>EXECUTE TRAJECTORY WITH {activeArm.toUpperCase()}-ARM (STEP 5)</span>
        </button>

        <button
          onClick={handleProceedToGNN}
          style={{
            background: '#18181b',
            color: '#ffffff',
            border: '1px solid #27272a',
            borderRadius: 4,
            padding: '8px 12px',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '10.5px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          VERIFY IN GNN GATE (STEP 4) &rarr;
        </button>
      </div>
    </div>
  );
};
