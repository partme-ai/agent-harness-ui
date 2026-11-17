import React,{useEffect,useMemo,useState} from "react";
import {Button,Select} from "antd";
import {RobotOutlined,ReloadOutlined} from "@ant-design/icons";
import {loadOfficeProjection} from "../office_projection.js";
import {
  loadAuthorizedDeviceCapabilities,reduceSpatialRuntime,expireSpatialRuntime,
  subscribeSpatialRunEvents,eventDeviceProjection
} from "./runtime_adapter.js";
import "./spatial_bindings.css";

/** Runtime facts are ephemeral. Scenes only store stable references, never a fake Run result. */
export function useSpatialConnections(scene){
  const [actors,setActors]=useState([]);
  const [capabilities,setCapabilities]=useState([]);
  const [workspaceId,setWorkspaceId]=useState("");
  const [catalogStatus,setCatalogStatus]=useState("checking");
  const [catalogError,setCatalogError]=useState("");
  const [runtime,setRuntime]=useState({});
  const [streamStatus,setStreamStatus]=useState("not-connected");
  const [revision,setRevision]=useState(0);

  useEffect(()=>{
    let live=true;
    const controller=new AbortController();
    setCatalogStatus("checking");
    setActors([]);setCapabilities([]);setWorkspaceId("");setRuntime({});
    Promise.allSettled([
      loadOfficeProjection({signal:controller.signal}),
      loadAuthorizedDeviceCapabilities({signal:controller.signal}),
    ]).then(results=>{
      if(!live)return;
      const [officeResult,capResult]=results;
      const office=officeResult.status==="fulfilled"?officeResult.value:null;
      const fresh=office&&!office.stale;
      setWorkspaceId(fresh?office.workspace.id:"");
      setActors(fresh?office.departments.flatMap(group=>group.actors.filter(actor=>actor.kind==="agent")
        .map(actor=>({actorInstanceId:actor.id,name:actor.name,role:actor.role,department:group.name}))):[]);
      setCapabilities(capResult.status==="fulfilled"?capResult.value:[]);
      setCatalogStatus(fresh?"connected":"not-connected");
      setCatalogError(fresh?"":officeResult.status==="rejected"?officeResult.reason?.message||"Agent 身份服务未连接":"Agent 身份快照过期");
    });
    return ()=>{live=false;controller.abort();};
  },[revision]);

  const stableActors=useMemo(()=>new Set(actors.map(actor=>actor.actorInstanceId)),[actors]);
  useEffect(()=>{
    setRuntime({});
    if(!scene?.id||!scene.placements.length||!workspaceId||!stableActors.size){
      setStreamStatus("not-connected");return;
    }
    setStreamStatus("connecting");
    let cleanup;
    try{
      cleanup=subscribeSpatialRunEvents(scene.id,event=>{
        if(!event||event.workspaceId!==workspaceId||!stableActors.has(event.actorInstanceId))return;
        setRuntime(previous=>reduceSpatialRuntime(previous,event,stableActors,workspaceId));
        setStreamStatus("connected");
      },error=>{setRuntime({});setStreamStatus("error");});
    }catch{setStreamStatus("error");}
    return ()=>cleanup?.();
  },[scene?.id,scene?.placements.length,workspaceId,stableActors]);
  useEffect(()=>{
    const interval=setInterval(()=>setRuntime(previous=>expireSpatialRuntime(previous)),15000);
    return ()=>clearInterval(interval);
  },[]);
  const devices=useMemo(()=>scene?eventDeviceProjection(scene,runtime):[],[scene,runtime]);
  return {actors,capabilities,stableActors,workspaceId,runtime,devices,catalogStatus,catalogError,streamStatus,refresh:()=>setRevision(value=>value+1)};
}
export function SpatialActorsPalette({agents,status,error,refresh,selectedObject,scene,onDeploy}){
  const anchor=scene?.objects.find(obj=>obj.id===selectedObject?.id&&obj.slots.length>0);
  const occupied=new Set(scene?.placements.filter(p=>p.anchorObjectId===anchor?.id).map(p=>p.slot)||[]);
  const available=anchor?.slots.find(slot=>!occupied.has(slot))||null;
  return <div className="spatial-actors-palette" aria-label="真实 Agent 入驻">
    <div className="spatial-actor-title"><RobotOutlined/><strong>Agent 入驻</strong><Button size="small" type="text" icon={<ReloadOutlined/>} onClick={refresh} title="刷新 Agent 授权目录"/></div>
    <p>来自当前授权工作空间。只移动工位位置，不修改 Agent 模型和运行权限。</p>
    {status!=="connected"
      ? <div className="spatial-actor-disconnected">当前 Agent 身份服务未连接，不能选择虚构 Agent。{error&&<small>{error}</small>}</div>
      : agents.length===0 ? <div className="spatial-actor-disconnected">这个工作空间尚未提供可分配的 Agent 实例。</div>
      : <div className="spatial-actor-list">{agents.map(actor=><button key={actor.actorInstanceId}
          type="button" draggable
          onDragStart={e=>e.dataTransfer.setData("application/vnd.partme.spatial-actor",actor.actorInstanceId)}
          aria-label={"部署 Agent："+actor.name}
          onClick={()=>{if(anchor&&available)onDeploy(actor.actorInstanceId,anchor.id,available);}}
          title={anchor&&available?"分配到当前选中的工位":"选中空闲工位后点击，或拖入 2D 布局"}>
          <span>AI</span><strong>{actor.name}</strong><small>{actor.role||actor.department}</small>
        </button>)}</div>}
  </div>;
}
export function SpatialDeviceBindingPanel({object,scene,capabilities,onBind,onUnbind,deviceProjection,streamStatus}){
  const [selected,setSelected]=useState("");
  const applicable=useMemo(()=>capabilities.filter(cap=>cap.objectKinds.includes(object.kind)),[object.id,object.kind,capabilities]);
  useEffect(()=>setSelected(""),[object.id]);
  if(!["meeting-table","whiteboard","screen"].includes(object.kind))return null;
  const bindings=scene.bindings.filter(binding=>binding.objectId===object.id);
  const byId=applicable.find(item=>item.id===selected);
  return <div className="spatial-device-binding">
    <h4>设备数据绑定</h4>
    <p>屏幕、白板和会议桌仅可选择已授权的业务能力。空间只保存资源引用，不能直接修改原业务任务。</p>
    {bindings.map(binding=>{
      const projection=deviceProjection.find(v=>v.bindingId===binding.id);
      return <div className="spatial-binding-row" key={binding.id}>
        <span><b>{binding.sourceKind}</b><small>{binding.resourceRef}</small>
          <em>{projection ? projection.state+" · "+projection.eventRef : "运行数据未连接"}</em></span>
        <Button danger size="small" onClick={()=>onUnbind(binding.id)}>解除</Button>
      </div>;
    })}
    {applicable.length>0 ? <>
      <Select value={selected||undefined} placeholder="选择业务数据能力" aria-label="选择设备数据源"
        options={applicable.map(c=>({value:c.id,label:c.label}))}
        onChange={setSelected} style={{width:"100%"}}/>
      <Button size="small" disabled={!byId} onClick={()=>{
        if(byId)onBind(object.id,{sourceKind:byId.sourceKind,resourceRef:byId.resourceRef,projectionId:byId.projectionId,updateMode:byId.updateMode});
      }}>绑定到当前设备</Button>
    </>:<div className="spatial-actor-disconnected">没有已授权的设备数据能力。请先连接业务 MCP / Agent Fabric 服务。</div>}
    {bindings.length>0&&<p className="spatial-actor-runtime-note">事件状态：{streamStatus==="connected"?"已收到授权事件":streamStatus==="connecting"?"等待运行事件":"未连接"}。无事件不代表业务成功。</p>}
  </div>;
}
