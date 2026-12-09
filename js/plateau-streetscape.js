import { createDetailedVendingMachine, createRealisticRooftopEquipmentSystem } from "./realistic-infrastructure.js?v=20260822l";

const officeStone = { wall:"#a69f93", joint:"#817a6e", trim:"#c0bcab", frame:"#494948", sky:"#82a0ad", shade:"#33444c" };
const curtainWall = { wall:"#777e7b", joint:"#596663", trim:"#8c9895", frame:"#303b3d", sky:"#7f9da8", shade:"#283b41" };
const warmConcrete = { wall:"#9e8a74", joint:"#766452", trim:"#b09a82", frame:"#534a42", sky:"#829597", shade:"#3b4544" };
const paleTile = { wall:"#b0a99a", joint:"#969081", trim:"#b8b2a3", frame:"#535752", sky:"#96aeb3", shade:"#3b484d" };
const brownTile = { wall:"#8e7161", joint:"#795843", trim:"#b19a85", frame:"#4e4942", sky:"#9ba9a6", shade:"#393c3a" };
const ivoryStucco = { wall:"#bdb29c", joint:"#9c957e", trim:"#c4bda7", frame:"#676158", sky:"#929e9d", shade:"#424845" };

// Each entry uses an existing PLATEAU footprint edge. Floor heights fit the
// observed wall and stop below its roofline.
const elevations = [
  { building:5, edge:6, base:.2, rise:3.55, floors:14, bays:9, palette:curtainWall, window:.83 },
  { building:5, edge:9, base:.2, rise:3.55, floors:14, bays:9, palette:curtainWall, window:.83 },
  { building:5, edge:3, base:.2, rise:3.55, floors:14, bays:8, palette:curtainWall, window:.75 },
  { building:6, edge:0, base:.4, rise:3.46, floors:6, bays:9, palette:paleTile, window:.67 },
  { building:6, edge:5, base:.4, rise:3.33, floors:9, bays:6, palette:paleTile, window:.67 },
  { building:6, edge:4, base:.4, rise:3.46, floors:6, bays:8, palette:paleTile, window:.62 },
  { building:10, edge:1, base:.11, rise:2.88, floors:2, bays:7, palette:officeStone, window:.59 },
  { building:10, edge:1, base:5.87, rise:3.16, floors:8, bays:7, palette:officeStone, window:.73 },
  { building:10, edge:0, base:.08, rise:3.46, floors:9, bays:11, palette:officeStone, window:.57 },
  { building:10, edge:2, base:.08, rise:3.46, floors:9, bays:11, palette:officeStone, window:.57 },
  { building:11, edge:4, base:5.87, rise:3.60, floors:7, bays:8, palette:curtainWall, window:.86 },
  { building:11, edge:4, base:.11, rise:2.88, floors:2, bays:8, palette:curtainWall, window:.80 },
  { building:11, edge:5, base:.10, rise:3.44, floors:9, bays:12, palette:curtainWall, window:.83 },
  { building:11, edge:2, base:.10, rise:3.44, floors:9, bays:10, palette:curtainWall, window:.83 },
  { building:12, edge:3, base:5.87, rise:3.31, floors:9, bays:6, palette:warmConcrete, window:.76 },
  { building:12, edge:3, base:.11, rise:2.88, floors:2, bays:6, palette:warmConcrete, window:.58 },
  { building:12, edge:2, base:.08, rise:3.55, floors:10, bays:11, palette:warmConcrete, window:.58 },
  { building:12, edge:5, base:.08, rise:3.55, floors:10, bays:9, palette:warmConcrete, window:.66 },
  { building:15, edge:4, base:.10, rise:3.43, floors:9, bays:4, palette:paleTile, window:.65 },
  { building:15, edge:6, base:.10, rise:3.43, floors:9, bays:5, palette:paleTile, window:.65 },
  { building:18, edge:3, base:.10, rise:3.31, floors:10, bays:9, palette:officeStone, window:.68 },
  { building:18, edge:5, base:.10, rise:3.31, floors:10, bays:1, palette:officeStone, window:.45 },
  { building:18, edge:6, base:.10, rise:3.31, floors:10, bays:1, palette:officeStone, window:.44 },
  { building:18, edge:7, base:.10, rise:3.31, floors:10, bays:1, palette:officeStone, window:.51 },
  { building:18, edge:8, base:.10, rise:3.31, floors:10, bays:3, palette:officeStone, window:.70 },
  { building:2, edge:5, base:.13, rise:3.51, floors:4, bays:6, palette:brownTile, window:.58, style:"tile" },
  { building:7, edge:0, base:.12, rise:3.25, floors:5, bays:5, palette:ivoryStucco, window:.55, style:"balcony" },
  { building:7, edge:1, base:.12, rise:3.25, floors:5, bays:3, palette:ivoryStucco, window:.52, style:"balcony" },
  { building:8, edge:2, base:.31, rise:3.21, floors:11, bays:2, palette:officeStone, window:.58 },
  { building:8, edge:3, base:.31, rise:3.21, floors:11, bays:6, palette:officeStone, window:.55 },
  { building:9, edge:0, base:.30, rise:2.92, floors:2, bays:2, palette:brownTile, window:.51, style:"tile" },
  { building:9, edge:3, base:.30, rise:2.92, floors:2, bays:5, palette:brownTile, window:.51, style:"tile" },
  { building:14, edge:0, base:.30, rise:3.15, floors:3, bays:3, palette:brownTile, window:.53, style:"tile" },
  { building:14, edge:1, base:.30, rise:3.15, floors:3, bays:3, palette:brownTile, window:.67, style:"tile" },
  { building:16, edge:0, base:.13, rise:3.32, floors:8, bays:3, palette:ivoryStucco, window:.61, style:"balcony" },
  { building:17, edge:2, base:.22, rise:3.30, floors:9, bays:6, palette:ivoryStucco, window:.61, style:"balcony" },
  { building:17, edge:3, base:.22, rise:3.25, floors:5, bays:3, palette:ivoryStucco, window:.61, style:"balcony" },
  { building:19, edge:0, base:.23, rise:3.37, floors:9, bays:5, palette:officeStone, window:.64 },
  { building:19, edge:3, base:.23, rise:3.37, floors:9, bays:2, palette:officeStone, window:.64 },
  { building:21, edge:1, base:.18, rise:3.12, floors:6, bays:4, palette:brownTile, window:.65, style:"tile" },
  { building:21, edge:2, base:.18, rise:3.12, floors:6, bays:4, palette:brownTile, window:.65, style:"tile" },
  { building:22, edge:4, base:.20, rise:3.47, floors:7, bays:5, palette:ivoryStucco, window:.61, style:"balcony" },
];

// Top of the continuous main wall for each verified footprint edge, in
// footprint order. A zero marks an irregular or recessed survey surface.
const surveyedWallTops = [
  [15.62,21.12,21.12,0,0,9.8],
  [10.33,10.33,10.33,10.33,10.33],
  [14.33,14.33,14.33,16.19,14.33,14.33],
  [15.86,14.19,14.2,15.25,0,0,15.86],
  [17.3,17.3,17.3,17.3],
  [49.95,49.95,49.95,49.95,49.95,49.95,49.95,49.94,49.94,49.95,49.95,49.95],
  [30.54,0,21.59,0,30.54,30.54],
  [16.54,21.22,21.22,16.84],
  [35.78,35.78,35.78,35.78],
  [6.33,6.33,7.56,6.33],
  [31.32,31.32,35.58,35.58],
  [2.87,0,31.11,31.11,31.11,31.11,2.87],
  [35.68,35.68,35.68,35.68,35.68,35.68],
  [20.52,16.55,16.55,16.55,20.52],
  [9.79,9.79,9.79,9.79],
  [30.98,0,0,30.98,30.98,30.98,30.98],
  [27.1,27.1,19.12,27.1],
  [29.97,29.97,29.97,16.6,29.97],
  [33.27,33.27,33.27,33.27,33.27,33.27,33.27,33.27,33.27,33.27],
  [31.82,31.82,31.23,31.23],
  [30.58,30.58,30.58,30.58,30.58,30.58],
  [19.01,19.01,19.01,19],
  [20.78,20.6,0,24.79,24.79,0,20.78],
  [30.79,0,30.78,0,30.78,30.79],
  [31.05,0,30.75,30.75,0,31.05],
  [20.74,20.74,20.74,20.74],
  [13.87,13.87,12.48,11.59],
  [10.55,10.55,10.55,10.55],
  [10.35,10.35,10.34,10.35],
  [13.24,13.24,13.24,15.9,15.9,15.9,15.9],
  [10.16,0,10.16,10.16],
];

function buildingPalette(building) {
  const palettes=[warmConcrete,paleTile,brownTile,officeStone,ivoryStucco,curtainWall];
  return elevations.find(facade=>facade.building===building)?.palette ??
    palettes[(building*11+Math.floor(building/3))%palettes.length];
}

function surveyedElevations(footprints) {
  const result=[...elevations];
  footprints.forEach((points,building)=>{
    const distinct=buildingPalette(building);
    surveyedWallTops[building].forEach((top,edge)=>{
      if (!top || elevations.some(facade=>facade.building===building && facade.edge===edge)) return;
      const [x,z]=points[edge];
      const [nextX,nextZ]=points[(edge+1)%points.length];
      const width=Math.hypot(nextX-x,nextZ-z);
      const base=.31;
      const floors=Math.max(1,Math.round((top-base)/3.24));
      const bays=Math.max(1,Math.round(width/2.9));
      const style=width<2.12 || top<3 ? "blind" : distinct===brownTile ? "tile" : distinct===ivoryStucco ? "balcony" : "office";
      result.push({building,edge,base,rise:(top-base-.08)/floors,floors,bays,palette:distinct,window:.54+variation(building,0,9)*.22,style});
    });
  });
  return result;
}

function variation(x,y,seed) {
  const n=Math.sin(x*15.137+y*51.27+seed*37.979)*43758.5453;
  return n-Math.floor(n);
}

function drawElevation(draw, specification) {
  const { floors,bays,palette,window:windowFraction,building,edge,style }=specification;
  const width=draw.canvas.width, height=draw.canvas.height;
  const bayWidth=width/bays, floorHeight=height/floors;
  const seed=building*11+edge;
  draw.fillStyle=palette.wall;
  draw.fillRect(0,0,width,height);
  if (style==="tile") {
    draw.fillStyle="#33271c25";
    for (let y=2;y<height;y+=7) {
      draw.fillRect(0,y,width,1);
      for (let x=y%2===0?0:9;x<width;x+=18) draw.fillRect(x,y,1,7);
    }
  }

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
      if (style==="blind") continue;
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
      if (style==="balcony") {
        draw.fillStyle="#434947b5";
        draw.fillRect(left-3,y+h*.68,w+6,h*.37);
        draw.fillStyle=palette.trim;
        draw.fillRect(left-4,y+h*.69,w+8,2);
        draw.fillStyle="#d2c9b34b";
        for (let post=1;post<5;post++) draw.fillRect(left+w*post/5,y+h*.70,1,h*.34);
      }
      if (windowSeed<.15) {
        const drip=draw.createLinearGradient(0,y+h+4,0,top+floorHeight);
        drip.addColorStop(0,"#383b364e");
        drip.addColorStop(1,"#383b3600");
        draw.fillStyle=drip;
        draw.fillRect(left,y+h+4,4,Math.max(0,top+floorHeight-y-h-4));
      }
    }
  }
  const specks=Math.min(4700,width*height/64);
  for (let i=0;i<specks;i++) {
    const x=variation(i,1,seed)*width, y=variation(i,2,seed)*height;
    draw.fillStyle=i%2?"#1719170b":"#e9e0cb10";
    draw.fillRect(x,y,i%5===0?2:1,1);
  }
}

function clipWallPolygon(polygon,axis,limit,direction) {
  const clipped=[];
  for (let i=0;i<polygon.length;i++) {
    const a=polygon[i],b=polygon[(i+1)%polygon.length];
    const insideA=(a[axis]-limit)*direction>=0,insideB=(b[axis]-limit)*direction>=0;
    if (insideA) clipped.push(a);
    if (insideA!==insideB) {
      const t=(limit-a[axis])/(b[axis]-a[axis]);
      clipped.push(a.map((value,j)=>value+(b[j]-value)*t));
    }
  }
  return clipped;
}

// Work in world space because the source groups its geometry by material, not by building.
function surveyWallTriangles(THREE,buildings) {
  const walls=[];
  buildings.traverse(mesh=>{
    if (!mesh.isMesh) return;
    const {index,attributes:{position}}=mesh.geometry;
    const vertices=Array.from({length:position.count},(_,i)=>
      new THREE.Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld));
    for (let i=0;i<(index?.count ?? position.count);i+=3) {
      const points=[0,1,2].map(j=>vertices[index ? index.getX(i+j) : i+j]);
      const [a,b,c]=points;
      const normal=new THREE.Triangle(a,b,c).getNormal(new THREE.Vector3());
      if (Math.abs(normal.y)>.22 || normal.lengthSq()<.9) continue;
      walls.push({points,normal});
    }
  });
  return walls;
}

function fitElevation(THREE,walls,footprints,facade,insideFootprint) {
  const points=footprints[facade.building];
  const [ax,az]=points[facade.edge];
  const [bx,bz]=points[(facade.edge+1)%points.length];
  const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
  const orientation=Math.sign(points.reduce((area,[x,z],i)=>{
    const [nextX,nextZ]=points[(i+1)%points.length];
    return area+x*nextZ-nextX*z;
  },0));
  const tx=dx/length,tz=dz/length,nx=orientation*tz,nz=-orientation*tx;
  const ceiling=facade.base+facade.rise*facade.floors;
  const position=[],uv=[],normal=[];
  const backing=[];
  for (const wall of walls) {
    if (Math.abs(wall.normal.x*nx+wall.normal.z*nz)<.99) continue;
    const projected=wall.points.map(({x,y,z})=>[(x-ax)*tx+(z-az)*tz,y,(x-ax)*nx+(z-az)*nz]);
    if (projected.some(point=>Math.abs(point[2])>.15)) continue;
    let polygon=clipWallPolygon(projected,0,0,1);
    polygon=clipWallPolygon(polygon,0,length,-1);
    polygon=clipWallPolygon(polygon,1,facade.base,1);
    polygon=clipWallPolygon(polygon,1,ceiling,-1);
    if (polygon.length<3) continue;
    const [along,,depth]=polygon.reduce(([su,sy,sd],[u,y,d])=>[su+u/polygon.length,sy+y/polygon.length,sd+d/polygon.length],[0,0,0]);
    const ownerX=ax+tx*along+nx*(depth-.17),ownerZ=az+tz*along+nz*(depth-.17);
    if (!insideFootprint(ownerX,ownerZ,points,0)) continue;
    const outsideX=ax+tx*along+nx*(depth+.045),outsideZ=az+tz*along+nz*(depth+.045);
    if (footprints.some((other,i)=>i!==facade.building && insideFootprint(outsideX,outsideZ,other,0))) continue;
    for (let i=1;i<polygon.length-1;i++) {
      const vertices=[polygon[0],polygon[i],polygon[i+1]];
      const [a,b,c]=vertices;
      const winding=((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))*orientation;
      if (Math.abs(winding)<1e-5) continue;
      if (winding>0) vertices.reverse();
      for (const [u,y,d] of vertices) {
        // A small surface separation prevents coplanar flicker.
        position.push(ax+tx*u+nx*(d+.009),y,az+tz*u+nz*(d+.009));
        normal.push(nx,0,nz);
        uv.push(orientation>0 ? 1-u/length : u/length,(y-facade.base)/(ceiling-facade.base));
      }
    }
    backing.push(wall.points);
  }
  if (!position.length) return null;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute("normal",new THREE.Float32BufferAttribute(normal,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  return {geometry,length,ax,az,dx,dz,nx,nz,backing};
}

export function addKannaiFacades(THREE,scene,buildings,footprints,material,surfacePattern,insideFootprint) {
  const facades=surveyedElevations(footprints);
  const walls=surveyWallTriangles(THREE,buildings);
  const authored=new Set(elevations);
  const balconyMatrices=[];
  const balconyTrim=material(0x9e9684,.86);
  const ledge=new THREE.Object3D();
  const contactRay=new THREE.Ray();
  const contactOrigin=new THREE.Vector3(),contactDirection=new THREE.Vector3(),intersection=new THREE.Vector3();
  let fitted=0;
  for (const facade of facades) {
    const fit=fitElevation(THREE,walls,footprints,facade,insideFootprint);
    if (!fit) continue;
    const {geometry,length,ax,az,dx,dz,nx,nz,backing}=fit;
    const width=authored.has(facade) ? (length>21?1024:length>5?512:128) : (length>12?512:length>4?256:64);
    const heightPixels=facade.floors>=10 && authored.has(facade) ? 1024 : facade.floors>=5 ? 512 : 256;
    const texture=surfacePattern(width,heightPixels,draw=>drawElevation(draw,facade));
    const facadeMaterial=material(0xffffff,.63,{map:texture});
    const front=new THREE.Mesh(geometry,facadeMaterial);
    front.name="Detailed PLATEAU elevation";
    front.userData.building=facade.building;
    front.userData.edge=facade.edge;
    front.receiveShadow=true;
    scene.add(front);
    fitted++;
    if (facade.style==="balcony" && authored.has(facade)) {
      const bay=length/facade.bays;
      ledge.rotation.y=Math.atan2(nx,nz);
      contactDirection.set(-nx,0,-nz);
      for (let floor=1;floor<facade.floors;floor++) {
        for (let column=0;column<facade.bays;column++) {
          const t=(column+.5)/facade.bays;
          ledge.position.set(ax+dx*t+nx*.27,facade.base+facade.rise*(floor+.18),az+dz*t+nz*.27);
          const span=bay*(facade.window+.08);
          const obstructed=[-.5,0,.5].some(u=>{
            const along=t+span*u/length;
            const px=ax+dx*along+nx*.45;
            const pz=az+dz*along+nz*.45;
            if (footprints.some((other,index)=>index!==facade.building && insideFootprint(px,pz,other,.12))) return true;
            contactRay.set(contactOrigin.set(px,ledge.position.y,pz),contactDirection);
            return !backing.some(([a,b,c])=>
              contactRay.intersectTriangle(a,b,c,false,intersection) && intersection.distanceTo(contactOrigin)<=.56);
          });
          if (obstructed) continue;
          ledge.scale.set(span,.13,.46);
          ledge.updateMatrix();
          balconyMatrices.push(ledge.matrix.clone());
        }
      }
    }
  }
  const balconies=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),balconyTrim,balconyMatrices.length);
  balconies.name="Apartment balcony ledges";
  balconyMatrices.forEach((matrix,index)=>balconies.setMatrixAt(index,matrix));
  balconies.receiveShadow=true;
  scene.add(balconies);
  return fitted;
}

export function addKannaiRoofDetails(THREE,scene,buildings,footprints) {
  const roofOutfits=createRealisticRooftopEquipmentSystem({THREE,scene,capacity:footprints.length*2});
  const ray=new THREE.Raycaster();
  const straightDown=new THREE.Vector3(0,-1,0);
  const from=new THREE.Vector3();
  let inspected=0;
  for (const [index,points] of footprints.entries()) {
    const [x,z]=points.reduce(([sx,sz],[px,pz])=>[sx+px/points.length,sz+pz/points.length],[0,0]);
    const placements=[[x,z],[x+1.25,z-.35]];
    for (const [i,[px,pz]] of placements.entries()) {
      const hits=[[0,0],[-.55,0],[.55,0],[0,-.55],[0,.55]].map(([dx,dz])=>{
        ray.set(from.set(px+dx,90,pz+dz),straightDown);
        return ray.intersectObject(buildings,true)[0];
      });
      const roof=hits[0];
      if (!roof) continue;
      if (i===0) inspected++;
      if (hits.some(hit=>!hit || Math.abs(hit.point.y-roof.point.y)>.09 || hit.face.normal.y<.94)) continue;
      if (i===1 && index%3===0) continue;
      roofOutfits.add({position:new THREE.Vector3(px,roof.point.y+.151,pz),rotationY:points[0][0]>x ? 0 : Math.PI/2});
    }
  }
  return {inspected,fixtures:roofOutfits.count};
}

export function finishSurveyMaterials(THREE,buildings,footprints,surfacePattern,insideFootprint) {
  const membrane=surfacePattern(256,256,draw=>{
    draw.fillStyle="#939493";
    draw.fillRect(0,0,256,256);
    for (let row=0;row<4;row++) {
      const y=row*64;
      const shade=141+Math.floor(variation(row,1,8)*15);
      draw.fillStyle=`rgb(${shade} ${shade+1} ${shade})`;
      draw.fillRect(0,y+2,256,62);
      draw.fillStyle="#5c625dbb";
      draw.fillRect(0,y,256,2);
      draw.fillRect(96+row%2*112,y,2,64);
    }
    for (let i=0;i<5500;i++) {
      draw.fillStyle=i%2 ? "#302e2724" : "#deded82a";
      draw.fillRect(variation(i,0,27)*256,variation(i,1,27)*256,2,1);
    }
  });
  const cement=surfacePattern(128,128,draw=>{
    draw.fillStyle="#ededed";
    draw.fillRect(0,0,128,128);
    draw.fillStyle="#c7c7c7";
    draw.fillRect(0,0,128,2);
    for (let i=0;i<1750;i++) {
      draw.fillStyle=i%2 ? "#4b4b4b20" : "#ffffff28";
      draw.fillRect(variation(i,0,4)*128,variation(i,1,4)*128,1,2);
    }
  });
  const colors=footprints.map((_,i)=>new THREE.Color(buildingPalette(i).wall));
  const defaultWall=new THREE.Color("#999589");
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  const center=new THREE.Vector3(),normal=new THREE.Vector3();
  const finished=new Set();
  buildings.traverse(object=>{
    if (!object.isMesh) return;
    object.castShadow=true;
    object.receiveShadow=true;
    if (object.geometry.index) object.geometry=object.geometry.toNonIndexed();
    const position=object.geometry.getAttribute("position");
    const tint=new Float32Array(position.count*3);
    for (let i=0;i<position.count;i+=3) {
      a.fromBufferAttribute(position,i).applyMatrix4(object.matrixWorld);
      b.fromBufferAttribute(position,i+1).applyMatrix4(object.matrixWorld);
      c.fromBufferAttribute(position,i+2).applyMatrix4(object.matrixWorld);
      center.copy(a).add(b).add(c).multiplyScalar(1/3);
      THREE.Triangle.getNormal(a,b,c,normal);
      let owner=footprints.findIndex(points=>insideFootprint(center.x,center.z,points,0));
      for (const depth of [-.045,.045,-.18,.18]) {
        if (owner>=0) break;
        owner=footprints.findIndex(points=>insideFootprint(center.x+normal.x*depth,center.z+normal.z*depth,points,0));
      }
      const color=colors[owner] ?? defaultWall;
      for (let j=0;j<3;j++) color.toArray(tint,(i+j)*3);
    }
    object.geometry.setAttribute("surveyWallColor",new THREE.BufferAttribute(tint,3));
    const finish=object.material;
    if (finished.has(finish)) return;
    finished.add(finish);
    finish.roughness=.90;
    finish.onBeforeCompile=shader=>{
      shader.uniforms.roofMembrane={value:membrane};
      shader.uniforms.cementFinish={value:cement};
      shader.vertexShader=shader.vertexShader
        .replace("#include <common>",`#include <common>
          attribute vec3 surveyWallColor;
          varying vec3 surveyPosition;
          varying vec3 surveyNormal;
          varying vec3 wallTint;`)
        .replace("#include <begin_vertex>",`#include <begin_vertex>
          surveyPosition=(modelMatrix*vec4(position,1.0)).xyz;
          surveyNormal=mat3(modelMatrix)*normal;
          wallTint=surveyWallColor;`);
      shader.fragmentShader=shader.fragmentShader
        .replace("#include <common>",`#include <common>
          varying vec3 surveyPosition;
          varying vec3 surveyNormal;
          varying vec3 wallTint;
          uniform sampler2D roofMembrane;
          uniform sampler2D cementFinish;`)
        .replace("#include <color_fragment>",`#include <color_fragment>
          vec3 axis=abs(normalize(surveyNormal));
          vec2 wallUv=vec2(axis.x>axis.z ? surveyPosition.z : surveyPosition.x,surveyPosition.y)/2.8;
          vec3 wall=texture2D(cementFinish,wallUv).rgb;
          vec3 roof=texture2D(roofMembrane,surveyPosition.xz/4.0).rgb;
          float slope=smoothstep(0.58,0.88,axis.y);
          float surveyedTone=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));
          vec3 surveyTint=mix(vec3(0.74),vec3(1.12),smoothstep(0.02,0.72,surveyedTone));
          diffuseColor.rgb=mix(wall*wallTint,roof*surveyTint,slope);`);
    };
  });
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
    const awning=material(shop.color,.84);
    box("Storefront awning",awning,x-.49,3.20,z,.66,.10,4.23).castShadow=true;
    box("Storefront awning edge",awning,x-.81,3.11,z,.06,.20,4.28);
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

export function addKannaiSideStreet(THREE,scene,material,surfacePattern,box,obstacle,asphaltMaps) {
  const edge=material(0x8d8c80,.94);
  const olive=material(0x565b42,.94);
  const asphaltPatch=material(0x50514c,.95,{...asphaltMaps,normalScale:new THREE.Vector2(.18,.18)});
  const lanePaint=material(0xbab5a7,.96);
  const iron=material(0x4c504c,.74);
  const equipment=material(0xa39e88,.75);

  box("Service lane pavement",asphaltPatch,42.55,.0007,17.74,22.6,.004,3.43);
  box("Service lane gutter",edge,42.55,.005,19.20,22.36,.01,.22);
  box("Side street give way line",lanePaint,32.15,.008,17.98,.22,.01,2.88);
  for (const x of [34.58,36.75,38.92,41.09,43.26,45.43,47.60,49.77]) {
    box("Broken side street edge line",lanePaint,x,.008,18.90,1.52,.008,.067);
  }
  for (const x of [-21.4,-12.4,-4.6]) {
    box("Sidewalk utility cover",iron,x,.115,-20.64,.56,.01,.39);
    for(let slat=-2;slat<=2;slat++) box("Utility cover grooves",edge,x+slat*.075,.122,-20.64,.018,.006,.32);
  }

  for (const [x,z,direction] of [[-6.2,-19.02,-1],[-3.9,-19.05,-1],[38.3,-13.15,-1],[42.9,-13.15,-1]]) {
    box("Air conditioner bracket",iron,x,2.77,z+direction*.17,.87,.055,.39);
    const unit=box("Wall condenser",equipment,x,3.06,z+direction*.20,.78,.54,.32);
    unit.castShadow=true;
    box("Air conditioner fan housing",iron,x-.13,3.06,z+direction*.371,.36,.35,.018);
    for(let slat=-3;slat<=3;slat++) {
      box("Condenser grille",equipment,x-.13,3.06+slat*.043,z+direction*.383,.335,.014,.016);
    }
    box("Condenser conduit",equipment,x+.46,2.67,z+direction*.078,.046,1.23,.040);
  }

  const vendingX=-1.65, vendingZ=-19.51;
  createDetailedVendingMachine({
    THREE,parent:scene,position:new THREE.Vector3(vendingX,.11,vendingZ),rotationY:Math.PI,accent:"#4d615a",seed:72,
  });
  obstacle(vendingX,vendingZ,.78,.66);
  box("Drink recycling bin",olive,-2.24,.46,-19.48,.34,.70,.35).castShadow=true;
  box("Recycling bin opening",iron,-2.24,.72,-19.664,.20,.105,.02);
  obstacle(-2.24,-19.48,.36,.37);

  const poleGeometry=new THREE.CylinderGeometry(.067,.101,6.9,10);
  const insulatedCable=new THREE.LineBasicMaterial({color:0x353b3d});
  const poles=[35.9,48.4,58.1];
  for (const x of poles) {
    const pole=new THREE.Mesh(poleGeometry,edge);
    pole.name="Side street utility pole";
    pole.position.set(x,3.56,15.67);
    pole.castShadow=true;
    scene.add(pole);
    box("Utility crossarm",iron,x,6.54,15.67,.11,.085,1.25);
    for (const dz of [-.49,-.21,.32]) box("Utility insulator",equipment,x,6.64,15.67+dz,.096,.142,.096);
    obstacle(x,15.67,.23,.23);
  }
  for (let i=1;i<poles.length;i++) {
    for (const dz of [-.49,-.21,.32]) {
      const start=new THREE.Vector3(poles[i-1],6.70,15.67+dz);
      const end=new THREE.Vector3(poles[i],6.70,15.67+dz);
      const sag=start.clone().lerp(end,.5);
      sag.y-=.58;
      const points=new THREE.QuadraticBezierCurve3(start,sag,end).getPoints(12);
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),insulatedCable));
    }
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
