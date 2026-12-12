/* ======================================================================
   🔫 TOY BLASTERS in the Physics Playground (Isaiah's friend asked for guns!)
   A counter by the playground entrance holds 4 cartoon toy blasters:
     💥 DART BLASTER   foam darts (suction cups stick to walls), knock pins, dominoes, crates and dummies
     🫧 BUBBLE BLASTER hold to blow a stream of floaty bubbles; they pop on things and lift them a bit
     🎨 SPLAT SHOT     rapid paintballs, leave colorful paint splats everywhere
     🚀 PARTY ROCKET   slow rocket, BOOM + confetti, blasts everything away (rocket jumps work!)
   VR: grip a blaster on the counter, trigger = shoot (both hands = dual wield). Let go = it flies home.
   PC: aim at the counter + E = take one (E again = put it back), hold click = shoot.
   Phone: aim + ✋ Grab, hold the 🔫 button.
   Ammo reloads by itself when empty. 🎯 Target wall in the back. No gore: toys only.
   Multiplayer: your shots show up for everyone (t:'gun'); what YOUR shots knock over is yours and syncs
   through the shared bodies (99-zx-net-more.js). Friends see the blaster in your paw.
   ====================================================================== */
const GUN = { ready: false, held: [null, null], pc: null, shots: [], ghosts: new Map(), splats: [], fx: [], seq: 0, mouse: false, touch: false, holdT: 0, tgts: [], hits: 0 };
const GUN_TYPES = {
  dart: { n: '💥 DART BLASTER', mag: 12, rate: .22, auto: false, spd: 26, kick: .7, col: 0xff7a1a },
  bub: { n: '🫧 BUBBLE BLASTER', mag: 150, rate: .08, auto: true, spd: 4.2, kick: .08, col: 0x3fe0e0 },
  splat: { n: '🎨 SPLAT SHOT', mag: 40, rate: .09, auto: true, spd: 30, kick: .25, col: 0xff4fa8 },
  rkt: { n: '🚀 PARTY ROCKET', mag: 3, rate: .8, auto: false, spd: 11, kick: 1, col: 0x5fd94a }
};
const GUN_KEYS = ['dart', 'bub', 'splat', 'rkt'];
const GUN_RACK = V(4.6, 0, -7.4), GUN_TGT = V(-4, 0, -17.3), GUN_DUCK = V(PL_WB.x + 1.25, PL_WB.y + .36, PL_WB.z);
const GUN_PAINT = [0xff4f6d, 0xffd25a, 0x3fe0bd, 0x3fb2ff, 0x8b6bff, 0xff8a3d, 0x5fd94a, 0xff5fd2];
const _gn1 = V(), _gn2 = V(), _gn3 = V(), _gn4 = V(), _gnq = new THREE.Quaternion(), _gnq2 = new THREE.Quaternion(), _gnZ = V(0, 0, 1), _gnUp = V(0, 1, 0);
const GUN_TILT = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -.29);   // the paw "points" a bit down: blasters line up with that

/* ---------- the models (barrel points to -Z, the grip is at 0,0,0) ---------- */
function gunModel(k) {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const P = (geo, col, x, y, z, o = {}) => { const m = new THREE.Mesh(geo, col.isMaterial ? col : smat(col, o)); m.position.set(x, y, z); m.castShadow = true; inner.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s), sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
  const rotX = m => { m.rotation.x = Math.PI / 2; return m; };
  let muz = V(0, .055, -.3);
  // every blaster has a grip, trigger guard and trigger
  const grip = P(box(.045, .11, .05), 0x2b3446, 0, -.03, .02, { roughness: .7 }); grip.rotation.x = .28;
  for (let i = 0; i < 3; i++) P(box(.048, .008, .052), 0x3c4860, 0, -.06 + i * .03, .025 - i * .008).rotation.x = .28;   // grip ridges
  const guard = new THREE.Mesh(new THREE.TorusGeometry(.03, .006, 6, 14, Math.PI), smat(0x2b3446)); guard.rotation.set(0, Math.PI / 2, Math.PI); guard.position.set(0, .02, -.035); inner.add(guard);
  const trig = P(box(.01, .03, .012), 0xffd25a, 0, .015, -.03, { metalness: .3 }); trig.rotation.x = -.3;
  if (k === 'dart') {
    P(box(.06, .07, .26), 0xff7a1a, 0, .055, -.06, { roughness: .45 });                                  // body
    P(box(.064, .02, .2), 0x3fb2ff, 0, .095, -.06);                                                     // blue top stripe
    rotX(P(cyl(.024, .024, .16), 0xffd25a, 0, .06, -.24));                                               // barrel
    rotX(P(cyl(.03, .03, .025), 0x2b3446, 0, .06, -.31));                                                // muzzle ring
    P(box(.012, .02, .012), 0x2b3446, 0, .1, -.25); P(box(.03, .022, .012), 0x2b3446, 0, .1, .04);     // sights
    rotX(P(cyl(.012, .012, .1, 8), 0x3fb2ff, 0, .03, -.14)); P(box(.04, .03, .03), 0x3fb2ff, 0, .03, -.19);   // pump slide
    for (let i = 0; i < 4; i++) rotX(P(cyl(.013, .013, .06, 8), 0xffffff, .034, .06, -.02 - i * .045).translateY(0)).position.x = .036;   // spare darts on the side
    const dt = rotX(P(cyl(.016, .016, .05, 10), 0xff4f6d, 0, .06, -.335)); dt.userData.load = 1;      // the loaded dart's red tip
    muz = V(0, .06, -.36);
  } else if (k === 'bub') {
    P(box(.055, .055, .2), 0x3fe0e0, 0, .05, -.06, { roughness: .35 });
    const tank = P(sph(.06), new THREE.MeshPhysicalMaterial({ color: 0xbff7ff, transparent: true, opacity: .45, roughness: .05, transmission: .4, thickness: .02 }), 0, .14, -.02);
    P(sph(.052), smat(0xff5fd2, { transparent: true, opacity: .75, emissive: 0xff5fd2, emissiveIntensity: .3 }), 0, .125, -.02).scale.y = .55;   // bubble juice
    rotX(P(cyl(.015, .015, .04, 8), 0x2b3446, 0, .09, -.02));
    rotX(P(cyl(.02, .03, .12), 0xffd25a, 0, .055, -.2));
    const fan = new THREE.Group(); fan.position.set(0, .055, -.13); inner.add(fan); g.userData.fan = fan;
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(box(.004, .05, .012), smat(0xffffff)); b.rotation.z = i * Math.PI / 4; fan.add(b); }
    const wand = new THREE.Mesh(new THREE.TorusGeometry(.045, .008, 8, 24), smat(0xff5fd2, { emissive: 0xff5fd2, emissiveIntensity: .4 })); wand.position.set(0, .055, -.27); inner.add(wand);
    const film = new THREE.Mesh(new THREE.CircleGeometry(.042, 20), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .3, iridescence: 1, roughness: 0, side: THREE.DoubleSide, depthWrite: false })); film.position.copy(wand.position); inner.add(film);
    g.userData.tank = tank; muz = V(0, .055, -.29);
  } else if (k === 'splat') {
    P(box(.05, .06, .3), 0xff4fa8, 0, .05, -.08, { roughness: .4 });
    rotX(P(cyl(.016, .016, .2), 0x2b3446, 0, .06, -.32, { metalness: .5, roughness: .3 }));
    rotX(P(cyl(.022, .022, .03), 0xffd25a, 0, .06, -.42));
    P(box(.04, .08, .12), 0x8b6bff, 0, .04, .12).rotation.x = -.15;                                       // stock
    const hop = P(sph(.055), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .35, roughness: .1 }), 0, .14, -.06); hop.scale.y = 1.2;
    for (let i = 0; i < 9; i++) P(sph(.014, 8, 6), GUN_PAINT[i % 8], (Math.random() - .5) * .05, .115 + Math.random() * .06, -.06 + (Math.random() - .5) * .05, { roughness: .3 });   // paintballs inside
    rotX(P(cyl(.012, .012, .04, 8), 0x2b3446, 0, .09, -.06));
    muz = V(0, .06, -.44);
  } else {
    rotX(P(cyl(.055, .055, .42, 20), 0x5fd94a, 0, .08, -.06, { roughness: .5 }));                         // the big tube
    [-.24, -.06, .13].forEach(z => rotX(P(cyl(.06, .06, .025, 20), 0xffd25a, 0, .08, z)));                 // yellow bands
    rotX(P(cyl(.07, .055, .05, 20), 0x2b3446, 0, .08, .17));                                              // back flare
    const nose = P(new THREE.ConeGeometry(.045, .09, 16), 0xff4f6d, 0, .08, -.31); nose.rotation.x = -Math.PI / 2; nose.userData.load = 1;   // loaded rocket's nose
    P(box(.02, .04, .05), 0x2b3446, 0, .145, -.12); P(box(.01, .02, .01), 0xff4f6d, 0, .17, -.12);       // sight
    P(box(.04, .09, .05), 0x2b3446, 0, .0, -.2).rotation.x = .2;                                          // front grip
    const star = P(new THREE.OctahedronGeometry(.02, 0), 0xffd25a, .058, .08, -.06, { emissive: 0xffb000, emissiveIntensity: .6 }); star.scale.z = .3; star.rotation.y = Math.PI / 2;
    muz = V(0, .08, -.36);
  }
  // muzzle flash (a star-shaped burst)
  const fl = new THREE.Mesh(new THREE.OctahedronGeometry(.05, 0), new THREE.MeshBasicMaterial({ color: k === 'bub' ? 0xbff7ff : 0xffe07a, transparent: true, opacity: 0, depthWrite: false }));
  fl.position.copy(muz); fl.scale.set(1, 1, 1.8); inner.add(fl);
  g.userData = Object.assign(g.userData, { k, inner, muz, fl, rec: 0, spin: 0 });
  return g;
}
function gunAmmoTex() {   // a tiny glowing ammo screen on the side of YOUR blaster
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(.06, .03), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  m.userData.draw = (n, max, rl) => { const q = cv.getContext('2d'); q.clearRect(0, 0, 128, 64); q.fillStyle = 'rgba(10,16,26,.9)'; q.fillRect(0, 0, 128, 64); q.font = 'bold 40px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = rl ? '#ffd25a' : n / max < .25 ? '#ff4f6d' : '#7fffd4'; q.fillText(rl ? '↻' : String(n), 64, 34); t.needsUpdate = true; };
  return m;
}

/* ---------- the counter + target wall + a little secret ---------- */
{
  const g = new THREE.Group(); g.position.copy(GUN_RACK); g.rotation.y = -Math.PI / 2; plGroup.add(g); GUN.rack = g;
  const wood = smat(0xc8955a, { roughness: .6 }), dark = smat(0x2b3446, { roughness: .5 });
  part(new THREE.BoxGeometry(2.1, .08, .62), wood, 0, .86, 0, g);
  part(new THREE.BoxGeometry(2.0, .82, .5), smat(0x3fb2ff, { roughness: .55 }), 0, .41, 0, g);
  for (let i = 0; i < 6; i++) part(new THREE.BoxGeometry(.3, .82, .51), smat(i % 2 ? 0xffd25a : 0xff4f6d, { roughness: .55 }), -.84 + i * .336, .41, 0, g).scale.x = .12;   // candy stripes
  addCol({ t: 0, x: ARENA.x + GUN_RACK.x, y: .45, z: ARENA.z + GUN_RACK.z, hx: .31, hy: .45, hz: 1.05, tag: 'wood' });
  [-1, 1].forEach(s => part(new THREE.CylinderGeometry(.04, .04, 1.3, 8), dark, s * .98, 1.55, -.26, g));
  const st = labelTex(1024, 192, (q, w, h) => signText(q, w, h, [['🔫 TOY BLASTERS', 92, '#ffd25a', 120]], 'rgba(14,20,30,.95)', '#ff8a3d'));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .36), new THREE.MeshBasicMaterial({ map: st, transparent: true })); sign.position.set(0, 2.05, -.25); g.add(sign);
  GUN.slots = GUN_KEYS.map((k, i) => {
    const x = -.75 + i * .5, pad = part(new THREE.BoxGeometry(.4, .012, .5), smat(GUN_TYPES[k].col, { roughness: .5, emissive: GUN_TYPES[k].col, emissiveIntensity: .25 }), x, .906, 0, g);
    const lb = sprite(GUN_TYPES[k].n, .44, '#' + new THREE.Color(GUN_TYPES[k].col).getHexString(), 44); lb.position.set(x, 1.12, .2); g.add(lb);
    const m = gunModel(k); m.position.set(x, .97, .05); m.rotation.set(0, 0, Math.PI / 2); g.add(m);   // lying on its side, barrel to the back
    return { k, m, home: V(x, .97, .05), lb, pad };
  });
  // 🎯 target wall: 5 pop-up targets
  const tg = new THREE.Group(); tg.position.copy(GUN_TGT); plGroup.add(tg); GUN.tgtG = tg;
  part(new THREE.BoxGeometry(4.2, .25, .5), dark, 0, .125, 0, tg);
  const ttx = labelTex(256, 256, (q, w, h) => { [['#ff4f6d', 1], ['#ffffff', .78], ['#ff4f6d', .56], ['#ffffff', .34], ['#ffd25a', .14]].forEach(([c, r]) => { q.fillStyle = c; q.beginPath(); q.arc(w / 2, h / 2, w / 2 * r * .98, 0, 7); q.fill(); }); });
  const tm = new THREE.MeshStandardMaterial({ map: ttx, roughness: .5 });
  for (let i = 0; i < 5; i++) {
    const hinge = new THREE.Group(); hinge.position.set(-1.6 + i * .8, .25, 0); tg.add(hinge);
    part(new THREE.CylinderGeometry(.025, .025, .9, 8), smat(0x9aa3ae, { metalness: .6 }), 0, .45, 0, hinge);
    const disc = part(new THREE.CylinderGeometry(.24, .24, .04, 28), [smat(0xffffff), tm, tm], 0, .8, 0, hinge); disc.rotation.x = Math.PI / 2;
    GUN.tgts.push({ hinge, disc, down: 0, t: 0, h: 1.3 + 0 });
  }
  const sc = labelTex(512, 128, (q, w, h) => signText(q, w, h, [['🎯 SHOOT THE TARGETS!', 50, '#ffffff', 64]], 'rgba(22,30,44,.9)', '#ff4f6d'));
  const ss = new THREE.Mesh(new THREE.PlaneGeometry(2, .5), new THREE.MeshBasicMaterial({ map: sc, transparent: true })); ss.position.set(0, 2.1, 0); tg.add(ss);
  // the duck (secret)
  const duck = new THREE.Group(); duck.position.copy(GUN_DUCK); plGroup.add(duck); GUN.duck = duck;
  const y = smat(0xffd84a, { roughness: .4 });
  part(new THREE.SphereGeometry(.11, 16, 12), y, 0, .08, 0, duck).scale.set(1.25, .85, 1);
  part(new THREE.SphereGeometry(.07, 14, 10), y, .07, .2, 0, duck);
  part(new THREE.ConeGeometry(.03, .06, 8), smat(0xff8a3d), .145, .19, 0, duck).rotation.z = -Math.PI / 2;
  [-1, 1].forEach(s => part(new THREE.SphereGeometry(.012, 8, 6), smat(0x111111), .115, .225, s * .035, duck));
  part(new THREE.ConeGeometry(.04, .07, 8), y, -.14, .12, 0, duck).rotation.z = Math.PI / 2.4;
}
// shared look for shots
const GUN_G = {
  dart: new THREE.CylinderGeometry(.013, .013, .08, 8).rotateX(Math.PI / 2), tip: new THREE.CylinderGeometry(.018, .016, .02, 10).rotateX(Math.PI / 2).translate(0, 0, -.045),
  ball: new THREE.SphereGeometry(.022, 10, 8), bub: new THREE.SphereGeometry(1, 18, 12), rkt: new THREE.CylinderGeometry(.03, .03, .16, 12).rotateX(Math.PI / 2),
  nose: new THREE.ConeGeometry(.03, .07, 12).rotateX(-Math.PI / 2).translate(0, 0, -.115), fin: new THREE.BoxGeometry(.004, .05, .04).translate(0, .03, .07),
  flame: new THREE.ConeGeometry(.025, .12, 10).rotateX(Math.PI / 2).translate(0, 0, .14), splat: new THREE.CircleGeometry(1, 18), puff: new THREE.SphereGeometry(1, 8, 6)
};
const GUN_M = {
  dart: smat(0x3fb2ff, { roughness: .7 }), tip: smat(0xff4f6d, { roughness: .5 }), rkt: smat(0xffffff, { roughness: .4 }), nose: smat(0xff4f6d), fin: smat(0x5fd94a),
  flame: new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: .9, depthWrite: false }),
  bub: new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .28, roughness: 0, metalness: .1, iridescence: 1, iridescenceIOR: 1.3, depthWrite: false }),
  ball: GUN_PAINT.map(c => smat(c, { roughness: .25, emissive: c, emissiveIntensity: .2 })),
  puff: new THREE.MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: .5, depthWrite: false })
};
const GUN_SPLAT_TEX = labelTex(128, 128, (q, w, h) => { q.fillStyle = '#fff'; q.beginPath(); q.arc(64, 64, 34, 0, 7); q.fill(); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + Math.random() * .3, r = 30 + Math.random() * 22; q.beginPath(); q.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 6 + Math.random() * 9, 0, 7); q.fill(); } });
const GUN_SPLAT_M = GUN_PAINT.map(c => new THREE.MeshStandardMaterial({ color: c, map: GUN_SPLAT_TEX, transparent: true, alphaTest: .4, roughness: .3, polygonOffset: true, polygonOffsetFactor: -2 }));

/* ---------- picking up / putting back ---------- */
function gunSlotWorld(s, out) { return s.m.getWorldPosition(out); }
function gunTake(k, h) {   // h = a VR hand, or null = PC/phone (camera)
  const slot = GUN.slots.find(s => s.k === k), m = gunModel(k), T = GUN_TYPES[k];
  const scr = gunAmmoTex(); scr.position.set(.034, .06, -.02); scr.rotation.y = Math.PI / 2; m.userData.inner.add(scr);
  const G2 = { k, m, scr, ammo: T.mag, cd: 0, rl: 0, was: false, h };
  scene.add(m); scr.userData.draw(G2.ammo, T.mag);
  if (h) { GUN.held[h.i] = G2; buzz(h, .7, 50); } else { if (GUN.pc) gunPut(GUN.pc, true); GUN.pc = G2; }
  slot.m.visible = false; gunSay();
  if (ac) { tone('triangle', 500, 900, .08, .1); tone('square', 1800, 1600, .03, .04, .06); }
  if (!GUN.told) { GUN.told = true; toast(h ? `${T.n}! Pull the TRIGGER to shoot. Let go of grip and it flies back to the counter.` : IS_TOUCH ? `${T.n}! Hold 🔫 to shoot. ✋ Grab at the counter swaps it, ✋ away from it puts it back.` : `${T.n}! Hold CLICK to shoot. E at the counter swaps it, E anywhere else puts it back.`, 8); }
  else toast(T.n + '!', 1.5);
  return G2;
}
function gunPut(G2, quiet) {   // it zooms back to the counter
  if (!G2) return;
  if (G2.h) { if (GUN.held[G2.h.i] === G2) GUN.held[G2.h.i] = null; } else if (GUN.pc === G2) GUN.pc = null;
  const slot = GUN.slots.find(s => s.k === G2.k);
  GUN.fx.push({ kind: 'home', m: G2.m, t: 0, from: G2.m.position.clone(), q0: G2.m.quaternion.clone(), slot });
  gunSay(); if (!quiet && ac) tone('sine', 900, 400, .2, .05);
}
function gunGrab(h) {   // 13-yard-play grabAny()
  if (!GUN.ready || state.area !== 'arena' || !h.tracked) return false;
  if (GUN.held[h.i]) return true;
  let best = null, bd = .2;
  for (const s of GUN.slots) { if (!s.m.visible || GUN.held.some(x => x && x.k === s.k)) continue; const d = gunSlotWorld(s, _gn1).distanceTo(h.pos); if (d < bd) { bd = d; best = s; } }
  if (!best) return false; gunTake(best.k, h); return true;
}
function gunDrop(h) { const G2 = GUN.held[h.i]; if (!G2) return false; gunPut(G2); return true; }
function gunDesk() {   // E / ✋ Grab
  if (!GUN.ready || state.area !== 'arena') return false;
  const s = aimAt(3.2, f => GUN.slots.forEach(s => { if (s.m.visible || (GUN.pc && GUN.pc.k === s.k)) f(s, gunSlotWorld(s, V()), .2); }));
  if (s) { if (GUN.pc && GUN.pc.k === s.k) { gunPut(GUN.pc); toast('🔫 Put it back.', 1.5); } else gunTake(s.k, null); return true; }
  if (GUN.pc) { gunPut(GUN.pc); toast('🔫 Blaster back on the counter!', 2); return true; }
  return false;
}
function gunSay(force) {   // tell friends which blasters are in your paws
  if (!online()) return;
  const a = [GUN.held[0] ? GUN.held[0].k : '', GUN.held[1] ? GUN.held[1].k : GUN.pc ? GUN.pc.k : ''];
  const s = a.join(','); if (!force && s === GUN.said) return; GUN.said = s; netSend({ t: 'gun', e: 'hold', a });
}

/* ---------- shooting ---------- */
function gunAim(G2, o, d) {   // where the shot starts and where it goes
  const m = G2.m; m.updateMatrixWorld(true); m.userData.inner.localToWorld(o.copy(m.userData.muz));
  if (G2.h) { d.set(0, 0, -1).applyQuaternion(m.userData.inner.getWorldQuaternion(_gnq)); }
  else { headWorld(_gn3); camera.getWorldDirection(_gn4); d.copy(_gn3).addScaledVector(_gn4, 25).sub(o).normalize(); }   // PC: hits where you look
}
function gunFire(G2) {
  const T = GUN_TYPES[G2.k];
  if (G2.rl > 0) return;
  if (G2.ammo <= 0) { gunReload(G2); return; }
  G2.ammo--; G2.cd = T.rate; G2.scr.userData.draw(G2.ammo, T.mag);
  const o = V(), d = V(); gunAim(G2, o, d);
  const v = d.clone().multiplyScalar(T.spd);
  if (G2.k === 'bub') v.add(_gn1.set(Math.random() - .5, Math.random() - .3, Math.random() - .5).multiplyScalar(1.4));
  if (G2.k === 'splat') v.add(_gn1.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.9));
  const id = NET_TAG + (++GUN.seq).toString(36), col = G2.k === 'splat' ? Math.floor(Math.random() * 8) : (GUN.rainbow ? Math.floor(Math.random() * 8) : -1);
  gunShot(G2.k, o.addScaledVector(d, .03), v, id, true, col);
  if (online()) netSend({ t: 'gun', e: 'shot', k: G2.k, id, c: col, p: [r3(o.x), r3(o.y), r3(o.z)], v: [r3(v.x), r3(v.y), r3(v.z)] });
  // feel it: kickback, flash, buzz, sound
  G2.m.userData.rec = Math.min(1.3, G2.m.userData.rec + T.kick); G2.m.userData.fl.material.opacity = 1; G2.m.userData.fl.rotation.z = Math.random() * 3;
  if (G2.h) buzz(G2.h, clamp(T.kick, .15, 1), G2.k === 'rkt' ? 120 : 30);
  if (G2.k === 'rkt') { state.vel.addScaledVector(d, -1.2); }   // the rocket kicks you back a little
  gunSfx(G2.k, o);
  if (G2.k === 'dart' || G2.k === 'rkt') G2.m.traverse(c => { if (c.userData.load) c.visible = G2.ammo > 0; });
  if (G2.ammo <= 0) setTimeout(() => gunReload(G2), 250);
}
function gunReload(G2) {
  if (G2.rl > 0 || G2.ammo === GUN_TYPES[G2.k].mag) return;
  G2.rl = G2.k === 'rkt' ? 1.6 : 1.1; G2.scr.userData.draw(0, 1, true);
  if (ac) [0, .35, .7].forEach(w => tone('square', 900, 700, .03, .05, w));
}
function gunSfx(k, p) {
  if (!ac) return; const far = clamp(1 - headWorld(_gn3).distanceTo(p) / 25, .05, 1), t = ac.currentTime;
  if (k === 'dart') { tone('square', 520, 160, .07, .07 * far); noiseHit(t, .09, .14 * far, 'bandpass', 1400, .8); }
  else if (k === 'bub') tone('sine', 700 + Math.random() * 500, 1300 + Math.random() * 400, .06, .025 * far);
  else if (k === 'splat') { noiseHit(t, .04, .1 * far, 'highpass', 2600, .8); tone('triangle', 320, 130, .04, .05 * far); }
  else { noiseHit(t, .6, .2 * far, 'bandpass', 700, .7); tone('sawtooth', 180, 620, .45, .06 * far); tone('sine', 90, 50, .25, .2 * far); }
}
// one shot. mine = the shooter's game (real physics + hits). Everyone else = a ghost that just flies.
function gunShot(k, p, v, id, mine, col) {
  const S = { k, id, mine, v: v.clone(), p: p.clone(), life: k === 'bub' ? 5 + Math.random() * 2 : k === 'rkt' ? 3 : k === 'dart' ? 8 : 3, col, hitRd: new Set(), stuck: false, sp: v.length() };
  const g = new THREE.Group(); g.position.copy(p); scene.add(g); S.g = g;
  if (k === 'dart') { g.add(new THREE.Mesh(GUN_G.dart, col >= 0 ? GUN_M.ball[col] : GUN_M.dart), new THREE.Mesh(GUN_G.tip, GUN_M.tip)); }
  else if (k === 'splat') g.add(new THREE.Mesh(GUN_G.ball, GUN_M.ball[col >= 0 ? col : 0]));
  else if (k === 'bub') { const b = new THREE.Mesh(GUN_G.bub, GUN_M.bub); S.r = .05 + Math.random() * .07; b.scale.setScalar(S.r); g.add(b); S.b = b; S.ph = Math.random() * 6; }
  else { g.add(new THREE.Mesh(GUN_G.rkt, GUN_M.rkt), new THREE.Mesh(GUN_G.nose, GUN_M.nose)); for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(GUN_G.fin, GUN_M.fin); f.rotation.z = i * Math.PI / 2; g.add(f); } S.fl = new THREE.Mesh(GUN_G.flame, GUN_M.flame); g.add(S.fl); S.puffT = 0; }
  g.quaternion.setFromUnitVectors(_gnZ, _gn1.copy(v).normalize().negate());
  if (mine && (k === 'dart' || k === 'splat') && AR.ready) {   // real Rapier balls: they really knock things over
    const R = AR.R, lp = _gn1.copy(p).sub(ARENA);
    S.body = AR.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(lp.x, lp.y, lp.z).setLinvel(v.x, v.y, v.z).setCcdEnabled(true).lockRotations());
    AR.world.createCollider(R.ColliderDesc.ball(k === 'dart' ? .03 : .022).setDensity(k === 'dart' ? 6000 : 4000).setRestitution(k === 'dart' ? .35 : .05).setFriction(.6).setCollisionGroups(0x0002fffe), S.body);
  }
  if (!mine) GUN.ghosts.set(id, S);
  GUN.shots.push(S); if (GUN.shots.length > 90) gunEnd(GUN.shots[0], false);
  return S;
}
function gunEnd(S, fx, n) {   // a shot is done: splat / pop / boom
  const i = GUN.shots.indexOf(S); if (i < 0) return; GUN.shots.splice(i, 1);
  scene.remove(S.g); if (S.body) { AR.world.removeRigidBody(S.body); S.body = null; } GUN.ghosts.delete(S.id);
  if (!fx) return;
  const p = S.g.position;
  if (S.k === 'bub') gunPop(p, S.r || .08);
  else if (S.k === 'splat') { if (n) gunSplat(p, n, S.col); else for (let k = 0; k < 6; k++) gunPuff(p, GUN_PAINT[S.col] || 0xff4fa8, .02, .5, 2); if (ac) noiseHit(ac.currentTime, .05, .05, 'lowpass', 700, .7); }
  else if (S.k === 'rkt') { if (S.mine) gunBlast(p); confetti(p.clone(), 70); }
  if (S.mine && online() && S.k !== 'dart') netSend({ t: 'gun', e: 'end', id: S.id, p: [r3(p.x), r3(p.y), r3(p.z)], n: n ? [r3(n.x), r3(n.y), r3(n.z)] : 0 });
}
function gunPop(p, r) {
  for (let k = 0; k < 6; k++) gunPuff(p, 0xbff7ff, r * .25, 1.2, 2.5);
  if (ac) tone('sine', 1700 + Math.random() * 600, 500, .04, clamp(.06 - headWorld(_gn3).distanceTo(p) * .003, .005, .06));
}
function gunPuff(p, col, s, life, spd) {   // little flying blobs (paint drops, bubble spray, rocket smoke)
  const m = new THREE.Mesh(GUN_G.puff, col === 'smoke' ? GUN_M.puff.clone() : new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false }));
  m.position.copy(p); m.scale.setScalar(s); scene.add(m);
  GUN.fx.push({ kind: col === 'smoke' ? 'smoke' : 'drop', m, t: 0, life, v: V(Math.random() - .5, Math.random() - .2, Math.random() - .5).multiplyScalar(spd), s });
}
function gunSplat(p, n, col) {
  const m = new THREE.Mesh(GUN_G.splat, GUN_SPLAT_M[col >= 0 ? col : 0]);
  m.position.copy(p).addScaledVector(n, .006); m.quaternion.setFromUnitVectors(_gnZ, n); m.rotateZ(Math.random() * 6.28); m.scale.setScalar(.001); m.receiveShadow = true; scene.add(m);
  const S = { m, t: 0, s: .09 + Math.random() * .07 }; GUN.splats.push(S);
  if (GUN.splats.length > 140) { const o = GUN.splats.shift(); scene.remove(o.m); }
}
// the rocket's boom: throws playground toys, cubes, dummies, friends and you
function gunBlast(p) {
  bmBoom(p, .9, true); netSend({ t: 'bm', e: 'boom', p: [r3(p.x), r3(p.y), r3(p.z)], k: .9 });
  const R = 3.4, lp = _gn1.copy(p).sub(ARENA);
  for (const D of PGND.dyn) {
    if (PGND.held.includes(D)) continue; const t = D.b.translation(); _gn2.set(t.x - lp.x, t.y - lp.y, t.z - lp.z); const d = _gn2.length(); if (d > R) continue;
    nbClaim(D.ne); if (D.b.bodyType() !== AR.R.RigidBodyType.Dynamic) continue;
    _gn2.setLength((R - d) / R * 9).add(_gn3.set(0, 4 * (R - d) / R, 0)); const lv = D.b.linvel(); D.b.setLinvel({ x: lv.x + _gn2.x, y: lv.y + _gn2.y, z: lv.z + _gn2.z }, true);
    D.b.setAngvel({ x: Math.random() * 8 - 4, y: Math.random() * 8 - 4, z: Math.random() * 8 - 4 }, true);
  }
  for (const rd of RD.list) {   // dummies go flying (no ripping: toys!)
    let near = false;
    for (const q of rd.P) { _gn2.subVectors(q.p, p); const d = _gn2.length(), f = (R - d) / R; if (f > 0 && !q.pin) { near = true; q.o.copy(q.p).addScaledVector(_gn2.normalize(), -f * .14); q.o.y -= f * .09; } }
    if (near) { rdClaim(rd); rd.asleep = false; rd.sleep = 0; rd.stand = 0; rd.calm = 0; }
  }
  for (const [id, f] of MP.others) { if (!f.head) continue; const d = f.head.position.distanceTo(p); if (d < R) { _gn2.subVectors(f.head.position, p).setY(0).setLength((R - d) / R * 8); netSend({ t: 'bm', e: 'pu', to: id, v: [r3(_gn2.x), r3(3 + (R - d) * 1.6), r3(_gn2.z)] }); } }
  headWorld(_gn3); _gn3.y -= state.bodyH * .5; const d = _gn3.distanceTo(p);
  if (d < R) {   // 🚀 rocket jump!
    _gn2.subVectors(_gn3, p); const up = _gn2.y > -.3; _gn2.setLength((R - d) / R * 11); _gn2.y = Math.max(_gn2.y, up ? (R - d) / R * 13 : 2);
    state.vel.add(_gn2); state.grounded = false; hands.forEach(h => { h.stuck = false; });
    if (_gn2.y > 6) GUN.rjT = tAll + 1.2;
  }
}
function gunSweep(S, a, b, r) {   // fast shots move far each frame: check along the whole path
  const n = Math.max(1, Math.ceil(a.distanceTo(b) / .12)), p = V();
  for (let i = 1; i <= n; i++) { p.lerpVectors(a, b, i / n); if (gunTouch(S, p, r)) { b.copy(p); return true; } }
  return false;
}
// does a moving shot touch a dummy, a friend, a target or the duck?  -> true = it's used up
function gunTouch(S, p, r) {
  // targets
  for (const T of GUN.tgts) { if (T.down) continue; T.disc.getWorldPosition(_gn2); if (_gn2.distanceTo(p) < .29 + r) { gunTarget(GUN.tgts.indexOf(T), true); return true; } }
  if (GUN.duck.visible && _gn2.copy(GUN.duck.position).add(ARENA).setY(GUN.duck.position.y + .12).distanceTo(p) < .2 + r) { gunDuck(); return true; }
  // dummies: a foam bonk
  for (const rd of RD.list) {
    if (S.hitRd.has(rd)) continue;
    for (const q of rd.P) if (!q.pin && q.p.distanceTo(p) < q.r + r) {
      S.hitRd.add(rd); rdClaim(rd); rd.asleep = false; rd.sleep = 0; rd.calm = 0; rd.anchor = null;
      const k = S.k === 'dart' ? .9 : S.k === 'splat' ? .35 : .15; if (S.k === 'dart') rd.stand = 0;
      for (const q2 of rd.P) { const f = clamp(1 - q2.p.distanceTo(q.p) / .4, 0, 1); if (f > 0 && !q2.pin) q2.o.addScaledVector(S.v, -k * f * RD_STEP); }
      if (q === rd.P[6]) rd.squash = 1;
      if (ac) tone('sine', 300, 120, .1, .08);
      return S.k !== 'dart';
    }
  }
  // friends
  for (const [id, f] of MP.others) {
    if (!f.head || S.hitF) continue;
    const tor = f.root ? _gn2.copy(f.root.position).add(_gn4.set(0, .42 * f.root.scale.y, 0)) : _gn2.copy(f.head.position).add(_gn4.set(0, -.35, 0));
    if (f.head.position.distanceTo(p) < .22 + r || tor.distanceTo(p) < .32 + r) {
      S.hitF = true; const push = S.k === 'dart' ? 2 : S.k === 'splat' ? .4 : .15;
      _gn4.copy(S.v).setY(0).setLength(push); netSend({ t: 'bm', e: 'pu', to: id, v: [r3(_gn4.x), r3(push * .5), r3(_gn4.z)] });
      if (ac) [880, 1320].forEach((fq, i) => tone('triangle', fq, fq, .06, .05, i * .06));
      return S.k !== 'dart';
    }
  }
  return false;
}
function gunTarget(i, mine) {
  const T = GUN.tgts[i]; if (!T || T.down) return;
  T.down = 1; T.t = 0; if (mine && online()) netSend({ t: 'gun', e: 'tgt', i });
  if (ac) { tone('triangle', 1046, 1046, .08, .1); tone('triangle', 1568, 1568, .12, .08, .07); }
  if (!mine) return;
  T.disc.getWorldPosition(_gn2); confetti(_gn2.clone(), 20);
  if (GUN.tgts.every(x => x.down)) { brBig('🎯 ALL 5! SHARPSHOOTER! 🎯', 2.5); setTimeout(() => { if ($('brBig').textContent.includes('SHARPSHOOTER')) brBig(''); }, 2600); confetti(GUN_TGT.clone().add(ARENA).setY(1.6), 140); if (ac) [523, 659, 784, 1046].forEach((f, k) => tone('triangle', f, f, .2, .14, k * .1)); }
}
function gunDuck() {   // 🦆 SECRET
  GUN.duck.visible = false; GUN.duckT = tAll + 20; GUN.rainbow = true;
  if (ac) { tone('square', 700, 900, .08, .1); tone('square', 900, 600, .12, .1, .1); }
  confetti(GUN.duck.position.clone().add(ARENA), 60, [0xffd84a, 0xff8a3d, 0xffffff]);
  plSecret('duck', '🦆 SECRET: QUACK! You shot the rubber duck! Your darts and rockets are now RAINBOW. 🌈');
}

/* ---------- every frame ---------- */
function gunHolding() { return !!(GUN.pc || GUN.held[0] || GUN.held[1]); }
function stepGuns(dt) {
  if (!AR.ready) return;
  if (!GUN.ready) {   // projectiles don't bump into your own paws or body
    for (const b of [...(AR.pawB || []), AR.bodyB]) if (b) for (let j = 0; j < b.numColliders(); j++) b.collider(j).setCollisionGroups(0x0001fffd);
    GUN.ready = true;
  }
  const here = state.area === 'arena' && state.mode === 'play' && !(typeof PT !== 'undefined' && PT.inside);
  if (!here && gunHolding()) { [GUN.pc, ...GUN.held].forEach(G2 => G2 && gunPut(G2, true)); }
  if (GUN.duckT && tAll > GUN.duckT) { GUN.duckT = 0; GUN.duck.visible = true; }
  if (GUN.duck.visible && here) GUN.duck.rotation.y = Math.sin(tAll * .7) * .4;
  // held blasters: follow the paw (or the camera), fire, reload, kick back
  const vr = state.xr || sim.on;
  for (const G2 of [GUN.pc, GUN.held[0], GUN.held[1]]) {
    if (!G2) continue; const m = G2.m, u = m.userData, T = GUN_TYPES[G2.k];
    if (G2.h) { if (!G2.h.tracked) continue; m.position.copy(G2.h.pos); G2.h.paw.getWorldQuaternion(m.quaternion); m.quaternion.multiply(GUN_TILT); m.scale.setScalar(BM.sc || 1); }
    else { camera.updateMatrixWorld(); camera.localToWorld(m.position.set(.24, -.24, -.5)); camera.getWorldQuaternion(m.quaternion); m.scale.setScalar(.85); m.visible = !state.third; }
    G2.cd -= dt;
    if (G2.rl > 0) { G2.rl -= dt; u.spin = Math.min(1, u.spin + dt * 1.4); if (G2.rl <= 0) { G2.rl = 0; G2.ammo = T.mag; G2.scr.userData.draw(G2.ammo, T.mag); m.traverse(c => { if (c.userData.load) c.visible = true; }); if (ac) tone('square', 1200, 1500, .05, .06); } }
    else u.spin = 0;
    const want = G2.h ? !!BM.trig[G2.h.i] : (GUN.mouse || GUN.touch || !!state.keys.KeyC) && !(typeof TV !== 'undefined' && TV.open);
    if (want && G2.cd <= 0 && (T.auto || !G2.was)) gunFire(G2);
    else if (want && !G2.was && G2.rl > 0 && ac) tone('square', 2000, 1900, .02, .04);   // click: reloading
    G2.was = want;
    u.rec = Math.max(0, u.rec - dt * 7); u.inner.position.set(0, 0, u.rec * .05); u.inner.rotation.set(u.rec * .35, 0, u.spin * Math.PI * 2);
    u.fl.material.opacity = Math.max(0, u.fl.material.opacity - dt * 14); u.fl.scale.setScalar(.6 + u.fl.material.opacity);
    if (u.fan) u.fan.rotation.z += dt * (want ? 40 : 3);
  }
  if (online() && gunHolding() && (GUN.holdT -= dt) < 0) { GUN.holdT = 2.5; gunSay(true); }
  // the fire button on phones
  if (GUN.btn) { const show = here && IS_TOUCH && !state.xr && !!GUN.pc ? 'block' : 'none'; if (GUN.btn.style.display !== show) GUN.btn.style.display = show; }
  // flying shots
  for (let i = GUN.shots.length - 1; i >= 0; i--) {
    const S = GUN.shots[i], g = S.g; S.life -= dt;
    if (S.life <= 0) { gunEnd(S, S.k === 'rkt' || S.k === 'bub'); continue; }
    if (S.stuck) { if (S.life < .5) g.scale.setScalar(Math.max(.01, S.life / .5)); continue; }
    if (S.body) {   // Rapier shot (yours): read where physics put it
      const t = S.body.translation(), lv = S.body.linvel(); _gn1.set(t.x, t.y, t.z).add(ARENA); const sp = Math.hypot(lv.x, lv.y, lv.z);
      const turn = S.v.dot(_gn2.set(lv.x, lv.y, lv.z)) / Math.max(1e-6, S.v.length() * sp);   // < 1 = it bounced off something
      const hitSoft = sp > 3 && gunSweep(S, g.position, _gn1, S.k === 'dart' ? .04 : .03);
      g.position.copy(_gn1); S.v.set(lv.x, lv.y, lv.z);
      if (sp > 1.5) g.quaternion.setFromUnitVectors(_gnZ, _gn3.copy(S.v).normalize().negate());
      const bonk = S.sp > 4 && (S.k === 'splat' ? sp < S.sp * .85 || turn < .97 || g.position.y - ARENA.y < .03 : sp < S.sp * .6 || turn < .85); S.sp = sp;
      if (S.k === 'splat' && (hitSoft || bonk)) {
        const h = !hitSoft && pawHit(g.position, .09); let n = null;
        if (h) { n = h.n; g.position.addScaledVector(n, -h.d); } else if (!hitSoft && g.position.y - ARENA.y < .1) { n = _gnUp.clone(); g.position.y = ARENA.y; }
        gunEnd(S, true, n); continue; }
      if (S.k === 'dart') {
        if (hitSoft) { S.body.setLinvel({ x: -lv.x * .2, y: 1, z: -lv.z * .2 }, true); }
        if (bonk) { const h = pawHit(g.position, .07); if (h && Math.abs(h.n.y) < .75 && sp > .1) {   // thwock! the suction cup sticks to the wall
          AR.world.removeRigidBody(S.body); S.body = null; S.stuck = true; S.life = 6; g.quaternion.setFromUnitVectors(_gnZ, h.n); g.position.addScaledVector(h.n, .02 - h.d);
          if (online()) netSend({ t: 'gun', e: 'stick', id: S.id, p: [r3(g.position.x), r3(g.position.y), r3(g.position.z)], n: [r3(h.n.x), r3(h.n.y), r3(h.n.z)] });
          if (ac) tone('sine', 400, 900, .05, .06); } }
      }
      continue;
    }
    // simple flight (bubbles, rockets and everyone else's shots)
    if (S.k === 'bub') { S.v.multiplyScalar(Math.exp(-dt * 1.1)); S.v.y += (.35 + Math.sin(tAll * 2 + S.ph) * .3) * dt; S.b.scale.set(S.r * (1 + Math.sin(tAll * 9 + S.ph) * .06), S.r * (1 - Math.sin(tAll * 9 + S.ph) * .06), S.r); }
    else if (S.k === 'rkt') { S.v.multiplyScalar(1 + dt * 1.2); if (S.v.length() > 24) S.v.setLength(24); g.rotateZ(dt * 9); S.fl.scale.set(1, 1, .7 + Math.random() * .6); if ((S.puffT -= dt) < 0) { S.puffT = .03; gunPuff(_gn1.copy(g.position).addScaledVector(S.v, -.012), 'smoke', .05, .9, .4); } }
    else S.v.y -= G * dt;
    _gn1.copy(g.position); g.position.addScaledVector(S.v, dt);
    if (S.k !== 'rkt' && S.k !== 'bub' && S.v.lengthSq() > 1) g.quaternion.setFromUnitVectors(_gnZ, _gn3.copy(S.v).normalize().negate());
    const r = S.k === 'bub' ? S.r : S.k === 'rkt' ? .1 : .04;
    const wall = pawHit(g.position, r) || (g.position.y < r ? { n: _gnUp.clone(), d: g.position.y } : null);
    let hit = !!wall;
    if (S.mine && !hit) {
      hit = gunSweep(S, _gn1.clone(), g.position, r);
      if (!hit) for (const D of PGND.dyn) { const t = D.b.translation(); if (Math.hypot(t.x + ARENA.x - g.position.x, t.y + ARENA.y - g.position.y, t.z + ARENA.z - g.position.z) < D.r + r) {
        hit = true;
        if (S.k === 'bub') { nbClaim(D.ne); if (D.b.bodyType() === AR.R.RigidBodyType.Dynamic) { const lv = D.b.linvel(); D.b.setLinvel({ x: lv.x + S.v.x * .3, y: lv.y + 1.6, z: lv.z + S.v.z * .3 }, true); } }
        break; } }
    }
    if (hit) {
      if (!S.mine && S.k !== 'bub') { S.life = Math.min(S.life, .15); S.v.multiplyScalar(.2); continue; }   // ghost: the shooter tells us how it ended
      gunEnd(S, true, S.k === 'splat' && wall ? wall.n : null);
    }
  }
  // splats grow in, then slowly fade
  for (let i = GUN.splats.length - 1; i >= 0; i--) { const S = GUN.splats[i]; S.t += dt; S.m.scale.setScalar(S.s * Math.min(1, S.t * 12)); if (S.t > 40) { S.m.material = S.m.material; S.m.scale.multiplyScalar(Math.max(0, 1 - (S.t - 40) / 2)); if (S.t > 42) { scene.remove(S.m); GUN.splats.splice(i, 1); } } }
  // puffs, drops, blasters flying home
  for (let i = GUN.fx.length - 1; i >= 0; i--) {
    const F = GUN.fx[i]; F.t += dt;
    if (F.kind === 'home') {
      const a = Math.min(1, F.t / .45), e = a * a * (3 - 2 * a); F.slot.m.getWorldPosition(_gn1); F.slot.m.getWorldQuaternion(_gnq);
      F.m.position.lerpVectors(F.from, _gn1, e); F.m.position.y += Math.sin(a * Math.PI) * .4; F.m.quaternion.slerpQuaternions(F.q0, _gnq, e); F.m.scale.setScalar(1);
      if (a >= 1) { scene.remove(F.m); F.slot.m.visible = true; GUN.fx.splice(i, 1); if (ac && here) tone('triangle', 1200, 1200, .04, .04); }
      continue;
    }
    const a = F.t / F.life; if (a >= 1) { scene.remove(F.m); F.m.material.dispose(); GUN.fx.splice(i, 1); continue; }
    if (F.kind === 'smoke') { F.v.multiplyScalar(Math.exp(-dt * 2)); F.v.y += dt * .4; F.m.scale.setScalar(F.s * (1 + a * 3)); F.m.material.opacity = .45 * (1 - a); }
    else { F.v.y -= G * .5 * dt; F.m.material.opacity = 1 - a; F.m.scale.setScalar(F.s * (1 - a * .5)); }
    F.m.position.addScaledVector(F.v, dt);
  }
  // targets flip down, pop back up a few seconds later
  for (const T of GUN.tgts) {
    if (T.down) { T.t += dt; T.hinge.rotation.x = -Math.min(1, T.t / .18) * Math.PI / 2 + (T.t < .35 && T.t > .18 ? Math.sin((T.t - .18) * 40) * .08 : 0); if (T.t > 4) { T.down = 0; T.t = 0; } }
    else if (T.hinge.rotation.x < 0) T.hinge.rotation.x = Math.min(0, T.hinge.rotation.x + dt * 6);
  }
  // 🚀 secret: a real rocket jump
  if (GUN.rjT && tAll < GUN.rjT) { headWorld(_gn1); if (_gn1.y - ARENA.y > 4.5) { GUN.rjT = 0; plSecret('rjump', '🚀 SECRET: ROCKET JUMP! You blasted yourself into the sky with your own rocket!'); } }
  // the shooter's racks in other people's paws
  for (const [, f] of MP.others) if (f.guns) f.guns.forEach(gm => { if (!gm) return; const u = gm.userData; u.rec = Math.max(0, u.rec - dt * 7); u.inner.position.z = u.rec * .05; u.inner.rotation.x = u.rec * .35; u.fl.material.opacity = Math.max(0, u.fl.material.opacity - dt * 14); });
}

/* ---------- multiplayer ---------- */
function gunNet(d) {
  const f = MP.others.get(d.from);
  if (d.e === 'hold' && f && f.paws) {
    f.guns = f.guns || [null, null];
    for (let i = 0; i < 2; i++) {
      const k = (d.a || [])[i] || '';
      if (f.guns[i] && f.guns[i].userData.k === k) continue;
      if (f.guns[i]) { f.guns[i].parent && f.guns[i].parent.remove(f.guns[i]); f.guns[i] = null; }
      if (GUN_TYPES[k]) { const m = gunModel(k); m.quaternion.copy(GUN_TILT); if (i === 0) m.scale.x = -1; f.paws[i].add(m); f.guns[i] = m; }
    }
  } else if (d.e === 'shot') {
    if (state.area !== 'arena') return;
    gunShot(d.k, V(...d.p), V(...d.v), d.id, false, d.c);
    gunSfx(d.k, V(...d.p));
    if (f && f.guns) { const gm = f.guns[1] || f.guns[0]; if (gm) { gm.userData.rec = 1; gm.userData.fl.material.opacity = 1; } }
  } else if (d.e === 'end') {
    const S = GUN.ghosts.get(d.id); if (!S) return; S.g.position.set(...d.p); gunEnd(S, true, d.n ? V(...d.n) : null);
  } else if (d.e === 'stick') {
    const S = GUN.ghosts.get(d.id); if (!S) return; S.g.position.set(...d.p); S.stuck = true; S.life = 6; S.g.quaternion.setFromUnitVectors(_gnZ, V(...d.n));
  } else if (d.e === 'tgt') gunTarget(d.i, false);
}

/* ---------- PC + phone controls ---------- */
(() => {
  // with a blaster in your paw, click shoots instead of punching / grabbing (capture = we go first)
  canvas.addEventListener('pointerdown', e => {
    if (state.xr || !GUN.pc || e.button !== 0 || state.mode !== 'play') return;
    if (!state.touch && e.pointerId !== 999 && document.pointerLockElement !== canvas) return;
    if (state.touch && e.pointerId !== 999) return;   // a finger on the screen = looking around
    GUN.mouse = true; e.stopImmediatePropagation();
  }, true);
  addEventListener('pointerup', e => { if (e.button === 0) GUN.mouse = false; });
  addEventListener('blur', () => { GUN.mouse = GUN.touch = false; });
  const st = document.createElement('style');
  st.textContent = '#gunFire{position:fixed;right:96px;bottom:250px;z-index:55;width:78px;height:78px;border-radius:50%;border:0;font-size:38px;background:#ffd25a;box-shadow:0 4px 14px rgba(0,0,0,.4);display:none;touch-action:none;user-select:none}';
  document.head.appendChild(st);
  const b = document.createElement('button'); b.id = 'gunFire'; b.textContent = '🔫'; document.body.appendChild(b); GUN.btn = b;
  b.addEventListener('pointerdown', e => { e.preventDefault(); audioOn(); GUN.touch = true; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, () => { GUN.touch = false; }));
})();
window.__kg.guns = { GUN, gunTake, gunPut, gunFire, gunDesk, gunGrab, gunDrop, gunTarget, gunNet };
