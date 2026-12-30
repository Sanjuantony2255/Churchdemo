/* Seasonal dress for the church: Christmas, Easter and Perunal (parish feast).
 * Each season = decorations + a matching time of day + a short tune made with Web Audio.
 */
window.SEASONS = [
  { id: 'normal', icon: '⛪', en: 'Ordinary days', ml: 'സാധാരണ ദിനങ്ങൾ' },
  { id: 'christmas', icon: '🎄', mood: 'night', en: 'Christmas', ml: 'ക്രിസ്മസ്', msgEn: 'Merry Christmas! Star lanterns, a crib and carol lights are up.', msgMl: 'ക്രിസ്മസ് മംഗളങ്ങൾ! നക്ഷത്രവിളക്കുകളും പുൽക്കൂടും ഒരുങ്ങി.', bannerEn: 'MERRY CHRISTMAS', bannerMl: 'ക്രിസ്മസ് മംഗളങ്ങൾ', col: ['#0f5132', '#ffe9a8'] },
  { id: 'easter', icon: '🕊️', mood: 'golden', en: 'Easter', ml: 'ഈസ്റ്റർ', msgEn: 'He is risen! See the empty tomb beside the gate.', msgMl: 'ഈശോ ഉയിർത്തെഴുന്നേറ്റു! കവാടത്തിനരികിൽ ഒഴിഞ്ഞ കല്ലറ കാണാം.', bannerEn: 'HE IS RISEN · ALLELUIA', bannerMl: 'ഈസ്റ്റർ ആശംസകൾ · ഹല്ലേലൂയ', col: ['#fffaf0', '#8a5a00'] },
  { id: 'perunal', icon: '🎆', mood: 'night', en: 'Perunal (Feast)', ml: 'പെരുന്നാൾ', msgEn: 'Perunal night! Fireworks, silk umbrellas and the procession around the church.', msgMl: 'പെരുന്നാൾ രാവ്! വെടിക്കെട്ടും മുത്തുക്കുടകളും പള്ളിക്കു ചുറ്റും പ്രദക്ഷിണവും.', bannerEn: 'THIRUNAL GREETINGS', bannerMl: 'തിരുനാൾ മംഗളങ്ങൾ', col: ['#7d1f1a', '#ffd76a'] }
];

window.buildSeasons = function (K) {
  'use strict';
  const { THREE, scene, church, terrainHeight, makeCanvas, pbrMaps, mergeStatic, buildPerson, audio, kCross, kRoof, graniteMat, goldMat, woodMat, kTrim, reduceMotion } = K;
  const std = p => new THREE.MeshStandardMaterial(p), TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (p, geo, mat, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; p.add(m); return m; };
  const glow = (c, i = 1.6) => std({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.5 });
  let active = 'normal', model = null, lang = 'en';
  const groups = {}, anim = {};

  // ---------- light strings (one instanced mesh per colour, so they are cheap) ----------
  const bulbGeo = new THREE.SphereGeometry(0.055, 8, 6);
  const bulbs = { christmas: ['#ffd27a', '#ff4b3e', '#4dff88', '#5aa8ff', '#ffd27a'], perunal: ['#ffcf5e', '#ff5a4d', '#5dff9a', '#ff9d2e', '#63b4ff'], easter: ['#fff0c4', '#ffe0a0'] };
  let strings = null; const bulbMats = [], poleGeo = new THREE.CylinderGeometry(0.035, 0.045, 1.8, 7);
  function strand(out, line, step, sag = 0) {
    for (let i = 0; i < line.length - 1; i++) {
      const a = V(...line[i]), b = V(...line[i + 1]), n = Math.max(1, Math.round(a.distanceTo(b) / step));
      for (let k = 0; k <= n; k++) { const t = k / n, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; out.push(p); }
    }
  }
  function buildStrings(season) {
    if (strings) { scene.remove(strings); strings.children.forEach(c => c.dispose()); strings = null; } bulbMats.length = 0;
    if (!bulbs[season] || !model) return;
    const pts = []; model.lights.forEach(l => strand(pts, l, season === 'easter' ? 0.75 : 0.42)); pts.forEach(p => { p.z -= 4; }); // church space → world
    [-1, 1].forEach(s => strand(pts, [[s * 6.35, 4.42, s < 0 ? 10.4 : 8.4], [s * 6.35, 4.42, s < 0 ? 38.6 : 36.6]], 0.5));
    if (season !== 'easter') for (let z = 14; z <= 36; z += 5.5) strand(pts, [[-6.9, 6.35, z], [6.9, 6.35, z]], 0.42, 0.7);
    const arch = []; for (let i = 0; i <= 24; i++) arch.push([Math.cos(i / 24 * Math.PI) * 7.2, 4.4 + Math.sin(i / 24 * Math.PI) * 7.2, 40.7]); strand(pts, arch, 0.45);
    strings = new THREE.Group(); const cols = bulbs[season], o = new THREE.Object3D();
    cols.forEach((c, i) => { const m = glow(c, 2); m.userData = { i }; bulbMats.push(m); const list = pts.filter((_, k) => k % cols.length === i), im = new THREE.InstancedMesh(bulbGeo, m, list.length); list.forEach((p, k) => { o.position.copy(p); o.updateMatrix(); im.setMatrixAt(k, o.matrix); }); im.frustumCulled = false; strings.add(im); });
    if (season !== 'easter') { // poles on the walls carry the wires
      const pole = new THREE.InstancedMesh(poleGeo, woodMat, 10); let n = 0; for (let z = 14; z <= 36; z += 5.5) [-6.9, 6.9].forEach(x => { o.position.set(x, 5.5, z); o.updateMatrix(); pole.setMatrixAt(n++, o.matrix); }); pole.frustumCulled = false; strings.add(pole);
    }
    scene.add(strings);
  }

  // ---------- greeting banner on the gate ----------
  const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 160; const bt = new THREE.CanvasTexture(bc); bt.encoding = THREE.sRGBEncoding; bt.anisotropy = 8;
  const banner = new THREE.Group(); banner.visible = false; scene.add(banner);
  { const f = std({ map: bt, roughness: 0.75, emissive: '#ffffff', emissiveMap: bt, emissiveIntensity: 0.28 }), g = new THREE.PlaneGeometry(8.6, 1.34); // readable from both sides
    add(banner, g, f, 0, 6.6, 40.85); add(banner, g, f, 0, 6.6, 40.35, Math.PI); [-1, 1].forEach(s => { const r = add(banner, new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), woodMat, s * 5.0, 6.75, 40.6); r.rotation.z = s * 1.35; }); }
  function paintBanner() {
    const s = window.SEASONS.find(x => x.id === active); if (!s || !s.col) return; const c = bc.getContext('2d'), ml = lang === 'ml', txt = ml ? s.bannerMl : s.bannerEn;
    c.fillStyle = s.col[0]; c.fillRect(0, 0, 1024, 160); c.strokeStyle = s.col[1]; c.lineWidth = 7; c.strokeRect(10, 10, 1004, 140); c.fillStyle = s.col[1]; c.textAlign = 'center'; c.textBaseline = 'middle';
    let fs = 84; do { c.font = `800 ${fs}px ${ml ? '"Noto Sans Malayalam"' : '"Fraunces", Georgia'}, serif`; fs -= 3; } while (c.measureText(txt).width > 930 && fs > 30); c.fillText(txt, 512, 84); bt.needsUpdate = true;
  }

  // ---------- star lantern ----------
  const paper = (() => { const t = makeCanvas(128, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(200,120,60,${Math.random() * 0.12})`; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 0, 7); c.fill(); } }); return t; })();
  function starGeo(R, r, d) { // folded paper star, 5 points
    const p = [], uv = [], P = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, q = i % 2 ? r : R; return [Math.sin(a) * q, Math.cos(a) * q, 0]; });
    [d, -d].forEach(z => P.forEach((a, i) => { const b = P[(i + 1) % 10], t = z > 0 ? [[0, 0, z], b, a] : [[0, 0, z], a, b]; t.forEach(q => { p.push(...q); uv.push(q[0] / R * 0.5 + 0.5, q[1] / R * 0.5 + 0.5); }); }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
  }
  const starMats = ['#ff5136', '#ffd45e', '#fff6e0', '#ff7ab0', '#6fc2ff'].map(c => std({ color: c, map: paper, emissive: c, emissiveMap: paper, emissiveIntensity: 1.15, roughness: 0.8 }));

  // ---------- people of the crib and the procession ----------
  const skin = std({ color: '#c98f63', roughness: 0.65 });
  function figure(col, h = 1.5, veil) { const g = new THREE.Group(); const m = std({ color: col, roughness: 0.85 }); const pr = [[0.34, 0], [0.3, 0.3], [0.2, 0.75], [0.22, 0.95], [0.08, 1.08]].map(([x, y]) => new THREE.Vector2(x, y)); add(g, new THREE.LatheGeometry(pr, 12), m); add(g, new THREE.SphereGeometry(0.13, 12, 10), skin, 0, 1.2, 0.02); const hd = add(g, new THREE.SphereGeometry(0.16, 12, 10), std({ color: veil || '#3a281d', roughness: 0.9 }), 0, 1.22, -0.05); hd.scale.y = 1.15; g.scale.setScalar(h / 1.35); return g; }
  const put = (p, o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; p.add(o); return o; };

  // warm spill from thousands of little bulbs, faked with two soft lights
  const festive = (G, c) => [[0, 7.5, 24, 1.5, 30], [0, 9, 15.5, 1.7, 26]].forEach(([x, y, z, i, d]) => { const l = new THREE.PointLight(c, i, d, 1.4); l.position.set(x, y, z); G.add(l); });

  // ================= CHRISTMAS =================
  groups.christmas = () => {
    const G = new THREE.Group(), stat = new THREE.Group(); G.add(stat); festive(G, '#ffcf8a'); const swing = [];
    const hang = (x, y, z, s, mi, drop) => { const h = new THREE.Group(); h.position.set(x, y, z); G.add(h); add(h, new THREE.CylinderGeometry(0.012, 0.012, drop, 4), woodMat, 0, -drop / 2, 0); const st = add(h, starGeo(0.62 * s, 0.26 * s, 0.17 * s), starMats[mi % 5], 0, -drop - 0.6 * s, 0); st.castShadow = false; h.userData.p = Math.random() * 6; swing.push(h); return h; };
    for (let z = 14, i = 0; z <= 36; z += 5.5) [-4.6, 4.6].forEach(x => hang(x, 6.35 - 0.7 * Math.sin((x + 6.9) / 13.8 * Math.PI), z, 1.05, i++, 0.35));
    const big = add(G, starGeo(1.5, 0.62, 0.42), starMats[0]); big.castShadow = false; G.userData.big = big;
    // crib (pulkoodu) beside the gate
    const crib = new THREE.Group(); crib.position.set(4.5, 0.08, 38.75); crib.rotation.y = -0.35; stat.add(crib);
    const thatchT = makeCanvas(128, 128, (c, w, h) => { c.fillStyle = '#b08a4a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const v = Math.random() * 70; c.strokeStyle = `rgba(${130 + v},${96 + v},${48 + v * 0.6},.8)`; const x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 6, y + 14); c.stroke(); } });
    thatchT.wrapS = thatchT.wrapT = THREE.RepeatWrapping; thatchT.repeat.set(2, 2); const thatch = std(Object.assign({ map: thatchT, roughness: 1 }, pbrMaps(thatchT, 3, 0.95, 0.05)));
    add(crib, new THREE.BoxGeometry(3.4, 0.22, 2.4), thatch, 0, 0.11, 0); [[-1.5, -1], [1.5, -1], [-1.5, 0.95], [1.5, 0.95]].forEach(([x, z]) => add(crib, new THREE.CylinderGeometry(0.06, 0.07, 1.9, 7), woodMat, x, 1.1, z)); add(crib, new THREE.BoxGeometry(3.1, 1.6, 0.08), thatch, 0, 1.0, -1.05);
    [-1, 1].forEach(s => { const r = add(crib, new THREE.BoxGeometry(2.25, 0.16, 2.7), thatch, s * 0.95, 2.45, 0); r.rotation.z = -s * 0.62; });
    put(crib, figure('#2f63ad', 1.05, '#5a8fd8'), -0.62, 0.22, -0.1, 0.6); put(crib, figure('#7a5230', 1.25), 0.68, 0.22, -0.15, -0.6); // Mary, Joseph
    add(crib, new THREE.BoxGeometry(0.72, 0.3, 0.44), woodMat, 0, 0.4, 0.35); add(crib, new THREE.BoxGeometry(0.66, 0.1, 0.4), thatch, 0, 0.57, 0.35); const babe = add(crib, new THREE.CapsuleGeometry(0.09, 0.24, 4, 8), std({ color: '#fffaf0', roughness: 0.7 }), 0.03, 0.68, 0.35); babe.rotation.z = Math.PI / 2; add(crib, new THREE.SphereGeometry(0.085, 10, 8), skin, -0.22, 0.69, 0.35); const halo = add(crib, new THREE.TorusGeometry(0.14, 0.014, 6, 18), goldMat, -0.24, 0.72, 0.3); halo.castShadow = false;
    [['#b5462f', -1.2, 0.7, 1.9], ['#6a3f8f', 1.15, 0.8, -2.0], ['#2f7d4f', 1.45, 0.35, -1.7]].forEach(([c, x, z, r]) => put(crib, figure(c, 0.95), x, 0.22, z, r));
    [[-0.95, 1.0], [0.55, 1.05]].forEach(([x, z]) => { const w = std({ color: '#f4efe4', roughness: 0.95 }); const b = add(crib, new THREE.SphereGeometry(0.17, 10, 8), w, x, 0.42, z); b.scale.x = 1.45; add(crib, new THREE.SphereGeometry(0.085, 8, 6), std({ color: '#3b332d' }), x + 0.26, 0.5, z); });
    const cl = new THREE.PointLight('#ffc36b', 1.5, 7); cl.position.set(4.3, 1.7, 39.3); G.add(cl); const cs = add(G, starGeo(0.42, 0.18, 0.12), starMats[1], 4.5, 3.6, 38.9); cs.castShadow = false;
    // Christmas tree
    const tree = new THREE.Group(); tree.position.set(-4.9, 0.05, 39.7); stat.add(tree); const pine = std({ color: '#1e5a34', roughness: 0.92 });
    add(tree, new THREE.CylinderGeometry(0.16, 0.2, 0.9, 8), woodMat, 0, 0.45, 0); for (let i = 0; i < 6; i++) { const r = 1.55 - i * 0.24, cg = new THREE.ConeGeometry(r, 1.35, 18, 1, true), p = cg.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) { const w = k % 2 ? 1 : 0.8; p.setXYZ(k, p.getX(k) * w, p.getY(k) - (k % 2 ? 0.12 : 0), p.getZ(k) * w); } cg.computeVertexNormals(); add(tree, cg, i % 2 ? pine : std({ color: '#246b3e', roughness: 0.92 }), 0, 1.35 + i * 0.72, 0); }
    const balls = ['#e23b2e', '#f4c542', '#3a7bd5', '#f2f2f2'].map(c => std({ color: c, metalness: 0.55, roughness: 0.18, emissive: c, emissiveIntensity: 0.35 })); for (let i = 0; i < 60; i++) { const t = i / 60, a = i * 2.4, y = 0.85 + t * 4.2, r = 1.5 * (1 - t) + 0.12; add(tree, new THREE.SphereGeometry(0.085, 10, 8), balls[i % 4], Math.cos(a) * r, y, Math.sin(a) * r); }
    add(G, starGeo(0.36, 0.15, 0.1), starMats[1], -4.9, 6.0, 39.7).castShadow = false; const tl = new THREE.PointLight('#ffd68a', 0.9, 7); tl.position.set(-4.2, 2.6, 41); G.add(tl);
    mergeStatic(stat);
    anim.christmas = el => { swing.forEach(h => { h.rotation.z = Math.sin(el * 1.1 + h.userData.p) * 0.09; h.rotation.y = Math.sin(el * 0.5 + h.userData.p) * 0.6; }); big.rotation.y = Math.sin(el * 0.6) * 0.35; };
    return G;
  };

  // ================= EASTER =================
  groups.easter = () => {
    const G = new THREE.Group(), stat = new THREE.Group(); G.add(stat);
    const tomb = new THREE.Group(); tomb.position.set(4.7, 0, 38.9); tomb.rotation.y = -0.4; stat.add(tomb); // empty tomb, stone rolled away
    const rockG = new THREE.SphereGeometry(1, 18, 12), rp = rockG.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), k = 1 + 0.1 * Math.sin(x * 9 + y * 5) * Math.cos(z * 7 + y * 4); rp.setXYZ(i, x * k, y * k, z * k); } rockG.computeVertexNormals();
    const mound = add(tomb, rockG, graniteMat, 0, 0.7, -0.6); mound.scale.set(2.1, 1.75, 1.35); add(tomb, new THREE.CylinderGeometry(0.78, 0.78, 0.5, 26), graniteMat, 0, 0.95, 0.62).rotation.x = Math.PI / 2; const inside = glow('#ffe9b0', 1.5); const op = add(tomb, new THREE.CircleGeometry(0.62, 26), inside, 0, 0.95, 0.88); op.castShadow = false;
    const stone = add(tomb, new THREE.CylinderGeometry(0.78, 0.78, 0.28, 26), graniteMat, 1.55, 0.76, 0.95); stone.rotation.set(Math.PI / 2, 0, 0.12); const linen = std({ color: '#fffdf6', roughness: 0.85 }); const ln = add(tomb, new THREE.BoxGeometry(0.8, 0.06, 0.42), linen, -0.1, 0.38, 1.05); ln.rotation.y = 0.2; [0, 1, 2].forEach(i => { const f = add(tomb, new THREE.TorusGeometry(0.16, 0.035, 5, 12), linen, -0.35 + i * 0.25, 0.42, 1.15); f.rotation.x = 1.5; });
    const gl = new THREE.PointLight('#ffe3a0', 2.2, 9); gl.position.set(4.2, 1.4, 40.3); G.add(gl);
    // Paschal candle
    const pc = new THREE.Group(); pc.position.set(-3.0, 0.05, 10.0); stat.add(pc); add(pc, new THREE.CylinderGeometry(0.34, 0.42, 0.18, 16), goldMat, 0, 0.09, 0); add(pc, new THREE.CylinderGeometry(0.06, 0.09, 1.2, 12), goldMat, 0, 0.75, 0); add(pc, new THREE.CylinderGeometry(0.2, 0.12, 0.16, 14), goldMat, 0, 1.4, 0); add(pc, new THREE.CylinderGeometry(0.1, 0.1, 1.5, 14), linen, 0, 2.2, 0); const cx = std({ color: '#a8322c', roughness: 0.6 }); add(pc, new THREE.BoxGeometry(0.03, 0.42, 0.02), cx, 0, 2.3, 0.1); add(pc, new THREE.BoxGeometry(0.2, 0.03, 0.02), cx, 0, 2.38, 0.1);
    const flame = add(G, new THREE.SphereGeometry(0.06, 8, 8), glow('#ffd36a', 3), -3.0, 3.12, 10.0); flame.castShadow = false; flame.scale.y = 2;
    // white and gold drapes on the great stone cross and the gate posts
    const drape = (x, y, z, w, h, ry) => { const g = new THREE.PlaneGeometry(w, h, 10, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / w * 16) * 0.05 * (1 - p.getY(i) / h)); g.computeVertexNormals(); const m = std({ color: '#fffaf0', roughness: 0.8, side: THREE.DoubleSide }); add(stat, g, m, x, y, z, ry); };
    drape(-4.3, 4.75, 11.13, 0.55, 1.5, 0); [-7.2, 7.2].forEach(x => { drape(x, 2.6, 41.22, 0.9, 2.8, 0); drape(x, 2.6, 39.78, 0.9, 2.8, Math.PI); });
    // lilies along both walls (instanced)
    const n = 150, stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.018, 0.62, 5), std({ color: '#3f7d3c', roughness: 0.8 }), n), blG = new THREE.CylinderGeometry(0.15, 0.02, 0.24, 6, 1, true), bloom = new THREE.InstancedMesh(blG, std({ color: '#ffffff', roughness: 0.5, side: THREE.DoubleSide, emissive: '#fff6e0', emissiveIntensity: 0.12 }), n), leaf = new THREE.InstancedMesh(new THREE.ConeGeometry(0.075, 0.4, 5), std({ color: '#4a8a42', roughness: 0.85 }), n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, x = s * (6.0 + Math.random() * 0.32), z = 10.8 + (i / n) * 25 + Math.random() * 0.3, k = 0.8 + Math.random() * 0.5; o.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * 6, (Math.random() - 0.5) * 0.3); o.scale.setScalar(k); o.position.set(x, 0.38 * k, z); o.updateMatrix(); stem.setMatrixAt(i, o.matrix); o.position.y = 0.3 * k; o.updateMatrix(); leaf.setMatrixAt(i, o.matrix); o.rotation.z += 0.5; o.position.y = 0.74 * k; o.updateMatrix(); bloom.setMatrixAt(i, o.matrix); }
    [stem, leaf, bloom].forEach(m => { m.frustumCulled = false; m.castShadow = true; G.add(m); });
    // butterflies
    const wing = new THREE.Shape(); wing.moveTo(0, 0); wing.bezierCurveTo(0.02, 0.16, 0.2, 0.22, 0.2, 0.08); wing.bezierCurveTo(0.2, 0, 0.12, 0, 0.1, -0.02); wing.bezierCurveTo(0.17, -0.06, 0.12, -0.18, 0, -0.05); const wg = new THREE.ShapeGeometry(wing, 6), fl = [];
    ['#ffb13b', '#fff3d0', '#7fb8ff', '#ff8fa8', '#ffd45e', '#bfe28a'].forEach((c, i) => { for (let k = 0; k < 2; k++) { const b = new THREE.Group(), m = std({ color: c, roughness: 0.6, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.15 }), a = new THREE.Mesh(wg, m), d = new THREE.Mesh(wg, m); d.scale.x = -1; b.add(a, d); b.userData = { a, d, p: i * 2.1 + k * 3, x: (k ? 1 : -1) * (3 + i * 0.35), z: 13 + i * 4 }; G.add(b); fl.push(b); } });
    mergeStatic(stat);
    anim.easter = el => { inside.emissiveIntensity = 1.4 + Math.sin(el * 1.6) * 0.3; flame.scale.set(1 + Math.sin(el * 13) * 0.1, 2 + Math.sin(el * 17) * 0.25, 1); fl.forEach(b => { const u = b.userData, t = el * 0.6 + u.p; b.position.set(u.x + Math.sin(t * 1.3) * 1.6, 1.3 + Math.sin(t * 2.1) * 0.5, u.z + Math.cos(t) * 2); b.rotation.set(-0.9, t * 1.2, 0); const f = Math.sin(el * 14 + u.p) * 1.0; u.a.rotation.y = -f; u.d.rotation.y = f; }); };
    return G;
  };

  // ================= PERUNAL =================
  groups.perunal = () => {
    const G = new THREE.Group(), stat = new THREE.Group(); G.add(stat); festive(G, '#ffc27a');
    // festoon flags across the avenue
    const flag = new THREE.BufferGeometry(); flag.setAttribute('position', new THREE.Float32BufferAttribute([-0.17, 0, 0, 0.17, 0, 0, 0, -0.42, 0], 3)); flag.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); flag.computeVertexNormals();
    const cols = ['#e23b2e', '#f4c542', '#2f9e5b', '#3a7bd5', '#ffffff', '#d6489a'], lists = cols.map(() => []), o = new THREE.Object3D(); let c = 0;
    for (let z = 13; z <= 37; z += 6) for (let k = 0; k <= 30; k++) { const t = k / 30; lists[c++ % 6].push([-6.9 + t * 13.8, 6.1 - Math.sin(t * Math.PI) * 0.9, z]); }
    cols.forEach((col, i) => { const im = new THREE.InstancedMesh(flag, std({ color: col, roughness: 0.75, side: THREE.DoubleSide, emissive: col, emissiveIntensity: 0.18 }), lists[i].length); lists[i].forEach(([x, y, z], k) => { o.position.set(x, y, z); o.rotation.set((k % 5 - 2) * 0.12, 0, (k % 3 - 1) * 0.08); o.updateMatrix(); im.setMatrixAt(k, o.matrix); }); im.frustumCulled = false; G.add(im); });
    // muthukkuda: silk umbrellas with a gold fringe
    const silk = ['#c81e3a', '#1f7a4d', '#f0a81c', '#7b2d8b', '#1d5fb0'].map(q => std({ color: q, roughness: 0.38, metalness: 0.12, side: THREE.DoubleSide }));
    function umbrella(i, s = 1) { const g = new THREE.Group(); add(g, new THREE.CylinderGeometry(0.03, 0.03, 2.3, 7), goldMat, 0, 1.15, 0); add(g, new THREE.SphereGeometry(0.85, 16, 6, 0, TAU, 0, 1.05), silk[i % 5], 0, 1.72, 0); add(g, new THREE.CylinderGeometry(0.745, 0.76, 0.2, 16, 1, true), goldMat, 0, 2.06, 0); add(g, new THREE.CylinderGeometry(0.76, 0.76, 0.06, 16, 1, true), silk[(i + 2) % 5], 0, 1.95, 0); add(g, new THREE.ConeGeometry(0.07, 0.3, 8), goldMat, 0, 2.72, 0); g.scale.setScalar(s); return g; }
    [-1, 1].forEach(s => { for (let z = s < 0 ? 12 : 10, i = 0; z < 38; z += 4, i++) put(stat, umbrella(i + (s > 0 ? 2 : 0), 1), s * 6.95, 4.66, z); });
    // kodimaram: gilded flag mast with the feast flag
    const mast = new THREE.Group(); mast.position.set(4.7, 0.05, 12.5); stat.add(mast); [[0.6, 0.3], [0.45, 0.3]].forEach(([r, h], i) => add(mast, new THREE.CylinderGeometry(r, r * 1.1, h, 8), graniteMat, 0, 0.15 + i * 0.3, 0)); add(mast, new THREE.CylinderGeometry(0.08, 0.13, 11, 12), goldMat, 0, 6, 0); for (let y = 1.4; y < 11; y += 1.1) add(mast, new THREE.TorusGeometry(0.13, 0.035, 6, 14), goldMat, 0, y, 0).rotation.x = Math.PI / 2; put(mast, kCross(0.6, goldMat), 0, 11.4, 0);
    const fg = new THREE.PlaneGeometry(2.0, 1.1, 14, 4); fg.translate(1.0, 0, 0); const ft = makeCanvas(256, 140, (q, w, h) => { q.fillStyle = '#c81e3a'; q.fillRect(0, 0, w, h); q.fillStyle = '#ffd76a'; q.fillRect(w / 2 - 9, 22, 18, 96); q.fillRect(w / 2 - 36, 46, 72, 18); q.strokeStyle = '#ffd76a'; q.lineWidth = 8; q.strokeRect(5, 5, w - 10, h - 10); }); const fm = add(G, fg, std({ map: ft, roughness: 0.6, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: ft, emissiveIntensity: 0.15 }), 4.8, 10.3, 12.5);
    // festival stalls (bangles, toys and sweets) on the open ground
    [[-14.8, 27.5, 1.2], [-15.2, 34, 1.5], [15.4, 27, -1.3], [15.6, 34.5, -1.5]].forEach(([x, z, r], i) => { const g = new THREE.Group(); g.position.set(x, terrainHeight(x, z), z); g.rotation.y = r; stat.add(g); add(g, new THREE.BoxGeometry(3, 0.9, 1.1), woodMat, 0, 0.45, 0); [[-1.4, -0.5], [1.4, -0.5], [-1.4, 0.5], [1.4, 0.5]].forEach(([a, b]) => add(g, new THREE.CylinderGeometry(0.04, 0.04, 2.3, 6), woodMat, a, 1.15, b)); for (let k = 0; k < 6; k++) add(g, new THREE.BoxGeometry(0.52, 0.05, 1.7), silk[(i + (k % 2) * 2) % 5], -1.3 + k * 0.52, 2.35, 0.05).rotation.x = 0.16; for (let k = 0; k < 14; k++) add(g, new THREE.SphereGeometry(0.1 + (k % 3) * 0.03, 8, 6), silk[k % 5], -1.3 + (k % 7) * 0.43, 1.0, k < 7 ? -0.2 : 0.2); });
    mergeStatic(stat);
    // procession (pradakshinam): cross, candles, umbrellas, statue canopy and chenda drummers circling the church
    const team = [], person = (col, off, lane, gear) => { const p = buildPerson(col, 1, 'mundu'); G.add(p.root); if (gear) p.root.add(gear); team.push({ p, off, lane, gear }); return p; };
    const crossPole = new THREE.Group(); add(crossPole, new THREE.CylinderGeometry(0.03, 0.03, 2.6, 7), goldMat, 0, 1.5, 0.3); put(crossPole, kCross(0.55, goldMat), 0, 2.75, 0.3); mergeStatic(crossPole); person('#ffffff', 0, 0, crossPole);
    [0.075, 0.13].forEach((d, i) => [-0.9, 0.9].forEach((l, k) => { const cg = new THREE.Group(); add(cg, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), kTrim, 0.2, 1.15, 0.3); add(cg, new THREE.SphereGeometry(0.05, 8, 6), glow('#ffcf6a', 3), 0.2, 1.4, 0.3).castShadow = false; person(['#f3e3c2', '#c8dff0', '#f0c8c8', '#d5efd0'][i * 2 + k], d, l, cg); }));
    [0.2, 0.5].forEach((d, i) => [-1.35, 1.35].forEach((l, k) => { const u = umbrella(i * 2 + k, 0.9); u.position.set(0.25, 0.7, 0.2); mergeStatic(u); person('#ffffff', d, l, u); }));
    const rk = new THREE.Group(); G.add(rk); // rupakkoodu
    add(rk, new THREE.BoxGeometry(1.3, 0.16, 1.3), goldMat, 0, 1.45, 0); [-0.72, 0.72].forEach(x => { const b = add(rk, new THREE.CylinderGeometry(0.045, 0.045, 3.4, 8), woodMat, x, 1.36, 0); b.rotation.x = Math.PI / 2; }); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => add(rk, new THREE.CylinderGeometry(0.045, 0.05, 1.5, 8), goldMat, a * 0.55, 2.25, b * 0.55)); const cr = kRoof({ w: 1.25, d: 1.25, o: 0.22, kick: 0.1, rise: 0.75, dormers: [] }); cr.traverse(m => { if (m.isMesh) m.material = m.material === kTrim ? goldMat : silk[0]; }); cr.position.y = 3.0; rk.add(cr); put(rk, kCross(0.4, goldMat), 0, 3.82, 0);
    put(rk, figure('#6b4a32', 1.25), 0, 1.53, 0); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; add(rk, new THREE.SphereGeometry(0.09, 7, 5), silk[i % 2 ? 2 : 0], Math.cos(a) * 0.62, 1.6, Math.sin(a) * 0.62); } mergeStatic(rk); const rl = new THREE.PointLight('#ffd27a', 1.6, 9); rl.position.y = 2.6; rk.add(rl); team.push({ rk, off: 0.35, lane: 0 });
    [[0.265, -0.72], [0.265, 0.72], [0.435, -0.72], [0.435, 0.72]].forEach(([d, l]) => person('#f6efe0', d, l));
    [0.62, 0.7].forEach((d, i) => [-0.85, 0, 0.85].forEach((l, k) => { const g = new THREE.Group(); const b = add(g, new THREE.CylinderGeometry(0.2, 0.2, 0.5, 14), woodMat, 0, 0.98, 0.34); b.rotation.z = 0.25; [0.27, -0.27].forEach(y => { const h = add(g, new THREE.CylinderGeometry(0.225, 0.225, 0.02, 14), kTrim, -y * 0.25, 0.98 + y * 0.97, 0.32); h.rotation.z = 0.25; }); mergeStatic(g); person('#e8b98f', d, l, g).drum = i * 3 + k + 1; }));
    // fireworks
    const N = 150, shells = Array.from({ length: 5 }, (_, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); const m = new THREE.PointsMaterial({ size: 1.7, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, map: K.sparkTex }); const p = new THREE.Points(g, m); p.frustumCulled = false; G.add(p); return { p, g, m, t: -i * 1.1, v: new Float32Array(N * 3), c: V(0, 0, 0) }; });
    const flash = new THREE.PointLight('#ffffff', 0, 120); flash.position.set(0, 34, -26); G.add(flash); const fire = ['#ffd45e', '#ff5a4d', '#6fe0ff', '#7dff9a', '#ff8fe0', '#ffffff'];
    function launch(s) { s.t = 0; s.m.opacity = 0.001; s.c.set((Math.random() - 0.5) * 54, 25 + Math.random() * 13, -30 - Math.random() * 22); s.m.color.set(fire[Math.floor(Math.random() * 6)]).multiplyScalar(2.6); /* brighter than white, so ACES makes it glow */ const sp = 6.5 + Math.random() * 4; for (let i = 0; i < N; i++) { const u = Math.random() * 2 - 1, a = Math.random() * TAU, q = Math.sqrt(1 - u * u), k = sp * (0.82 + Math.random() * 0.25); s.v[i * 3] = Math.cos(a) * q * k; s.v[i * 3 + 1] = u * k; s.v[i * 3 + 2] = Math.sin(a) * q * k; } flash.color.copy(s.m.color).multiplyScalar(0.4); flash.intensity = 1.6; boom(); }
    let base = 0;
    anim.perunal = (el, dt) => {
      base += dt * 0.055; const R = 17.1;
      team.forEach(m => { const a = base - m.off * 1.15, r = R + m.lane, x = Math.cos(a) * r, z = -1.5 + Math.sin(a) * r, y = terrainHeight(x, z), ry = -a; const root = m.rk || m.p.root; root.position.set(x, y + (m.rk ? Math.abs(Math.sin(el * 3.4)) * 0.03 : 0), z); root.rotation.y = ry; if (m.p) { const w = Math.sin(el * 3.4 + m.off * 20) * 0.17; m.p.lLeg.rotation.x = w; m.p.rLeg.rotation.x = -w; if (m.p.drum) { m.p.lArm.rotation.x = -1.05 + Math.sin(el * 15 + m.p.drum) * 0.3; m.p.rArm.rotation.x = -1.05 + Math.sin(el * 15 + m.p.drum + 2) * 0.3; } else { m.p.rArm.rotation.x = -1.15; m.p.lArm.rotation.x = -w * 0.5; } } });
      const p = fg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 3 - el * 4) * 0.13 * x); } p.needsUpdate = true;
      flash.intensity *= Math.pow(0.02, dt);
      shells.forEach(s => { s.t += dt; if (s.t > 0 && s.m.opacity === 0 && s.t < 0.2) launch(s); if (s.t > 3.1) { s.m.opacity = 0; s.t = -0.4 - Math.random() * (reduceMotion ? 9 : 2.4); return; } if (s.t <= 0) return; const e = 1 - Math.exp(-s.t * 1.5), q = s.g.attributes.position.array; for (let i = 0; i < N * 3; i += 3) { q[i] = s.c.x + s.v[i] * e; q[i + 1] = s.c.y + s.v[i + 1] * e - s.t * s.t * 0.75; q[i + 2] = s.c.z + s.v[i + 2] * e; } s.g.attributes.position.needsUpdate = true; s.m.opacity = Math.max(0.001, 1 - s.t / 3.1); });
    };
    return G;
  };

  // ---------- sounds ----------
  function ctxOut() { if (!audio || !audio.enabled) return null; const c = audio.ensureContext(); return c && audio.master ? c : null; }
  function tone(c, t, f, len, vol, type = 'sine') { [1, 2.01, 3.02].forEach((h, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f * h; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol / (i * 2.5 + 1), t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len / (i * 0.6 + 1)); o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + len + 0.05); }); }
  function hit(c, t, f, len, vol, bright) { const n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = bright; q.Q.value = 1.1; g.gain.value = vol; s.connect(q); q.connect(g); g.connect(audio.master); s.start(t); if (f) { const o = c.createOscillator(), og = c.createGain(); o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); og.gain.setValueAtTime(vol * 0.8, t); og.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(og); og.connect(audio.master); o.start(t); o.stop(t + len); } }
  function boom() { const c = ctxOut(); if (!c || document.hidden) return; hit(c, c.currentTime + 0.12, 46, 0.7, 0.16, 240); for (let i = 0; i < 7; i++) hit(c, c.currentTime + 0.4 + Math.random() * 0.7, 0, 0.04, 0.05, 3200); }
  const TUNES = {
    christmas(c, t) { // opening phrase of "Silent Night" (F. X. Gruber, 1818, public domain) on soft bells
      [[392, 0, 1.5], [440, 1.5, 0.5], [392, 2, 1], [329.6, 3, 3], [392, 6, 1.5], [440, 7.5, 0.5], [392, 8, 1], [329.6, 9, 3]].forEach(([f, b, l]) => tone(c, t + b * 0.42, f * 2, l * 0.42 + 0.9, 0.1)); },
    easter(c, t) { [523.3, 659.3, 784, 1046.5, 784, 1046.5, 1318.5].forEach((f, i) => tone(c, t + i * 0.26, f, 1.7, 0.09)); [196, 261.6].forEach((f, i) => tone(c, t + 1.9 + i * 0.5, f, 3, 0.12)); },
    perunal(c, t) { for (let bar = 0; bar < 5; bar++) { const s = 0.62 - bar * 0.06; const T = t; for (let i = 0; i < 8; i++) { hit(c, T + i * s / 2, i % 4 === 0 ? 95 : 0, 0.12, i % 4 === 0 ? 0.3 : 0.17, i % 4 === 0 ? 420 : 1500); if (i % 2) hit(c, T + i * s / 2 + s / 4, 0, 0.07, 0.11, 2100); } tone(c, T, 1480, 0.9, 0.025, 'triangle'); t += s * 4; } }
  };

  return {
    get active() { return active; },
    setModel(m) { model = m; buildStrings(active); this.placeStar(); },
    placeStar() { const g = groups.christmas && groups.christmas.obj; if (g && model) g.userData.big.position.set(model.star[0], model.star[1], model.star[2] - 4); },
    set(id, withTune) {
      active = id; Object.keys(groups).forEach(k => { if (groups[k].obj) groups[k].obj.visible = false; });
      if (groups[id]) { if (!groups[id].obj) { groups[id].obj = groups[id](); scene.add(groups[id].obj); } groups[id].obj.visible = true; }
      banner.visible = id !== 'normal'; paintBanner(); buildStrings(id); this.placeStar();
      const c = withTune && TUNES[id] && ctxOut(); if (c) TUNES[id](c, c.currentTime + 0.15);
    },
    setLang(l) { lang = l; paintBanner(); },
    update(el, dt) {
      if (anim[active]) anim[active](el, dt);
      bulbMats.forEach((m, i) => { m.emissiveIntensity = active === 'easter' ? 1.3 : reduceMotion ? 1.6 : 1.1 + Math.sin(el * 2.4 + i * 1.7) * 0.9; });
    }
  };
};
