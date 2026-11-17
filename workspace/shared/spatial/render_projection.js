import {sceneToThree,sceneRotationToThree,validateScene} from "./domain/scene_model.js";

/** A 3D render projection, never a second scene database. */
export function projectSceneTo3D(document) {
  const scene=validateScene(document);
  const rooms=scene.rooms.map(room=>({
    id:room.id,name:room.name,floor:room.floor,wallHeight:room.wallHeight,
    polygon:room.polygon.map(point=>sceneToThree({...point,z:0})),
    walls:room.polygon.map((from,index)=>{
      const to=room.polygon[(index+1)%room.polygon.length];
      return {from:sceneToThree({...from,z:0}),to:sceneToThree({...to,z:0}),height:room.wallHeight};
    }),
  }));
  const objects=scene.objects.map(obj=>({
    id:obj.id,roomId:obj.roomId,kind:obj.kind,assetId:obj.assetId,
    position:sceneToThree(obj.position),rotationY:sceneRotationToThree(obj.rotation),
    size:structuredClone(obj.size),slots:[...obj.slots],
  }));
  return {
    sceneId:scene.id,version:{...scene.version},units:scene.units,
    rooms,objects,
    placements:scene.placements.map(placement=>{
      const anchor=objects.find(obj=>obj.id===placement.anchorObjectId);
      return {...placement,worldAnchor:{...anchor.position}};
    }),
    bindings:scene.bindings.map(binding=>({...binding})),
  };
}
