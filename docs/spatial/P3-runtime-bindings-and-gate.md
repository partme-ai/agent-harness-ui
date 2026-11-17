# P3 · Agent / Device Residency and Durable Run Event Integration

**Status: Adapter implemented, real service acceptance BLOCKED** (2026-11-17). Do not treat unit tests or UI screens as a real running Agent.

## Where implemented

- \`scene_commands.js\`: \`assign-actor\`, \`unassign-actor\`, \`bind-device\`, \`unbind-device\` preserve the SceneDocument and stable object/actor references. Occupied seat conflicts rejected; removing a bound object requires confirmation.
- \`runtime_adapter.js\`: reads the **authorized Office projection** for agent identities; reads same-origin \`GET /api/workbench/v1/spatial/capabilities\` for available device source capabilities; subscribes to same-origin \`GET /api/workbench/v1/spatial/events?scene_id=...\` with credentials. No provider credentials in SceneDocument.
- \`SpatialConnections.jsx\`: only lists identities returned by current authorized workspace, allows drag/drop/selected-seat placement, and only permits whitelisted device capability selection. When disconnected, shows "未连接" and no fake Agent.
- \`SpatialEditor.jsx\`: 2D drag/drop of an authorized Agent onto a valid vacant desk/meeting slot, device binding details. 2D and 3D use the same persisted ActorPlacement and DataBinding records.
- \`Spatial3D.jsx\`: draws an avatar anchor in the 3D location; unknown/non-authorized avatar state is grey, not falsely running. Updates use ephemeral runtime projection.
- \`tests/spatial-actor-device-binding.test.ts\` and \`tests/spatial-runtime-adapter.test.ts\`: explicit seat occupancy, credential rejection, event mapping, duplicate/out-of-order protection, stale timeout, device projection, authorized endpoints and SSE cleanup.

## Real Agent-Link source evidence

Inspected local source \`/Users/wandl/workspaces/workspace-agent-fabric/agent-link/apps/agent-link-api-server/src/native/agent.rs\`. It includes the route \`/conversations/{conversation}/agent-runs/{run}/events\`, with durably serialized events \`started\`, \`stream_chunk\`, \`tool_requested\`, \`approval_decided\`, \`tool_completed\`, \`completed\`, \`cancelled\`, \`failed\` and a monotonic numeric event version.

**Important:** This upstream API does NOT currently supply exactly the scene/workspace/actor envelope expected by the UI. An **authenticated BFF/host** must resolve Agent Run to workspace membership and actorInstanceId, authorize access and map event ordering before delivery. Merely having a route in source code does not mean that backend is running or production-ready.

## BFF contract pending implementation

The required capabilities response:

~~~json
{
  "schema_version": 1,
  "capabilities": [{
    "id": "authorized-id",
    "label": "已授权的任务白板",
    "source_kind": "mcp-resource",
    "resource_ref": "project/authorized/tasks",
    "projection_id": "kanban",
    "update_mode": "subscription",
    "object_kinds": ["whiteboard", "screen"]
  }]
}
~~~

The SSE event envelope (illustrative schema, **not** real runtime evidence):

~~~json
{
  "schema_version": 1,
  "source": "durable_agent_run_events",
  "workspace_id": "workspace:1",
  "actor_instance_id": "agent:1",
  "run_id": "run:1",
  "occurred_at": "2026-11-17T07:00:00Z",
  "event": {"type":"tool_completed","version":"9","call_id":"tool:1"}
}
~~~

BFF responsibilities before live acceptance:
1. Derive workspace and actor identity from authenticated session and immutable authorization; no client-supplied tenant override.
2. Resolve a scene's ActorPlacement to authorized registered Agent instances; do not derive identity from untrusted string or SVG node.
3. Read only committed Agent-Link / Agent-Job event sequence, preserve origin Run ID, event ordering and true occurredAt. Reject forged/replayed events.
4. Manage SSE cursors, reconnect, snapshots, 401/403, and event TTL; connections may emit no events even when healthy.
5. DataBinding for a device is a *read authorization*, not a command permission. Whiteboard/meeting controls must use explicit idempotent business command and audit checks.
6. Support revocation: when actor/capability access is removed, retract UI data, clear event projections, and prevent updates.
7. Provide a real sequence: one persistent Agent-Job task -> stored Run/Attempt/Event -> authenticated BFF -> current browser -> 2D+3D placement color and authorized screen binding; inspect end-to-end IDs.

## Actual blocker

At inspection, the Mac contained Agent-Job, Agent-Link and Gateway **source repositories**, but no confirmed running authorized Agent Job/Link service endpoints; existing \`agent-harness-ui\` is a frontend project and lacks a deployed secure Workbench BFF. Current UI shows **not connected** in the normal local preview. This prevents the P3 acceptance criterion "one real Agent-Job event visibly changes a device"; the phase is **not complete**.

**Do not advance to active P4 AI recognition implementation until P3 real-run gate is satisfied**, per the user-requested sequence. P4 implementation planning lives in a separate bounded note.

## Verification

Contract tests cover authorization boundaries, duplicate occupancy, anchored coordinates, event TTL and source provenance; three-view layout and build verified. This is not a standalone service or end-to-end integration test.
