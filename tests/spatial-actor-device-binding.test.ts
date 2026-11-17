import test from "node:test";
import assert from "node:assert/strict";
import {createSceneFromTemplate} from "../workspace/shared/spatial/templates.js";
import {applySceneCommand} from "../workspace/shared/spatial/scene_commands.js";

test("P3 real identity placement is a seat relationship, not a second Agent definition",()=>{
 const scene=createSceneFromTemplate("ai-studio","room");
 const seat1=scene.objects.find(o=>o.kind==="desk");
 const seat2=scene.objects.filter(o=>o.kind==="desk")[1];
 const first=applySceneCommand(scene,{type:"assign-actor",id:"a",actorInstanceId:"agent:prod-01",anchorObjectId:seat1.id,slot:"seat"});
 assert.deepEqual(first.placements[0],{id:"a",actorInstanceId:"agent:prod-01",anchorObjectId:seat1.id,slot:"seat"});
 const moved=applySceneCommand(first,{type:"assign-actor",id:"b",actorInstanceId:"agent:prod-01",anchorObjectId:seat2.id,slot:"seat"});
 assert.equal(moved.placements.length,1);
 assert.equal(moved.placements[0].anchorObjectId,seat2.id);
 assert.equal(moved.bindings.length,0);
 assert.equal(scene.placements.length,0);
 assert.throws(()=>applySceneCommand(moved,{type:"assign-actor",id:"c",actorInstanceId:"agent:prod-02",anchorObjectId:seat2.id,slot:"seat"}),/占用/);
});
test("P3 only supported physical equipment can bind authorized catalog resources",()=>{
 const scene=createSceneFromTemplate("ai-studio","room");
 const board=scene.objects.find(o=>o.kind==="whiteboard");
 const capability={sourceKind:"mcp-resource",resourceRef:"project/graph/tasks",projectionId:"kanban",updateMode:"subscription"};
 const bound=applySceneCommand(scene,{type:"bind-device",objectId:board.id,capability,id:"b"});
 assert.equal(bound.bindings[0].objectId,board.id);
 assert.equal(bound.bindings[0].resourceRef,"project/graph/tasks");
 const unbound=applySceneCommand(bound,{type:"unbind-device",bindingId:"b"});
 assert.equal(unbound.bindings.length,0);
 const desk=scene.objects.find(o=>o.kind==="desk");
 assert.throws(()=>applySceneCommand(scene,{type:"bind-device",objectId:desk.id,capability}),/不支持/);
 assert.throws(()=>applySceneCommand(scene,{type:"bind-device",objectId:board.id,capability:{...capability,headers:{Authorization:"secret"}}}),/不能存储凭据/);
});
