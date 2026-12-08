import * as THREE from "three";
import { GLTFLoader } from "https://unpkg.com/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";
import { createFootShadow } from "./detective-appearance.js?v=1";
import { createInvestigationRoom, investigationLocations } from "./interior.js?v=2";
import { createProceduralSurfaceMaps } from "./surface-maps.js?v=20260822l";

const view = document.querySelector("#street-view");
const status = document.querySelector("#status");
const interact = document.querySelector("#interact");
const evidence = document.querySelector("#evidence");
const stick = document.querySelector("#stick");
const map = document.querySelector("#map");
const ctx = map.getContext("2d");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
view.appendChild(renderer.domElement);
const canvas = renderer.domElement;
const street = new THREE.Scene();
street.background = new THREE.Color(0x9eb7c6);
street.fog = new THREE.FogExp2(0xa8bdc5, .010);
street.add(new THREE.HemisphereLight(0xe8f0fa, 0x7c7261, 2.0));
const sunlight = new THREE.DirectionalLight(0xffe1b6, 2.45);
sunlight.position.set(22, 33, 24);
sunlight.target.position.set(12, 0, -8);
sunlight.castShadow = true;
Object.assign(sunlight.shadow.camera, { left: -43, right: 43, top: 43, bottom: -43, near: 1, far: 112 });
const shadowSize = matchMedia("(pointer: coarse)").matches ? 1024 : 2048;
sunlight.shadow.mapSize.set(shadowSize, shadowSize);
sunlight.shadow.normalBias = .03;
street.add(sunlight, sunlight.target);

const camera = new THREE.PerspectiveCamera(52, 1, .07, 170);
function resize() {
  camera.aspect = view.clientWidth / view.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(view.clientWidth, view.clientHeight, false);
}
resize();
window.addEventListener("resize", resize);

const surfaces = createProceduralSurfaceMaps(THREE);
const material = (color, roughness = .87, maps = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...maps });
const road = material(0x454949, .94, { ...surfaces.asphalt, normalScale: new THREE.Vector2(.38,.38) });
const pavement = material(0x8c8a80, .88, surfaces.concrete);
const edge = material(0xa59d8d);
const paint = material(0xbab9ab, .95);
const patch = material(0x3e4143);
const metal = material(0x3d4946, .72);
const concrete = material(0xb7ae9b);
const planterSoil = material(0x494034);
const bark = material(0x554337);
const greenery = [0x465338, 0x526145, 0x5e704c].map(color => material(color));
const unit = new THREE.BoxGeometry(1, 1, 1);

function box(name, mat, x, y, z, w, h, d, parent = street) {
  const mesh = new THREE.Mesh(unit, mat);
  mesh.name = name;
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const bounds = { left: -32, right: 61, top: -42, bottom: 27 };
const office = { x: 6.16, z: 10, standX: 7.05, reach: 1.8 };
const roomData = investigationLocations.get(45);
let footprints = [];
const streetFurniture = [];
let room;
let activeRoom = false;
const found = new Set();

box("asphalt", road, 8, -.075, 0, 190, .15, 185);
const sidewalks = [
  [5.95, 8.00, -24, 26], [28.95, 31.1, -24, 26],
  [-32, 5.95, 21.45, 23.8], [-32, 5.95, -21.6, -19.25],
  [31.1, 61, 13.65, 16], [31.1, 61, -16, -13.7],
];
for (const [left, right, top, bottom] of sidewalks) {
  box("sidewalk", pavement, (left + right) / 2, .055, (top + bottom) / 2, right - left, .11, bottom - top);
}
for (const x of [8, 28.95]) box("curb", edge, x, .046, 1, .12, .10, 50);
for (const z of [-15.5, 22.5]) {
  for (let i = -2; i <= 2; i++) box("crosswalk", paint,18.47,.011,z+i*.69,20.6,.012,.36);
}
for (const x of [9.1,27.8]) box("road shoulder marking",paint,x,.008,2,.09,.009,34);
for (let z = -37; z < 25; z += 5.6) {
  if (Math.abs(z + 15.5) < 3 || Math.abs(z - 22.5) < 3) continue;
  box("lane dash", paint, 18.5, .009, z, .12, .01, 2.65);
}
for (const [x, z, width, depth] of [[10,-4,1.7,2.5],[23,-11,2.8,.87],[14,14,2.0,1.4],[11,2,.84,.7]]) {
  const repair = box("patched asphalt", patch, x,.006,z,width,.012,depth);
  repair.rotation.y = .12;
}
const cover = new THREE.Mesh(new THREE.CylinderGeometry(.31, .31, .022, 24), metal);
cover.position.set(13.1, .009, 6.4);
cover.receiveShadow = true;
street.add(cover);
for (let i = -2; i <= 2; i++) box("manhole grooves", patch, 13.1+i*.09,.024,6.4,.026,.007,.43);

function obstacle(x, z, width, length) {
  streetFurniture.push([
    [x-width/2,z-length/2],[x+width/2,z-length/2],
    [x+width/2,z+length/2],[x-width/2,z+length/2],
  ]);
}

const poleShape = new THREE.CylinderGeometry(.055, .08, 4.9, 10);
for (const [x, z] of [[7.73,-10],[7.73,20],[29.38,-20],[29.38,10]]) {
  const pole = new THREE.Mesh(poleShape, metal);
  pole.position.set(x, 2.56, z);
  pole.castShadow = true;
  street.add(pole);
  const offset = x < 18 ? .48 : -.48;
  box("lamp arm", metal, x+offset*.55,4.97,z,1.15,.075,.075);
  box("lamp fitting", concrete, x+offset*1.55,4.94,z,.39,.13,.20);
  obstacle(x,z,.22,.22);
}
const leafShape = new THREE.IcosahedronGeometry(1, 2);
for (const [x,z] of [[29.7,-9],[29.7,2],[29.7,18],[7.2,-19]]) {
  box("planter", concrete,x,.33,z,1.15,.44,1.45).castShadow = true;
  box("soil", planterSoil,x,.557,z,.94,.02,1.24);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.065,.10,2.45,9),bark);
  trunk.position.set(x,1.59,z);
  trunk.castShadow = true;
  street.add(trunk);
  for (const [i,dx,dy,dz] of [[0,-.40,0,0],[1,.31,.31,.12],[2,0,.58,-.25],[1,.05,-.16,.43]]) {
    const crown = new THREE.Mesh(leafShape, greenery[i]);
    crown.position.set(x+dx,2.85+dy,z+dz);
    crown.scale.set(.78,.78,.74);
    crown.castShadow = true;
    street.add(crown);
  }
  obstacle(x,z,1.15,1.45);
}

function sign(text, color, width, height) {
  const image = document.createElement("canvas");
  image.width = 512;
  image.height = 128;
  const draw = image.getContext("2d");
  draw.fillStyle = color;
  draw.fillRect(0,0,512,128);
  draw.strokeStyle = "#abbcaf";
  draw.lineWidth = 3;
  draw.strokeRect(8,8,496,112);
  draw.fillStyle = "#fbf4db";
  draw.font = "bold 47px sans-serif";
  draw.textAlign = "center";
  draw.textBaseline = "middle";
  draw.fillText(text,256,66,470);
  const map = new THREE.CanvasTexture(image);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,height),material(0xffffff,.84,{map}));
  mesh.rotation.y = Math.PI/2;
  return mesh;
}

const greenDoor = material(0x344a44);
const windowGlass = material(0x536a6e,.23);
box("office frontage",material(0xb1a894,.87,surfaces.concrete),5.94,1.57,10.37,.27,2.96,4.5).castShadow=true;
for (const z of [8.76,11.65]) {
  box("storefront window frame",metal,6.10,1.48,z,.09,1.53,.84);
  box("storefront glazing",windowGlass,6.156,1.49,z,.034,1.40,.72);
  box("storefront sill",edge,6.20,.73,z,.17,.075,.89);
}
box("office frame",metal,office.x,1.26,office.z,.18,2.27,1.49).castShadow = true;
box("office door",greenDoor,office.x+.101,1.24,office.z,.05,2.16,1.34);
box("office glass",windowGlass,office.x+.13,1.63,office.z,.03,.95,1.07);
box("door handle",concrete,office.x+.20,1.17,office.z+.46,.08,.043,.08);
obstacle(6.06,10.37,.30,4.5);
obstacle(office.x+.08,office.z,.24,1.49);
const officeSign = sign("捜査事務所", "#2f4642",2.04,.52);
officeSign.position.set(office.x+.14,2.73,office.z);
street.add(officeSign);
box("entry step",edge,6.20,.087,office.z,.63,.17,1.64);
const officeMarker = new THREE.Mesh(new THREE.OctahedronGeometry(.13), new THREE.MeshBasicMaterial({color:0xffcd72}));
officeMarker.position.set(6.64,1.98,office.z);
street.add(officeMarker);

function floorHeight(x, z) {
  if (activeRoom) return 0;
  if (Math.abs(z-office.z)<.82 && x>=5.88 && x<=6.52) return .17;
  return sidewalks.some(([left,right,top,bottom]) => x>=left && x<=right && z>=top && z<=bottom) ? .11 : 0;
}

function insideFootprint(x,z,points,radius) {
  let inside = false;
  for (let i=0, previous=points.length-1; i<points.length; previous=i++) {
    const [ax,az] = points[previous];
    const [bx,bz] = points[i];
    const dx=bx-ax, dz=bz-az;
    const t=THREE.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1),0,1);
    if ((x-ax-t*dx)**2+(z-az-t*dz)**2 < radius**2) return true;
    if ((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) inside=!inside;
  }
  return inside;
}

let outdoorSolids = [];
function blocked(x,z,radius=.24) {
  if (activeRoom) return room.collisionBoxes.some(b => x+radius>b.minX && x-radius<b.maxX && z+radius>b.minZ && z-radius<b.maxZ);
  if (x<bounds.left || x>bounds.right || z<bounds.top || z>bounds.bottom) return true;
  return outdoorSolids.some(({points,left,right,top,bottom}) =>
    x>=left-radius && x<=right+radius && z>=top-radius && z<=bottom+radius && insideFootprint(x,z,points,radius));
}

const player = new THREE.Group();
player.position.set(9.25,0,15.4);
player.rotation.y = Math.PI;
player.add(createFootShadow(THREE));
street.add(player);
let mixer;
let actions;
let current;
const pedestrians = [];
function play(name) {
  const next = actions.get(name);
  if (next===current) return;
  current?.fadeOut(.16);
  next.reset().fadeIn(.16).play();
  current = next;
  canvas.dataset.animation = name;
}

const keys = new Set();
const moves = ["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","ShiftLeft","ShiftRight"];
window.addEventListener("keydown", event => {
  if (evidence.open) return;
  if (moves.includes(event.code)) { event.preventDefault(); keys.add(event.code); }
  if (event.code==="KeyE" && !event.repeat) interact.click();
});
window.addEventListener("keyup", event => keys.delete(event.code));
const joystick = new THREE.Vector2();
const held = (...list) => list.some(key => keys.has(key));
function releaseStick() {
  joystick.set(0,0);
  stick.firstElementChild.style.transform = "";
}
function steer(event) {
  const rect = stick.getBoundingClientRect();
  joystick.set((event.clientX-rect.left-rect.width/2)/40, (rect.top+rect.height/2-event.clientY)/40).clampLength(0,1);
  stick.firstElementChild.style.transform = `translate(${40*joystick.x}px,${-40*joystick.y}px)`;
}
stick.addEventListener("pointerdown", event => { stick.setPointerCapture(event.pointerId); steer(event); });
stick.addEventListener("pointermove", event => { if (stick.hasPointerCapture(event.pointerId)) steer(event); });
stick.addEventListener("lostpointercapture", releaseStick);
window.addEventListener("blur", () => { keys.clear(); releaseStick(); });
let yaw = .15;
let pitch = .19;
let drag;
canvas.addEventListener("pointerdown", event => {
  if (drag) return;
  canvas.setPointerCapture(event.pointerId);
  drag = event;
});
canvas.addEventListener("pointermove", event => {
  if (!drag || drag.pointerId !== event.pointerId) return;
  yaw -= (event.clientX-drag.clientX)*.008;
  pitch = THREE.MathUtils.clamp(pitch+(event.clientY-drag.clientY)*.005,-.05,.75);
  drag = event;
});
canvas.addEventListener("lostpointercapture", () => { drag = null; });

function move(dt) {
  const x = Number(held("KeyD","ArrowRight"))-Number(held("KeyA","ArrowLeft"))+joystick.x;
  const z = Number(held("KeyW","ArrowUp"))-Number(held("KeyS","ArrowDown"))+joystick.y;
  const magnitude = Math.hypot(x,z);
  const moving = !evidence.open && magnitude>.13;
  const run = !activeRoom && (held("ShiftLeft","ShiftRight") || joystick.length()>.88);
  let action = "Idle";
  if (moving) {
    const step = (run ? 4.5 : activeRoom ? 1.9 : 2.4)*dt/Math.max(1,magnitude);
    const dx = (Math.cos(yaw)*x-Math.sin(yaw)*z)*step;
    const dz = (-Math.sin(yaw)*x-Math.cos(yaw)*z)*step;
    const oldX = player.position.x, oldZ = player.position.z;
    if (!blocked(oldX+dx,oldZ)) player.position.x += dx;
    if (!blocked(player.position.x,oldZ+dz)) player.position.z += dz;
    if (Math.hypot(player.position.x-oldX,player.position.z-oldZ)>.0001) {
      const angle = Math.atan2(dx,dz)-player.rotation.y;
      player.rotation.y += Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-19*dt));
      action = run ? "Run" : "Walk";
    }
  }
  player.position.y = THREE.MathUtils.damp(player.position.y,floorHeight(player.position.x,player.position.z),21,dt);
  play(action);
}

let cameraDistance = 3.5;
const look = new THREE.Vector3();
const orbit = new THREE.Vector3();
const ray = new THREE.Raycaster();
let buildings;
function updateCamera(dt) {
  look.copy(player.position).y += .99;
  orbit.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  const length = activeRoom ? 2.4 : 3.65;
  let allowed = length;
  if (activeRoom) {
    for (let position=.22; position<=length; position+=.13) {
      if (blocked(look.x+orbit.x*position,look.z+orbit.z*position,.08)) {
        allowed = Math.max(.40,position-.16);
        break;
      }
    }
  } else {
    ray.set(look,orbit);
    ray.far = length;
    const hit = ray.intersectObject(buildings,true)[0];
    if (hit) allowed = Math.max(.45,hit.distance-.20);
  }
  cameraDistance = allowed<cameraDistance ? allowed : THREE.MathUtils.damp(cameraDistance,allowed,9,dt);
  camera.position.copy(look).addScaledVector(orbit,cameraDistance);
  camera.position.y = Math.max(.42,camera.position.y);
  camera.lookAt(look);
}

const distanceTo = ({x,z}) => Math.hypot(player.position.x-x,player.position.z-z);
let action;
const outdoorPose = new THREE.Vector3();
let lastYaw, lastPitch, lastRotation;

function updateInteraction() {
  action = null;
  if (activeRoom) {
    if (distanceTo(room.exit)<.94) action={type:"exit",label:"外へ出る"};
    else {
      const clue=room.clues.find(clue=>distanceTo(clue)<1.12);
      if (clue) action={type:"clue",label:found.has(clue.id)?"読み返す":"調べる",clue};
    }
  } else if (distanceTo({x:office.standX,z:office.z})<office.reach) action={type:"enter",label:"事務所に入る"};
  interact.hidden = !action || evidence.open;
  if (action && interact.textContent!==action.label) interact.textContent=action.label;
}

interact.addEventListener("click", () => {
  if (!action || evidence.open) return;
  if (action.type==="clue") {
    const {clue}=action;
    found.add(clue.id);
    clue.marker.visible=false;
    document.querySelector("#clue-title").textContent=clue.label;
    document.querySelector("#clue-text").textContent=clue.text;
    evidence.showModal();
    keys.clear();
    releaseStick();
  } else if (action.type==="enter") {
    room ??= createInvestigationRoom(THREE,roomData);
    outdoorPose.copy(player.position);
    lastYaw=yaw;
    lastPitch=pitch;
    lastRotation=player.rotation.y;
    room.scene.add(player);
    player.position.copy(room.spawn);
    yaw=0;
    pitch=.25;
    player.rotation.y=Math.PI;
    activeRoom=true;
  } else {
    street.add(player);
    player.position.copy(outdoorPose);
    yaw=lastYaw;
    pitch=lastPitch;
    player.rotation.y=lastRotation;
    activeRoom=false;
  }
  status.textContent = activeRoom ? `事務所 · 手がかり ${found.size} / 3` : "金色の目印から事務所へ";
  canvas.dataset.location = activeRoom ? "office" : "street";
  updateInteraction();
});

const mapBase = document.createElement("canvas");
mapBase.width=map.width;
mapBase.height=map.height;
const mapCtx=mapBase.getContext("2d");
const sx = x => (x-bounds.left)*map.width/(bounds.right-bounds.left);
const sz = z => (z-bounds.top)*map.height/(bounds.bottom-bounds.top);
function buildMap() {
  mapCtx.fillStyle="#485d59";
  mapCtx.fillRect(0,0,map.width,map.height);
  mapCtx.fillStyle="#263f3a";
  for (const points of footprints) {
    mapCtx.beginPath();
    points.forEach(([x,z],i)=> i ? mapCtx.lineTo(sx(x),sz(z)) : mapCtx.moveTo(sx(x),sz(z)));
    mapCtx.closePath();
    mapCtx.fill();
  }
}
function drawMap() {
  ctx.drawImage(mapBase,0,0);
  ctx.fillStyle="#f4ca75";
  ctx.beginPath();
  ctx.arc(sx(office.standX),sz(office.z),5,0,Math.PI*2);
  ctx.fill();
  const p=activeRoom ? outdoorPose : player.position;
  ctx.fillStyle="#c6f2e1";
  ctx.beginPath();
  ctx.arc(sx(p.x),sz(p.z),4,0,Math.PI*2);
  ctx.fill();
}

async function addPedestrian(loader, { model, x, from, to, speed, phase, height }) {
  const { scene, animations } = await loader.loadAsync(`./assets/plateau-${model}.glb`);
  const body = new THREE.Group();
  body.add(scene);
  street.add(body);
  scene.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  const meshBounds = new THREE.Box3();
  scene.traverse(object => {
    if (!object.isMesh) return;
    object.geometry.computeBoundingBox();
    bounds.union(meshBounds.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld));
    object.castShadow = true;
    object.frustumCulled = false;
  });
  const scale = height/(bounds.max.y-bounds.min.y);
  scene.scale.setScalar(scale);
  scene.position.y = -bounds.min.y*scale;
  const animation = new THREE.AnimationMixer(scene);
  const walk = animation.clipAction(animations[0]);
  walk.time = phase*animations[0].duration;
  walk.play();
  pedestrians.push({ body, animation, x, from, to, speed, distance: (to-from)*phase });
  canvas.dataset.pedestrians = String(pedestrians.length);
}

function updatePedestrians(dt) {
  for (const pedestrian of pedestrians) {
    const { body, animation, x, from, to, speed } = pedestrian;
    const length = to-from;
    pedestrian.distance = (pedestrian.distance+speed*dt)%(length*2);
    const forward = pedestrian.distance < length;
    const z = from+(forward ? pedestrian.distance : 2*length-pedestrian.distance);
    body.position.set(x,.11,z);
    const turn = (forward ? 0 : Math.PI)-body.rotation.y;
    body.rotation.y += Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-12*dt));
    animation.update(dt);
  }
}

async function start() {
  const loader=new GLTFLoader();
  const [city, detective]=await Promise.all([loader.loadAsync("./assets/plateau-kannai.glb"),loader.loadAsync("./assets/detective.glb?v=7")]);
  buildings=city.scene;
  footprints=city.parser.json.extras.buildings;
  outdoorSolids=[...footprints,...streetFurniture].map(points=>{
    const x=points.map(point=>point[0]), z=points.map(point=>point[1]);
    return {points,left:Math.min(...x),right:Math.max(...x),top:Math.min(...z),bottom:Math.max(...z)};
  });
  street.add(buildings);
  buildings.traverse(object=>{
    if (!object.isMesh) return;
    object.castShadow = true;
    const finish = object.material;
    if (finish.map) {
      // Survey textures already contain shadows from the time of capture.
      finish.emissiveMap=finish.map;
      finish.emissive.setHex(0xffffff);
      finish.emissiveIntensity=.77;
    } else {
      object.receiveShadow = true;
    }
  });
  const model=detective.scene;
  model.updateMatrixWorld(true);
  const modelBounds=new THREE.Box3();
  const meshBounds=new THREE.Box3();
  model.traverse(object=>{
    if (!object.isMesh) return;
    object.geometry.computeBoundingBox();
    modelBounds.union(meshBounds.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld));
    object.castShadow=true;
    object.frustumCulled=false;
  });
  const scale=1.4/(modelBounds.max.y-modelBounds.min.y);
  model.scale.setScalar(scale);
  model.position.y=-modelBounds.min.y*scale;
  player.add(model);
  mixer=new THREE.AnimationMixer(model);
  actions=new Map(detective.animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
  play("Idle");
  buildMap();
  canvas.dataset.buildings=String(footprints.length);
  canvas.dataset.location="street";
  status.textContent="金色の目印から事務所へ";
  Promise.all([
    addPedestrian(loader, {model:"kenji",x:6.99,from:-7,to:6.9,speed:1.25,phase:.79,height:1.66}),
    addPedestrian(loader, {model:"mei",x:30.54,from:-12,to:15,speed:1.13,phase:.70,height:1.56}),
  ]).catch(error=>console.warn("通行人を読み込めませんでした",error));
  let previous=performance.now();
  let nextMap=0;
  renderer.setAnimationLoop(now=>{
    const dt=Math.min(.05,(now-previous)/1000);
    previous=now;
    move(dt);
    mixer.update(dt);
    if (!activeRoom) updatePedestrians(dt);
    officeMarker.rotation.y=now*.0015;
    updateCamera(dt);
    updateInteraction();
    if (now>=nextMap) {
      drawMap();
      nextMap=now+80;
      canvas.dataset.position=[player.position.x.toFixed(2),player.position.z.toFixed(2)].join(",");
    }
    renderer.render(activeRoom ? room.scene : street,camera);
  });
}

start().catch(error=>{
  status.textContent="街区を読み込めませんでした。ページを再読み込みしてください。";
  console.error(error);
});
