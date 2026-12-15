/* Public landing page */
(function () {
  const { ui: X, data: D } = BIMS;
  document.title = "Barangay Information Management System · Barangay Southern Davao";

  // Panorama of the barangay hall at sunrise (original illustration)
  const tree = (x, s = 1) => `<g transform="translate(${x} 0) scale(${s})" transform-origin="${x} 330"><path d="M0 330 C2 290 1 260 4 230" stroke="#5b4632" stroke-width="7" fill="none"/><path d="M4 232 C-30 220 -52 236 -66 256 C-40 240 -18 238 4 236Z M4 232 C40 214 64 226 78 246 C52 234 30 234 4 236Z M4 230 C-14 200 -40 192 -58 196 C-34 204 -14 214 4 232Z M4 230 C22 196 48 188 66 194 C42 202 22 214 4 232Z M4 228 C6 200 0 182 -6 170 C10 186 10 206 4 230Z" fill="#3f8f7d"/><path d="M4 232 C40 214 64 226 78 246 C52 234 30 234 4 236Z M4 230 C22 196 48 188 66 194 C42 202 22 214 4 232Z" fill="#6fb3a0"/></g>`;
  const scene = `<svg viewBox="0 0 1200 380" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Illustration of the Barangay Southern Davao hall at sunrise, with banana trees and hills">
    <defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#123422"/><stop offset=".7" stop-color="#23864a"/><stop offset="1" stop-color="#9fd3a9"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f6d39a" stop-opacity=".9"/><stop offset="1" stop-color="#f6d39a" stop-opacity="0"/></radialGradient>
    <linearGradient id="wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe5f5"/></linearGradient></defs>
    
    <g class="sun"><circle cx="610" cy="210" r="190" fill="url(#glow)"/>${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 610 210)" d="M610 70 l12 70 h-24z" fill="#e9a23b" opacity=".85"/>`).join("")}<circle cx="610" cy="210" r="62" fill="#e9a23b"/><circle cx="610" cy="210" r="62" fill="#f3c47a" opacity=".6"/></g>
    <path class="hill-b" d="M0 270 C140 220 260 240 380 255 C520 272 640 226 780 236 C920 246 1040 214 1200 236 V380 H0Z" fill="#9fd3a9" opacity=".55"/>
    <path class="hill-f" d="M0 300 C160 262 300 280 440 290 C600 302 760 270 900 278 C1020 285 1110 268 1200 274 V380 H0Z" fill="#23864a"/>
    ${tree(120, 1.1)}${tree(210, .85)}${tree(1010, 1.05)}${tree(1100, .9)}${tree(330, .7)}
    <g>
      <rect x="440" y="252" width="340" height="78" fill="#0a1a10" opacity=".25" transform="translate(10 6)"/>
      <rect x="440" y="250" width="340" height="80" fill="url(#wall)"/>
      <path d="M420 254 L610 196 L800 254Z" fill="#c4532a"/><path d="M420 254 L610 196 L610 254Z" fill="#d9662f"/>
      <rect x="560" y="226" width="100" height="22" rx="3" fill="#fff"/><text x="610" y="241.5" text-anchor="middle" font-family="Instrument Sans, sans-serif" font-size="10" font-weight="700" fill="#123422">BARANGAY HALL</text>
      ${[470, 520, 690, 740].map((x) => `<rect x="${x}" y="270" width="28" height="26" rx="2" fill="#9fd9ae"/><rect x="${x}" y="270" width="28" height="7" fill="#9fd3a9"/>`).join("")}
      <rect x="588" y="276" width="44" height="54" rx="3" fill="#123422"/><rect x="608" y="276" width="4" height="54" fill="#23864a"/>
      <rect x="430" y="328" width="360" height="8" fill="#cfd6ea"/>
      <rect x="836" y="170" width="4" height="166" fill="#e8ecf6"/>
      <g class="flag"><path d="M840 172 h64 v19 h-64z" fill="#1f3fa8"/><path d="M840 191 h64 v19 h-64z" fill="#c8102e"/><path d="M840 172 l30 19 l-30 19z" fill="#fff"/><circle cx="850" cy="191" r="4" fill="#e9a23b"/></g>
    </g>
    <path d="M0 330 C200 312 360 340 560 334 C760 328 960 344 1200 326 V380 H0Z" fill="#e9a23b"/>
    <path d="M0 346 C220 334 420 356 640 350 C860 344 1020 360 1200 346 V380 H0Z" fill="#c4532a"/>
    <path d="M0 358 H1200 V380 H0Z" fill="#14532d"/>
    <path d="M540 336 L680 336 L760 380 L460 380Z" fill="#f6efe3" opacity=".7"/>
  </svg>`;

  document.body.innerHTML = `${X.pubTop()}
  <style>
    .hero{background:linear-gradient(#123422 0%,#123422 45%,#23864a 80%,#5bab78 100%);color:#fff;position:relative;overflow:hidden}
    .hero .copy{padding:clamp(40px,7vw,88px) max(5vw,calc((100% - 1240px)/2)) 0;position:relative;z-index:1}
    .hero h1{font-size:clamp(34px,5.4vw,60px);line-height:1.03;letter-spacing:-.025em;max-width:15ch;font-weight:700}
    .hero p.lead{font-size:clamp(16px,1.6vw,19px);color:#d3e6d8;max-width:54ch;margin-top:18px}
    .hero .cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
    .hero .btn{min-height:50px;padding:0 22px;font-size:15.5px}
    .hero .btn.ghost-w{background:transparent;color:#fff;border-color:rgba(255,255,255,.4)}
    .hero .btn.ghost-w:hover{background:rgba(255,255,255,.1)}
    .pano{height:clamp(220px,32vw,380px);margin-top:-40px}
    .pano svg{width:100%;height:100%;display:block}
    .flag{transform-origin:840px 191px;animation:wave 3.6s ease-in-out infinite}
    @keyframes wave{50%{transform:skewY(-3deg) scaleX(.96)}}
    .quick{margin:-56px 0 0;padding:0 max(5vw,calc((100% - 1240px)/2));position:relative;z-index:2;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
    .qa{background:var(--panel);border:1px solid var(--line);border-radius:var(--r-lg);padding:22px;box-shadow:var(--shadow-lg);display:flex;flex-direction:column;gap:10px;text-decoration:none;color:var(--ink)}
    .qa .ico{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:var(--blue-soft);color:var(--blue)}
    .qa h2{font-size:18px}
    .qa p{color:var(--muted);font-size:14.5px}
    .qa .go{margin-top:auto;font-weight:650;color:var(--blue);font-size:14.5px;display:flex;align-items:center;gap:6px}
    .qa:hover{border-color:var(--blue)}
    @media (max-width:860px){.quick{grid-template-columns:minmax(0,1fr);margin-top:-16px}.pano{height:260px}}
    .svc{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:14px;margin-top:24px}
    .svc .item{padding:18px 20px;border:1px solid var(--line);border-radius:var(--r);background:var(--panel);display:flex;flex-direction:column;gap:6px}
    .svc .item .hd{display:flex;justify-content:space-between;align-items:baseline;gap:10px}
    .svc .fee{font-weight:700;white-space:nowrap}
    /* Timeline: horizontal on wide screens, vertical on phones */
    .tl-how{--p:0;position:relative;margin:32px 0 0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px}
    .tl-track,.tl-fill{position:absolute;top:27px;left:calc(12.5% - 6px);right:calc(12.5% - 6px);height:4px;border-radius:4px}
    .tl-track{background:var(--line-strong)}
    .tl-fill{background:linear-gradient(90deg,#9fd3a9,#e9a23b,#c4532a);transform-origin:left;transform:scaleX(var(--p));transition:transform .15s linear}
    .tl-step{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:14px}
    .tl-dot{position:relative;z-index:1;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;background:var(--panel);border:3px solid var(--line-strong);color:var(--muted);font-weight:800;font-size:20px;transition:background-color .4s,border-color .4s,color .4s,transform .4s cubic-bezier(.3,1.6,.5,1),box-shadow .4s}
    .tl-step.on .tl-dot{background:var(--amber);border-color:var(--amber);color:#2b1d07;transform:scale(1.06);box-shadow:0 0 0 7px color-mix(in srgb,var(--amber) 22%,transparent)}
    .tl-card{width:100%;flex:1;background:var(--bg);border:1px solid var(--line);border-radius:16px;padding:16px 16px 18px;box-shadow:var(--shadow);transition:border-color .4s,transform .3s}
    .tl-step.on .tl-card{border-color:color-mix(in srgb,var(--amber) 50%,var(--line))}
    .tl-tag{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:var(--gold-ink);background:var(--gold-soft);border-radius:999px;padding:3px 10px;margin-bottom:8px}
    .tl-tag svg{width:13px;height:13px}
    .tl-card b{display:block;font-size:17px;margin-bottom:4px}
    .tl-card p{color:var(--muted);font-size:14.5px;margin:0}
    @media (max-width:860px){
      .tl-how{grid-template-columns:minmax(0,1fr);gap:22px;padding-left:76px}
      .tl-track,.tl-fill{top:29px;bottom:29px;left:27px;right:auto;width:4px;height:auto}
      .tl-fill{transform-origin:top;transform:scaleY(var(--p))}
      .tl-step{align-items:stretch;text-align:left}
      .tl-dot{position:absolute;left:-76px;top:0}
    }
    .sec-title{display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px}
    .sec-title p{color:var(--muted);max-width:60ch;margin-top:6px}
    .office{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:24px}
    @media (max-width:860px){.office{grid-template-columns:minmax(0,1fr)}}
    /* ---------- Scroll animations ---------- */
    .scroll-bar{position:fixed;top:0;left:0;height:3px;width:100%;transform-origin:0 50%;transform:scaleX(0);background:linear-gradient(90deg,#9fd3a9,#e9a23b,#c4532a);z-index:60;pointer-events:none}
    .rv-on [data-rv]{opacity:0;transform:translateY(34px);transition:opacity .75s ease,transform .85s cubic-bezier(.2,.8,.2,1);transition-delay:calc(var(--i,0) * 110ms)}
    .rv-on [data-rv=left]{transform:translateX(-44px)}
    .rv-on [data-rv=right]{transform:translateX(44px)}
    .rv-on [data-rv=zoom]{transform:scale(.9) translateY(20px)}
    .rv-on [data-rv].rv-in{opacity:1;transform:none}
    .rv-on .sec-title h2,.rv-on .how-title{position:relative;padding-bottom:10px}
    .sec-title h2::after,.how-title::after{content:"";position:absolute;left:0;bottom:0;height:4px;width:64px;border-radius:4px;background:var(--amber);transform:scaleX(0);transform-origin:left;transition:transform .9s .25s cubic-bezier(.2,.8,.2,1)}
    .rv-in .sec-title h2::after,.how-title.rv-in::after,.rv-in.how-title::after{transform:scaleX(1)}
    .rv-on .tl-step[data-rv]{transform:translateY(30px)}
    @media (max-width:860px){.rv-on .tl-step[data-rv]{transform:translateX(30px)}}
    .rv-on .tl-step.rv-in{transform:none}
    .rv-on .svc .item .fee{display:inline-block;transform:scale(.6);opacity:0;transition:transform .5s cubic-bezier(.3,1.6,.5,1),opacity .4s;transition-delay:calc(var(--i,0) * 110ms + .35s)}
    .rv-on .svc .item.rv-in .fee{transform:none;opacity:1}
    .rv-on .hero .copy>*{opacity:0;transform:translateY(26px)}
    .hero-go .hero .copy>*{animation:heroUp .9s cubic-bezier(.2,.8,.2,1) forwards}
    .hero-go .hero .copy>*:nth-child(2){animation-delay:.15s}.hero-go .hero .copy>*:nth-child(3){animation-delay:.3s}
    @keyframes heroUp{to{opacity:1;transform:none}}
    .rv-on .pano .sun{transform:translateY(60px);transition:transform 1.6s cubic-bezier(.2,.8,.2,1)}
    .hero-go .pano .sun{transform:translateY(var(--sun,0px))}
    .pano .hill-b,.pano .hill-f,.hero .copy{will-change:transform}
    @media (prefers-reduced-motion:reduce){.scroll-bar{display:none}}
  </style>
  <main>
    <section class="hero">
      <div class="copy">
        <h1>Barangay services, without the long line.</h1>
        <p class="lead">Residents of Southern Davao can request clearances and certificates, fill up the household form, and track their requests online — no account needed. Pick up the signed document at the hall.</p>
        <div class="cta"><a class="btn gold" href="request.html">${X.icon("file-plus")}Request a document</a><a class="btn ghost-w" href="register.html">${X.icon("clipboard-list")}Fill up household form</a></div>
      </div>
      <div class="pano">${scene}</div>
    </section>
    <div class="quick">
      <a class="qa" data-rv style="--i:0" href="request.html"><span class="ico">${X.icon("file-text")}</span><h2>Request a document</h2><p>Barangay clearance, residency, indigency and business clearance — most are ready in one working day.</p><span class="go">Start a request ${X.icon("arrow-right")}</span></a>
      <a class="qa" data-rv style="--i:1" href="track-request.html"><span class="ico" style="background:var(--gold-soft);color:var(--gold-ink)">${X.icon("list-checks")}</span><h2>Track a request</h2><p>Use your reference number and private code to see whether your request is under review, being prepared, or ready for pickup.</p><span class="go">Track my request ${X.icon("arrow-right")}</span></a>
      <a class="qa" data-rv style="--i:2" href="verify.html"><span class="ico" style="background:var(--green-soft);color:var(--green)">${X.icon("scan-qr-code")}</span><h2>Verify a document</h2><p>Employers and offices can check that a barangay-issued document is genuine and still valid.</p><span class="go">Check a reference number ${X.icon("arrow-right")}</span></a>
    </div>

    <section class="band" id="services"><div class="wrap">
      <div class="sec-title" data-rv><div><h2 style="font-size:clamp(24px,3vw,34px)">Documents you can request</h2><p>Fees are paid at the barangay hall when you claim the document. Bring the listed requirements.</p></div></div>
      <div class="svc">${D.DOC_TYPES.map((t, i) => `<div class="item" data-rv style="--i:${i}"><div class="hd"><h3>${t.name}</h3><span class="fee">${t.fee ? "₱" + t.fee : "Free"}</span></div><small class="muted">Ready in ${t.days} working day${t.days > 1 ? "s" : ""}</small><p style="font-size:14.5px">Bring: ${t.reqs.join(", ")}</p></div>`).join("")}</div>
    </div></section>

    <section class="band" style="background:var(--panel);border-block:1px solid var(--line)"><div class="wrap">
      <h2 class="how-title" data-rv style="font-size:clamp(24px,3vw,34px)">How online requests work</h2>
      <div class="tl-how" role="list" aria-label="Steps to request a document online">
        <span class="tl-track" aria-hidden="true"></span><span class="tl-fill" aria-hidden="true"></span>
        <div class="tl-step" role="listitem" data-rv style="--i:0"><span class="tl-dot" aria-hidden="true">1</span><div class="tl-card"><span class="tl-tag">${X.icon("monitor-smartphone")}Online · no account needed</span><b><span class="sr-only">Step 1: </span>Fill up the request form</b><p>Enter your details, choose the document and purpose, and attach a photo of your valid ID. You get a reference number and a private tracking code.</p></div></div>
        <div class="tl-step" role="listitem" data-rv style="--i:1"><span class="tl-dot" aria-hidden="true">2</span><div class="tl-card"><span class="tl-tag">${X.icon("radar")}Online · anytime</span><b><span class="sr-only">Step 2: </span>Track it</b><p>Use your reference number and code on the tracking page to follow its status.</p></div></div>
        <div class="tl-step" role="listitem" data-rv style="--i:2"><span class="tl-dot" aria-hidden="true">3</span><div class="tl-card"><span class="tl-tag">${X.icon("badge-check")}Barangay staff · 1–3 working days</span><b><span class="sr-only">Step 3: </span>Staff review it</b><p>The barangay checks your record and requirements, then approves or asks for corrections.</p></div></div>
        <div class="tl-step" role="listitem" data-rv style="--i:3"><span class="tl-dot" aria-hidden="true">4</span><div class="tl-card"><span class="tl-tag">${X.icon("map-pin")}Barangay hall · office hours</span><b><span class="sr-only">Step 4: </span>Claim at the hall</b><p>Pick up the signed document. Its QR code lets anyone confirm it's genuine.</p></div></div>
      </div>
    </div></section>

    <section class="band" id="office"><div class="wrap office">
      <div data-rv="left"><h2 style="font-size:clamp(24px,3vw,34px)">Visit the barangay hall</h2><p class="muted" style="margin-top:8px;max-width:56ch">Walk-in requests are welcome. You don't need an account: request documents and fill up the household form online, or ask the staff to help you at the hall.</p>
        <div class="kv" style="margin-top:22px"><div><span class="k">Address</span><span class="v">Barangay Hall, National Highway, Southern Davao, Panabo City</span></div><div><span class="k">Office hours</span><span class="v">Mon–Fri 8:00 AM – 5:00 PM<br>Sat 8:00 AM – 12:00 NN</span></div><div><span class="k">Hotline</span><span class="v">(084) 628-0000 · 0917 000 0000</span></div><div><span class="k">Emergency</span><span class="v">911 · Panabo CDRRMO</span></div></div></div>
      <div class="panel" data-rv="right" style="--i:1"><div class="panel-b" style="display:flex;flex-direction:column;gap:12px"><h3>Your information is protected</h3><p style="font-size:14.5px">We only collect what barangay services need. Religion, tribal affiliation and gender identity are always optional and never affect your access to services. Only authorized staff can see your records, and every access is logged.</p><a class="btn" href="index.html#office" style="align-self:flex-start">Ask at the barangay hall</a></div></div>
    </div></section>
  </main>${X.pubFoot()}`;
  X.paint();

  /* ---------- Scroll animations ----------
     Sections slide and fade in as they enter the screen; the hero scene moves
     with a gentle parallax and a thin progress bar tracks the scroll.
     Everything stays still for people who turn on "reduce motion". */
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  const bar = document.createElement("div"); bar.className = "scroll-bar"; bar.setAttribute("aria-hidden", "true"); document.body.appendChild(bar);
  const foot = document.querySelector(".pub-foot"); if (foot) { foot.setAttribute("data-rv", ""); }
  if (still || !("IntersectionObserver" in window)) { const tl0 = document.querySelector(".tl-how"); tl0.style.setProperty("--p", "1"); tl0.querySelectorAll(".tl-step").forEach((s) => s.classList.add("on")); }
  if (!still && "IntersectionObserver" in window) {
    root.classList.add("rv-on");
    const start = () => {
      root.classList.add("hero-go");
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("rv-in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
      document.querySelectorAll("[data-rv]").forEach((el) => io.observe(el));
    };
    // wait until the 5-second loading screen has gone, so the entrance is seen
    const boot = document.getElementById("bims-boot");
    if (boot) new MutationObserver((m, o) => { if (!document.getElementById("bims-boot")) { o.disconnect(); start(); } }).observe(root, { childList: true });
    else start();
    const hero = document.querySelector(".hero"), copy = hero.querySelector(".copy"), hb = hero.querySelector(".hill-b"), hf = hero.querySelector(".hill-f");
    let ticking = false;
    // timeline fills as you scroll through it; a step lights up once the line reaches it
    const tl = document.querySelector(".tl-how"), tlSteps = [...tl.querySelectorAll(".tl-step")];
    function tlUpdate() {
      const r = tl.getBoundingClientRect(), vertical = innerWidth <= 860;
      const prog = Math.max(0, Math.min(1, (innerHeight * 0.7 - r.top) / (vertical ? r.height : r.height * 0.9)));
      tl.style.setProperty("--p", prog.toFixed(3));
      tlSteps.forEach((s, i) => s.classList.toggle("on", prog >= (vertical ? (s.offsetTop + 29) / r.height : i / (tlSteps.length - 1)) - 0.02));
    }
    const onScroll = () => {
      ticking = false;
      const y = scrollY, hh = hero.offsetHeight, p = Math.min(1, y / hh);
      bar.style.transform = `scaleX(${Math.min(1, y / Math.max(1, document.documentElement.scrollHeight - innerHeight))})`;
      tlUpdate();
      if (p < 1) {
        copy.style.transform = `translateY(${p * -40}px)`; copy.style.opacity = String(1 - p * 0.9);
        root.style.setProperty("--sun", `${p * 70}px`);
        hb.style.transform = `translateY(${p * 22}px)`; hf.style.transform = `translateY(${p * 10}px)`;
      }
    };
    addEventListener("resize", tlUpdate);
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
  }
})();
