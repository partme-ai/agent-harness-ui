/**
 * Stable Agent Spatial Workspace v1 protocol types.
 * All coordinates in metres. Canonical plane (x right, y down), z up.
 * These definitions intentionally exclude runtime status and credentials.
 */
export interface SceneVersion {
  schema: 1;
  revision: number;
}
export interface SpatialPoint {
  x: number;
  y: number;
}
export interface SpatialPosition extends SpatialPoint {
  z: number;
}
export interface Room {
  id: string;
  name: string;
  polygon: SpatialPoint[];
  wallHeight: number;
  floor: \`#\${string}\`;
}
export type SceneObjectKind =
  | "desk" | "meeting-table" | "whiteboard" | "screen" | "chair" | "sofa"
  | "cabinet" | "plant" | "shelf" | "door" | "furniture";
export interface SceneObject {
  id: string;
  kind: SceneObjectKind;
  roomId: string;
  position: SpatialPosition;
  size: { width: number; depth: number; height: number };
  /** Clockwise rotation in the canonical top-down XY plane, in degrees. */
  rotation: number;
  assetId: string;
  /** Explicit placement slots such as 'seat' or 'speaker'. */
  slots: string[];
}
export interface ActorPlacement {
  id: string;
  actorInstanceId: string;
  anchorObjectId: string;
  slot: string;
  avatar2D?: string;
  avatar3D?: string;
}
export interface DataBinding {
  id: string;
  objectId: string;
  sourceKind: "agent-run" | "mcp-resource" | "workflow" | "business-metric";
  resourceRef: string;
  projectionId: string;
  updateMode: "snapshot" | "subscription";
}
export interface SceneDocument {
  id: string;
  name: string;
  templateId: string | null;
  version: SceneVersion;
  units: "m";
  rooms: Room[];
  objects: SceneObject[];
  placements: ActorPlacement[];
  bindings: DataBinding[];
}
export interface SpatialRunProjection {
  actorInstanceId: string;
  runId: string;
  eventId: string;
  state: "queued" | "running" | "waiting" | "failed" | "completed" | "unknown";
  observedAt: string;
}
