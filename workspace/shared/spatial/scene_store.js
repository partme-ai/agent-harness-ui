import {advanceSceneVersion,validateScene} from "./domain/scene_model.js";

/** P1 local draft only. Server/tenant persistence uses an authorized BFF later. */
export const SCENE_STORE_KEY="partme.spatial.local-drafts.v1";
const EMPTY=()=>({format:1,activeSceneId:null,scenes:[]});
export class SceneStoreError extends Error {
  constructor(code,message) {
    super(message);this.name="SceneStoreError";this.code=code;
  }
}
function decode(raw){
  if(raw===null||raw==="")return EMPTY();
  let library;
  try{library=JSON.parse(raw);}catch{throw new SceneStoreError("CORRUPT","本地空间文件损坏，请导出备份后检查");}
  if(!library || library.format!==1 || !Array.isArray(library.scenes) || library.scenes.length>50){
    throw new SceneStoreError("VERSION","本地场景库版本不兼容");
  }
  const ids=new Set();
  for(const scene of library.scenes){
    validateScene(scene);
    if(ids.has(scene.id))throw new SceneStoreError("DUPLICATE","本地场景 ID 重复");
    ids.add(scene.id);
  }
  if(library.activeSceneId!==null && !ids.has(library.activeSceneId))throw new SceneStoreError("INVALID_ACTIVE","当前场景引用不存在");
  return library;
}
export function createSceneRepository(storage,storageKey=SCENE_STORE_KEY){
  if(!storage || typeof storage.getItem!=="function" || typeof storage.setItem!=="function"){
    throw new SceneStoreError("NO_STORAGE","需要可用的本地存储");
  }
  const read=()=>decode(storage.getItem(storageKey));
  const write=lib=>{
    try{storage.setItem(storageKey,JSON.stringify(lib));}
    catch(error){throw new SceneStoreError("WRITE_FAILED","空间保存失败：磁盘已满或浏览器限制本地存储");}
  };
  const create=document=>{
    const scene=validateScene(document),library=read();
    if(library.scenes.length>=50)throw new SceneStoreError("LIMIT","本地最多保留 50 个场景");
    if(library.scenes.some(s=>s.id===scene.id))throw new SceneStoreError("CONFLICT","同名场景 ID 已存在");
    if(scene.version.revision!==0)throw new SceneStoreError("REVISION","新场景须从 revision 0 开始");
    library.scenes.push(scene);library.activeSceneId=scene.id;write(library);
    return structuredClone(scene);
  };
  return {
    readLibrary:()=>structuredClone(read()),
    list:()=>read().scenes.map(scene=>({
      id:scene.id,name:scene.name,templateId:scene.templateId,
      revision:scene.version.revision,rooms:scene.rooms.length,objects:scene.objects.length
    })),
    activeId:()=>read().activeSceneId,
    get:sceneId=>structuredClone(read().scenes.find(s=>s.id===sceneId)||null),
    create,
    save:(document,expectedRevision)=>{
      const candidate=validateScene(document),library=read();
      const index=library.scenes.findIndex(s=>s.id===candidate.id);
      if(index<0)throw new SceneStoreError("NOT_FOUND","场景已被移除");
      const current=library.scenes[index];
      if(!Number.isSafeInteger(expectedRevision)||current.version.revision!==expectedRevision || candidate.version.revision!==expectedRevision){
        throw new SceneStoreError("CONFLICT","空间已被另一个窗口更新，请刷新后重新编辑");
      }
      const next=advanceSceneVersion(candidate,expectedRevision+1);
      library.scenes[index]=next;write(library);
      return structuredClone(next);
    },
    activate:id=>{
      const library=read();
      if(!library.scenes.some(s=>s.id===id))throw new SceneStoreError("NOT_FOUND","场景不存在");
      library.activeSceneId=id;write(library);
      return id;
    },
    remove:id=>{
      const library=read();
      if(!library.scenes.some(s=>s.id===id))throw new SceneStoreError("NOT_FOUND","场景不存在");
      library.scenes=library.scenes.filter(s=>s.id!==id);
      if(library.activeSceneId===id)library.activeSceneId=library.scenes[0]?.id??null;
      write(library);
      return library.activeSceneId;
    },
    exportJSON:id=>{
      const scene=read().scenes.find(s=>s.id===id);
      if(!scene)throw new SceneStoreError("NOT_FOUND","场景不存在");
      return JSON.stringify(scene,null,2);
    },
    importJSON:(text,newId)=>{
      if(typeof text!=="string"||text.length>2_000_000)throw new SceneStoreError("SIZE","场景文件不得超过 2MB");
      let candidate;
      try{candidate=JSON.parse(text);}catch{throw new SceneStoreError("INVALID_JSON","不是合法的 JSON 场景文件");}
      const scene=validateScene(candidate);
      const imported={...scene,id:newId||"scene_"+crypto.randomUUID(),templateId:null,version:{schema:1,revision:0},name:scene.name+" · 导入"};
      return create(imported);
    }
  };
}
