// Appearance for the bundled Quaternius rig. Animation and skin weights stay on the original meshes.
const finishes = {
  Black: [0x242529, 0.91], // Rubber soles
  Grey: [0x433b35, 0.62], // Leather uppers
  Brown2: [0x555962, 0.87],
  Brown: [0x4a4e57, 0.88],
  Green: [0x32445a, 0.86],
  LightGreen: [0x48576b, 0.83],
  Skin: [0xcc9e83, 0.82],
  Eyebrows: [0x382d2a, 0.89],
  Eye: [0x382d27, 0.53],
  Hair: [0x362c29, 0.73],
};

function makeFabric(THREE) {
  const size = 64;
  const height = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      height[y * size + x] = 128 + 21 * Math.sin(x * Math.PI / 2) + 16 * Math.cos((x + y) * Math.PI / 2);
    }
  }
  const texture = new THREE.DataTexture(height, size, size, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function softenSeams(THREE, geometry, hair) {
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const points = new Map();
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)]
      .map((value) => Math.round(value * 1e7)).join(",");
    if (!points.has(key)) points.set(key, []);
    points.get(key).push(i);
  }

  const original = normal.clone();
  const base = new THREE.Vector3();
  const other = new THREE.Vector3();
  const result = new THREE.Vector3();
  const creaseLimit = hair ? 0.75 : 0.5;
  for (const siblings of points.values()) {
    if (siblings.length === 1) continue;
    const directions = [];
    for (const index of siblings) {
      other.fromBufferAttribute(original, index);
      if (!directions.some((direction) => direction.dot(other) > 0.999)) directions.push(other.clone());
    }
    for (const index of siblings) {
      base.fromBufferAttribute(original, index);
      result.set(0, 0, 0);
      for (const direction of directions) {
        const similarity = base.dot(direction);
        if (similarity >= creaseLimit) result.addScaledVector(direction, similarity);
      }
      result.normalize();
      normal.setXYZ(index, result.x, result.y, result.z);
    }
  }
  normal.needsUpdate = true;
}

export function styleDetective(THREE, model) {
  const fabric = makeFabric(THREE);
  const materials = new Map();
  const skin = new THREE.Color(finishes.Skin[0]);
  const sleeve = new THREE.Color(0x354961);
  const seam = new THREE.Color(0x53627a);
  const variation = new THREE.Color();
  model.traverse((object) => {
    if (object.name === "Backpack") object.visible = false;
    if (!object.isMesh) return;
    object.frustumCulled = false;
    object.castShadow = true;
    const name = object.material.name;
    const finish = finishes[name];
    if (!finish) return;

    const longSleeves = name === "Skin" && object.parent.name.startsWith("Adventurer_Body");
    const cloth = longSleeves || ["Brown", "Brown2", "Green", "LightGreen"].includes(name);
    const key = longSleeves ? "Sleeves" : name;
    if (!materials.has(key)) {
      materials.set(key, new THREE.MeshStandardMaterial({
        color: longSleeves ? 0xffffff : finish[0],
        roughness: finish[1],
        metalness: 0,
        vertexColors: longSleeves,
        bumpMap: cloth ? fabric : null,
        bumpScale: cloth ? 0.006 : 0,
      }));
    }
    object.material = materials.get(key);
    if (!cloth && (name === "Black" || name === "Eyebrows" || name === "Eye")) return;

    const geometry = object.geometry;
    softenSeams(THREE, geometry, name === "Hair");
    if (!cloth) return;
    const positions = geometry.attributes.position;
    const uv = new Float32Array(positions.count * 2);
    const colors = longSleeves ? new Float32Array(positions.count * 3) : null;
    for (let i = 0; i < positions.count; i++) {
      // The FBX source uses Z as up and positions in hundredths of a metre.
      const x = positions.getX(i) * 100;
      const height = positions.getZ(i) * 100;
      const depth = positions.getY(i) * 100;
      uv[i * 2] = (x + depth * 0.35) * (longSleeves ? 10 : 8);
      uv[i * 2 + 1] = (height + (longSleeves ? Math.abs(x) * 0.8 : 0)) * 8;
      if (colors) {
        const arm = Math.abs(x);
        variation.copy(skin);
        if (arm > 0.30) {
          variation.lerp(sleeve, 1 - THREE.MathUtils.smoothstep(arm, 0.592, 0.613));
          variation.lerp(seam, 0.38 * (1 - THREE.MathUtils.smoothstep(Math.abs(arm - 0.59), 0.005, 0.02)));
        }
        variation.toArray(colors, i * 3);
      }
    }
    geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    if (colors) geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  });
}

export function createFootShadow(THREE) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 shadowUv;
      void main() {
        shadowUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 shadowUv;
      void main() {
        float radius = length(shadowUv * 2.0 - 1.0);
        gl_FragColor = vec4(0.04, 0.035, 0.03, 0.36 * (1.0 - smoothstep(0.13, 0.98, radius)));
      }
    `,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.68), material);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.008;
  return shadow;
}
