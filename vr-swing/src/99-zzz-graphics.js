
/* ======================================================================
   ✨ GRAPHICS: NORMAL / ULTRA (Nov 30, "make the graphics WAY better ... ULTRA")
   NORMAL = exactly the game as it was (fast on Quest). ULTRA = opt-in eye candy:
     everywhere: film-style colour (ACES tone mapping), sky reflections on every shiny thing (the sky's env map),
                 crisper + wider sun shadows (2048 map), a glowing sun in the sky, floating golden sparkles
     VR:         sharper picture (1.25x render scale, less blurry edges). Takes effect the next time you press Enter VR.
     PC/phone:   real BLOOM glow, 4x anti-aliasing, a soft vignette + a little extra colour (post effects)
   Switch it: the ✨ Graphics button on the start menu (works on Quest too, before Enter VR),
              the big ✨ button by the spawn (slap it in VR), or the L key on PC ("L for Looks").
   Saved in localStorage 'kg-gfx'. Test hook: __kg.gfx.
   ====================================================================== */
const GFX = { mode: 'normal', post: null, inPost: false, motes: null, sunS: null, golden: false, taps: [], stare: 0, found: new Set(), base: null, flash: 0 };
try { JSON.parse(store.get('kg-gfxsec') || '[]').forEach(s => GFX.found.add(s)); } catch (e) { }
{ const q = new URLSearchParams(location.search).get('gfx'); GFX.mode = (q || store.get('kg-gfx')) === 'ultra' ? 'ultra' : 'normal'; }
const GFX_HEMI = scene.children.find(o => o.isHemisphereLight);
const GFX_SUNDIR = V(12, 24, 8).normalize();
GFX.base = { hemi: GFX_HEMI ? GFX_HEMI.intensity : 1, sunI: sun.intensity, sunC: sun.color.getHex(), fog: scene.fog.color.getHex(), bg: scene.background.getHex(),
  top: scene.userData.sky.material.uniforms.top.value.getHex(), bot: scene.userData.sky.material.uniforms.bot.value.getHex(), shadow: sun.shadow.mapSize.x, sc: { ...sun.shadow.camera } };
const _gx1 = V(), _gx2 = V();
// a softer copy of the water's sky reflection: gives every shiny thing a sky to reflect without flooding it with light
const GFX_ENV = (() => {
  const sc = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; void main(){ vec3 n = normalize(d); float h = n.y;
      vec3 c = h > 0.0 ? mix(vec3(.62, .76, .92), vec3(.2, .45, .9), pow(h, .55)) : mix(vec3(.36, .46, .3), vec3(.18, .26, .14), min(1.0, -h * 3.0));
      float s = max(0.0, dot(n, normalize(vec3(.42, .84, .28)))); c += vec3(1.0, .95, .85) * (pow(s, 600.0) * 12.0 + pow(s, 30.0) * .25);
      gl_FragColor = vec4(c * .55, 1.0); }` });
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m));
  return pmrem.fromScene(sc, 0).texture;
})();

/* ----- the glowing sun + its soft halo (a sprite that always sits out toward the sun) ----- */
GFX.sunS = (() => {
  const g = new THREE.Group(); g.visible = false;
  const mk = (s, c, o) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); m.scale.setScalar(s); m.renderOrder = -1; m.userData.pfNo = true; g.add(m); return m; };
  mk(14, 0xffffff, 1); mk(42, 0xfff0c0, .55); mk(110, 0xffd890, .22);
  g.userData.pfNo = true; scene.add(g); return g;
})();

/* ----- golden sparkles that drift around you (one draw call) ----- */
GFX.motes = (() => {
  const N = 360, R = 14, pos = new Float32Array(N * 3), ph = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 2 * R; pos[i * 3 + 1] = Math.random() * 6; pos[i * 3 + 2] = (Math.random() - .5) * 2 * R; ph[i] = Math.random() * 7; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, c: { value: V() }, R: { value: R }, px: { value: 1 }, col: { value: new THREE.Color(0xfff1a8) } },
    vertexShader: `attribute float ph; uniform float t; uniform vec3 c; uniform float R; uniform float px; varying float a;
      void main(){ vec3 p = position; p.x += sin(t*.3+ph*3.)*1.2; p.z += cos(t*.25+ph*2.)*1.2; p.y += sin(t*.5+ph)*.5;
        p.xz = c.xz + mod(p.xz - c.xz + R, 2.*R) - R; p.y += c.y - 1.;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        a = (.55 + .45*sin(t*2.+ph*5.)) * smoothstep(R, R*.5, length(p.xz - c.xz));
        gl_PointSize = px * 26. / max(.5, -mv.z); }`,
    fragmentShader: `uniform vec3 col; varying float a; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(col, a * pow(1. - d*2., 2.)); }` });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.visible = false; pts.userData.pfNo = true; scene.add(pts); return pts;
})();

/* ----- PC/phone post effects: bloom + AA + vignette (loaded only the first time ULTRA is on, never in VR) ----- */
async function gfxPostLoad() {
  if (GFX.post || GFX.postLoading) return; GFX.postLoading = true;
  try {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js'), import('three/addons/postprocessing/ShaderPass.js')]);
    const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(sz.x, sz.y, { type: THREE.HalfFloatType, samples: 4 });
    const comp = new EffectComposer(renderer, rt);
    const rp = new RenderPass(scene, camera); comp.addPass(rp);
    const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .32, .55, .88); comp.addPass(bloom);
    comp.addPass(new OutputPass());
    const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, sat: { value: 1.12 }, vig: { value: .32 }, flash: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float sat; uniform float vig; uniform float flash; varying vec2 vUv;
        void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(.299,.587,.114)); c.rgb = mix(vec3(l), c.rgb, sat);
          vec2 d = vUv - .5; c.rgb *= 1. - vig * smoothstep(.35, .85, length(d * vec2(1.25, 1.))); c.rgb = mix(c.rgb, vec3(1.), flash); gl_FragColor = c; }` });
    comp.addPass(grade);
    comp.setPixelRatio(renderer.getPixelRatio()); comp.setSize(innerWidth, innerHeight);
    GFX.post = { comp, rp, bloom, grade };
  } catch (e) { console.warn('ULTRA post effects could not load', e); GFX.post = null; }
  GFX.postLoading = false;
}
addEventListener('resize', () => { if (GFX.post) { GFX.post.comp.setPixelRatio(renderer.getPixelRatio()); GFX.post.comp.setSize(innerWidth, innerHeight); } });
{ // the game's final picture goes through the post effects (only on a flat screen, only in ULTRA)
  const draw = renderer.render.bind(renderer);
  renderer.render = function (s, c) {
    if (GFX.mode === 'ultra' && GFX.post && !GFX.inPost && s === scene && this.getRenderTarget() === null && !this.xr.isPresenting) {
      GFX.inPost = true; try { GFX.post.rp.camera = c; GFX.post.comp.render(); } finally { GFX.inPost = false; } return;
    }
    return draw(s, c);
  };
}
{ // VR: the sharper picture has to be chosen right before the headset session starts
  const ss = renderer.xr.setSession;
  renderer.xr.setSession = function (s) { try { renderer.xr.setFramebufferScaleFactor(GFX.mode === 'ultra' ? 1.25 : 1); renderer.xr.setFoveation(GFX.mode === 'ultra' ? .35 : 1); } catch (e) { } return ss.call(this, s); };
}

/* ----- flip it ----- */
function gfxApply(quiet) {
  const U = GFX.mode === 'ultra', B = GFX.base;
  renderer.toneMapping = U && GFX.tm ? GFX.tm : THREE.NoToneMapping;
  renderer.toneMappingExposure = U ? 1.1 : 1;
  scene.environment = U ? GFX_ENV : null;
  if (GFX_HEMI) GFX_HEMI.intensity = U ? B.hemi * .62 : B.hemi;
  sun.intensity = U ? B.sunI * 1.15 : B.sunI;
  const ms = U ? 2048 : B.shadow;
  if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  const e = U ? 28 : B.sc.right; Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, far: U ? 90 : B.sc.far }); sun.shadow.camera.updateProjectionMatrix();
  GFX.sunS.visible = GFX.motes.visible = U;
  if (!U && GFX.golden) gfxGolden(false);
  if (U && !state.xr) gfxPostLoad();
  gfxUi();
  if (!quiet) {
    toast(U ? (state.xr ? '✨ ULTRA GRAPHICS ON! Shiny! (the extra-sharp picture kicks in next time you press Enter VR)' : '✨ ULTRA GRAPHICS ON! Glow, shiny stuff, sparkles, sharper shadows!') : '🙂 Normal graphics (the fast one).', 4);
    if (U && state.xr) toast('✨ ULTRA ON! If it gets laggy, slap the button again for Normal.', 4);
  }
}
function gfxSet(m, quiet) { GFX.mode = m === 'ultra' ? 'ultra' : 'normal'; store.set('kg-gfx', GFX.mode); gfxApply(quiet); }
function gfxToggle() { gfxSet(GFX.mode === 'ultra' ? 'normal' : 'ultra'); if (ac) tone('triangle', GFX.mode === 'ultra' ? 600 : 500, GFX.mode === 'ultra' ? 1400 : 300, .18, .09); }

/* ----- start menu button (works on Quest's browser page too, before Enter VR) ----- */
{
  const b = document.createElement('button'); b.id = 'btnGfx';
  b.style.cssText = 'background:linear-gradient(90deg,#8b6bff,#ff4fa8);color:#fff;box-shadow:0 4px 0 #5a2f9a;text-shadow:0 1px 2px rgba(0,0,0,.35)';
  b.onclick = () => { gfxToggle(); };
  const d = $('btnDesk'); if (d && d.parentNode) d.parentNode.appendChild(b);
  const n = document.createElement('div'); n.className = 'note'; n.id = 'gfxNote'; if (d && d.parentNode) d.parentNode.appendChild(n);
}
function gfxUi() {
  const U = GFX.mode === 'ultra', b = $('btnGfx'), n = $('gfxNote');
  if (b) b.textContent = U ? '✨ Graphics: ULTRA 🔥' : '🙂 Graphics: Normal (tap for ULTRA ✨)';
  if (n) n.textContent = U ? 'ULTRA: glow, shiny reflections, sharper shadows, sparkles. Laggy on Quest? Tap for Normal.' : 'Normal = smooth on Quest. ULTRA = way prettier.';
  if (GFX.sign) gfxSignDraw();
}
addEventListener('keydown', e => { if (e.code === 'KeyL' && state.mode === 'play' && !state.xr && document.activeElement.tagName !== 'INPUT') gfxToggle(); });

/* ----- the big ✨ button by the spawn (slap it in VR, click it on PC) ----- */
{
  // sits on whatever is under it (the spawn stump), found with a ray from above
  const p = V(1.3, 0, 1.05), ray = new THREE.Raycaster(V(p.x, 20, p.z), V(0, -1, 0), 0, 40); ray.layers.enableAll(); ray.camera = camera;
  scene.updateMatrixWorld(true);
  const hit = ray.intersectObjects(scene.children, true).find(h => h.object.isMesh && !h.object.isSkinnedMesh && h.face && h.face.normal.y > .5 && h.point.y < 3 && h.object.visible !== false);
  if (hit) p.y = hit.point.y;
  const b = partyButton(scene, p, -2.3, '✨ GRAPHICS', 0xb06bff, '#d6a8ff', () => gfxSlap());
  { const c = colliders[colliders.length - 1]; if (c && c.t === 0) { c.y = p.y + .165; c.miny = c.y - c.hy; c.maxy = c.y + c.hy; } }
  P_BTNS.splice(P_BTNS.indexOf(b), 1); b.i = 97; b.g.traverse(o => { o.userData.pfNo = true; });
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 128; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(.42, .14), new THREE.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false })); sign.position.set(0, .62, 0); b.g.add(sign); sign.userData.pfNo = true;
  GFX.sign = { cv, tx, b };
}
function gfxSignDraw() {
  const { cv, tx } = GFX.sign, g = cv.getContext('2d'), U = GFX.mode === 'ultra';
  g.clearRect(0, 0, 384, 128); g.fillStyle = U ? 'rgba(60,20,90,.92)' : 'rgba(20,40,34,.88)'; g.beginPath(); g.roundRect(4, 4, 376, 120, 24); g.fill();
  g.lineWidth = 6; g.strokeStyle = U ? '#ff4fa8' : '#3fe0bd'; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '54px "Lilita One", Impact, sans-serif'; g.fillStyle = U ? '#ffd25a' : '#f4fff6';
  g.fillText(U ? '✨ ULTRA ✨' : 'NORMAL', 192, 56); g.font = '22px Fredoka, sans-serif'; g.fillStyle = '#d8d0ff'; g.fillText(GFX.golden ? '🌅 golden hour' : 'slap to switch', 192, 104);
  tx.needsUpdate = true;
}
function gfxSlap() {
  GFX.taps = GFX.taps.filter(t => tAll - t < 3.5); GFX.taps.push(tAll);
  if (GFX.taps.length >= 7) { GFX.taps.length = 0; if (GFX.mode !== 'ultra') gfxSet('ultra', true); gfxGolden(!GFX.golden); return; }   // 🤫
  gfxToggle();
}

/* ----- 🤫 secrets ----- */
function gfxSecret(k, msg) { if (!GFX.found.has(k)) { GFX.found.add(k); store.set('kg-gfxsec', JSON.stringify([...GFX.found])); } toast(msg, 5); if (ac) { tone('sine', 660, 990, .15, .1); setTimeout(() => tone('sine', 990, 1320, .2, .1), 140); } }
function gfxGolden(on) {
  GFX.golden = on; const B = GFX.base, U = scene.userData.sky.material.uniforms;
  sun.color.setHex(on ? 0xffa860 : B.sunC); U.top.value.setHex(on ? 0x6a5bd8 : B.top); U.bot.value.setHex(on ? 0xffb38a : B.bot);
  scene.fog.color.setHex(on ? 0xf6b8a0 : B.fog); scene.background.setHex(on ? 0xf0a890 : B.bg);
  GFX.sunS.children.forEach((s, i) => s.material.color.setHex(on ? [0xffffff, 0xffb060, 0xff7a50][i] : [0xffffff, 0xfff0c0, 0xffd890][i]));
  if (GFX.sign) gfxSignDraw();
  if (on) gfxSecret('golden', '🌅 SECRET: GOLDEN HOUR! The whole grove turns sunset. (7 slaps again to go back)'); else toast('☀️ Back to daytime.', 2.5);
}

/* ----- every frame (only does anything in ULTRA) ----- */
function stepGfx(dt) {
  if (GFX.mode !== 'ultra') return;
  camera.getWorldPosition(_gx1);
  GFX.sunS.position.copy(_gx1).addScaledVector(GFX_SUNDIR, 150);
  const u = GFX.motes.material.uniforms; u.t.value = tAll; u.c.value.copy(_gx1); u.px.value = state.xr ? 1.6 : renderer.getPixelRatio() * innerHeight / 720;
  // 😎 stare at the sun for 3 seconds
  camera.getWorldDirection(_gx2);
  if (state.mode === 'play' && !CS.on && _gx2.dot(GFX_SUNDIR) > .985) { GFX.stare += dt; if (GFX.stare > 3) { GFX.stare = -6; GFX.flash = 1; gfxSecret('sun', '😎 SECRET: you stared at the sun. Don\'t do that in real life! (ULTRA sunburn achieved)'); } }
  else if (GFX.stare > 0) GFX.stare = 0; else if (GFX.stare < 0) GFX.stare = Math.min(0, GFX.stare + dt);
  GFX.flash = Math.max(0, GFX.flash - dt * .6);
  if (GFX.post) GFX.post.grade.uniforms.flash.value = GFX.flash * .9;
  GFX.sunS.scale.setScalar(1 + GFX.flash * 3);
}
{ const up = update; update = function (dt) { up(dt); try { stepGfx(dt); } catch (e) { } }; }

gfxApply(true);
window.__kg.gfx = { G: GFX, gfxSet, gfxToggle, gfxGolden, gfxApply };
