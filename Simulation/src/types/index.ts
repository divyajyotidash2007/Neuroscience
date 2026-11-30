// ============================================================
// Intentia — Core Type Definitions
// ============================================================

// ---- Intent & EEG ----

export type IntentLabel = 'LEFT_HAND' | 'RIGHT_HAND' | 'IDLE' | 'UNCERTAIN';

export interface IntentPrediction {
  intent: IntentLabel;
  confidence: number;
  timestamp: number;
  source: 'simulated' | 'recorded' | 'model';
}

export interface EEGChannelData {
  channel: string;
  values: number[];
}

export interface EEGFrame {
  timestamp: number;
  channels: Record<string, number>;
  sampleRate: number;
  source: 'simulated' | 'recorded';
}

export const EEG_CHANNELS_10_20 = [
  'Fp1', 'Fp2', 'F3', 'Fz', 'F4',
  'C3', 'Cz', 'C4',
  'P3', 'Pz', 'P4',
  'O1', 'O2',
  'T3', 'T4',
  'FC3', 'FC4', 'CP3', 'CP4'
] as const;

export const EEG_CHANNELS = ['C3', 'Cz', 'C4', 'F3', 'F4', 'P3', 'P4', 'O1', 'O2'] as const;
export type EEGChannel = typeof EEG_CHANNELS[number];

// ---- Camera Modes ----
export type CameraViewMode = 'orbit' | 'fpp' | 'split';

// ---- Cortical GNN & Verification ----
export interface GNNNode {
  id: string;
  label: string;
  x: number;
  y: number;
  hemisphere: 'left' | 'center' | 'right';
  activation: number; // -1 to 1 (ERD / ERS)
  voltage: number;    // -15 uV to +15 uV
}

export interface GNNEdge {
  source: string;
  target: string;
  weight: number; // 0 to 1 functional connectivity
  active: boolean;
}

export interface GNNGraphState {
  nodes: GNNNode[];
  edges: GNNEdge[];
  gnnConfidence: number;
}

export interface IntentVerificationGate {
  pEEG: number;          // CSP + LDA/CNN probability
  pGNN: number;          // Cortical GNN probability
  cFinal: number;        // 0.55 * pEEG + 0.45 * pGNN
  isUnlocked: boolean;   // true if cFinal >= 0.80 and models agree
  targetArm: 'left' | 'right' | null;
  statusText: string;
  epochBufferProgress: number; // 0 to 100%
  epochStatus: string;
}

// ---- Neural Vision & Actuator Physics ----
export interface ObjectPhysicalProps {
  id: string;
  name: string;
  lengthMm: number;
  diameterMm: number;
  radiusMm: number;
  orientationDeg: number;
  massGrams: number;
  massKg: number;
  frictionCoeff: number; // mu
  safetyFactor: number;  // SF = 1.5
  requiredGripForceN: number; // F_grip = (m * g * SF) / mu
  actuatorTorqueNm: number;   // tau
  gripperApertureMm: number;
  tactilePressureKPa: number; // P_tactile
  graspPoseName: string;
}

export interface VisionPipelineStage {
  cropReady: boolean;
  convReady: boolean;
  poseReady: boolean;
  forceReady: boolean;
  activeStage: number; // 0 to 4
}

// ---- Workflow Step ----
export type SimulationWorkflowStep = 1 | 2 | 3 | 4 | 5;

// ---- PhysioNet Dataset Runs ----
export type PhysioNetRunId = 'R05' | 'R08' | 'R12';

// ---- Console Filter Tabs ----
export type ConsoleFilterTab = 'ALL' | 'PHYSIONET-EDF' | 'VISION-CNN' | 'GNN-FUSION' | 'IK-ACTUATORS';

// ---- Window Modals State ----
export interface WindowModalsState {
  visionPhysics: boolean;
  physioNetTopomap: boolean;
  gnnConfidence: boolean;
  robotTelemetry: boolean;
}

// ---- Gaze ----

export type GazeTarget = 'pen' | 'bottle' | 'mug' | 'destination' | 'robot_arm' | 'none';

export interface GazeState {
  target: GazeTarget;
  confidence: number;
  timestamp: number;
  source: 'simulated' | 'eye_tracker';
}

// ---- Perception / Object Detection ----

export type ObjectClass = 'pen' | 'water_bottle' | 'mug' | 'unknown';

export interface DetectedObject {
  id: string;
  objectClass: ObjectClass;
  position: [number, number, number];
  rotation: [number, number, number];
  dimensions: [number, number, number]; // width, height, depth
  confidence: number;
  boundingBox: { min: [number, number, number]; max: [number, number, number] };
  graspable: boolean;
}

export interface PerceptionState {
  detectedObjects: DetectedObject[];
  selectedObjectId: string | null;
  cameraActive: boolean;
  source: 'virtual_camera' | 'real_camera';
}

// ---- Grasp Planning ----

export type GraspStrategy =
  | 'pen_shaft_grasp'
  | 'bottle_body_grasp'
  | 'mug_body_grasp'
  | 'mug_handle_grasp'
  | 'unknown_fallback'
  | 'none';

export interface GraspPose {
  position: [number, number, number];
  rotation: [number, number, number];
  approachDirection: [number, number, number];
  gripperOpenWidth: number;
  gripperCloseWidth: number;
}

export interface GraspPlanResult {
  success: boolean;
  strategy: GraspStrategy;
  graspPose: GraspPose | null;
  confidence: number;
  failureReason?: string;
  candidates: GraspPose[];
}

// ---- Robot ----

export type RobotState =
  | 'IDLE'
  | 'INTENT_DETECTED'
  | 'TARGET_SELECTED'
  | 'PLANNING'
  | 'APPROACHING'
  | 'ALIGNING'
  | 'LOWERING'
  | 'GRASPING'
  | 'LIFTING'
  | 'HOLDING'
  | 'TRANSPORTING'
  | 'PLACING'
  | 'RELEASING'
  | 'RETURNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'PAUSED';

export interface JointState {
  name: string;
  angle: number;
  targetAngle: number;
  minAngle: number;
  maxAngle: number;
}

export interface GripperState {
  isOpen: boolean;
  openWidth: number;
  currentWidth: number;
  holdingObject: string | null;
}

export interface RobotTelemetry {
  state: RobotState;
  joints: JointState[];
  gripper: GripperState;
  endEffectorPosition: [number, number, number];
  taskProgress: number; // 0-100
  currentTarget: string | null;
  graspStrategy: GraspStrategy;
  elapsedTime: number;
  timestamp: number;
}

// ---- Task State Machine ----

export interface TaskConfig {
  targetObjectId: string;
  targetObjectClass: ObjectClass;
  destinationPosition: [number, number, number];
  graspStrategy: GraspStrategy;
  intent: IntentLabel;
  confidence: number;
}

// ---- Event Log ----

export type EventSeverity = 'info' | 'success' | 'warning' | 'error';

export interface EventLogEntry {
  id: string;
  timestamp: number;
  message: string;
  severity: EventSeverity;
  category:
    | 'eeg'
    | 'intent'
    | 'gaze'
    | 'perception'
    | 'grasp'
    | 'robot'
    | 'task'
    | 'system'
    | 'edf'
    | 'physionet'
    | 'vision'
    | 'gnn';
}

// ---- WebSocket Protocol ----

export interface WSMessage<T = unknown> {
  version: number;
  type: string;
  timestamp: number;
  data: T;
}

export type WSMessageType =
  | 'intent.prediction'
  | 'perception.target_selected'
  | 'perception.objects_detected'
  | 'robot.plan_request'
  | 'robot.plan_result'
  | 'robot.command'
  | 'robot.command_ack'
  | 'robot.telemetry'
  | 'task.completed'
  | 'task.failed'
  | 'error';

// ---- Simulation Config ----

export type InputMode = 'simulation' | 'recorded' | 'websocket';

export interface SimulationConfig {
  inputMode: InputMode;
  simulationSpeed: number; // 0.25 to 4
  eegSampleRate: number;
  eegWindowSeconds: number;
  autoClassify: boolean;
  wsEndpoint: string;
  intentActionMap: Record<IntentLabel, string>;
}

export const DEFAULT_SIMULATION_CONFIG: SimulationConfig = {
  inputMode: 'simulation',
  simulationSpeed: 1,
  eegSampleRate: 256,
  eegWindowSeconds: 4,
  autoClassify: false,
  wsEndpoint: 'ws://localhost:8000/ws/intentia',
  intentActionMap: {
    LEFT_HAND: 'pick_and_place',
    RIGHT_HAND: 'return_to_neutral',
    IDLE: 'maintain_state',
    UNCERTAIN: 'no_action',
  },
};
