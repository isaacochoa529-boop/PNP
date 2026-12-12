/* ---------- BUTTON DOCKS (Dec 1, "orginize the buttons") ----------
   Every round screen button (PC + phone) used to pick its own spot, so some sat right on top of each other
   (🤖 on 🏃, the hunt buttons under the phone Grab button, 📺 under Skip...). Now they all live in two neat docks:
     🎮 GAMES (left):  🏆 Royale, 🏃 Tag, 🙈 Hide & Seek, 🩸 THE HUNT vote, 🧪 hunt test, + in-game ones (🔁 🗺️ 🚪 🔮 ✋)
     🧰 TOOLS (right): 🫐 Berry Menu, 📺 TV Menu, 🧸 dummies, 🤖 Claude, 🎤 talk, 👂 listen
     and the word buttons that only show up in one place (🎺 party blower, 🎢 coaster ride) sit in a row at the bottom middle.
   Each feature still shows/hides its own button exactly like before; the docks only decide WHERE they sit and
   keep clear of the berry counter, the Wilds map and the phone stick/buttons. The phone 🔥 fire button joins
   the Jump/Grab/Use pad. Nothing here runs in VR (screen buttons are hidden there anyway). */
const DK = {
  L: ['brBtn', 'mdTagBtn', 'mdHideBtn', 'huVoteBtn', 'huTestBtn', 'huAgainBtn', 'huTourBtn', 'huLeaveBtn', 'hsPow', 'hsHol'],
  R: ['gtBtn', 'bmBtn', 'tvBtn', 'rdBtn', 'clBtn', 'clMic', 'clEar'],
  tips: { gtBtn: 'Map Gate: go anywhere (Shift+G)', bmBtn: 'Berry Menu (M)', tvBtn: 'TV Menu (Y)', rdBtn: 'Dummies', mdTagBtn: 'Tag', mdHideBtn: 'Hide & Seek', hsPow: 'Power', hsHol: 'Holster' },
  taps: 0, tapT: 0
};
(() => {
  const st = document.createElement('style');
  st.textContent = `.kgDock{position:fixed;z-index:55;display:none;flex-direction:column;flex-wrap:wrap;gap:8px;padding:8px;border-radius:20px;background:rgba(18,28,24,.28);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);align-content:flex-start}
  #kgDockL{left:calc(env(safe-area-inset-left,0px) + 8px);align-items:flex-start}
  #kgDockR{right:calc(env(safe-area-inset-right,0px) + 8px);flex-wrap:wrap-reverse;align-items:flex-end}
  #kgDockC{left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 10px);transform:translateX(-50%);flex-direction:row;justify-content:center;max-width:46vw;background:none;backdrop-filter:none;-webkit-backdrop-filter:none;padding:0}
  .kgDock>button{position:static!important;inset:auto!important;margin:0!important;transform:none;flex:0 0 auto;transition:transform .15s}
  .kgDock>button:not(.ptB){width:52px!important;height:52px!important;padding:0!important}
  .kgDock>button:hover{transform:scale(1.12) rotate(-6deg)}
  .kgDock>button.kgPop{animation:kgPop .35s cubic-bezier(.3,1.8,.5,1)}
  @keyframes kgPop{0%{transform:scale(.2)}100%{transform:scale(1)}}
  .kgDock>button.kgWave{animation:kgWave .9s ease-in-out}
  @keyframes kgWave{0%,100%{transform:translateY(0)}30%{transform:translateY(-14px) rotate(14deg)}60%{transform:translateY(4px) rotate(-10deg)}}
  .kgTag{font:700 11px Fredoka,system-ui,sans-serif;letter-spacing:1px;color:#fff;text-shadow:0 1px 0 #0008;text-align:center;width:52px;cursor:pointer;user-select:none;-webkit-user-select:none}
  .kgTouch .kgDock{gap:6px;padding:6px;border-radius:16px}
  .kgTouch .kgDock>button:not(.ptB){width:44px!important;height:44px!important;font-size:22px!important}
  .kgTouch .kgTag{display:none}
  .kgTouch .tbtns #tvFire{position:static!important;width:76px!important;height:76px!important;font-size:30px!important}`;
  document.head.appendChild(st);
  for (const s of ['L', 'R', 'C']) {
    const d = document.createElement('div'); d.id = 'kgDock' + s; d.className = 'kgDock';
    const t = document.createElement('div'); t.className = 'kgTag'; t.textContent = s === 'L' ? '🎮 GAMES' : '🧰 TOOLS';
    t.onclick = e => { e.stopPropagation(); dkTap(); }; if (s !== 'C') d.appendChild(t); document.body.appendChild(d); DK[s + 'el'] = d;
  }
})();
function dkTap() {   // shh 🤫
  const now = performance.now(); DK.taps = now - DK.tapT < 700 ? DK.taps + 1 : 1; DK.tapT = now;
  if (DK.taps < 7) return; DK.taps = 0;
  let i = 0; for (const b of document.querySelectorAll('.kgDock>button')) { const bb = b; setTimeout(() => { bb.classList.remove('kgWave'); void bb.offsetWidth; bb.classList.add('kgWave'); }, i++ * 90); }
  toast('🔘 The buttons are doing the wave! 🌊', 3);
}
const dkShown = b => b.style.display && b.style.display !== 'none';
const dkBottom = id => { const e = $(id); if (!e || e.hidden || getComputedStyle(e).display === 'none') return 0; const r = e.getBoundingClientRect(); return r.height ? r.bottom : 0; };
function dkLayout() {
  const touch = !!state.touch; document.body.classList.toggle('kgTouch', touch);
  // move any button that exists now (some features make theirs late)
  for (const s of ['L', 'R']) for (const id of DK[s]) { const b = $(id); if (b && b.parentNode !== DK[s + 'el']) { DK[s + 'el'].appendChild(b); if (!b.title && DK.tips[id]) b.title = DK.tips[id]; } }
  for (const b of document.querySelectorAll('button.ptB')) if (b.parentNode !== DK.Cel) DK.Cel.appendChild(b);
  const f = $('tvFire'), pad = document.querySelector('.touch .tbtns');
  if (f && touch && pad && f.parentNode !== pad) pad.appendChild(f);
  // pop-in when a button appears
  for (const b of document.querySelectorAll('.kgDock>button')) { const on = dkShown(b); if (on && !b._dkOn) { b.classList.remove('kgPop'); void b.offsetWidth; b.classList.add('kgPop'); } b._dkOn = on; }
  const H = innerHeight, play = state.mode === 'play' && !state.xr;
  // LEFT: phone = under the ☰👀🔄 row, above the stick. PC = under the corner title, down to the bottom.
  const L = DK.Lel, anyL = play && [...L.children].some(c => c.tagName === 'BUTTON' && dkShown(c));
  L.style.display = anyL ? 'flex' : 'none';
  if (anyL) { const top = touch ? 66 : 120, bot = touch ? 190 : 16; L.style.top = top + 'px'; L.style.maxHeight = Math.max(60, H - top - bot) + 'px'; }
  // RIGHT: under the berry counter (and the Wilds map when it's up), above the phone buttons.
  const R = DK.Rel, anyR = play && [...R.children].some(c => c.tagName === 'BUTTON' && dkShown(c));
  R.style.display = anyR ? 'flex' : 'none';
  const C = DK.Cel; C.style.display = play && [...C.children].some(dkShown) ? 'flex' : 'none';
  if (anyR) { const top = Math.max(dkBottom('hud'), dkBottom('wildMap'), 40) + 8, bot = touch ? 196 : 90; R.style.top = top + 'px'; R.style.maxHeight = Math.max(60, H - top - bot) + 'px'; }
}
setInterval(dkLayout, 300); addEventListener('resize', dkLayout); dkLayout();
window.__kg.dock = { DK, dkLayout };
