import * as THREE from "three";
import { GLTFLoader } from "https://unpkg.com/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkeleton } from "https://unpkg.com/three@0.160.0/examples/jsm/utils/SkeletonUtils.js";
import { createFootShadow } from "./detective-appearance.js?v=1";
import { createInvestigationRoom, investigationLocations } from "./interior.js?v=3";
import { createProceduralSurfaceMaps } from "./surface-maps.js?v=20260822l";
import { createRealisticStreetAssets } from "./realistic-street-assets.js?v=20261210a";
import { lengthenRunningStride } from "./plateau-running.js?v=1";
import { createActionPose, createCharacterPose, meleeMoves } from "./plateau-actions.js?v=7";
import { createGamepadInput } from "./plateau-gamepad.js?v=2";
import { setupWardrobe } from "./plateau-wardrobe.js?v=6";
import { addKannaiCrossings, addKannaiFacades, addKannaiRoadDetail, addKannaiRoofDetails, addKannaiSideStreet, addKannaiStorefronts, finishSurveyMaterials } from "./plateau-streetscape.js?v=5";

const view = document.querySelector("#street-view");
const status = document.querySelector("#status");
const interact = document.querySelector("#interact");
const evidence = document.querySelector("#evidence");
const wardrobe = document.querySelector("#wardrobe");
const modalOpen=()=>evidence.open || wardrobe.open;
// Safari also exposes pinch gestures through its native gesture events.
for (const type of ["gesturestart","gesturechange"]) {
  document.addEventListener(type,event=>{
    if (!modalOpen() && !event.target.closest?.("a") && event.cancelable) event.preventDefault();
  },{passive:false});
}
const stick = document.querySelector("#stick");
const reticle = document.querySelector("#reticle");
const crouchButton = document.querySelector("#crouch");
const proneButton = document.querySelector("#prone");
const jumpButton = document.querySelector("#jump");
const aimButton = document.querySelector("#aim");
const gamepadHelp = document.querySelector("#gamepad-help");
const fireButton = document.querySelector("#fire");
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
street.background = new THREE.Color(0xc4d5dc);
street.fog = new THREE.FogExp2(0xc4d5dc, .011);
const sky = new THREE.Mesh(new THREE.SphereGeometry(105,24,12),new THREE.ShaderMaterial({
  side:THREE.BackSide, depthWrite:false, fog:false,
  uniforms:{
    horizon:{value:street.background},
    zenith:{value:new THREE.Color(0x6c9bb8)},
    cloud:{value:new THREE.Color(0xe3e9e9)},
  },
  vertexShader:`
    varying vec3 skyDirection;
    void main() {
      skyDirection=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
  fragmentShader:`
    uniform vec3 horizon;
    uniform vec3 zenith;
    uniform vec3 cloud;
    varying vec3 skyDirection;
    float cloudSeed(vec2 cell) {
      vec3 p=fract(vec3(cell.xyx)*0.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float cloudNoise(vec2 point) {
      vec2 cell=floor(point), local=fract(point);
      local=local*local*(3.0-2.0*local);
      float bottom=mix(cloudSeed(cell),cloudSeed(cell+vec2(1.0,0.0)),local.x);
      float top=mix(cloudSeed(cell+vec2(0.0,1.0)),cloudSeed(cell+vec2(1.0,1.0)),local.x);
      return mix(bottom,top,local.y);
    }
    void main() {
      vec3 ray=normalize(skyDirection);
      float altitude=smoothstep(0.0,0.55,ray.y);
      vec3 color=mix(horizon,zenith,altitude);
      vec2 air=ray.xz*vec2(1.7,3.9)/(0.17+max(ray.y,0.0));
      float wisps=cloudNoise(air)*0.62+cloudNoise(air*2.2+2.8)*0.25+cloudNoise(air*5.1)*0.13;
      float haze=smoothstep(0.49,0.73,wisps)*smoothstep(0.04,0.24,ray.y)*0.61;
      gl_FragColor=vec4(mix(color,cloud,haze),1.0);
      #include <colorspace_fragment>
    }
  `,
}));
sky.renderOrder=-10;
sky.frustumCulled=false;
street.add(sky);
street.add(new THREE.HemisphereLight(0xe0edfc, 0x8b8379, 1.85));
const sunlight = new THREE.DirectionalLight(0xffe9cb, 2.55);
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
const pavement = material(0xb0aaa0, .88, surfaces.concrete);
const edge = material(0xa59d8d);
const paint = material(0xbab9ab, .95);
const patch = material(0x3e4143);
const metal = material(0x3d4946, .72);
const concrete = material(0xb7ae9b);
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

const bounds = { left: -32, right: 85, top: -87, bottom: 89 };
const avenueNorth=-83,avenueSouth=86;
const playerHeight = 1.78;
const office = { x: 6.16, z: 10, standX: 7.05, reach: 1.8 };
const roomData = investigationLocations.get(45);
let footprints = [];
const streetFurniture = [];
let room;
let activeRoom = false;
const found = new Set();

box("asphalt", road, (bounds.left+bounds.right)/2,-.075,(bounds.top+bounds.bottom)/2,
  bounds.right-bounds.left+22,.15,bounds.bottom-bounds.top+22);
const sidewalks = [
  [5.95, 8.00, -24, 26], [28.95, 31.1, -24, 26],
  [-32, 5.95, 21.45, 23.8], [-32, 5.95, -21.6, -19.25],
  [31.1, 61, 13.65, 16], [31.1, 61, -16, -13.55],
  [5.95,8,-86,-24], [28.5,30.4,-86,-24],
  [16.25,18.25,26,87], [29.0,30.95,26,87],
];
for (const [left, right, top, bottom] of sidewalks) {
  box("sidewalk", pavement, (left + right) / 2, .055, (top + bottom) / 2, right - left, .11, bottom - top);
}

function surfacePattern(width,height,drawPattern) {
  const image = document.createElement("canvas");
  image.width = width;
  image.height = height;
  drawPattern(image.getContext("2d"));
  const texture = new THREE.CanvasTexture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return texture;
}

const paving = surfacePattern(128,128,draw => {
  draw.fillStyle = "#74716a";
  draw.fillRect(0,0,128,128);
  for (let i=0; i<8; i++) {
    for (let j=0; j<4; j++) {
      const tone = 157+(i*19+j*13)%18;
      draw.fillStyle = `rgb(${tone+3} ${tone+1} ${tone-5})`;
      draw.fillRect(j*32+(i%2)*16-16,i*16,31,15);
      if (i%2===0 && j===0) draw.fillRect(112,i*16,16,15);
    }
  }
  for (let i=0;i<1200;i++) {
    draw.fillStyle = i%2 ? "#5c5c5229" : "#eee6d524";
    draw.fillRect((i*71+i*i*3)%128,(i*41+i*i*7)%128,1,1);
  }
});
const paverMaterial = material(0xc6c1b4,.91,{map:paving});
for (const [left,right,top,bottom] of sidewalks) {
  const tile = new THREE.PlaneGeometry(right-left,bottom-top);
  tile.rotateX(-Math.PI/2);
  const uv = tile.attributes.uv;
  for (let i=0; i<uv.count; i++) uv.setXY(i,uv.getX(i)*(right-left)/1.4,uv.getY(i)*(bottom-top)/1.4);
  const strip = new THREE.Mesh(tile,paverMaterial);
  strip.position.set((left+right)/2,.111,(top+bottom)/2);
  strip.receiveShadow = true;
  street.add(strip);
}
addKannaiRoadDetail(THREE,street,material,surfacePattern);

for (const x of [8, 28.95]) {
  for (const [from,to] of [[-24,-17.4],[-13.6,20.5],[24.5,26]]) {
    box("curb",edge,x,.046,(from+to)/2,.12,.10,to-from);
  }
}
for (const x of [9.1,27.8]) {
  for (const [start,end] of [[-24,-18],[-13,20]]) {
    box("road shoulder marking",paint,x,.008,(start+end)/2,.09,.009,end-start);
  }
}
for (let z = -20; z < 19; z += 5.6) {
  if (Math.abs(z + 15.5) < 3 || Math.abs(z - 22.5) < 3) continue;
  box("lane dash", paint, 18.5, .009, z, .12, .01, 2.65);
}
const avenueSurface=material(0x414548,.96,{...surfaces.asphalt,normalScale:new THREE.Vector2(.29,.29)});
for (const [north,south,left,right] of [[-86,-24,8,28.5],[26,87,18.25,29]]) {
  const laneSurface=new THREE.PlaneGeometry(right-left,south-north).rotateX(-Math.PI/2);
  const uv=laneSurface.getAttribute("uv");
  for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*(right-left)/200,uv.getY(i)*(south-north)/200);
  const lane=new THREE.Mesh(laneSurface,avenueSurface);
  lane.position.set((left+right)/2,.003,(north+south)/2);
  lane.receiveShadow=true;
  street.add(lane);
  for (const x of [left,right]) {
    box("Avenue curb",edge,x,.045,(north+south)/2,.13,.09,south-north);
    box("Avenue edge marking",paint,x+(x===left?.26:-.26),.009,(north+south)/2,.085,.009,south-north);
  }
  for (let z=north+3;z<south-1;z+=5.6) {
    box("Avenue lane dash",paint,(left+right)/2,.012,z,.10,.009,2.5);
  }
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
addKannaiCrossings(THREE,street,material,surfacePattern,box,obstacle);
addKannaiStorefronts(THREE,street,material,surfacePattern,box,obstacle);
addKannaiSideStreet(THREE,street,material,surfacePattern,box,obstacle,surfaces.asphalt);

const poleShape = new THREE.CylinderGeometry(.055, .08, 4.9, 10);
for (const [x, z] of [[7.83,-10],[7.83,20],[29.10,-20],[29.10,10],
  [7.83,-48],[29.32,-61],[7.83,-73],[29.32,36],[17.98,61],[29.32,80]]) {
  const pole = new THREE.Mesh(poleShape, metal);
  pole.position.set(x, 2.56, z);
  pole.castShadow = true;
  street.add(pole);
  const offset = x < 20 ? .48 : -.48;
  box("lamp arm", metal, x+offset*.55,4.97,z,1.15,.075,.075);
  box("lamp fitting", concrete, x+offset*1.55,4.94,z,.39,.13,.20);
  obstacle(x,z,.22,.22);
}
const trees = [[7.18,-19],[7.15,24.65],[30.0,-22],[30.12,20.2],[39.45,14.93],[51.30,14.94],[-15.5,22.38],[-7.85,22.40]];
trees.push([7.57,-39],[7.66,-60],[7.57,-78],[29.48,-50],[29.48,-72],[17.15,38],[17.15,58],[17.15,76],[29.91,43],[29.91,67]);
for (const [x,z] of trees) obstacle(x,z,.76,.76);

const parking = [[10.2,-8],[27.15,2]];
for (const [x,z] of parking) obstacle(x,z,2.1,4.4);
createRealisticStreetAssets({
  THREE, scene:street, groundY:.11, vehiclePlacements:[],
  vegetationPlacements:trees.map(([x,z]) => ({x,z})),
});
const officeCladding = material(0xa18e7b,.88,surfaces.concrete);
const glazing = surfacePattern(128,128,draw => {
  const gradient = draw.createLinearGradient(0,5,95,128);
  gradient.addColorStop(0,"#99b7c6");
  gradient.addColorStop(.33,"#567682");
  gradient.addColorStop(.58,"#4e6267");
  gradient.addColorStop(1,"#313d40");
  draw.fillStyle = gradient;
  draw.fillRect(0,0,128,128);
  draw.fillStyle = "#9cb3ae40";
  draw.fillRect(8,79,112,4);
  draw.fillRect(11,88,109,10);
  draw.fillStyle = "#ced9d119";
  draw.fillRect(12,18,5,102);
});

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
const windowGlass = material(0xb1b9b4,.24,{map:glazing});
box("office frontage",officeCladding,5.94,1.57,10.0,.27,2.96,4.72).castShadow=true;
box("office canopy",greenDoor,6.39,2.97,10,.95,.13,4.9).castShadow=true;
box("canopy fascia",metal,6.88,2.92,10,.075,.24,4.91);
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
const playerShadow=createFootShadow(THREE);
player.add(playerShadow);
const shadowRestHeight=playerShadow.position.y;
street.add(player);
let mixer;
let actions;
let current;
let locomotion;
const moveVelocity=new THREE.Vector2();
const moveTarget=new THREE.Vector2();
let actionPose;
let crouched=false;
let crouchWeight=0;
let prone=false;
let proneWeight=0;
let diveTime=0;
let diveHeight=0;
let diveSpeed=0;
let postureTime=0;
const diveDuration=.80;
const lowerDuration=.67;
const riseDuration=.82;
let aiming=false;
let gamepadAim=false;
let gamepadFire=false;
let gamepadSprint=false;
let aimPointer=null;
let aimKey=null;
let verticalSpeed=0;
let jumpHeight=0;
let landingTime=0;
let jumpBuffer=0;
let shotBuffer=0;
let firePointer=null;
let shots=0;
let nextShot=0;
let melee=null;
let hits=0;
const jumpSpeed=4.15;
const jumpGravity=12.6;
const shotInterval=135;
const playerRadius=.24;
const pedestrianRadius=.26;
const actorClearance=playerRadius+pedestrianRadius;
const runningReach=1.24;
const pace={ outdoorWalk:1.40, indoorWalk:1.02, outdoorRun:1.34, indoorRun:.80, aim:2.25, aimSprint:3.15, indoorAim:1.75 };
const pedestrians = [];
const traffic=[];
const knockdownLifetime=180000;
const pedestrianDirection = new THREE.Vector3();
const pedestrianPoint = new THREE.Vector3();
const playerContact = new THREE.Vector3();
const hitMeshOwner=new WeakMap();
function play(name) {
  const next = actions.get(name);
  if (next===current) return;
  const previousName=current?.getClip().name;
  const phase=previousName && previousName!=="Idle" && name!=="Idle" ? current.time/current.getClip().duration : 0;
  current?.fadeOut(.16);
  next.reset();
  next.time=phase*next.getClip().duration;
  next.fadeIn(.16).play();
  current = next;
  canvas.dataset.animation = name;
}

const keys = new Set();
const moves = ["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","ShiftLeft","ShiftRight"];
const sprintRequested=()=>!crouched && (held("ShiftLeft","ShiftRight") || joystick.length()>.88 || gamepadSprint);
const gettingUp=()=>!prone && postureTime>0;
function setCrouch(value) {
  crouched=value;
  crouchButton.setAttribute("aria-pressed",String(value));
  canvas.dataset.crouched=String(value);
}
function toggleCrouch() {
  if (!actionPose || evidence.open || jumpHeight>0 || prone || gettingUp() || melee) return;
  setCrouch(!crouched);
}
function toggleProne() {
  if (!actionPose || evidence.open || jumpHeight>0 || diveTime>0 || postureTime>0 || melee) return;
  if (!prone) {
    const running=!activeRoom && sprintRequested() && !aiming && moveVelocity.lengthSq()>4;
    const heading=running ? Math.atan2(moveVelocity.x,moveVelocity.y) : player.rotation.y;
    if (!canLieAt(player.position.x,player.position.z,heading)) return;
    player.rotation.y=heading;
    if (running) {
      diveTime=diveDuration;
      diveSpeed=THREE.MathUtils.clamp(moveVelocity.length(),3.9,5.4);
      canvas.dataset.diving="true";
    } else postureTime=lowerDuration;
    jumpBuffer=0;
    landingTime=0;
    setCrouch(false);
    setAim(false);
    gamepadSprint=false;
    moveVelocity.set(0,0);
  } else postureTime=riseDuration;
  prone=!prone;
  proneButton.disabled=true;
  proneButton.setAttribute("aria-pressed",String(prone));
  proneButton.textContent=prone ? "起きる" : "伏せる";
  for (const button of [crouchButton,jumpButton,aimButton,fireButton]) button.disabled=true;
  canvas.dataset.prone=String(prone);
}
function jump() {
  if (!actionPose || evidence.open || crouched || prone || gettingUp() || melee) return;
  if (jumpHeight===0 || verticalSpeed<0) jumpBuffer=.13;
}
function setAim(value) {
  if (value && (prone || gettingUp())) return;
  if (!value) {
    aimPointer=null;
    aimKey=null;
    gamepadAim=false;
    gamepadFire=false;
  }
  if (!actionPose || aiming===value) return;
  if (value) finishMelee();
  aiming=value;
  shotBuffer=0;
  firePointer=null;
  aimButton.setAttribute("aria-pressed",String(value));
  fireButton.textContent=value ? "発射" : "攻撃";
  reticle.hidden=!value;
  if (!value) reticle.removeAttribute("data-hit");
  canvas.dataset.aiming=String(value);
  if (value) pitch=THREE.MathUtils.clamp(pitch,-.87,.87);
  else {
    pitch=THREE.MathUtils.clamp(pitch,-.05,.75);
    if (document.pointerLockElement===canvas) document.exitPointerLock();
  }
}
function toggleAim() {
  if (!actionPose || evidence.open || prone || gettingUp()) return;
  setAim(!aiming);
  if (aiming && matchMedia("(pointer: fine)").matches) canvas.requestPointerLock?.()?.catch(()=>{});
}
function requestShot() {
  if (aiming && !evidence.open) shotBuffer=performance.now()+shotInterval;
}
function requestAttack() {
  if (!actionPose || evidence.open || aiming || jumpHeight>0 || verticalSpeed>0 || prone || gettingUp()) return;
  if (melee) {
    melee.queued=Math.min(melee.queued+1,meleeMoves.length-1-melee.index);
    return;
  }
  setCrouch(false);
  jumpBuffer=0;
  landingTime=0;
  moveVelocity.set(0,0);
  const x=Number(held("KeyD","ArrowRight"))-Number(held("KeyA","ArrowLeft"))+joystick.x+padMove.x;
  const z=Number(held("KeyW","ArrowUp"))-Number(held("KeyS","ArrowDown"))+joystick.y-padMove.y;
  if (Math.hypot(x,z)>.18) player.rotation.y=Math.atan2(x,-z)+yaw;
  melee={index:0,age:0,queued:0};
  canvas.dataset.combo="1";
  fireButton.dataset.combo="1";
}
function beginFire(event) {
  if (evidence.open || event.button!==0 || firePointer!==null) return;
  if (!aiming) {
    requestAttack();
    return;
  }
  firePointer=event.pointerId;
  requestShot();
}
function endFire(event) {
  if (event.pointerId===firePointer) firePointer=null;
}
crouchButton.addEventListener("click",toggleCrouch);
proneButton.addEventListener("pointerdown",event=>{
  if (event.button!==0) return;
  event.preventDefault();
  toggleProne();
});
proneButton.addEventListener("click",event=>{ if (event.detail===0) toggleProne(); });
jumpButton.addEventListener("pointerdown",event=>{
  if (event.button!==0) return;
  event.preventDefault();
  jump();
});
jumpButton.addEventListener("click",event=>{ if (event.detail===0) jump(); });
aimButton.addEventListener("contextmenu",event=>event.preventDefault());
aimButton.addEventListener("pointerdown",event=>{
  if (event.button!==0 || !actionPose || evidence.open || prone || gettingUp() || aimPointer!==null || aimKey!==null) return;
  event.preventDefault();
  aimButton.setPointerCapture(event.pointerId);
  aimPointer=event.pointerId;
  setAim(true);
});
function releaseAimPointer(event) {
  if (event.pointerId===aimPointer) setAim(false);
}
aimButton.addEventListener("lostpointercapture",releaseAimPointer);
window.addEventListener("pointerup",releaseAimPointer);
window.addEventListener("pointercancel",releaseAimPointer);
aimButton.addEventListener("keydown",event=>{
  if (event.code!=="Space" && event.code!=="Enter") return;
  event.preventDefault();
  if (event.repeat || !actionPose || evidence.open || prone || gettingUp() || aimPointer!==null || aimKey!==null) return;
  aimKey=event.code;
  setAim(true);
});
window.addEventListener("keyup",event=>{
  if (event.code===aimKey) setAim(false);
});
aimButton.addEventListener("blur",()=>{
  if (aimKey!==null) setAim(false);
});
fireButton.addEventListener("pointerdown",event=>{
  event.preventDefault();
  beginFire(event);
  if (firePointer===event.pointerId) fireButton.setPointerCapture(event.pointerId);
});
fireButton.addEventListener("lostpointercapture",endFire);
fireButton.addEventListener("click",event=>{ if (event.detail===0) (aiming ? requestShot : requestAttack)(); });
window.addEventListener("pointerup",endFire);
window.addEventListener("pointercancel",endFire);
window.addEventListener("mouseup",event=>{
  if (event.button===0 && !(event.buttons&1)) firePointer=null;
});
window.addEventListener("keydown", event => {
  if (modalOpen()) return;
  if (moves.includes(event.code)) { event.preventDefault(); keys.add(event.code); }
  const spaceJumps=event.code==="Space" && !event.target.closest?.("button,a");
  if (spaceJumps) event.preventDefault();
  if (event.repeat) return;
  if (event.code==="KeyE") interact.click();
  if (event.code==="KeyC") toggleCrouch();
  if (event.code==="KeyZ") toggleProne();
  if (event.code==="KeyF") (aiming ? requestShot : requestAttack)();
  if (spaceJumps) jump();
  if (event.code==="KeyQ") toggleAim();
  if (event.code==="Escape") setAim(false);
});
window.addEventListener("keyup", event => keys.delete(event.code));
const joystick = new THREE.Vector2();
const padMove=new THREE.Vector2();
const padLook=new THREE.Vector2();
const gamepad=createGamepadInput(padMove,padLook);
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
let stickPointer=null;
stick.addEventListener("pointerdown",event=>{
  if (stickPointer!==null) return;
  stickPointer=event.pointerId;
  stick.setPointerCapture(event.pointerId);
  steer(event);
});
stick.addEventListener("pointermove",event=>{ if (event.pointerId===stickPointer) steer(event); });
stick.addEventListener("lostpointercapture",event=>{
  if (event.pointerId!==stickPointer) return;
  stickPointer=null;
  releaseStick();
});
window.addEventListener("blur", () => {
  keys.clear();
  stickPointer=null;
  releaseStick();
  jumpBuffer=0;
  moveVelocity.set(0,0);
  setAim(false);
});
document.addEventListener("visibilitychange",()=>{
  if (document.hidden) setAim(false);
});
let yaw = .15;
let pitch = .19;
let drag;
canvas.addEventListener("contextmenu", event=>event.preventDefault());
canvas.addEventListener("pointerdown", event => {
  if (event.button===2) { toggleAim(); return; }
  if (event.pointerType==="mouse" && aiming) { beginFire(event); return; }
  if (drag) return;
  canvas.setPointerCapture(event.pointerId);
  drag = {pointerId:event.pointerId,x:event.clientX,y:event.clientY,distance:0};
});
canvas.addEventListener("pointermove", event => {
  if (document.pointerLockElement===canvas) {
    yaw-=event.movementX*.004;
    pitch=THREE.MathUtils.clamp(pitch+event.movementY*.004,-.87,.87);
    return;
  }
  if (aiming && event.pointerType==="mouse") {
    yaw-=event.movementX*.004;
    pitch=THREE.MathUtils.clamp(pitch+event.movementY*.004,-.87,.87);
    return;
  }
  if (!drag || drag.pointerId !== event.pointerId) return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  drag.distance+=Math.hypot(dx,dy);
  yaw -= dx*.008;
  pitch = THREE.MathUtils.clamp(pitch+dy*.005,aiming?-.87:-.05,aiming?.87:.75);
  drag.x=event.clientX;
  drag.y=event.clientY;
});
canvas.addEventListener("pointerup",event=>{
  if (!aiming && event.pointerType==="mouse" && event.button===0 && drag?.pointerId===event.pointerId && drag.distance<7) requestAttack();
});
canvas.addEventListener("lostpointercapture", () => { drag = null; });
document.addEventListener("pointerlockchange",()=>{
  if (document.pointerLockElement!==canvas && aiming) setAim(false);
});

function updateGamepad(dt) {
  const focused=!document.hidden && document.hasFocus();
  const {connected,buttons,pressed}=gamepad.read(focused);
  if (gamepadHelp.hidden===connected) gamepadHelp.hidden=!connected;
  if (modalOpen()) {
    if (pressed.crouch && wardrobe.open) wardrobe.close();
    else if ((pressed.interact || pressed.crouch) && evidence.open) evidence.close();
    padMove.set(0,0);
    gamepadSprint=false;
    return;
  }
  if (gamepadAim && !buttons.aim) setAim(false);
  if (pressed.aim && !aiming && !prone && !gettingUp()) {
    gamepadAim=true;
    setAim(true);
  }
  gamepadFire=buttons.fire;
  if (pressed.fire) (aiming ? requestShot : requestAttack)();
  if (pressed.sprint) gamepadSprint=!gamepadSprint;
  if (padMove.lengthSq()<.0225) gamepadSprint=false;
  if (pressed.jump) jump();
  if (pressed.crouch) {
    toggleCrouch();
    gamepadSprint=false;
  }
  if (pressed.prone) toggleProne();
  if (pressed.interact && !interact.hidden) interact.click();
  const sensitivity=aiming ? 1.48 : 2.65;
  yaw-=padLook.x*sensitivity*dt;
  pitch=THREE.MathUtils.clamp(pitch+padLook.y*sensitivity*.70*dt,aiming?-.87:-.05,aiming?.87:.75);
}

function canMoveTo(x,z) {
  if (blocked(x,z,playerRadius)) return false;
  if (activeRoom) return true;
  if (traffic.some(car=>carTouches(car,x,z,playerRadius))) return false;
  return pedestrians.every(({body,health})=>{
    const currentDistance=Math.hypot(player.position.x-body.position.x,player.position.z-body.position.z);
    const nextDistance=Math.hypot(x-body.position.x,z-body.position.z);
    return nextDistance>=(health===0 ? .37 : actorClearance) || nextDistance>currentDistance+.00001;
  });
}

// Cover the shoulders, torso and legs with overlapping horizontal collision checks.
const proneOffsets=[-.58,-.20,.18,.56,.94];
function canLieAt(x,z,heading) {
  const forwardX=Math.sin(heading),forwardZ=Math.cos(heading);
  return proneOffsets.every(offset=>canMoveTo(x+forwardX*offset,z+forwardZ*offset));
}

function finishMelee() {
  if (!melee) return;
  melee=null;
  canvas.dataset.combo="0";
  delete fireButton.dataset.combo;
}

function resolveMelee(move) {
  if (activeRoom) return;
  const {x,z}=player.position;
  const forwardX=Math.sin(player.rotation.y),forwardZ=Math.cos(player.rotation.y);
  let target,closest=Infinity;
  for (const pedestrian of pedestrians) {
    if (!pedestrian.health) continue;
    const dx=pedestrian.body.position.x-x,dz=pedestrian.body.position.z-z;
    const distance=Math.hypot(dx,dz);
    if (distance<.001 || distance>move.range || distance>=closest || dx*forwardX+dz*forwardZ<distance*.64) continue;
    const probes=Math.ceil(distance/.14);
    if (Array.from({length:probes},(_,i)=>(i+1)/(probes+1))
      .some(t=>blocked(x+dx*t,z+dz*t,.075))) continue;
    target=pedestrian;
    closest=distance;
  }
  if (target) damagePedestrian(target,move.damage,move.kind,
    (target.body.position.x-x)/closest,(target.body.position.z-z)/closest);
}

function moveMelee(dt) {
  const move=meleeMoves[melee.index];
  const next=Math.min(move.duration,melee.age+dt);
  const advance=age=>THREE.MathUtils.smoothstep(age,0,move.impact+.035);
  const step=move.travel*(advance(next)-advance(melee.age));
  if (step>0) {
    const x=player.position.x+Math.sin(player.rotation.y)*step;
    const z=player.position.z+Math.cos(player.rotation.y)*step;
    if (canMoveTo(x,z)) { player.position.x=x; player.position.z=z; }
  }
  if (melee.age<move.impact && next>=move.impact) resolveMelee(move);
  melee.age=next;
  if (next>=move.duration) {
    if (melee.queued>0) {
      melee={index:melee.index+1,age:0,queued:melee.queued-1};
      canvas.dataset.combo=String(melee.index+1);
      fireButton.dataset.combo=canvas.dataset.combo;
    } else finishMelee();
  }
  player.position.y=THREE.MathUtils.damp(player.position.y,floorHeight(player.position.x,player.position.z),21,dt);
  play("Idle");
  current.setEffectiveTimeScale(1);
}

function moveProne(dt) {
  const ground=player.position.y-diveHeight;
  const diving=diveTime>0;
  const changingPosture=postureTime>0;
  const progress=diving ? 1-diveTime/diveDuration : 1;
  if (diving) {
    diveTime=Math.max(0,diveTime-dt);
    const next=1-diveTime/diveDuration;
    const push=THREE.MathUtils.smoothstep(progress,.06,.28);
    const brake=1-THREE.MathUtils.smoothstep(progress,.47,.84);
    const distance=diveSpeed*(.65+.39*push)*brake*dt;
    const heading=player.rotation.y;
    const x=player.position.x+Math.sin(heading)*distance;
    const z=player.position.z+Math.cos(heading)*distance;
    if (diveSpeed>0 && canLieAt(x,z,heading)) {
      player.position.x=x;
      player.position.z=z;
    } else diveSpeed=0;
    const flight=THREE.MathUtils.clamp((next-.17)/.55,0,1);
    diveHeight=.21*4*flight*(1-flight);
    if (diveTime===0) {
      canvas.dataset.diving="false";
    }
  }
  postureTime=Math.max(0,postureTime-dt);
  if ((diving || changingPosture) && diveTime===0 && postureTime===0) {
    proneButton.disabled=false;
    for (const button of [crouchButton,jumpButton,aimButton,fireButton]) button.disabled=prone;
  }
  player.position.y=THREE.MathUtils.damp(ground,floorHeight(player.position.x,player.position.z),21,dt)+diveHeight;
  playerShadow.position.y=shadowRestHeight-diveHeight;
  if (progress>=.25) play("Idle");
  current.setEffectiveTimeScale(progress<.25 ? .65 : 1);
}

function move(dt) {
  if (melee) {
    moveMelee(dt);
    return;
  }
  if (prone || gettingUp()) {
    moveProne(dt);
    return;
  }
  const x = Number(held("KeyD","ArrowRight"))-Number(held("KeyA","ArrowLeft"))+joystick.x+padMove.x;
  const z = Number(held("KeyW","ArrowUp"))-Number(held("KeyS","ArrowDown"))+joystick.y-padMove.y;
  const magnitude = Math.hypot(x,z);
  const moving=!evidence.open && magnitude>.13;
  const sprint=sprintRequested();
  const airborne=jumpHeight>0;
  const running=sprint && !aiming;
  const gait=locomotion[running ? "Run" : "Walk"];
  const runPace=activeRoom ? pace.indoorRun : pace.outdoorRun;
  const walkPace=activeRoom ? pace.indoorWalk : pace.outdoorWalk;
  let speed=gait.speed*(running ? runPace : walkPace);
  if (aiming) speed=activeRoom ? pace.indoorAim : sprint ? pace.aimSprint : pace.aim;
  if (crouched) speed*=.53;
  moveTarget.set(0,0);
  if (moving) {
    const rate=speed/Math.max(1,magnitude);
    moveTarget.set(Math.cos(yaw)*x-Math.sin(yaw)*z,-Math.sin(yaw)*x-Math.cos(yaw)*z).multiplyScalar(rate);
    if (airborne) moveTarget.setLength(Math.max(moveVelocity.length(),moveTarget.length()));
  }
  if (!airborne || moving) {
    const response=airborne ? 3.4 : moving ? 20 : 27;
    moveVelocity.lerp(moveTarget,1-Math.exp(-response*dt));
    if (!moving && moveVelocity.lengthSq()<.0025) moveVelocity.set(0,0);
  }
  if (evidence.open) moveVelocity.set(0,0);
  const oldX=player.position.x,oldZ=player.position.z;
  if (canMoveTo(oldX+moveVelocity.x*dt,oldZ)) player.position.x+=moveVelocity.x*dt;
  else moveVelocity.x=0;
  if (canMoveTo(player.position.x,oldZ+moveVelocity.y*dt)) player.position.z+=moveVelocity.y*dt;
  else moveVelocity.y=0;
  const dx=player.position.x-oldX,dz=player.position.z-oldZ;
  const distance=Math.hypot(dx,dz);
  let action = "Idle";
  let cadence=1;
  if (distance>.0001) {
    const angle=Math.atan2(dx,dz)-player.rotation.y;
    if (!aiming) player.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-24*dt));
    action=running ? "Run" : "Walk";
    if (airborne && current.getClip().name!=="Idle") action=current.getClip().name;
    const clipSpeed=locomotion[action].speed;
    const backward=aiming && dx*Math.sin(yaw)+dz*Math.cos(yaw)>distance*.5;
    cadence=(backward?-1:1)*distance/(dt*clipSpeed)*(airborne?.20:1);
  }
  if (aiming) player.rotation.y=yaw+Math.PI;
  if (jumpBuffer>0 && !airborne && !crouched && !evidence.open) {
    verticalSpeed=jumpSpeed+(!activeRoom && running ? .25 : 0);
    jumpBuffer=0;
  }
  jumpBuffer=Math.max(0,jumpBuffer-dt);
  const priorJump=jumpHeight;
  if (jumpHeight>0 || verticalSpeed>0) {
    jumpHeight=Math.max(0,jumpHeight+(verticalSpeed-.5*jumpGravity*dt)*dt);
    verticalSpeed-=jumpGravity*dt;
    if (jumpHeight===0) verticalSpeed=0;
  }
  if (Boolean(priorJump)!==Boolean(jumpHeight)) canvas.dataset.airborne=String(jumpHeight>0);
  landingTime=priorJump>0 && jumpHeight===0 ? .23 : Math.max(0,landingTime-dt);
  const ground=THREE.MathUtils.damp(player.position.y-priorJump,floorHeight(player.position.x,player.position.z),21,dt);
  player.position.y=ground+jumpHeight;
  playerShadow.position.y=shadowRestHeight-jumpHeight;
  play(action);
  current.setEffectiveTimeScale(cadence);
}

let cameraDistance = 3.5;
let aimBlend=0;
let cameraShoulder=0;
const look = new THREE.Vector3();
const orbit = new THREE.Vector3();
const ray = new THREE.Raycaster();
let buildings;
function updateCamera(dt) {
  aimBlend=THREE.MathUtils.damp(aimBlend,Number(aiming),23,dt);
  look.copy(player.position).y+=playerHeight*(.68+.10*aimBlend)-.34*crouchWeight-.67*proneWeight;
  orbit.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  const length=activeRoom ? THREE.MathUtils.lerp(2.5,1.76,aimBlend) : THREE.MathUtils.lerp(3.85,2.18,aimBlend);
  camera.fov=52-9*aimBlend;
  camera.updateProjectionMatrix();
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
  cameraDistance = allowed<length && allowed<cameraDistance ? allowed : THREE.MathUtils.damp(cameraDistance,allowed,11,dt);
  camera.position.copy(look).addScaledVector(orbit,cameraDistance);
  const shoulder=.85*aimBlend*Math.min(1,cameraDistance/length);
  const lateralX=Math.cos(yaw), lateralZ=-Math.sin(yaw);
  let safeShoulder=shoulder;
  for (let shift=.09;shift<=shoulder+.09;shift+=.09) {
    const probe=Math.min(shift,shoulder);
    if (probe>0 && blocked(camera.position.x+lateralX*probe,camera.position.z+lateralZ*probe,.08)) {
      safeShoulder=Math.max(0,shift-.09);
      break;
    }
  }
  cameraShoulder=Math.min(safeShoulder,THREE.MathUtils.damp(cameraShoulder,safeShoulder,20,dt));
  const shoulderX=lateralX*cameraShoulder,shoulderZ=lateralZ*cameraShoulder;
  camera.position.x+=shoulderX;
  camera.position.z+=shoulderZ;
  look.x+=shoulderX;
  look.z+=shoulderZ;
  camera.position.y = Math.max(.42,camera.position.y);
  camera.lookAt(look);
}

const aimRay=new THREE.Raycaster();
const center=new THREE.Vector2(0,0);
function updateShot(now) {
  if (now>=nextShot) reticle.removeAttribute("data-hit");
  if (!aiming || evidence.open || now<nextShot || (!gamepadFire && firePointer===null && now>=shotBuffer)) return;
  shotBuffer=0;
  nextShot=now+shotInterval;
  camera.updateMatrixWorld();
  aimRay.far=55;
  aimRay.setFromCamera(center,camera);
  const scene=activeRoom ? room.scene : street;
  const targets=scene.children.filter(object=>object!==player && object!==sky && object.visible && !object.isLight);
  const hit=aimRay.intersectObjects(targets,true).find(item=>item.object.isMesh && item.object.visible && !item.object.userData.shotEffect);
  const point=hit?.point ?? aimRay.ray.at(aimRay.far,new THREE.Vector3());
  const pedestrian=hitMeshOwner.get(hit?.object);
  if (pedestrian) damagePedestrian(pedestrian,34,"flinch",aimRay.ray.direction.x,aimRay.ray.direction.z);
  actionPose.fire(scene,point,Boolean(hit));
  reticle.toggleAttribute("data-hit",Boolean(hit));
  canvas.dataset.shots=String(++shots);
}

const distanceTo = ({x,z}) => Math.hypot(player.position.x-x,player.position.z-z);
let action;
const outdoorPose = new THREE.Vector3();
let lastYaw, lastPitch, lastRotation;

function updateInteraction() {
  action = null;
  if (prone || gettingUp() || melee) {
    interact.hidden=true;
    return;
  }
  if (activeRoom) {
    if (distanceTo(room.exit)<.94) action={type:"exit",label:"外へ出る"};
    else {
      const clue=room.clues.find(clue=>distanceTo(clue)<1.12);
      if (clue) action={type:"clue",label:found.has(clue.id)?"読み返す":"調べる",clue};
    }
  } else if (distanceTo({x:office.standX,z:office.z})<office.reach) action={type:"enter",label:"事務所に入る"};
  interact.hidden = !action || modalOpen();
  if (action && interact.textContent!==action.label) interact.textContent=action.label;
}

interact.addEventListener("click", () => {
  if (!action || evidence.open) return;
  setAim(false);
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
    room ??= createInvestigationRoom(THREE,roomData,{recessedOpenings:true});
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
  jumpBuffer=0;
  jumpHeight=0;
  verticalSpeed=0;
  landingTime=0;
  moveVelocity.set(0,0);
  player.position.y=floorHeight(player.position.x,player.position.z);
  canvas.dataset.airborne="false";
  status.textContent = activeRoom ? `事務所 · 手がかり ${found.size} / 3` : "金色の目印から事務所へ";
  canvas.dataset.location = activeRoom ? "office" : "street";
  updateInteraction();
});

const mapBase = document.createElement("canvas");
mapBase.width=map.width;
mapBase.height=map.height;
const mapCtx=mapBase.getContext("2d");
const mapScale=Math.min(map.width/(bounds.right-bounds.left),map.height/(bounds.bottom-bounds.top));
const mapLeft=(map.width-(bounds.right-bounds.left)*mapScale)/2;
const mapTop=(map.height-(bounds.bottom-bounds.top)*mapScale)/2;
const sx=x=>mapLeft+(x-bounds.left)*mapScale;
const sz=z=>mapTop+(z-bounds.top)*mapScale;
function buildMap() {
  mapCtx.fillStyle="#223b38";
  mapCtx.fillRect(0,0,map.width,map.height);
  mapCtx.fillStyle="#485d59";
  mapCtx.fillRect(sx(bounds.left),sz(bounds.top),sx(bounds.right)-sx(bounds.left),sz(bounds.bottom)-sz(bounds.top));
  mapCtx.fillStyle="#647874";
  for (const [left,right,top,bottom] of sidewalks) {
    mapCtx.fillRect(sx(left),sz(top),sx(right)-sx(left),sz(bottom)-sz(top));
  }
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
  ctx.fillStyle="#a8bbbd";
  for (const {body:{position}} of traffic) ctx.fillRect(sx(position.x)-1,sz(position.z)-1,2,2);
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

function addTraffic() {
  const route=new THREE.CurvePath();
  const point=(x,z)=>new THREE.Vector3(x,0,z);
  const north=avenueNorth+3,south=avenueSouth-3;
  const nw=14.7,ne=23.8,sw=20.8,se=26.1;
  route.add(new THREE.LineCurve3(point(sw,south),point(sw,27)));
  route.add(new THREE.CubicBezierCurve3(point(sw,27),point(sw,22),point(nw,21),point(nw,15)));
  route.add(new THREE.LineCurve3(point(nw,15),point(nw,north)));
  route.add(new THREE.CubicBezierCurve3(point(nw,north),point(nw,north-4.5),point(ne,north-4.5),point(ne,north)));
  route.add(new THREE.LineCurve3(point(ne,north),point(ne,15)));
  route.add(new THREE.CubicBezierCurve3(point(ne,15),point(ne,21),point(se,24),point(se,29)));
  route.add(new THREE.LineCurve3(point(se,29),point(se,south)));
  route.add(new THREE.CubicBezierCurve3(point(se,south),point(se,south+3.4),point(sw,south+3.4),point(sw,south)));
  const length=route.getLength();
  const brakeGeometry=new THREE.BoxGeometry(.26,.085,.075);
  const brakeDim=new THREE.MeshStandardMaterial({color:0x711c25,roughness:.47});
  const brakeLit=new THREE.MeshStandardMaterial({color:0xd02f31,emissive:0xea2722,emissiveIntensity:1.4,roughness:.43});
  const vehiclePlacements=parking.map(([x,z],i)=>({x,z,rotation:i===0 ? Math.PI : 0}));
  for (const [offset,cruise] of [[.19,6.0],[.42,5.35],[.66,5.8],[.9,6.1]]) {
    vehiclePlacements.push({x:0,z:0,onReady(body,spec){
      const car={body,route,length,distance:length*offset,speed:0,cruise,
        halfWidth:spec.width*.5,halfLength:spec.length*.5,heading:0,braking:false,brakeLights:[]};
      for (const side of [-1,1]) {
        const lamp=new THREE.Mesh(brakeGeometry,brakeDim);
        lamp.position.set(side*spec.width*.36,.63,-car.halfLength+.09);
        body.add(lamp);
        car.brakeLights.push(lamp);
      }
      car.brakeMaterials={dim:brakeDim,lit:brakeLit};
      const shadow=createFootShadow(THREE);
      shadow.scale.set(3.3,spec.length/.68+1.1,1);
      body.add(shadow);
      traffic.push(car);
      placeCar(car);
      street.add(body);
      canvas.dataset.traffic=String(traffic.length);
    }});
  }
  createRealisticStreetAssets({THREE,scene:street,groundY:0,vehiclePlacements,vegetationPlacements:[]});
}

const trafficPosition=new THREE.Vector3();
const trafficForward=new THREE.Vector3();
function carHeading(route,fraction) {
  route.getTangent(fraction,trafficForward);
  return Math.atan2(trafficForward.x,trafficForward.z);
}
function placeCar(car) {
  const fraction=car.distance/car.length;
  car.route.getPoint(fraction,car.body.position);
  car.heading=carHeading(car.route,fraction);
  car.body.rotation.y=car.heading;
}

function circleTouchesCar(x,z,radius,cx,cz,heading,halfWidth,halfLength) {
  const dx=x-cx,dz=z-cz,sin=Math.sin(heading),cos=Math.cos(heading);
  const side=Math.max(0,Math.abs(dx*cos-dz*sin)-halfWidth);
  const along=Math.max(0,Math.abs(dx*sin+dz*cos)-halfLength);
  return side*side+along*along<radius*radius;
}

function carTouches(car,x,z,radius) {
  const {position}=car.body;
  return circleTouchesCar(x,z,radius,position.x,position.z,car.heading,car.halfWidth,car.halfLength);
}

function updateTraffic(dt) {
  const people=pedestrians.map(({body,health})=>({x:body.position.x,z:body.position.z,radius:health ? .46 : .84}));
  if (!activeRoom) {
    people.push({x:player.position.x,z:player.position.z,radius:.49});
    if (prone || gettingUp()) for (const offset of [-.48,.75]) {
      people.push({x:player.position.x+offset*Math.sin(player.rotation.y),
        z:player.position.z+offset*Math.cos(player.rotation.y),radius:.41});
    }
  }
  for (const car of traffic) {
    const {body,route,length,distance,cruise,halfWidth,halfLength}=car;
    const turnDistance=Math.min(Math.abs(avenueNorth+3-body.position.z),Math.abs(avenueSouth-3-body.position.z));
    const endLimit=THREE.MathUtils.lerp(2.15,cruise,THREE.MathUtils.smoothstep(turnDistance,1,10));
    const bendLimit=THREE.MathUtils.lerp(4.0,cruise,THREE.MathUtils.smoothstep(Math.abs(body.position.z-22),6,16));
    const cruiseLimit=Math.min(endLimit,bendLimit);
    let clearance=Infinity;
    const sight=Math.max(8,car.speed*car.speed/6+3);
    for (let ahead=0;ahead<=sight;ahead+=.47) {
      const fraction=((distance+ahead)%length)/length;
      route.getPoint(fraction,trafficPosition);
      const heading=carHeading(route,fraction);
      const {x,z}=trafficPosition;
      const blockedAhead=people.some(p=>circleTouchesCar(p.x,p.z,p.radius,x,z,heading,halfWidth,halfLength)) ||
        traffic.some(other=>other!==car && circleTouchesCar(other.body.position.x,other.body.position.z,
          Math.hypot(other.halfWidth,other.halfLength),x,z,heading,halfWidth,halfLength));
      if (blockedAhead) { clearance=Math.max(0,ahead-1.04); break; }
    }
    const goal=Math.min(cruiseLimit,Math.sqrt(clearance*6.4));
    const braking=goal<car.speed-.15 || goal===0;
    if (braking!==car.braking) {
      car.braking=braking;
      for (const lamp of car.brakeLights) lamp.material=braking ? car.brakeMaterials.lit : car.brakeMaterials.dim;
    }
    car.speed+=THREE.MathUtils.clamp(goal-car.speed,-7.5*dt,1.8*dt);
    const advance=Math.min(clearance,car.speed*dt);
    if (advance<=0) { car.speed=0; continue; }
    car.distance=(distance+advance)%length;
    placeCar(car);
  }
}

function pedestrianRoute(start,end,radius) {
  const route = new THREE.CurvePath();
  const a=new THREE.Vector3(start[0],.11,start[1]);
  const b=new THREE.Vector3(end[0],.11,end[1]);
  const heading=b.clone().sub(a).normalize();
  const side=new THREE.Vector3(heading.z,0,-heading.x).multiplyScalar(radius);
  const aLeft=a.clone().sub(side), aRight=a.clone().add(side);
  const bLeft=b.clone().sub(side), bRight=b.clone().add(side);
  const turn=(from,to,direction)=>{
    const reach=heading.clone().multiplyScalar(direction*4*radius/3);
    route.add(new THREE.CubicBezierCurve3(from,from.clone().add(reach),to.clone().add(reach),to));
  };
  route.add(new THREE.LineCurve3(aLeft,bLeft));
  turn(bLeft,bRight,1);
  route.add(new THREE.LineCurve3(bRight,aRight));
  turn(aRight,aLeft,-1);
  return route;
}

function fitWalkingModel(scene,height) {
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
  return scale;
}

function extractStride(clip) {
  const hips = clip.tracks.find(track => track.name.endsWith("Hips.position"));
  if (!hips) throw new Error(`The ${clip.name} clip has no hips translation.`);
  const values = hips.values;
  const last = values.length-3;
  const dx = values[last]-values[0];
  const dz = values[last+2]-values[2];
  const stride = Math.hypot(dx,dz);
  if (!(stride>.1)) throw new Error(`The ${clip.name} clip has no usable stride.`);
  const startX = values[0], startZ = values[2];
  for (let index=0; index<hips.times.length; index++) {
    const phase = hips.times[index]/clip.duration;
    values[index*3] -= startX+dx*phase;
    values[index*3+2] -= startZ+dz*phase;
  }
  return { stride, heading:Math.atan2(dx,dz) };
}

function addPedestrian(source,{model,start,end,radius,phase,height,tint,crossing=false}) {
  const scene=cloneSkeleton(source.scene);
  const ownedMaterials=[];
  if (tint) scene.traverse(mesh=>{
    if (!mesh.isMesh || !mesh.name.startsWith("Outfit_original")) return;
    mesh.material=mesh.material.clone();
    mesh.material.color.setHex(tint);
    ownedMaterials.push(mesh.material);
  });
  const route = pedestrianRoute(start,end,radius);
  const length = route.getLength();
  for (let distance=0; distance<length; distance+=.15) {
    const p = route.getPoint(distance/length);
    if (blocked(p.x,p.z,pedestrianRadius) || (!crossing && floorHeight(p.x,p.z)!==.11)) {
      throw new Error(`Pedestrian route for ${model} leaves the clear sidewalk at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}.`);
    }
  }
  const clip = THREE.AnimationClip.findByName(source.animations,"Walk")?.clone();
  if (!clip) throw new Error(`No pedestrian walk clip for ${model}.`);
  const {stride,heading} = extractStride(clip);
  const body = new THREE.Group();
  body.name = model;
  body.add(scene);
  street.add(body);
  const shadow=createFootShadow(THREE);
  body.add(shadow);
  const scale = fitWalkingModel(scene,height);
  scene.rotation.y = -heading;
  const animation = new THREE.AnimationMixer(scene);
  const walk = animation.clipAction(clip);
  walk.time = phase*clip.duration;
  walk.play();
  const straight=route.curves[0].getLength();
  const distance=straight*phase;
  route.getPoint(distance/length,body.position);
  body.position.y=floorHeight(body.position.x,body.position.z);
  const pedestrian={
    body, animation, walk, route, length, shadow, ownedMaterials, pace:stride*scale/clip.duration,
    distance,straight,clearance:1,health:100,received:0,reaction:null,removeAt:Infinity,
    pose:createCharacterPose(scene,body), displacement:new THREE.Vector3(),
  };
  scene.traverse(mesh=>{ if (mesh.isSkinnedMesh) hitMeshOwner.set(mesh,pedestrian); });
  pedestrians.push(pedestrian);
  canvas.dataset.pedestrians = String(pedestrians.length);
}

function damagePedestrian(pedestrian,amount,kind,dx,dz) {
  if (!pedestrian.health) return;
  const {body}=pedestrian;
  const length=Math.hypot(dx,dz);
  if (length>.001) { dx/=length; dz/=length; }
  const forwardX=Math.sin(body.rotation.y),forwardZ=Math.cos(body.rotation.y);
  const front=dx*forwardX+dz*forwardZ;
  const lateral=dx*forwardZ-dz*forwardX;
  pedestrian.health=Math.max(0,pedestrian.health-amount);
  pedestrian.received++;
  const down=pedestrian.health===0;
  if (down) {
    pedestrian.removeAt=performance.now()+knockdownLifetime;
    kind=Math.abs(lateral)>.71 ? "side" : front>.48 ? "front" : front<-.53 ? "back" : "knees";
    if (kind==="front" && pedestrian.received%2===1) kind="knees";
    if (blocked(body.position.x+dx*.62,body.position.z+dz*.62,.21)) kind="knees";
  }
  pedestrian.reaction={
    age:0,kind,front,side:Math.abs(lateral)>.12 ? Math.sign(lateral) : pedestrian.received%2 ? 1 : -1,
    down,dx,dz,speed:down ? 2.15 : kind==="glance" ? .51 : .79,
  };
  canvas.dataset.hits=String(++hits);
}

function removeExpiredPedestrians(now) {
  for (let i=pedestrians.length-1;i>=0;i--) {
    const pedestrian=pedestrians[i];
    if (now<pedestrian.removeAt) continue;
    pedestrian.pose.restore();
    pedestrian.animation.stopAllAction();
    pedestrian.animation.uncacheRoot(pedestrian.animation.getRoot());
    pedestrian.body.removeFromParent();
    pedestrian.shadow.geometry.dispose();
    pedestrian.shadow.material.dispose();
    pedestrian.ownedMaterials.forEach(material=>material.dispose());
    pedestrians.splice(i,1);
    canvas.dataset.pedestrians=String(pedestrians.length);
  }
}

function pedestrianSpace(pedestrian,x,z) {
  if (blocked(x,z,pedestrianRadius)) return false;
  if (traffic.some(car=>carTouches(car,x,z,pedestrianRadius))) return false;
  const current=pedestrian.body.position;
  const clears=(other,radius)=>{
    const distance=Math.hypot(x-other.x,z-other.z);
    return distance>=radius || distance>Math.hypot(current.x-other.x,current.z-other.z)+.00001;
  };
  return clears(player.position,actorClearance) && pedestrians.every(other=>
    other===pedestrian || clears(other.body.position,pedestrianRadius*2));
}

function movePedestrianReaction(pedestrian,dt) {
  const {body,reaction,displacement,walk,animation}=pedestrian;
  reaction.age+=dt;
  const speed=reaction.speed*Math.max(0,1-reaction.age/(reaction.down?.60:.26));
  const dx=reaction.dx*dt*speed,dz=reaction.dz*dt*speed;
  const x=body.position.x+dx,z=body.position.z+dz;
  if (speed>0 && pedestrianSpace(pedestrian,x,z)) {
    displacement.x+=dx;
    displacement.z+=dz;
    body.position.set(x,floorHeight(x,z),z);
  }
  if (!reaction.down && reaction.age>.52) pedestrian.reaction=null;
  walk.setEffectiveTimeScale(0);
  animation.update(dt);
}

function updatePedestrians(dt) {
  for (const pedestrian of pedestrians) {
    if (pedestrian.reaction) {
      movePedestrianReaction(pedestrian,dt);
      continue;
    }
    const { body, animation, walk, route, length, pace, straight } = pedestrian;
    const segment = pedestrian.distance%(length/2);
    const easing = THREE.MathUtils.smoothstep(segment,straight-.65,straight)
      + 1-THREE.MathUtils.smoothstep(segment,0,.65);
    const naturalMotion=1-.37*Math.min(1,easing);
    const distance=pedestrian.distance;
    const next=(distance+pace*naturalMotion*dt)%length;
    route.getPoint(next/length,pedestrianPoint).add(pedestrian.displacement);
    const separation=(other,radius)=>{
      const current=Math.hypot(body.position.x-other.x,body.position.z-other.z);
      const next=Math.hypot(pedestrianPoint.x-other.x,pedestrianPoint.z-other.z);
      return next>=current ? 1 : THREE.MathUtils.smoothstep(next,radius,radius+.36);
    };
    playerContact.copy(player.position);
    if (prone || gettingUp()) {
      const forwardX=Math.sin(player.rotation.y),forwardZ=Math.cos(player.rotation.y);
      const offset=(body.position.x-player.position.x)*forwardX+(body.position.z-player.position.z)*forwardZ;
      const along=THREE.MathUtils.clamp(offset,proneOffsets[0],proneOffsets.at(-1));
      playerContact.x+=forwardX*along;
      playerContact.z+=forwardZ*along;
    }
    const clearance=Math.min(separation(playerContact,actorClearance),...pedestrians.filter(other=>other!==pedestrian)
      .map(other=>separation(other.body.position,pedestrianRadius*2)));
    const clearOfCars=traffic.every(car=>!carTouches(car,pedestrianPoint.x,pedestrianPoint.z,pedestrianRadius+.08));
    const safeClearance=clearOfCars ? clearance : 0;
    pedestrian.clearance=Math.min(safeClearance,THREE.MathUtils.damp(pedestrian.clearance,safeClearance,12,dt));
    const motion=naturalMotion*pedestrian.clearance;
    pedestrian.distance = (pedestrian.distance+pace*motion*dt)%length;
    const fraction = pedestrian.distance/length;
    route.getPoint(fraction,pedestrianPoint);
    const spacing=Math.exp(-4*dt);
    const x=pedestrianPoint.x+pedestrian.displacement.x*spacing;
    const z=pedestrianPoint.z+pedestrian.displacement.z*spacing;
    const returning=pedestrian.displacement.lengthSq()>.000001;
    if (!returning || pedestrianSpace(pedestrian,x,z)) {
      pedestrian.displacement.multiplyScalar(spacing);
      body.position.set(x,floorHeight(x,z),z);
    } else if (pedestrianSpace(pedestrian,pedestrianPoint.x+pedestrian.displacement.x,pedestrianPoint.z+pedestrian.displacement.z)) {
      body.position.set(pedestrianPoint.x+pedestrian.displacement.x,body.position.y,pedestrianPoint.z+pedestrian.displacement.z);
    } else {
      pedestrian.distance=distance;
      walk.setEffectiveTimeScale(0);
      continue;
    }
    route.getTangent(fraction,pedestrianDirection);
    body.rotation.y = Math.atan2(pedestrianDirection.x,pedestrianDirection.z);
    walk.setEffectiveTimeScale(motion);
    animation.update(dt);
  }
}

async function start() {
  const loader=new GLTFLoader();
  const [city, detective]=await Promise.all([loader.loadAsync("./assets/plateau-kannai.glb?v=2"),loader.loadAsync("./assets/plateau-protagonist.glb")]);
  buildings=city.scene;
  footprints=city.parser.json.extras.buildings;
  outdoorSolids=[...footprints,...streetFurniture].map(points=>{
    const x=points.map(point=>point[0]), z=points.map(point=>point[1]);
    return {points,left:Math.min(...x),right:Math.max(...x),top:Math.min(...z),bottom:Math.max(...z)};
  });
  street.add(buildings);
  buildings.updateMatrixWorld(true);
  canvas.dataset.refinedFacades = String(addKannaiFacades(THREE,street,buildings,footprints,material,surfacePattern,insideFootprint));
  const roofAudit=addKannaiRoofDetails(THREE,street,buildings,footprints);
  canvas.dataset.roofs=String(roofAudit.inspected);
  canvas.dataset.rooftopFixtures=String(roofAudit.fixtures);
  finishSurveyMaterials(THREE,buildings,footprints,surfacePattern,insideFootprint);
  const model=detective.scene;
  const modelScale=fitWalkingModel(model,playerHeight);
  locomotion=Object.fromEntries(["Walk","Run"].map(name=>{
    const clip=THREE.AnimationClip.findByName(detective.animations,name);
    const {stride,heading}=extractStride(clip);
    if (name==="Run") lengthenRunningStride(model,clip,heading,runningReach);
    return [name,{speed:stride*modelScale/clip.duration*(name==="Run" ? runningReach : 1),heading}];
  }));
  model.rotation.y=-locomotion.Walk.heading;
  player.add(model);
  canvas.dataset.playerHeight=String(playerHeight);
  mixer=new THREE.AnimationMixer(model);
  actions=new Map(detective.animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
  actionPose=createActionPose(model,player,material);
  setupWardrobe(model,wardrobe,()=>{
    if (evidence.open) return false;
    keys.clear();
    stickPointer=null;
    releaseStick();
    padMove.set(0,0);
    gamepadSprint=false;
    jumpBuffer=0;
    moveVelocity.set(0,0);
    finishMelee();
    setAim(false);
    return true;
  });
  canvas.dataset.crouched="false";
  canvas.dataset.prone="false";
  canvas.dataset.diving="false";
  canvas.dataset.airborne="false";
  canvas.dataset.aiming="false";
  canvas.dataset.shots="0";
  canvas.dataset.combo="0";
  canvas.dataset.hits="0";
  play("Idle");
  addTraffic();
  buildMap();
  canvas.dataset.buildings=String(footprints.length);
  canvas.dataset.location="street";
  status.textContent="金色の目印から事務所へ";
  const routes=[
    {model:"kenji",start:[7,-7],end:[7,7.1],radius:.42,phase:.86,height:1.70},
    {model:"mei",start:[30.03,-12],end:[30.03,15],radius:.36,phase:.80,height:1.58},
    {model:"mia",start:[6.98,12.65],end:[6.98,18.9],radius:.34,phase:.54,height:1.66},
    {model:"kenji",start:[-28,22.93],end:[-17.1,22.93],radius:.31,phase:.30,height:1.75,tint:0x918981},
    {model:"mei",start:[-14.2,23],end:[-9.35,23],radius:.29,phase:.72,height:1.62,tint:0x79a6a8},
    {model:"mia",start:[32.45,14.60],end:[34.65,14.60],radius:.30,phase:.60,height:1.63,tint:0x9aa8b7},
    {model:"kenji",start:[40.8,14.48],end:[47.1,14.48],radius:.30,phase:.30,height:1.73,tint:0x758592},
    {model:"mia",start:[37,-13.95],end:[47.2,-13.95],radius:.27,phase:.55,height:1.57,tint:0xb5a47c},
    {model:"kenji",start:[7.47,22.48],end:[29.22,22.48],radius:.27,phase:.26,height:1.73,crossing:true},
    {model:"mei",start:[7.46,-15.48],end:[29.59,-15.48],radius:.28,phase:.65,height:1.62,crossing:true},
    {model:"mia",start:[6.66,-54],end:[6.66,-64.2],radius:.25,phase:.35,height:1.61},
    {model:"kenji",start:[17.62,42],end:[17.62,55.8],radius:.26,phase:.49,height:1.72},
  ];
  for (const model of new Set(routes.map(route=>route.model))) {
    loader.loadAsync(`./assets/plateau-${model}.glb`).then(source=>{
      for (const route of routes.filter(route=>route.model===model)) addPedestrian(source,route);
    }).catch(error=>console.warn("通行人を読み込めませんでした",error));
  }
  let previous=performance.now();
  let nextMap=0;
  renderer.setAnimationLoop(now=>{
    const dt=Math.max(0,Math.min(.125,(now-previous)/1000));
    previous=now;
    removeExpiredPedestrians(now);
    updateGamepad(dt);
    actionPose.restore();
    if (!activeRoom) for (const pedestrian of pedestrians) pedestrian.pose?.restore();
    const steps=Math.max(1,Math.ceil(dt/.033));
    const step=dt/steps;
    for (let i=0;i<steps;i++) {
      move(step);
      mixer.update(step);
      updateTraffic(step);
      if (!activeRoom) updatePedestrians(step);
    }
    crouchWeight=THREE.MathUtils.damp(crouchWeight,Number(crouched),17,dt);
    const diveProgress=diveTime>0 ? 1-diveTime/diveDuration : null;
    const riseProgress=gettingUp() ? 1-postureTime/riseDuration : prone && diveProgress===null
      ? postureTime/lowerDuration : 1;
    const low=diveProgress===null ? 1-THREE.MathUtils.smoothstep(riseProgress,.19,.96)
      : THREE.MathUtils.smoothstep(diveProgress,.18,.90);
    proneWeight=THREE.MathUtils.damp(proneWeight,low,13,dt);
    officeMarker.rotation.y=now*.0015;
    updateCamera(dt);
    const jumpPose=THREE.MathUtils.smoothstep(jumpHeight,0,.46);
    const takeoff=jumpHeight>0 ? THREE.MathUtils.smoothstep(verticalSpeed,0,jumpSpeed) : 0;
    const descent=jumpHeight>0 ? THREE.MathUtils.smoothstep(-verticalSpeed,0,jumpSpeed)*THREE.MathUtils.smoothstep(jumpHeight,0,.13) : 0;
    actionPose.update(dt,{
      crouch:crouchWeight,jump:jumpPose,takeoff,descent,land:Math.sin(Math.PI*landingTime/.23),
      diveProgress,riseProgress,
      travel:Math.min(1,moveVelocity.length()/4),aim:aiming,pitch:-pitch,melee,
    });
    if (!activeRoom) for (const pedestrian of pedestrians) {
      if (pedestrian.reaction) pedestrian.pose.react(pedestrian.reaction);
    }
    updateShot(now);
    updateInteraction();
    if (now>=nextMap) {
      drawMap();
      nextMap=now+80;
      canvas.dataset.position=[player.position.x.toFixed(2),player.position.z.toFixed(2)].join(",");
    }
    sky.position.copy(camera.position);
    renderer.render(activeRoom ? room.scene : street,camera);
  });
}

start().catch(error=>{
  status.textContent="街区を読み込めませんでした。ページを再読み込みしてください。";
  console.error(error);
});
