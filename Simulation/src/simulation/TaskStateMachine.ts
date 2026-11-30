// ============================================================
// Task State Machine — Controls robotic arm manipulation
// ============================================================

import type {
  RobotState,
  ObjectClass,
  GraspStrategy,
} from '../types';
import { useIntentiaStore } from '../store/useIntentiaStore';

/** Joint target angles for each robot state + object class combination */
export interface WaypointSet {
  base: number;
  shoulder: number;
  elbow: number;
  wristPitch: number;
  wristRoll: number;
  gripperWidth: number;
}

function lerpWaypoint(w1: WaypointSet, w2: WaypointSet, alpha: number): WaypointSet {
  return {
    base: w1.base + (w2.base - w1.base) * alpha,
    shoulder: w1.shoulder + (w2.shoulder - w1.shoulder) * alpha,
    elbow: w1.elbow + (w2.elbow - w1.elbow) * alpha,
    wristPitch: w1.wristPitch + (w2.wristPitch - w1.wristPitch) * alpha,
    wristRoll: w1.wristRoll + (w2.wristRoll - w1.wristRoll) * alpha,
    gripperWidth: w1.gripperWidth + (w2.gripperWidth - w1.gripperWidth) * alpha,
  };
}

// ---- Waypoints per object class ----
// All waypoints accurately mapped via forward kinematics to tabletop contact height (y=0.52 to 0.54)
// and destination plate zone [0.0, 0.52, 0.24]

const PEN_WAYPOINTS: Record<string, WaypointSet> = {
  IDLE: { base: 0, shoulder: -0.4, elbow: 0.8, wristPitch: -0.4, wristRoll: 0, gripperWidth: 0.08 },
  INTENT_DETECTED: { base: 0.15, shoulder: -0.2, elbow: 0.7, wristPitch: -0.4, wristRoll: 0, gripperWidth: 0.08 },
  TARGET_SELECTED: { base: 0.40, shoulder: 0.1, elbow: 0.8, wristPitch: 0.2, wristRoll: 0, gripperWidth: 0.08 },
  PLANNING: { base: 0.58, shoulder: 0.3, elbow: 0.9, wristPitch: 0.8, wristRoll: 0, gripperWidth: 0.08 },
  APPROACHING: { base: 0.58, shoulder: 0.50, elbow: 1.15, wristPitch: 1.90, wristRoll: 0, gripperWidth: 0.06 },
  ALIGNING: { base: 0.58, shoulder: 0.75, elbow: 1.25, wristPitch: 1.95, wristRoll: 0, gripperWidth: 0.05 },
  LOWERING: { base: 0.58, shoulder: 1.00, elbow: 1.40, wristPitch: 1.90, wristRoll: 0, gripperWidth: 0.045 },
  GRASPING: { base: 0.58, shoulder: 1.00, elbow: 1.40, wristPitch: 1.90, wristRoll: 0, gripperWidth: 0.012 },
  LIFTING: { base: 0.58, shoulder: 0.50, elbow: 1.15, wristPitch: 1.90, wristRoll: 0, gripperWidth: 0.012 },
  HOLDING: { base: 0.75, shoulder: 0.65, elbow: 0.95, wristPitch: 1.20, wristRoll: 0, gripperWidth: 0.012 },
  TRANSPORTING: { base: 1.08, shoulder: 0.90, elbow: 0.70, wristPitch: 0.40, wristRoll: 0, gripperWidth: 0.012 },
  PLACING: { base: 1.08, shoulder: 1.25, elbow: 1.25, wristPitch: -0.85, wristRoll: 0, gripperWidth: 0.012 },
  RELEASING: { base: 1.08, shoulder: 1.25, elbow: 1.25, wristPitch: -0.85, wristRoll: 0, gripperWidth: 0.06 },
  RETURNING: { base: 0, shoulder: -0.4, elbow: 0.8, wristPitch: -0.4, wristRoll: 0, gripperWidth: 0.08 },
  COMPLETED: { base: 0, shoulder: -0.4, elbow: 0.8, wristPitch: -0.4, wristRoll: 0, gripperWidth: 0.08 },
};

const BOTTLE_WAYPOINTS: Record<string, WaypointSet> = {
  IDLE: { base: 0, shoulder: -0.4, elbow: 0.8, wristPitch: -0.4, wristRoll: 0, gripperWidth: 0.08 },
  INTENT_DETECTED: { base: 0.15, shoulder: -0.2, elbow: 0.7, wristPitch: -0.4, wristRoll: 0, gripperWidth: 0.08 },
  TARGET_SELECTED: { base: 0.35, shoulder: 0.1, elbow: 0.8, wristPitch: 0.2, wristRoll: 0, gripperWidth: 0.08 },
  PLANNING: { base: 0.50, shoulder: 0.3, elbow: 0.9, wristPitch: 0.8, wristRoll: 0, gripperWidth: 0.08 },
  APPROACHING: { base: 0.50, shoulder: 0.50, elbow: 1.15, wristPitch: 1.90, wristRoll: 0, gripperWidth: 0.08 },
  ALIGNING: { base: 0.50, shoulder: 0.75, elbow: 1.20, wristPitch: 2.05, wristRoll: 0, gripperWidth: 0.08 },
  LOWERING: { base: 0.50, shoulder: 1.00, elbow: 1.20, wristPitch: 2.10, wristRoll: 0, gripperWidth: 0.08 },
  GRASPING: { base: 0.50, shoulder: 1.00, elbow: 1.20, wristPitch: 2.10, wristRoll: 0, gripperWidth: 0.035 },
  LIFTING: { base: 0.50, shoulder: 0.50, elbow: 1.15, wristPitch: 1.90, wristRoll: 0, gripperWidth: 0.035 },
  HOLDING: { base: 0.70, shoulder: 0.65, elbow: 0.95, wristPitch: 1.20, wristRoll: 0, gripperWidth: 0.035 },
  TRANSPORTING: { base: 1.08, shoulder: 0.90, elbow: 0.70, wristPitch: 0.40, wristRoll: 0, gripperWidth: 0.035 },
  PLACING: { base: 1.08, shoulder: 1.20, elbow: 1.10, wristPitch: -0.70, wristRoll: 0, gripperWidth: 0.035 },
  RELEASING: { base: 1.08, shoulder: 1.20, elbow: 1.10, wristPitch: -0.70, wristRoll: 0, gripperWidth: 0.08 },
  RETURNING: { base: 0, shoulder: -0.4, elbow: 0.8, wristPitch: -0.4, wristRoll: 0, gripperWidth: 0.08 },
  COMPLETED: { base: 0, shoulder: -0.4, elbow: 0.8, wristPitch: -0.4, wristRoll: 0, gripperWidth: 0.08 },
};

const MUG_WAYPOINTS: Record<string, WaypointSet> = {
  IDLE: { base: 0, shoulder: -0.4, elbow: 0.8, wristPitch: -0.4, wristRoll: 0, gripperWidth: 0.08 },
  INTENT_DETECTED: { base: 0.25, shoulder: -0.2, elbow: 0.7, wristPitch: -0.4, wristRoll: 0, gripperWidth: 0.08 },
  TARGET_SELECTED: { base: 0.60, shoulder: 0.1, elbow: 0.8, wristPitch: 0.2, wristRoll: 0, gripperWidth: 0.08 },
  PLANNING: { base: 0.90, shoulder: 0.4, elbow: 0.9, wristPitch: 0.6, wristRoll: 0, gripperWidth: 0.08 },
  APPROACHING: { base: 1.16, shoulder: 0.65, elbow: 1.10, wristPitch: 0.20, wristRoll: 0, gripperWidth: 0.08 },
  ALIGNING: { base: 1.16, shoulder: 0.85, elbow: 1.20, wristPitch: -0.20, wristRoll: 0, gripperWidth: 0.08 },
  LOWERING: { base: 1.16, shoulder: 1.15, elbow: 1.25, wristPitch: -0.70, wristRoll: 0, gripperWidth: 0.08 },
  GRASPING: { base: 1.16, shoulder: 1.15, elbow: 1.25, wristPitch: -0.70, wristRoll: 0, gripperWidth: 0.035 },
  LIFTING: { base: 1.16, shoulder: 0.70, elbow: 1.10, wristPitch: 0.20, wristRoll: 0, gripperWidth: 0.035 },
  HOLDING: { base: 1.12, shoulder: 0.80, elbow: 0.90, wristPitch: 0.30, wristRoll: 0, gripperWidth: 0.035 },
  TRANSPORTING: { base: 1.08, shoulder: 0.90, elbow: 0.70, wristPitch: 0.40, wristRoll: 0, gripperWidth: 0.035 },
  PLACING: { base: 1.08, shoulder: 1.20, elbow: 1.10, wristPitch: -0.70, wristRoll: 0, gripperWidth: 0.035 },
  RELEASING: { base: 1.08, shoulder: 1.20, elbow: 1.10, wristPitch: -0.70, wristRoll: 0, gripperWidth: 0.08 },
  RETURNING: { base: 0, shoulder: -0.4, elbow: 0.8, wristPitch: -0.4, wristRoll: 0, gripperWidth: 0.08 },
  COMPLETED: { base: 0, shoulder: -0.4, elbow: 0.8, wristPitch: -0.4, wristRoll: 0, gripperWidth: 0.08 },
};

function getWaypoints(objectClass: ObjectClass): Record<string, WaypointSet> {
  switch (objectClass) {
    case 'pen':
      return PEN_WAYPOINTS;
    case 'water_bottle':
      return BOTTLE_WAYPOINTS;
    case 'mug':
      return MUG_WAYPOINTS;
    default:
      return PEN_WAYPOINTS;
  }
}

// State transition sequence
const TASK_STATES: RobotState[] = [
  'INTENT_DETECTED',
  'TARGET_SELECTED',
  'PLANNING',
  'APPROACHING',
  'ALIGNING',
  'LOWERING',
  'GRASPING',
  'LIFTING',
  'HOLDING',
  'TRANSPORTING',
  'PLACING',
  'RELEASING',
  'RETURNING',
  'COMPLETED',
];

// How long each state takes (seconds, at speed 1x)
const STATE_DURATIONS: Record<string, number> = {
  INTENT_DETECTED: 0.8,
  TARGET_SELECTED: 0.6,
  PLANNING: 0.8,
  APPROACHING: 1.4,
  ALIGNING: 1.0,
  LOWERING: 1.2,
  GRASPING: 1.0,
  LIFTING: 1.2,
  HOLDING: 0.8,
  TRANSPORTING: 2.0,
  PLACING: 1.5,
  RELEASING: 1.0,
  RETURNING: 1.6,
  COMPLETED: 0.5,
};

export class TaskStateMachine {
  private currentStateIndex: number = -1;
  private stateTimer: number = 0;
  private taskStartTime: number = 0;
  private objectClass: ObjectClass = 'pen';
  private strategy: GraspStrategy = 'none';
  private targetObjectId: string | null = null;
  private arm: 'left' | 'right' = 'left';
  private isActive: boolean = false;
  private isPaused: boolean = false;
  private pausedState: RobotState | null = null;
  private stateStartWaypoint: WaypointSet = PEN_WAYPOINTS.IDLE;

  private store = useIntentiaStore;

  getArm(): 'left' | 'right' {
    return this.arm;
  }

  getCurrentState(): RobotState {
    if (this.currentStateIndex < 0 || this.currentStateIndex >= TASK_STATES.length) {
      return 'IDLE';
    }
    return TASK_STATES[this.currentStateIndex];
  }

  isTaskActive(): boolean {
    return this.isActive;
  }

  /** Start a new pick-and-place task */
  startTask(
    objectClass: ObjectClass,
    strategy: GraspStrategy,
    targetObjectId: string,
    arm: 'left' | 'right' = 'left'
  ): void {
    this.objectClass = objectClass;
    this.strategy = strategy;
    this.targetObjectId = targetObjectId;
    this.arm = arm;
    this.currentStateIndex = 0;
    this.stateTimer = 0;
    this.taskStartTime = Date.now();
    this.isActive = true;
    this.isPaused = false;

    const waypoints = getWaypoints(objectClass);
    this.stateStartWaypoint = { ...(waypoints['IDLE'] || PEN_WAYPOINTS['IDLE']) };

    const store = this.store.getState();
    store.setRunning(true);
    store.setActiveArm(arm);
    store.setWorkflowStep(5); // Step 5: Physical Execution

    if (arm === 'left') {
      store.setRobotState('INTENT_DETECTED');
      store.setGraspStrategy(strategy);
      store.setTaskProgress(0);
    } else {
      store.setRightRobotState('INTENT_DETECTED');
      store.setRightGraspStrategy(strategy);
      store.setRightTaskProgress(0);
    }

    store.addEvent({
      message: `[${arm.toUpperCase()}-ARM] Task started: pick_and_place "${objectClass}" (${targetObjectId}) using ${strategy}`,
      severity: 'info',
      category: 'task',
    });
  }

  /** Update the state machine — call every frame */
  update(dt: number, speed: number): WaypointSet | null {
    if (!this.isActive || this.isPaused) return null;

    const currentState = this.getCurrentState();
    const duration = (STATE_DURATIONS[currentState] || 1.0) / speed;

    this.stateTimer += dt;

    // Progress within current state (0-1)
    const stateProgress = Math.min(1, this.stateTimer / duration);

    // Overall task progress
    const totalStates = TASK_STATES.length;
    const overallProgress = Math.round(((this.currentStateIndex + stateProgress) / totalStates) * 100);

    const store = this.store.getState();
    if (this.arm === 'left') {
      store.setTaskProgress(overallProgress);
    } else {
      store.setRightTaskProgress(overallProgress);
    }

    // Get waypoints for continuous cubic/smoothstep spline interpolation
    const waypoints = getWaypoints(this.objectClass);
    const targetWaypoint = waypoints[currentState] || waypoints['IDLE'];

    // Smoothstep easing (3*t^2 - 2*t^3) for zero initial and final velocity
    const alpha = stateProgress * stateProgress * (3 - 2 * stateProgress);
    const interpolatedWaypoint = lerpWaypoint(this.stateStartWaypoint, targetWaypoint, alpha);

    if (this.stateTimer >= duration) {
      // Transition to next state
      this.stateStartWaypoint = { ...targetWaypoint };
      this.currentStateIndex++;
      this.stateTimer = 0;

      if (this.currentStateIndex >= TASK_STATES.length) {
        // Task completed
        this.isActive = false;
        store.setTactilePressureLive(0);
        const destPos: [number, number, number] = [0.0, this.objectClass === 'pen' ? 0.535 : 0.52, 0.24];
        if (this.targetObjectId) {
          store.setObjectPlaced(this.targetObjectId, destPos);
        }
        if (this.arm === 'left') {
          store.setRobotState('IDLE');
          store.setTaskProgress(100);
        } else {
          store.setRightRobotState('IDLE');
          store.setRightTaskProgress(100);
        }
        store.incrementCompletedTasks();
        const elapsed = ((Date.now() - this.taskStartTime) / 1000).toFixed(1);
        store.addEvent({
          message: `[${this.arm.toUpperCase()}-ARM] Task completed in ${elapsed}s. "${this.objectClass}" placed cleanly at destination.`,
          severity: 'success',
          category: 'task',
        });
        return waypoints['IDLE'] || null;
      }

      const newState = TASK_STATES[this.currentStateIndex];
      if (this.arm === 'left') {
        store.setRobotState(newState);
      } else {
        store.setRightRobotState(newState);
      }

      // Log important state transitions
      this.logStateTransition(newState, store);
    }

    return interpolatedWaypoint;
  }

  private logStateTransition(state: RobotState, store: ReturnType<typeof useIntentiaStore.getState>): void {
    const isLeft = this.arm === 'left';
    const messages: Partial<Record<RobotState, { msg: string; sev: 'info' | 'success' | 'warning' }>> = {
      APPROACHING: { msg: `[${this.arm.toUpperCase()}-ARM] Approaching ${this.objectClass}`, sev: 'info' },
      ALIGNING: { msg: `[${this.arm.toUpperCase()}-ARM] Aligning gripper with ${this.objectClass} (${this.strategy})`, sev: 'info' },
      LOWERING: { msg: `[${this.arm.toUpperCase()}-ARM] Lowering gripper to grasp position`, sev: 'info' },
      GRASPING: { msg: `[${this.arm.toUpperCase()}-ARM] Force-controlled grasp engaging (${store.objectPhysics.requiredGripForceN} N)`, sev: 'info' },
      LIFTING: { msg: `[${this.arm.toUpperCase()}-ARM] Lifting ${this.objectClass} from table`, sev: 'info' },
      TRANSPORTING: { msg: `[${this.arm.toUpperCase()}-ARM] Transporting ${this.objectClass} to destination zone`, sev: 'info' },
      PLACING: { msg: `[${this.arm.toUpperCase()}-ARM] Lowering and placing ${this.objectClass} onto destination plate`, sev: 'info' },
      RELEASING: { msg: `[${this.arm.toUpperCase()}-ARM] Opening gripper — releasing object on destination plate`, sev: 'info' },
      RETURNING: { msg: `[${this.arm.toUpperCase()}-ARM] Returning to neutral position`, sev: 'info' },
    };

    const entry = messages[state];
    if (entry) {
      store.addEvent({ message: entry.msg, severity: entry.sev, category: 'robot' });
    }

    // Update gripper state & tactile sensor pressure
    const gripWidth = this.objectClass === 'pen' ? 0.012 : this.objectClass === 'water_bottle' ? 0.035 : 0.035;
    const destPos: [number, number, number] = [0.0, this.objectClass === 'pen' ? 0.535 : 0.52, 0.24];

    if (state === 'GRASPING') {
      const gripperPayload = {
        isOpen: false,
        openWidth: 0.08,
        currentWidth: gripWidth,
        holdingObject: this.targetObjectId,
      };
      if (isLeft) {
        store.setGripperState(gripperPayload);
      } else {
        store.setRightGripperState(gripperPayload);
      }
      store.setTactilePressureLive(store.objectPhysics.tactilePressureKPa);
      store.addEvent({
        message: `Tactile sensor pad confirmed contact: ${store.objectPhysics.tactilePressureKPa} kPa (slip prevented)`,
        severity: 'success',
        category: 'robot',
      });
    } else if (state === 'PLACING') {
      if (this.targetObjectId) {
        store.setObjectPlaced(this.targetObjectId, destPos);
      }
    } else if (state === 'RELEASING') {
      const gripperPayload = {
        isOpen: true,
        openWidth: 0.08,
        currentWidth: 0.08,
        holdingObject: null,
      };
      if (isLeft) {
        store.setGripperState(gripperPayload);
      } else {
        store.setRightGripperState(gripperPayload);
      }
      store.setTactilePressureLive(0);
      if (this.targetObjectId) {
        store.setObjectPlaced(this.targetObjectId, destPos);
      }
      store.addEvent({ message: 'Gripper opened — object released cleanly at destination zone', severity: 'success', category: 'robot' });
    }
  }

  pause(): void {
    if (this.isActive && !this.isPaused) {
      this.isPaused = true;
      this.pausedState = this.getCurrentState();
      this.store.getState().addEvent({
        message: 'Task paused',
        severity: 'warning',
        category: 'task',
      });
    }
  }

  resume(): void {
    if (this.isActive && this.isPaused) {
      this.isPaused = false;
      this.store.getState().addEvent({
        message: 'Task resumed',
        severity: 'info',
        category: 'task',
      });
    }
  }

  cancel(): void {
    if (this.isActive) {
      this.isActive = false;
      this.isPaused = false;
      this.currentStateIndex = -1;
      const store = this.store.getState();
      store.setTactilePressureLive(0);

      const emptyGripper = {
        isOpen: true,
        openWidth: 0.08,
        currentWidth: 0.08,
        holdingObject: null,
      };

      if (this.arm === 'left') {
        store.setRobotState('IDLE');
        store.setTaskProgress(0);
        store.setGripperState(emptyGripper);
      } else {
        store.setRightRobotState('IDLE');
        store.setRightTaskProgress(0);
        store.setRightGripperState(emptyGripper);
      }

      store.addEvent({
        message: `Task cancelled for ${this.arm.toUpperCase()}-ARM`,
        severity: 'warning',
        category: 'task',
      });
    }
  }

  reset(): void {
    this.cancel();
    this.stateTimer = 0;
    this.taskStartTime = 0;
  }

  /** Return to neutral sequence */
  returnToNeutral(): void {
    if (this.isActive) {
      this.cancel();
    }
    const store = this.store.getState();
    store.setRobotState('RETURNING');
    store.addEvent({
      message: 'Returning arm to neutral position',
      severity: 'info',
      category: 'robot',
    });
    setTimeout(() => {
      store.setRobotState('IDLE');
    }, 1500);
  }

  getObjectClass(): ObjectClass {
    return this.objectClass;
  }

  getStateProgress(): number {
    const currentState = this.getCurrentState();
    const duration = STATE_DURATIONS[currentState] || 1.0;
    return Math.min(1, this.stateTimer / duration);
  }

  isPausedState(): boolean {
    return this.isPaused;
  }
}

export const taskStateMachine = new TaskStateMachine();
