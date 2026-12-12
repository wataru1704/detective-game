import * as THREE from "three";

const tops={
  tee:{hem:.858,room:0,sleeve:.40,trim:.017},
  shirt:{hem:.863,room:.004,sleeve:1,trim:.023},
  hoodie:{hem:.85,room:.024,sleeve:1,trim:.042},
  jacket:{hem:.802,room:.032,sleeve:1,trim:.024},
  coat:{hem:.655,room:.043,sleeve:1,trim:.027},
  sweater:{hem:.865,room:.021,sleeve:1,trim:.052},
  vest:{hem:.864,room:.015,sleeve:0,trim:.022},
};
export const topStyles=["suit",...Object.keys(tops)];
export const trouserStyles=["straight","slim","wide","tapered","flare","cargo"];
export const frontSize=48;
const textureSize=256;
const sides=["Right","Left"];
const skinColor=0xbf8870;
const rgb=(colors,offset=0)=>`rgb(${colors[offset]},${colors[offset+1]},${colors[offset+2]})`;
const mirror=n=>Math.min(n%32,31-n%32);
export const fabricProperties={
  cotton:{roughness:.91},
  denim:{roughness:.94},
  knit:{roughness:.97},
  leather:{roughness:.40},
  nylon:{roughness:.54},
  linen:{roughness:.94},
};

export function makeFabricCanvas(sample,details={},size=textureSize) {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle=rgb(sample);
  ctx.fillRect(0,0,size,size);
  if (sample.length>3) {
    const step=size/64;
    for (let y=0;y<64;y++) for (let x=0;x<64;x++) {
      ctx.fillStyle=rgb(sample,(mirror(y)*16+mirror(x))*3);
      ctx.fillRect(x*step,y*step,step,step);
    }
  }
  const spacing=size/16*(details.patternScale??1);
  if (details.pattern && details.pattern!=="solid") {
    const accent=details.accent;
    ctx.fillStyle=accent;
    if (details.pattern==="dots" || details.pattern==="camo") {
      const camouflage=details.pattern==="camo";
      for (let row=-1;row<=Math.ceil(size/spacing);row++) for (let column=-1;column<=Math.ceil(size/spacing);column++) {
        const seed=Math.sin(row*127.1+column*311.7)*43758.5453;
        const random=seed-Math.floor(seed);
        const x=spacing*(column+(row%2)*.5+.5);
        const y=spacing*(row+.5);
        ctx.fillStyle=camouflage && random<.47 ? details.accent2 ?? accent : accent;
        ctx.globalAlpha=camouflage && random<.47 && !details.accent2 ? .64 : 1;
        ctx.beginPath();
        if (camouflage) {
          ctx.ellipse(x,y,spacing*(.42+random*.42),spacing*(.18+random*.13),random*3,0,Math.PI*2);
          ctx.ellipse(x+spacing*.31,y+spacing*.13,spacing*.30,spacing*.18,random*2,0,Math.PI*2);
        } else ctx.arc(x,y,spacing*.17,0,Math.PI*2);
        ctx.fill();
      }
    } else {
      for (let i=0;i<size;i+=spacing) {
        if (details.pattern!=="horizontal") ctx.fillRect(i,0,spacing*.19,size);
        if (details.pattern!=="stripes") ctx.fillRect(0,i,size,spacing*.24);
      }
      if (details.pattern==="plaid") {
        ctx.fillStyle=details.accent2 ?? "#eee3d5";
        ctx.globalAlpha=.74;
        for (let i=0;i<size;i+=spacing) {
          ctx.fillRect(i+spacing*.32,0,spacing*.062,size);
          ctx.fillRect(0,i+spacing*.34,size,spacing*.061);
        }
      }
    }
    ctx.globalAlpha=1;
  }
  const step=size/128;
  if (details.fabric==="denim") {
    ctx.strokeStyle="#d3dff32b";
    ctx.lineWidth=step*.55;
    ctx.beginPath();
    for (let x=-size;x<size;x+=step*2) {
      ctx.moveTo(x,size);
      ctx.lineTo(x+size,0);
    }
    ctx.stroke();
  } else if (details.fabric==="knit" || details.fabric==="linen") {
    for (let i=0;i<size;i+=step*2) {
      ctx.fillStyle=details.fabric==="knit" ? "#00000032" : "#ffffff1c";
      ctx.fillRect(i,0,step*.65,size);
      ctx.fillStyle="#ffffff1b";
      ctx.fillRect(0,i,size,step*.5);
    }
  } else {
    for (let y=0;y<size;y+=step) {
      ctx.fillStyle=Math.round(y/step)%2===0 ? "#ffffff09" : "#0000000a";
      ctx.fillRect(0,y,size,step*.5);
    }
  }
  if (details.wash>0) {
    const fade=ctx.createRadialGradient(size*.36,size*.44,0,size*.36,size*.44,size*.57);
    fade.addColorStop(0,`rgba(235,233,218,${details.wash*.43})`);
    fade.addColorStop(.62,`rgba(235,233,218,${details.wash*.12})`);
    fade.addColorStop(1,"rgba(235,233,218,0)");
    ctx.fillStyle=fade;
    ctx.fillRect(0,0,size,size);
  }
  return canvas;
}

function clothTexture(sample,front,details) {
  const canvas=makeFabricCanvas(sample,details);
  const ctx=canvas.getContext("2d");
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

function trouserVolume(style,y,details) {
  const lower=THREE.MathUtils.smoothstep(.89-y,0,.68);
  const shape={
    straight:0,slim:-.22,wide:.37,tapered:THREE.MathUtils.lerp(-.33,.14,THREE.MathUtils.smoothstep(y,.24,.66)),
    flare:.65*(1-THREE.MathUtils.smoothstep(y,.08,.49))-.11,
    cargo:.19+.17*THREE.MathUtils.smoothstep(y,.19,.63),
  }[style];
  const atHem=1-THREE.MathUtils.smoothstep(y,.075,.184);
  const cuff=details.hem==="ribbed" ? -.24 : details.hem==="rolled" ? .10 : 0;
  return 1+lower*(shape+(details.width??0)*.16)+cuff*atHem;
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
  if (style==="straight" && !details.width && !details.length && (!details.hem || details.hem==="plain")) return result;
  const position=result.getAttribute("position");
  for (let i=0;i<position.count;i++) {
    const side=Math.min(uv.getX(i),1-uv.getX(i));
    const y=position.getY(i);
    if (side>.275 || uv.getY(i)>.438 || y<.04 || y>.89) continue;
    const x=position.getX(i);
    const center=Math.sign(x)*THREE.MathUtils.lerp(.116,.088,y/.90);
    const taper=trouserVolume(style,y,details);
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
  const sleeve=style==="vest" ? 0 : details.sleeves===undefined ? defaults.sleeve : details.sleeves/100;
  const trim=defaults.trim;
  const tailored=style==="shirt" || style==="jacket" || style==="coat";
  const collar=details.neckline ? details.neckline==="collar" : tailored;
  const closure=details.closure ?? (style==="shirt" || style==="coat" ? "buttons" : "none");
  const opening=details.opening ?? "closed";
  const isOpen=opening!=="closed";
  const pocketPositions=details.pockets ?? (style==="hoodie" && !isOpen ? ["pouch"] : []);
  const skeleton=mesh.skeleton;
  const inverse=mesh.bindMatrix.clone().invert();
  const bind=new Map();
  for (const [i,bone] of skeleton.bones.entries()) {
    const name=bone.name.replace(/^mixamorig:?/,"");
    bind.set(name,{i,p:new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[i].clone().invert()).applyMatrix4(inverse)});
  }
  const positions=[],uvs=[],indices=[],weights=[],triangles=[];
  const fabric=clothTexture(outfit.top.fabric ?? [61,73,79],outfit.top.front,{
    ...details,fabric:details.fabric ?? (style==="sweater" ? "knit" : undefined),
  });
  const color=new THREE.Color().setRGB(...(outfit.top.fabric ?? [61,73,79]).slice(0,3).map(value=>value/255),THREE.SRGBColorSpace);
  const roughness=fabricProperties[details.fabric]?.roughness ?? (style==="sweater" ? .97 : .88);
  const materials=[
    new THREE.MeshStandardMaterial({map:fabric,roughness,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:color.clone().multiplyScalar(.71),roughness:.88,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:skinColor,roughness:.86,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:details.hardwareColor??0x302c2b,roughness:.63,metalness:.26,side:THREE.DoubleSide}),
  ];
  const stitchMaterial=details.stitch ? materials.push(new THREE.MeshStandardMaterial({
    name:"Contrast stitching",color:details.stitch,roughness:.93,side:THREE.DoubleSide,
  }))-1 : 1;
  const innerMaterial=details.inner ? materials.push(new THREE.MeshStandardMaterial({
    name:"Inner top",color:details.inner.color,roughness:.91,side:THREE.DoubleSide,
  }))-1 : 2;
  let cuffMaterial=1;
  if ((details.cuff ?? (style==="sweater" ? "ribbed" : "plain"))==="ribbed") {
    const ribs=document.createElement("canvas");
    ribs.width=256;
    ribs.height=16;
    const ctx=ribs.getContext("2d");
    ctx.fillStyle="#e2e2e2";
    ctx.fillRect(0,0,256,16);
    ctx.fillStyle="#ababab";
    for (let x=0;x<256;x+=4) ctx.fillRect(x,0,1,16);
    const map=new THREE.CanvasTexture(ribs);
    map.colorSpace=THREE.SRGBColorSpace;
    cuffMaterial=materials.push(new THREE.MeshStandardMaterial({
      name:"Rib-knit cuff",color,map,roughness:.96,side:THREE.DoubleSide,
    }))-1;
  }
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
  const neckType=details.neckline ?? (tailored ? "collar" : "round");
  const neckDrop={high:.017,collar:.051,round:.054,v:.135,square:.105,turtleneck:0}[neckType]*(details.neckDepth===undefined ? 1 : .55+details.neckDepth*.92);
  function torsoPoint(y,width,depth,t) {
    const angle=(t-.25)*Math.PI*2, front=Math.cos(angle);
    const upper=Math.sin(angle);
    const overlap=details.length>0 && !coat ? 1-THREE.MathUtils.smoothstep(y,.87,1.033) : 0;
    const overPants=style==="jacket" ? 1-THREE.MathUtils.smoothstep(y,.88,1.04) : 0;
    const x=(width+room*(1-.8*THREE.MathUtils.smoothstep(y,1.44,1.49))+.045*overlap+.047*overPants)*upper;
    const neck=THREE.MathUtils.smoothstep(y,1.429,1.495);
    const drop=neckType==="v" ? Math.max(0,1-Math.abs(upper)*1.3)*Math.max(0,front)
      : neckType==="square" ? THREE.MathUtils.smoothstep(front,.55,.72) : Math.max(0,front)**1.25;
    const collarWidth=neckType==="square" ? .050*neck : 0;
    const z=-.006+(depth+room*.65*(1-neck)+.083*overlap+.060*overPants)*front+neck*neckDrop*drop*.47;
    return [x+collarWidth*upper,y-neck*neckDrop*drop,z];
  }
  function openingGap(y) {
    if (opening==="half") return .19*THREE.MathUtils.smoothstep(y,1.155,1.495);
    return .059+.174*THREE.MathUtils.smoothstep(y,1.18,1.51)+.038*(1-THREE.MathUtils.smoothstep(y,hem,1.04));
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
  function shellSurface(rows,material) {
    if (!isOpen) {
      surface(rows.map(torsoRing),40,material,true);
      return;
    }
    for (const side of [-1,1]) {
      surface(rows.map(row=>t=>{
        const edge=.25+side*openingGap(row[0]);
        return torsoRing(row)(side<0 ? t*edge : THREE.MathUtils.lerp(edge,1,t));
      }),28,material,true);
    }
  }
  if (hem>.886) {
    const waist=[ [.858,.154,.099],[hem+.02,.150,.104] ];
    surface(waist.map(([y,width,depth])=>t=>{
      const a=t*Math.PI*2,x=width*Math.sin(a);
      const [bones,factors]=torsoWeights(y,x);
      return point(x,y,-.006+depth*Math.cos(a),bones,factors,t,0);
    }),32,2,true);
  }
  shellSurface(chest.slice(0,2),style==="hoodie"||style==="sweater"?1:0);
  if (details.stitch) shellSurface([[hem+.008,chest[0][1]+.002,chest[0][2]+.003],
    [hem+.011,chest[0][1]+.004,chest[0][2]+.005]],stitchMaterial);
  shellSurface(chest.slice(1,-1),0);
  const neckAt=(y,width,depth)=>t=>{
    const angle=(t-.25)*Math.PI*2,c=Math.cos(angle);
    return point(width*Math.sin(angle),y-.019*Math.max(0,c),-.012+depth*c,["Neck","Spine2"],[.60,.40],t,1);
  };
  if (neckType==="turtleneck") {
    surface([neckAt(1.493,.082,.077),neckAt(1.515,.080,.073),neckAt(1.548,.077,.073),neckAt(1.552,.076,.072)],40,0,true);
    surface([neckAt(1.548,.079,.075),neckAt(1.552,.078,.075),neckAt(1.553,.071,.071)],40,1,true);
  }
  if (isOpen) {
    const neckline=details.inner?.neckline ?? "round";
    const undercut={round:.049,v:.101,high:.015}[neckline];
    const underRing=([y,width,depth])=>t=>{
      const angle=(t-.25)*Math.PI*2, front=Math.max(0,Math.cos(angle));
      const x=width*Math.sin(angle);
      const z=-.006+depth*Math.cos(angle);
      const collarDrop=undercut*THREE.MathUtils.smoothstep(y,1.386,1.49)*front**(neckline==="v"?5:1.35);
      const [bones,factors]=torsoWeights(y,x);
      return point(x,y-collarDrop,z,bones,factors,t,1);
    };
    const inside=[
      [.85,.135,.087],[1.035,.124,.094],[1.135,.121,.099],[1.255,.138,.115],
      [1.355,.162,.119],[1.421,.142,.099],[1.467,.088,.075],[1.494,.065,.060],
    ];
    surface(inside.map(underRing),40,innerMaterial,true);
    surface([underRing(inside.at(-1)),neckAt(1.514,.064,.060),neckAt(1.557,.069,.069)],40,2,true);
  } else {
    surface([neckOpening,neckAt(1.514,.064,.060),neckAt(1.557,.069,.069)],40,2,true);
  }
  shellSurface(chest.slice(-2),style==="tee"||style==="hoodie"||style==="sweater"||style==="vest"?1:0);

  for (const side of sides) {
    const arm=side+"Arm",elbow=side+"ForeArm",wrist=side+"Hand";
    const a=bind.get(arm).p,b=bind.get(elbow).p,c=bind.get(wrist).p;
    const center=t=>t<.5 ? a.clone().lerp(b,t*2).add(new THREE.Vector3(0,-.018*(1-t*2),0))
      : b.clone().lerp(c,(t-.5)*2);
    function sleeveRing(t,radius) {
      const pos=center(t);
      const axis=center(Math.min(1,t+.025)).sub(center(t-.025)).normalize();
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
    if (style==="vest") {
      const bare=[[-.055,.048],[0,.055],[.18,.057],[.38,.053],[.51,.052],[.69,.045],[.86,.034],[1,.030]];
      surface(bare.map(([t,r])=>sleeveRing(t,r)),20,2,true);
      surface([sleeveRing(-.095,.057),sleeveRing(-.055,.057),sleeveRing(-.039,.054)],20,1,true);
      continue;
    }
    const longSleeve=[[0,.063],[.15,.075],[.32,.069],[.48,.060],[.58,.059],[.75,.047],[.92,.040],[1,.037]];
    const cuffIndex=longSleeve.findIndex(([t])=>t>=sleeve);
    const [t0,r0]=longSleeve[cuffIndex-1], [t1,r1]=longSleeve[cuffIndex];
    const cuffRadius=THREE.MathUtils.lerp(r0,r1,(sleeve-t0)/(t1-t0));
    const sizes=[[-.13,.005],...longSleeve.slice(0,cuffIndex),[sleeve,cuffRadius]];
    const sleeveEase={slim:-.010,regular:0,loose:.025}[details.sleeveFit ?? "regular"];
    const cuffStyle=details.cuff ?? (style==="sweater" ? "ribbed" : "plain");
    const cuffWidth={plain:.021,rolled:.071,ribbed:.093}[cuffStyle];
    const ease=t=>room*.40+sleeveEase*THREE.MathUtils.smoothstep(t,-.08,.20);
    const cuff=cuffRadius+ease(sleeve);
    const cuffEnd=cuffStyle==="ribbed" ? cuff-.007 : cuff;
    const sleeveRings=sizes.map(([t,r])=>sleeveRing(t,t===sleeve ? cuffEnd : r+ease(t)));
    surface(sleeveRings,18,0,true);
    const cuffStart=sleeve-cuffWidth;
    const beforeCuff=longSleeve.findIndex(([t])=>t>=cuffStart);
    const [start0,radius0]=longSleeve[beforeCuff-1], [start1,radius1]=longSleeve[beforeCuff];
    const startRadius=THREE.MathUtils.lerp(radius0,radius1,(cuffStart-start0)/(start1-start0))+ease(cuffStart);
    const cuffLift=cuffStyle==="rolled" ? .009 : .004;
    const cuffRows=[[cuffStart,startRadius+.002],[cuffStart+.007,startRadius+cuffLift]];
    if (cuffStyle==="rolled") cuffRows.push([sleeve-.009,cuff+cuffLift]);
    cuffRows.push([sleeve,cuff+cuffLift],[sleeve+.001,Math.max(.029,cuffEnd-.007)]);
    surface(cuffRows.map(([t,r])=>sleeveRing(t,r)),18,cuffMaterial,true);
    if (details.stitch) surface([sleeveRing(sleeve-.006,cuff+cuffLift+.002),sleeveRing(sleeve-.002,cuff+cuffLift+.002)],18,stitchMaterial,true);
    if (sleeve<1) {
      const bare=[[sleeve-.015,cuffRadius*.75],...[[.48,.047],[.58,.050],[.74,.044],[.88,.034],[1,.030]].filter(([t])=>t>sleeve)];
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
  function panelPoint(y,t,offset=0) {
    const next=chest.findIndex(([height])=>height>=y);
    const a=chest[Math.max(0,next-1)];
    const b=chest[next];
    const mix=a===b ? 0 : (y-a[0])/(b[0]-a[0]);
    const [x,height,z]=torsoPoint(y,THREE.MathUtils.lerp(a[1],b[1],mix),THREE.MathUtils.lerp(a[2],b[2],mix),t);
    return [x,height,z+offset];
  }
  function panelRing(y,left,right,lift) {
    return f=>{
      const t=THREE.MathUtils.lerp(left,right,f);
      const [x,height,z]=panelPoint(y,t,lift);
      const [bones,factors]=torsoWeights(y,x);
      return point(x,height,z,bones,factors,t,(y-hem)/(1.50-hem));
    };
  }
  if (isOpen) {
    for (const side of [-1,1]) {
      surface(chest.map(([y])=>{
        const edge=.25+side*openingGap(y);
        const end=edge+side*.013;
        return panelRing(y,Math.min(edge,end),Math.max(edge,end),.002);
      }),2,1,true);
    }
  }
  for (const pocket of pocketPositions) {
    if (pocket==="pouch") {
      const lower=hem+.19,upper=lower+.115;
      surface([panelRing(lower,.106,.394,.006),panelRing(lower+.051,.114,.386,.010),panelRing(upper,.151,.349,.006)],16,1,true);
      continue;
    }
    const onChest=pocket.startsWith("chest");
    const side=pocket.endsWith("Left") ? 1 : -1;
    const lower=onChest ? 1.234 : Math.max(hem+.065,.925);
    const upper=lower+(onChest ? .097 : .082);
    const pocketRing=(y,offset,spread,edge=0)=>{
      const inside=.25+side*Math.max(onChest ? .068 : .071,isOpen ? openingGap(y)+.025 : 0);
      const start=inside+side*edge;
      const end=inside+side*spread;
      return panelRing(y,Math.min(start,end),Math.max(start,end),offset);
    };
    surface([pocketRing(lower-.005,.004,.082),pocketRing(lower,.010,.083)],8,stitchMaterial,true);
    surface([pocketRing(lower,.010,.083),pocketRing(lower+.02,.012,.102),pocketRing(upper+.009,.013,.102)],8,0,true);
    surface([pocketRing(upper,.015,.107),pocketRing(upper+.006,.015,.107)],8,stitchMaterial,true);
    surface([pocketRing(lower,.014,.006),pocketRing(upper,.016,.006)],2,stitchMaterial,true);
    surface([pocketRing(lower,.014,.083,.077),pocketRing(lower+.02,.016,.102,.096),pocketRing(upper,.017,.102,.096)],2,stitchMaterial,true);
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
    for(const x of [-.040,.040]) strip([[x,1.473,.084],[x+.006,1.473,.084],[x-.008,1.424,.145],[x-.002,1.424,.145],
      [x+.003,1.338,.172],[x+.009,1.338,.172]],1,["Spine2","Neck"],[.82,.18]);
  }
  if(collar) {
    for(const s of [-1,1]) {
      const lapel=isOpen
        ? [[1.406,.005],[1.475,.068],[1.495,.008],[1.380,.099]]
          .map(([y,width])=>panelPoint(y,.25+s*(openingGap(y)+width),.008))
        : [[s*.019,1.406,.146],[s*.101,1.475,.076],[s*.062,1.496,.072],[s*.081,1.380,.157]];
      detail(lapel,1,["Spine2","Neck"],[.84,.16],[0,1,2,0,3,1]);
    }
  }
  const bottom=hem+.105;
  if(closure==="buttons") {
    for (let y=bottom;y<1.43;y+=.102) {
      const gap=isOpen ? openingGap(y) : 0;
      const [x,height,z]=panelPoint(y,.25+(gap ? gap+.018 : 0),.006);
      const [bones,factors]=torsoWeights(y,x);
      const r=style==="coat"?.011:.007;
      detail([[x,height+r,z],[x+r,height,z],[x,height-r,z],[x-r,height,z]],3,bones,factors,[0,1,2,0,2,3]);
    }
  }
  if(closure==="zip") {
    const rows=chest.filter(([y])=>y<1.49).map(([y])=>y);
    for (const side of [-1,1]) {
      surface(rows.map(y=>{
        const gap=isOpen ? openingGap(y) : 0;
        const edge=.25+side*gap;
        const end=edge+side*.004;
        return panelRing(y,Math.min(edge,end),Math.max(edge,end),.005);
      }),1,3,true);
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

function makeTrouserDetails(mesh,style,details,color) {
  const pockets=details.cargoPockets ?? (style==="cargo" ? ["left","right"] : []);
  const waistband=details.waistband ?? "plain";
  if (!pockets.length && waistband==="plain" && !details.waistColor) return null;
  const skeleton=mesh.skeleton;
  const hips=skeleton.bones.findIndex(bone=>bone.name.endsWith("Hips"));
  const colors=new THREE.Color().setRGB(...color.slice(0,3).map(value=>value/255),THREE.SRGBColorSpace);
  const materials=[
    new THREE.MeshStandardMaterial({color:colors.clone().multiplyScalar(.87),roughness:.92,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:details.stitch ?? colors.clone().multiplyScalar(.63),roughness:.88,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:details.waistColor ?? colors.clone().multiplyScalar(waistband==="belt"?.28:.76),roughness:.79,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:0xa39579,roughness:.49,metalness:.38,side:THREE.DoubleSide}),
  ];
  const geometry=new THREE.BufferGeometry();
  const position=[],indices=[],weights=[],triangles=[];
  function panel(low,high,segments,material,point,firstBone,secondBone=0,firstWeight=1) {
    const start=triangles.length;
    const offset=position.length/3;
    for (const y of [low,high]) for (let i=0;i<=segments;i++) {
      position.push(...point(y,i/segments));
      indices.push(firstBone,secondBone,0,0);
      weights.push(firstWeight,1-firstWeight,0,0);
    }
    for (let i=0;i<segments;i++) {
      const a=offset+i,b=a+segments+1;
      triangles.push(a,a+1,b,a+1,b+1,b);
    }
    geometry.addGroup(start,triangles.length-start,material);
  }
  for (const side of pockets) {
    const sign=side==="left" ? 1 : -1;
    const leg=skeleton.bones.findIndex(bone=>bone.name.endsWith(side==="left"?"LeftUpLeg":"RightUpLeg"));
    const low=.542,high=.680;
    const pocket=(from,to,lift)=> (y,t)=>{
      const angle=THREE.MathUtils.lerp(from,to,t);
      const center=THREE.MathUtils.lerp(.116,.088,y/.90);
      const volume=trouserVolume(style,y,details);
      return [sign*(center+Math.sin(angle)*(.083*volume+lift)),
        y-(details.length??0)*.01*(1-THREE.MathUtils.smoothstep(y,.07,.60)),
        .016+Math.cos(angle)*(.095*volume+lift)];
    };
    panel(low,high,10,0,pocket(.40,1.52,.010),leg);
    panel(high-.027,high+.004,10,0,pocket(.36,1.57,.017),leg);
    panel(high-.027,high-.023,10,1,pocket(.38,1.56,.018),leg);
    panel(low,low+.004,10,1,pocket(.41,1.52,.012),leg);
  }
  if (waistband!=="plain" || details.waistColor) {
    const waist=(y,t)=>{
      const angle=t*Math.PI*2;
      return [Math.sin(angle)*.193,y,.022+Math.cos(angle)*.157];
    };
    panel(.865,.921,40,2,waist,hips);
    if (waistband==="elastic" || waistband==="drawstring") {
      for (const y of [.879,.892,.906]) panel(y,y+.002,40,1,(height,t)=>{
        const [x,,z]=waist(height,t);
        return [x*1.01,height,z*1.01];
      },hips);
    }
    if (waistband==="drawstring") {
      for (const sign of [-1,1]) panel(.819,.895,1,2,(y,t)=>{
        const x=sign*THREE.MathUtils.lerp(.026,.009,(y-.819)/.076);
        return [x+t*.007,y,.181];
      },hips);
    }
    if (waistband==="belt") {
      panel(.865,.921,1,3,(y,t)=>[-.028+t*.056,y,.182],hips);
      panel(.874,.912,1,2,(y,t)=>[-.019+t*.038,y,.183],hips);
      panel(.890,.895,1,3,(y,t)=>[-.018+t*.038,y,.186],hips);
    }
  }
  geometry.setIndex(triangles);
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(indices,4));
  geometry.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));
  geometry.computeVertexNormals();
  const trim=new THREE.SkinnedMesh(geometry,materials);
  trim.name="PhotoOutfit_TrouserDetails";
  trim.bind(skeleton,mesh.bindMatrix);
  trim.castShadow=true;
  trim.frustumCulled=false;
  mesh.parent.add(trim);
  return trim;
}

function makeAnkles(mesh,shortening,narrowCuff) {
  const skeleton=mesh.skeleton;
  const inverse=mesh.bindMatrix.clone().invert();
  const material=new THREE.MeshStandardMaterial({color:skinColor,roughness:.86});
  return sides.map(side=>{
    const foot=skeleton.bones.findIndex(bone=>bone.name.endsWith(side+"Foot"));
    const lowerLeg=skeleton.bones.findIndex(bone=>bone.name.endsWith(side+"Leg"));
    const ankle=new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[foot].clone().invert()).applyMatrix4(inverse);
    const bottom=.073,top=.14+shortening;
    const geometry=new THREE.CylinderGeometry(narrowCuff?.034:.047,.038,top-bottom,14,4,true);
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
  let trim=null;
  let ankles=[];
  return outfit=>{
    if (upper) {
      upper.removeFromParent();
      upper.geometry.dispose();
      for (const material of upper.material) {
        material.map?.dispose();
        material.dispose();
      }
      upper=null;
    }
    if (trim) {
      trim.removeFromParent();
      trim.geometry.dispose();
      for (const material of trim.material) material.dispose();
      trim=null;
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
    mesh.geometry=customTop || style!=="straight" || details?.width || details?.length || (details?.hem && details.hem!=="plain")
      ? pantsGeometry(original,style,!customTop,details) : original;
    if(customTop) upper=makeShirt(outfit,mesh);
    trim=makeTrouserDetails(mesh,style,details??{},outfit.trousers??[43,44,49]);
    if(details?.length< -3) ankles=makeAnkles(mesh,-details.length*.01,details.hem==="ribbed");
  };
}
