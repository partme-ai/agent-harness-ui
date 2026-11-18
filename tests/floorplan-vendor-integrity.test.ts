import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
const SOURCES=[
  ["floorplan-3d","66432359c7043ca35f2318c33a4b81bcb179df968d0e94b235d323881d2ca353"],
  ["floorplan-3d-ai","6c1aa55e9b8e38315870649f09a7e20d12612f9f2e8fcdc283665542babd988c"]
];
test("vendored floorplan baselines are byte-identical to pinned audited upstream HTML",()=>{
 for(const [id,sha] of SOURCES){
   const root=new URL("../workspace/third_party/"+id+"/",import.meta.url);
   const body=readFileSync(new URL("index.html",root));
   assert.equal(createHash("sha256").update(body).digest("hex"),sha,id);
   assert.match(readFileSync(new URL("LICENSE",root),"utf8"),/MIT License/);
   assert.ok(readFileSync(new URL("README.md",root),"utf8").length>100);
 }
});
test("unmodified original source retains essential 2D, 3D, AI management and editing controls",()=>{
 const floor=readFileSync(new URL("../workspace/third_party/floorplan-3d/index.html",import.meta.url),"utf8");
 const ai=readFileSync(new URL("../workspace/third_party/floorplan-3d-ai/index.html",import.meta.url),"utf8");
 for(const snippet of ["const ROOMS","const WALLS","buildFurniture","localStorage","three@0.160.0"]){
   assert.ok(floor.includes(snippet),snippet);
 }
 for(const snippet of ["aiApiKey","AI", "localStorage","buildFurniture","three@0.160.0"]){
   assert.ok(ai.includes(snippet),snippet);
 }
});
