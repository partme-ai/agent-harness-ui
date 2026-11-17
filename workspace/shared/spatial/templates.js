import {newScene,validateScene} from "./domain/scene_model.js";
import {applySceneCommand} from "./scene_commands.js";

// Versioned, independently authored Partme templates; no BOSS artwork or JS assets.
export const OFFICE_TEMPLATES=Object.freeze([
  {id:"solo-workshop",name:"独立开发者工作室",category:"个人与小团队",description:"个人工位与灵感讨论",columns:2,rooms:[
    {name:"开发工作室",kind:"desk",count:1},{name:"想法讨论角",kind:"meeting-table",count:1}
  ]},
  {id:"startup-four",name:"四人创业办公室",category:"个人与小团队",description:"协作工位与小会议室",columns:2,rooms:[
    {name:"产品工位",kind:"desk",count:2},{name:"研发工位",kind:"desk",count:2},{name:"头脑风暴",kind:"meeting-table",count:1}
  ]},
  {id:"team-eight",name:"八人协作团队",category:"个人与小团队",description:"产品、研发及讨论协作",columns:2,rooms:[
    {name:"产品设计",kind:"desk",count:3},{name:"软件工程",kind:"desk",count:4},{name:"研发讨论",kind:"meeting-table",count:1}
  ]},
  {id:"team-twelve",name:"十二人工作室",category:"个人与小团队",description:"多小组协同与汇报",columns:3,rooms:[
    {name:"产品",kind:"desk",count:3},{name:"开发",kind:"desk",count:4},
    {name:"测试",kind:"desk",count:3},{name:"周会空间",kind:"meeting-table",count:1}
  ]},
  {id:"open-office-twenty",name:"二十人开放办公室",category:"企业与业务团队",description:"多工位开放平面与会议室",columns:3,rooms:[
    {name:"架构与平台",kind:"desk",count:4},{name:"产品设计",kind:"desk",count:4},
    {name:"业务开发",kind:"desk",count:4},{name:"客户交付",kind:"desk",count:4},
    {name:"质量保障",kind:"desk",count:4},{name:"协作会议",kind:"meeting-table",count:1}
  ]},
  {id:"enterprise-hq",name:"多部门企业总部",category:"企业与业务团队",description:"管理、研发、销售、财务与会议",columns:3,rooms:[
    {name:"战略指挥",kind:"meeting-table",count:1},{name:"产品研发",kind:"desk",count:4},
    {name:"设计体验",kind:"desk",count:3},{name:"市场增长",kind:"desk",count:4},
    {name:"客户销售",kind:"desk",count:4},{name:"财务行政",kind:"desk",count:3},
    {name:"会议中心",kind:"meeting-table",count:1},{name:"运营大屏",kind:"screen",count:1}
  ]},
  {id:"customer-success",name:"客户成功中心",category:"企业与业务团队",description:"工单、交付与客户续费协同",columns:2,rooms:[
    {name:"客户成功",kind:"desk",count:4},{name:"实施交付",kind:"desk",count:3},
    {name:"客户会议",kind:"meeting-table",count:1},{name:"服务数据",kind:"screen",count:1}
  ]},
  {id:"support-center",name:"智能客服运营中心",category:"企业与业务团队",description:"接待、质检、工单和服务看板",columns:3,rooms:[
    {name:"智能接待",kind:"desk",count:4},{name:"工单处理",kind:"desk",count:4},
    {name:"人工接管",kind:"desk",count:3},{name:"客服质检",kind:"desk",count:3},
    {name:"主管会议",kind:"meeting-table",count:1},{name:"服务运营屏",kind:"screen",count:1}
  ]},
  {id:"ai-studio",name:"AI 研发工作室",category:"专业工作空间",description:"架构、开发、测试协作",columns:3,rooms:[
    {name:"研发工位",kind:"desk",count:3},{name:"会议与讨论",kind:"meeting-table",count:1},{name:"质量验收",kind:"desk",count:2}
  ]},
  {id:"research-command",name:"研发作战指挥室",category:"专业工作空间",description:"架构、编排、代码和执行监控",columns:2,rooms:[
    {name:"架构讨论",kind:"meeting-table",count:1},{name:"代码开发",kind:"desk",count:4},
    {name:"测试验证",kind:"desk",count:4},{name:"执行监控",kind:"screen",count:1},
    {name:"交付验收",kind:"meeting-table",count:1}
  ]},
  {id:"classroom",name:"教育教学空间",category:"专业工作空间",description:"课堂教学、知识审核和互动",columns:2,rooms:[
    {name:"课堂教研",kind:"desk",count:3},{name:"教学白板",kind:"whiteboard",count:1},
    {name:"学习评估",kind:"desk",count:3}
  ]},
  {id:"creative-studio",name:"内容创作工作室",category:"专业工作空间",description:"策划、制作、审核与发布",columns:2,rooms:[
    {name:"选题策划",kind:"meeting-table",count:1},{name:"内容制作",kind:"desk",count:4},
    {name:"视觉设计",kind:"desk",count:3},{name:"发布监控",kind:"screen",count:1}
  ]},
].map(item=>Object.freeze({...item,rooms:Object.freeze(item.rooms.map(room=>Object.freeze(room)))})));
export function createSceneFromTemplate(templateId,sceneId="scene_"+crypto.randomUUID()){
  const template=OFFICE_TEMPLATES.find(t=>t.id===templateId);
  if(!template)throw Error("办公室模板不存在："+templateId);
  let scene=newScene(sceneId,template.name);
  scene.templateId=template.id;
  const colors=["#eaf3fb","#edf8f2","#fcf4ec","#f4effb","#eff6f7","#fef3f4"];
  template.rooms.forEach((spec,i)=>{
    const col=i%template.columns,row=Math.floor(i/template.columns);
    const x=0.8+col*6.5+(row%2===1?.25:0),y=0.8+row*5.2;
    const roomId="room_"+templateId+"_"+i;
    scene=applySceneCommand(scene,{type:"add-room",id:roomId,name:spec.name,x,y,width:5.7,depth:4.5,floor:colors[i%colors.length]});
    if(spec.kind==="desk"){
      for(let j=0;j<spec.count;j++){
        scene=applySceneCommand(scene,{type:"add-object",kind:"desk",id:"desk_"+templateId+"_"+i+"_"+j,roomId,x:x+1.2+(j%2)*2.5,y:y+1.35+Math.floor(j/2)*1.7});
      }
    }else{
      scene=applySceneCommand(scene,{type:"add-object",kind:spec.kind,id:"meeting_"+templateId+"_"+i,roomId,x:x+2.8,y:y+2.15});
      scene=applySceneCommand(scene,{type:"add-object",kind:"whiteboard",id:"board_"+templateId+"_"+i,roomId,x:x+3.8,y:y+0.65});
    }
  });
  return validateScene(scene);
}
