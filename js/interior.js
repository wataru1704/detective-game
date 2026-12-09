export const investigationLocations = new Map([
  [41, { id: "cafe", name: "喫茶みなと", door: [-0.2, 0.27, -0.38], clues: 2, signColor: "#345d6b" }],
  [45, { id: "office", name: "事務所の事件現場", door: [0, 0.27, -0.48], clues: 3 }],
  [47, { id: "shop", name: "青葉商店", door: [0, 0.27, -0.58], clues: 2, signColor: "#47705d" }],
]);

function surfaceTexture(THREE, kind) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#d7d7d7";
  ctx.fillRect(0, 0, 256, 256);
  let seed = 217;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 6800; i++) {
    const tone = 166 + Math.floor(random() * 89);
    ctx.fillStyle = `rgba(${tone},${tone},${tone},0.19)`;
    ctx.fillRect(random() * 256, random() * 256, 1 + random() * 3, 1 + random() * 2);
  }
  if (kind === "wood") {
    for (let row = 0; row < 5; row++) {
      const y = row * 51;
      ctx.fillStyle = row % 2 ? "#00000010" : "#ffffff10";
      ctx.fillRect(0, y, 256, 51);
      ctx.fillStyle = "#00000038";
      ctx.fillRect(0, y, 256, 1);
      ctx.fillRect(30 + row * 41, y, 1, 51);
    }
    ctx.strokeStyle = "#3b302719";
    for (let i = 0; i < 95; i++) {
      const x = random() * 256;
      const y = random() * 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 22, y - 2, x + 42, y + 1.5, x + 76, y);
      ctx.stroke();
    }
  } else if (kind === "tile") {
    ctx.fillStyle = "#8b8b8b";
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(i * 32, 0, 2, 256);
      ctx.fillRect(0, i * 32, 256, 2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function contactShade(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 31);
  gradient.addColorStop(0, "rgba(26,20,16,0.75)");
  gradient.addColorStop(0.54, "rgba(26,20,16,0.47)");
  gradient.addColorStop(1, "rgba(26,20,16,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
  });
}

// 入室する部屋だけを描画する。家具の境界は歩行判定にも使う。
export function createInvestigationRoom(THREE, location, { recessedOpenings = false } = {}) {
  const { id, name } = location;
  const office = id === "office";
  const cafe = id === "cafe";
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x302a25);
  const walls = [];
  const obstacles = [];
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  const shade = contactShade(THREE);
  const shadeGeometry = new THREE.PlaneGeometry(1, 1);

  function material(color, roughness = 0.82) {
    return new THREE.MeshStandardMaterial({ color, roughness });
  }

  function box(mat, x, y, z, width, height, depth, solid = null) {
    const mesh = new THREE.Mesh(boxGeometry, mat);
    mesh.scale.set(width, height, depth);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    if (solid) solid.push({
      minX: x - width / 2, maxX: x + width / 2,
      minZ: z - depth / 2, maxZ: z + depth / 2,
    });
    if (solid === obstacles) {
      const shadow = new THREE.Mesh(shadeGeometry, shade);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(x, 0.006, z);
      shadow.scale.set(width + 0.42, depth + 0.42, 1);
      scene.add(shadow);
    }
    return mesh;
  }

  const plaster = material(cafe ? 0xd6bd97 : office ? 0xc2b8a2 : 0xc4cdc3);
  plaster.map = surfaceTexture(THREE, "plaster");
  const lowerWall = material(cafe ? 0x77503b : office ? 0x807c68 : 0x718b80);
  const floor = material(cafe ? 0x9a7657 : office ? 0x8b7b69 : 0xbac2b7, 0.68);
  floor.map = surfaceTexture(THREE, cafe ? "wood" : office ? "vinyl" : "tile");
  const trim = material(0x4b4235);
  const oak = material(0x674731);
  const steel = material(0x414845, 0.62);
  const linen = material(0xb9aa8c);
  const paper = material(0xe1d8b9);
  const ink = material(0x45453d);
  const brass = new THREE.MeshStandardMaterial({ color: 0x998462, metalness: 0.55, roughness: 0.52 });

  function acrossWall(z, minX, maxX, bottom, top, mat, depth) {
    if (maxX <= minX || top <= bottom) return;
    box(mat, (minX + maxX) / 2, (bottom + top) / 2, z, maxX - minX, top - bottom, depth);
  }

  function endWall(side, opening) {
    const z = side * 2.9;
    if (!opening) {
      box(plaster, 0, 1.35, z, 5.8, 2.7, 0.16, walls);
      box(lowerWall, 0, 0.43, side * 2.812, 5.64, 0.86, 0.022);
      box(trim, 0, 0.041, side * 2.797, 5.6, 0.082, 0.025);
      return;
    }
    const { left, right, bottom, top } = opening;
    acrossWall(z, -2.82, left, 0, 2.7, plaster, 0.16);
    acrossWall(z, right, 2.82, 0, 2.7, plaster, 0.16);
    acrossWall(z, left, right, 0, bottom, plaster, 0.16);
    acrossWall(z, left, right, top, 2.7, plaster, 0.16);
    const runs = bottom === 0 ? [[-2.82, left], [right, 2.82]] : [[-2.82, 2.82]];
    for (const [minX, maxX] of runs) {
      acrossWall(side * 2.813, minX, maxX, 0, 0.86, lowerWall, 0.018);
      acrossWall(side * 2.798, minX, maxX, 0, 0.082, trim, 0.024);
    }
    // The shut door and glazed window are solid for movement and for the camera.
    walls.push({minX:-2.9,maxX:2.9,minZ:z-.08,maxZ:z+.08});
  }

  // 長尺シートの継ぎ目と、壁際の巾木。
  box(floor, 0, -0.06, 0, 5.8, 0.12, 5.8);
  const seam = material(0x635949);
  if (office) {
    for (let i = -2; i <= 2; i++) box(seam, i * 0.98, 0.001, 0, 0.008, 0.002, 5.6);
  }
  box(plaster, 0, 2.74, 0, 5.8, 0.12, 5.8);
  for (const side of [-1, 1]) {
    box(plaster, side * 2.9, 1.35, 0, 0.16, 2.7, 5.96, walls);
    box(lowerWall, side * 2.812, 0.43, 0, 0.022, 0.86, 5.64);
    box(trim, side * 2.797, 0.041, 0, 0.025, 0.082, 5.6);
    const opening = side > 0 ? {left:-.48,right:.48,bottom:0,top:2.01}
      : {left:-.14,right:2.14,bottom:1.24,top:2.30};
    endWall(side, recessedOpenings ? opening : null);
  }

  // 玄関、夕暮れの反射が入る窓、ブラインド。
  if (recessedOpenings) {
    for (const x of [-.48,.48]) box(trim,x,1.025,2.828,.074,2.05,.13);
    box(trim,0,2.025,2.828,1.034,.074,.13);
    box(oak,0,1.005,2.866,.90,1.99,.05);
    box(brass,.33,1.02,2.814,.12,.035,.062);
    box(steel,0,.008,2.8,.91,.016,.12);
  } else {
    box(trim, 0, 1.03, 2.793, 1.04, 2.06, 0.08);
    box(oak, 0, 1.005, 2.736, 0.9, 1.99, 0.05);
    box(brass, 0.33, 1.02, 2.69, 0.12, 0.035, 0.08);
    box(steel, 0, 0.01, 2.15, 1.07, 0.02, 0.75);
  }
  const glass = new THREE.MeshStandardMaterial({
    color: 0x859fa9, emissive: 0x688ba1, emissiveIntensity: 0.48, roughness: 0.38,
  });
  if (recessedOpenings) {
    for (const x of [-.14,2.14]) box(steel,x,1.77,-2.832,.075,1.06,.10);
    for (const y of [1.24,2.30]) box(steel,1,y,-2.832,2.36,.072,.10);
    box(glass,1,1.77,-2.876,2.24,1.01,.028);
    box(steel,1,1.77,-2.851,.046,1.02,.05);
  } else {
    box(trim, 1.0, 1.77, -2.795, 2.36, 1.16, 0.07);
    box(glass, 1.0, 1.77, -2.75, 2.21, 1.02, 0.035);
    box(steel, 1.0, 1.77, -2.716, 0.04, 1.02, 0.035);
  }
  for (let i = 0; i < 6; i++) box(linen,1,2.22-i*.085,recessedOpenings?-2.785:-2.699,2.23,.045,.072);
  box(trim, 1.0, 1.22, -2.72, 2.47, 0.078, 0.24);

  const clues = office ? furnishOffice() : cafe ? furnishCafe() : furnishShop();

  // 作業机と椅子。脚まで作り、移動用には家具全体の境界を使う。
  function furnishOffice() {
    box(oak, -1.35, 0.76, -1.56, 1.7, 0.078, 0.83, obstacles);
    for (const x of [-2.09, -0.61]) {
      for (const z of [-1.88, -1.24]) box(steel, x, 0.36, z, 0.05, 0.72, 0.05);
    }
    box(steel, -1.87, 0.46, -1.56, 0.48, 0.5, 0.72);
    box(brass, -1.87, 0.55, -1.19, 0.14, 0.022, 0.038);
    box(linen, -1.83, 0.42, -0.59, 0.43, 0.07, 0.43, obstacles);
    box(steel, -1.83, 0.7, -0.38, 0.4, 0.5, 0.065);
    box(steel, -1.83, 0.22, -0.59, 0.075, 0.39, 0.075);
    box(steel, -1.83, 0.055, -0.59, 0.46, 0.055, 0.08);
    box(steel, -1.83, 0.055, -0.59, 0.08, 0.055, 0.46);

    const ledger = box(paper, -1.26, 0.815, -1.32, 0.28, 0.028, 0.21);
    ledger.rotation.y = -0.23;
    for (let i = 0; i < 4; i++) box(ink, -1.26, 0.83, -1.39 + i * 0.027, 0.16, 0.002, 0.005).rotation.y = -0.23;
    box(steel, -2, 0.814, -1.78, 0.19, 0.031, 0.17);
    box(steel, -2, 1.01, -1.78, 0.025, 0.38, 0.025);
    box(linen, -1.91, 1.2, -1.73, 0.28, 0.115, 0.22);

    // 書類棚と窓際の低いキャビネット。
    box(steel, 2.55, 0.91, 0.6, 0.52, 1.82, 1.57, obstacles);
    for (const y of [0.32, 0.72, 1.12, 1.51]) {
      box(trim, 2.307, y, 0.6, 0.018, 0.018, 1.43);
      box(brass, 2.28, y + 0.14, 0.59, 0.05, 0.025, 0.21);
    }
    box(linen, 2.49, 1.95, 0.69, 0.35, 0.25, 0.49);
    box(paper, 2.295, 1.29, 0.29, 0.02, 0.12, 0.16);
    box(oak, 1.05, 0.45, -2.25, 1.53, 0.9, 0.55, obstacles);
    box(trim, 1.05, 0.9, -2.25, 1.57, 0.047, 0.58);
    for (const x of [0.7, 1.4]) box(brass, x, 0.62, -1.96, 0.13, 0.024, 0.034);
    box(steel, 1.1, 0.945, -2.17, 0.27, 0.05, 0.19).rotation.y = 0.24;
    box(ink, 1.1, 1.0, -2.19, 0.22, 0.022, 0.07).rotation.y = -0.1;

    return [
      { id: "ledger", label: "机の出入り帳", text: "事件の夜、21時10分に裏口の鍵が貸し出されている。返却欄は空白だ。", x: -1.26, y: 1.01, z: -1.32 },
      { id: "file", label: "書類棚の複写伝票", text: "差し替えられた原本に対し、控えには荷物の届け先として『青葉通り倉庫』が残っている。", x: 2.19, y: 1.37, z: 0.29 },
      { id: "recorder", label: "窓際の録音機", text: "21時12分。車のドアが閉まる音のあとに『荷物は裏口から』という声が入っている。", x: 1.1, y: 1.18, z: -2.17 },
    ];
  }

  function furnishCafe() {
    const leather = material(0x633c32, 0.74);
    const porcelain = material(0xe3d7bd, 0.28);
    const coffee = material(0x36241b, 0.46);
    box(oak, -1.66, 0.52, -0.9, 0.86, 1.04, 2.8, obstacles);
    box(trim, -1.66, 1.06, -0.9, 0.99, 0.09, 2.89);
    box(steel, -1.69, 1.33, -1.8, 0.64, 0.49, 0.46);
    box(brass, -1.35, 1.34, -1.8, 0.065, 0.14, 0.32);
    box(paper, -1.24, 1.12, -0.31, 0.16, 0.02, 0.26).rotation.y = -0.19;
    box(leather, 2.39, 0.39, -1.42, 0.69, 0.45, 2.1, obstacles);
    box(leather, 2.67, 0.79, -1.42, 0.15, 0.61, 2.1);
    for (const z of [-0.78, -1.93]) {
      box(oak, 1.43, 0.72, z, 0.78, 0.055, 0.69, obstacles);
      box(steel, 1.43, 0.35, z, 0.075, 0.7, 0.075);
      box(steel, 1.43, 0.041, z, 0.44, 0.05, 0.43);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.044, 0.084, 12), porcelain);
      cup.position.set(1.46, 0.79, z - 0.12);
      scene.add(cup);
      const liquid = new THREE.Mesh(new THREE.CircleGeometry(0.048, 12), coffee);
      liquid.rotation.x = -Math.PI / 2;
      liquid.position.set(1.46, 0.833, z - 0.12);
      scene.add(liquid);
    }
    box(paper, 1.26, 0.76, -0.62, 0.18, 0.014, 0.13).rotation.y = 0.42;
    const amber = new THREE.MeshBasicMaterial({ color: 0xffd394 });
    for (const z of [-0.78, -1.93]) {
      box(steel, 1.43, 2.49, z, 0.013, 0.42, 0.013);
      const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.2, 0.16, 14), steel);
      hood.position.set(1.43, 2.22, z);
      scene.add(hood);
      box(amber, 1.43, 2.135, z, 0.093, 0.018, 0.093);
    }
    return [
      { id: "receipt", label: "レジ横の伝票", text: "21時05分の伝票。持ち帰りのコーヒー2杯と、裏口側の席を使ったという店員のメモがある。", x: -1.24, y: 1.29, z: -0.31 },
      { id: "matchbook", label: "窓側テーブルのメモ", text: "小さなメモに『21時20分、青葉通り倉庫前』と書かれている。", x: 1.26, y: 0.95, z: -0.62 },
    ];
  }

  function furnishShop() {
    const shelf = material(0x82958a, 0.57);
    const labels = [0xb68048, 0x647e76, 0x9a5950, 0xb6ad79].map((color) => material(color));
    box(oak, 1.61, 0.5, -1.67, 1.77, 1, 0.81, obstacles);
    box(trim, 1.61, 1.02, -1.67, 1.88, 0.075, 0.9);
    box(steel, 2, 1.12, -1.76, 0.49, 0.17, 0.34);
    box(ink, 2, 1.24, -1.81, 0.32, 0.085, 0.08);
    box(paper, 1.09, 1.07, -1.46, 0.23, 0.015, 0.27).rotation.y = -0.22;
    box(shelf, -2.48, 0.075, -0.35, 0.67, 0.15, 3.1, obstacles);
    box(shelf, -2.77, 0.91, -0.35, 0.08, 1.72, 3.1);
    for (const z of [-1.87, 1.17]) box(shelf, -2.57, 0.91, z, 0.48, 1.72, 0.048);
    for (const [row, y] of [0.3, 0.75, 1.18, 1.62].entries()) {
      box(shelf, -2.4, y, -0.35, 0.63, 0.055, 3.1);
      box(paper, -2.075, y, -0.35, 0.018, 0.029, 2.94);
      for (let col = 0; col < 8; col++) {
        const z = -1.56 + col * 0.34;
        const height = 0.11 + ((row + col) % 3) * 0.036;
        if (row === 1 && col === 7) continue;
        const yCenter = y + 0.028 + height / 2;
        box(labels[(row * 3 + col) % labels.length], -2.38, yCenter, z, 0.21, height, 0.18 + (col % 3) * 0.018);
        if (col % 2 === 0) box(paper, -2.273, yCenter, z, 0.006, height * 0.38, 0.11);
      }
    }
    box(oak, -2.36, 0.44, 0.79, 0.38, 0.22, 0.24);
    box(paper, -2.165, 0.47, 0.79, 0.012, 0.092, 0.16);
    return [
      { id: "delivery", label: "レジ前の納品控え", text: "21時08分に、裏口の鍵が入った封筒を受け取ったと記録されている。受取人はイニシャルだけだ。", x: 1.09, y: 1.27, z: -1.46 },
      { id: "parcel", label: "雑貨棚の取り置き品", text: "箱に『青葉通り倉庫行き』の札が付いている。事務所の控えと同じ伝票番号だ。", x: -2.08, y: 0.81, z: 0.79 },
    ];
  }

  const lamp = new THREE.MeshBasicMaterial({ color: cafe ? 0xffce8e : 0xf6eee0 });
  box(steel, 0, 2.642, -0.12, 1.43, 0.07, 0.27);
  box(lamp, 0, 2.599, -0.12, 1.34, 0.03, 0.2);
  scene.add(new THREE.HemisphereLight(0xffedd4, 0x9b8b7b, office ? 1.28 : 1.1));
  const ceilingLight = new THREE.PointLight(cafe ? 0xffbc81 : 0xfff3df, cafe ? 18 : 16, 8, 2);
  ceilingLight.position.set(0, 2.48, -0.12);
  scene.add(ceilingLight);
  const windowLight = new THREE.PointLight(0xb1dffd, 4.5, 5, 2);
  windowLight.position.set(1, 1.85, -2.58);
  scene.add(windowLight);

  const pinGeometry = new THREE.OctahedronGeometry(0.064);
  const pinMaterial = new THREE.MeshBasicMaterial({ color: 0xf4ce81 });
  clues.forEach((clue) => {
    clue.marker = new THREE.Mesh(pinGeometry, pinMaterial);
    clue.marker.position.set(clue.x, clue.y, clue.z);
    scene.add(clue.marker);
  });

  return {
    id, name, scene, walls, collisionBoxes: [...walls, ...obstacles], clues,
    spawn: new THREE.Vector3(0, 0, 1.36), exit: { x: 0, z: 2.64 },
  };
}
