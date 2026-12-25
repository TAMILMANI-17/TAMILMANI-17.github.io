// Interactive 3D "system architecture": services, databases and the requests flowing between them.
// Shared by index.html and resume.html.
import * as THREE from 'three';

const NODES = [
  { id: 'web',       label: 'web · next.js',  p: [-1.3,  1.55,  0.25] },
  { id: 'admin',     label: 'admin · react',  p: [ 1.3,  1.55, -0.25] },
  { id: 'gw',        label: 'api-gateway',    p: [ 0,    0.55,  0], main: true },
  { id: 'auth',      label: 'auth · rbac',    p: [-2.4, -0.45, -0.45] },
  { id: 'kyc',       label: 'kyc-kyb',        p: [-1.3, -0.45,  1.0] },
  { id: 'ai',        label: 'ai · llm',       p: [ 0.15,-0.45,  1.35] },
  { id: 'leads',     label: 'leads',          p: [ 1.5, -0.45,  0.85] },
  { id: 'analytics', label: 'analytics',      p: [ 2.45,-0.45, -0.5] },
  { id: 'mongo',     label: 'mongodb',        p: [-0.75,-1.6,   0.15], db: true },
  { id: 's3',        label: 'aws s3',         p: [-2.15,-1.6,   0.85], db: true },
  { id: 'queue',     label: 'sqs',            p: [ 1.05,-1.6,   0.55], db: true },
];
const EDGES = [
  ['web', 'gw'], ['admin', 'gw'],
  ['gw', 'auth'], ['gw', 'kyc'], ['gw', 'ai'], ['gw', 'leads'], ['gw', 'analytics'],
  ['auth', 'mongo'], ['kyc', 'mongo'], ['kyc', 's3'], ['ai', 'queue'], ['leads', 'mongo'], ['leads', 'queue'], ['analytics', 'mongo'],
];
const CODE = [
  'await kyc.verify(doc)', '@UseGuards(RolesGuard)', 'git push origin main', 'db.leads.aggregate(pipeline)',
  'deploy --env=prod', 'return res.status(201)', 'jwt.verify(token)', 'npm run build', 'SELECT → MongoDB', 'queue.send(event)',
];
const PALETTE = {
  dark:  { bg: '#07080D', surface: '#10121C', line: '#C7CAE0', label: '#EDEEF6', dim: '#7A7F99', acc: '#8B8CFF', res: '#C084FC', grid: 0.08 },
  light: { bg: '#F6F6FA', surface: '#FFFFFF', line: '#0B0C14', label: '#0B0C14', dim: '#5B607A', acc: '#4F46E5', res: '#9333EA', grid: 0.10 },
};
const R = 3; // rough radius of the whole diagram at scale 1, in world units

function textTexture(text, size = 44) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const font = `500 ${size}px "Geist Mono", ui-monospace, Consolas, monospace`;
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + 16; c.height = Math.ceil(size * 1.5);
  g.font = font; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(text, 8, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { tex: t, aspect: c.width / c.height };
}

export async function mountScene(canvas, opts = {}) {
  const host = opts.host || canvas.parentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (e) { canvas.remove(); return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(PALETTE.dark.bg, 9, 17);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 1.3, 9);
  camera.lookAt(0, 0, 0);

  const root = new THREE.Group(); scene.add(root);     // placed by layout
  const sys = new THREE.Group(); root.add(sys);        // rotated by mouse / time

  // blueprint grid floor
  const grid = new THREE.GridHelper(18, 36);
  grid.material.transparent = true; grid.material.depthWrite = false;
  grid.position.y = -2.25;
  sys.add(grid);

  // nodes
  const nodes = {};
  const pickables = [];
  for (const n of NODES) {
    const g = new THREE.Group();
    g.position.set(...n.p);
    let geo, h;
    if (n.db) { geo = new THREE.CylinderGeometry(0.3, 0.3, 0.34, 40); h = 0.34; }
    else if (n.main) { geo = new THREE.BoxGeometry(1.05, 0.22, 0.7); h = 0.22; }
    else { geo = new THREE.BoxGeometry(0.8, 0.17, 0.56); h = 0.17; }
    const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.94 }));
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.8 }));
    g.add(fill, edges);
    if (n.db) {   // the classic "database" rings
      for (const y of [-0.06, 0.06]) {
        const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(
          Array.from({ length: 48 }, (_, i) => new THREE.Vector3(Math.cos(i / 48 * Math.PI * 2) * 0.3, y, Math.sin(i / 48 * Math.PI * 2) * 0.3))),
          edges.material);
        g.add(ring);
      }
    }
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), new THREE.MeshBasicMaterial());
    led.position.set(n.db ? 0 : (n.main ? 0.42 : 0.31), h / 2 + 0.03, n.db ? 0 : (n.main ? 0.26 : 0.19));
    g.add(led);
    const { tex, aspect } = textTexture(n.label);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    const lh = n.main ? 0.25 : 0.21;
    label.scale.set(lh * aspect, lh, 1);
    label.position.y = h / 2 + 0.26;
    g.add(label);
    fill.userData.id = n.id;
    pickables.push(fill);
    sys.add(g);
    nodes[n.id] = { ...n, g, fill, edges, led, label, h, hover: 0, phase: Math.random() * 6 };
  }

  // links (S-curves from the bottom of one node to the top of the next) + packets
  const links = EDGES.map(([a, b]) => {
    const A = nodes[a], B = nodes[b];
    const p0 = new THREE.Vector3(...A.p).add(new THREE.Vector3(0, -A.h / 2, 0));
    const p3 = new THREE.Vector3(...B.p).add(new THREE.Vector3(0, B.h / 2, 0));
    const dy = (p0.y - p3.y) * 0.55;
    const curve = new THREE.CubicBezierCurve3(p0, p0.clone().add(new THREE.Vector3(0, -dy, 0)), p3.clone().add(new THREE.Vector3(0, dy, 0)), p3);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.25 }));
    sys.add(line);
    return { a, b, curve, line, glow: 0 };
  });
  const packets = [];
  links.forEach((l, i) => {
    packets.push({ l, t: Math.random(), speed: 0.22 + Math.random() * 0.18, dir: 1 });
    if (i % 2 === 0) packets.push({ l, t: Math.random(), speed: 0.18 + Math.random() * 0.12, dir: -1 });
  });
  const pk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshBasicMaterial(), packets.length);
  sys.add(pk);
  const dummy = new THREE.Object3D();

  // drifting code snippets in the background
  const snippets = CODE.slice(0, 7).map((txt, i) => {
    const { tex, aspect } = textTexture(txt, 40);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    s.scale.set(0.18 * aspect, 0.18, 1);
    s.userData = { life: i / 7, speed: 0.045 + Math.random() * 0.03 };
    const place = () => s.position.set((Math.random() - 0.5) * 9, 0, -2.6 - Math.random() * 1.8);
    place(); s.userData.place = place;
    root.add(s);
    return s;
  });

  // theme
  let pal = PALETTE.dark;
  const applyTheme = () => {
    pal = document.documentElement.dataset.theme === 'light' ? PALETTE.light : PALETTE.dark;
    scene.fog.color.set(pal.bg);
    grid.material.color.set(pal.line); grid.material.opacity = pal.grid;
    for (const n of Object.values(nodes)) {
      n.fill.material.color.set(pal.surface);
      n.led.material.color.set(pal.acc);
    }
    links.forEach(l => l.line.material.color.set(pal.line));
    packets.forEach((p, i) => pk.setColorAt(i, new THREE.Color(p.dir > 0 ? pal.acc : pal.res)));
    pk.instanceColor.needsUpdate = true;
    snippets.forEach(s => s.material.color.set(pal.dim));
  };
  pk.setColorAt(0, new THREE.Color());
  applyTheme();
  window.addEventListener('themechange', applyTheme);

  // layout: use the free space next to / above the text
  const layout = opts.layout || ((w, h) => {
    const a = w / h;
    if (a >= 1.1) {
      const textRight = (w - Math.min(w, 1240)) / 2 + 32 + 840;
      const free = w - textRight - 24;
      const r = Math.max(160, Math.min(free * 0.6, h * 0.34));
      return { cx: w - Math.max(free / 2, r) - 12, cy: h * 0.42, r };
    }
    const r = Math.min(w * 0.46, 230);
    return { cx: w * 0.5, cy: 84 + Math.min(w * 0.36, 170), r };
  });
  const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const L = layout(w, h), ppu = h / visH;
    root.position.set((L.cx - w / 2) / ppu, (h / 2 - L.cy) / ppu, 0);
    root.scale.setScalar(L.r / ppu / R);
  }
  resize();
  window.addEventListener('resize', resize);

  // pointer: tilt + hover a service to light up its connections
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const ndc = new THREE.Vector2(-9, -9), ray = new THREE.Raycaster();
  let hovered = null;
  window.addEventListener('pointermove', e => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }, { passive: true });

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);

  const clock = new THREE.Clock();
  const accent = new THREE.Color(), base = new THREE.Color();
  let time = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    time += reduce ? 0 : dt;
    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;

    sys.rotation.y = -0.32 + Math.sin(time * 0.18) * 0.22 + mouse.x * 0.3;
    sys.rotation.x = 0.1 + mouse.y * 0.1;

    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    hovered = hit ? hit.object.userData.id : null;
    canvas.style.cursor = hovered ? 'pointer' : '';

    accent.set(pal.acc); base.set(pal.line);
    for (const n of Object.values(nodes)) {
      const linked = hovered && (n.id === hovered || EDGES.some(([a, b]) => (a === hovered && b === n.id) || (b === hovered && a === n.id)));
      n.hover += ((linked ? 1 : 0) - n.hover) * 0.12;
      n.edges.material.color.copy(base).lerp(accent, n.hover);
      n.label.material.color.set(pal.label).lerp(accent, n.hover);
      n.g.scale.setScalar(1 + (n.id === hovered ? 0.1 : 0) * n.hover);
      n.g.position.y = n.p[1] + Math.sin(time * 1.1 + n.phase) * 0.035;
      n.led.visible = reduce || Math.sin(time * 3 + n.phase * 2) > -0.6;
    }
    for (const l of links) {
      const on = hovered && (l.a === hovered || l.b === hovered);
      l.glow += ((on ? 1 : 0) - l.glow) * 0.12;
      l.line.material.color.copy(base).lerp(accent, l.glow);
      l.line.material.opacity = 0.22 + l.glow * 0.6;
    }
    packets.forEach((p, i) => {
      p.t = (p.t + dt * p.speed * (reduce ? 0 : 1) * (1 + p.l.glow * 1.5)) % 1;
      p.l.curve.getPointAt(p.dir > 0 ? p.t : 1 - p.t, dummy.position);
      dummy.rotation.set(time * 2 + i, time * 1.5 + i, 0);
      const k = Math.sin(p.t * Math.PI);               // fade in/out at the ends
      dummy.scale.setScalar(0.4 + k * 0.6);
      dummy.updateMatrix();
      pk.setMatrixAt(i, dummy.matrix);
    });
    pk.instanceMatrix.needsUpdate = true;
    snippets.forEach(s => {
      const u = s.userData;
      u.life += dt * u.speed * (reduce ? 0 : 1);
      if (u.life > 1) { u.life -= 1; u.place(); }
      s.position.y = -2 + u.life * 4.4;
      s.material.opacity = Math.sin(u.life * Math.PI) * 0.4;
    });
    renderer.render(scene, camera);
  }
  if (reduce) {
    frame();
    window.addEventListener('resize', frame);
    window.addEventListener('themechange', frame);
    window.addEventListener('pointermove', () => requestAnimationFrame(frame), { passive: true });
  } else {
    renderer.setAnimationLoop(() => { if (visible) frame(); });
  }
  return { renderer };
}
