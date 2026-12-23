/* =========================================================
   BIMS loading screen (5 seconds)
   Shown only before the home page (index.html), every time it
   is opened. No other page loads this file.
   Loaded in <head> so it appears before anything else.
   ========================================================= */
(function () {
  var DURATION = 5000;

  var css = "#bims-boot{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:24px;background:radial-gradient(120% 90% at 50% 30%,#1f5a3a 0%,#123422 55%,#0a1f14 100%);color:#fffaf2;font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;text-align:center;transition:opacity .45s ease,visibility .45s;overflow:hidden}" +
    "#bims-boot.out{opacity:0;visibility:hidden}" +
    "#bims-boot .bb-seal{width:clamp(96px,22vw,132px);height:auto;filter:drop-shadow(0 18px 30px rgba(0,0,0,.45));animation:bbFloat 3s ease-in-out infinite}" +
    "#bims-boot .bb-rays{transform-origin:32px 30px;animation:bbSpin 8s linear infinite}" +
    "#bims-boot h1{margin:0;font-size:clamp(22px,4vw,34px);line-height:1.1;letter-spacing:-.01em;font-weight:700;max-width:18ch}" +
    "#bims-boot p{margin:0;color:#d3e6d8;font-size:clamp(14px,1.8vw,16px)}" +
    "#bims-boot .bb-bar{width:min(340px,78vw);height:8px;border-radius:999px;background:rgba(255,250,242,.14);overflow:hidden;box-shadow:inset 0 1px 2px rgba(0,0,0,.3)}" +
    "#bims-boot .bb-bar i{display:block;height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,#9fd3a9,#e9a23b,#c4532a);animation:bbFill " + DURATION + "ms cubic-bezier(.45,.05,.35,1) forwards}" +
    "#bims-boot .bb-row{display:flex;justify-content:space-between;width:min(340px,78vw);font-size:13px;color:#d3e6d8;margin-top:-12px}" +
    "#bims-boot .bb-row b{color:#fffaf2;font-variant-numeric:tabular-nums}" +
    "#bims-boot .bb-waves{position:absolute;left:0;right:0;bottom:0;height:34vh;min-height:150px;pointer-events:none}" +
    "#bims-boot .bb-waves svg{width:100%;height:100%;display:block}" +
    "#bims-boot .bb-w1{animation:bbDrift 7s ease-in-out infinite}#bims-boot .bb-w3{animation:bbDrift 9s ease-in-out infinite reverse}" +
    "#bims-boot .bb-content{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:18px;margin-bottom:12vh;max-width:min(560px,100%);text-align:center}" +
    "#bims-boot .bb-addr{text-wrap:balance;line-height:1.45}" +
    "@keyframes bbSpin{to{transform:rotate(360deg)}}@keyframes bbFloat{50%{transform:translateY(-8px)}}@keyframes bbFill{0%{width:0}35%{width:42%}70%{width:78%}100%{width:100%}}@keyframes bbDrift{50%{transform:translateX(-24px)}}" +
    "@media (prefers-reduced-motion:reduce){#bims-boot *{animation-duration:0s!important;animation-iteration-count:1!important}#bims-boot .bb-bar i{animation:bbFill " + DURATION + "ms linear forwards!important}}";
  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var rays = "";
  for (var i = 0; i < 8; i++) rays += '<path transform="rotate(' + i * 45 + ' 32 30)" d="M32 13.5l2.2 8h-4.4z"/>';
  var boot = document.createElement("div");
  boot.id = "bims-boot";
  boot.setAttribute("role", "status");
  boot.setAttribute("aria-live", "polite");
  boot.innerHTML =
    '<div class="bb-content">' +
      '<img class="bb-seal" src="assets/img/seal-256.png" alt="" aria-hidden="true">' +
      '<div><h1>Barangay Information Management System</h1><p class="bb-addr" style="margin-top:8px">Barangay Southern Davao, Panabo City, Davao del Norte 8105</p></div>' +
      '<div class="bb-bar" aria-hidden="true"><i></i></div>' +
      '<div class="bb-row"><span id="bb-msg">Starting up…</span><b id="bb-pct">0%</b></div>' +
    '</div>' +
    '<div class="bb-waves" aria-hidden="true"><svg viewBox="0 0 1200 260" preserveAspectRatio="none">' +
      '<path class="bb-w1" d="M-40 260 V150 C120 110 260 170 420 140 C600 106 760 60 940 84 C1060 100 1140 70 1240 60 V260Z" fill="#23864a"/>' +
      '<path d="M-40 260 V190 C140 160 300 210 480 186 C660 162 820 130 1000 150 C1100 160 1180 150 1240 140 V260Z" fill="#9fd3a9"/>' +
      '<path class="bb-w3" d="M-40 260 V220 C160 200 340 236 540 220 C720 206 900 190 1080 204 C1150 210 1200 206 1240 200 V260Z" fill="#f6efe3"/>' +
      '<path d="M-40 260 V240 C200 228 420 252 640 242 C840 234 1020 232 1240 236 V260Z" fill="#e9a23b"/>' +
    '</svg></div>';
  // Attached to <html> (not <body>) so pages that redraw their body keep it on screen.
  document.documentElement.appendChild(boot);

  var msgs = ["Securing your connection…", "Loading barangay records…", "Checking your access…", "Preparing your workspace…", "Almost ready…"];
  var start = Date.now(), last = -1;
  var tick = setInterval(function () {
    var t = Math.min(1, (Date.now() - start) / DURATION);
    var eased = t < 0.35 ? (t / 0.35) * 0.42 : t < 0.7 ? 0.42 + ((t - 0.35) / 0.35) * 0.36 : 0.78 + ((t - 0.7) / 0.3) * 0.22;
    var pct = document.getElementById("bb-pct"), msg = document.getElementById("bb-msg");
    if (pct) pct.textContent = Math.round(eased * 100) + "%";
    var k = Math.min(msgs.length - 1, Math.floor(t * msgs.length));
    if (msg && k !== last) { msg.textContent = msgs[k]; last = k; }
    if (t >= 1) {
      clearInterval(tick);
      boot.classList.add("out");
      setTimeout(function () { boot.remove(); style.remove(); }, 500);
    }
  }, 50);
})();
