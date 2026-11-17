# P4 · Image-to-Editable Office Import — Gated Design (NOT IMPLEMENTED)

**Prerequisite: P3 real durable event-chain acceptance.** Current P3 is only adapter/UI implementation and has no running BFF/Agent-Job proof. Therefore P4 **is a design backlog, not implemented product functionality**.

Once P3 acceptance succeeds, the following implementation order is proposed.

1. **Source upload & explicit consent** — Accept PNG/JPEG/PDF CAD floor plans separately from ordinary office photographs. Limit pixel count/file size, strip metadata, validate content type and protect tenant access. Never allow raw credential-bearing images to reach a public model without user authorization.
2. **Actual vision extraction** — invoke the user's configured authorized vision model through Agent-Gateway; store model ID, version, prompt policy and tool cost. No "免 Key 智能识别" mock.
3. **Structured SceneDraft** — result must contain wall polygons, room labels, doors, proposed furniture anchors, unit hints and per-field confidence; validate against \`SceneDocument v1\` strict geometry and reference rules.
4. **Scale calibration** — image pixel dimensions do not inherently determine metres; require a known measurement/reference or explicit manual scale. Reject or ask for correction if scale is ambiguous.
5. **Interactive human review** — display visual source next to proposed editable 2D layout, highlight overlapping/unclosed polygons, confidence risks and missing measurements. User must confirm before saving a new scene revision.
6. **Reproducible save / rollback** — use optimistic SceneVersion CAS, never overwrite current scene without approval. Image processing failure must leave the prior scene intact.
7. **Acceptance** — verify exact 2D/3D consistency, safe data lineage and failed-recognition outcomes on independently labeled annotated floor plans; a successful HTTP reply alone is insufficient.

Potential future BFF endpoints (**not deployed**): \`POST /api/workbench/v1/spatial/image-imports\`, \`GET .../{id}\`, \`POST .../{id}/confirm\`. This is architecture only; neither the routes nor AI model calls have been created here.

Sources under \`../research/floorplan-3d\` (MIT), \`../research/floorplan-3d-ai\` (MIT); reference BOSS has custom non-commercial licence. This proposal introduces no copied upstream models, artwork or source code.
