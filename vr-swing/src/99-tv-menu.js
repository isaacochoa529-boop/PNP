/* ======================================================================
   📺 THE TV MENU: a little retro TV full of mods.
   Open it: VR = Y (left controller, top button) · PC = Y key · phone/PC = 📺 button.
   The TV pops out and the tube warms up (dot -> line -> static -> picture). Poke a channel (VR right paw) or click it.
   CH1 🩸 RAGDOLLATION    grab people (friends, the Claude buddy) and they go floppy like the dummies: rip them apart
   CH2 ⚡ SPEEDSTER       no speed limit + long arms; Isaiah's song (audio/speedster-song.mp3) fades in when you go fast
   CH3 💠 EXPOSITION      6 static turrets fold out of your back. Hold trigger (PC: hold click or C, phone: 🔥) = exploding
                          static cubes (2x booms). The cubes are grabbable: catch them, throw them.
   CH4 🗡️ THE HOLY SWORD  a 3x static sword in your right paw. Heavy (it lags behind, two paws = faster). Slices dummies,
                          people, yard cubes, glass, toys... anything it touches. PC: click = big swing, right click = stab.
   CH5 ⚫ DOMAIN          a black sphere swallows you + friends nearby (2 s), then a gray concrete floor in the dark: NO POWERS.
                          Swords rain down and stick in the concrete (regular / glass / static). Pull one out (struggle),
                          swords clash, cut arms, stab, and the first HEAD OFF wins. Alone = you fight THE STATIC (a bot).
   New mods: add a row to TV_MODS (k, e, n, d, plus set(on, quiet) for a switch or act + go() for a one-shot).
   Net: t:'tv' e: rag / dom / ds / dtake / ddrop / dhit / darm / dlose / dend.
   ====================================================================== */
const TV = { hover: -1, trigWas: false, pawOn: false, open: false, t: 9, closing: -1, on: {}, drawT: 0, pokeT: 0, hid: new Map(), spd: 0, lastP: V(), runT: 0, mouse: false, touchFire: false, ant: 0, antT: 0, secret: 0, found: new Set(), told: false, toldT: 0, btn: null, fire: null };
try { JSON.parse(store.get('kg-tvsec') || '[]').forEach(s => TV.found.add(s)); } catch (e) { }
const TV_MODS = [
  { k: 'rag', e: '🩸', n: 'RAGDOLLATION', d: 'Grab people and RIP them apart', set: (on, q) => { if (!q) toast(on ? (state.xr ? '🩸 RAGDOLLATION! Squeeze grip on a friend (or the Claude buddy) and they go floppy. RIP!' : '🩸 RAGDOLLATION! Look at a friend (or the Claude buddy) and press E, then hold click on an arm and pull!') : '🩸 Ragdollation off.', 5); } },
  { k: 'speed', e: '⚡', n: 'SPEEDSTER', d: 'No speed limit + long arms', set: spdSet },
  { k: 'expo', e: '💠', n: 'EXPOSITION', d: '6 static turrets. Hold the trigger!', set: xpSet },
  { k: 'holy', e: '🗡️', n: 'THE HOLY SWORD', d: 'Huge heavy static sword. Cuts anything', set: hsSet },
  { k: 'dom', e: '⚫', n: 'DOMAIN', d: 'No powers. Swords only. Heads off.', act: true, go: () => domCast() }
];
TV_MODS.forEach(m => { if (!m.act) TV.on[m.k] = false; });
const _xUP = V(0, 1, 0), _xt1 = V(), _xt2 = V(), _xt3 = V(), _xt4 = V(), _xt5 = V(), _xt6 = V(), _xtq = new THREE.Quaternion(), _xtq2 = new THREE.Quaternion(), _xte = new THREE.Euler();
function tvOn(k) { return !!TV.on[k] && DOM.phase === 'off'; }
function tvYaw() { if (state.xr || sim.on) { camera.getWorldDirection(_xt6); return Math.atan2(-_xt6.x, -_xt6.z); } return state.yaw; }
function tvBack(x) { const u = x - 1; return 1 + 2.70158 * u * u * u + 1.70158 * u * u; }   // ease-out-back: overshoots a bit, then settles
function tvRng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const _xsa = V(), _xsb = V(), _xss1 = V(), _xss2 = V(), _xss3 = V();
function segPt(p, a, b) { _xsa.subVectors(b, a); const t = clamp(_xsb.subVectors(p, a).dot(_xsa) / Math.max(_xsa.lengthSq(), 1e-9), 0, 1); return _xsb.copy(a).addScaledVector(_xsa, t).distanceTo(p); }
function segNear(p, a, b, out) { _xsa.subVectors(b, a); const t = clamp(_xsb.subVectors(p, a).dot(_xsa) / Math.max(_xsa.lengthSq(), 1e-9), 0, 1); return out.copy(a).addScaledVector(_xsa, t); }
function segSeg(p1, q1, p2, q2, c1, c2) {   // closest points between two segments (blade vs blade, blade vs arm)
  const d1 = _xss1.subVectors(q1, p1), d2 = _xss2.subVectors(q2, p2), r = _xss3.subVectors(p1, p2);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r); let s = 0, t = 0;
  if (a > 1e-9 || e > 1e-9) {
    if (a <= 1e-9) t = clamp(f / e, 0, 1);
    else { const c = d1.dot(r); if (e <= 1e-9) s = clamp(-c / a, 0, 1); else { const b = d1.dot(d2), den = a * e - b * b; s = den > 1e-12 ? clamp((b * f - c * e) / den, 0, 1) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); } } }
  }
  c1.copy(p1).addScaledVector(d1, s); c2.copy(p2).addScaledVector(d2, t); return c1.distanceTo(c2);
}
function tvSecret(id, msg) { if (TV.found.has(id)) return; TV.found.add(id); store.set('kg-tvsec', JSON.stringify([...TV.found])); toast(msg, 7); sfxWin(); headWorld(_xt1); confetti(_xt1.clone(), 80); hands.forEach(h => buzz(h, 1, 120)); }

/* ---------- 📡 live TV static: one tiny noise texture shared by the TV, turrets, cubes, swords and THE STATIC ---------- */
const TVS = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; const g = c.getContext('2d'); return { c, t, g, im: g.createImageData(64, 64), T: 0 }; })();
function tvNoise() { const d = TVS.im.data; for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255 | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } TVS.g.putImageData(TVS.im, 0, 0); TVS.t.needsUpdate = true; }
tvNoise();
const TV_STM = new THREE.MeshStandardMaterial({ map: TVS.t, color: 0xffffff, roughness: .45, metalness: .25, emissive: 0xffffff, emissiveMap: TVS.t, emissiveIntensity: .3 });
function tvSfxChan() { if (!ac) return; noiseHit(ac.currentTime, .12, .1, 'highpass', 3000, .7); tone('square', 1300, 650, .05, .05); }
function tvSfxNo() { if (ac) tone('square', 220, 160, .18, .08); }
function tvClang(k = 1) { if (!ac) return; [1180, 2650, 3900, 5300].forEach((f, i) => tone('sine', f, f * .985, .55 - i * .08, .09 * k / (i + 1))); noiseHit(ac.currentTime, .05, .25 * k, 'highpass', 4000, .8); }

/* ---------- the TV itself (VR): wooden cabinet, glass screen, two knobs, speaker grille, rabbit-ear antenna ---------- */
const TV_W = 512, TV_H = 384, TV_SW = .3, TV_SH = .225, TV_BIG = 1.5;   // TV_BIG: the VR TV is 1.5x bigger, easier to hit
const tvCv = document.createElement('canvas'); tvCv.width = TV_W; tvCv.height = TV_H;
const tvTex = new THREE.CanvasTexture(tvCv); tvTex.colorSpace = THREE.SRGBColorSpace;
const TVM = (() => {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const wood = smat(0x7a4a26, { roughness: .55 }), dark = smat(0x1d1d22, { roughness: .4, metalness: .4 }), chrome = smat(0xd8dde4, { metalness: 1, roughness: .2, envMap: ENV }), knobM = smat(0xe9e1cf, { roughness: .5 });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  box(.42, .3, .2, wood, 0, 0, 0);                         // the cabinet (front = +Z, it faces you)
  box(.33, .255, .012, dark, -.035, .005, .1);              // bezel around the tube
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(TV_SW, TV_SH), new THREE.MeshBasicMaterial({ map: tvTex, toneMapped: false })); scr.position.set(-.035, .005, .1065); g.add(scr);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(TV_SW, TV_SH), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .07, roughness: .05, metalness: .5, envMap: ENV, depthWrite: false })); glass.position.set(-.035, .005, .108); g.add(glass);
  box(.06, .26, .012, dark, .165, .005, .1);                // control panel
  const knobs = [.07, .005].map(y => { const k = new THREE.Mesh(new THREE.CylinderGeometry(.018, .02, .02, 14).rotateX(Math.PI / 2), knobM); k.position.set(.165, y, .112); g.add(k); const tk = new THREE.Mesh(new THREE.BoxGeometry(.004, .014, .004), dark); tk.position.set(0, .008, .011); k.add(tk); return k; });
  for (let i = 0; i < 5; i++) box(.04, .004, .004, dark, .165, -.06 - i * .012, .108);   // speaker grille
  [-.13, .13].forEach(x => [-.06, .06].forEach(z => { const l = new THREE.Mesh(new THREE.CylinderGeometry(.008, .006, .05, 6), dark); l.position.set(x, -.175, z); g.add(l); }));
  const ant = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(0, .15, -.02); a.rotation.z = -s * .45; g.add(a); const rod = new THREE.Mesh(new THREE.CylinderGeometry(.003, .004, .26, 6), chrome); rod.position.y = .13; a.add(rod); const tip = new THREE.Mesh(new THREE.SphereGeometry(.01, 8, 6), chrome); tip.position.y = .26; a.add(tip); return { a, tip }; });
  const nub = new THREE.Mesh(new THREE.SphereGeometry(.026, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), dark); nub.position.set(0, .15, -.02); g.add(nub);
  return { g, scr, ant, knobs };
})();
const TVL = (() => {   // the VR laser pointer (only while the TV is open)
  const line = new THREE.Mesh(new THREE.CylinderGeometry(.003, .003, 1, 5, 1, true).translate(0, .5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }));
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.008, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd25a }));
  line.visible = dot.visible = false; line.frustumCulled = false; scene.add(line, dot); return { line, dot };
})();
const TV_NEWS = '📰 BREAKING: local dummy asks for a raise   ✦   WEATHER: 100% chance of ragdolls   ✦   SPORTS: Thumpling breaks the speed limit, arms now very long   ✦   WARNING: do NOT stand in front of EXPOSITION   ✦   TIP: the Holy Sword is HEAVY, use two paws   ✦   ';
const tvRowY = i => 98 + i * 50;
function tvRowAt(px, py) { if (px < -30 || px > TV_W + 30) return -1; for (let i = 0; i < TV_MODS.length; i++) if (Math.abs(py - tvRowY(i)) < 25 || (i === 0 && py > 50 && py < 98) || (i === TV_MODS.length - 1 && py > tvRowY(i) && py < TV_H)) return i; return -1; }   // the whole row (and a bit past the edges) counts
function tvDraw() {
  const g = tvCv.getContext('2d'), W = TV_W, H = TV_H;
  g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = false;
  if (TV.closing >= 0) {   // switching off: the picture squashes to a line, the line to a dot, the dot fades
    const c = TV.closing;
    if (c < .12) { tvContent(g); const k = c / .12; g.fillStyle = '#000'; g.fillRect(0, 0, W, H * k / 2); g.fillRect(0, H - H * k / 2, W, H * k / 2); }
    else if (c < .26) { const w = W * (1 - (c - .12) / .14); g.fillStyle = '#fff'; g.fillRect((W - w) / 2, H / 2 - 2, w, 4); }
    else if (c < .4) { g.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - (c - .26) / .14)})`; g.beginPath(); g.arc(W / 2, H / 2, 6, 0, 7); g.fill(); }
    tvTex.needsUpdate = true; return;
  }
  const t = TV.t;   // switching on: dot -> line -> static -> picture
  if (t < .2) { if (t > .12) { g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, H / 2, 5, 0, 7); g.fill(); } }
  else if (t < .35) { const k = (t - .2) / .15; g.fillStyle = '#fff'; g.fillRect(W / 2 - W * k / 2, H / 2 - 2, W * k, 4); }
  else if (t < .5) { const h = Math.max(4, H * (t - .35) / .15); g.drawImage(TVS.c, 0, (H - h) / 2, W, h); g.fillStyle = `rgba(255,255,255,${.6 * (1 - (t - .35) / .15)})`; g.fillRect(0, (H - h) / 2, W, h); }
  else if (t < .85) { g.drawImage(TVS.c, 0, 0, W, H); g.globalAlpha = (t - .5) / .35; tvContent(g); g.globalAlpha = 1; }
  else tvContent(g);
  tvTex.needsUpdate = true;
}
function tvContent(g) {
  const W = TV_W, H = TV_H;
  if (TV.secret > 0) { tvChannel0(g); return; }
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#16163a'); gr.addColorStop(1, '#3a1650'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '44px "Lilita One", Impact, sans-serif'; g.fillStyle = '#ffd25a'; g.fillText('📺 TV MENU', 22, 44);
  if (Math.sin(tAll * 5) > 0) { g.fillStyle = '#ff2a2a'; g.beginPath(); g.arc(W - 36, 44, 10, 0, 7); g.fill(); }
  g.textAlign = 'right'; g.font = '18px Fredoka, sans-serif'; g.fillStyle = '#ff8a8a'; g.fillText('ON AIR', W - 54, 45);
  TV_MODS.forEach((m, i) => {
    const y = tvRowY(i), on = !!TV.on[m.k], hov = TV.hover === i;
    g.fillStyle = m.act ? 'rgba(255,60,60,.3)' : on ? '#1fd16a' : 'rgba(255,255,255,.12)'; g.beginPath(); g.roundRect(18, y - 22, W - 36, 44, 10); g.fill();
    if (hov) { g.lineWidth = 4; g.strokeStyle = '#ffd25a'; g.stroke(); g.fillStyle = 'rgba(255,210,90,.18)'; g.fill(); g.fillStyle = '#ffd25a'; g.font = '22px sans-serif'; g.textAlign = 'left'; g.fillText('👉', 0, y); }
    g.textAlign = 'left'; g.font = '15px Fredoka, sans-serif'; g.fillStyle = on ? '#0a3a1a' : '#9a9ab8'; g.fillText('CH' + (i + 1), 30, y);
    g.font = '25px "Lilita One", Impact, sans-serif'; g.fillStyle = on ? '#06210f' : '#ffffff'; g.fillText(m.e + ' ' + m.n, 78, y - 7);
    g.font = '14px Fredoka, sans-serif'; g.fillStyle = on ? '#0d4a22' : '#c8c8e8'; g.fillText(m.d, 80, y + 13);
    g.textAlign = 'right'; g.font = '22px "Lilita One", Impact, sans-serif'; g.fillStyle = m.act ? '#ff6a6a' : on ? '#ffffff' : '#8a8aa8'; g.fillText(m.act ? 'GO!' : on ? 'ON' : 'OFF', W - 32, y + 1);
  });
  if (DOM.phase !== 'off') { g.fillStyle = 'rgba(0,0,0,.78)'; g.fillRect(0, 72, W, 270); g.textAlign = 'center'; g.font = '32px "Lilita One", Impact, sans-serif'; g.fillStyle = '#ff4a4a'; g.fillText('⚫ DOMAIN: NO POWERS', W / 2, 205); }
  // 📰 the news ticker (it never stops)
  g.fillStyle = '#c41e3a'; g.fillRect(0, H - 34, W, 34); g.fillStyle = '#fff'; g.font = '17px Fredoka, sans-serif'; g.textAlign = 'left';
  const tw = g.measureText(TV_NEWS).width; g.fillText(TV_NEWS, W - ((tAll * 70) % (tw + W)), H - 16);
  tvTubeLook(g);
}
function tvTubeLook(g) {   // scanlines + dark rounded corners, like a real tube
  const W = TV_W, H = TV_H; g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  const vg = g.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, H * .85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
}
function tvChannel0(g) {   // 📡 secret channel: the Thumpling News Network
  const W = TV_W, H = TV_H; g.fillStyle = '#123a6a'; g.fillRect(0, 0, W, H); g.fillStyle = '#0b2648'; g.fillRect(0, 250, W, 134);
  g.fillStyle = '#2fc6a3'; g.beginPath(); g.ellipse(W / 2, 190, 78, 70, 0, 0, 7); g.fill();   // the anchor: a Thumpling in a tie
  [-1, 1].forEach(s => { g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2 + s * 26, 175, 15, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(W / 2 + s * 26 + Math.sin(tAll * 2) * 5, 177, 7, 0, 7); g.fill(); });
  g.fillStyle = '#111'; g.beginPath(); g.ellipse(W / 2, 215, 18, 6 + Math.abs(Math.sin(tAll * 9)) * 8, 0, 0, 7); g.fill();
  g.fillStyle = '#c41e3a'; g.beginPath(); g.moveTo(W / 2 - 10, 262); g.lineTo(W / 2 + 10, 262); g.lineTo(W / 2, 300); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '30px "Lilita One", Impact, sans-serif'; g.fillStyle = '#ffd25a'; g.fillText('📡 CHANNEL 0: TNN', W / 2, 48);
  g.font = '18px Fredoka, sans-serif'; g.fillStyle = '#fff'; g.fillText('THUMPLING NEWS NETWORK', W / 2, 84);
  g.fillStyle = '#c41e3a'; g.fillRect(0, H - 48, W, 48); g.fillStyle = '#fff'; g.font = '20px "Lilita One", Impact, sans-serif'; g.fillText('BREAKING: someone found the secret channel 👀', W / 2, H - 24);
  tvTubeLook(g);
}

/* ---------- the screen version (PC / phone): the same picture inside a CSS TV ---------- */
(() => {
  const st = document.createElement('style');
  st.textContent = `#tvHtml{position:fixed;left:50%;top:54%;transform:translate(-50%,-50%);z-index:61;display:none;width:min(560px,92vw)}
  #tvHtml .case{position:relative;background:linear-gradient(#8a5a32,#5e3a1e);border-radius:28px;padding:16px 84px 16px 16px;box-shadow:0 10px 0 #3d2412,0 18px 40px rgba(0,0,0,.5),inset 0 2px 0 rgba(255,255,255,.25)}
  #tvHtml.pop .case{animation:tvPop .38s cubic-bezier(.2,1.6,.4,1)}@keyframes tvPop{from{transform:scale(.15) rotate(-8deg);opacity:0}to{transform:none;opacity:1}}
  #tvHtml.bye .case{animation:tvBye .4s ease-in forwards}@keyframes tvBye{60%{transform:scale(1.02)}to{transform:scale(.5) translateY(60px);opacity:0}}
  #tvHtml canvas{display:block;width:100%;aspect-ratio:4/3;border-radius:22px/30px;background:#000;box-shadow:0 0 0 8px #1d1d22,inset 0 0 30px #000;cursor:pointer;touch-action:manipulation}
  #tvHtml .side{position:absolute;right:14px;top:22px;bottom:22px;width:56px;background:#1d1d22;border-radius:10px;display:flex;flex-direction:column;align-items:center;gap:12px;padding-top:14px}
  #tvHtml .knob{width:38px;height:38px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff,#d9cfba 60%,#9a8f7a);border:0;cursor:pointer;font:700 16px Fredoka,system-ui;color:#3d2412;box-shadow:0 2px 0 #000}
  #tvHtml .grille{width:36px;height:56px;background:repeating-linear-gradient(#4a4a50 0 3px,#1d1d22 3px 7px);border-radius:4px;margin-top:auto;margin-bottom:12px}
  #tvHtml .ant{position:absolute;left:42%;top:-6px;width:0;height:0}
  #tvHtml .ant i{position:absolute;bottom:0;left:-2px;width:4px;height:86px;background:linear-gradient(#fff,#9aa3ae);border-radius:3px;transform-origin:bottom center;cursor:pointer}
  #tvHtml .ant i:first-child{transform:rotate(-28deg)}#tvHtml .ant i:nth-child(2){transform:rotate(28deg)}
  #tvHtml .ant i::after{content:'';position:absolute;top:-7px;left:-5px;width:14px;height:14px;border-radius:50%;background:#dfe6ee}
  #tvHtml .ant b{position:absolute;left:-18px;top:-12px;width:36px;height:18px;border-radius:18px 18px 0 0;background:#1d1d22}
  #tvHtml .legs{display:flex;justify-content:space-between;padding:0 54px}#tvHtml .legs i{width:12px;height:20px;background:#1d1d22;border-radius:0 0 4px 4px}
  #tvBtn{position:fixed;right:14px;top:286px;z-index:55;width:52px;height:52px;border-radius:50%;border:0;font-size:28px;background:#fff;box-shadow:0 4px 14px rgba(0,0,0,.3);display:none;cursor:pointer}
  #tvFire{position:fixed;right:96px;bottom:160px;z-index:55;width:78px;height:78px;border-radius:50%;border:0;font-size:38px;background:#7af0ff;box-shadow:0 4px 14px rgba(0,0,0,.4);display:none;touch-action:none;user-select:none}
  #tvFx{position:fixed;inset:0;pointer-events:none;z-index:44;opacity:0;background:repeating-conic-gradient(from 0deg at 50% 50%,rgba(255,236,160,0) 0deg 5deg,rgba(255,236,160,.5) 5deg 6deg);-webkit-mask:radial-gradient(circle,transparent 32%,#000 78%);mask:radial-gradient(circle,transparent 32%,#000 78%)}
  #tvRed{position:fixed;inset:0;pointer-events:none;z-index:46;background:#b00010;opacity:0;transition:opacity .3s}`;
  document.head.appendChild(st);
  const d = document.createElement('div'); d.id = 'tvHtml';
  d.innerHTML = '<div class="case"><div class="ant"><i></i><i></i><b></b></div><div class="side"><button class="knob" data-x="1" title="Close (Y)">✖</button><button class="knob" data-ch="1" title="Next channel">⟳</button><div class="grille"></div></div></div><div class="legs"><i></i><i></i></div>';
  d.querySelector('.case').insertBefore(tvCv, d.querySelector('.side'));
  tvCv.addEventListener('pointermove', e => { const r = tvCv.getBoundingClientRect(), i = tvRowAt((e.clientX - r.left) / r.width * TV_W, (e.clientY - r.top) / r.height * TV_H); if (i !== TV.hover) { TV.hover = i; TV.drawT = 0; } });
  tvCv.addEventListener('pointerleave', () => { TV.hover = -1; TV.drawT = 0; });
  tvCv.addEventListener('click', e => { const r = tvCv.getBoundingClientRect(), i = tvRowAt((e.clientX - r.left) / r.width * TV_W, (e.clientY - r.top) / r.height * TV_H); if (i >= 0 && TV.t > .5) tvSet(TV_MODS[i].k); });
  d.querySelectorAll('.ant i').forEach(a => a.addEventListener('click', () => tvAntenna()));
  d.querySelector('[data-x]').onclick = () => tvToggle(false);
  d.querySelector('[data-ch]').onclick = () => { TV.secret = 0; TV.t = .36; tvSfxChan(); };   // flick the channel: a burst of static
  document.body.appendChild(d);
  const b = document.createElement('button'); b.id = 'tvBtn'; b.textContent = '📺'; b.onclick = () => tvToggle(); document.body.appendChild(b); TV.btn = b;
  const f = document.createElement('button'); f.id = 'tvFire'; f.textContent = '🔥'; document.body.appendChild(f); TV.fire = f;
  f.addEventListener('pointerdown', e => { e.preventDefault(); TV.touchFire = true; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => f.addEventListener(n, () => { TV.touchFire = false; }));
  const fx = document.createElement('div'); fx.id = 'tvFx'; document.body.appendChild(fx);
  const red = document.createElement('div'); red.id = 'tvRed'; document.body.appendChild(red);
  addEventListener('keydown', e => {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    if (e.code === 'KeyY' && state.mode === 'play' && !state.xr) tvToggle();
    if (e.code === 'Escape' && TV.open) tvToggle(false);
    if (TV.open && TV.t > .5 && /^Digit[1-9]$/.test(e.code)) { const m = TV_MODS[+e.code.slice(5) - 1]; if (m) tvSet(m.k); }   // 1-5 flips a channel
  });
  canvas.addEventListener('pointerdown', e => { if (e.button === 0) TV.mouse = true; if (e.button === 2) tvStab(); });
  addEventListener('pointerup', e => { if (e.button === 0) TV.mouse = false; });
  canvas.addEventListener('contextmenu', e => { if (tvOn('holy') || DOM.mine) e.preventDefault(); });
})();
function tvToggle(force) {
  const want = force === undefined ? !TV.open : force;
  if (want === TV.open || state.mode !== 'play') return;
  audioOn(); const el = $('tvHtml');
  if (want) {
    TV.open = true; TV.t = 0; TV.closing = -1; TV.drawT = 0;
    if (!state.xr) { el.style.display = 'block'; el.classList.remove('bye', 'pop'); void el.offsetWidth; el.classList.add('pop'); if (document.pointerLockElement) document.exitPointerLock(); }
    if (ac) { tone('sine', 60, 40, .25, .3); noiseHit(ac.currentTime + .12, .3, .08, 'highpass', 5000, .5); tone('sine', 8000, 15000, .6, .02, .15); }   // thunk... then the tube whine
  } else {
    TV.open = false; TV.closing = 0;
    if (!state.xr) { el.classList.remove('pop'); el.classList.add('bye'); }
    if (ac) { tone('sine', 900, 120, .2, .08); noiseHit(ac.currentTime, .08, .06, 'bandpass', 1500, 1); }
  }
}
function tvSet(k) {
  const m = TV_MODS.find(x => x.k === k); if (!m) return;
  if (DOM.phase !== 'off') { toast('⚫ The DOMAIN blocks ALL powers! Win the duel first.', 3); tvSfxNo(); return; }
  if (PV.in) { toast('⚔️ No mod menu in PVP! Find a rare 📺 MOD CHIP instead.', 3); tvSfxNo(); return; }
  tvSfxChan(); TV.drawT = 0;
  if (m.act) { m.go(); return; }
  TV.on[k] = !TV.on[k]; if (m.set) m.set(TV.on[k], false);
}
function tvAntenna() {   // 📡 wiggle the antenna 5 times fast = secret channel
  if (tAll - TV.antT > 3) TV.ant = 0; TV.antT = tAll; TV.ant++;
  if (ac) tone('triangle', 500 + TV.ant * 120, 900 + TV.ant * 120, .1, .08);
  if (TV.ant >= 5) { TV.ant = 0; TV.secret = 9; TV.t = .36; tvSecret('ch0', '📡 SECRET: CHANNEL 0! The Thumpling News Network is ON AIR.'); }
}
function tvStepMenu(dt) {
  if (TV.closing >= 0) { TV.closing += dt; if (TV.closing > .45) { TV.closing = -1; TVM.g.visible = false; $('tvHtml').style.display = 'none'; return; } }
  const vis = TV.open || TV.closing >= 0; if (!vis) { TVM.g.visible = false; return; }
  if (TV.t < 1 || TV.closing >= 0 || (TV.drawT -= dt) < 0) { TV.drawT = .08; tvDraw(); }
  if (!(state.xr || sim.on)) { TVM.g.visible = false; return; }
  const hl = hands[0]; if (!hl.tracked) { TVM.g.visible = false; return; }
  headWorld(_xt1); TVM.g.position.copy(hl.pos).add(_xt2.set(0, .36 * BM.sc, 0)); TVM.g.lookAt(_xt1);
  const s = TV.closing >= 0 ? (TV.closing < .3 ? 1 : 1 - (TV.closing - .3) / .15) : tvBack(Math.min(1, TV.t / .3));
  TVM.g.scale.setScalar(Math.max(.001, s) * BM.sc * TV_BIG); TVM.g.visible = true;
  TVM.ant.forEach((a, i) => { a.a.rotation.z = (i ? -1 : 1) * .45 + Math.sin(tAll * 3 + i) * .05; });
  const hr = hands[1], trig = !!BM.trig[1], fresh = trig && !TV.trigWas; TV.trigWas = trig;
  let hov = -1; TVL.line.visible = TVL.dot.visible = false;
  if (TV.open && TV.t > .6 && hr.tracked) {
    // 🔦 laser pointer: point your right paw at a channel, pull the trigger
    tvAim(_xt4, _xt5); TVM.scr.updateMatrixWorld(); TVM.scr.worldToLocal(_xt3.copy(_xt4)); _xt6.copy(_xt4).add(_xt5); TVM.scr.worldToLocal(_xt6); _xt6.sub(_xt3);
    const t = _xt6.z < -1e-4 ? -_xt3.z / _xt6.z : -1;
    if (t > 0) {
      const hx = _xt3.x + _xt6.x * t, hy = _xt3.y + _xt6.y * t, i = tvRowAt((hx / TV_SW + .5) * TV_W, (.5 - hy / TV_SH) * TV_H);
      if (Math.abs(hx) < TV_SW * .6 && Math.abs(hy) < TV_SH * .6) {
        TVM.scr.localToWorld(_xt2.set(hx, hy, .004)); TVL.dot.position.copy(_xt2); TVL.dot.visible = true;
        TVL.line.position.copy(_xt4); TVL.line.lookAt(_xt2); TVL.line.scale.set(1, 1, Math.max(.01, _xt4.distanceTo(_xt2))); TVL.line.visible = true;
        hov = i; if (fresh && i >= 0 && tAll > TV.pokeT) { TV.pokeT = tAll + .3; tvSet(TV_MODS[i].k); buzz(hr, .6, 30); }
      }
    }
    // 👉 or just poke the screen (very forgiving: anywhere near the glass counts)
    TVM.scr.worldToLocal(_xt3.copy(hr.pos));
    const inGlass = _xt3.z < .06 && _xt3.z > -.06 && Math.abs(_xt3.x) < TV_SW * .6 && Math.abs(_xt3.y) < TV_SH * .6;
    if (inGlass && !TV.pokeIn && tAll > TV.pokeT) {   // counts once each time your finger goes in
      const i = tvRowAt((_xt3.x / TV_SW + .5) * TV_W, (.5 - _xt3.y / TV_SH) * TV_H); if (i >= 0) { TV.pokeT = tAll + .4; tvSet(TV_MODS[i].k); buzz(hr, .6, 30); }
    }
    TV.pokeIn = inGlass;
  }
  if (hov !== TV.hover && (state.xr || sim.on)) { TV.hover = hov; TV.drawT = 0; if (hov >= 0) buzz(hr, .15, 8); }
  if (TV.open && TV.t > .85 && hr.tracked && tAll > TV.pokeT) {
    for (const a of TVM.ant) { a.tip.getWorldPosition(_xt3); if (_xt3.distanceTo(hr.pos) < .05) { TV.pokeT = tAll + .35; tvAntenna(); buzz(hr, .4, 20); } }
  }
}

/* ======================= 🩸 RAGDOLLATION ======================= */
function tvPeople() {
  const L = [];
  for (const [id, f] of MP.others) if (f.head && f.g.visible !== false && !TV.hid.has(f)) L.push({ id, f, kind: 'friend' });
  if (typeof CL !== 'undefined' && CL.on && CL.f && CL.f.g.visible && !TV.hid.has(CL.f)) L.push({ id: 'claude', f: CL.f, kind: 'claude' });
  return L;
}
function tvTorso(f, out) { return f.root ? out.copy(f.root.position).add(_xt5.set(0, .42 * f.root.scale.y, 0)) : out.copy(f.head.position).add(_xt5.set(0, -.35, 0)); }
// a person turns into a floppy dummy right where they stand (same fur), and you can rip it apart. They come back in a few seconds.
function tvRagdoll(P, h, rip, vel) {
  const f = P.f; if (!AV.tpl) { toast('🩸 Still loading the ragdolls, try again in a sec!', 2); return null; }
  const feet = f.root ? f.root.position.clone() : f.head.position.clone().add(V(0, -.85, 0)); feet.y += .04;
  const yaw = (f.root ? f.root.rotation.y : 0) + Math.PI;
  while (RD.list.length >= RD.MAX) rdKill(RD.list[0]);
  const fur = typeof f.color === 'number' && f.color >= 0 ? f.color : pick(RD_FUR);
  const rd = rdSpawnAt(feet, yaw, { fur }); rdTorsoFrame(rd); rdDraw(rd, 0); rd.tvFrom = P.id;
  TV.hid.set(f, 9); f.g.visible = false;
  rdBurst(_xt1.copy(feet).add(_xt2.set(0, .6, 0)), _xUP, 14, feet.y);
  if (vel) { const k = Math.min(1, 6 / Math.max(vel.length(), .1)); for (const q of rd.P) q.o.copy(q.p).addScaledVector(vel, -RD_STEP * .25 * k); }
  if (rip === 'waist') { if (rd.W && !rd.W.ripped) rwRip(rd); } else if (rip && rd.G[rip]) rdRip(rd, rip);
  if (h) { let bi = 0, bd = 1e9; rd.P.forEach((q, i) => { const d = q.p.distanceTo(h.pos); if (d < bd) { bd = d; bi = i; } }); rdGrabAt(h.i, rd, bi, h, 'vr', V().subVectors(rd.P[bi].p, h.pos)); buzz(h, 1, 80); }
  if (P.kind === 'friend') netSend({ t: 'tv', e: 'rag', to: P.id, how: rip ? 'slice' : 'rag' });
  if (ac) { tone('triangle', 300, 900, .14, .14); noiseHit(ac.currentTime, .15, .2, 'bandpass', 2400, 1.2); }
  if (DOM.phase === 'in') DOM.rds.push(rd);
  return rd;
}
function tvGotRagdolled(d) {   // a friend ragdolled you: a red blink, then you pop back at the start
  const f = MP.others.get(d.from), name = f ? f.name : 'Someone';
  toast(d.how === 'slice' ? `🗡️ ${name} SLICED you with the Holy Sword!` : `🩸 ${name} RAGDOLLED you!`, 3.5); tvRed(.8, 600);
  hands.forEach(h => buzz(h, 1, 300)); if (ac) tone('sawtooth', 200, 60, .4, .12);
  setTimeout(() => { if (DOM.phase === 'off') respawn(); }, 900);
}
function tvRed(o, ms) { const r = $('tvRed'); r.style.opacity = o; setTimeout(() => { r.style.opacity = 0; }, ms); if (state.xr) { TV.vrRed = TV.vrRed || (() => { const b = new THREE.Mesh(new THREE.SphereGeometry(.35, 16, 12), new THREE.MeshBasicMaterial({ color: 0xb00010, side: THREE.BackSide, transparent: true, depthTest: false, opacity: 0 })); b.renderOrder = 99; scene.add(b); return b; })(); TV.vrRedT = ms / 1000; TV.vrRedO = o; } }
function tvCutRagdoll(rd, A, B, pad, vel) {   // a blade through a dummy: head, arms, even the waist come off
  if (tAll - (rd.tvCut || 0) < .12) return false; let did = false;
  rd.P.forEach((q, i) => {
    if (q.pin || segPt(q.p, A, B) > q.r + pad) return;
    const g = i === 6 ? 'head' : (i === 7 || i === 9) ? 'armL' : (i === 8 || i === 10) ? 'armR' : null;
    if (g && rd.G[g] && !rd.G[g].ripped) { rdRip(rd, g); did = true; }
    else if (!g && i < 15 && rd.W && !rd.W.ripped && segPt(rd.P[5].p, A, B) < .3) { rwRip(rd); did = true; }
    q.o.copy(q.p).addScaledVector(vel, -RD_STEP * .3);
  });
  if (did) { rd.tvCut = tAll; rd.asleep = false; rd.sleep = 0; rd.stand = 0; sfxSlice(.9); }
  return did;
}

/* ======================= ⚡ SPEEDSTER ======================= */
const SPD_VOL = .8;    // the song is a bit quieter than everything else, so it doesn't blast your ears
const SPD = { song: { buf: null, loading: false, src: null, g: null, want: 0, quietT: 0, offT: 0 }, boltT: 0, fov: 72 };
const SPD_BOLTS = Array.from({ length: 12 }, (_, i) => {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
  const m = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: i % 3 ? 0xffd23a : 0xff7a1a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  m.frustumCulled = false; m.visible = false; scene.add(m); return { m, life: 0 };
});
function spdSet(on, q) {
  hands.forEach(h => { h.stuck = false; h.ready = false; });
  if (on) { audioOn(); spdSongLoad(); if (!q) toast(state.xr ? '⚡ SPEEDSTER! Your arms are LONG now and there is NO speed limit. Swing FAST!' : '⚡ SPEEDSTER! No speed limit: keep running and you get faster and FASTER!', 5); }
  else if (!q) toast('⚡ Speedster off.', 2);
}
function tvLaunchK() { return tvOn('speed') ? 1e6 : 1; }            // 04-loop launch(): no cap on your fling
function tvLaunchBoost() { return tvOn('speed') ? 1.3 : 1; }
function tvMvCap() { return tvOn('speed') ? 3 : .35; }             // 04-loop stepArms(): no cap on a pull either
function tvRunK() { return tvOn('speed') ? 1.7 + TV.runT * 1.2 : 1; }   // 04-loop stepDesktop(): running speed
const _tvSh = V();
function tvArm(v) {   // 04-loop readHands(): SPEEDSTER arms reach 1.6x farther from your shoulders
  if (!tvOn('speed') || !(state.xr || sim.on)) return v;
  _tvSh.copy(camera.position); _tvSh.y -= .2; return v.sub(_tvSh).multiplyScalar(1.6).add(_tvSh);
}
function spdSongLoad() { const S = SPD.song; if (S.buf || S.loading || !ac) return; S.loading = true; fetch('audio/speedster-song.mp3').then(r => r.arrayBuffer()).then(a => ac.decodeAudioData(a)).then(b => { S.buf = b; }).catch(() => { S.loading = false; }); }
function spdSongTo(v, tc) {
  const S = SPD.song; if (!ac) return;
  if (v > 0 && !S.src) {
    if (!S.buf) { spdSongLoad(); return; }
    // 🔁 loops forever (seamless: the loop skips the mp3's tiny silent edges), plain stereo straight to your ears, no 3D panning
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = S.buf; s.loop = true; s.loopStart = .05; s.loopEnd = S.buf.duration - .05;
    g.gain.value = 0; s.connect(g); g.connect(master); s.start(0, .05); S.src = s; S.g = g; S.want = 0;
  }
  if (S.src && S.want !== v) { S.want = v; const t = ac.currentTime, gn = S.g.gain; gn.cancelScheduledValues(t); gn.setValueAtTime(gn.value, t); gn.setTargetAtTime(v, t, tc); }
}
function spdSongStop() { const S = SPD.song; if (S.src) { try { S.src.stop(); } catch (e) { } S.src = null; S.g = null; S.want = 0; } }
function stepSpeed(dt) {
  const p = rig.position, d = Math.hypot(p.x - TV.lastP.x, p.z - TV.lastP.z) / Math.max(dt, 1e-3), dy = (p.y - TV.lastP.y) / Math.max(dt, 1e-3);
  const vx = p.x - TV.lastP.x, vz = p.z - TV.lastP.z; TV.lastP.copy(p);
  if (Math.hypot(d, dy) * Math.max(dt, 1e-3) < 3) TV.spd += (Math.hypot(d, dy * .5) - TV.spd) * Math.min(1, dt * 6);   // teleports don't count
  const on = tvOn('speed');
  if (on && !state.xr && !sim.on) { const k = state.keys, mv = k.KeyW || k.KeyA || k.KeyS || k.KeyD || k.ArrowUp || Math.hypot(state.joy.x, state.joy.y) > .3; TV.runT = mv ? Math.min(5, TV.runT + dt * .8) : Math.max(0, TV.runT - dt * 3); } else TV.runT = 0;
  // 🎵 the song fades in once you're really moving, and fades out when you stop
  const S = SPD.song;
  if (on) {
    if (TV.spd > 9) { S.quietT = 0; spdSongTo(SPD_VOL, 1.4); }
    else if (S.src) { S.quietT += dt; if (S.quietT > 2.5) spdSongTo(0, 1.2); }   // fades out, but keeps looping underneath so it picks up where it was
  } else if (S.src) { spdSongTo(0, .3); if ((S.offT += dt) > 2) { spdSongStop(); S.offT = 0; } }
  // ⚡ lightning crackles off you when you're fast
  if (on && TV.spd > 7 && (SPD.boltT -= dt) < 0) {
    SPD.boltT = .035; const b = SPD_BOLTS.find(o => o.life <= 0); if (b) {
      headWorld(_xt1); _xt2.set(-vx, 0, -vz); if (_xt2.lengthSq() < 1e-8) _xt2.set(0, 0, 1); _xt2.normalize(); const side = _xt3.set(-_xt2.z, 0, _xt2.x);
      const a = b.m.geometry.attributes.position, P = _xt4.copy(_xt1).addScaledVector(side, (Math.random() - .5) * .6); P.y -= state.bodyH * (.1 + Math.random() * .8);
      for (let i = 0; i < 8; i++) { a.setXYZ(i, P.x, P.y, P.z); P.addScaledVector(_xt2, .12 + Math.random() * .14).addScaledVector(side, (Math.random() - .5) * .16); P.y += (Math.random() - .5) * .14; }
      a.needsUpdate = true; b.life = .22; b.m.visible = true;
    }
  }
  for (const b of SPD_BOLTS) if (b.life > 0) { b.life -= dt; b.m.material.opacity = Math.max(0, b.life / .22); if (b.life <= 0) b.m.visible = false; }
  // screens: speed lines + the view stretches wider the faster you go
  if (!state.xr) {
    const fx = $('tvFx'), o = on ? clamp((TV.spd - 8) / 22, 0, .8) : 0; if (Math.abs((+fx.style.opacity || 0) - o) > .02) fx.style.opacity = o.toFixed(2);
    const want = on ? 72 + clamp((TV.spd - 6) * .8, 0, 26) : 72; SPD.fov += (want - SPD.fov) * Math.min(1, dt * 4);
    if (Math.abs(camera.fov - SPD.fov) > .05 && (on || Math.abs(camera.fov - 72) < 30)) { camera.fov = SPD.fov; camera.updateProjectionMatrix(); }
  }
  if (on && TV.spd > 32 && !TV.found.has('mach')) {   // secret: so fast the air goes BOOM
    headWorld(_xt1); confetti(_xt1.clone(), 60, [0xffffff, 0xffd23a, 0xff7a1a]); if (ac) { noiseHit(ac.currentTime, .4, .6, 'lowpass', 900, .7); tone('sine', 90, 30, .8, .4); }
    tvSecret('mach', '⚡ SECRET: SOUND BARRIER! You went so fast the air went BOOM!');
  }
}

/* ======================= 💠 EXPOSITION ======================= */
const XP = { g: null, k: 0, tur: [], fireT: 0, idx: 0, cubes: [], boomT: 0, aimO: V(), aimD: V(), pc: null, held: [null, null] };
const XP_CUBE = .15, XP_CG = new THREE.BoxGeometry(XP_CUBE, XP_CUBE, XP_CUBE), XP_EG = new THREE.EdgesGeometry(XP_CG), XP_EM = new THREE.LineBasicMaterial({ color: 0x7af0ff, transparent: true, opacity: .9 });
function xpBuild() {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const metal = smat(0x23262e, { metalness: .85, roughness: .28, envMap: ENV }), glow = new THREE.MeshBasicMaterial({ color: 0x7af0ff }), dark = smat(0x0d0f14, { metalness: .6, roughness: .4 });
  const pack = new THREE.Mesh(new THREE.BoxGeometry(.15, .24, .07), metal); pack.position.set(0, 0, .02); g.add(pack);   // the backpack they fold out of
  const core = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .02, 16).rotateX(Math.PI / 2), glow); core.position.set(0, .02, .06); g.add(core);
  const ANG = [-.4, .3, .95];
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1, j = i % 3, a = ANG[j], dir = V(s * Math.cos(a), Math.sin(a), .45).normalize(), len = .32 + j * .07, base = V(s * .05, -.06 + j * .07, .045);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(.014, .02, 1, 8), metal); g.add(arm);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(.026, 10, 8), dark); joint.position.copy(base); g.add(joint);
    const head = new THREE.Group(); g.add(head);
    head.add(new THREE.Mesh(new THREE.CylinderGeometry(.045, .05, .12, 12).rotateX(Math.PI / 2), TV_STM));   // static pod
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.053, .007, 6, 20), glow); ring.position.z = .02; head.add(ring);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.013, .016, .17, 10).rotateX(Math.PI / 2), metal); barrel.position.z = .13; head.add(barrel);
    const tip = new THREE.Mesh(new THREE.TorusGeometry(.018, .005, 6, 14), glow); tip.position.z = .215; head.add(tip);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(.006, .06, .08), dark); fin.position.set(0, .05, -.01); head.add(fin);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xbff8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); flash.position.z = .24; head.add(flash);
    XP.tur.push({ arm, head, dir, len, base, flash, ring, rec: 0 });
  }
  XP.g = g;
}
function xpSet(on, q) {
  if (on && !XP.g) xpBuild();
  if (ac) { if (on) { [0, .1, .2, .3, .4, .5].forEach(w => tone('square', 300 + w * 900, 500 + w * 900, .07, .04, w)); noiseHit(ac.currentTime, .6, .08, 'bandpass', 1800, 2); } else tone('square', 900, 200, .35, .05); }
  if (!q) toast(on ? (state.xr ? '💠 EXPOSITION! 6 turrets out of your back. HOLD the right trigger to fire. Grab the cubes too!' : IS_TOUCH ? '💠 EXPOSITION! Hold 🔥 to fire exploding static cubes!' : '💠 EXPOSITION! HOLD click (or C) to fire exploding static cubes! E grabs a cube.') : '💠 Turrets folded away.', 5);
}
function tvAim(o, d) {
  const h = hands[1];
  if ((state.xr || sim.on) && h.tracked) { o.copy(h.pos); d.set(0, -.3, -1).normalize().applyQuaternion(h.paw.getWorldQuaternion(_xtq)); }
  else { headWorld(o); camera.getWorldDirection(d); }
}
function tvFireHeld() { if (state.xr || sim.on) return !!BM.trig[1]; return TV.mouse || TV.touchFire || (!!state.keys.KeyC && !BM.cube); }
function stepExpo(dt) {
  const on = tvOn('expo');
  if (!XP.g) return;
  XP.k = clamp(XP.k + (on ? dt / .8 : -dt / .5), 0, 1);
  XP.g.visible = XP.k > .001 && state.mode === 'play'; if (!XP.g.visible) return;
  headWorld(_xt1); const yaw = tvYaw();
  XP.g.position.set(_xt1.x + Math.sin(yaw) * .17 * BM.sc, _xt1.y - state.bodyH * .42, _xt1.z + Math.cos(yaw) * .17 * BM.sc);
  XP.g.rotation.set(0, yaw, 0); XP.g.scale.setScalar(BM.sc); XP.g.updateMatrixWorld(true);
  headWorld(XP.aimO); camera.getWorldDirection(XP.aimD); _xt3.copy(XP.aimO).addScaledVector(XP.aimD, 30);   // the turrets fire where you LOOK
  XP.tur.forEach((T, i) => {
    const e = clamp(XP.k * 1.7 - i * .12, 0, 1), k = tvBack(e);   // they snap out one after another
    _xt2.copy(T.base).addScaledVector(T.dir, T.len * k);
    T.arm.position.copy(T.base).lerp(_xt2, .5); T.arm.quaternion.setFromUnitVectors(_xUP, T.dir); T.arm.scale.set(1, Math.max(.001, T.len * k), 1);
    T.head.position.copy(_xt2); T.head.scale.setScalar(Math.max(.001, e));
    T.rec = Math.max(0, T.rec - dt * 6); T.head.lookAt(_xt3); T.head.translateZ(-T.rec * .06); T.flash.material.opacity = T.rec;
    T.ring.rotation.z += dt * 4;
  });
  if (on && XP.k > .95 && tvFireHeld() && !TV.open) { if ((XP.fireT -= dt) <= 0) { XP.fireT = .24; xpFire(XP.tur[XP.idx++ % 6]); } } else XP.fireT = 0;
}
function xpFire(T) {
  T.head.updateMatrixWorld(true); const p = T.head.localToWorld(V(0, 0, .26));
  const v = _xt2.copy(XP.aimO).addScaledVector(XP.aimD, 30).sub(p).normalize().multiplyScalar(24).add(_xt4.set((Math.random() - .5) * .8, (Math.random() - .5) * .8 + .6, (Math.random() - .5) * .8));
  xpCube(p, v, true); T.rec = 1;
  if (ac) { tone('square', 1400, 180, .09, .05); noiseHit(ac.currentTime, .07, .07, 'highpass', 2500, .8); }
  buzz(hands[1], .35, 25);
}
function xpCube(p, v, shot) {
  if (XP.cubes.length >= 36) xpKill(XP.cubes[0], false);
  const m = new THREE.Mesh(XP_CG, TV_STM); m.add(new THREE.LineSegments(XP_EG, XP_EM)); m.position.copy(p); m.castShadow = true; scene.add(m);
  const c = { m, v: v.clone(), w: V(rnd() * 14 - 7, rnd() * 14 - 7, rnd() * 14 - 7), life: shot ? 3.5 : 14, held: null, armed: true, shot, rest: false };
  XP.cubes.push(c); return c;
}
function xpKill(c, boom) {
  const i = XP.cubes.indexOf(c); if (i < 0) return; XP.cubes.splice(i, 1); scene.remove(c.m);
  if (c.held === 'pc') XP.pc = null; else if (c.held) XP.held[c.held.i] = null;
  if (boom) tvBoom(c.m.position.clone());
}
function xpGrab(h) {   // VR: catch a cube (even one flying at you)
  if (!XP.cubes.length || !h.tracked || XP.held[h.i]) return false;
  let best = null, bd = .17; for (const c of XP.cubes) { if (c.held) continue; const d = c.m.position.distanceTo(h.pos); if (d < bd) { bd = d; best = c; } }
  if (!best) return false;
  best.held = h; best.armed = false; best.rest = false; XP.held[h.i] = best; buzz(h, .6, 40); if (ac) tone('sine', 700, 1200, .08, .08); return true;
}
function xpDrop(h) {
  const c = XP.held[h.i]; if (!c) return false; XP.held[h.i] = null; c.held = null;
  c.v.copy(h.vel || V()).multiplyScalar(1.6); if (c.v.length() > 30) c.v.setLength(30); c.armed = c.v.length() > 3; c.shot = false; c.life = c.armed ? 6 : 14; return true;
}
function xpHoldPc(c) { c.held = 'pc'; c.armed = false; c.rest = false; XP.pc = c; toast('💠 Got a cube! Press E to THROW it.', 2.5); if (ac) tone('sine', 700, 1200, .08, .08); }
function xpThrowPc() { const c = XP.pc; if (!c) return; XP.pc = null; c.held = null; camera.getWorldDirection(c.v); c.v.multiplyScalar(17); c.v.y += 2.5; c.armed = true; c.shot = false; c.life = 6; if (ac) noiseHit(ac.currentTime, .15, .1, 'bandpass', 900, 1); }
function xpHitsBody(p) {
  for (const rd of RD.list) for (const q of rd.P) if (q.p.distanceTo(p) < q.r + .08) return true;
  for (const P of tvPeople()) if (P.f.head.position.distanceTo(p) < .3 || tvTorso(P.f, _xt5).distanceTo(p) < .35) {
    if (P.kind === 'friend') { _xt5.subVectors(P.f.head.position, p).setY(0).setLength(3.5); netSend({ t: 'bm', e: 'pu', to: P.id, v: [r3(_xt5.x), 2.5, r3(_xt5.z)] }); }
    return true;
  }
  return false;
}
function stepXpCubes(dt) {
  for (let i = XP.cubes.length - 1; i >= 0; i--) {
    const c = XP.cubes[i], m = c.m;
    if (c.held) { if (c.held === 'pc') { camera.updateMatrixWorld(); camera.localToWorld(m.position.set(.22, -.2, -.55)); } else m.position.copy(c.held.pos); m.rotation.y += dt * 2; continue; }
    c.life -= dt;
    if (c.life <= 0) { xpKill(c, c.shot || (c.armed && !c.rest)); continue; }   // shots go off in the air, resting cubes just fizzle
    if (c.rest) { if (c.life < .4) m.scale.setScalar(Math.max(.01, c.life / .4)); continue; }
    c.v.y -= G * (c.shot ? .35 : 1) * dt; m.position.addScaledVector(c.v, dt);
    m.rotation.x += c.w.x * dt; m.rotation.y += c.w.y * dt; m.rotation.z += c.w.z * dt;
    const hit = pawHit(m.position, XP_CUBE * .6), body = !hit && xpHitsBody(m.position);
    if (!hit && !body) continue;
    if (c.armed && (c.shot || c.v.length() > 3)) { xpKill(c, true); continue; }
    c.armed = false;
    if (hit) { m.position.addScaledVector(hit.n, XP_CUBE * .6 - hit.d); const vn = c.v.dot(hit.n); if (vn < 0) c.v.addScaledVector(hit.n, -1.4 * vn); c.v.multiplyScalar(.6); c.w.multiplyScalar(.6); if (hit.n.y > .6 && c.v.length() < .7) c.rest = true; }
  }
}
// 💥 a 2x boom (the normal Berry Menu explosion is k = 1). Booms are spaced out a little so a long burst can't lag the Quest.
function tvBoom(p) {
  if (tAll - XP.boomT > .2) { XP.boomT = tAll; bmBoom(p, 2, true); netSend({ t: 'bm', e: 'boom', p: [r3(p.x), r3(p.y), r3(p.z)], k: 2 }); }
  else { for (let i = 0; i < 10; i++) rfxAdd(p, _xt2.set(Math.random() - .5, Math.random(), Math.random() - .5).multiplyScalar(5), .025, .025, .025, pick([0xffd25a, 0xff7a1a, 0xffffff]), .6, 6, .5, p.y - 3); if (ac) noiseHit(ac.currentTime, .3, .25, 'lowpass', 700, .7); }
  tvBlast(p, 1.7);
}
function tvBlast(p, R) {   // the blast rips nearby dummies and throws them (and you, a bit)
  for (const rd of RD.list) {
    let near = false;
    for (const gn in rd.G) { const G2 = rd.G[gn]; if (G2.ripped) continue; if (G2.parts.some(i => rd.P[i].p.distanceTo(p) < R * .6) && Math.random() < .7) rdRip(rd, gn); }
    if (rd.W && !rd.W.ripped && rd.P[5].p.distanceTo(p) < R * .4) rwRip(rd);
    for (const q of rd.P) { _xt2.subVectors(q.p, p); const d = _xt2.length(), f = (R - d) / R; if (f > 0 && !q.pin) { near = true; q.o.copy(q.p).addScaledVector(_xt2.normalize(), -f * .13); q.o.y -= f * .05; } }
    if (near) { rd.asleep = false; rd.sleep = 0; rd.stand = 0; rd.calm = 0; }
  }
  headWorld(_xt1); _xt2.subVectors(_xt1, p); const d = _xt2.length();
  if (d < 2.2 && DOM.phase === 'off') { state.vel.addScaledVector(_xt2.normalize(), (2.2 - d) * 2.5); state.vel.y += (2.2 - d) * 1.5; hands.forEach(h => { h.stuck = false; }); }
}

/* ======================= 🗡️ THE HOLY SWORD ======================= */
const HSW = { g: null, halo: null, pA: V(), P: V(), Q: new THREE.Quaternion(), A: V(), B: V(), pB: V(), tipV: V(), sw: { t: 9, dir: 1, kind: 'slash' }, ready: false, two: false, buzzT: 0, humT: 0 };
const HSW_T = [.34, .22, .38], DOM_T = [.12, .13, .2];
function hsBuild() {
  const g = makeSword(); g.traverse(o => { if (o.isMesh) { o.material = TV_STM; o.castShadow = true; } });
  const halo = new THREE.Mesh(new THREE.BoxGeometry(.085, .64, .03), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .12, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.y = .43; g.add(halo);
  g.scale.setScalar(3); g.visible = false; scene.add(g); HSW.g = g; HSW.halo = halo;
}
function hsSet(on, q) {
  if (on && !HSW.g) hsBuild(); HSW.ready = false;
  if (on && ac) { sfxChoir(); sfxShing(); }
  if (!q) toast(on ? (state.xr ? '🗡️ THE HOLY SWORD! It is HEAVY: use both paws on the handle to swing it faster. It cuts EVERYTHING.' : '🗡️ THE HOLY SWORD! Click = big heavy swing, right click = stab. It cuts EVERYTHING.') : '🗡️ The Holy Sword fades away.', 5);
}
// PC / phone: where a held sword sits in front of the camera, and the swing (windup -> strike -> back to rest)
const PCS = { rest: [V(.26, -.3, -.45), V(.3, .6, -.75)], wind: [V(.36, -.02, -.32), V(.75, .55, -.35)], end: [V(-.28, -.36, -.55), V(-.8, -.4, -.45)], sWind: [V(.2, -.28, -.22), V(0, .06, -1)], sEnd: [V(.1, -.2, -.85), V(0, 0, -1)] };
const _xpa = V(), _xpb = V(), _xpc = V(), _xpd = V();
function pcSwordPose(sw, T, P, Q) {
  const t = sw.t, stab = sw.kind === 'stab', W = stab ? PCS.sWind : PCS.wind, E = stab ? PCS.sEnd : PCS.end, mir = !stab && sw.dir < 0;
  const get = (pose, i, out) => { out.copy(pose[i]); if (mir && pose !== PCS.rest) out.x = -out.x; return out; };
  let a = PCS.rest, b = PCS.rest, k = 0;
  if (t < T[0]) { b = W; k = t / T[0]; k = k * k * (3 - 2 * k); }
  else if (t < T[0] + T[1]) { a = W; b = E; k = (t - T[0]) / T[1]; }
  else if (t < T[0] + T[1] + T[2]) { a = E; k = (t - T[0] - T[1]) / T[2]; k = k * k * (3 - 2 * k); }
  _xpa.lerpVectors(get(a, 0, _xpc), get(b, 0, _xpd), k);
  _xpb.lerpVectors(get(a, 1, _xpc), get(b, 1, _xpd), k).normalize();
  camera.updateMatrixWorld(); camera.localToWorld(P.copy(_xpa)); camera.getWorldQuaternion(_xtq); _xpb.applyQuaternion(_xtq);
  Q.setFromUnitVectors(_xUP, _xpb);
  return t >= T[0] && t < T[0] + T[1];   // true = the strike part of the swing (it cuts)
}
function tvSwingSfx(heavy) { if (!ac) return; noiseHit(ac.currentTime, heavy ? .45 : .22, heavy ? .22 : .14, 'bandpass', heavy ? 500 : 1100, 1.2); }
function tvClick() {   // 41-pc-controls pcPunch(): a click swings your sword instead of punching
  if (state.xr || BM.open || TV.open) return false;
  if (DOM.phase !== 'off') { if (DOM.mine && !DOM.lost) domSwing('slash'); return true; }
  if (PV.in && PV.item) { pvUse(); return true; }
  if (tvOn('holy')) { const tot = HSW_T[0] + HSW_T[1] + HSW_T[2]; if (HSW.sw.t > tot * .7) { HSW.sw.t = 0; HSW.sw.dir *= -1; HSW.sw.kind = 'slash'; tvSwingSfx(true); } return true; }
  if (tvOn('expo')) return true;   // clicking fires the turrets
  return false;
}
function tvStab() {
  if (state.xr || TV.open) return;
  if (DOM.mine && !DOM.lost) { domSwing('stab'); return; }
  if (tvOn('holy')) { const tot = HSW_T[0] + HSW_T[1] + HSW_T[2]; if (HSW.sw.t > tot * .7) { HSW.sw.t = 0; HSW.sw.kind = 'stab'; tvSwingSfx(true); } }
}
function stepHoly(dt) {
  const on = tvOn('holy');
  if (!HSW.g) return;
  HSW.g.visible = on && state.mode === 'play'; if (!HSW.g.visible) { HSW.ready = false; return; }
  let strike = false; const h = hands[1];
  if (state.xr || sim.on) {
    if (!h.tracked) { HSW.g.visible = false; return; }
    vrPose(h, _xt1, _xtq2);
    const hl = hands[0]; HSW.g.updateMatrixWorld(true); HSW.two = hl.tracked && hl.pos.distanceTo(HSW.g.localToWorld(_xt2.set(0, .06, 0))) < .28;
    if (!HSW.ready) { HSW.P.copy(_xt1); HSW.Q.copy(_xtq2); HSW.ready = true; }
    HSW.P.lerp(_xt1, 1 - Math.exp(-dt * 30));
    const ang = HSW.Q.angleTo(_xtq2); HSW.Q.slerp(_xtq2, 1 - Math.exp(-dt * (HSW.two ? 11 : 4.2)));   // HEAVY: the blade lags behind your wrist
    if (ang > .25 && (HSW.buzzT -= dt) < 0) { HSW.buzzT = .08; buzz(h, clamp(ang, .2, 1), 50); if (HSW.two) buzz(hl, clamp(ang, .2, 1) * .7, 50); }
  } else { if (HSW.sw.t < 3) HSW.sw.t += dt; strike = pcSwordPose(HSW.sw, HSW_T, HSW.P, HSW.Q); HSW.ready = true; }
  HSW.g.position.copy(HSW.P); HSW.g.quaternion.copy(HSW.Q); HSW.g.updateMatrixWorld(true);
  HSW.pA.copy(HSW.A); HSW.pB.copy(HSW.B); HSW.g.localToWorld(HSW.A.copy(BLADE_A)); HSW.g.localToWorld(HSW.B.copy(BLADE_B));
  HSW.tipV.subVectors(HSW.B, HSW.pB).multiplyScalar(1 / Math.max(dt, 1e-3)); if (HSW.tipV.length() > 70) HSW.tipV.set(0, 0, 0);
  const sp = HSW.tipV.length(); HSW.halo.material.opacity = .1 + Math.min(.35, sp * .03);
  if (ac && sp > 4 && (HSW.humT -= dt) < 0) { HSW.humT = .3; noiseHit(ac.currentTime, .3, Math.min(.12, sp * .008), 'bandpass', 300 + sp * 20, 2); }
  if ((state.xr || sim.on) ? sp > 2.2 : (strike && sp > .8)) holyCut(sp);
}
function holyCut(sp) {
  const A = HSW.A, B = HSW.B;
  for (let k = 1; k <= 4; k++) { _xt4.lerpVectors(HSW.pA, A, k / 4); _xt5.lerpVectors(HSW.pB, B, k / 4); for (const rd of RD.list.slice()) tvCutRagdoll(rd, _xt4, _xt5, .1, HSW.tipV); }   // a fast swing is checked in between frames too
  for (const P of tvPeople()) { const f = P.f; if (segPt(f.head.position, A, B) < .24) tvRagdoll(P, null, 'head', HSW.tipV); else if (segPt(tvTorso(f, _xt6), A, B) < .3) tvRagdoll(P, null, pick(['armL', 'armR', 'waist']), HSW.tipV); }
  for (const c of XP.cubes.slice()) if (!c.held && segPt(c.m.position, A, B) < .14) xpKill(c, true);
  tvCutWorld(A, B, HSW.tipV, sp);
}
const _xcw1 = V(), _xcw2 = V(), _xcw3 = V(), _xcwN = V(), _xhl1 = V(), _xhl2 = V();
function tvCutWorld(A, B, vel, sp) {   // yard cubes get sliced, glass breaks, playground toys get whacked
  if (state.area !== 'arena' || !AR.ready) return;
  _xcwN.subVectors(B, A).cross(vel); const okN = _xcwN.lengthSq() > 1e-6; if (okN) _xcwN.normalize();
  if (okN) for (const pc of AR.pieces) {
    if (!pc.body || pc.dying || pc.held || pc.pane || pc.inQ || pc.pop < 1 || tAll - (pc.hsT || 0) < .3) continue;
    if (!mine(pc)) continue;
    const t = pc.body.translation(); _xcw1.set(t.x, t.y, t.z).add(ARENA);
    segNear(_xcw1, A, B, _xcw2); if (_xcw2.distanceTo(_xcw1) > pc.rad) continue;
    _xcw3.copy(_xcw2).sub(ARENA); toLocal(pc, _xcw3, _xhl1); if (outside(pc.parts, _xhl1) > .03) continue;
    toLocal(pc, _xcw3.add(_xcwN), _xhl2); _xhl2.sub(_xhl1).normalize();
    pc.hsT = tAll; pc.inQ = true; AR.cutQ.push({ pc, lines: [[_xhl2.clone(), _xhl2.dot(_xhl1)]], bis: [], nMain: _xhl2.clone(), e: _xhl1.clone(), sp, extreme: false });
    sfxSlice(.8);
  }
  if (typeof GL !== 'undefined') for (const pane of GL.panes) {
    if (tAll - (pane.hsT || 0) < .25) continue;
    for (let s = 0; s <= 6; s++) {
      _xcw1.lerpVectors(A, B, s / 6); if (paneSdf(pane, _xcw1, _xcw2) > .05) continue;
      pane.hsT = tAll; toPane(pane, _xcw3.copy(_xcw1).sub(ARENA), _xhl1);
      glassHit(pane, clamp(_xhl1.x, -pane.W / 2 + .03, pane.W / 2 - .03), clamp(_xhl1.y, .05, pane.H - .05), Math.max(6, sp * 1.8), vel.clone(), { R: .25 }); break;
    }
  }
  if (typeof PGND !== 'undefined' && PGND.dyn) for (const D of PGND.dyn) {
    if (!D.b || tAll - (D.hsT || 0) < .3) continue; const t = D.b.translation(); _xcw1.set(t.x, t.y, t.z).add(ARENA);
    if (segPt(_xcw1, A, B) > .4) continue; D.hsT = tAll; const m = D.b.mass() * .5; D.b.applyImpulse({ x: vel.x * m, y: vel.y * m + m * 2, z: vel.z * m }, true);
  }
}

/* ======================= ⚫ DOMAIN ======================= */
const DOM = { phase: 'off', t: 0, R: 7.5, O: V(), C: V(), back: V(), sw: [], foe: null, sph: null, floor: null, col: null, ids: [], saved: null, mine: null, lost: false, over: 0, armsOff: [false, false],
  sendT: 0, remote: new Map(), clashT: 0, clashN: 0, seed: 1, rds: [], endT: 0, pool: {}, swing: { t: 9, dir: 1, kind: 'slash' }, grind: null, iCast: false };
const DOM_TYPES = ['regular', 'glass', 'static'], DOM_FT = { W: .6, S: .3, R: .45 };
const DOM_FOE_M = new THREE.MeshStandardMaterial({ map: TVS.t, color: 0x5a5a68, roughness: .8 });
const _xd1 = V(), _xd2 = V(), _xd3 = V(), _xd4 = V(), _xd5 = V(), _xc1 = V(), _xc2 = V(), _xdq = new THREE.Quaternion();
function domConcrete() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#8b8a86'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const v = 110 + Math.random() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v - 4},.35)`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(55,55,52,${.06 + Math.random() * .08})`; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 40, 0, 7); g.fill(); }   // stains
  g.strokeStyle = 'rgba(45,45,45,.55)'; g.lineWidth = 1.2;
  for (let i = 0; i < 7; i++) { let x = Math.random() * 256, y = Math.random() * 256; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) { x += (Math.random() - .5) * 40; y += (Math.random() - .5) * 40; g.lineTo(x, y); } g.stroke(); }   // cracks
  g.strokeStyle = 'rgba(70,70,68,.7)'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256);   // slab joints
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function domBuildRoom() {
  const g = new THREE.Group(); scene.add(g);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(DOM.R + .2, DOM.R + .2, .5, 56), new THREE.MeshStandardMaterial({ color: 0xffffff, map: domConcrete(), roughness: .95 })); floor.position.y = -.25; floor.receiveShadow = true; g.add(floor);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(DOM.R + .2, .03, 6, 80), new THREE.MeshBasicMaterial({ color: 0x5a0010, fog: false })); ring.rotation.x = Math.PI / 2; ring.position.y = .01; g.add(ring);
  const lamp = new THREE.PointLight(0xdde4ff, 1.4, 22, 1.2); lamp.position.y = 6; g.add(lamp);   // one cold light way up in the dark
  const N = 90, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const a = Math.random() * 7, r = Math.random() * DOM.R; pos.set([Math.cos(a) * r, Math.random() * 5, Math.sin(a) * r], i * 3); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xbfbfc8, size: .03, transparent: true, opacity: .5, depthWrite: false, fog: false })); g.add(dust);
  DOM.floor = g; DOM.dust = dust;
}
function domSwordMesh(type) {
  const pool = DOM.pool[type] || (DOM.pool[type] = []); let g = pool.pop();
  if (!g) { g = makeSword(); if (type === 'glass') g.traverse(o => { if (o.isMesh) o.material = glassSwordM; }); else if (type === 'static') g.traverse(o => { if (o.isMesh) o.material = TV_STM; }); g.userData.type = type; scene.add(g); }
  g.visible = true; return g;
}
function domFree(g) { if (!g) return; g.visible = false; (DOM.pool[g.userData.type] || (DOM.pool[g.userData.type] = [])).push(g); }
function domCast() {
  if (DOM.phase !== 'off') { toast('⚫ You are already in a DOMAIN!', 2.5); return; }
  if (state.mode !== 'play' || (typeof ART_CS !== 'undefined' && ART_CS.on) || CS.on) return;
  headWorld(_xd1); const feet = _xd1.clone(); feet.y -= state.bodyH;
  const ids = []; for (const [id, f] of MP.others) if (f.head && Math.hypot(f.head.position.x - feet.x, f.head.position.z - feet.z) < DOM.R && Math.abs(f.head.position.y - feet.y) < 6) ids.push(id);
  const seed = (Math.random() * 1e9) | 0;
  netSend({ t: 'tv', e: 'dom', o: [r3(feet.x), r3(feet.y), r3(feet.z)], s: seed, ids });
  tvToggle(false); domStart(feet, seed, ids, true);
}
function domStart(O, seed, ids, mine) {
  Object.assign(DOM, { phase: 'grow', t: 0, seed, ids, iCast: mine, lost: false, over: 0, armsOff: [false, false], clashN: 0, mine: null, endT: 0, rds: [] }); DOM.O.copy(O);
  domSavePowers();
  if (!DOM.sph) { DOM.sph = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, fog: false })); scene.add(DOM.sph); }
  DOM.sph.visible = true; DOM.sph.position.copy(O); DOM.sph.scale.setScalar(.01);
  brBig('⚫ DOMAIN', 2.2); setTimeout(() => { if ($('brBig').textContent.includes('DOMAIN')) brBig(''); }, 2300);
  if (ac) { tone('sawtooth', 40, 90, 2, .2); tone('sine', 30, 60, 2.2, .35); noiseHit(ac.currentTime, 2, .2, 'lowpass', 300, .5); [0, .55, 1.1, 1.55].forEach(w => tone('sine', 70, 40, .18, .45, w)); }   // rumble + heartbeat
  hands.forEach(h => buzz(h, .6, 1800));
}
function domSavePowers() {
  if (DOM.saved) return;
  DOM.saved = { tv: Object.assign({}, TV.on), bm: { grab: BM.grab, plat: BM.plat, nograv: BM.nograv, cube: BM.cube, stop: BM.stop, drama: BM.drama }, art: typeof ART !== 'undefined' ? [...ART.powers] : [] };
  if (BM.grab) bmSize(1); if (BM.stop) bmClearStatues(true);
  Object.assign(BM, { grab: false, plat: false, nograv: false, cube: false, stop: false, drama: false }); bmDraw();
  if (typeof ART !== 'undefined') { ART.powers.clear(); ART.fly = false; }
  for (const k in TV.on) if (TV.on[k]) { TV.on[k] = false; const m = TV_MODS.find(x => x.k === k); if (m && m.set) m.set(false, true); }
  if (XP.pc) xpThrowPc();
}
function domRestorePowers() {
  const S = DOM.saved; DOM.saved = null; if (!S) return;
  for (const k in S.tv) if (S.tv[k]) { TV.on[k] = true; const m = TV_MODS.find(x => x.k === k); if (m && m.set) m.set(true, true); }
  if (S.bm.grab) bmSize(2); Object.assign(BM, S.bm); bmDraw();
  if (typeof ART !== 'undefined') S.art.forEach(p => ART.powers.add(p));
}
function domEnter() {
  DOM.phase = 'in'; DOM.t = 0;
  DOM.C.copy(DOM.O); DOM.C.y += 300;   // 300 m straight up: everything else is past the camera's far edge, so it's just you, the floor and the dark
  DOM.back.copy(rig.position);
  DOM.sph.position.copy(DOM.C); DOM.sph.scale.setScalar(DOM.R + .4);
  if (!DOM.floor) domBuildRoom(); DOM.floor.visible = true; DOM.floor.position.copy(DOM.C);
  DOM.col = addCol({ t: 1, x: DOM.C.x, z: DOM.C.z, cy: DOM.C.y - .25, hy: .25, r: DOM.R + .2, tag: 'rock' });
  headWorld(_xd1); rig.position.y += DOM.C.y - (_xd1.y - state.bodyH) + .05;
  state.vel.set(0, 0, 0); state.velBuf.length = 0; hands.forEach(h => { h.stuck = false; h.ready = false; });
  // the swords: same spots and types for everyone in the domain (from the shared seed)
  const rng = tvRng(DOM.seed), types = [0, 1, 2, 0, 1, 2];
  for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
  DOM.sw = types.map((ti, i) => {
    const a = i / 6 * Math.PI * 2 + rng() * .6, r = 2.2 + rng() * 3.2, x = DOM.C.x + Math.cos(a) * r, z = DOM.C.z + Math.sin(a) * r;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI + (rng() - .5) * .35, rng() * 6.28, (rng() - .5) * .35, 'YXZ'));
    const stuckP = V(x, DOM.C.y - .22, z).sub(_xd2.copy(BLADE_B).applyQuaternion(q));   // tip buried 22 cm in the concrete
    const g = domSwordMesh(DOM_TYPES[ti]); g.visible = false;
    return { i, g, type: DOM_TYPES[ti], st: 'wait', dropT: .7 + i * .38, stuckP, q, pos: V(), vy: 0, k: 0, by: null, h: null, def: V(), A: V(), B: V(), pB: V(), tipV: V(), y0: 0, mash: 0, desk: false };
  });
  // nobody else came along? then you fight THE STATIC
  DOM.foe = DOM.iCast && !DOM.ids.length ? domFoeMake() : null;
  if (!state.xr) domFlash('#000', 700);
  toast(state.xr ? '⚫ NO POWERS in here! Squeeze grip on a sword handle and PULL it out of the concrete. First HEAD OFF wins!' : IS_TOUCH ? '⚫ NO POWERS! Walk to a sword, tap ✋ Grab fast to pull it out, then ⚔️ Use to swing. First HEAD OFF wins!' : '⚫ NO POWERS! Walk to a sword and MASH E to pull it out. Click = slash, right click = stab. First HEAD OFF wins!', 8);
}
function domFlash(col, ms) { const fl = $('mdBlind'); if (!fl) return; fl.style.display = 'flex'; fl.style.background = col; fl.style.transition = ''; fl.style.opacity = 1; fl.textContent = ''; setTimeout(() => { fl.style.transition = 'opacity .8s'; fl.style.opacity = 0; }, ms * .3); setTimeout(() => { fl.style.display = 'none'; fl.style.background = '#000'; fl.style.opacity = 1; fl.style.transition = ''; }, ms + 800); }
function domEnd(send) {
  if (DOM.phase === 'off') return;
  if (send) netSend({ t: 'tv', e: 'dend' });
  const wasIn = DOM.phase === 'in'; DOM.phase = 'off';
  if (DOM.col) { const j = colliders.indexOf(DOM.col); if (j >= 0) colliders.splice(j, 1); hands.forEach(h => { if (h.col === DOM.col) h.stuck = false; }); DOM.col = null; }
  if (DOM.sph) DOM.sph.visible = false; if (DOM.floor) DOM.floor.visible = false;
  DOM.sw.forEach(s => domFree(s.g)); DOM.sw = []; DOM.mine = null; domGrind(0);
  for (const R of DOM.remote.values()) domFree(R.g); DOM.remote.clear();
  if (DOM.foe) { scene.remove(DOM.foe.f.g); DOM.foe = null; }
  DOM.rds.forEach(rd => { if (RD.list.includes(rd)) rdKill(rd); }); DOM.rds = [];
  for (const f of MP.others.values()) if (f.tvArmOff) { f.tvArmOff = null; if (f.arms) f.arms.forEach(a => { a.up.visible = a.fore.visible = a.elbow.visible = true; }); f.paws.forEach(p => { p.visible = true; }); }
  DOM.armsOff = [false, false]; AV.arms.forEach(a => { if (a) a.up.visible = a.fore.visible = a.elbow.visible = true; });
  headWorld(_xd1); if (wasIn && _xd1.distanceTo(DOM.C) < DOM.R + 30) { rig.position.copy(DOM.back); state.vel.set(0, 0, 0); state.velBuf.length = 0; hands.forEach(h => { h.stuck = false; h.ready = false; }); }
  if (!state.xr) { camera.rotation.z = 0; domFlash('#fff', 500); }
  $('tvRed').style.opacity = 0; brBig('');
  domRestorePowers();
  if (ac) { tone('sine', 1200, 200, .6, .1); noiseHit(ac.currentTime, .5, .12, 'lowpass', 800, .6); }
}
function domGrind(v) {
  if (!ac) return;
  if (v > 0 && !DOM.grind) { const n = noiseLoop(), fl = ac.createBiquadFilter(), g = ac.createGain(); fl.type = 'lowpass'; fl.frequency.value = 260; g.gain.value = 0; n.connect(fl); fl.connect(g); g.connect(master); n.start(); DOM.grind = { n, g }; }
  if (DOM.grind) { if (v > 0) DOM.grind.g.gain.setTargetAtTime(Math.min(.45, v), ac.currentTime, .04); else { const t = ac.currentTime; DOM.grind.g.gain.setTargetAtTime(0, t, .03); DOM.grind.n.stop(t + .2); DOM.grind = null; } }
}
function domHilt(s, out) { return s.g.localToWorld(out.set(0, .05, 0)); }
// grabbing / pulling / holding your sword
function domGrab(h) {
  if (DOM.armsOff[h.i] || DOM.lost || DOM.mine) return true;
  let best = null, bd = .17;
  for (const s of DOM.sw) { if (s.st !== 'stuck' && s.st !== 'loose') continue; const d = domHilt(s, _xd1).distanceTo(h.pos); if (d < bd) { bd = d; best = s; } }
  if (!best) return false;
  if (best.st === 'loose') { domTake(best, h); return true; }
  Object.assign(best, { st: 'pull', by: 'me', h, k: 0, y0: h.pos.y, desk: false });
  buzz(h, .7, 80); if (ac) tone('sine', 70, 50, .4, .3); toast('💪 It\'s stuck in the concrete! Keep squeezing and PULL it up!', 2.5); return true;
}
function domDrop(h) {
  if (DOM.phase !== 'in') return false;
  const s = DOM.sw.find(o => o.h === h && o.by === 'me'); if (!s) return false;
  if (s.st === 'pull') { s.st = 'stuck'; s.by = null; s.h = null; s.k = 0; domGrind(0); toast('😤 It sank back in! Pull harder!', 1.5); return true; }
  if (s.st === 'held') { domLetGo(s); return true; }
  return false;
}
function domTake(s, h) {
  Object.assign(s, { st: 'held', by: 'me', h, desk: false }); DOM.mine = s; domGrind(0);
  netSend({ t: 'tv', e: 'dtake', i: s.i }); sfxShing(); buzz(h, 1, 120);
  toast(`⚔️ You got a ${s.type.toUpperCase()} sword! Now take their HEAD!`, 3);
}
function domLetGo(s) {
  s.st = 'loose'; s.by = null; s.h = null; if (DOM.mine === s) DOM.mine = null;
  s.pos.copy(s.g.position); s.vy = 0; s.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6.28, Math.PI / 2));
  netSend({ t: 'tv', e: 'ddrop', i: s.i, p: [r3(s.pos.x), r3(s.pos.y), r3(s.pos.z)] });
}
function domDesk() {   // PC / phone: E (✋ Grab) = pull a sword out (mash it!) or drop yours
  if (DOM.lost) return true;
  if (DOM.mine) { domLetGo(DOM.mine); return true; }
  const h = !DOM.armsOff[1] ? hands[1] : !DOM.armsOff[0] ? hands[0] : null; if (!h) { toast('🦀 No arms left...', 2); return true; }
  headWorld(_xd1); let best = null, bd = 2.3;
  for (const s of DOM.sw) { if (!(s.st === 'stuck' || s.st === 'loose' || (s.st === 'pull' && s.desk))) continue; const d = _xd1.distanceTo(s.g.position); if (d < bd) { bd = d; best = s; } }
  if (!best) { toast('🗡️ Walk up to a sword and press E!', 2); return true; }
  if (best.st === 'loose') { domTake(best, h); return true; }
  if (best.st === 'stuck') { Object.assign(best, { st: 'pull', by: 'me', desk: true, mash: 0, k: 0, h }); toast(IS_TOUCH ? '💪 It\'s stuck! TAP ✋ Grab fast to yank it out!' : '💪 It\'s stuck! MASH E to yank it out!', 2.5); }
  best.mash += .14; if (ac) tone('square', 80 + best.k * 200, 60, .08, .08);
  return true;
}
function domSwing(kind) {
  const tot = DOM_T[0] + DOM_T[1] + DOM_T[2]; if (DOM.swing.t < tot * .75) return;
  DOM.swing.t = 0; DOM.swing.kind = kind; if (kind === 'slash') DOM.swing.dir *= -1; tvSwingSfx(false);
}
function domBladeEnds(s, dt) {
  s.g.updateMatrixWorld(true); s.pB.copy(s.B); s.g.localToWorld(s.A.copy(BLADE_A)); s.g.localToWorld(s.B.copy(BLADE_B));
  s.tipV.subVectors(s.B, s.pB).multiplyScalar(1 / Math.max(dt, 1e-3)); if (s.tipV.length() > 50) s.tipV.set(0, 0, 0);
}
function domStepSwords(dt) {
  for (const s of DOM.sw) {
    if (s.st === 'wait') { if (DOM.t > s.dropT) { s.st = 'fall'; s.g.visible = true; s.pos.copy(s.stuckP); s.pos.y += 18; s.vy = -4; if (ac) tone('sine', 2200, 400, .8, .04); } continue; }
    if (s.st === 'fall') {
      s.vy -= 30 * dt; s.pos.y += s.vy * dt;
      if (s.pos.y <= s.stuckP.y) {   // THUNK: it spears into the concrete
        s.pos.copy(s.stuckP); s.st = 'stuck';
        _xd1.copy(s.stuckP).add(_xd2.copy(BLADE_B).applyQuaternion(s.q)); _xd1.y = DOM.C.y + .02;
        for (let i = 0; i < 14; i++) rfxAdd(_xd1, _xd2.set(Math.random() - .5, Math.random() * 1.2, Math.random() - .5).multiplyScalar(2.2), .03, .03, .03, pick([0x8b8a86, 0x6a6a68, 0xb0b0aa]), 1.2, 9.8, .3, DOM.C.y);
        if (ac) { noiseHit(ac.currentTime, .25, .35, 'lowpass', 500, .8); tone('square', 180, 60, .15, .1); } tvClang(.35);
        headWorld(_xd3); const near = _xd3.distanceTo(_xd1); hands.forEach(h => buzz(h, clamp(1 - near / 6, .1, .7), 60));
      }
      s.g.position.copy(s.pos); s.g.quaternion.copy(s.q); continue;
    }
    if (s.st === 'stuck') { s.g.position.copy(s.stuckP); s.g.quaternion.copy(s.q); continue; }
    if (s.st === 'pull') {
      if (s.by === 'me') {   // the struggle (it fights back, just like the Artifact)
        let want;
        if (s.desk) { s.mash = Math.max(0, s.mash - dt * .3); want = s.mash; }
        else { if (!s.h.tracked) { s.st = 'stuck'; s.by = null; s.h = null; domGrind(0); continue; } want = clamp((s.h.pos.y - s.y0) / .45, 0, 1.1); }
        const prev = s.k; s.k += (Math.min(1.05, want) - s.k) * Math.min(1, dt * 2); if (!s.desk && want < s.k) s.k -= dt * .3; s.k = Math.max(0, s.k);
        const moving = Math.abs(s.k - prev) / Math.max(dt, 1e-3);
        if (!s.desk && Math.random() < dt * 2.5) { s.h.stuck = false; buzz(s.h, 1, 120); if (ac) tone('square', 60, 40, .1, .1); }
        if ((s.tick = (s.tick || 0) - dt) < 0) { s.tick = .07; buzz(s.h, Math.min(1, .3 + moving + s.k * .5), 60); }
        domGrind(.1 + moving * .6);
        if (s.k > .96) { domTake(s, s.h); continue; }
      }
      const sh = .02 * (s.k + .3);
      s.g.position.copy(s.stuckP).add(_xd1.set((Math.random() - .5) * sh, s.k * .3, (Math.random() - .5) * sh)); s.g.quaternion.copy(s.q);
      if (Math.random() < dt * 10) rfxAdd(_xd2.set(s.g.position.x, DOM.C.y + .02, s.g.position.z), _xd3.set(Math.random() - .5, 1.2, Math.random() - .5), .02, .02, .02, 0x8b8a86, .8, 9.8, .3, DOM.C.y);
      continue;
    }
    if (s.st === 'loose') { if (s.pos.y > DOM.C.y + .03) { s.vy -= G * dt; s.pos.y = Math.max(DOM.C.y + .03, s.pos.y + s.vy * dt); } s.g.position.copy(s.pos); s.g.quaternion.copy(s.q); continue; }
    if (s.st === 'gone') s.g.visible = false;
  }
}
function domOthers() {   // every other blade in here: THE STATIC's and your friends'
  const L = [];
  if (DOM.foe && DOM.foe.sw) { const s = DOM.foe.sw; L.push({ A: s.A, B: s.B, sp: s.tipV.length(), who: 'foe' }); }
  for (const [id, R] of DOM.remote) if (tAll - R.t < .5) L.push({ A: R.A, B: R.B, sp: R.sp, who: id });
  return L;
}
function domFriendsIn() { const L = []; for (const [id, f] of MP.others) if (f.head && f.head.position.distanceTo(DOM.C) < DOM.R + 3) L.push([id, f]); return L; }
function domMyBlade(dt) {
  const s = DOM.mine; if (!s || DOM.lost) return;
  let strike = false;
  if (state.xr || sim.on) { if (!s.h.tracked) return; vrPose(s.h, _xd1, _xdq); }
  else { if (DOM.swing.t < 3) DOM.swing.t += dt; strike = pcSwordPose(DOM.swing, DOM_T, _xd1, _xdq); }
  s.def.multiplyScalar(Math.exp(-dt * 8)); s.g.position.copy(_xd1).add(s.def); s.g.quaternion.copy(_xdq);
  domBladeEnds(s, dt);
  const sp = s.tipV.length(), vr = state.xr || sim.on;
  const active = vr ? sp > 1.8 : strike;
  const stab = vr ? (_xd2.subVectors(s.B, s.A).normalize().dot(s.tipV) > 1.3) : (strike && DOM.swing.kind === 'stab');
  if ((DOM.sendT -= dt) < 0) { DOM.sendT = .066; netSend({ t: 'tv', e: 'ds', i: s.i, y: s.type, a: [r3(s.A.x), r3(s.A.y), r3(s.A.z)], b: [r3(s.B.x), r3(s.B.y), r3(s.B.z)] }); }
  // ⚔️ swords hit each other (CLANG) instead of passing through
  for (const o of domOthers()) { const d = segSeg(s.A, s.B, o.A, o.B, _xc1, _xc2); if (d < .07 && tAll - DOM.clashT > .2 && (sp > 1 || o.sp > 1)) domClash(s, o, _xc1, _xc2); }
  if (!active && !stab) return;
  if (DOM.foe && DOM.foe.st !== 'dead') domHitFoe(s, stab);
  for (const [id, f] of domFriendsIn()) domHitFriend(s, id, f, stab);
}
function domClash(s, o, c1, c2) {
  DOM.clashT = tAll; DOM.clashN++;
  const n = _xd3.subVectors(c1, c2); if (n.lengthSq() < 1e-8) n.set(0, 1, 0); n.normalize();
  s.def.addScaledVector(n, .12); const p = _xd4.addVectors(c1, c2).multiplyScalar(.5);
  for (let i = 0; i < 16; i++) rfxAdd(p, _xd5.set(Math.random() - .5, Math.random() * .8, Math.random() - .5).multiplyScalar(4).addScaledVector(n, 1.5), .008, .008, .03, pick([0xfff2a0, 0xffd25a, 0xffffff]), .45, 9.8, .4, DOM.C.y);
  tvClang(); if (s.h) buzz(s.h, 1, 70);
  if (o.who === 'foe' && DOM.foe) { const F = DOM.foe; F.stag = Math.max(F.stag, .7); F.atk = null; if (F.sw) F.sw.def.addScaledVector(n, -.15); }
  if (DOM.clashN === 10) tvSecret('dance', '⚔️ SECRET: SWORD DANCE! 10 clashes in one duel!');
}
function domStuffing(p, dir, n) { rdBurst(p, dir || _xUP, n || 16, DOM.C.y); if (ac) { noiseHit(ac.currentTime, .18, .25, 'bandpass', 2600, 1.4); tone('triangle', 700, 220, .18, .12); } }
// your blade vs THE STATIC
function domHitFoe(s, stab) {
  const F = DOM.foe;
  for (let k = 0; k <= 8; k++) { _xd1.lerpVectors(s.A, s.B, k / 8); if (_xd1.distanceTo(F.hp) < .19) { domFoeDie(s.tipV); return; } }
  for (let i = 0; i < 2; i++) if (!F.armsOff[i] && segSeg(s.A, s.B, F.sh[i], F.paw[i], _xc1, _xc2) < .07) { domFoeArm(i, _xc1); return; }
  if (tAll - (F.hitT || 0) < .4) return;
  if (stab && s.B.distanceTo(F.torso) < .3) { F.hitT = tAll; F.stag = 1.2; F.atk = null; domStuffing(s.B.clone(), _xd2.copy(s.tipV).normalize(), 24); F.P.addScaledVector(_xd2.setY(0), .4); toast('🗡️ STAB!', 1.2); if (s.h) buzz(s.h, 1, 120); }
  else if (segPt(F.torso, s.A, s.B) < .28) { F.hitT = tAll; F.stag = Math.max(F.stag, .35); domStuffing(F.torso.clone(), null, 8); }
}
function domHitFriend(s, id, f, stab) {
  if (tAll - (f.tvHitT || 0) < .35 || DOM.over) return;
  for (let k = 0; k <= 8; k++) { _xd1.lerpVectors(s.A, s.B, k / 8); if (_xd1.distanceTo(f.head.position) < .19) {
    f.tvHitT = tAll; netSend({ t: 'tv', e: 'dhit', to: id, part: 'head' });
    tvRagdoll({ id, f, kind: 'none' }, null, 'head', s.tipV); domWin(f.name); return; } }
  if (f.thump && f.torso) for (let i = 0; i < 2; i++) {
    if (f.tvArmOff && f.tvArmOff[i]) continue; f.torso.localToWorld(_xd2.copy(SHOULDER[i]));
    if (segSeg(s.A, s.B, _xd2, f.paws[i].position, _xc1, _xc2) < .07) { f.tvHitT = tAll; (f.tvArmOff || (f.tvArmOff = [false, false]))[i] = true; netSend({ t: 'tv', e: 'dhit', to: id, part: i ? 'armR' : 'armL' }); domStuffing(_xc1.clone(), null, 18); return; }
  }
  if (stab && s.B.distanceTo(tvTorso(f, _xd3)) < .3) { f.tvHitT = tAll; netSend({ t: 'tv', e: 'dhit', to: id, part: 'stab' }); domStuffing(s.B.clone(), null, 20); }
}
function domWin(name) {
  if (DOM.over) return; DOM.over = 1; DOM.endT = 4.5;
  brBig(`🏆 HEAD OFF! YOU WIN!`, 3); sfxWin(); headWorld(_xd1); confetti(_xd1.clone().add(V(0, .5, 0)), 120); hands.forEach(h => buzz(h, 1, 300));
  toast(`🏆 You took ${name}'s head! The domain is closing...`, 4);
}
function domLose(by) {
  if (DOM.over) return; DOM.over = -1; DOM.lost = true; DOM.endT = 4;
  if (DOM.mine) domLetGo(DOM.mine);
  const name = by === 'foe' ? 'THE STATIC' : (MP.others.get(by) || { name: 'Someone' }).name;
  brBig('💀 HEAD OFF... YOU LOSE', 3); toast(`💀 ${name} sliced your head off!`, 4); tvRed(.55, 3500);
  if (ac) { tone('sawtooth', 300, 40, 1, .2); noiseHit(ac.currentTime, .3, .4, 'bandpass', 1800, 1); }
  hands.forEach(h => buzz(h, 1, 600)); headWorld(_xd1); domStuffing(_xd1.clone(), _xUP, 30);
  if (by !== 'foe') netSend({ t: 'tv', e: 'dlose', by });
}
function domMyArmOff(i) {
  if (DOM.armsOff[i]) return; DOM.armsOff[i] = true;
  if (DOM.mine && DOM.mine.h === hands[i]) domLetGo(DOM.mine);
  domStuffing(hands[i].pos.clone(), null, 18); tvRed(.4, 400); toast('💔 Your arm got cut off!', 2.5); buzz(hands[i], 1, 300);
  netSend({ t: 'tv', e: 'darm', side: i });
}
/* ---------- 😈 THE STATIC: a bot made of TV static that fights you when you're alone ---------- */
function domFoeMake() {
  const f = makeFriend(0x222228, 0x222228, ''); f.label.visible = false;
  f.g.traverse(o => { if (o.isMesh && o.material && (o.material.name === 'Fur' || o.material === f.fur || f.paws.some(p => p.userData.fur === o.material))) o.material = DOM_FOE_M; });
  headWorld(_xd1); _xd2.set(_xd1.x - DOM.C.x, 0, _xd1.z - DOM.C.z); if (_xd2.lengthSq() < .01) _xd2.set(1, 0, 0); _xd2.normalize();
  const P = V().copy(DOM.C).addScaledVector(_xd2, -3.5);
  return { f, P, yaw: 0, yawT: 0, st: 'seek', t: 0, sw: null, tgt: null, hand: 1, armsOff: [false, false], atk: null, stag: 0, think: 1.5, walk: 0, hitT: 0, hp: V(), torso: V(), sh: [V(), V()], paw: [V(), V()], told: false };
}
const _xf1 = V(), _xf2 = V(), _xf3 = V(), _xf4 = V(), _xf5 = V(), _xf6 = V(), _xf7 = V(), _xf8 = V();
function domFoeTake(s) { const F = DOM.foe; Object.assign(s, { st: 'held', by: 'foe', h: null }); F.sw = s; F.st = 'fight'; F.think = 1; if (ac) { tone('sawtooth', 90, 45, .5, .15); sfxShing(); } if (!F.told) { F.told = true; toast('😈 THE STATIC grabbed a sword! Block it (CLANG), duck it, then take its HEAD!', 4.5); } }
function domStepFoe(dt) {
  const F = DOM.foe; if (!F || F.st === 'dead') return;
  const C = DOM.C; headWorld(_xf1);
  _xf2.set(_xf1.x - F.P.x, 0, _xf1.z - F.P.z); const dMe = _xf2.length(); _xf2.normalize();
  const slow = F.hand === 1 ? 1 : 1.3, noArms = F.armsOff[0] && F.armsOff[1];
  let go = null, spd = 0; F.yawT = Math.atan2(-_xf2.x, -_xf2.z);
  if (F.stag > 0) { F.stag -= dt; F.P.addScaledVector(_xf2, -dt * .6); }
  else if (noArms) { go = _xf4.copy(F.P).addScaledVector(_xf2, -3); spd = 2.2; F.yawT = Math.atan2(_xf2.x, _xf2.z); }   // no arms: it runs away!
  else if (F.st === 'seek') {
    let best = null, bd = 1e9; for (const s of DOM.sw) { if (s.st !== 'stuck' && s.st !== 'loose') continue; const d = Math.hypot(s.g.position.x - F.P.x, s.g.position.z - F.P.z); if (d < bd) { bd = d; best = s; } }
    if (best) {
      _xf3.set(best.g.position.x - F.P.x, 0, best.g.position.z - F.P.z); F.yawT = Math.atan2(-_xf3.x, -_xf3.z);
      if (bd > .5) { go = _xf4.set(best.g.position.x, C.y, best.g.position.z); spd = 2.3; }
      else if (best.st === 'loose') domFoeTake(best);
      else { best.st = 'pull'; best.by = 'foe'; best.k = 0; F.st = 'pull'; F.t = 0; F.tgt = best; }
    }
  } else if (F.st === 'pull') {
    const s = F.tgt; F.t += dt; s.k = Math.min(1, F.t / 1.7);
    if (s.st !== 'pull' || s.by !== 'foe') F.st = 'seek';
    else if (F.t > 1.7) domFoeTake(s);
  } else if (F.st === 'fight') {
    if (!F.sw) F.st = 'seek';
    else if (F.atk) {
      const A = F.atk, t0 = A.t; A.t += dt / slow; const W = DOM_FT.W, S = DOM_FT.S;
      _xf3.set(A.aim.x - F.P.x, 0, A.aim.z - F.P.z); const dA = _xf3.length(); _xf3.normalize(); F.yawT = Math.atan2(-_xf3.x, -_xf3.z);
      if (t0 < W && A.t >= W && ac) { noiseHit(ac.currentTime, .3, .2, 'bandpass', 900, 1.2); tone('sawtooth', 160, 70, .25, .08); }
      if (A.t > W && A.t < W + S && dA > .75) F.P.addScaledVector(_xf3, Math.min(dA - .75, dt * 4.5));   // the lunge
      if (A.t > W + S + DOM_FT.R) F.atk = null;
    } else {
      if (dMe > 1.5) { go = _xf4.set(_xf1.x, C.y, _xf1.z); spd = 1.7; } else if (dMe < 1) F.P.addScaledVector(_xf2, -dt * 1.2);
      F.P.addScaledVector(_xf5.set(-_xf2.z, 0, _xf2.x), Math.sin(tAll * .9) * .5 * dt);   // circles you
      if ((F.think -= dt) <= 0 && dMe < 2.3 && !DOM.lost && !DOM.over) { F.think = (1.3 + Math.random() * 1.3) * slow; F.atk = { kind: Math.random() < .55 ? 'h' : 'v', t: 0, aim: _xf1.clone(), hit: false }; if (ac) tone('sawtooth', 120, 60, .35, .08); }
    }
  }
  if (go && spd) { _xf3.set(go.x - F.P.x, 0, go.z - F.P.z); const d = _xf3.length(); if (d > .05) F.P.addScaledVector(_xf3.normalize(), Math.min(d, spd * dt)); F.walk += dt * spd * 5; }
  _xf3.set(F.P.x - C.x, 0, F.P.z - C.z); const r = _xf3.length(); if (r > DOM.R - .6) F.P.addScaledVector(_xf3, (DOM.R - .6 - r) / r);
  F.P.y = C.y;
  let dy = F.yawT - F.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); F.yaw += dy * Math.min(1, dt * 8);
  domPoseFoe(dt);
  if (F.sw && F.atk && !F.atk.hit && !DOM.over) { const A = F.atk; if (A.t > DOM_FT.W && A.t < DOM_FT.W + DOM_FT.S) domFoeStrike(); }
}
function domPoseFoe(dt) {
  const F = DOM.foe, f = F.f, y = F.yaw, fwd = _xf6.set(-Math.sin(y), 0, -Math.cos(y)), rt = _xf7.set(Math.cos(y), 0, -Math.sin(y));
  const bob = Math.abs(Math.sin(F.walk)) * .025;
  F.hp.set(F.P.x, F.P.y + .85 + bob, F.P.z); F.torso.set(F.P.x, F.P.y + .42, F.P.z);
  if (f.root) { f.root.position.set(F.P.x, F.P.y + bob, F.P.z); f.root.rotation.set(0, y, 0); f.root.scale.setScalar(1); }
  f.head.position.copy(F.hp); f.head.quaternion.setFromEuler(_xte.set(F.stag > 0 ? -.35 : 0, y, 0, 'YXZ')); f.head.scale.setScalar(1);
  for (let i = 0; i < 2; i++) F.sh[i].copy(F.P).addScaledVector(_xUP, .58 + bob).addScaledVector(rt, i ? .235 : -.235);
  const sw = Math.sin(F.walk) * .12;
  for (let i = 0; i < 2; i++) F.paw[i].copy(F.sh[i]).addScaledVector(_xUP, -.33).addScaledVector(fwd, .12 + (i ? sw : -sw));
  if (F.st === 'pull' && F.tgt) { domHilt(F.tgt, _xf8); F.paw[0].copy(_xf8).addScaledVector(rt, -.04); F.paw[1].copy(_xf8).addScaledVector(rt, .04).addScaledVector(_xUP, .07); }
  const s = F.sw;
  if (s) {
    const hd = F.hand, sd = hd ? 1 : -1, A = F.atk, W = DOM_FT.W, S = DOM_FT.S, R = DOM_FT.R; let th = 1.35, u = .75, e = 0, vert = false;
    if (A) {
      vert = A.kind === 'v'; const th0 = vert ? .9 : 1.35, thW = vert ? -.55 : -.7, thE = vert ? 2.35 : Math.PI + .45, t = A.t;
      if (t < W) { const q = t / W; e = q; th = th0 + (thW - th0) * q * q * (3 - 2 * q); } else if (t < W + S) { e = 1; th = thW + (thE - thW) * ((t - W) / S); } else { const q = Math.min(1, (t - W - S) / R); e = 1 - q; th = thE + (th0 - thE) * q; }
      u = .75 + (.05 - .75) * e;
    }
    const dir = vert ? _xf3.copy(_xUP).multiplyScalar(Math.cos(th)).addScaledVector(fwd, Math.sin(th)).addScaledVector(rt, sd * .12) : _xf3.copy(rt).multiplyScalar(sd * Math.cos(th)).addScaledVector(fwd, Math.sin(th)).addScaledVector(_xUP, u);
    dir.normalize();
    const hand = _xf4.copy(F.sh[hd]).addScaledVector(fwd, .05).addScaledVector(dir, .28);
    if (A && !vert) hand.y += (A.aim.y - .05 - hand.y) * e;   // raises the blade to your head height
    if (F.stag > 0) hand.y -= .15;
    F.paw[hd].copy(hand);
    s.def.multiplyScalar(Math.exp(-dt * 8)); s.g.position.copy(hand).add(s.def); s.g.quaternion.setFromUnitVectors(_xUP, dir);
    domBladeEnds(s, dt);
  }
  f.paws.forEach((p, i) => { p.position.copy(F.paw[i]); p.quaternion.setFromEuler(_xte.set(0, y, 0)); p.visible = !F.armsOff[i]; });
  if (f.thump) { poseFriendArms(f, 1, y); f.arms.forEach((a, i) => { a.up.visible = a.fore.visible = a.elbow.visible = !F.armsOff[i]; }); }
}
function domFoeStrike() {   // its blade vs your head (and your arms)
  const F = DOM.foe, s = F.sw; headWorld(_xf1);
  for (let k = 0; k <= 8; k++) { _xf2.lerpVectors(s.A, s.B, k / 8); if (_xf2.distanceTo(_xf1) < .17) { F.atk.hit = true; domLose('foe'); return; } }
  camera.getWorldDirection(_xf5); _xf5.y = 0; _xf5.normalize();
  for (let i = 0; i < 2; i++) {
    const h = hands[i]; if (DOM.armsOff[i] || !h.paw.visible) continue;
    _xf3.copy(_xf1).add(_xf6.set(-_xf5.z, 0, _xf5.x).multiplyScalar(i ? .18 : -.18)); _xf3.y -= .28;
    if (segSeg(s.A, s.B, _xf3, h.pos, _xc1, _xc2) < .05) { F.atk.hit = true; domMyArmOff(i); return; }
  }
}
function domFoeArm(i, at) {
  const F = DOM.foe; F.armsOff[i] = true; F.stag = .8; F.atk = null; domStuffing(at.clone(), null, 22);
  // the arm drops to the floor
  const paw = F.f.paws[i].clone(); paw.traverse(o => { o.visible = true; }); scene.add(paw); DOM.rds.push({ fake: paw }); rfxAdd(at, _xd2.set(0, 1, 0), .01, .01, .01, 0xffffff, .1, 0, 0, DOM.C.y);
  paw.userData.vy = 1; paw.position.copy(F.paw[i]); DOM.loose = DOM.loose || []; DOM.loose.push(paw);
  if (i === F.hand && F.sw) { const s = F.sw; F.sw = null; Object.assign(s, { st: 'loose', by: null }); s.pos.copy(s.g.position); s.vy = 0; s.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6.28, Math.PI / 2)); }
  if (!F.armsOff[1 - i]) { F.hand = 1 - i; if (!F.sw) F.st = 'seek'; } else { F.st = 'flee'; toast('🦀 THE STATIC has no arms left! Finish it!', 3); }
  toast(i === F.hand ? '💥 You cut off its arm!' : '💥 You cut off its sword arm! It dropped the sword!', 2.5);
}
function domFoeDie(vel) {
  const F = DOM.foe; F.st = 'dead'; F.f.g.visible = false;
  if (F.sw) { const s = F.sw; F.sw = null; Object.assign(s, { st: 'loose', by: null }); s.pos.copy(s.g.position); s.vy = 0; s.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6.28, Math.PI / 2)); }
  if (AV.tpl) {   // it turns into a ragdoll and its head goes flying
    const rd = rdSpawnAt(F.P.clone().add(V(0, .04, 0)), F.yaw + Math.PI, { fur: 0x2a2a30 }); rdTorsoFrame(rd); rdDraw(rd, 0); DOM.rds.push(rd);
    F.armsOff.forEach((off, i) => { if (off) rdRip(rd, i ? 'armR' : 'armL'); });
    rdRip(rd, 'head'); _xd2.copy(vel).setY(0); if (_xd2.lengthSq() < .01) _xd2.set(0, 0, 1); _xd2.setLength(3); _xd2.y = 5;
    rd.G.head.parts.forEach(i => { rd.P[i].o.copy(rd.P[i].p).addScaledVector(_xd2, -RD_STEP); });
  }
  domWin('THE STATIC');
}
function domStepRemote(dt) { for (const R of DOM.remote.values()) R.g.visible = tAll - R.t < .5; }
function stepDomain(dt) {
  if (DOM.phase === 'off') return;
  DOM.t += dt;
  if (DOM.phase === 'grow') {
    const k = Math.min(1, DOM.t / 2), e = k * k * (3 - 2 * k); DOM.sph.scale.setScalar(Math.max(.01, e * DOM.R));
    if (!state.xr) camera.rotation.z = (Math.random() - .5) * .025 * k;
    if (DOM.t >= 2) domEnter();
    return;
  }
  headWorld(_xd1); const dx = _xd1.x - DOM.C.x, dz = _xd1.z - DOM.C.z, r = Math.hypot(dx, dz);
  if (r > DOM.R + 10 || _xd1.y < DOM.C.y - 30) { domEnd(false); return; }   // you left (respawn button): the domain is over for you
  if (r > DOM.R - .45) { const k = (r - (DOM.R - .45)) / r; rig.position.x -= dx * k; rig.position.z -= dz * k; const vn = (state.vel.x * dx + state.vel.z * dz) / r; if (vn > 0) { state.vel.x -= dx / r * vn; state.vel.z -= dz / r * vn; } }   // the black wall
  if (_xd1.y < DOM.C.y - 2) { rig.position.y += DOM.C.y + state.bodyH - _xd1.y; state.vel.set(0, 0, 0); }
  domStepSwords(dt); domMyBlade(dt); domStepFoe(dt); domStepRemote(dt);
  if (DOM.loose) DOM.loose.forEach(p => { if (p.position.y > DOM.C.y + .05) { p.userData.vy -= G * dt; p.position.y = Math.max(DOM.C.y + .05, p.position.y + p.userData.vy * dt); p.rotation.z += dt * 4; } });
  for (let i = 0; i < 2; i++) if (DOM.armsOff[i]) { hands[i].paw.visible = false; const a = AV.arms[i]; if (a) a.up.visible = a.fore.visible = a.elbow.visible = false; }
  for (const f of MP.others.values()) if (f.tvArmOff) f.tvArmOff.forEach((off, i) => { if (!off) return; f.paws[i].visible = false; if (f.arms) f.arms[i].up.visible = f.arms[i].fore.visible = f.arms[i].elbow.visible = false; });
  if (DOM.dust) DOM.dust.rotation.y += dt * .03;
  if (DOM.lost && !state.xr) { const k = Math.min(1, (4 - DOM.endT) / 1.2); camera.position.y = state.bodyH * (1 - k * .85); camera.rotation.z = k * 1.3; }   // your head falls off...
  if (DOM.endT > 0) { if ((DOM.endT -= dt) <= 0) { if (DOM.loose) { DOM.loose.forEach(p => scene.remove(p)); DOM.loose = null; } domEnd(true); } }
  else if (DOM.t > 150 && !DOM.over) { DOM.over = 2; DOM.endT = 3.5; brBig('⏱️ TIME\'S UP! Everybody keeps their head.', 3); }
}

/* ======================= grabbing, PC keys and the network ======================= */
function tvGrab(h) {   // 13-yard-play grabAny(): runs first
  if (DOM.phase === 'in') return domGrab(h);
  if (DOM.phase === 'grow') return true;
  if (pvGrab(h)) return true;   // 99-pvp loot
  if (xpGrab(h)) return true;
  if (tvOn('rag') && h.tracked) {
    let best = null, bd = .34;
    for (const P of tvPeople()) { const d = Math.min(P.f.head.position.distanceTo(h.pos), tvTorso(P.f, _xt6).distanceTo(h.pos)); if (d < bd) { bd = d; best = P; } }
    if (best) { tvRagdoll(best, h); return true; }
  }
  return false;
}
function tvDrop(h) { return domDrop(h) || pvRelease(h) || xpDrop(h); }
function tvDesk() {    // 13-yard-play deskInteract(): E / ✋ Grab
  if (DOM.phase === 'in') return domDesk();
  if (DOM.phase === 'grow') return true;
  if (pvDesk()) return true;
  if (XP.pc) { xpThrowPc(); return true; }
  if (XP.cubes.length) { const c = aimAt(3, f => XP.cubes.forEach(c => { if (!c.held) f(c, c.m.position, .12); })); if (c) { xpHoldPc(c); return true; } }
  if (tvOn('rag')) {
    const P = aimAt(2.8, f => tvPeople().forEach(P => f(P, tvTorso(P.f, V()), .45)));
    if (P) { tvRagdoll(P, null); toast(IS_TOUCH ? '🩸 RAGDOLLED! Aim at an arm or the head, ✋ Grab, and walk back to RIP!' : '🩸 RAGDOLLED! Now hold click on an arm or the head and pull!', 4); return true; }
  }
  return false;
}
function tvNet(d) {
  if (d.e === 'rag') { if (d.to === MP.me) tvGotRagdolled(d); return; }
  if (d.e === 'dom') { if (DOM.phase === 'off' && (d.ids || []).includes(MP.me)) { const f = MP.others.get(d.from); toast(`⚫ ${f ? f.name : 'Someone'} opened a DOMAIN on you!`, 3); domStart(V(...d.o), d.s | 0, [d.from], false); } return; }
  if (DOM.phase === 'off') return;
  if (d.e === 'dend') { domEnd(false); return; }
  if (d.e === 'ds' && DOM.phase === 'in') {
    let R = DOM.remote.get(d.from); if (!R || R.type !== d.y) { if (R) domFree(R.g); R = { g: domSwordMesh(DOM_TYPES.includes(d.y) ? d.y : 'regular'), type: d.y, A: V(), B: V(), sp: 0, t: tAll }; DOM.remote.set(d.from, R); }
    const pB = _xd4.copy(R.B); R.A.set(...d.a); R.B.set(...d.b); R.sp = pB.distanceTo(R.B) / Math.max(tAll - R.t, .02); R.t = tAll;
    const dir = _xd5.subVectors(R.B, R.A).normalize(); R.g.position.copy(R.A).addScaledVector(dir, -BLADE_A.y); R.g.quaternion.setFromUnitVectors(_xUP, dir); R.g.visible = true;
    const s = DOM.sw[d.i]; if (s && s.by !== 'me' && s.st !== 'gone') { s.st = 'gone'; s.g.visible = false; }
    return;
  }
  if (d.e === 'dtake') { const s = DOM.sw[d.i]; if (s && s.by !== 'me') { s.st = 'gone'; s.g.visible = false; } return; }
  if (d.e === 'ddrop') { const s = DOM.sw[d.i]; if (s) { Object.assign(s, { st: 'loose', by: null, h: null, vy: 0 }); s.pos.set(...d.p); s.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6.28, Math.PI / 2)); s.g.visible = true; } const R = DOM.remote.get(d.from); if (R) R.t = -9; return; }
  if (d.e === 'dhit' && d.to === MP.me) { if (d.part === 'head') domLose(d.from); else if (d.part === 'stab') { tvRed(.45, 400); toast('🗡️ You got STABBED!', 1.5); hands.forEach(h => buzz(h, 1, 200)); } else domMyArmOff(d.part === 'armR' ? 1 : 0); return; }
  if (d.e === 'darm') { const f = MP.others.get(d.from); if (f) (f.tvArmOff || (f.tvArmOff = [false, false]))[d.side ? 1 : 0] = true; return; }
  if (d.e === 'dlose') { const f = MP.others.get(d.from); if (d.by === MP.me) domWin(f ? f.name : 'them'); else toast(`💀 ${f ? f.name : 'Someone'} lost their head!`, 3); }
}

/* ======================= every frame ======================= */
const TV_PAWM = new THREE.MeshStandardMaterial({ map: TVS.t, color: 0xdfe8ff, roughness: .5, emissive: 0x9fd8ff, emissiveMap: TVS.t, emissiveIntensity: .55 });
function tvPaws(on) {   // 📺 any mod on = your paws, fingers and arms turn to TV static
  TV.pawOn = on;
  const sw = o => { if (!o || !o.isMesh) return; if (on) { if (!o.userData.m0) o.userData.m0 = o.material; o.material = TV_PAWM; } else if (o.userData.m0) { o.material = o.userData.m0; o.userData.m0 = null; } };
  hands.forEach((h, i) => {
    h.paw.children.forEach(c => { if (c.isGroup) c.traverse(sw); });   // the paw body + fingers (not the wrist watch)
    const a = AV.arms && AV.arms[i]; if (a) [a.up, a.fore, a.elbow].forEach(m => m && m.traverse(sw));
  });
  if (on && ac) { noiseHit(ac.currentTime, .25, .06, 'highpass', 4000, .6); }
}
function stepTV(dt) {
  const pawWant = state.mode === 'play' && ((DOM.phase === 'off' && TV_MODS.some(m => !m.act && TV.on[m.k])) || !!PV.chip);
  if (pawWant !== TV.pawOn) tvPaws(pawWant);
  TV.t += dt; if (TV.secret > 0) TV.secret -= dt;
  if (state.mode !== 'play' && TV.open) tvToggle(false);
  const show = state.mode === 'play' && !state.xr ? 'block' : 'none'; if (TV.btn.style.display !== show) TV.btn.style.display = show;
  const fire = state.mode === 'play' && !state.xr && IS_TOUCH && tvOn('expo') ? 'block' : 'none'; if (TV.fire.style.display !== fire) TV.fire.style.display = fire;
  if ((TVS.T -= dt) < 0 && (XP.k > 0 || (HSW.g && HSW.g.visible) || DOM.phase !== 'off' || TV.open || TV.closing >= 0 || XP.cubes.length)) { TVS.T = .07; tvNoise(); }
  TVS.t.offset.set(Math.random(), Math.random());
  tvStepMenu(dt);
  // ragdolled people stay hidden for a bit, then pop back
  for (const [f, t] of TV.hid) { const left = t - dt; if (left <= 0 || !f.g.parent) { TV.hid.delete(f); if (f.g.parent && !(typeof CL !== 'undefined' && f === CL.f && !CL.on)) f.g.visible = true; } else { TV.hid.set(f, left); f.g.visible = false; } }
  if (TV.vrRed) { TV.vrRedT -= dt; headWorld(TV.vrRed.position); TV.vrRed.material.opacity = TV.vrRedT > 0 ? TV.vrRedO : 0; TV.vrRed.visible = TV.vrRedT > 0 && state.xr; }
  if (state.mode === 'play') { stepSpeed(dt); stepExpo(dt); stepXpCubes(dt); stepHoly(dt); stepDomain(dt); }
  stepPvp(dt);
  if (!TV.told && state.mode === 'play' && store.get('kg-tvtold') !== '1' && (TV.toldT += dt) > 12) { TV.told = true; store.set('kg-tvtold', '1'); toast(state.xr ? '📺 NEW: the TV MENU! Press Y on your left controller.' : '📺 NEW: the TV MENU! Press Y (or tap 📺).', 6); }
}
window.__kg.tv = { TVM, TVL, TV, TV_MODS, tvToggle, tvSet, XP, HS: HSW, DOM, SPD, tvRagdoll, domCast, domEnd, tvPeople, tvGrab, tvDrop, tvDesk, tvClick, domFoeDie, domLose };
