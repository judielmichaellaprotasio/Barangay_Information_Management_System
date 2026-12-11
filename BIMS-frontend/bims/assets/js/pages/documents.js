/* Barangay Document Management — Module 12 */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const page = X.shell({ page: "documents", title: "Document requests", crumbs: ["Services", "Document requests"], sub: "Online and walk-in requests, from review to a signed document with a QR verification code.", actions: `<a class="btn" href="verify.html">${X.icon("scan-qr-code")}Verify a document</a><button class="btn primary" id="newBtn">${X.icon("file-plus")}New walk-in request</button>` });
  if (!page) return;
  const DOCS = D.documents;
  const STAGES = ["Submitted", "Under Review", "Needs Correction", "Approved", "Issued", "Rejected", "Cancelled"];
  let stage = "";

  page.innerHTML = `
  <div class="pipeline" id="pipe" role="group" aria-label="Filter by status"></div>
  <div class="grid g-main">
    <section class="panel" id="tbl"></section>
    <section class="panel" style="align-self:start">
      <div class="panel-h"><div><h2>Document types</h2><p>Fees and requirements</p></div></div>
      <div class="list">${D.DOC_TYPES.map((t) => `<div class="list-item"><span class="ico">${X.icon("file-text")}</span><span class="body"><b>${t.name}</b><br><small class="muted">${t.reqs.join(" · ")}</small></span><span class="when"><b style="color:var(--ink)">${t.fee ? "₱" + t.fee : "Free"}</b><br>${t.days} day${t.days > 1 ? "s" : ""}</span></div>`).join("")}</div>
    </section>
  </div>`;

  const pipe = document.getElementById("pipe");
  const drawPipe = () => {
    const c = X.countBy(DOCS, "status");
    pipe.innerHTML = `<button class="stage${stage === "" ? " on" : ""}" data-st=""><div class="n">${DOCS.length}</div><div class="l">All requests</div></button>` + STAGES.map((s) => `<button class="stage${stage === s ? " on" : ""}" data-st="${s}"><div class="n" style="color:var(--${{ green: "green", gold: "gold-ink", red: "red", orange: "orange" }[X.toneOf(s)] || "ink"})">${c[s] || 0}</div><div class="l">${s}</div></button>`).join("");
  };
  pipe.addEventListener("click", (e) => { const b = e.target.closest("[data-st]"); if (!b) return; stage = b.dataset.st; tbl.state.f.status = stage; tbl.state.page = 1; drawPipe(); tbl.render(); });
  drawPipe();

  const tbl = X.table(document.getElementById("tbl"), {
    rows: DOCS, keys: ["id", "name", "type", "ref", "purpose"], ph: "Search request ID, resident or reference no.",
    filters: [...X.brgyFilter(), { k: "type", l: "Document", o: D.DOC_TYPES.map((t) => t.name) }, { k: "channel", l: "Channel", o: ["Online", "Walk-in"] }],
    sort: "date", dir: -1,
    cols: [
      { k: "id", l: "Request", lead: true, r: (d) => `<b>${X.esc(d.type)}</b><br><small class="muted">${d.id}${d.ref ? " · " + d.ref : ""}</small>` },
      ...X.brgyCol(),
      { k: "name", l: "Resident", r: (d) => `${X.esc(d.name)}<br><small class="muted">${X.esc(d.purpose)}</small>` },
      { k: "channel", l: "Channel", hide: 1, r: (d) => X.badge(d.channel, true) },
      { k: "date", l: "Requested", r: (d) => `<span class="mono">${X.fmtDate(d.date)}</span>` },
      { k: "status", l: "Status", r: (d) => X.badge(d.status) },
    ],
    onRow: view,
  });

  const flow = ["Submitted", "Under Review", "Approved", "Issued"];
  function view(d) {
    const r = U.byId[d.resident];
    const idx = flow.indexOf(d.status);
    const verifiedRes = r.status === "Verified";
    const actions = {
      Submitted: `<button class="btn primary" data-go="Under Review">${X.icon("search-check")}Start review</button>`,
      "Under Review": `<button class="btn danger" data-go="Rejected">Reject</button><button class="btn" data-go="Needs Correction">Needs correction</button><button class="btn primary" data-go="Approved">${X.icon("check")}Approve</button>`,
      "Needs Correction": `<button class="btn primary" data-go="Under Review">Resume review</button>`,
      Approved: `<button class="btn primary" data-go="Issued">${X.icon("stamp")}Sign & issue</button>`,
      Issued: `<button class="btn danger" data-go="Cancelled">${X.icon("ban")}Cancel / revoke</button><button class="btn primary" id="prev">${X.icon("printer")}View document</button>`,
    }[d.status] || "";
    const m = X.modal({
      title: d.type, sub: `${d.id} · ${d.channel} request · ${X.fmtDate(d.date)}`, drawer: true,
      body: `<div style="display:flex;gap:8px;flex-wrap:wrap">${X.badge(d.status)}${d.fee ? `<span class="badge b-grey plain">Fee ₱${d.fee}</span>` : '<span class="badge b-green plain">No fee</span>'}</div>
      <div class="form-section"><h3>Requester</h3>${X.person(U.fullName(r), `${r.id} · ${r.house} ${r.street}, ${X.shortPurok(r.purok)}`)}
        <div class="notice ${verifiedRes ? "green" : "red"}">${X.icon(verifiedRes ? "badge-check" : "triangle-alert")}<span>${verifiedRes ? `Residency verified · resident since ${X.fmtDate(r.since)}` : "Residency not yet verified — verify the resident record before approving."}</span></div></div>
      <div class="form-section"><h3>Request details</h3><div class="kv"><div><span class="k">Purpose</span><span class="v">${X.esc(d.purpose)}</span></div><div><span class="k">Processing staff</span><span class="v">${d.staff || "Unassigned"}</span></div><div><span class="k">Reference no.</span><span class="v">${d.ref || "Assigned on approval"}</span></div><div><span class="k">Issued</span><span class="v">${X.fmtDate(d.issued)}</span></div></div></div>
      <div class="form-section"><h3>Requirements</h3>${(D.DOC_TYPES.find((t) => t.name === d.type)?.reqs || []).map((q) => `<label class="check"><input type="checkbox" ${idx >= 1 || d.status === "Issued" ? "checked" : ""}><span>${q}</span></label>`).join("")}</div>
      <div class="form-section"><h3>Progress</h3><div class="timeline">${flow.map((s, i) => `<div class="tl ${i < idx || d.status === "Issued" ? "done" : i === idx ? "now" : ""}"><b>${s}</b><small>${i <= idx ? (i === 0 ? X.fmtDate(d.date) : X.esc(d.staff || "")) : "—"}</small></div>`).join("")}${["Rejected", "Cancelled", "Needs Correction"].includes(d.status) ? `<div class="tl now"><b style="color:var(--red)">${d.status}</b><small>${X.esc(d.staff)}</small></div>` : ""}</div></div>`,
      foot: actions,
    });
    m.el.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-go]"); if (!b) return;
      const to = b.dataset.go;
      if (to === "Approved" && !verifiedRes) { X.toast("Can't approve yet", "The resident's residency must be verified first.", "err"); return; }
      if (to === "Cancelled" && !(await X.confirmBox({ title: "Revoke this document?", text: "Its QR code will show as cancelled, so it can no longer be presented as valid.", ok: "Revoke document", danger: true }))) return;
      d.status = to; d.staff = d.staff || X.meName();
      if (to === "Approved") d.ref = `SD-${d.type.split(" ").map((w) => w[0]).join("").slice(0, 3).toUpperCase()}-2026-${1300 + DOCS.indexOf(d)}`;
      if (to === "Issued") { d.issued = U.iso(U.today); d.qr = `v-${Math.random().toString(36).slice(2, 9)}`; }
      m.close(); drawPipe(); tbl.render();
      X.toast({ "Under Review": "Review started", Approved: "Request approved", Issued: "Document issued", Rejected: "Request rejected", "Needs Correction": "Sent back for correction", Cancelled: "Document revoked" }[to], to === "Issued" ? `Reference ${d.ref} with QR verification was saved.` : "The resident is notified in the portal.", ["Rejected", "Cancelled"].includes(to) ? "warn" : "ok");
      if (to === "Issued") preview(d);
    });
    m.$("#prev")?.addEventListener("click", () => { m.close(); preview(d); });
  }

  function preview(d) {
    const m = X.modal({ title: "Document preview", sub: `${d.ref} · the QR code holds only a verification reference, never personal data`, size: "lg", body: X.certificate(d, U.byId[d.resident]), foot: `<button class="btn" data-close>Close</button><a class="btn" href="verify.html#${d.ref}">${X.icon("scan-qr-code")}Open verification page</a><button class="btn primary" id="pr">${X.icon("printer")}Print</button>` });
    m.$("#pr").onclick = () => { try { window.print(); } catch {} X.toast("Sent to printer", "Use your browser's print dialog if it didn't open."); };
  }

  function create(pre) {
    const m = X.modal({
      title: "New walk-in request", sub: "Search the resident first, then choose the document.", size: "lg",
      body: `<div class="grid-form">${X.fields([
        { n: "res", l: "Resident", t: "select", o: D.residents.filter((r) => r.age >= 15).map((r) => `${r.id} — ${U.fullName(r)}`), req: 1, span: "all", v: pre ? `${pre.id} — ${U.fullName(pre)}` : "" },
      ])}</div><div id="resCheck"></div>
      <div class="grid-form">${X.fields([
        { n: "type", l: "Document", t: "chips", o: D.DOC_TYPES.map((t) => t.name), span: "all", v: "Barangay Clearance" },
        { n: "purpose", l: "Purpose", t: "select", o: ["Employment", "Scholarship application", "Bank requirement", "Medical assistance", "Police clearance", "Business permit renewal", "School enrollment", "Travel", "Other"], req: 1 },
        { n: "or", l: "Official receipt no.", optional: 1 },
      ])}</div><div id="reqs" class="form-section"></div>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">${X.icon("check")}Create request</button>`,
    });
    const upd = () => {
      const d = X.formData(m.el);
      const r = U.byId[(d.res || "").split(" — ")[0]];
      m.$("#resCheck").innerHTML = r ? `<div class="notice ${r.status === "Verified" ? "green" : "red"}">${X.icon(r.status === "Verified" ? "badge-check" : "triangle-alert")}<span>${r.status === "Verified" ? `Verified resident of ${X.esc(r.purok)}` : `Record status: ${r.status}. Residency must be verified before approval.`}</span></div>` : "";
      const t = D.DOC_TYPES.find((x) => x.name === d.type);
      m.$("#reqs").innerHTML = t ? `<h3>Requirements checklist · ${t.fee ? "₱" + t.fee : "no fee"}</h3>${t.reqs.map((q) => `<label class="check"><input type="checkbox"><span>${q}</span></label>`).join("")}` : "";
      X.paint();
    };
    m.el.addEventListener("change", upd); upd();
    m.$("#ok").onclick = () => {
      if (!X.validate(m.el)) return;
      const d = X.formData(m.el), r = U.byId[d.res.split(" — ")[0]];
      const nd = { id: `REQ-${U.pad(901 + DOCS.length)}`, resident: r.id, name: U.fullName(r), purok: r.purok, type: d.type, fee: D.DOC_TYPES.find((t) => t.name === d.type).fee, channel: "Walk-in", purpose: d.purpose, date: U.iso(U.today), status: "Submitted", staff: "", issued: "", ref: "", qr: "" };
      DOCS.unshift(nd); m.close(); drawPipe(); tbl.render(); X.toast("Request created", `${nd.id} was added to the queue.`);
    };
  }

  document.getElementById("newBtn").onclick = () => create();
  const h = location.hash.slice(1);
  if (h.startsWith("new-")) create(U.byId[h.slice(4)]);
  else if (DOCS.find((d) => d.id === h)) view(DOCS.find((d) => d.id === h));
})();
