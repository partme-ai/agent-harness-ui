import React, {useEffect,useMemo,useRef,useState} from "react";
import {Button,Empty,Input,Modal,Select,Tooltip} from "antd";
import {
  AppstoreAddOutlined, ArrowLeftOutlined, DeleteOutlined, DownloadOutlined,
  EditOutlined, FileAddOutlined, HolderOutlined, PlusOutlined, RedoOutlined,
  RotateRightOutlined, SaveOutlined, UndoOutlined, UploadOutlined,
} from "@ant-design/icons";
import {roomArea,roomBounds,pointInRoom} from "./domain/scene_model.js";
import {createSceneRepository} from "./scene_store.js";
import {applySceneCommand,DEFAULT_OBJECT_SIZE} from "./scene_commands.js";
import {OFFICE_TEMPLATES,createSceneFromTemplate} from "./templates.js";
import {useSpatialConnections,SpatialActorsPalette,SpatialDeviceBindingPanel} from "./SpatialConnections.jsx";
import "./spatial_editor.css";

const Spatial3D=React.lazy(()=>import("./Spatial3D.jsx"));

const ITEM_LABELS={"desk":"智能工位","meeting-table":"会议桌","whiteboard":"智能白板","screen":"数据大屏","chair":"座椅","sofa":"沙发","cabinet":"储物柜","plant":"绿植","shelf":"书架","door":"门","furniture":"家具"};
const MENU_KINDS=["desk","meeting-table","whiteboard","screen","chair","sofa","cabinet","plant","shelf"];
const snap=(v)=>Math.round(v*4)/4;
function initialLocalState(){
  try{
    const repository=createSceneRepository(window.localStorage);
    let id=repository.activeId();
    if(!id){
      const created=repository.create(createSceneFromTemplate("ai-studio"));
      id=created.id;
    }
    const scene=repository.get(id);
    return {repository,scene,scenes:repository.list(),error:""};
  }catch(err){
    return {repository:null,scene:null,scenes:[],error:err.message};
  }
}
function paintObject(object,selected,offset,onPointerDown,onSelect){
  const {position:p,size:s,kind}=object;
  const x=p.x+(offset?.x||0), y=p.y+(offset?.y||0);
  const fill=kind==="desk"?"#7e9fb8":kind==="meeting-table"?"#b49a7b":kind==="whiteboard"?"#eaf3fb":kind==="screen"?"#456b9a":kind==="plant"?"#6caa83":kind==="sofa"?"#92a8c6":"#aeb8c6";
  const active=selected?"#2476cf":"#5b7190";
  const contents=(kind==="desk"
    ? <><rect x={-s.width/2} y={-s.depth/2} width={s.width} height={s.depth} rx=".10" fill={fill}/><rect x={-0.28} y={-0.2} width=".55" height=".29" rx=".04" fill="#233f60"/><rect x={-.2} y={.21} width=".4" height=".08" rx=".02" fill="#e1e9f0"/></>
    : kind==="meeting-table"
    ? <><rect x={-s.width/2} y={-s.depth/2} width={s.width} height={s.depth} rx=".35" fill={fill}/><rect x="-.55" y="-.25" width="1.1" height=".5" rx=".06" fill="#e7eef3"/></>
    : kind==="whiteboard"||kind==="screen"
    ? <><rect x={-s.width/2} y={-s.depth/2} width={s.width} height={Math.max(s.depth,.28)} rx=".05" fill={fill}/><path d={kind==="screen"?"M -.4 .01 L -.2 -.07 L .07 .1 L .32 -.16":"M -.5 0 L -.15 0 M .05 0 L .5 0"} stroke={kind==="screen"?"#e3f3fb":"#6c9ab5"} strokeWidth=".055" fill="none"/></>
    :kind==="plant"
    ? <><circle r={.30} fill="#547e59"/><circle cx="-.13" cy="-.06" r=".17" fill={fill}/></>
    :<rect x={-s.width/2} y={-s.depth/2} width={s.width} height={s.depth} rx=".1" fill={fill}/>);
  return <g key={object.id} role="button" tabIndex={0} aria-label={"移动"+ITEM_LABELS[kind]} data-object-id={object.id}
    onPointerDown={event=>onPointerDown(event,"object",object.id)}
    transform={"translate("+x+" "+y+") rotate("+object.rotation+")"}
    className={"spatial-object"+(selected?" selected":"")}
    onClick={()=>onSelect({kind:"object",id:object.id})}
    onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onSelect({kind:"object",id:object.id});}}}>
    <rect x={-s.width/2-.07} y={-s.depth/2-.07} width={s.width+.14} height={s.depth+.14} rx=".12" fill="transparent" stroke={selected?active:"none"} strokeWidth=".08"/>
    {contents}
  </g>;
}

function Scene2D({scene,selected,setSelected,onMove,addAt,onPlaceActorAt,verifiedActors,runtime,deviceOverlays}){
  const svg=useRef(null),pointer=useRef(null),[drag,setDrag]=useState(null);
  const bounds=useMemo(()=>{
    if(!scene.rooms.length)return {x:0,y:0,width:22,depth:14};
    const xs=scene.rooms.flatMap(r=>r.polygon.map(p=>p.x));
    const ys=scene.rooms.flatMap(r=>r.polygon.map(p=>p.y));
    return {x:Math.min(...xs)-1,y:Math.min(...ys)-1,width:Math.max(...xs)-Math.min(...xs)+2,depth:Math.max(...ys)-Math.min(...ys)+2};
  },[scene]);
  const pos=event=>{
    const el=svg.current, matrix=el?.getScreenCTM();
    if(!matrix)return null;
    const pt=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    return {x:pt.x,y:pt.y};
  };
  function pick(event,kind,id){
    if(event.button!==0)return;
    event.preventDefault();
    const start=pos(event);
    if(!start)return;
    setSelected({kind,id});
    pointer.current={kind,id,start,pointerId:event.pointerId};
    svg.current?.setPointerCapture(event.pointerId);
  }
  function dragMove(event){
    if(!pointer.current)return;
    const current=pos(event);
    if(!current)return;
    const dx=snap(current.x-pointer.current.start.x),dy=snap(current.y-pointer.current.start.y);
    const next={...pointer.current,dx,dy};
    pointer.current=next;
    setDrag(next);
  }
  function finish(event){
    const current=pointer.current;
    if(!current || current.pointerId!==event.pointerId)return;
    pointer.current=null;setDrag(null);
    try{svg.current?.releasePointerCapture(event.pointerId);}catch{}
    if(!current.dx&&!current.dy)return;
    if(current.kind==="room")onMove({type:"move-room",roomId:current.id,dx:current.dx,dy:current.dy});
    if(current.kind==="object"){
      const obj=scene.objects.find(o=>o.id===current.id);
      if(obj)onMove({type:"move-object",objectId:current.id,x:obj.position.x+current.dx,y:obj.position.y+current.dy});
    }
  }
  const offsetFor=obj=>drag && ((drag.kind==="object"&&drag.id===obj.id)||(drag.kind==="room"&&drag.id===obj.roomId))?{x:drag.dx||0,y:drag.dy||0}:null;
  function drop(event){
    event.preventDefault();
    const actor=event.dataTransfer.getData("application/vnd.partme.spatial-actor");
    const kind=event.dataTransfer.getData("application/vnd.partme.spatial-object");
    if(!actor&&!kind)return;
    const hit=pos(event);
    if(!hit)return;
    if(actor)onPlaceActorAt(actor,hit);
    else addAt(kind,hit);
  }
  return <svg ref={svg} className="spatial-canvas" role="application" aria-label="办公室二维平面编辑画布"
    viewBox={[bounds.x,bounds.y,Math.max(bounds.width,4),Math.max(bounds.depth,4)].join(" ")}
    onPointerMove={dragMove} onPointerUp={finish} onPointerCancel={finish}
    onDragOver={e=>e.preventDefault()} onDrop={drop}
    onPointerDown={e=>{if(e.target===svg.current)setSelected(null);}}>
    <defs><pattern id="spatial-grid-m" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M 1 0 L 0 0 0 1" fill="none" stroke="#cfdbe8" strokeWidth=".016"/></pattern></defs>
    <rect x={bounds.x} y={bounds.y} width={Math.max(bounds.width,4)} height={Math.max(bounds.depth,4)} fill="#f1f5fa"/>
    <rect x={bounds.x} y={bounds.y} width={Math.max(bounds.width,4)} height={Math.max(bounds.depth,4)} fill="url(#spatial-grid-m)"/>
    {scene.rooms.map(room=>{
      const offset=drag?.kind==="room"&&drag.id===room.id?{x:drag.dx||0,y:drag.dy||0}:{x:0,y:0};
      const poly=room.polygon.map(v=>(v.x+offset.x)+","+(v.y+offset.y)).join(" ");
      const b=roomBounds(room);
      return <g key={room.id}>
        <polygon className={"spatial-room"+(selected?.kind==="room"&&selected.id===room.id?" selected":"")} points={poly}
          fill={room.floor} stroke={selected?.kind==="room"&&selected.id===room.id?"#2179d7":"#7d94aa"} strokeWidth=".11"
          onPointerDown={e=>pick(e,"room",room.id)} role="button" tabIndex={0} aria-label={"移动房间："+room.name}
          onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setSelected({kind:"room",id:room.id});}}}/>
        <text x={b.x+offset.x+.20} y={b.y+offset.y+.36} className="spatial-room-label" pointerEvents="none">{room.name}</text>
        <text x={b.x+offset.x+.20} y={b.y+offset.y+.64} className="spatial-room-area" pointerEvents="none">{roomArea(room).toFixed(1)}㎡</text>
      </g>;
    })}
    {scene.objects.map(obj=>paintObject(obj,selected?.kind==="object"&&selected.id===obj.id,offsetFor(obj),pick,setSelected))}
    {scene.placements.map(placement=>{
      const obj=scene.objects.find(o=>o.id===placement.anchorObjectId);
      if(!obj)return null;
      const shift=offsetFor(obj);
      const verified=verifiedActors.has(placement.actorInstanceId);
      const status=verified?runtime[placement.actorInstanceId]?.state:null;
      const color=!verified?"#a4aab5":status==="running"?"#339a77":status==="failed"?"#c65e57":status==="waiting"?"#cb9a54":"#697c9a";
      return <g key={placement.id} role="img" aria-label={verified ? "已授权 Agent 工位，"+(status||"运行状态未知"):"工位绑定身份未核实"} transform={"translate("+(obj.position.x+(shift?.x||0))+" "+(obj.position.y+(shift?.y||0)+.55)+")"}>
        <circle r=".23" fill={color} stroke="#fff" strokeWidth=".08"/>
        <text textAnchor="middle" y=".08" fill="#fff" fontSize=".25">{verified?"AI":"?"}</text>
      </g>;
    })}
    {deviceOverlays.map(item=>{
      const obj=scene.objects.find(o=>o.id===item.objectId);
      if(!obj)return null;
      return <g key={item.bindingId} role="img" aria-label={"设备收到真实事件："+item.state+"，"+item.eventRef}>
        <rect x={obj.position.x-.5} y={obj.position.y+.35} width="1" height=".28" rx=".06" fill="#344e70"/>
        <text x={obj.position.x} y={obj.position.y+.55} textAnchor="middle" fontSize=".15" fill="#fff">{item.state}</text>
      </g>;
    })}
  </svg>;
}

function Properties({scene,selected,apply,onSelect,connections,readOnly=false}){
  const room=selected?.kind==="room"?scene.rooms.find(r=>r.id===selected.id):null;
  const obj=selected?.kind==="object"?scene.objects.find(v=>v.id===selected.id):null;
  const [roomName,setRoomName]=useState("");
  const [w,setW]=useState(""),[d,setD]=useState("");
  useEffect(()=>{
    if(room){setRoomName(room.name);const b=roomBounds(room);setW(b.width.toFixed(2));setD(b.depth.toFixed(2));}
  },[room?.id,room?.name,room&&roomBounds(room).width,room&&roomBounds(room).depth]);
  if(readOnly)return <aside className="spatial-properties">
    <h3>3D 只读详情</h3>
    <p className="spatial-prop-hint">当前为 3D 场景预览，不允许编辑布局或数据绑定。请切换到 2D 编辑。</p>
    {room&&<p>{room.name} · {roomArea(room).toFixed(2)}㎡</p>}
    {obj&&<div className="spatial-prop-body">
      <strong>{ITEM_LABELS[obj.kind]}</strong>
      <div className="spatial-prop-kv"><span>对象 ID</span><b>{obj.id}</b></div>
      <div className="spatial-prop-kv"><span>空间坐标</span><b>{obj.position.x.toFixed(2)} / {obj.position.y.toFixed(2)} m</b></div>
      <div className="spatial-prop-kv"><span>朝向</span><b>{obj.rotation}°</b></div>
      <p>设备和 Agent 绑定均引用当前 SceneDocument，不在渲染器中另存一份。</p>
    </div>}
    {!room&&!obj&&<div className="spatial-prop-placeholder"><HolderOutlined/><p>点击三维场景中的设备查看当前只读属性。</p></div>}
  </aside>;
  return <aside className="spatial-properties">
    <h3>对象属性</h3>
    {room?<div className="spatial-prop-body">
      <p>房间 · {room.id}</p>
      <label>名称<Input value={roomName} onChange={e=>setRoomName(e.target.value)} onBlur={()=>{if(roomName.trim()&&roomName!==room.name)apply({type:"rename-room",roomId:room.id,name:roomName});}}/></label>
      <div className="spatial-prop-row">
        <label>宽度（米）<Input type="number" min={.5} step=".25" value={w} onChange={e=>setW(e.target.value)}/></label>
        <label>纵深（米）<Input type="number" min={.5} step=".25" value={d} onChange={e=>setD(e.target.value)}/></label>
      </div>
      <Button block onClick={()=>apply({type:"resize-room",roomId:room.id,width:Number(w),depth:Number(d)})}>应用尺寸</Button>
      <p>面积：{roomArea(room).toFixed(2)}㎡ · 拖动房间轮廓可移动整个房间及其设备。</p>
      <Button danger block icon={<DeleteOutlined/>} onClick={()=>Modal.confirm({title:"移除房间？",content:"所属的家具、工位与数据绑定也会被移除。",onOk:()=>{apply({type:"delete-room",roomId:room.id,confirm:true});onSelect(null);}})}>移除房间</Button>
    </div>:obj?<div className="spatial-prop-body">
      <p>{ITEM_LABELS[obj.kind]} · {obj.id}</p>
      <div className="spatial-prop-kv"><span>所属房间</span><b>{scene.rooms.find(v=>v.id===obj.roomId)?.name||"—"}</b></div>
      <div className="spatial-prop-kv"><span>坐标</span><b>{obj.position.x.toFixed(2)} / {obj.position.y.toFixed(2)} m</b></div>
      <div className="spatial-prop-kv"><span>朝向</span><b>{obj.rotation}°</b></div>
      <div className="spatial-prop-kv"><span>Agent 工位数</span><b>{obj.slots.length}</b></div>
      <Button block icon={<RotateRightOutlined/>} onClick={()=>apply({type:"rotate-object",objectId:obj.id,degrees:90})}>旋转 90°</Button>
      <SpatialDeviceBindingPanel object={obj} scene={scene} capabilities={connections.capabilities} streamStatus={connections.streamStatus}
        deviceProjection={connections.devices}
        onBind={(objectId,capability)=>apply({type:"bind-device",objectId,capability})}
        onUnbind={bindingId=>apply({type:"unbind-device",bindingId})}/>
      <p className="spatial-prop-hint">空间编辑不改变实际 Agent 运行和业务任务。服务未接通时设备不会显示虚假事件。</p>
      <Button danger block icon={<DeleteOutlined/>} onClick={()=>Modal.confirm({title:"移除设备？",content:"若有关联的 Agent 或数据订阅也会移除空间绑定，不删除 Agent 本身。",onOk:()=>{apply({type:"delete-object",objectId:obj.id,confirm:true});onSelect(null);}})}>移除设备</Button>
    </div>:<div className="spatial-prop-placeholder"><HolderOutlined/><p>选择房间或家具查看属性。支持拖动位置、编辑尺寸和旋转。</p></div>}
    <div className="spatial-schema-note">Scene v{scene.version.schema} · 修订 {scene.version.revision}<br/>位置及布局属于此空间，运行状态由 Agent Fabric 授权提供。</div>
  </aside>;
}

function downloadText(text,filename){
  const blob=new Blob([text],{type:"application/json"});
  const url=URL.createObjectURL(blob),link=document.createElement("a");
  link.href=url;link.download=filename;link.click();URL.revokeObjectURL(url);
}
export function SpatialEditor({onClose,onSettings}){
  const initial=useMemo(initialLocalState,[]);
  const repo=initial.repository;
  const [scene,setScene]=useState(initial.scene),sceneRef=useRef(initial.scene);
  const [scenes,setScenes]=useState(initial.scenes);
  const [error,setError]=useState(initial.error),[notice,setNotice]=useState("");
  const [selected,setSelected]=useState(null);
  const [renderMode,setRenderMode]=useState("2d");
  const connections=useSpatialConnections(scene);
  const [gallery,setGallery]=useState(false),[pendingTemplate,setPendingTemplate]=useState("ai-studio");
  const fileRef=useRef(null),undo=useRef([]),redo=useRef([]);
  function update(next){
    sceneRef.current=next;setScene(next);setScenes(repo.list());
  }
  function report(error){setError(error?.message||"操作失败");setNotice("");}
  function apply(command){
    if(!repo||!sceneRef.current)return false;
    try{
      const before=sceneRef.current;
      const candidate=applySceneCommand(before,command);
      const saved=repo.save(candidate,before.version.revision);
      undo.current.push(before);if(undo.current.length>80)undo.current.shift();
      redo.current=[];
      update(saved);setError("");setNotice("修订 "+saved.version.revision+" 已保存到此浏览器");
      return true;
    }catch(err){report(err);return false;}
  }
  function travel(back){
    const stack=back?undo.current:redo.current,other=back?redo.current:undo.current;
    if(!stack.length||!repo)return;
    const before=sceneRef.current,desired=stack.at(-1);
    try{
      const saved=repo.save({...desired,version:before.version},before.version.revision);
      stack.pop();other.push(before);update(saved);setError("");
      setNotice("已恢复历史布局 · 修订 "+saved.version.revision);
    }catch(err){report(err);}
  }
  function create(templateId){
    if(!repo)return;
    try{
      const created=repo.create(createSceneFromTemplate(templateId));
      update(created);undo.current=[];redo.current=[];
      setSelected(null);setGallery(false);setError("");setNotice("已从模板创建可编辑的本地办公室");
    }catch(err){report(err);}
  }
  function deployActor(actorInstanceId,anchorObjectId,slot){
    if(!connections.stableActors.has(actorInstanceId)){
      report(new Error("Agent 身份未通过当前工作空间授权校验"));return false;
    }
    return apply({type:"assign-actor",actorInstanceId,anchorObjectId,slot});
  }
  function placeActorAt(actorInstanceId,point){
    if(!connections.stableActors.has(actorInstanceId)){setError("仅能拖入真实授权 Agent");return;}
    const nearest=scene.objects.filter(obj=>obj.slots.length).map(obj=>({
      obj,distance:Math.hypot(point.x-obj.position.x,point.y-obj.position.y)
    })).sort((a,b)=>a.distance-b.distance)[0];
    if(!nearest||nearest.distance>1.2){setError("请将 Agent 拖到有效的工位或会议席位");return;}
    const claimed=new Set(scene.placements.filter(p=>p.anchorObjectId===nearest.obj.id).map(p=>p.slot));
    const available=nearest.obj.slots.find(slot=>!claimed.has(slot));
    if(!available){setError("目标工位已占满");return;}
    deployActor(actorInstanceId,nearest.obj.id,available);
  }
  function selectScene(id){
    if(!repo)return;
    try{
      repo.activate(id);update(repo.get(id));undo.current=[];redo.current=[];setSelected(null);setError("");setNotice("已切换场景");
    }catch(err){report(err);}
  }
  function addAt(kind,position){
    if(!scene)return;
    const room=scene.rooms.find(room=>pointInRoom(room,position));
    if(!room){setError("请将设备拖到已创建的房间内部");return;}
    const id="obj_"+crypto.randomUUID();
    if(apply({type:"add-object",id,kind,roomId:room.id,x:snap(position.x),y:snap(position.y)}))setSelected({kind:"object",id});
  }
  function add(kind){
    if(!scene?.rooms.length){setError("请先创建一个房间");return;}
    const room=(selected?.kind==="room"&&scene.rooms.find(r=>r.id===selected.id))||scene.rooms[0];
    const b=roomBounds(room);
    addAt(kind,{x:b.x+b.width/2,y:b.y+b.depth/2});
  }
  async function importFile(file){
    if(!file||!repo)return;
    try{
      if(file.size>2_000_000)throw Error("文件不能超过 2MB");
      const imported=repo.importJSON(await file.text());
      update(imported);undo.current=[];redo.current=[];setSelected(null);
      setError("");setNotice("已导入为新的本地办公室："+imported.name);
    }catch(err){report(err);}
    if(fileRef.current)fileRef.current.value="";
  }
  if(!scene)return <section className="spatial-failed"><h2>空间编辑器无法读取本地草稿</h2><p role="alert">{error||"请检查存储权限"}</p><Button onClick={onClose}>返回数字办公室</Button></section>;
  return <section className="spatial-editor" aria-label="可编辑的二维办公室">
    <header className="spatial-header">
      <div className="spatial-heading"><Button size="small" icon={<ArrowLeftOutlined/>} onClick={onClose}>数字办公室</Button>
        <div><h1>空间设计器</h1><p>场景与工位布局 · 当前版本仅保存到本机浏览器</p></div></div>
      <div className="spatial-actions">
        <Select className="spatial-scene-select" aria-label="选择办公室" value={scene.id} onChange={selectScene} options={scenes.map(s=>({value:s.id,label:s.name}))}/>
        <Button disabled={renderMode==="3d"} icon={<AppstoreAddOutlined/>} onClick={()=>setGallery(true)}>模板</Button>
        <Tooltip title="保存的内容可作为 JSON 备份"><Button icon={<DownloadOutlined/>} onClick={()=>downloadText(repo.exportJSON(scene.id),scene.id+".json")}>导出</Button></Tooltip>
        <Button disabled={renderMode==="3d"} icon={<UploadOutlined/>} onClick={()=>fileRef.current?.click()}>导入</Button>
        <input type="file" ref={fileRef} accept=".json,application/json" aria-label="导入场景 JSON" hidden onChange={e=>importFile(e.target.files?.[0])}/>
        <Button icon={<SaveOutlined/>} disabled>自动保存</Button>
        <Button type="text" icon={<EditOutlined/>} onClick={()=>onSettings?.("agent-connections")}>统一设置</Button>
      </div>
    </header>
    {error&&<div className="spatial-error" role="alert">{error}<Button size="small" onClick={()=>setError("")}>关闭</Button></div>}
    {notice&&!error&&<div className="spatial-notice" role="status">{notice}</div>}
    <div className="spatial-body">
      {renderMode==="2d" ? <aside className="spatial-palette">
        <div className="spatial-palette-title"><strong>布局工具</strong><small>拖动对象到房间</small></div>
        <Button block type="primary" icon={<PlusOutlined/>} onClick={()=>{
          const id="room_"+crypto.randomUUID();
          if(apply({type:"add-room",id}))setSelected({kind:"room",id});
        }}>添加房间</Button>
        <div className="spatial-palette-separator">设施和家具</div>
        {MENU_KINDS.map(kind=><button type="button" key={kind} className="spatial-asset" draggable
          onDragStart={e=>e.dataTransfer.setData("application/vnd.partme.spatial-object",kind)}
          onClick={()=>add(kind)}><span className={"spatial-asset-icon kind-"+kind}>{kind==="desk"?"▱":kind==="meeting-table"?"▰":kind==="whiteboard"?"▤":kind==="screen"?"▣":kind==="plant"?"♣":"▥"}</span>{ITEM_LABELS[kind]}<PlusOutlined/></button>)}
        <p>点击添加至当前房间，或拖入画布精确摆放。</p>
        <SpatialActorsPalette agents={connections.actors} status={connections.catalogStatus} error={connections.catalogError} refresh={connections.refresh}
          selectedObject={selected?.kind==="object"?selected:null} scene={scene} onDeploy={deployActor}/>
      </aside> : <aside className="spatial-palette"><div className="spatial-palette-title"><strong>3D 鸟瞰</strong><small>仅查看，不修改场景</small></div><p>切回「2D 编辑」调整房间、工位、白板和数据绑定。</p></aside>}
      <main className="spatial-stage">
        <div className="spatial-stage-bar">
          <div className="spatial-view-switch" role="group" aria-label="空间渲染方式">
            <Button size="small" type={renderMode==="2d"?"primary":"default"} onClick={()=>setRenderMode("2d")}>2D 编辑</Button>
            <Button size="small" type={renderMode==="3d"?"primary":"default"} onClick={()=>setRenderMode("3d")}>3D 预览</Button>
          </div>
          <div className="spatial-step-tools">
            <Button size="small" icon={<UndoOutlined/>} disabled={renderMode==="3d"||!undo.current.length} onClick={()=>travel(true)}>撤销</Button>
            <Button size="small" icon={<RedoOutlined/>} disabled={renderMode==="3d"||!redo.current.length} onClick={()=>travel(false)}>重做</Button>
            <span>{scene.rooms.length} 房间 · {scene.objects.length} 对象</span>
          </div>
        </div>
        {renderMode==="2d" ? <Scene2D scene={scene} selected={selected} setSelected={setSelected} onMove={apply} addAt={addAt}
            onPlaceActorAt={placeActorAt} verifiedActors={connections.stableActors} runtime={connections.runtime} deviceOverlays={connections.devices}/>
          : <React.Suspense fallback={<div className="spatial-3d-loading">正在加载 3D 渲染器…</div>}><Spatial3D scene={scene} selected={selected} onSelect={setSelected}
            verifiedActors={connections.stableActors} runtime={connections.runtime}/></React.Suspense>}
        <div className="spatial-stage-foot">{renderMode==="2d"?"拖动房间或设备调整布局；所有变更自动保存。":"3D 与 2D 共用 SceneDocument v1；当前 3D 只读预览，编辑请切回 2D。"} · Agent 实时事件：{connections.streamStatus==="connected"?"已有授权事件":connections.streamStatus==="connecting"?"等待服务":"未连接"}</div>
      </main>
      <Properties scene={scene} selected={selected} apply={apply} onSelect={setSelected} connections={connections} readOnly={renderMode==="3d"}/>
    </div>
    <Modal title="选择办公室模板" open={gallery} onCancel={()=>setGallery(false)}
      okText="复制为我的办公室" onOk={()=>create(pendingTemplate)} width={680}>
      <p>模板只提供房间、设备与待绑定的工位，不会自动创建或授权真实 Agent。</p>
      <div className="spatial-template-gallery">{OFFICE_TEMPLATES.map(item=><button type="button" key={item.id}
        className={"spatial-template-card"+(pendingTemplate===item.id?" selected":"")}
        onClick={()=>setPendingTemplate(item.id)}>
        <strong>{item.name}</strong><span>{item.category}</span><small>{item.description}</small><em>{item.rooms.length} 个空间单元</em>
      </button>)}</div>
    </Modal>
  </section>;
}
