/* ======================================================================
   🌀 MAP GATES (Dec 12, "Make all the maps connected")
   Every place now has the SAME big MAP GATE board standing near where you land:
     grove lobby, Slicing Yard, The Wilds, Knuckle Beach, Vivi's party island, THE HUNT.
   The board has a tile for every place (and every other game on the site). Poke a tile with a paw (VR),
   or look at it and click / press E (PC + phone), and you come out of the gate in that place.
   So every map links to every other map, both ways. The 🗺️ screen button (TOOLS dock) opens the same list.
   Other games (Abandoned City, GORBO...) need a 2nd tap, so you don't leave Knuckle Grove by accident.
   One shared board picture for all gates (cheap), boards are plain still meshes (they get glued like the rest).
   Hooks: stepGates (04-loop update), gateDesk (deskInteract + pcPunch). Test hook __kg.gates
   ====================================================================== */
const GT_COLS = 6, GT_ROWS = 3, GT_W = 2.7, GT_H = 1.8, GT_TOP = .32;   // board size (m); GT_TOP = title band share... in metres
const GT_DEST = [
  // key, emoji, name, colour, small line
  ['grove', '🌳', 'GROVE LOBBY', '#5fd94a', 'home'],
  ['yard', '⚔️', 'SLICING YARD', '#3fe0bd', 'swords + cubes'],
  ['play', '🧪', 'PLAYGROUND', '#7fffd4', 'physics toys'],
  ['water', '💧', 'WATER LAB', '#3fb2ff', 'slime pool'],
  ['pvp', '🥊', 'PVP ARENA', '#ff5f6d', 'fight!'],
  ['party', '🎂', 'PARTY ISLAND', '#ff4fa8', 'cake + coaster'],
  ['wilds', '🗺️', 'THE WILDS', '#8bd65a', 'huge world'],
  ['mall', '🏬', 'THE MALL', '#ffb23f', 'in the Wilds'],
  ['cabin', '🛖', 'THE CABIN', '#c8955a', 'in the Wilds'],
  ['tomb', '🏺', 'THE TOMB', '#e8c66a', 'in the Wilds'],
  ['beach', '🏖️', 'KNUCKLE BEACH', '#ffd25a', 'sunset + swim'],
  ['hunt', '🩸', 'THE HUNT', '#ff3b3b', 'test run 😱'],
  ['dice', '🎲', 'SURPRISE ME', '#b07bff', 'random place!'],
  ['g:vr-city', '🏙️', 'ABANDONED CITY', '#9aa3ae', 'other game'],
  ['g:vr-monster', '👹', 'GORBO', '#8b6bff', 'other game'],
  ['g:vr-room', '🏠', 'ROOM EXPERIMENTS', '#ff8a3d', 'other game'],
  ['g:vr-blade', '🗡️', 'BLADE YARD', '#e6e6e6', 'other game'],
  ['g:vr', '🎹', 'PIANO NIGHT', '#ff4fc3', 'other game'],
];
const GT = { gates: [], hover: null, armed: null, armedT: 0, in: [[], []], cool: 0, frog: 0, frogT: 0, found: new Set(), dom: null };
try { JSON.parse(store.get('kg-gsec') || '[]').forEach(k => GT.found.add(k)); } catch (e) { }
const _gt1 = V(), _gt2 = V(), _gt3 = V(), _gtQ = new THREE.Quaternion();

/* ---------- the one board picture (shared by every gate) ---------- */
const GT_PX = 1536, GT_PY = 1024, GT_TITLE = 170;   // canvas size, title band height (px)
const GT_TEX = labelTex(GT_PX, GT_PY, (g, w, h) => {
  const rr = (x, y, ww, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath(); };
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#1b1440'); bg.addColorStop(1, '#0c1a26'); g.fillStyle = bg; rr(0, 0, w, h, 60); g.fill();
  g.lineWidth = 14; g.strokeStyle = '#ffd25a'; rr(7, 7, w - 14, h - 14, 54); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 92px Fredoka, system-ui, sans-serif'; g.fillStyle = '#ffd25a'; g.fillText('🌀 MAP GATE: go anywhere!', w / 2, 72);
  g.font = '600 40px Fredoka, system-ui, sans-serif'; g.fillStyle = '#cfe8ff'; g.fillText('poke a place with your paw  •  PC: look + click / E', w / 2, 138);
  const tw = (w - 60) / GT_COLS, th = (h - GT_TITLE - 30) / GT_ROWS;
  GT_DEST.forEach(([k, e, n, c, s], i) => {
    const x = 30 + (i % GT_COLS) * tw, y = GT_TITLE + Math.floor(i / GT_COLS) * th;
    g.fillStyle = c; rr(x + 10, y + 10, tw - 20, th - 20, 30); g.fill();
    g.fillStyle = 'rgba(0,0,0,.28)'; rr(x + 10, y + th - 70, tw - 20, 60, 24); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; rr(x + 22, y + 18, tw - 44, 26, 13); g.fill();
    g.font = '120px system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(e, x + tw / 2, y + 100);
    g.font = `800 ${n.length > 12 ? 27 : 32}px Fredoka, system-ui, sans-serif`; g.fillStyle = '#10151f'; g.fillText(n, x + tw / 2, y + 176);
    g.font = '600 26px Fredoka, system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(s, x + tw / 2, y + th - 40);
  });
  g.font = '34px system-ui'; g.fillText('🐸', w - 54, h - 30);   // hmm what's this little guy doing here
});
const GT_HERE = labelTex(256, 256, (g, w, h) => { g.lineWidth = 20; g.strokeStyle = '#fff36a'; g.strokeRect(12, 12, w - 24, h - 24); g.font = '800 40px Fredoka, system-ui'; g.textAlign = 'center'; g.fillStyle = '#fff36a'; g.fillText('📍 HERE', w / 2, 52); });
// tile i -> its middle on the board (board-local metres, board centre = 0,0)
function gtTile(i) {
  const sx = GT_W / GT_PX, sy = GT_H / GT_PY, tw = (GT_PX - 60) / GT_COLS, th = (GT_PY - GT_TITLE - 30) / GT_ROWS;
  const px = 30 + (i % GT_COLS + .5) * tw, py = GT_TITLE + (Math.floor(i / GT_COLS) + .5) * th;
  return { x: (px - GT_PX / 2) * sx, y: (GT_PY / 2 - py) * sy, w: tw * sx, h: th * sy };
}
function gtPick(x, y) {   // board-local point -> tile index (or -1), or 'frog'
  if (x > GT_W / 2 - .09 && y < -GT_H / 2 + .08) return 'frog';
  for (let i = 0; i < GT_DEST.length; i++) { const t = gtTile(i); if (Math.abs(x - t.x) < t.w / 2 - .01 && Math.abs(y - t.y) < t.h / 2 - .01) return i; }
  return -1;
}

/* ---------- build one gate ---------- */
// parent = the place's own group (so it hides with the place), w = world spot on the ground, yaw = way the board faces
function gtBuild(home, area, parent, w, yaw) {
  parent.updateMatrixWorld(true);
  const g = new THREE.Group(); g.position.copy(parent.worldToLocal(w.clone())); g.rotation.y = yaw; parent.add(g);
  const dark = smat(0x2b2140, { roughness: .5 }), gold = new THREE.MeshStandardMaterial({ color: 0xffd25a, metalness: 1, roughness: .3, envMap: ENV });
  const bz = 0, by = 1.55;   // board centre height
  [-1, 1].forEach(s => { part(new THREE.CylinderGeometry(.08, .1, by + GT_H / 2 + .25, 12), dark, s * (GT_W / 2 + .12), (by + GT_H / 2 + .25) / 2, -.04, g); part(new THREE.SphereGeometry(.13, 16, 10), gold, s * (GT_W / 2 + .12), by + GT_H / 2 + .3, -.04, g); });
  part(new THREE.BoxGeometry(GT_W + .12, GT_H + .12, .06), dark, 0, by, -.04, g);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(GT_W, GT_H), new THREE.MeshBasicMaterial({ map: GT_TEX, toneMapped: false })); board.position.set(0, by, bz); g.add(board);
  // swirly portal ring on top (it spins, so the glue leaves it alone)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.32, .06, 10, 40), new THREE.MeshStandardMaterial({ color: 0x8b6bff, emissive: 0x6a3fff, emissiveIntensity: .9, roughness: .3 }));
  ring.position.set(0, by + GT_H / 2 + .48, -.04); g.add(ring);
  const here = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: GT_HERE, transparent: true, depthWrite: false, toneMapped: false }));
  const hov = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .28, depthWrite: false, blending: THREE.AdditiveBlending }));
  [here, hov].forEach((m, j) => { m.position.z = .006 + j * .004; m.renderOrder = 3; board.add(m); }); hov.visible = false;
  const hi = GT_DEST.findIndex(d => d[0] === home); if (hi >= 0) { const t = gtTile(hi); here.position.x = t.x; here.position.y = t.y; here.scale.set(t.w, t.h, 1); } else here.visible = false;
  const G = { home, area, g, board, ring, hov, w: w.clone(), yaw, parent }; GT.gates.push(G); return G;
}
// where you come out of a gate: 2 m in front of the board, looking away from it
function gtOut(G) { const n = _gt1.set(Math.sin(G.yaw), 0, Math.cos(G.yaw)); return { p: G.w.clone().addScaledVector(n, 2), yaw: G.yaw + Math.PI }; }
const gtBy = k => GT.gates.find(G => G.home === k);

{
  gtBuild('grove', 'grove', scene, V(.5, 0, 7.6), Math.PI);                                          // behind the spawn stump, facing it
  gtBuild('yard', 'arena', arena, V().copy(ARENA).add(V(-3.4, 0, 7.4)), Math.PI * .82);             // just behind the yard spawn
  gtBuild('wilds', 'wilds', WG, V(WILD.x, groundAt(WILD.x, WILD.z + 16.8), WILD.z + 16.8), Math.PI);             // between the two old portals
  gtBuild('beach', 'beach', BG, V(BEACH.x + .8, BEACH.y + bh(.8, 18.4), BEACH.z + 18.4), Math.PI);
  gtBuild('party', 'party', partyG, pw(-3.5, 0, 9.6), Math.PI);
  gtBuild('hunt', 'hunt', HUG, hL(0, 0, HU_START_Z + 3.4), Math.PI);
}

/* ---------- going places ---------- */
function gtBusy() {
  if (CS.on || (typeof RC !== 'undefined' && RC.ride) || (typeof HU !== 'undefined' && (HU.cs || HU.tour))) return '🎬 Wait for the scene to finish!';
  if (BR.phase !== 'off' || (typeof TG !== 'undefined' && TG.on) || (typeof HS !== 'undefined' && HS.phase !== 'off')) return '🏁 Finish the match first!';
  if (typeof PV !== 'undefined' && PV.in) return '🥊 Leave the PVP ring first!';
  return null;
}
function gtLeaveHere() {   // tidy up the place you're leaving
  if (state.area === 'hunt' && typeof huLeave === 'function') { huLeave(); }
  if (typeof PT !== 'undefined' && PT.inside) { PT.inside = false; PT.fall = false; PT.ch.cd = 0; PT.ch.on = false; if (sword.mode !== 'held') swordToStone(); }
}
function gtGo(k, viaDom) {
  if (GT.cool > 0) return;
  if (k === 'dice') { const ks = GT_DEST.map(d => d[0]).filter(x => !x.startsWith('g:') && x !== 'dice' && x !== gtHere()); k = ks[Math.floor(Math.random() * ks.length)]; toast('🎲 Rolling... ' + GT_DEST.find(d => d[0] === k)[2] + '!', 2.5); }
  if (k.startsWith('g:')) {
    const d = GT_DEST.find(x => x[0] === k);
    if (!viaDom && (GT.armed !== k || tAll - GT.armedT > 4)) { GT.armed = k; GT.armedT = tAll; toast(`${d[1]} ${d[2]} is a different game. Tap it AGAIN to go there!`, 4); return; }
    toast(`${d[1]} Off to ${d[2]}! Bye bye 👋`, 3); GT.cool = 3;
    setTimeout(() => { location.href = '../' + k.slice(2) + '/'; }, 600); return;
  }
  const busy = gtBusy(); if (busy) { toast(busy, 3); return; }
  if (k === gtHere()) { toast('📍 You are already here, silly! 😄', 2.5); return; }
  GT.cool = 1.2; GT.armed = null;
  gtLeaveHere();
  const D = GT_DEST.find(d => d[0] === k), say = m => toast(`🌀 WHOOSH! ${D[1]} ${D[2]}! ${m || ''}`, 4);
  const at = (G) => { const o = gtOut(G); arrive(o.p, o.yaw, G.area === 'party' ? 'arena' : G.area); };
  switch (k) {
    case 'grove': at(gtBy('grove')); say('Home sweet home.'); break;
    case 'yard': at(gtBy('yard')); AR.bladeOk = false; say('Pull the sword out and slice!'); break;
    case 'play': arrive(V().copy(ARENA).add(V(0, 0, -5)), 0, 'arena'); AR.bladeOk = false; say('Bowling, dominoes, trampolines...'); break;
    case 'water': arrive(V().copy(ARENA).add(V(2.4, 0, 5.6)), Math.atan2(-2.8, -2.7) + Math.PI, 'arena'); AR.bladeOk = false; say('Press CUP, scoop, drink!'); break;
    case 'pvp': arrive(V().copy(ARENA).add(V(0, 0, PV_LINE_Z + 2.2)), 0, 'arena'); AR.bladeOk = false; say('Walk into the ring to fight!'); break;
    case 'party': partyEnter(); break;
    case 'wilds': at(gtBy('wilds')); say('Find the waystones!'); break;
    case 'mall': case 'cabin': case 'tomb': { const P = k === 'mall' ? MALL : k === 'cabin' ? CABIN : TOMB, hz = k === 'mall' ? 16 : k === 'cabin' ? 7.5 : 18;
      arrive(V(WILD.x + P.x, 0, WILD.z + P.z + hz + 4), 0, 'wilds'); say('(hide & seek building)'); break; }
    case 'beach': at(gtBy('beach')); say('Sand in your fur forever.'); break;
    case 'hunt': if (state.area === 'arena' && !(typeof PT !== 'undefined' && PT.inside)) travel(false); huEnter('test'); break;
  }
}
// which tile you're standing at right now
function gtHere() {
  if (typeof PT !== 'undefined' && PT.inside) return 'party';
  if (state.area === 'arena') { headWorld(_gt3).sub(ARENA); return _gt3.z < PV_LINE_Z + 3 ? 'pvp' : _gt3.z < -4 ? 'play' : Math.hypot(_gt3.x - 5.2, _gt3.z - 8.3) < 4 ? 'water' : 'yard'; }
  if (state.area === 'wilds') { headWorld(_gt3).sub(WILD); for (const [k, P] of [['mall', MALL], ['cabin', CABIN], ['tomb', TOMB]]) if (Math.hypot(_gt3.x - P.x, _gt3.z - P.z) < P.r0) return k; return 'wilds'; }
  return state.area;
}
// 🐸 shh. tap the little frog 3 times
function gtFrog() {
  GT.frog = tAll - GT.frogT < 2 ? GT.frog + 1 : 1; GT.frogT = tAll;
  if (ac) tone('square', 300 + GT.frog * 160, 90, .12, .07);
  if (GT.frog < 3) { toast(GT.frog === 1 ? '🐸 ribbit?' : '🐸 RIBBIT??', 1.5); return; }
  GT.frog = 0; const first = !GT.found.has('frog'); GT.found.add('frog'); store.set('kg-gsec', JSON.stringify([...GT.found]));
  headWorld(_gt1); confetti(_gt1.clone().add(V(0, .3, 0)), 50, [0x5fd94a, 0x2f8f2f, 0xffffff]);
  toast(first ? '🐸✨ SECRET FOUND: the FROG EXPRESS! Ribbit ribbit, hold on tight...' : '🐸 FROG EXPRESS! Ribbit!', 3.5);
  setTimeout(() => { GT.cool = 0; gtGo('dice'); }, 900);
}

/* ---------- poking / clicking ---------- */
function gtLocal(G, p, out) { G.board.updateWorldMatrix(true, false); return G.board.worldToLocal(out.copy(p)); }
function gtHit(G, k) { if (k === 'frog') gtFrog(); else if (k >= 0) { G.hov.visible = true; gtFlash = .25; gtGo(GT_DEST[k][0]); } }
let gtFlash = 0;
function gtNearGate(maxD) { headWorld(_gt2); let best = null, bd = maxD; for (const G of GT.gates) { if (!G.g.parent.visible && G.parent !== scene) continue; const d = _gt2.distanceTo(G.w); if (d < bd) { bd = d; best = G; } } return best; }
function gtAimPick() {   // PC/phone: which tile is the crosshair on?
  const G = gtNearGate(5); if (!G) return null;
  headWorld(_gt1); camera.getWorldQuaternion(_gtQ); _gt2.set(0, 0, -1).applyQuaternion(_gtQ);
  G.board.updateWorldMatrix(true, false); const inv = G.board.matrixWorld.clone().invert();
  const o = _gt1.clone().applyMatrix4(inv), d = _gt1.clone().add(_gt2).applyMatrix4(inv).sub(o);
  if (d.z >= -1e-4 || o.z <= 0) return null; const s = -o.z / d.z; if (s > 4.5) return null;
  return { G, k: gtPick(o.x + d.x * s, o.y + d.y * s) };
}
function gateDesk() {
  if (state.mode !== 'play' || state.xr) return false;
  const a = gtAimPick(); if (!a || a.k === -1) return false; gtHit(a.G, a.k); return true;
}
function stepGates(dt) {
  GT.cool = Math.max(0, GT.cool - dt); gtFlash = Math.max(0, gtFlash - dt);
  if (state.mode !== 'play') return;
  const G = gtNearGate(6); if (!G) return;
  G.ring.rotation.z += dt * 1.6; G.ring.rotation.y = Math.sin(tAll * .9) * .4;
  // hover highlight
  let k = -1;
  if (state.xr || sim.on) {
    for (const h of hands) {
      if (!h.tracked) { GT.in[h.i] = []; continue; }
      gtLocal(G, h.pos, _gt1); const touch = Math.abs(_gt1.z) < PAW_R + .03;
      const t = touch ? gtPick(_gt1.x, _gt1.y) : -1; if (t !== -1 && t !== 'frog') k = t;
      if (t !== -1 && GT.in[h.i] !== t) { GT.in[h.i] = t; buzz(h, .5, 40); gtHit(G, t); } else if (t === -1) GT.in[h.i] = -1;
    }
  } else { const a = gtAimPick(); if (a && a.G === G && typeof a.k === 'number') k = a.k; }
  G.hov.visible = k >= 0 || gtFlash > 0;
  if (k >= 0) { const t = gtTile(k); G.hov.position.set(t.x, t.y, .01); G.hov.scale.set(t.w, t.h, 1); }
  GT.gates.forEach(o => { if (o !== G) o.hov.visible = false; });
}

/* ---------- 🗺️ screen button + list (PC + phone) ---------- */
(() => {
  const st = document.createElement('style');
  st.textContent = `#gtBtn{position:fixed;right:12px;bottom:300px;z-index:20;width:52px;height:52px;border-radius:50%;border:0;font-size:25px;cursor:pointer;background:#8b6bff;box-shadow:0 4px 0 #4a2fa0;display:none}
  #gtPanel{position:fixed;inset:0;z-index:90;display:none;align-items:center;justify-content:center;background:rgba(10,8,30,.55)}
  #gtPanel .box{background:linear-gradient(#1b1440,#0c1a26);border:5px solid #ffd25a;border-radius:24px;padding:16px;max-width:760px;width:92vw;max-height:88vh;overflow:auto;font-family:Fredoka,system-ui,sans-serif;color:#fff;text-align:center}
  #gtPanel h2{margin:0 0 10px;color:#ffd25a}
  #gtPanel .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:9px}
  #gtPanel .grid button{border:0;border-radius:16px;padding:10px 4px;font:800 13px Fredoka,system-ui,sans-serif;color:#10151f;cursor:pointer;box-shadow:0 4px 0 #0006;transition:transform .12s}
  #gtPanel .grid button:hover{transform:scale(1.07) rotate(-3deg)}
  #gtPanel .grid button b{display:block;font-size:34px}
  #gtPanel .grid button.here{outline:4px solid #fff36a}
  #gtPanel .x{margin-top:12px;border:0;border-radius:12px;padding:8px 22px;font:700 15px Fredoka,system-ui;background:#ff5f6d;color:#fff;cursor:pointer}`;
  document.head.appendChild(st);
  const b = document.createElement('button'); b.id = 'gtBtn'; b.textContent = '🗺️'; b.title = 'Map Gate: go anywhere (Shift+G)'; document.body.appendChild(b);
  const P = document.createElement('div'); P.id = 'gtPanel'; P.innerHTML = '<div class="box"><h2>🌀 MAP GATE: go anywhere!</h2><div class="grid"></div><button class="x">✖ close</button></div>'; document.body.appendChild(P);
  const grid = P.querySelector('.grid');
  GT_DEST.forEach(([k, e, n, c, s]) => { const t = document.createElement('button'); t.dataset.k = k; t.style.background = c; t.innerHTML = `<b>${e}</b>${n}<br><small style="font-weight:600">${s}</small>`;
    t.onclick = ev => { ev.stopPropagation(); gtPanel(false); gtGo(k, true); }; grid.appendChild(t); });
  P.querySelector('.x').onclick = ev => { ev.stopPropagation(); gtPanel(false); };
  P.onclick = ev => { if (ev.target === P) gtPanel(false); };
  b.onclick = ev => { ev.stopPropagation(); gtPanel(true); };
  GT.dom = { b, P };
})();
function gtPanel(on) {
  const { P } = GT.dom; P.style.display = on ? 'flex' : 'none';
  if (on) { const h = gtHere(); P.querySelectorAll('.grid button').forEach(t => t.classList.toggle('here', t.dataset.k === h)); if (document.pointerLockElement) document.exitPointerLock(); }
}
addEventListener('keydown', e => { if (e.code === 'KeyG' && e.shiftKey && state.mode === 'play' && !state.xr) gtPanel(GT.dom.P.style.display !== 'flex'); if (e.code === 'Escape') gtPanel(false); });
setInterval(() => { GT.dom.b.style.display = state.mode === 'play' && !state.xr ? 'block' : 'none'; }, 500);

window.__kg.gates = { GT, GT_DEST, gtGo, gtHere, gtPick, gtTile, gtAimPick, gateDesk, gtPanel, gtFrog };
