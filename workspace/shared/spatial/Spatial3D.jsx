import React,{useEffect,useRef,useState} from "react";
import * as THREE from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {CSS2DRenderer,CSS2DObject} from "three/addons/renderers/CSS2DRenderer.js";
import {projectSceneTo3D} from "./render_projection.js";
import "./spatial_3d.css";

/** Original procedural models; source of truth remains SceneDocument v1. */
function objectGroup(object,selected){
  const {size,kind}=object;
  const group=new THREE.Group();
  group.userData.objectId=object.id;
  group.position.set(object.position.x,0,object.position.z);
  group.rotation.y=object.rotationY;
  const color=kind==="desk"?0x8aa6c4:kind==="meeting-table"?0xbfa17a:kind==="whiteboard"?0xe5f1f7:
    kind==="screen"?0x416b9b:kind==="plant"?0x619c6d:kind==="sofa"?0x98a7c2:0xaeb8c7;
  const material=(hex)=>new THREE.MeshStandardMaterial({color:hex,roughness:.6,metalness:.05});
  function cuboid(w,h,d,x,y,z,hex=color){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material(hex));
    mesh.position.set(x,y,z);
    mesh.castShadow=true;mesh.receiveShadow=true;
    group.add(mesh);return mesh;
  }
  const {width:w,depth:d,height:h}=size;
  if(kind==="desk"||kind==="meeting-table"){
    cuboid(w,.11,d,0,h,0);
    for(const x of [-w*.41,w*.41])for(const z of [-d*.36,d*.36])cuboid(.09,h-.1,.09,x,(h-.1)/2,z,0xa0aabb);
    if(kind==="desk")cuboid(Math.min(w*.36,.60),.35,.075,0,h+.24,-d*.16,0x314964);
    if(kind==="meeting-table"){
      for(let i=0;i<4;i++){
        const side=i%2===0?-1:1;
        cuboid(.42,.35,.45,side*(w*.30),.32,i<2?-d*.80:d*.80,0x8998a8);
      }
    }
  }else if(kind==="screen"||kind==="whiteboard"){
    const height=kind==="screen"?1.15:1.05;
    cuboid(w,height,.075,0,Math.max(h,height)*.70,0,kind==="screen"?0x304767:0xeaf1f5);
    cuboid(w*.80,height*.70,.006,0,Math.max(h,height)*.70,-.044,kind==="screen"?0x58a2c9:0xb7d7e6);
    cuboid(.075,.65,.075,0,.33,0,0x7d92aa);
  }else if(kind==="plant"){
    const pot=new THREE.Mesh(new THREE.CylinderGeometry(.23,.20,.38,9),material(0xd0b39a));
    pot.position.y=.21;group.add(pot);
    const leaves=new THREE.Mesh(new THREE.ConeGeometry(.48,.95,10),material(0x5d9e75));
    leaves.position.y=.85;group.add(leaves);
  }else if(kind==="sofa"){
    cuboid(w,.43,d,0,.36,0);
    cuboid(w,.62,.19,0,.74,d*.36,0x8294b0);
  }else if(kind==="chair"){
    cuboid(w,.11,d,0,.48,0);
    cuboid(w,.50,.10,0,.83,d*.35);
  }else{
    cuboid(w,h,d,0,h/2,0);
  }
  if(selected){
    const focus=new THREE.BoxHelper(group,0x1875d8);
    focus.userData.objectId=object.id;
    group.add(focus);
  }
  return group;
}
function roomFloor(room){
  const shape=new THREE.Shape();
  room.polygon.forEach((v,i)=>i===0?shape.moveTo(v.x,-v.z):shape.lineTo(v.x,-v.z));
  shape.closePath();
  const geometry=new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI/2);
  const material=new THREE.MeshStandardMaterial({color:room.floor,roughness:.95,metalness:0,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.y=.012;
  mesh.receiveShadow=true;
  return mesh;
}
function drawRoom(room,scene,labels,cutaway){
  const floor=roomFloor(room);
  scene.add(floor);
  const wallMaterial=new THREE.MeshStandardMaterial({
    color:0xc6d4e1,roughness:.93,metalness:0,transparent:true,opacity:cutaway?.34:.76,side:THREE.DoubleSide
  });
  for(const wall of room.walls){
    const dx=wall.to.x-wall.from.x,dz=wall.to.z-wall.from.z;
    const length=Math.hypot(dx,dz);
    const geometry=new THREE.BoxGeometry(length,wall.height,.10);
    const mesh=new THREE.Mesh(geometry,wallMaterial);
    mesh.position.set((wall.to.x+wall.from.x)/2,wall.height/2,(wall.to.z+wall.from.z)/2);
    mesh.rotation.y=Math.atan2(-dz,dx);
    mesh.receiveShadow=true;
    scene.add(mesh);
  }
  const x=room.polygon.reduce((sum,v)=>sum+v.x,0)/room.polygon.length;
  const z=room.polygon.reduce((sum,v)=>sum+v.z,0)/room.polygon.length;
  const el=document.createElement("span");
  el.className="spatial-3d-room-tag";
  el.textContent=room.name;
  const tag=new CSS2DObject(el);
  tag.position.set(x,.22,z);
  labels.add(tag);
}
function getSceneCenter(projected){
  const coordinates=projected.rooms.flatMap(room=>room.polygon);
  if(!coordinates.length)return {x:0,z:0,span:12};
  const xs=coordinates.map(v=>v.x),zs=coordinates.map(v=>v.z);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
  return {x:(minX+maxX)/2,z:(minZ+maxZ)/2,span:Math.max(10,maxX-minX,maxZ-minZ)};
}
export function Spatial3D({scene,selected,onSelect,verifiedActors,runtime}){
  const mount=useRef(null),cameraState=useRef(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    let alive=true,renderer=null,controls=null,labels=null,observer=null,threeScene=null,listener=null;
    let canvas=null;
    try{
      const host=mount.current;
      if(!host)return;
      setError("");
      const projected=projectSceneTo3D(scene);
      const bounds=getSceneCenter(projected);
      threeScene=new THREE.Scene();
      threeScene.background=new THREE.Color(0xf2f5f9);
      const camera=new THREE.PerspectiveCamera(46,1,.1,500);
      const look=new THREE.Vector3(bounds.x,0,bounds.z);
      if(cameraState.current){
        camera.position.fromArray(cameraState.current.position);
        look.fromArray(cameraState.current.target);
      }else{
        camera.position.set(bounds.x+bounds.span*.64,bounds.span*.95+5,bounds.z+bounds.span*.78);
      }
      renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:"default"});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
      renderer.shadowMap.enabled=false;
      renderer.outputColorSpace=THREE.SRGBColorSpace;
      canvas=renderer.domElement;
      canvas.setAttribute("aria-label","办公室 Three.js 三维场景");
      host.appendChild(canvas);
      labels=new CSS2DRenderer();
      labels.domElement.style.position="absolute";
      labels.domElement.style.inset="0";
      labels.domElement.style.pointerEvents="none";
      host.appendChild(labels.domElement);
      const overlay=new THREE.Group();threeScene.add(overlay);
      const ambient=new THREE.HemisphereLight(0xffffff,0xb2c6d8,2.6);
      threeScene.add(ambient);
      const sun=new THREE.DirectionalLight(0xffffff,1.55);
      sun.position.set(bounds.x-10,bounds.span+12,bounds.z+9);threeScene.add(sun);
      const ground=new THREE.Mesh(new THREE.PlaneGeometry(bounds.span*2.8,bounds.span*2.8),
        new THREE.MeshStandardMaterial({color:0xeaf0f6,side:THREE.DoubleSide,roughness:1}));
      ground.rotation.x=-Math.PI/2;
      ground.position.set(bounds.x,-.05,bounds.z);
      threeScene.add(ground);
      const grid=new THREE.GridHelper(bounds.span*2.8,Math.min(80,Math.max(16,Math.round(bounds.span*2.8))),0xc8d3e1,0xe0e7ef);
      grid.position.set(bounds.x,-.035,bounds.z);
      threeScene.add(grid);
      projected.rooms.forEach(room=>drawRoom(room,threeScene,overlay,true));
      const selectables=[];
      projected.objects.forEach(obj=>{
        const group=objectGroup(obj,selected?.kind==="object"&&selected.id===obj.id);
        selectables.push(group);threeScene.add(group);
      });
      // The avatar anchor is spatial only. Unknown or unauthorized actors must never appear "running".
      for(const placement of projected.placements){
        const group=new THREE.Group();
        group.position.set(placement.worldAnchor.x+.34,0,placement.worldAnchor.z+.42);
        const verified=verifiedActors?.has(placement.actorInstanceId);
        const state=verified?runtime?.[placement.actorInstanceId]?.state:null;
        const color=!verified?0xa0a9b8:state==="running"?0x39a47c:state==="waiting"?0xd1a44e:
          state==="failed"?0xcc615d:0x7687a7;
        const body=new THREE.Mesh(new THREE.CapsuleGeometry(.18,.42,4,8),
          new THREE.MeshStandardMaterial({color}));
        body.position.y=.48;group.add(body);
        threeScene.add(group);
      }
      controls=new OrbitControls(camera,canvas);
      controls.target.copy(look);
      controls.enableDamping=false;
      controls.maxPolarAngle=Math.PI*.49;
      controls.minDistance=1;controls.maxDistance=160;
      controls.update();
      const render=()=>{
        const width=host.clientWidth||500,height=host.clientHeight||440;
        camera.aspect=width/height;
        camera.updateProjectionMatrix();
        renderer.setSize(width,height,false);
        labels.setSize(width,height);
        renderer.render(threeScene,camera);
        labels.render(threeScene,camera);
      };
      controls.addEventListener("change",render);
      observer=new ResizeObserver(render);observer.observe(host);
      listener=event=>{
        const rect=canvas.getBoundingClientRect();
        const mouse=new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-((event.clientY-rect.top)/rect.height*2-1));
        const raycaster=new THREE.Raycaster();
        raycaster.setFromCamera(mouse,camera);
        const hits=raycaster.intersectObjects(selectables,true);
        let obj=hits[0]?.object;
        while(obj && !obj.userData?.objectId)obj=obj.parent;
        if(obj?.userData?.objectId)onSelect({kind:"object",id:obj.userData.objectId});
      };
      canvas.addEventListener("click",listener);
      render();
      // Keep view orientation when editing the same canonical scene and returning from 2D.
      const saveCamera=()=>cameraState.current={position:camera.position.toArray(),target:controls.target.toArray()};
      controls.addEventListener("end",saveCamera);
    }catch(cause){
      if(alive)setError("无法启动三维场景："+(cause?.message||"WebGL 不可用"));
    }
    return ()=>{
      alive=false;
      observer?.disconnect();
      if(canvas&&listener)canvas.removeEventListener("click",listener);
      if(controls) {
        cameraState.current={position:controls.object.position.toArray(),target:controls.target.toArray()};
        controls.dispose();
      }
      if(threeScene)threeScene.traverse(node=>{
        node.geometry?.dispose();
        if(node.material){
          for(const material of Array.isArray(node.material)?node.material:[node.material])material?.dispose();
        }
      });
      renderer?.dispose();
      renderer?.domElement?.remove();
      labels?.domElement?.remove();
    };
  },[scene.id,scene.version.revision,selected?.id,selected?.kind,verifiedActors,runtime]);
  return <div className="spatial-3d-shell" role="region" aria-label="Three.js 3D 办公室视图">
    <div className="spatial-3d-mount" ref={mount}/>
    {error&&<div className="spatial-3d-error" role="alert">{error}<p>请切回 2D 进行编辑。此错误不会丢失空间数据。</p></div>}
    <div className="spatial-3d-help">鼠标拖动旋转 · 滚轮缩放 · 右键平移 · 点击设备选中</div>
  </div>;
}
export default Spatial3D;
