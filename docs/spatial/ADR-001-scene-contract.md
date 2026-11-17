# ADR-001 · Agent Spatial Workspace SceneDocument v1

Status: **P0 frozen for v1 local compatibility**, 2026-11-17.

## Facts and ownership
- Partme Agent Harness UI owns **geometry and layout**; workspace identity and permissions are provided by the host.
- Agent-PaaS owns agent definitions; Agent-Job owns Run/Node execution; Agent-Link owns event delivery and approval; business MCP servers own source data.
- SceneDocument is **not** a new business database. It carries no credentials, private tokens, chat messages, task-completion claims, or raw business metrics.
- SceneVersion is \`{schema:1,revision:N}\`. Unknown schema is rejected rather than silently coerced. Revisions advance on accepted save (not on camera/selection updates).
- User can duplicate a system template into their own versioned SceneDocument; templates are read-only source assets.

## Canonical coordinate system
- Units: **metres**; 2D floor plane is (x right, y downward); z is height above floor.
- SVG/Canvas map floor x/y linearly with independent camera/scale.
- Three.js world: X=scene.x, Y=scene.z, Z=-scene.y; rotation in scene degrees becomes Three.js Y-axis radians.
- All objects have stable IDs and local logical roomId. View switching must not modify stored transforms, placements, bindings, or revision.
- Rooms are simple polygons (3–80 vertices; no self-intersection). V1 editor creates rectangular rooms, but scene protocol admits nonrectangular polygons.
- Agent occupancy is one actorInstanceId per document, one actor per explicit anchor slot. Moving a seat is **layout only**; it does not execute a Run or change Agent permissions.
- DataBinding contains sourceKind/resourceRef/projectionId/updateMode. A binding does not imply the source is connected; runtime status must be loaded and authorized separately.

## Persistence and authority
P1 will use explicit **local draft** persistence in browser storage with revision preconditions, export and import; never claim tenant-wide sync or multi-user concurrency. Production service persistence remains a separate authorized BFF integration. Cross-device editing requires server-side CAS and conflict resolution.

## Event and device handoff for P3
When connected to real services, authorized snapshot or subscription events should identify workspaceId, actorInstanceId/objectId, runId, eventId, occurredAt and provenance. Visual projections are ephemeral and must expire; absence of evidence means unknown, never success. MCP Tool ACK is not business completion, and whiteboards must not mutate task terminal state directly.

## Source attribution
- \`../research/floorplan-3d\` and \`../research/floorplan-3d-ai\` (MIT) are research references for editing, 2D/3D projection and import. Upstream attribution is retained in their cloned repositories. No copied code or 3D assets in this P0 implementation.
- \`../research/workstation-BOSS\` is **non-commercial**; its JS/CSS/artwork must not be copied into this product.
