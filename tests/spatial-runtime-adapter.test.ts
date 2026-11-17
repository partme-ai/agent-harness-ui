import test from "node:test";
import assert from "node:assert/strict";
import {normalizeSpatialRunEvent,reduceSpatialRuntime,expireSpatialRuntime,eventDeviceProjection,loadAuthorizedDeviceCapabilities,subscribeSpatialRunEvents} from "../workspace/shared/spatial/runtime_adapter.js";
import {createSceneFromTemplate} from "../workspace/shared/spatial/templates.js";
const now=Date.parse("2026-11-17T07:00:00Z");
const fixture=(seq,type="started")=>({
 schema_version:1,source:"durable_agent_run_events",actor_instance_id:"agent:real-1",workspace_id:"workspace:1",
 run_id:"run:1",event:{type,version:String(seq)},occurred_at:new Date(now-1000).toISOString(),
});
test("P3 maps actual Agent-Link event type and numeric version into read-only spatial event",()=>{
 const started=normalizeSpatialRunEvent(fixture(1),now);
 assert.equal(started.state,"running");
 assert.equal(started.eventRef,"run:1@1");
 const queued=fixture(2,"tool_requested");queued.event.approval_id="approval:1";
 assert.equal(normalizeSpatialRunEvent(queued,now).state,"waiting");
 assert.equal(normalizeSpatialRunEvent(fixture(4,"completed"),now).state,"completed");
 assert.equal(normalizeSpatialRunEvent(fixture(5,"failed"),now).state,"failed");
 const stale=normalizeSpatialRunEvent(fixture(6),now+500000);
 assert.equal(stale.state,"unknown");
});
test("P3 rejects untrusted and malformed event sources and bad versions",()=>{
 const forged=fixture(1);forged.source="browser-demo";
 assert.throws(()=>normalizeSpatialRunEvent(forged,now),/事件来源不可信/);
 const broken=fixture(1);broken.event.version="1.5";
 assert.throws(()=>normalizeSpatialRunEvent(broken,now),/事件序号无效/);
});
test("P3 reducer filters unauthorized actors, wrong workspace, replay and event reordering",()=>{
 const allowed=new Set(["agent:real-1"]);
 let current={};
 const first=normalizeSpatialRunEvent(fixture(2),now);
 current=reduceSpatialRuntime(current,first,allowed,"workspace:1");
 assert.equal(Object.keys(current).length,1);
 assert.strictEqual(reduceSpatialRuntime(current,first,allowed,"workspace:1"),current);
 assert.strictEqual(reduceSpatialRuntime(current,normalizeSpatialRunEvent(fixture(1),now),allowed,"workspace:1"),current);
 assert.strictEqual(reduceSpatialRuntime(current,first,allowed,"wrong"),current);
 const forged=fixture(3);forged.actor_instance_id="agent:someone-else";
 assert.strictEqual(reduceSpatialRuntime(current,normalizeSpatialRunEvent(forged,now),allowed,"workspace:1"),current);
});
test("P3 stale transport timeouts revoke live status while retaining audit event, cross-run replay ignored",()=>{
  const allowed=new Set(["agent:real-1"]);
  const event=normalizeSpatialRunEvent(fixture(2),now);
  const original=reduceSpatialRuntime({},event,allowed,"workspace:1");
  assert.strictEqual(expireSpatialRuntime(original,now),original);
  const expired=expireSpatialRuntime(original,now+100000);
  assert.equal(expired["agent:real-1"].state,"unknown");
  assert.equal(expired["agent:real-1"].eventRef,event.eventRef);
  const anotherRun={...fixture(1),run_id:"run:another",occurred_at:new Date(now-1500).toISOString()};
  assert.strictEqual(reduceSpatialRuntime(original,normalizeSpatialRunEvent(anotherRun,now),allowed,"workspace:1"),original);
  anotherRun.occurred_at=new Date(now).toISOString();
  const newer=reduceSpatialRuntime(original,normalizeSpatialRunEvent(anotherRun,now),allowed,"workspace:1");
  assert.equal(newer["agent:real-1"].runId,"run:another");
});
test("P3 dynamic whiteboard from a subscribed run uses only committed event reference",()=>{
 const scene=createSceneFromTemplate("ai-studio","scene1");
 const board=scene.objects.find(o=>o.kind==="whiteboard");
 scene.bindings=[{id:"b1",objectId:board.id,sourceKind:"agent-run",resourceRef:"run:1",projectionId:"status",updateMode:"subscription"}];
 const event=normalizeSpatialRunEvent(fixture(2,"tool_completed"),now);
 const overlays=eventDeviceProjection(scene,{"agent:real-1":event});
 assert.equal(overlays.length,1);
 assert.equal(overlays[0].eventRef,"run:1@2");
 assert.equal(overlays[0].state,"running");
});
test("P3 authorized capability list is read only and requires same-origin session",async()=>{
 let req;
 const list=await loadAuthorizedDeviceCapabilities({fetchImpl:async(url,options)=>{
   req={url,options};
   return {ok:true,json:async()=>({schema_version:1,capabilities:[{id:"resource-1",label:"会议议程",
    source_kind:"mcp-resource",resource_ref:"project/meetings",projection_id:"meeting",update_mode:"snapshot",object_kinds:["screen","meeting-table"]}]})};
 }});
 assert.equal(list.length,1);
 assert.equal(req.options.credentials,"same-origin");
 assert.equal(req.options.method,"GET");
 assert.equal(list[0].objectKinds.includes("screen"),true);
});
test("P3 SSE subscription only accepts authorized BFF path, closes and never generates mock events",()=>{
 let instance;
 class FakeEventSource {
  constructor(url,options){this.url=url;this.options=options;instance=this;}
  close(){this.closed=true;}
 }
 const received=[],issues=[];
 const unsubscribe=subscribeSpatialRunEvents("scene-1",event=>received.push(event),error=>issues.push(error),{EventSourceImpl:FakeEventSource});
 assert.equal(instance.url,"/api/workbench/v1/spatial/events?scene_id=scene-1");
 assert.equal(instance.options.withCredentials,true);
 instance.onmessage({data:JSON.stringify(fixture(1))});
 assert.equal(received.length,1);
 unsubscribe();
 assert.equal(instance.closed,true);
 assert.equal(issues.length,0);
});
