/* Public landing page */
(function () {
  const { ui: X, data: D } = BIMS;
  document.title = "Barangay Southern Davao · Online services";

  // Panorama of the barangay hall at sunrise (original illustration)
  const tree = (x, s = 1) => `<g transform="translate(${x} 0) scale(${s})" transform-origin="${x} 330"><path d="M0 330 C2 290 1 260 4 230" stroke="#5b4632" stroke-width="7" fill="none"/><path d="M4 232 C-30 220 -52 236 -66 256 C-40 240 -18 238 4 236Z M4 232 C40 214 64 226 78 246 C52 234 30 234 4 236Z M4 230 C-14 200 -40 192 -58 196 C-34 204 -14 214 4 232Z M4 230 C22 196 48 188 66 194 C42 202 22 214 4 232Z M4 228 C6 200 0 182 -6 170 C10 186 10 206 4 230Z" fill="#3f8f7d"/><path d="M4 232 C40 214 64 226 78 246 C52 234 30 234 4 236Z M4 230 C22 196 48 188 66 194 C42 202 22 214 4 232Z" fill="#6fb3a0"/></g>`;
  const scene = `<svg viewBox="0 0 1200 380" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Illustration of the Barangay Southern Davao hall at sunrise, with banana trees and hills">
    <defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#132c45"/><stop offset=".7" stop-color="#2f6f91"/><stop offset="1" stop-color="#7fb0c2"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f6d39a" stop-opacity=".9"/><stop offset="1" stop-color="#f6d39a" stop-opacity="0"/></radialGradient>
    <linearGradient id="wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe5f5"/></linearGradient></defs>
    
    <g class="sun"><circle cx="610" cy="210" r="190" fill="url(#glow)"/>${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 610 210)" d="M610 70 l12 70 h-24z" fill="#e9a23b" opacity=".85"/>`).join("")}<circle cx="610" cy="210" r="62" fill="#e9a23b"/><circle cx="610" cy="210" r="62" fill="#f3c47a" opacity=".6"/></g>
    <path d="M0 270 C140 220 260 240 380 255 C520 272 640 226 780 236 C920 246 1040 214 1200 236 V380 H0Z" fill="#7fb0c2" opacity=".55"/>
    <path d="M0 300 C160 262 300 280 440 290 C600 302 760 270 900 278 C1020 285 1110 268 1200 274 V380 H0Z" fill="#2f6f91"/>
    ${tree(120, 1.1)}${tree(210, .85)}${tree(1010, 1.05)}${tree(1100, .9)}${tree(330, .7)}
    <g>
      <rect x="440" y="252" width="340" height="78" fill="#0b1a2a" opacity=".25" transform="translate(10 6)"/>
      <rect x="440" y="250" width="340" height="80" fill="url(#wall)"/>
      <path d="M420 254 L610 196 L800 254Z" fill="#c4532a"/><path d="M420 254 L610 196 L610 254Z" fill="#d9662f"/>
      <rect x="560" y="226" width="100" height="22" rx="3" fill="#fff"/><text x="610" y="241.5" text-anchor="middle" font-family="Instrument Sans, sans-serif" font-size="10" font-weight="700" fill="#132c45">BARANGAY HALL</text>
      ${[470, 520, 690, 740].map((x) => `<rect x="${x}" y="270" width="28" height="26" rx="2" fill="#9cc7dc"/><rect x="${x}" y="270" width="28" height="7" fill="#7fb0c2"/>`).join("")}
      <rect x="588" y="276" width="44" height="54" rx="3" fill="#132c45"/><rect x="608" y="276" width="4" height="54" fill="#2f6f91"/>
      <rect x="430" y="328" width="360" height="8" fill="#cfd6ea"/>
      <rect x="836" y="170" width="4" height="166" fill="#e8ecf6"/>
      <g class="flag"><path d="M840 172 h64 v19 h-64z" fill="#1f3fa8"/><path d="M840 191 h64 v19 h-64z" fill="#c8102e"/><path d="M840 172 l30 19 l-30 19z" fill="#fff"/><circle cx="850" cy="191" r="4" fill="#e9a23b"/></g>
    </g>
    <path d="M0 330 C200 312 360 340 560 334 C760 328 960 344 1200 326 V380 H0Z" fill="#e9a23b"/>
    <path d="M0 346 C220 334 420 356 640 350 C860 344 1020 360 1200 346 V380 H0Z" fill="#c4532a"/>
    <path d="M0 358 H1200 V380 H0Z" fill="#1b3553"/>
    <path d="M540 336 L680 336 L760 380 L460 380Z" fill="#f6efe3" opacity=".7"/>
  </svg>`;

  document.body.innerHTML = `${X.pubTop()}
  <style>
    .hero{background:linear-gradient(#132c45 0%,#132c45 45%,#2f6f91 80%,#5b93ad 100%);color:#fff;position:relative;overflow:hidden}
    .hero .copy{padding:clamp(40px,7vw,88px) max(5vw,calc((100% - 1240px)/2)) 0;position:relative;z-index:1}
    .hero h1{font-size:clamp(34px,5.4vw,60px);line-height:1.03;letter-spacing:-.025em;max-width:15ch;font-weight:700}
    .hero p.lead{font-size:clamp(16px,1.6vw,19px);color:#cfdde7;max-width:54ch;margin-top:18px}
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
    .how{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:18px;margin-top:24px;counter-reset:h}
    .how div{position:relative;padding-top:48px}
    .how div::before{counter-increment:h;content:counter(h);position:absolute;top:0;left:0;width:36px;height:36px;border-radius:50%;background:var(--gold);color:#2b1d07;font-weight:800;display:grid;place-items:center}
    .how b{display:block;margin-bottom:4px}
    .how p{color:var(--muted);font-size:14.5px}
    .sec-title{display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px}
    .sec-title p{color:var(--muted);max-width:60ch;margin-top:6px}
    .office{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:24px}
    @media (max-width:860px){.office{grid-template-columns:minmax(0,1fr)}}
  </style>
  <main>
    <section class="hero">
      <div class="copy">
        <h1>Barangay services, without the long line.</h1>
        <p class="lead">Residents of Southern Davao can register, request clearances and certificates, and track their requests online — then pick up the signed document at the hall.</p>
        <div class="cta"><a class="btn gold" href="register.html">${X.icon("user-plus")}Register as a resident</a><a class="btn ghost-w" href="login.html?as=resident">${X.icon("log-in")}Sign in to request a document</a></div>
      </div>
      <div class="pano">${scene}</div>
    </section>
    <div class="quick">
      <a class="qa" href="login.html?as=resident"><span class="ico">${X.icon("file-text")}</span><h2>Request a document</h2><p>Barangay clearance, residency, indigency and business clearance — most are ready in one working day.</p><span class="go">Start a request ${X.icon("arrow-right")}</span></a>
      <a class="qa" href="login.html?as=resident"><span class="ico" style="background:var(--gold-soft);color:var(--gold-ink)">${X.icon("list-checks")}</span><h2>Track a request</h2><p>See whether your request is under review, approved or ready for pick-up, and get notified when it changes.</p><span class="go">Open my requests ${X.icon("arrow-right")}</span></a>
      <a class="qa" href="verify.html"><span class="ico" style="background:var(--green-soft);color:var(--green)">${X.icon("scan-qr-code")}</span><h2>Verify a document</h2><p>Employers and offices can check that a barangay-issued document is genuine and still valid.</p><span class="go">Check a reference number ${X.icon("arrow-right")}</span></a>
    </div>

    <section class="band" id="services"><div class="wrap">
      <div class="sec-title"><div><h2 style="font-size:clamp(24px,3vw,34px)">Documents you can request</h2><p>Fees are paid at the barangay hall when you claim the document. Bring the listed requirements.</p></div></div>
      <div class="svc">${D.DOC_TYPES.map((t) => `<div class="item"><div class="hd"><h3>${t.name}</h3><span class="fee">${t.fee ? "₱" + t.fee : "Free"}</span></div><small class="muted">Ready in ${t.days} working day${t.days > 1 ? "s" : ""}</small><p style="font-size:14.5px">Bring: ${t.reqs.join(", ")}</p></div>`).join("")}</div>
    </div></section>

    <section class="band" style="background:var(--panel);border-block:1px solid var(--line)"><div class="wrap">
      <h2 style="font-size:clamp(24px,3vw,34px)">How online requests work</h2>
      <div class="how">
        <div><b>Register once</b><p>Create an account and submit your resident details. Staff verify your residency.</p></div>
        <div><b>Submit a request</b><p>Choose the document and purpose. You can follow its status anytime.</p></div>
        <div><b>Staff review it</b><p>The barangay checks your record and requirements, then approves or asks for corrections.</p></div>
        <div><b>Claim at the hall</b><p>Pick up the signed document. Its QR code lets anyone confirm it's genuine.</p></div>
      </div>
    </div></section>

    <section class="band" id="office"><div class="wrap office">
      <div><h2 style="font-size:clamp(24px,3vw,34px)">Visit the barangay hall</h2><p class="muted" style="margin-top:8px;max-width:56ch">Walk-in requests are welcome. Staff can also help you register if you don't have internet access.</p>
        <div class="kv" style="margin-top:22px"><div><span class="k">Address</span><span class="v">Barangay Hall, National Highway, Southern Davao, Panabo City</span></div><div><span class="k">Office hours</span><span class="v">Mon–Fri 8:00 AM – 5:00 PM<br>Sat 8:00 AM – 12:00 NN</span></div><div><span class="k">Hotline</span><span class="v">(084) 628-0000 · 0917 000 0000</span></div><div><span class="k">Emergency</span><span class="v">911 · Panabo CDRRMO</span></div></div></div>
      <div class="panel"><div class="panel-b" style="display:flex;flex-direction:column;gap:12px"><h3>Your information is protected</h3><p style="font-size:14.5px">We only collect what barangay services need. Religion, tribal affiliation and gender identity are always optional and never affect your access to services. Only authorized staff can see your records, and every access is logged.</p><a class="btn" href="register.html" style="align-self:flex-start">Read the privacy notice</a></div></div>
    </div></section>
  </main>${X.pubFoot()}`;
  X.paint();
})();
