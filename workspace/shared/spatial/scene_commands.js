import {advanceSceneVersion,makeRectRoom,pointInRoom,roomBounds,validateScene} from "./domain/scene_model.js";
const SIZE = Object.freeze({
  "desk": {width:1.6,depth:0.75,height:0.75,slots:["seat"]},
  "meeting-table": {width:2.5,depth:1.3,height:0.75,slots:["chair-1","chair-2","chair-3","chair-4"]},
  "whiteboard": {width:1.75,depth:0.25,height:1.7,slots:[]},
  "screen": {width:1.4,depth:0.22,height:1.35,slots:[]},
  "chair": {width:0.65,depth:0.65,height:0.85,slots:[]},
  "sofa": {width:2,depth:0.9,height:0.85,slots:[]},
  "cabinet": {width:1.4,depth:0.5,height:1.8,slots:[]},
  "plant": {width:0.65,depth:0.65,height:1.25,slots:[]},
  "shelf": {width:1.4,depth:0.4,height:1.9,slots:[]},
  "door": {width:0.9,depth:0.15,height:2,slots:[]},
  "furniture": {width:1,depth:1,height:0.8,slots:[]},
});
export const DEFAULT_OBJECT_SIZE=SIZE;
const snap=(x,grid=0.25)=>Math.round(x/grid)*grid;
const uniqueId=(prefix)=>prefix+"_"+crypto.randomUUID();
const clone=v=>structuredClone(v);
const positive=(n)=>typeof n==="number"&&Number.isFinite(n)&&n>=0.5;
export class SceneCommandError extends Error {}
const check=(v,msg)=>{if(!v)throw new SceneCommandError(msg);};
export function applySceneCommand(scene, command) {
  const draft=validateScene(scene);
  check(command&&typeof command==="object","操作无效");
  let object;
  switch(command.type){
    case "add-room":{
      const last=draft.rooms.at(-1);
      const x=Number.isFinite(command.x)?command.x:last?roomBounds(last).x+roomBounds(last).width+0.6:1;
      const y=Number.isFinite(command.y)?command.y:1;
      const width=command.width??5;
      const depth=command.depth??4;
      check(positive(width)&&positive(depth),"房间尺寸太小");
      const room=makeRectRoom({id:command.id||uniqueId("room"),name:command.name||"新办公室",x:snap(x),y:snap(y),width:snap(width),depth:snap(depth),floor:command.floor||"#eff4fb"});
      draft.rooms.push(room);
      break;
    }
    case "rename-room":{
      const room=draft.rooms.find(r=>r.id===command.roomId);
      check(room,"房间不存在");
      room.name=String(command.name||"").trim();
      break;
    }
    case "move-room":{
      const room=draft.rooms.find(r=>r.id===command.roomId);
      check(room,"房间不存在");
      const dx=snap(command.dx),dy=snap(command.dy);
      check(Number.isFinite(dx)&&Number.isFinite(dy),"位移无效");
      room.polygon=room.polygon.map(({x,y})=>({x:x+dx,y:y+dy}));
      draft.objects.filter(o=>o.roomId===room.id).forEach(o=>{o.position.x+=dx;o.position.y+=dy});
      break;
    }
    case "resize-room":{
      const room=draft.rooms.find(r=>r.id===command.roomId);
      check(room,"房间不存在");
      check(positive(command.width)&&positive(command.depth),"尺寸无效");
      const bounds=roomBounds(room);
      check(room.polygon.length===4&&room.polygon.every(p=>p.x===bounds.x||p.x===bounds.x+bounds.width),"非矩形房间不能用此操作调整尺寸");
      const sx=command.width/bounds.width,sy=command.depth/bounds.depth;
      room.polygon=room.polygon.map(({x,y})=>({x:bounds.x+(x-bounds.x)*sx,y:bounds.y+(y-bounds.y)*sy}));
      for(const obj of draft.objects.filter(o=>o.roomId===room.id)){
        obj.position.x=bounds.x+(obj.position.x-bounds.x)*sx;
        obj.position.y=bounds.y+(obj.position.y-bounds.y)*sy;
      }
      break;
    }
    case "delete-room":{
      const roomId=command.roomId;
      const children=draft.objects.filter(o=>o.roomId===roomId);
      check(draft.rooms.some(r=>r.id===roomId),"房间不存在");
      check(command.confirm===true||children.length===0,"房间内含设备，请确认级联移除");
      const removed=new Set(children.map(o=>o.id));
      draft.rooms=draft.rooms.filter(r=>r.id!==roomId);
      draft.objects=draft.objects.filter(o=>!removed.has(o.id));
      draft.placements=draft.placements.filter(a=>!removed.has(a.anchorObjectId));
      draft.bindings=draft.bindings.filter(a=>!removed.has(a.objectId));
      break;
    }
    case "add-object":{
      const room=draft.rooms.find(r=>r.id===command.roomId);
      check(room,"请先选择房间");
      const size=SIZE[command.kind];
      check(size,"未注册的设备类型");
      const b=roomBounds(room);
      const position={x:command.x??snap(b.x+b.width/2),y:command.y??snap(b.y+b.depth/2),z:0};
      check(pointInRoom(room,position),"设备必须放置在房间内");
      draft.objects.push({id:command.id||uniqueId("obj"),kind:command.kind,roomId:room.id,position,size:{width:size.width,depth:size.depth,height:size.height},rotation:0,assetId:"builtin:"+command.kind,slots:[...size.slots]});
      break;
    }
    case "move-object":{
      object=draft.objects.find(o=>o.id===command.objectId);
      check(object,"设备不存在");
      check(Number.isFinite(command.x)&&Number.isFinite(command.y),"坐标无效");
      const x=snap(command.x),y=snap(command.y);
      const dest=draft.rooms.find(r=>pointInRoom(r,{x,y}));
      check(dest,"设备不能放在办公室外");
      object.position.x=x;object.position.y=y;object.roomId=dest.id;
      break;
    }
    case "rotate-object":{
      object=draft.objects.find(o=>o.id===command.objectId);
      check(object,"设备不存在");
      check(Number.isFinite(command.degrees),"旋转角度无效");
      object.rotation=((object.rotation+command.degrees)%360+360)%360;
      break;
    }
    case "assign-actor":{
      const target=draft.objects.find(o=>o.id===command.anchorObjectId);
      check(target && ["desk","meeting-table"].includes(target.kind),"只能将 Agent 放入有效的工位或会议席位");
      check(typeof command.actorInstanceId==="string"&&command.actorInstanceId.trim(),"Agent 实例无效");
      check(target.slots.includes(command.slot),"工位槽位不存在");
      check(!draft.placements.some(p=>p.anchorObjectId===target.id&&p.slot===command.slot&&p.actorInstanceId!==command.actorInstanceId),
        "工位已被其他 Agent 占用");
      draft.placements=draft.placements.filter(p=>p.actorInstanceId!==command.actorInstanceId);
      draft.placements.push({
        id:command.id||uniqueId("placement"),
        actorInstanceId:command.actorInstanceId,anchorObjectId:target.id,slot:command.slot,
      });
      break;
    }
    case "unassign-actor":{
      check(draft.placements.some(p=>p.actorInstanceId===command.actorInstanceId),"Agent 未在此办公室入驻");
      draft.placements=draft.placements.filter(p=>p.actorInstanceId!==command.actorInstanceId);
      break;
    }
    case "bind-device":{
      const target=draft.objects.find(o=>o.id===command.objectId);
      check(target && ["whiteboard","screen","meeting-table"].includes(target.kind),"该对象不支持动态数据绑定");
      check(command.capability && typeof command.capability==="object","必须选择已授权的数据能力");
      const allowed=new Set(["sourceKind","resourceRef","projectionId","updateMode"]);
      check(Object.keys(command.capability).every(k=>allowed.has(k)),"场景不能存储凭据或未授权字段");
      const {sourceKind,resourceRef,projectionId,updateMode}=command.capability;
      check(["agent-run","mcp-resource","workflow","business-metric"].includes(sourceKind),"无效的数据来源");
      check(typeof resourceRef==="string"&&resourceRef.trim() && typeof projectionId==="string"&&projectionId.trim(),"缺少数据资源引用");
      check(["snapshot","subscription"].includes(updateMode),"无效的更新模式");
      draft.bindings=draft.bindings.filter(b=>!(b.objectId===target.id&&b.projectionId===projectionId));
      draft.bindings.push({id:command.id||uniqueId("binding"),objectId:target.id,sourceKind,resourceRef,projectionId,updateMode});
      break;
    }
    case "unbind-device":{
      check(draft.bindings.some(binding=>binding.id===command.bindingId),"设备绑定不存在");
      draft.bindings=draft.bindings.filter(binding=>binding.id!==command.bindingId);
      break;
    }
    case "delete-object":{
      check(draft.objects.some(o=>o.id===command.objectId),"设备不存在");
      const used=draft.placements.some(x=>x.anchorObjectId===command.objectId)||draft.bindings.some(x=>x.objectId===command.objectId);
      check(!used||command.confirm===true,"设备已有 Agent 或数据绑定，须确认移除");
      draft.objects=draft.objects.filter(o=>o.id!==command.objectId);
      draft.placements=draft.placements.filter(x=>x.anchorObjectId!==command.objectId);
      draft.bindings=draft.bindings.filter(x=>x.objectId!==command.objectId);
      break;
    }
    default: throw new SceneCommandError("未知空间操作："+String(command.type));
  }
  // Commands are pure transformations. Only the SceneRepository commits revision changes.
  return validateScene(draft);
}
export function moveToAbsoluteRoom(scene,roomId,x,y) {
  const room=scene.rooms.find(r=>r.id===roomId);
  check(room,"房间不存在");
  const b=roomBounds(room);
  return applySceneCommand(scene,{type:"move-room",roomId,dx:x-b.x,dy:y-b.y});
}
