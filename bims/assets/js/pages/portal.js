/* Resident Portal — Module 14 (residents see only their own records) */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  // Signed-in resident (sample): a verified household head with requests on file
  const me = D.residents.find((r) => r.barangay === "Southern Davao" && r.status === "Verified" && r.relation === "Head" && r.age > 25 && r.age < 60 && D.documents.some((d) => d.resident === r.id)) || D.residents[0];
  const hh = D.households.find((h) => h.id === me.household);
  const mine = D.documents.filter((d) => d.resident === me.id);
  if (mine.length < 3) mine.push(
    { id: "REQ-0940", resident: me.id, name: U.fullName(me), purok: me.purok, type: "Certificate of Residency", fee: 30, channel: "Online", purpose: "Bank requirement", date: U.daysAgo(1), status: "Under Review", staff: "Jessa Lumantas", issued: "", ref: "", qr: "" },
    { id: "REQ-0871", resident: me.id, name: U.fullName(me), purok: me.purok, type: "Barangay Clearance", fee: 50, channel: "Online", purpose: "Employment", date: U.daysAgo(34), status: "Issued", staff: "Ma. Teresa Abellana", issued: U.daysAgo(33), ref: "SD-BC-2026-1129", qr: "v-k3l9q2a" });
  const TABS = [["home", "Overview", "layout-grid"], ["requests", "My requests", "list-checks"], ["new", "Request a document", "file-plus"], ["profile", "My profile", "user-round"], ["household", "My household", "home"]];
  let tab = (location.hash.slice(1) && TABS.some((t) => t[0] === location.hash.slice(1))) ? location.hash.slice(1) : "home";

  document.body.innerHTML = `${X.pubTop(`<span class="hide-sm muted small" style="margin-right:6px">Signed in as <b style="color:var(--ink)">${X.esc(me.first)}</b></span><div class="rel"><button class="btn ghost icon icon-btn" id="bell" aria-label="Notifications">${X.icon("bell")}<span class="pip"></span></button></div><a class="btn" href="login.html?as=resident">${X.icon("log-out")}<span class="hide-sm">Sign out</span></a>`)}
  <style>
    .ptabs{position:sticky;top:65px;z-index:20;background:color-mix(in srgb,var(--bg) 90%,transparent);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
    .ptabs .tabs{max-width:1100px;margin:0 auto;border:0}
    .pwrap{max-width:1100px;margin:0 auto;padding:clamp(18px,3vw,32px) max(4vw,16px);display:flex;flex-direction:column;gap:20px}
    .welcome{background:#16307f;color:#fff;border-radius:var(--r-lg);padding:clamp(20px,3vw,32px);display:flex;flex-wrap:wrap;gap:20px;align-items:center;justify-content:space-between;position:relative;overflow:hidden}
    .welcome p{color:#d5ddff}
    .welcome svg.sunbg{position:absolute;right:-60px;top:-60px;width:260px;opacity:.16}
    .req-card{display:flex;flex-direction:column;gap:14px;padding:18px 20px;border-bottom:1px solid var(--line)}
    .req-card:last-child{border-bottom:0}
    .track{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
    .track span{height:6px;border-radius:999px;background:var(--grey-soft)}
    .track span.on{background:var(--blue)}
    .track span.ok{background:var(--green)}
    .track-l{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;font-size:12px;color:var(--muted)}
    .doc-pick{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px}
    .doc-pick label{position:relative}
    .doc-pick input{position:absolute;opacity:0}
    .doc-pick .opt-card{display:flex;flex-direction:column;gap:4px;padding:16px;border:1.5px solid var(--line-strong);border-radius:var(--r);cursor:pointer;background:var(--panel);height:100%}
    .doc-pick input:checked+.opt-card{border-color:var(--blue);background:var(--blue-soft);box-shadow:0 0 0 3px color-mix(in srgb,var(--blue) 18%,transparent)}
    .doc-pick input:focus-visible+.opt-card{outline:3px solid color-mix(in srgb,var(--blue) 55%,transparent)}
  </style>
  <div class="ptabs"><div class="tabs" role="tablist" id="pt">${TABS.map(([k, l, i]) => `<button role="tab" data-k="${k}">${X.icon(i)}${l}</button>`).join("")}</div></div>
  <main class="pwrap" id="pm"></main>${X.pubFoot()}<div class="toasts" id="toasts" aria-live="polite"></div>`;

  const flow = ["Submitted", "Under Review", "Approved", "Issued"];
  const reqCard = (d) => {
    const i = flow.indexOf(d.status), bad = ["Rejected", "Cancelled", "Needs Correction"].includes(d.status);
    return `<div class="req-card"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start"><div><b>${d.type}</b><br><small class="muted">${d.id} · requested ${X.fmtDate(d.date)} · ${X.esc(d.purpose)}</small></div>${X.badge(d.status)}</div>
      ${bad ? `<div class="notice ${d.status === "Needs Correction" ? "gold" : "red"}">${X.icon("info")}<span>${d.status === "Needs Correction" ? "Staff need more information. Please bring a valid ID when you visit, or update your request." : "This request was not approved. Visit the barangay hall for details."}</span></div>`
        : `<div><div class="track">${flow.map((s, k) => `<span class="${k < i || d.status === "Issued" ? "ok" : k === i ? "on" : ""}"></span>`).join("")}</div><div class="track-l" style="margin-top:6px">${flow.map((s) => `<span>${s === "Issued" ? "Ready" : s}</span>`).join("")}</div></div>`}
      ${d.status === "Approved" ? `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><button class="btn sm" data-pdf="${d.id}">${X.icon("file-down")}Download PDF soft copy</button><span class="small muted">Approved — the signed copy will be ready soon.</span></div>` : ""}
      ${d.status === "Issued" ? `<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn sm" data-view="${d.id}">${X.icon("file-text")}View document</button><button class="btn sm" data-pdf="${d.id}">${X.icon("file-down")}Download PDF</button><span class="small muted" style="align-self:center">Claim the signed copy at the barangay hall · fee ${d.fee ? "₱" + d.fee : "none"}</span></div>` : ""}</div>`;
  };

  const V = {
    home: () => `<section class="hero-card"><div class="waves">${X.waves("hero")}</div><div class="hero-copy"><h1>Hello, ${X.esc(me.first)}</h1><p>Your resident record is verified. You can request barangay documents online and track them here.</p><div class="hero-actions"><button class="btn gold" data-go="new">${X.icon("file-plus")}Request a document</button><button class="btn" data-go="requests">${X.icon("list-checks")}Track my requests</button></div></div></section>
      <div class="grid g-main">
        <section class="panel"><div class="panel-h"><div><h2>Recent requests</h2></div><button class="btn sm" data-go="requests">See all</button></div>${mine.slice(0, 2).map(reqCard).join("")}</section>
        <section class="panel" style="align-self:start"><div class="panel-h"><h2>Notifications</h2></div><div class="list">
          <div class="list-item"><span class="ico">${X.icon("search-check")}</span><span class="body">Your <b>${mine[0].type}</b> request is ${mine[0].status.toLowerCase()}.<br><small class="muted">Today</small></span></div>
          <div class="list-item"><span class="ico" style="background:var(--green-soft);color:var(--green)">${X.icon("badge-check")}</span><span class="body">Your residency was verified by the barangay.<br><small class="muted">${X.fmtDate(me.updated)}</small></span></div>
          <div class="list-item"><span class="ico" style="background:var(--gold-soft);color:var(--gold-ink)">${X.icon("megaphone")}</span><span class="body">Year-end household census is ongoing. Enumerators may visit your home until Dec 23.<br><small class="muted">Nov 23</small></span></div>
        </div></section>
      </div>`,
    requests: () => `<div class="page-head"><div><h1>My requests</h1><p class="sub">Track every document you've requested.</p></div><button class="btn primary" data-go="new">${X.icon("file-plus")}New request</button></div><section class="panel">${mine.map(reqCard).join("")}</section>`,
    new: () => `<div><h1>Request a document</h1><p class="muted" style="margin-top:6px">Requests are reviewed during office hours. You'll be notified when your document is ready to claim.</p></div>
      <form class="panel" id="nf" novalidate><div class="panel-b" style="display:flex;flex-direction:column;gap:20px">
        <div class="field"><span class="label">Which document do you need?</span><div class="doc-pick">${D.DOC_TYPES.map((t, i) => `<label><input type="radio" name="type" value="${t.name}" ${i ? "" : "checked"}><span class="opt-card"><b>${t.name}</b><small class="muted">${t.fee ? "₱" + t.fee : "Free"} · ready in ${t.days} day${t.days > 1 ? "s" : ""}</small></span></label>`).join("")}</div></div>
        <div class="grid-form">${X.fields([{ n: "purpose", l: "Purpose", t: "select", o: ["Employment", "Scholarship application", "Bank requirement", "Medical assistance", "Police clearance", "Business permit renewal", "School enrollment", "Travel", "Other"], req: 1 }, { n: "copies", l: "Number of copies", t: "number", v: "1" }, { n: "note", l: "Notes for staff", t: "textarea", optional: 1, span: "all" }])}</div>
        <div id="reqs"></div>
        <div class="notice">${X.icon("user-round-check")}<span>The document will be issued under your verified record: <b>${X.esc(U.fullName(me))}</b>, ${X.esc(me.house + " " + me.street + ", " + me.purok)}.</span></div>
      </div><div class="modal-f"><button type="button" class="btn" data-go="home">Cancel</button><button class="btn primary">${X.icon("send")}Submit request</button></div></form>`,
    profile: () => `<div class="page-head"><div><h1>My profile</h1><p class="sub">Verified records can't be edited directly. Send a correction request and staff will review it.</p></div><button class="btn primary" id="corr">${X.icon("pencil")}Request a correction</button></div>
      <section class="panel"><div class="panel-b" style="display:flex;flex-direction:column;gap:22px"><div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><span class="avatar lg">${X.initials(me.first + " " + me.last)}</span><div><h2>${X.esc(U.fullName(me))}</h2><small class="muted">${me.id}</small><div style="margin-top:6px">${X.badge(me.status)}</div></div></div>
      <div class="kv"><div><span class="k">Date of birth</span><span class="v">${X.fmtDate(me.dob)}</span></div><div><span class="k">Sex</span><span class="v">${me.sex}</span></div><div><span class="k">Civil status</span><span class="v">${me.civil}</span></div><div><span class="k">Mobile</span><span class="v">${me.contact || "—"}</span></div><div><span class="k">Email</span><span class="v">${me.email || "—"}</span></div><div><span class="k">Address</span><span class="v">${X.esc(me.house + " " + me.street)}</span></div><div><span class="k">Purok</span><span class="v">${X.esc(me.purok)}</span></div><div><span class="k">Resident since</span><span class="v">${X.fmtDate(me.since)}</span></div><div><span class="k">Education</span><span class="v">${me.education}</span></div><div><span class="k">Occupation</span><span class="v">${me.occupation}</span></div><div><span class="k">Voter status</span><span class="v">${X.badge(me.voter, true)}</span></div></div></div></section>`,
    household: () => `<div><h1>My household</h1><p class="muted" style="margin-top:6px">${hh.id} · ${X.esc(hh.house + " " + hh.street + ", " + hh.purok)}</p></div><section class="panel"><div class="list">${hh.members.map((id) => U.byId[id]).map((r) => `<div class="list-item" style="align-items:center">${X.person(U.fullName(r), `${r.relation} · ${r.age} years old`)}<span style="margin-left:auto">${X.badge(r.status)}</span></div>`).join("")}</div><div class="modal-f" style="justify-content:flex-start"><button class="btn" id="addM">${X.icon("user-plus")}Add a household member</button></div></section>`,
  };

  const pm = document.getElementById("pm");
  function show(k) {
    tab = k;
    document.querySelectorAll("#pt [data-k]").forEach((b) => { b.classList.toggle("on", b.dataset.k === k); b.setAttribute("aria-selected", b.dataset.k === k); });
    pm.innerHTML = V[k]();
    X.paint();
    if (location.hash.slice(1) !== k) history.replaceState(null, "", "#" + k);
    if (k === "new") {
      const f = document.getElementById("nf");
      const upd = () => { const t = D.DOC_TYPES.find((x) => x.name === X.formData(f).type); f.querySelector("#reqs").innerHTML = `<div class="form-section"><h3>Bring these when you claim it</h3>${t.reqs.map((r) => `<div style="display:flex;gap:10px;font-size:14.5px">${X.icon("check")}${r}</div>`).join("")}</div>`; X.paint(); };
      f.addEventListener("change", upd); upd();
      f.onsubmit = (e) => { e.preventDefault(); if (!X.validate(f)) return; const d = X.formData(f); mine.unshift({ id: `REQ-${950 + mine.length}`, resident: me.id, name: U.fullName(me), purok: me.purok, type: d.type, fee: D.DOC_TYPES.find((t) => t.name === d.type).fee, channel: "Online", purpose: d.purpose, date: U.iso(U.today), status: "Submitted", staff: "", issued: "", ref: "", qr: "" }); X.toast("Request submitted", `Tracking no. ${mine[0].id}. We'll notify you when it's ready.`); show("requests"); };
    }
    document.getElementById("corr")?.addEventListener("click", () => {
      const m = X.modal({ title: "Request a correction", sub: "Staff will check your supporting document before updating your record.", body: `<div class="grid-form">${X.fields([{ n: "field", l: "What needs correcting?", t: "select", o: ["Name spelling", "Date of birth", "Civil status", "Mobile number", "Email", "Address", "Occupation", "Other"], req: 1, span: "all" }, { n: "value", l: "Correct information", req: 1, span: "all" }, { n: "doc", l: "Supporting document", t: "file", optional: 1, span: "all", hint: "e.g. PSA birth certificate or marriage contract (PDF or photo)." }])}</div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">Send request</button>` });
      m.$("#ok").onclick = () => { if (!X.validate(m.el)) return; m.close(); X.toast("Correction request sent", "Your record stays unchanged until staff approve it."); };
    });
    document.getElementById("addM")?.addEventListener("click", () => { const m = X.modal({ title: "Add a household member", body: `<div class="grid-form">${X.fields([{ n: "fn", l: "First name", req: 1 }, { n: "ln", l: "Last name", req: 1 }, { n: "dob", l: "Date of birth", t: "date", req: 1 }, { n: "rel", l: "Relationship to you", t: "select", o: ["Spouse", "Child", "Parent", "Sibling", "Relative", "Other"], req: 1 }])}</div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">Submit for verification</button>` }); m.$("#ok").onclick = () => { if (!X.validate(m.el)) return; m.close(); X.toast("Member submitted", "Staff will verify and link them to your household."); }; });
  }
  document.getElementById("pt").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) show(b.dataset.k); });
  pm.addEventListener("click", (e) => {
    const g = e.target.closest("[data-go]"); if (g) { show(g.dataset.go); window.scrollTo({ top: 0 }); }
    const pdfb = e.target.closest("[data-pdf]"); if (pdfb) { X.downloadDocPdf(mine.find((x) => x.id === pdfb.dataset.pdf), me, pdfb); return; }
    const v = e.target.closest("[data-view]"); if (v) { const d = mine.find((x) => x.id === v.dataset.view); X.modal({ title: d.type, sub: `${d.ref} · digital copy for reference`, size: "lg", body: X.certificate(d, me), foot: `<a class="btn" href="verify.html#${d.ref}">${X.icon("scan-qr-code")}Verification page</a><button class="btn primary" data-pdf="${d.id}">${X.icon("file-down")}Download PDF</button>` }).el.addEventListener("click", (ev) => { const b = ev.target.closest("[data-pdf]"); if (b) X.downloadDocPdf(d, me, b); }); }
  });
  document.getElementById("bell").onclick = () => show("home");
  addEventListener("hashchange", () => { const k = location.hash.slice(1); if (V[k] && k !== tab) show(k); });
  show(tab);
})();
