/* Barangay Document Management — Module 12 */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const page = X.shell({ page: "documents", title: "Document requests", crumbs: ["Services", "Document requests"], sub: "Online and walk-in requests: review, approval, preparation, pickup and in-person release.", actions: `<a class="btn" href="track-request.html">${X.icon("radar")}Tracking page</a><a class="btn" href="verify.html">${X.icon("scan-qr-code")}Verify a document</a><button class="btn primary" id="newBtn">${X.icon("file-plus")}New walk-in request</button>` });
  if (!page) return;
  const DOCS = D.documents;
  const STAGES = ["Submitted", "Under Review", "Needs Correction", "Approved", "Preparing Document", "Ready for Pickup", "Released", "Rejected", "Cancelled"];
  let stage = "";

  page.innerHTML = `
  <div id="pipeNote"></div>
  <div class="pipeline" id="pipe" role="group" aria-label="Filter by status"></div>
  <div class="grid g-main">
    <section class="panel" id="tbl"></section>
    <section class="panel" style="align-self:start">
      <div class="panel-h"><div><h2>Document types</h2><p>Fees and requirements</p></div></div>
      <div class="list">${D.DOC_TYPES.map((t) => `<div class="list-item"><span class="ico">${X.icon("file-text")}</span><span class="body"><b>${t.name}</b><br><small class="muted">${t.reqs.join(" · ")}</small></span><span class="when"><b style="color:var(--ink)">${t.fee ? "₱" + t.fee : "Free"}</b><br>${t.days} day${t.days > 1 ? "s" : ""}</span></div>`).join("")}</div>
    </section>
  </div>`;

  const pipe = document.getElementById("pipe");
  let scoped = DOCS, scopeF = {}; // pipeline counts follow the purok / type / channel filters
  const drawPipe = () => {
    const c = X.countBy(scoped, "status");
    document.getElementById("pipeNote").innerHTML = X.scopeNote(scopeF, { type: "Document", channel: "Channel" });
    pipe.innerHTML = `<button class="stage${stage === "" ? " on" : ""}" data-st=""><div class="n">${scoped.length}</div><div class="l">All requests</div></button>` + STAGES.map((s) => `<button class="stage${stage === s ? " on" : ""}" data-st="${s}"><div class="n" style="color:var(--${{ green: "green", gold: "gold-ink", red: "red", orange: "orange" }[X.toneOf(s)] || "ink"})">${c[s] || 0}</div><div class="l">${s}</div></button>`).join("");
  };
  pipe.addEventListener("click", (e) => { const b = e.target.closest("[data-st]"); if (!b) return; stage = b.dataset.st; tbl.state.f.status = stage; tbl.state.page = 1; drawPipe(); tbl.render(); });
  drawPipe();

  const tbl = X.table(document.getElementById("tbl"), {
    rows: DOCS, keys: ["id", "name", "type", "ref", "purpose"], ph: "Search request ID, resident or reference no.",
    onScope: (rows, f) => { scoped = rows; scopeF = f; drawPipe(); }, scopeIgnore: ["status"],
    filters: [...X.brgyFilter(), { k: "purok", l: "Purok", o: D.PUROKS }, { k: "type", l: "Document", o: D.DOC_TYPES.map((t) => t.name) }, { k: "channel", l: "Channel", o: ["Online", "Walk-in"] }],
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

  /* ---------- Status contract (Rev03 J-06) ----------
     Submitted → Under Review → Approved → Preparing Document → Ready for Pickup → Released.
     Needs Correction, Rejected and Cancelled always carry a reason and a date.
     Approved does NOT mean ready. Release needs Ready for Pickup + in-person ID check +
     payment (Paid) or an exemption, and can happen only once. */
  const flow = D.DOC_FLOW;
  const nowIso = () => { const n = new Date(); return `${U.iso(n)}T${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`; };
  const when = (s) => s ? `${X.fmtDate(s.slice(0, 10))}${s.length > 10 ? ", " + new Date(s).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" }) : ""}` : "";
  const log = (d, status, extra = {}) => { d.history = d.history || []; d.history.push({ status, at: nowIso(), by: X.meName(), ...extra }); d.status = status; d.staff = d.staff || X.meName(); };
  const payBadge = (p) => !p || p.status === "Not required" ? `<span class="badge b-green plain">No fee</span>` : X.badge(p.status === "Paid" ? "Paid" : p.status === "Exempt" ? "Exempt" : "Unpaid");
  const ask = (title, sub, bodyHtml, okLabel, danger) => new Promise((res) => {
    const m = X.modal({ title, sub, size: "sm", body: `<form novalidate class="set-form" id="askF">${bodyHtml}</form>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn ${danger ? "danger" : "primary"}" id="askOk">${okLabel}</button>` });
    let done = false;
    // [data-pay="Paid"] blocks show only when the payment select has that value; hidden inputs are disabled so they aren't required.
    const sync = () => { const sel = m.el.querySelector("[name=pay]"); m.el.querySelectorAll("[data-pay]").forEach((b) => { const on = sel && sel.value === b.dataset.pay; b.hidden = !on; b.querySelectorAll("input,select").forEach((i) => (i.disabled = !on)); }); };
    m.el.addEventListener("change", sync); sync();
    m.$("#askOk").onclick = () => { const f = m.$("#askF"); if (!X.validate(f)) return; done = true; const v = X.formData(f); m.close(); res(v); };
    m.el.addEventListener("click", (e) => { if (!done && (e.target === m.el || e.target.closest("[data-close]"))) res(null); });
  });
  const reasonForm = (label, list) => X.fields([{ n: "reason", l: label, t: "textarea", req: 1, ph: list || "", err: "A reason is required." }]);

  // Prototype only: keep status changes in this browser so the public tracking page shows them.
  const saveState = () => X.store.set("bims-doc-state", { changed: Object.fromEntries(DOCS.filter((x) => x._touched && !x._new).map((x) => [x.id, { resident: x.resident, name: x.name, purok: x.purok, status: x.status, history: x.history, reason: x.reason, payment: x.payment, pickup: x.pickup, released: x.released, releasedBy: x.releasedBy, releasedTo: x.releasedTo, issued: x.issued, ref: x.ref, qr: x.qr, staff: x.staff }])), added: DOCS.filter((x) => x._new) });
  // Online requests come from the public form (no accounts). Staff link them to the
  // resident record during review; the request never creates a resident.
  const linkBox = (d) => {
    const q = d.requester || {};
    const cand = D.residents.filter((x) => x.last.toLowerCase() === String(q.last || "").toLowerCase() && (x.first.toLowerCase() === String(q.first || "").toLowerCase() || x.dob === q.dob));
    return `<div class="link-box"><b>${X.icon("link-2")}Link to a resident record</b>${cand.length ? `<p class="small muted">Possible matches by name and birth date:</p><div class="list">${cand.slice(0, 4).map((x) => `<button type="button" class="list-item" data-link="${x.id}" style="width:100%;text-align:left"><span class="body"><b>${X.esc(U.fullName(x))}</b><br><small class="muted">${x.id} · born ${X.fmtDate(x.dob)} · ${X.esc(x.house + " " + x.street + ", " + x.purok)}</small></span>${X.badge(x.status)}</button>`).join("")}</div>` : `<p class="small muted">No record matches this name and birth date. Search below, or ask the requester to fill up the household form first.</p>`}
      <div class="grid-form">${X.fields([{ n: "linkSel", l: "Search all residents", t: "select", o: D.residents.map((x) => `${x.id} — ${U.fullName(x)}`), span: "all" }])}</div><button type="button" class="btn sm" data-link-sel style="align-self:flex-start">${X.icon("link-2")}Link selected record</button></div>`;
  };
  function view(d) {
    const r = U.byId[d.resident];
    const idx = flow.indexOf(d.status);
    const verifiedRes = r && r.status === "Verified";
    const boss = X.can("approve"); // Secretary or Barangay Admin decide; staff prepare and release.
    const waitNote = `<span class="small muted" style="align-self:center;margin-right:auto">${X.icon("lock")} Decided by the Secretary or Barangay Admin</span>`;
    const cancelBtn = boss ? `<button class="btn ghost" data-go="Cancelled">${X.icon("ban")}Cancel request</button>` : "";
    const actions = {
      Submitted: `${cancelBtn}<button class="btn primary" data-go="Under Review">${X.icon("search-check")}Start review</button>`,
      "Under Review": boss ? `<button class="btn danger" data-go="Rejected">Reject</button><button class="btn" data-go="Needs Correction">Needs correction</button><button class="btn" data-draft>${X.icon("file-down")}Draft preview</button><button class="btn primary" data-go="Approved">${X.icon("check")}Approve</button>` : `${waitNote}<button class="btn" data-draft>${X.icon("file-down")}Draft preview</button>`,
      "Needs Correction": `${cancelBtn}<button class="btn primary" data-go="Under Review">${X.icon("rotate-ccw")}Correction received — back to review</button>`,
      Approved: `${cancelBtn}<button class="btn primary" data-go="Preparing Document">${X.icon("printer")}Start preparing</button>`,
      "Preparing Document": `${cancelBtn}<button class="btn" data-pdf>${X.icon("file-down")}Print / PDF</button><button class="btn primary" data-go="Ready for Pickup">${X.icon("package-check")}Mark ready for pickup</button>`,
      "Ready for Pickup": `${cancelBtn}<button class="btn" data-pdf>${X.icon("file-down")}Print / PDF</button><button class="btn primary" data-go="Released">${X.icon("hand-coins")}Release to requester</button>`,
      Released: `${boss ? `<button class="btn danger" data-go="Cancelled">${X.icon("ban")}Revoke</button>` : ""}<button class="btn" data-pdf>${X.icon("file-down")}Download PDF</button><button class="btn primary" id="prev">${X.icon("eye")}View document</button>`,
      Cancelled: d.qr ? `<button class="btn" data-pdf>${X.icon("file-down")}PDF (cancelled)</button>` : "",
    }[d.status] || "";
    const p = d.payment || {};
    const hist = (d.history || []).slice().reverse();
    const nextHint = {
      Submitted: "Next: a staff member starts the review.",
      "Under Review": "Next: the Secretary or Barangay Admin approves, asks for a correction, or rejects.",
      "Needs Correction": "Waiting for the requester to correct their request.",
      Approved: "Approved, but not ready yet. Next: prepare and print the document.",
      "Preparing Document": "Next: mark it ready when the printed document is signed and in the pickup tray.",
      "Ready for Pickup": `Waiting for the requester to claim it in person${d.fee ? " and pay" : ""}.`,
    }[d.status];
    const m = X.modal({
      title: d.type, sub: `${d.id} · ${d.channel} request · ${X.fmtDate(d.date)}`, drawer: true,
      body: `<div style="display:flex;gap:8px;flex-wrap:wrap">${X.badge(d.status)}${payBadge(p)}${d.fee ? `<span class="badge b-grey plain">Sample fee ₱${d.fee}</span>` : ""}</div>
      ${nextHint ? `<div class="notice">${X.icon("info")}<span>${nextHint}</span></div>` : ""}
      ${d.reason && ["Needs Correction", "Rejected", "Cancelled"].includes(d.status) ? `<div class="notice red">${X.icon("message-square-warning")}<span><b>Reason:</b> ${X.esc(d.reason)}</span></div>` : ""}
      <div class="form-section"><h3>Requester</h3>${r ? X.person(U.fullName(r), `${r.id} · ${r.house} ${r.street}, ${X.shortPurok(r.purok)}`) : ""}
        ${d.requester ? `<div class="kv"><div><span class="k">Name given</span><span class="v">${X.esc(d.name)}</span></div><div><span class="k">Birth date · sex</span><span class="v">${X.fmtDate(d.requester.dob)} · ${X.esc(d.requester.sex)}</span></div><div><span class="k">Address given</span><span class="v">${X.esc(`${d.requester.house} ${d.requester.street}, ${d.requester.purok}`)}</span></div><div><span class="k">Mobile</span><span class="v">${X.esc(d.requester.mobile)}</span></div>${(d.attachments || []).length ? `<div><span class="k">Attached</span><span class="v">${d.attachments.map(X.esc).join(", ")}</span></div>` : ""}</div>` : ""}
        ${!r && X.can("edit") && !["Rejected", "Cancelled", "Released"].includes(d.status) ? linkBox(d) : ""}
        <div class="notice ${verifiedRes ? "green" : "red"}">${X.icon(verifiedRes ? "badge-check" : "triangle-alert")}<span>${verifiedRes ? `Linked to a verified resident record · resident since ${X.fmtDate(r.since)}` : "Not linked to a verified resident yet. Verify or link the resident record during review — a request never creates an official resident by itself."}</span></div></div>
      <div class="form-section"><h3>Request details</h3><div class="kv"><div><span class="k">Purpose</span><span class="v">${X.esc(d.purpose)}</span></div><div><span class="k">Processing staff</span><span class="v">${X.esc(d.staff || "Unassigned")}</span></div><div><span class="k">Reference no.</span><span class="v">${X.esc(d.ref || "Assigned on approval")}</span></div><div><span class="k">Tracking</span><span class="v">The requester tracks this with ${d.id} and their private code</span></div></div></div>
      ${d.pickup ? `<div class="form-section"><h3>Pickup</h3><div class="kv"><div><span class="k">Where</span><span class="v">${X.esc(d.pickup.location)}</span></div><div><span class="k">Hours</span><span class="v">${X.esc(d.pickup.hours)}</span></div><div><span class="k">Bring</span><span class="v">${X.esc(d.pickup.idRequired)}</span></div>${d.pickup.note ? `<div><span class="k">Note</span><span class="v">${X.esc(d.pickup.note)}</span></div>` : ""}</div></div>` : ""}
      ${d.fee ? `<div class="form-section"><h3>Payment (recorded at the window)</h3><div class="kv"><div><span class="k">Status</span><span class="v">${X.esc(p.status || "Unpaid")}</span></div>${p.status === "Paid" ? `<div><span class="k">Amount</span><span class="v">₱${p.amount}</span></div><div><span class="k">Receipt no.</span><span class="v">${X.esc(p.receipt)}</span></div><div><span class="k">Collected</span><span class="v">${when(p.at)} · ${X.esc(p.by)}</span></div>` : ""}${p.status === "Exempt" ? `<div><span class="k">Exemption</span><span class="v">${X.esc(p.reason)} · ${X.esc(p.by)}</span></div>` : ""}</div><p class="small muted" style="margin-top:6px">No online payment. Fees shown are sample values until the barangay approves its fee schedule.</p></div>` : ""}
      ${d.status === "Released" ? `<div class="form-section"><h3>Release</h3><div class="kv"><div><span class="k">Released</span><span class="v">${X.fmtDate(d.released)} · ${X.esc(d.releasedBy)}</span></div><div><span class="k">Released to</span><span class="v">${X.esc(d.releasedTo)}</span></div></div></div>` : ""}
      <div class="form-section"><h3>Requirements</h3>${(D.DOC_TYPES.find((t) => t.name === d.type)?.reqs || []).map((q) => `<label class="check"><input type="checkbox" ${idx >= 2 ? "checked" : ""}><span>${q}</span></label>`).join("")}</div>
      <div class="form-section"><h3>Progress</h3><div class="timeline">${flow.map((s, i) => { const h = (d.history || []).filter((x) => x.status === s).pop(); return `<div class="tl ${i < idx || d.status === "Released" ? "done" : i === idx ? "now" : ""}"><b>${s}</b><small>${h ? `${when(h.at)} · ${X.esc(h.by)}` : ""}</small></div>`; }).join("")}</div></div>
      <div class="form-section"><h3>Status history</h3><div class="hist">${hist.map((h) => `<div class="hist-row"><span class="hist-dot"></span><span><b>${X.esc(h.status)}</b> <small class="muted">${when(h.at)} · ${X.esc(h.by)}</small>${h.reason ? `<br><small>${X.esc(h.reason)}</small>` : ""}${h.note ? `<br><small>${X.esc(h.note)}</small>` : ""}</span></div>`).join("")}</div></div>`,
      foot: actions,
    });
    m.el.addEventListener("click", async (e) => {
      const lk = e.target.closest("[data-link], [data-link-sel]");
      if (lk) {
        const id = lk.dataset.link || (m.el.querySelector("[name=linkSel]").value || "").split(" — ")[0];
        const x = U.byId[id]; if (!x) { X.toast("Choose a resident first", "", "err"); return; }
        d.resident = x.id; d.name = U.fullName(x); d.purok = x.purok; d._touched = 1;
        (d.history = d.history || []).push({ status: d.status, at: nowIso(), by: X.meName(), note: `Linked to resident record ${x.id}` });
        saveState(); m.close(); tbl.render(); view(d);
        X.toast("Linked to resident record", `${x.id} · ${U.fullName(x)}`); return;
      }
      const pb = e.target.closest("[data-pdf]"); if (pb) { X.downloadDocPdf(d, U.byId[d.resident], pb); return; }
      const db = e.target.closest("[data-draft]"); if (db) { X.downloadDocPdf({ ...d, status: "Draft", ref: d.ref || "DRAFT" }, U.byId[d.resident], db); return; }
      const b = e.target.closest("[data-go]"); if (!b || b.disabled) return;
      const to = b.dataset.go;
      if (["Approved", "Rejected", "Cancelled"].includes(to) && !X.can("approve")) { X.toast("Your role can't do this", "Only the Secretary or Barangay Admin can approve, reject or cancel requests.", "err"); return; }
      // Guard against acting on a stale window (e.g. double clicks or a second open window).
      const allowed = { "Under Review": ["Submitted", "Needs Correction"], Approved: ["Under Review"], "Needs Correction": ["Under Review"], Rejected: ["Under Review"], "Preparing Document": ["Approved"], "Ready for Pickup": ["Preparing Document"], Released: ["Ready for Pickup"], Cancelled: ["Submitted", "Under Review", "Needs Correction", "Approved", "Preparing Document", "Ready for Pickup", "Released"] }[to];
      if (!allowed.includes(d.status)) { X.toast("This request already moved on", `It is now “${d.status}”. Nothing was changed.`, "warn"); m.close(); tbl.render(); return; }
      if (to === "Approved" && !verifiedRes) { X.toast("Can't approve yet", "Link the request to a verified resident record first.", "err"); return; }
      let extra = {};
      if (["Needs Correction", "Rejected", "Cancelled"].includes(to)) {
        const v = await ask({ "Needs Correction": "Ask for a correction", Rejected: "Reject this request", Cancelled: d.status === "Released" ? "Revoke this document" : "Cancel this request" }[to], "The requester sees this reason on the tracking page.", reasonForm("Reason", { "Needs Correction": "e.g. The uploaded ID is blurred — please upload a clearer photo.", Rejected: "e.g. Requester is not a resident of this barangay.", Cancelled: "e.g. Cancelled at the requester's request." }[to]), { "Needs Correction": "Send back", Rejected: "Reject", Cancelled: d.status === "Released" ? "Revoke" : "Cancel request" }[to], to !== "Needs Correction");
        if (!v) return;
        extra = { reason: v.reason.trim() }; d.reason = extra.reason;
      }
      if (to === "Ready for Pickup") {
        const v = await ask("Mark ready for pickup", "The requester sees these instructions on the tracking page.", X.fields([{ n: "loc", l: "Pickup location", req: 1, v: D.PICKUP.location }, { n: "hours", l: "Pickup hours", req: 1, v: D.PICKUP.hours }, { n: "idr", l: "ID the requester must bring", req: 1, v: "Any valid government-issued ID" }, { n: "note", l: "Other instructions", optional: 1, v: d.fee ? "Pay at the treasurer's window before release." : "" }]) + `<label class="check"><input type="checkbox" name="signed" required><span>The printed document is signed and in the pickup tray.</span></label>`, `${X.icon("package-check")}Mark ready`);
        if (!v) return;
        if (!v.signed) { X.toast("Confirm the document is ready", "Tick the box once the signed copy is in the pickup tray.", "err"); return; }
        d.pickup = { location: v.loc, hours: v.hours, idRequired: v.idr, note: v.note };
      }
      if (to === "Released") {
        const needPay = d.fee && !["Paid", "Exempt"].includes(p.status);
        const v = await ask("Release to requester", `${X.esc(d.name)} · ${d.id}`, `
          <div class="notice">${X.icon("id-card")}<span>Release only to the requester in person, after checking their ID against the resident record.</span></div>
          ${X.fields([{ n: "idType", l: "ID presented", t: "select", o: ["PhilSys National ID", "Driver's license", "Passport", "UMID / SSS", "Voter's ID", "Postal ID", "Senior Citizen ID", "PWD ID", "Barangay ID"], req: 1 }])}
          <label class="check"><input type="checkbox" name="idOk" required><span>The ID matches the requester's name and photo.</span></label>
          ${needPay ? `<div class="form-section" style="padding-top:6px"><h3>Payment · sample fee ₱${d.fee}</h3>${X.fields([{ n: "pay", l: "Payment", t: "select", o: ["Paid", "Exempt", "Unpaid"], req: 1 }])}<div data-pay="Paid">${X.fields([{ n: "receipt", l: "Official receipt no.", req: 1, ph: "e.g. OR-4821" }, { n: "amount", l: "Amount received (₱)", t: "number", req: 1, v: String(d.fee) }])}</div><div data-pay="Exempt">${X.fields([{ n: "exReason", l: "Exemption reason", req: 1, ph: "e.g. Indigent resident, per barangay policy" }])}</div></div>` : ""}`, `${X.icon("hand-coins")}Release document`);
        if (!v) return;
        if (!v.idOk) { X.toast("Check the ID first", "Confirm the ID matches before releasing.", "err"); return; }
        if (needPay) {
          if (v.pay === "Unpaid") { X.toast("Payment is required", "Record the payment or an approved exemption before release.", "err"); return; }
          d.payment = v.pay === "Paid" ? { status: "Paid", amount: +v.amount, receipt: v.receipt, at: nowIso(), by: X.meName() } : { status: "Exempt", reason: v.exReason, at: nowIso(), by: X.meName() };
        }
        d.released = U.iso(new Date()); d.issued = d.released; d.releasedBy = X.meName(); d.releasedTo = `Requester in person (${v.idType} checked)`;
        d.qr = d.qr || `v-${Math.random().toString(36).slice(2, 9)}`;
        extra = { note: `ID: ${v.idType}${d.payment.status === "Paid" ? ` · Paid ₱${d.payment.amount}, ${d.payment.receipt}` : d.payment.status === "Exempt" ? ` · Exempt: ${d.payment.reason}` : ""}` };
      }
      if (to === "Approved") d.ref = d.ref || `${D.CODE[d.barangay] || "SD"}-${d.type.split(" ").map((w) => w[0]).join("").slice(0, 3).toUpperCase()}-2026-${1300 + DOCS.indexOf(d)}`;
      if (to === "Cancelled" && d.status === "Released") extra.note = "Document revoked — its QR code now shows as cancelled.";
      log(d, to, extra);
      d._touched = 1; saveState();
      m.close(); drawPipe(); tbl.render();
      X.toast({ "Under Review": "Review started", Approved: "Approved — not ready yet", "Preparing Document": "Preparing the document", "Ready for Pickup": "Ready for pickup", Released: "Document released", Rejected: "Request rejected", "Needs Correction": "Sent back for correction", Cancelled: "Request cancelled" }[to], { Approved: "Next, prepare and print the document.", Released: "Counted in this month's released documents.", "Ready for Pickup": "The requester can see the pickup instructions when tracking." }[to] || `${d.id} is now “${to}”.`);
      if (to === "Released") preview(d);
    });
    m.$("#prev")?.addEventListener("click", () => { m.close(); preview(d); });
  }

  function preview(d) {
    const m = X.modal({ title: "Document preview", sub: `${d.ref} · ${d.status === "Released" ? "released" : d.status.toLowerCase()} · the QR code holds only a verification reference, never personal data`, size: "lg", body: X.certificate(d, U.byId[d.resident]), foot: `<button class="btn" data-close>Close</button><a class="btn hide-sm" href="verify.html#${d.ref}">${X.icon("scan-qr-code")}Verification page</a><button class="btn" id="pr">${X.icon("printer")}Print</button><button class="btn primary" id="pdfBtn">${X.icon("file-down")}Download PDF</button>` });
    m.$("#pdfBtn").onclick = (e) => X.downloadDocPdf(d, U.byId[d.resident], e.currentTarget);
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
      const nd = { id: `REQ-${U.pad(901 + DOCS.length)}`, resident: r.id, name: U.fullName(r), purok: r.purok, type: d.type, fee: D.DOC_TYPES.find((t) => t.name === d.type).fee, channel: "Walk-in", purpose: d.purpose, date: U.iso(new Date()), status: "Submitted", staff: "", issued: "", released: "", ref: "", qr: "", code: Math.random().toString(36).slice(2, 8).toUpperCase().replace(/[01OI]/g, "7"), payment: d.type && D.DOC_TYPES.find((t) => t.name === d.type).fee ? { status: "Unpaid", amount: D.DOC_TYPES.find((t) => t.name === d.type).fee } : { status: "Not required" }, history: [{ status: "Submitted", at: nowIso(), by: `${X.meName()} (walk-in)` }] };
      DOCS.unshift(nd); nd._new = 1; saveState(); m.close(); drawPipe(); tbl.render();
      X.modal({ title: "Request created", sub: nd.id, size: "sm", body: `<p>Give the requester these details so they can track their request online.</p><div class="kv" style="margin-top:12px"><div><span class="k">Reference</span><span class="v mono"><b>${nd.id}</b></span></div><div><span class="k">Private tracking code</span><span class="v mono"><b>${nd.code}</b></span></div></div><p class="small muted" style="margin-top:10px">The code is shown only once here. Anyone with both can see the request's status, so keep it private.</p>`, foot: `<button class="btn primary" data-close>Done</button>` });
    };
  }

  document.getElementById("newBtn").onclick = () => create();
  const h = location.hash.slice(1);
  if (h === "new") create();
  else if (h.startsWith("new-")) create(U.byId[h.slice(4)]);
  else if (DOCS.find((d) => d.id === h)) view(DOCS.find((d) => d.id === h));
  // Links like documents.html#REQ-0831 also work when this page is already open.
  addEventListener("hashchange", () => { const k = location.hash.slice(1); const d = DOCS.find((x) => x.id === k); if (d) { document.querySelectorAll(".overlay").forEach((o) => o.remove()); view(d); } });
})();
