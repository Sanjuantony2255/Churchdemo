/* District → church list, and the 3D exterior of each church.
 * The models are artistic impressions based on public photos, not measured surveys.
 * To add a church: add an entry to CHURCHES and a builder with the same id in buildChurchModels().
 * Model space: the nave is x ±6, z ±9.9, 8.6 m high; +z is the entrance; the door is 3.2 m wide at x = 0.
 */
window.DISTRICTS = [
  { id: 'kottayam', en: 'Kottayam', ml: 'കോട്ടയം' },
  { id: 'trivandrum', en: 'Trivandrum', ml: 'തിരുവനന്തപുരം' },
  { id: 'ernakulam', en: 'Ernakulam', ml: 'എറണാകുളം' }
];

window.CHURCHES = [
  { id: 'parel', district: 'kottayam', env: 'hills', short: 'Parel', shortMl: 'പാറേൽ',
    en: 'Marth Mariam Immaculate Conception Shrine Basilica', ml: 'മർത്ത് മറിയം അമലോത്ഭവ തീർത്ഥാടന ബസിലിക്ക', placeEn: 'Parel, Changanassery', placeMl: 'പാറേൽ, ചങ്ങനാശ്ശേരി',
    aboutEn: 'Parel Palli: tiered terracotta roofs, square towers and a wide porch in the Kerala style.', aboutMl: 'പാറേൽ പള്ളി: തട്ടുതട്ടായ ഓടുമേഞ്ഞ മേൽക്കൂര, ചതുര ഗോപുരങ്ങൾ, വിശാലമായ പൂമുഖം.' },
  { id: 'kurumpanadam', district: 'kottayam', env: 'hills', short: 'Kurumpanadom', shortMl: 'കുറുമ്പനാടം',
    en: 'St. Antony’s Forane Church', ml: 'സെന്റ് ആന്റണീസ് ഫൊറോന പള്ളി', placeEn: 'Kurumpanadom, Changanassery', placeMl: 'കുറുമ്പനാടം, ചങ്ങനാശ്ശേരി',
    aboutEn: 'A hillock church near Changanassery, shown here with a single bell tower over the entrance.', aboutMl: 'ചങ്ങനാശ്ശേരിക്കടുത്ത് കുന്നിൻമുകളിലെ പള്ളി; പ്രവേശനകവാടത്തിനു മുകളിൽ മണിമാളിക.' },
  { id: 'vettucaud', district: 'trivandrum', env: 'coast', short: 'Vettucaud', shortMl: 'വെട്ടുകാട്',
    en: 'Madre de Deus Church', ml: 'മാദ്രെ ദെ ദേവൂസ് പള്ളി', placeEn: 'Vettucaud, by the sea', placeMl: 'വെട്ടുകാട്, കടൽത്തീരം',
    aboutEn: 'Vettucaud Church faces the Arabian Sea: three red-domed towers, Christ the King on top and a golden dome.', aboutMl: 'അറബിക്കടലിനഭിമുഖമായ വെട്ടുകാട് പള്ളി: മൂന്ന് ചുവന്ന താഴികക്കുടങ്ങൾ, ക്രിസ്തുരാജ രൂപം, സ്വർണ താഴികക്കുടം.' },
  { id: 'puthenthope', district: 'trivandrum', env: 'coast', short: 'Puthenthope', shortMl: 'പുത്തൻതോപ്പ്',
    en: 'St. Ignatius of Loyola Church', ml: 'സെന്റ് ഇഗ്നേഷ്യസ് ലൊയോള പള്ളി', placeEn: 'Puthenthope coastal village', placeMl: 'പുത്തൻതോപ്പ് തീരദേശഗ്രാമം',
    aboutEn: 'Red and white Gothic towers with a golden Christ, modelled on St. Joseph’s Cathedral, Palayam.', aboutMl: 'ചുവപ്പും വെള്ളയും നിറമുള്ള ഗോഥിക് ഗോപുരങ്ങളും സ്വർണ ക്രിസ്തുരൂപവും; പാളയം കത്തീഡ്രലിന്റെ മാതൃക.' },
  { id: 'edappally', district: 'ernakulam', env: 'city', short: 'Edappally', shortMl: 'ഇടപ്പള്ളി',
    en: 'St. George’s Forane Church', ml: 'സെന്റ് ജോർജ് ഫൊറോന പള്ളി', placeEn: 'Edappally, Kochi', placeMl: 'ഇടപ്പള്ളി, കൊച്ചി',
    aboutEn: 'An octagonal church with white carved arcades, a two-tier red roof and two angel-topped bell towers.', aboutMl: 'എട്ടുകോണാകൃതിയിലുള്ള പള്ളി: കൊത്തുപണിയുള്ള വെള്ള കമാനങ്ങൾ, രണ്ടുതട്ട് ചുവന്ന മേൽക്കൂര, രണ്ട് മണിമാളികകൾ.' }
];

window.buildChurchModels = function (K) {
  'use strict';
  const { THREE, kRoof, kBand, kCross, kTower, kDormer, sideArcade, lanternWalls, makeWinSet, archShape, makeCanvas, pbrMaps, tint } = K;
  const { tileMat, roofMat, goldMat, woodMat, stoneMat, kTrim, kCream, kBlue, kGlass, roseMat } = K.mats;
  const TAU = Math.PI * 2;

  // ---------- extra materials ----------
  const white = tint('#fbf8f2'), grey = tint('#8f949b'), red = tint('#b23a30'), cream = tint('#efe0bd');
  const std = p => new THREE.MeshStandardMaterial(p);
  const texMat = (tex, rx, ry, s, r, v, extra = {}) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(rx, ry); tex.anisotropy = 4;
    return std(Object.assign({ map: tex, roughness: 1 }, pbrMaps(tex, s, r, v), extra));
  };
  const domeRed = texMat(makeCanvas(128, 128, (c, w, h) => {
    c.fillStyle = '#a63d2c'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = Math.random() * 26 - 13; c.fillStyle = `rgb(${182 + v}, ${72 + v * 0.6}, ${50 + v * 0.5})`; c.fillRect(x * 16 + (y % 2) * 8 + 1, y * 16 + 1, 14, 13); }
  }), 7, 3, 3, 0.55, 0.2);
  const sheetRed = texMat(makeCanvas(256, 64, (c, w, h) => {
    c.fillStyle = '#a8322c'; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { c.fillStyle = '#7d211d'; c.fillRect(x, 0, 3, h); c.fillStyle = '#c24a42'; c.fillRect(x + 3, 0, 2, h); }
  }), 1.4, 1, 2.5, 0.5, 0.15);
  const quatre = texMat(makeCanvas(128, 64, (c, w, h) => { // white rings with a dark quatrefoil (Puthenthope bands)
    c.fillStyle = '#b23a30'; c.fillRect(0, 0, w, h); c.fillStyle = '#fbf8f2'; c.fillRect(0, 0, w, 7); c.fillRect(0, h - 7, w, 7);
    [32, 96].forEach(x => { c.fillStyle = '#fbf8f2'; c.beginPath(); c.arc(x, 32, 20, 0, 7); c.fill(); c.fillStyle = '#5b1d18'; [[-6, 0], [6, 0], [0, -6], [0, 6]].forEach(([a, b]) => { c.beginPath(); c.arc(x + a, 32 + b, 6.4, 0, 7); c.fill(); }); });
  }), 1, 1, 2.6, 0.75, 0.1);
  const quatre8 = quatre.clone(); ['map', 'normalMap', 'roughnessMap'].forEach(k => { quatre8[k] = quatre[k].clone(); quatre8[k].repeat.set(8, 1); quatre8[k].needsUpdate = true; });
  const louvre = texMat(makeCanvas(64, 128, (c, w, h) => {
    c.fillStyle = '#4b4f52'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { c.fillStyle = '#f6f3ea'; c.fillRect(0, y, w, 10); }
    c.fillStyle = '#fbf8f2'; c.fillRect(29, 0, 6, h);
  }), 1.1, 1.1, 3, 0.7, 0.1, { emissive: '#ffb862', emissiveIntensity: 0.05 });
  const darkGlass = std({ color: '#26323e', roughness: 0.12, metalness: 0.35, emissive: '#ffb45a', emissiveIntensity: 0.05 });
  louvre.userData.nightOnly = darkGlass.userData.nightOnly = true; K.glassMaterials.push(louvre, darkGlass); // lit from inside after dark
  const maroon = texMat(makeCanvas(128, 128, (c, w, h) => { // polished maroon granite
    c.fillStyle = '#6d2a2c'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { const v = Math.random(); c.fillStyle = v > 0.7 ? 'rgba(190,140,135,.4)' : 'rgba(40,12,14,.4)'; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }), 1, 2, 0.3, 0.2, 0.1);
  const carve = texMat(makeCanvas(256, 256, (c, w, h) => { // carved white plaster scrollwork
    c.fillStyle = '#e9e6df'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffffff'; c.lineWidth = 7;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * 64 + 32, Y = y * 64 + 32; c.beginPath(); c.arc(X, Y, 20, 0, 5.2); c.stroke(); c.beginPath(); c.arc(X, Y, 8, 1, 6.6); c.stroke(); c.beginPath(); c.moveTo(X - 32, Y); c.quadraticCurveTo(X, Y - 26, X + 32, Y); c.stroke(); }
  }), 0.32, 0.32, 2.4, 0.7, 0.1);
  const railMat = (() => { // see-through balustrade
    const t = makeCanvas(128, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#fbf8f2'; c.fillRect(0, 0, w, 12); c.fillRect(0, h - 10, w, 10); for (let x = 4; x < w; x += 16) { c.fillRect(x, 10, 7, h - 18); c.beginPath(); c.arc(x + 3.5, h * 0.62, 5.5, 0, 7); c.fill(); } });
    t.wrapS = THREE.RepeatWrapping; return std({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 });
  })();
  const archRing = (() => { // open arches wrapped round a round tower
    const t = makeCanvas(128, 128, (c, w, h) => { c.fillStyle = '#fbf8f2'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(24, h - 8); c.lineTo(24, 62); c.quadraticCurveTo(26, 30, 64, 14); c.quadraticCurveTo(102, 30, 104, 62); c.lineTo(104, h - 8); c.fill(); });
    t.wrapS = THREE.RepeatWrapping; t.repeat.set(8, 1); return std({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 });
  })();
  const clereTex = makeCanvas(128, 128, (c, w, h) => { c.fillStyle = '#f6f3ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#5d6b78'; c.beginPath(); c.moveTo(22, h); c.lineTo(22, 60); c.quadraticCurveTo(26, 26, 64, 14); c.quadraticCurveTo(102, 26, 106, 60); c.lineTo(106, h); c.fill(); });
  const clere = texMat(clereTex, 32, 1, 2, 0.6, 0.1);

  // ---------- helpers ----------
  const add = (p, geo, mat, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; p.add(m); return m; };
  const box = (p, w, h, d, mat, x, y, z) => add(p, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const cyl = (p, rt, rb, h, seg, mat, x, y, z) => add(p, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
  const oct = (p, rt, rb, h, mat, x, y, z, open = false) => add(p, new THREE.CylinderGeometry(rt * 1.0824, rb * 1.0824, h, 8, 1, open, Math.PI / 8), mat, x, y, z); // radii are apothems
  const extr = (p, shape, depth, mat, x, y, z, ry = 0) => add(p, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 }), mat, x, y, z, ry);
  const cornice = (p, w, d, y, mat = white, x = 0, z = 0, h = 0.3) => { box(p, w + 0.5, h, d + 0.5, mat, x, y, z); box(p, w + 0.26, h * 0.6, d + 0.26, mat, x, y - h * 0.75, z); };
  function dome(p, r, x, y, z, mat, rib, ribs = 8, tall = 1) {
    const d = add(p, new THREE.SphereGeometry(r, 28, 14, 0, TAU, 0, Math.PI / 2), mat, x, y, z); d.scale.y = tall;
    if (rib) for (let i = 0; i < ribs; i++) { const t = add(p, new THREE.TorusGeometry(r, r * 0.022, 5, 18, Math.PI), rib, x, y, z, i * Math.PI / ribs); t.scale.y = tall; }
    cyl(p, r * 1.06, r * 1.08, r * 0.12, 28, rib || mat, x, y, z);
  }
  function pinnacle(p, x, y, z, s = 1, body = white, tip = domeRed, seg = 4) {
    box(p, 0.62 * s, 1.5 * s, 0.62 * s, body, x, y + 0.75 * s, z); box(p, 0.8 * s, 0.14 * s, 0.8 * s, white, x, y + 1.5 * s, z);
    add(p, new THREE.ConeGeometry(0.52 * s, 1.9 * s, seg), tip, x, y + 2.5 * s, z, Math.PI / 4); add(p, new THREE.SphereGeometry(0.1 * s, 8, 6), white, x, y + 3.5 * s, z);
  }
  const limb = (g, mat, a, b, r0, r1) => { // tapered cylinder between two points
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    const m = add(g, new THREE.CylinderGeometry(r1, r0, d.length(), 9), mat); m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
  };
  function robed(mat, s, arms) { // robed statue, 2.1 m tall at s = 1
    const g = new THREE.Group();
    const prof = [[0.46, 0], [0.43, 0.12], [0.33, 0.75], [0.27, 1.2], [0.31, 1.48], [0.22, 1.66], [0.09, 1.74]].map(([x, y]) => new THREE.Vector2(x, y));
    const robe = add(g, new THREE.LatheGeometry(prof, 14), mat); robe.scale.z = 0.78;
    add(g, new THREE.SphereGeometry(0.16, 14, 12), mat, 0, 1.92, 0.02); const hair = add(g, new THREE.SphereGeometry(0.185, 12, 10), mat, 0, 1.92, -0.05); hair.scale.y = 1.25;
    arms.forEach(([el, hand], i) => { const sx = i ? 0.25 : -0.25; limb(g, mat, [sx, 1.5, 0], el, 0.13, 0.15); limb(g, mat, el, hand, 0.13, 0.06); add(g, new THREE.SphereGeometry(0.07, 8, 6), mat, ...hand); });
    g.scale.setScalar(s); return g;
  }
  const UP = [[[-0.62, 1.72, 0.05], [-0.86, 2.2, 0.08]], [[0.62, 1.72, 0.05], [0.86, 2.2, 0.08]]];
  const BLESS = [[[-0.5, 1.25, 0.12], [-0.72, 1.55, 0.34]], [[0.42, 1.2, 0.1], [0.24, 1.32, 0.36]]];
  const HOLD = [[[-0.4, 1.18, 0.1], [-0.1, 1.3, 0.3]], [[0.4, 1.18, 0.1], [0.12, 1.32, 0.3]]];
  function angel(s) {
    const g = robed(goldMat, s, [[[-0.42, 1.2, 0.1], [-0.2, 1.35, 0.34]], [[0.5, 1.75, 0.06], [0.5, 2.3, 0.12]]]);
    const w = new THREE.Shape(); w.moveTo(0, 0); w.quadraticCurveTo(0.5, 0.75, 1.25, 0.95); w.quadraticCurveTo(1.15, 0.35, 0.85, 0.05); w.quadraticCurveTo(0.6, -0.45, 0.1, -0.55); w.closePath();
    [-1, 1].forEach(sd => { const m = extr(g, w, 0.05, goldMat, sd * 0.1, 1.35, -0.2, sd > 0 ? 0.3 : Math.PI - 0.3); if (sd < 0) m.position.z = -0.24; });
    limb(g, goldMat, [0.5, 2.25, 0.12], [0.5, 2.7, 0.12], 0.03, 0.05); return g;
  }
  const put = (p, o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; p.add(o); return o; };
  function gableRoof(g, wall) { // pitched tile roof with solid gable ends (matches the roof trusses inside)
    const ang = Math.atan2(5.35, 6.9), len = Math.hypot(6.9, 5.35);
    [-1, 1].forEach(sd => { const r = box(g, len, 0.32, 20.2, roofMat, sd * 3.4, 11.12, 0); r.rotation.z = -sd * ang; });
    const s = new THREE.Shape(); s.moveTo(-6.1, 0); s.lineTo(6.1, 0); s.lineTo(0, 4.9); s.closePath();
    extr(g, s, 0.4, wall, 0, 8.5, 9.48); extr(g, s, 0.4, wall, 0, 8.5, -9.88); box(g, 0.4, 0.3, 20.4, white, 0, 13.92, 0);
  }
  const clad = (g, mat, h = 8.2) => [-1, 1].forEach(sd => box(g, 0.08, h, 19.8, mat, sd * 6.03, 0.5 + h / 2, 0)); // coloured skin over the shared nave walls
  const frontDoorArch = (w, h, hw, top, peak) => { // wall outline with a pointed doorway cut from the bottom edge
    const s = new THREE.Shape(); s.moveTo(-hw, 0); s.lineTo(-w / 2, 0); s.lineTo(-w / 2, h); s.quadraticCurveTo(-w / 2, h + w * 0.5, 0, h + w * 0.8); s.quadraticCurveTo(w / 2, h + w * 0.5, w / 2, h); s.lineTo(w / 2, 0); s.lineTo(hw, 0);
    s.lineTo(hw, top); if (peak) s.lineTo(0, peak); s.lineTo(-hw, top); s.closePath(); return s;
  };

  // ---------- 1. St Antony's, Kurumpanadom ----------
  function kurumpanadam() {
    const g = new THREE.Group(), win = makeWinSet();
    const roof = kRoof({ w: 12, d: 19.8, o: 0.95, rise: 4.6, inside: true, dormers: [{ face: 'b', f: 0.22, w: 3.2, h: 1.7 }, ...['l', 'r'].flatMap(face => [-4.6, 0, 4.6].map(off => ({ face, f: 0.24, w: 2, h: 1.05, off })))] });
    roof.position.y = 8.2; g.add(roof); kBand(g, 11.98, 19.8, 8.35, 0.4); clad(g, white, 7.6);
    [-1, 1].forEach(sd => { win.face(0, 0, 6.08, sd * Math.PI / 2, 1.25, [-7.4, -4.5, -1.5, 1.5, 4.5], 0.86); win.face(0, 0, 6.08, sd * Math.PI / 2, 6.3, [-7.4, -4.5, -1.5, 1.5, 4.5, 7.4], 0.7); });
    sideArcade(g);
    // entrance tower on four piers: you walk in underneath it
    const T = new THREE.Group(); T.position.z = 12.0; g.add(T);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { box(T, 0.85, 5.6, 0.85, white, a * 1.95, 2.8, b * 1.75); box(T, 1.05, 0.7, 1.05, stoneMat, a * 1.95, 0.35, b * 1.75); });
    extr(T, frontDoorArch(3.0, 2.7, 2.35, 5.8), 0.35, white, 0, 0, 1.85); [-1, 1].forEach(sd => extr(T, frontDoorArch(2.6, 2.7, 2.1, 5.8), 0.3, white, sd > 0 ? 2.1 : -2.4, 0, 0, Math.PI / 2));
    box(T, 4.7, 9.0, 4.3, white, 0, 10.1, 0); [5.7, 9.6, 14.5].forEach(y => cornice(T, 4.7, 4.3, y));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(T, 0.42, 9, 0.42, kTrim, a * 2.3, 10.1, b * 2.1));
    // niche with St Antony
    extr(T, archShape(1.9, 2.0), 0.14, kTrim, 0, 6.2, 2.12); extr(T, archShape(1.5, 1.9), 0.06, kBlue, 0, 6.3, 2.24);
    const habit = std({ color: '#6b4a32', roughness: 0.85 }); put(T, robed(habit, 0.95, HOLD), 0, 6.45, 2.55); box(T, 1.6, 0.2, 1.0, kTrim, 0, 6.35, 2.5);
    add(T, new THREE.SphereGeometry(0.13, 10, 8), white, 0.05, 7.85, 2.9);
    win.face(0, 12.0, 2.17, 0, 10.4, [-0.95, 0.95], 1.0); [1, 3].forEach(f => win.face(0, 12.0, 2.37, f * Math.PI / 2, 10.4, [0], 1.1)); [1, 3].forEach(f => win.face(0, 12.0, 2.37, f * Math.PI / 2, 6.5, [0], 1.0));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(T, 0.8, 3.3, 0.8, white, a * 1.9, 16.2, b * 1.7)); // belfry
    for (let f = 0; f < 4; f++) { const a = add(T, new THREE.TorusGeometry(1.4, 0.13, 6, 14, Math.PI), kTrim, Math.sin(f * Math.PI / 2) * 2.1, 16.5, Math.cos(f * Math.PI / 2) * 1.9, f * Math.PI / 2); a.castShadow = false; }
    kBand(T, 4.7, 4.3, 17.6); const tr = kRoof({ w: 4.8, d: 4.4, o: 0.9, rise: 3.4, dormers: ['f', 'b', 'l', 'r'].map(face => ({ face, f: 0.1, w: 1.8, h: 1.0, depth: 1.2 })) }); tr.position.y = 17.85; T.add(tr);
    put(T, kCross(1.5, kBlue), 0, 21.5, 0);
    [-1, 1].forEach(sd => kTower(g, win, sd * 5.4, 11.0, 2.5, 7.4, { mat: white, crossScale: 0.55 }));
    win.build(g);
    return { group: g, bell: [0, 17.4, 12.0], ceiling: 'truss', wall: '#fbf8f2',
      boxes: [[-6.8, -4.0, 5.6, 8.4], [4.0, 6.8, 5.6, 8.4], [-8.9, -5.9, -10.8, 2.4], [5.9, 8.9, -10.8, 2.4]], solids: [[-1.95, 6.3], [1.95, 6.3], [-1.95, 9.75], [1.95, 9.75]].map(([x, z]) => ({ x, z, r: 0.62 })),
      lights: [[[-6.9, 8.2, 10.8], [-6.9, 8.2, -10.8], [6.9, 8.2, -10.8], [6.9, 8.2, 10.8]], ...[5.9, 9.8, 14.7].map(y => [[-2.7, y, 9.6], [-2.7, y, 14.4], [2.7, y, 14.4], [2.7, y, 9.6]]), [[-2.5, 0.4, 14.2], [-2.5, 17.6, 14.2]], [[2.5, 0.4, 14.2], [2.5, 17.6, 14.2]], [[-3.3, 17.85, 15.1], [0, 21.4, 12], [3.3, 17.85, 15.1]], [[-8.5, 5, -6.5], [-8.5, 5, 6.3]], [[8.5, 5, -6.5], [8.5, 5, 6.3]]], star: [0, 9.2, 15.0] };
  }

  // ---------- 2. Madre de Deus, Vettucaud ----------
  function vettucaud() {
    const g = new THREE.Group(), win = makeWinSet(white, darkGlass);
    gableRoof(g, white); clad(g, white);
    [-1, 1].forEach(sd => [-3.6, 1.2, 6.0].forEach(z => put(g, kDormer(1.7, 1.3, 2.0), sd * 4.7, 10.2, z, sd * Math.PI / 2)));
    // golden dome over the crossing
    lanternWalls(g, { cs: 6.4, zc: -4.6, cy1: 15.8, ridge: 13.7, slope: 0.775, wall: white, trim: white });
    cornice(g, 6.4, 6.4, 15.8, white, 0, -4.6, 0.4); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { cyl(g, 0.55, 0.55, 0.7, 12, white, a * 2.7, 16.3, -4.6 + b * 2.7); dome(g, 0.55, a * 2.7, 16.65, -4.6 + b * 2.7, goldMat, null); add(g, new THREE.ConeGeometry(0.08, 0.5, 6), goldMat, a * 2.7, 17.4, -4.6 + b * 2.7); });
    cyl(g, 2.55, 2.65, 1.9, 28, white, 0, 16.9, -4.6); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; win.add(Math.sin(a) * 2.6, 16.15, -4.6 + Math.cos(a) * 2.6, a, 0.52); }
    dome(g, 2.7, 0, 17.9, -4.6, goldMat, goldMat, 10, 1.05); cyl(g, 0.45, 0.55, 0.8, 12, goldMat, 0, 21.0, -4.6); dome(g, 0.5, 0, 21.4, -4.6, goldMat, null); put(g, kCross(0.9, goldMat), 0, 21.8, -4.6);
    // gabled entrance with the great arch and a rose window
    extr(g, frontDoorArch(3.5, 3.4, 2.9, 8.7, 11.7), 0.5, white, 0, 0, 13.1);
    const mould = archShape(4.15, 3.5, 0.02); mould.holes.push(archShape(3.5, 3.4, 0.03)); extr(g, mould, 0.75, white, 0, 0, 13.1);
    [-1, 1].forEach(sd => { box(g, 0.5, 9.4, 3.4, white, sd * 2.65, 4.7, 11.6); const r = box(g, 4.3, 0.2, 1.7, roofMat, sd * 1.5, 10.35, 12.9); r.rotation.z = -sd * 0.8; pinnacle(g, sd * 2.95, 8.9, 13.3, 1.05); box(g, 0.75, 9, 0.75, white, sd * 2.95, 4.5, 13.3); });
    add(g, new THREE.CircleGeometry(0.85, 28), roseMat, 0, 8.35, 13.63); add(g, new THREE.TorusGeometry(0.9, 0.12, 8, 28), white, 0, 8.35, 13.62);
    // centre tower with Christ the King
    box(g, 4.0, 8.4, 3.0, white, 0, 12.6, 11.4); cornice(g, 4.0, 3.0, 12.7, white, 0, 11.4); cornice(g, 4.3, 3.3, 16.8, white, 0, 11.4, 0.45); win.face(0, 11.4, 1.51, 0, 13.3, [0], 1.25); [1, 3].forEach(f => win.face(0, 11.4, 2.01, f * Math.PI / 2, 13.4, [0], 1.1));
    oct(g, 1.55, 1.6, 2.1, white, 0, 18.0, 11.4); for (let i = 0; i < 8; i++) win.add(Math.sin(i * TAU / 8) * 1.6, 17.3, 11.4 + Math.cos(i * TAU / 8) * 1.6, i * TAU / 8, 0.55);
    cyl(g, 1.95, 1.95, 0.22, 24, white, 0, 19.1, 11.4); dome(g, 1.8, 0, 19.2, 11.4, domeRed, domeRed, 8, 1.08); cyl(g, 0.4, 0.55, 0.5, 12, white, 0, 21.3, 11.4); put(g, robed(white, 1.15, BLESS), 0, 21.5, 11.4);
    // two flanking towers with a grey stone base
    [-1, 1].forEach(sd => {
      const x = sd * 5.15, z = 10.9, t = new THREE.Group(); t.position.set(x, 0, z); g.add(t);
      box(t, 2.9, 14, 2.9, white, 0, 7, 0); box(t, 2.98, 3.4, 2.98, grey, 0, 1.7, 0); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(t, 0.3, 14, 0.3, white, a * 1.42, 7, b * 1.42));
      [3.5, 7, 10.4].forEach(y => cornice(t, 2.9, 2.9, y, white, 0, 0, 0.2)); cornice(t, 3.1, 3.1, 13.9, white, 0, 0, 0.45);
      [0, 1, 2, 3].forEach(i => [0, sd > 0 ? 1 : 3].forEach(f => win.face(x, z, 1.5, f * Math.PI / 2, 0.9 + i * 3.5, [0], i === 3 ? 0.85 : 0.75)));
      box(t, 2.3, 1.9, 2.3, white, 0, 15.0, 0); [0, 1, 2, 3].forEach(f => win.face(x, z, 1.16, f * Math.PI / 2, 14.4, [0], 0.58)); cornice(t, 2.3, 2.3, 16, white, 0, 0, 0.25);
      dome(t, 1.3, 0, 16.1, 0, domeRed, domeRed, 8, 1.1); put(t, kCross(0.55, white), 0, 17.5, 0);
      [-1.1, 1.1].forEach(cx => cyl(t, 0.12, 0.15, 2.4, 10, white, cx, 1.4, 2.2)); const hood = add(t, new THREE.CylinderGeometry(1.25, 1.25, 0.9, 18, 1, false, -Math.PI / 2, Math.PI), white, 0, 2.6, 1.9); hood.rotation.x = -Math.PI / 2; // half barrel over each side door
    });
    // two-storey verandas with balustrades and pinnacles
    [-1, 1].forEach(sd => {
      const x = sd * 7.55, zs = []; for (let z = -6.2; z <= 8.4; z += 2.4) zs.push(z);
      box(g, 2.7, 0.3, 15.4, stoneMat, sd * 7.3, 0.2, 1.0); [4.3, 8.3].forEach(y => box(g, 2.7, 0.26, 15.4, white, sd * 7.3, y, 1.0));
      zs.forEach(z => { cyl(g, 0.15, 0.19, 8, 12, white, x + sd * 0.8, 4.2, z); [4.05, 8.05].forEach(y => box(g, 0.5, 0.22, 0.5, white, x + sd * 0.8, y, z)); box(g, 0.34, 1, 0.34, white, x + sd * 0.95, 8.9, z); add(g, new THREE.ConeGeometry(0.2, 1.1, 4), white, x + sd * 0.95, 9.95, z, Math.PI / 4); });
      [4.45, 8.45].forEach(y => { const pg = new THREE.PlaneGeometry(15.2, 0.9); const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 13); add(g, pg, railMat, x + sd * 0.95, y + 0.42, 1.0, Math.PI / 2).castShadow = false; });
      win.face(0, 0, 6.08, sd * Math.PI / 2, 1.1, [-5, -2.6, -0.2, 2.2, 4.6, 7], 0.95); win.face(0, 0, 6.08, sd * Math.PI / 2, 5.2, [-5, -2.6, -0.2, 2.2, 4.6, 7], 0.95);
      // transept corner towers with red spires
      const T = new THREE.Group(); T.position.set(sd * 7.4, 0, -8.7); g.add(T);
      box(T, 3.2, 10, 3.2, white, 0, 5, 0); box(T, 3.28, 3.4, 3.28, grey, 0, 1.7, 0); [3.5, 7].forEach(y => cornice(T, 3.2, 3.2, y, white, 0, 0, 0.2)); cornice(T, 3.2, 3.2, 10, white, 0, 0, 0.4);
      for (let f = 0; f < 4; f++) { const s = new THREE.Shape(); s.moveTo(-1.5, 0); s.lineTo(1.5, 0); s.lineTo(0, 2.3); s.closePath(); extr(T, s, 0.2, white, Math.sin(f * Math.PI / 2) * 1.45, 10.1, Math.cos(f * Math.PI / 2) * 1.45, f * Math.PI / 2); if (f !== (sd > 0 ? 3 : 1)) [0, 1, 2].forEach(i => win.face(sd * 7.4, -8.7, 1.65, f * Math.PI / 2, 0.9 + i * 3.3, [0], 0.8)); }
      add(T, new THREE.ConeGeometry(2.05, 5.4, 4), domeRed, 0, 12.8, 0, Math.PI / 4); put(T, kCross(0.6, white), 0, 15.4, 0);
    });
    win.build(g);
    return { group: g, bell: null, ceiling: 'truss', wall: '#fbf8f2',
      boxes: [[-7.1, -3.2, 5.0, 8.9], [3.2, 7.1, 5.0, 8.9], [-3.4, -2.0, 5.9, 9.9], [2.0, 3.4, 5.9, 9.9], [-9.3, -5.9, -14.6, 5.0], [5.9, 9.3, -14.6, 5.0]], solids: [],
      lights: [[[-2.95, 0.4, 13.9], [-2.95, 8.8, 13.9], [0, 11.8, 13.9], [2.95, 8.8, 13.9], [2.95, 0.4, 13.9]], ...[-1, 1].flatMap(s => [...[3.6, 7.1, 10.5, 14.2].map(y => [[s * 3.5, y, 12.7], [s * 6.8, y, 12.7], [s * 6.8, y, 9.3]]), ...[4.5, 8.5].map(y => [[s * 8.7, y, -6.4], [s * 8.7, y, 8.5]]), [[s * 6.7, 0.4, 12.6], [s * 6.7, 14, 12.6]]]), [[-2.3, 12.8, 13.1], [2.3, 12.8, 13.1]], [[-2.5, 17, 13.3], [2.5, 17, 13.3]], ring(2.7, 17.95, 0, -4.6), ring(1.9, 19.25, 0, 11.4)], star: [0, 7.0, 14.4] };
  }
  const ring = (r, y, x, z, n = 20) => Array.from({ length: n + 1 }, (_, i) => [x + Math.sin(i / n * TAU) * r, y, z + Math.cos(i / n * TAU) * r]);

  // ---------- 3. St Ignatius, Puthenthope ----------
  function puthenthope() {
    const g = new THREE.Group(), win = makeWinSet(white, louvre);
    gableRoof(g, red); clad(g, red);
    const port = (p, x, y, z, ry, r = 0.24) => { const a = add(p, new THREE.TorusGeometry(r, r * 0.3, 6, 14), white, x, y, z, ry); a.castShadow = false; add(p, new THREE.CircleGeometry(r, 14), darkGlass, x + Math.sin(ry) * 0.01, y, z + Math.cos(ry) * 0.01, ry).castShadow = false; };
    const spirelet = (x, y, z, s) => { oct(g, 0.3 * s, 0.34 * s, 1.5 * s, red, x, y + 0.75 * s, z); oct(g, 0.42 * s, 0.42 * s, 0.14 * s, white, x, y + 1.5 * s, z); add(g, new THREE.ConeGeometry(0.4 * s, 2.0 * s, 8), cream, x, y + 2.55 * s, z); add(g, new THREE.SphereGeometry(0.11 * s, 8, 6), white, x, y + 3.6 * s, z); for (let i = 0; i < 4; i++) add(g, new THREE.ConeGeometry(0.09 * s, 0.6 * s, 5), white, x + Math.sin(i * TAU / 4 + 0.78) * 0.36 * s, y + 1.85 * s, z + Math.cos(i * TAU / 4 + 0.78) * 0.36 * s); };
    // tower: a square core with four octagonal turrets
    box(g, 4.3, 15.6, 2.7, red, 0, 13.0, 11.9); const levels = [5.3, 9.2, 13.4, 17.4];
    [[-1, 13.0], [1, 13.0], [-1, 11.0], [1, 11.0]].forEach(([sd, z]) => {
      const x = sd * 2.6; oct(g, 1.08, 1.12, 21, red, x, 10.5, z); levels.forEach(y => { oct(g, 1.2, 1.2, 0.62, quatre8, x, y, z); oct(g, 1.27, 1.27, 0.1, white, x, y + 0.35, z); oct(g, 1.27, 1.27, 0.1, white, x, y - 0.35, z); });
      for (let k = 0; k < 8; k++) {
        const a = k * TAU / 8; if (z < 12 && Math.cos(a) < -0.1) continue; const px = r => x + Math.sin(a) * r, pz = r => z + Math.cos(a) * r;
        [1.7, 3.1, 7, 8.0, 10.9, 12.0].forEach(y => port(g, px(1.13), y, pz(1.13), a, 0.19)); win.add(px(1.09), 14.2, pz(1.09), a, 0.62); win.add(px(1.09), 18.4, pz(1.09), a, 0.62);
        add(g, new THREE.ConeGeometry(0.15, 1.1, 5), white, x + Math.sin(a + 0.39) * 1.1, 21.6, z + Math.cos(a + 0.39) * 1.1);
      }
      oct(g, 1.26, 1.18, 0.3, white, x, 21.0, z); add(g, new THREE.ConeGeometry(1.0, 2.7, 8), cream, x, 22.4, z, Math.PI / 8); add(g, new THREE.SphereGeometry(0.16, 8, 6), white, x, 23.8, z);
    });
    levels.forEach(y => { box(g, 3.2, 0.62, 0.12, quatre, 0, y, 13.3); [0.35, -0.35].forEach(d => box(g, 3.2, 0.1, 0.2, white, 0, y + d, 13.3)); });
    win.face(0, 11.9, 1.36, 0, 5.9, [-0.62, 0.62], 0.95); win.face(0, 11.9, 1.36, 0, 14.0, [-0.75, 0, 0.75], 0.62); win.face(0, 11.9, 1.36, 0, 18.1, [-0.62, 0.62], 0.75);
    add(g, new THREE.CircleGeometry(1.05, 30), roseMat, 0, 11.3, 13.3); add(g, new THREE.TorusGeometry(1.12, 0.16, 8, 30), white, 0, 11.3, 13.29);
    box(g, 3.6, 0.9, 2.4, quatre, 0, 21.0, 11.9); cyl(g, 0.8, 0.95, 0.7, 14, white, 0, 21.8, 11.9); put(g, robed(goldMat, 1.75, UP), 0, 22.1, 11.9);
    // pedimented porch with St Joseph above
    [-1.9, 1.9].forEach(x => { cyl(g, 0.17, 0.2, 3.6, 14, red, x, 2.5, 14.05); box(g, 0.6, 0.7, 0.6, stoneMat, x, 0.45, 14.05); box(g, 0.52, 0.24, 0.52, white, x, 4.3, 14.05); });
    box(g, 4.5, 0.55, 1.1, quatre, 0, 4.65, 13.75); const ped = new THREE.Shape(); ped.moveTo(-2.45, 0); ped.lineTo(2.45, 0); ped.lineTo(0, 1.15); ped.closePath(); extr(g, ped, 1.2, cream, 0, 4.95, 13.2); const ped2 = new THREE.Shape(); ped2.moveTo(-1.7, 0); ped2.lineTo(1.7, 0); ped2.lineTo(0, 0.75); ped2.closePath(); extr(g, ped2, 0.06, red, 0, 5.08, 14.4);
    put(g, robed(std({ color: '#3f76b5', roughness: 0.6 }), 0.7, HOLD), 0, 5.95, 13.95);
    // side wings with tall louvred windows, buttresses and pinnacles
    [-1, 1].forEach(sd => {
      const x = sd * 5.3; box(g, 3.5, 9.4, 1.0, red, x, 4.7, 10.3); [4.3, 8.7].forEach(y => { box(g, 3.5, 0.62, 0.12, quatre, x, y, 10.86); [0.35, -0.35].forEach(d => box(g, 3.5, 0.1, 0.2, white, x, y + d, 10.86)); });
      win.add(x - sd * 0.1, 5.0, 10.81, 0, 1.25); extr(g, archShape(1.5, 2.2), 0.1, white, x - sd * 0.1, 0.3, 10.81); extr(g, archShape(1.15, 2.1), 0.06, woodMat, x - sd * 0.1, 0.3, 10.9);
      [3.95, 6.85].forEach(bx => { box(g, 0.62, 9.6, 1.5, red, sd * bx, 4.8, 10.6); box(g, 0.66, 4.2, 1.9, red, sd * bx, 2.1, 10.7); box(g, 0.76, 0.16, 2.0, white, sd * bx, 4.25, 10.7); spirelet(sd * bx, 9.6, 10.6, 1.0); });
      for (let z = -8.6; z <= 8.8; z += 2.9) { box(g, 1.0, 7.4, 0.55, red, sd * 6.5, 4.0, z); box(g, 1.4, 3.6, 0.6, red, sd * 6.6, 2.0, z); box(g, 1.1, 0.16, 0.7, white, sd * 6.5, 7.7, z); spirelet(sd * 6.3, 8.9, z, 0.6); }
      win.face(0, 0, 6.08, sd * Math.PI / 2, 2.2, [-7.2, -4.3, -1.4, 1.5, 4.4, 7.3], 1.5); box(g, 0.2, 0.75, 19.8, quatre, sd * 6.2, 8.7, 0); box(g, 0.32, 0.12, 19.9, white, sd * 6.2, 9.1, 0);
    });
    win.build(g);
    return { group: g, bell: null, ceiling: 'truss', wall: '#b23a30',
      boxes: [[-7.4, -3.5, 5.0, 8.6], [3.5, 7.4, 5.0, 8.6], [-3.9, -1.5, 5.7, 10.2], [1.5, 3.9, 5.7, 10.2], [-7.6, -5.9, -14.2, 5.4], [5.9, 7.6, -14.2, 5.4]], solids: [],
      lights: [...levels.map(y => [[-3.9, y + 0.5, 14.2], [3.9, y + 0.5, 14.2]]), ...[-1, 1].flatMap(s => [[[s * 3.7, 0.5, 13.4], [s * 3.7, 21, 13.4]], [[s * 1.55, 5.4, 14.1], [s * 1.55, 21, 14.1]], [[s * 7.2, 9.2, 11.2], [s * 6.4, 9.3, 9.6], [s * 6.4, 9.3, -9.8]], [[s * 3.8, 4.7, 11.1], [s * 7.1, 4.7, 11.1]], [[s * 3.8, 9.1, 11.1], [s * 7.1, 9.1, 11.1]]]), [[-2.5, 5, 14.5], [0, 6.2, 14.5], [2.5, 5, 14.5]]], star: [0, 8.0, 14.9] };
  }

  // ---------- 4. St George's, Edappally ----------
  function edappally() {
    const g = new THREE.Group(), R = 11.5, side = 2 * R * Math.tan(Math.PI / 8), n = 5, bay = side / n;
    oct(g, R + 0.9, R + 1.1, 0.34, stoneMat, 0, 0.17, 0);
    const panel = h => { const s = new THREE.Shape(); s.moveTo(-side / 2, 0); s.lineTo(side / 2, 0); s.lineTo(side / 2, h); s.lineTo(-side / 2, h); s.closePath(); for (let i = 0; i < n; i++) { const a = archShape(bay * 0.78, 0.3, 0.02), pts = a.getPoints(8).map(p => new THREE.Vector2(p.x + (i - (n - 1) / 2) * bay, p.y)); s.holes.push(new THREE.Path(pts)); } return s; };
    const pg = new THREE.ExtrudeGeometry(panel(2.2), { depth: 0.32, bevelEnabled: false }), colG = new THREE.CylinderGeometry(0.14, 0.16, 1.9, 12);
    const railG = new THREE.PlaneGeometry(side, 0.8), ru = railG.attributes.uv; for (let i = 0; i < ru.count; i++) ru.setX(i, ru.getX(i) * 8);
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8, sn = Math.sin(a), cs = Math.cos(a), at = (r, t, y) => [sn * r + cs * t, y, cs * r - sn * t];
      if (k === 0) continue; // the domed portico stands on the front side
      [0.35, 4.55].forEach((y, lvl) => {
        const p = at(R - 0.32, 0, y + 1.9); add(g, pg, carve, p[0], p[1], p[2], a);
        for (let i = 0; i <= n; i++) { const q = at(R - 0.16, (i - n / 2) * bay, y + 0.95); add(g, colG, maroon, ...q); add(g, new THREE.BoxGeometry(0.42, 0.2, 0.42), white, q[0], y + 1.85, q[2], a); }
        if (lvl) { const q = at(R + 0.02, 0, y + 0.42); add(g, railG, railMat, ...q, a).castShadow = false; }
      });
      const s1 = at(R - 1.2, 0, 4.45); add(g, new THREE.BoxGeometry(side, 0.24, 2.8), white, ...s1, a); const s2 = at(R - 0.1, 0, 8.65); add(g, new THREE.BoxGeometry(side + 0.1, 0.5, 0.5), carve, ...s2, a);
      const w = at(8.9, 0, 4.4); if (k !== 4) add(g, new THREE.BoxGeometry(7.0, 8.2, 0.2), cream, ...w, a); // inner wall behind the arches
      const c = [Math.sin(a + Math.PI / 8) * R * 1.0824, Math.cos(a + Math.PI / 8) * R * 1.0824]; cyl(g, 0.3, 0.34, 8.6, 8, white, c[0], 4.5, c[1]); add(g, new THREE.ConeGeometry(0.32, 1.0, 8), white, c[0], 9.5, c[1]);
    }
    const c0 = [Math.sin(Math.PI / 8) * R * 1.0824, Math.cos(Math.PI / 8) * R * 1.0824]; [-1, 1].forEach(s => cyl(g, 0.3, 0.34, 8.6, 8, white, s * c0[0], 4.5, c0[1]));
    // two-tier red roof with gold eaves, gold cupola
    oct(g, 8.0, 12.6, 2.9, sheetRed, 0, 10.25, 0, true); oct(g, 12.65, 12.65, 0.3, goldMat, 0, 8.8, 0, true); oct(g, 12.55, 12.55, 0.06, white, 0, 8.72, 0);
    oct(g, 7.8, 7.8, 1.9, clere, 0, 12.4, 0, true); oct(g, 2.0, 9.1, 4.6, sheetRed, 0, 15.6, 0, true); oct(g, 9.15, 9.15, 0.3, goldMat, 0, 13.3, 0, true); oct(g, 9.05, 9.05, 0.06, white, 0, 13.22, 0);
    oct(g, 2.1, 2.1, 1.1, goldMat, 0, 18.2, 0); for (let i = 0; i < 8; i++) add(g, new THREE.ConeGeometry(0.12, 0.9, 6), goldMat, Math.sin(i * TAU / 8 + 0.39) * 2.1, 19.1, Math.cos(i * TAU / 8 + 0.39) * 2.1);
    dome(g, 1.75, 0, 18.7, 0, goldMat, goldMat, 8, 1.1); cyl(g, 0.3, 0.4, 0.5, 10, goldMat, 0, 20.8, 0); put(g, kCross(1.7, goldMat), 0, 20.9, 0);
    // domed portico with the golden Christ
    const P = new THREE.Group(); P.position.z = 11.5; g.add(P); const r = 3.0, sl = 2 * r * Math.tan(Math.PI / 8);
    oct(P, r + 0.5, r + 0.6, 0.3, stoneMat, 0, 0.15, 0); const ap = new THREE.Shape(); ap.moveTo(-sl / 2, 0); ap.lineTo(sl / 2, 0); ap.lineTo(sl / 2, 2.6); ap.lineTo(-sl / 2, 2.6); ap.closePath(); ap.holes.push(new THREE.Path(archShape(sl * 0.76, 0.4, 0.02).getPoints(8)));
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8, cx = Math.sin(a + Math.PI / 8) * r * 1.0824, cz = Math.cos(a + Math.PI / 8) * r * 1.0824;
      cyl(P, 0.22, 0.25, 5.2, 14, maroon, cx, 2.9, cz); box(P, 0.62, 0.5, 0.62, white, cx, 0.4, cz); cyl(P, 0.36, 0.24, 0.5, 10, white, cx, 5.6, cz); cyl(P, 0.2, 0.24, 2.8, 8, white, cx, 7.1, cz);
      if (k !== 4) extr(P, ap, 0.3, carve, Math.sin(a) * (r - 0.3), 5.6, Math.cos(a) * (r - 0.3), a);
      const lobe = extr(P, archShape(0.95, 0.35), 0.12, carve, Math.sin(a) * (r - 0.1), 9.0, Math.cos(a) * (r - 0.1), a); lobe.scale.setScalar(0.95);
    }
    oct(P, r + 0.25, r + 0.15, 0.4, white, 0, 8.4, 0); oct(P, r + 0.05, r + 0.05, 0.6, carve, 0, 8.8, 0); dome(P, 2.65, 0, 9.05, 0, carve, white, 8, 0.92); cyl(P, 0.65, 0.85, 0.9, 14, white, 0, 11.7, 0); put(P, robed(goldMat, 1.45, UP), 0, 12.1, 0);
    // two free-standing bell towers with golden angels
    [-1, 1].forEach(sd => {
      const T = new THREE.Group(); T.position.set(sd * 12.9, 0, 9.2); g.add(T); let y = 0; oct(T, 1.5, 1.65, 0.5, stoneMat, 0, 0.25, 0); y = 0.5;
      [[1.35, 3.2], [1.12, 2.9], [0.88, 2.4]].forEach(([tr, h]) => { oct(T, tr, tr, h, archRing, 0, y + h / 2, 0, true); for (let k = 0; k < 8; k++) cyl(T, 0.09, 0.11, h, 7, white, Math.sin((k + 0.5) * TAU / 8) * tr * 1.09, y + h / 2, Math.cos((k + 0.5) * TAU / 8) * tr * 1.09); y += h; oct(T, tr + 0.2, tr + 0.12, 0.3, white, 0, y + 0.1, 0); for (let k = 0; k < 8; k++) add(T, new THREE.ConeGeometry(0.09, 0.5, 5), white, Math.sin((k + 0.5) * TAU / 8) * (tr + 0.12), y + 0.5, Math.cos((k + 0.5) * TAU / 8) * (tr + 0.12)); y += 0.25; });
      dome(T, 0.8, 0, y, 0, carve, white, 6, 1.15); cyl(T, 0.25, 0.3, 0.3, 10, white, 0, y + 1.0, 0); put(T, angel(0.85), 0, y + 1.15, 0, -sd * 0.35);
    });
    const eave = (ap2, y) => Array.from({ length: 9 }, (_, i) => { const q = (i + 0.5) * TAU / 8; return [Math.sin(q) * ap2 * 1.0824, y, Math.cos(q) * ap2 * 1.0824]; });
    return { group: g, bell: [-12.9, 6.4, 9.2], ceiling: 'flat', wall: '#fbf8f2',
      boxes: [[-11.9, -4.4, -13.0, 1.6], [4.4, 11.9, -13.0, 1.6], [-8.3, -4.4, 1.6, 5.0], [4.4, 8.3, 1.6, 5.0], [-5, 5, -15.8, -13]], solids: [{ x: -12.9, z: 5.2, r: 1.95 }, { x: 12.9, z: 5.2, r: 1.95 }, { x: -2.77, z: 8.65, r: 0.5 }, { x: 2.77, z: 8.65, r: 0.5 }],
      lights: [eave(12.7, 8.6), eave(9.2, 13.1), eave(R + 0.1, 4.6), ring(3.25, 8.7, 0, 11.5, 16), ...[-1, 1].flatMap(s => [3.95, 7.1, 9.75].map((y, i) => ring([1.65, 1.4, 1.15][i], y, s * 12.9, 9.2, 8))), ...Array.from({ length: 8 }, (_, k) => { const a = (k + 0.5) * TAU / 8; return [[Math.sin(a) * 9.9, 13.3, Math.cos(a) * 9.9], [Math.sin(a) * 2.3, 17.9, Math.cos(a) * 2.3]]; })], star: [0, 7.6, 15.4] };
  }

  return { parel: K.buildParel, kurumpanadam, vettucaud, puthenthope, edappally };
};
