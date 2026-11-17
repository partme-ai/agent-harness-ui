import {loadOfficeProjection} from "../office_projection.js";
export const SPATIAL_CAPABILITIES_ENDPOINT="/api/workbench/v1/spatial/capabilities";
export const SPATIAL_EVENTS_ENDPOINT="/api/workbench/v1/spatial/events";
const SOURCES=new Set(["agent-run","mcp-resource","workflow","business-metric"]);
const UPDATES=new Set(["snapshot","subscription"]);
const DEVICE_TYPES=new Set(["whiteboard","screen","meeting-table"]);
const EVENT_TYPES=new Set(["started","stream_chunk","tool_requested","approval_decided","tool_completed","completed","cancelled","failed"]);
const idPattern=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
export class SpatialConnectionError extends Error {
  constructor(code,message){super(message);this.name="SpatialConnectionError";this.code=code;}
}
const fail=(condition,code,message)=>{
  if(!condition)throw new SpatialConnectionError(code,message);
};
function signedId(value,name){
  fail(typeof value==="string"&&idPattern.test(value),"BAD_EVENT","非法"+name);
  return value;
}
export async function loadAuthorizedAgents(options={}){
  const office=await loadOfficeProjection(options);
  fail(!office.stale,"STALE","工作台身份快照已过期，不能分配 Agent");
  return office.departments.flatMap(group=>group.actors.filter(actor=>actor.kind==="agent").map(actor=>({
    actorInstanceId:actor.id,name:actor.name,role:actor.role,departmentId:group.id,source:office.source,
  })));
}
export async function loadAuthorizedDeviceCapabilities({fetchImpl=globalThis.fetch,signal}={}){
  let response;
  try{
    response=await fetchImpl(SPATIAL_CAPABILITIES_ENDPOINT,{method:"GET",credentials:"same-origin",cache:"no-store",
      headers:{Accept:"application/json"},signal});
  }catch(err){
    if(err?.name==="AbortError")throw err;
    throw new SpatialConnectionError("NOT_CONNECTED","业务能力目录未连接");
  }
  if(!response.ok){
    if([401,403].includes(response.status))throw new SpatialConnectionError("FORBIDDEN","当前工作空间没有绑定权限");
    throw new SpatialConnectionError("NOT_CONNECTED","业务能力目录未连接");
  }
  let document;
  try{document=await response.json();}catch{throw new SpatialConnectionError("INVALID","能力目录数据无效");}
  fail(document?.schema_version===1&&Array.isArray(document.capabilities)&&document.capabilities.length<=100,"INVALID","能力目录结构无效");
  const ids=new Set();
  return document.capabilities.map(c=>{
    fail(c&&typeof c==="object"&&typeof c.id==="string"&&idPattern.test(c.id)&&!ids.has(c.id),"INVALID","能力项标识无效");
    ids.add(c.id);
    fail(SOURCES.has(c.source_kind)&&UPDATES.has(c.update_mode),"INVALID","能力类型无效");
    fail(typeof c.resource_ref==="string"&&c.resource_ref.length>0&&c.resource_ref.length<=500,"INVALID","资源引用无效");
    fail(typeof c.projection_id==="string"&&c.projection_id.length>0&&c.projection_id.length<=160,"INVALID","投影引用无效");
    fail(Array.isArray(c.object_kinds)&&c.object_kinds.length>0&&c.object_kinds.every(k=>DEVICE_TYPES.has(k)),"INVALID","绑定设备范围无效");
    return {id:c.id,label:String(c.label||c.id).slice(0,100),objectKinds:[...c.object_kinds],
      sourceKind:c.source_kind,resourceRef:c.resource_ref,projectionId:c.projection_id,updateMode:c.update_mode};
  });
}
/**
 * Authorized Workbench BFF must map Agent-Link's durable event sequence to
 * actor_instance_id, workspace_id and occurred_at. Never trust a raw client event.
 */
export function normalizeSpatialRunEvent(payload,now=Date.now()){
  fail(payload&&payload.schema_version===1&&payload.source==="durable_agent_run_events","BAD_EVENT","事件来源不可信");
  const actorInstanceId=signedId(payload.actor_instance_id,"Agent 标识");
  const workspaceId=signedId(payload.workspace_id,"工作空间");
  const runId=signedId(payload.run_id,"Run ID");
  const type=payload.event?.type;
  fail(EVENT_TYPES.has(type),"BAD_EVENT","未知 Run 事件");
  const seq=payload.event?.version;
  fail(typeof seq==="string"&&/^[1-9][0-9]{0,18}$/.test(seq)&&BigInt(seq)<=BigInt("9223372036854775807"),"BAD_EVENT","事件序号无效");
  const observedAt=Date.parse(payload.occurred_at);
  fail(Number.isFinite(observedAt),"BAD_EVENT","事件时间无效");
  const stale=observedAt>now+30000||now-observedAt>90000;
  const waiting=type==="tool_requested" && typeof payload.event.approval_id==="string" && !!payload.event.approval_id;
  let state=type==="started"||type==="stream_chunk"||type==="tool_completed"?"running":
    waiting||type==="approval_decided"?"waiting":type==="tool_requested"?"running":
    type==="completed"?"completed":type==="failed"?"failed":type==="cancelled"?"cancelled":"unknown";
  if(stale)state="unknown";
  return {workspaceId,actorInstanceId,runId,eventVersion:seq,eventRef:runId+"@"+seq,
    type,state,observedAt:payload.occurred_at,stale,source:"durable_agent_run_events"};
}
export function reduceSpatialRuntime(current,event,authorizedActors,workspaceId){
  if(event.workspaceId!==workspaceId||!authorizedActors.has(event.actorInstanceId))return current;
  const next={...current},before=next[event.actorInstanceId];
  // A new Run must explicitly start after the previously observed Run.
  // Within a Run ignore replayed and out-of-order durable event versions.
  if(before){
    if(before.runId===event.runId&&BigInt(event.eventVersion)<=BigInt(before.eventVersion))return current;
    if(before.runId!==event.runId &&
      (event.type!=="started"||Date.parse(event.observedAt)<=Date.parse(before.observedAt)))return current;
  }
  next[event.actorInstanceId]={...event};
  return next;
}
/** Expire live-looking states when no new authoritative events arrive. */
export function expireSpatialRuntime(current, now=Date.now()){
  let changed=false;
  const next={...current};
  for(const [actor,event] of Object.entries(current)){
    const age=now-Date.parse(event.observedAt);
    if((age>90000||age< -30000)&&event.state!=="unknown"){
      next[actor]={...event,state:"unknown",stale:true};
      changed=true;
    }
  }
  return changed?next:current;
}
export function eventDeviceProjection(document,runtime){
  return document.bindings.flatMap(binding=>{
    if(binding.sourceKind!=="agent-run")return [];
    const events=Object.values(runtime).filter(event=>event.runId===binding.resourceRef);
    if(!events.length)return [];
    const latest=events.sort((a,b)=>BigInt(b.eventVersion)>BigInt(a.eventVersion)?1:-1)[0];
    return [{objectId:binding.objectId,bindingId:binding.id,projectionId:binding.projectionId,
      state:latest.state,eventRef:latest.eventRef,source:latest.source}];
  });
}
/** This does not fabricate Run events when no server exists. */
export function subscribeSpatialRunEvents(sceneId,onEvent,onError,{EventSourceImpl=globalThis.EventSource}={}){
  signedId(sceneId,"Scene ID");
  fail(typeof EventSourceImpl==="function","NOT_CONNECTED","当前环境不支持实时事件流");
  const url=SPATIAL_EVENTS_ENDPOINT+"?scene_id="+encodeURIComponent(sceneId);
  const events=new EventSourceImpl(url,{withCredentials:true});
  events.onmessage=message=>{
    try{onEvent(normalizeSpatialRunEvent(JSON.parse(message.data)));}catch(err){onError(err);}
  };
  events.onerror=()=>onError(new SpatialConnectionError("DISCONNECTED","空间执行事件服务未连接"));
  return ()=>events.close();
}
