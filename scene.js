/* The Living Library: the 3D world. One shop scene and one creative space per book. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/* ---------- small texture helpers ---------- */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const glowTex = canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
function wrapText(g, text, x, y, maxW, lh) { const words = text.split(' '); let line = '', lines = []; for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; } lines.push(line); lines.forEach((l, i) => g.fillText(l, x, y + i * lh)); return lines.length; }

function coverTex(b, author) {
  const [bg, deep, gold] = b.cover;
  return canvasTex(640, 928, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, bg); gr.addColorStop(1, deep); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = gold; g.lineWidth = 6; g.strokeRect(30, 30, w - 60, h - 60); g.lineWidth = 2; g.strokeRect(44, 44, w - 88, h - 88);
    const light = b.id === 'ccc';
    g.textAlign = 'center'; g.fillStyle = gold; g.font = '700 24px Inter'; g.fillText('ENGR. (DR.) JOSEPH YUSUF ONNI', w / 2, 104);
    g.font = '150px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.fillText(b.emoji, w / 2, 330);
    g.fillStyle = light ? b.ink : '#ffffff'; g.font = `800 ${b.title.length > 24 ? 50 : 76}px Fraunces`;
    const n = wrapText(g, b.title, w / 2, 470, w - 140, b.title.length > 24 ? 58 : 82);
    g.fillStyle = light ? '#3b4a63' : 'rgba(255,255,255,.82)'; g.font = 'italic 400 30px Fraunces';
    wrapText(g, b.sub, w / 2, 470 + n * (b.title.length > 24 ? 58 : 82) + 30, w - 170, 38);
    g.fillStyle = gold; g.fillRect(w / 2 - 70, h - 120, 140, 3); g.font = '700 22px Inter'; g.fillText('INTERACTIVE EDITION', w / 2, h - 80);
  });
}
function spineTex(b) {
  const [bg, deep, gold] = b.cover;
  return canvasTex(128, 928, (g, w, h) => {
    g.fillStyle = deep; g.fillRect(0, 0, w, h); g.fillStyle = gold; g.fillRect(0, 40, w, 4); g.fillRect(0, h - 44, w, 4);
    g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 2); g.fillStyle = b.id === 'ccc' ? '#f4f1e8' : '#fff'; g.font = '800 40px Fraunces'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.short, 0, 0); g.restore();
  });
}
const pagesTex = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#f3ead6'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(120,100,70,${Math.random() * 0.12})`; g.fillRect(x, 0, 1, h); } });

/* ---------- a 3D book with an opening cover ---------- */
function makeBook(b, author, W = 1, H = 1.45, D = 0.24) {
  const grp = new THREE.Group(), gold = new THREE.Color(b.cover[2]);
  const coverM = new THREE.MeshStandardMaterial({ map: coverTex(b, author), roughness: 0.55, metalness: 0.05 });
  const plain = new THREE.MeshStandardMaterial({ color: b.cover[1], roughness: 0.6 });
  const spineM = new THREE.MeshStandardMaterial({ map: spineTex(b), roughness: 0.55 });
  const pageM = new THREE.MeshStandardMaterial({ map: pagesTex, roughness: 0.9 });
  const inner = new THREE.MeshStandardMaterial({ color: '#efe4cc', roughness: 0.95, emissive: new THREE.Color(b.cover[2]), emissiveIntensity: 0 });
  const t = 0.03;
  const pages = new THREE.Mesh(new THREE.BoxGeometry(W - 0.05, H - 0.06, D - 2 * t), [pageM, pageM, pageM, pageM, inner, pageM]); pages.position.x = 0.02; grp.add(pages);
  const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, t), plain); back.position.z = -D / 2 + t / 2; grp.add(back);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(t, H, D), [plain, spineM, plain, plain, plain, plain]); spine.position.x = -W / 2; grp.add(spine);
  const hinge = new THREE.Group(); hinge.position.set(-W / 2, 0, D / 2 - t / 2); grp.add(hinge);
  const front = new THREE.Mesh(new THREE.BoxGeometry(W, H, t), [plain, plain, plain, plain, coverM, new THREE.MeshStandardMaterial({ color: '#efe4cc' })]); front.position.x = W / 2; hinge.add(front);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: gold, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(0.1, 0.1, 1); glow.position.z = D / 2 + 0.05; grp.add(glow);
  grp.userData = { hinge, glow, inner, b };
  return grp;
}

/* ---------- GPU particles ---------- */
function particles({ n = 400, box = [10, 5, 10], center = [0, 2.5, 0], color = '#ffe8b0', size = 0.05, mode = 'float', speed = 0.2, opacity = 0.8, tex = glowTex, additive = true }) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = rnd(-0.5, 0.5) * box[0]; p[i * 3 + 1] = rnd(0, 1) * box[1]; p[i * 3 + 2] = rnd(-0.5, 0.5) * box[2]; s[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const M = { float: 0, rise: 1, fall: 2, swirl: 3 }[mode];
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(color) }, uS: { value: size * 300 }, uH: { value: box[1] }, uSp: { value: speed }, uO: { value: opacity }, uTex: { value: tex }, uM: { value: M }, uPR: { value: 1 } },
    vertexShader: `attribute float seed;uniform float uT,uS,uH,uSp,uM,uPR;varying float vA;
      void main(){vec3 p=position;float t=uT*uSp*(0.5+seed);
        if(uM<0.5){p.x+=sin(t+seed*20.)*.4;p.y+=sin(t*.7+seed*9.)*.3;p.z+=cos(t*.8+seed*13.)*.4;}
        else if(uM<1.5){p.y=mod(p.y+t,uH);p.x+=sin(t*2.+seed*30.)*.25;}
        else if(uM<2.5){p.y=uH-mod(uH-p.y+t,uH);p.x+=sin(t*1.5+seed*30.)*.35;p.z+=cos(t+seed*10.)*.2;}
        else{float a=t*.5+seed*6.28;float r=length(p.xz);p.x=cos(a)*r;p.z=sin(a)*r;p.y=mod(p.y+t*.5,uH);}
        vA=smoothstep(0.,.15,p.y/uH)*smoothstep(1.,.8,p.y/uH)*(.4+.6*fract(seed*7.31));
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=uS*uPR*(.5+seed)/-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform vec3 uC;uniform float uO;uniform sampler2D uTex;varying float vA;void main(){vec4 t=texture2D(uTex,gl_PointCoord);gl_FragColor=vec4(uC,t.a*vA*uO);}`
  });
  const pts = new THREE.Points(g, m); pts.position.set(center[0], center[1] - box[1] / 2, center[2]); pts.frustumCulled = false;
  pts.userData.tick = t => { m.uniforms.uT.value = t; }; return pts;
}
function skyDome(top, mid, bottom, r = 80) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 a,b,c;varying vec3 vP;void main(){float h=vP.y;vec3 col=h>0.?mix(b,a,pow(h,.55)):mix(b,c,pow(-h,.45));gl_FragColor=vec4(col,1.);}' });
  return new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), m);
}
function glowSprite(color, scale, opacity = 0.8) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(scale, scale, 1); return s; }
function textSprite(txt, color = '#fff', px = 96) { const t = canvasTex(128, 128, g => { g.fillStyle = color; g.font = `${px}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 70); }); return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); }

/* ---------- the shop ---------- */
function buildShop(books, author) {
  const s = new THREE.Scene(); s.background = new THREE.Color('#1a120c'); s.fog = new THREE.Fog('#1a120c', 10, 26);
  const ticks = [];
  s.add(new THREE.HemisphereLight('#ffe2b8', '#2a1a10', 0.55));
  const sun = new THREE.DirectionalLight('#ffd9a0', 1.1); sun.position.set(-2, 6, -8); s.add(sun); const sunL = sun;
  // floor
  const floorT = canvasTex(1024, 1024, (g, w, h) => { for (let y = 0; y < h; y += 64) { let x = -Math.random() * 300; while (x < w) { const L = rnd(220, 420), c = 70 + Math.random() * 30; g.fillStyle = `rgb(${c + 40},${c + 10},${c - 20})`; g.fillRect(x, y, L, 62); for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(40,20,5,${Math.random() * 0.15})`; g.fillRect(x, y + Math.random() * 62, L, 1.5); } g.fillStyle = 'rgba(20,10,0,.6)'; g.fillRect(x, y, 2, 62); x += L; } g.fillStyle = 'rgba(20,10,0,.7)'; g.fillRect(0, y + 62, w, 2); } });
  floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(4, 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.55, metalness: 0.05 })); floor.rotation.x = -Math.PI / 2; s.add(floor);
  const rugT = canvasTex(512, 512, (g, w) => { const c = w / 2; [['#5a1e2b', 250], ['#c99a2e', 236], ['#3a1119', 226], ['#7a2e3b', 200], ['#c99a2e', 192], ['#4b1a24', 186]].forEach(([col, r]) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, r, 0, TAU); g.fill(); }); g.strokeStyle = 'rgba(243,220,154,.5)'; g.lineWidth = 3; for (let i = 0; i < 24; i++) { g.beginPath(); g.arc(c + Math.cos(i / 24 * TAU) * 150, c + Math.sin(i / 24 * TAU) * 150, 22, 0, TAU); g.stroke(); } });
  const rug = new THREE.Mesh(new THREE.CircleGeometry(3.6, 64), new THREE.MeshStandardMaterial({ map: rugT, roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.01; s.add(rug);
  // walls
  const wallT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#5b4030'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,230,200' : '0,0,0'},${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } });
  const wallM = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.95 });
  const mkWall = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallM); m.position.set(x, y, z); m.rotation.y = ry; s.add(m); };
  mkWall(18, 7, 0, 3.5, -6, 0); mkWall(14, 7, -8, 3.5, 0, Math.PI / 2); mkWall(14, 7, 8, 3.5, 0, -Math.PI / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(18, 14), new THREE.MeshStandardMaterial({ color: '#24170f', roughness: 1 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 6.5; s.add(ceil);
  const beamM = new THREE.MeshStandardMaterial({ color: '#3a2416', roughness: 0.8 });
  for (let x = -6; x <= 6; x += 3) { const bm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 14), beamM); bm.position.set(x, 6.3, 0); s.add(bm); }
  // arched window on the back wall with dawn light
  const hr = new Date().getHours(), TOD = hr >= 5 && hr < 8 ? 'dawn' : hr < 17 && hr >= 8 ? 'day' : hr >= 17 && hr < 19 ? 'dusk' : 'night';
  const SKY = { dawn: ['#7f9fd0', '#ffc4a0', '#ff9a6a'], day: ['#8fc3f0', '#d9ecff', '#fff1d6'], dusk: ['#3c3a78', '#d9708a', '#ffb060'], night: ['#050b24', '#0f1d48', '#1f2f5e'] }[TOD];
  const winT = canvasTex(256, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, SKY[0]); gr.addColorStop(0.55, SKY[1]); gr.addColorStop(1, SKY[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (TOD === 'night') { for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.9})`; g.fillRect(Math.random() * w, Math.random() * h * 0.8, 2, 2); } g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(w * 0.7, h * 0.22, 22, 0, TAU); g.fill(); g.fillStyle = SKY[0]; g.beginPath(); g.arc(w * 0.7 + 9, h * 0.22 - 5, 20, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a1a10'; g.lineWidth = 10; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h * 0.45); g.lineTo(w, h * 0.45); g.stroke(); });
  const winShape = new THREE.Shape(); winShape.moveTo(-1.1, 0); winShape.lineTo(-1.1, 2.4); winShape.absarc(0, 2.4, 1.1, Math.PI, 0, true); winShape.lineTo(1.1, 0); winShape.lineTo(-1.1, 0);
  const winG = new THREE.ShapeGeometry(winShape, 24); const uv = winG.attributes.uv, pos = winG.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + 1.1) / 2.2, pos.getY(i) / 3.5);
  const win = new THREE.Mesh(winG, new THREE.MeshBasicMaterial({ map: winT, toneMapped: false })); win.position.set(0, 2.2, -5.98); s.add(win);
  const sunG = glowSprite(TOD === 'night' ? '#8fb0ff' : '#ffd9a0', 6, TOD === 'night' ? 0.18 : 0.35); sunG.position.set(0, 4, -5.8); s.add(sunG);
  // god rays
  const rayT = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,225,170,.9)'); gr.addColorStop(1, 'rgba(255,225,170,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const sg = g.createLinearGradient(0, 0, w, 0); sg.addColorStop(0, 'rgba(0,0,0,1)'); sg.addColorStop(.5, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = sg; g.fillRect(0, 0, w, h); });
  const rays = [];
  for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.PlaneGeometry(rnd(0.6, 1.2), 9), new THREE.MeshBasicMaterial({ map: rayT, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    r.position.set(rnd(-0.8, 0.8), 2.6, -2.2); r.rotation.set(-0.62, rnd(-0.2, 0.2), rnd(-0.08, 0.08)); s.add(r); rays.push(r); }
  const rayK = { dawn: 1, day: 1, dusk: 0.8, night: 0.25 }[TOD]; if (TOD === 'night') rays.forEach(r => r.material.color.set('#9fb8ff'));
  ticks.push(t => rays.forEach((r, i) => { r.material.opacity = (0.07 + 0.05 * Math.sin(t * 0.4 + i * 1.7)) * rayK; }));
  // shelves with instanced spines
  const shelfM = new THREE.MeshStandardMaterial({ color: '#4a2d1a', roughness: 0.7 });
  const spinePal = ['#6b1f2a', '#1f3b5c', '#2f4a2a', '#7a5516', '#3d2466', '#e8dcc0', '#5a3a22', '#244a4a', '#8a3a22', '#1c2a3f', '#c9b48e'];
  const spines = []; const addShelf = (cx, cz, ry, width, skipMid) => {
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; s.add(g);
    for (const x of [-width / 2, width / 2]) { const side = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.2, 0.6), shelfM); side.position.set(x, 2.6, 0); g.add(side); }
    for (let y = 0.1; y <= 5.2; y += 0.85) { const sh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.07, 0.6), shelfM); sh.position.set(0, y, 0); g.add(sh);
      if (y > 5) continue; let x = -width / 2 + 0.1;
      while (x < width / 2 - 0.15) { const w = rnd(0.06, 0.14), h = rnd(0.5, 0.74); if (skipMid && Math.abs(x) < 1.6) { x += w; continue; } if (Math.random() < 0.05) { x += rnd(0.15, 0.4); continue; }
        spines.push({ g, x: x + w / 2, y: y + 0.035 + h / 2, w, h, c: spinePal[Math.floor(Math.random() * spinePal.length)], lean: Math.random() < 0.06 ? rnd(-0.25, 0.25) : 0 }); x += w + 0.005; } }
  };
  addShelf(-4.8, -5.65, 0, 4.6); addShelf(4.8, -5.65, 0, 4.6);
  addShelf(-7.65, -2.5, Math.PI / 2, 4.6); addShelf(-7.65, 2.5, Math.PI / 2, 4.6); addShelf(7.65, -2.5, -Math.PI / 2, 4.6); addShelf(7.65, 2.5, -Math.PI / 2, 4.6);
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), spines.length);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  spines.forEach((sp, i) => { sp.g.updateMatrixWorld(true); v.set(sp.x, sp.y, 0.02).applyMatrix4(sp.g.matrixWorld); q.setFromEuler(new THREE.Euler(0, sp.g.rotation.y, sp.lean)); sc.set(sp.w, sp.h, rnd(0.38, 0.48)); mtx.compose(v, q, sc); inst.setMatrixAt(i, mtx); inst.setColorAt(i, col.set(sp.c).multiplyScalar(rnd(0.7, 1.1))); });
  s.add(inst);
  // pendant lamps
  const lamps = [];
  for (const [x, z] of [[-2.6, 0.5], [2.6, 0.5], [0, -2.2]]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.2), new THREE.MeshBasicMaterial({ color: '#111' })); cord.position.set(x, 5.4, z); s.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.32, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#c99a2e', metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide })); shade.position.set(x, 4.2, z); s.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 8), new THREE.MeshBasicMaterial({ color: '#fff1c8', toneMapped: false })); bulb.position.set(x, 4.08, z); s.add(bulb);
    const gl = glowSprite('#ffcf7a', 1.6, 0.55); gl.position.copy(bulb.position); s.add(gl);
    const L = new THREE.PointLight('#ffcf8a', 6, 9, 1.6); L.position.set(x, 3.95, z); s.add(L); lamps.push(L);
  }
  ticks.push(t => lamps.forEach((L, i) => { L.intensity = 6 + Math.sin(t * 7 + i * 3) * 0.25 + Math.sin(t * 13 + i) * 0.15; }));
  // central table and pedestals
  const table = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.75, 0.14, 64), new THREE.MeshStandardMaterial({ color: '#3b2314', roughness: 0.35, metalness: 0.1 })); table.position.y = 0.72; s.add(table);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 0.72, 24), shelfM); leg.position.y = 0.36; s.add(leg);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.025, 8, 96), new THREE.MeshStandardMaterial({ color: '#c99a2e', metalness: 1, roughness: 0.25 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.79; s.add(rim);
  const heroes = [];
  books.forEach((b, i) => {
    const k = i - (books.length - 1) / 2, sp = books.length > 5 ? 0.9 : 1.08, a = k * (books.length > 5 ? 0.28 : 0.32), x = k * sp, z = 0.55 - k * k * (books.length > 5 ? 0.16 : 0.22);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.16, 32), new THREE.MeshStandardMaterial({ color: '#241510', roughness: 0.4 })); ped.position.set(x, 0.87, z); s.add(ped);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.018, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(b.cover[2]).multiplyScalar(1.6), toneMapped: false })); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.96, z); s.add(ring);
    const halo = glowSprite(b.cover[2], 1.4, 0.32); halo.position.set(x, 1.0, z); s.add(halo);
    const book = makeBook(b, author, 0.62, 0.9, 0.15); book.position.set(x, 1.55, z); book.rotation.y = -a; s.add(book);
    book.userData.base = { x, y: 1.55, z, ry: -a, i }; book.userData.ring = ring; book.userData.halo = halo; heroes.push(book);
  });
  s.add(particles({ n: 700, box: [12, 5.5, 10], center: [0, 2.75, -0.5], color: '#ffe3b0', size: 0.035, mode: 'float', speed: 0.15, opacity: 0.55 }));
  if (TOD === 'night') { sunL.color.set('#8fa8ff'); sunL.intensity = 0.4; } else if (TOD === 'dusk') sunL.color.set('#ffb48a');
  // the author's study, front left
  const study = new THREE.Group(); study.position.set(-5.2, 0, 3.7); study.rotation.y = Math.PI / 2; s.add(study);
  const woodM = new THREE.MeshStandardMaterial({ color: '#3a2214', roughness: 0.45, metalness: 0.05 }), brass = new THREE.MeshStandardMaterial({ color: '#c99a2e', metalness: 1, roughness: 0.3 });
  const srug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), new THREE.MeshStandardMaterial({ map: canvasTex(256, 196, (g, w, h) => { g.fillStyle = '#1f3b2a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c99a2e'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24); g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48); }), roughness: 1 })); srug.rotation.x = -Math.PI / 2; srug.position.y = 0.012; study.add(srug);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.95), woodM); top.position.y = 0.8; study.add(top);
  for (const [x, z] of [[-0.88, -0.4], [0.88, -0.4], [-0.88, 0.4], [0.88, 0.4]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.8, 0.07), woodM); l.position.set(x, 0.4, z); study.add(l); }
  const chairB = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.08), new THREE.MeshStandardMaterial({ color: '#5a1e2b', roughness: 0.7 })); chairB.position.set(0, 0.95, -0.95); study.add(chairB);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.55), chairB.material); seat.position.set(0, 0.5, -0.7); study.add(seat);
  const pageT = canvasTex(256, 180, (g, w, h) => { g.fillStyle = '#f6ecd6'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(60,40,20,.45)'; for (let y = 22; y < h - 14; y += 12) { g.fillRect(14, y, w / 2 - 30 - Math.random() * 20, 3); g.fillRect(w / 2 + 14, y, w / 2 - 30 - Math.random() * 20, 3); } g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(w / 2 - 2, 0, 4, h); });
  const open = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.44), [woodM, woodM, new THREE.MeshStandardMaterial({ map: pageT, roughness: 0.9, emissive: '#fff2d0', emissiveIntensity: 0.25 }), woodM, woodM, woodM]); open.position.set(-0.1, 0.86, 0.05); open.rotation.y = 0.1; study.add(open);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 8), brass); pen.rotation.set(Math.PI / 2, 0, 0.7); pen.position.set(0.32, 0.86, 0.1); study.add(pen);
  ['#5a1e2b', '#1f3b5c', '#2f4a2a', '#3d2466'].forEach((c, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.3), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })); b.position.set(0.66, 0.88 + i * 0.07, -0.18); b.rotation.y = (i % 2 ? 0.12 : -0.08); study.add(b); });
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.03, 20), brass); lampBase.position.set(-0.7, 0.855, -0.25); study.add(lampBase);
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8), brass); lampPole.position.set(-0.7, 1.06, -0.25); study.add(lampPole);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 0.13, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#1f6b3a', side: THREE.DoubleSide, roughness: 0.4, emissive: '#0c3a1c', emissiveIntensity: 0.6 })); shade.position.set(-0.7, 1.27, -0.2); study.add(shade);
  const sl = new THREE.PointLight('#ffd08a', 5, 4, 1.6); sl.position.set(-0.7, 1.18, -0.15); study.add(sl); const sg = glowSprite('#ffd08a', 0.9, 0.6); sg.position.set(-0.7, 1.15, -0.15); study.add(sg);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#2a5a7a'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9b48e'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(Math.random() * w, 20 + Math.random() * (h - 40), 8 + Math.random() * 20, 5 + Math.random() * 12, Math.random() * 3, 0, TAU); g.fill(); } }), roughness: 0.5 })); globe.position.set(0.7, 1.12, 0.25); study.add(globe);
  const portraitT = canvasTex(512, 640, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h * 0.4, 20, w / 2, h * 0.45, w * 0.8); gr.addColorStop(0, '#7a2e3b'); gr.addColorStop(1, '#2a0c12'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8c87a'; g.lineWidth = 4; g.beginPath(); g.arc(w / 2, 250, 140, 0, TAU); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(w / 2, 250, 126, 0, TAU); g.stroke();
    g.fillStyle = '#f3dc9a'; g.textAlign = 'center'; g.font = '800 120px Fraunces'; g.fillText('JYO', w / 2, 292); g.font = '700 26px Inter'; g.fillText('ENGR. (DR.)', w / 2, 470); g.font = '800 40px Fraunces'; g.fillText('Joseph Yusuf ONNI', w / 2, 520); g.font = 'italic 400 26px Fraunces'; g.fillStyle = 'rgba(255,240,210,.8)'; g.fillText('Author', w / 2, 566); });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.2, 0.06), brass); frame.position.set(0, 2.05, -1.25); study.add(frame);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.08), new THREE.MeshStandardMaterial({ map: portraitT, roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.12, emissiveMap: portraitT })); pic.position.set(0, 2.05, -1.215); study.add(pic); pic.userData.portrait = true;
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.6, 0.06), woodM); stand.position.set(0, 0.8, -1.3); study.add(stand);
  const studyGlow = glowSprite('#ffcf7a', 2.6, 0.18); studyGlow.position.set(0, 1.4, 0); study.add(studyGlow);
  study.userData.station = 'study';
  // the coming-soon shelf, far right
  const soon = new THREE.Group(); soon.position.set(6.3, 0, -4.7); soon.rotation.y = -0.8; s.add(soon);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.9, 0.7), woodM); cab.position.y = 0.45; soon.add(cab);
  const cabTop = new THREE.Mesh(new THREE.BoxGeometry(2, 0.06, 0.8), brass); cabTop.position.y = 0.92; soon.add(cabTop);
  const silk = new THREE.MeshStandardMaterial({ color: '#efe6ff', roughness: 0.35, metalness: 0.1, emissive: '#7a5cc0', emissiveIntensity: 0.25 });
  const veiled = [];
  [-0.6, 0, 0.6].forEach((x, i) => { const g = new THREE.Group(); g.position.set(x, 1.38, 0); soon.add(g);
    const v = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.42, 6, 14), silk); v.scale.set(1, 1, 0.45); g.add(v);
    const q = textSprite('?', '#f3dc9a', 100); q.scale.set(0.4, 0.4, 1); q.position.set(0, 0.62, 0.12); g.add(q); const gl = glowSprite('#b48cff', 1.3, 0.35); g.add(gl); veiled.push(g); });
  const soonL = new THREE.PointLight('#b48cff', 4, 5, 1.6); soonL.position.set(0, 2.2, 0.6); soon.add(soonL);
  const sp = particles({ n: 120, box: [2, 2.2, 1], center: [0, 2, 0], color: '#d9c2ff', size: 0.04, mode: 'rise', speed: 0.2 }); soon.add(sp); ticks.push(t => sp.userData.tick(t));
  ticks.push(t => veiled.forEach((g, i) => { g.position.y = 1.38 + Math.sin(t * 1.2 + i * 2) * 0.05; g.rotation.y = Math.sin(t * 0.5 + i) * 0.3; }));
  soon.userData.station = 'soon';
  // the Holy Bible on its lectern, front right, in a shaft of light
  const bib = new THREE.Group(); bib.position.set(5.2, 0, 3.7); bib.rotation.y = -Math.PI / 2; s.add(bib);
  const leather = new THREE.MeshStandardMaterial({ color: '#5a1220', roughness: 0.55 });
  const lbase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.12, 32), woodM); lbase.position.y = 0.06; bib.add(lbase);
  const lpost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.02, 16), woodM); lpost.position.y = 0.62; bib.add(lpost);
  const lband = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 24), brass); lband.rotation.x = Math.PI / 2; lband.position.y = 0.95; bib.add(lband);
  const desk = new THREE.Group(); desk.position.y = 1.16; desk.rotation.x = 0.38; bib.add(desk);
  desk.add(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.05, 0.74), woodM));
  const lip = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 0.04), brass); lip.position.set(0, 0.04, 0.37); desk.add(lip);
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.03, 0.66), leather); cover.position.y = 0.04; desk.add(cover);
  const holyPages = canvasTex(512, 352, (g, w, h) => { g.fillStyle = '#f8eed8'; g.fillRect(0, 0, w, h); const sh = g.createLinearGradient(w / 2 - 40, 0, w / 2 + 40, 0); sh.addColorStop(0, 'rgba(120,80,30,0)'); sh.addColorStop(0.5, 'rgba(120,80,30,.35)'); sh.addColorStop(1, 'rgba(120,80,30,0)'); g.fillStyle = sh; g.fillRect(w / 2 - 40, 0, 80, h);
    g.fillStyle = '#7a1e2b'; g.font = '700 26px Fraunces'; g.textAlign = 'center'; g.fillText('GENESIS', w / 4, 46); g.fillText('JOHN', w * 3 / 4, 46); g.font = '800 54px Fraunces'; g.fillText('I', w / 4 - 92, 110); g.fillText('I', w * 3 / 4 - 92, 110);
    g.fillStyle = 'rgba(50,30,15,.55)'; for (let side = 0; side < 2; side++) for (let y = 74; y < h - 18; y += 13) { const x0 = side ? w / 2 + 26 : 24, x1 = side ? w - 24 : w / 2 - 26, ind = y < 120 ? 36 : 0; for (let x = x0 + ind; x < x1 - 6;) { const ww = 6 + Math.random() * 26; g.fillRect(x, y, Math.min(ww, x1 - x), 4); x += ww + 5; } } });
  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.6), [leather, leather, new THREE.MeshStandardMaterial({ map: holyPages, roughness: 0.85, emissive: '#fff0c8', emissiveIntensity: 0.35, emissiveMap: holyPages }), leather, leather, leather]); pages.position.y = 0.075; desk.add(pages);
  const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.42), new THREE.MeshStandardMaterial({ color: '#b3122e', side: THREE.DoubleSide, roughness: 0.5 })); ribbon.position.set(0.04, -0.12, 0.33); ribbon.rotation.x = -0.38; desk.add(ribbon);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 4.6, 40, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe6a8', transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.y = 3.3; bib.add(beam);
  const bglow = glowSprite('#ffe1a0', 2.4, 0.5); bglow.position.set(0, 1.35, 0); bib.add(bglow);
  const bL = new THREE.PointLight('#ffdc96', 6, 5, 1.6); bL.position.set(0, 2.4, 0.4); bib.add(bL);
  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.012, 8, 64), new THREE.MeshBasicMaterial({ color: '#ffe8b0', toneMapped: false })); halo2.position.set(0, 2.05, 0); bib.add(halo2);
  const cross = textSprite('✝', '#f3dc9a', 100); cross.scale.set(0.36, 0.36, 1); cross.position.set(0, 2.05, 0); bib.add(cross);
  const bp = particles({ n: 140, box: [1.4, 3, 1.4], center: [0, 2.2, 0], color: '#ffe3a0', size: 0.035, mode: 'rise', speed: 0.18 }); bib.add(bp); ticks.push(t => bp.userData.tick(t));
  ticks.push(t => { halo2.rotation.y = t * 0.6; halo2.position.y = cross.position.y = 2.05 + Math.sin(t * 0.9) * 0.05; beam.material.opacity = 0.08 + Math.sin(t * 0.7) * 0.02; bglow.material.opacity = 0.45 + Math.sin(t * 1.1) * 0.06; });
  bib.userData.station = 'bible';
  // the hymn book on a pipe organ, back left, its pipes glowing as music rises
  const org = new THREE.Group(); org.position.set(-6.3, 0, -4.7); org.rotation.y = 0.8; s.add(org);
  const gold = new THREE.MeshStandardMaterial({ color: '#d8b25a', roughness: 0.28, metalness: 0.85, emissive: '#5a3c08', emissiveIntensity: 0.35 });
  const cons = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.95, 0.75), woodM); cons.position.set(0, 0.48, 0.35); org.add(cons);
  const keys = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.26), new THREE.MeshStandardMaterial({ color: '#f6f0e2', roughness: 0.4 })); keys.position.set(0, 0.98, 0.58); org.add(keys);
  const keys2 = keys.clone(); keys2.position.set(0, 1.06, 0.46); org.add(keys2);
  const ostand = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.03), woodM); ostand.position.set(0, 1.3, 0.3); ostand.rotation.x = -0.25; org.add(ostand);
  const hymnPage = canvasTex(256, 176, (g, w, h) => { g.fillStyle = '#f8eed8'; g.fillRect(0, 0, w, h); g.fillStyle = '#3b2a6b'; g.font = '700 18px Fraunces'; g.textAlign = 'center'; g.fillText('HYMNS', w / 2, 26);
    g.strokeStyle = 'rgba(40,25,70,.6)'; g.lineWidth = 1; for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) { const y = 44 + k * 44 + i * 5; g.beginPath(); g.moveTo(14, y); g.lineTo(w - 14, y); g.stroke(); }
    g.fillStyle = 'rgba(40,25,70,.85)'; for (let k = 0; k < 3; k++) for (let x = 26; x < w - 20; x += 17) { const y = 44 + k * 44 + Math.floor(Math.random() * 6) * 2.5; g.beginPath(); g.ellipse(x, y, 4, 3, -0.4, 0, 7); g.fill(); g.fillRect(x + 3, y - 14, 1.2, 14); } });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.38), new THREE.MeshStandardMaterial({ map: hymnPage, emissive: '#fff0c8', emissiveIntensity: 0.3, emissiveMap: hymnPage })); sheet.position.set(0, 1.3, 0.32); sheet.rotation.x = -0.25; org.add(sheet);
  const oback = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.5, 0.5), woodM); oback.position.set(0, 1.18, -0.15); org.add(oback);
  const pipes = [];
  for (let i = -7; i <= 7; i++) { const hgt = 1.2 + (7 - Math.abs(i)) * 0.2 + (Math.abs(i) % 2) * 0.12, r = 0.055 - Math.abs(i) * 0.0018;
    const pp = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hgt, 16), gold); pp.position.set(i * 0.135, 1.43 + hgt / 2, -0.15); org.add(pp);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(r * 1.2, 0.06, 0.01), new THREE.MeshBasicMaterial({ color: '#1a0f05' })); mouth.position.set(i * 0.135, 1.6, -0.15 + r); org.add(mouth); pipes.push(pp); }
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 8, 64), new THREE.MeshBasicMaterial({ color: '#e8d6ff', toneMapped: false })); crown.position.set(0, 3.45, -0.1); org.add(crown);
  const noteS = textSprite('🎶', '#f3dc9a', 100); noteS.scale.set(0.4, 0.4, 1); noteS.position.set(0, 3.45, -0.1); org.add(noteS);
  const oglow = glowSprite('#c9a6ff', 2.6, 0.45); oglow.position.set(0, 2.2, -0.2); org.add(oglow);
  const oL = new THREE.PointLight('#e0c8ff', 5, 5, 1.6); oL.position.set(0, 2.6, 0.8); org.add(oL);
  const op = particles({ n: 130, box: [2, 2.4, 1], center: [0, 2.6, -0.1], color: '#efd9ff', size: 0.04, mode: 'rise', speed: 0.22 }); org.add(op); ticks.push(t => op.userData.tick(t));
  ticks.push(t => { gold.emissiveIntensity = 0.3 + Math.sin(t * 1.3) * 0.12; crown.rotation.y = t * 0.6; crown.position.y = noteS.position.y = 3.45 + Math.sin(t * 0.9 + 1) * 0.05; oglow.material.opacity = 0.4 + Math.sin(t * 1.1) * 0.06; });
  org.userData.station = 'hymns';
  ticks.push(t => s.children.forEach(o => o.userData.tick && o.userData.tick(t)));
  return { scene: s, heroes, stations: { study, soon, bible: bib, hymns: org }, tick: t => ticks.forEach(f => f(t)), bg: '#1a120c', tod: TOD };
}

/* ---------- the creative spaces, one for each book ---------- */
const SPACES = {
  celestial(b) { // the Constitution: heavenly light, a scroll above the clouds and seven lamps
    const s = new THREE.Scene(); s.add(skyDome('#0d2a5a', '#7fb0e8', '#f6f1e2')); s.fog = new THREE.Fog('#cfe0f5', 14, 60);
    s.add(new THREE.HemisphereLight('#ffffff', '#9fb8d8', 1.4)); const d = new THREE.DirectionalLight('#fff2d0', 2); d.position.set(3, 8, 4); s.add(d);
    const cloudM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#dde8f8', emissiveIntensity: 0.25 });
    const cl = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), cloudM, 260), m = new THREE.Matrix4();
    for (let i = 0; i < 260; i++) { const r = rnd(1.5, 30), a = rnd(0, TAU), sc = rnd(0.8, 2.6); m.compose(new THREE.Vector3(Math.cos(a) * r, rnd(-3.4, -2.2) - (r > 4 && r < 11 ? 1.2 : 0), Math.sin(a) * r), new THREE.Quaternion(), new THREE.Vector3(sc * 1.6, sc * 0.6, sc)); cl.setMatrixAt(i, m); }
    s.add(cl);
    const pillarT = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,248,220,.9)'); gr.addColorStop(1, 'rgba(255,248,220,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 14, 16, 1, true), new THREE.MeshBasicMaterial({ map: pillarT, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      p.position.set(Math.cos(a) * 4.2, 6, Math.sin(a) * 4.2); s.add(p);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.7, 16), new THREE.MeshStandardMaterial({ color: '#fbf6ea' })); lamp.position.set(Math.cos(a) * 4.2, -0.2, Math.sin(a) * 4.2); s.add(lamp);
      const f = glowSprite('#ffd27a', 0.9, 0.95); f.position.set(Math.cos(a) * 4.2, 0.3, Math.sin(a) * 4.2); f.userData.flick = i; s.add(f); }
    const scroll = new THREE.Group(); scroll.position.set(0, 1.6, 0); scroll.scale.setScalar(1.25); s.add(scroll);
    const parch = canvasTex(1024, 640, (g, w, h) => { g.fillStyle = '#f4ead2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(120,90,40,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 4, 4); } g.fillStyle = '#1f4f8f'; g.textAlign = 'center'; g.font = '800 64px Fraunces'; g.fillText('THE CONSTITUTION', w / 2, 120); g.fillStyle = '#7a5516'; g.font = 'italic 400 34px Fraunces'; g.fillText('of the Celestial Church of Christ', w / 2, 172); g.fillStyle = 'rgba(60,50,30,.55)'; for (let y = 230; y < h - 60; y += 34) g.fillRect(120, y, w - 240 - Math.random() * 200, 8); });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2), new THREE.MeshStandardMaterial({ map: parch, side: THREE.DoubleSide, roughness: 0.9, emissive: '#fff4d8', emissiveIntensity: 0.25 })); scroll.add(sheet);
    for (const y of [1.05, -1.05]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.5, 24), new THREE.MeshStandardMaterial({ color: '#c99a2e', metalness: 1, roughness: 0.3 })); rod.rotation.z = Math.PI / 2; rod.position.y = y; scroll.add(rod); }
    const halo = glowSprite('#fff3c8', 7, 0.45); halo.position.set(0, 1.6, -0.5); s.add(halo);
    s.add(particles({ n: 500, box: [14, 10, 14], center: [0, 4, 0], color: '#fff4d0', size: 0.06, mode: 'rise', speed: 0.25 }));
    return { scene: s, cam: { r: 7, y: 2.4, ty: 1.6, sp: 0.05, arc: 0.5 }, tick(t) { scroll.position.y = 1.6 + Math.sin(t * 0.8) * 0.12; scroll.rotation.y = Math.sin(t * 0.3) * 0.25; s.traverse(o => { if (o.userData.flick != null) { const k = 0.85 + Math.sin(t * 9 + o.userData.flick) * 0.08 + Math.sin(t * 23 + o.userData.flick * 3) * 0.05; o.scale.set(0.9 * k, 1.2 * k, 1); } o.userData.tick && o.userData.tick(t); }); } };
  },
  kingdom(b) { // Kingdom Principles: a royal hall, a throne and a floating crown
    const s = new THREE.Scene(); s.background = new THREE.Color('#120a1e'); s.fog = new THREE.Fog('#120a1e', 8, 34);
    s.add(new THREE.HemisphereLight('#c9a8ff', '#1a0f2a', 0.6));
    const floorT = canvasTex(512, 512, (g, w) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#2a1844' : '#e9e0cc'; g.fillRect(x * 64, y * 64, 64, 64); } }); floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(6, 6);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.25, metalness: 0.2 })); fl.rotation.x = -Math.PI / 2; s.add(fl);
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(2, 20), new THREE.MeshStandardMaterial({ color: '#8a1c2a', roughness: 0.9 })); carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, 0.01, 4); s.add(carpet);
    const goldM = new THREE.MeshStandardMaterial({ color: '#d9b45a', metalness: 1, roughness: 0.22 });
    const marble = new THREE.MeshStandardMaterial({ color: '#efe7d6', roughness: 0.4 });
    for (let z = -6; z <= 10; z += 4) for (const x of [-4, 4]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 9, 24), marble); c.position.set(x, 4.5, z); s.add(c); const cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 1.1), goldM); cap.position.set(x, 9, z); s.add(cap);
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.4), new THREE.MeshStandardMaterial({ map: canvasTex(128, 360, (g, w, h) => { g.fillStyle = '#3d2466'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9b45a'; g.fillRect(8, 8, w - 16, 4); g.font = '80px serif'; g.textAlign = 'center'; g.fillText('👑', w / 2, h / 2 + 20); g.beginPath(); g.moveTo(0, h); g.lineTo(w / 2, h - 40); g.lineTo(w, h); g.fill(); }), side: THREE.DoubleSide, roughness: 0.8 })); ban.position.set(x * 0.86, 6, z); ban.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2; s.add(ban); }
    for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(5 - i * 0.8, 0.3, 1.2), marble); st.position.set(0, 0.15 + i * 0.3, -6 + i * -0.6); s.add(st); }
    const throne = new THREE.Group(); throne.position.set(0, 1.2, -8.2); s.add(throne);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 1.3), new THREE.MeshStandardMaterial({ color: '#5b2a8c', roughness: 0.6 })); seat.position.y = 0.6; throne.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3, 0.3), goldM); back.position.set(0, 1.9, -0.55); throne.add(back);
    const crown = new THREE.Group(); crown.position.set(0, 5.2, -7); s.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.95, 0.55, 48, 1, true), goldM); crown.add(band);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 12), goldM); sp.position.set(Math.cos(a) * 0.9, 0.6, Math.sin(a) * 0.9); crown.add(sp);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshStandardMaterial({ color: i % 2 ? '#c0182f' : '#1f6fd1', metalness: 0.3, roughness: 0.1, emissive: i % 2 ? '#5a0010' : '#0a2a60' })); gem.position.set(Math.cos(a) * 0.9, 1.0, Math.sin(a) * 0.9); crown.add(gem); }
    const cg = glowSprite('#ffd98a', 5, 0.5); cg.position.copy(crown.position); s.add(cg);
    const L = new THREE.PointLight('#ffd98a', 40, 18, 1.5); L.position.set(0, 6, -5); s.add(L);
    const L2 = new THREE.SpotLight('#e8d0ff', 60, 30, 0.5, 0.6, 1.2); L2.position.set(0, 12, 4); L2.target.position.set(0, 0, -6); s.add(L2, L2.target);
    s.add(particles({ n: 500, box: [14, 10, 18], center: [0, 5, -1], color: '#ffd98a', size: 0.05, mode: 'fall', speed: 0.35 }));
    return { scene: s, cam: { r: 9, y: 2.6, ty: 3, sp: 0.04, cz: -3, arc: 0.45 }, tick(t) { crown.rotation.y = t * 0.4; crown.position.y = 5.2 + Math.sin(t) * 0.15; s.children.forEach(o => o.userData.tick && o.userData.tick(t)); } };
  },
  field(b) { // Seeds of Increase: a swaying wheat field at sunrise
    const s = new THREE.Scene(); s.add(skyDome('#4f86c6', '#ffd29a', '#c98a3a')); s.fog = new THREE.Fog('#f4c88e', 10, 45);
    s.add(new THREE.HemisphereLight('#ffe6b8', '#5a4020', 1.2));
    const sunS = glowSprite('#fff0b8', 18, 0.9); sunS.position.set(0, 3, -40); s.add(sunS); const sunC = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), new THREE.MeshBasicMaterial({ color: '#fff6d0', toneMapped: false })); sunC.position.set(0, 3, -42); s.add(sunC);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: '#6b5226', roughness: 1 })); ground.rotation.x = -Math.PI / 2; s.add(ground);
    const N = 9000, geo = new THREE.ConeGeometry(0.035, 1, 3, 4); geo.translate(0, 0.5, 0);
    const mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } },
      vertexShader: `uniform float uT;varying float vH;varying vec3 vW;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vH=position.y;float k=position.y*position.y;w.x+=sin(uT*1.6+w.x*.35+w.z*.25)*.28*k;w.z+=cos(uT*1.2+w.x*.2)*.12*k;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying float vH;varying vec3 vW;void main(){vec3 c=mix(vec3(.45,.32,.12),vec3(1.,.82,.42),vH);c=mix(c,vec3(1.,.93,.7),smoothstep(.85,1.,vH));float d=length(vW.xz);c=mix(c,vec3(.96,.78,.55),smoothstep(12.,40.,d));gl_FragColor=vec4(c,1.);}` });
    const wheat = new THREE.InstancedMesh(geo, mat, N), m = new THREE.Matrix4();
    for (let i = 0; i < N; i++) { let x = rnd(-30, 30), z = rnd(-38, 12); if (Math.abs(x) < 0.7 && z > -20) x += Math.sign(x || 1) * 0.8; const h = rnd(0.8, 1.3); m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-0.12, 0.12), rnd(0, TAU), rnd(-0.12, 0.12))), new THREE.Vector3(1, h, 1)); wheat.setMatrixAt(i, m); }
    wheat.frustumCulled = false; s.add(wheat);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 40), new THREE.MeshStandardMaterial({ color: '#a88a5a', roughness: 1 })); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.01, -8); s.add(path);
    const tree = new THREE.Group(); tree.position.set(5, 0, -10); s.add(tree);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.35, 3, 8), new THREE.MeshStandardMaterial({ color: '#4a3020' })); trunk.position.y = 1.5; tree.add(trunk);
    for (let i = 0; i < 6; i++) { const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(1, 1.5), 1), new THREE.MeshStandardMaterial({ color: '#4f7a2a', roughness: 0.9, flatShading: true })); lf.position.set(rnd(-1, 1), rnd(3, 4.2), rnd(-1, 1)); tree.add(lf); }
    s.add(particles({ n: 400, box: [16, 6, 16], center: [0, 3, -4], color: '#fff0c0', size: 0.06, mode: 'rise', speed: 0.18 }));
    return { scene: s, cam: { r: 6, y: 1.7, ty: 1.4, sp: 0.03, cz: -2, arc: 0.35 }, tick(t) { mat.uniforms.uT.value = t; s.children.forEach(o => o.userData.tick && o.userData.tick(t)); } };
  },
  temple(b) { // Built by Wisdom: seven pillars rise at dawn
    const s = new THREE.Scene(); s.add(skyDome('#3b2a4f', '#f3b88c', '#7a4a3a')); s.fog = new THREE.Fog('#d99a7a', 14, 50);
    s.add(new THREE.HemisphereLight('#ffe2c8', '#3a2018', 1)); const d = new THREE.DirectionalLight('#ffd0a0', 2.4); d.position.set(-6, 6, 8); s.add(d);
    const sunS = glowSprite('#ffe2b0', 16, 0.8); sunS.position.set(0, 4, -30); s.add(sunS);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: '#8a5a3a', roughness: 1 })); ground.rotation.x = -Math.PI / 2; s.add(ground);
    const marble = new THREE.MeshStandardMaterial({ color: '#f4ead7', roughness: 0.45 }), roof = new THREE.MeshStandardMaterial({ color: '#5a1e2b', roughness: 0.6 }), goldM = new THREE.MeshStandardMaterial({ color: '#e8c87a', metalness: 1, roughness: 0.3 });
    for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(9 - i * 0.6, 0.3, 4 - i * 0.4), marble); st.position.set(0, 0.15 + i * 0.3, -4); s.add(st); }
    const pillars = []; for (let i = 0; i < 7; i++) { const x = -3.6 + i * 1.2; const g = new THREE.Group(); g.position.set(x, 0.9, -3.4); s.add(g);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4, 20), marble); c.position.y = 2; g.add(c); const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.62), marble); cap.position.y = 4.05; g.add(cap);
      g.scale.y = 0.001; pillars.push(g); }
    const top = new THREE.Group(); top.position.set(0, 5.05, -3.4); s.add(top);
    const arch = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.4, 1.2), marble); top.add(arch);
    const tri = new THREE.Shape(); tri.moveTo(-4.3, 0); tri.lineTo(0, 1.5); tri.lineTo(4.3, 0); tri.lineTo(-4.3, 0);
    const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 1.1, bevelEnabled: false }), roof); ped.position.set(0, 0.2, -0.55); top.add(ped);
    const emb = glowSprite('#ffd98a', 1.6, 0.9); emb.position.set(0, 0.9, 0.7); top.add(emb);
    top.visible = false;
    const path = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 30), new THREE.MeshStandardMaterial({ color: '#c9a37a', roughness: 1 })); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.02, 12); s.add(path);
    for (let z = 0; z < 26; z += 3) for (const x of [-1.3, 1.3]) { const lamp = glowSprite('#ffcf7a', 0.7, 0.9); lamp.position.set(x, 0.5, z); s.add(lamp); }
    s.add(particles({ n: 400, box: [16, 8, 16], center: [0, 4, -2], color: '#ffe2b0', size: 0.05, mode: 'float', speed: 0.2 }));
    let born = null;
    return { scene: s, cam: { r: 11, y: 2.6, ty: 2.6, sp: 0.035, cz: -3, arc: 0.5 }, enter() { born = null; pillars.forEach(p => p.scale.y = 0.001); top.visible = false; },
      tick(t) { if (born == null) born = t; const e = t - born; pillars.forEach((p, i) => { p.scale.y = Math.max(0.001, ease(Math.min(1, Math.max(0, (e - 0.3 - i * 0.28) / 0.9)))); }); top.visible = e > 2.6; if (top.visible) top.position.y = 5.05 + Math.max(0, 1 - (e - 2.6) / 0.6) * 1.5; s.children.forEach(o => o.userData.tick && o.userData.tick(t)); } };
  },
  throne(b) { // The Incense That Refuses to Fall: a midnight throne room, an emerald rainbow, a golden altar whose incense never falls, and the elders' crowns
    const s = new THREE.Scene(); s.add(skyDome('#05061a', '#1b1440', '#3b2a7a')); s.fog = new THREE.Fog('#120c30', 12, 46);
    s.add(new THREE.HemisphereLight('#a99cff', '#120c30', 0.45));
    const stars = particles({ n: 900, box: [60, 24, 60], center: [0, 14, -10], color: '#ffffff', size: 0.07, mode: 'float', speed: 0.03, opacity: 0.9 }); s.add(stars);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ color: '#1a1640', roughness: 0.08, metalness: 0.6 })); fl.rotation.x = -Math.PI / 2; s.add(fl);
    const sea = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.5, 96), new THREE.MeshBasicMaterial({ color: '#9fd8ff', transparent: true, opacity: 0.35, toneMapped: false })); sea.rotation.x = -Math.PI / 2; sea.position.y = 0.01; s.add(sea);
    // the rainbow round about the throne, like an emerald
    const bow = new THREE.Group(); bow.position.set(0, 3.4, -4.2); s.add(bow);
    ['#2e9e6a', '#3fbf7f', '#7fd0ff', '#b48aff', '#ff8fb1', '#ffd27a'].forEach((c, i) => { const r = new THREE.Mesh(new THREE.TorusGeometry(3.3 - i * 0.12, 0.05, 8, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.4), transparent: true, opacity: 0.75, toneMapped: false })); bow.add(r); });
    const throneGlow = glowSprite('#fff3c8', 5.5, 0.55); throneGlow.position.set(0, 3.4, -4.4); s.add(throneGlow);
    const goldM = new THREE.MeshStandardMaterial({ color: '#e0b44e', metalness: 1, roughness: 0.25, emissive: '#5a3a08', emissiveIntensity: 0.35 });
    // the golden altar
    const altar = new THREE.Group(); altar.position.set(0, 0, -1.4); s.add(altar);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 1.2), goldM); base.position.y = 0.07; altar.add(base);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.9), goldM); body.position.y = 0.6; altar.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 1.1), goldM); top.position.y = 1.1; altar.add(top);
    for (const [x, z] of [[-0.82, -0.48], [0.82, -0.48], [-0.82, 0.48], [0.82, 0.48]]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 12), goldM); h.position.set(x, 1.26, z); altar.add(h); }
    const flame = glowSprite('#ffb347', 1.1, 1), core = glowSprite('#bfe0ff', 0.42, 1), halo = glowSprite('#ffd27a', 3.2, 0.5); flame.position.set(0, 1.55, 0); core.position.set(0, 1.42, 0); halo.position.set(0, 1.5, 0); altar.add(halo, flame, core);
    const L = new THREE.PointLight('#ffb860', 30, 12, 1.6); L.position.set(0, 1.9, -1.1); s.add(L);
    // the incense that refuses to fall
    const smoke = particles({ n: 420, box: [0.6, 7, 0.6], center: [0, 5.2, -1.4], color: '#efe6ff', size: 0.24, mode: 'rise', speed: 0.3, opacity: 0.26 }); s.add(smoke);
    const smoke2 = particles({ n: 160, box: [1.6, 9, 1.6], center: [0, 6, -1.6], color: '#ffe3b0', size: 0.12, mode: 'rise', speed: 0.22, opacity: 0.4 }); s.add(smoke2);
    // twenty-four crowns laid in a ring, and white-robed worshippers keeping watch
    const crowns = [];
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, c = new THREE.Group(); c.position.set(Math.cos(a) * 4.2, 0.18, -1.4 + Math.sin(a) * 2.4);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.1, 16, 1, true), goldM); c.add(band);
      for (let k = 0; k < 5; k++) { const p = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), goldM); const q = k / 5 * TAU; p.position.set(Math.cos(q) * 0.16, 0.1, Math.sin(q) * 0.16); c.add(p); }
      c.rotation.z = rnd(-0.5, 0.5); s.add(c); crowns.push(c); const g = glowSprite('#ffd27a', 0.6, 0.4); g.position.copy(c.position); s.add(g); }
    const robe = new THREE.MeshStandardMaterial({ color: '#f6f7fb', roughness: 0.75, emissive: '#c8c8ff', emissiveIntensity: 0.12 }), skin = new THREE.MeshStandardMaterial({ color: '#6b4128', roughness: 0.6 });
    const people = [];
    for (let i = 0; i < 10; i++) { const side = i < 5 ? -1 : 1, j = i % 5, p = new THREE.Group(); p.position.set(side * (2.2 + j * 0.62), 0, -1.9 - j * 0.42); p.scale.setScalar(0.82); p.rotation.y = side * -0.9;
      const r = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.2, 16), robe); r.position.y = 0.6; p.add(r); const h = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), skin); h.position.y = 1.3; p.add(h);
      if (j % 2) { for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.42, 8), robe); arm.position.set(sx * 0.17, 1.42, 0); arm.rotation.z = sx * -0.45; p.add(arm); } }
      s.add(p); people.push(p); }
    // a bell overhead
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 12, 0, TAU, 0, Math.PI / 1.7), new THREE.MeshStandardMaterial({ color: '#c9cdd6', metalness: 1, roughness: 0.3, side: THREE.DoubleSide })); bell.position.set(3.4, 4.6, -2.6); s.add(bell);
    const motes = particles({ n: 300, box: [14, 8, 12], center: [0, 4, -2], color: '#d9c2ff', size: 0.045, mode: 'float', speed: 0.15 }); s.add(motes);
    return { scene: s, cam: { r: 7.6, y: 2.3, ty: 2.1, sp: 0.03, cz: -1.6, arc: 0.45 }, tick(t) {
      const k = 1 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.05; flame.scale.set(0.9 * k, 1.35 * k, 1); core.scale.set(0.32 * k, 0.5 * k, 1); L.intensity = 30 + Math.sin(t * 8) * 2;
      bow.rotation.z = t * 0.05; throneGlow.material.opacity = 0.5 + Math.sin(t * 0.8) * 0.08; bell.rotation.z = Math.sin(t * 1.3) * 0.18;
      crowns.forEach((c, i) => { c.position.y = 0.18 + Math.max(0, Math.sin(t * 0.6 + i * 0.5)) * 0.06; });
      people.forEach((p, i) => { p.children[0].rotation.x = Math.max(0, Math.sin(t * 0.4 + i)) * 0.12; });
      s.children.forEach(o => o.userData.tick && o.userData.tick(t)); } };
  },
  candles(b) { // Songs in White: a white sanctuary at night, seven candles, incense and song
    const s = new THREE.Scene(); s.background = new THREE.Color('#0b1428'); s.fog = new THREE.Fog('#0b1428', 9, 30);
    s.add(new THREE.HemisphereLight('#9fb8e8', '#0b1428', 0.3));
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: '#7d8aa3', roughness: 0.3, metalness: 0.15 })); fl.rotation.x = -Math.PI / 2; s.add(fl);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), new THREE.MeshStandardMaterial({ color: '#9aa8c0', roughness: 0.9 })); wall.position.set(0, 6, -7); s.add(wall);
    const winT = canvasTex(128, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9cc0f0'); gr.addColorStop(1, '#3a5f9f'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = '#f3dc9a'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); });
    for (const x of [-6, -3.4, 3.4, 6]) { const sh = new THREE.Shape(); sh.moveTo(-0.6, 0); sh.lineTo(-0.6, 2.4); sh.absarc(0, 2.4, 0.6, Math.PI, 0, true); sh.lineTo(0.6, 0); const g = new THREE.ShapeGeometry(sh, 16); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + 0.6) / 1.2, p.getY(i) / 3);
      const w = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: winT, toneMapped: false })); w.position.set(x, 3, -6.95); s.add(w); const gl = glowSprite('#8fb4f0', 3, 0.25); gl.position.set(x, 4.2, -6.8); s.add(gl); }
    const altar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.1, 1.4), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 })); altar.position.set(0, 0.55, -4.5); s.add(altar);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.06, 1.5), new THREE.MeshStandardMaterial({ color: '#f3dc9a', metalness: 0.6, roughness: 0.4 })); cloth.position.set(0, 1.12, -4.5); s.add(cloth);
    const goldM = new THREE.MeshStandardMaterial({ color: '#e8c87a', metalness: 1, roughness: 0.3 });
    const cv = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), goldM); cv.position.set(0, 2.5, -5); s.add(cv); const chz = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.12), goldM); chz.position.set(0, 2.85, -5); s.add(chz);
    const flames = []; for (let i = 0; i < 7; i++) { const x = -2.1 + i * 0.7, h = 0.5 + (3 - Math.abs(i - 3)) * 0.12;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, h, 16), new THREE.MeshStandardMaterial({ color: '#fffdf6', roughness: 0.7, emissive: '#ffe9c0', emissiveIntensity: 0.15 })); c.position.set(x, 1.15 + h / 2, -4.5); s.add(c);
      const f = glowSprite('#ffc65a', 0.55, 1); f.position.set(x, 1.2 + h + 0.12, -4.5); s.add(f); const core = glowSprite('#fff6dc', 0.18, 1); core.position.copy(f.position); s.add(core); flames.push([f, core, i]); }
    const L = new THREE.PointLight('#ffc070', 26, 12, 1.6); L.position.set(0, 2.2, -3.6); s.add(L);
    const smoke = particles({ n: 260, box: [1.2, 5, 1.2], center: [2.9, 3.4, -4.1], color: '#c8d0e0', size: 0.25, mode: 'rise', speed: 0.22, opacity: 0.22 }); s.add(smoke);
    const censer = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), goldM); censer.position.set(2.9, 1.3, -4.1); s.add(censer);
    const notes = []; for (let i = 0; i < 18; i++) { const n = textSprite(['♪', '♫', '♩', '♬'][i % 4], '#f3dc9a'); n.scale.set(0.5, 0.5, 1); n.userData = { x: rnd(-5, 5), z: rnd(-5, 2), sp: rnd(0.2, 0.45), ph: rnd(0, 10) }; s.add(n); notes.push(n); }
    s.add(particles({ n: 300, box: [14, 7, 12], center: [0, 3.5, -2], color: '#cfe0ff', size: 0.04, mode: 'float', speed: 0.15 }));
    return { scene: s, cam: { r: 7.5, y: 2.1, ty: 1.8, sp: 0.03, cz: -2.5, arc: 0.45 }, tick(t) {
      flames.forEach(([f, c, i]) => { const k = 1 + Math.sin(t * 11 + i * 2) * 0.08 + Math.sin(t * 27 + i) * 0.05; f.scale.set(0.42 * k, 0.62 * k, 1); c.scale.set(0.14 * k, 0.22 * k, 1); });
      L.intensity = 26 + Math.sin(t * 9) * 1.5; notes.forEach(n => { const u = n.userData, y = ((t * u.sp + u.ph) % 6); n.position.set(u.x + Math.sin(t * 0.7 + u.ph) * 0.4, 0.8 + y, u.z); n.material.opacity = Math.min(1, y) * Math.max(0, 1 - y / 6); });
      s.children.forEach(o => o.userData.tick && o.userData.tick(t)); } };
  }
};

/* ---------- launch celebration: fireworks in the sky, confetti and a banner in the hall ---------- */
function fireworks(scene, { center = [0, 9, -12], spread = [16, 4, 6], onBurst } = {}) {
  const MAX = 4000, pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), vel = new Float32Array(MAX * 3), life = new Float32Array(MAX), base = new Float32Array(MAX * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size: 0.38, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts); for (let i = 0; i < MAX; i++) life[i] = 0;
  const PAL = [['#ffd86b', '#fff3c4'], ['#7fb4ff', '#e8f1ff'], ['#ffffff', '#ffe9a8'], ['#ff8fb1', '#ffe0ea'], ['#a8ff9f', '#f0ffe8'], ['#c99aff', '#f3e8ff']];
  let next = 0, cursor = 0, on = false, rockets = [];
  function burst(x, y, z) {
    const [c1, c2] = PAL[Math.random() * PAL.length | 0], a = new THREE.Color(c1), b = new THREE.Color(c2), n = 180 + (Math.random() * 120 | 0), sp = rnd(4.5, 7), ring = Math.random() < 0.3;
    for (let k = 0; k < n; k++) { const i = cursor; cursor = (cursor + 1) % MAX; let dx = rnd(-1, 1), dy = rnd(-1, 1), dz = rnd(-1, 1); if (ring) dy *= 0.15; const L = Math.hypot(dx, dy, dz) || 1, v = sp * (ring ? 1 : rnd(0.6, 1));
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = dx / L * v; vel[i * 3 + 1] = dy / L * v; vel[i * 3 + 2] = dz / L * v; life[i] = rnd(1.4, 2.4); const c = Math.random() < 0.5 ? a : b; base[i * 3] = c.r; base[i * 3 + 1] = c.g; base[i * 3 + 2] = c.b; }
    onBurst && onBurst();
  }
  return {
    set on(v) { on = v; }, get on() { return on; },
    update(dt) {
      if (on) { next -= dt; if (next <= 0) { next = rnd(0.35, 1.1); rockets.push({ x: center[0] + rnd(-0.5, 0.5) * spread[0], y: center[1] - 7, z: center[2] + rnd(-0.5, 0.5) * spread[2], ty: center[1] + rnd(-0.5, 0.5) * spread[1], i: cursor }); cursor = (cursor + 1) % MAX; } }
      rockets = rockets.filter(r => { r.y += dt * 11; const i = r.i; pos[i * 3] = r.x; pos[i * 3 + 1] = r.y; pos[i * 3 + 2] = r.z; base[i * 3] = 1; base[i * 3 + 1] = 0.85; base[i * 3 + 2] = 0.6; life[i] = 0.2; if (r.y >= r.ty) { burst(r.x, r.y, r.z); return false; } return true; });
      for (let i = 0; i < MAX; i++) { if (life[i] <= 0) { col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; } life[i] -= dt;
        vel[i * 3] *= 0.985; vel[i * 3 + 1] = vel[i * 3 + 1] * 0.985 - 2.2 * dt; vel[i * 3 + 2] *= 0.985; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const f = 2.2 * Math.min(1, life[i] / 1.2) * (0.75 + 0.25 * Math.sin(life[i] * 40 + i)); col[i * 3] = base[i * 3] * f; col[i * 3 + 1] = base[i * 3 + 1] * f; col[i * 3 + 2] = base[i * 3 + 2] * f; }
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    }
  };
}
function hallParty(scene, book) {
  const grp = new THREE.Group(); grp.visible = false; scene.add(grp);
  const conf = particles({ n: 500, box: [12, 6, 10], center: [0, 3.2, -0.5], color: '#ffd86b', size: 0.05, mode: 'fall', speed: 0.45, opacity: 0.9 }); grp.add(conf);
  const conf2 = particles({ n: 300, box: [12, 6, 10], center: [0, 3.2, -0.5], color: '#9fc4ff', size: 0.045, mode: 'fall', speed: 0.38, opacity: 0.8 }); grp.add(conf2);
  const banT = canvasTex(1024, 220, (g, w, h) => { g.fillStyle = '#1f4f8f'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w - 40, h / 2); g.lineTo(w, h); g.lineTo(0, h); g.lineTo(40, h / 2); g.closePath(); g.fill();
    g.strokeStyle = '#f3dc9a'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#f3dc9a'; g.textAlign = 'center'; g.font = '700 34px Inter'; g.fillText('🎉  NOW OPEN  🎉', w / 2, 70); g.fillStyle = '#fff'; g.font = '800 64px Fraunces'; g.fillText(book.short, w / 2, 150); g.font = 'italic 400 30px Fraunces'; g.fillStyle = '#e8f1ff'; g.fillText('Step in and read', w / 2, 196); });
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1), new THREE.MeshBasicMaterial({ map: banT, transparent: true, side: THREE.DoubleSide, toneMapped: false })); ban.position.set(0, 4.55, -5.6); grp.add(ban);
  const flags = new THREE.Group(); grp.add(flags); const fc = ['#1f4f8f', '#f3dc9a', '#ffffff', '#c99a2e'];
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) { const t = i / 8, f = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 3), new THREE.MeshBasicMaterial({ color: fc[i % 4], side: THREE.DoubleSide })); f.rotation.x = Math.PI; f.position.set(side * (2.6 + t * 5), 4.85 - Math.sin(t * Math.PI) * 0.4, -5.5 + t * 1.2); flags.add(f); }
  return { set on(v) { grp.visible = v; }, tick(t) { if (!grp.visible) return; conf.userData.tick(t); conf2.userData.tick(t); ban.position.y = 4.55 + Math.sin(t * 1.4) * 0.05; ban.rotation.z = Math.sin(t * 0.9) * 0.02; } };
}

/* ---------- the world: renderer, camera, interaction ---------- */
export function createWorld(canvas, books, author, hooks) {
  const mobile = matchMedia('(pointer:coarse)').matches, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const Q0 = new URLSearchParams(location.search);
  // quality: 0 = light (older phones), 1 = phones and tablets, 2 = computers
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  let tier = Q0.has('q') ? +Q0.get('q') : !mobile ? 2 : (cores <= 4 || mem <= 3) ? 0 : 1;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: tier === 2, powerPreference: 'high-performance', stencil: false });
  const PR_MAX = Math.min(devicePixelRatio || 1, tier === 2 ? 2 : 1.35), PR_MIN = Math.min(PR_MAX, tier === 2 ? 0.9 : 0.7);
  let PR = tier === 0 ? Math.min(1, PR_MAX) : PR_MAX; renderer.setPixelRatio(PR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const Q = new URLSearchParams(location.search), DBG = { nobloom: Q.has('nobloom'), noenv: Q.has('noenv'), exp: +Q.get('exp') || 0 };
  if (DBG.exp) renderer.toneMappingExposure = DBG.exp;
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 200);
  const shop = buildShop(books, author); shop.scene.environment = env; shop.scene.environmentIntensity = 0.4;
  const spaces = {}; const space = id => { if (!spaces[id]) { const b = books.find(x => x.id === id); const sp = SPACES[b.theme](b); if (!DBG.noenv) { sp.scene.environment = env; sp.scene.environmentIntensity = 0.35; } spaces[id] = sp; } return spaces[id]; };
  let composer = null, bloom = null; const useBloom = !DBG.nobloom && tier === 2;
  if (tier < 2) { // phones: the glow sprites carry the light of the stations, so their extra lamps are left out
    const extra = []; shop.scene.traverse(o => { if (o.isPointLight && o.parent !== shop.scene) extra.push(o); }); extra.forEach(o => o.parent.remove(o));
    shop.scene.traverse(o => { if (o.isHemisphereLight) o.intensity *= 1.35; });
  }
  function setupComposer(scene) { if (!useBloom) return; composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.45, 1.0); composer.addPass(bloom); composer.addPass(new OutputPass()); }
  let active = shop.scene; setupComposer(active);
  function setScene(sc, strength) { active = sc; if (composer && bloom) { composer.passes[0].scene = sc; bloom.strength = strength * 0.6; } }
  const ptsPR = o => o.isPoints && o.material.uniforms && (o.material.uniforms.uPR.value = PR);
  function setPR(v) { v = Math.max(PR_MIN, Math.min(PR_MAX, Math.round(v * 20) / 20)); if (v === PR) return; PR = v; renderer.setPixelRatio(PR); if (composer) { composer.setPixelRatio(PR); composer.setSize(innerWidth, innerHeight); } active.traverse(ptsPR); }
  // keeps the frame rate smooth: the picture gets a little softer when the device is struggling, and sharper again when it is not
  const perf = { n: 0, sum: 0, good: 0 };
  function adapt(ms) { if (renderer.xr.isPresenting) return; perf.n++; perf.sum += ms; if (perf.n < 45) return; const avg = perf.sum / perf.n; perf.n = perf.sum = 0;
    if (avg > 24) { perf.good = 0; if (PR <= PR_MIN && composer) { composer = null; bloom = null; } else setPR(PR * 0.85); } else if (avg < 17.5) { if (++perf.good >= 3) { perf.good = 0; setPR(PR + 0.1); } } else perf.good = 0; }
  shop.scene.traverse(ptsPR);

  // camera state
  const OVER = { pos: new THREE.Vector3(0, 2.35, 6.4), tgt: new THREE.Vector3(0, 1.35, 0) };
  const cam = { pos: new THREE.Vector3(0, 2.2, 13), tgt: new THREE.Vector3(0, 1.8, 0) };
  let tween = null, mode = 'intro', focus = -1, look = { x: 0, y: 0, tx: 0, ty: 0 }, tilt = { x: 0, y: 0 }, curSpace = null, spaceT0 = 0;
  const imm = { on: false, yaw: 0, pitch: 0, off: 0, gyro: false, dq: null, pos: new THREE.Vector3(0, 1.6, 4.6), to: new THREE.Vector3(0, 1.6, 4.6), gaze: null, g0: 0, keys: {} };
  function tweenTo(pos, tgt, dur, done) { tween = { p0: cam.pos.clone(), t0: cam.tgt.clone(), p1: pos.clone(), t1: tgt.clone(), s: performance.now(), d: reduced ? 1 : dur * 1000, done }; }
  // pointer look and picking
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null, hover = -1;
  function pick(e) { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); const hit = ray.intersectObjects(shop.heroes.concat([shop.stations.study, shop.stations.soon, shop.stations.bible, shop.stations.hymns]), true)[0]; if (!hit) return -1; let o = hit.object; while (o && !o.userData.base && !o.userData.station) o = o.parent; if (o && o.userData.station) return o.userData.station; return o ? o.userData.base.i : -1; }
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, lx: look.tx, ly: look.ty }; });
  addEventListener('pointerup', e => { if (imm.on) { down = null; return; } if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (moved < 8 && mode === 'shop' && e.target === canvas) { const i = pick(e); if (typeof i === 'string') hooks.onStation(i); else if (i >= 0) hooks.onPick(i); } });
  addEventListener('pointermove', e => { if (imm.on) return; if (down && e.buttons) { look.tx = Math.max(-0.9, Math.min(0.9, down.lx - (e.clientX - down.x) / innerWidth * 2.2)); look.ty = Math.max(-0.35, Math.min(0.35, down.ly - (e.clientY - down.y) / innerHeight * 1.2)); }
    else if (!mobile) { look.tx = -((e.clientX / innerWidth) - 0.5) * 0.35; look.ty = -((e.clientY / innerHeight) - 0.5) * 0.15; if (mode === 'shop') { const h = pick(e); if (h !== hover) { hover = h; canvas.style.cursor = typeof h === 'string' || h >= 0 ? 'pointer' : 'grab'; hooks.onHover(typeof h === 'string' ? -1 : h); } } } });
  addEventListener('deviceorientation', e => { if (e.gamma == null) return; tilt.x = Math.max(-1, Math.min(1, e.gamma / 30)) * 0.25; tilt.y = Math.max(-1, Math.min(1, (e.beta - 45) / 40)) * 0.12; });
  function resize() { if (renderer.xr.isPresenting) return; const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = imm.on ? (w < h ? 70 : 62) : (w < h ? 58 : 48); camera.updateProjectionMatrix();
    const hf = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect), d = Math.max(6.4, 2.75 / Math.tan(hf) + 0.6); OVER.pos.set(0, 2.35 + (d - 6.4) * 0.3, d); OVER.tgt.set(0, 1.35 - (d - 6.4) * 0.04, 0); if (mode === 'shop' && !tween) cam.pos.copy(OVER.pos), cam.tgt.copy(OVER.tgt); if (composer) composer.setSize(w, h); }
  addEventListener('resize', resize); resize();
  const clock = new THREE.Clock(); const v3 = new THREE.Vector3();
  const proj = () => { const z = v3.clone().applyMatrix4(camera.matrixWorldInverse).z; v3.project(camera); return { x: (v3.x + 1) / 2 * innerWidth, y: (1 - v3.y) / 2 * innerHeight, vis: z < 0 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1 }; };
  const STATIONS = { study: [new THREE.Vector3(-2.3, 2.1, 5.4), new THREE.Vector3(-5.6, 1.45, 3.4)], soon: [new THREE.Vector3(3.2, 2.1, -0.9), new THREE.Vector3(6.3, 1.4, -4.7)], bible: [new THREE.Vector3(2.2, 2.2, 5.6), new THREE.Vector3(5.4, 1.5, 3.5)], hymns: [new THREE.Vector3(-3.2, 2.2, -0.9), new THREE.Vector3(-6.3, 1.9, -4.7)] };
  let lastF = 0;
  function frame(now) {
    if (document.hidden) return;
    now = now || performance.now(); const xr = renderer.xr.isPresenting;
    if (!xr && mobile && now - lastF < 15.5) return;
    const ms = lastF ? now - lastF : 16; lastF = now; if (ms < 250) adapt(ms);
    const t = clock.getElapsedTime();
    if (imm.on || xr) { immersiveFrame(t, ms / 1000, xr); return; }
    if (tween) { const k = Math.min(1, (performance.now() - tween.s) / tween.d), e = ease(k); cam.pos.lerpVectors(tween.p0, tween.p1, e); cam.tgt.lerpVectors(tween.t0, tween.t1, e); if (k >= 1) { const d = tween.done; tween = null; d && d(); } }
    look.x += (look.tx + tilt.x - look.x) * 0.06; look.y += (look.ty + tilt.y - look.y) * 0.06;
    if (active === shop.scene) {
      shop.tick(t);
      shop.heroes.forEach((bk, i) => { const B = bk.userData.base, f = i === focus, hv = i === hover && mode === 'shop';
        const lift = f ? 0.25 : hv ? 0.12 : 0; bk.position.y += ((B.y + lift + (f ? 0 : Math.sin(t * 1.3 + i) * 0.04)) - bk.position.y) * 0.1;
        const ry = f ? Math.atan2(cam.pos.x - bk.position.x, cam.pos.z - bk.position.z) : B.ry + Math.sin(t * 0.6 + i * 1.3) * 0.18; bk.rotation.y += (ry - bk.rotation.y) * 0.08;
        const sc = hv ? 1.08 : 1; bk.scale.setScalar(bk.scale.x + (sc - bk.scale.x) * 0.15);
        bk.userData.halo.material.opacity = 0.25 + (hv || f ? 0.35 : 0) + Math.sin(t * 2 + i) * 0.06; });
      const sway = reduced || mode !== 'shop' ? 0 : 1;
      camera.position.set(cam.pos.x + Math.sin(t * 0.13) * 0.15 * sway + look.x * 0.8, cam.pos.y + Math.sin(t * 0.21) * 0.06 * sway + look.y * 0.5, cam.pos.z);
      v3.copy(cam.tgt); v3.x += look.x * 2.6; v3.y += look.y * 2; camera.lookAt(v3);
      if (mode === 'shop' || mode === 'intro') { const P = shop.heroes.map(bk => { v3.copy(bk.position); v3.y += bk.userData.base.i % 2 ? -0.95 : 0.62; return proj(); });
        v3.set(0, 2.85, -1.25); shop.stations.study.localToWorld(v3); P.push(proj()); v3.set(0, 2.05, 0); shop.stations.soon.localToWorld(v3); P.push(proj()); v3.set(0, 2.55, 0); shop.stations.bible.localToWorld(v3); P.push(proj()); v3.set(0, 3.85, -0.1); shop.stations.hymns.localToWorld(v3); P.push(proj()); hooks.onFrame(P); }
    } else if (curSpace) {
      const sp = curSpace, c = sp.cam, e = t - spaceT0, a = (reduced ? 0 : Math.sin(e * c.sp * 4) * (c.arc || 0.6)) + look.x * 1.4, intro = reduced ? 0 : Math.max(0, 1 - e / 3.2);
      const r = c.r + ease(intro) * 6; camera.position.set(Math.sin(a) * r, c.y + look.y * 2 + intro * 2, (c.cz || 0) + Math.cos(a) * r); camera.lookAt(0, c.ty - (camera.aspect < 0.8 ? 1.5 : 0), c.cz || 0);
      sp.tick(t);
    }
    const dt = Math.min(0.05, t - (frame.last || t)); frame.last = t;
    if (party.on && active === shop.scene && party.hall) party.hall.tick(t);
    if (party.fw && curSpace && curSpace === spaces[party.id]) party.fw.update(dt);
    if (composer) composer.render(); else renderer.render(active, camera);
  }
  const party = { on: false, id: null, hall: null, fw: null };
  /* ---------- immersive view: look around by moving the phone (or dragging), walk by tapping the floor, choose by holding your gaze ---------- */
  const DEG = Math.PI / 180, qTmp = new THREE.Quaternion(), qX = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)), eul = new THREE.Euler(), zee = new THREE.Vector3(0, 0, 1), qY = new THREE.Quaternion(), yAx = new THREE.Vector3(0, 1, 0);
  const floorPl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), fwd = new THREE.Vector3(), hitP = new THREE.Vector3(), center = new THREE.Vector2(0, 0), center2 = new THREE.Vector2();
  const pickables = () => shop.heroes.concat([shop.stations.study, shop.stations.soon, shop.stations.bible, shop.stations.hymns]);
  function targetAt(origin, dir) { ray.set(origin, dir); const hit = ray.intersectObjects(pickables(), true)[0]; if (!hit || hit.distance > 9) return null; let o = hit.object; while (o && !o.userData.base && !o.userData.station) o = o.parent; if (!o) return null; return o.userData.station ? { st: o.userData.station } : { i: o.userData.base.i }; }
  const sameT = (a, b) => a && b && a.st === b.st && a.i === b.i;
  addEventListener('deviceorientation', e => { if (!imm.on || e.alpha == null) return; const orient = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    eul.set(e.beta * DEG, e.alpha * DEG, -e.gamma * DEG, 'YXZ'); const q = new THREE.Quaternion().setFromEuler(eul); q.multiply(qX); q.multiply(qTmp.setFromAxisAngle(zee, -orient * DEG));
    if (!imm.gyro) { fwd.set(0, 0, -1).applyQuaternion(q); imm.off = -Math.atan2(-fwd.x, -fwd.z); imm.gyro = true; hooks.onImmersive && hooks.onImmersive({ gyro: true }); }
    imm.dq = q; });
  canvas.addEventListener('pointerdown', e => { if (!imm.on) return; imm.drag = { x: e.clientX, y: e.clientY, yaw: imm.yaw, pitch: imm.pitch, off: imm.off, moved: 0 }; });
  addEventListener('pointermove', e => { const d = imm.drag; if (!imm.on || !d || !e.buttons) return; const dx = (e.clientX - d.x) / innerWidth, dy = (e.clientY - d.y) / innerHeight; d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x, e.clientY - d.y));
    if (imm.gyro) imm.off = d.off + dx * 2.6; else { imm.yaw = d.yaw + dx * 3.2; imm.pitch = Math.max(-1.1, Math.min(1.1, d.pitch + dy * 2)); } });
  addEventListener('pointerup', e => { const d = imm.drag; imm.drag = null; if (!imm.on || !d || d.moved > 8 || e.target !== canvas) return;
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    const tg = targetAt(ray.ray.origin.clone(), ray.ray.direction.clone()); if (tg) return chooseT(tg);
    if (ray.ray.intersectPlane(floorPl, hitP)) walkTo(hitP.x, hitP.z); });
  addEventListener('keydown', e => { if (imm.on) imm.keys[e.key.toLowerCase()] = true; if (imm.on && e.key === 'Escape') api.immersive(false); });
  addEventListener('keyup', e => { imm.keys[e.key.toLowerCase()] = false; });
  function walkTo(x, z) { imm.to.set(Math.max(-5.2, Math.min(5.2, x)), 1.6, Math.max(-3.4, Math.min(6.2, z))); hooks.onImmersive && hooks.onImmersive({ walk: true }); }
  function chooseT(tg) { if (navigator.vibrate) navigator.vibrate(30); const xr = renderer.xr.getSession(); if (xr) xr.end(); api.immersive(false); setTimeout(() => tg.st ? hooks.onStation(tg.st) : hooks.onPick(tg.i), 350); }
  function immersiveFrame(t, dt, xr) {
    shop.tick(t);
    shop.heroes.forEach((bk, i) => { const B = bk.userData.base, g = imm.gaze && imm.gaze.i === i; bk.position.y += ((B.y + (g ? 0.15 : Math.sin(t * 1.3 + i) * 0.04)) - bk.position.y) * 0.1; bk.rotation.y += (B.ry + Math.sin(t * 0.6 + i * 1.3) * 0.18 - bk.rotation.y) * 0.08; bk.userData.halo.material.opacity = 0.3 + (g ? 0.4 : 0) + Math.sin(t * 2 + i) * 0.06; });
    if (!xr) {
      const k = imm.keys, sp = 2.2 * dt; fwd.set(0, 0, -1).applyQuaternion(camera.quaternion); fwd.y = 0; fwd.normalize();
      if (k.w || k.arrowup) walkTo(imm.to.x + fwd.x * sp * 2, imm.to.z + fwd.z * sp * 2); if (k.s || k.arrowdown) walkTo(imm.to.x - fwd.x * sp * 2, imm.to.z - fwd.z * sp * 2);
      if (k.a || k.arrowleft) { if (imm.gyro) imm.off += dt * 1.6; else imm.yaw += dt * 1.6; } if (k.d || k.arrowright) { if (imm.gyro) imm.off -= dt * 1.6; else imm.yaw -= dt * 1.6; }
      imm.pos.lerp(imm.to, 1 - Math.pow(0.02, dt)); const bob = imm.pos.distanceTo(imm.to) > 0.05 && !reduced ? Math.sin(t * 9) * 0.02 : 0;
      camera.position.set(imm.pos.x, imm.pos.y + bob, imm.pos.z);
      if (imm.gyro && imm.dq) { qY.setFromAxisAngle(yAx, imm.off); camera.quaternion.copy(qY).multiply(imm.dq); }
      else camera.quaternion.setFromEuler(eul.set(imm.pitch, imm.yaw, 0, 'YXZ'));
      ray.setFromCamera(center, camera);
    } else { const xc = renderer.xr.getCamera(); xc.getWorldPosition(hitP); fwd.set(0, 0, -1).applyQuaternion(xc.getWorldQuaternion(qTmp)); ray.set(hitP, fwd); }
    // gaze: hold a book or station in the middle of your view to choose it
    let tg = targetAt(ray.ray.origin.clone(), ray.ray.direction.clone()); const now = performance.now();
    if (!tg && !xr) for (const [dx, dy] of [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]]) { ray.setFromCamera(center2.set(dx, dy), camera); tg = targetAt(ray.ray.origin.clone(), ray.ray.direction.clone()); if (tg) break; }
    if (tg) imm.seen = now; else if (imm.gaze && now - (imm.seen || 0) < 700) tg = imm.gaze; // a brief slip off a floating book keeps the gaze
    if (!sameT(tg, imm.gaze)) { imm.gaze = tg; imm.g0 = now; hooks.onGaze && hooks.onGaze(tg, 0); }
    else if (tg) { const k = Math.min(1, (now - imm.g0) / 1600); hooks.onGaze && hooks.onGaze(tg, k); if (xrRing) { xrRing.visible = true; xrRing.scale.setScalar(0.6 + k * 0.6); xrRing.material.opacity = 0.4 + k * 0.6; } if (k >= 1) { imm.gaze = null; chooseT(tg); } }
    if (!tg && xrRing) xrRing.visible = false;
    renderer.render(shop.scene, camera);
  }
  /* ---------- VR headsets (WebXR) ---------- */
  let xrOK = false, xrRig = null, xrRing = null;
  if (navigator.xr && navigator.xr.isSessionSupported) navigator.xr.isSessionSupported('immersive-vr').then(ok => { xrOK = ok; hooks.onXR && hooks.onXR(ok); }).catch(() => {});
  async function enterXR() {
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
    if (!xrRig) { xrRig = new THREE.Group(); xrRing = new THREE.Mesh(new THREE.RingGeometry(0.018, 0.026, 32), new THREE.MeshBasicMaterial({ color: '#f3dc9a', transparent: true, depthTest: false, toneMapped: false })); xrRing.position.z = -1.2; xrRing.renderOrder = 999; xrRing.visible = false;
      for (const k of [0, 1]) { const c = renderer.xr.getController(k); c.addEventListener('select', () => { fwd.set(0, 0, -1).applyQuaternion(c.getWorldQuaternion(qTmp)); c.getWorldPosition(hitP); const tg = targetAt(hitP.clone(), fwd.clone()); if (tg) chooseT(tg); });
        const beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -4)]), new THREE.LineBasicMaterial({ color: '#f3dc9a', transparent: true, opacity: 0.6 })); c.add(beam); xrRig.add(c); } }
    shop.scene.add(xrRig); xrRig.position.set(0, 0, 4.6); xrRig.add(camera); camera.add(xrRing); camera.position.set(0, 0, 0); camera.quaternion.identity();
    imm.on = true; setScene(shop.scene, 0.55);
    session.addEventListener('end', () => { xrRig.remove(camera); camera.remove(xrRing); shop.scene.remove(xrRig); renderer.xr.enabled = false; api.immersive(false); resize(); });
    await renderer.xr.setSession(session);
  }
  renderer.setAnimationLoop(frame);
  const api = {
    immersive(on) { if (on === imm.on) return; if (on) { if (curSpace) return; imm.on = true; imm.gyro = false; imm.dq = null; imm.yaw = 0; imm.pitch = -0.08; imm.off = 0; imm.pos.set(0, 1.6, 4.6); imm.to.copy(imm.pos); imm.gaze = null; camera.fov = innerWidth < innerHeight ? 70 : 62; camera.updateProjectionMatrix(); }
      else { imm.on = false; imm.gaze = null; resize(); cam.pos.copy(OVER.pos); cam.tgt.copy(OVER.tgt); mode = 'shop'; }
      hooks.onImmersive && hooks.onImmersive({ on: imm.on }); },
    get xr() { return xrOK; }, enterXR,
    intro(done) { mode = 'intro'; tweenTo(OVER.pos, OVER.tgt, 3.2, () => { mode = 'shop'; done && done(); }); },
    focus(i, done) { focus = i; mode = 'focus'; const bk = shop.heroes[i], B = bk.userData.base; const dir = new THREE.Vector3(B.x, 0, B.z).normalize(); if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
      const pos = new THREE.Vector3(B.x + dir.x * 1.25, B.y + 0.35, B.z + Math.max(0.9, dir.z * 1.25 + 0.6)); tweenTo(pos, new THREE.Vector3(B.x, B.y + 0.22, B.z), 1.0, () => {
        const h = bk.userData.hinge, g = bk.userData.glow, inner = bk.userData.inner, s0 = performance.now();
        (function open() { const k = Math.min(1, (performance.now() - s0) / (reduced ? 200 : 750)), e = ease(k); h.rotation.y = -e * 2.0; g.material.opacity = e; g.scale.setScalar(0.1 + e * 3.2); inner.emissiveIntensity = e * 1.6; if (k < 1) requestAnimationFrame(open); else done && done(); })(); }); },
    enterSpace(id, strength = 0.7) { const sp = space(id); sp.scene.traverse(ptsPR); sp.enter && sp.enter(); curSpace = sp; spaceT0 = clock.getElapsedTime(); look.tx = look.ty = 0; setScene(sp.scene, strength); mode = 'space'; },
    backToShop(i, done) { curSpace = null; setScene(shop.scene, 0.55); const bk = shop.heroes[i]; bk.userData.hinge.rotation.y = 0; bk.userData.glow.material.opacity = 0; bk.userData.inner.emissiveIntensity = 0; mode = 'focus';
      tweenTo(OVER.pos, OVER.tgt, 1.0, () => { focus = -1; mode = 'shop'; done && done(); }); },
    station(name, done) { if (name === 'hall') { tweenTo(OVER.pos, OVER.tgt, 1.1, () => { mode = 'shop'; done && done(); }); return; } const [p, t] = STATIONS[name]; mode = 'shop'; tweenTo(p, t, 1.2, done); },
    toStation(name, done) { if (focus >= 0) { const bk = shop.heroes[focus]; bk.userData.hinge.rotation.y = 0; bk.userData.glow.material.opacity = 0; bk.userData.inner.emissiveIntensity = 0; focus = -1; }
      curSpace = null; setScene(shop.scene, 0.55); mode = 'shop'; const [p, t] = name === 'hall' ? [OVER.pos, OVER.tgt] : STATIONS[name];
      cam.pos.copy(p).add(new THREE.Vector3().subVectors(p, t).normalize().multiplyScalar(1.2)); cam.tgt.copy(t); tweenTo(p, t, 0.8, done); },
    get tod() { return shop.tod; },
    setPortrait(url) { new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; shop.stations.study.traverse(o => { if (o.userData.portrait) { o.material.map = t; o.material.emissiveMap = t; o.material.needsUpdate = true; } }); }); },
    celebrate(book, onBurst) { if (!book) { party.on = false; if (party.hall) party.hall.on = false; if (party.fw) party.fw.on = false; return; }
      party.on = true; party.id = book.id; if (!party.hall) party.hall = hallParty(shop.scene, book); party.hall.on = true;
      if (!party.fw) { const sp = space(book.id); party.fw = fireworks(sp.scene, { center: [0, innerWidth < innerHeight ? 3.3 : 4.4, -9], spread: [16, 2.4, 5], onBurst });
        const dome = sp.scene.children.find(o => o.material && o.material.uniforms && o.material.uniforms.a); if (dome) { dome.material.uniforms.a.value.set('#030716'); dome.material.uniforms.b.value.set('#1a2f66'); dome.material.uniforms.c.value.set('#9fb4dc'); }
        if (sp.scene.fog) { sp.scene.fog.color.set('#1a2850'); sp.scene.fog.near = 10; sp.scene.fog.far = 45; } sp.scene.environmentIntensity = 0.12;
        sp.scene.traverse(o => { if (o.isHemisphereLight) { o.intensity = 0.5; o.color.set('#9fb4ff'); o.groundColor.set('#1a2850'); } else if (o.isDirectionalLight) { o.intensity = 0.9; o.color.set('#ffe2a8'); } else if (o.isMesh && o.material.blending === THREE.AdditiveBlending && o.geometry.type === 'CylinderGeometry') { o.material.opacity = 0.05; o.material.color.set('#ffd98a'); } else if (o.isInstancedMesh && o.material.emissive) { o.material.color.set('#55689a'); o.material.emissive.set('#16224a'); } }); const st = particles({ n: 400, box: [60, 20, 60], center: [0, 18, 0], color: '#ffffff', size: 0.08, mode: 'float', speed: 0.05, opacity: 0.9 }); sp.scene.add(st); }
      party.fw.on = true; },
    skipIntro() { tween = null; cam.pos.copy(OVER.pos); cam.tgt.copy(OVER.tgt); mode = 'shop'; },
    get mode() { return mode; },
    get quality() { return { tier, pr: PR, bloom: !!composer }; }
  };
  window.__q = () => api.quality;
  return api;
}
export function webglOK() { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } }
