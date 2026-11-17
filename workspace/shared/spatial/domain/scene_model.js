/**
 * Agent Spatial Workspace canonical scene contract v1.
 *
 * Coordinates: metres, floor-plane x=right, y=down (plan), z=height.
 * Three.js: X=x, Y=z, Z=-y; renderer choice never changes a stored value.
 * No Agent credentials, runtime claims or business data are stored in scenes.
 */
export const SCENE_SCHEMA_VERSION = 1;
export const SCENE_UNITS = "m";
export const OBJECT_KINDS = Object.freeze([
  "desk", "meeting-table", "whiteboard", "screen", "chair", "sofa",
  "cabinet", "plant", "shelf", "door", "furniture"
]);
export const DEVICE_KINDS = Object.freeze(["meeting-table", "whiteboard", "screen"]);
export const BINDING_SOURCE_KINDS = Object.freeze(["agent-run", "mcp-resource", "workflow", "business-metric"]);
export const UPDATE_MODES = Object.freeze(["snapshot", "subscription"]);
const KINDS = new Set(OBJECT_KINDS);
const SOURCES = new Set(BINDING_SOURCE_KINDS);
const UPDATES = new Set(UPDATE_MODES);
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/;
const isRecord = v => v !== null && typeof v === "object" && !Array.isArray(v);
const isNumber = n => Number.isFinite(n) && Math.abs(n) <= 10000;

export class SceneValidationError extends Error {
  constructor(message, path) {
    super(message + (path ? ": " + path : ""));
    this.name = "SceneValidationError";
    this.path = path;
  }
}
function ensure(condition, message, path) {
  if (!condition) throw new SceneValidationError(message, path);
}
function id(value, path) {
  ensure(typeof value === "string" && idPattern.test(value), "无效的稳定 ID", path);
  return value;
}
function string(value, path, max = 140) {
  ensure(typeof value === "string" && !!value.trim() && value.length <= max, "无效的文本字段", path);
  return value;
}
function finite(value, path, min = -10000, max = 10000) {
  ensure(isNumber(value) && value >= min && value <= max, "坐标或尺寸无效", path);
  return value;
}
function point(value, path) {
  ensure(isRecord(value), "无效的二维点", path);
  return {x: finite(value.x, path + ".x"), y: finite(value.y, path + ".y")};
}
function signedArea(points) {
  return points.reduce((s, p, i) => {
    const q = points[(i + 1) % points.length];
    return s + p.x * q.y - q.x * p.y;
  }, 0) / 2;
}
function cross(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}
function onSegment(a, b, c) {
  return Math.min(a.x, b.x) <= c.x && c.x <= Math.max(a.x, b.x)
    && Math.min(a.y, b.y) <= c.y && c.y <= Math.max(a.y, b.y);
}
function intersects(a, b, c, d) {
  const e = 1e-9;
  const s1 = cross(a,b,c), s2 = cross(a,b,d), s3 = cross(c,d,a), s4 = cross(c,d,b);
  if (s1 * s2 < -e && s3 * s4 < -e) return true;
  return (Math.abs(s1) < e && onSegment(a,b,c)) ||
    (Math.abs(s2) < e && onSegment(a,b,d)) ||
    (Math.abs(s3) < e && onSegment(c,d,a)) ||
    (Math.abs(s4) < e && onSegment(c,d,b));
}
export function validateRoomPolygon(points, path = "room.polygon") {
  ensure(Array.isArray(points) && points.length >= 3 && points.length <= 80,
    "房间多边形需包含 3–80 个顶点", path);
  const vertices = points.map((p,i) => point(p, path+"."+i));
  ensure(Math.abs(signedArea(vertices)) >= 0.25, "房间面积不得小于 0.25 平方米", path);
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i], b = vertices[(i+1)%vertices.length];
    ensure(Math.hypot(a.x-b.x, a.y-b.y) > 0.001, "房间边不能为零", path);
    for (let j = i+1; j < vertices.length; j++) {
      if (j === i+1 || i === 0 && j === vertices.length-1) continue;
      if (intersects(a,b,vertices[j],vertices[(j+1)%vertices.length])) {
        throw new SceneValidationError("房间轮廓不可自相交", path);
      }
    }
  }
  return vertices;
}
export function roomArea(room) {
  return Math.abs(signedArea(room.polygon));
}
export function roomBounds(room) {
  const xs = room.polygon.map(p=>p.x), ys = room.polygon.map(p=>p.y);
  return {x:Math.min(...xs), y:Math.min(...ys), width:Math.max(...xs)-Math.min(...xs), depth:Math.max(...ys)-Math.min(...ys)};
}
export function pointInRoom(room, p) {
  const vertices=room.polygon, n=vertices.length;
  let inside=false;
  for(let i=0,j=n-1;i<n;j=i++){
    const a=vertices[i], b=vertices[j];
    if(Math.abs(cross(a,b,p))<1e-8 && onSegment(a,b,p))return true;
    if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
}
export function makeRectRoom({id:roomId,name,x,y,width,depth,height=2.8,floor="#eff4fb"}) {
  id(roomId, "room.id"); string(name,"room.name");
  finite(x,"room.x");finite(y,"room.y");finite(width,"room.width",0.5);
  finite(depth,"room.depth",0.5);
  return {id:roomId,name,polygon:[{x,y},{x:x+width,y},{x:x+width,y:y+depth},{x,y:y+depth}],wallHeight:height,floor};
}
export function sceneToScreen(point, scale, origin={x:0,y:0}) {
  finite(scale,"render.scale",0.01,10000);
  return {x:origin.x+point.x*scale,y:origin.y+point.y*scale};
}
export function screenToScene(point, scale, origin={x:0,y:0}) {
  finite(scale,"render.scale",0.01,10000);
  return {x:(point.x-origin.x)/scale,y:(point.y-origin.y)/scale};
}
export function sceneToThree(position) {
  return {x:position.x,y:position.z??0,z:-position.y};
}
export function threeToScene(position) {
  return {x:position.x,y:-position.z,z:position.y};
}
export function sceneRotationToThree(degrees) {
  finite(degrees,"rotation", -36000,36000);
  return degrees*Math.PI/180;
}
export function threeRotationToScene(radians) {
  finite(radians,"radians", -1000,1000);
  return radians*180/Math.PI;
}
function safeUnique(rows, path) {
  ensure(Array.isArray(rows) && rows.length<=1200, "列表无效或超长", path);
  const seen=new Set();
  for(const [i,row] of rows.entries()){
    ensure(isRecord(row),"对象无效",path+"."+i);
    id(row.id,path+"."+i+".id");
    ensure(!seen.has(row.id),"重复 ID",path+"."+i);
    seen.add(row.id);
  }
  return seen;
}
function allowColor(value,path) {
  ensure(typeof value==="string" && /^#[0-9a-fA-F]{6}$/.test(value),"颜色必须是 #RRGGBB",path);
}
function noCredentialFields(obj,path) {
  // Reject secrets, not merely strip them silently, including nested properties.
  const forbidden=/^(?:api[-_]?key|secret|password|access[-_]?token|credential|authorization|private[-_]?key|headers)$/i;
  const walk=(v,at,depth)=>{
    ensure(depth<=16,"对象嵌套过深",at);
    if(!isRecord(v)&&!Array.isArray(v))return;
    for(const [key,value] of Object.entries(v)){
      ensure(!forbidden.test(key),"场景不能存储凭据",at+"."+key);
      walk(value,at+"."+key,depth+1);
    }
  };
  walk(obj,path,0);
}
export function validateScene(scene) {
  ensure(isRecord(scene),"场景必须是对象","scene");
  noCredentialFields(scene,"scene");
  id(scene.id,"scene.id");
  string(scene.name,"scene.name");
  ensure(isRecord(scene.version) &&
    scene.version.schema === SCENE_SCHEMA_VERSION &&
    Number.isSafeInteger(scene.version.revision) && scene.version.revision>=0,
    "场景版本不兼容","scene.version");
  ensure(scene.units===SCENE_UNITS,"统一坐标单位必须是米","scene.units");
  if(scene.templateId!==null && scene.templateId!==undefined)id(scene.templateId,"scene.templateId");
  const roomIds=safeUnique(scene.rooms,"scene.rooms");
  ensure(scene.rooms.length<=80,"房间数量超过 80","scene.rooms");
  for(const room of scene.rooms){
    string(room.name,"room.name",80);
    validateRoomPolygon(room.polygon,"room."+room.id+".polygon");
    finite(room.wallHeight,"room.wallHeight",1.8,9);
    allowColor(room.floor,"room.floor");
  }
  const objectIds=safeUnique(scene.objects,"scene.objects");
  for(const obj of scene.objects){
    ensure(roomIds.has(obj.roomId),"对象引用了不存在的房间",obj.id+".roomId");
    ensure(KINDS.has(obj.kind),"未知空间设备类型",obj.id+".kind");
    ensure(isRecord(obj.position) && isRecord(obj.size),"对象位置或尺寸无效",obj.id);
    finite(obj.position.x,obj.id+".position.x");
    finite(obj.position.y,obj.id+".position.y");
    finite(obj.position.z,obj.id+".position.z",0,9);
    finite(obj.size.width,obj.id+".size.width",0.1,20);
    finite(obj.size.depth,obj.id+".size.depth",0.1,20);
    finite(obj.size.height,obj.id+".size.height",0.1,9);
    finite(obj.rotation,obj.id+".rotation",-36000,36000);
    ensure(pointInRoom(scene.rooms.find(r=>r.id===obj.roomId),obj.position),"对象中心必须位于所属房间",obj.id);
    ensure(typeof obj.assetId==="string" && obj.assetId.length<=180,"资源引用无效",obj.id+".assetId");
    ensure(Array.isArray(obj.slots) && obj.slots.length<=16,"工位槽位无效",obj.id+".slots");
    ensure(new Set(obj.slots).size===obj.slots.length,"工位槽位重复",obj.id+".slots");
    obj.slots.forEach((slot,i)=>id(slot,obj.id+".slots."+i));
  }
  safeUnique(scene.placements,"scene.placements");
  const actorIds=new Set(), slotKeys=new Set();
  for(const item of scene.placements){
    id(item.actorInstanceId,item.id+".actorInstanceId");
    ensure(!actorIds.has(item.actorInstanceId),"一个 Agent 不能占用多个工位",item.id);
    actorIds.add(item.actorInstanceId);
    ensure(objectIds.has(item.anchorObjectId),"工位锚点不存在",item.id);
    const target=scene.objects.find(o=>o.id===item.anchorObjectId);
    ensure(target.slots.includes(item.slot),"工位槽位不存在",item.id);
    const key=item.anchorObjectId+"/"+item.slot;
    ensure(!slotKeys.has(key),"同一工位槽位不可重复占用",item.id);
    slotKeys.add(key);
    if(item.avatar2D!==undefined)string(item.avatar2D,item.id+".avatar2D");
    if(item.avatar3D!==undefined)string(item.avatar3D,item.id+".avatar3D");
  }
  safeUnique(scene.bindings,"scene.bindings");
  const bindingKeys=new Set();
  for(const item of scene.bindings){
    ensure(objectIds.has(item.objectId),"设备绑定的对象不存在",item.id);
    ensure(SOURCES.has(item.sourceKind),"数据源类型不支持",item.id);
    string(item.resourceRef,item.id+".resourceRef",500);
    string(item.projectionId,item.id+".projectionId",160);
    ensure(UPDATES.has(item.updateMode),"数据更新模式不支持",item.id);
    const key=item.objectId+"/"+item.projectionId;
    ensure(!bindingKeys.has(key),"同一对象投影不可重复绑定",item.id);
    bindingKeys.add(key);
  }
  return structuredClone(scene);
}
export function newScene(idValue,name="我的办公室") {
  return validateScene({
    id:idValue,name,templateId:null,version:{schema:SCENE_SCHEMA_VERSION,revision:0},
    units:SCENE_UNITS,rooms:[],objects:[],placements:[],bindings:[]
  });
}
export function advanceSceneVersion(scene, revision=scene.version.revision+1) {
  const next=structuredClone(scene);
  next.version={schema:SCENE_SCHEMA_VERSION,revision};
  return validateScene(next);
}
