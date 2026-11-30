/* Jingle Flip background music: loops during gameplay (3D + 2D tables), with an on/off toggle.
   Uses an <audio> element (reliable on iOS/Android) and is unlocked from a real tap/click. */
(function () {
  var KEY = "jingleflip_music", SRC = "/music.mp3", VOL = 0.55;
  var on = true;
  try { on = localStorage.getItem(KEY) !== "0"; } catch (e) {}
  var a = new Audio(); a.src = SRC; a.loop = true; a.preload = "auto"; a.volume = VOL; a.setAttribute("playsinline", "");
  // tighten the loop point (mp3 encoder padding can leave a small gap)
  a.addEventListener("timeupdate", function () { if (a.duration && a.currentTime > a.duration - 0.12) a.currentTime = 0; });
  var unlocked = false, wantPlay = false;

  function playing() {
    try {
      var j = window.JF2D && window.JF2D.state;
      if (window.__jf2dActive && j) return !!(j.active && !j.paused && j.eng && j.eng.state !== "over");
      var e = window.__pinball && window.__pinball.engine;
      return !!(e && e.state !== "attract" && e.state !== "over" && !e.paused);
    } catch (e2) { return false; }
  }
  function sync() {
    if (!unlocked) return;
    wantPlay = on && !document.hidden && playing();
    if (wantPlay && a.paused) { var p = a.play(); if (p && p.catch) p.catch(function () { unlocked = false; arm(); }); }
    else if (!wantPlay && !a.paused) a.pause();
  }
  // Unlock: iOS only accepts play() inside touchend/click/keydown. Play then pause immediately to "bless" the element.
  function unlock() {
    if (unlocked) return;
    var p = a.play();
    unlocked = true;
    if (p && p.then) p.then(function () { disarm(); sync(); }).catch(function () { unlocked = false; });
    else { disarm(); }
    if (!playing() && !a.paused) a.pause();
  }
  var EV = ["touchend", "click", "keydown", "pointerup"];
  function arm() { EV.forEach(function (t) { window.addEventListener(t, unlock, true); }); }
  function disarm() { EV.forEach(function (t) { window.removeEventListener(t, unlock, true); }); }
  arm();

  var btn;
  function paint() { btn.textContent = on ? "♪ ON" : "♪ OFF"; btn.setAttribute("aria-pressed", on ? "true" : "false"); btn.style.opacity = on ? "1" : ".6"; }
  function toggle() { on = !on; window.jfTrack && jfTrack("music_toggle", { on: on }); try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {} if (btn) paint(); unlock(); sync(); }
  function mount() {
    var stage = document.getElementById("stage"); if (!stage) return;
    var st = document.createElement("style");
    st.textContent = "#musicBtn{top:10px;right:10px;z-index:6}.mode2d #musicBtn{top:8px;right:50px;height:34px;padding:0 10px}";
    document.head.appendChild(st);
    btn = document.createElement("button");
    btn.id = "musicBtn"; btn.className = "chip"; btn.setAttribute("data-ui", ""); btn.setAttribute("aria-label", "Toggle music");
    paint();
    // keep taps on this button from reaching the flipper handlers; toggle on click (a valid iOS audio gesture)
    ["pointerdown", "pointerup", "touchstart"].forEach(function (t) { btn.addEventListener(t, function (ev) { ev.stopPropagation(); }); });
    btn.addEventListener("click", function (ev) { ev.stopPropagation(); ev.preventDefault(); toggle(); });
    stage.appendChild(btn);
  }
  window.addEventListener("keydown", function (e) { if (e.code === "KeyN" && !e.repeat) toggle(); });
  document.addEventListener("visibilitychange", sync);
  setInterval(sync, 250);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
