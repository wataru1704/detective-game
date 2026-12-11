import * as THREE from "three";

const tops={
  tee:{hem:.858,room:0,sleeve:.40,trim:.017},
  shirt:{hem:.863,room:.004,sleeve:1,trim:.023},
  hoodie:{hem:.85,room:.024,sleeve:1,trim:.042},
  coat:{hem:.655,room:.043,sleeve:1,trim:.027},
};
export const topStyles=["suit",...Object.keys(tops)];
export const trouserStyles=["straight","slim","wide"];
export const frontSize=48;
const textureSize=256;
const sides=["Right","Left"];
const skinColor=0xbf8870;
const rgb=(colors,offset=0)=>`rgb(${colors[offset]},${colors[offset+1]},${colors[offset+2]})`;
const mirror=n=>Math.min(n%32,31-n%32);

function clothTexture(sample,front,details={}) {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=textureSize;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle=rgb(sample);
  ctx.fillRect(0,0,textureSize,textureSize);
  if (sample.length>3) {
    for (let y=0;y<textureSize;y+=4) for (let x=0;x<textureSize;x+=4) {
      ctx.fillStyle=rgb(sample,(mirror(y/4)*16+mirror(x/4))*3);
      ctx.fillRect(x,y,4,4);
    }
  }
  if (details.pattern && details.pattern!=="solid") {
    ctx.fillStyle=details.accent;
    const spacing=16*(details.patternScale??1);
    if (details.pattern!=="horizontal") {
      for (let i=0;i<textureSize;i+=spacing) ctx.fillRect(i,0,spacing*.19,textureSize);
    }
    if (details.pattern!=="stripes") {
      ctx.globalAlpha=details.pattern==="checks" ? .72 : 1;
      for (let i=0;i<textureSize;i+=spacing) ctx.fillRect(0,i,textureSize,spacing*.24);
      ctx.globalAlpha=1;
    }
  }
  for (let y=0;y<textureSize;y+=2) {
    ctx.fillStyle=y%4===0 ? "#ffffff09" : "#0000000a";
    ctx.fillRect(0,y,textureSize,1);
  }
  if (front) {
    const panel=document.createElement("canvas");
    panel.width=panel.height=frontSize;
    const pc=panel.getContext("2d");
    const image=pc.createImageData(frontSize,frontSize);
    for (let y=0;y<frontSize;y++) for (let x=0;x<frontSize;x++) {
      const i=y*frontSize+x;
      image.data.set(front.slice(i*3,i*3+3),i*4);
      const distance=Math.min(x,frontSize-1-x,y,frontSize-1-y);
      image.data[i*4+3]=255*THREE.MathUtils.smoothstep(distance,0,7);
    }
    pc.putImageData(image,0,0);
    ctx.drawImage(panel,31,50,66,119);
  }
  if (details.print) {
    const {text,color,placement}=details.print;
    const x=placement==="left" ? 84 : placement==="right" ? 44 : 64;
    ctx.font=placement==="center" ? "bold 15px sans-serif" : "bold 9px sans-serif";
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.fillStyle=color;
    ctx.fillText(text,x,75,placement==="center"?71:28);
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

function pantsGeometry(original,style,keepTop,details={}) {
  const result=original.clone();
  const index=original.index;
  const uv=original.getAttribute("uv");
  if (!keepTop) {
    const triangles=[];
    for (let i=0;i<index.count;i+=3) {
      const face=[index.getX(i),index.getX(i+1),index.getX(i+2)];
      const u=face.reduce((sum,v)=>sum+uv.getX(v)/3,0);
      const v=face.reduce((sum,i)=>sum+uv.getY(i)/3,0);
      const side=Math.min(u,1-u);
      if ((side<.274 && v<.4355) || (side>.317 && side<.336 && v<.124)) triangles.push(...face);
    }
    result.setIndex(triangles);
  }
  if (style==="straight" && !details.width && !details.length) return result;
  const position=result.getAttribute("position");
  for (let i=0;i<position.count;i++) {
    const side=Math.min(uv.getX(i),1-uv.getX(i));
    const y=position.getY(i);
    if (side>.275 || uv.getY(i)>.438 || y<.04 || y>.89) continue;
    const x=position.getX(i);
    const center=Math.sign(x)*THREE.MathUtils.lerp(.116,.088,y/.90);
    const taper=1+THREE.MathUtils.smoothstep(.89-y,0,.68)*((style==="wide"?.37:style==="slim"?-.22:0)+(details.width??0)*.16);
    const height=Math.max(.035,y-(details.length??0)*.01*(1-THREE.MathUtils.smoothstep(y,.07,.60)));
    position.setXYZ(i,center+(x-center)*taper,height,.016+(position.getZ(i)-.016)*taper);
  }
  result.computeVertexNormals();
  return result;
}

function makeShirt(outfit,mesh) {
  const style=outfit.top.style;
  const defaults=tops[style];
  const details=outfit.outfitCode?.top ?? {};
  const hem=defaults.hem-(details.length??0)*.01;
  const room=defaults.room+(details.fit??0)*.034;
  const sleeve=details.sleeves===undefined ? defaults.sleeve : details.sleeves/100;
  const trim=defaults.trim;
  const collar=details.neckline ? details.neckline==="collar" : style==="shirt" || style==="coat";
  const closure=details.closure ?? (style==="shirt" || style==="coat" ? "buttons" : "none");
  const skeleton=mesh.skeleton;
  const inverse=mesh.bindMatrix.clone().invert();
  const bind=new Map();
  for (const [i,bone] of skeleton.bones.entries()) {
    const name=bone.name.replace(/^mixamorig:?/,"");
    bind.set(name,{i,p:new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[i].clone().invert()).applyMatrix4(inverse)});
  }
  const positions=[],uvs=[],indices=[],weights=[],triangles=[];
  const fabric=clothTexture(outfit.top.fabric ?? [61,73,79],outfit.top.front,details);
  const color=new THREE.Color().setRGB(...(outfit.top.fabric ?? [61,73,79]).slice(0,3).map(value=>value/255),THREE.SRGBColorSpace);
  const materials=[
    new THREE.MeshStandardMaterial({map:fabric,roughness:.88,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:color.clone().multiplyScalar(.71),roughness:.88,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:skinColor,roughness:.86,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:0x302c2b,roughness:.74,metalness:.18,side:THREE.DoubleSide}),
  ];
  const geometry=new THREE.BufferGeometry();
  const point=(x,y,z,bones,factors,u,v)=>{
    const i=positions.length/3;
    positions.push(x,y,z);
    uvs.push(u,v);
    indices.push(...bones.map(bone=>bind.get(bone).i));
    weights.push(...factors);
    for (let k=bones.length;k<4;k++) {indices.push(0);weights.push(0);}
    return i;
  };
  function surface(rings,steps,material,reverse=false) {
    const row=rings.map(ring=>Array.from({length:steps+1},(_,i)=>ring(i/steps)));
    const start=triangles.length;
    for(let j=1;j<row.length;j++) for(let i=0;i<steps;i++){
      const [a,b,c,d]=[row[j-1][i],row[j-1][i+1],row[j][i],row[j][i+1]];
      triangles.push(...(reverse?[a,b,c,b,d,c]:[a,c,b,b,c,d]));
    }
    geometry.addGroup(start,triangles.length-start,material);
  }
  function torsoWeights(y,x) {
    if(y<.90) {
      const leg=style==="coat" ? THREE.MathUtils.smoothstep(.90-y,0,.25)*.54 : 0;
      return [["Hips",x<0?"RightUpLeg":"LeftUpLeg"],[1-leg,leg]];
    }
    const spine=["Hips","Spine","Spine1","Spine2"];
    const level=THREE.MathUtils.clamp((y-.90)/.14,0,2.99);
    const i=Math.floor(level),t=level-i;
    return [[spine[i],spine[i+1]],[1-t,t]];
  }
  const coat=style==="coat";
  const chest=[
    [hem,coat?.221:.157,coat?.147:.113],[hem+.014,coat?.224:.168,coat?.153:.119],
    [hem+trim,coat?.228:.170,coat?.155:.121],
    ...(coat?[[.824,.210,.164],[.934,.176,.143]]:[]),
    [1.035,.161,.125],[1.135,.157,.128],[1.255,.175,.144],
    [1.355,.199,.148],[1.424,.211,.120],[1.463,.188,.096],
    [1.491,.102,.077],[1.495,.075,.064],
  ].filter(([y],i,rows)=>i===0 || y>rows[i-1][0]+.001);
  const neckType=details.neckline ?? (style==="shirt" || coat ? "collar" : "round");
  const neckDrop={high:.017,collar:.051,round:.054,v:.135}[neckType]*(details.neckDepth===undefined ? 1 : .55+details.neckDepth*.92);
  function torsoPoint(y,width,depth,t) {
    const angle=(t-.25)*Math.PI*2, front=Math.cos(angle);
    const upper=Math.sin(angle);
    const overlap=details.length>0 && !coat ? 1-THREE.MathUtils.smoothstep(y,.87,1.033) : 0;
    const x=(width+room*(1-.8*THREE.MathUtils.smoothstep(y,1.44,1.49))+.045*overlap)*upper;
    const neck=THREE.MathUtils.smoothstep(y,1.429,1.495);
    const drop=neckType==="v" ? Math.max(0,1-Math.abs(upper)*1.3)*Math.max(0,front) : Math.max(0,front)**1.25;
    const z=-.006+(depth+room*.65*(1-neck)+.083*overlap)*front+neck*neckDrop*drop*.47;
    return [x,y-neck*neckDrop*drop,z];
  }
  const torsoRing=([y,width,depth])=>t=>{
    const [x,Y,z]=torsoPoint(y,width,depth,t);
    const [bones,factors]=torsoWeights(y,x);
    const v=THREE.MathUtils.clamp((y-hem)/(1.50-hem),.02,.98);
    return point(x,Y,z,bones,factors,t,v);
  };
  const neckOpening=t=>{
    const [x,y,z]=torsoPoint(...chest.at(-1),t);
    const [bones,factors]=torsoWeights(chest.at(-1)[0],x);
    return point(x*.99,y+.001,z*.99,bones,factors,t,1);
  };
  if (hem>.886) {
    const waist=[ [.858,.154,.099],[hem+.02,.150,.104] ];
    surface(waist.map(([y,width,depth])=>t=>{
      const a=t*Math.PI*2,x=width*Math.sin(a);
      const [bones,factors]=torsoWeights(y,x);
      return point(x,y,-.006+depth*Math.cos(a),bones,factors,t,0);
    }),32,2,true);
  }
  surface(chest.slice(0,2).map(torsoRing),40,style==="hoodie"?1:0,true);
  surface(chest.slice(1,-1).map(torsoRing),40,0,true);
  const neckAt=(y,width,depth)=>t=>{
    const angle=(t-.25)*Math.PI*2,c=Math.cos(angle);
    return point(width*Math.sin(angle),y-.019*Math.max(0,c),-.012+depth*c,["Neck","Spine2"],[.60,.40],t,1);
  };
  surface([neckOpening,neckAt(1.514,.064,.060),neckAt(1.557,.069,.069)],40,2,true);
  surface(chest.slice(-2).map(torsoRing),40,style==="tee"||style==="hoodie"?1:0,true);

  for (const side of sides) {
    const arm=side+"Arm",elbow=side+"ForeArm",wrist=side+"Hand";
    const a=bind.get(arm).p,b=bind.get(elbow).p,c=bind.get(wrist).p;
    const center=t=>t<.5 ? a.clone().lerp(b,t*2).add(new THREE.Vector3(0,-.018*(1-t*2),0))
      : b.clone().lerp(c,(t-.5)*2);
    function sleeveRing(t,radius) {
      const pos=center(t);
      const axis=center(Math.min(1,t+.025)).sub(center(Math.max(0,t-.025))).normalize();
      const across=new THREE.Vector3(0,0,1).cross(axis).normalize();
      const around=axis.clone().cross(across);
      const spread=THREE.MathUtils.smoothstep(t,.37,.65);
      const hand=THREE.MathUtils.smoothstep(t,.89,1);
      const shoulder=1-THREE.MathUtils.smoothstep(t,0,.22);
      return f=>{
        const angle=f*Math.PI*2;
        const p=pos.clone().addScaledVector(across,Math.cos(angle)*radius)
          .addScaledVector(around,Math.sin(angle)*radius*.95);
        return point(p.x,p.y,p.z,[arm,elbow,wrist,"Spine2"],
          [(1-spread)*(1-shoulder*.37),spread*(1-hand),spread*hand,(1-spread)*shoulder*.37],
          .52+f*.47,t*.94+.03);
      };
    }
    const longSleeve=[[0,.063],[.15,.075],[.32,.069],[.48,.060],[.58,.059],[.75,.047],[.92,.040],[1,.037]];
    const cuffIndex=longSleeve.findIndex(([t])=>t>=sleeve);
    const [t0,r0]=longSleeve[cuffIndex-1], [t1,r1]=longSleeve[cuffIndex];
    const cuffRadius=THREE.MathUtils.lerp(r0,r1,(sleeve-t0)/(t1-t0));
    const sizes=[[-.13,.005],...longSleeve.slice(0,cuffIndex),[sleeve,cuffRadius]];
    const sleeveRings=sizes.map(([t,r])=>sleeveRing(t,r+room*.40));
    surface(sleeveRings,18,0,true);
    const cuff=sizes.at(-1)[1]+room*.40;
    surface([sleeveRing(sleeve-.021,cuff+.003),sleeveRing(sleeve,cuff+.003)],18,1,true);
    if (sleeve<1) {
      const bare=[[sleeve-.015,cuffRadius*.78],...[[.48,.047],[.58,.050],[.74,.044],[.88,.034],[1,.030]].filter(([t])=>t>sleeve)];
      surface(bare.map(([t,r])=>sleeveRing(t,r)),18,2,true);
    }
  }

  function detail(coords,material,bones,factors,faces) {
    const first=positions.length/3,start=triangles.length;
    for (const [x,y,z] of coords) point(x,y,z,bones,factors,.65,.57);
    triangles.push(...faces.map(i=>i+first));
    geometry.addGroup(start,triangles.length-start,material);
  }
  function strip(coords,material,bones,factors) {
    const faces=[];
    for(let i=2;i<coords.length;i+=2) faces.push(i-2,i-1,i,i-1,i+1,i);
    detail(coords,material,bones,factors,faces);
  }
  if(style==="hoodie") {
    const hood=[
      [1.382,.106,-.102],[1.421,.124,-.150],[1.482,.114,-.154],[1.529,.096,-.106],[1.506,.078,-.050],
    ];
    surface(hood.map(([y,width,depth])=>t=>{
      const angle=(t-.5)*Math.PI;
      return point(Math.sin(angle)*width,y-.045*Math.abs(Math.sin(angle)),
        -.038+depth*Math.cos(angle),["Spine2","Neck"],[.80,.20],.54+t*.38,(y-1.32)*3);
    }),24,0,true);
    detail([[-.115,1.063,.154],[.115,1.063,.154],[.099,1.151,.171],[-.099,1.151,.171],
      [-.073,1.188,.162],[.073,1.188,.162]],1,["Spine","Spine1"],[.32,.68],[0,1,2,0,2,3,3,2,5,3,5,4]);
    for(const x of [-.040,.040]) strip([[x,1.473,.084],[x+.006,1.473,.084],[x-.008,1.424,.145],[x-.002,1.424,.145],
      [x+.003,1.338,.172],[x+.009,1.338,.172]],1,["Spine2","Neck"],[.82,.18]);
  }
  if(collar) {
    for(const s of [-1,1]) detail([[s*.019,1.406,.146],[s*.101,1.475,.076],[s*.062,1.496,.072],
      [s*.081,1.380,.157]],1,["Spine2","Neck"],[.84,.16],[0,1,2,0,3,1]);
  }
  const fastenerDepth=y=>coat && y<.91 ? .167+room*.65 : y>1.22 ? .153+room*.65 : .134+room*.65;
  const bottom=hem+.105;
  if(closure==="buttons") {
    for (let y=bottom;y<1.43;y+=.102) {
      const [bones,factors]=torsoWeights(y,0);
      const z=fastenerDepth(y);
      const r=style==="coat"?.011:.007;
      detail([[0,y+r,z],[r,y,z], [0,y-r,z],[-r,y,z]],3,bones,factors,[0,1,2,0,2,3]);
    }
  }
  if(closure==="zip") {
    const zipper=[];
    for (let y=bottom;y<1.46;y+=.052) {
      const z=fastenerDepth(y);
      zipper.push([-.004,y,z],[.004,y,z]);
    }
    const first=positions.length/3,start=triangles.length;
    for (const [x,y,z] of zipper) {
      const [bones,factors]=torsoWeights(y,x);
      point(x,y,z,bones,factors,.65,.57);
    }
    for (let i=2;i<zipper.length;i+=2) triangles.push(first+i-2,first+i-1,first+i,first+i-1,first+i+1,first+i);
    geometry.addGroup(start,triangles.length-start,3);
  }
  geometry.setIndex(triangles);
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  geometry.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(indices,4));
  geometry.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));
  geometry.computeVertexNormals();
  const clothing=new THREE.SkinnedMesh(geometry,materials);
  clothing.name="PhotoOutfit_"+style;
  clothing.bind(skeleton,mesh.bindMatrix);
  clothing.castShadow=true;
  clothing.frustumCulled=false;
  mesh.parent.add(clothing);
  return clothing;
}

function makeAnkles(mesh,shortening) {
  const skeleton=mesh.skeleton;
  const inverse=mesh.bindMatrix.clone().invert();
  const material=new THREE.MeshStandardMaterial({color:skinColor,roughness:.86});
  return sides.map(side=>{
    const foot=skeleton.bones.findIndex(bone=>bone.name.endsWith(side+"Foot"));
    const lowerLeg=skeleton.bones.findIndex(bone=>bone.name.endsWith(side+"Leg"));
    const ankle=new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[foot].clone().invert()).applyMatrix4(inverse);
    const bottom=.073,top=.14+shortening;
    const geometry=new THREE.CylinderGeometry(.047,.040,top-bottom,14,4,true);
    geometry.translate(ankle.x,(top+bottom)/2,ankle.z+.004);
    const position=geometry.getAttribute("position");
    const indices=[],weights=[];
    for (let i=0;i<position.count;i++) {
      const blend=THREE.MathUtils.smoothstep(position.getY(i),.086,.162);
      indices.push(lowerLeg,foot,0,0);
      weights.push(blend,1-blend,0,0);
    }
    geometry.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(indices,4));
    geometry.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));
    const skin=new THREE.SkinnedMesh(geometry,material);
    skin.name="PhotoOutfit_"+side+"Ankle";
    skin.bind(skeleton,mesh.bindMatrix);
    skin.frustumCulled=false;
    mesh.parent.add(skin);
    return skin;
  });
}

export function createGarmentFitting(mesh) {
  const original=mesh.geometry;
  let upper=null;
  let ankles=[];
  return outfit=>{
    if (upper) {
      upper.removeFromParent();
      upper.geometry.dispose();
      upper.material[0].map.dispose();
      for (const material of upper.material) material.dispose();
      upper=null;
    }
    for (const ankle of ankles) {
      ankle.removeFromParent();
      ankle.geometry.dispose();
    }
    ankles[0]?.material.dispose();
    ankles=[];
    if(mesh.geometry!==original) mesh.geometry.dispose();
    const customTop=Boolean(tops[outfit.top?.style]);
    const style=outfit.trouserStyle ?? "straight";
    const details=outfit.outfitCode?.pants;
    mesh.geometry=customTop || style!=="straight" || details?.width || details?.length
      ? pantsGeometry(original,style,!customTop,details) : original;
    if(customTop) upper=makeShirt(outfit,mesh);
    if(details?.length< -3) ankles=makeAnkles(mesh,-details.length*.01);
  };
}
