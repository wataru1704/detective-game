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
const rgb=(colors,offset=0)=>`rgb(${colors[offset]},${colors[offset+1]},${colors[offset+2]})`;
const mirror=n=>Math.min(n%32,31-n%32);

function clothTexture(sample,front) {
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
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

function pantsGeometry(original,style,keepTop) {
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
  if (style==="straight") return result;
  const position=result.getAttribute("position");
  for (let i=0;i<position.count;i++) {
    const side=Math.min(uv.getX(i),1-uv.getX(i));
    const y=position.getY(i);
    if (side>.275 || uv.getY(i)>.438 || y<.04 || y>.89) continue;
    const x=position.getX(i);
    const center=Math.sign(x)*THREE.MathUtils.lerp(.116,.088,y/.90);
    const taper=1+THREE.MathUtils.smoothstep(.89-y,0,.68)*(style==="wide"?.37:-.22);
    position.setXYZ(i,center+(x-center)*taper,y,.016+(position.getZ(i)-.016)*taper);
  }
  result.computeVertexNormals();
  return result;
}

function makeShirt(outfit,mesh) {
  const style=outfit.top.style;
  const {hem,room,sleeve,trim}=tops[style];
  const skeleton=mesh.skeleton;
  const inverse=mesh.bindMatrix.clone().invert();
  const bind=new Map();
  for (const [i,bone] of skeleton.bones.entries()) {
    const name=bone.name.replace(/^mixamorig:?/,"");
    bind.set(name,{i,p:new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[i].clone().invert()).applyMatrix4(inverse)});
  }
  const positions=[],uvs=[],indices=[],weights=[],triangles=[];
  const fabric=clothTexture(outfit.top.fabric ?? [61,73,79],outfit.top.front);
  const color=new THREE.Color().setRGB(...(outfit.top.fabric ?? [61,73,79]).slice(0,3).map(value=>value/255),THREE.SRGBColorSpace);
  const materials=[
    new THREE.MeshStandardMaterial({map:fabric,roughness:.88,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:color.clone().multiplyScalar(.71),roughness:.88,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:0xbf8870,roughness:.86,side:THREE.DoubleSide}),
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
  const torsoRing=([y,width,depth])=>t=>{
    const angle=(t-.25)*Math.PI*2, front=Math.cos(angle);
    const upper=Math.sin(angle);
    const x=(width+room*(1-.8*THREE.MathUtils.smoothstep(y,1.44,1.49)))*upper;
    const collar=THREE.MathUtils.smoothstep(y,1.459,1.495);
    const z=-.006+(depth+room*.65*(1-collar))*front;
    const neckDrop=style==="shirt"?.030:.044;
    const Y=y-collar*neckDrop*Math.max(0,front);
    const [bones,factors]=torsoWeights(y,x);
    const v=THREE.MathUtils.clamp((y-hem)/(1.50-hem),.02,.98);
    return point(x,Y,z,bones,factors,t,v);
  };
  surface(chest.slice(0,2).map(torsoRing),40,style==="hoodie"?1:0,true);
  surface(chest.slice(1,-1).map(torsoRing),40,0,true);
  const neckAt=(y,width,depth)=>t=>{
    const angle=t*Math.PI*2,c=Math.cos(angle);
    return point(width*Math.sin(angle),y-.019*Math.max(0,c),-.012+depth*c,["Neck","Spine2"],[.60,.40],t,1);
  };
  surface([neckAt(1.431,.073,.065),neckAt(1.514,.066,.057),neckAt(1.549,.069,.063)],20,2,true);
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
    const sizes=sleeve<1 ? [[-.13,.005],[0,.059],[.13,.072],[.27,.066],[sleeve-.025,.060],[sleeve,.059]]
      : [[-.13,.005],[0,.063],[.15,.075],[.32,.069],[.48,.060],[.58,.059],[.75,.047],[.92,.040],[1,.037]];
    const sleeveRings=sizes.map(([t,r])=>sleeveRing(t,r+room*.40));
    surface(sleeveRings,18,0,true);
    const cuff=sizes.at(-1)[1]+room*.40;
    surface([sleeveRing(sleeve-.021,cuff+.003),sleeveRing(sleeve,cuff+.003)],18,1,true);
    if (sleeve<1) {
      const bare=[[.36,.054],[.48,.047],[.58,.050],[.74,.044],[.88,.034],[1,.030]];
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
  if(style==="shirt" || style==="coat") {
    for(const s of [-1,1]) detail([[s*.019,1.406,.146],[s*.101,1.475,.076],[s*.062,1.496,.072],
      [s*.081,1.380,.157]],1,["Spine2","Neck"],[.84,.16],[0,1,2,0,3,1]);
    const bottom=style==="coat"?.775:1.055;
    for (let i=0;i<(style==="coat"?6:4);i++) {
      const y=bottom+.107*i;
      const [bones,factors]=torsoWeights(y,0);
      const z=coat && y<.91 ? .167+room*.65 : y>1.22 ? .153+room*.65 : .134+room*.65;
      const r=style==="coat"?.011:.007;
      detail([[0,y+r,z],[r,y,z], [0,y-r,z],[-r,y,z]],3,bones,factors,[0,1,2,0,2,3]);
    }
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

export function createGarmentFitting(mesh) {
  const original=mesh.geometry;
  let upper=null;
  return outfit=>{
    if (upper) {
      upper.removeFromParent();
      upper.geometry.dispose();
      upper.material[0].map.dispose();
      for (const material of upper.material) material.dispose();
      upper=null;
    }
    if(mesh.geometry!==original) mesh.geometry.dispose();
    const customTop=Boolean(tops[outfit.top?.style]);
    const style=outfit.trouserStyle ?? "straight";
    mesh.geometry=customTop || style!=="straight" ? pantsGeometry(original,style,!customTop) : original;
    if(customTop) upper=makeShirt(outfit,mesh);
  };
}
