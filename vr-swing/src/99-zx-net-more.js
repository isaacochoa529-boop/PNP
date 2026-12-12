
/* ======================================================================
   🌐 MORE SHARED STUFF (Isaiah: "make a ton of stuff server-sided")
   There's no real server: the room's host is the "server". Same rules as SHARED WORLD (32-shared-world.js):
   every thing has ONE owner who runs its physics and streams where it is; everyone else just glides it there.
   The host owns everything nobody touched. Touch / grab / bump something and it becomes yours.

   NB = shared Rapier bodies (any dynamic body in the yard's physics world):
     Physics Playground (bowling ball + pins, dominoes, crate tower, dome beach balls) and the party cake candles.
     nbReg(key, body, opt) registers one. Owner streams awake bodies ~15x a second ('nb' 'w').
     Not yours + its owner is moving it = kinematic, glides to the owner's pose.
     Not yours + resting = normal physics in your game, so your ball really knocks the pins over:
     the moment it starts moving in YOUR game you claim it (chain reactions stay shared). Paws touching it claim it too.
   RDN = shared ragdoll dummies (90-ragdolls.js, verlet, not Rapier):
     spawn / fix / clear / rips (head, arms, waist) are events; the owner streams every body ball,
     everyone else pins the balls to those spots. Grab / hammer / punch one = it's yours.
   Also shared: wrecking ball SWING, playground reset buttons, blowing out the cake candles.
   ====================================================================== */
const NB = { list: [], byKey: new Map(), pend: new Map(), t: 0 };
const _nx1 = V(), _nx2 = V(), _nxq = new THREE.Quaternion();
const nbOwn = E => E.own || 'host';
const nbMine = E => !online() || nbOwn(E) === MP.me;
function nbReg(key, b, o = {}) {
  const E = { key, b, r: o.r || .2, own: undefined, ov: 0, nt: null, np: null, nq: null, lose: o.lose || null, held: o.held || null, lastP: V(1e9, 0, 0) };
  NB.list.push(E); NB.byKey.set(key, E);
  const p = NB.pend.get(key); if (p) { NB.pend.delete(key); nbApplySnap(E, p); }
  return E;
}
function nbDrive(E) {   // the owner is moving it: it follows the network
  if (E.b.bodyType() === AR.R.RigidBodyType.KinematicPositionBased) return;
  E.b.setBodyType(AR.R.RigidBodyType.KinematicPositionBased, true);
  const t = E.b.translation(), r = E.b.rotation(); E.np = V(t.x, t.y, t.z); E.nq = new THREE.Quaternion(r.x, r.y, r.z, r.w);
}
function nbKin(E, on) {   // on = it stopped being yours. off = it's yours: real physics again.
  if (!AR.R || !E.b) return;
  if (on) { if (E.lose) E.lose(E); }
  else {
    if (E.held && E.held(E)) return;   // you're carrying it: it stays glued to your paw
    if (E.b.bodyType() !== AR.R.RigidBodyType.Dynamic) { E.b.setBodyType(AR.R.RigidBodyType.Dynamic, true); if (E.nv) E.b.setLinvel(E.nv, true); }
    E.nt = null;
  }
}
function nbClaim(E) {
  if (!E || !online() || nbOwn(E) === MP.me) return;
  E.ov = (E.ov || 0) + 1; E.own = MP.me; netSend({ t: 'nb', e: 'own', k: E.key, v: E.ov }); nbKin(E, false);
}
function nbRelease(E) { if (E && E.held && !E.held(E) && nbMine(E)) nbKin(E, false); }   // let go of a held one: back to real physics
function nbPack(E) { const t = E.b.translation(), r = E.b.rotation(), v = E.b.linvel(); return [E.key, r4(t.x), r4(t.y), r4(t.z), r4(r.x), r4(r.y), r4(r.z), r4(r.w), r4(v.x), r4(v.y), r4(v.z)]; }
function nbApplySnap(E, a) {   // [own, ov, x,y,z, qx,qy,qz,qw]
  E.own = a[0]; E.ov = a[1];
  E.b.setTranslation({ x: a[2], y: a[3], z: a[4] }, true); E.b.setRotation({ x: a[5], y: a[6], z: a[7], w: a[8] }, true);
  E.nt = null; E.b.setLinvel({ x: 0, y: 0, z: 0 }, true); E.b.setAngvel({ x: 0, y: 0, z: 0 }, true);
  if (!nbMine(E)) nbKin(E, true); else nbKin(E, false);
}
function nbSnap(conn) {
  const o = NB.list.map(E => { const t = E.b.translation(), r = E.b.rotation(); return [E.key, nbOwn(E), E.ov || 0, r4(t.x), r4(t.y), r4(t.z), r4(r.x), r4(r.y), r4(r.z), r4(r.w)]; });
  for (let i = 0; i < o.length; i += 40) conn.send({ t: 'nb', e: 'snap', o: o.slice(i, i + 40) });
  const ds = RD.list.filter(rd => rd.nid && !rd.home).map(rd => ({ id: rd.nid, f: rd.look.fur, b: [r4(rd.P[0].p.x), r4(rd.floor), r4(rd.P[0].p.z)], y: rd.yaw || 0, own: rdOwn(rd), ov: rd.ov || 0 }));
  if (ds.length) conn.send({ t: 'rd', e: 'snap', list: ds });
}
function nbDropOwner(id) {
  for (const E of NB.list) if (E.own === id) { E.own = 'host'; if (MP.host) nbKin(E, false); }
  for (const rd of RD.list) if (rd.own === id) { rd.own = 'host'; if (MP.host) rdBecameMine(rd); }
}
function nbReassert() {   // after joining / leaving a room
  if (!online()) { NB.list.forEach(E => { E.own = undefined; E.ov = 0; E.nt = null; nbKin(E, false); }); RD.list.forEach(rd => { rd.own = undefined; rd.ov = 0; rdUnpin(rd); }); return; }
  NB.list.forEach(E => { if (nbMine(E)) nbKin(E, false); });
}
function nbNet(d) {
  if (d.e === 'w') {
    for (const a of d.o || []) { const E = NB.byKey.get(a[0]); if (!E || nbMine(E)) continue; E.nt = { p: V(a[1], a[2], a[3]), q: new THREE.Quaternion(a[4], a[5], a[6], a[7]) }; E.ntT = tAll; E.nv = { x: a[8], y: a[9], z: a[10] }; }
  } else if (d.e === 'own') {
    const E = NB.byKey.get(d.k); if (!E) return; const v = E.ov || 0;
    if (d.v > v || (d.v === v && String(d.from) < String(nbOwn(E)))) { const was = nbMine(E); E.ov = d.v; E.own = d.from; if (was) nbKin(E, true); }
  } else if (d.e === 'snap') {
    for (const a of d.o || []) { const E = NB.byKey.get(a[0]); if (E) nbApplySnap(E, a.slice(1)); else NB.pend.set(a[0], a.slice(1)); }
  } else if (d.e === 'pl') {   // playground buttons
    NB.fromNet = true;
    try { if (d.a === 'reset') plReset(d.w); else if (d.a === 'swing') plSwing(); } finally { NB.fromNet = false; }
  } else if (d.e === 'cake') { NB.fromNet = true; try { cakeBlow(true); } finally { NB.fromNet = false; } }
}
// every frame: glide other people's bodies, stream yours, and claim what you bump
function stepNetMore(dt) {
  if (!online()) return;
  const k = 1 - Math.exp(-dt * 14);
  const dyn = AR.R && AR.R.RigidBodyType.Dynamic;
  for (const E of NB.list) {
    if (nbMine(E)) continue;
    if (E.nt && tAll - E.ntT < .6) {   // its owner is moving it right now
      nbDrive(E); E.np.lerp(E.nt.p, k); E.nq.slerp(E.nt.q, k);
      E.b.setNextKinematicTranslation(E.np); E.b.setNextKinematicRotation({ x: E.nq.x, y: E.nq.y, z: E.nq.z, w: E.nq.w });
    } else if (E.b.bodyType() !== dyn) {   // the owner stopped: it rests right there, as a normal body again
      if (E.nt) { E.b.setTranslation(E.nt.p, true); E.b.setRotation({ x: E.nt.q.x, y: E.nt.q.y, z: E.nt.q.z, w: E.nt.q.w }, true); }
      E.nt = null; if (!(E.held && E.held(E))) { E.b.setBodyType(dyn, true); E.b.setLinvel({ x: 0, y: 0, z: 0 }, true); E.b.setAngvel({ x: 0, y: 0, z: 0 }, true); }
    } else if (!E.b.isSleeping()) {   // resting copy got knocked in YOUR game: it's yours now
      const v = E.b.linvel(); if (v.x * v.x + v.y * v.y + v.z * v.z > .09) nbClaim(E);
    }
  }
  rdNetStep(dt, k);
  if ((NB.t -= dt) > 0) return; NB.t = 1 / 15;
  // claim: your paws (fast) or head touch it
  if (state.area === 'arena') {
    const ps = []; headWorld(_nx1); ps.push([_nx1.clone().sub(ARENA), .25]);
    for (const h of hands) if (h.tracked && h.pos && (!h.vel || h.vel.length() > .6)) ps.push([h.pos.clone().sub(ARENA), .1]);
    for (const E of NB.list) {
      if (nbMine(E) || !E.nt) continue; const t = E.b.translation();   // (resting copies are real bodies: touching them already claims them)
      for (const [p, r] of ps) if (Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < E.r + r) { nbClaim(E); break; }
    }
  }
  // stream yours (only the ones that move)
  const o = [];
  for (const E of NB.list) {
    if (!nbMine(E)) continue; const t = E.b.translation();
    const moved = Math.abs(t.x - E.lastP.x) + Math.abs(t.y - E.lastP.y) + Math.abs(t.z - E.lastP.z) > .002;
    if (!moved && E.b.isSleeping()) continue; if (!moved && E.still) continue;
    E.still = !moved; E.lastP.set(t.x, t.y, t.z); o.push(nbPack(E));
  }
  for (let i = 0; i < o.length; i += 40) netSend({ t: 'nb', e: 'w', o: o.slice(i, i + 40) });
  rdNetSend();
}

/* ---------- 🧸 shared dummies ---------- */
const RDN = { seq: 0, t: 0 };
const rdOwn = rd => rd.own || 'host';
const rdMine = rd => !online() || rdOwn(rd) === MP.me;
const rdById = id => RD.list.find(r => r.nid === id);
function rdUnpin(rd) { for (const q of rd.P) if (q.net) { q.pin = null; q.net = null; q.o.copy(q.p); } rd.nt = null; }
function rdBecameMine(rd) { rdUnpin(rd); rd.asleep = false; rd.sleep = 0; }
function rdClaim(rd) {
  if (!rd || !rd.nid || !online() || rdOwn(rd) === MP.me) return;
  rd.ov = (rd.ov || 0) + 1; rd.own = MP.me; netSend({ t: 'rd', e: 'own', id: rd.nid, v: rd.ov }); rdBecameMine(rd);
}
function rdLost(rd) {   // someone else took it: let go of it
  RD.held.forEach((x, i) => { if (x && x.rd === rd) { rdRelease(i); } });
}
// called from 90-ragdolls.js
function rdNetSpawned(rd) { if (!online() || RD.fromNet) return; rd.nid = NET_TAG + 'd' + (++RDN.seq).toString(36); rd.own = MP.me; netSend({ t: 'rd', e: 'sp', id: rd.nid, f: rd.look.fur, b: [r4(rd.P[0].p.x), r4(rd.floor), r4(rd.P[0].p.z)], y: r4(rd.yaw || 0) }); }
function rdNetRip(rd, g) { if (online() && rd.nid && !RD.fromNet) netSend({ t: 'rd', e: 'rip', id: rd.nid, g }); }
function rdNetEv(e) { if (online() && !RD.fromNet) netSend({ t: 'rd', e }); }
function rdNetHome(rd, o) { rd.nid = o.nid; rd.own = o.own; rd.ov = o.ov; }
function rdNet(d) {
  RD.fromNet = true;
  try {
    if (d.e === 'sp' || d.e === 'snap') {
      for (const s of d.e === 'snap' ? d.list : [d]) {
        if (!AV.tpl || rdById(s.id)) continue;
        if (RD.list.length >= RD.MAX) rdKill(RD.list.find(r => !r.home) || RD.list[0]);
        const rd = rdSpawnAt(V(s.b[0], s.b[1] + .06, s.b[2]), +s.y || 0, { fur: s.f }); rd.nid = s.id; rd.own = s.own || d.from; rd.ov = s.ov || 0; rdTorsoFrame(rd); rdDraw(rd, 0);
        if (d.e === 'sp') rdBurst(V(s.b[0], s.b[1] + .7, s.b[2]), V(0, 1, 0), 10, s.b[1]);
      }
    } else if (d.e === 'own') {
      const rd = rdById(d.id); if (!rd) return; const v = rd.ov || 0;
      if (d.v > v || (d.v === v && String(d.from) < String(rdOwn(rd)))) { const was = rdMine(rd); rd.ov = d.v; rd.own = d.from; if (was) rdLost(rd); }
    } else if (d.e === 'p') {
      for (const a of d.o || []) { const rd = rdById(a[0]); if (!rd || rdMine(rd)) continue; rd.nt = a[1]; rd.ntT = tAll; rd.asleep = false; rd.sleep = 0; if (a[2] != null) rd.stand = a[2]; }
    } else if (d.e === 'rip') {
      const rd = rdById(d.id); if (!rd) return;
      if (d.g === 'waist') { if (rd.W && !rd.W.ripped) rwRip(rd); } else if (rd.G[d.g] && !rd.G[d.g].ripped) rdRip(rd, d.g);
    } else if (d.e === 'fix') { if (RD.list.length) rdReset(); }
    else if (d.e === 'clr') rdClear();
  } finally { RD.fromNet = false; }
}
function rdNetStep(dt, k) {
  for (const rd of RD.list) {
    if (rdMine(rd) || !rd.nt) continue;
    if (tAll - rd.ntT > 1) { rdUnpin(rd); continue; }   // the owner stopped sending: it's resting, let it settle here
    const a = rd.nt, n = Math.min(rd.P.length, a.length / 3);
    for (let i = 0; i < n; i++) {
      const q = rd.P[i]; if (!q.net) { q.net = q.p.clone(); }
      q.net.x += (a[i * 3] - q.net.x) * k; q.net.y += (a[i * 3 + 1] - q.net.y) * k; q.net.z += (a[i * 3 + 2] - q.net.z) * k;
      if (!RD.held.some(x => x && x.rd === rd && x.i === i)) { q.pin = q.net; q.p.copy(q.net); q.o.copy(q.net); }
    }
  }
}
function rdNetSend() {
  if (state.area === 'arena') {   // punch / bump a dummy = yours
    for (const h of hands) {
      if (!h.tracked || !h.pos || !h.vel || h.vel.length() < 1) continue;
      for (const rd of RD.list) if (!rdMine(rd) && rd.P.some(q => q.p.distanceTo(h.pos) < q.r + .08)) rdClaim(rd);
    }
  }
  if ((RDN.t = (RDN.t || 0) - 1 / 15) > 0) return; RDN.t = 1 / 15;   // dummies: ~7 times a second is plenty (they're big messages)
  const o = [];
  for (const rd of RD.list) {
    if (!rd.nid || !rdMine(rd)) continue;
    if (rd.asleep) { if (rd.sentSleep) continue; rd.sentSleep = true; } else rd.sentSleep = false;
    const a = []; for (const q of rd.P) a.push(Math.round(q.p.x * 1e3) / 1e3, Math.round(q.p.y * 1e3) / 1e3, Math.round(q.p.z * 1e3) / 1e3);
    o.push([rd.nid, a, Math.round(rd.stand * 100) / 100]);
  }
  if (o.length) netSend({ t: 'rd', e: 'p', o });
}
window.__kg.net = { NB, RDN, nbReg, nbClaim, rdClaim, rdById, stepNetMore };
