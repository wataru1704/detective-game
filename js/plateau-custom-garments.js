import * as THREE from "three";
import { fabricProperties, makeFabricCanvas } from "./plateau-garments.js?v=6";

const skin=0xbf8870;
const steps=28;
const smooth=THREE.MathUtils.smoothstep;
const mix=THREE.MathUtils.lerp;
const centimeters=.01;
const limbBones={
  leftArm:["LeftArm","LeftForeArm","LeftHand"],rightArm:["RightArm","RightForeArm","RightHand"],
  leftLeg:["LeftUpLeg","LeftLeg","LeftFoot"],rightLeg:["RightUpLeg","RightLeg","RightFoot"],
};

function smoothPanelRings(rings) {
  const rows=rings.map(([y,x,z,w,d,start=0,end=360,tilt=0])=>[y,x,z,w,d,start,end,tilt]);
  return rows.flatMap((row,i)=>{
    const next=rows[i+1];
    if (!next) return [row];
    if (next[0]-row[0]<3) return [row];
    const previous=rows[Math.max(0,i-1)];
    const after=rows[Math.min(rows.length-1,i+2)];
    const middle=row.map((value,j)=>{
      if (j===0 || j===5 || j===6) return mix(value,next[j],.5);
      const linear=mix(value,next[j],.5);
      const curved=linear+(next[j]-previous[j]-after[j]+value)/16;
      return THREE.MathUtils.clamp(curved,Math.min(value,next[j]),Math.max(value,next[j]));
    });
    return [row,middle];
  });
}

function keepOriginalPart(geometry,replace) {
  const uv=geometry.getAttribute("uv");
  const index=geometry.index;
  const kept=[];
  for (let i=0;i<index.count;i+=3) {
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    const u=(uv.getX(a)+uv.getX(b)+uv.getX(c))/3;
    const v=(uv.getY(a)+uv.getY(b)+uv.getY(c))/3;
    const edge=Math.min(u,1-u);
    const lower=(edge<.274 && v<.4355) || (edge>.317 && edge<.336 && v<.124);
    if (lower===(replace==="upper")) kept.push(a,b,c);
  }
  const result=geometry.clone();
  result.setIndex(kept);
  return result;
}

export function createCustomFitting(mesh) {
  const original=mesh.geometry;
  const originalMaterial=mesh.material;
  const skeleton=mesh.skeleton;
  const inverse=mesh.bindMatrix.clone().invert();
  const bones=Object.fromEntries(skeleton.bones.map((bone,i)=>[
    bone.name.replace(/^mixamorig:?/,""),
    {i,rest:new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[i].clone().invert()).applyMatrix4(inverse)},
  ]));
  const hips=bones.Hips.i;
  const spine=["Hips","Spine","Spine1","Spine2"].map(name=>bones[name].i);
  const front=new THREE.Vector3(0,0,1);
  let custom=null;
  let originalPart=null;

  function bodyRow([y,x,z,width,depth,,,tilt=0]) {
    const height=y*centimeters;
    const level=THREE.MathUtils.clamp((height-.90)/.14,0,2.99);
    const i=Math.floor(level);
    return angle=>{
      const side=Math.sin(angle);
      const point=[(x+width*side)*centimeters,height+tilt*centimeters*side,(z+depth*Math.cos(angle))*centimeters];
      if (height<.88) {
        const upperLeg=side<0 ? bones.RightUpLeg.i : bones.LeftUpLeg.i;
        return [point,hips,upperLeg,.28*smooth(.88-height,0,.27)*Math.abs(side)];
      }
      return [point,spine[i],spine[i+1],level-i];
    };
  }

  function limbRow(region,[position,x,z,width,depth]) {
    const [a,b,c]=limbBones[region].map(name=>bones[name]);
    const t=position/100;
    const before=t<.5;
    const center=before ? a.rest.clone().lerp(b.rest,t*2) : b.rest.clone().lerp(c.rest,(t-.5)*2);
    const axis=b.rest.clone().sub(a.rest).normalize().lerp(c.rest.clone().sub(b.rest).normalize(),smooth(t,.34,.67)).normalize();
    const across=axis.clone().cross(front).normalize();
    if (across.x<0) across.negate();
    const outward=front.clone().addScaledVector(axis,-front.dot(axis)).normalize();
    center.addScaledVector(across,x*centimeters).addScaledVector(outward,z*centimeters);
    const from=before?a.i:b.i,to=before?b.i:c.i;
    const blend=before?smooth(t,.30,.50):smooth(t,.78,1);
    return angle=>[
      center.clone().addScaledVector(across,width*centimeters*Math.sin(angle))
        .addScaledVector(outward,depth*centimeters*Math.cos(angle)).toArray(),
      from,to,blend,
    ];
  }

  function makeMesh(code) {
    const materials=code.fabrics.map(fabric=>{
      const rgb=fabric.color.match(/\w{2}/g).map(pair=>parseInt(pair,16));
      const canvas=makeFabricCanvas(rgb,{fabric:fabric.material,pattern:fabric.pattern,wash:fabric.wash,
        accent:fabric.accent,accent2:fabric.accent2,patternScale:fabric.scale});
      const map=new THREE.CanvasTexture(canvas);
      map.colorSpace=THREE.SRGBColorSpace;
      map.anisotropy=4;
      map.wrapS=THREE.RepeatWrapping;
      return new THREE.MeshStandardMaterial({map,side:THREE.DoubleSide,roughness:fabricProperties[fabric.material]?.roughness??.88});
    });
    const skinIndex=materials.length;
    materials.push(new THREE.MeshStandardMaterial({color:skin,roughness:.87,side:THREE.DoubleSide}));
    const geometry=new THREE.BufferGeometry();
    const positions=[],uv=[],joints=[],weights=[],indices=[];
    function addPanel({region,fabric,rings}) {
      const offset=positions.length/3;
      const groupStart=indices.length;
      const span=rings.at(-1)[0]-rings[0][0];
      const rows=smoothPanelRings(rings);
      for (const ring of rows) {
        const [position,,,,,start=0,end=360]=ring;
        const row=region==="body"?bodyRow(ring):limbRow(region,ring);
        for (let i=0;i<=steps;i++) {
          const degrees=mix(start,end,i/steps);
          const [point,a,b,blend]=row(THREE.MathUtils.degToRad(degrees));
          if (code.replace==="lower" && fabric!==skinIndex) {
            const underJacket=1-.19*smooth(point[1],.75,.88);
            point[0]*=underJacket;
            point[2]*=underJacket;
          }
          positions.push(...point);
          uv.push(degrees/360,(position-rings[0][0])/span);
          joints.push(a,b,0,0);
          weights.push(1-blend,blend,0,0);
        }
      }
      for (let j=0;j<rows.length-1;j++) for (let i=0;i<steps;i++) {
        const a=offset+j*(steps+1)+i,b=a+steps+1;
        if (region==="body") indices.push(a,a+1,b,a+1,b+1,b);
        else indices.push(a,b,a+1,a+1,b,b+1);
      }
      geometry.addGroup(groupStart,indices.length-groupStart,fabric);
    }
    const skinTorso=[[85,0,0,13.9,9.8]];
    if (code.replace!=="upper") skinTorso.unshift([75,0,0,13.3,9.1]);
    if (code.replace==="lower") skinTorso.push([94,0,0,13.5,9.4]);
    else skinTorso.push([97,0,0,13.6,9.9],[114,0,-.6,14.1,10.5],[129,0,-.7,16.5,11.4],
      [141,0,-1,16.9,9.7],[146,0,-1,13.3,7.6],[150,0,-1,6.4,5.6],[155,0,-1,6.5,6.3]);
    addPanel({region:"body",fabric:skinIndex,rings:skinTorso});
    if (code.replace!=="lower") {
      for (const region of ["leftArm","rightArm"]) addPanel({region,fabric:skinIndex,
        rings:[[0,0,0,5.4,5.1],[16,0,0,5.6,5.2],[46,0,0,4.6,4.7],[62,0,0,4.4,4.4],[88,0,0,3.1,3.2],[100,0,0,2.8,2.8]]});
    }
    if (code.replace!=="upper") {
      for (const region of ["leftLeg","rightLeg"]) addPanel({region,fabric:skinIndex,
        rings:[[0,0,0,6.4,8.4],[18,0,0,7.1,7.9],[49,0,0,5.1,5.3],[68,0,0,5,4.8],[94,0,0,3.5,3.7],[100,0,0,3.5,3.6]]});
    }
    for (const panel of code.panels) addPanel(panel);
    geometry.setIndex(indices);
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    geometry.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(joints,4));
    geometry.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));
    geometry.computeVertexNormals();
    return new THREE.SkinnedMesh(geometry,materials);
  }

  function attach(object,name) {
    object.name=name;
    object.bind(skeleton,mesh.bindMatrix);
    object.castShadow=true;
    object.frustumCulled=false;
    mesh.parent.add(object);
  }

  return code=>{
    if (custom) {
      custom.removeFromParent();
      custom.geometry.dispose();
      for (const material of custom.material) {
        material.map?.dispose();
        material.dispose();
      }
      custom=null;
    }
    if (originalPart) {
      originalPart.removeFromParent();
      originalPart.geometry.dispose();
      originalPart=null;
    }
    mesh.visible=!code;
    if (!code) return;
    if (code.replace!=="full") {
      originalPart=new THREE.SkinnedMesh(keepOriginalPart(original,code.replace),originalMaterial);
      attach(originalPart,"CustomOutfit_OriginalPart");
    }
    custom=makeMesh(code);
    attach(custom,"CustomOutfit_Mesh");
  };
}
