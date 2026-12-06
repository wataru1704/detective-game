// 事件現場の一室。屋外とは別のシーンを、初回入室時に作る。
export function createInvestigationRoom(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x302a25);
  const walls = [];
  const obstacles = [];

  function material(color, roughness = 0.82) {
    return new THREE.MeshStandardMaterial({ color, roughness });
  }

  function box(mat, x, y, z, width, height, depth, solid = null) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    if (solid) solid.push({
      minX: x - width / 2, maxX: x + width / 2,
      minZ: z - depth / 2, maxZ: z + depth / 2,
    });
    return mesh;
  }

  const plaster = material(0xc2b8a2);
  const lowerWall = material(0x807c68);
  const floor = material(0x706455);
  const trim = material(0x4b4235);
  const oak = material(0x674731);
  const steel = material(0x414845, 0.62);
  const linen = material(0xb9aa8c);
  const paper = material(0xe1d8b9);
  const ink = material(0x45453d);
  const brass = new THREE.MeshStandardMaterial({ color: 0x998462, metalness: 0.55, roughness: 0.52 });

  // 長尺シートの継ぎ目と、壁際の巾木。
  box(floor, 0, -0.06, 0, 5.8, 0.12, 5.8);
  const seam = material(0x635949);
  for (let i = -2; i <= 2; i++) box(seam, i * 0.98, 0.001, 0, 0.008, 0.002, 5.6);
  box(plaster, 0, 2.74, 0, 5.8, 0.12, 5.8);
  for (const side of [-1, 1]) {
    box(plaster, side * 2.9, 1.35, 0, 0.16, 2.7, 5.96, walls);
    box(plaster, 0, 1.35, side * 2.9, 5.8, 2.7, 0.16, walls);
    box(lowerWall, side * 2.812, 0.43, 0, 0.022, 0.86, 5.64);
    box(lowerWall, 0, 0.43, side * 2.812, 5.64, 0.86, 0.022);
    box(trim, side * 2.797, 0.041, 0, 0.025, 0.082, 5.6);
    box(trim, 0, 0.041, side * 2.797, 5.6, 0.082, 0.025);
  }

  // 玄関、夕暮れの反射が入る窓、ブラインド。
  box(trim, 0, 1.03, 2.793, 1.04, 2.06, 0.08);
  box(oak, 0, 1.005, 2.736, 0.9, 1.99, 0.05);
  box(brass, 0.33, 1.02, 2.69, 0.12, 0.035, 0.08);
  box(steel, 0, 0.01, 2.15, 1.07, 0.02, 0.75);
  const glass = new THREE.MeshStandardMaterial({
    color: 0x859fa9, emissive: 0x688ba1, emissiveIntensity: 0.48, roughness: 0.38,
  });
  box(trim, 1.0, 1.77, -2.795, 2.36, 1.16, 0.07);
  box(glass, 1.0, 1.77, -2.75, 2.21, 1.02, 0.035);
  box(steel, 1.0, 1.77, -2.716, 0.04, 1.02, 0.035);
  for (let i = 0; i < 6; i++) box(linen, 1, 2.22 - i * 0.085, -2.699, 2.23, 0.045, 0.072);
  box(trim, 1.0, 1.22, -2.72, 2.47, 0.078, 0.24);

  // 作業机と椅子。脚まで作り、移動用には家具全体の境界を使う。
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

  const lamp = new THREE.MeshBasicMaterial({ color: 0xf8e3b8 });
  box(steel, 0, 2.642, -0.12, 1.43, 0.07, 0.27);
  box(lamp, 0, 2.599, -0.12, 1.34, 0.03, 0.2);
  scene.add(new THREE.HemisphereLight(0xffedd4, 0x9b8b7b, 1.65));
  const ceilingLight = new THREE.PointLight(0xffe3b6, 17, 8, 2);
  ceilingLight.position.set(0, 2.48, -0.12);
  scene.add(ceilingLight);
  const windowLight = new THREE.PointLight(0xb1dffd, 7, 5, 2);
  windowLight.position.set(1, 1.85, -2.58);
  scene.add(windowLight);

  const clues = [
    { id: "ledger", label: "机の出入り帳", text: "事件の夜、21時10分に裏口の鍵が貸し出されている。返却欄は空白だ。", x: -1.26, y: 1.01, z: -1.32 },
    { id: "file", label: "書類棚の複写伝票", text: "差し替えられた原本に対し、控えには荷物の届け先として『青葉通り倉庫』が残っている。", x: 2.19, y: 1.37, z: 0.29 },
    { id: "recorder", label: "窓際の録音機", text: "21時12分。車のドアが閉まる音のあとに『荷物は裏口から』という声が入っている。", x: 1.1, y: 1.18, z: -2.17 },
  ];
  const pinGeometry = new THREE.OctahedronGeometry(0.064);
  const pinMaterial = new THREE.MeshBasicMaterial({ color: 0xf4ce81 });
  clues.forEach((clue) => {
    clue.marker = new THREE.Mesh(pinGeometry, pinMaterial);
    clue.marker.position.set(clue.x, clue.y, clue.z);
    scene.add(clue.marker);
  });

  return {
    scene, walls, collisionBoxes: [...walls, ...obstacles], clues,
    spawn: new THREE.Vector3(0, 0, 1.36), exit: { x: 0, z: 2.64 },
  };
}
