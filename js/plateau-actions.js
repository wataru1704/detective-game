import * as THREE from "three";

// Exterior shapes for a fictional game prop. Coordinates are local to the
// character rig and used only for rendering.
function createSidearmProp(material) {
  const prop=new THREE.Group();
  prop.name="Fictional sidearm";
  const shell=material(0x353f49,.32,{metalness:.31});
  const edge=material(0x5c6873,.39,{metalness:.26});
  const inset=material(0x161d22,.63);
  const grip=material(0x2e353a,.84);
  const marker=material(0xd9d5a8,.46);

  function profile(points,width,bevel,finish,x=0) {
    const shape=new THREE.Shape();
    points.forEach(([z,y],i)=>i ? shape.lineTo(-z,y) : shape.moveTo(-z,y));
    shape.closePath();
    const form=new THREE.ExtrudeGeometry(shape,{depth:width,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,steps:1});
    form.translate(0,0,-width/2);
    form.rotateY(Math.PI/2);
    const mesh=new THREE.Mesh(form,finish);
    mesh.position.x=x;
    prop.add(mesh);
    return mesh;
  }

  profile([[-.056,.036],[-.042,.055],[.133,.055],[.163,.043],[.163,.019],[.152,.008],[-.045,.008]],
    .040,.0035,[shell,edge]);
  profile([[-.057,.009],[.140,.009],[.126,-.012],[.074,-.017],[.060,-.028],[.021,-.031],
    [-.007,-.109],[-.065,-.113],[-.072,-.101],[-.043,-.018]],.037,.003,[grip,shell]);
  profile([[-.017,-.014],[.071,-.013],[.077,-.028],[.069,-.049],[.052,-.058],
    [.002,-.058],[-.009,-.051],[-.002,-.043],[.049,-.043],[.060,-.036],[.060,-.026],[-.020,-.026]],
    .028,.0018,grip);
  profile([[-.067,-.104],[-.006,-.101],[-.010,-.118],[-.063,-.121]],.044,.002,inset);
  for (const side of [-1,1]) {
    profile([[-.044,-.026],[.002,-.030],[-.018,-.099],[-.057,-.104],[-.064,-.097]],
      .0024,.0018,inset,side*.0215);
    for (let i=0;i<6;i++) {
      const z=-.036+i*.009;
      profile([[z,.020],[z+.004,.020],[z+.012,.044],[z+.008,.044]],.0008,.0003,inset,side*.0237);
    }
    for (let i=0;i<5;i++) {
      const y=-.047-i*.009;
      profile([[-.055,y],[-.013-i*.003,y+.003],[-.014-i*.003,y-.001],[-.056,y-.004]],
        .001,.0004,grip,side*.0242);
    }
  }
  for (const [z,width] of [[.129,.014],[-.042,.023]]) {
    profile([[z-.007,.053],[z-.004,.064],[z+.005,.064],[z+.008,.053]],width,.0017,inset);
  }
  profile([[.124,.062],[.131,.062],[.131,.065],[.124,.065]],.006,.0003,marker);
  const frontAccent=new THREE.Mesh(new THREE.CircleGeometry(.011,20),inset);
  frontAccent.position.set(0,.030,.167);
  prop.add(frontAccent);
  return prop;
}

export function createActionPose(model,player,material) {
  const bone=name=>{
    let result;
    model.traverse(object=>{ if (object.isBone && object.name.endsWith(name)) result=object; });
    return result;
  };
  const arms=["Right","Left"].map(side=>["Arm","ForeArm","Hand"].map(part=>bone(side+part)));
  const fingers=["Right","Left"].map(side=>["Middle","Ring","Pinky","Index"].flatMap(finger=>
    [1,2,3].map(segment=>({joint:bone(side+"Hand"+finger+segment),angle:(finger==="Index"?.46:.73)*(segment===1?.66:1)}))
  ));
  const fingerAxis=new THREE.Vector3(0,0,1);
  const hips=bone("Hips");
  const torso=[bone("Spine"),bone("Spine1"),bone("Spine2")];
  const head=bone("Head");
  const legs=["Right","Left"].map(side=>["UpLeg","Leg","Foot"].map(part=>bone(side+part)));
  const prop=createSidearmProp(material);
  const flashOrigin=new THREE.Vector3(0,.030,.176);
  const flash=new THREE.Mesh(new THREE.OctahedronGeometry(.08),new THREE.MeshBasicMaterial({color:0xffd78a}));
  flash.scale.set(.38,.38,1.1);
  flash.position.copy(flashOrigin);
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
  const wristX=new THREE.Vector3(0,-.74,.67).normalize();
  const wristY=new THREE.Vector3(0,-wristX.z,wristX.y);
  const wristZ=new THREE.Vector3().crossVectors(wristX,wristY);
  const wristPose=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(wristX,wristY,wristZ));
  const proneAxis=new THREE.Vector3(1,0,0);
  const proneTilt=new THREE.Quaternion();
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
  function pitchJoint(joint,angle) {
    remember(joint);
    const axis=new THREE.Vector3(1,0,0)
      .applyQuaternion(player.getWorldQuaternion(new THREE.Quaternion()))
      .applyQuaternion(joint.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
    joint.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis,angle));
    joint.updateWorldMatrix(false,true);
  }
  function update(dt,{crouch,jump,takeoff,descent,land,travel,aim,pitch,prone=0,reach=0}) {
    shotAge+=dt;
    aimWeight=THREE.MathUtils.damp(aimWeight,Number(aim),18,dt);
    player.updateMatrixWorld(true);
    if (Math.max(crouch,jump,takeoff,descent,land)>.002) {
      const feet=legs.map(([, , ankle])=>world(ankle));
      remember(hips);
      const down=world(hips);
      down.y-=.36*crouch+.082*land;
      hips.position.copy(hips.parent.worldToLocal(down));
      hips.updateWorldMatrix(false,true);
      for (const [i,leg] of legs.entries()) {
        const sole=leg[2].getWorldQuaternion(new THREE.Quaternion());
        const local=player.worldToLocal(feet[i]);
        local.z+=(i===0?.04:-.05)*crouch+(i===0?.18:-.11)*jump;
        local.y+=(i===0?.17:.25)*jump;
        bend(leg,player.localToWorld(local),player.localToWorld(new THREE.Vector3(i===0?-.14:.14,.43,.55)),Math.min(1,crouch*1.8+jump+land));
        remember(leg[2]);
        leg[2].quaternion.copy(leg[2].parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(sole));
      }
      const lean=.39*crouch+(.13+.12*travel)*jump-.12*takeoff+.09*descent+.23*land;
      torso.forEach((joint,index)=>pitchJoint(joint,lean*[.44,.36,.20][index]));
      pitchJoint(head,-lean*.55);
      for (const [i,arm] of arms.entries()) {
        const side=i===0?-1:1;
        const lift=Math.max(jump,takeoff*.9,descent);
        const weight=Math.max(.77*crouch,lift,.67*land)*(1-aimWeight);
        if (weight<.002) continue;
        const stride=player.worldToLocal(world(arm[2]));
        const target=new THREE.Vector3(
          side*(.26+.11*descent+.04*land),
          .91-.25*crouch+.27*takeoff+.19*jump+.12*descent,
          .15+.16*crouch+.21*takeoff+.08*land+(i===0?.09:-.07)*travel*jump+stride.z*.26*crouch,
        );
        bend(arm,player.localToWorld(target),player.localToWorld(new THREE.Vector3(side*.43,.97-.19*crouch,-.21)),weight);
      }
    }
    if (prone>.002) {
      remember(model);
      model.quaternion.premultiply(proneTilt.setFromAxisAngle(proneAxis,1.52*prone));
      model.position.y+=.125*prone;
      model.position.z-=.59*prone;
      model.updateWorldMatrix(false,true);
      pitchJoint(head,-.27*prone);
      for (const [i,arm] of arms.entries()) {
        const side=i===0?-1:1;
        const target=player.localToWorld(new THREE.Vector3(side*(.23-.05*reach),.095+.23*reach,.88+.16*reach));
        const elbow=player.localToWorld(new THREE.Vector3(side*.38,.10+.24*reach,.61));
        bend(arm,target,elbow,prone);
        pitchJoint(legs[i][0],(i===0?.11:-.05)*prone*reach);
        pitchJoint(legs[i][1],-(i===0?.22:.12)*prone*reach);
      }
    }
    if (aimWeight>.012 && prone<.25) {
      const recoil=.033*(1-THREE.MathUtils.smoothstep(shotAge,0,.075));
      const hand=new THREE.Vector3(-.205,1.38-.34*crouch+.40*Math.sin(pitch),.52-recoil);
      bend(arms[0],player.localToWorld(hand.clone()),player.localToWorld(new THREE.Vector3(-.38,.92,.17)),aimWeight);
      bend(arms[1],player.localToWorld(hand.clone().add(new THREE.Vector3(.072,-.043,.075))),player.localToWorld(new THREE.Vector3(.32,.94,.13)),aimWeight);
      const wrist=arms[0][2];
      remember(wrist);
      const worldPose=player.getWorldQuaternion(new THREE.Quaternion()).multiply(wristPose);
      const localPose=wrist.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(worldPose);
      wrist.quaternion.slerp(localPose,aimWeight);
      for (const handFingers of fingers) {
        for (const {joint,angle} of handFingers) {
          remember(joint);
          joint.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(fingerAxis,angle*aimWeight));
        }
      }
      prop.position.copy(player.worldToLocal(world(arms[0][2])));
      prop.rotation.set(-pitch,0,0);
      prop.position.add(new THREE.Vector3(.012,.009,.073).applyEuler(prop.rotation));
    }
    prop.visible=aimWeight>.42 && prone<.25;
    flash.visible=shotAge<.034;
    bolt.visible=shotAge<.055;
    mark.visible=mark.userData.hit && shotAge<.095;
  }
  function fire(scene,point,hit) {
    shotAge=0;
    scene.add(bolt,mark);
    prop.updateWorldMatrix(true,true);
    const from=prop.localToWorld(flashOrigin.clone());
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
