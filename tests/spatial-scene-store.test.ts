import test from "node:test";
import assert from "node:assert/strict";
import {newScene,makeRectRoom} from "../workspace/shared/spatial/domain/scene_model.js";
import {createSceneRepository,SceneStoreError} from "../workspace/shared/spatial/scene_store.js";
const memory=()=>{
 const map=new Map();
 return {getItem:key=>map.get(key)??null,setItem:(k,v)=>map.set(k,v),removeItem:key=>map.delete(key)};
};
test("P1 scene local draft creates, persists, increments revision and restores on reopen",()=>{
 const storage=memory(),repo=createSceneRepository(storage);
 const scene=newScene("scene1","研发工作室");
 scene.rooms.push(makeRectRoom({id:"r1",name:"工程室",x:1,y:1,width:5,depth:4}));
 repo.create(scene);
 assert.equal(repo.activeId(),"scene1");
 let edited=repo.get("scene1");
 edited.name="研发工作室更新";
 const saved=repo.save(edited,0);
 assert.equal(saved.version.revision,1);
 assert.equal(repo.get("scene1").name,"研发工作室更新");
 assert.equal(createSceneRepository(storage).get("scene1").version.revision,1);
 assert.deepEqual(repo.list().map(v=>v.rooms),[1]);
});
test("P1 editing stale revision fails closed rather than silently overwriting newer scene",()=>{
 const repo=createSceneRepository(memory());
 repo.create(newScene("scene1"));
 const a=repo.get("scene1"),b=repo.get("scene1");
 a.name="最新";repo.save(a,0);
 b.name="旧版本";
 assert.throws(()=>repo.save(b,0),error=>error instanceof SceneStoreError&&error.code==="CONFLICT");
 assert.equal(repo.get("scene1").name,"最新");
});
test("P1 export/import preserves geometry but uses fresh identity and revision; no overwrite",()=>{
 const repo=createSceneRepository(memory()),scene=newScene("sc1");
 scene.rooms.push(makeRectRoom({id:"r1",name:"会议室",x:1,y:2,width:5,depth:3}));
 repo.create(scene);
 const backup=repo.exportJSON("sc1");
 const copy=repo.importJSON(backup,"sc2");
 assert.equal(copy.id,"sc2");
 assert.equal(copy.version.revision,0);
 assert.equal(copy.rooms[0].polygon[0].y,2);
 assert.equal(repo.list().length,2);
 assert.throws(()=>repo.importJSON(backup,"sc2"),/已存在/);
});
test("P1 invalid import and quota errors preserve existing valid document",()=>{
 const storage=memory(),repo=createSceneRepository(storage);
 repo.create(newScene("sc1"));
 assert.throws(()=>repo.importJSON("{bad","sc2"),/JSON/);
 assert.throws(()=>repo.importJSON(JSON.stringify({...newScene("x"),password:"secret"}),"sc2"),/不能存储凭据/);
 assert.equal(repo.list().length,1);
 const failing={...storage,setItem(){throw new Error("QuotaExceededError");}};
 assert.throws(()=>createSceneRepository(failing).create(newScene("sc3")),e=>e.code==="WRITE_FAILED");
});
test("P1 selected active scene restores across repository instances",()=>{
 const storage=memory(),repo=createSceneRepository(storage);
 repo.create(newScene("one"));repo.create(newScene("two"));
 repo.activate("one");
 assert.equal(createSceneRepository(storage).activeId(),"one");
 assert.equal(repo.remove("one"),"two");
 assert.equal(createSceneRepository(storage).activeId(),"two");
});
