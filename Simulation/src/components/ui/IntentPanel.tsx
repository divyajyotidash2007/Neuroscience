// ============================================================
// Intent Panel — Classification result and fusion pipeline
// Crimson/white/black scheme
// ============================================================

import React from 'react';
import { useIntentiaStore } from '../../store/useIntentiaStore';
import type { IntentLabel } from '../../types';

const INTENT_COLORS: Record<IntentLabel, string> = {
  LEFT_HAND: '#c62828',
  RIGHT_HAND: '#1565c0',
  IDLE: '#666',
  UNCERTAIN: '#ef6c00',
};

const INTENT_ICONS: Record<IntentLabel, string> = {
  LEFT_HAND: '🫲',
  RIGHT_HAND: '🫱',
  IDLE: '⏸',
  UNCERTAIN: '❓',
};

export const IntentPanel: React.FC = () => {
  const currentIntent = useIntentiaStore((s: any) => s.currentIntent);
  const gazeState = useIntentiaStore((s: any) => s.gazeState);
  const graspStrategy = useIntentiaStore((s: any) => s.graspStrategy);
  const selectedObjectId = useIntentiaStore((s: any) => s.selectedObjectId);
  const activeArm = useIntentiaStore((s: any) => s.activeArm);

  const intent = (currentIntent?.intent ?? 'IDLE') as IntentLabel;
  const confidence = currentIntent?.confidence ?? 0;
  const source = currentIntent?.source ?? 'simulated';

  return (
    <div className="panel intent-panel">
      <div className="panel-header">
        <span className="panel-title">
          <span className="dot" style={{ backgroundColor: INTENT_COLORS[intent] }} />
          Intent Pipeline
        </span>
        <span className="panel-badge">{source.toUpperCase()}</span>
      </div>

      {/* Intent Classification */}
      <div className="intent-display">
        <div className="intent-icon" style={{ color: INTENT_COLORS[intent] }}>
          {INTENT_ICONS[intent]}
        </div>
        <div className="intent-info">
          <div className="intent-label" style={{ color: INTENT_COLORS[intent] }}>
            {intent}
          </div>
          <div className="confidence-bar-container">
            <div
              className="confidence-bar"
              style={{
                width: `${confidence * 100}%`,
                backgroundColor: INTENT_COLORS[intent],
              }}
            />
          </div>
          <div className="confidence-text">
            {(confidence * 100).toFixed(1)}% confidence · {activeArm === 'left' ? 'L-ARM' : 'R-ARM'} active
          </div>
        </div>
      </div>

      {/* Pipeline steps */}
      <div className="pipeline-steps">
        <div className="pipeline-step">
          <span className="step-label">EEG</span>
          <span className="step-value" style={{ color: '#c62828' }}>●</span>
        </div>
        <div className="pipeline-arrow">→</div>
        <div className="pipeline-step">
          <span className="step-label">Classifier</span>
          <span className="step-value" style={{ color: INTENT_COLORS[intent] }}>{intent}</span>
        </div>
        <div className="pipeline-arrow">→</div>
        <div className="pipeline-step">
          <span className="step-label">Gaze</span>
          <span className="step-value">{gazeState.target}</span>
        </div>
        <div className="pipeline-arrow">→</div>
        <div className="pipeline-step">
          <span className="step-label">Fusion</span>
          <span className="step-value" style={{ color: '#43a047' }}>
            {graspStrategy !== 'none' ? graspStrategy : '—'}
          </span>
        </div>
      </div>

      {/* Target info */}
      <div className="intent-footer">
        <span>Target: <strong style={{ color: '#c62828' }}>{selectedObjectId || 'none'}</strong></span>
        <span>Grasp: <strong style={{ color: '#43a047' }}>{graspStrategy}</strong></span>
      </div>
    </div>
  );
};
