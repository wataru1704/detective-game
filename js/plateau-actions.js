import * as THREE from "three";

// Position targets in character space (metres), with pelvis pitch in radians.
// Each row gives the pelvis, both wrists, the right and left ankles, chest pitch and palm contact.
const flat=[.15,.28,1.51,.23,.085,.87,.08,-.53,.075,-.55,-.025,1];
const riseFrames=[
  [0,flat],
  [.22,[.27,.23,1.32,.24,.08,.64,.081,-.51,.08,-.46,-.30,1]],
  [.43,[.42,.04,1.20,.24,.08,.64,.083,.22,.12,-.48,-.16,1]],
  [.65,[.61,.035,.54,.29,.31,.46,.083,.22,.13,-.48,-.095,.16]],
  [.77,[.73,.04,.29,.25,.54,.23,.083,.22,.20,-.26,-.06,0]],
  [.86,[.83,.04,.18,.25,.69,.15,.083,.22,.13,-.11,-.06,0]],
  [1,[.94,0,0,.24,.91,.06,.082,.025,.082,-.04,0,0]],
];
const diveFrames=[
  [0,[.90,0,.08,.26,.84,.20,.08,-.15,.09,.14,.06,0]],
  [.17,[.73,.09,.39,.30,.87,.30,.082,-.19,.25,-.36,.10,0]],
  [.39,[.53,.11,.98,.25,.62,.79,.19,-.57,.33,-.52,.04,0]],
  [.61,[.29,.18,1.41,.22,.17,.94,.14,-.54,.20,-.53,-.08,.48]],
  [.73,[.24,.23,1.46,.23,.08,.94,.10,-.54,.115,-.54,-.14,1]],
  [1,flat],
];

// Timings are for the fictional game animation. Travel is in scene metres.
export const meleeMoves=[
  {duration:.31,impact:.14,travel:.17,range:.99,damage:15,kind:"glance",limb:0},
  {duration:.35,impact:.16,travel:.20,range:1.03,damage:19,kind:"twist",limb:1},
  {duration:.42,impact:.21,travel:.23,range:1.16,damage:24,kind:"fold",limb:2},
  {duration:.55,impact:.27,travel:.27,range:1.24,damage:42,kind:"reel",limb:3},
];

const hitProfiles={
  glance:[.33,.10,.24,.15,.37],
  twist:[.39,.15,.38,.12,.48],
  fold:[.45,.23,.55,.29,.25],
  reel:[.50,.21,.42,.31,.30],
  flinch:[.38,.10,.31,.24,.30],
};

const falls={
  back:[.64,-1.53,-.09,.04,.16,.05],
  front:[.70,1.53,.09,.51,.13,0],
  side:[.67,.18,.22,.12,.16,1.50],
  knees:[.81,.69,.085,.48,.24,.29],
};

function groundPoseAt(frames,progress) {
  const index=frames.findIndex(([time])=>time>=progress);
  if (index===0) return frames[0][1];
  const [start,previous]=frames[index-1];
  const [end,next]=frames[index];
  const t=(progress-start)/(end-start);
  return previous.map((value,i)=>THREE.MathUtils.lerp(value,next[i],t));
}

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

export function createCharacterPose(model,player) {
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
  const saved=new Map();
  function remember(joint) {
    if (!saved.has(joint)) saved.set(joint,{p:joint.position.clone(),q:joint.quaternion.clone()});
  }
  const world=joint=>joint.getWorldPosition(new THREE.Vector3());
  const wristX=new THREE.Vector3(0,-.74,.67).normalize();
  const wristY=new THREE.Vector3(0,-wristX.z,wristX.y);
  const wristZ=new THREE.Vector3().crossVectors(wristX,wristY);
  const wristPose=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(wristX,wristY,wristZ));
  const palmPoints=["Right","Left"].map(side=>bone(side+"HandMiddle1"));
  const sidewaysAxis=new THREE.Vector3(1,0,0);
  const groundFootTilt=new THREE.Quaternion();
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
  function rotateJoint(joint,x,y,z) {
    remember(joint);
    const local=joint.parent.getWorldQuaternion(new THREE.Quaternion()).invert()
      .multiply(player.getWorldQuaternion(new THREE.Quaternion()));
    const rotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,"YXZ"));
    joint.quaternion.premultiply(rotation.premultiply(local).multiply(local.invert()));
    joint.updateWorldMatrix(false,true);
  }
  const pitchJoint=(joint,angle)=>rotateJoint(joint,angle,0,0);
  const localPoint=(x,y,z)=>player.localToWorld(new THREE.Vector3(x,y,z));
  function offsetHips(x,y,z,weight) {
    remember(hips);
    const position=player.worldToLocal(world(hips)).addScaledVector(new THREE.Vector3(x,y,z),weight);
    hips.position.copy(hips.parent.worldToLocal(player.localToWorld(position)));
    hips.updateWorldMatrix(false,true);
  }
  function strike(move,{age,index,queued}) {
    const t=age/move.duration;
    const impact=move.impact/move.duration;
    const enter=index>0 ? 1 : THREE.MathUtils.smoothstep(t,0,.19);
    const release=queued>0 ? 1 : 1-THREE.MathUtils.smoothstep(t,.73,1);
    const weight=enter*release;
    if (weight<.002) return;
    const swing=THREE.MathUtils.smoothstep(t,.21,impact)*(1-THREE.MathUtils.smoothstep(t,impact+.10,.87));
    const wind=Math.sin(Math.PI*THREE.MathUtils.clamp(t/impact,0,1));
    const drive=swing-.50*wind;
    const kick=move.limb>=2;
    const side=move.limb%2===0 ? -1 : 1;
    const sweep=move.limb===3;
    const feet=legs.map(([, , ankle])=>({position:player.worldToLocal(world(ankle)),rotation:ankle.getWorldQuaternion(new THREE.Quaternion())}));
    offsetHips(-side*(kick?.11:.041)*drive,-(.035+.072*wind+(kick?.052:0)),(kick?.08:.15)*drive,weight);
    rotateJoint(hips,kick?-.11*drive:.09*drive,side*(sweep?.61:kick?.32:.23)*drive,side*(kick?.15:.05)*drive);
    torso.forEach(joint=>rotateJoint(joint,weight*(kick?-.18:.16)*drive/3,
      weight*side*(kick?.31:.59)*drive/3,-weight*side*.12*drive/3));
    rotateJoint(head,-weight*.11*drive,-weight*side*.19*drive,0);
    for (const [i,arm] of arms.entries()) {
      const sign=i===0?-1:1;
      const striking=!kick && i===move.limb;
      const outer=move.limb===1 ? -.20 : .07;
      const x=striking ? sign*(.25+(outer-.25)*swing+.07*wind) : sign*(.25+.16*swing*Number(kick));
      const y=striking ? 1.21+.12*swing-.08*wind : 1.21+.12*wind-.23*swing*Number(kick);
      const z=striking ? .29+.44*swing-.26*wind : .29-.24*swing*Number(kick);
      bend(arm,localPoint(x,y,z),localPoint(sign*.48,1.04,-.10),weight);
      for (const {joint,angle} of fingers[i]) {
        remember(joint);
        joint.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(fingerAxis,angle*weight));
      }
    }
    for (const [i,leg] of legs.entries()) {
      const [, , ankle]=leg;
      const sign=i===0?-1:1;
      const striking=kick && i===move.limb-2;
      const {position,rotation}=feet[i];
      const lift=striking ? Math.max(.82*swing,.79*wind) : 0;
      position.x+=striking ? sign*((sweep?.33:.12)*wind+(sweep?-.28:.03)*swing) : sign*.055*wind;
      position.y+=striking ? lift*(sweep?.97:.75) : 0;
      position.z+=striking ? (sweep?.74:.79)*swing+.20*wind : -.025*drive;
      bend(leg,player.localToWorld(position),localPoint(sign*.24,.52,position.z+.32),weight);
      const twist=new THREE.Quaternion().setFromEuler(new THREE.Euler(
        striking?-.38*lift:0,striking && sweep?side*.56*swing:0,0));
      const facing=player.getWorldQuaternion(new THREE.Quaternion());
      const goal=twist.premultiply(facing).multiply(facing.invert()).multiply(rotation);
      remember(ankle);
      ankle.quaternion.copy(ankle.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(goal));
    }
  }
  function react(reaction) {
    const {kind,age,side,front,down}=reaction;
    const profile=down ? falls[kind] : hitProfiles[kind];
    const t=THREE.MathUtils.clamp(age/profile[0],0,1);
    const jolt=THREE.MathUtils.smoothstep(t,0,.20)*(1-THREE.MathUtils.smoothstep(t,.31,1));
    const settle=THREE.MathUtils.smoothstep(t,.12,.93);
    const [,lean,drop,reach,turn,roll]=down ? profile : [0,profile[3]*front,profile[1],profile[2],profile[4],.18];
    const fold=down ? settle : jolt;
    const weight=down ? THREE.MathUtils.smoothstep(t,0,.55) : jolt;
    if (weight<.002) return;
    const base=player.worldToLocal(world(hips));
    if (down) {
      const floor=kind==="knees" ? .39 : .135;
      offsetHips(side*drop*fold,(floor-base.y)*fold,(kind==="back"?-.09:.08)*fold,1);
    } else offsetHips(side*.06*fold,-drop*fold,-front*.065*fold,1);
    rotateJoint(hips,lean*fold,side*turn*(down?settle:jolt)*.55,side*roll*fold);
    const spine=kind==="fold" ? .47 : -lean*(down?.075:.23);
    torso.forEach(joint=>rotateJoint(joint,spine*fold/3,
      side*turn*weight/3,side*(down?-.15:.23)*fold/3));
    const neck=down ? -.08 : kind==="reel" ? -.31 : .17;
    rotateJoint(head,neck*fold,-side*turn*weight*.52,side*.14*fold);
    const groundBrace=down && (kind==="front" || kind==="knees");
    for (const [i,arm] of arms.entries()) {
      const sign=i===0?-1:1;
      const bracing=sign===side;
      const handY=groundBrace ? .10+.19*Number(!bracing) : down ? .21+.19*Number(!bracing) : kind==="fold" ? .82 : 1.08;
      const handZ=groundBrace ? reach : down && kind==="back" ? -.62 : .30-front*.14;
      bend(arm,localPoint(sign*(groundBrace?.32:down?.47:.33+reach*.21),handY,handZ),
        localPoint(sign*.57,groundBrace?.33:.61,handZ-.25),weight);
      const step=bracing ? Math.sin(Math.PI*t)*.12 : 0;
      const toeY=down && kind==="knees" ? .106 : down ? .116 : .09+step;
      const toeZ=down ? (kind==="back"?.69:kind==="front"?-.66:-.23)+sign*.075 : -front*(bracing?.24:.08);
      const toeX=down && kind==="side" ? -side*(.51+sign*.11) : sign*.15;
      bend(legs[i],localPoint(toeX,toeY,toeZ),
        localPoint(sign*.23,down?.27:.47,toeZ+.24),weight);
    }
  }
  return {world,remember,bend,orient,restore,pitchJoint,strike,react,arms,fingers,fingerAxis,hips,torso,head,legs,
    wristPose,palmPoints,sidewaysAxis,groundFootTilt};
}

export function createActionPose(model,player,material) {
  const rig=createCharacterPose(model,player);
  const {world,remember,bend,orient,restore,pitchJoint,arms,fingers,fingerAxis,hips,torso,head,legs,wristPose,
    palmPoints,sidewaysAxis,groundFootTilt}=rig;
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
  function groundPose(diveProgress,riseProgress) {
    const diving=diveProgress!==null;
    const progress=diving ? diveProgress : riseProgress;
    const [hipY,hipZ,lean,handX,handY,handZ,rightY,rightZ,leftY,leftZ,chest,plant]=
      groundPoseAt(diving ? diveFrames : riseFrames,progress);
    const weight=diving ? THREE.MathUtils.smoothstep(progress,0,.24)
      : 1-THREE.MathUtils.smoothstep(progress,.78,1);
    if (weight<.002) return;
    const facing=player.getWorldQuaternion(new THREE.Quaternion());
    const soles=legs.map(([, , ankle])=>ankle.getWorldQuaternion(new THREE.Quaternion()));
    remember(hips);
    const pelvis=player.worldToLocal(world(hips));
    const shift=diving ? 0 : -.06*Math.sin(Math.PI*progress);
    pelvis.lerp(new THREE.Vector3(shift,hipY,hipZ),weight);
    hips.position.copy(hips.parent.worldToLocal(player.localToWorld(pelvis)));
    pitchJoint(hips,lean*weight);
    torso.forEach((joint,index)=>pitchJoint(joint,chest*weight*[.44,.36,.20][index]));
    pitchJoint(head,-.23*lean*weight);
    for (const [i,arm] of arms.entries()) {
      const side=i===0?-1:1;
      const [, , wrist]=arm;
      const target=player.localToWorld(new THREE.Vector3(side*handX,handY,handZ+(1-plant)*side*.04));
      const elbow=player.localToWorld(new THREE.Vector3(side*(handX+.15),handY+.13,handZ-.24));
      bend(arm,target,elbow,weight);
      if (plant>.002) {
        const direction=world(palmPoints[i]).sub(world(wrist));
        const forward=new THREE.Vector3(0,-.12,1).applyQuaternion(facing);
        orient(wrist,direction,forward,weight*plant);
      }

      const leg=legs[i], ankle=leg[2];
      const footY=i===0 ? rightY : leftY;
      const footZ=i===0 ? rightZ : leftZ;
      const knee=player.localToWorld(new THREE.Vector3(side*.18,Math.max(.09,hipY-.24),Math.max(hipZ,footZ)+.29));
      bend(leg,player.localToWorld(new THREE.Vector3(side*.133,footY,footZ)),knee,weight);
      // Keep the stepping sole level while the trailing foot rolls onto its toes.
      const footPitch=diving ? lean*.90 : lean*(i===0 ? 1-THREE.MathUtils.smoothstep(progress,.15,.44) : .90);
      const sole=groundFootTilt.setFromAxisAngle(sidewaysAxis,footPitch*weight)
        .premultiply(facing).multiply(facing.clone().invert()).multiply(soles[i]);
      const localSole=ankle.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(sole);
      remember(ankle);
      ankle.quaternion.copy(localSole);
    }
  }
  function update(dt,{crouch,jump,takeoff,descent,land,travel,aim,pitch,diveProgress=null,riseProgress=1,melee=null}) {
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
    const groundAction=diveProgress!==null || riseProgress<1;
    if (groundAction) groundPose(diveProgress,riseProgress);
    if (melee) rig.strike(meleeMoves[melee.index],melee);
    if (aimWeight>.012 && !groundAction && !melee) {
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
    prop.visible=aimWeight>.42 && !groundAction && !melee;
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
