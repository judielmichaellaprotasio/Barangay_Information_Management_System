/* Public landing page */
(function () {
  const { ui: X, data: D, residentWorkflow:W, docFlow:F } = BIMS;
  const catalog=F.catalog(W.read(),W.philippineToday()).filter(type=>type.active&&type.channels.includes('Online'));
  document.title = "Barangay Information Management System";

  // Panorama of the barangay hall at sunrise (original illustration)
  const tree = (x, s = 1) => `<g transform="translate(${x} 0) scale(${s})" transform-origin="${x} 330"><path d="M0 330 C2 290 1 260 4 230" stroke="#5b4632" stroke-width="7" fill="none"/><path d="M4 232 C-30 220 -52 236 -66 256 C-40 240 -18 238 4 236Z M4 232 C40 214 64 226 78 246 C52 234 30 234 4 236Z M4 230 C-14 200 -40 192 -58 196 C-34 204 -14 214 4 232Z M4 230 C22 196 48 188 66 194 C42 202 22 214 4 232Z M4 228 C6 200 0 182 -6 170 C10 186 10 206 4 230Z" fill="#3f8f7d"/><path d="M4 232 C40 214 64 226 78 246 C52 234 30 234 4 236Z M4 230 C22 196 48 188 66 194 C42 202 22 214 4 232Z" fill="#6fb3a0"/></g>`;
  const scene = `<svg viewBox="0 0 1200 380" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Illustration of a barangay hall at sunrise, with banana trees and hills">
    <defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#123422"/><stop offset=".7" stop-color="#23864a"/><stop offset="1" stop-color="#9fd3a9"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f6d39a" stop-opacity=".9"/><stop offset="1" stop-color="#f6d39a" stop-opacity="0"/></radialGradient>
    <linearGradient id="wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe5f5"/></linearGradient></defs>
    
    <g class="sun"><circle cx="610" cy="210" r="190" fill="url(#glow)"/>${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 610 210)" d="M610 70 l12 70 h-24z" fill="#e9a23b" opacity=".85"/>`).join("")}<circle cx="610" cy="210" r="62" fill="#e9a23b"/><circle cx="610" cy="210" r="62" fill="#f3c47a" opacity=".6"/></g>
    <path d="M0 270 C140 220 260 240 380 255 C520 272 640 226 780 236 C920 246 1040 214 1200 236 V380 H0Z" fill="#9fd3a9" opacity=".55"/>
    <path d="M0 300 C160 262 300 280 440 290 C600 302 760 270 900 278 C1020 285 1110 268 1200 274 V380 H0Z" fill="#23864a"/>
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

  document.body.classList.add("public-home");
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
    .quick{margin:-56px 0 0;padding:0 max(5vw,calc((100% - 1240px)/2));position:relative;z-index:2;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
    @media (max-width:1180px){.quick{grid-template-columns:repeat(2,minmax(0,1fr))}}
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
    .svc .item .hd{flex-wrap:wrap;row-gap:2px}.svc .item .hd b{min-width:0;overflow-wrap:break-word}
    .how{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:18px;margin-top:24px;counter-reset:h}
    .how div{position:relative;padding-top:48px}
    .how div::before{counter-increment:h;content:counter(h);position:absolute;top:0;left:0;width:36px;height:36px;border-radius:50%;background:var(--gold);color:#2b1d07;font-weight:800;display:grid;place-items:center}
    .how b{display:block;margin-bottom:4px}
    .how p{color:var(--muted);font-size:14.5px}
    .sec-title{display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px}
    .sec-title p{color:var(--muted);max-width:60ch;margin-top:6px}
    .office{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:24px}
    @media (max-width:860px){.office{grid-template-columns:minmax(0,1fr)}}
    .sec-title{display:flex;justify-content:space-between;align-items:flex-end;gap:16px 24px;flex-wrap:wrap}
    .sec-cta{display:flex;gap:10px;flex-wrap:wrap}
    .public-home .home-mobile-label{display:none}
    .public-home .home-service-menu{display:none}
    @media (min-width:861px){
      .public-home .pub-top{display:grid;grid-template-columns:auto minmax(0,1fr);gap:16px;padding:10px clamp(16px,2.5vw,48px)}
      .public-home main>section[id]{scroll-margin-top:76px}
      .public-home .pub-top .brand{min-height:44px;gap:10px}
      .public-home .pub-nav{justify-content:flex-end;flex-wrap:nowrap;gap:8px;margin:0}
      .public-home .pub-top .pub-nav>a.link,.public-home .pub-nav>.btn,.public-home .home-service-menu>summary{display:inline-flex;align-items:center;min-height:44px;padding:7px 12px;white-space:nowrap}
      .public-home .pub-top .pub-nav>a.link[href="track-request.html"]{display:flex}
      .public-home .pub-nav>.theme-wrap .theme-btn{width:44px;height:44px}
      .public-home .home-service-menu{position:relative}
      .public-home .home-service-menu>summary{list-style:none}
      .public-home .home-service-menu>summary::-webkit-details-marker{display:none}
      .public-home .home-service-links{position:absolute;inset-block-start:calc(100% + 6px);inset-inline-end:0;display:grid;min-width:14rem;padding:6px;background:var(--panel);border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--shadow-lg)}
      .public-home .pub-top .home-service-links>a.link{display:flex;align-items:center;min-height:44px}
      .public-home .pub-top .home-service-links>a.link[href="track-request.html"]{display:none}
    }
    @media (min-width:861px) and (max-width:1320px){
      .public-home .pub-top .pub-nav>a.home-secondary-link{display:none}
      .public-home .home-service-menu{display:block}
    }
    @media (min-width:861px) and (max-width:1120px){
      .public-home .pub-top .pub-nav>a.link[href="track-request.html"]{display:none}
      .public-home .pub-top .home-service-links>a.link[href="track-request.html"]{display:flex}
    }
    @media (max-width:860px){
      .public-home main{overflow-x:clip}
      .public-home .pub-top{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;padding-block:10px}
      .public-home .pub-top .brand{padding-inline-end:52px;min-height:44px}
      .public-home .pub-nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%}
      .public-home .pub-nav .theme-wrap{position:absolute;inset-block-start:10px;inset-inline-end:max(5vw,16px)}
      .public-home .pub-nav .theme-btn{width:44px;height:44px}
      .public-home .pub-nav .theme-pop{left:auto;right:0}
      .public-home .pub-top-full .pub-nav>a.link:not([href="track-request.html"]),
      .public-home .pub-top .pub-nav .home-desktop-label{display:none}
      .public-home .pub-top-full .pub-nav>a.link[href="track-request.html"]{display:flex}
      .public-home .pub-top .pub-nav>a{min-width:0;min-height:48px;height:100%;box-sizing:border-box;justify-content:center;gap:8px;padding:8px;text-align:center;font-size:clamp(14px,3.8vw,15px);line-height:1.2;white-space:normal}
      .public-home .pub-nav a.link[href="track-request.html"]{border:1px solid var(--line)}
      .public-home .pub-top .pub-nav>a[href="register.html"]{grid-column:1/-1;background:var(--amber);border-color:var(--amber);color:#2b1d07}
      .public-home .pub-nav .home-mobile-label{display:inline-flex;align-items:center;justify-content:center;gap:8px}
      .public-home .pub-nav .home-mobile-label>.bi,
      .public-home .pub-nav>a>.bi{flex:none;width:16px;height:16px}
      .public-home .hero .cta,.public-home .sec-cta{display:grid;grid-auto-rows:1fr;gap:8px}
      .public-home .hero .cta{grid-template-columns:repeat(3,minmax(0,1fr))}
      .public-home .sec-cta{grid-template-columns:repeat(2,minmax(0,1fr))}
      .public-home :is(.hero .cta,.sec-cta)>.btn{display:grid;grid-template-columns:20px minmax(0,1fr);align-items:center;justify-items:start;gap:8px;min-width:0;min-height:52px;height:auto;padding:8px 12px;text-align:start;white-space:normal;line-height:1.25}
      .public-home :is(.hero .cta,.sec-cta)>.btn>.bi{width:18px;height:18px;justify-self:center}
      .public-home .quick{grid-auto-rows:1fr;gap:10px}
      .public-home .qa{padding:16px;gap:8px}
    }
    @media (max-width:460px){
      /* Keep the original hall and animated flag inside the narrow panorama. */
      .public-home .pano{display:flex;align-items:flex-end}
      .public-home .pano svg{height:min(260px,58vw)}
    }
    @media (max-width:540px){
      .public-home .hero .cta{grid-template-columns:minmax(0,1fr)}
    }
    #services .tl-how{margin-bottom:34px}
    .svc a.item{color:inherit;text-decoration:none;transition:border-color .2s,transform .2s,box-shadow .2s}
    .svc a.item:hover{border-color:var(--amber);transform:translateY(-2px);box-shadow:var(--shadow)}
    .svc a.item:focus-visible{outline:3px solid var(--amber);outline-offset:2px}
    /* ---------- Timeline (review steps) ---------- */
    .tl-how{--p:0;position:relative;margin:32px 0 0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px}
    .tl-track,.tl-fill{position:absolute;top:27px;left:calc(12.5% - 6px);right:calc(12.5% - 6px);height:4px;border-radius:4px}
    .tl-track{background:var(--line-strong)}
    .tl-fill{background:linear-gradient(90deg,#9fd3a9,#e9a23b,#c4532a);transform-origin:left;transform:scaleX(var(--p));transition:transform .15s linear}
    .tl-step{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:14px;min-width:0}
    .tl-dot{position:relative;z-index:1;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;background:var(--panel);border:3px solid var(--line-strong);color:var(--muted);font-weight:800;font-size:20px;transition:background-color .4s,border-color .4s,color .4s,transform .4s cubic-bezier(.3,1.6,.5,1),box-shadow .4s}
    .tl-step.on .tl-dot{background:var(--amber);border-color:var(--amber);color:#2b1d07;transform:scale(1.06);box-shadow:0 0 0 7px color-mix(in srgb,var(--amber) 22%,transparent)}
    .tl-card{width:100%;flex:1;background:var(--bg);border:1px solid var(--line);border-radius:16px;padding:16px 16px 18px;box-shadow:var(--shadow);transition:border-color .4s,transform .3s}
    .tl-step.on .tl-card{border-color:color-mix(in srgb,var(--amber) 50%,var(--line))}
    .tl-tag{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:var(--gold-ink);background:var(--gold-soft);border-radius:999px;padding:3px 10px;margin-bottom:8px;max-width:100%}
    .tl-tag svg{width:13px;height:13px;flex:none}
    .tl-card b{display:block;font-size:17px;margin-bottom:4px}
    .tl-card p{color:var(--muted);font-size:14.5px;margin:0}
    @media (max-width:860px){
      .tl-how{grid-template-columns:minmax(0,1fr);gap:22px;padding-left:76px}
      .tl-track,.tl-fill{top:29px;bottom:29px;left:27px;right:auto;width:4px;height:auto}
      .tl-fill{transform-origin:top;transform:scaleY(var(--p))}
      .tl-step{align-items:stretch;text-align:left}
      .tl-dot{position:absolute;left:-76px;top:0}
    }
    .rv-on .tl-step[data-rv]{transform:translateY(30px)}
    @media (max-width:860px){.rv-on .tl-step[data-rv]{transform:translateX(30px)}}
    .rv-on .tl-step.rv-in{transform:none}
    /* ---------- Scroll animations (Judiel design) ---------- */
    .scroll-bar{position:fixed;top:0;left:0;height:3px;width:100%;transform-origin:0 50%;transform:scaleX(0);background:linear-gradient(90deg,#9fd3a9,#e9a23b,#c4532a);z-index:60;pointer-events:none}
    .rv-on [data-rv]{opacity:0;transform:translateY(34px);transition:opacity .75s ease,transform .85s cubic-bezier(.2,.8,.2,1);transition-delay:calc(var(--i,0) * 110ms)}
    .rv-on [data-rv=left]{transform:translateX(-44px)}
    .rv-on [data-rv=right]{transform:translateX(44px)}
    .rv-on [data-rv=zoom]{transform:scale(.9) translateY(20px)}
    .rv-on [data-rv].rv-in{opacity:1;transform:none}
    .rv-on .sec-title h2,.rv-on .how-title{position:relative;padding-bottom:10px}
    .sec-title h2::after,.how-title::after{content:"";position:absolute;left:0;bottom:0;height:4px;width:64px;border-radius:4px;background:var(--amber);transform:scaleX(0);transform-origin:left;transition:transform .9s .25s cubic-bezier(.2,.8,.2,1)}
    .rv-in .sec-title h2::after,.how-title.rv-in::after,.rv-in .how-title::after{transform:scaleX(1)}
    .rv-on .how div::before{transform:scale(.4);opacity:0;transition:transform .5s cubic-bezier(.3,1.6,.5,1),opacity .4s;transition-delay:calc(var(--i,0) * 110ms + .3s)}
    .rv-on .how div.rv-in::before{transform:none;opacity:1}
    .rv-on .svc .item .fee{display:inline-block;transform:scale(.6);opacity:0;transition:transform .5s cubic-bezier(.3,1.6,.5,1),opacity .4s;transition-delay:calc(var(--i,0) * 110ms + .35s)}
    .rv-on .svc .item.rv-in .fee{transform:none;opacity:1}
    .rv-on .hero .copy>*{opacity:0;transform:translateY(26px)}
    .hero-go .hero .copy>*{animation:heroUp .9s cubic-bezier(.2,.8,.2,1) forwards}
    .hero-go .hero .copy>*:nth-child(2){animation-delay:.15s}.hero-go .hero .copy>*:nth-child(3){animation-delay:.3s}
    @keyframes heroUp{to{opacity:1;transform:none}}
    .rv-on .pano .sun{transform:translateY(60px);transition:transform 1.6s cubic-bezier(.2,.8,.2,1)}
    .hero-go .pano .sun{transform:translateY(var(--sun,0px))}
    .hero .copy{will-change:transform}
    @media (prefers-reduced-motion:reduce){
      .scroll-bar{display:none}
      .rv-on [data-rv],.rv-on .hero .copy>*,
      .rv-on .svc .item .fee,.rv-on .how div::before,.rv-on .pano .sun{opacity:1;transform:none}
      .hero .copy{opacity:1!important;transform:none!important}
    }
  </style>
  <main>
    <section class="hero">
      <div class="copy">
        <h1>Barangay services, without the long line.</h1>
        <p class="lead">Submit basic resident and address information without creating an account. Authorized barangay personnel will review each submission before it becomes an official record.</p>
        <div class="cta"><a class="btn gold" href="register.html">${X.icon("user-plus")}Submit resident information</a><a class="btn ghost-w" href="request-document.html">${X.icon("file-plus-2")}Request a document</a><a class="btn ghost-w" href="track-request.html">${X.icon("route")}Track My Request</a></div>
      </div>
      <div class="pano">${scene}</div>
    </section>
    <div class="quick">
      <a class="qa" data-rv style="--i:0" href="register.html"><span class="ico">${X.icon("file-text")}</span><h2>Submit resident information</h2><p>Register yourself or your household, or request an update to your resident record.</p><span class="go">Open public form ${X.icon("arrow-right")}</span></a>
      <a class="qa" data-rv style="--i:1" href="request-document.html"><span class="ico" style="background:var(--gold-soft);color:var(--gold-ink)">${X.icon("list-checks")}</span><h2>Request a document</h2><p>Submit a document request without a resident account.</p><span class="go">Open document form ${X.icon("arrow-right")}</span></a>
      <a class="qa" data-rv style="--i:2" href="track-request.html"><span class="ico" style="background:var(--blue-soft);color:var(--blue)">${X.icon("route")}</span><h2>Track My Request</h2><p>Check the status of your registration, information update, or document request.</p><span class="go">Check status ${X.icon("arrow-right")}</span></a>
      <a class="qa" data-rv style="--i:3" href="#office"><span class="ico" style="background:var(--green-soft);color:var(--green)">${X.icon("map-pin")}</span><h2>Visit the barangay office</h2><p>Ask about requirements, request assistance or check an issued document in person.</p><span class="go">View office details ${X.icon("arrow-right")}</span></a>
    </div>

    <section class="band" id="services"><div class="wrap">
      <div class="sec-title" data-rv><div><h2 style="font-size:clamp(24px,3vw,34px)">Request a barangay document</h2><p>Request online without an account, follow it with your request reference, and claim it at the barangay hall.</p></div><div class="sec-cta"><a class="btn primary" href="request-document.html">${X.icon("file-plus-2")}Request a document</a><a class="btn" href="track-request.html">${X.icon("route")}Track My Request</a></div></div>
      <div class="tl-how" role="list" aria-label="How to request a document">
        <span class="tl-track" aria-hidden="true"></span><span class="tl-fill" aria-hidden="true"></span>
        <div class="tl-step" role="listitem" data-rv style="--i:0"><span class="tl-dot" aria-hidden="true">1</span><div class="tl-card"><span class="tl-tag">${X.icon("monitor-smartphone")}Online · no account needed</span><b><span class="sr-only">Step 1: </span>Review requirements and request</b><p>Choose the document and review its requirements. After you submit, save the reference and Private Access PIN.</p></div></div>
        <div class="tl-step" role="listitem" data-rv style="--i:1"><span class="tl-dot" aria-hidden="true">2</span><div class="tl-card"><span class="tl-tag">${X.icon("radar")}Online · anytime</span><b><span class="sr-only">Step 2: </span>Track your request</b><p>Use your reference to check the status. Enter your Private Access PIN for additional details.</p></div></div>
        <div class="tl-step" role="listitem" data-rv style="--i:2"><span class="tl-dot" aria-hidden="true">3</span><div class="tl-card"><span class="tl-tag">${X.icon("badge-check")}Barangay staff</span><b><span class="sr-only">Step 3: </span>Staff review and prepare it</b><p>Staff check your record and requirements, then approve and prepare the document or ask for corrections.</p></div></div>
        <div class="tl-step" role="listitem" data-rv style="--i:3"><span class="tl-dot" aria-hidden="true">4</span><div class="tl-card"><span class="tl-tag">${X.icon("map-pin")}Barangay hall · office hours</span><b><span class="sr-only">Step 4: </span>Claim it in person</b><p>When it's ready for pickup, bring a valid ID and pay any fee at the hall to receive the document.</p></div></div>
      </div>
      <div class="svc" aria-label="Documents you can request">${catalog.map(t=>`<a class="item" href="request-document.html?type=${encodeURIComponent(t.id)}"><div class="hd"><b>${X.esc(t.name)}</b><span class="fee">${t.fee?"PHP "+t.fee:"No fee listed"}</span></div><small class="muted">Review provisional requirements</small></a>`).join("")}</div>
      <div class="notice gold" data-rv style="margin-top:22px">${X.icon("info")}<span>Confirm official requirements, fees and processing times with the barangay hall.</span></div>
    </div></section>

    <section class="band" id="process" style="background:var(--panel);border-block:1px solid var(--line)"><div class="wrap">
      <h2 class="how-title" data-rv style="font-size:clamp(24px,3vw,34px)">How resident information is reviewed</h2>
      <div class="tl-how" role="list" aria-label="How resident information is reviewed">
        <span class="tl-track" aria-hidden="true"></span><span class="tl-fill" aria-hidden="true"></span>
        <div class="tl-step" role="listitem" data-rv style="--i:0"><span class="tl-dot" aria-hidden="true">1</span><div class="tl-card"><span class="tl-tag">${X.icon("monitor-smartphone")}Online · no account needed</span><b><span class="sr-only">Step 1: </span>Submit basic details</b><p>Use the public form. No resident account is required.</p></div></div>
        <div class="tl-step" role="listitem" data-rv style="--i:1"><span class="tl-dot" aria-hidden="true">2</span><div class="tl-card"><span class="tl-tag">${X.icon("user-search")}Barangay staff</span><b><span class="sr-only">Step 2: </span>Staff check the details</b><p>Authorized staff review identity, address and possible duplicate records.</p></div></div>
        <div class="tl-step" role="listitem" data-rv style="--i:2"><span class="tl-dot" aria-hidden="true">3</span><div class="tl-card"><span class="tl-tag">${X.icon("message-square-warning")}If something is missing</span><b><span class="sr-only">Step 3: </span>Correct or verify</b><p>Staff may request clarification. A submission remains pending until reviewed.</p></div></div>
        <div class="tl-step" role="listitem" data-rv style="--i:3"><span class="tl-dot" aria-hidden="true">4</span><div class="tl-card"><span class="tl-tag">${X.icon("badge-check")}Approved by staff</span><b><span class="sr-only">Step 4: </span>Update the official record</b><p>Only approved staff actions can create or update the verified barangay record.</p></div></div>
      </div>
    </div></section>

    <section class="band" id="office"><div class="wrap office">
      <div data-rv="left"><h2 style="font-size:clamp(24px,3vw,34px)">Visit the barangay hall</h2><p class="muted" style="margin-top:8px;max-width:56ch">Residents may submit information online through the public form or visit the barangay hall for staff assistance.</p>
        <div class="kv" style="margin-top:22px"><div><span class="k">Address</span><span class="v">${X.esc(D.BARANGAY.hallAddress || ["Barangay Hall", D.BARANGAY.name, D.BARANGAY.city, D.BARANGAY.province].filter(Boolean).join(", "))}</span></div><div><span class="k">Office hours</span><span class="v">${D.BARANGAY.officeHours.length ? D.BARANGAY.officeHours.map(X.esc).join("<br>") : "Please contact the barangay office for current hours."}</span></div>${D.BARANGAY.hotline ? `<div><span class="k">Hotline</span><span class="v">${X.esc(D.BARANGAY.hotline)}</span></div>` : ""}${D.BARANGAY.emergencyContact ? `<div><span class="k">Emergency</span><span class="v">${X.esc(D.BARANGAY.emergencyContact)}</span></div>` : ""}</div></div>
      <div class="panel" data-rv="right" style="--i:1"><div class="panel-b" style="display:flex;flex-direction:column;gap:12px"><h3>Privacy and safe handling</h3><p style="font-size:14.5px">Use fictional answers in the registration and census form. Staff review the submission before approving a resident record.</p><a class="btn" href="register.html" style="align-self:flex-start">View public submission form</a></div></div>
    </div></section>
  </main>${X.pubFoot()}`;
  const trackingLink = document.querySelector('.pub-nav a[href="track-request.html"]');
  trackingLink.innerHTML = '<span class="home-desktop-label">'+X.esc(trackingLink.textContent)+'</span>'+
    '<span class="home-mobile-label">'+X.icon("route")+'<span>Track My Request</span></span>';
  const signInLink = document.querySelector('.pub-nav a[href="login.html"]');
  signInLink.querySelector("span").classList.replace("hide-sm","home-desktop-label");
  signInLink.insertAdjacentHTML("beforeend",'<span class="home-mobile-label">Personnel Sign In</span>');
  document.querySelector('.pub-nav a[href="register.html"]').insertAdjacentHTML("afterbegin",
    '<span class="home-mobile-label" aria-hidden="true">'+X.icon("user-plus")+'</span>');
  const serviceMenu = document.createElement("details");
  serviceMenu.className = "home-service-menu";
  serviceMenu.innerHTML = '<summary class="btn">More services'+X.icon("chevron-down")+'</summary><div class="home-service-links"></div>';
  const serviceLinks = serviceMenu.querySelector(".home-service-links");
  for (const link of trackingLink.parentElement.querySelectorAll("a.link")) {
    const copy = link.cloneNode(false);
    copy.textContent = link.querySelector(".home-desktop-label")?.textContent || link.textContent;
    serviceLinks.append(copy);
    if (link !== trackingLink) link.classList.add("home-secondary-link");
  }
  trackingLink.parentElement.querySelector(".theme-wrap").after(serviceMenu);
  serviceMenu.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !serviceMenu.open) return;
    event.preventDefault();
    serviceMenu.open = false;
    serviceMenu.querySelector("summary").focus();
  });
  serviceLinks.addEventListener("click", () => {
    serviceMenu.open = false;
    serviceMenu.querySelector("summary").focus({preventScroll:true});
  });
  document.addEventListener("click", event => {
    if (serviceMenu.open && !serviceMenu.contains(event.target)) serviceMenu.open = false;
  });
  X.paint();

  /* ---------- Scroll animations ----------
     Sections slide and fade in as they reach the screen, the hero text and sun
     move with a gentle parallax, and a thin bar tracks the scroll position.
     Everything stays still for people who turn on "reduce motion". */
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
  const root = document.documentElement;
  document.querySelectorAll(".svc .item").forEach((el, i) => { el.setAttribute("data-rv", ""); el.style.setProperty("--i", i); });
  document.querySelector(".pub-foot")?.setAttribute("data-rv", "");
  // Timeline: the line fills as you scroll through it and each step lights up when reached.
  const tls = [...document.querySelectorAll(".tl-how")];
  const tlUpdate = () => tls.forEach((tl) => {
    const tlSteps = [...tl.querySelectorAll(".tl-step")];
    const r = tl.getBoundingClientRect(), vertical = innerWidth <= 860;
    const prog = Math.max(0, Math.min(1, (innerHeight * 0.7 - r.top) / (vertical ? r.height : r.height * 0.9)));
    tl.style.setProperty("--p", prog.toFixed(3));
    tlSteps.forEach((st, i) => st.classList.toggle("on", prog >= (vertical ? (st.offsetTop + 29) / r.height : i / Math.max(1, tlSteps.length - 1)) - 0.02));
  });
  if (still || !("IntersectionObserver" in window)) tls.forEach((tl) => { tl.style.setProperty("--p", "1"); tl.querySelectorAll(".tl-step").forEach((st) => st.classList.add("on")); });
  if (!still && "IntersectionObserver" in window) {
    addEventListener("resize", tlUpdate);
    const bar = document.createElement("div"); bar.className = "scroll-bar"; bar.setAttribute("aria-hidden", "true"); document.body.appendChild(bar);
    root.classList.add("rv-on");
    const start = () => {
      root.classList.add("hero-go");
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("rv-in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
      document.querySelectorAll("[data-rv]").forEach((el) => io.observe(el));
    };
    // Wait for the loading screen to leave so the entrance is seen.
    const boot = document.getElementById("bims-boot");
    if (boot) new MutationObserver((m, o) => { if (!document.getElementById("bims-boot")) { o.disconnect(); start(); } }).observe(root, { childList: true, subtree: true });
    else start();
    const hero = document.querySelector(".hero"), copy = hero?.querySelector(".copy");
    let ticking = false;
    const onScroll = () => {
      ticking = false;
      const y = scrollY, hh = hero ? hero.offsetHeight : 1, p = Math.min(1, y / hh);
      bar.style.transform = `scaleX(${Math.min(1, y / Math.max(1, root.scrollHeight - innerHeight))})`;
      tlUpdate();
      if (copy && p < 1) { copy.style.transform = `translateY(${p * -40}px)`; copy.style.opacity = String(1 - p * 0.9); root.style.setProperty("--sun", `${p * 70}px`); }
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
  }
})();
