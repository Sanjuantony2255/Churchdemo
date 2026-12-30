/* Surroundings for each district: Kottayam hills (built in world.js), Trivandrum beach, Kochi city. */
window.buildEnvironments = function (K) {
  'use strict';
  const { THREE, scene, terrainHeight, makeCanvas, pbrMaps, mergeStatic, glassMaterials } = K;
  const std = p => new THREE.MeshStandardMaterial(p);
  const add = (p, geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; p.add(m); return m; };
  const noise = (w, h, base, amp, n, size) => makeCanvas(w, h, c => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const v = Math.random(); c.fillStyle = `rgba(${v > 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * amp})`; c.fillRect(Math.random() * w, Math.random() * h, size, size); } });
  const made = {}, tickers = {};

  const sandTex = noise(256, 256, '#efe6d2', 0.13, 9000, 2); sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping; sandTex.repeat.set(40, 40);
  const sandMat = std(Object.assign({ vertexColors: true, map: sandTex, roughness: 1 }, pbrMaps(sandTex, 1.6, 0.93, 0.08)));

  function coast() {
    const g = new THREE.Group(); scene.add(g);
    // Sea: two scrolling wave normal maps would need a custom shader; one scrolling map + a gentle swell reads well
    const wave = makeCanvas(256, 256, (c, w, h) => {
      const im = c.createImageData(w, h); const q = Math.PI * 2 / w;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = 128 + 38 * Math.sin((x * 3 + y * 2) * q + Math.sin(y * 4 * q)) + 28 * Math.sin((y * 5 - x * 2) * q) + 18 * Math.sin((x * 9 + y * 7) * q); const i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
      c.putImageData(im, 0, 0);
    });
    wave.wrapS = wave.wrapT = THREE.RepeatWrapping; wave.repeat.set(26, 26);
    const n = pbrMaps(wave, 1.1, 0.12, 0.05).normalMap;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), std({ color: '#1f7f98', roughness: 0.14, metalness: 0.12, normalMap: n, normalScale: new THREE.Vector2(0.7, 0.7) }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -0.82; sea.receiveShadow = true; g.add(sea);
    // surf lines along both shores
    const foamTex = makeCanvas(256, 32, (c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 700; i++) { const x = Math.random() * w, y = h / 2 + (Math.random() - 0.5) * h * 0.8 * Math.abs(Math.sin(x * 0.06)); c.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.6})`; c.beginPath(); c.arc(x, y, 1 + Math.random() * 2.4, 0, 7); c.fill(); } });
    foamTex.wrapS = THREE.RepeatWrapping; foamTex.repeat.set(9, 1);
    const foams = [0, 1, 2].flatMap(i => [[0, -44.2 - i * 2.2, 0], [45.2 + i * 2.2, 0, Math.PI / 2]].map(([x, z, r]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(170, 1.7), std({ map: foamTex, transparent: true, opacity: 0.7, depthWrite: false, roughness: 0.9 })); m.rotation.set(-Math.PI / 2, 0, r); m.position.set(x, -0.74, z); m.userData = { x, z, r, i }; g.add(m); return m;
    }));
    // country fishing boats (vallam) pulled up on the sand
    const boats = new THREE.Group(); g.add(boats);
    [['#1f6fae', -18, -39.8, 0.5], ['#c23b2e', -5, -40.4, -0.25], ['#e0a326', 9, -40.2, 0.2], ['#2b8a57', 26, -39.9, -0.5], ['#c23b2e', 40.8, -20, 1.9], ['#1f6fae', 41.2, -2, 1.4], ['#2b8a57', 40.9, 17, 1.75]].forEach(([col, x, z, ry], i) => {
      const b = new THREE.Group(), y = terrainHeight(x, z); b.position.set(x, y + 0.35, z); b.rotation.set(0.05, ry, i % 2 ? 0.1 : -0.1); boats.add(b);
      const hull = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), p = hull.attributes.position; // boat-shaped half shell
      for (let k = 0; k < p.count; k++) { const X = p.getX(k), Z = p.getZ(k); p.setXYZ(k, X * 3.3, p.getY(k) * 0.75 + Math.pow(Math.abs(X), 3) * 0.7, Z * 0.78 * (1 - X * X * 0.35)); } hull.computeVertexNormals();
      const outer = std({ color: col, roughness: 0.6, side: THREE.DoubleSide }); add(b, hull, outer, 0, 0, 0);
      [-1.4, 0, 1.4].forEach(X => add(b, new THREE.BoxGeometry(0.28, 0.06, 1.35), std({ color: '#b98d5a', roughness: 0.85 }), X, -0.08, 0));
    });
    mergeStatic(boats);
    tickers.coast = el => { n.offset.set(el * 0.012, el * 0.02); sea.position.y = -0.82 + Math.sin(el * 0.7) * 0.04; foams.forEach(m => { const u = m.userData, s = Math.sin(el * 0.55 + u.i * 1.9) * 1.1; if (u.r) m.position.x = u.x + s; else m.position.z = u.z - s; m.material.opacity = 0.4 + 0.35 * Math.sin(el * 0.55 + u.i * 1.9 + 1); }); };
    return g;
  }

  function city() {
    const g = new THREE.Group(); scene.add(g);
    // three facades, each an instanced set of blocks
    const facade = (wall, glass, lit, cols, rows) => {
      const paint = night => (c, w, h) => { c.fillStyle = night ? '#000' : wall; c.fillRect(0, 0, w, h); for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const cw = w / cols, ch = h / rows; const on = K.rand(x * 31 + y * 17 + cols) > 0.52; c.fillStyle = night ? (on ? lit : '#000') : glass; c.fillRect(x * cw + cw * 0.18, y * ch + ch * 0.22, cw * 0.64, ch * 0.5); if (!night) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x * cw, y * ch + ch * 0.86, cw, ch * 0.1); } } };
      const map = makeCanvas(128, 256, paint(false)), em = makeCanvas(128, 256, paint(true));
      const m = std(Object.assign({ map, roughness: 1, emissive: '#ffffff', emissiveMap: em, emissiveIntensity: 0.05 }, pbrMaps(map, 1.2, 0.6, 0.3))); m.userData.nightOnly = true; glassMaterials.push(m); return m;
    };
    const mats = [facade('#e4ddcf', '#5f7d93', '#ffd48a', 6, 14), facade('#c9d4da', '#3f6580', '#ffe7b8', 5, 18), facade('#d9b99b', '#6b7f86', '#ffcf80', 7, 11)];
    const spots = [[], [], []];
    for (let i = 0; i < 120; i++) {
      const a = K.rand(i * 7.3) * Math.PI * 2, r = 54 + K.rand(i * 3.1) * 40, x = Math.cos(a) * r, z = Math.sin(a) * r; if ((z > -56 && z < -43) || (z > 0 && Math.abs(x) < 26 && r < 76)) continue; // keep the metro line and the view from the gate clear
      const w = 5 + K.rand(i * 1.7) * 6, h = 7 + Math.pow(K.rand(i * 5.9), 2) * 30 * (r / 80); spots[i % 3].push([x, z, w, h, 5 + K.rand(i * 2.3) * 5, Math.round(a * 4) * 0.02]);
    }
    const base = new THREE.BoxGeometry(1, 1, 1); base.translate(0, 0.5, 0);
    spots.forEach((list, k) => { const im = new THREE.InstancedMesh(base, mats[k], list.length), o = new THREE.Object3D(); list.forEach(([x, z, w, h, d, ry], i) => { o.position.set(x, terrainHeight(x, z) - 0.5, z); o.rotation.y = ry; o.scale.set(w, h, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.frustumCulled = false; im.receiveShadow = true; g.add(im); });
    // metro viaduct with a passing train (behind the church)
    const v = new THREE.Group(); g.add(v); const conc = std({ color: '#b9b7b1', roughness: 0.85 });
    for (let x = -88; x <= 88; x += 11) { add(v, new THREE.CylinderGeometry(0.75, 0.85, 7.4, 14), conc, x, 3.2, -49.5); add(v, new THREE.BoxGeometry(1.4, 0.9, 5.2), conc, x, 7.0, -49.5); }
    add(v, new THREE.BoxGeometry(180, 0.7, 5.6), conc, 0, 7.7, -49.5); [-2.7, 2.7].forEach(z => add(v, new THREE.BoxGeometry(180, 0.9, 0.18), conc, 0, 8.4, -49.5 + z));
    // two-lane road under it
    const road = noise(128, 128, '#4a4b4e', 0.12, 3000, 2); road.wrapS = road.wrapT = THREE.RepeatWrapping; road.repeat.set(40, 3); const rm = add(v, new THREE.BoxGeometry(180, 0.08, 9), std({ map: road, roughness: 0.92 }), 0, 0.12, -44.4); rm.castShadow = false;
    for (let x = -86; x < 88; x += 5) add(v, new THREE.BoxGeometry(2.2, 0.02, 0.16), std({ color: '#f1efe6', roughness: 0.8 }), x, 0.17, -44.4);
    mergeStatic(v);
    const train = new THREE.Group(); g.add(train); const teal = std({ color: '#12a3a0', roughness: 0.35, metalness: 0.3 }), silver = std({ color: '#d5dadd', roughness: 0.3, metalness: 0.55 }), win = std({ color: '#1c2a33', roughness: 0.1, metalness: 0.4, emissive: '#ffe2a0', emissiveIntensity: 0.05 }); win.userData.nightOnly = true; glassMaterials.push(win);
    [-9.2, 0, 9.2].forEach(x => { add(train, new THREE.BoxGeometry(8.9, 1.5, 2.3), silver, x, 9.4, 0); add(train, new THREE.BoxGeometry(8.92, 0.35, 2.32), teal, x, 8.85, 0); add(train, new THREE.BoxGeometry(8.0, 0.65, 2.34), win, x, 9.65, 0); add(train, new THREE.BoxGeometry(8.6, 0.2, 2.0), teal, x, 10.22, 0); });
    mergeStatic(train); train.position.z = -48.4;
    // a few cars and auto-rickshaws on the road
    const cars = [['#c0392b', 0], ['#ecf0f1', 1], ['#2c3e50', 2], ['#f1c40f', 3], ['#16a085', 4], ['#7f8c8d', 5]].map(([c, i]) => {
      const cg = new THREE.Group(), auto = c === '#f1c40f', m = std({ color: c, roughness: 0.35, metalness: 0.3 }), dk = std({ color: '#20262b', roughness: 0.3 }); g.add(cg);
      add(cg, new THREE.BoxGeometry(auto ? 1.9 : 3.4, 0.6, auto ? 1.1 : 1.5), m, 0, 0.55, 0); add(cg, new THREE.BoxGeometry(auto ? 1.6 : 1.9, 0.6, auto ? 1.05 : 1.36), auto ? dk : win, -0.1, 1.1, 0);
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([a, b]) => { const t = add(cg, new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12), dk, a * (auto ? 0.6 : 1.1), 0.3, b * (auto ? 0.5 : 0.7)); t.rotation.x = Math.PI / 2; });
      mergeStatic(cg); const dir = i % 2 ? 1 : -1; cg.rotation.y = dir > 0 ? 0 : Math.PI; cg.userData = { dir, off: i * 29, sp: 6 + i * 0.9 }; cg.position.set(0, 0.12, -44.4 + dir * 2.1); return cg;
    });
    tickers.city = el => { train.position.x = ((el * 13) % 260) - 130; cars.forEach(c => { const u = c.userData; c.position.x = u.dir * (((el * u.sp + u.off) % 176) - 88); }); };
    return g;
  }

  const build = { coast, city };
  return {
    sandMat,
    show(env) { Object.keys(made).forEach(k => { made[k].visible = false; }); if (build[env]) { if (!made[env]) made[env] = build[env](); made[env].visible = true; } this.active = env; },
    update(el) { if (tickers[this.active]) tickers[this.active](el); }
  };
};
