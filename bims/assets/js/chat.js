/* =========================================================
   BIMS Help Desk chat (home page)
   ---------------------------------------------------------
   Answers common questions instantly from the barangay's own
   information (documents, fees, registration, office hours).
   "Message the barangay office" is a front-end demo: the backend
   team should POST it to a servlet (e.g. /api/helpdesk) and show
   staff replies here.
   ========================================================= */
(function () {
  const X = BIMS.ui, D = BIMS.data;
  const BOT = "Barangay Help Desk";
  const peso = (n) => (n ? `₱${n}` : "Free");

  const css = `
  .hd-launch{position:fixed;right:clamp(14px,3vw,28px);bottom:clamp(14px,3vw,28px);z-index:90;width:62px;height:62px;border-radius:50%;border:0;cursor:pointer;background:#14532d;color:#fffaf2;display:grid;place-items:center;box-shadow:0 14px 30px -10px rgba(10,25,45,.6),inset 0 -4px 0 rgba(0,0,0,.18);transition:transform .25s cubic-bezier(.3,1.5,.5,1),background-color .2s}
  .hd-launch:hover{transform:translateY(-3px) scale(1.04)}
  .hd-launch svg{width:28px;height:28px;transition:transform .3s,opacity .2s}
  .hd-launch .hd-x{position:absolute;opacity:0;transform:rotate(-90deg)}
  .hd-open .hd-launch .hd-x{opacity:1;transform:none}
  .hd-open .hd-launch .hd-bub{opacity:0;transform:rotate(90deg)}
  .hd-launch .hd-dot{position:absolute;top:2px;right:2px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#e9a23b;color:#2b1d07;font:700 11.5px/20px var(--font);border:2px solid var(--bg);animation:hdPulse 2s ease-in-out infinite}
  .hd-open .hd-launch .hd-dot{display:none}
  @keyframes hdPulse{50%{box-shadow:0 0 0 7px rgba(233,162,59,.25)}}
  .hd-tease{position:fixed;right:clamp(14px,3vw,28px);bottom:calc(clamp(14px,3vw,28px) + 74px);z-index:90;max-width:250px;background:var(--panel);color:var(--ink);border:1px solid var(--line);border-radius:16px 16px 4px 16px;padding:12px 34px 12px 14px;box-shadow:var(--shadow-lg);font-size:14.5px;cursor:pointer;animation:pop .3s cubic-bezier(.3,1.5,.5,1)}
  .hd-tease b{display:block;margin-bottom:2px}
  .hd-tease button{position:absolute;top:6px;right:6px;width:24px;height:24px;border:0;border-radius:50%;background:var(--grey-soft);color:var(--muted);cursor:pointer;display:grid;place-items:center}
  .hd-panel{position:fixed;right:clamp(14px,3vw,28px);bottom:calc(clamp(14px,3vw,28px) + 76px);z-index:91;width:min(380px,calc(100vw - 28px));height:min(580px,calc(100dvh - 120px));display:flex;flex-direction:column;background:var(--bg);border:1px solid var(--line);border-radius:22px;box-shadow:0 30px 70px -20px rgba(10,25,45,.55);overflow:hidden;transform-origin:bottom right;animation:hdIn .28s cubic-bezier(.2,.9,.3,1.1)}
  @keyframes hdIn{from{opacity:0;transform:translateY(16px) scale(.94)}}
  .hd-head{position:relative;background:#14532d;color:#fffaf2;padding:16px 16px 22px;display:flex;align-items:center;gap:12px;overflow:hidden;flex:none}
  .hd-head svg.hd-waves{position:absolute;left:0;right:0;bottom:0;width:100%;height:16px}
  .hd-head .seal{width:44px;height:44px;flex:none;position:relative}
  .hd-head .hd-on{position:absolute;right:-1px;bottom:-1px;width:12px;height:12px;border-radius:50%;background:#8fd6a8;border:2px solid #14532d}
  .hd-head b{display:block;font-size:16.5px}
  .hd-head small{color:#d3e6d8;font-size:12.5px}
  .hd-head .hd-hbtn{margin-left:auto;display:flex;gap:4px}
  .hd-head .hd-hbtn button{width:34px;height:34px;border-radius:10px;border:0;background:rgba(255,250,242,.1);color:#fffaf2;cursor:pointer;display:grid;place-items:center}
  .hd-head .hd-hbtn button:hover{background:rgba(255,250,242,.2)}
  .hd-body{flex:1;overflow-y:auto;padding:16px 14px 8px;display:flex;flex-direction:column;gap:10px;overscroll-behavior:contain;scroll-behavior:smooth}
  .hd-day{align-self:center;font-size:12px;color:var(--muted);background:var(--grey-soft);padding:3px 10px;border-radius:999px}
  .hd-row{display:flex;gap:8px;align-items:flex-end;animation:hdMsg .25s ease}
  @keyframes hdMsg{from{opacity:0;transform:translateY(6px)}}
  .hd-row .hd-av{width:28px;height:28px;flex:none}
  .hd-msg{max-width:82%;padding:10px 13px;border-radius:16px 16px 16px 4px;background:var(--panel);border:1px solid var(--line);font-size:14.5px;line-height:1.45;box-shadow:0 2px 6px -4px rgba(0,0,0,.2)}
  .hd-msg ul{margin:6px 0 0;padding-left:18px}
  .hd-msg li{margin:2px 0}
  .hd-msg a{font-weight:650}
  .hd-row.me{justify-content:flex-end}
  .hd-row.me .hd-msg{background:var(--primary);color:var(--on-primary);border-color:transparent;border-radius:16px 16px 4px 16px}
  .hd-time{font-size:11px;color:var(--muted);margin:-4px 0 0 36px}
  .hd-row.me + .hd-time{align-self:flex-end;margin:-4px 2px 0 0}
  .hd-typing{display:inline-flex;gap:4px;padding:12px 14px}
  .hd-typing i{width:7px;height:7px;border-radius:50%;background:var(--muted);animation:hdDot 1s infinite}
  .hd-typing i:nth-child(2){animation-delay:.15s}.hd-typing i:nth-child(3){animation-delay:.3s}
  @keyframes hdDot{30%{transform:translateY(-5px);opacity:1}0%,60%,100%{opacity:.4}}
  .hd-quick{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;padding-left:36px}
  .hd-quick button{border:1.5px solid var(--amber);background:var(--panel);color:var(--ink);border-radius:999px;padding:7px 12px;font:600 13.5px var(--font);cursor:pointer;text-align:left;transition:background-color .15s,transform .15s}
  .hd-quick button:hover{background:var(--gold-soft);transform:translateY(-1px)}
  .hd-foot{flex:none;border-top:1px solid var(--line);background:var(--panel);padding:10px 10px 8px}
  .hd-form{display:flex;gap:8px;align-items:flex-end}
  .hd-form textarea{flex:1;resize:none;max-height:110px;min-height:44px;padding:11px 12px;border:1px solid var(--line-strong);border-radius:14px;background:var(--bg);color:var(--ink);font:15px/1.35 var(--font)}
  .hd-form textarea:focus{outline:none;border-color:var(--amber);box-shadow:0 0 0 3px color-mix(in srgb,var(--amber) 22%,transparent)}
  .hd-form button{width:44px;height:44px;border-radius:14px;border:0;background:var(--primary);color:var(--on-primary);cursor:pointer;display:grid;place-items:center;flex:none;transition:transform .15s}
  .hd-form button:hover{transform:translateY(-2px)}
  .hd-form button:disabled{opacity:.45;transform:none;cursor:default}
  .hd-note{font-size:11.5px;color:var(--muted);text-align:center;margin-top:6px}
  .hd-hide{position:fixed;right:calc(clamp(14px,3vw,28px) - 6px);bottom:calc(clamp(14px,3vw,28px) + 50px);z-index:92;width:24px;height:24px;border-radius:50%;border:2px solid var(--bg);background:var(--muted);color:#fff;cursor:pointer;display:grid;place-items:center;opacity:0;transform:scale(.6);transition:opacity .2s,transform .2s}
  .hd-hide svg{width:13px;height:13px}
  .hd-root:not(.hd-open):hover .hd-hide,.hd-hide:focus-visible{opacity:1;transform:none}
  @media (hover:none){.hd-root:not(.hd-open) .hd-hide{opacity:1;transform:none}}
  .hd-open .hd-hide{display:none}
  .hd-tab{position:fixed;right:0;bottom:clamp(90px,22vh,180px);z-index:90;display:flex;align-items:center;gap:8px;padding:12px 12px 12px 14px;border:0;border-radius:14px 0 0 14px;background:#14532d;color:#fffaf2;font:600 14px var(--font);cursor:pointer;box-shadow:0 10px 24px -10px rgba(10,25,45,.6),inset 3px 0 0 #e9a23b;outline:2px solid rgba(255,250,242,.25);outline-offset:-2px;transform:translateX(calc(100% - 46px));transition:transform .3s cubic-bezier(.2,.8,.2,1)}
  .hd-tab:hover,.hd-tab:focus-visible{transform:none}
  .hd-tab svg{width:22px;height:22px;flex:none}
  .hd-panel[hidden],.hd-hidden .hd-panel{display:none!important}
  .hd-hidden .hd-launch,.hd-hidden .hd-hide,.hd-hidden .hd-tease{display:none}
  .hd-root:not(.hd-hidden) .hd-tab{display:none}
  @media (hover:none){.hd-tab{transform:none}}
  .hd-launch,.hd-hide{transition:transform .3s cubic-bezier(.2,.8,.2,1),opacity .25s}
  .hd-tuck .hd-launch{transform:translateX(calc(100% + 40px));opacity:0;pointer-events:none}
  .hd-tuck .hd-hide{opacity:0!important;pointer-events:none}
  .hd-tease{transition:opacity .25s,transform .25s}
  .hd-tease.hd-out{opacity:0;transform:translateY(8px)}
  .pub-foot{padding-bottom:calc(clamp(14px,3vw,28px) + 84px)!important}
  @media (max-width:520px){
    .hd-launch{width:54px;height:54px}
    .hd-launch svg{width:24px;height:24px}
    .hd-tease{bottom:calc(clamp(14px,3vw,28px) + 66px)}
    .hd-hide{bottom:calc(clamp(14px,3vw,28px) + 42px)}
    .hd-panel{right:0;left:0;bottom:0;width:100%;height:100dvh;border-radius:0;border:0}
    .hd-open .hd-launch{display:none}
    .hd-tease{max-width:calc(100vw - 100px)}
  }`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  const bubbleIcon = `<svg class="hd-bub" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5z" fill="rgba(255,250,242,.15)"/><circle cx="8.5" cy="9.5" r="1.1" fill="#e9a23b" stroke="none"/><circle cx="12" cy="9.5" r="1.1" fill="#e9a23b" stroke="none"/><circle cx="15.5" cy="9.5" r="1.1" fill="#e9a23b" stroke="none"/></svg>`;
  const xIcon = `<svg class="hd-x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`;
  const root = document.createElement("div");
  root.className = "hd-root";
  root.innerHTML = `<button class="hd-launch" aria-label="Open the barangay help desk chat" aria-expanded="false">${bubbleIcon}${xIcon}<span class="hd-dot">1</span></button><button class="hd-hide" type="button" aria-label="Hide the help desk" title="Hide the help desk">${X.icon("x")}</button><button class="hd-tab" type="button" aria-label="Show the help desk chat">${bubbleIcon.replace('class="hd-bub" ', "")}<span>Need help?</span></button>`;
  document.body.appendChild(root);
  const launch = root.querySelector(".hd-launch");

  // Hide / show the whole help desk (remembered on this browser)
  const HKEY = "bims-helpdesk-hidden";
  const setHidden = (h) => { root.classList.toggle("hd-hidden", h); try { localStorage.setItem(HKEY, h ? "1" : ""); } catch {} };
  try { if (localStorage.getItem(HKEY)) root.classList.add("hd-hidden"); } catch {}
  root.querySelector(".hd-hide").addEventListener("click", () => { teaser && teaser.remove(); setHidden(true); X.toast("Help desk hidden", "Open it again anytime from the “Need help?” tab on the right edge."); });
  root.querySelector(".hd-tab").addEventListener("click", () => { setHidden(false); openChat(); });

  // first-visit teaser (once per browser session, not when hidden)
  let teaser = null;
  let teased = false; try { teased = !!sessionStorage.getItem("bims-hd-teased"); } catch {}
  const tTimer = setTimeout(() => {
    if (teased || scrollY > 120 || root.classList.contains("hd-open") || root.classList.contains("hd-hidden")) return;
    try { sessionStorage.setItem("bims-hd-teased", "1"); } catch {}
    teaser = document.createElement("div");
    teaser.className = "hd-tease";
    teaser.innerHTML = `<b>Need help? 👋</b>Ask about documents, fees or tracking a request.<button aria-label="Dismiss">${X.icon("x")}</button>`;
    root.appendChild(teaser); X.paint();
    teaser.addEventListener("click", (e) => { if (e.target.closest("button")) { dropTease(); return; } openChat(); });
    setTimeout(dropTease, 9000); // the teaser never stays long enough to sit on top of content
  }, 6500);
  const dropTease = () => { if (!teaser) return; const t = teaser; teaser = null; t.classList.add("hd-out"); setTimeout(() => t.remove(), 250); };

  // Keep the chat button out of the way: it tucks aside while the page is scrolling
  // down and comes back when scrolling stops or goes up.
  let lastY = scrollY, idle = 0;
  addEventListener("scroll", () => {
    const y = scrollY, down = y > lastY + 4, up = y < lastY - 4; lastY = y;
    if (Math.abs(y) > 120) dropTease();
    if (root.classList.contains("hd-open")) return;
    if (down) root.classList.add("hd-tuck"); else if (up) root.classList.remove("hd-tuck");
    clearTimeout(idle); idle = setTimeout(() => root.classList.remove("hd-tuck"), 900);
  }, { passive: true });

  /* ---------- knowledge ---------- */
  const docs = D.DOC_TYPES;
  const A = {
    menu: { q: ["What can I do online?", "Request a document", "Fees and requirements", "Do I need an account?", "Office hours and contact", "Message the barangay office"] },
    features: { a: () => `Here's what you can do in the system:<ul><li><b>Fill up</b> the household information form</li><li><b>Request</b> clearances and certificates</li><li><b>Track</b> your request until it's ready</li><li><b>Verify</b> a barangay document with its QR code</li></ul>`, q: ["Request a document", "Do I need an account?", "Verify a document"] },
    request: { a: () => `To request a document (no account needed):<ul><li>Open <a href="request.html">Request a document</a></li><li>Enter your details, choose the document and purpose</li><li>Attach a photo of a valid ID</li></ul>You'll get a reference number and a private code to <a href="track-request.html">track it</a>. Claim it in person at the hall.`, q: ["Fees and requirements", "Track my request"] },
    fees: { a: () => `Documents, fees and what to bring:<ul>${docs.map((t) => `<li><b>${X.esc(t.name)}</b> — ${peso(t.fee)} · ${t.reqs.map(X.esc).join(", ")}</li>`).join("")}</ul>Fees are paid at the barangay hall when you claim the document.`, q: ["How long does it take?", "Request a document"] },
    time: { a: () => `Most documents are ready in <b>1 working day</b>. Good moral certificates take 2 days, and business clearances up to 3 days. You'll get a notification once it's ready to claim.`, q: ["Track my request", "Office hours and contact"] },
    register: { a: () => `Residents don't need an account. You can:<ul><li><a href="request.html">Request a document</a></li><li>Fill up the <a href="register.html">household information form</a></li><li><a href="track-request.html">Track a request</a> with your reference number and code</li></ul>Only barangay personnel sign in to the system.`, q: ["Request a document", "Office hours and contact"] },
    free: { a: () => `Using the online system is <b>free</b>. You only pay the regular document fee at the hall (the Certificate of Indigency is free).`, q: ["Fees and requirements", "Do I need an account?"] },
    track: { a: () => `Open <a href="track-request.html">Track a request</a> and enter your reference number and private tracking code. You'll see each step: Submitted → Under review → Approved → Preparing → Ready for pickup → Released. Documents are claimed in person with a valid ID.`, q: ["How long does it take?", "Message the barangay office"] },
    verify: { a: () => `Anyone can check a barangay document on the <a href="verify.html">verification page</a>. Scan its QR code or type the reference number printed on it (for example SD-BC-2026-1161).`, q: ["Request a document", "Office hours and contact"] },
    contact: { a: () => `<b>Barangay Hall</b>, National Highway, Southern Davao, Panabo City<ul><li>Mon–Fri 8:00 AM – 5:00 PM</li><li>Sat 8:00 AM – 12:00 NN</li><li>Hotline: (084) 628-0000</li><li>Emergencies: call <b>911</b></li></ul>`, q: ["Message the barangay office", "What can I do online?"] },
    password: { a: () => `Residents don't have passwords — no account is needed. If you lost your tracking code, ask at the barangay hall with a valid ID.`, q: ["Office hours and contact"] },
    privacy: { a: () => `Your information is protected under the Data Privacy Act of 2012. Only authorized staff can see your records, sensitive answers are optional and confidential, and every access is logged.`, q: ["Do I need an account?"] },
    thanks: { a: () => `You're welcome! Anything else I can help with?`, q: ["What can I do online?", "Office hours and contact"] },
    hello: { a: () => `Hello! 😊 What would you like to know?`, q: null },
    unknown: { a: () => `I'm not sure about that one yet. You can choose a topic below, or send your question to the barangay office.`, q: ["Fees and requirements", "Do I need an account?", "Message the barangay office"] },
  };
  const MATCH = [
    [/what can i do|feature|online|system/i, "features"],
    [/fee|price|cost|how much|requirement|bring|need/i, "fees"],
    [/free|bayad/i, "free"],
    [/how long|days|ready|process/i, "time"],
    [/register|sign up|signup|account|magpa/i, "register"],
    [/track|status|my request|follow/i, "track"],
    [/verif|qr|fake|genuine|authentic/i, "verify"],
    [/request|clearance|certificate|indigency|residency|document|cedula|business/i, "request"],
    [/hour|open|contact|phone|number|hotline|address|where|office/i, "contact"],
    [/password|forgot|reset|login|log in|sign in/i, "password"],
    [/privacy|data|safe|secure/i, "privacy"],
    [/thank|salamat|thanks/i, "thanks"],
    [/^(hi|hello|hey|good (morning|afternoon|evening)|kumusta|maayong)/i, "hello"],
  ];

  /* ---------- chat panel ---------- */
  let panel = null, body = null, mode = "faq", started = false;
  const now = () => new Date().toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });
  const scroll = () => requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
  function addBot(html, quick) {
    const row = document.createElement("div");
    row.className = "hd-row";
    row.innerHTML = `${X.seal("hd-av")}<div class="hd-msg">${html}</div>`;
    body.appendChild(row);
    const t = document.createElement("div"); t.className = "hd-time"; t.textContent = `${BOT} · ${now()}`; body.appendChild(t);
    if (quick && quick.length) {
      const q = document.createElement("div"); q.className = "hd-quick";
      q.innerHTML = quick.map((x) => `<button type="button">${X.esc(x)}</button>`).join("");
      body.appendChild(q);
    }
    scroll();
  }
  function addMe(text) {
    body.querySelectorAll(".hd-quick").forEach((q) => q.remove());
    const row = document.createElement("div"); row.className = "hd-row me";
    row.innerHTML = `<div class="hd-msg">${X.esc(text).replace(/\n/g, "<br>")}</div>`;
    body.appendChild(row);
    const t = document.createElement("div"); t.className = "hd-time"; t.textContent = `You · ${now()}`; body.appendChild(t);
    scroll();
  }
  function botReply(key) {
    const typing = document.createElement("div"); typing.className = "hd-row";
    typing.innerHTML = `${X.seal("hd-av")}<div class="hd-msg hd-typing" aria-label="Typing"><i></i><i></i><i></i></div>`;
    body.appendChild(typing); scroll();
    setTimeout(() => { typing.remove(); const r = A[key]; addBot(r.a(), r.q === null ? A.menu.q : r.q); }, 650 + Math.random() * 450);
  }
  const QUICK = { "What can I do online?": "features", "Request a document": "request", "Fees and requirements": "fees", "Do I need an account?": "register", "Office hours and contact": "contact", "How long does it take?": "time", "Track my request": "track", "Verify a document": "verify", "Is it free?": "free" };

  function handle(text) {
    addMe(text);
    if (mode === "msg-name") { msg.name = text; mode = "msg-contact"; return setTimeout(() => addBot(`Thanks, ${X.esc(text.split(" ")[0])}. What's your mobile number or email so the office can reply?`), 500); }
    if (mode === "msg-contact") {
      if (!/^(09\d{9}|\+639\d{9}|[^@\s]+@[^@\s]+\.[^@\s]+)$/.test(text.replace(/\s/g, ""))) return setTimeout(() => addBot("Please enter an 11-digit mobile number (09XXXXXXXXX) or an email address."), 400);
      msg.contact = text; mode = "msg-body"; return setTimeout(() => addBot("Got it. Now type your message for the barangay office."), 500);
    }
    if (mode === "msg-body") {
      mode = "faq";
      const ref = "HD-" + String(Math.floor(1000 + Math.random() * 9000));
      return setTimeout(() => addBot(`Your message is recorded as <b class="nowrap">${ref}</b>. Staff reply during office hours (Mon–Fri 8 AM – 5 PM, Sat until 12 NN) to <b>${X.esc(msg.contact)}</b>.<br><small style="color:var(--muted)">Demo only: messages aren't delivered until the system is connected to the barangay's server.</small>`, ["What can I do online?", "Office hours and contact"]), 700);
    }
    if (text === "Message the barangay office") { mode = "msg-name"; return setTimeout(() => addBot("Sure! I'll pass your message to the barangay office. First, what's your full name?"), 500); }
    const key = QUICK[text] || (MATCH.find(([re]) => re.test(text)) || [, "unknown"])[1];
    botReply(key);
  }
  const msg = {};

  function openChat() {
    clearTimeout(tTimer); teaser && teaser.remove();
    root.classList.add("hd-open"); launch.setAttribute("aria-expanded", "true"); launch.setAttribute("aria-label", "Close the help desk chat");
    if (panel) { panel.hidden = false; panel.querySelector("textarea").focus(); return; }
    panel = document.createElement("section");
    panel.className = "hd-panel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", BOT);
    panel.innerHTML = `<header class="hd-head"><span style="position:relative">${X.seal("seal")}<span class="hd-on"></span></span><div><b>${BOT}</b><small>Online · replies instantly</small></div><div class="hd-hbtn"><button type="button" data-restart aria-label="Start over" title="Start over">${X.icon("rotate-ccw")}</button><button type="button" data-close aria-label="Minimize chat" title="Minimize">${X.icon("minus")}</button><button type="button" data-hideall aria-label="Hide the help desk" title="Hide the help desk">${X.icon("x")}</button></div>
      <svg class="hd-waves" viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 16V8C60 0 120 14 200 8S330 2 400 6v10z" fill="#23864a"/><path d="M0 16v-4c80-6 160 6 240 2s120-4 160-2v4z" fill="#e9a23b"/></svg></header>
      <div class="hd-body" aria-live="polite"></div>
      <div class="hd-foot"><form class="hd-form"><label class="sr-only" for="hdIn">Type your question</label><textarea id="hdIn" rows="1" placeholder="Type your question…" maxlength="500"></textarea><button type="submit" aria-label="Send" disabled>${X.icon("send-horizontal")}</button></form><div class="hd-note">Automated help desk · for emergencies call 911</div></div>`;
    root.appendChild(panel);
    body = panel.querySelector(".hd-body");
    const ta = panel.querySelector("textarea"), send = panel.querySelector(".hd-form button");
    const greet = () => { body.innerHTML = `<div class="hd-day">Today</div>`; mode = "faq"; addBot("👋 Hello and welcome to the <b>Barangay Southern Davao</b> online services! How can we help you today?", A.menu.q); };
    greet();
    ta.addEventListener("input", () => { send.disabled = !ta.value.trim(); ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 110) + "px"; });
    ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); panel.querySelector(".hd-form").requestSubmit(); } });
    panel.querySelector(".hd-form").addEventListener("submit", (e) => { e.preventDefault(); const v = ta.value.trim(); if (!v) return; ta.value = ""; ta.style.height = "auto"; send.disabled = true; handle(v); });
    body.addEventListener("click", (e) => { const b = e.target.closest(".hd-quick button"); if (b) handle(b.textContent); });
    panel.querySelector("[data-close]").onclick = closeChat;
    panel.querySelector("[data-restart]").onclick = greet;
    panel.querySelector("[data-hideall]").onclick = () => { closeChat(); setHidden(true); X.toast("Help desk hidden", "Open it again anytime from the “Need help?” tab on the right edge."); root.querySelector(".hd-tab").focus(); };
    X.paint();
    if (innerWidth > 520) ta.focus();
  }
  function closeChat() { root.classList.remove("hd-open"); launch.setAttribute("aria-expanded", "false"); launch.setAttribute("aria-label", "Open the barangay help desk chat"); if (panel) panel.hidden = true; if (!root.classList.contains("hd-hidden")) launch.focus(); }
  launch.addEventListener("click", () => (root.classList.contains("hd-open") ? closeChat() : openChat()));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && root.classList.contains("hd-open")) closeChat(); });
})();
