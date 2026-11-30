// ============================================================
// Grasp Planner — Deterministic grasp templates
// (Future: replace with GNN-based grasp planner)
// ============================================================

import type {
  ObjectClass,
  DetectedObject,
  GraspStrategy,
  GraspPose,
  GraspPlanResult,
  JointState,
} from '../types';

export interface SceneGraph {
  objects: DetectedObject[];
  robotJoints: JointState[];
  robotBasePosition: [number, number, number];
  tableHeight: number;
}

/**
 * Deterministic Grasp Planner
 *
 * THIS IS NOT A TRAINED GNN — it uses predefined grasp templates
 * based on object class and known geometry.
 *
 * Interface designed so a trained GNN can replace this module:
 *   planGrasp(sceneGraph, targetObject, robotState) → GraspPlanResult
 */
export class GraspPlanner {
  /**
   * Plan a grasp for the given target object.
   *
   * @param sceneGraph - Current scene state (objects, robot joints, etc.)
   * @param targetObject - The object to grasp
   * @returns GraspPlanResult with strategy, pose, and confidence
   */
  planGrasp(sceneGraph: SceneGraph, targetObject: DetectedObject): GraspPlanResult {
    switch (targetObject.objectClass) {
      case 'pen':
        return this.planPenGrasp(targetObject, sceneGraph);
      case 'water_bottle':
        return this.planBottleGrasp(targetObject, sceneGraph);
      case 'mug':
        return this.planMugGrasp(targetObject, sceneGraph);
      default:
        return this.planUnknownGrasp(targetObject);
    }
  }

  private planPenGrasp(obj: DetectedObject, scene: SceneGraph): GraspPlanResult {
    // Pen shaft grasp: approach from above, fingers along the shaft
    const graspPoint: [number, number, number] = [
      obj.position[0],
      obj.position[1] + 0.02, // slightly above pen center
      obj.position[2],
    ];

    const graspPose: GraspPose = {
      position: graspPoint,
      rotation: [0, 0, Math.PI / 2], // Align gripper fingers along pen axis
      approachDirection: [0, -1, 0], // Approach from above
      gripperOpenWidth: 0.06,
      gripperCloseWidth: 0.012,
    };

    return {
      success: true,
      strategy: 'pen_shaft_grasp',
      graspPose,
      confidence: 0.92,
      candidates: [graspPose],
    };
  }

  private planBottleGrasp(obj: DetectedObject, scene: SceneGraph): GraspPlanResult {
    // Bottle body grasp: approach from side, grip around body
    const graspHeight = obj.position[1] + obj.dimensions[1] * 0.3; // 30% up from bottom

    const graspPose: GraspPose = {
      position: [obj.position[0], graspHeight, obj.position[2]],
      rotation: [0, 0, 0], // Horizontal grip
      approachDirection: [0, 0, -1],
      gripperOpenWidth: 0.08,
      gripperCloseWidth: obj.dimensions[0] * 0.9, // Close around body
    };

    return {
      success: true,
      strategy: 'bottle_body_grasp',
      graspPose,
      confidence: 0.88,
      candidates: [graspPose],
    };
  }

  private planMugGrasp(obj: DetectedObject, scene: SceneGraph): GraspPlanResult {
    // Mug body grasp (handle grasp is more complex)
    const graspPose: GraspPose = {
      position: [obj.position[0], obj.position[1] + obj.dimensions[1] * 0.4, obj.position[2]],
      rotation: [0, 0, 0],
      approachDirection: [0, 0, -1],
      gripperOpenWidth: 0.08,
      gripperCloseWidth: obj.dimensions[0] * 0.8,
    };

    return {
      success: true,
      strategy: 'mug_body_grasp',
      graspPose,
      confidence: 0.82,
      candidates: [graspPose],
    };
  }

  private planUnknownGrasp(obj: DetectedObject): GraspPlanResult {
    return {
      success: false,
      strategy: 'unknown_fallback',
      graspPose: null,
      confidence: 0,
      failureReason: `No grasp strategy available for object class "${obj.objectClass}". Cannot safely attempt an arbitrary grasp.`,
      candidates: [],
    };
  }
}

export const graspPlanner = new GraspPlanner();
