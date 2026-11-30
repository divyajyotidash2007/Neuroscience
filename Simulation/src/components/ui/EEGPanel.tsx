// ============================================================
// EEG Panel — Real-time waveform visualization
// Crimson/white/black color scheme
// ============================================================

import React, { useMemo } from 'react';
import { useIntentiaStore } from '../../store/useIntentiaStore';
import { EEG_CHANNELS } from '../../types';

// Muted channel colors — no neon
const CHANNEL_COLORS: Record<string, string> = {
  C3: '#c62828',
  Cz: '#d32f2f',
  C4: '#e53935',
  F3: '#7b1fa2',
  F4: '#8e24aa',
  P3: '#43a047',
  P4: '#66bb6a',
  O1: '#ef6c00',
  O2: '#f57c00',
};

const MiniWaveform: React.FC<{
  data: number[];
  color: string;
  channel: string;
  width: number;
  height: number;
}> = ({ data, color, channel, width, height }) => {
  const path = useMemo(() => {
    if (!data || data.length === 0) return '';
    const step = Math.max(1, Math.floor(data.length / 200));
    const points: string[] = [];
    let min = Infinity, max = -Infinity;

    for (let i = 0; i < data.length; i += step) {
      if (data[i] < min) min = data[i];
      if (data[i] > max) max = data[i];
    }

    const range = Math.max(max - min, 1);
    const padding = 2;

    for (let i = 0; i < data.length; i += step) {
      const x = (i / data.length) * width;
      const y = padding + ((data[i] - min) / range) * (height - padding * 2);
      points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }

    return points.join(' ');
  }, [data, width, height]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
      <span style={{
        color,
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: '9px',
        width: '22px',
        textAlign: 'right',
        flexShrink: 0,
      }}>
        {channel}
      </span>
      <svg width={width} height={height} style={{ flexShrink: 0 }}>
        <path d={path} fill="none" stroke={color} strokeWidth="1" opacity="0.8" />
      </svg>
    </div>
  );
};

export const EEGPanel: React.FC = () => {
  const eegData = useIntentiaStore((s: any) => s.eegData);
  const signalQuality = useIntentiaStore((s: any) => s.eegSignalQuality);
  const sampleRate = useIntentiaStore((s: any) => s.eegSampleRate);
  const inputMode = useIntentiaStore((s: any) => s.inputMode);
  const isRunning = useIntentiaStore((s: any) => s.isRunning);

  return (
    <div className="panel eeg-panel">
      <div className="panel-header">
        <span className="panel-title">
          <span className="dot green" />
          EEG Signals
        </span>
        <span className="panel-badge">{inputMode === 'simulation' ? 'SIMULATED' : inputMode.toUpperCase()}</span>
      </div>

      <div className="eeg-meta">
        <span>Fs: {sampleRate} Hz</span>
        <span>SQ: <span style={{ color: signalQuality > 70 ? '#43a047' : '#ef6c00' }}>{signalQuality}%</span></span>
        <span style={{ color: isRunning ? '#43a047' : '#5a5a5a' }}>{isRunning ? '● REC' : '○ IDLE'}</span>
      </div>

      <div className="eeg-waveforms">
        {EEG_CHANNELS.map((ch) => (
          <MiniWaveform
            key={ch}
            data={eegData[ch] || []}
            color={CHANNEL_COLORS[ch] || '#666'}
            channel={ch}
            width={180}
            height={22}
          />
        ))}
      </div>

      <div className="eeg-footer">
        <span style={{ fontSize: '8px', color: '#5a5a5a', fontStyle: 'italic' }}>
          {inputMode === 'simulation'
            ? 'Synthetic EEG — not real neural signals'
            : 'Data source: recorded EEG'}
        </span>
      </div>
    </div>
  );
};
