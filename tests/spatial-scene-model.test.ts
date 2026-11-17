import test from "node:test";
import assert from "node:assert/strict";
import {newScene,makeRectRoom,roomArea,roomBounds,sceneToScreen,screenToScene,sceneToThree,threeToScene,sceneRotationToThree,threeRotationToScene,validateScene,advanceSceneVersion,pointInRoom} from "../workspace/shared/spatial/domain/scene_model.js";

const room=makeRectRoom({id:"engineering",name:"研发室",x:2.5,y:1.25,width:7.5,depth:5.25});
const valid=()=>{
  const s=newScene("sc1","空间");
  s.rooms=[structuredClone(room)];
  s.objects=[{id:"desk1",kind:"desk",roomId:"engineering",position:{x:4,y:3,z:0},size:{width:1.6,depth:0.75,height:0.7},rotation:0,assetId:"builtin:desk",slots:["seat"]}];
  s.placements=[{id:"a1",actorInstanceId:"agent-1",anchorObjectId:"desk1",slot:"seat",avatar2D:"avatar:2d",avatar3D:"avatar:3d"}];
  s.bindings=[{id:"b1",objectId:"desk1",sourceKind:"agent-run",resourceRef:"run:1",projectionId:"run-status",updateMode:"subscription"}];
  return s;
};
test("P0 canonical 2D/3D projection roundtrip with metre coordinates and rotation",()=>{
  const points=[{x:0,y:0,z:0},{x:8.175,y:2.5,z:1.35},{x:-3.2,y:9.4,z:4.8}];
  for(const v of points){
    const screen=sceneToScreen(v,72,{x:100,y:30});
    const floor=screenToScene(screen,72,{x:100,y:30});
    assert.ok(Math.abs(floor.x-v.x)<1e-9 && Math.abs(floor.y-v.y)<1e-9);
    assert.deepEqual(threeToScene(sceneToThree(v)),v);
  }
  assert.ok(Math.abs(threeRotationToScene(sceneRotationToThree(73))-73)<1e-9);
});
test("P0 rectangular room has shared polygon, meters, bounds, and containment",()=>{
  assert.equal(roomArea(room),39.375);
  assert.deepEqual(roomBounds(room),{x:2.5,y:1.25,width:7.5,depth:5.25});
  assert.equal(pointInRoom(room,{x:2.5,y:1.25}),true);
  assert.equal(pointInRoom(room,{x:30,y:30}),false);
});
test("P0 distinct scene/document identities, frozen version contract, and valid actor/device references",()=>{
  const scene=valid();
  const normalized=validateScene(scene);
  assert.deepEqual(normalized,scene);
  assert.notEqual(normalized,scene);
  const updated=advanceSceneVersion(scene);
  assert.equal(updated.version.schema,1);
  assert.equal(updated.version.revision,1);
  assert.equal(scene.version.revision,0);
  assert.equal(updated.placements[0].anchorObjectId,updated.objects[0].id);
  assert.equal(updated.bindings[0].objectId,updated.objects[0].id);
});
test("P0 reject unknown schema, malformed/self-intersecting polygon, and invalid geometry",()=>{
  const old=valid();old.version.schema=9;
  assert.throws(()=>validateScene(old),/版本不兼容/);
  const bow=valid();bow.rooms[0].polygon=[{x:0,y:0},{x:3,y:3},{x:0,y:3},{x:3,y:0}];
  assert.throws(()=>validateScene(bow),/面积不得小于|自相交/);
  const bad=valid();bad.objects[0].position.x=NaN;
  assert.throws(()=>validateScene(bad),/坐标或尺寸无效/);
});
test("P0 fail closed on duplicated identities, missing anchors, and occupied seats",()=>{
  const duplicated=valid();duplicated.rooms.push({...room});
  assert.throws(()=>validateScene(duplicated),/重复 ID/);
  const missing=valid();missing.placements[0].anchorObjectId="gone";
  assert.throws(()=>validateScene(missing),/工位锚点不存在/);
  const seat=valid();seat.placements.push({id:"a2",actorInstanceId:"agent-2",anchorObjectId:"desk1",slot:"seat"});
  assert.throws(()=>validateScene(seat),/重复占用/);
  const agent=valid();agent.placements.push({...agent.placements[0],id:"a2"});
  assert.throws(()=>validateScene(agent),/Agent 不能占用多个工位/);
  const binding=valid();binding.bindings[0].objectId="absent";
  assert.throws(()=>validateScene(binding),/不存在/);
});
test("P0 reject embedded credentials even when inside nested binding",()=>{
  const scene=valid();scene.bindings[0].headers={Authorization:"Bearer forbidden"};
  assert.throws(()=>validateScene(scene),/不能存储凭据/);
});
