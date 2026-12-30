/* Calvary Hill Church — Centered Sanctuary World
 * - Church in the center of the map
 * - Facing Scripture Walls (EN / മലയാളം) right in front of the church
 * - Villagers, sheep, lambs, cows, dog, ducks, rabbits, doves
 * - 6 Acts of Kindness ("Help Others") with visible happiness bursts
 * - Help 4+ people/animals to meet Jesus in radiant golden light behind the church!
 */

(function () {
  'use strict';

  const STATIONS = window.CHURCH_STATIONS || [];
  const LANDMARKS = window.CHURCH_LANDMARKS || [];
  const HELP_TASKS = window.HELP_TASKS || [];
  const JESUS_INFO = window.JESUS_BLESSING || {};
  const audio = window.churchAudio;

  const HELP_TO_SEE_JESUS = 4;
  const JESUS_POS = { x: 0, z: -27.5 };

  // Fallback guide if WebGL unavailable
  (function buildFallback() {
    const list = document.getElementById('fallback-list');
    if (!list) return;
    list.innerHTML = STATIONS.map(s => `
      <article class="fallback-card">
        <h2>${s.roman}. ${s.title} / ${s.titleMl}</h2>
        <p><strong>“${String(s.verse).replace(/"([^"]*)"/g, '‘$1’')}”</strong> (${s.verseRef})</p>
        <p>${s.verseMl}</p>
      </article>
    `).join('');
  })();

  const canvas = document.getElementById('world');
  const noWebGL = () => document.documentElement.classList.add('no-webgl');
  if (typeof THREE === 'undefined') { noWebGL(); return; } // library failed to load → show the text guide
  // Treat every hex colour as sRGB (correct colour pipeline → no washed-out, milky scene)
  if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    noWebGL();
    return;
  }
  document.documentElement.classList.add('has-webgl');

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputEncoding = THREE.sRGBEncoding;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.2, 260);

  let lang = 'en';

  // ---------------- Terrain ----------------
  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  let envMode = 'hills'; // hills (Kottayam) | coast (Trivandrum) | city (Ernakulam)
  function terrainHeight(x, z) {
    let h = 0;

    // Gentle radiant Light Hill behind the church apse where Jesus appears
    const dj = Math.hypot(x, z + 28.5);
    h += 2.6 * Math.exp(-(dj * dj) / (11.5 * 11.5));

    // Scenic west knoll
    const dw = Math.hypot(x + 31, z + 8);
    h += 2.4 * Math.exp(-(dw * dw) / (13 * 13));

    // Quiet Pond depression on the East side
    const dp = Math.hypot(x - 22.0, (z - 4.0) * 0.85);
    if (dp < 8.5) h -= 0.72 * (1 - smoothstep(2.2, 7.8, dp));

    // Flatten central church & front scripture avenue
    const flatCenter = (1 - smoothstep(8.2, 12.2, Math.abs(x))) * (1 - smoothstep(26, 32, Math.abs(z - 14)));
    h *= (1 - flatCenter * 0.94);

    // Distant rolling hills encircling the circular valley
    const r = Math.hypot(x, z);
    const shore = envMode === 'coast' ? Math.max(-z - 41, x - 42) : -99; // metres past the shoreline
    if (r > 43) {
      const hill = smoothstep(43, 84, r) * (envMode === 'city' ? 0.16 : 1) * (1 - smoothstep(-16, 2, shore));
      h += hill * (5.2 + Math.sin(x * 0.085) * 1.9 + Math.cos(z * 0.08) * 1.6);
    }
    if (shore > -4) h -= smoothstep(-4, 14, shore) * 3.4; // beach slopes into the sea
    return h;
  }

  // ---------------- Procedural Textures ----------------
  function makeCanvas(w, h, fn) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // ---------------- PBR helpers ----------------
  // Builds a normal map + roughness map from any canvas texture (height = brightness), so every
  // surface gets real bumps and varied shine under the sun instead of flat colour.
  function pbrMaps(tex, strength = 2, baseRough = 0.85, roughVar = 0.15, invert = false) {
    const src = tex.image, w = src.width, h = src.height;
    const d = src.getContext('2d').getImageData(0, 0, w, h).data;
    const H = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) { const l = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255; H[i] = invert ? 1 - l : l; }
    const nc = document.createElement('canvas'), rc = document.createElement('canvas');
    nc.width = rc.width = w; nc.height = rc.height = h;
    const nctx = nc.getContext('2d'), rctx = rc.getContext('2d');
    const nd = nctx.createImageData(w, h), rd = rctx.createImageData(w, h);
    const at = (x, y) => H[((y + h) % h) * w + ((x + w) % w)];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      let nx = -dx * strength, ny = dy * strength; const nz = 1, l = Math.hypot(nx, ny, nz);
      const i = (y * w + x) * 4;
      nd.data[i] = (nx / l * 0.5 + 0.5) * 255; nd.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; nd.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; nd.data[i + 3] = 255;
      const r = Math.max(0.04, Math.min(1, baseRough + (0.5 - H[y * w + x]) * roughVar * 2)) * 255;
      rd.data[i] = rd.data[i + 1] = rd.data[i + 2] = r; rd.data[i + 3] = 255;
    }
    nctx.putImageData(nd, 0, 0); rctx.putImageData(rd, 0, 0);
    const mk = c => { const t = new THREE.CanvasTexture(c); t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.repeat.copy(tex.repeat); t.anisotropy = 4; return t; };
    return { normalMap: mk(nc), roughnessMap: mk(rc), normalScale: new THREE.Vector2(1, 1) };
  }
  // Glowing things (flames, halos, light beams) still use MeshStandardMaterial: the emissive colour IS the
  // base colour object, so code that changes .color at runtime keeps working.
  function glowMat(p = {}) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 1, metalness: 0 }, p));
    m.emissive = m.color;
    m.emissiveIntensity = 0.85;
    if (p.map) m.emissiveMap = p.map;
    return m;
  }

  const stuccoTex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f5ede0'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3400; i++) {
      const v = 224 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${v}, ${v - 8}, ${v - 18})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    }
  });
  stuccoTex.wrapS = stuccoTex.wrapT = THREE.RepeatWrapping; stuccoTex.repeat.set(2, 1.4);

  const roofTex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9c4a32'; ctx.fillRect(0, 0, w, h);
    const rows = 10, cols = 8, rh = h / rows, cw = w / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const s = Math.floor((Math.random() - 0.5) * 24);
        ctx.fillStyle = `rgb(${164 + s}, ${76 + Math.floor(s * 0.6)}, ${52 + Math.floor(s * 0.5)})`;
        ctx.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
      }
    }
  });
  roofTex.wrapS = roofTex.wrapT = THREE.RepeatWrapping; roofTex.repeat.set(4, 3);

  const stoneTex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c8beae'; ctx.fillRect(0, 0, w, h);
    const rh = h / 8;
    for (let r = 0; r < 8; r++) {
      let x = -(r % 2) * 24;
      while (x < w) {
        const bw = 38 + Math.random() * 26, s = Math.floor((Math.random() - 0.5) * 22);
        ctx.fillStyle = `rgb(${194 + s}, ${184 + s}, ${166 + s})`;
        ctx.fillRect(x + 2, r * rh + 2, bw - 3, rh - 3);
        x += bw;
      }
    }
  });
  stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping; stoneTex.repeat.set(3, 2);

  // Laterite-and-granite cobbles for the avenue & ring path (breaks up the flat bright deck)
  function cobbleCanvas(ctx, w, h) {
    ctx.fillStyle = '#8f8576'; ctx.fillRect(0, 0, w, h);
    const rows = 12, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -(r % 2) * rh * 0.6;
      while (x < w) {
        const bw = rh * (0.9 + Math.random() * 0.7), s = Math.floor((Math.random() - 0.5) * 34);
        const warm = Math.random() < 0.25 ? 14 : 0;
        ctx.fillStyle = `rgb(${190 + s + warm}, ${180 + s}, ${162 + s - warm})`;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x + 2, r * rh + 2, bw - 4, rh - 4, 6); else ctx.rect(x + 2, r * rh + 2, bw - 4, rh - 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 4, r * rh + 4, bw - 10, 3);
        x += bw;
      }
    }
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '40,34,28' : '255,250,240'},${0.05 + Math.random() * 0.07})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }
  const cobbleTex = makeCanvas(512, 512, cobbleCanvas);
  cobbleTex.wrapS = cobbleTex.wrapT = THREE.RepeatWrapping; cobbleTex.repeat.set(3, 7.5);
  const ringCobbleTex = makeCanvas(512, 512, cobbleCanvas);
  ringCobbleTex.wrapS = ringCobbleTex.wrapT = THREE.RepeatWrapping; ringCobbleTex.repeat.set(8, 8);

  // Fine grass noise, multiplied over the terrain's vertex colours
  const grassTex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d9d9d9'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const v = 150 + Math.floor(Math.random() * 105);
      ctx.fillStyle = `rgb(${v}, ${Math.min(255, v + 12)}, ${v - 10})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 2 + Math.random() * 3);
    }
  });
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(48, 48);

  const roseTex = makeCanvas(256, 256, (ctx, w, h) => {
    const cx = w / 2, cy = h / 2, r = w * 0.48;
    ctx.fillStyle = '#2d241d'; ctx.fillRect(0, 0, w, h);
    const cols = ['#3869b8', '#e5a934', '#b83c32', '#398b6c', '#e6b848', '#4876c4'];
    for (let i = 0; i < 12; i++) {
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r - 6, (i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2);
      ctx.closePath(); ctx.fillStyle = cols[i % cols.length]; ctx.fill();
      ctx.strokeStyle = '#2c2219'; ctx.lineWidth = 4; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = '#f8cb59'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff5d1';
    ctx.fillRect(cx - 7, cy - 34, 14, 68); ctx.fillRect(cx - 24, cy - 11, 48, 14);
  });

  const lancetTex = makeCanvas(128, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#f3b73c'); g.addColorStop(0.35, '#3d72bf');
    g.addColorStop(0.7, '#a6392e'); g.addColorStop(1, '#3b8466');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#2b221a'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6);
  });

  const clockTex = makeCanvas(256, 256, (ctx, w, h) => {
    const c = w / 2;
    ctx.fillStyle = '#fff9ec'; ctx.beginPath(); ctx.arc(c, c, c - 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3b2e22'; ctx.lineWidth = 10; ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 84, c + Math.sin(a) * 84);
      ctx.lineTo(c + Math.cos(a) * 102, c + Math.sin(a) * 102);
      ctx.lineWidth = i % 3 === 0 ? 9 : 5; ctx.stroke();
    }
    ctx.strokeStyle = '#1f1812'; ctx.lineCap = 'round';
    ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(c - 50, c - 12); ctx.stroke();
    ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(c + 8, c - 72); ctx.stroke();
  });

  const quoteVerse = v => `“${String(v || '').replace(/"([^"]*)"/g, '‘$1’')}”`;

  function wrapLines(ctx, text, maxW, maxLines) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur); cur = w;
        if (lines.length === maxLines - 1) break;
      } else cur = test;
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    return lines;
  }

  // Fit text into a box: shrink the font until the wrapped lines fit (big & readable first).
  function fitBlock(ctx, text, maxW, maxH, size, minSize, weight, family, lineK = 1.28) {
    let lines = [];
    for (let s = size; s >= minSize; s -= 2) {
      ctx.font = `${weight} ${s}px ${family}`;
      lines = wrapLines(ctx, text, maxW, 99);
      if (lines.length * s * lineK <= maxH) return { lines, size: s, lh: s * lineK };
    }
    ctx.font = `${weight} ${minSize}px ${family}`; // still too long at the smallest size: trim with an ellipsis
    const max = Math.max(1, Math.floor(maxH / (minSize * lineK)));
    lines = wrapLines(ctx, text, maxW, 99);
    if (lines.length > max) { lines = lines.slice(0, max); lines[max - 1] += '…'; }
    return { lines, size: minSize, lh: minSize * lineK };
  }

  function paintWallCanvas(ctx, w, h, s, curLang) {
    const isMl = curLang === 'ml';
    const sans = isMl ? '"Noto Sans Malayalam", sans-serif' : '"Nunito", "Noto Sans Malayalam", sans-serif';
    const serif = isMl ? '"Noto Sans Malayalam", sans-serif' : '"Fraunces", Georgia, serif';

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#fffbf0'); bg.addColorStop(1, '#f6ead0');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#9f2d22'; ctx.lineWidth = 12; ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.strokeStyle = '#d49d29'; ctx.lineWidth = 4; ctx.strokeRect(30, 30, w - 60, h - 60);

    // Header: station number + title, large
    ctx.fillStyle = '#2d5a3f'; ctx.fillRect(34, 34, w - 68, 150);
    ctx.fillStyle = '#9f2d22'; ctx.beginPath(); ctx.arc(112, 109, 56, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f9cf5e'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#fffaf0'; ctx.font = '800 46px "Fraunces", Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(s.roman, 112, 112);
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff7e5';
    const tb = fitBlock(ctx, isMl ? s.titleMl : s.title, w - 375, 128, isMl ? 50 : 58, 30, 800, serif, 1.15);
    const ty = 109 - ((tb.lines.length - 1) * tb.lh) / 2;
    tb.lines.forEach((l, i) => ctx.fillText(l, 190, ty + i * tb.lh));
    ctx.fillStyle = '#f9cf5e'; ctx.font = '800 22px "Nunito", "Noto Sans Malayalam", sans-serif';
    ctx.textAlign = 'right'; ctx.fillText(isMl ? 'മലയാളം' : 'ENGLISH', w - 52, 64);

    // Verse: the biggest text on the wall
    ctx.fillStyle = '#21180f'; ctx.textAlign = 'center';
    const vb = fitBlock(ctx, isMl ? s.verseMl : quoteVerse(s.verse), w - 110, 360, isMl ? 50 : 56, 30, 700, serif, 1.3);
    const vy = 220 + (360 - vb.lines.length * vb.lh) / 2 + vb.lh / 2;
    vb.lines.forEach((l, i) => ctx.fillText(l, w / 2, vy + i * vb.lh));
    ctx.fillStyle = '#9f2d22'; ctx.font = `800 ${isMl ? 34 : 38}px ${sans}`;
    ctx.fillText(isMl ? `— ${s.verseRefMl}` : `— ${s.verseRef}`, w / 2, 616);

    // Daniel's thought
    ctx.fillStyle = 'rgba(45, 90, 63, 0.13)'; ctx.fillRect(46, 654, w - 92, 168);
    ctx.strokeStyle = '#2d5a3f'; ctx.lineWidth = 4; ctx.strokeRect(46, 654, w - 92, 168);
    ctx.fillStyle = '#21442f'; ctx.font = `800 ${isMl ? 26 : 28}px ${sans}`;
    ctx.fillText(isMl ? 'ഡാനിയേലിന്റെ ചിന്ത' : 'DANIEL’S THOUGHT', w / 2, 684);
    ctx.fillStyle = '#1f1812';
    const nb = fitBlock(ctx, isMl ? s.wallNoteMl : s.wallNote, w - 140, 112, isMl ? 36 : 40, 24, 700, sans, 1.22);
    nb.lines.forEach((l, i) => ctx.fillText(l, w / 2, 726 + nb.lh / 2 - 6 + i * nb.lh));
  }

  // ---------------- Sky & Lights ----------------
  const skyUniforms = {
    topColor: { value: new THREE.Color('#3a7cc4') },
    bottomColor: { value: new THREE.Color('#b4d8ef') },
    horizonGlow: { value: new THREE.Color('#fff4d6') },
    sunDir: { value: new THREE.Vector3(0.5, 0.6, 0.4).normalize() }
  };
  scene.add(new THREE.Mesh(
    new THREE.SphereGeometry(195, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
      vertexShader: `varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform vec3 topColor, bottomColor, horizonGlow, sunDir; varying vec3 vW;
        void main(){
          vec3 d = normalize(vW);
          float h = clamp(d.y * 1.15 + 0.08, 0.0, 1.0);
          vec3 col = mix(bottomColor, topColor, pow(h, 0.65));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          col += horizonGlow * pow(s, 7.0) * 0.42 + horizonGlow * pow(1.0 - h, 4.0) * 0.22;
          gl_FragColor = vec4(col, 1.0);
        }`
    })
  ));

  const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(6.5, 22, 16), glowMat({ color: '#fff4c8', fog: false }));
  scene.add(sunOrb);

  const starPos = [];
  for (let i = 0; i < 320; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(0.2 + Math.random() * 0.8);
    starPos.push(Math.sin(ph) * Math.cos(th) * 165, Math.cos(ph) * 165, Math.sin(ph) * Math.sin(th) * 165);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#fff8e2', size: 1.1, transparent: true, opacity: 0, fog: false });
  scene.add(new THREE.Points(starGeo, starMat));

  const cloudMat = new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: 0.9 });
  const clouds = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    for (let p = 0; p < 3; p++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(3.4 + Math.random() * 2, 10, 8), cloudMat);
      m.position.set((p - 1) * 3.8, (Math.random() - 0.5) * 1, (Math.random() - 0.5) * 2);
      m.scale.y = 0.5; g.add(m);
    }
    const ang = (i / 12) * Math.PI * 2, dist = 52 + Math.random() * 44;
    g.position.set(Math.cos(ang) * dist, 38 + Math.random() * 12, Math.sin(ang) * dist);
    g.userData = { speed: 0.6 + Math.random() * 0.5, baseAngle: ang, dist };
    scene.add(g); clouds.push(g);
  }

  const hemiLight = new THREE.HemisphereLight('#d6ecff', '#5f7348', 0.92);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight('#fff4d6', 1.5);
  sunLight.position.set(34, 52, 38); sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.03;
  const sb = 54;
  sunLight.shadow.camera.left = -sb; sunLight.shadow.camera.right = sb;
  sunLight.shadow.camera.top = sb; sunLight.shadow.camera.bottom = -sb;
  sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 165;
  scene.add(sunLight);

  // Soft fill from the viewer's side so faces & clothes stay readable when the sun/moon is behind them
  const fillLight = new THREE.DirectionalLight('#dfe8ff', 0.16);
  scene.add(fillLight, fillLight.target);

  const fog = new THREE.FogExp2('#c8e4f0', 0.0042);
  scene.fog = fog;

  const MOODS = {
    day: { top: '#3a7cc4', bottom: '#b4d8ef', glow: '#fff4d6', fog: '#c8e4f0', fogDensity: 0.0042, sunPos: [34, 52, 38], sunColor: '#fff2d2', sunInt: 1.5, hemiSky: '#d4ecff', hemiGround: '#607747', hemiInt: 0.3, exposure: 0.8, cloudColor: '#ffffff', cloudOpacity: 0.9, stars: 0, glassEmissive: 0.24, lanternDefault: false, fireflies: 0.2, fill: 0.16, split: 0.42, vignette: 0.22, grain: 0.028 },
    golden: { top: '#475c8e', bottom: '#f1aa72', glow: '#ffcb74', fog: '#e3a67c', fogDensity: 0.0068, sunPos: [-66, 17, -10], sunColor: '#ffb96a', sunInt: 1.82, hemiSky: '#f7c38d', hemiGround: '#4a4332', hemiInt: 0.26, exposure: 0.88, cloudColor: '#ffd4ac', cloudOpacity: 0.88, stars: 0.1, glassEmissive: 0.95, lanternDefault: true, fireflies: 0.65, fill: 0.3, split: 0.5, vignette: 0.3, grain: 0.032 },
    night: { top: '#0c162c', bottom: '#233658', glow: '#849dc4', fog: '#192640', fogDensity: 0.0085, sunPos: [-44, 42, -26], sunColor: '#b7cff5', sunInt: 0.62, hemiSky: '#5d74a8', hemiGround: '#2a3324', hemiInt: 0.42, exposure: 0.84, cloudColor: '#364663', cloudOpacity: 0.45, stars: 0.95, glassEmissive: 1.4, lanternDefault: true, fireflies: 1.0, fill: 0.36, split: 0.75, vignette: 0.4, grain: 0.04 }
  };
  let currentMood = 'day', moodTarget = MOODS.day, lightsOn = false, manualLights = false;

  // ---------------- Final Colour Grade (post-process) ----------------
  // Scene renders linear HDR into an off-screen target; one full-screen pass then applies
  // ACES filmic tone mapping → cool shadows / warm highlights → soft vignette → light film grain → sRGB.
  // Needs WebGL2 (half-float + MSAA targets); older devices fall back to the plain ACES render.
  const grade = (() => {
    if (!renderer.capabilities.isWebGL2 || /[?&]grade=0\b/.test(location.search)) return null; // ?grade=0 turns it off
    const pr = renderer.getPixelRatio();
    const rt = new THREE.WebGLRenderTarget(window.innerWidth * pr, window.innerHeight * pr, {
      type: THREE.HalfFloatType, samples: 4, depthBuffer: true
    });
    // three r149 tone-maps every material even into render targets, so ACES moves into this pass instead
    renderer.toneMapping = THREE.NoToneMapping;
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const u = {
      tScene: { value: rt.texture },
      uExposure: { value: 1 },
      uTime: { value: 0 },
      uAspect: { value: window.innerWidth / window.innerHeight },
      uShadowTint: { value: new THREE.Vector3(0.84, 0.95, 1.16) },   // cool teal-blue
      uHighlightTint: { value: new THREE.Vector3(1.12, 1.0, 0.84) }, // warm amber
      uSplit: { value: 0.5 },
      uVignette: { value: 0.22 },
      uGrain: { value: 0.028 },
      uGrainAnim: { value: reduceMotion ? 0 : 1 }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tScene;
        uniform float uExposure, uTime, uAspect, uSplit, uVignette, uGrain, uGrainAnim;
        uniform vec3 uShadowTint, uHighlightTint;
        varying vec2 vUv;
        const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

        // ACES filmic (same fit three.js uses)
        vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
        vec3 acesFilmic(vec3 c){
          const mat3 IN  = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
          const mat3 OUT = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
          c *= uExposure / 0.6;
          return clamp(OUT * RRTAndODTFit(IN * c), 0.0, 1.0);
        }
        vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
        float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

        void main(){
          vec3 c = acesFilmic(texture2D(tScene, vUv).rgb);

          c = toSRGB(c);

          // split toning (on perceptual brightness): cool shadows, warm highlights, brightness kept
          float L = dot(c, LUMA);
          float sw = 1.0 - smoothstep(0.1, 0.75, L);
          float hw = smoothstep(0.55, 1.0, L);
          vec3 g = c * mix(vec3(1.0), uShadowTint, sw * uSplit) * mix(vec3(1.0), uHighlightTint, hw * uSplit);
          g *= L / max(dot(g, LUMA), 1e-4);
          c = clamp(g, 0.0, 1.0);

          // gentle filmic contrast (pivot high so bright stone isn't blown out) + a touch of saturation
          c = clamp((c - 0.6) * 1.06 + 0.6, 0.0, 1.0);
          c = mix(vec3(dot(c, LUMA)), c, 1.08);

          // soft, aspect-aware vignette
          vec2 d = (vUv - 0.5) * vec2(uAspect, 1.0);
          float r = length(d) / length(vec2(uAspect, 1.0) * 0.5);
          c *= 1.0 - uVignette * smoothstep(0.38, 1.05, r);

          // light film grain, strongest in the mid-tones, refreshed at 24 fps
          float t = mod(floor(uTime * 24.0), 61.0) * uGrainAnim;
          float n = hash(gl_FragCoord.xy + vec2(t * 17.0, t * 31.0)) - 0.5;
          float mid = 1.0 - abs(dot(c, LUMA) * 2.0 - 1.0);
          c += n * uGrain * (0.45 + 0.55 * mid);

          gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
        }`
    });
    // one oversized triangle covers the screen
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const quad = new THREE.Mesh(geo, mat); quad.frustumCulled = false;
    const gScene = new THREE.Scene(); gScene.add(quad);
    const gCam = new THREE.Camera();
    return {
      u,
      resize(w, h) { const p = renderer.getPixelRatio(); rt.setSize(w * p, h * p); u.uAspect.value = w / h; },
      render(time) {
        u.uExposure.value = renderer.toneMappingExposure; u.uTime.value = time;
        renderer.setRenderTarget(rt); renderer.render(scene, camera);
        renderer.setRenderTarget(null); renderer.render(gScene, gCam);
      }
    };
  })();

  // ---------------- Terrain Mesh ----------------
  const tGeo = new THREE.PlaneGeometry(190, 190, 110, 110);
  tGeo.rotateX(-Math.PI / 2);
  const posAttr = tGeo.attributes.position, tCol = new THREE.Float32BufferAttribute(new Float32Array(posAttr.count * 3), 3);
  tGeo.setAttribute('color', tCol);
  function shapeTerrain() {
    const C = c => new THREE.Color(c), coast = envMode === 'coast', tc = new THREE.Color();
    const gA = C(coast ? '#e6cf9f' : '#6fa054'), gB = C(coast ? '#d8bb84' : '#5a8944'), gH = C(coast ? '#a9b06c' : '#80a957'), gP = C(coast ? '#a98d5f' : '#8f845e');
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i), z = posAttr.getZ(i), y = terrainHeight(x, z);
      posAttr.setY(i, y);
      tc.copy(gA).lerp(gB, (Math.sin(x * 0.22) * Math.cos(z * 0.2) + 1) * 0.5);
      if (y > 1.0) tc.lerp(gH, smoothstep(1.0, 3.8, y) * 0.72);
      if (y < -0.1) tc.lerp(gP, smoothstep(-0.08, -0.55, y));
      tCol.setXYZ(i, tc.r, tc.g, tc.b);
    }
    posAttr.needsUpdate = tCol.needsUpdate = true; tGeo.computeVertexNormals();
  }
  shapeTerrain();
  const terrainMesh = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, map: grassTex, roughness: 1 }, pbrMaps(grassTex, 1.2, 0.95, 0.06))));
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // ---------------- Shared Materials ----------------
  const stuccoPBR = pbrMaps(stuccoTex, 1.6, 0.86, 0.14), stonePBR = pbrMaps(stoneTex, 3.0, 0.86, 0.16);
  const stuccoMat = new THREE.MeshStandardMaterial(Object.assign({ map: stuccoTex, color: '#f6ecd8', roughness: 1 }, stuccoPBR));
  const roofMat = new THREE.MeshStandardMaterial(Object.assign({ map: roofTex, color: '#dcc0a4', roughness: 1 }, pbrMaps(roofTex, 3.2, 0.62, 0.22)));
  const stoneMat = new THREE.MeshStandardMaterial(Object.assign({ map: stoneTex, roughness: 1 }, stonePBR));
  const woodTex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c9a07a'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 110; i++) {
      const y = Math.random() * h, k = Math.floor(Math.random() * 40);
      ctx.strokeStyle = `rgba(${90 + k}, ${58 + k * 0.6}, ${32}, ${0.12 + Math.random() * 0.3})`; ctx.lineWidth = 0.8 + Math.random() * 2.6;
      ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.04 + i) * 2.5); ctx.stroke();
    }
  });
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  const woodPBR = pbrMaps(woodTex, 1.4, 0.7, 0.18);
  const trimMat = new THREE.MeshStandardMaterial({ color: '#ddd3bf', roughness: 0.78 });
  const woodMat = new THREE.MeshStandardMaterial(Object.assign({ map: woodTex, color: '#7a5034', roughness: 1 }, woodPBR));
  const woodLightMat = new THREE.MeshStandardMaterial(Object.assign({ map: woodTex, color: '#a3714a', roughness: 1 }, woodPBR));
  const goldMat = new THREE.MeshStandardMaterial({ color: '#e8b339', metalness: 0.76, roughness: 0.26 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#2b2928', metalness: 0.6, roughness: 0.45 });
  const cobbleMat = new THREE.MeshStandardMaterial(Object.assign({ map: cobbleTex, roughness: 1 }, pbrMaps(cobbleTex, 3.5, 0.9, 0.14)));
  const ringCobbleMat = new THREE.MeshStandardMaterial(Object.assign({ map: ringCobbleTex, roughness: 1 }, pbrMaps(ringCobbleTex, 3.5, 0.9, 0.14)));
  const glassMaterials = [];
  const lanternBulbs = [];

  function createGoldCross(s = 1) {
    const g = new THREE.Group();
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 2.2 * s, 0.24 * s), goldMat); v.position.y = 1.1 * s;
    const h = new THREE.Mesh(new THREE.BoxGeometry(1.35 * s, 0.24 * s, 0.24 * s), goldMat); h.position.y = 1.52 * s;
    v.castShadow = true; h.castShadow = true; g.add(v, h); return g;
  }


  // Bake all static meshes of a group into one mesh per material: hundreds of draw calls become a handful
  const bakedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  function mergeStatic(root, keep = [], byColor = false) {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert(), bins = new Map(), skip = new Set(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3();
    keep.forEach(o => o.traverse(c => skip.add(c)));
    root.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh || skip.has(m) || m.material.transparent || m.material.visible === false || !m.geometry.attributes.uv) return;
      const k = (byColor ? '' : m.material.uuid) + (m.castShadow ? 'c' : '') + (m.receiveShadow ? 'r' : ''); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(m);
    });
    bins.forEach(list => {
      if (list.length < 2 && !byColor) return;
      const pos = [], nor = [], uv = [], col = [];
      list.forEach(m => {
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
        M.multiplyMatrices(inv, m.matrixWorld); N.getNormalMatrix(M);
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z); uv.push(u.getX(i), u.getY(i)); if (byColor) col.push(m.material.color.r, m.material.color.g, m.material.color.b); }
        m.parent.remove(m);
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (byColor) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const o = new THREE.Mesh(g, byColor ? bakedMat : list[0].material); o.castShadow = list[0].castShadow; o.receiveShadow = list[0].receiveShadow; root.add(o);
    });
    return root;
  }

  // ---------------- Kerala Church Kit ----------------
  // Terracotta-tiled hip roofs with flared eaves, white fascia, gable dormers (mukhappu),
  // pointed arch windows with red lattice (jaali), square towers and granite crosses.
  const tileTex = roofTex.clone(); tileTex.repeat.set(1, 1); tileTex.needsUpdate = true;
  const tileMat = new THREE.MeshStandardMaterial(Object.assign({ map: tileTex, color: '#dcc0a4', roughness: 1 }, pbrMaps(tileTex, 3.2, 0.62, 0.22)));
  const tileMatIn = tileMat.clone(); tileMatIn.side = THREE.DoubleSide; // nave roof is seen from inside too
  const kTrim = new THREE.MeshStandardMaterial(Object.assign({ map: stuccoTex, color: '#fffaf0', roughness: 1 }, stuccoPBR));
  const kCream = new THREE.MeshStandardMaterial(Object.assign({ map: stuccoTex, color: '#ecdcbc', roughness: 1 }, stuccoPBR));
  const kBlue = new THREE.MeshStandardMaterial({ color: '#2d63b3', roughness: 0.3, metalness: 0.35, emissive: '#10285c', emissiveIntensity: 0.3 });
  const kGlass = new THREE.MeshStandardMaterial({ color: '#3a6fb8', roughness: 0.18, metalness: 0.1, emissive: '#7fb0ff', emissiveIntensity: 0.25, side: THREE.DoubleSide });
  glassMaterials.push(kGlass);
  const graniteTex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8f8a83'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 70 + Math.random() * 110; ctx.fillStyle = `rgba(${v}, ${v - 4}, ${v - 9}, 0.55)`; ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  });
  graniteTex.wrapS = graniteTex.wrapT = THREE.RepeatWrapping;
  const graniteMat = new THREE.MeshStandardMaterial(Object.assign({ map: graniteTex, roughness: 1 }, pbrMaps(graniteTex, 1.5, 0.7, 0.2)));
  const dentilTex = makeCanvas(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#a3402c'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f7efdd'; ctx.fillRect(0, 0, w, 10); ctx.fillRect(0, h - 8, w, 8);
    for (let x = 6; x < w; x += 21) { ctx.fillStyle = '#f7efdd'; ctx.fillRect(x, 10, 9, 34); ctx.fillStyle = '#6e2619'; ctx.fillRect(x + 9, 14, 3, 30); }
  });
  dentilTex.wrapS = THREE.RepeatWrapping; dentilTex.repeat.set(5, 1);
  const dentilMat = new THREE.MeshStandardMaterial(Object.assign({ map: dentilTex, roughness: 1 }, pbrMaps(dentilTex, 2.5, 0.75, 0.1)));
  const jaaliTex = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#b4503a'; ctx.fillRect(0, 0, w, h);
    const c = w / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      ctx.fillStyle = '#2b1712'; ctx.fillRect(x * c + 6, y * c + 6, c - 12, c - 12);
      ctx.fillStyle = '#f3e7cf'; ctx.fillRect(x * c + c / 2 - 2, y * c + 9, 4, c - 18); ctx.fillRect(x * c + 9, y * c + c / 2 - 2, c - 18, 4);
    }
  });
  jaaliTex.wrapS = jaaliTex.wrapT = THREE.RepeatWrapping; jaaliTex.repeat.set(2.6, 2.6);
  const jaaliMat = new THREE.MeshStandardMaterial(Object.assign({ map: jaaliTex, roughness: 1, emissive: '#ffb062', emissiveMap: jaaliTex, emissiveIntensity: 0.05 }, pbrMaps(jaaliTex, 3, 0.8, 0.1)));
  jaaliMat.userData.nightOnly = true; glassMaterials.push(jaaliMat);

  // Frustum between a w0×d0 base (y=0) and a w1×d1 top (y=h). w1/d1 = 0 gives a hip ridge or a pyramid apex.
  function frustumGeo(w0, d0, w1, d1, h, uvK = 1 / 3) {
    const pos = [], uv = [], idx = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
    const side = (a, b, c, d) => {
      const base = pos.length / 3, ex = b.clone().sub(a).normalize();
      [a, b, c, d].forEach(p => {
        pos.push(p.x, p.y, p.z);
        const rel = p.clone().sub(a), u = rel.dot(ex);
        uv.push(u * uvK, rel.sub(ex.clone().multiplyScalar(u)).length() * uvK);
      });
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    const a = w0 / 2, b = d0 / 2, c = w1 / 2, e = d1 / 2;
    side(V(-a, 0, b), V(a, 0, b), V(c, h, e), V(-c, h, e));
    side(V(a, 0, b), V(a, 0, -b), V(c, h, -e), V(c, h, e));
    side(V(a, 0, -b), V(-a, 0, -b), V(-c, h, -e), V(c, h, -e));
    side(V(-a, 0, -b), V(-a, 0, b), V(-c, h, e), V(-c, h, -e));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  // Gable dormer, front face at z=0. No bottom face and single-sided roof planes, so from inside
  // the nave (where the main roof is double-sided) the dormer is invisible.
  function kDormer(wd, ht, depth = 1.8) {
    const g = new THREE.Group(), hw = wd / 2, dp = -depth;
    const P = [-hw, 0, 0, hw, 0, 0, 0, ht, 0, hw, 0, dp, -hw, 0, dp, 0, ht, dp, hw, 0, 0, hw, 0, dp, 0, ht, dp, hw, 0, 0, 0, ht, dp, 0, ht, 0,
      -hw, 0, dp, -hw, 0, 0, 0, ht, 0, -hw, 0, dp, 0, ht, 0, 0, ht, dp];
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const uv = []; for (let i = 0; i < P.length; i += 3) uv.push((P[i] + P[i + 2]) * 0.3, P[i + 1] * 0.3);
    bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.computeVertexNormals();
    g.add(new THREE.Mesh(bg, kTrim));
    const iw = wd * 0.6, ih = ht * 0.6, inner = new THREE.Shape(); inner.moveTo(-iw / 2, 0); inner.lineTo(iw / 2, 0); inner.lineTo(0, ih); inner.closePath();
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(inner), kGlass); glass.position.set(0, ht * 0.15, 0.02); g.add(glass);
    const rimS = new THREE.Shape(); rimS.moveTo(-hw - 0.12, -0.05); rimS.lineTo(hw + 0.12, -0.05); rimS.lineTo(0, ht + 0.16); rimS.closePath();
    const hole = new THREE.Path(); hole.moveTo(-hw + 0.1, 0.06); hole.lineTo(0, ht - 0.14); hole.lineTo(hw - 0.1, 0.06); hole.closePath(); rimS.holes.push(hole);
    const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(rimS, { depth: 0.1, bevelEnabled: false }), kTrim); rim.position.z = 0.01; g.add(rim);
    const sl = Math.hypot(hw, ht) + 0.45, ang = Math.atan2(ht, hw);
    [-1, 1].forEach(sd => {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(sl, depth + 0.45), tileMat);
      r.rotation.set(-Math.PI / 2, 0, -sd * ang, 'ZYX');
      r.position.set(sd * (hw / 2 + 0.06), ht / 2 + 0.1, -depth / 2 + 0.22); r.castShadow = true; g.add(r);
    });
    return g;
  }

  function kRoof(o) { // { w, d, rise, o (overhang), kick, top:[w,d], inside, dormers:[{face,f,w,h,off,depth}] }
    const g = new THREE.Group(), mat = o.inside ? tileMatIn : tileMat;
    const ov = o.o == null ? 0.9 : o.o, kick = o.kick == null ? 0.38 : o.kick, w = o.w, d = o.d;
    const skirt = new THREE.Mesh(frustumGeo(w + 2 * ov, d + 2 * ov, w, d, kick), mat);
    const tw = o.top ? o.top[0] : Math.max(0, w - d), td = o.top ? o.top[1] : Math.max(0, d - w);
    const main = new THREE.Mesh(frustumGeo(w, d, tw, td, o.rise), mat); main.position.y = kick;
    [skirt, main].forEach(m => { m.castShadow = true; m.receiveShadow = true; g.add(m); });
    const W = w + 2 * ov, D = d + 2 * ov;
    // soffit: closes the eaves from below (only a ring when the roof is open to the nave)
    (o.inside ? [[W, ov, 0, (d + ov) / 2], [W, ov, 0, -(d + ov) / 2], [ov, d, (w + ov) / 2, 0], [ov, d, -(w + ov) / 2, 0]] : [[W, D, 0, 0]]).forEach(([sx, sz, px, pz]) => { const f = new THREE.Mesh(new THREE.BoxGeometry(sx - 0.04, 0.05, sz - 0.04), kTrim); f.position.set(px, -0.02, pz); g.add(f); });
    [[W + 0.12, 0.22, 0.1, 0, D / 2], [W + 0.12, 0.22, 0.1, 0, -D / 2], [0.1, 0.22, D, W / 2, 0], [0.1, 0.22, D, -W / 2, 0]].forEach(([bx, by, bz, px, pz]) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(bx, by, bz), kTrim); f.position.set(px, -0.04, pz); g.add(f);
    });
    if (td > 0.5 || tw > 0.5) { // white ridge cap
      const rc = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.22, 0.2, td + 0.22), kTrim); rc.position.y = kick + o.rise + 0.05; g.add(rc);
    }
    (o.dormers || []).forEach(dm => {
      const dg = kDormer(dm.w, dm.h, dm.depth || 1.8), f = dm.f || 0.25, y = kick + f * o.rise;
      if (dm.face === 'f' || dm.face === 'b') { const s = dm.face === 'f' ? 1 : -1; dg.position.set(dm.off || 0, y, s * (d / 2 - f * (d / 2 - td / 2))); dg.rotation.y = s > 0 ? 0 : Math.PI; }
      else { const s = dm.face === 'r' ? 1 : -1; dg.position.set(s * (w / 2 - f * (w / 2 - tw / 2)), y, dm.off || 0); dg.rotation.y = s * Math.PI / 2; }
      g.add(dg);
    });
    return g;
  }

  function kBand(parent, w, d, y, h = 0.42) { // terracotta bracket band under the eaves
    [[w + 0.14, h, 0.14, 0, d / 2], [w + 0.14, h, 0.14, 0, -d / 2], [0.14, h, d, w / 2, 0], [0.14, h, d, -w / 2, 0]].forEach(([bx, by, bz, px, pz]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bx, by, bz), dentilMat); m.position.set(px, y, pz); parent.add(m);
    });
  }

  function kCross(s = 1, mat = goldMat) { // budded (St Thomas style) cross on a small orb
    const g = new THREE.Group();
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 12, 10), mat); orb.position.y = 0.2 * s; g.add(orb);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.15 * s, 1.35 * s, 0.15 * s), mat); v.position.y = 1.05 * s; g.add(v);
    const hz = new THREE.Mesh(new THREE.BoxGeometry(0.86 * s, 0.15 * s, 0.15 * s), mat); hz.position.y = 1.3 * s; g.add(hz);
    [[0, 1.8], [0.08, 1.72], [-0.08, 1.72], [0.49, 1.3], [0.41, 1.38], [0.41, 1.22], [-0.49, 1.3], [-0.41, 1.38], [-0.41, 1.22]].forEach(([x, y]) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.075 * s, 8, 6), mat); b.position.set(x * s, y * s, 0); g.add(b);
    });
    g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    return g;
  }

  function archShape(w, h, y0 = 0) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, y0); s.lineTo(w / 2, y0); s.lineTo(w / 2, y0 + h);
    s.quadraticCurveTo(w / 2, y0 + h + w * 0.5, 0, y0 + h + w * 0.8);
    s.quadraticCurveTo(-w / 2, y0 + h + w * 0.5, -w / 2, y0 + h); s.closePath();
    return s;
  }
  const winFrameGeo = new THREE.ExtrudeGeometry(archShape(1.14, 1.55, -0.12), { depth: 0.12, bevelEnabled: false, curveSegments: 6 });
  const winJaaliGeo = new THREE.ShapeGeometry(archShape(0.84, 1.45, 0), 6); winJaaliGeo.translate(0, 0, 0.125);
  function makeWinSet(frameM = kTrim, paneM = jaaliMat) { // all lattice windows of one building → 2 instanced draw calls
    const list = [], q = new THREE.Quaternion(), e = new THREE.Euler();
    return {
      add(x, y, z, ry, s = 1) { list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, ry, 0)).clone(), new THREE.Vector3(s, s, s))); },
      face(cx, cz, half, ry, y, offs, s) { offs.forEach(o => this.add(cx + Math.sin(ry) * half + Math.cos(ry) * o, y, cz + Math.cos(ry) * half - Math.sin(ry) * o, ry, s)); },
      build(parent) {
        [[winFrameGeo, frameM], [winJaaliGeo, paneM]].forEach(([geo, mat]) => {
          const im = new THREE.InstancedMesh(geo, mat, list.length);
          list.forEach((m, i) => im.setMatrixAt(i, m));
          im.frustumCulled = false; im.receiveShadow = true; parent.add(im);
        });
      }
    };
  }

  // Square Kerala tower: storeys with lattice windows, optional open belfry, bracket band, tiled pyramid roof
  function kTower(parent, set, x, z, sz, H, opt = {}) {
    const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
    const SM = opt.mat || kCream, shaftH = opt.belfry ? H - 3.4 : H;
    const sh = new THREE.Mesh(new THREE.BoxGeometry(sz, shaftH, sz), SM); sh.position.y = shaftH / 2; sh.castShadow = sh.receiveShadow = true; g.add(sh);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.38, H, 0.38), kTrim); p.position.set(a * (sz / 2 - 0.1), H / 2, b * (sz / 2 - 0.1)); p.castShadow = true; g.add(p);
    });
    const storeys = Math.floor(shaftH / 3.3 + 0.01);
    for (let i = 1; i <= storeys; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(sz + 0.26, 0.22, sz + 0.26), kTrim); b.position.y = Math.min(i * 3.3, shaftH) - 0.11; g.add(b); }
    for (let i = 0; i < storeys; i++) for (let f = 0; f < 4; f++) {
      if (f === opt.skipFace || (opt.skip && opt.skip(i, f))) continue;
      set.face(x, z, sz / 2 + 0.01, f * Math.PI / 2, i * 3.3 + 0.6, [0], opt.winScale || 0.78);
    }
    if (opt.belfry) {
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3.4, 0.75), SM); p.position.set(a * (sz / 2 - 0.37), shaftH + 1.7, b * (sz / 2 - 0.37)); p.castShadow = true; g.add(p);
      });
      for (let f = 0; f < 4; f++) {
        const ar = new THREE.Mesh(new THREE.TorusGeometry((sz - 1.5) / 2, 0.13, 6, 14, Math.PI), kTrim);
        const ry = f * Math.PI / 2; ar.rotation.y = ry; ar.position.set(Math.sin(ry) * (sz / 2 - 0.1), shaftH + 2.35, Math.cos(ry) * (sz / 2 - 0.1)); g.add(ar);
      }
    }
    kBand(g, sz + 0.1, sz + 0.1, H - 0.3);
    const rs = sz + 0.2, roof = kRoof({ w: rs, d: rs, o: 0.75, rise: sz * 0.6,
      dormers: opt.dormers === false ? [] : ['f', 'b', 'l', 'r'].map(face => ({ face, f: 0.12, w: sz * 0.42, h: sz * 0.24, depth: 1.1 })) });
    roof.position.y = H; g.add(roof);
    let top = H + 0.38 + sz * 0.6;
    if (opt.tier) { // extra upper storey (pagoda style)
      const s2 = sz * 0.62, h2 = 2.6;
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(s2, h2 + 1.2, s2), SM); t2.position.y = top - 1.0 + (h2 + 1.2) / 2 - 0.2; t2.castShadow = true; g.add(t2);
      for (let f = 0; f < 4; f++) set.face(x, z, s2 / 2 + 0.01, f * Math.PI / 2, top + 0.1, [0], 0.48);
      kBand(g, s2, s2, top + h2 - 0.45, 0.34);
      const r2 = kRoof({ w: s2 + 0.15, d: s2 + 0.15, o: 0.6, rise: s2 * 0.62, kick: 0.3, dormers: false });
      r2.position.y = top + h2 - 0.2; g.add(r2); top = top + h2 - 0.2 + 0.3 + s2 * 0.62;
    }
    const c = kCross(opt.crossScale || 0.8, opt.crossMat || goldMat); c.position.y = top - 0.08; g.add(c);
    return g;
  }

  function kKalkurishu(s = 1) { // granite open-air cross (kalkurishu) of the St Thomas Christian churches
    const g = new THREE.Group(), add = (geo, y, mat = graniteMat) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    let y = 0;
    [[2.2, 0.36], [1.75, 0.36], [1.35, 0.36]].forEach(([w, h]) => { add(new THREE.BoxGeometry(w * s, h * s, w * s), y + h * s / 2); y += h * s; });
    add(new THREE.BoxGeometry(0.95 * s, 1.7 * s, 0.95 * s), y + 0.85 * s);
    [0.12, 1.55].forEach(k => add(new THREE.BoxGeometry(1.1 * s, 0.14 * s, 1.1 * s), y + k * s));
    y += 1.7 * s;
    add(new THREE.BoxGeometry(1.15 * s, 0.26 * s, 1.15 * s), y + 0.13 * s); y += 0.26 * s;
    add(new THREE.CylinderGeometry(0.26 * s, 0.32 * s, 2.6 * s, 14), y + 1.3 * s); y += 2.6 * s;
    add(new THREE.CylinderGeometry(0.45 * s, 0.28 * s, 0.32 * s, 14), y + 0.16 * s); y += 0.32 * s;
    const c = kCross(1.7 * s, graniteMat); c.position.y = y - 0.25 * s; g.add(c);
    const lamp = add(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 0.25 * s, 10), 1.2 * s, goldMat); lamp.position.z = 0.62 * s;
    return g;
  }

  // ---------------- Central Plaza, Ring Walkway & Front Scripture Avenue ----------------
  const avenueDeck = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.14, 33.5), cobbleMat);
  avenueDeck.position.set(0, 0.01, 24.5); avenueDeck.receiveShadow = true; scene.add(avenueDeck);
  const runner = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.04, 31.5), new THREE.MeshStandardMaterial({ color: '#b99f77', roughness: 0.85 }));
  runner.position.set(0, 0.08, 24.5); runner.receiveShadow = true; scene.add(runner);

  // Circular village path encircling the centered church
  const ringWalk = new THREE.Mesh(new THREE.RingGeometry(15.5, 18.8, 56), ringCobbleMat);
  ringWalk.rotation.x = -Math.PI / 2; ringWalk.position.set(0, 0.06, -1.5); ringWalk.receiveShadow = true; scene.add(ringWalk);

  // ---------------- CENTERED REAL-WORLD OPENABLE CHURCH (x=0, z=-4!) ----------------
  const church = new THREE.Group();
  church.position.set(0, 0, -4);
  scene.add(church);

  // Checkerboard marble interior floor texture
  const marbleTex = makeCanvas(256, 256, (ctx, w, h) => {
    const s = w / 4;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f6f0e2' : '#c7bda8';
        ctx.fillRect(c * s, r * s, s, s);
      }
    }
  });
  marbleTex.wrapS = marbleTex.wrapT = THREE.RepeatWrapping;
  marbleTex.repeat.set(4, 6);

  const innerWallMat = new THREE.MeshStandardMaterial({ color: '#f8f2e4', roughness: 0.85, side: THREE.DoubleSide });
  const marbleFloorMat = new THREE.MeshStandardMaterial(Object.assign({ map: marbleTex, roughness: 1, metalness: 0.06 }, pbrMaps(marbleTex, 0.8, 0.22, 0.1)));
  const carpetMat = new THREE.MeshStandardMaterial({ color: '#8f1f1b', roughness: 0.9 });
  const clothMat = new THREE.MeshStandardMaterial({ color: '#fffdf8', roughness: 0.6 });
  const ceilingWoodMat = new THREE.MeshStandardMaterial(Object.assign({ map: woodTex, color: '#6a452a', roughness: 1 }, woodPBR));

  // Solid foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.9, 21.2), stoneMat);
  plinth.position.y = 0.25; plinth.receiveShadow = true; plinth.castShadow = true; church.add(plinth);

  // Interior Marble Nave Floor & Crimson Woven Center Aisle Carpet
  const naveFloor = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 19.6), marbleFloorMat);
  naveFloor.rotation.x = -Math.PI / 2; naveFloor.position.y = 0.73; naveFloor.receiveShadow = true; church.add(naveFloor);
  const aisleCarpet = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.04, 15.8), carpetMat);
  aisleCarpet.position.set(0, 0.74, 1.8); aisleCarpet.receiveShadow = true; church.add(aisleCarpet);

  // Real Hollow Exterior/Interior Walls (allows walking right INSIDE!)
  const wallH = 8.2, wallT = 0.42;
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, 19.8), stuccoMat);
  leftWall.position.set(-5.78, 4.5, 0); leftWall.castShadow = true; leftWall.receiveShadow = true; church.add(leftWall);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, 19.8), stuccoMat);
  rightWall.position.set(5.78, 4.5, 0); rightWall.castShadow = true; rightWall.receiveShadow = true; church.add(rightWall);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.98, wallH, wallT), stuccoMat);
  backWall.position.set(0, 4.5, -9.69); backWall.castShadow = true; backWall.receiveShadow = true; church.add(backWall);

  // Front facade wall split around an actual OPENABLE doorway (width 3.2m, x: -1.6..+1.6, height 4.1m)
  const fLeft = new THREE.Mesh(new THREE.BoxGeometry(4.38, wallH, wallT), stuccoMat);
  fLeft.position.set(-3.79, 4.5, 9.69); fLeft.castShadow = true; church.add(fLeft);
  const fRight = new THREE.Mesh(new THREE.BoxGeometry(4.38, wallH, wallT), stuccoMat);
  fRight.position.set(3.79, 4.5, 9.69); fRight.castShadow = true; church.add(fRight);
  const fLintel = new THREE.Mesh(new THREE.BoxGeometry(3.22, 4.1, wallT), stuccoMat);
  fLintel.position.set(0, 6.55, 9.69); fLintel.castShadow = true; church.add(fLintel);

  // Subtle cream wainscot interior side panels
  [-5.54, 5.54].forEach(wx => {
    const pan = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 18.8), woodMat);
    pan.position.set(wx, 1.48, 0); church.add(pan);
  });

  const sAng = Math.atan2(5.35, 6.9); // slope of the interior roof trusses
  const trusses = new THREE.Group(); church.add(trusses);
  // Exposed dark-wood Cathedral Ceiling Rafters / Trusses inside
  for (let tz = -7.5; tz <= 7.5; tz += 3.0) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.32, 0.34), ceilingWoodMat);
    tie.position.set(0, 8.35, tz); trusses.add(tie);
    if (Math.abs(tz) > 5) continue; // hip ends are lower: tie beam only
    const lRaf = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.28, 0.28), ceilingWoodMat);
    lRaf.position.set(-2.9, 10.6, tz); lRaf.rotation.z = sAng; trusses.add(lRaf);
    const rRaf = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.28, 0.28), ceilingWoodMat);
    rRaf.position.set(2.9, 10.6, tz); rRaf.rotation.z = -sAng; trusses.add(rRaf);
  }

  const flatCeil = new THREE.Group(); flatCeil.visible = false; church.add(flatCeil); // coffered ceiling for the octagonal church
  { const c = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.12, 19.4), ceilingWoodMat); c.position.y = 8.55; flatCeil.add(c);
    for (let z = -9; z <= 9; z += 2.25) { const b = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.2, 0.18), goldMat); b.position.set(0, 8.42, z); flatCeil.add(b); }
    for (let x = -5; x <= 5; x += 2.5) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 19.4), goldMat); b.position.set(x, 8.42, 0); flatCeil.add(b); } }
  const apseMat = stuccoMat.clone();
  // Rear Apse shell
  const apse = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.4, 6.4, 20, 1, false, Math.PI / 2, Math.PI), apseMat);
  apse.position.set(0, 3.6, -9.8); apse.castShadow = true; church.add(apse);
  const apseRoof = new THREE.Mesh(new THREE.ConeGeometry(4.75, 2.8, 20, 1, false, Math.PI / 2, Math.PI), roofMat);
  apseRoof.position.set(0, 8.2, -9.8); church.add(apseRoof);

  // Front stone steps
  for (let i = 0; i < 4; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(6.8 + i * 0.6, 0.22, 1.3 + i * 0.7), stoneMat);
    step.position.set(0, 0.62 - i * 0.16, 10.55 + i * 0.52); step.receiveShadow = true; church.add(step);
  }

  // Stone doorway trim + HINGED OPENABLE DOUBLE WOODEN DOORS!
  const dLeftP = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 0.56), stoneMat); dLeftP.position.set(-1.75, 2.9, 9.76); church.add(dLeftP);
  const dRightP = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 0.56), stoneMat); dRightP.position.set(1.75, 2.9, 9.76); church.add(dRightP);
  const dTopP = new THREE.Mesh(new THREE.BoxGeometry(3.95, 0.55, 0.58), stoneMat); dTopP.position.set(0, 4.78, 9.76); church.add(dTopP);

  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-1.52, 0.73, 9.65);
  church.add(leftDoorPivot);
  const lLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.82, 0.2), woodMat);
  lLeaf.position.set(0.75, 1.91, 0); lLeaf.castShadow = true; leftDoorPivot.add(lLeaf);
  const lRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 8, 14), goldMat);
  lRing.position.set(1.22, 1.55, 0.13); leftDoorPivot.add(lRing);
  const lRingIn = lRing.clone(); lRingIn.position.z = -0.13; leftDoorPivot.add(lRingIn);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(1.52, 0.73, 9.65);
  church.add(rightDoorPivot);
  const rLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.82, 0.2), woodMat);
  rLeaf.position.set(-0.75, 1.91, 0); rLeaf.castShadow = true; rightDoorPivot.add(rLeaf);
  const rRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 8, 14), goldMat);
  rRing.position.set(-1.22, 1.55, 0.13); rightDoorPivot.add(rRing);
  const rRingIn = rRing.clone(); rRingIn.position.z = -0.13; rightDoorPivot.add(rRingIn);

  const clickableDoors = [lLeaf, rLeaf];

  // Double-sided Stained-Glass Rose & Lancet Windows (glow beautifully BOTH inside & outside!)
  const roseMat = new THREE.MeshStandardMaterial({ map: roseTex, emissiveMap: roseTex, emissive: '#ffd37a', emissiveIntensity: 0.35, side: THREE.DoubleSide });
  glassMaterials.push(roseMat);
  const roseRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.16, 10, 32), trimMat); roseRing.position.set(0, 6.75, 9.44); church.add(roseRing);
  const roseDisc = new THREE.Mesh(new THREE.CircleGeometry(1.22, 32), roseMat); roseDisc.position.set(0, 6.75, 9.45); roseDisc.rotation.y = Math.PI; church.add(roseDisc);

  const lancetMat = new THREE.MeshStandardMaterial({ map: lancetTex, emissiveMap: lancetTex, emissive: '#ffc46b', emissiveIntensity: 0.32, side: THREE.DoubleSide });
  glassMaterials.push(lancetMat);
  [-6.4, -2.15, 2.15, 6.4].forEach(wz => [-1, 1].forEach(side => {
    const wg = new THREE.Group();
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 3.2), lancetMat); gl.position.y = 4.9;
    const ar = new THREE.Mesh(new THREE.CircleGeometry(0.725, 16, 0, Math.PI), lancetMat); ar.position.set(0, 6.5, 0.01);
    wg.add(gl, ar); wg.position.set(side * 5.99, 0, wz); wg.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    // Matching inner stained glass view
    const wgIn = wg.clone(); wgIn.position.x = side * 5.53; wgIn.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; church.add(wgIn);
  }));

  // ---------------- REAL-WORLD CHURCH INTERIOR DESIGN ----------------
  const interiorFlames = [], flameMat = glowMat({ color: '#ffcc55' });

  // 1) Raised Two-Step Marble Sanctuary Platform
  const sancStep1 = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.26, 5.2), new THREE.MeshStandardMaterial({ color: '#ede4d1', roughness: 0.4 }));
  sancStep1.position.set(0, 0.86, -7.1); sancStep1.receiveShadow = true; church.add(sancStep1);
  const sancStep2 = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.26, 3.6), carpetMat);
  sancStep2.position.set(0, 1.12, -7.85); sancStep2.receiveShadow = true; church.add(sancStep2);

  // 2) Carved Marble High Altar Table + Embroidered Cloth + Gold Frontal Cross
  const altarBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.02, 1.25), new THREE.MeshStandardMaterial({ color: '#f9f5eb', roughness: 0.35 }));
  altarBase.position.set(0, 1.76, -7.2); altarBase.castShadow = true; church.add(altarBase);
  const altarCloth = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.16, 1.38), clothMat);
  altarCloth.position.set(0, 2.26, -7.2); church.add(altarCloth);
  const altarCrossFront = createGoldCross(0.32); altarCrossFront.position.set(0, 1.35, -6.54); church.add(altarCrossFront);

  // 3) Golden Tabernacle & Rear Gradine + Sanctuary Altar Cross
  const tabBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 0.85), new THREE.MeshStandardMaterial({ color: '#ede3ce' }));
  tabBase.position.set(0, 1.48, -8.85); church.add(tabBase);
  const tabernacle = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.95, 0.72), goldMat);
  tabernacle.position.set(0, 2.18, -8.85); church.add(tabernacle);
  const tabDome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), goldMat);
  tabDome.position.set(0, 2.66, -8.85); church.add(tabDome);
  const bigAltarCross = createGoldCross(1.35); bigAltarCross.position.set(0, 3.05, -9.2); church.add(bigAltarCross);

  // Hanging Red Sanctuary Lamp beside Tabernacle
  const lampChain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 4.2, 6), goldMat);
  lampChain.position.set(2.15, 6.2, -7.8); church.add(lampChain);
  const redLamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glowMat({ color: '#e63329' }));
  redLamp.position.set(2.15, 4.0, -7.8); church.add(redLamp);

  // 4) 6 Brass Altar Candlesticks with Live Flickering Flames + Flanking Floral Bouquets
  [-1.45, -1.05, -0.65, 0.65, 1.05, 1.45].forEach(cx => {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.46, 8), goldMat);
    stick.position.set(cx, 2.55, -7.35); church.add(stick);
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8), clothMat);
    wax.position.set(cx, 2.9, -7.35); church.add(wax);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), flameMat);
    fl.position.set(cx, 3.12, -7.35); church.add(fl);
    interiorFlames.push({ mesh: fl, phase: Math.random() * 6 });
  });
  [-2.35, 2.35].forEach(fx => {
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.48, 10), goldMat);
    vase.position.set(fx, 1.48, -7.1); church.add(vase);
    for (let k = 0; k < 5; k++) {
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 6), new THREE.MeshStandardMaterial({ color: k % 2 ? '#fffaf0' : '#f4b942' }));
      bloom.position.set(fx + (Math.random() - 0.5) * 0.32, 1.85 + Math.random() * 0.2, -7.1 + (Math.random() - 0.5) * 0.28);
      church.add(bloom);
    }
  });

  // 5) Carved Wooden Lectern / Ambo (left) with open Bible & Presider's Chair (right)
  const ambo = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.35, 0.65), woodMat);
  ambo.position.set(-3.15, 1.65, -6.1); church.add(ambo);
  const openBible = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.38), clothMat);
  openBible.position.set(-3.15, 2.38, -6.08); openBible.rotation.x = 0.32; church.add(openBible);
  const pChair = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.45, 0.68), woodMat);
  pChair.position.set(3.2, 1.72, -6.5); church.add(pChair);
  const pCush = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.58), carpetMat);
  pCush.position.set(3.2, 1.5, -6.42); church.add(pCush);

  // 6) Two Rows of Carved Wooden Pews (6 rows × 2 sides) with kneelers
  for (let r = 0; r < 6; r++) {
    const pz = -2.2 + r * 1.85;
    [-3.15, 3.15].forEach(px => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.14, 0.52), woodLightMat);
      seat.position.set(px, 1.18, pz); seat.castShadow = true; church.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.68, 0.12), woodMat);
      back.position.set(px, 1.52, pz + 0.24); back.rotation.x = 0.1; church.add(back);
      const kneeler = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.1, 0.2), carpetMat);
      kneeler.position.set(px, 0.85, pz + 0.55); church.add(kneeler);
      [-1.7, 1.7].forEach(ex => {
        const end = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.62), woodMat);
        end.position.set(px + ex, 1.28, pz + 0.04); church.add(end);
      });
    });
  }

  // 7) Hanging Brass Chandeliers & Soft Warm Interior Lighting
  const chandelierMat = new THREE.MeshStandardMaterial({ color: '#fff3cc', emissive: '#ffbb44', emissiveIntensity: 1.5 }); lanternBulbs.push(chandelierMat);
  [-4.2, 0.8, 5.8].forEach(cz => {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.0, 6), goldMat);
    chain.position.set(0, 7.2, cz); church.add(chain);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.055, 8, 22), goldMat);
    hoop.rotation.x = Math.PI / 2; hoop.position.set(0, 5.75, cz); church.add(hoop);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bMat = chandelierMat;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bMat);
      bulb.position.set(Math.cos(a) * 0.88, 5.9, cz + Math.sin(a) * 0.88); church.add(bulb);
    }
  });
  const altarGlow = new THREE.PointLight('#ffdca0', 2.2, 18); altarGlow.position.set(0, 5.4, -4.5); church.add(altarGlow);
  const naveGlow = new THREE.PointLight('#ffdfad', 1.7, 18); naveGlow.position.set(0, 5.2, 3.5); church.add(naveGlow);

  // 8) West Wooden Confessional Booth & East Votive Prayer Candle Stand
  const conf = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.55, 2.2), woodMat);
  conf.position.set(-4.95, 2.0, 7.2); church.add(conf);
  const confCurtain = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.85), carpetMat);
  confCurtain.rotation.y = Math.PI / 2; confCurtain.position.set(-4.4, 1.85, 7.2); church.add(confCurtain);

  const vRack = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 0.65), ironMat);
  vRack.position.set(4.55, 1.2, 7.2); church.add(vRack);
  for (let i = 0; i < 7; i++) {
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), flameMat);
    fl.position.set(3.98 + i * 0.19, 1.8, 7.2); church.add(fl);
    interiorFlames.push({ mesh: fl, phase: Math.random() * 6 });
  }

  // Soft Diagonal Golden Sunbeams streaming through stained glass across the pews!
  const beamMat = glowMat({ color: '#ffe59b', transparent: true, opacity: 0.085, side: THREE.DoubleSide, depthWrite: false });
  [-3.8, 1.6].forEach(bz => {
    const b1 = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 8.2), beamMat);
    b1.position.set(-2.9, 3.6, bz); b1.rotation.z = -0.62; b1.rotation.y = 0.15; church.add(b1);
    const b2 = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 8.2), beamMat);
    b2.position.set(2.9, 3.6, bz); b2.rotation.z = 0.62; b2.rotation.y = -0.15; church.add(b2);
  });

  // ---------------- Church exteriors (one is shown at a time; see churches.js) ----------------
  function sideArcade(church) {
    // Side arcades (verandas) with arched colonnades and lean-to tiled roofs
    [-1, 1].forEach(sd => {
      const ax = sd * 7.9, cols = [-6.2, -3.1, 0, 3.1, 6.0];
      const floor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.32, 12.9), stoneMat); floor.position.set(sd * 7.1, 0.16, -0.1); floor.receiveShadow = true; church.add(floor);
      cols.forEach((cz, i) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 4.6, 12), kTrim); col.position.set(ax, 2.6, cz); col.castShadow = true; church.add(col);
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), kTrim); base.position.set(ax, 0.45, cz); church.add(base);
        if (i < cols.length - 1) {
          const gap = cols[i + 1] - cz, ar = new THREE.Mesh(new THREE.TorusGeometry(gap / 2 - 0.2, 0.12, 6, 16, Math.PI), kTrim);
          ar.rotation.y = Math.PI / 2; ar.position.set(ax, 3.05, cz + gap / 2); church.add(ar);
        }
      });
      const ent = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 12.7), kTrim); ent.position.set(ax, 5.1, -0.1); church.add(ent);
      const run = 2.55, drop = 1.25, slab = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(run, drop), 0.14, 13.2), tileMat);
      slab.position.set(sd * (6.0 + run / 2), 5.55 + 0.07, -0.1); slab.rotation.z = -sd * Math.atan2(drop, run); slab.castShadow = true; slab.receiveShadow = true; church.add(slab);
      const fas = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 13.2), kTrim); fas.position.set(sd * (6.0 + run), 4.92, -0.1); church.add(fas);
    });

  }
  // Four walls of a tower that rises out of a pitched roof; the bottoms follow the roof line so nothing hangs inside
  function lanternWalls(g, { cs, zc, cy1, ridge, slope, wall, trim }) {
    const h = cs / 2, low = ridge - h * slope, pent = new THREE.Shape();
    pent.moveTo(-h, low); pent.lineTo(0, ridge); pent.lineTo(h, low); pent.lineTo(h, cy1); pent.lineTo(-h, cy1); pent.closePath();
    const geo = new THREE.ExtrudeGeometry(pent, { depth: 0.3, bevelEnabled: false });
    [h - 0.3, -h].forEach(z => { const m = new THREE.Mesh(geo, wall); m.position.z = zc + z; m.castShadow = m.receiveShadow = true; g.add(m); });
    const y0 = ridge - (h - 0.15) * slope - 0.05;
    [-1, 1].forEach(sd => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, cy1 - y0, cs - 0.6), wall); m.position.set(sd * (h - 0.15), (cy1 + y0) / 2, zc); m.castShadow = m.receiveShadow = true; g.add(m); });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.36, cy1 - low, 0.36), trim); p.position.set(a * (h - 0.05), (cy1 + low) / 2, zc + b * (h - 0.05)); g.add(p); });
  }
  const tint = color => new THREE.MeshStandardMaterial(Object.assign({ map: stuccoTex, color, roughness: 1 }, stuccoPBR));
  function buildParel() {
    const church = new THREE.Group();
    // ---------- Kerala-style exterior (design inspired by St Mary's Basilica, Parel, Changanassery) ----------
    const churchWin = makeWinSet();

    // Main nave hip roof: flared terracotta eaves, white fascia, gable dormers on all four slopes
    const naveRoof = kRoof({ w: 12.0, d: 19.8, o: 0.95, rise: 4.6, inside: true, dormers: [
      { face: 'f', f: 0.22, w: 3.2, h: 1.7, depth: 2.4 }, { face: 'b', f: 0.22, w: 3.2, h: 1.7, depth: 2.4 },
      { face: 'l', f: 0.24, w: 2.4, h: 1.25, off: 6.2 }, { face: 'l', f: 0.24, w: 2.4, h: 1.25, off: -6.2 },
      { face: 'r', f: 0.24, w: 2.4, h: 1.25, off: 6.2 }, { face: 'r', f: 0.24, w: 2.4, h: 1.25, off: -6.2 }] });
    naveRoof.position.y = 8.2; church.add(naveRoof);
    kBand(church, 11.98, 19.8, 8.35, 0.4);

    // Nave walls: white pilasters, lattice windows below the arcades and in the clerestory
    for (let z = -8.6; z <= 8.7; z += 3.0) [-1, 1].forEach(sd => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7.9, 0.42), kTrim); p.position.set(sd * 6.06, 4.6, z); church.add(p);
    });
    [-1, 1].forEach(sd => {
      churchWin.face(0, 0, 6.0, sd * Math.PI / 2, 1.25, [-4.5, -1.5, 1.5, 4.5], 0.86);
      churchWin.face(0, 0, 6.0, sd * Math.PI / 2, 6.3, [-4.5, -1.5, 1.5, 4.5], 0.7);
    });
    [-4.6, 4.6].forEach(x => churchWin.add(x, 1.6, 9.91, 0, 0.8));

    sideArcade(church);
    // ---------- Towers: two front towers with open belfries, two rear towers (rear-right has a pagoda tier) ----------
    const towerL = kTower(church, churchWin, -7.4, 8.0, 3.6, 13.4, { belfry: true, skipFace: 1, skip: (i, f) => i === 2 && f === 0 });
    kTower(church, churchWin, 7.4, 8.0, 3.6, 13.4, { belfry: true, skipFace: 3 });
    kTower(church, churchWin, -7.4, -8.6, 3.4, 10.6, { skipFace: 1 });
    kTower(church, churchWin, 7.4, -8.6, 3.4, 11.2, { skipFace: 3, tier: true });
    const tower = towerL; // the bell hangs in the front-left belfry
    const cf = new THREE.Mesh(new THREE.CircleGeometry(0.95, 28), new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.5 })); cf.position.set(0, 8.3, 1.82); tower.add(cf);
    const cfRim = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.08, 8, 28), goldMat); cfRim.position.copy(cf.position); tower.add(cfRim);
    // ---------- Central lantern tower rising out of the roof, with a two-tier pagoda roof and a blue cross ----------
    const ct = new THREE.Group(); church.add(ct);
    const cs = 6.0, cy1 = 15.4, k = 4.6 / 6.0; // k = roof slope (rise per metre)
    lanternWalls(ct, { cs, zc: 0, cy1, ridge: 13.18, slope: k, wall: kCream, trim: kTrim }); // open shaft rising out of the roof
    for (let f = 0; f < 4; f++) churchWin.face(0, 0, cs / 2 + 0.01, f * Math.PI / 2, 13.25, [-1.3, 1.3], 0.62);
    const ctCeil = new THREE.Mesh(new THREE.BoxGeometry(cs - 0.6, 0.14, cs - 0.6), ceilingWoodMat); ctCeil.position.y = cy1 - 0.1; ct.add(ctCeil);
    kBand(ct, cs, cs, cy1 - 0.25);
    const ctRoof1 = kRoof({ w: cs + 0.1, d: cs + 0.1, o: 0.95, rise: 1.4, top: [4.0, 4.0] }); ctRoof1.position.y = cy1; ct.add(ctRoof1);
    const drumY0 = cy1 + 0.38 + 1.4;
    const drum = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.9, 4.0), kCream); drum.position.y = drumY0 + 0.85; drum.castShadow = true; ct.add(drum);
    for (let f = 0; f < 4; f++) churchWin.face(0, 0, 2.01, f * Math.PI / 2, drumY0 + 0.05, [-0.85, 0, 0.85], 0.36);
    kBand(ct, 4.0, 4.0, drumY0 + 1.62, 0.32);
    const ctRoof2 = kRoof({ w: 4.1, d: 4.1, o: 0.85, rise: 2.6, dormers: ['f', 'b', 'l', 'r'].map(face => ({ face, f: 0.1, w: 1.5, h: 0.85, depth: 1.2 })) });
    ctRoof2.position.y = drumY0 + 1.8; ct.add(ctRoof2);
    const blueCross = kCross(1.45, kBlue); blueCross.position.y = drumY0 + 1.8 + 0.38 + 2.6 - 0.1; ct.add(blueCross);

    // ---------- Front porch: columns, balustrade, hip roof with a big stained-glass gable ----------
    const porch = new THREE.Group(); porch.position.set(0, 0, 12.1); church.add(porch);
    [-4.0, -2.2, 2.2, 4.0].forEach(px => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 5.5, 16), kTrim); col.position.set(px, 2.75, 1.6); col.castShadow = true; porch.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.62), kTrim); cap.position.set(px, 5.55, 1.6); porch.add(cap);
    });
    [-4.0, 4.0].forEach(px => { const pil = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.6, 0.3), kTrim); pil.position.set(px, 2.95, -2.05); porch.add(pil); });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.5, 0.5), kTrim); beam.position.set(0, 5.8, 1.6); porch.add(beam);
    [-4.0, 4.0].forEach(px => {
      const sb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 3.7), kTrim); sb.position.set(px, 5.8, -0.2); porch.add(sb);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 3.5), kTrim); rail.position.set(px, 1.75, -0.2); porch.add(rail);
      for (let z = -1.7; z <= 1.3; z += 0.42) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 6), kTrim); b.position.set(px, 1.25, z); porch.add(b); }
    });
    const porchRoof = kRoof({ w: 8.7, d: 3.6, o: 0.7, kick: 0.3, rise: 2.0, dormers: [{ face: 'f', f: 0.0, w: 4.6, h: 2.3, depth: 2.3 }] });
    porchRoof.position.y = 6.05; porch.add(porchRoof);
    const porchCross = createGoldCross(0.42); porchCross.position.set(0, 6.05 + 0.3 + 2.3 - 0.05, 1.82); porch.add(porchCross);

    churchWin.build(church);

    return { group: church, bell: [-7.4, 13.0, 8.0], ceiling: 'truss', wall: '#f6ecd8',
      boxes: [[-9.7, -4.9, 1.6, 6.4], [4.9, 9.7, 1.6, 6.4], [-9.6, -5.0, -15.0, -10.2], [5.0, 9.6, -15.0, -10.2], [-8.9, -5.9, -10.8, 2.0], [5.9, 8.9, -10.8, 2.0]],
      solids: [-4.0, -2.2, 2.2, 4.0].map(x => ({ x, z: 9.7, r: 0.38 })), star: [0, 8.0, 14.9],
      lights: [[[-4.95, 6.05, 14.6], [4.95, 6.05, 14.6]], [[-2.4, 6.4, 14.1], [0, 8.8, 14.1], [2.4, 6.4, 14.1]], [[-6.9, 8.2, 10.8], [-6.9, 8.2, -10.8]], [[6.9, 8.2, -10.8], [6.9, 8.2, 10.8]],
        ...[-1, 1].flatMap(s => [[[s * 5, 13.35, 10.5], [s * 9.9, 13.35, 10.5], [s * 9.9, 13.35, 5.6]], [[s * 5.6, 0.4, 10], [s * 5.6, 13.2, 10]], [[s * 9.3, 0.4, 10], [s * 9.3, 13.2, 10]], [[s * 8.55, 4.95, -6.6], [s * 8.55, 4.95, 6.4]]]),
        [[-4, 15.35, 4], [4, 15.35, 4], [4, 15.35, -4], [-4, 15.35, -4], [-4, 15.35, 4]], [[-2.9, 18.9, 2.9], [2.9, 18.9, 2.9], [2.9, 18.9, -2.9], [-2.9, 18.9, -2.9], [-2.9, 18.9, 2.9]]] };
  }
  const bellPivot = new THREE.Group(); church.add(bellPivot);
  const bellMesh = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0, 0), new THREE.Vector2(0.3, -0.12), new THREE.Vector2(0.45, -0.6),
    new THREE.Vector2(0.66, -1.2), new THREE.Vector2(0.84, -1.45), new THREE.Vector2(0.58, -1.2)
  ], 18), new THREE.MeshStandardMaterial({ color: '#c89b3b', metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide }));
  bellMesh.castShadow = true; bellPivot.add(bellMesh);


  // ---------------- TWO FACING SCRIPTURE WALLS IN FRONT OF CHURCH ----------------
  const wallPanels = [];
  const stationWallData = [];

  function buildScriptureWall(side) {
    const isLeft = side === 'left';
    const xW = isLeft ? -6.95 : 6.95;
    const zMin = isLeft ? 10.2 : 8.2, zMax = isLeft ? 38.8 : 36.8;
    const len = zMax - zMin, zm = (zMin + zMax) / 2;
    const wB = new THREE.Mesh(new THREE.BoxGeometry(0.56, 4.45, len), stuccoMat);
    wB.position.set(xW, 2.22, zm); wB.castShadow = true; wB.receiveShadow = true; scene.add(wB);
    const bs = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.52, len + 0.4), stoneMat);
    bs.position.set(xW, 0.26, zm); bs.receiveShadow = true; scene.add(bs);
    const cp = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.26, len + 0.6), roofMat);
    cp.position.set(xW, 4.56, zm); cp.castShadow = true; scene.add(cp);
    [zMin, zMax].forEach(ez => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.92, 4.75, 0.92), trimMat);
      p.position.set(xW, 2.37, ez); p.castShadow = true; scene.add(p);
      const mc = createGoldCross(0.26); mc.position.set(xW, 4.75, ez); scene.add(mc);
    });
  }
  buildScriptureWall('left');
  buildScriptureWall('right');

  STATIONS.forEach(s => {
    const isLeft = s.side === 'left';
    const mc = document.createElement('canvas'); mc.width = 1024; mc.height = 864;
    const mCtx = mc.getContext('2d');
    paintWallCanvas(mCtx, 1024, 864, s, lang);
    const tex = new THREE.CanvasTexture(mc); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const fg = new THREE.Group();
    fg.position.set(isLeft ? -6.62 : 6.62, 2.38, s.wallZ);
    fg.rotation.y = isLeft ? Math.PI / 2 : -Math.PI / 2;

    const bMat = new THREE.MeshStandardMaterial({ color: '#c99733', emissive: '#f0b636', emissiveIntensity: 0.08, roughness: 0.45 });
    fg.add(new THREE.Mesh(new THREE.BoxGeometry(3.92, 3.36, 0.12), bMat));
    const pMat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#fff1cf', emissiveIntensity: 0.2, roughness: 0.6 });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.74, 3.16), pMat);
    board.position.z = 0.07; board.userData = { stationId: s.id };
    fg.add(board); wallPanels.push(board);

    const sMat = new THREE.MeshStandardMaterial({ color: '#ffebb0', emissive: '#ffab36', emissiveIntensity: 0.2 });
    lanternBulbs.push(sMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), sMat); bulb.position.set(0, 1.8, 0.28); fg.add(bulb);
    scene.add(fg);

    const rMat = glowMat({ color: '#e6ac2f', transparent: true, opacity: 0.32, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.88, 20), rMat);
    ring.rotation.x = -Math.PI / 2; ring.position.set(s.x, 0.11, s.z); scene.add(ring);

    stationWallData.push({ station: s, ctx: mCtx, tex, borderMat: bMat, boardMat: pMat, ringMat: rMat });
  });

  function redrawAllWallMurals() {
    stationWallData.forEach(item => { paintWallCanvas(item.ctx, 1024, 864, item.station, lang); item.tex.needsUpdate = true; });
  }
  // Paint again once the self-hosted fonts have loaded (Malayalam needs its font to shape correctly)
  if (document.fonts && document.fonts.load) {
    Promise.all(['800 40px "Noto Sans Malayalam"', '700 40px "Noto Sans Malayalam"', '800 40px "Nunito"', '700 40px "Nunito"', '800 40px "Fraunces"', '600 40px "Fraunces"']
      .map(f => document.fonts.load(f, f.includes('Malayalam') ? 'മലയാളം' : 'Aa').catch(() => null)))
      .then(() => { redrawAllWallMurals(); repaintBoards(); });
  }

  // ---------------- Kalkurishu in front of the main church ----------------
  const SOLIDS = []; // round obstacles Daniel can't walk through: {x, z, r}
  const kalk = kKalkurishu(0.72); kalk.position.set(-4.3, 0.05, 10.9); scene.add(kalk); SOLIDS.push({ x: -4.3, z: 10.9, r: 1.0 });

  // ---------------- St Antony's Forane Church on the west hill (design inspired by Kurumpanadam) ----------------
  const CHAPEL = { x: -31, z: -8 };
  const chapelY = terrainHeight(CHAPEL.x, CHAPEL.z) + 0.15;
  const westHill = new THREE.Group(); scene.add(westHill); // hidden when another district is chosen
  const chapel = new THREE.Group(); chapel.position.set(CHAPEL.x, chapelY, CHAPEL.z); chapel.rotation.y = Math.PI / 2; westHill.add(chapel); // faces east, towards the village
  const chapelWin = makeWinSet();
  const cPlinth = new THREE.Mesh(new THREE.BoxGeometry(11, 3.4, 19.2), stoneMat); cPlinth.position.set(0, -1.6, 0.6); cPlinth.receiveShadow = true; chapel.add(cPlinth);
  const cNave = new THREE.Mesh(new THREE.BoxGeometry(7, 6.0, 12.4), kCream); cNave.position.set(0, 3.1, -0.8); cNave.castShadow = cNave.receiveShadow = true; chapel.add(cNave);
  for (let z = -6.9; z <= 5.4; z += 3.05) [-1, 1].forEach(sd => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.0, 0.36), kTrim); p.position.set(sd * 3.55, 3.1, z); chapel.add(p); });
  [-1, 1].forEach(sd => chapelWin.face(0, -0.8, 3.51, sd * Math.PI / 2, 1.2, [-4.6, -1.55, 1.5], 0.95));
  kBand(chapel, 7.0, 12.4, 5.9, 0.4);
  const cRoof = kRoof({ w: 7.1, d: 12.5, o: 0.85, rise: 3.1, dormers: [{ face: 'l', f: 0.3, w: 1.9, h: 1.0, off: -3 }, { face: 'r', f: 0.3, w: 1.9, h: 1.0, off: -3 }, { face: 'b', f: 0.25, w: 2.2, h: 1.1 }] });
  cRoof.position.set(0, 5.95, -0.8); chapel.add(cRoof);
  kTower(chapel, chapelWin, 0, 6.6, 3.4, 12.6, { belfry: true, skip: (i, f) => f === 2 || (i === 0 && f === 0), crossMat: kBlue, crossScale: 0.9 });
  const cDoor = new THREE.Mesh(new THREE.ExtrudeGeometry(archShape(1.5, 2.1, 0), { depth: 0.12, bevelEnabled: false }), woodMat); cDoor.position.set(0, 0.2, 8.3); chapel.add(cDoor);
  const cDoorRim = new THREE.Mesh(new THREE.ExtrudeGeometry(archShape(1.9, 2.25, 0), { depth: 0.08, bevelEnabled: false }), kTrim); cDoorRim.position.set(0, 0.12, 8.28); chapel.add(cDoorRim);
  const cPorch = new THREE.Group(); cPorch.position.set(0, 0.2, 9.3); chapel.add(cPorch);
  [-2.1, 2.1].forEach(px => [-0.9, 0.9].forEach(pz => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.5, 12), kTrim); c.position.set(px, 1.75, pz); c.castShadow = true; cPorch.add(c); }));
  const cpRoof = kRoof({ w: 4.8, d: 2.2, o: 0.55, kick: 0.25, rise: 1.2, dormers: [{ face: 'f', f: 0, w: 2.8, h: 1.45, depth: 1.6 }] }); cpRoof.position.y = 3.55; cPorch.add(cpRoof);
  // Steps down the hill to the ground (each step reaches the slope below it)
  for (let i = 0; i < 9; i++) {
    const lz = 10.45 + i * 0.62, wx = CHAPEL.x + lz, top = 0.2 - (i + 1) * 0.26;
    const gy = terrainHeight(wx, CHAPEL.z) - chapelY;
    if (top < gy - 0.1) break;
    const hgt = top - gy + 0.4, st = new THREE.Mesh(new THREE.BoxGeometry(4.6, hgt, 0.66), stoneMat);
    st.position.set(0, top - hgt / 2, lz); st.receiveShadow = true; chapel.add(st);
  }
  chapelWin.build(chapel);
  // St Antony statue: brown Franciscan habit, holding the Child Jesus and a lily
  const skinMatShared = new THREE.MeshStandardMaterial({ color: '#e6b287', roughness: 0.65 });
  const antony = new THREE.Group(); antony.position.set(-3.7, 0.2, 9.4); chapel.add(antony);
  const habitMat = new THREE.MeshStandardMaterial({ color: '#6b4a32', roughness: 0.85 });
  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.9), kTrim); ped.position.y = 0.5; antony.add(ped);
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 1.5, 14), habitMat); robe.position.y = 1.75; antony.add(robe);
  const cordM = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 6, 16), kTrim); cordM.rotation.x = Math.PI / 2; cordM.position.y = 1.95; antony.add(cordM);
  const aHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skinMatShared); aHead.position.y = 2.68; antony.add(aHead);
  const aHalo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 20), goldMat); aHalo.position.set(0, 2.78, -0.08); antony.add(aHalo);
  const child = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), new THREE.MeshStandardMaterial({ color: '#fff8ee', roughness: 0.6 })); child.position.set(0.18, 2.28, 0.22); antony.add(child);
  const childHead = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), skinMatShared); childHead.position.set(0.18, 2.44, 0.24); antony.add(childHead);
  const lily = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 5), new THREE.MeshStandardMaterial({ color: '#3d7a3a' })); lily.position.set(-0.22, 2.25, 0.2); lily.rotation.z = 0.2; antony.add(lily);
  const lilyF = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 6), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 })); lilyF.position.set(-0.29, 2.62, 0.2); antony.add(lilyF);
  antony.traverse(m => { if (m.isMesh) m.castShadow = true; });
  const kalk2 = kKalkurishu(0.55); kalk2.position.set(CHAPEL.x + 13.8, terrainHeight(CHAPEL.x + 13.8, CHAPEL.z + 4.1), CHAPEL.z + 4.1); kalk2.rotation.y = Math.PI / 2; westHill.add(kalk2);
  const HILL_SOLIDS = [{ x: CHAPEL.x + 13.8, z: CHAPEL.z + 4.1, r: 0.85 }];
  // Name board for St Antony's (repainted when the language changes)
  const chapelSign = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 300;
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
    const g = new THREE.Group(); g.position.set(CHAPEL.x + 12.0, terrainHeight(CHAPEL.x + 12, CHAPEL.z - 3.6), CHAPEL.z - 3.6); g.rotation.y = Math.PI / 2 + 0.35; westHill.add(g);
    [-1.4, 1.4].forEach(x => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), woodMat); p.position.set(x, 0.95, 0); g.add(p); });
    const bd = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 0.1), woodMat); bd.position.y = 1.7; g.add(bd);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.04, 0.89), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.12 })); face.position.set(0, 1.7, 0.056); g.add(face);
    return { paint(l) {
      const ctx = c.getContext('2d'), ml = l === 'ml';
      ctx.fillStyle = '#1f4a7a'; ctx.fillRect(0, 0, 1024, 300); ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 10; ctx.strokeRect(12, 12, 1000, 276);
      ctx.fillStyle = '#fff8e6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `800 ${ml ? 58 : 66}px ${ml ? '"Noto Sans Malayalam"' : '"Fraunces", Georgia'}, sans-serif`;
      ctx.fillText(ml ? 'സെന്റ് ആന്റണീസ് ഫൊറോന പള്ളി' : 'St. Antony’s Forane Church', 512, 120);
      ctx.fillStyle = '#ffe29a'; ctx.font = `700 ${ml ? 34 : 36}px ${ml ? '"Noto Sans Malayalam"' : '"Nunito"'}, sans-serif`;
      ctx.fillText(ml ? 'കുറുമ്പനാടം പള്ളിയുടെ മാതൃകയിൽ' : 'Design inspired by Kurumpanadam', 512, 218);
      tex.needsUpdate = true;
    } };
  })();

  // ---------------- Coconut palms ----------------
  const frondTex = makeCanvas(64, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let y = 8; y < h; y += 5) {
      const len = (w / 2 - 2) * Math.sin(Math.PI * (y / h) * 0.95 + 0.1);
      ctx.strokeStyle = `rgb(${46 + (y % 3) * 8}, ${110 + (y % 7) * 6}, ${44})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(w / 2, y); ctx.lineTo(w / 2 - len, y - 10); ctx.moveTo(w / 2, y); ctx.lineTo(w / 2 + len, y - 10); ctx.stroke();
    }
    ctx.strokeStyle = '#8a8a3a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
  });
  const frondMat = new THREE.MeshStandardMaterial({ map: frondTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 });
  const barkTex = makeCanvas(128, 32, (ctx, w, h) => {
    ctx.fillStyle = '#8b7a62'; ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 10) { ctx.fillStyle = 'rgba(70, 58, 44, 0.32)'; ctx.fillRect(x, 0, 2, h); ctx.fillStyle = 'rgba(190, 175, 150, 0.22)'; ctx.fillRect(x + 4, 0, 3, h); }
    for (let i = 0; i < 300; i++) { ctx.fillStyle = `rgba(60, 50, 40, ${Math.random() * 0.2})`; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
  barkTex.wrapS = barkTex.wrapT = THREE.RepeatWrapping; barkTex.repeat.set(3, 1);
  const barkMat = new THREE.MeshStandardMaterial(Object.assign({ map: barkTex, roughness: 1 }, pbrMaps(barkTex, 3, 0.92, 0.06)));
  const frondGeo = (() => {
    const L = 4.2, g = new THREE.PlaneGeometry(1.25, L, 1, 8), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) + L / 2, t = y / L; p.setXYZ(i, p.getX(i) * (1 - t * 0.5), y * 0.42 - t * t * 2.3, y); }
    g.computeVertexNormals(); return g;
  })();
  const nutMat = new THREE.MeshStandardMaterial({ color: '#7a6a2a', roughness: 0.7 });
  const palmGroup = new THREE.Group(); scene.add(palmGroup);
  function addPalm(x, z, s = 1) {
    const g = new THREE.Group(), y0 = terrainHeight(x, z); g.position.set(x, y0, z); g.rotation.y = Math.random() * Math.PI * 2; palmGroup.add(g);
    const H = (7.5 + Math.random() * 2.5) * s, lean = (0.8 + Math.random() * 1.2) * s;
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, H * 0.55, 0), new THREE.Vector3(lean, H, 0));
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.2 * s, 8, false), barkMat); trunk.castShadow = true; g.add(trunk);
    const crown = new THREE.Group(); crown.position.set(lean, H, 0); g.add(crown);
    for (let i = 0; i < 11; i++) {
      const f = new THREE.Mesh(frondGeo, frondMat); f.scale.setScalar(s * (0.85 + Math.random() * 0.3));
      f.rotation.set(-0.15 + Math.random() * 0.3, (i / 11) * Math.PI * 2 + Math.random() * 0.3, 0, 'YXZ'); crown.add(f);
    }
    for (let i = 0; i < 4; i++) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.17 * s, 8, 6), nutMat); n.position.set(Math.cos(i * 1.6) * 0.25 * s, -0.25 * s, Math.sin(i * 1.6) * 0.25 * s); crown.add(n); }
    SOLIDS.push({ x, z, r: 0.42 });
  }
  [[-12.6, 26], [12.6, 30], [-12.6, 34], [12.6, 22.5], [-13.7, -3.2], [13.7, -3.2], [21, -9], [-26, -16.5], [-27.5, 4.5],
    [30, 14], [-33, 27], [27, -27], [-7, -37], [33, -4], [-36, 8], [-17.5, 31], [18, 33]].forEach(([x, z]) => addPalm(x, z, 0.9 + Math.random() * 0.25));

  mergeStatic(palmGroup); mergeStatic(westHill); mergeStatic(kalk);

  // ---------------- Parish notice board & auditorium advert hoarding (painted from parish.js) ----------------
  const parishBoards = [];
  function buildParishBoard(x, z, ry, kind) {
    const g = new THREE.Group(); g.position.set(x, terrainHeight(x, z), z); g.rotation.y = ry; scene.add(g);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 706;
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
    const frameMat = kind === 'notice' ? woodMat : ironMat;
    [-1.95, 1.95].forEach(px => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.9, 0.18), frameMat); p.position.set(px, 1.95, -0.05); p.castShadow = true; g.add(p); });
    const fr = new THREE.Mesh(new THREE.BoxGeometry(3.98, 2.78, 0.12), frameMat); fr.position.set(0, 2.35, -0.04); fr.castShadow = true; g.add(fr);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.72, 2.56), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.14 }));
    face.position.set(0, 2.35, 0.03); g.add(face);
    const canopy = kRoof({ w: 4.2, d: 0.7, o: 0.25, kick: 0.12, rise: 0.5, dormers: false }); canopy.position.y = 3.78; g.add(canopy);
    const lampMat = new THREE.MeshStandardMaterial({ color: '#fff3cc', emissive: '#ffbb44', emissiveIntensity: 0.2 }); lanternBulbs.push(lampMat);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), lampMat); lamp.position.set(0, 3.68, 0.35); g.add(lamp);
    const fx = Math.sin(ry), fz = Math.cos(ry), tx = Math.cos(ry), tz = -Math.sin(ry);
    [-1.6, 0, 1.6].forEach(o => SOLIDS.push({ x: x + tx * o, z: z + tz * o, r: 0.55 }));
    const b = { kind, ctx: c.getContext('2d'), tex, face, front: { x: x + fx * 2.2, z: z + fz * 2.2 } };
    face.userData.parishTab = kind === 'notice' ? 'notices' : 'booking';
    parishBoards.push(b); return b;
  }
  buildParishBoard(-9.6, 8.4, 0.5, 'notice');
  buildParishBoard(9.6, 8.4, -0.5, 'ad');
  function repaintBoards() {
    const ui = window.parishUI;
    parishBoards.forEach(b => {
      b.ctx.clearRect(0, 0, 1024, 706);
      if (ui) (b.kind === 'notice' ? ui.paintNoticeBoard : ui.paintAdBoard)(b.ctx, 1024, 706, lang);
      b.tex.needsUpdate = true;
    });
    chapelSign.paint(lang);
  }
  repaintBoards();

  // ---------------- Gate, Marian Grotto, Pond & Footbridge ----------------
  const gate = new THREE.Group(); gate.position.set(0, 0, 40.5); scene.add(gate);
  [-7.2, 7.2].forEach(gx => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.4, 1.3), stoneMat); p.position.set(gx, 2.2, 0); gate.add(p);
  });
  const gArch = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.14, 8, 40, Math.PI), ironMat); gArch.position.y = 4.4; gate.add(gArch);
  const gc = createGoldCross(0.55); gc.position.y = 11.6; gate.add(gc);

  // Marian Grotto (West)
  const grotto = new THREE.Group(); grotto.position.set(-22, terrainHeight(-22, 14), 14); grotto.rotation.y = 1.35; scene.add(grotto);
  for (let i = 0; i <= 9; i++) {
    const a = (i / 9) * Math.PI;
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: '#8f887d', roughness: 0.95 }));
    r.position.set(Math.cos(a) * 2.0, Math.sin(a) * 2.5 + 0.6, -0.3); grotto.add(r);
  }
  const mStatue = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.65, 12), new THREE.MeshStandardMaterial({ color: '#f7f7f2' })); mStatue.position.set(0, 1.45, -0.15); grotto.add(mStatue);
  const gLight = new THREE.PointLight('#ffbb5e', 0.85, 10); gLight.position.set(0, 1.8, 1.2); grotto.add(gLight);

  // Quiet Pond & Ducks (East)
  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(6.8, 32),
    new THREE.MeshStandardMaterial({ color: '#3b8da6', roughness: 0.16, metalness: 0.28, transparent: true, opacity: 0.86 })
  );
  pond.rotation.x = -Math.PI / 2; pond.scale.set(1, 1.15, 1); pond.position.set(22.0, -0.18, 4.0); scene.add(pond);
  const bridge = new THREE.Group(); bridge.position.set(15.9, 0.02, 4.0); scene.add(bridge);
  for (let i = -4; i <= 4; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.6), woodLightMat);
    p.position.set(0, 0.16 + Math.cos((i / 4) * Math.PI * 0.5) * 0.42, i * 0.72); bridge.add(p);
  }

  // ---------------- Trees & Flowers ----------------
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4930', roughness: 0.9 });
  const swayingTrees = [];
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  // Leafy canopies: textured leaf clusters with normals pointing outwards, so they shade softly like real foliage
  const leafTex = makeCanvas(128, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 46, x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r, v = Math.random();
      c.save(); c.translate(x, y); c.rotate(a + (Math.random() - 0.5) * 1.6); c.fillStyle = `rgb(${96 + v * 74}, ${128 + v * 80}, ${62 + v * 42})`;
      c.beginPath(); c.moveTo(-13, 0); c.quadraticCurveTo(0, -7, 13, 0); c.quadraticCurveTo(0, 7, -13, 0); c.fill(); c.strokeStyle = 'rgba(40,60,25,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-12, 0); c.lineTo(12, 0); c.stroke(); c.restore();
    }
  });
  const leafMats = ['#8fae78', '#7fa268', '#9bb57c'].map(color => new THREE.MeshStandardMaterial({ map: leafTex, color, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.82 }));
  const barkMatTree = new THREE.MeshStandardMaterial(Object.assign({ map: woodTex, color: '#7d6852', roughness: 1 }, pbrMaps(woodTex, 3, 0.95, 0.05)));
  function canopy(lobes, count, size, droop = 0) { // lobes: [x, y, z, rx, ry]
    const pos = [], nor = [], uv = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < count; i++) {
      const L = lobes[i % lobes.length], u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, k = Math.sqrt(1 - u * u), r = 0.72 + Math.random() * 0.3;
      n.set(Math.cos(a) * k, u, Math.sin(a) * k); const cx = L[0] + n.x * L[3] * r, cy = L[1] + n.y * L[4] * r, cz = L[2] + n.z * L[3] * r;
      v.copy(n); v.y += droop; v.x += (Math.random() - 0.5) * 0.9; v.z += (Math.random() - 0.5) * 0.9; q.setFromUnitVectors(up, v.normalize()); m.compose(new THREE.Vector3(cx, cy, cz), q, new THREE.Vector3().setScalar(size * (0.75 + Math.random() * 0.55)));
      [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].forEach(([x, y]) => { v.set(x, y, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y * 0.8 + 0.25, n.z); uv.push(x + 0.5, y + 0.5); });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
  }
  function plantTree(x, z, s, trunk, lobes, count, size, amp, droop) {
    const g = new THREE.Group(); g.add(trunk); trunk.castShadow = true;
    const c = new THREE.Mesh(canopy(lobes, count, size, droop), pick(leafMats)); c.castShadow = c.receiveShadow = true; g.add(c);
    g.position.set(x, terrainHeight(x, z), z); g.rotation.y = Math.random() * 6; g.scale.setScalar(s * (0.94 + Math.random() * 0.12));
    g.userData = { phase: Math.random() * 6, amp }; scene.add(g); swayingTrees.push(g);
  }
  function addMastTree(x, z, s = 1) { // slender weeping mast tree (aranamaram), common in Kerala church yards
    plantTree(x, z, s, new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.19, 6.4, 8).translate(0, 3.2, 0), barkMatTree), [[0, 1.9, 0, 0.72, 1.0], [0, 3.2, 0, 0.66, 1.1], [0, 4.6, 0, 0.54, 1.1], [0, 5.9, 0, 0.36, 1.0]], 210, 0.78, 0.018, -0.7);
  }
  function addMango(x, z, s = 1) { // broad mango / jackfruit crown
    plantTree(x, z, s, new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.44, 3.3, 9).translate(0, 1.65, 0), barkMatTree), [[0, 4.0, 0, 1.75, 1.35], [1.25, 3.5, 0.6, 1.25, 0.95], [-1.15, 3.6, -0.5, 1.3, 1.0], [0.4, 4.9, -0.7, 1.15, 0.9], [-0.5, 3.3, 1.1, 1.15, 0.85], [0.7, 3.2, -1.2, 1.05, 0.8]], 330, 1.05, 0.012, 0);
  }
  for (let z = 12; z <= 36; z += 7.5) { addMastTree(-10.4, z, 1.0); addMastTree(10.4, z + 1.5, 1.0); }
  [[-28, 22], [-36, -21], [-25, -24], [28, 22], [32, -8], [26, -24], [-14, -30], [14, -30]].forEach(([x, z], i) => i % 2 ? addMastTree(x, z, 1.15) : addMango(x, z, 1.15));

  // Grass tufts around the grounds (one instanced draw call; hidden on the beach)
  const tuftGeo = (() => {
    const p = [], n = []; for (let i = 0; i < 7; i++) { const a = i * 0.9, h = 0.16 + (i % 3) * 0.05, r = 0.03 + (i % 4) * 0.02, x = Math.cos(a) * r, z = Math.sin(a) * r, dx = Math.sin(a) * 0.012, dz = -Math.cos(a) * 0.012, l = 0.05 + (i % 2) * 0.05; p.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + Math.cos(a) * l, h, z + Math.sin(a) * l); for (let k = 0; k < 3; k++) n.push(Math.cos(a) * 0.3, 0.95, Math.sin(a) * 0.3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
  })();
  const grassTufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide }), 5200);
  { const o = new THREE.Object3D(), col = new THREE.Color(); let i = 0;
    for (let tries = 0; i < 5200 && tries < 40000; tries++) {
      const x = (Math.random() - 0.5) * 78, z = -38 + Math.random() * 82, r = Math.hypot(x, z + 1.5);
      if ((Math.abs(x) < 7.6 && z > 6) || r < 11 || (r > 15.2 && r < 19.1) || Math.hypot(x - 22, (z - 4) * 0.85) < 7.4 || (x < -20 && Math.abs(z + 8) < 6)) continue;
      o.position.set(x, terrainHeight(x, z) - 0.01, z); o.rotation.set(0, Math.random() * 6, 0); o.scale.setScalar(0.8 + Math.random() * 1.1); o.updateMatrix(); grassTufts.setMatrixAt(i, o.matrix); grassTufts.setColorAt(i, col.setHSL(0.24 + Math.random() * 0.06, 0.42, 0.2 + Math.random() * 0.13)); i++;
    } grassTufts.count = i; grassTufts.frustumCulled = false; grassTufts.receiveShadow = true; scene.add(grassTufts); }

  // ---------------- Reusable Articulated Human & Animal Builders ----------------
  const skinMat = new THREE.MeshStandardMaterial({ color: '#cf9a6e', roughness: 0.58 });
  const hairDark = new THREE.MeshStandardMaterial({ color: '#33231a', roughness: 0.85 });
  const pantDark = new THREE.MeshStandardMaterial({ color: '#47392e', roughness: 0.86 });

  const matCache = {}, cloth = (c, r = 0.8) => matCache[c + r] || (matCache[c + r] = new THREE.MeshStandardMaterial({ color: c, roughness: r }));
  const lathe = (pts, seg = 14) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  const part = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };
  // wear: 'pants' (default), 'mundu' (white dhoti with a gold border) or 'saree'
  function buildPerson(shirtColor, scale = 1, wear = 'pants') {
    const root = new THREE.Group(), vis = new THREE.Group(); vis.scale.setScalar(scale); root.add(vis);
    const torso = new THREE.Group(); torso.position.y = 0.82; vis.add(torso); const shirt = cloth(shirtColor), saree = wear === 'saree';
    const chest = part(torso, lathe([[0.17, -0.04], [0.19, 0.03], [0.175, 0.18], [0.2, 0.34], [0.215, 0.45], [0.15, 0.53], [0.065, 0.57]]), shirt); chest.scale.z = 0.66;
    part(torso, new THREE.CylinderGeometry(0.058, 0.066, 0.12, 10), skinMat, 0, 0.6, 0);
    const head = part(torso, new THREE.SphereGeometry(0.16, 18, 14), skinMat, 0, 0.77, 0.005); head.scale.set(0.9, 1.12, 0.98);
    const hair = part(torso, new THREE.SphereGeometry(0.172, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairDark, 0, 0.8, -0.018); hair.rotation.x = -0.32; hair.scale.set(0.95, 1.08, 1.02);
    if (saree) { part(torso, new THREE.SphereGeometry(0.085, 10, 8), hairDark, 0, 0.75, -0.18); const pallu = part(torso, new THREE.CylinderGeometry(0.2, 0.235, 0.62, 14, 1, true, 0.4, 2.4), cloth(shirtColor, 0.55), 0, 0.22, 0); pallu.scale.z = 0.72; }
    [-1, 1].forEach(sd => { part(torso, new THREE.SphereGeometry(0.03, 8, 6), skinMat, sd * 0.145, 0.76, 0); const e = part(torso, new THREE.SphereGeometry(0.019, 8, 6), hairDark, sd * 0.055, 0.785, 0.148); e.castShadow = false; });
    const nose = part(torso, new THREE.SphereGeometry(0.022, 8, 6), skinMat, 0, 0.75, 0.165); nose.scale.y = 1.5;
    const mkA = side => { const p = new THREE.Group(); p.position.set(side * 0.225, 0.46, 0); part(p, new THREE.SphereGeometry(0.075, 10, 8), shirt); part(p, new THREE.CylinderGeometry(0.066, 0.06, 0.22, 10), shirt, 0, -0.1, 0); part(p, new THREE.CylinderGeometry(0.045, 0.036, 0.26, 9), skinMat, 0, -0.29, 0.01); const h = part(p, new THREE.SphereGeometry(0.045, 9, 7), skinMat, 0, -0.44, 0.015); h.scale.y = 1.25; torso.add(p); return p; };
    const mkL = side => { const p = new THREE.Group(); p.position.set(side * 0.095, 0.82, 0); const bare = wear !== 'pants'; part(p, new THREE.CylinderGeometry(bare ? 0.05 : 0.088, bare ? 0.042 : 0.06, 0.72, 10), bare ? skinMat : pantDark, 0, -0.37, 0); const f = part(p, new THREE.SphereGeometry(0.062, 10, 7), bare ? skinMat : hairDark, 0, -0.775, 0.045); f.scale.set(0.82, 0.62, 1.7); vis.add(p); return p; };
    if (wear !== 'pants') { const sk = part(vis, lathe(saree ? [[0.25, 0.05], [0.235, 0.3], [0.2, 0.7], [0.18, 0.86]] : [[0.21, 0.12], [0.215, 0.35], [0.2, 0.7], [0.18, 0.86]]), saree ? shirt : cloth('#faf6ea')); sk.scale.z = 0.76; const bd = part(vis, new THREE.CylinderGeometry(saree ? 0.246 : 0.216, saree ? 0.254 : 0.216, 0.05, 14, 1, true), cloth('#d6a53a', 0.45), 0, saree ? 0.08 : 0.15, 0); bd.scale.z = 0.76; }
    const lArm = mkA(-1), rArm = mkA(1), lLeg = mkL(-1), rLeg = mkL(1);
    if (wear !== 'pants') mergeStatic(vis, [torso, lLeg, rLeg], true);
    [lArm, rArm, lLeg, rLeg].forEach(l => mergeStatic(l, [], true)); mergeStatic(torso, [lArm, rArm], true); // one draw call per moving part
    return { root, vis, torso, lArm, rArm, lLeg, rLeg };
  }
  const woolMat = new THREE.MeshStandardMaterial(Object.assign({ map: stuccoTex, color: '#fff6e6', roughness: 1 }, pbrMaps(stuccoTex, 5, 0.97, 0.05)));
  const beast = (g, mat, list) => list.forEach(([r, l, x, y, z, rx = 0, rz = 0, sx = 1]) => { const m = part(g, new THREE.CapsuleGeometry(r, l, 5, 12), mat, x, y, z); m.rotation.set(rx, 0, rz); m.scale.x = sx; });
  const legs = (g, mat, w, d, r, h) => [[-w, -d], [w, -d], [-w, d], [w, d]].forEach(([x, z]) => part(g, new THREE.CylinderGeometry(r, r * 0.72, h, 8), mat, x, h / 2, z));

  function buildSheep(scale = 1) {
    const g = new THREE.Group(); g.scale.setScalar(scale); const face = cloth('#4a3f36');
    beast(g, woolMat, [[0.27, 0.42, 0, 0.62, 0, Math.PI / 2, 0, 1.06]]);
    for (let i = 0; i < 22; i++) { const a = i * 2.4, z = -0.4 + (i / 22) * 0.82; part(g, new THREE.SphereGeometry(0.13 + (i % 3) * 0.02, 9, 7), woolMat, Math.cos(a) * 0.21, 0.66 + Math.sin(a) * 0.17, z); }
    beast(g, face, [[0.095, 0.15, 0, 0.8, 0.6, 1.15]]); part(g, new THREE.SphereGeometry(0.13, 10, 8), woolMat, 0, 0.92, 0.5); [-1, 1].forEach(s => { const e = part(g, new THREE.SphereGeometry(0.06, 8, 6), face, s * 0.15, 0.86, 0.52); e.scale.set(1.5, 0.45, 0.8); });
    legs(g, face, 0.15, 0.27, 0.045, 0.42); return mergeStatic(g);
  }

  function buildCow(x, z, rot) {
    const g = new THREE.Group(), coat = cloth('#c9a37c', 0.75), dark = cloth('#5c3f2a', 0.8), horn = cloth('#d9cfb8', 0.5);
    beast(g, coat, [[0.42, 0.95, 0, 1.12, 0, Math.PI / 2, 0, 0.92], [0.2, 0.4, 0, 1.38, 0.86, 0.75], [0.15, 0.26, 0, 1.56, 1.24, 1.25]]); part(g, new THREE.SphereGeometry(0.2, 12, 9), coat, 0, 1.52, 0.42); // hump
    part(g, new THREE.SphereGeometry(0.115, 10, 8), dark, 0, 1.49, 1.5); [-1, 1].forEach(s => { const e = part(g, new THREE.SphereGeometry(0.1, 8, 6), coat, s * 0.24, 1.66, 1.06); e.scale.set(1.5, 0.4, 0.8); e.rotation.z = -s * 0.4; const h = part(g, new THREE.ConeGeometry(0.035, 0.28, 8), horn, s * 0.12, 1.84, 1.08); h.rotation.z = -s * 0.5; });
    const t = part(g, new THREE.CylinderGeometry(0.02, 0.03, 0.8, 6), coat, 0, 1.0, -0.93); t.rotation.x = 0.1; part(g, new THREE.SphereGeometry(0.055, 8, 6), dark, 0, 0.6, -0.97); legs(g, coat, 0.24, 0.52, 0.1, 0.86); [[-0.24, -0.52], [0.24, -0.52], [-0.24, 0.52], [0.24, 0.52]].forEach(([a, b]) => part(g, new THREE.CylinderGeometry(0.078, 0.085, 0.09, 8), dark, a, 0.045, b));
    mergeStatic(g); g.position.set(x, terrainHeight(x, z), z); g.rotation.y = rot; scene.add(g); return g;
  }

  function buildDog() {
    const g = new THREE.Group(), fur = cloth('#a86b3a', 0.85), dark = cloth('#2b221c', 0.6);
    beast(g, fur, [[0.14, 0.36, 0, 0.45, 0, Math.PI / 2], [0.085, 0.12, 0, 0.6, 0.3, 0.7], [0.1, 0.05, 0, 0.7, 0.42, 1.2], [0.05, 0.1, 0, 0.67, 0.55, 1.5]]); part(g, new THREE.SphereGeometry(0.028, 8, 6), dark, 0, 0.69, 0.65);
    [-1, 1].forEach(s => { const e = part(g, new THREE.ConeGeometry(0.05, 0.13, 7), fur, s * 0.075, 0.82, 0.38); e.rotation.z = -s * 0.25; const y = part(g, new THREE.SphereGeometry(0.016, 6, 5), dark, s * 0.045, 0.73, 0.505); y.castShadow = false; });
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.34, 7), fur); tail.position.set(0, 0.58, -0.38); tail.rotation.x = -0.7; g.add(tail); legs(g, fur, 0.09, 0.21, 0.036, 0.36);
    mergeStatic(g, [tail]); g.userData = { tail }; return g;
  }

  function buildDuck(angle, radius) {
    const g = new THREE.Group();
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: '#fffdf7' })); w.scale.z = 1.35; g.add(w);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshStandardMaterial({ color: '#2b6a48' })); hd.position.set(0, 0.18, 0.22); g.add(hd);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6), new THREE.MeshStandardMaterial({ color: '#f2a429' })); bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.16, 0.35); g.add(bk);
    g.userData = { angle, radius, speed: 0.4 + Math.random() * 0.2 };
    scene.add(g); return g;
  }

  function buildRabbit(x, z) {
    const g = new THREE.Group();
    const fur = new THREE.MeshStandardMaterial({ color: '#f5efe6' });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), fur); b.position.y = 0.18; g.add(b);
    [-0.06, 0.06].forEach(ex => {
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.2, 6), fur); e.position.set(ex, 0.4, 0.05); g.add(e);
    });
    g.position.set(x, terrainHeight(x, z), z); g.userData = { baseY: terrainHeight(x, z), phase: Math.random() * 6 };
    scene.add(g); return g;
  }

  // ---------------- Ambient Villagers & Animals Everywhere! ----------------
  const roamingVillagers = [];
  const villagerConfigs = [
    { angle: 0.4, radius: 17.1, color: '#3b73b9', speed: 0.12 },
    { angle: 2.1, radius: 17.5, color: '#c95c50', speed: -0.1 },
    { angle: 4.0, radius: 16.8, color: '#45875a', speed: 0.09 },
    { angle: 5.2, radius: 17.4, color: '#d49a38', speed: -0.11 }
  ];
  villagerConfigs.forEach(vc => {
    const p = buildPerson(vc.color, 1.0, roamingVillagers.length % 2 ? 'saree' : 'mundu');
    scene.add(p.root);
    roamingVillagers.push({ ...vc, p });
  });

  // Friendly animals around the central church
  const flockSheep = [
    [-23, -1.5, 1.0], [-25, 2.5, 1.05], [-21.5, 6.2, 0.92]
  ].map(([x, z, s]) => { const sh = buildSheep(s); sh.position.set(x, terrainHeight(x, z), z); sh.rotation.y = Math.random() * 6; scene.add(sh); return sh; });
  const cows = [buildCow(-24, -18, 0.8), buildCow(-19, -22, -0.5), buildCow(26, -15, -1.1)];
  const ducks = [buildDuck(0, 3.0), buildDuck(2.1, 4.1), buildDuck(4.2, 2.6), buildDuck(1.2, 4.8)];
  const rabbits = [buildRabbit(-13, 12), buildRabbit(13, 14), buildRabbit(-11, -18), buildRabbit(11, -19)];

  const doves = [];
  const doveMat = new THREE.MeshStandardMaterial({ color: '#fffcf5', side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const d = new THREE.Group();
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 6), doveMat); b.rotation.x = Math.PI / 2;
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.22), doveMat); lw.position.x = -0.3; lw.rotation.x = -Math.PI / 2;
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.22), doveMat); rw.position.x = 0.3; rw.rotation.x = -Math.PI / 2;
    d.add(b, lw, rw);
    d.userData = { angle: (i / 8) * Math.PI * 2, radius: 11 + Math.random() * 7, height: 26 + Math.random() * 6, speed: 0.32 + Math.random() * 0.14, phase: Math.random() * 6, lw, rw };
    scene.add(d); doves.push(d);
  }

  // ---------------- 6 ACTS OF KINDNESS ("HELP OTHERS") OBJECTS ----------------
  const completedHelps = new Set();
  const helpEntities = [];
  const clickableHelps = [];
  const burstParticles = [];

  function spawnHappinessBurst(x, y, z) {
    for (let i = 0; i < 20; i++) {
      const mat = glowMat({ color: i % 2 === 0 ? '#ffd859' : '#ff8c7a', transparent: true, opacity: 1 });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13 + Math.random() * 0.08, 8, 6), mat);
      orb.position.set(x, y + 1.0, z);
      scene.add(orb);
      burstParticles.push({
        mesh: orb, mat,
        vx: (Math.random() - 0.5) * 3.4,
        vy: 2.2 + Math.random() * 2.8,
        vz: (Math.random() - 0.5) * 3.4,
        life: 1.5
      });
    }
  }

  HELP_TASKS.forEach(task => {
    const gy = terrainHeight(task.x, task.z);
    const holder = new THREE.Group();
    holder.position.set(task.x, gy, task.z);
    scene.add(holder);

    let actor = null;
    if (task.id === 'help-lamb') {
      const lamb = buildSheep(0.62);
      holder.add(lamb);
      actor = { kind: 'lamb', mesh: lamb };
    } else if (task.id === 'help-dog') {
      const dog = buildDog();
      holder.add(dog);
      actor = { kind: 'dog', mesh: dog };
    } else {
      const sc = task.id === 'help-child' ? 0.72 : 1.0;
      const p = buildPerson(task.color, sc);
      p.torso.rotation.x = 0.18; // slightly tired/sad posture before help!
      holder.add(p.root);
      actor = { kind: 'human', p };
    }

    // Floating mood beacon ring above head so visitors easily spot who needs help!
    const beaconMat = glowMat({ color: '#ffd24c', transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const beacon = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 8, 20), beaconMat);
    beacon.position.y = task.kind === 'animal' ? 1.55 : 2.35;
    holder.add(beacon);

    const floorMat = glowMat({ color: '#f2b830', transparent: true, opacity: 0.5, side: THREE.DoubleSide });
    const floorRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.45, 24), floorMat);
    floorRing.rotation.x = -Math.PI / 2; floorRing.position.y = 0.08;
    holder.add(floorRing);

    // Invisible click target sphere for effortless clicking!
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), glowMat({ visible: false }));
    hit.position.y = 1.1; hit.userData = { helpId: task.id };
    holder.add(hit); clickableHelps.push(hit);

    helpEntities.push({ task, holder, actor, beacon, beaconMat, floorRing, floorMat, happyTimer: 0 });
  });

  // ---------------- JESUS ON LIGHT HILL (Reveals after 4+ acts of kindness!) ----------------
  const jesusY = terrainHeight(JESUS_POS.x, JESUS_POS.z);
  const jesusGroup = new THREE.Group();
  jesusGroup.position.set(JESUS_POS.x, jesusY, JESUS_POS.z);
  jesusGroup.visible = false;
  scene.add(jesusGroup);

  const robeWhite = new THREE.MeshStandardMaterial({ color: '#fffdf7', emissive: '#ffefc2', emissiveIntensity: 0.42, roughness: 0.4 });
  const sashCrimson = new THREE.MeshStandardMaterial({ color: '#9e2b22', roughness: 0.55 });
  const haloMat = glowMat({ color: '#ffe57f', transparent: true, opacity: 0.9, side: THREE.DoubleSide });

  const jRobe = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.35, 18), robeWhite); jRobe.position.y = 1.18; jesusGroup.add(jRobe);
  const jMantle = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.25, 0.42), sashCrimson); jMantle.position.set(0, 1.42, 0.06); jMantle.rotation.z = 0.14; jesusGroup.add(jMantle);
  const jHead = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 14), skinMat); jHead.position.y = 2.42; jesusGroup.add(jHead);
  const jHair = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12), hairDark); jHair.position.set(0, 2.46, -0.05); jHair.scale.set(1.05, 1.25, 1.05); jesusGroup.add(jHair);

  // Welcoming open arms
  [-1, 1].forEach(side => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.95, 10), robeWhite);
    arm.position.set(side * 0.62, 1.88, 0.15); arm.rotation.z = side * 1.12; jesusGroup.add(arm);
  });

  // Radiant golden Halo & vertical Sunlight Beam Pillar!
  const jHalo = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 10, 32), haloMat);
  jHalo.position.set(0, 2.52, -0.15); jesusGroup.add(jHalo);
  const jBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 2.6, 22, 24, 1, true),
    glowMat({ color: '#ffe89a', transparent: true, opacity: 0.19, side: THREE.DoubleSide, depthWrite: false })
  );
  jBeam.position.y = 11; jesusGroup.add(jBeam);
  const jLight = new THREE.PointLight('#ffdf88', 2.8, 18); jLight.position.y = 3.2; jesusGroup.add(jLight);

  // Stepping lanterns lighting up one by one as you complete each kindness task!
  const pathLanterns = [];
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -3.0 : 3.0;
    const lz = -16 - Math.floor(i / 2) * 3.8;
    const lm = new THREE.MeshStandardMaterial({ color: '#ffd978', emissive: '#ffaa33', emissiveIntensity: 0.05 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.1, 8), ironMat);
    post.position.set(side, terrainHeight(side, lz) + 1.05, lz); scene.add(post);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), lm);
    orb.position.set(side, terrainHeight(side, lz) + 2.2, lz); scene.add(orb);
    pathLanterns.push(lm);
  }

  // ---------------- Daniel (Player Boy Character) ----------------
  const daniel = buildPerson('#2d5a3f', 1.0);
  const boy = daniel.root;
  const bible = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.21, 0.05), new THREE.MeshStandardMaterial({ color: '#7b261d' }));
  bible.position.set(0, -0.42, 0.06); daniel.lArm.add(bible);
  const hLanternMat = new THREE.MeshStandardMaterial({ color: '#ffe5a3', emissive: '#ffaa33', emissiveIntensity: 0.2 });
  lanternBulbs.push(hLanternMat);
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), hLanternMat); hl.position.set(0, -0.44, 0.06); daniel.rArm.add(hl);
  const boyLight = new THREE.PointLight('#ffbd61', 0, 8); boyLight.position.set(0, -0.4, 0.1); daniel.rArm.add(boyLight);
  scene.add(boy);

  const player = { x: 0, z: 39.2, yaw: Math.PI, speed: 0, walkPhase: 0, stepTimer: 0, talking: false };
  boy.position.set(player.x, 0, player.z); boy.rotation.y = player.yaw;

  // Evening fireflies
  const ffCount = 70, ffPos = new Float32Array(ffCount * 3), ffBase = [];
  for (let i = 0; i < ffCount; i++) {
    const x = (Math.random() - 0.5) * 56, z = (Math.random() - 0.5) * 56;
    const y = terrainHeight(x, z) + 0.9 + Math.random() * 4;
    ffPos[i * 3] = x; ffPos[i * 3 + 1] = y; ffPos[i * 3 + 2] = z;
    ffBase.push({ x, y, z, phase: Math.random() * 6 });
  }
  const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({ color: '#ffdf75', size: 0.24, transparent: true, opacity: 0.2 });
  scene.add(new THREE.Points(ffGeo, ffMat));

  // ---------------- Camera & State ----------------
  const camState = { follow: false, firstPerson: false, orbitYaw: 0, orbitPitch: 0.2, distance: 7.8, dragging: false, moved: false, lastX: 0, lastY: 0, downX: 0, downY: 0 };
  let isPlaying = false, autoPlay = false, autoIndex = 0, autoState = 'idle', autoReadTimer = 0, autoReadDuration = 14, autoPaused = false;
  let activeStationId = null, readerDismissedId = null, showingJesusCard = false, jesusUnlocked = false, nearHelpTask = null;
  let bellAngle = 0, bellVel = 0, captionTimer = 0, toastTimer = null, mapBig = false;
  const visited = new Set(), keys = {}, holds = { up: false, down: false, left: false, right: false };

  // ---------------- DOM Refs ----------------
  const elHud = document.getElementById('hud');
  const elLangBtn = document.getElementById('btn-lang');
  const elPlacesBtn = document.getElementById('btn-places');
  const elPlaces = document.getElementById('places');
  const elAuto = document.getElementById('btn-auto');
  const elCam = document.getElementById('btn-cam');
  const elSound = document.getElementById('btn-sound');
  const elReset = document.getElementById('btn-reset');
  const elJesusBtn = document.getElementById('btn-jesus');
  const elLights = document.getElementById('btn-lights');
  const elDoorBtn = document.getElementById('btn-door');
  const elBell = document.getElementById('btn-bell');
  elBell.addEventListener('animationend', () => elBell.classList.remove('is-ringing'));
  const elView = document.getElementById('btn-view');
  const elVoice = document.getElementById('btn-voice');
  const elVisited = document.getElementById('visited-count');
  const elHelpCount = document.getElementById('help-count');
  const elHappinessPill = document.getElementById('happiness-pill');
  const elHelpPrompt = document.getElementById('help-prompt');
  const elHelpPromptIco = document.getElementById('help-prompt-ico');
  const elHelpPromptText = document.getElementById('help-prompt-text');
  let doorsOpen = false, doorAngle = 0, nearStation = null, nearDoor = false, nearJesus = false;
  const elCaption = document.getElementById('boy-caption');
  const elCaptionText = document.getElementById('boy-caption-text');
  const elToast = document.getElementById('toast');
  const elMap = document.getElementById('minimap');
  const mapCtx = elMap.getContext('2d');
  const elReader = document.getElementById('wall-reader');
  const elReaderBadge = document.getElementById('reader-badge');
  const elReaderSide = document.getElementById('reader-side-label');
  const elReaderLang = document.getElementById('reader-lang');
  const elReaderClose = document.getElementById('reader-close');
  const elReaderTitle = document.getElementById('reader-title');
  const elReaderVerse = document.getElementById('reader-verse-text');
  const elReaderRef = document.getElementById('reader-verse-ref');
  const elReaderDanielLabel = document.getElementById('reader-daniel-label');
  const elReaderTalk = document.getElementById('reader-talk-text');
  const elReaderPrayer = document.getElementById('reader-prayer-text');
  const elReaderListen = document.getElementById('reader-listen');
  const elReaderPrev = document.getElementById('reader-prev');
  const elReaderStay = document.getElementById('reader-stay');
  const elReaderNext = document.getElementById('reader-next');
  const elReaderProg = document.getElementById('reader-progress');
  const elReaderProgFill = document.getElementById('reader-progress-fill');

  function t(en, ml) { return lang === 'ml' ? ml : en; }
  function showToast(msg, ms = 2400) { elToast.textContent = msg; elToast.classList.add('is-on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => elToast.classList.remove('is-on'), ms); }
  let captionFn = null; // re-evaluated when the language changes
  function showCaption(msg, sec = 5.5) { captionFn = typeof msg === 'function' ? msg : () => msg; elCaptionText.textContent = captionFn(); elCaption.hidden = false; captionTimer = sec; }

  function setLanguage(next) {
    lang = next === 'ml' ? 'ml' : 'en';
    document.documentElement.classList.toggle('is-ml', lang === 'ml');
    elLangBtn.setAttribute('aria-pressed', String(lang === 'ml'));
    audio.setLang(lang);
    document.getElementById('brand-text').textContent = t('Calvary Hill Church', 'കാൽവരി ഹിൽ പള്ളി');
    document.getElementById('places-btn-text').textContent = t('Stations', 'സ്ഥലങ്ങൾ');
    document.getElementById('auto-btn-text').textContent = t('Auto play', 'ഓട്ടോ പ്ലേ');
    document.getElementById('jesus-btn-text').textContent = t('Meet Jesus', 'ഈശോയെ കാണാം');
    elReaderLang.textContent = lang === 'ml' ? 'മല ⇄ EN' : 'EN ⇄ മല';
    redrawAllWallMurals(); renderPlacesMenu(); repaintBoards(); syncVoiceUI(); renderPickers(); seasons.setLang(lang);
    document.getElementById('parish-btn-text').textContent = t('Parish', 'ഇടവക');
    if (window.parishUI) window.parishUI.setLang(lang);
    if (!elCaption.hidden && captionFn) elCaptionText.textContent = captionFn();
    if (showingJesusCard) showJesusBlessingCard();
    else if (activeStationId) { const s = STATIONS.find(x => x.id === activeStationId); if (s) populateReader(s); }
    showToast(lang === 'ml' ? 'മലയാളത്തിലേക്ക് മാറ്റി' : 'Switched to English');
  }
  const toggleLanguage = () => setLanguage(lang === 'en' ? 'ml' : 'en');
  elLangBtn.addEventListener('click', toggleLanguage);
  elReaderLang.addEventListener('click', toggleLanguage);

  // ---------------- Complete Kindness Task ----------------
  function performHelp(task) {
    if (!task || completedHelps.has(task.id)) return;
    audio.ensureContext();
    audio.playStationChime();
    completedHelps.add(task.id);
    const ent = helpEntities.find(e => e.task.id === task.id);
    if (ent) {
      ent.happyTimer = 999; // stays permanently joyful & waving!
      ent.beaconMat.color.set('#44d67c');
      ent.floorMat.color.set('#44d67c');
      ent.floorMat.opacity = 0.25;
      if (ent.actor.p) ent.actor.p.torso.rotation.x = 0;
      spawnHappinessBurst(task.x, terrainHeight(task.x, task.z), task.z);
    }

    // Light up one stepping lantern behind the church per act of kindness!
    const idx = completedHelps.size - 1;
    if (pathLanterns[idx]) pathLanterns[idx].emissiveIntensity = 1.9;

    elHelpCount.textContent = completedHelps.size;
    showCaption(() => lang === 'ml' ? task.thanksMl : task.thanks, 6.5);
    showToast(`💛 ${lang === 'ml' ? task.nameMl : task.name}`);
    audio.speak(lang === 'ml' ? task.thanksMl : task.thanks, on => { player.talking = on; }, lang);

    // Unlock JESUS behind the church at 4+ acts of kindness!
    if (completedHelps.size >= HELP_TO_SEE_JESUS && !jesusUnlocked) {
      jesusUnlocked = true;
      jesusGroup.visible = true;
      elJesusBtn.hidden = false;
      elHappinessPill.classList.add('is-unlocked');
      ringBell();
      spawnHappinessBurst(JESUS_POS.x, jesusY + 1.4, JESUS_POS.z);
      setTimeout(() => {
        showCaption(() => t('✨ Look behind the church! Your kindness opened Light Hill — Jesus is waiting to meet you!', '✨ പള്ളിക്ക് പിന്നിലേക്ക് നോക്കൂ! നിങ്ങളുടെ സ്നേഹം വഴി തുറന്നു — ഈശോ കാത്തിരിക്കുന്നു!'), 8.5);
      }, 900);
    } else if (completedHelps.size === HELP_TASKS.length) {
      ringBell();
      spawnHappinessBurst(JESUS_POS.x, jesusY + 2.0, JESUS_POS.z);
      showToast(t('✨ Every heart is filled with joy!', '✨ എല്ലാ ഹൃദയങ്ങളും സന്തോഷം കൊണ്ട് നിറഞ്ഞു!'), 3600);
    }
    renderPlacesMenu();
  }

  function toggleDoors() {
    audio.ensureContext();
    doorsOpen = !doorsOpen;
    elDoorBtn.setAttribute('aria-pressed', String(doorsOpen));
    audio.playStationChime();
    showToast(doorsOpen ? t('Church doors opened — walk inside!', 'പള്ളിയുടെ വാതിലുകൾ തുറന്നു — അകത്തേക്ക് വരൂ!') : t('Church doors closed', 'പള്ളിയുടെ വാതിലുകൾ അടച്ചു'));
  }

  function triggerContextAction() {
    if (nearHelpTask) { performHelp(nearHelpTask); return; }
    if (nearDoor) { toggleDoors(); return; }
    if (nearJesus) { showJesusBlessingCard(); return; }
    if (nearStation) { audio.playStationChime(); showStationSideCard(nearStation, false); return; }
    if (nearInfo) { nearInfo.act(); return; }
  }
  function openParish(tab) {
    if (!window.parishUI) return;
    for (const k in keys) keys[k] = false;
    for (const d in holds) holds[d] = false;
    audio.ensureContext(); audio.playStationChime(); window.parishUI.open(tab);
  }
  const INFO_POINTS = [
    { x: parishBoards[0].front.x, z: parishBoards[0].front.z, icon: '📌', en: 'Parish Notices & Mass Times', ml: 'അറിയിപ്പുകളും കുർബാന സമയവും', act: () => openParish('notices') },
    { x: parishBoards[1].front.x, z: parishBoards[1].front.z, icon: '🏛', en: 'Book the Auditorium', ml: 'ഓഡിറ്റോറിയം ബുക്ക് ചെയ്യൂ', act: () => openParish('booking') },
    { x: CHAPEL.x + 15.6, z: CHAPEL.z, r: 4.2, on: () => westHill.visible, icon: '⛪', en: 'About St. Antony’s Church', ml: 'ഈ പള്ളിയെക്കുറിച്ച്', act: () => {
      audio.playStationChime();
      showCaption(() => t('St. Antony’s Forane Church — a Kerala-style church on the hill, modelled on Kurumpanadam near Changanassery. Novena to St. Antony every Tuesday.',
        'സെന്റ് ആന്റണീസ് ഫൊറോന പള്ളി — ചങ്ങനാശ്ശേരിക്കടുത്തുള്ള കുറുമ്പനാടം പള്ളിയുടെ മാതൃകയിലുള്ള കുന്നിൻമുകളിലെ പള്ളി. എല്ലാ ചൊവ്വാഴ്ചയും വി. അന്തോണീസിന്റെ നൊവേന.'), 9);
    } }
  ];
  let nearInfo = null;
  elHelpPrompt.addEventListener('click', triggerContextAction);
  elDoorBtn.addEventListener('click', toggleDoors);

  function showJesusBlessingCard() {
    showingJesusCard = true; activeStationId = null;
    elReader.classList.add('is-jesus');
    elReader.classList.remove('is-left');
    elReaderBadge.textContent = '✝';
    elReaderSide.textContent = t('Light Hill', 'പ്രകാശഗിരി');
    elReaderTitle.textContent = lang === 'ml' ? JESUS_INFO.titleMl : JESUS_INFO.title;
    elReaderVerse.textContent = lang === 'ml' ? JESUS_INFO.verseMl : JESUS_INFO.verse;
    elReaderRef.textContent = lang === 'ml' ? JESUS_INFO.refMl : JESUS_INFO.ref;
    elReaderDanielLabel.textContent = t('Peace & Joy', 'സമാധാനവും സന്തോഷവും');
    elReaderTalk.textContent = lang === 'ml' ? JESUS_INFO.messageMl : JESUS_INFO.message;
    elReaderPrayer.textContent = t(`Kindness Completed: ${completedHelps.size} / 6`, `ചെയ്ത സഹായങ്ങൾ: ${completedHelps.size} / 6`);
    elReaderPrev.textContent = t('Keep Walking', 'വീണ്ടും നടക്കാം');
    elReaderNext.textContent = t('Ring Bell 🔔', 'മണി അടിക്കൂ 🔔');
    elReaderStay.hidden = true; elReaderProg.hidden = true;
    elReader.hidden = false;
  }

  elJesusBtn.addEventListener('click', () => {
    stopAutoPlay(false);
    player.x = 0; player.z = -21.2;
    player.yaw = Math.PI; // face straight north at Jesus!
    camBehind();
    spawnHappinessBurst(JESUS_POS.x, jesusY + 1.4, JESUS_POS.z);
    showJesusBlessingCard();
  });

  // ---------------- Places Menu ----------------
  function renderPlacesMenu() {
    let html = `<li class="menu-head">${t('Kindness Tasks (Help Others)', 'സഹായ പ്രവർത്തനങ്ങൾ')}</li>`;
    HELP_TASKS.forEach(tk => {
      const done = completedHelps.has(tk.id);
      html += `<li><button type="button" data-kind="help" data-id="${tk.id}" class="${done ? 'is-visited' : ''}">
        <span class="roman-tag">${done ? '✓' : '💛'}</span>
        <span class="st-name">${lang === 'ml' ? tk.nameMl : tk.name}</span>
      </button></li>`;
    });
    if (jesusUnlocked) {
      html += `<li><button type="button" data-kind="jesus" data-id="jesus"><span class="roman-tag">✨</span><span class="st-name">${t('Meet Jesus on Light Hill', 'പ്രകാശഗിരിയിൽ ഈശോയെ കാണാം')}</span></button></li>`;
    }
    html += `<li class="menu-head">${t('Scripture Walls (1–14)', 'വചനച്ചുമരുകൾ (1–14)')}</li>`;
    STATIONS.forEach(s => {
      html += `<li><button type="button" data-kind="station" data-id="${s.id}" class="${visited.has(s.id) ? 'is-visited' : ''}">
        <span class="roman-tag">${s.roman}</span>
        <span class="st-name">${lang === 'ml' ? s.titleMl : s.title}</span>
      </button></li>`;
    });
    elPlaces.innerHTML = html;
  }
  renderPlacesMenu();

  elPlaces.addEventListener('click', e => {
    const btn = e.target.closest('button[data-id]'); if (!btn) return;
    elPlaces.hidden = true; elPlacesBtn.setAttribute('aria-expanded', 'false');
    audio.ensureContext();
    if (btn.dataset.kind === 'station') { stopAutoPlay(false); jumpToStation(STATIONS.findIndex(x => x.id === btn.dataset.id)); }
    else if (btn.dataset.kind === 'help') {
      const tk = HELP_TASKS.find(x => x.id === btn.dataset.id);
      if (tk) { stopAutoPlay(false); player.x = tk.x; player.z = tk.z + 2.4; player.yaw = Math.PI; camBehind(); }
    } else if (btn.dataset.kind === 'jesus') { elJesusBtn.click(); }
  });
  document.addEventListener('pointerdown', e => {
    if (!elPlaces.hidden && !e.target.closest('.dropdown-wrap')) { elPlaces.hidden = true; elPlacesBtn.setAttribute('aria-expanded', 'false'); }
  });
  elPlacesBtn.addEventListener('click', () => { const open = elPlaces.hidden; elPlaces.hidden = !open; elPlacesBtn.setAttribute('aria-expanded', String(open)); });

  // ---------------- Reader Card Helpers ----------------
  function populateReader(s) {
    showingJesusCard = false; elReader.classList.remove('is-jesus');
    elReader.classList.toggle('is-left', s.side === 'right');
    elReaderBadge.textContent = s.roman;
    elReaderSide.textContent = s.side === 'left' ? t('Left Wall', 'ഇടതു ചുമർ') : t('Right Wall', 'വലതു ചുമർ');
    elReaderTitle.textContent = lang === 'ml' ? s.titleMl : s.title;
    elReaderVerse.textContent = lang === 'ml' ? s.verseMl : quoteVerse(s.verse);
    elReaderRef.textContent = lang === 'ml' ? s.verseRefMl : s.verseRef;
    elReaderDanielLabel.textContent = t('Daniel', 'ഡാനിയേൽ');
    elReaderTalk.textContent = lang === 'ml' ? s.boyTalkMl : s.boyTalk;
    elReaderPrayer.textContent = lang === 'ml' ? s.prayerMl : s.prayer;
    elReaderPrev.textContent = t('← Prev', '← മുൻപ്');
    elReaderNext.textContent = s.num === 14 ? t('Explore →', 'ചുറ്റും കാണാം →') : t('Next →', 'അടുത്തത് →');
    elReaderStay.hidden = !autoPlay; elReaderProg.hidden = !autoPlay;
    elReaderStay.textContent = autoPaused ? t('Resume', 'തുടരുക') : t('Pause', 'നിൽക്കുക');
  }
  function stationSpeech(s, l) {
    return l === 'ml' ? `${s.titleMl}. ${s.verseMl}. ${s.verseRefMl}. ${s.boyTalkMl} ${s.prayerMl}`
      : `Station ${s.num}: ${s.title}. ${s.verse} ${s.verseRef}. ${s.boyTalk} ${s.prayer}`;
  }
  function showStationSideCard(s, speakNow = false) {
    if (activeStationId !== s.id) { visited.add(s.id); elVisited.textContent = visited.size; renderPlacesMenu(); }
    activeStationId = s.id; readerDismissedId = null; populateReader(s); elReader.hidden = false;
    if (speakNow && audio.enabled && audio.voiceEnabled) {
      audio.speakStation(l => stationSpeech(s, l), lang, on => { player.talking = on; });
    }
  }
  function hideSideCard(dismiss = true) {
    if (dismiss) readerDismissedId = activeStationId;
    activeStationId = null; showingJesusCard = false; elReader.hidden = true; elReader.classList.remove('is-jesus');
    audio.stopSpeech(); player.talking = false;
  }
  function jumpToStation(idx) {
    const s = STATIONS[idx];
    player.x = s.side === 'left' ? -1.4 : 1.4; player.z = s.z + 2.2;
    player.yaw = Math.atan2(s.wallX - player.x, s.wallZ - player.z); camBehind();
    showStationSideCard(s, false); audio.playStationChime();
  }
  elReaderClose.addEventListener('click', () => hideSideCard(true));
  elReaderListen.addEventListener('click', () => {
    audio.ensureContext();
    if (audio.isSpeaking) { audio.stopSpeech(); player.talking = false; return; }
    if (showingJesusCard) audio.speakStation(l => (l === 'ml' ? `${JESUS_INFO.verseMl}. ${JESUS_INFO.messageMl}` : `${JESUS_INFO.verse}. ${JESUS_INFO.message}`), lang, on => { player.talking = on; });
    else { const s = STATIONS.find(x => x.id === activeStationId); if (s) audio.speakStation(l => stationSpeech(s, l), lang, on => { player.talking = on; }); }
  });
  // Voice options: female / male, and read in the page language, English, Malayalam or both
  const voiceBtns = document.querySelectorAll('.voice-opts [data-gender], .voice-opts [data-vlang]');
  function syncVoiceUI() {
    voiceBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.gender ? b.dataset.gender === audio.voiceGender : b.dataset.vlang === audio.voiceMode)));
    document.querySelectorAll('.voice-opts [data-i18n]').forEach(sp => { sp.textContent = sp.dataset.i18n === 'female' ? t('Female', 'സ്ത്രീ') : t('Male', 'പുരുഷൻ'); });
  }
  voiceBtns.forEach(b => b.addEventListener('click', () => {
    audio.ensureContext();
    if (!audio.enabled) toggleSound();
    if (!audio.voiceEnabled) toggleVoice();
    audio.setVoicePrefs(b.dataset.gender ? { gender: b.dataset.gender } : { mode: b.dataset.vlang });
    syncVoiceUI(); player.talking = false; elReaderListen.click(); // preview the new voice right away
  }));
  syncVoiceUI();
  audio.onNotice = kind => {
    if (kind === 'ml-missing') showToast(t('This device has no Malayalam voice, so Malayalam may not be read aloud. Try Microsoft Edge or Chrome on Android, or add a Malayalam voice in your system settings.',
      'ഈ ഉപകരണത്തിൽ മലയാളം ശബ്ദം ഇല്ല. Microsoft Edge / Android Chrome ഉപയോഗിക്കുക, അല്ലെങ്കിൽ സിസ്റ്റം സെറ്റിംഗ്സിൽ മലയാളം ശബ്ദം ചേർക്കുക.'), 7000);
  };
  elReaderPrev.addEventListener('click', () => {
    if (showingJesusCard) { hideSideCard(false); return; }
    const idx = Math.max(0, STATIONS.findIndex(x => x.id === activeStationId));
    const pIdx = (idx + STATIONS.length - 1) % STATIONS.length;
    if (autoPlay) { autoIndex = pIdx; autoState = 'walking'; autoPaused = false; } else jumpToStation(pIdx);
  });
  elReaderNext.addEventListener('click', () => {
    if (showingJesusCard) { ringBell(); return; }
    const idx = Math.max(0, STATIONS.findIndex(x => x.id === activeStationId));
    if (autoPlay) advanceAuto();
    else if (idx === STATIONS.length - 1) { hideSideCard(true); showCaption(() => t('Now walk around the church to help villagers & animals! 💛', 'ഇനി പള്ളിക്ക് ചുറ്റും നടന്ന് ആളുകളെയും മൃഗങ്ങളെയും സഹായിക്കൂ! 💛'), 6.5); }
    else jumpToStation(idx + 1);
  });
  elReaderStay.addEventListener('click', () => { autoPaused = !autoPaused; elReaderStay.textContent = autoPaused ? t('Resume', 'തുടരുക') : t('Pause', 'നിൽക്കുക'); });

  // ---------------- Controls & Auto Play ----------------
  function setMood(m) {
    if (!MOODS[m]) return; currentMood = m; moodTarget = MOODS[m]; skyReflections(m);
    document.querySelectorAll('.mode-switch button').forEach(b => { const a = b.dataset.mood === m; b.classList.toggle('is-current', a); b.setAttribute('aria-pressed', String(a)); });
    if (!manualLights) { lightsOn = moodTarget.lanternDefault; elLights.setAttribute('aria-pressed', String(lightsOn)); }
  }
  function toggleLights() { manualLights = true; lightsOn = !lightsOn; elLights.setAttribute('aria-pressed', String(lightsOn)); }
  function ringBell() { audio.ensureContext(); audio.ringBell(); bellVel = 4.2; elBell.classList.remove('is-ringing'); void elBell.offsetWidth; elBell.classList.add('is-ringing'); }
  // Put the camera straight behind Daniel (used after jumps, resets and view switches)
  function camBehind() { camState.orbitYaw = player.yaw + Math.PI; }
  function toggleView() { camBehind(); camState.firstPerson = !camState.firstPerson; elView.setAttribute('aria-pressed', String(camState.firstPerson)); boy.visible = !camState.firstPerson; }
  function toggleSound() { audio.ensureContext(); const n = !audio.enabled; audio.setEnabled(n); elSound.setAttribute('aria-pressed', String(n)); }
  function toggleVoice() { const n = !audio.voiceEnabled; audio.setVoiceEnabled(n); elVoice.setAttribute('aria-pressed', String(n)); }
  function resetToGate() { stopAutoPlay(false); hideSideCard(true); player.x = 0; player.z = 39.2; player.yaw = Math.PI; player.speed = 0; camBehind(); camState.orbitPitch = 0.2; }
  function startAutoPlay() { audio.ensureContext(); autoPlay = true; autoPaused = false; elAuto.setAttribute('aria-pressed', 'true'); let i = STATIONS.findIndex(s => !visited.has(s.id)); autoIndex = i < 0 ? 0 : i; autoState = 'walking'; }
  function stopAutoPlay(toast = true) { autoPlay = false; autoState = 'idle'; elAuto.setAttribute('aria-pressed', 'false'); elReaderStay.hidden = true; elReaderProg.hidden = true; if (toast) showToast('Auto play paused'); }
  function advanceAuto() {
    if (autoIndex >= STATIONS.length - 1) { stopAutoPlay(false); ringBell(); showCaption(() => t('Walls complete! Help 4+ villagers or animals around the church to meet Jesus!', 'ചുമരുകൾ കണ്ടുകഴിഞ്ഞു! ഈശോയെ കാണാൻ 4+ പേരെയെങ്കിലും സഹായിക്കൂ!'), 7); return; }
    autoIndex += 1; autoState = 'walking'; autoPaused = false; audio.stopSpeech();
  }

  elAuto.addEventListener('click', () => autoPlay ? stopAutoPlay(true) : startAutoPlay());
  elCam.addEventListener('click', () => { camState.follow = !camState.follow; elCam.setAttribute('aria-pressed', String(camState.follow)); });
  elSound.addEventListener('click', toggleSound); elReset.addEventListener('click', resetToGate);
  elLights.addEventListener('click', toggleLights); elBell.addEventListener('click', ringBell);
  elView.addEventListener('click', toggleView); elVoice.addEventListener('click', toggleVoice);
  document.getElementById('brand-home').addEventListener('click', e => { e.preventDefault(); resetToGate(); });
  document.querySelectorAll('.mode-switch button').forEach(b => b.addEventListener('click', () => setMood(b.dataset.mood)));

  function enterWorld(withAuto = false) {
    if (isPlaying) return; isPlaying = true;
    document.documentElement.classList.add('is-playing'); elHud.removeAttribute('inert');
    audio.ensureContext(); setTimeout(ringBell, 220);
    if (withAuto) setTimeout(startAutoPlay, 400);
    else showCaption(() => t('Walk between the walls, then help villagers & animals around the church to see Jesus! 💛', 'ചുമരുകൾക്കിടയിലൂടെ നടന്ന്, ഈശോയെ കാണാൻ ചുറ്റുമുള്ളവരെ സഹായിക്കൂ! 💛'), 7.5);
  }
  document.getElementById('btn-start').addEventListener('click', () => enterWorld(false));
  document.getElementById('btn-parish').addEventListener('click', () => openParish());
  if (/[?&]debug=1\b/.test(location.search)) window.__church = { player, camState, scene, renderer, setMood, setLanguage, toggleDoors, openParish, applyChurch, applySeason, collide: resolveCollisions, doors(v) { doorsOpen = v; }, jump(x, z, yaw) { player.x = x; player.z = z; player.yaw = yaw; camBehind(); } };
  document.getElementById('btn-start-auto').addEventListener('click', () => enterWorld(true));

  // Raycast click on 3D walls, church doors, OR help tasks!
  const raycaster = new THREE.Raycaster(), pNDC = new THREE.Vector2();
  function tryClickScene(cx, cy) {
    if (!isPlaying) return;
    pNDC.x = (cx / window.innerWidth) * 2 - 1; pNDC.y = -(cy / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pNDC, camera);
    const doorHits = raycaster.intersectObjects(clickableDoors, false);
    if (doorHits.length > 0) { toggleDoors(); return; }
    const helpHits = raycaster.intersectObjects(clickableHelps, false);
    if (helpHits.length > 0) {
      const tk = HELP_TASKS.find(x => x.id === helpHits[0].object.userData.helpId);
      if (tk) { performHelp(tk); return; }
    }
    const boardHits = raycaster.intersectObjects(parishBoards.map(b => b.face), false);
    if (boardHits.length > 0) { openParish(boardHits[0].object.userData.parishTab); return; }
    const wallHits = raycaster.intersectObjects(wallPanels, false);
    if (wallHits.length > 0) {
      const s = STATIONS.find(x => x.id === wallHits[0].object.userData.stationId);
      if (s) { audio.playStationChime(); showStationSideCard(s, false); }
    }
  }

  // ---------------- Mini-Map (Church right in the center!) ----------------
  elMap.addEventListener('click', () => { mapBig = !mapBig; elMap.classList.toggle('is-big', mapBig); });
  function drawMinimap() {
    const W = elMap.width, H = elMap.height, scale = W / 84;
    const toX = x => W / 2 + x * scale, toY = z => H / 2 + z * scale;
    mapCtx.clearRect(0, 0, W, H);
    const coast = envMode === 'coast', dark = currentMood === 'night';
    mapCtx.fillStyle = coast ? (dark ? '#4d4433' : '#dcc492') : (dark ? '#243428' : '#739d5b'); mapCtx.fillRect(0, 0, W, H);
    if (coast) { mapCtx.fillStyle = dark ? '#173548' : '#3f97b5'; mapCtx.fillRect(0, 0, W, toY(-39)); mapCtx.fillRect(toX(41), 0, W, H); }
    // Ring road
    mapCtx.strokeStyle = '#dfd0b4'; mapCtx.lineWidth = 10;
    mapCtx.beginPath(); mapCtx.arc(toX(0), toY(-1.5), 17.2 * scale, 0, Math.PI * 2); mapCtx.stroke();
    // Pond
    mapCtx.fillStyle = '#3b8da6'; mapCtx.beginPath(); mapCtx.ellipse(toX(22), toY(4), 6.8 * scale, 7.8 * scale, 0, 0, Math.PI * 2); mapCtx.fill();
    // Avenue & Scripture walls
    mapCtx.fillStyle = '#e0d3ba'; mapCtx.fillRect(toX(-6.7), toY(7.5), 13.4 * scale, 33 * scale);
    mapCtx.fillStyle = '#9f2d22'; mapCtx.fillRect(toX(-7.6), toY(10.2), 1.4 * scale, 28.6 * scale); mapCtx.fillRect(toX(6.2), toY(8.2), 1.4 * scale, 28.6 * scale);
    // Centered church
    mapCtx.fillStyle = '#b8523a'; mapCtx.fillRect(toX(-6.2), toY(-14), 12.4 * scale, 21 * scale);
    if (activeModel) { mapCtx.fillStyle = '#f7ead0'; activeModel.boxes.forEach(([x0, x1, z0, z1]) => mapCtx.fillRect(toX(x0) + 3, toY(z0) + 3, (x1 - x0) * scale - 6, (z1 - z0) * scale - 6)); }
    mapCtx.fillStyle = '#2d63b3'; mapCtx.beginPath(); mapCtx.arc(toX(0), toY(-4), 2.4 * scale, 0, Math.PI * 2); mapCtx.fill();
    if (westHill.visible) { mapCtx.fillStyle = '#b8523a'; mapCtx.fillRect(toX(-38.5), toY(-11.6), 13 * scale, 7.2 * scale); mapCtx.fillStyle = '#fff5df'; mapCtx.fillRect(toX(-26.1), toY(-9.7), 3.4 * scale, 3.4 * scale); }
    // Parish notice board & auditorium advert
    parishBoards.forEach(b => { mapCtx.fillStyle = b.kind === 'notice' ? '#7d1f1a' : '#1f4a7a'; mapCtx.fillRect(toX(b.front.x) - 9, toY(b.front.z) - 9, 18, 18); mapCtx.strokeStyle = '#fff'; mapCtx.lineWidth = 2; mapCtx.strokeRect(toX(b.front.x) - 9, toY(b.front.z) - 9, 18, 18); });
    // Kindness task dots (gold = needs help, green = happy!)
    HELP_TASKS.forEach(tk => {
      const done = completedHelps.has(tk.id);
      mapCtx.beginPath(); mapCtx.arc(toX(tk.x), toY(tk.z), 10, 0, Math.PI * 2);
      mapCtx.fillStyle = done ? '#35b868' : '#ffd24c'; mapCtx.fill();
      mapCtx.strokeStyle = '#241c17'; mapCtx.lineWidth = 2; mapCtx.stroke();
    });
    // Jesus radiant star on Light Hill!
    if (jesusUnlocked) {
      mapCtx.beginPath(); mapCtx.arc(toX(JESUS_POS.x), toY(JESUS_POS.z), 15, 0, Math.PI * 2);
      mapCtx.fillStyle = '#ffe57a'; mapCtx.fill(); mapCtx.strokeStyle = '#fff'; mapCtx.lineWidth = 3; mapCtx.stroke();
    }
    // Daniel arrow
    mapCtx.save(); mapCtx.translate(toX(player.x), toY(player.z)); mapCtx.rotate(-player.yaw + Math.PI);
    mapCtx.beginPath(); mapCtx.moveTo(0, -13); mapCtx.lineTo(9, 9); mapCtx.lineTo(0, 5); mapCtx.lineTo(-9, 9); mapCtx.closePath();
    mapCtx.fillStyle = '#241c17'; mapCtx.fill(); mapCtx.strokeStyle = '#ffd45c'; mapCtx.lineWidth = 2.5; mapCtx.stroke(); mapCtx.restore();
  }

  // ---------------- Sky reflections (image-based lighting) ----------------
  // A small painted sky per mood is pre-filtered into an environment map, so gold, marble, glass and water reflect it.
  const pmrem = new THREE.PMREMGenerator(renderer), envMaps = {};
  function skyReflections(m) {
    if (!envMaps[m]) {
      const M = MOODS[m], sp = new THREE.Vector3(...M.sunPos).normalize(), u = Math.atan2(sp.z, sp.x) / (Math.PI * 2) + 0.5, v = Math.acos(sp.y) / Math.PI;
      const tex = makeCanvas(256, 128, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, M.top); g.addColorStop(0.46, M.bottom); g.addColorStop(0.5, M.glow); g.addColorStop(0.53, M.hemiGround); g.addColorStop(1, M.hemiGround);
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        const r = c.createRadialGradient(u * w, v * h, 0, u * w, v * h, 34); r.addColorStop(0, M.sunColor); r.addColorStop(0.25, M.sunColor); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h);
      });
      tex.mapping = THREE.EquirectangularReflectionMapping; envMaps[m] = pmrem.fromEquirectangular(tex).texture; tex.dispose();
    }
    scene.environment = envMaps[m];
  }

  // ---------------- Choose a church (district) and a season ----------------
  const CHURCHES = window.CHURCHES || [], DISTRICTS = window.DISTRICTS || [], SEASONS = window.SEASONS || [];
  const rand = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const sparkTex = makeCanvas(64, 64, (c, w, h) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const builders = window.buildChurchModels({ THREE, kRoof, kBand, kCross, kTower, kDormer, sideArcade, lanternWalls, makeWinSet, archShape, makeCanvas, pbrMaps, tint, buildParel, glassMaterials, clockTex, mats: { tileMat, roofMat, goldMat, woodMat, stoneMat, kTrim, kCream, kBlue, kGlass, roseMat } });
  const envs = window.buildEnvironments({ THREE, scene, terrainHeight, makeCanvas, pbrMaps, mergeStatic, glassMaterials, rand });
  const seasons = window.buildSeasons({ THREE, scene, church, terrainHeight, makeCanvas, pbrMaps, mergeStatic, buildPerson, audio, kCross, kRoof, graniteMat, goldMat, woodMat, kTrim, sparkTex, reduceMotion });
  const models = {}, grassMat = terrainMesh.material, store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } return null; };
  mergeStatic(trusses); mergeStatic(flatCeil);
  mergeStatic(church, [leftDoorPivot, rightDoorPivot, bellPivot, trusses, flatCeil, ...interiorFlames.map(f => f.mesh)]);
  let activeModel = null, activeChurch = null, activeDistrict = 'kottayam';
  function applyChurch(id, announce) {
    const info = CHURCHES.find(c => c.id === id) || CHURCHES[0]; if (!info || (activeChurch === info && !announce)) return;
    if (!models[info.id]) { const m = builders[info.id](); mergeStatic(m.group); church.add(m.group); models[info.id] = m; }
    Object.keys(models).forEach(k => { models[k].group.visible = k === info.id; });
    const m = activeModel = models[info.id]; activeChurch = info; activeDistrict = info.district;
    trusses.visible = m.ceiling === 'truss'; flatCeil.visible = m.ceiling === 'flat'; apseMat.color.set(m.wall);
    bellPivot.visible = !!m.bell; if (m.bell) bellPivot.position.set(...m.bell);
    if (envMode !== info.env) { envMode = info.env; shapeTerrain(); terrainMesh.material = envMode === 'coast' ? envs.sandMat : grassMat; }
    envs.show(info.env); grassTufts.visible = envMode !== 'coast'; westHill.visible = info.id === 'parel';
    SOLID_BOXES = m.boxes.concat(westHill.visible ? HILL_BOXES : []); activeSolids = SOLIDS.concat(m.solids, westHill.visible ? HILL_SOLIDS : []);
    CAM_OCCLUDERS = CAM_BASE.concat(m.boxes.map(([a, b, c, d]) => [a + 0.4, b - 0.4, c + 0.4, d - 0.4]), westHill.visible ? [[-40, -21, -13.4, -2.6]] : []);
    seasons.setModel(m); renderPickers(); store('church-id', info.id);
    if (announce) {
      revealEnd = clock.elapsedTime + 6;
      if (autoPlay) stopAutoPlay(false); hideSideCard(true);
      player.x = 0; player.z = 33.4; player.yaw = Math.PI; player.speed = 0; camBehind(); camState.orbitPitch = 0.05; camState.distance = 9.5;
      showCaption(() => `${t(info.en, info.ml)}, ${t(info.placeEn, info.placeMl)}. ${t(info.aboutEn, info.aboutMl)}`, 9); audio.ensureContext(); if (m.bell) ringBell(); else audio.playStationChime();
    }
  }
  function applySeason(id, announce) {
    const se = SEASONS.find(x => x.id === id) || SEASONS[0]; if (!se) return;
    seasons.set(se.id, announce); if (se.mood) setMood(se.mood); else if (announce) setMood('day');
    roamingVillagers.forEach(v => { v.p.root.visible = se.id !== 'perunal'; }); // the procession uses the ring path
    renderPickers(); store('church-season', se.id);
    if (announce && se.msgEn) showCaption(() => t(se.msgEn, se.msgMl), 8);
  }
  const elChurchBtn = document.getElementById('btn-church'), elChurchMenu = document.getElementById('church-menu'), elSeasonBtn = document.getElementById('btn-season'), elSeasonMenu = document.getElementById('season-menu');
  function closeMenus(except) {
    [[elPlacesBtn, elPlaces], [elChurchBtn, elChurchMenu], [elSeasonBtn, elSeasonMenu]].forEach(([b, m]) => { if (m !== except) { m.hidden = true; b.setAttribute('aria-expanded', 'false'); } });
  }
  function renderPickers() {
    if (!activeChurch) return;
    document.getElementById('church-btn-text').textContent = t(activeChurch.short, activeChurch.shortMl);
    const se = SEASONS.find(x => x.id === seasons.active) || SEASONS[0];
    document.getElementById('season-ico').textContent = se.icon; document.getElementById('season-btn-text').textContent = se.id === 'normal' ? t('Season', 'കാലം') : t(se.en, se.ml);
    elChurchMenu.innerHTML = `<div class="pk-districts" role="tablist" aria-label="${t('District', 'ജില്ല')}">${DISTRICTS.map(d => `<button type="button" role="tab" data-district="${d.id}" aria-selected="${d.id === activeDistrict}">${t(d.en, d.ml)}</button>`).join('')}</div>
      <div class="pk-list">${CHURCHES.filter(c => c.district === activeDistrict).map(c => `<button type="button" data-church="${c.id}" aria-pressed="${c === activeChurch}"><b>${t(c.en, c.ml)}</b><span>${t(c.placeEn, c.placeMl)}</span></button>`).join('')}</div>
      <p class="pk-note">${t('3D impressions of the real churches, not official websites.', 'യഥാർത്ഥ പള്ളികളുടെ 3D മാതൃകകൾ; ഔദ്യോഗിക വെബ്സൈറ്റല്ല.')}</p>`;
    elSeasonMenu.innerHTML = `<div class="pk-list">${SEASONS.map(x => `<button type="button" class="pk-season" data-season="${x.id}" aria-pressed="${x.id === seasons.active}"><i aria-hidden="true">${x.icon}</i><b>${t(x.en, x.ml)}</b></button>`).join('')}</div>`;
  }
  [[elChurchBtn, elChurchMenu], [elSeasonBtn, elSeasonMenu]].forEach(([b, m]) => b.addEventListener('click', () => { const open = m.hidden; closeMenus(m); m.hidden = !open; b.setAttribute('aria-expanded', String(open)); }));
  elPlacesBtn.addEventListener('click', () => closeMenus(elPlaces));
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.dropdown-wrap')) closeMenus(); });
  elChurchMenu.addEventListener('click', e => {
    const d = e.target.closest('[data-district]'), c = e.target.closest('[data-church]');
    if (d) { activeDistrict = d.dataset.district; renderPickers(); elChurchMenu.querySelector('[aria-selected="true"]').focus(); }
    if (c) { const id = c.dataset.church; closeMenus(); elChurchBtn.focus(); withCurtain(() => applyChurch(id, true)); }
  });
  elSeasonMenu.addEventListener('click', e => { const b = e.target.closest('[data-season]'); if (b) { closeMenus(); elSeasonBtn.focus(); applySeason(b.dataset.season, true); } });
  const elCurtain = document.getElementById('curtain');
  let revealEnd = 0; const skipReveal = () => { revealEnd = 0; };
  window.addEventListener('keydown', skipReveal); canvas.addEventListener('pointerdown', skipReveal); document.querySelectorAll('[data-hold]').forEach(b => b.addEventListener('pointerdown', skipReveal));
  function withCurtain(fn) { elCurtain.classList.add('is-on'); setTimeout(() => { try { fn(); } finally { setTimeout(() => elCurtain.classList.remove('is-on'), 180); } }, 260); }


  // ---------------- Input ----------------
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // keep browser shortcuts (Ctrl+R, Ctrl+C…) working
    if (window.parishUI && window.parishUI.isOpen()) return; // the parish panel handles its own keys
    if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
    const k = e.key.toLowerCase();
    const onControl = e.target instanceof Element && e.target.closest('button, a, input, select, textarea');
    if (onControl && (k === 'enter' || k === ' ')) return; // let the focused button handle it
    if (k === 'escape') {
      if (!elChurchMenu.hidden) { closeMenus(); elChurchBtn.focus(); }
      else if (!elSeasonMenu.hidden) { closeMenus(); elSeasonBtn.focus(); }
      else if (!elPlaces.hidden) { elPlaces.hidden = true; elPlacesBtn.setAttribute('aria-expanded', 'false'); elPlacesBtn.focus(); }
      else if (!elReader.hidden) hideSideCard(true);
      return;
    }
    keys[k] = true;
    if (e.repeat && !['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) return;
    if (!isPlaying) { if (k === 'enter' || k === ' ') enterWorld(false); return; }
    if (k === 'enter' || k === 'e') { triggerContextAction(); e.preventDefault(); }
    else if (k === 'o') toggleDoors();
    else if (k === 'p') autoPlay ? stopAutoPlay(true) : startAutoPlay();
    else if (k === 'g') toggleLanguage();
    else if (k === 'l') toggleLights();
    else if (k === 'b') ringBell();
    else if (k === 'v') toggleView();
    else if (k === 'c') elCam.click();
    else if (k === 'm') toggleSound();
    else if (k === 't') toggleVoice();
    else if (k === 'r') resetToGate();
    else if (k === 'n') openParish();
    else if (k === 'h') elChurchBtn.click();
    else if (k === 'y') elSeasonBtn.click();
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const d in holds) holds[d] = false; });
  document.querySelectorAll('[data-hold]').forEach(btn => {
    const d = btn.dataset.hold;
    const on = e => { e.preventDefault(); holds[d] = true; btn.classList.add('is-active'); };
    const off = () => { holds[d] = false; btn.classList.remove('is-active'); };
    btn.addEventListener('pointerdown', on); btn.addEventListener('pointerup', off); btn.addEventListener('pointercancel', off); btn.addEventListener('pointerleave', off);
  });
  canvas.addEventListener('pointerdown', e => { camState.dragging = true; camState.moved = false; camState.downX = camState.lastX = e.clientX; camState.downY = camState.lastY = e.clientY; canvas.setPointerCapture(e.pointerId); elPlaces.hidden = true; });
  canvas.addEventListener('pointermove', e => {
    if (!camState.dragging) return;
    const dx = e.clientX - camState.lastX, dy = e.clientY - camState.lastY; camState.lastX = e.clientX; camState.lastY = e.clientY;
    if (Math.hypot(e.clientX - camState.downX, e.clientY - camState.downY) > 6) camState.moved = true;
    camState.orbitYaw -= dx * 0.0055; camState.orbitPitch = Math.max(-0.08, Math.min(0.85, camState.orbitPitch + dy * 0.004));
  });
  canvas.addEventListener('pointerup', e => { if (!camState.moved) tryClickScene(e.clientX, e.clientY); camState.dragging = false; try { canvas.releasePointerCapture(e.pointerId); } catch (_) {} });
  canvas.addEventListener('wheel', e => { camState.distance = Math.max(4.5, Math.min(20, camState.distance + e.deltaY * 0.009)); }, { passive: true });
  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); if (grade) grade.resize(window.innerWidth, window.innerHeight); });

  // Solid boxes [x0, x1, z0, z1] in world space: four towers, side arcades, St Antony's church + its steps
  const HILL_BOXES = [[-40.5, -20.6, -13.7, -2.3], [-40.5, -16.2, -10.6, -5.4]];
  let SOLID_BOXES = [], activeSolids = SOLIDS;
  // Camera must never sink into the Scripture walls, bell tower or church when you orbit with the mouse
  // Boxes sit just inside the walking limits so Daniel himself is never 'inside' one
  const CAM_BASE = [[-7.6, -6.0, 9.8, 39.5], [6.0, 7.6, 7.8, 37.5], [-6.1, 6.1, -14.0, 6.0], [-8.0, -6.4, 39.7, 41.3], [6.4, 8.0, 39.7, 41.3]]; // walls, nave, gate posts
  let CAM_OCCLUDERS = CAM_BASE;
  const camBlocked = (x, z) => CAM_OCCLUDERS.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  function camClearance(ay, h) { // furthest free distance from Daniel towards the camera
    for (let i = 1; i <= 32; i++) {
      const d = h * i / 32;
      if (camBlocked(player.x + Math.sin(ay) * d, player.z + Math.cos(ay) * d)) return Math.max(0.35, d - 0.45);
    }
    return h;
  }

  function resolveCollisions(nx, nz) {
    if (nz > 9.6 && nz < 39.7 && nx > -7.8 && nx < -5.8) nx = player.x < -6.95 ? -7.8 : -5.8;
    if (nz > 7.6 && nz < 37.7 && nx > 5.8 && nx < 7.8) nx = player.x > 6.95 ? 7.8 : 5.8;

    // Gate posts are solid too
    for (const gx of [-7.2, 7.2]) {
      const ox = nx - gx, oz = nz - 40.5;
      if (Math.abs(ox) < 0.95 && Math.abs(oz) < 0.95) { if (Math.abs(ox) > Math.abs(oz)) nx = gx + Math.sign(ox || 1) * 0.95; else nz = 40.5 + Math.sign(oz || 1) * 0.95; }
    }

    // Real hollow church collision (walk straight inside when doors are OPEN!)
    const inDoorGap = doorsOpen && Math.abs(nx) < 1.35 && nz > 4.2 && nz < 7.2;
    const wasInside = player.x > -5.5 && player.x < 5.5 && player.z > -13.3 && player.z < 5.45;
    if (wasInside) {
      nx = Math.max(-5.25, Math.min(5.25, nx));
      if (nz < -12.8) nz = -12.8;
      if (nz > 5.35 && !inDoorGap) nz = 5.35;
    } else if (!inDoorGap && nx > -6.35 && nx < 6.35 && nz > -14.2 && nz < 6.2) {
      const dL = Math.abs(nx + 6.35), dR = Math.abs(6.35 - nx), dB = Math.abs(nz + 14.2), dF = Math.abs(6.2 - nz);
      const m = Math.min(dL, dR, dB, dF);
      if (m === dL) nx = -6.35; else if (m === dR) nx = 6.35; else if (m === dB) nz = -14.2; else nz = 6.2;
    }
    // Towers, arcades and St Antony's on the hill: push Daniel out of each box along the shortest side
    for (const [x0, x1, z0, z1] of SOLID_BOXES) {
      if (nx > x0 && nx < x1 && nz > z0 && nz < z1) {
        const d = [nx - x0, x1 - nx, nz - z0, z1 - nz], m = Math.min(...d);
        if (m === d[0]) nx = x0; else if (m === d[1]) nx = x1; else if (m === d[2]) nz = z0; else nz = z1;
      }
    }
    for (const o of activeSolids) {
      const dx = nx - o.x, dz = nz - o.z, dd = Math.hypot(dx, dz);
      if (dd < o.r) { const k = o.r / (dd || 1e-3); nx = o.x + (dd ? dx : o.r) * k; nz = o.z + (dd ? dz : 0) * k; }
    }
    const pd = Math.hypot(nx - 22.0, (nz - 4.0) * 0.85);
    if (pd < 5.0 && !(nx > 14.5 && nx < 17.5 && nz > 0 && nz < 8)) {
      const a = Math.atan2(nz - 4.0, nx - 22.0); nx = 22.0 + Math.cos(a) * 5.0; nz = 4.0 + Math.sin(a) * 5.0 / 0.85;
    }
    return { x: Math.max(-40, Math.min(40, nx)), z: Math.max(-38, Math.min(44, nz)) };
  }
  function lerpAngle(a, b, t) { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; }

  // ---------------- Animation Loop ----------------
  const clock = new THREE.Clock(), cTmp = new THREE.Color(), sunTmp = new THREE.Vector3();

  { const q = new URLSearchParams(location.search); // links like ?church=edappally&season=christmas open that view
    applyChurch(q.get('church') || store('church-id') || 'parel', false); applySeason(q.get('season') || store('church-season') || 'normal', false); skyReflections(currentMood); }

  // ---------------- Automatic quality: keep phones and older laptops smooth ----------------
  const coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches), fixedQuality = /[?&](debug=1|quality=high)\b/.test(location.search);
  const quality = { ratio: Math.min(window.devicePixelRatio || 1, coarse ? 1.6 : 2), shadowEvery: coarse ? 3 : 2 };
  let frameNo = 0, qT = performance.now(), qN = 0, qSettle = 0;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  function setRatio(r) { quality.ratio = r; renderer.setPixelRatio(r); renderer.setSize(window.innerWidth, window.innerHeight); if (grade) grade.resize(window.innerWidth, window.innerHeight); }
  setRatio(quality.ratio);
  function adaptQuality() { // every 2 s: under ~34 fps → render fewer pixels, then drop the grass
    qN++; const now = performance.now(); if (now - qT < 2000) return;
    const fps = qN * 1000 / (now - qT); qT = now; qN = 0;
    if (fixedQuality || document.hidden || ++qSettle < 3) return; // ignore the loading hitch
    if (fps < 34) { if (quality.ratio > 0.8) setRatio(Math.max(0.75, quality.ratio * 0.8)); else { grassTufts.count = Math.min(grassTufts.count, 1200); quality.shadowEvery = 6; } }
  }

  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05), el = clock.getElapsedTime();

    envs.update(el); seasons.update(el, dt);
    const ml = Math.min(1, dt * 2.2);
    skyUniforms.topColor.value.lerp(cTmp.set(moodTarget.top), ml);
    skyUniforms.bottomColor.value.lerp(cTmp.set(moodTarget.bottom), ml);
    skyUniforms.horizonGlow.value.lerp(cTmp.set(moodTarget.glow), ml);
    fog.color.lerp(cTmp.set(moodTarget.fog), ml); fog.density += (moodTarget.fogDensity - fog.density) * ml;
    sunTmp.set(...moodTarget.sunPos); sunLight.position.lerp(sunTmp, ml);
    skyUniforms.sunDir.value.copy(sunLight.position).normalize();
    sunOrb.position.copy(sunLight.position).normalize().multiplyScalar(150);
    sunLight.color.lerp(cTmp.set(moodTarget.sunColor), ml); sunLight.intensity += (moodTarget.sunInt - sunLight.intensity) * ml;
    hemiLight.color.lerp(cTmp.set(moodTarget.hemiSky), ml); hemiLight.groundColor.lerp(cTmp.set(moodTarget.hemiGround), ml);
    hemiLight.intensity += (moodTarget.hemiInt - hemiLight.intensity) * ml;
    renderer.toneMappingExposure += (moodTarget.exposure - renderer.toneMappingExposure) * ml;
    fillLight.intensity += (moodTarget.fill - fillLight.intensity) * ml;
    if (grade) {
      grade.u.uSplit.value += (moodTarget.split - grade.u.uSplit.value) * ml;
      grade.u.uVignette.value += (moodTarget.vignette - grade.u.uVignette.value) * ml;
      grade.u.uGrain.value += (moodTarget.grain - grade.u.uGrain.value) * ml;
    }
    cloudMat.color.lerp(cTmp.set(moodTarget.cloudColor), ml); cloudMat.opacity += (moodTarget.cloudOpacity - cloudMat.opacity) * ml;
    starMat.opacity += (moodTarget.stars - starMat.opacity) * ml;
    glassMaterials.forEach(gm => { const v = lightsOn ? Math.max(moodTarget.glassEmissive, 1.15) : moodTarget.glassEmissive; gm.emissiveIntensity += ((gm.userData.nightOnly ? Math.max(0, v - 0.3) * 0.75 : v) - gm.emissiveIntensity) * ml; });
    lanternBulbs.forEach(bm => { bm.emissiveIntensity += ((lightsOn ? 1.85 : 0.14) - bm.emissiveIntensity) * ml; });
    boyLight.intensity += ((lightsOn ? 1.8 : 0) - boyLight.intensity) * ml;
    ffMat.opacity += (moodTarget.fireflies - ffMat.opacity) * ml;

    clouds.forEach(c => { const a = c.userData.baseAngle + el * c.userData.speed * 0.01; c.position.x = Math.cos(a) * c.userData.dist; c.position.z = Math.sin(a) * c.userData.dist; });
    swayingTrees.forEach(tr => { tr.rotation.z = Math.sin(el * 1.1 + tr.userData.phase) * tr.userData.amp; });
    doves.forEach(d => { d.userData.angle += d.userData.speed * dt; const a = d.userData.angle; d.position.set(Math.cos(a) * d.userData.radius, d.userData.height + Math.sin(el + d.userData.phase), -4 + Math.sin(a) * d.userData.radius); d.rotation.y = -a + Math.PI; const f = Math.sin(el * 8.5 + d.userData.phase) * 0.45; d.userData.lw.rotation.z = f; d.userData.rw.rotation.z = -f; });
    ducks.forEach(dk => { dk.userData.angle += dk.userData.speed * dt; const a = dk.userData.angle; dk.position.set(22 + Math.cos(a) * dk.userData.radius, -0.1, 4 + Math.sin(a) * dk.userData.radius); dk.rotation.y = -a + Math.PI; });
    rabbits.forEach(rb => { rb.position.y = rb.userData.baseY + Math.max(0, Math.sin(el * 3.4 + rb.userData.phase)) * 0.35; });
    roamingVillagers.forEach(v => {
      v.angle += v.speed * dt;
      const vx = Math.cos(v.angle) * v.radius, vz = -1.5 + Math.sin(v.angle) * v.radius;
      v.p.root.position.set(vx, terrainHeight(vx, vz), vz);
      v.p.root.rotation.y = -v.angle + (v.speed > 0 ? Math.PI : 0);
      const sw = Math.sin(el * 4.5 + v.radius) * 0.2; // short steps: they wear a mundu or saree
      v.p.lLeg.rotation.x = sw; v.p.rLeg.rotation.x = -sw;
      v.p.lArm.rotation.x = -sw * 0.5; v.p.rArm.rotation.x = sw * 0.5;
    });
    flockSheep.forEach((sh, i) => { sh.rotation.x = Math.sin(el * 1.4 + i) * 0.04; });
    cows.forEach((cw, i) => { cw.rotation.x = Math.sin(el * 0.9 + i) * 0.025; });

    // Animate Kindness Tasks (sad -> joyful jumping & waving!)
    helpEntities.forEach(ent => {
      const done = completedHelps.has(ent.task.id);
      ent.beacon.rotation.y = el * (done ? 2.8 : 1.5);
      ent.beacon.position.y = (ent.task.kind === 'animal' ? 1.55 : 2.35) + Math.sin(el * 3.2) * 0.14;
      if (done) {
        if (ent.actor.kind === 'human') {
          ent.actor.p.root.position.y = Math.max(0, Math.sin(el * 5.2)) * 0.25;
          ent.actor.p.lArm.rotation.z = -2.4 + Math.sin(el * 7) * 0.25;
          ent.actor.p.rArm.rotation.z = 2.4 - Math.sin(el * 7) * 0.25;
        } else if (ent.actor.kind === 'lamb') {
          ent.actor.mesh.position.y = Math.max(0, Math.sin(el * 6)) * 0.35;
        } else if (ent.actor.kind === 'dog') {
          ent.actor.mesh.userData.tail.rotation.z = Math.sin(el * 16) * 0.65;
          ent.actor.mesh.position.y = Math.max(0, Math.sin(el * 5)) * 0.18;
        }
      }
    });

    // Happiness burst particles
    for (let i = burstParticles.length - 1; i >= 0; i--) {
      const p = burstParticles[i];
      p.life -= dt;
      if (p.life <= 0) { scene.remove(p.mesh); burstParticles.splice(i, 1); continue; }
      p.vy -= 4.2 * dt;
      p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
      p.mat.opacity = Math.max(0, p.life / 1.5);
    }

    // Smooth hinged Church Double Door animation
    const targetDoor = doorsOpen ? 1.65 : 0;
    doorAngle += (targetDoor - doorAngle) * Math.min(1, dt * 4.5);
    leftDoorPivot.rotation.y = -doorAngle;
    rightDoorPivot.rotation.y = doorAngle;

    // Gentle flicker on altar & votive prayer candles inside the church
    interiorFlames.forEach(f => {
      const s = 0.85 + Math.sin(el * 11 + f.phase) * 0.18;
      f.mesh.scale.set(s, s * 1.28, s);
    });

    // Jesus radiant gentle breathing & halo glow (click or press Enter to open blessing!)
    if (jesusUnlocked) {
      jHalo.rotation.z = el * 0.6;
      jBeam.rotation.y = el * 0.25;
      jLight.intensity = 2.5 + Math.sin(el * 2.2) * 0.45;
    }

    // Bell physics
    if (Math.abs(bellAngle) > 0.002 || Math.abs(bellVel) > 0.002) { bellVel += (-9.5 * Math.sin(bellAngle) - bellVel * 1.15) * dt; bellAngle += bellVel * dt; bellPivot.rotation.x = bellAngle; }
    if (captionTimer > 0) { captionTimer -= dt; if (captionTimer <= 0) elCaption.hidden = true; }

    // Movement
    const fwd = (keys['w'] || keys['arrowup'] || holds.up ? 1 : 0) - (keys['s'] || keys['arrowdown'] || holds.down ? 1 : 0);
    const side = (keys['d'] || keys['arrowright'] || holds.right ? 1 : 0) - (keys['a'] || keys['arrowleft'] || holds.left ? 1 : 0);
    if (isPlaying) {
      if (fwd !== 0 || side !== 0) {
        if (autoPlay) stopAutoPlay(false);
        const run = keys['shift'] ? 7.8 : 5.2;
        if (camState.firstPerson) {
          // 1st person: the camera IS Daniel's eyes → left/right turn the head, up/down walk
          camState.orbitYaw -= side * 2.3 * dt;
          player.yaw = camState.orbitYaw + Math.PI;
          player.speed += (fwd * run - player.speed) * Math.min(1, dt * 8);
        } else {
          // 3rd person: arrows move Daniel relative to the screen; the camera does not turn
          const f = camState.orbitYaw + Math.PI, r = f - Math.PI / 2;
          const mx = Math.sin(f) * fwd + Math.sin(r) * side, mz = Math.cos(f) * fwd + Math.cos(r) * side;
          const target = Math.atan2(mx, mz);
          player.yaw = lerpAngle(player.yaw, target, Math.min(1, dt * 12));
          const facing = Math.cos(lerpAngle(0, target - player.yaw, 1)); // slow down while turning round
          player.speed += (run * Math.max(0.15, facing) - player.speed) * Math.min(1, dt * 8);
        }
      } else if (autoPlay && autoState === 'walking') {
        const s = STATIONS[autoIndex], dx = s.x - player.x, dz = s.z - player.z;
        if (Math.hypot(dx, dz) < 1.15) {
          player.speed = 0; autoState = 'reading'; autoReadTimer = 0; autoReadDuration = 10;
          player.yaw = lerpAngle(player.yaw, Math.atan2(s.wallX - player.x, s.wallZ - player.z), 0.35);
          visited.add(s.id); elVisited.textContent = visited.size; renderPlacesMenu();
          audio.playStationChime();
          showCaption(() => `${s.roman}. ${lang === 'ml' ? s.titleMl : s.title} — ${t('Press Enter or click wall to read more', 'കൂടുതൽ വായിക്കാൻ Enter അമർത്തുക')}`, 6.5);
          if (audio.enabled && audio.voiceEnabled) {
            audio.speakStation(l => stationSpeech(s, l), lang, on => { player.talking = on; });
          }
        } else { player.yaw = lerpAngle(player.yaw, Math.atan2(dx, dz), Math.min(1, dt * 4.5)); player.speed += (4.3 - player.speed) * Math.min(1, dt * 6); }
      } else if (autoPlay && autoState === 'reading' && !autoPaused) {
        if (player.talking) autoReadTimer = Math.min(autoReadTimer + dt * 0.4, autoReadDuration * 0.94);
        else autoReadTimer += dt;
        elReaderProgFill.style.transform = `scaleX(${Math.min(1, autoReadTimer / autoReadDuration)})`;
        if (autoReadTimer >= autoReadDuration && !player.talking) advanceAuto();
      } else { player.speed *= Math.max(0, 1 - dt * 8); }

      if (Math.abs(player.speed) > 0.05) {
        const r = resolveCollisions(player.x + Math.sin(player.yaw) * player.speed * dt, player.z + Math.cos(player.yaw) * player.speed * dt);
        player.x = r.x; player.z = r.z;
      }

      // Contextual Prompt ONLY (never auto-pops thoughts! Click or press Enter to read/open!)
      let foundHelp = null, bd = 4.6;
      HELP_TASKS.forEach(tk => {
        if (!completedHelps.has(tk.id)) {
          const d = Math.hypot(player.x - tk.x, player.z - tk.z);
          if (d < bd) { bd = d; foundHelp = tk; }
        }
      });
      nearHelpTask = foundHelp;
      nearDoor = Math.abs(player.x) < 3.6 && player.z > 3.2 && player.z < 9.5;
      nearJesus = jesusUnlocked && Math.hypot(player.x - JESUS_POS.x, player.z - JESUS_POS.z) < 7.2;
      nearInfo = null; let bi = 3.4;
      INFO_POINTS.forEach(ip => { if (ip.on && !ip.on()) return; const d = Math.hypot(player.x - ip.x, player.z - ip.z); if (d < (ip.r || 3.4) && d < bi) { bi = d; nearInfo = ip; } });
      let bestWall = null, bs = 4.2;
      STATIONS.forEach(s => { const d = Math.hypot(player.x - s.x, player.z - s.z); if (d < bs) { bs = d; bestWall = s; } });
      nearStation = bestWall;

      elHelpPrompt.classList.remove('is-door', 'is-wall');
      if (nearHelpTask) {
        elHelpPrompt.hidden = false; elHelpPromptIco.textContent = '💛';
        elHelpPromptText.textContent = lang === 'ml' ? nearHelpTask.actionMl : nearHelpTask.action;
      } else if (nearDoor) {
        elHelpPrompt.hidden = false; elHelpPrompt.classList.add('is-door'); elHelpPromptIco.textContent = '🚪';
        elHelpPromptText.textContent = doorsOpen ? t('Close Church Doors', 'വാതിൽ അടയ്ക്കുക') : t('Open Church Doors', 'പള്ളി തുറക്കുക');
      } else if (nearJesus && !showingJesusCard) {
        elHelpPrompt.hidden = false; elHelpPromptIco.textContent = '✨';
        elHelpPromptText.textContent = t('Talk with Jesus', 'ഈശോയോട് സംസാരിക്കുക');
      } else if (nearStation && activeStationId !== nearStation.id) {
        elHelpPrompt.hidden = false; elHelpPrompt.classList.add('is-wall'); elHelpPromptIco.textContent = nearStation.roman;
        elHelpPromptText.textContent = t('Read Thought', 'ചിന്ത വായിക്കൂ');
      } else if (nearInfo && !(window.parishUI && window.parishUI.isOpen())) {
        elHelpPrompt.hidden = false; elHelpPrompt.classList.add('is-door'); elHelpPromptIco.textContent = nearInfo.icon;
        elHelpPromptText.textContent = t(nearInfo.en, nearInfo.ml);
      } else {
        elHelpPrompt.hidden = true;
      }
      // Close side card cleanly when walking far away
      if (activeStationId && !nearStation) hideSideCard(false);
    }

    stationWallData.forEach((item, idx) => {
      const act = item.station.id === activeStationId || (autoPlay && idx === autoIndex);
      item.borderMat.emissiveIntensity += ((act ? 0.95 : 0.08) - item.borderMat.emissiveIntensity) * 0.12;
      item.boardMat.emissiveIntensity += ((lightsOn ? 0.34 : (act ? 0.28 : 0.16)) - item.boardMat.emissiveIntensity) * 0.1;
      item.ringMat.color.set(act ? '#d23828' : visited.has(item.station.id) ? '#2d7a4b' : '#e6ac2f');
    });

    // Daniel elevation (climbs front steps onto marble church floor & sanctuary steps!)
    const insideChurch = player.x > -5.5 && player.x < 5.5 && player.z > -13.3 && player.z < 5.45;
    let gY = terrainHeight(player.x, player.z);
    if (player.x > 14.5 && player.x < 17.5 && player.z > 0 && player.z < 8) {
      gY = Math.max(gY, 0.2 + Math.cos(((player.z - 4) / 3.8) * Math.PI * 0.5) * 0.42);
    } else if (insideChurch) {
      gY = 0.73;
      if (player.z < -8.6) gY = 0.99;
      if (player.z < -10.0) gY = 1.25;
    } else if (Math.abs(player.x) < 3.6 && player.z >= 5.45 && player.z < 8.4) {
      gY = 0.73 * (1 - smoothstep(5.45, 8.4, player.z));
    }
    boy.position.set(player.x, gY, player.z); boy.rotation.y = player.yaw;
    if (Math.abs(player.speed) > 0.25) {
      player.walkPhase += Math.abs(player.speed) * dt * 2.15;
      const sw = Math.sin(player.walkPhase) * 0.55;
      daniel.lLeg.rotation.x = sw; daniel.rLeg.rotation.x = -sw;
      daniel.lArm.rotation.x = -sw * 0.5; daniel.rArm.rotation.x = sw * 0.4 - 0.15;
      daniel.torso.position.y = 0.82 + Math.abs(Math.cos(player.walkPhase)) * 0.04;
      player.stepTimer += dt; if (player.stepTimer > 0.48) { player.stepTimer = 0; audio.playFootstep(true); }
    } else {
      daniel.lLeg.rotation.x *= 0.82; daniel.rLeg.rotation.x *= 0.82;
      daniel.lArm.rotation.x *= 0.85; daniel.rArm.rotation.x *= 0.85;
    }

    // Camera
    if (!isPlaying) {
      camera.position.set(Math.sin(el * 0.22) * 3.0, 5.2, 44.5);
      camera.lookAt(0, 3.8, -2);
    } else if (camState.firstPerson) {
      const eyeY = gY + 1.62; camera.position.set(player.x, eyeY, player.z);
      const ly = camState.orbitYaw + Math.PI;
      camera.lookAt(player.x + Math.sin(ly) * 14, eyeY - (camState.orbitPitch - 0.15) * 7, player.z + Math.cos(ly) * 14);
    } else {
      // Optional auto-follow (C) and auto play ease the camera behind Daniel; otherwise only the mouse turns it
      if ((camState.follow || autoPlay) && !camState.dragging && Math.abs(player.speed) > 0.3) {
        camState.orbitYaw = lerpAngle(camState.orbitYaw, player.yaw + Math.PI, Math.min(1, dt * 1.6));
      }
      const ay = camState.orbitYaw;
      // Tuck camera smoothly inside the church ceiling when walking indoors!
      const effDist = insideChurch ? Math.min(camState.distance, 4.9) : camState.distance;
      const effPitch = insideChurch ? Math.max(0.06, Math.min(camState.orbitPitch, 0.24)) : camState.orbitPitch;
      const h0 = Math.cos(effPitch) * effDist, v0 = Math.sin(effPitch) * effDist + (insideChurch ? 1.55 : 2.4);
      const h = insideChurch ? h0 : camClearance(ay, h0);
      const pulled = 1 - h / h0; // 0 = free, →1 = a wall pushed the camera right up to Daniel
      const v = v0 + pulled * 1.0; // lift a little and look over his shoulder instead of into the wall
      const cx = insideChurch ? Math.max(-5.1, Math.min(5.1, player.x + Math.sin(ay) * h)) : (player.x + Math.sin(ay) * h);
      const cz = insideChurch ? Math.max(-12.8, Math.min(5.1, player.z + Math.cos(ay) * h)) : (player.z + Math.cos(ay) * h);
      const cy = insideChurch ? Math.min(6.4, gY + v) : Math.max(terrainHeight(cx, cz) + 1.5, gY + v);
      camera.position.x += (cx - camera.position.x) * Math.min(1, dt * 6.5);
      camera.position.y += (cy - camera.position.y) * Math.min(1, dt * 6.5);
      camera.position.z += (cz - camera.position.z) * Math.min(1, dt * 6.5);
      const ahead = 1.6 + pulled * 6;
      camera.lookAt(player.x - Math.sin(ay) * ahead, gY + 1.9 + pulled * 0.5, player.z - Math.cos(ay) * ahead);
    }
    if (revealEnd > el) { // establishing shot after choosing a church; any key, tap or drag skips it
      const k = reduceMotion ? 0.5 : 1 - (revealEnd - el) / 6, e = k * k * (3 - 2 * k), far = camera.aspect < 0.8 ? 5 : 0;
      camera.position.set(-4.6 + e * 9.2, 8 - e * 0.5, 39.5 + far - e * 3); camera.lookAt(0, 11.6, -2);
    }
    if (window.__church && window.__church.view) { const v = window.__church.view; camera.position.set(v[0], v[1], v[2]); camera.lookAt(v[3], v[4], v[5]); } // ?debug=1 screenshots

    drawMinimap();
    fillLight.position.copy(camera.position).y += 1.2; fillLight.target.position.set(player.x, 1, player.z);
    renderer.shadowMap.needsUpdate = (++frameNo % quality.shadowEvery) === 0; // sun shadows refresh every few frames
    if (grade) grade.render(el); else renderer.render(scene, camera);
    adaptQuality();
  }

  document.documentElement.classList.add('is-ready');
  tick();
})();
