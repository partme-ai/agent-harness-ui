import test from "node:test";
import assert from "node:assert/strict";
import {OFFICE_TEMPLATES,createSceneFromTemplate} from "../workspace/shared/spatial/templates.js";
import {validateScene} from "../workspace/shared/spatial/domain/scene_model.js";
test("P1 twelve distinct reusable office templates remain editable SceneDocument v1",()=>{
 assert.equal(OFFICE_TEMPLATES.length,12);
 assert.equal(new Set(OFFICE_TEMPLATES.map(v=>v.id)).size,12);
 const roomCounts=new Set();
 for(const [i,template] of OFFICE_TEMPLATES.entries()){
  const scene=createSceneFromTemplate(template.id,"office_"+i);
  validateScene(scene);
  roomCounts.add(scene.rooms.length);
  assert.ok(scene.objects.length>0,template.id);
  assert.ok(!scene.placements.length&&!scene.bindings.length,template.id);
 }
 assert.ok(roomCounts.size>=5);
});
test("P1 starter template duplicates into a complete independent scene without Agent claims",()=>{
  const scene=createSceneFromTemplate("ai-studio","own-scene");
  assert.equal(scene.rooms.length,3);
  assert.ok(scene.objects.some(v=>v.kind==="whiteboard"));
  assert.equal(scene.version.revision,0);
  assert.equal(scene.placements.length,0);
  assert.equal(scene.bindings.length,0);
  validateScene(scene);
  const same=createSceneFromTemplate("ai-studio","another");
  assert.notEqual(same.id,scene.id);
  assert.equal(same.rooms[0].id,scene.rooms[0].id);
});
