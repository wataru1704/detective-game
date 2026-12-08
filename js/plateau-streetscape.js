const officeStone = { wall:"#a69f93", joint:"#817a6e", trim:"#c0bcab", frame:"#494948", sky:"#82a0ad", shade:"#33444c" };
const curtainWall = { wall:"#777e7b", joint:"#596663", trim:"#8c9895", frame:"#303b3d", sky:"#7f9da8", shade:"#283b41" };
const warmConcrete = { wall:"#9e8a74", joint:"#766452", trim:"#b09a82", frame:"#534a42", sky:"#829597", shade:"#3b4544" };
const paleTile = { wall:"#b0a99a", joint:"#969081", trim:"#b8b2a3", frame:"#535752", sky:"#96aeb3", shade:"#3b484d" };

// Each entry uses an existing PLATEAU footprint edge. Floor heights fit the
// observed wall and stop below its roofline.
const elevations = [
  { building:5, edge:6, base:.2, rise:3.55, floors:14, bays:9, palette:curtainWall, window:.83 },
  { building:5, edge:9, base:.2, rise:3.55, floors:14, bays:9, palette:curtainWall, window:.83 },
  { building:5, edge:3, base:.2, rise:3.55, floors:14, bays:8, palette:curtainWall, window:.75 },
  { building:6, edge:0, base:.4, rise:3.46, floors:6, bays:9, palette:paleTile, window:.67 },
  { building:6, edge:5, base:.4, rise:3.33, floors:9, bays:6, palette:paleTile, window:.67 },
  { building:6, edge:4, base:.4, rise:3.46, floors:6, bays:8, palette:paleTile, window:.62 },
  { building:10, edge:1, base:.11, rise:2.88, floors:2, bays:7, palette:officeStone, window:.59, offset:.024 },
  { building:10, edge:1, base:5.87, rise:3.16, floors:8, bays:7, palette:officeStone, window:.73 },
  { building:10, edge:0, base:.08, rise:3.46, floors:9, bays:11, palette:officeStone, window:.57 },
  { building:10, edge:2, base:.08, rise:3.46, floors:9, bays:11, palette:officeStone, window:.57 },
  { building:11, edge:4, base:5.87, rise:3.60, floors:7, bays:8, palette:curtainWall, window:.86 },
  { building:11, edge:4, base:.11, rise:2.88, floors:2, bays:8, palette:curtainWall, window:.80 },
  { building:11, edge:5, base:.10, rise:3.44, floors:9, bays:12, palette:curtainWall, window:.83 },
  { building:11, edge:2, base:.10, rise:3.44, floors:9, bays:10, palette:curtainWall, window:.83 },
  { building:12, edge:3, base:5.87, rise:3.31, floors:9, bays:6, palette:warmConcrete, window:.76 },
  { building:12, edge:3, base:.11, rise:2.88, floors:2, bays:6, palette:warmConcrete, window:.58, offset:.024 },
  { building:12, edge:2, base:.08, rise:3.55, floors:10, bays:11, palette:warmConcrete, window:.58 },
  { building:12, edge:5, base:.08, rise:3.55, floors:10, bays:9, palette:warmConcrete, window:.66 },
  { building:15, edge:4, base:.10, rise:3.43, floors:9, bays:4, palette:paleTile, window:.65 },
  { building:15, edge:6, base:.10, rise:3.43, floors:9, bays:5, palette:paleTile, window:.65 },
  { building:18, edge:3, base:.10, rise:3.31, floors:10, bays:9, palette:officeStone, window:.68 },
  { building:18, edge:5, base:.10, rise:3.31, floors:10, bays:1, palette:officeStone, window:.45 },
  { building:18, edge:6, base:.10, rise:3.31, floors:10, bays:1, palette:officeStone, window:.44 },
  { building:18, edge:7, base:.10, rise:3.31, floors:10, bays:1, palette:officeStone, window:.51 },
  { building:18, edge:8, base:.10, rise:3.31, floors:10, bays:3, palette:officeStone, window:.70 },
];

function variation(x,y,seed) {
  const n=Math.sin(x*15.137+y*51.27+seed*37.979)*43758.5453;
  return n-Math.floor(n);
}

function drawElevation(draw, specification) {
  const { floors,bays,palette,window:windowFraction,building,edge }=specification;
  const width=draw.canvas.width, height=draw.canvas.height;
  const bayWidth=width/bays, floorHeight=height/floors;
  const seed=building*11+edge;
  draw.fillStyle=palette.wall;
  draw.fillRect(0,0,width,height);

  for (let row=0;row<floors;row++) {
    const top=row*floorHeight;
    draw.fillStyle=palette.joint;
    draw.fillRect(0,top,width,2);
    draw.fillStyle=palette.trim;
    draw.fillRect(0,top+2,width,Math.max(3,floorHeight*.055));
    for (let bay=0;bay<bays;bay++) {
      const x=bay*bayWidth;
      const left=x+bayWidth*(1-windowFraction)*.5;
      const w=bayWidth*windowFraction;
      const y=top+floorHeight*.20;
      const h=floorHeight*.61;
      const windowSeed=variation(row,bay,seed);
      draw.fillStyle=windowSeed>.52?"#19182512":"#efe6d916";
      draw.fillRect(x+1,top+8,bayWidth-2,floorHeight-10);
      draw.fillStyle=palette.joint;
      draw.fillRect(x,top+8,1,floorHeight-8);
      draw.fillStyle=palette.frame;
      draw.fillRect(left-2,y-2,w+4,h+4);
      const reflection=draw.createLinearGradient(left,y,left+w*.65,y+h);
      reflection.addColorStop(0,palette.sky);
      reflection.addColorStop(windowSeed*.33+.23,palette.sky);
      reflection.addColorStop(1,palette.shade);
      draw.fillStyle=reflection;
      draw.fillRect(left,y,w,h);
      draw.fillStyle="#4a575c66";
      draw.fillRect(left,y+h*.50,w,h*.50);
      if (windowSeed>.82) {
        draw.fillStyle="#bcb8a98f";
        draw.fillRect(left+2,y+1,w*.49,h*.70);
        draw.fillStyle="#4b4a4638";
        for (let slat=0;slat<6;slat++) draw.fillRect(left+2,y+slat*h*.12,w*.49,1);
      }
      draw.fillStyle=palette.frame;
      draw.fillRect(left+w*.50-1,y,2,h);
      draw.fillStyle=palette.trim;
      draw.fillRect(left-4,y+h+2,w+8,2);
      if (windowSeed<.15) {
        const drip=draw.createLinearGradient(0,y+h+4,0,top+floorHeight);
        drip.addColorStop(0,"#383b364e");
        drip.addColorStop(1,"#383b3600");
        draw.fillStyle=drip;
        draw.fillRect(left,y+h+4,4,Math.max(0,top+floorHeight-y-h-4));
      }
    }
  }
  for (let i=0;i<10500;i++) {
    const x=variation(i,1,seed)*width, y=variation(i,2,seed)*height;
    draw.fillStyle=i%2?"#1719170b":"#e9e0cb10";
    draw.fillRect(x,y,i%5===0?2:1,1);
  }
}

export function addKannaiFacades(THREE,scene,footprints,material,surfacePattern) {
  for (const facade of elevations) {
    const points=footprints[facade.building];
    const [ax,az]=points[facade.edge];
    const [bx,bz]=points[(facade.edge+1)%points.length];
    const dx=bx-ax,dz=bz-az;
    const length=Math.hypot(dx,dz);
    const height=facade.rise*facade.floors;
    const orientation=Math.sign(points.reduce((area,[x,z],i)=>{
      const [nextX,nextZ]=points[(i+1)%points.length];
      return area+x*nextZ-nextX*z;
    },0));
    const nx=orientation*dz/length, nz=-orientation*dx/length;
    const width=length>21?1024:length>5?512:128;
    const heightPixels=facade.floors>=10?1024:facade.floors>=5?512:256;
    const texture=surfacePattern(width,heightPixels,draw=>drawElevation(draw,facade));
    const facadeMaterial=material(0xffffff,.63,{map:texture});
    const front=new THREE.Mesh(new THREE.PlaneGeometry(length-.035,height),facadeMaterial);
    front.name="Detailed PLATEAU elevation";
    front.rotation.y=Math.atan2(nx,nz);
    const offset=facade.offset ?? .085;
    front.position.set((ax+bx)/2+nx*offset,facade.base+height/2,(az+bz)/2+nz*offset);
    front.receiveShadow=true;
    scene.add(front);
  }
  return elevations.length;
}

export function addKannaiStorefronts(THREE,scene,material,surfacePattern,box,obstacle) {
  const frame=material(0x3a3d39,.59);
  const wood=material(0x66523e,.80);
  const glassMaterial=material(0xffffff,.29,{map:surfacePattern(128,128,draw=>{
    const reflection=draw.createLinearGradient(0,0,92,125);
    reflection.addColorStop(0,"#5d7c83");
    reflection.addColorStop(.57,"#46565a");
    reflection.addColorStop(1,"#36352e");
    draw.fillStyle=reflection;
    draw.fillRect(0,0,128,128);
    draw.fillStyle="#c8b78592";
    draw.fillRect(15,15,92,5);
    draw.fillStyle="#211f1990";
    draw.fillRect(10,83,48,37);
    draw.fillRect(72,86,44,37);
    draw.fillStyle="#dfdac051";
    draw.fillRect(11,8,3,109);
  })});
  for (const shop of [
    { z:-3.2, x:30.995, name:"珈琲  馬車道", line:"COFFEE & TOAST", color:"#425145" },
    { z:4.75, x:31.098, name:"関内クリーニング", line:"受付 9:00–19:00", color:"#53616b" },
  ]) {
    const {x,z}=shop;
    box("Recessed shop surround",frame,x-.097,1.41,z,.16,2.60,4.3);
    box("Shop glazing",glassMaterial,x-.187,1.43,z+.61,.027,2.23,2.63);
    box("Shop glazing",glassMaterial,x-.187,1.50,z-1.50,.026,2.10,.68);
    box("Shop door frame",wood,x-.21,1.28,z-.80,.064,2.22,1.00);
    box("Shop door glazing",glassMaterial,x-.251,1.43,z-.80,.025,1.78,.80);
    box("Shop door handle",frame,x-.277,1.20,z-.50,.040,.21,.027);
    box("Storefront window division",frame,x-.214,1.43,z+.60,.053,2.23,.054);
    box("Storefront sill",wood,x-.20,.34,z+.60,.095,.078,2.70);
    obstacle(x-.162,z,.26,4.2);
    const sign=surfacePattern(512,128,draw=>{
      draw.fillStyle=shop.color;
      draw.fillRect(0,0,512,128);
      draw.strokeStyle="#e3dabb78";
      draw.lineWidth=2;
      draw.strokeRect(7,7,498,114);
      draw.fillStyle="#f0e7cc";
      draw.textAlign="center";
      draw.font="bold 53px sans-serif";
      draw.fillText(shop.name,256,66,467);
      draw.font="22px sans-serif";
      draw.fillText(shop.line,256,101,467);
    });
    const panel=new THREE.Mesh(new THREE.PlaneGeometry(4.02,.47),material(0xffffff,.69,{map:sign}));
    panel.rotation.y=-Math.PI/2;
    panel.position.set(x-.229,2.95,z);
    panel.receiveShadow=true;
    scene.add(panel);
  }
}

export function addKannaiCrossings(THREE,scene,material,surfacePattern,box,obstacle) {
  const stripe = surfacePattern(64,256,draw=>{
    for (let y=0;y<256;y+=2) {
      for (let x=0;x<64;x+=2) {
        const wear=variation(x,y,91);
        const tone=wear>.85?149+Math.floor(wear*72):215+Math.floor(wear*26);
        draw.fillStyle=`rgb(${tone} ${tone-1} ${tone-6})`;
        draw.fillRect(x,y,2,2);
      }
    }
  });
  const stripeMaterial=material(0xffffff,.93,{map:stripe});
  const stripeGeometry=new THREE.PlaneGeometry(.43,3.1);
  stripeGeometry.rotateX(-Math.PI/2);
  const support=material(0x777d79,.53,{metalness:.34});
  const housing=material(0x303738,.59);
  const activeLens=material(0x48a78a,.32,{emissive:0x21715e,emissiveIntensity:.63});
  const offLens=[material(0x673527,.42),material(0x6b552b,.42)];
  const pedestrianRed=material(0x8f3b31,.39,{emissive:0x722821,emissiveIntensity:.56});
  const lensGeometry=new THREE.SphereGeometry(.108,12,8);
  for (const [z,side] of [[-15.5,-1],[22.5,1]]) {
    for (let x=8.45;x<28.78;x+=.86) {
      const bar=new THREE.Mesh(stripeGeometry,stripeMaterial);
      bar.name="Crosswalk stripe";
      bar.position.set(x,.014,z);
      bar.receiveShadow=true;
      scene.add(bar);
    }
    const left=side===-1;
    const x=left?7.69:29.28;
    const streetward=left?1:-1;
    const signalZ=z+side*1.87;
    const stand=new THREE.Mesh(new THREE.CylinderGeometry(.058,.095,4.45,12),support);
    stand.position.set(x,2.335,signalZ);
    stand.castShadow=true;
    scene.add(stand);
    obstacle(x,signalZ,.25,.25);
    box("Signal arm",support,x+streetward*1.40,4.50,signalZ,2.84,.085,.085);
    const signalX=x+streetward*2.44;
    box("Vehicle signal housing",housing,signalX,4.38,signalZ,.91,.31,.24);
    for (const [i,lensMaterial] of [activeLens,...offLens].entries()) {
      const lens=new THREE.Mesh(lensGeometry,lensMaterial);
      lens.scale.z=.35;
      lens.position.set(signalX+streetward*(i-1)*.26,4.38,signalZ-side*.135);
      scene.add(lens);
      box("Vehicle signal visor",housing,lens.position.x,4.49,lens.position.z-side*.05,.218,.042,.20);
    }
    box("Pedestrian signal housing",housing,x+streetward*.10,2.38,signalZ,.25,.44,.18);
    box("Pedestrian stop lens",pedestrianRed,x+streetward*.10,2.47,signalZ-side*.096,.15,.135,.019);
    box("Pedestrian walk lens",housing,x+streetward*.10,2.29,signalZ-side*.096,.15,.135,.019);
  }
}

export function addKannaiRoadDetail(THREE,scene,material,surfacePattern) {
  const asphaltDetail=surfacePattern(512,1024,draw=>{
    for (let y=0;y<1024;y+=4) {
      for (let x=0;x<512;x+=4) {
        const alpha=Math.floor(variation(x,y,32)*12).toString(16).padStart(2,"0");
        draw.fillStyle=(x+y)%12===0?"#c0b9aa"+alpha:"#24262b"+alpha;
        draw.fillRect(x,y,4,4);
      }
    }
    for (const [x,opacity] of [[37,.22],[58,.13],[213,.16],[252,.13],[304,.17],[456,.20],[478,.16]]) {
      const track=draw.createLinearGradient(x-14,0,x+14,0);
      track.addColorStop(0,"#21292c00");
      track.addColorStop(.48,`rgba(33,41,44,${opacity})`);
      track.addColorStop(1,"#21292c00");
      draw.fillStyle=track;
      draw.fillRect(x-14,0,28,1024);
    }
    for (const [x,y,length] of [[110,176,77],[282,348,68],[151,561,55],[327,664,132],[70,822,119],[435,932,53]]) {
      draw.strokeStyle="#2223265c";
      draw.lineWidth=1.8;
      draw.beginPath();
      draw.moveTo(x,y);
      for (let i=1;i<=9;i++) draw.lineTo(x+length*i/9,y+(variation(x,i,13)-.5)*13);
      draw.stroke();
    }
  });
  const weathering=new THREE.Mesh(new THREE.PlaneGeometry(20.90,62),material(0xffffff,.96,{
    map:asphaltDetail,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
  }));
  weathering.name="Asphalt wear and tire tracks";
  weathering.rotation.x=-Math.PI/2;
  weathering.position.set(18.475,.002,-6);
  weathering.receiveShadow=true;
  scene.add(weathering);

  const tactileMap=surfacePattern(64,64,draw=>{
    draw.fillStyle="#aa8b42";
    draw.fillRect(0,0,64,64);
    for (let row=0;row<4;row++) {
      for (let col=0;col<4;col++) {
        draw.fillStyle="#816939";
        draw.beginPath();
        draw.arc(8+col*16,9+row*16,4.1,0,Math.PI*2);
        draw.fill();
        draw.fillStyle="#c1a354";
        draw.beginPath();
        draw.arc(7+col*16,7+row*16,3.4,0,Math.PI*2);
        draw.fill();
      }
    }
  });
  const tactile=material(0xffffff,.83,{map:tactileMap});
  const padGeometry=new THREE.PlaneGeometry(.95,.41);
  padGeometry.rotateX(-Math.PI/2);
  for (const z of [-15.5,22.5]) {
    for (const x of [7.47,29.49]) {
      const pad=new THREE.Mesh(padGeometry,tactile);
      pad.name="Tactile paving at crossing";
      pad.rotation.y=Math.PI/2;
      pad.position.set(x,.112,z);
      pad.receiveShadow=true;
      scene.add(pad);
    }
  }

  const drainMap=surfacePattern(64,128,draw=>{
    draw.fillStyle="#56534b";
    draw.fillRect(0,0,64,128);
    draw.fillStyle="#91867a";
    draw.fillRect(3,3,58,122);
    draw.fillStyle="#343532";
    for (let y=9;y<121;y+=10) draw.fillRect(7,y,50,5);
    draw.fillStyle="#645b4f";
    draw.fillRect(30,4,4,120);
  });
  const drain=material(0xababab,.82,{map:drainMap});
  const grateGeometry=new THREE.PlaneGeometry(.23,.56);
  grateGeometry.rotateX(-Math.PI/2);
  for (const z of [-21.5,-11,-4.1,4.6,13.6,19]) {
    for (const x of [8.23,28.70]) {
      const grate=new THREE.Mesh(grateGeometry,drain);
      grate.name="Curbside drain";
      grate.position.set(x,.006,z);
      grate.receiveShadow=true;
      scene.add(grate);
    }
  }
}
