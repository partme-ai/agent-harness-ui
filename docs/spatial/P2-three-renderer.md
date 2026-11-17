# P2 · Shared SceneDocument → Three.js 3D

Status: **3D view implemented and browser-rendered**, 2026-11-17. This is a view layer, not a 3D business system.

- Renderer: \`workspace/shared/spatial/Spatial3D.jsx\` (Three.js \`0.187.0\`, MIT).
- Canonical projection: \`render_projection.js\` consumes validated SceneDocument v1 and preserves sceneId, revision, room/object IDs, placements and DataBinding references.
- Original procedural geometry: floor, translucent walls, desk, meeting table, whiteboard, screen, sofa, shelves, plants and avatar location glyph.
- 2D mode remains the scene editor; 3D mode is **read-only preview** (orbit, zoom, pan, object selection). Rendering does not persist a second scene file.
- Switching views does not increment SceneVersion. BFF events and device content are not simulated.
- WebGL initialization, import or renderer failure should show an explicit 3D error while preserving the underlying local scene. Return to 2D for editing.
- React lazy-loads the 3D bundle only when selected.

## Acceptance and evidence

1. Geometry projector tests assert exact ID/order/version preservation and round-trip positions.
2. TypeScript check and all three viewport builds pass.
3. macOS browser rendered a 6-room 3D office with wall/floor/furniture and room labels; no upstream furniture assets copied.
4. Remaining: mobile GPU stress checks, camera-state continuity over scene reload, full interaction coverage, advanced GLTF/LOD/collision handling and true Agent runtime feeds.

## Design fidelity and source compliance

The floorplan repositories \`wy51ai/floorplan-3d\` and \`faye25tom/floorplan-3d-ai\` are MIT and serve as implementation research. This renderer uses original Partme geometry and no extracted upstream JS/CSS/assets. The BOSS reference uses noncommercial licensing and its assets must not be incorporated without written authorization.

## Phase gate

P3 must use authenticated Agent registry and event/BFF data, not generated mock Agent identities. Binding a screen or whiteboard is a scene configuration change; what it displays must be authorized by the business data owner. One persisted Agent-Job Run and its real event ID is the minimum P3 live acceptance.
