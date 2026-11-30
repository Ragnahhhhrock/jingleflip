/* Jingle Flip background music: loops during gameplay (3D + 2D tables), with an on/off toggle. */
(function () {
  var KEY = "jingleflip_music", SRC = "/music.mp3", VOL = 0.55;
  var on = true;
  try { on = localStorage.getItem(KEY) !== "0"; } catch (e) {}
  var ctx = null, gain = null, buf = null, src = null, loading = false, unlocked = false;

  function ensure() {
    if (ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC(); gain = ctx.createGain(); gain.gain.value = VOL; gain.connect(ctx.destination);
  }
  function load() {
    if (loading || buf || !ctx) return; loading = true;
    fetch(SRC).then(function (r) { return r.arrayBuffer(); }).then(function (a) {
      return new Promise(function (ok, no) { ctx.decodeAudioData(a, ok, no); });
    }).then(function (b) { buf = b; sync(); }).catch(function () { loading = false; });
  }
  function playing() {
    try {
      var j = window.JF2D && window.JF2D.state;
      if (window.__jf2dActive && j) return !!(j.active && !j.paused && j.eng && j.eng.state !== "over");
      var e = window.__pinball && window.__pinball.engine;
      return !!(e && e.state !== "attract" && e.state !== "over" && !e.paused);
    } catch (e2) { return false; }
  }
  function sync() {
    if (!ctx || !unlocked) return;
    var want = on && !document.hidden && playing();
    if (want) {
      if (!buf) { load(); return; }
      if (!src) { src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(gain); src.start(0); }
      if (ctx.state === "suspended") ctx.resume();
    } else if (ctx.state === "running" && src) ctx.suspend();
  }
  function unlock() {
    if (unlocked) return; unlocked = true; ensure(); load();
    if (ctx && ctx.state === "suspended") ctx.resume();
    sync();
  }
  ["pointerdown", "keydown", "touchstart"].forEach(function (t) { window.addEventListener(t, unlock, { capture: true, passive: true }); });

  function paint(b) { b.textContent = on ? "♪ ON" : "♪ OFF"; b.setAttribute("aria-pressed", on ? "true" : "false"); b.style.opacity = on ? "1" : ".6"; }
  function toggle() { on = !on; try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {} paint(btn); unlock(); sync(); }
  var btn;
  function mount() {
    var stage = document.getElementById("stage"); if (!stage) return;
    var st = document.createElement("style");
    st.textContent = "#musicBtn{top:10px;right:10px;z-index:6}.mode2d #musicBtn{top:8px;right:50px;height:34px;padding:0 10px}";
    document.head.appendChild(st);
    btn = document.createElement("button");
    btn.id = "musicBtn"; btn.className = "chip"; btn.setAttribute("data-ui", ""); btn.setAttribute("aria-label", "Toggle music");
    paint(btn);
    btn.addEventListener("pointerdown", function (ev) { ev.stopPropagation(); ev.preventDefault(); toggle(); });
    btn.addEventListener("keydown", function (ev) { if (ev.code === "Space" || ev.code === "Enter") ev.stopPropagation(); });
    stage.appendChild(btn);
  }
  window.addEventListener("keydown", function (e) { if (e.code === "KeyN" && !e.repeat) toggle(); });
  document.addEventListener("visibilitychange", sync);
  setInterval(sync, 250);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
