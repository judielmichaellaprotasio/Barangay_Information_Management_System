/* Request a document — public, no account (residents never sign in).
   The request arrives at Document requests as "Submitted". Staff link it to a
   verified resident record during review; the request never creates a resident.
   Prototype: kept in this browser only until the backend is connected. */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const PURPOSES = ["Employment", "Scholarship application", "Bank requirement", "Medical assistance", "Police clearance", "Business permit renewal", "School enrollment", "Travel", "Other"];
  const ICON = { "Barangay Clearance": "file-check-2", "Certificate of Residency": "house", "Certificate of Indigency": "hand-heart", "Barangay Business Clearance": "store", "Certificate of Good Moral Character": "award" };
  let idFile = null; // { name, thumb }

  document.body.innerHTML = `${X.pubTop(`<a class="btn" href="index.html" aria-label="Back to home page">${X.icon("house")}<span class="hide-sm">Home</span></a>`)}
  <main class="band" style="padding-top:clamp(24px,4vw,48px)"><div class="wrap" id="wrap" style="max-width:860px;display:flex;flex-direction:column;gap:20px">
    <a class="btn ghost sm back-link" href="index.html">${X.icon("arrow-left")}Back</a>
    <div><h1>Request a document</h1><p class="muted" style="margin-top:6px;max-width:64ch">No account needed. Fill this in, then track your request with the reference number and private code you'll get. Documents are claimed in person at the barangay hall with a valid ID.</p></div>
    <form class="panel" id="rq" novalidate autocomplete="off"><div class="panel-b" style="display:flex;flex-direction:column;gap:22px">
      <div class="form-section"><h3>${X.icon("file-text")}Document</h3>
        <div class="doc-pick" role="radiogroup" aria-label="Document">${D.DOC_TYPES.map((t, i) => `<label><input type="radio" name="type" value="${X.esc(t.name)}"${i === 0 ? " checked" : ""}><span class="opt-card"><span class="ico">${X.icon(ICON[t.name] || "file-text")}</span><b>${X.esc(t.name)}</b><small>${t.fee ? `₱${t.fee} sample fee` : "No fee"} · about ${t.days} working day${t.days > 1 ? "s" : ""}</small></span></label>`).join("")}</div>
        <div class="grid-form">${X.fields([{ n: "purpose", l: "Purpose", t: "select", o: PURPOSES, req: 1 }])}<div class="field" data-other hidden><label for="f_other">Other purpose</label><input class="input" id="f_other" name="other" required placeholder="e.g. Requirement for SSS loan"><span class="err">Type the purpose.</span></div></div>
        <div id="reqs"></div>
      </div>
      <div class="form-section"><h3>${X.icon("user-round")}Your details</h3><p class="muted small" style="margin:-4px 0 4px">As written on your valid ID. Staff check these against the barangay's records.</p>
        <div class="grid-form">${X.fields([
          { n: "first", l: "First name", req: 1 }, { n: "middle", l: "Middle name", hint: "Leave blank only if none." }, { n: "last", l: "Last name", req: 1 },
          { n: "suffix", l: "Suffix", t: "select", o: ["None", "Jr.", "Sr.", "II", "III", "IV"], req: 1, v: "None" }, { n: "dob", l: "Date of birth", t: "date", req: 1 }, { n: "sex", l: "Sex", t: "select", o: ["Male", "Female"], req: 1 },
          { n: "purok", l: "Purok", t: "select", o: D.PUROKS, req: 1 }, { n: "house", l: "House no.", req: 1 }, { n: "street", l: "Street", t: "select", o: D.STREETS, req: 1 },
          { n: "mobile", l: "Mobile number", t: "tel", req: 1, ph: "09XXXXXXXXX", hint: "We'll text you when it's ready." }, { n: "email", l: "Email", t: "email", optional: 1, span: 2 },
        ])}</div>
      </div>
      <div class="form-section"><h3>${X.icon("id-card")}Valid ID</h3>
        <div class="field" id="idField"><span class="label">Photo of your valid ID<span class="req" aria-hidden="true">*</span></span><span class="hint" style="margin:0 0 4px">National ID, driver's license, passport, UMID, voter's ID, postal ID or senior citizen ID. Bring the same ID when you claim the document.</span>
          <div class="upl-box"><div class="upl-list" id="idBox"></div></div><span class="err">Attach a photo of your valid ID.</span></div>
      </div>
      <label class="check"><input type="checkbox" id="consent"><span>I certify that these details are true. I agree to their use by Barangay Southern Davao to process this request, under the Data Privacy Act of 2012.</span></label>
    </div>
    <div class="modal-f" style="justify-content:space-between;flex-wrap:wrap"><span class="small muted">Requests are reviewed during office hours.</span><button class="btn primary" id="send">${X.icon("send")}Submit request</button></div></form>
  </div></main>${X.pubFoot()}`;
  X.paint();

  const f = document.getElementById("rq");
  const protection = X.protectPublicDraft();
  f.addEventListener("input", protection.mark);
  f.addEventListener("change", protection.mark);
  const drawReqs = () => {
    const t = D.DOC_TYPES.find((x) => x.name === f.querySelector("[name=type]:checked").value);
    document.getElementById("reqs").innerHTML = `<div class="notice">${X.icon("list-checks")}<span><b>Bring when you claim it:</b> ${t.reqs.map(X.esc).join(" · ")}${t.fee ? ` · ₱${t.fee} fee (sample amount, paid at the hall)` : ""}</span></div>`;
    X.paint();
  };
  const otherBox = f.querySelector("[data-other]");
  const syncOther = () => { const on = f.querySelector("[name=purpose]").value === "Other"; otherBox.hidden = !on; otherBox.querySelector("input").disabled = !on; };
  f.addEventListener("change", (e) => { if (e.target.name === "type") drawReqs(); if (e.target.name === "purpose") syncOther(); });
  drawReqs(); syncOther();

  const drawId = () => {
    document.getElementById("idBox").innerHTML = idFile
      ? `<figure class="upl-item">${idFile.thumb ? `<img src="${idFile.thumb}" alt="">` : `<span class="upl-doc">${X.icon("file-text")}</span>`}<figcaption title="${X.esc(idFile.name)}">${X.esc(idFile.name)}</figcaption><button type="button" class="upl-x" id="idRm" aria-label="Remove ${X.esc(idFile.name)}">${X.icon("x")}</button></figure>`
      : `<label class="upl-add"><input type="file" id="idIn" accept="image/*,application/pdf" capture="environment">${X.icon("upload")}<span><b>Upload or take a photo</b><small>JPG, PNG or PDF, max 10 MB</small></span></label>`;
    X.paint();
    document.getElementById("idRm")?.addEventListener("click", () => { idFile = null; drawId(); });
    document.getElementById("idIn")?.addEventListener("change", (e) => {
      const file = e.target.files[0]; if (!file) return;
      if (file.size > 10 * 1024 * 1024) { X.toast("That file is too large", "Choose one under 10 MB.", "err"); return; }
      if (!/^image\/|application\/pdf/.test(file.type)) { X.toast("Use JPG, PNG or PDF", "", "err"); return; }
      if (!file.type.startsWith("image/")) { idFile = { name: file.name, thumb: "" }; document.getElementById("idField").classList.remove("invalid"); drawId(); return; }
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { const k = Math.min(1, 600 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = img.width * k; c.height = img.height * k; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); idFile = { name: file.name, thumb: c.toDataURL("image/jpeg", 0.8) }; document.getElementById("idField").classList.remove("invalid"); drawId(); };
      img.src = url;
    });
  };
  drawId();

  f.onsubmit = (e) => {
    e.preventDefault();
    const ok = X.validate(f);
    document.getElementById("idField").classList.toggle("invalid", !idFile);
    if (!ok || !idFile) { X.toast("Some details are missing", "Check the fields marked in red.", "err"); (f.querySelector(".invalid input, .invalid select") || document.getElementById("idField")).scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    if (!document.getElementById("consent").checked) { X.toast("Please confirm the declaration", "Tick the box to submit.", "err"); return; }
    const v = X.formData(f), t = D.DOC_TYPES.find((x) => x.name === v.type);
    const now = new Date(), at = `${U.iso(now)}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const st = X.store.get("bims-doc-state", null) || { changed: {}, added: [] };
    const taken = new Set([...D.documents.map((d) => d.id), ...(st.added || []).map((d) => d.id)]);
    let n = 1001; while (taken.has(`REQ-${n}`)) n++;
    const code = Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
    const name = [v.first, v.middle ? v.middle[0] + "." : "", v.last, v.suffix === "None" ? "" : v.suffix].filter(Boolean).join(" ");
    const doc = {
      id: `REQ-${n}`, barangay: "Southern Davao", resident: "", name, purok: v.purok, type: t.name, fee: t.fee, channel: "Online", purpose: v.purpose === "Other" ? v.other : v.purpose,
      date: U.iso(now), status: "Submitted", staff: "", ref: "", qr: "", issued: "", released: "", code,
      payment: t.fee ? { status: "Unpaid", amount: t.fee } : { status: "Not required" },
      history: [{ status: "Submitted", at, by: "Requester (online form)" }],
      requester: { first: v.first, middle: v.middle, last: v.last, suffix: v.suffix === "None" ? "" : v.suffix, dob: v.dob, sex: v.sex, purok: v.purok, house: v.house, street: v.street, mobile: v.mobile, email: v.email },
      attachments: [`Valid ID: ${idFile.name}`],
    };
    st.added = [doc, ...(st.added || [])];
    X.store.set("bims-doc-state", st);
    protection.clear();
    document.getElementById("wrap").innerHTML = `<div class="panel"><div class="panel-b" style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:16px;padding:clamp(28px,6vw,56px)"><span class="stamp gold" style="font-size:20px">RECEIVED</span><h1>Request submitted</h1>
      <p class="muted" style="max-width:56ch">Save these details. You need both to track your request.</p>
      <div class="acct-card"><div class="kv"><div><span class="k">Reference number</span><span class="v mono"><b>${doc.id}</b></span></div><div><span class="k">Private tracking code</span><span class="v mono"><b>${code}</b></span></div><div><span class="k">Document</span><span class="v">${X.esc(t.name)}</span></div></div><small>Keep the code private. Anyone with both can see the status of this request.</small></div>
      <div class="public-confirmation-actions" data-confirmation-actions><a class="btn primary" href="track-request.html#${doc.id}">${X.icon("radar")}Track this request</a><button class="btn" id="prt">${X.icon("printer")}Print these details</button><a class="btn ghost" href="index.html">${X.icon("house")}Back to home</a></div>
      <p class="small muted">Wait for “Ready for pickup” before going to the barangay hall. Bring the same valid ID${t.fee ? " and the fee" : ""}.</p></div></div>`;
    X.paint(); window.scrollTo({ top: 0 });
    document.getElementById("prt").onclick = () => window.print();
  };
})();
