// ============================================================
// Window A: 2D Topological Scalp Map (Topomap Panel)
// Authentic Scientific Thermal Scalp Topography with:
//  - True Thermal Colormap (-15 uV to +15 uV)
//  - Equipotential Contour Lines (Isoclines at 2.5 uV intervals)
//  - Anatomical Landmarks: Nose, Ears (LPA/RPA), Coronal/Sagittal Axes
//  - 10-20 Electrodes with Contralateral ERD highlight
//  - Minimalist Black, Crimson & White Interface
// ============================================================

import React, { useRef, useEffect } from 'react';
import { useIntentiaStore } from '../../store/useIntentiaStore';

// Authentic Scientific Thermal Colormap (-15 uV to +15 uV)
export function getThermalColor(v: number): [number, number, number] {
  const norm = Math.max(-15, Math.min(15, v));
  const u = (norm + 15) / 30; // 0 to 1

  let r = 0, g = 0, b = 0;
  if (u < 0.25) {
    // 0.0 - 0.25: Deep Navy to Blue/Cyan (ERD Desynchronization)
    const t = u / 0.25;
    r = Math.round(15 + t * 20);
    g = Math.round(25 + t * 155);
    b = Math.round(160 + t * 85);
  } else if (u < 0.5) {
    // 0.25 - 0.5: Cyan to Green/Yellow-Green (Neutral Baseline)
    const t = (u - 0.25) / 0.25;
    r = Math.round(35 + t * 155);
    g = Math.round(180 + t * 45);
    b = Math.round(245 - t * 215);
  } else if (u < 0.75) {
    // 0.5 - 0.75: Green/Yellow to Amber-Orange
    const t = (u - 0.5) / 0.25;
    r = Math.round(190 + t * 55);
    g = Math.round(225 - t * 115);
    b = Math.round(30 - t * 25);
  } else {
    // 0.75 - 1.0: Orange to Crimson / Deep Thermal Red (ERS)
    const t = (u - 0.75) / 0.25;
    r = Math.round(245 - t * 25);
    g = Math.round(110 - t * 95);
    b = Math.round(5 + t * 15);
  }
  return [r, g, b];
}

export const TopomapPanel: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const currentIntent = useIntentiaStore((s: any) => s.currentIntent);
  const gnnGraph = useIntentiaStore((s: any) => s.gnnGraph);
  const activeArm = useIntentiaStore((s: any) => s.activeArm);

  const activeIntent = currentIntent?.intent ?? 'IDLE';
  const isLeftHand = activeIntent === 'LEFT_HAND';
  const isRightHand = activeIntent === 'RIGHT_HAND';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = width * 0.40;

    ctx.clearRect(0, 0, width, height);

    // 1. Draw Nose Triangle at Top (+Y anterior)
    ctx.beginPath();
    ctx.moveTo(centerX - 10, centerY - radius + 3);
    ctx.lineTo(centerX, centerY - radius - 14);
    ctx.lineTo(centerX + 10, centerY - radius + 3);
    ctx.closePath();
    ctx.fillStyle = '#18181b';
    ctx.fill();
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 2. Draw Ears on Left & Right
    // Left Ear (LPA)
    ctx.beginPath();
    ctx.arc(centerX - radius - 3, centerY, 12, Math.PI * 0.5, Math.PI * 1.5, false);
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Right Ear (RPA)
    ctx.beginPath();
    ctx.arc(centerX + radius + 3, centerY, 12, Math.PI * 1.5, Math.PI * 0.5, false);
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 3. Compute continuous 2D scalp potential surface using IDW + Equipotential Contours
    const imgData = ctx.createImageData(width, height);
    const data = imgData.data;
    const nodes = gnnGraph.nodes;

    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        const dx = px - centerX;
        const dy = py - centerY;
        const distFromCenter = Math.sqrt(dx * dx + dy * dy);
        const idx = (py * width + px) * 4;

        if (distFromCenter <= radius) {
          const nx = dx / radius;
          const ny = -dy / radius; // anterior is up

          let totalWeight = 0;
          let totalVoltage = 0;

          for (const node of nodes) {
            const ndx = nx - node.x;
            const ndy = ny - node.y;
            const d2 = ndx * ndx + ndy * ndy;
            const w = 1 / (d2 + 0.08);
            totalWeight += w;
            totalVoltage += node.voltage * w;
          }

          const v = totalWeight > 0 ? totalVoltage / totalWeight : 0;
          let [r, g, b] = getThermalColor(v);

          // Equipotential contour isoclines every 2.5 uV
          const contourDist = Math.abs(v % 2.5);
          const isContour = contourDist < 0.22 || contourDist > 2.28;
          if (isContour) {
            r = Math.round(r * 0.45);
            g = Math.round(g * 0.45);
            b = Math.round(b * 0.45);
          }

          // Antialiased edge
          const edgeAlpha = distFromCenter > radius - 2
            ? Math.max(0, (radius - distFromCenter) / 2)
            : 1.0;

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

    // 4. Scalp Outline Circle
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 5. Coronal & Sagittal Reference Axes
    ctx.beginPath();
    ctx.moveTo(centerX, centerY - radius);
    ctx.lineTo(centerX, centerY + radius);
    ctx.moveTo(centerX - radius, centerY);
    ctx.lineTo(centerX + radius, centerY);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 0.8;
    ctx.setLineDash([2, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 6. Draw 10-20 Electrodes & Voltage Readings
    ctx.font = '8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const node of nodes) {
      const ex = centerX + node.x * radius;
      const ey = centerY - node.y * radius;

      const isContralateral =
        (isLeftHand && ['C4', 'FC4', 'CP4'].includes(node.id)) ||
        (isRightHand && ['C3', 'FC3', 'CP3'].includes(node.id));

      // Outer ring for contralateral active electrodes
      if (isContralateral) {
        ctx.beginPath();
        ctx.arc(ex, ey, 7, 0, Math.PI * 2);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // Electrode node dot
      ctx.beginPath();
      ctx.arc(ex, ey, isContralateral ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fillStyle = isContralateral ? '#ef4444' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Label for sensorimotor electrodes
      if (['C3', 'Cz', 'C4', 'FC3', 'FC4', 'CP3', 'CP4'].includes(node.id)) {
        ctx.fillStyle = isContralateral ? '#fca5a5' : '#ffffff';
        ctx.font = isContralateral ? 'bold 8px "JetBrains Mono"' : '7px "JetBrains Mono"';
        ctx.fillText(node.id, ex, ey - 9);
      }
    }
  }, [gnnGraph, isLeftHand, isRightHand]);

  // Read live sensorimotor electrode voltages
  const c3Node = gnnGraph.nodes.find((n: any) => n.id === 'C3');
  const c4Node = gnnGraph.nodes.find((n: any) => n.id === 'C4');
  const c3Volt = c3Node ? c3Node.voltage.toFixed(1) : '0.0';
  const c4Volt = c4Node ? c4Node.voltage.toFixed(1) : '0.0';

  return (
    <div className="panel topomap-panel" style={{ display: 'flex', flexDirection: 'column', gap: 6, background: '#09090b', color: '#ffffff' }}>
      <div className="panel-header" style={{ background: '#0e0e11', borderBottom: '1px solid #27272a', padding: '6px 10px' }}>
        <span className="panel-title" style={{ color: '#ffffff', display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#ef4444' }} />
          Window A: 2D Scalp Thermal Topomap
        </span>
        <span style={{ fontSize: '8px', color: '#a1a1aa', fontFamily: "'JetBrains Mono', monospace" }}>
          MNE 10-20 SYSTEM
        </span>
      </div>

      {/* Topomap Canvas Area */}
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '4px 0' }}>
        <canvas
          ref={canvasRef}
          width={210}
          height={210}
          style={{
            background: 'transparent',
            borderRadius: '50%',
            boxShadow: '0 0 20px rgba(0,0,0,0.6)',
          }}
        />
      </div>

      {/* Sensorimotor Channel Voltage Telemetry */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 6,
          background: '#0e0e11',
          padding: '6px 8px',
          borderRadius: 3,
          border: '1px solid #27272a',
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: '9px',
        }}
      >
        <div style={{ borderLeft: `3px solid ${isRightHand ? '#ef4444' : '#3f3f46'}`, paddingLeft: 6 }}>
          <div style={{ color: '#a1a1aa', fontSize: '8px' }}>C3 (Left Motor Cortex)</div>
          <div style={{ color: Number(c3Volt) < -5 ? '#38bdf8' : '#ffffff', fontWeight: 700, fontSize: '11px' }}>
            {c3Volt} &micro;V {Number(c3Volt) < -5 ? '▼ ERD' : ''}
          </div>
          <div style={{ fontSize: '7px', color: '#71717a' }}>{isRightHand ? 'Active (Right Arm Intention)' : 'Resting'}</div>
        </div>
        <div style={{ borderLeft: `3px solid ${isLeftHand ? '#ef4444' : '#3f3f46'}`, paddingLeft: 6 }}>
          <div style={{ color: '#a1a1aa', fontSize: '8px' }}>C4 (Right Motor Cortex)</div>
          <div style={{ color: Number(c4Volt) < -5 ? '#38bdf8' : '#ffffff', fontWeight: 700, fontSize: '11px' }}>
            {c4Volt} &micro;V {Number(c4Volt) < -5 ? '▼ ERD' : ''}
          </div>
          <div style={{ fontSize: '7px', color: '#71717a' }}>{isLeftHand ? 'Active (Left Arm Intention)' : 'Resting'}</div>
        </div>
      </div>

      {/* Calibrated Thermal Scale Bar (-15 uV to +15 uV) */}
      <div style={{ marginTop: 2 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '7.5px',
            fontFamily: "'JetBrains Mono', monospace",
            color: '#a1a1aa',
            marginBottom: 3,
          }}
        >
          <span>-15 &micro;V (Cold/ERD)</span>
          <span>-7.5</span>
          <span>0 (Base)</span>
          <span>+7.5</span>
          <span>+15 &micro;V (Hot/ERS)</span>
        </div>
        <div
          style={{
            height: 10,
            borderRadius: 2,
            background: 'linear-gradient(to right, #001f7a, #00b4d8, #52b788, #ffb703, #d90429)',
            border: '1px solid #3f3f46',
          }}
        />
      </div>

      <div style={{ fontSize: '7.5px', color: '#71717a', textAlign: 'center', fontStyle: 'italic' }}>
        {isLeftHand
          ? 'Contralateral ERD suppression at Right Sensorimotor Cluster (C4, FC4, CP4)'
          : isRightHand
          ? 'Contralateral ERD suppression at Left Sensorimotor Cluster (C3, FC3, CP3)'
          : `Resting baseline. Selected Arm: ${activeArm.toUpperCase()}-ARM.`}
      </div>
    </div>
  );
};
