// ============================================================
// Telemetry Panel — Robot state, gripper, joints, progress
// Supports dual arms with tab switching
// ============================================================

import React, { useState } from 'react';
import { useIntentiaStore } from '../../store/useIntentiaStore';
import type { RobotState } from '../../types';

const STATE_COLORS: Partial<Record<RobotState, string>> = {
  IDLE: '#666',
  INTENT_DETECTED: '#c62828',
  TARGET_SELECTED: '#d32f2f',
  PLANNING: '#7b1fa2',
  APPROACHING: '#1565c0',
  ALIGNING: '#1976d2',
  LOWERING: '#1e88e5',
  GRASPING: '#ef6c00',
  LIFTING: '#43a047',
  HOLDING: '#66bb6a',
  TRANSPORTING: '#c62828',
  PLACING: '#f9a825',
  RELEASING: '#ef6c00',
  RETURNING: '#888',
  COMPLETED: '#43a047',
  FAILED: '#d32f2f',
  CANCELLED: '#e64a19',
  PAUSED: '#ef6c00',
};

export const TelemetryPanel: React.FC = () => {
  const [viewArm, setViewArm] = useState<'left' | 'right'>('left');

  const robotState = useIntentiaStore((s: any) => s.robotState);
  const gripperState = useIntentiaStore((s: any) => s.gripperState);
  const taskProgress = useIntentiaStore((s: any) => s.taskProgress);
  const completedTasks = useIntentiaStore((s: any) => s.completedTasks);
  const elapsedTime = useIntentiaStore((s: any) => s.elapsedTime);
  const graspStrategy = useIntentiaStore((s: any) => s.graspStrategy);
  const joints = useIntentiaStore((s: any) => s.joints);
  const wsConnected = useIntentiaStore((s: any) => s.wsConnected);
  const inputMode = useIntentiaStore((s: any) => s.inputMode);
  const selectedObjectId = useIntentiaStore((s: any) => s.selectedObjectId);
  const activeArm = useIntentiaStore((s: any) => s.activeArm);

  const rightRobotState = useIntentiaStore((s: any) => s.rightRobotState);
  const rightJoints = useIntentiaStore((s: any) => s.rightJoints);
  const rightGripperState = useIntentiaStore((s: any) => s.rightGripperState);
  const rightTaskProgress = useIntentiaStore((s: any) => s.rightTaskProgress);
  const rightGraspStrategy = useIntentiaStore((s: any) => s.rightGraspStrategy);

  // Select which arm's data to display
  const displayState = viewArm === 'left' ? robotState : rightRobotState;
  const displayJoints = viewArm === 'left' ? joints : rightJoints;
  const displayGripper = viewArm === 'left' ? gripperState : rightGripperState;
  const displayProgress = viewArm === 'left' ? taskProgress : rightTaskProgress;
  const displayStrategy = viewArm === 'left' ? graspStrategy : rightGraspStrategy;

  const stateColor = STATE_COLORS[displayState as RobotState] || '#666';

  return (
    <div className="panel telemetry-panel">
      <div className="panel-header">
        <span className="panel-title">
          <span className="dot" style={{ backgroundColor: stateColor }} />
          Robot Telemetry
        </span>
      </div>

      {/* Arm tabs */}
      <div className="arm-tabs">
        <button
          className={`arm-tab ${viewArm === 'left' ? 'active left' : ''}`}
          onClick={() => setViewArm('left')}
        >
          L-ARM {activeArm === 'left' ? '●' : ''}
        </button>
        <button
          className={`arm-tab ${viewArm === 'right' ? 'active right' : ''}`}
          onClick={() => setViewArm('right')}
        >
          R-ARM {activeArm === 'right' ? '●' : ''}
        </button>
      </div>

      {/* Robot State */}
      <div className="telemetry-state">
        <div className="state-label" style={{ color: stateColor }}>{displayState}</div>
        <div className="progress-bar-container">
          <div
            className="progress-bar"
            style={{
              width: `${displayProgress}%`,
              backgroundColor: stateColor,
            }}
          />
          <span className="progress-text">{displayProgress}%</span>
        </div>
      </div>

      {/* Key metrics */}
      <div className="telemetry-grid">
        <div className="telem-item">
          <span className="telem-label">Gripper</span>
          <span className={`telem-value ${displayGripper.isOpen ? 'open' : 'closed'}`}>
            {displayGripper.isOpen ? 'OPEN' : 'CLOSED'}
          </span>
        </div>
        <div className="telem-item">
          <span className="telem-label">Holding</span>
          <span className="telem-value">{displayGripper.holdingObject || '—'}</span>
        </div>
        <div className="telem-item">
          <span className="telem-label">Strategy</span>
          <span className="telem-value" style={{ color: '#43a047' }}>{displayStrategy}</span>
        </div>
        <div className="telem-item">
          <span className="telem-label">Target</span>
          <span className="telem-value">{selectedObjectId || '—'}</span>
        </div>
        <div className="telem-item">
          <span className="telem-label">Tasks</span>
          <span className="telem-value">{completedTasks}</span>
        </div>
        <div className="telem-item">
          <span className="telem-label">Time</span>
          <span className="telem-value">{elapsedTime.toFixed(1)}s</span>
        </div>
        <div className="telem-item">
          <span className="telem-label">Source</span>
          <span className="telem-value">{inputMode}</span>
        </div>
        <div className="telem-item">
          <span className="telem-label">WS</span>
          <span className={`telem-value ${wsConnected ? 'connected' : 'disconnected'}`}>
            {wsConnected ? '● ON' : '○ OFF'}
          </span>
        </div>
      </div>

      {/* Joint angles */}
      <div className="joints-section">
        <div className="section-label">Joint Angles (rad)</div>
        <div className="joints-grid">
          {displayJoints.map((j: any) => (
            <div key={j.name} className="joint-item">
              <span className="joint-name">{j.name}</span>
              <span className="joint-angle">{j.angle.toFixed(2)}</span>
              <div className="joint-bar-bg">
                <div
                  className="joint-bar"
                  style={{
                    width: `${((j.angle - j.minAngle) / (j.maxAngle - j.minAngle)) * 100}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
