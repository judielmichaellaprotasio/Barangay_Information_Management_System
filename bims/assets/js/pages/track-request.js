/* Track a document request — public page (Rev03 J-06A).
   Needs the request reference AND the private tracking code. Shows only the status,
   dates and the instructions the requester needs: no name, no profile, no files.
   A wrong reference or code always gives the same generic message.
   Prototype: real code generation, storage and rate limiting belong to the backend.
   Built on the team baseline document records (CHG-017B). */
(function () {
  const { ui: X, data: D, residentWorkflow: W, docFlow: F } = BIMS;
  // Requests made in this tab are kept in the workflow store; merge them in (read-only).
  try { W.applyRecords(); } catch { /* storage may be disabled */ }
  D.documents.forEach(F.ensure);
  const FLOW = D.DOC_FLOW;
  const LOCK_KEY = "bims-track-fails";
  const when = (s) => s ? `${X.fmtDate(s.slice(0, 10))}${s.length > 10 ? ", " + new Date(s).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" }) : ""}` : "";
  const samples = ["Ready for Pickup", "Needs Correction", "Released"].map((s) => D.documents.find((d) => d.status === s && d.history && d.history.length > 1)).filter(Boolean);

  document.body.innerHTML = `${X.pubTop(`<a class="btn" href="index.html" aria-label="Back to home page">${X.icon("house")}<span class="hide-sm">Home</span></a>`)}
  <main class="band" style="min-height:70dvh;padding-top:clamp(24px,4vw,48px)"><div class="wrap" style="max-width:760px;display:flex;flex-direction:column;gap:20px">
    <a class="btn ghost sm back-link" href="index.html">${X.icon("arrow-left")}Back</a>
    <div style="display:flex;flex-direction:column;gap:8px"><h1>Track a document request</h1><p class="muted" style="max-width:60ch">Enter the reference number and the private tracking code you received when you made the request. Online requests show them on your confirmation; walk-in requests get them from the barangay staff.</p></div>
    <form class="panel" id="tf" novalidate><div class="panel-b"><div class="grid-form">${X.fields([
      { n: "ref", l: "Reference number", req: 1, ph: "e.g. REQ-0831", err: "Enter the reference number." },
      { n: "code", l: "Private tracking code", req: 1, ph: "6 letters and numbers", err: "Enter the 6-character code.", hint: "Keep this code private. Anyone with both can see the status." },
    ])}</div></div>
    <div class="modal-f" style="justify-content:space-between;flex-wrap:wrap"><span class="small muted" id="lockMsg"></span><button class="btn primary" id="go">${X.icon("search")}Track request</button></div></form>
    ${samples.length ? `<div class="small muted">Sample records for testing (fictional): ${samples.map((d) => `<button type="button" class="btn ghost sm" data-s="${d.id}|${d.code}">${d.id} · ${d.code}</button>`).join(" ")}</div>` : ""}
    <div id="out" aria-live="polite"></div>
    <p class="small muted">This page never shows your name, address, ID or the document itself. Documents are released only in person at the barangay hall.</p>
  </div></main>${X.pubFoot()}`;
  X.paint();
  const f = document.getElementById("tf"), out = document.getElementById("out");
  const refI = f.querySelector("[name=ref]"), codeI = f.querySelector("[name=code]");
  codeI.setAttribute("autocomplete", "off"); codeI.setAttribute("maxlength", "6"); codeI.style.textTransform = "uppercase"; refI.style.textTransform = "uppercase";

  // Simulated limit: 5 wrong tries, then wait 60 seconds (the server must enforce this for real).
  const lockState = () => { try { return JSON.parse(sessionStorage.getItem(LOCK_KEY)) || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } };
  const setLock = (s) => { try { sessionStorage.setItem(LOCK_KEY, JSON.stringify(s)); } catch {} };
  const lockTick = () => {
    const s = lockState(), left = Math.ceil((s.until - Date.now()) / 1000), btn = document.getElementById("go");
    if (left > 0) { btn.disabled = true; document.getElementById("lockMsg").textContent = `Too many tries. Try again in ${left} s.`; setTimeout(lockTick, 1000); }
    else { btn.disabled = false; document.getElementById("lockMsg").textContent = ""; }
  };
  lockTick();

  const guide = (d) => {
    const fee = d.fee ? (d.payment?.status === "Paid" ? `Paid (PHP ${d.payment.amount})` : d.payment?.status === "Exempt" ? "Exempted" : `PHP ${d.fee}, paid at the barangay hall when you claim it (sample amount)`) : "No fee";
    return {
      Submitted: ["inbox", "", "We received your request. Barangay staff will start reviewing it soon."],
      "Under Review": ["search-check", "", "Staff are checking your request and requirements."],
      "Needs Correction": ["message-square-warning", "red", `Your request needs a correction: <b>${X.esc(d.reason || "See the barangay for details.")}</b> Visit the barangay hall with a valid ID to correct it, or submit a new request with the right details. After you correct it, it goes back to review.`],
      Approved: ["badge-check", "", "Your request was approved, but the document isn't ready yet. Staff will prepare and print it next. Please wait for “Ready for pickup” before going to the barangay hall."],
      "Preparing Document": ["printer", "", "Your document is being prepared and signed. It is not ready for pickup yet."],
      "Ready for Pickup": ["package-check", "green", `Your document is ready. Claim it in person.<div class="kv" style="margin-top:10px"><div><span class="k">Where</span><span class="v">${X.esc(d.pickup?.location || D.PICKUP.location)}</span></div><div><span class="k">When</span><span class="v">${d.pickup?.date ? "From " + X.esc(X.fmtDate(d.pickup.date)) + ", " : ""}${X.esc(d.pickup?.hours || D.PICKUP.hours)}</span></div><div><span class="k">Bring</span><span class="v">${X.esc(d.pickup?.idRequired || "A valid government-issued ID")} and this reference number</span></div><div><span class="k">Fee</span><span class="v">${fee}</span></div>${d.pickup?.note ? `<div><span class="k">Note</span><span class="v">${X.esc(d.pickup.note)}</span></div>` : ""}</div><p class="small" style="margin-top:8px">Only the requester, or a representative with an authorization letter, can claim it after showing a valid ID.</p>`],
      Released: ["circle-check-big", "green", `Your document was released on ${X.fmtDate(d.released)}. To check that a printed document is genuine, use <a href="verify.html">Verify a document</a>.`],
      Rejected: ["circle-x", "red", `Your request was not approved: <b>${X.esc(d.reason || "")}</b> You may visit the barangay hall if you have questions.`],
      Cancelled: ["ban", "red", `This request was cancelled: <b>${X.esc(d.reason || "")}</b>`],
    }[d.status];
  };

  function show(d) {
    const g = guide(d);
    const main = FLOW.indexOf(d.status);
    const offTrack = main < 0; // Needs Correction, Rejected, Cancelled
    const lastOnTrack = offTrack ? Math.max(...(d.history || []).map((h) => FLOW.indexOf(h.status))) : main;
    const stamp = (s) => (d.history || []).filter((h) => h.status === s).pop();
    out.innerHTML = `<div class="panel track-res"><div class="panel-b" style="display:flex;flex-direction:column;gap:18px">
      <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start"><div><span class="muted small">${d.id}${d.ref ? " · " + d.ref : ""}</span><h2 style="margin-top:2px">${X.esc(d.type)}</h2><span class="small muted">Requested ${X.fmtDate(d.date)} · ${d.channel === "Online" ? "online" : "walk-in"}</span></div>${X.badge(d.status)}</div>
      <div class="notice ${g[1]}">${X.icon(g[0])}<span>${g[2]}</span></div>
      <ol class="trk">${FLOW.map((s, i) => { const h = stamp(s); const cls = i < lastOnTrack || (i === lastOnTrack && (d.status === "Released" || offTrack)) ? "done" : i === main ? "now" : ""; return `<li class="${cls}"><span class="dot">${cls === "done" ? X.icon("check") : i + 1}</span><span><b>${s}</b><small>${h ? when(h.at) : cls === "now" ? "Current step" : ""}</small></span></li>`; }).join("")}
        ${offTrack ? `<li class="off"><span class="dot">${X.icon(d.status === "Needs Correction" ? "pencil" : "x")}</span><span><b>${d.status}</b><small>${when(stamp(d.status)?.at)}</small></span></li>` : ""}</ol>
    </div></div>`;
    X.paint();
    out.querySelector(".track-res").scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  const notFound = () => { out.innerHTML = `<div class="panel"><div class="panel-b" style="display:flex;gap:14px;align-items:flex-start">${X.icon("search-x")}<div><h2>We couldn't find a matching request</h2><p class="muted" style="margin-top:6px">Check the reference number and the tracking code, then try again. If you lost your code, ask at the barangay hall with a valid ID.</p></div></div></div>`; X.paint(); };

  f.onsubmit = (e) => {
    e.preventDefault();
    if (lockState().until > Date.now()) return;
    if (!X.validate(f)) return;
    const ref = refI.value.trim().toUpperCase(), code = codeI.value.trim().toUpperCase();
    const d = D.documents.find((x) => x.id.toUpperCase() === ref && String(x.code).toUpperCase() === code);
    if (!d) {
      const s = lockState(); s.n++; if (s.n >= 5) { s.until = Date.now() + 60000; s.n = 0; } setLock(s); lockTick();
      notFound(); return;
    }
    setLock({ n: 0, until: 0 }); show(d);
  };
  document.querySelectorAll("[data-s]").forEach((b) => (b.onclick = () => { const [r, c] = b.dataset.s.split("|"); refI.value = r; codeI.value = c; f.requestSubmit(); }));
  if (location.hash.length > 1) refI.value = decodeURIComponent(location.hash.slice(1));
})();
