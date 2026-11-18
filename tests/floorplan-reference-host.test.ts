import test from "node:test";
import assert from "node:assert/strict";
import {UPSTREAM_FLOORPLANS,referenceOrigin,referenceUrl} from "../workspace/shared/reference_floorplans.js";
test("upstream baselines have two pinned immutable sources",()=>{
 assert.deepEqual(UPSTREAM_FLOORPLANS.map(r=>r.id),["floorplan-3d","floorplan-3d-ai"]);
 assert.ok(UPSTREAM_FLOORPLANS.every(r=>/^[a-f0-9]{40}$/.test(r.commit)));
});
test("original renderer uses a separate local origin, never the Harness origin",()=>{
 const location={hostname:"127.0.0.1",origin:"http://127.0.0.1:5189"};
 assert.equal(referenceUrl("floorplan-3d",location),"http://127.0.0.1:5187/floorplan-3d/index.html");
 assert.equal(referenceUrl("floorplan-3d-ai",location),"http://127.0.0.1:5188/floorplan-3d-ai/index.html");
 assert.equal(referenceOrigin(location,{"floorplan-3d":"http://127.0.0.1:5189"},"floorplan-3d"),null);
 assert.equal(referenceUrl("no-such-thing",location),null);
});
test("two upstream editors must never share a localStorage origin",()=>{
 const host={hostname:"127.0.0.1",origin:"http://127.0.0.1:5189"};
 const shared={"floorplan-3d":"http://127.0.0.1:5188","floorplan-3d-ai":"http://127.0.0.1:5188"};
 assert.equal(referenceUrl("floorplan-3d",host,shared),null);
 assert.equal(referenceUrl("floorplan-3d-ai",host,shared),null);
});
test("production must configure an explicit separate HTTPS origin",()=>{
 const location={hostname:"partme.ai",origin:"https://partme.ai"};
 assert.equal(referenceUrl("floorplan-3d-ai",location),null);
 assert.equal(referenceUrl("floorplan-3d-ai",location,{"floorplan-3d-ai":"https://ai-floorplans.partme.ai"}),"https://ai-floorplans.partme.ai/floorplan-3d-ai/index.html");
 assert.equal(referenceUrl("floorplan-3d-ai",location,{"floorplan-3d-ai":"http://127.0.0.1:5188"}),null);
 assert.equal(referenceUrl("floorplan-3d-ai",location,{"floorplan-3d-ai":"https://partme.ai"}),null);
 assert.equal(referenceUrl("floorplan-3d-ai",location,{"floorplan-3d-ai":"https://floorplans.partme.ai/injection"}),null);
});
