/* ======================================================================
   ⚔️ PVP ARENA, behind the Physics Playground (walk past the Artifact to the back edge of the Slicing Yard).
   A walkway leads to a stone doorway (not a portal). Cross the glowing RED LINE = PVP MODE: you can be KILLED.
   Walk back over the line = safe again. Inside:
   - ❤️ 100 health. Friends in the arena can hurt you, you can hurt them. Die = you pop back outside the line.
   - Your own powers are switched off in there (fair fight). You carry ONE item at a time (grab a new one = the old one drops).
   - Loot pads: 🗡️ swords, 🔫 pistols, 💥 shotguns, 🎯 rifles, 💣 grenades, and a RARE 📺 MOD CHIP (one TV/Berry menu mod for 25 s).
     Taken loot comes back after 15 s.
   - Alone? Two test dummies stand in there to blast.
   Controls: VR grip = take/hold, trigger = shoot / swing, let go of a grenade = throw. PC/phone: E (✋) = take/drop,
   click (⚔️ Use) = shoot / swing / throw.
   Net: t:'pv' e: in / take / hit / kill / shot. New loot: add to PV_W (and PV_POOL).
   ====================================================================== */
const PV_C = V(0, 0, -29), PV_R = 8, PV_LINE_Z = -21.4;   // arena-local
const PV = { in: false, hp: 100, item: null, pads: [], pvOthers: new Set(), chip: null, chipT: 0, cd: 0, trig: false, ammo: 0, swingT: 9, gren: [], fx: [], dummies: [], deadT: 0, hudK: '', told: false };
const PV_W = {
  sword: { n: '🗡️ Sword', melee: 1, dmg: 40, rate: .45 },
  pistol: { n: '🔫 Pistol', gun: 1, dmg: 20, rate: .3, spread: .012, pellets: 1, ammo: 12, col: 0x3fb2ff },
  shotgun: { n: '💥 Shotgun', gun: 1, dmg: 9, rate: .85, spread: .07, pellets: 7, ammo: 6, col: 0x9a6bff },
  rifle: { n: '🎯 Rifle', gun: 1, dmg: 12, rate: .12, spread: .02, pellets: 1, ammo: 30, col: 0xffb020, auto: 1 },
  gren: { n: '💣 Grenade', thrown: 1, dmg: 85 },
  chip: { n: '📺 MOD CHIP', chip: 1 }
};
const PV_POOL = ['sword', 'sword', 'pistol', 'pistol', 'shotgun', 'rifle', 'gren', 'gren'];
const PV_CHIPS = [['speed', '⚡ SPEEDSTER'], ['holy', '🗡️ THE HOLY SWORD'], ['expo', '💠 EXPOSITION'], ['nograv', '🪐 NO GRAVITY']];
const _pv1 = V(), _pv2 = V(), _pv3 = V(), _pvq = new THREE.Quaternion();
const pvW = (lx, ly, lz) => V(lx, ly, lz).add(ARENA);   // arena-local -> world
/* ---------- the arena: walkway, doorway, red line, round stone floor, low wall ---------- */
const PVM = (() => {
  const g = new THREE.Group(); arena.add(g);
  const stone = smat(0x8d8478, { roughness: .9, flatShading: true }), dark = smat(0x3a3430, { roughness: .8 }), sand = smat(0xb59c7a, { roughness: .95 }), red = new THREE.MeshBasicMaterial({ color: 0xff2030 });
  // walkway from the yard's back edge to the doorway
  part(new THREE.BoxGeometry(2.6, .3, 3.6), stone, 0, -.15, -19.8, g); addCol({ t: 0, x: ARENA.x, y: -.15, z: ARENA.z - 19.8, hx: 1.3, hy: .15, hz: 1.8, tag: 'rock' });
  // the round floor (sand with a red ring) + one big collider
  const fl = part(new THREE.CylinderGeometry(PV_R + .4, PV_R + .2, .5, 48), sand, PV_C.x, -.25, PV_C.z, g); fl.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.55, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9a1020 })); ring.position.set(PV_C.x, .01, PV_C.z); g.add(ring);
  addCol({ t: 1, x: ARENA.x + PV_C.x, z: ARENA.z + PV_C.z, cy: -.25, hy: .25, r: PV_R + .4, tag: 'rock' });
  // the wall: stone blocks all the way round, with a gap facing the doorway
  const N = 28;
  for (let i = 0; i < N; i++) {
    const a = (i + .5) / N * Math.PI * 2, x = PV_C.x + Math.sin(a) * (PV_R + .2), z = PV_C.z + Math.cos(a) * (PV_R + .2);
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < .16) continue;   // the entrance gap (toward +Z, the yard)
    const w = part(new THREE.BoxGeometry(1.75, 1.2, .5), i % 2 ? stone : dark, x, .6, z, g); w.rotation.y = a;
    addCol({ t: 0, x: ARENA.x + x, y: .6, z: ARENA.z + z, hx: .9, hy: .6, hz: .25, yaw: a, tag: 'rock' });
  }
  // the doorway (two pillars + a beam with a sign) where the walkway meets the arena
  [-1.35, 1.35].forEach(x => { part(new THREE.BoxGeometry(.4, 3, .5), dark, x, 1.5, -21.6, g); addCol({ t: 0, x: ARENA.x + x, y: 1.5, z: ARENA.z - 21.6, hx: .2, hy: 1.5, hz: .25, tag: 'rock' }); });
  part(new THREE.BoxGeometry(3.1, .45, .55), dark, 0, 3.15, -21.6, g);
  const sign = sprite('⚔️ PVP ARENA', 2.2, '#ff4050', 60); sign.position.set(0, 3.75, -21.4); g.add(sign);
  const warn = sprite('cross the red line = you can be KILLED', 2.4, '#ffffff', 40); warn.position.set(0, 2.55, -21.25); warn.scale.multiplyScalar(.7); g.add(warn);
  // 🟥 the red line on the floor
  const line = new THREE.Mesh(new THREE.BoxGeometry(2.6, .03, .12), red); line.position.set(0, .02, PV_LINE_Z); g.add(line);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff2030, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.set(0, .025, PV_LINE_Z); g.add(glow);
  // torches on the wall
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * Math.PI * 2 + .3, x = PV_C.x + Math.sin(a) * (PV_R - .1), z = PV_C.z + Math.cos(a) * (PV_R - .1); part(new THREE.CylinderGeometry(.04, .05, .5, 6), dark, x, 1.45, z, g); const f = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff8a20 })); f.position.set(x, 1.78, z); g.add(f); }
  // loot pads: one in the middle, 8 around it
  const padM = smat(0x2b2f36, { metalness: .5, roughness: .4 });
  const spots = [[0, 0]].concat(Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2 + .2; return [Math.sin(a) * 5, Math.cos(a) * 5]; }));
  spots.forEach(([x, z], i) => { part(new THREE.CylinderGeometry(.32, .36, .06, 20), padM, PV_C.x + x, .03, PV_C.z + z, g); PV.pads.push({ i, x: PV_C.x + x, z: PV_C.z + z, n: 1, type: null, m: null, t: 0 }); });
  return { g, glow };
})();
function pvHash(i, n) { const s = Math.sin(i * 91.7 + n * 47.3) * 43758.5453; return s - Math.floor(s); }
function pvPadFill(P) {   // what's on a pad: same for everyone in the room (pad number + how many times it was taken)
  const r = pvHash(P.i, P.n);
  P.type = r < .08 ? 'chip' : PV_POOL[Math.floor(pvHash(P.i + 17, P.n) * PV_POOL.length)];
  if (P.m) PVM.g.remove(P.m);
  P.m = pvModel(P.type); P.m.position.set(P.x, .55, P.z); PVM.g.add(P.m);
}
function pvModel(type) {
  if (type === 'chip') {   // a tiny glowing TV full of static
    const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.2, .15, .12), smat(0x7a4a26, { roughness: .5 })); g.add(b);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(.15, .11), new THREE.MeshBasicMaterial({ map: TVS.t })); s.position.z = .061; g.add(s);
    [-1, 1].forEach(k => { const a = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .12, 5), smat(0xdddddd)); a.position.set(k * .03, .12, 0); a.rotation.z = -k * .4; g.add(a); });
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x7af0ff, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(.6); g.add(halo);
    return g;
  }
  const m = (type === 'sword' ? BRM.sword : BRM[type]).clone(); const g = new THREE.Group(); g.add(m); return g;
}
function pvTake(P, send) { if (P.m) PVM.g.remove(P.m); P.m = null; const type = P.type; P.type = null; P.t = 15; P.n++; if (send) netSend({ t: 'pv', e: 'take', i: P.i }); return type; }
/* ---------- HUD ---------- */
(() => {
  const st = document.createElement('style'); st.textContent = `#pvHud{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:40;display:none;font:700 17px Fredoka,system-ui,sans-serif;color:#fff;background:rgba(120,0,16,.75);padding:6px 16px;border-radius:14px;pointer-events:none;text-align:center}
  #pvHud .bar{width:200px;height:12px;border-radius:7px;background:rgba(0,0,0,.45);margin:4px auto 0;overflow:hidden}#pvHud .bar i{display:block;height:100%;background:#5fd94a;border-radius:7px;transition:width .15s}`;
  document.head.appendChild(st); const d = document.createElement('div'); d.id = 'pvHud'; d.innerHTML = '<div id="pvTxt"></div><div class="bar"><i id="pvHp"></i></div>'; document.body.appendChild(d);
})();
function pvHud() {
  const k = PV.in ? `${Math.ceil(PV.hp)}|${PV.item || ''}|${PV.ammo}|${PV.chip || ''}` : '';
  if (k === PV.hudK) return; PV.hudK = k;
  $('pvHud').style.display = PV.in && !state.xr ? 'block' : 'none'; if (!PV.in) return;
  const W = PV.item ? PV_W[PV.item] : null;
  $('pvTxt').textContent = `⚔️ PVP  ❤️ ${Math.ceil(PV.hp)}   ${W ? W.n + (W.gun ? ' ' + PV.ammo : '') : '✋ empty'}${PV.chip ? '   📺 ' + PV.chip : ''}`;
  $('pvHp').style.width = Math.max(0, PV.hp) + '%'; $('pvHp').style.background = PV.hp > 50 ? '#5fd94a' : PV.hp > 25 ? '#ffd25a' : '#ff4f4f';
}
/* ---------- in / out (the red line) ---------- */
function pvLocal(out) { headWorld(out); return out.sub(ARENA); }
function pvInside(l) { return state.area === 'arena' && l.z < PV_LINE_Z && Math.hypot(l.x - PV_C.x, l.z - PV_C.z) < PV_R + 2.5 && l.y > -3; }
function pvEnter() {
  PV.in = true; PV.hp = 100; PV.hudK = 'x';
  if (DOM.phase === 'off') domSavePowers();   // fair fight: no powers in here (except a MOD CHIP you find)
  brBig('⚔️ PVP MODE ON', 1.8); setTimeout(() => { if ($('brBig').textContent.includes('PVP')) brBig(''); }, 1900);
  toast(state.xr ? '⚔️ PVP! You can be KILLED. Grip = grab loot, trigger = shoot/swing. One item at a time!' : '⚔️ PVP! You can be KILLED. E = grab loot, click = shoot/swing. One item at a time!', 6);
  if (ac) { tone('sawtooth', 110, 220, .4, .12); [440, 330].forEach((f, i) => tone('square', f, f, .15, .08, .1 + i * .15)); }
  netSend({ t: 'pv', e: 'in', on: 1 });
  if (!online() && AV.tpl && !PV.dummies.some(rd => RD.list.includes(rd))) {   // alone: two test dummies to fight
    PV.dummies = [[-3, -3], [3, -3.5]].map(([x, z]) => { const rd = rdSpawnAt(pvW(PV_C.x + x, .06, PV_C.z + z), 0, { fur: pick(RD_FUR) }); rdTorsoFrame(rd); rdDraw(rd, 0); return rd; });
  }
}
function pvLeave(quiet) {
  if (!PV.in) return; PV.in = false; PV.hudK = 'x';
  pvDropItem(true); pvChipOff();
  if (DOM.phase === 'off') domRestorePowers();
  netSend({ t: 'pv', e: 'in', on: 0 });
  if (!quiet) toast('🛡️ Safe again (PVP off).', 2.5);
  PV.dummies.forEach(rd => { if (RD.list.includes(rd)) rdKill(rd); }); PV.dummies = [];
}
/* ---------- items: one at a time ---------- */
function pvGive(type) {
  if (type === 'chip') { pvChip(); return; }
  pvDropItem(true); PV.item = type; PV.ammo = PV_W[type].ammo || 0;
  if (PV.held) scene.remove(PV.held); PV.held = pvModel(type); scene.add(PV.held);
  if (ac) tone('triangle', 900, 1300, .12, .1); toast(`${PV_W[type].n}!`, 1.5);
}
function pvDropItem(silent) { if (PV.held) scene.remove(PV.held); PV.held = null; PV.item = null; PV.ammo = 0; if (!silent && ac) tone('sine', 600, 300, .1, .06); }
function pvChip() {
  pvChipOff(); const [k, n] = PV_CHIPS[Math.floor(Math.random() * PV_CHIPS.length)]; PV.chip = n; PV.chipK = k; PV.chipT = 25;
  if (k === 'nograv') BM.nograv = true; else { TV.on[k] = true; const m = TV_MODS.find(x => x.k === k); if (m && m.set) m.set(true, true); }
  brBig(`📺 MOD CHIP: ${n}!`, 2); setTimeout(() => { if ($('brBig').textContent.includes('CHIP')) brBig(''); }, 2100); sfxChoir();
  toast(`📺 RARE! ${n} for 25 seconds!`, 4);
}
function pvChipOff() {
  if (!PV.chip) return; const k = PV.chipK; PV.chip = null; PV.chipK = null;
  if (k === 'nograv') BM.nograv = false; else { TV.on[k] = false; const m = TV_MODS.find(x => x.k === k); if (m && m.set) m.set(false, true); }
}
function pvNearPad(p, r) { let best = null, bd = r; for (const P of PV.pads) { if (!P.type) continue; const d = Math.hypot(P.x + ARENA.x - p.x, P.z + ARENA.z - p.z); if (d < bd && Math.abs(p.y - .55) < 1.6) { bd = d; best = P; } } return best; }
function pvGrab(h) {   // VR grip (from 99-tv-menu tvGrab)
  if (!PV.in || !h.tracked) return false;
  if (PV.item === 'gren' && h.i === 1) return true;   // already squeezing your grenade
  const P = pvNearPad(h.pos, .35); if (!P) return false;
  pvGive(pvTake(P, true)); buzz(h, .7, 50); return true;
}
function pvRelease(h) {   // VR: letting go of a grenade throws it
  if (!PV.in || h.i !== 1 || PV.item !== 'gren') return false;
  pvThrowGren(h.pos.clone(), (h.vel || V()).clone().multiplyScalar(1.5)); return true;
}
function pvDesk() {   // PC / phone: E
  if (!PV.in) return false;
  headWorld(_pv1); const P = pvNearPad(_pv1, 1.7);
  if (P) { pvGive(pvTake(P, true)); return true; }
  if (PV.item) { pvDropItem(false); toast('✋ Dropped it.', 1.2); return true; }
  return false;
}
/* ---------- using items ---------- */
function pvAim(o, d) { tvAim(o, d); }
function pvTargets() {   // friends who are in PVP, plus the dummies
  const L = []; for (const [id, f] of MP.others) if (PV.pvOthers.has(id) && f.head) L.push({ id, p: f.head.position }); return L;
}
function pvUse() {
  if (!PV.in || !PV.item || PV.cd > 0 || PV.deadT > 0) return;
  const W = PV_W[PV.item];
  if (W.gun) {
    PV.cd = W.rate; pvAim(_pv1, _pv2);
    for (let k = 0; k < W.pellets; k++) {
      const d = _pv3.copy(_pv2).add(V((Math.random() - .5) * 2 * W.spread, (Math.random() - .5) * 2 * W.spread, (Math.random() - .5) * 2 * W.spread)).normalize();
      const hit = pvRay(_pv1, d, 40), end = _pv1.clone().addScaledVector(d, hit.t);
      pvTracer(_pv1.clone(), end, W.col); netSend({ t: 'pv', e: 'shot', a: [r3(_pv1.x), r3(_pv1.y), r3(_pv1.z)], b: [r3(end.x), r3(end.y), r3(end.z)], c: W.col });
      if (hit.id) { const dmg = W.dmg * (hit.head ? 1.6 : 1); netSend({ t: 'pv', e: 'hit', to: hit.id, dmg, w: PV.item }); confetti(end, 6, [0xff4f4f, 0xffffff]); }
      else if (hit.rd) { const g = hit.part; if (g && hit.rd.G[g] && !hit.rd.G[g].ripped && Math.random() < .5) rdRip(hit.rd, g); hit.rd.P.forEach(q => { if (q.p.distanceTo(end) < .3) q.o.copy(q.p).addScaledVector(d, -.05); }); hit.rd.asleep = false; hit.rd.stand = 0; }
    }
    if (ac) { tone('square', PV.item === 'shotgun' ? 300 : 900, 120, .1, .1); noiseHit(ac.currentTime, .1, .2, 'bandpass', 1600, 1); }
    buzz(hands[1], .7, 40);
    if (--PV.ammo <= 0) { toast('🙅 Out of ammo! Go find more.', 2); pvDropItem(true); }
  } else if (W.melee) {
    PV.cd = W.rate; PV.swingT = 0; tvSwingSfx(false);
    if (!(state.xr || sim.on)) pvMelee(null);   // PC: a swing hits whatever is in front of you
  } else if (W.thrown && !(state.xr || sim.on)) { headWorld(_pv1); camera.getWorldDirection(_pv2); pvThrowGren(_pv1.clone().addScaledVector(_pv2, .4), _pv2.clone().multiplyScalar(11).add(V(0, 3, 0))); }
}
function pvRay(o, d, maxD) {
  let best = { t: maxD };
  for (const T of pvTargets()) for (const [dy, r, head] of [[0, .19, 1], [-.3, .24, 0], [-.55, .22, 0]]) {
    _pv3.copy(T.p).setY(T.p.y + dy).sub(o); const t = _pv3.dot(d); if (t < 0 || t > best.t) continue;
    if (_pv3.lengthSq() - t * t < r * r) best = { t, id: T.id, head: !!head };
  }
  for (const rd of PV.dummies) if (RD.list.includes(rd)) rd.P.forEach((q, i) => { _pv3.subVectors(q.p, o); const t = _pv3.dot(d); if (t < 0 || t > best.t) return; if (_pv3.lengthSq() - t * t < q.r * q.r) best = { t, rd, part: i === 6 ? 'head' : (i === 7 || i === 9) ? 'armL' : (i === 8 || i === 10) ? 'armR' : null }; });
  for (let s = .3; s < best.t; s += .35) if (pawHit(_pv3.copy(o).addScaledVector(d, s), .02)) return { t: s };   // walls stop bullets
  return best;
}
function pvMelee(seg) {   // sword: VR = the blade segment, PC = a cone in front of you
  const W = PV_W.sword;
  for (const T of pvTargets()) {
    let hit = false;
    if (seg) hit = segPt(T.p, seg[0], seg[1]) < .25 || segPt(_pv3.copy(T.p).setY(T.p.y - .35), seg[0], seg[1]) < .28;
    else { headWorld(_pv1); camera.getWorldDirection(_pv2); _pv3.subVectors(T.p, _pv1); const dd = _pv3.length(); hit = dd < 1.7 && _pv3.normalize().dot(_pv2) > .6; }
    if (hit && tAll - (PV.meleeT || 0) > .35) { PV.meleeT = tAll; netSend({ t: 'pv', e: 'hit', to: T.id, dmg: W.dmg, w: 'sword' }); confetti(T.p.clone(), 10, [0xff4f4f, 0xffffff]); tvClang(.5); }
  }
  for (const rd of PV.dummies) if (RD.list.includes(rd)) {
    if (seg) tvCutRagdoll(rd, seg[0], seg[1], .05, PV.swV || V());
    else { headWorld(_pv1); camera.getWorldDirection(_pv2); const a = _pv1.clone().addScaledVector(_pv2, .3), b = _pv1.clone().addScaledVector(_pv2, 1.6).add(V(0, -.25, 0)); tvCutRagdoll(rd, a, b, .15, _pv2.clone().multiplyScalar(6)); }
  }
}
function pvThrowGren(p, v) {
  pvDropItem(true);
  const m = BRM.gren.clone(); m.position.copy(p); scene.add(m); PV.gren.push({ m, v, t: 2.2, mine: true });
  if (ac) noiseHit(ac.currentTime, .15, .1, 'bandpass', 900, 1);
}
function pvStepGren(dt) {
  for (let i = PV.gren.length - 1; i >= 0; i--) {
    const g = PV.gren[i]; g.t -= dt; g.v.y -= G * dt; g.m.position.addScaledVector(g.v, dt); g.m.rotation.x += dt * 8;
    const hit = pawHit(g.m.position, .05); if (hit) { g.m.position.addScaledVector(hit.n, .05 - hit.d); const vn = g.v.dot(hit.n); if (vn < 0) g.v.addScaledVector(hit.n, -1.5 * vn).multiplyScalar(.5); }
    if (g.t > 0) continue;
    const p = g.m.position.clone(); scene.remove(g.m); PV.gren.splice(i, 1);
    bmBoom(p, 1.4, true); netSend({ t: 'bm', e: 'boom', p: [r3(p.x), r3(p.y), r3(p.z)], k: 1.4 }); tvBlast(p, 2.2);
    for (const T of pvTargets()) { const d = T.p.distanceTo(p); if (d < 3.2) netSend({ t: 'pv', e: 'hit', to: T.id, dmg: Math.round(PV_W.gren.dmg * (1 - d / 3.2)), w: 'gren' }); }
    headWorld(_pv1); const dm = _pv1.distanceTo(p); if (PV.in && dm < 3.2) pvHurt(PV_W.gren.dmg * (1 - dm / 3.2) * .6, null, 'gren');   // your own grenade hurts you too!
  }
}
function pvTracer(a, b, col) {
  const geo = new THREE.BufferGeometry().setFromPoints([a, b]), m = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 1 }));
  scene.add(m); PV.fx.push({ m, t: .12 });
}
/* ---------- getting hurt ---------- */
function pvHurt(dmg, by, w) {
  if (!PV.in || PV.deadT > 0) return;
  PV.hp -= dmg; tvRed(.3, 120); hands.forEach(h => buzz(h, .9, 90)); if (ac) { tone('square', 220, 90, .12, .12); noiseHit(ac.currentTime, .1, .15, 'lowpass', 900, .7); }
  if (state.xr) showVrToast(`❤️ ${Math.max(0, Math.ceil(PV.hp))}`, 1.2);
  if (PV.hp <= 0) pvDie(by, w);
}
function pvDie(by, w) {
  PV.deadT = 2; PV.hp = 0; const name = by ? (MP.others.get(by) || { name: 'Someone' }).name : 'your own grenade';
  brBig('💀 KILLED', 2); toast(`💀 Killed by ${name}!`, 3); tvRed(.6, 1500);
  headWorld(_pv1); rdBurst(_pv1.clone(), _xUP, 26, _pv1.y - state.bodyH);
  netSend({ t: 'pv', e: 'kill', by, w });
}
function pvRespawn() {   // back outside the red line, on the walkway
  pvLeave(true); brBig('');
  headWorld(_pv1); rig.position.x += ARENA.x - _pv1.x; rig.position.z += ARENA.z - 19.2 - _pv1.z; rig.position.y += state.bodyH + .05 - _pv1.y;
  state.vel.set(0, 0, 0); state.velBuf.length = 0; hands.forEach(h => { h.stuck = false; h.ready = false; });
  if (!state.xr) state.yaw = Math.PI;   // facing the arena
}
function pvNet(d) {
  if (d.e === 'in') { if (d.on) PV.pvOthers.add(d.from); else PV.pvOthers.delete(d.from); return; }
  if (d.e === 'take') { const P = PV.pads[d.i]; if (P && P.type) pvTake(P, false); return; }
  if (d.e === 'shot') { pvTracer(V(...d.a), V(...d.b), d.c || 0xffffff); return; }
  if (d.e === 'hit') { if (d.to === MP.me) pvHurt(+d.dmg || 0, d.from, d.w); return; }
  if (d.e === 'kill') { const f = MP.others.get(d.from), k = d.by === MP.me ? 'You' : d.by ? (MP.others.get(d.by) || { name: 'Someone' }).name : 'A grenade'; toast(`⚔️ ${k} took out ${f ? f.name : 'someone'}!`, 3); if (d.by === MP.me) sfxWin(); }
}
/* ---------- every frame ---------- */
function stepPvp(dt) {
  const here = state.area === 'arena';
  if (here) MP.others.forEach((f, id) => { if (!f.g.visible) PV.pvOthers.delete(id); });
  // pads refill + spin
  for (const P of PV.pads) { if (!P.type) { if ((P.t -= dt) <= 0 && here) pvPadFill(P); } else if (P.m) { P.m.rotation.y += dt * 1.5; P.m.position.y = .55 + Math.sin(tAll * 2 + P.i) * .05; } }
  PVM.glow.material.opacity = .2 + Math.sin(tAll * 4) * .1;
  for (let i = PV.fx.length - 1; i >= 0; i--) { const F = PV.fx[i]; F.t -= dt; F.m.material.opacity = Math.max(0, F.t / .12); if (F.t <= 0) { scene.remove(F.m); F.m.geometry.dispose(); PV.fx.splice(i, 1); } }
  pvStepGren(dt);
  if (state.mode !== 'play') return;
  // crossing the red line
  const l = pvLocal(_pv1), inside = pvInside(l);
  if (PV.deadT > 0) { if ((PV.deadT -= dt) <= 0) pvRespawn(); }
  else if (inside && !PV.in && DOM.phase === 'off') pvEnter();
  else if (!inside && PV.in) pvLeave(false);
  if (PV.chip && (PV.chipT -= dt) <= 0) { toast('📺 The mod chip ran out.', 2); pvChipOff(); }
  PV.cd = Math.max(0, PV.cd - dt);
  // the item in your paw
  if (PV.held) {
    const h = hands[1];
    if (state.xr || sim.on) {
      if (!h.tracked) PV.held.visible = false;
      else {
        PV.held.visible = true; PV.held.position.copy(h.pos); h.paw.getWorldQuaternion(PV.held.quaternion);
        if (PV.item === 'sword') { PV.held.rotateX(.9); PV.held.updateMatrixWorld(true); const a = PV.held.localToWorld(V(0, 0, -.1)), b = PV.held.localToWorld(V(0, 0, -.82)); PV.swV = b.clone().sub(PV.swB || b).multiplyScalar(1 / Math.max(dt, 1e-3)); PV.swB = b; if (PV.swV.length() > 2.2) pvMelee([a, b]); }
        else PV.held.rotateX(-.29);
      }
      const trig = !!BM.trig[1], W = PV_W[PV.item];
      if (W && W.gun && trig && (W.auto || !PV.trig)) pvUse();
      PV.trig = trig;
    } else {
      PV.held.visible = true; camera.updateMatrixWorld();
      const sw = PV.swingT < .3 ? Math.sin(PV.swingT / .3 * Math.PI) : 0; PV.swingT += dt;
      camera.localToWorld(PV.held.position.set(.22 - sw * .35, -.22 + sw * .1, -.45)); camera.getWorldQuaternion(PV.held.quaternion);
      if (PV.item === 'sword') PV.held.rotateX(.6 - sw * 1.6).rotateY(sw * .8);
      if (PV_W[PV.item] && PV_W[PV.item].auto && TV.mouse) pvUse();
    }
  }
  pvHud();
}
window.__kg.pv = { travel, RD, rig, PV, PVM, pvEnter, pvLeave, pvGive, pvUse, pvHurt, pvChip };
