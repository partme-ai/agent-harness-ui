import React,{useMemo,useState} from "react";
import {Button,Segmented} from "antd";
import {ExportOutlined,ReloadOutlined,SettingOutlined,WarningOutlined} from "@ant-design/icons";
import {UPSTREAM_FLOORPLANS,referenceUrl} from "./reference_floorplans.js";
import "./floorplan_reference_view.css";

// The real, unmodified upstream apps execute in their own browser origin.
export function FloorplanReferenceView({onSettings}){
  const [appId,setAppId]=useState("floorplan-3d-ai");
  const [reload,setReload]=useState(0);
  const [loaded,setLoaded]=useState(false);
  const app=UPSTREAM_FLOORPLANS.find(item=>item.id===appId);
  const url=useMemo(()=>referenceUrl(appId,window.location,window.__AGENT_FABRIC_FLOORPLAN_ORIGINS__),[appId]);
  function select(next){setAppId(next);setLoaded(false);}
  return <section className="floorplan-upstream-host" aria-label="原版开源户型设计工作台">
    <header className="floorplan-upstream-heading">
      <div>
        <span className="floorplan-upstream-brow">AGENT HARNESS UI / SOURCE FIRST</span>
        <h1>空间设计 · 开源原版</h1>
        <p>先保留源项目完整的 SVG 编辑、Three.js 漫游与 AI 户型功能，再逐项验证与 Agent Fabric 的适配。</p>
      </div>
      <Button icon={<SettingOutlined/>} onClick={()=>onSettings?.("agent-connections")}>统一设置</Button>
    </header>
    <div className="floorplan-upstream-tools">
      <Segmented value={appId} aria-label="选择开源户型编辑器" onChange={select}
        options={UPSTREAM_FLOORPLANS.map(item=>({value:item.id,label:item.label}))}/>
      <div className="floorplan-upstream-actions">
        <span className="floorplan-upstream-status">{loaded?"已载入原版界面":"原版编辑器"}</span>
        <Button size="small" icon={<ReloadOutlined/>} onClick={()=>{setReload(r=>r+1);setLoaded(false);}} disabled={!url}>重载</Button>
        {url&&<a href={url} rel="noopener noreferrer" target="_blank" className="floorplan-upstream-open">
          <ExportOutlined/> 独立窗口
        </a>}
      </div>
    </div>
    <div className="floorplan-upstream-frame">
      {url ? <iframe key={appId+":"+reload} src={url} title={app.label+"原版应用"}
        sandbox="allow-scripts allow-same-origin allow-forms allow-downloads allow-pointer-lock allow-modals"
        allow="fullscreen; clipboard-write; clipboard-read"
        loading="eager" referrerPolicy="no-referrer"
        onLoad={()=>setLoaded(true)}/>
      : <div className="floorplan-upstream-missing" role="status">
        <WarningOutlined/>
        <h2>尚未配置独立原版编辑器来源</h2>
        <p>两个原版也使用相同的场景保存键，因此它们必须彼此隔离，也不能与 Harness 共用浏览器来源。</p>
        <p>开发环境请先执行 <code>npm run build</code>、<code>npm run preview:floorplans</code> 与 <code>npm run preview -- --port 5189</code>。部署时为原版分配独立 HTTPS 域名，并分别配置 <code>__AGENT_FABRIC_FLOORPLAN_ORIGINS__</code>。</p>
      </div>}
    </div>
    <footer className="floorplan-upstream-footer">
      <span>上游版本：<code>{app.commit.slice(0,12)}</code> · MIT · <a href={app.repo} target="_blank" rel="noopener noreferrer">原项目 GitHub</a></span>
      <span>原版功能保持独立；空间数据尚未与 SceneDocument v1 或 Agent-Job 同步。</span>
    </footer>
  </section>;
}
