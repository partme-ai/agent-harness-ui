import test from "node:test";
import assert from "node:assert/strict";
import {newScene,roomBounds,validateScene} from "../workspace/shared/spatial/domain/scene_model.js";
import {applySceneCommand,moveToAbsoluteRoom,SceneCommandError} from "../workspace/shared/spatial/scene_commands.js";
const base=()=>{
 let s=newScene("office");
 s=applySceneCommand(s,{type:"add-room",id:"r1",name:"工程部",x:1,y:1,width:5,depth:4});
 s=applySceneCommand(s,{type:"add-room",id:"r2",name:"会议室",x:7,y:1,width:5,depth:4});
 s=applySceneCommand(s,{type:"add-object",id:"desk1",kind:"desk",roomId:"r1",x:2.5,y:2.5});
 return s;
};
test("P1 pure room/object commands keep stable ids and leave original untouched",()=>{
 const s=base();
 const moved=applySceneCommand(s,{type:"move-room",roomId:"r1",dx:2,dy:0.5});
 assert.equal(s.rooms[0].polygon[0].x,1);
 assert.equal(moved.rooms[0].polygon[0].x,3);
 assert.equal(moved.objects[0].position.x,4.5);
 assert.equal(moved.objects[0].id,"desk1");
 assert.equal(moved.version.revision,0);
 assert.deepEqual(moveToAbsoluteRoom(s,"r1",3,1.5),moved);
});
test("P1 room resizing maintains furniture relative position and scene validation",()=>{
 const s=base();
 const resized=applySceneCommand(s,{type:"resize-room",roomId:"r1",width:10,depth:8});
 assert.equal(roomBounds(resized.rooms[0]).width,10);
 assert.equal(resized.objects[0].position.x,4);
 assert.equal(resized.objects[0].position.y,4);
 validateScene(resized);
});
test("P1 object placement, rotation and cross-room move work without modifying Agent state",()=>{
 const s=base(),r=applySceneCommand(s,{type:"rotate-object",objectId:"desk1",degrees:90});
 assert.equal(r.objects[0].rotation,90);
 const t=applySceneCommand(r,{type:"move-object",objectId:"desk1",x:8,y:2});
 assert.equal(t.objects[0].roomId,"r2");
 assert.equal(t.objects[0].id,"desk1");
 assert.equal(t.objects[0].rotation,90);
 assert.throws(()=>applySceneCommand(t,{type:"move-object",objectId:"desk1",x:300,y:300}),/不能放在办公室外/);
});
test("P1 explicit cascade on linked object deletion; cannot silently lose actor binding",()=>{
 const s=base();
 s.placements=[{id:"placement1",actorInstanceId:"agentA",anchorObjectId:"desk1",slot:"seat"}];
 s.bindings=[{id:"binding1",objectId:"desk1",sourceKind:"agent-run",resourceRef:"run:A",projectionId:"p",updateMode:"snapshot"}];
 assert.throws(()=>applySceneCommand(s,{type:"delete-object",objectId:"desk1"}),/须确认移除/);
 const cleared=applySceneCommand(s,{type:"delete-object",objectId:"desk1",confirm:true});
 assert.equal(cleared.objects.length,0);
 assert.equal(cleared.bindings.length,0);
 assert.equal(cleared.placements.length,0);
});
