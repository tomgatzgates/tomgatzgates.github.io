import {T,RoundedBoxGeometry,mergeGeometries} from "./vendor.js";
import { point } from "./track.js";
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 6000);
const renderer = new T.WebGLRenderer({
  alpha: true,
  powerPreference: "high-performance",
  antialias: true,
  canvas: document.querySelector("canvas"),
});

renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = T.PCFShadowMap;
let sun = new T.DirectionalLight(0xfff3d7, 2.25);
sun.position.set(-600, 1100, 420);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -1050,
  right: 1050,
  top: 1050,
  bottom: -1050,
  near: 10,
  far: 2800,
});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.00025;
sun.shadow.normalBias = 0.7;
sun.shadow.radius = 3;
scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffdfcc, 1.84));
let floor = new T.Mesh(
  new T.PlaneGeometry(9000, 9000),
  new T.ShadowMaterial({ opacity: 0.21, color: 0x214b38 }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
let decor,
  world,
  root,
  model,
  zoom,
  angle,
  tilt,
  span,
  train,
  markers,
  progress,
  playing = false,
  time = 0,
  offset,
  seed;
const red = 0xe63120,
  navy = 0x243846,
  white = 0xfff6da,
  yellow = 0xffb711,
  blue = 0x218ccb,
  brown = 0x925234,
  green = 0x22865b;
const mats = new Map(),
  geos = new Map();
function material(c) {
  if (!mats.has(c))
    mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.84 }));
  return mats.get(c);
}
function group(parent, x = 0, y = 0, z = 0) {
  let g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function mesh(parent, geo, c, x, y, z) {
  let m = new T.Mesh(geo, material(c));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cached(key, fn) {
  if (!geos.has(key)) {
    let g = fn();
    g.userData.keep = true;
    geos.set(key, g);
  }
  return geos.get(key);
}
function box(g, c, x, y, z, w, h, d, r = 1.5) {
  return mesh(
    g,
    cached([w, h, d, r].join(), () =>
      r === 0 || Math.min(w, h, d) <= 6
        ? new T.BoxGeometry(w, h, d)
        : new RoundedBoxGeometry(w, h, d, 1, r),
    ),
    c,
    x,
    y,
    z,
  );
}
function cyl(g, c, x, y, z, r, h, top = r) {
  let m = mesh(
    g,
    cached(
      "c" + top / r + ":" + (r < 9),
      () => new T.CylinderGeometry(top / r, 1, 1, r < 9 ? 12 : 20),
    ),
    c,
    x,
    y,
    z,
  );
  m.scale.set(r, h, r);
  return m;
}
function ball(g, c, x, y, z, r, h = r, d = r) {
  let m = mesh(
    g,
    r < 6
      ? cached("grass", () => new T.SphereGeometry(1, 5, 2))
      : r < 15
        ? cached("bush", () => new T.SphereGeometry(1, 9, 6))
        : cached("b", () => new T.SphereGeometry(1, 14, 10)),
    c,
    x,
    y,
    z,
  );
  m.scale.set(r, h, d);
  return m;
}
function batch(g) {
  g.updateWorldMatrix(true, true);
  let inv = g.matrixWorld.clone().invert(),
    gs = [];
  g.traverse((m) => {
    if (!m.isMesh) return;
    // Only transformed attributes need copies. Indices can be shared until
    // mergeGeometries collects the batch, and UVs aren't used.
    const source = m.geometry;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", source.attributes.position.clone());
    geo.setAttribute("normal", source.attributes.normal.clone());
    if (!source.index) {
      const index = new Uint16Array(source.attributes.position.count);
      for (let i = 0; i < index.length; i++) index[i] = i;
      source.setIndex(new T.BufferAttribute(index, 1));
    }
    geo.setIndex(source.index);
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    let colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3)
      m.material.color.toArray(colors, i);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    gs.push(geo);
    if (!m.geometry.userData.keep) m.geometry.dispose();
  });
  g.clear();
  let m = new T.Mesh(
    mergeGeometries(gs),
    new T.MeshLambertMaterial({ vertexColors: true }),
  );
  m.castShadow = m.receiveShadow = true;
  g.add(m);
}
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function rail(g, p, i) {
  let wood = [0xf6c47c, 0xffcf8c, 0xf8c47e, 0xfacf91][i % 4];
  function strip(left, right, y, c, end = 0.65) {
    let v = [],
      n = p.rise ? 24 : p.a ? 12 : 1;
    for (let j = 0; j <= n; j++) {
      let q = point(p, (end + ((p.len - end * 2) * j) / n) / p.len);
      for (let [w, h] of [
        [left, y === 11 ? 1 : 10.96],
        [left, y],
        [right, y],
        [right, y === 11 ? 1 : 10.96],
      ])
        v.push(q.x - w * Math.sin(q.dir), h + q.y, q.z + w * Math.cos(q.dir));
    }
    let f = [];
    for (let j = 0; j < n; j++)
      for (let a = j * 4; a < j * 4 + 3; a++)
        f.push(a, a + 1, a + 4, a + 4, a + 1, a + 5);
    for (let a of [0, n * 4]) f.push(a, a + 1, a + 2, a, a + 2, a + 3);
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    geo.setIndex(f);
    geo.computeVertexNormals();
    let m = mesh(g, geo, c, 0, 0, 0);
    m.material.side = T.DoubleSide;
  }
  strip(-20.95, 20.95, 11, 0xb7723e, 0.08);
  for (let [l, r] of [
    [-21, -15],
    [-9, 9],
    [15, 21],
  ])
    strip(l, r, 14, wood);
  for (let w of [-15, 9]) strip(w, w + 6, 11.4, 0x955529);
  let peg = group(g, p.x, p.y || 0, p.z);
  peg.rotation.y = -p.dir;
  for (let [y, r, c] of [
    [14.15, 6.7, 0x92502a],
    [14.35, 5.35, wood],
  ]) {
    box(peg, c, 3, y, 0, 8, 0.16, r * 1.15, 0);
    cyl(peg, c, 9, y, 0, r, 0.16);
  }
}
function tree(g, x, z, s, type) {
  let t = group(g, x, 0, z);
  t.scale.setScalar(s);
  cyl(t, brown, 0, 19, 0, 7, 38);
  if (type) {
    for (let i = 0; i < 3; i++) {
      let r = 32 - i * 5;
      cyl(t, [0x147751, 0x1c985c, 0x48b865][i], 0, 43 + i * 22, 0, r, 43, 4);
    }
  } else {
    ball(t, 0x55a736, 0, 52, 0, 32, 36);
    ball(t, 0x83c731, -4, 69, 0, 26, 28);
    for (let i = 0; i < 5; i++)
      ball(
        t,
        red,
        Math.cos(i * 2.4) * 28,
        55 + i * 3,
        Math.sin(i * 2.4) * 28,
        4,
      );
  }
}
function house(g) {
  box(g, 0xeab373, 0, 6, 0, 141, 12, 91, 4);
  box(g, white, 0, 40, 0, 117, 60, 66, 3);
  for (let i of [-1, 1]) {
    box(g, red, 0, 79, i * 21, 136, 10, 55, 3).rotation.x = i * 0.57;
    for (let x of [-41, 41]) {
      box(g, blue, x, 42, i * 33, 21, 28, 4);
      box(g, 0x9ae6ea, x, 43, i * 35, 13, 19, 3);
      box(g, white, x, 43, i * 37, 2, 19, 1);
      box(g, white, x, 43, i * 37, 14, 2, 1);
    }
    box(g, 0x168784, 0, 32, i * 34, 25, 42, 5);
    ball(g, yellow, 7, 30, i * 38, 2.4);
    box(g, 0xffd057, 0, 70, i * 34, 40, 24, 4);
    cyl(g, navy, 0, 78, i * 38, 15, 5).rotation.x = Math.PI / 2;
    cyl(g, white, 0, 78, i * 41, 12, 2).rotation.x = Math.PI / 2;
    box(g, navy, 0, 82, i * 43, 2, 9, 2);
    box(g, navy, 3, 78, i * 43, 7, 2, 2);
  }
  box(g, 0xc44d29, 38, 95, -12, 15, 32, 16);
  box(g, white, 38, 111, -12, 20, 6, 21);
}
function engine(g, i) {
  box(g, navy, 0, 13, 0, 74, 9, 32, 3);
  for (let x of [-23, 20])
    for (let s of [-1, 1]) {
      cyl(g, navy, x, 11, s * 16, 11, 6).rotation.x = Math.PI / 2;
      cyl(g, i ? white : red, x, 11, s * 19, 7.5, 2).rotation.x = Math.PI / 2;
      cyl(g, yellow, x, 11, s * 20, 3, 3).rotation.x = Math.PI / 2;
    }
  if (!i) {
    box(g, red, 0, 19, 0, 78, 7, 36);
    box(g, red, -20, 40, 0, 32, 42, 35, 3);
    for (let s of [-1, 1]) {
      box(g, white, -20, 46, s * 18, 20, 21, 2, 2);
      box(g, navy, -20, 46, s * 19, 15, 16, 2);
    }
    box(g, navy, -20, 64, 0, 42, 8, 44, 4);
    cyl(g, red, 14, 34, 0, 15, 41).rotation.z = Math.PI / 2;
    for (let x of [1, 27])
      cyl(g, yellow, x, 34, 0, 15.8, 4).rotation.z = Math.PI / 2;
    cyl(g, navy, 35, 34, 0, 15, 6).rotation.z = Math.PI / 2;
    cyl(g, yellow, 39, 36, 0, 7, 4).rotation.z = Math.PI / 2;
    cyl(g, navy, 23, 55, 0, 7, 19, 10);
    cyl(g, navy, 23, 65, 0, 12, 6);
    cyl(g, yellow, 3, 50, 0, 6, 9);
  } else {
    box(g, i === 1 ? blue : yellow, 0, 27, 0, 70, 22, 35, 4);
    if (i === 1)
      for (let z of [-8, 8, 0])
        cyl(g, 0xbb6632, 0, z ? 44 : 56, z, 7.6, 57).rotation.z = Math.PI / 2;
    else for (let x of [-16, 16]) box(g, 0xe78c32, x, 43, 0, 28, 19, 25, 2);
  }
}
function landscape(g) {
  let spots = [],
    route = model.path.flatMap((p) =>
      Array.from({ length: 32 }, (_, i) => point(p, i / 32)),
    );
  function free(x, z, r) {
    if (
      route.some(
        (p) =>
          (p.x - x) ** 2 + (p.z - z) ** 2 < (r + (model.loops ? 62 : 32)) ** 2,
      ) ||
      spots.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (r + p.r) ** 2)
    )
      return false;
    spots.push({ x, z, r });
    return true;
  }
  for (let i = 0; i < 200; i++) {
    let x = i ? rand() * 420 - 210 : -65,
      z = i ? rand() * 350 - 175 : -45;
    if (free(x, z, 86)) {
      house(group(g, x, 0, z));
      break;
    }
  }
  for (let i = 0; i < 160; i++) {
    let x = (rand() - 0.5) * 1080,
      z = (rand() - 0.5) * 810;
    if (spots.length >= 17) break;
    if (free(x, z, 48)) {
      tree(g, x, z, 0.77 + rand() * 0.44, rand() < 0.58);
      if (free(x + 49, z + 17, 24)) tree(g, x + 49, z + 17, 0.63, true);
    }
  }
  for (let i = 0; i < 36; i++) {
    let x = (rand() - 0.5) * 1410,
      z = (rand() - 0.5) * 940;
    if (!free(x, z, 22)) continue;
    for (let k = -1; k <= 1; k++)
      ball(
        g,
        k ? 0x73bf49 : 0x42a752,
        x + k * 13,
        6,
        z + k * 6,
        12,
        k ? 10 : 17,
      );
  }
  for (let i = 0; i < 350; i++) {
    let x = (rand() - 0.5) * 2600,
      z = (rand() - 0.5) * 2000;
    if (route.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 32 ** 2)) continue;
    let flower = rand() < 0.22;
    for (let k = -1; k <= 1; k++) {
      let m = ball(
        g,
        flower ? (k ? white : yellow) : 0x69bc65,
        x + k * 6,
        4,
        z + rand() * 7,
        flower ? 4 : 2.5,
        flower ? 4 : 7,
      );
      m.rotation.z = -k * 0.56;
    }
  }
}
let vehicles,
  smoke = [],
  elapsed = 0,
  active = 0,
  frame = 0,
  idle = !matchMedia("(prefers-reduced-motion: reduce)").matches,
  travelTime = 0;
const poseMatrix = new T.Matrix4(),
  pitchMatrix = new T.Matrix4();
function pose(distance) {
  let route = model.loops?.[active] || model;
  let p = route.at(distance);
  return poseMatrix
    .makeRotationY(-p.dir)
    .multiply(pitchMatrix.makeRotationZ(p.pitch))
    .setPosition(p.x, 14 + p.y, p.z);
}
export function switchLoop() {
  active = 1 - active;
  progress = 0;
  travelTime = elapsed = 0;
  updateTrain();
  draw();
  return active;
}
function updateTrain() {
  train.forEach((g, i) =>
    pose(progress - i * 87).decompose(g.position, g.quaternion, g.scale),
  );
  // Reconstruct each emission at its original chimney position in world space.
  smoke.forEach((m, i) => {
    let age = (elapsed + i * 0.26) % 1.3,
      u = age / 1.3;
    m.position
      .set(23, 70, 0)
      .applyMatrix4(pose(progress - Math.min(travelTime, age) * 117));
    m.position.y += age * 85;
    m.position.x += age * (10 - 32 * Math.max(0, 1 - travelTime / 1.3));
    m.position.z += Math.sin(i * 4) * age * 7;
    m.scale.setScalar(4 + 18 * Math.sqrt(u));
    m.material.opacity = (1 - u * u) * Math.min(1, u * 14);
  });
}
export function show(layout) {
  if (world) {
    world.remove(vehicles);
    world.traverse((m) => {
      if (m.isMesh) {
        m.geometry.dispose();
        m.material.dispose();
      }
    });
    scene.remove(world);
  }
  model = layout;
  renderer.shadowMap.needsUpdate = true;
  seed = 123;
  for (let c of model.half) seed = (seed * 31 + c.charCodeAt(0)) | 0;
  world = group(scene);
  root = group(world);
  model.path.forEach((p, i) => {
    rail(root, p, i);
    structure(root, p, i);
  });
  batch(root);
  decor = group(world);
  landscape(decor);
  batch(decor);
  root.children[0].material.side = T.DoubleSide;
  if (!vehicles) {
    vehicles = new T.Group();
    train = [0, 1, 2].map((i) => {
      let g = group(vehicles);
      engine(g, i);
      batch(g);
      // The train moves independently of the baked sun shadows.
      g.children[0].castShadow = false;
      const contact = new T.Mesh(
        new T.CircleGeometry(1, 20),
        new T.MeshBasicMaterial({
          color: 0x382410,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
        }),
      );
      contact.rotation.x = -Math.PI / 2;
      contact.scale.set(40, 20, 1);
      contact.position.set(1, 1, 0);
      g.add(contact);
      return g;
    });
    smoke = Array.from({ length: 5 }, () => {
      const m = new T.Mesh(
        new T.SphereGeometry(1, 14, 10),
        new T.MeshBasicMaterial({
          color: 0xfffef7,
          transparent: true,
          depthWrite: false,
        }),
      );
      vehicles.add(m);
      return m;
    });
  }
  world.add(vehicles);
  active = travelTime = elapsed = 0;
  progress = model.bridge
    ? model.path.find((p) => p.id === "P").start + 185
    : model.total * 0.5 + 235;
  updateTrain();
  time = performance.now();
  markers = document.getElementById("labels");
  markers.replaceChildren(
    ...model.path.map((_, i) => {
      let b = document.createElement("b");
      b.textContent = i + 1;
      return b;
    }),
  );
  reset();
}
export function reset() {
  angle = innerWidth < 650 ? 1.34 : 0.54;
  tilt = !markers.hidden ? 1.54 : innerWidth < 650 ? 0.96 : 0.79;
  zoom = 1;
  offset = new T.Vector3();
  draw();
}
export function turn() {
  angle += Math.PI / 2;
  draw();
}
export function scale(n) {
  zoom = Math.max(0.55, Math.min(3.5, zoom * n));
  draw();
}
// Cache both colour and depth when the camera settles. Keeping depth lets
// the moving cars pass behind scenery and through the tunnel normally.
const still = new T.WebGLRenderTarget(1, 1, {
  samples: 4,
  depthTexture: new T.DepthTexture(1, 1),
  minFilter: T.NearestFilter,
  magFilter: T.NearestFilter,
});
const backdrop = new T.Mesh(
  new T.PlaneGeometry(2, 2),
  new T.ShaderMaterial({
    uniforms: {
      picture: { value: still.texture },
      depth: { value: still.depthTexture },
    },
    vertexShader: `void main(){ gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform highp sampler2D picture,depth;
 void main(){
   ivec2 p=ivec2(gl_FragCoord.xy);
   gl_FragDepth=texelFetch(depth,p,0).r;
   vec4 c=texelFetch(picture,p,0);
   gl_FragColor=vec4(linearToOutputTexel(vec4(c.rgb/max(0.001,c.a),1.)).rgb*c.a,c.a);
 }`,
    depthFunc: T.AlwaysDepth,
    blending: T.NoBlending,
  }),
);
backdrop.frustumCulled = false;
backdrop.renderOrder = -100;
backdrop.visible = false;
scene.add(backdrop);
const dialog = document.querySelector("dialog"),
  locker = document.getElementById("locker"),
  empty = document.getElementById("empty");
let dirty = false,
  ready = false;
function movingVisible(visible) {
  vehicles.visible = visible;
}
function sceneryVisible(visible) {
  floor.visible = root.visible = visible;
  decor.visible = visible && markers.hidden;
}
function renderMoving() {
  if (!ready) {
    movingVisible(false);
    renderer.setRenderTarget(still);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    movingVisible(true);
    ready = true;
  }
  sceneryVisible(false);
  backdrop.visible = true;
  renderer.render(scene, camera);
  backdrop.visible = false;
  sceneryVisible(true);
}
export function play() {
  idle = false;
  playing = !playing;
  time = performance.now();
  schedule();
  return playing;
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(tick);
}
function tick(t) {
  frame = 0;
  const animate =
    (idle || playing) &&
    markers.hidden &&
    !dialog.open &&
    locker.hidden &&
    empty.hidden;
  if (animate) {
    const dt = Math.min(Math.max(0, t - time), 100) / 1000;
    elapsed += dt * (idle ? 0.72 : 1);
    if (playing) {
      progress += dt * 117;
      travelTime += dt;
    }
    updateTrain();
  }
  time = t;
  if (dirty) {
    dirty = false;
    ready = false;
    renderView();
  } else if (animate) renderMoving();
  if (animate) schedule();
}
// Wake the loop only on changes. Rapid wheel, pointer and touch events share
// the same requestAnimationFrame as the train.
const wake = new MutationObserver(() => {
  if (model) {
    time = performance.now();
    schedule();
  }
});
for (const el of [dialog, locker, empty])
  wake.observe(el, { attributes: true, attributeFilter: ["open", "hidden"] });
export function draw() {
  if (!model) return;
  dirty = true;
  schedule();
}
function renderView() {
  if (decor.visible !== markers.hidden) renderer.shadowMap.needsUpdate = true;
  sceneryVisible(true);
  movingVisible(markers.hidden);
  let w = innerWidth,
    h = innerHeight,
    sa = Math.sin(angle),
    ca = Math.cos(angle),
    st = Math.sin(tilt),
    ct = Math.cos(tilt);
  let mx = 0,
    my = 0;
  for (let p of model.path)
    for (let t of [0, 0.25, 0.5, 0.75, 1]) {
      let { x, z, y } = point(p, t);
      mx = Math.max(mx, Math.abs(x * ca - z * sa));
      my = Math.max(
        my,
        Math.abs((x * sa + z * ca) * st - (y + (p.id === "P" ? 100 : 0)) * ct),
      );
    }
  span =
    Math.max(
      ((mx + 72) * 2) / (w * (w < 650 ? 0.97 : 0.84)),
      ((my + 75) * 2) / Math.max(180, h - (w <= 900 ? 310 : 182)),
    ) / zoom;
  let center = offset.clone();
  center.y = 25;
  camera.position
    .set(sa * ct, st, ca * ct)
    .multiplyScalar(3000)
    .add(center);
  camera.lookAt(center);
  let shift = w < 650 ? 22 : 9;
  Object.assign(camera, {
    left: (-w * span) / 2,
    right: (w * span) / 2,
    top: (h / 2 - shift) * span,
    bottom: (-h / 2 - shift) * span,
  });
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  if (!markers.hidden) {
    const used = [],
      gap = w < 600 ? 21 : 29;
    model.path.forEach((p, i) => {
      let q = point(p, 0.5),
        v = new T.Vector3(q.x, q.y + 20, q.z).project(camera);
      let x = ((v.x + 1) * w) / 2,
        y = ((1 - v.y) * h) / 2;
      const offsets = [
        [0, 0],
        [0, -1],
        [0, 1],
        [1, 0],
        [-1, 0],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ];
      for (let [a, b] of offsets) {
        if (
          used.every(
            ([u, v]) => Math.hypot(x + a * gap - u, y + b * gap - v) >= gap - 1,
          )
        ) {
          x += a * gap;
          y += b * gap;
          break;
        }
      }
      used.push([x, y]);
      markers.children[i].style.transform =
        "translate(-50%,-50%) translate(" + x + "px," + y + "px)";
    });
  }
}
function resize() {
  // Bound backing-store memory on high-DPI displays. UI text stays native.
  const ratio = Math.min(
    devicePixelRatio,
    2,
    Math.sqrt(3200000 / (innerWidth * innerHeight)),
  );
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight);
  const { width, height } = renderer.domElement;
  still.setSize(width, height);
  ready = false;
  draw();
}
resize();
window.addEventListener("resize", resize);
renderer.domElement.addEventListener("webglcontextrestored", () => {
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  draw();
});
let canvas = renderer.domElement,
  pointers = new Map();
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
};
canvas.onpointermove = (e) => {
  let prev = pointers.get(e.pointerId);
  if (!prev) return;
  pointers.set(e.pointerId, e);
  let dx = e.clientX - prev.clientX,
    dy = e.clientY - prev.clientY;
  if (pointers.size === 2) {
    let other = [...pointers.values()].find((p) => p !== e),
      dist = (p) =>
        Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY);
    scale(dist(e) / Math.max(1, dist(prev)));
    return;
  }
  if (e.buttons === 2 || e.shiftKey) {
    offset.x -=
      span * (dx * Math.cos(angle) + (dy * Math.sin(angle)) / Math.sin(tilt));
    offset.z -=
      span * (-dx * Math.sin(angle) + (dy * Math.cos(angle)) / Math.sin(tilt));
  } else {
    angle -= dx * 0.007;
    tilt = Math.max(0.38, Math.min(1.56, tilt + dy * 0.006));
  }
  draw();
};
canvas.onpointerup = canvas.onpointercancel = (e) =>
  pointers.delete(e.pointerId);
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onwheel = (e) => {
  e.preventDefault();
  scale(Math.exp(-e.deltaY * 0.0015));
};

function structure(parent, p, i) {
  if (!model.loops) return;
  const g = group(parent, p.x, p.y, p.z),
    w = p.len,
    steel = 0x2457b4,
    grey = 0x506277;
  g.rotation.y = -p.dir;
  function beam(x, y, X, Y, z, c = steel, r = 7) {
    const b = box(
      g,
      c,
      (x + X) / 2,
      (y + Y) / 2,
      z,
      Math.hypot(X - x, Y - y) + 3,
      r,
      r,
      1,
    );
    b.rotation.z = Math.atan2(Y - y, X - x);
  }
  if (
    p.y &&
    (p.id === "A" ||
      p.id === "C" ||
      p.id === "V" ||
      model.path[i - 1]?.id === "K")
  ) {
    box(g, grey, 0, -49, 0, 19, 94, 32);
    for (let y of [-92, -5]) box(g, grey, 0, y, 0, 35, 11, 60);
  }
  if (p.id === "P") {
    for (let x of [30, w - 30]) {
      box(g, steel, x, 113, 0, 13, 13, 82);
      for (let z of [-35, 35]) {
        box(g, steel, x, 10, z, 13, 216, 13);
        box(g, steel, x, -92, z, 24, 12, 21);
        box(g, yellow, x, 121, z, 14, 6, 14);
      }
    }
    for (let z of [-34, 34]) {
      box(g, steel, w / 2, 4, z, w, 16, 10);
      let top = (t) => 42 + 70 * (2 * t - 1) ** 2;
      for (let i = 0; i < 10; i++) {
        let x = 30 + i * 21;
        beam(x, top(i / 10), x + 21, top((i + 1) / 10), z);
        beam(
          x,
          i % 2 ? top(i / 10) : 10,
          x + 21,
          i % 2 ? 10 : top((i + 1) / 10),
          z,
          steel,
          5,
        );
      }
      beam(0, 10, 30, 110, z);
      beam(w - 30, 110, w, 10, z);
    }
  }
  if (p.rise) {
    for (let s of [-1, 1])
      for (let i = 0; i <= 30; i++) {
        let q = point(p, i / 30);
        let post = group(
          parent,
          q.x - s * 24 * Math.sin(q.dir),
          q.y,
          q.z + s * 24 * Math.cos(q.dir),
        );
        post.rotation.y = -q.dir;
        post.rotation.z = q.pitch;
        box(post, brown, 0, 23, 0, w / 30 + 3, 6, 5);
        if (i % 3 === 0) box(post, brown, 0, 12, 0, 5, 24, 5);
      }
  }
  if (p.id === "Q") {
    box(g, grey, w / 2, 4, 0, w - 4, 8, 131);
    for (let s of [-1, 1]) {
      box(g, grey, w / 2 + 42 * s, 18, 42 * s, 15, 36, 16);
      box(g, yellow, w / 2 + 42 * s, 56, 42 * s, 10, 66, 10).rotation.z =
        s * 0.45;
      ball(g, red, w / 2 + 42 * s, 27, 53 * s, 6);
    }
  }
  if (p.id === "U") {
    box(g, grey, w / 2, 4, 0, w, 8, 108);
    for (let z of [-39, 39]) {
      for (let x of [20, w - 20]) {
        box(g, red, x, 48, z, 38, 86, 9, 4);
        cyl(g, white, x, 51, z * 1.14, 11, 3).rotation.x = Math.PI / 2;
      }
      box(g, red, w / 2, 85, z, w, 20, 10, 4);
    }
    for (let x of [19, w - 19]) box(g, red, x, 96, 0, 39, 12, 88, 5);
    for (let z of [-32, 32]) box(g, red, w / 2, 96, z, w, 12, 24, 5);
  }
  if (p.id === "N") {
    cyl(g, grey, w / 2, 5, 0, 80, 10);
    cyl(g, navy, w / 2, 10, 0, 64, 2);
    for (let i = 0; i < 8; i++) {
      let h = group(g, w / 2, 0, 0);
      h.rotation.y = (i * Math.PI) / 4;
      box(h, grey, 71, 11, 0, 19, 4, 40);
      for (let z of [-12, 12]) box(h, navy, 71, 13.2, z, 19, 1, 5);
      ball(h, yellow, 60, 12, 26, 3);
    }
    for (let z of [-24, 24]) box(g, grey, 80, 16, z, 112, 13, 7);
  }
  if (p.id === "E") {
    let h = group(g, 22, 0, 0);
    h.rotation.y = -0.39;
    box(h, 0xeab373, 48, 6, 0, 96, 12, 41);
    for (let z of [-12, 12]) box(h, brown, 48, 13, z, 96, 1, 6);
  }
  if (p.id === "X" || p.id === "Y") {
    let h = group(g, w / 2, 0, 0);
    h.rotation.y = Math.PI / 2;
    if (model.loops.length === 1) {
      box(h, 0xeab373, 0, 6, 0, 115, 12, 41);
      for (let z of [-12, 12]) box(h, brown, 0, 13, z, 115, 1, 6);
    }
    box(g, 0xe7af6e, w / 2, 14, 0, 44, 2, 44);
    for (let z of [-12, 12]) {
      box(g, brown, w / 2, 15, z, 44, 1, 5);
      box(g, brown, w / 2 + z, 15, 0, 5, 1, 44);
    }
  }
}
