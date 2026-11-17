import test from "node:test";
import assert from "node:assert/strict";
import {projectSceneTo3D} from "../workspace/shared/spatial/render_projection.js";
import {createSceneFromTemplate} from "../workspace/shared/spatial/templates.js";
import {sceneToThree,threeToScene} from "../workspace/shared/spatial/domain/scene_model.js";
test("P2 2D/3D projection share one SceneDocument revision, polygon and object ids",()=>{
  const source=createSceneFromTemplate("ai-studio","scene-spatial");
  const snapshot=JSON.stringify(source);
  const projected=projectSceneTo3D(source);
  assert.equal(projected.sceneId,source.id);
  assert.deepEqual(projected.version,source.version);
  assert.deepEqual(projected.rooms.map(r=>r.id),source.rooms.map(r=>r.id));
  assert.deepEqual(projected.objects.map(o=>o.id),source.objects.map(o=>o.id));
  for(const [index,obj] of source.objects.entries()){
    assert.deepEqual(threeToScene(projected.objects[index].position),obj.position);
    assert.deepEqual(projected.objects[index].slots,obj.slots);
  }
  for(const [index,room] of source.rooms.entries()){
    assert.deepEqual(projected.rooms[index].polygon.map(v=>threeToScene(v)).map(({x,y})=>({x,y})),room.polygon);
    assert.equal(projected.rooms[index].walls.length,room.polygon.length);
  }
  assert.equal(JSON.stringify(source),snapshot);
});
test("P2 actor placement and device bindings survive 3D renderer without duplicated runtime state",()=>{
  const scene=createSceneFromTemplate("ai-studio","scene-2");
  const desk=scene.objects.find(o=>o.kind==="desk");
  scene.placements.push({id:"placement1",actorInstanceId:"agent:real-1",anchorObjectId:desk.id,slot:"seat"});
  const board=scene.objects.find(o=>o.kind==="whiteboard");
  scene.bindings.push({id:"binding1",objectId:board.id,sourceKind:"mcp-resource",resourceRef:"projects/tickets",projectionId:"kanban",updateMode:"subscription"});
  const projected=projectSceneTo3D(scene);
  assert.equal(projected.placements[0].actorInstanceId,"agent:real-1");
  assert.deepEqual(projected.placements[0].worldAnchor,sceneToThree(desk.position));
  assert.equal(projected.bindings[0].objectId,board.id);
  assert.equal(projected.bindings[0].resourceRef,"projects/tickets");
});
