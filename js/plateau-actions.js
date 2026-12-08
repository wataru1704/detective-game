import * as THREE from "three";

export function createActionPose(model,player,material) {
  const bone=name=>{
    let result;
    model.traverse(object=>{ if (object.isBone && object.name.endsWith(name)) result=object; });
    return result;
  };
  const arms=["Right","Left"].map(side=>["Arm","ForeArm","Hand"].map(part=>bone(side+part)));
  const hips=bone("Hips");
  const spine=bone("Spine");
  const legs=["Right","Left"].map(side=>["UpLeg","Leg","Foot"].map(part=>bone(side+part)));
  const prop=new THREE.Group();
  const dark=material(0x292e32,.39);
  const top=material(0x454c52,.31);
  for (const [finish,x,y,z,w,h,d] of [
    [dark,0,0,.02,.09,.08,.24],[top,0,.045,.045,.084,.072,.26],
    [dark,0,-.07,-.057,.076,.13,.080],[dark,0,-.035,.065,.064,.042,.098],
  ]) {
    const part=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),finish);
    part.position.set(x,y,z);
    prop.add(part);
  }
  const flash=new THREE.Mesh(new THREE.OctahedronGeometry(.08),new THREE.MeshBasicMaterial({color:0xffd78a}));
  flash.scale.set(.70,.70,2.1);
  flash.position.set(0,.045,.226);
  prop.add(flash);
  prop.visible=false;
  player.add(prop);

  const traceGeometry=new THREE.BufferGeometry();
  const linePositions=new THREE.BufferAttribute(new Float32Array(6),3);
  traceGeometry.setAttribute("position",linePositions);
  const bolt=new THREE.Line(traceGeometry,new THREE.LineBasicMaterial({color:0xffce83,transparent:true,opacity:.88}));
  bolt.frustumCulled=false;
  bolt.userData.shotEffect=true;
  const mark=new THREE.Mesh(new THREE.SphereGeometry(.04,8,6),new THREE.MeshBasicMaterial({color:0xffb64d}));
  mark.userData.shotEffect=true;
  let shotAge=Infinity;
  let aimWeight=0;
  const saved=new Map();
  function remember(joint) {
    if (!saved.has(joint)) saved.set(joint,{p:joint.position.clone(),q:joint.quaternion.clone()});
  }
  const world=joint=>joint.getWorldPosition(new THREE.Vector3());
  function orient(joint,from,to,weight) {
    remember(joint);
    const delta=new THREE.Quaternion().setFromUnitVectors(from.normalize(),to.normalize());
    const rotation=delta.multiply(joint.getWorldQuaternion(new THREE.Quaternion()));
    rotation.premultiply(joint.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
    joint.quaternion.slerp(rotation,weight);
    joint.updateWorldMatrix(false,true);
  }
  function bend([upper,lower,end],target,elbow,weight) {
    const root=world(upper), joint=world(lower), tip=world(end);
    const first=joint.clone().sub(root), second=tip.clone().sub(joint);
    const axis=target.clone().sub(root);
    const a=first.length(),b=second.length();
    const length=THREE.MathUtils.clamp(axis.length(),Math.abs(a-b)+.001,(a+b)*.997);
    axis.normalize();
    const distance=(a*a-b*b+length*length)/(2*length);
    const hint=elbow.clone().sub(root);
    const bendAxis=hint.addScaledVector(axis,-hint.dot(axis)).normalize();
    const step=axis.clone().multiplyScalar(distance).addScaledVector(bendAxis,Math.sqrt(Math.max(0,a*a-distance*distance)));
    const shin=axis.multiplyScalar(length).sub(step);
    orient(upper,first,step,weight);
    orient(lower,world(end).sub(world(lower)),shin,weight);
  }
  function restore() {
    for (const [joint,{p,q}] of saved) {
      joint.position.copy(p);
      joint.quaternion.copy(q);
    }
    saved.clear();
  }
  function update(dt,{crouch,jump,aim,pitch}) {
    shotAge+=dt;
    aimWeight=THREE.MathUtils.damp(aimWeight,Number(aim),18,dt);
    player.updateMatrixWorld(true);
    if (crouch>.002 || jump>.002) {
      const feet=legs.map(([, , ankle])=>world(ankle));
      remember(hips);
      const down=world(hips);
      down.y-=.36*crouch;
      hips.position.copy(hips.parent.worldToLocal(down));
      hips.updateWorldMatrix(false,true);
      for (const [i,leg] of legs.entries()) {
        const sole=leg[2].getWorldQuaternion(new THREE.Quaternion());
        const local=player.worldToLocal(feet[i]);
        local.z+=(i===0?.04:-.05)*crouch+(i===0?.18:-.11)*jump;
        local.y+=(i===0?.17:.25)*jump;
        bend(leg,player.localToWorld(local),player.localToWorld(new THREE.Vector3(i===0?-.14:.14,.43,.55)),Math.min(1,crouch*1.8+jump));
        remember(leg[2]);
        leg[2].quaternion.copy(leg[2].parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(sole));
      }
      remember(spine);
      spine.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-.14*crouch));
      spine.updateWorldMatrix(false,true);
    }
    if (aimWeight>.012) {
      const recoil=.033*(1-THREE.MathUtils.smoothstep(shotAge,0,.075));
      const hand=new THREE.Vector3(-.155,1.36-.34*crouch+.40*Math.sin(pitch),.51-recoil);
      bend(arms[0],player.localToWorld(hand.clone()),player.localToWorld(new THREE.Vector3(-.38,.92,.17)),aimWeight);
      bend(arms[1],player.localToWorld(hand.clone().add(new THREE.Vector3(.09,-.05,.035))),player.localToWorld(new THREE.Vector3(.32,.94,.13)),aimWeight);
      prop.position.copy(player.worldToLocal(world(arms[0][2])));
      prop.position.z+=.045;
      prop.rotation.set(-pitch,0,0);
    }
    prop.visible=aimWeight>.42;
    flash.visible=shotAge<.034;
    bolt.visible=shotAge<.055;
    mark.visible=mark.userData.hit && shotAge<.095;
  }
  function fire(scene,point,hit) {
    shotAge=0;
    scene.add(bolt,mark);
    prop.updateWorldMatrix(true,true);
    const from=prop.localToWorld(new THREE.Vector3(0,.045,.21));
    linePositions.setXYZ(0,from.x,from.y,from.z);
    linePositions.setXYZ(1,point.x,point.y,point.z);
    linePositions.needsUpdate=true;
    mark.position.copy(point);
    mark.userData.hit=hit;
    flash.visible=true;
    bolt.visible=true;
    mark.visible=hit;
  }
  return {restore,update,fire};
}
