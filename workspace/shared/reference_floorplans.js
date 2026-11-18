// Upstream MIT sources are vendored byte-for-byte; this catalog only selects a separate-origin frame.
export const UPSTREAM_FLOORPLANS=Object.freeze([
  Object.freeze({
    id:"floorplan-3d",
    label:"原版 2D / 3D",
    repo:"https://github.com/wy51ai/floorplan-3d",
    commit:"730ec0923a018fdf38b4687c5ef385c7dcac451f",
    description:"SVG 户型编辑、家具拖拽、Three.js 漫游与视角切换"
  }),
  Object.freeze({
    id:"floorplan-3d-ai",
    label:"AI 户型工作室",
    repo:"https://github.com/faye25tom/floorplan-3d-ai",
    commit:"a575a3c330a5a54b5abad156eabbe517639d889b",
    description:"保留原版图片识别、预置户型、自由拼搭和自动软装"
  })
]);

/**
 * The legacy original editors must run on a DIFFERENT origin from the Harness.
 * It keeps their localStorage (including the AI editor's optional API key) separate
 * from Harness credentials without changing a single line of upstream source.
 */
const LOCAL_ORIGINS=Object.freeze({
  "floorplan-3d":"http://127.0.0.1:5187",
  "floorplan-3d-ai":"http://127.0.0.1:5188"
});
export function referenceOrigin(locationValue, configuredOrigins, id){
  if(!UPSTREAM_FLOORPLANS.some(app=>app.id===id))return null;
  const host=locationValue?.hostname;
  const harnessOrigin=locationValue?.origin;
  const local=host==="127.0.0.1"||host==="localhost";
  const configured=configuredOrigins&&typeof configuredOrigins==="object"?configuredOrigins[id]:undefined;
  const candidate=configured ?? (local?LOCAL_ORIGINS[id]:null);
  if(typeof candidate!=="string"||!candidate.trim())return null;
  try{
    const parsed=new URL(candidate);
    if(parsed.username||parsed.password||parsed.pathname!=="/"||parsed.search||parsed.hash)return null;
    const localRef=["127.0.0.1","localhost"].includes(parsed.hostname)&&parsed.protocol==="http:";
    if(parsed.protocol!=="https:"&&!localRef)return null;
    if(parsed.origin===harnessOrigin)return null;
    if(!local&&localRef)return null;
    return parsed.origin;
  }catch{return null;}
}
export function referenceUrl(id,locationValue,configuredOrigins){
  const app=UPSTREAM_FLOORPLANS.find(v=>v.id===id);
  if(!app)return null;
  const origin=referenceOrigin(locationValue,configuredOrigins,id);
  if(!origin)return null;
  const other=UPSTREAM_FLOORPLANS.find(item=>item.id!==id);
  // Both originals use 'huxing-design-v1': paths don't isolate localStorage.
  const otherOrigin=referenceOrigin(locationValue,configuredOrigins,other.id);
  if(otherOrigin&&otherOrigin===origin)return null;
  return origin+"/"+app.id+"/index.html";
}
