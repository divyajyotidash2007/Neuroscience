import { create } from 'zustand';
import type {
  IntentPrediction,
  GazeState,
  RobotState,
  GripperState,
  JointState,
  GraspStrategy,
  EventLogEntry,
  DetectedObject,
  InputMode,
  CameraViewMode,
  GNNGraphState,
  IntentVerificationGate,
  ObjectPhysicalProps,
  VisionPipelineStage,
  SimulationWorkflowStep,
  PhysioNetRunId,
  WindowModalsState,
  ConsoleFilterTab,
} from '../types';
import { gnnPipeline } from '../simulation/GNNPipeline';
import { OBJECT_PHYSICS_DATABASE } from '../simulation/ActuatorPhysics';

export interface IntentiaState {
  // -- Simulation control --
  isRunning: boolean;
  isPaused: boolean;
  simulationSpeed: number;
  inputMode: InputMode;
  elapsedTime: number;
  completedTasks: number;

  // -- EEG --
  eegData: Record<string, number[]>;
  eegSignalQuality: number;
  eegSampleRate: number;

  // -- Intent --
  currentIntent: IntentPrediction | null;
  intentHistory: IntentPrediction[];

  // -- Gaze --
  gazeState: GazeState;

  // -- Perception --
  detectedObjects: DetectedObject[];
  selectedObjectId: string | null;
  cameraPreviewActive: boolean;

  // -- Left Robot Arm --
  robotState: RobotState;
  previousRobotState: RobotState;
  joints: JointState[];
  gripperState: GripperState;
  taskProgress: number;
  graspStrategy: GraspStrategy;
  endEffectorPosition: [number, number, number];

  // -- Right Robot Arm --
  rightRobotState: RobotState;
  rightJoints: JointState[];
  rightGripperState: GripperState;
  rightTaskProgress: number;
  rightGraspStrategy: GraspStrategy;
  rightEndEffectorPosition: [number, number, number];

  // -- Placed Objects tracking --
  placedObjects: Record<string, [number, number, number] | null>;

  // -- Active arm --
  activeArm: 'left' | 'right';

  // -- Event log --
  eventLog: EventLogEntry[];

  // -- WebSocket --
  wsConnected: boolean;

  // -- Viewport & Camera --
  cameraMode: CameraViewMode;
  workflowStep: SimulationWorkflowStep;
  isCameraTransitioning: boolean;

  // -- PhysioNet Playback & Annotations --
  selectedDataset: PhysioNetRunId;
  activePhysioNetAnnotation: any;
  physioNetPlaybackTime: number;
  isPhysioNetPlaying: boolean;

  // -- Floating Window Modals & Console Drawer --
  windowModals: WindowModalsState;
  isConsoleOpen: boolean;
  consoleHeight: number;
  consoleFilter: ConsoleFilterTab;

  // -- GNN & Verification Gate --
  gnnGraph: GNNGraphState;
  verificationGate: IntentVerificationGate;
  epochBufferProgress: number;

  // -- Object Physics, Neural Vision & Joint Torques --
  objectPhysics: ObjectPhysicalProps;
  visionStage: VisionPipelineStage;
  tactilePressureLive: number;
  jointTorques: [number, number, number, number, number, number];

  // -- Actions --
  setCameraMode: (mode: CameraViewMode) => void;
  setWorkflowStep: (step: SimulationWorkflowStep) => void;
  setIsCameraTransitioning: (trans: boolean) => void;

  setSelectedDataset: (runId: PhysioNetRunId) => void;
  setActivePhysioNetAnnotation: (annot: any) => void;
  setPhysioNetPlaybackTime: (time: number) => void;
  setIsPhysioNetPlaying: (playing: boolean) => void;

  setWindowModal: (key: keyof WindowModalsState, open: boolean) => void;
  toggleWindowModal: (key: keyof WindowModalsState) => void;
  setIsConsoleOpen: (open: boolean) => void;
  setConsoleHeight: (h: number) => void;
  setConsoleFilter: (filter: ConsoleFilterTab) => void;

  setGNNGraph: (graph: GNNGraphState) => void;
  setVerificationGate: (gate: IntentVerificationGate) => void;
  setEpochBufferProgress: (progress: number) => void;
  setObjectPhysics: (physics: ObjectPhysicalProps) => void;
  setVisionStage: (stage: VisionPipelineStage) => void;
  setTactilePressureLive: (pressure: number) => void;
  setJointTorques: (torques: [number, number, number, number, number, number]) => void;

  setRunning: (running: boolean) => void;
  setPaused: (paused: boolean) => void;
  setSimulationSpeed: (speed: number) => void;
  setInputMode: (mode: InputMode) => void;
  setElapsedTime: (time: number) => void;
  incrementCompletedTasks: () => void;

  updateEEGData: (channel: string, values: number[]) => void;
  setEEGSignalQuality: (quality: number) => void;

  setCurrentIntent: (intent: IntentPrediction) => void;
  addIntentToHistory: (intent: IntentPrediction) => void;

  setGazeState: (gaze: GazeState) => void;

  setDetectedObjects: (objects: DetectedObject[]) => void;
  setSelectedObjectId: (id: string | null) => void;
  setCameraPreviewActive: (active: boolean) => void;

  // Left arm
  setRobotState: (state: RobotState) => void;
  setJoints: (joints: JointState[]) => void;
  setGripperState: (gripper: GripperState) => void;
  setTaskProgress: (progress: number) => void;
  setGraspStrategy: (strategy: GraspStrategy) => void;
  setEndEffectorPosition: (pos: [number, number, number]) => void;

  // Right arm
  setRightRobotState: (state: RobotState) => void;
  setRightJoints: (joints: JointState[]) => void;
  setRightGripperState: (gripper: GripperState) => void;
  setRightTaskProgress: (progress: number) => void;
  setRightGraspStrategy: (strategy: GraspStrategy) => void;
  setRightEndEffectorPosition: (pos: [number, number, number]) => void;
  setObjectPlaced: (id: string, pos: [number, number, number] | null) => void;
  resetObjectPositions: () => void;

  setActiveArm: (arm: 'left' | 'right') => void;

  addEvent: (event: Omit<EventLogEntry, 'id' | 'timestamp'>) => void;
  clearEvents: () => void;

  setWSConnected: (connected: boolean) => void;

  resetSimulation: () => void;
}

let eventIdCounter = 0;

const initialJoints: JointState[] = [
  { name: 'base', angle: 0, targetAngle: 0, minAngle: -Math.PI, maxAngle: Math.PI },
  { name: 'shoulder', angle: -0.5, targetAngle: -0.5, minAngle: -Math.PI / 2, maxAngle: Math.PI / 2 },
  { name: 'elbow', angle: 0.8, targetAngle: 0.8, minAngle: -Math.PI * 0.8, maxAngle: Math.PI * 0.8 },
  { name: 'wrist_pitch', angle: -0.3, targetAngle: -0.3, minAngle: -Math.PI / 2, maxAngle: Math.PI / 2 },
  { name: 'wrist_roll', angle: 0, targetAngle: 0, minAngle: -Math.PI, maxAngle: Math.PI },
];

const initialGripper: GripperState = {
  isOpen: true,
  openWidth: 0.08,
  currentWidth: 0.08,
  holdingObject: null,
};

const initialGaze: GazeState = {
  target: 'none',
  confidence: 0,
  timestamp: 0,
  source: 'simulated',
};

const initialGNNGraph = gnnPipeline.computeGraphState('IDLE', 0);
const initialVerificationGate: IntentVerificationGate = {
  pEEG: 0.1,
  pGNN: 0.1,
  cFinal: 0.1,
  isUnlocked: false,
  targetArm: null,
  statusText: 'System Ready. Trigger Motor Imagery (Step 1)',
  epochBufferProgress: 0,
  epochStatus: 'Standby',
};
const initialPhysics = OBJECT_PHYSICS_DATABASE['pen_01'];
const initialVisionStage: VisionPipelineStage = {
  cropReady: false,
  convReady: false,
  poseReady: false,
  forceReady: false,
  activeStage: 0,
};

export const useIntentiaStore = create<IntentiaState>((set, get) => ({
  isRunning: false,
  isPaused: false,
  simulationSpeed: 1,
  inputMode: 'simulation',
  elapsedTime: 0,
  completedTasks: 0,

  cameraMode: 'orbit',
  workflowStep: 1,
  isCameraTransitioning: false,

  selectedDataset: 'R08',
  activePhysioNetAnnotation: null,
  physioNetPlaybackTime: 0,
  isPhysioNetPlaying: false,

  windowModals: {
    visionPhysics: false,
    physioNetTopomap: false,
    gnnConfidence: false,
    robotTelemetry: false,
  },
  isConsoleOpen: true,
  consoleHeight: 180,
  consoleFilter: 'ALL',

  eegData: {},
  eegSignalQuality: 85,
  eegSampleRate: 256,

  gnnGraph: initialGNNGraph,
  verificationGate: initialVerificationGate,
  epochBufferProgress: 0,

  objectPhysics: initialPhysics,
  visionStage: initialVisionStage,
  tactilePressureLive: 0,
  jointTorques: [0.12, 0.45, 0.38, 0.15, 0.08, 0.05],

  currentIntent: null,
  intentHistory: [],

  gazeState: initialGaze,

  detectedObjects: [],
  selectedObjectId: null,
  cameraPreviewActive: false,

  // Left arm
  robotState: 'IDLE',
  previousRobotState: 'IDLE',
  joints: initialJoints.map(j => ({ ...j })),
  gripperState: { ...initialGripper },
  taskProgress: 0,
  graspStrategy: 'none',
  endEffectorPosition: [0, 0.8, 0],

  // Right arm
  rightRobotState: 'IDLE',
  rightJoints: initialJoints.map(j => ({ ...j })),
  rightGripperState: { ...initialGripper },
  rightTaskProgress: 0,
  rightGraspStrategy: 'none',
  rightEndEffectorPosition: [0, 0.8, 0],

  placedObjects: {},

  activeArm: 'left',

  eventLog: [],
  wsConnected: false,

  setCameraMode: (mode) => set({ cameraMode: mode }),
  setWorkflowStep: (step) => set({ workflowStep: step }),
  setIsCameraTransitioning: (trans) => set({ isCameraTransitioning: trans }),

  setSelectedDataset: (runId) => set({ selectedDataset: runId }),
  setActivePhysioNetAnnotation: (annot) => set({ activePhysioNetAnnotation: annot }),
  setPhysioNetPlaybackTime: (time) => set({ physioNetPlaybackTime: time }),
  setIsPhysioNetPlaying: (playing) => set({ isPhysioNetPlaying: playing }),

  setWindowModal: (key, open) =>
    set((s) => ({
      windowModals: { ...s.windowModals, [key]: open },
    })),
  toggleWindowModal: (key) =>
    set((s) => ({
      windowModals: { ...s.windowModals, [key]: !s.windowModals[key] },
    })),
  setIsConsoleOpen: (open) => set({ isConsoleOpen: open }),
  setConsoleHeight: (h) => set({ consoleHeight: Math.max(120, Math.min(450, h)) }),
  setConsoleFilter: (filter) => set({ consoleFilter: filter }),

  setGNNGraph: (graph) => set({ gnnGraph: graph }),
  setVerificationGate: (gate) => set({ verificationGate: gate }),
  setEpochBufferProgress: (progress) => set({ epochBufferProgress: progress }),
  setObjectPhysics: (physics) => set({ objectPhysics: physics }),
  setVisionStage: (stage) => set({ visionStage: stage }),
  setTactilePressureLive: (pressure) => set({ tactilePressureLive: pressure }),
  setJointTorques: (torques) => set({ jointTorques: torques }),

  setRunning: (running) => set({ isRunning: running }),
  setPaused: (paused) => set({ isPaused: paused }),
  setSimulationSpeed: (speed) => set({ simulationSpeed: speed }),
  setInputMode: (mode) => set({ inputMode: mode }),
  setElapsedTime: (time) => set({ elapsedTime: time }),
  incrementCompletedTasks: () => set((s) => ({ completedTasks: s.completedTasks + 1 })),

  updateEEGData: (channel, values) =>
    set((state) => ({
      eegData: { ...state.eegData, [channel]: values },
    })),
  setEEGSignalQuality: (quality) => set({ eegSignalQuality: quality }),

  setCurrentIntent: (intent) => set({ currentIntent: intent }),
  addIntentToHistory: (intent) =>
    set((state) => ({
      intentHistory: [...state.intentHistory.slice(-49), intent],
    })),

  setGazeState: (gaze) => set({ gazeState: gaze }),

  setDetectedObjects: (objects) => set({ detectedObjects: objects }),
  setSelectedObjectId: (id) => set({ selectedObjectId: id }),
  setCameraPreviewActive: (active) => set({ cameraPreviewActive: active }),

  setRobotState: (state) =>
    set((s) => ({
      robotState: state,
      previousRobotState: s.robotState,
    })),
  setJoints: (joints) => set({ joints }),
  setGripperState: (gripper) => set({ gripperState: gripper }),
  setTaskProgress: (progress) => set({ taskProgress: progress }),
  setGraspStrategy: (strategy) => set({ graspStrategy: strategy }),
  setEndEffectorPosition: (pos) => set({ endEffectorPosition: pos }),

  // Right arm actions
  setRightRobotState: (state) => set({ rightRobotState: state }),
  setRightJoints: (joints) => set({ rightJoints: joints }),
  setRightGripperState: (gripper) => set({ rightGripperState: gripper }),
  setRightTaskProgress: (progress) => set({ rightTaskProgress: progress }),
  setRightGraspStrategy: (strategy) => set({ rightGraspStrategy: strategy }),
  setRightEndEffectorPosition: (pos) => set({ rightEndEffectorPosition: pos }),
  setObjectPlaced: (id, pos) =>
    set((s) => ({ placedObjects: { ...s.placedObjects, [id]: pos } })),
  resetObjectPositions: () => set({ placedObjects: {} }),

  setActiveArm: (arm) => set({ activeArm: arm }),

  addEvent: (event) =>
    set((state) => ({
      eventLog: [
        ...state.eventLog.slice(-99),
        {
          ...event,
          id: `evt_${++eventIdCounter}`,
          timestamp: Date.now(),
        },
      ],
    })),
  clearEvents: () => set({ eventLog: [] }),

  setWSConnected: (connected) => set({ wsConnected: connected }),

  resetSimulation: () =>
    set({
      isRunning: false,
      isPaused: false,
      elapsedTime: 0,
      cameraMode: 'orbit',
      workflowStep: 1,
      currentIntent: null,
      intentHistory: [],
      gazeState: { ...initialGaze },
      selectedObjectId: null,
      gnnGraph: initialGNNGraph,
      verificationGate: initialVerificationGate,
      epochBufferProgress: 0,
      objectPhysics: initialPhysics,
      visionStage: initialVisionStage,
      tactilePressureLive: 0,
      robotState: 'IDLE',
      previousRobotState: 'IDLE',
      joints: initialJoints.map(j => ({ ...j })),
      gripperState: { ...initialGripper },
      taskProgress: 0,
      graspStrategy: 'none',
      endEffectorPosition: [0, 0.8, 0],
      rightRobotState: 'IDLE',
      rightJoints: initialJoints.map(j => ({ ...j })),
      rightGripperState: { ...initialGripper },
      rightTaskProgress: 0,
      rightGraspStrategy: 'none',
      rightEndEffectorPosition: [0, 0.8, 0],
      placedObjects: {},
      activeArm: 'left',
      eventLog: [],
    }),
}));
