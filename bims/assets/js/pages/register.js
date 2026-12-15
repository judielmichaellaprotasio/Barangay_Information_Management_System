/* Household fill-up form (online registration) — Flow 1, Resident Portal.
   Rev03 team changes: landmark + house photos, annual income, a separate window
   for every family member, extended-family relationships, National ID for every
   member, 4Ps / IP / Senior / PWD reference numbers required (documents optional),
   supporting evidence at the end, required fields, and a PDF / printed copy after
   submitting. Everything stays in this browser tab until submitted (prototype). */
(function () {
  const { ui: X, data: D } = BIMS;
  const STEPS = ["Household & address", "Household head", "Family members", "Supporting documents", "Review & submit"];
  let step = 0;
  const saved = {};            // form values, kept only while the page is open
  const files = {};            // upload key -> [{ name, size, type, thumb }]
  const members = [];          // family members besides the head
  X.store.set("bims-reg-draft", {}); // clear drafts saved by older versions

  /* ---------- reference lists ---------- */
  const INCOME = ["Below ₱40,000", "₱40,000 – ₱99,999", "₱100,000 – ₱199,999", "₱200,000 – ₱399,999", "₱400,000 – ₱799,999", "₱800,000 and above", "No regular income"];
  const TENURE = ["Owned", "Owned (still paying amortization)", "Rented", "Living with relatives, rent-free", "Rent-free with owner's consent", "Informal settler", "Caretaker"];
  const CIVIL = ["Single", "Married", "Live-in", "Widowed", "Separated", "Annulled"];
  const EDU = ["No formal schooling", "Pre-school", "Elementary Level", "Elementary Graduate", "Junior High School Level", "Junior High School Graduate", "Senior High School Level", "Senior High School Graduate", "Vocational / Technical", "College Level", "College Graduate", "Postgraduate"];
  const REL_IMMEDIATE = ["Spouse", "Live-in partner", "Son", "Daughter", "Stepson", "Stepdaughter", "Adopted child", "Father", "Mother", "Brother", "Sister"];
  const REL_EXTENDED = ["Grandfather", "Grandmother", "Grandson", "Granddaughter", "Son-in-law", "Daughter-in-law", "Father-in-law", "Mother-in-law", "Brother-in-law", "Sister-in-law", "Uncle", "Aunt", "Nephew", "Niece", "Cousin", "Other relative"];
  const REL_OTHER = ["Boarder / lodger", "Household helper", "Other non-relative"];
  const PCN = "[0-9]{4}-?[0-9]{4}-?[0-9]{4}-?[0-9]{4}";
  const age = (dob) => { if (!dob) return null; const b = new Date(dob), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };
  const mask = (v) => v ? "XXXX-XXXX-XXXX-" + String(v).replace(/\D/g, "").slice(-4) : "—";
  const fullName = (m) => [m.first ?? m.m_first, m.middle ?? m.m_middle, m.last ?? m.m_last, m.suffix ?? m.m_suffix].filter((x) => x && x !== "None").join(" ");

  // Residents fill this in without an account (public page). Signed-in personnel get the
  // same form inside the staff layout, to encode a household at the hall or during the census.
  const sess = X.store.get("bims-user", null);
  const staffMode = !!(sess && sess.email);
  const intro = staffMode ? "Ask for everyone's National ID, a photo of the house, and a recent bill or ID that shows the address. Read each answer back to the resident before saving." : "Fill this in once for your whole household — no account needed. It takes about 15–20 minutes. Have everyone's National ID ready, a photo of your house, and a recent bill or ID that shows your address. Barangay staff will review it before your household is verified.";
  const formHtml = `<div class="hh-form" style="max-width:940px;display:flex;flex-direction:column;gap:20px">
    ${staffMode ? `<div class="notice">${X.icon("id-card")}<span>${intro}</span></div>` : `<a class="btn ghost sm back-link" href="index.html">${X.icon("arrow-left")}Back</a><div><h1>Household information form</h1><p class="muted" style="margin-top:6px;max-width:66ch">${intro}</p></div>`}
    <ol class="steps" id="steps"></ol>
    <form class="panel" id="rf" novalidate autocomplete="off"><div class="panel-b" id="body" style="display:flex;flex-direction:column;gap:20px"></div>
      <div class="modal-f" style="justify-content:space-between"><button type="button" class="btn" id="back">${X.icon("arrow-left")}Back</button><span style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" id="next">Continue${X.icon("arrow-right")}</button></span></div>
    </form>
  </div>`;
  if (staffMode) {
    const page = X.shell({ page: "households", title: "Household information form", crumbs: ["Records", "Households", "New household form"], sub: "Encode a household with the resident at the barangay hall or during the census." });
    if (!page) return;
    if (!X.can("edit")) { page.innerHTML = `<div class="panel"><div class="panel-b"><div class="notice red">${X.icon("lock")}<span>Your role can view records but can't register households.</span></div></div></div>`; X.paint(); return; }
    page.innerHTML = formHtml;
  } else {
    document.body.innerHTML = `${X.pubTop(`<a class="btn" href="index.html" aria-label="Back to home page">${X.icon("house")}<span class="hide-sm">Home</span></a>`)}<main class="band" style="padding-top:clamp(24px,4vw,48px)"><div class="wrap" style="max-width:940px">${formHtml}</div></main>${X.pubFoot()}`;
  }
  document.body.insertAdjacentHTML("beforeend", '<div id="printSheet" aria-hidden="true"></div>');

  const body = document.getElementById("body");
  const F = (list, src = saved) => `<div class="grid-form">${X.fields(list.map((f) => ({ ...f, v: f.v ?? src[f.n] })))}</div>`;

  /* ---------- Upload boxes ---------- */
  // opts: { l, req, min, max, accept, hint, cap } — "cap" opens the camera on phones.
  const upl = (key, o) => {
    const list = files[key] || [];
    const max = o.max || 1;
    return `<div class="upl field ${o.span ? "span-" + o.span : "span-all"}" data-upl="${key}" data-min="${o.req ? o.min || 1 : 0}">
      <span class="label">${X.esc(o.l)}${o.req ? '<span class="req" aria-hidden="true">*</span>' : '<span class="opt">optional</span>'}</span>
      ${o.hint ? `<span class="hint" style="margin:0 0 4px">${o.hint}</span>` : ""}
      <div class="upl-box">
        <div class="upl-list">${list.map((f, i) => `<figure class="upl-item">${f.thumb ? `<img src="${f.thumb}" alt="">` : `<span class="upl-doc">${X.icon("file-text")}</span>`}<figcaption title="${X.esc(f.name)}">${X.esc(f.name)}</figcaption><button type="button" class="upl-x" data-rm="${i}" aria-label="Remove ${X.esc(f.name)}">${X.icon("x")}</button></figure>`).join("")}
        ${list.length < max ? `<label class="upl-add"><input type="file" accept="${o.accept || "image/*,application/pdf"}"${max > 1 ? " multiple" : ""}${o.cap ? ' capture="environment"' : ""}>${X.icon(list.length ? "plus" : "upload")}<span><b>${list.length ? "Add more" : "Upload"}</b><small>${max > 1 ? `Up to ${max} files` : "1 file"} · JPG, PNG or PDF, max 10 MB each</small></span></label>` : ""}
        </div>
      </div>
      <span class="err">${o.req ? (o.min > 1 ? `Upload at least ${o.min} files.` : "Upload this document.") : ""}</span>
    </div>`;
  };
  const thumbOf = (file) => new Promise((res) => {
    if (!file.type.startsWith("image/")) return res("");
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const k = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.8)); };
    img.onerror = () => { URL.revokeObjectURL(url); res(""); };
    img.src = url;
  });
  // Wire every upload box inside root; redraw only that box after a change.
  const wireBox = (box, o) => {
    const key = box.dataset.upl;
    const redraw = () => { const tmp = document.createElement("div"); tmp.innerHTML = upl(key, o); const nb = tmp.firstElementChild; nb.dataset.off = box.dataset.off || ""; box.replaceWith(nb); X.paint(); wireBox(nb, o); };
    box.querySelector("input[type=file]")?.addEventListener("change", async (e) => {
      const list = files[key] = files[key] || [];
      for (const f of [...e.target.files]) {
        if (list.length >= (o.max || 1)) { X.toast("That's the limit for this item", `You can attach up to ${o.max || 1}.`, "warn"); break; }
        if (f.size > 10 * 1024 * 1024) { X.toast(`${f.name} is too large`, "Each file must be under 10 MB.", "err"); continue; }
        if (!/^image\/|application\/pdf/.test(f.type)) { X.toast(`${f.name} can't be attached`, "Use JPG, PNG or PDF.", "err"); continue; }
        list.push({ name: f.name, size: f.size, type: f.type, thumb: await thumbOf(f) });
      }
      redraw();
    });
    box.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { files[key].splice(+b.dataset.rm, 1); redraw(); }));
  };
  // Wire every upload box inside root that has a spec.
  const wireUploads = (root, specs) => root.querySelectorAll("[data-upl]").forEach((box) => { const o = specs[box.dataset.upl]; if (o) wireBox(box, o); });
  const checkUploads = (root) => {
    let ok = true, first = null;
    root.querySelectorAll("[data-upl]").forEach((box) => { const bad = (files[box.dataset.upl] || []).length < +box.dataset.min; box.classList.toggle("invalid", bad); if (bad) { ok = false; first = first || box; } });
    first?.scrollIntoView({ block: "center", behavior: "smooth" });
    return ok;
  };
  // Required yes/no chips (fields() chips have no "required"): mark the group invalid when nothing is picked.
  const checkChips = (root) => {
    let ok = true;
    root.querySelectorAll("[data-req-chips]").forEach((g) => { const bad = !g.querySelector("input:checked"); g.closest(".field").classList.toggle("invalid", bad); if (bad) ok = false; });
    return ok;
  };
  const reqChips = (root) => root.querySelectorAll(".field[role=group]").forEach((f) => { if (f.dataset.req) f.querySelector(".chips").setAttribute("data-req-chips", ""); });
  const chipsF = (n, l, o, src, hint) => `<div class="field span-all" role="group" data-req="1" aria-labelledby="f_${n}_l"><span class="label" id="f_${n}_l">${X.esc(l)}<span class="req" aria-hidden="true">*</span></span><div class="chips">${o.map((x) => `<label class="chip-opt"><input type="radio" name="${n}" value="${X.esc(x)}"${src[n] === x ? " checked" : ""}><span>${X.esc(x)}</span></label>`).join("")}</div>${hint ? `<span class="hint">${hint}</span>` : ""}<span class="err">Choose one.</span></div>`;

  /* ---------- National ID + sectors (used for the head and every member) ---------- */
  const idBlock = (p, src, minor) => `<div class="form-section"><h3>${X.icon("id-card")}National ID (PhilSys)</h3>
    ${minor ? `<label class="check"><input type="checkbox" name="${p}noId"${src[p + "noId"] ? " checked" : ""}><span>No National ID yet (child or not yet registered)</span></label>` : ""}
    <div class="grid-form"${minor ? ` data-when="${p}noId:off"` : ""}>${X.fields([{ n: p + "pcn", l: "PhilSys Card Number (PCN)", req: 1, ph: "1234-5678-9012-3456", v: src[p + "pcn"], err: "Enter the 16-digit number on the National ID." }])}</div>
    <div${minor ? ` data-when="${p}noId:off"` : ""}>${upl(p + "idFront", { l: "Photo of National ID — front", req: 1, cap: 1, hint: "Make sure the name and number are readable." })}${upl(p + "idBack", { l: "Photo of National ID — back", req: 1, cap: 1 })}</div>
    ${minor ? `<div data-when="${p}noId:on">${upl(p + "psa", { l: "PSA birth certificate", req: 1, cap: 1, hint: "Required when there's no National ID yet." })}</div>` : ""}
  </div>`;
  const idSpecs = (p) => ({ [p + "idFront"]: { l: "Photo of National ID — front", req: 1, cap: 1, hint: "Make sure the name and number are readable." }, [p + "idBack"]: { l: "Photo of National ID — back", req: 1, cap: 1 }, [p + "psa"]: { l: "PSA birth certificate", req: 1, cap: 1, hint: "Required when there's no National ID yet." } });
  const SECT = [
    { k: "ip", l: "Member of an Indigenous People (IP) group?", id: "IP / NCIP Certificate of Confirmation number", doc: "NCIP certificate or tribal ID", extra: { n: "ipGroup", l: "IP group", ph: "e.g. Ata-Manobo, Mandaya, Dibabawon" } },
    { k: "pwd", l: "Person with disability (PWD)?", id: "PWD ID number", doc: "PWD ID" },
  ];
  const sectBlock = (p, src) => {
    const a = age(src[p + "dob"]);
    const senior = a !== null && a >= 60;
    return `<div class="form-section"><h3>${X.icon("hand-heart")}Programs and sectors</h3><p class="muted small" style="margin:-4px 0 4px">If you answer Yes, the ID or reference number is required. Uploading the document is optional.</p>
      ${SECT.map((s) => `${chipsF(p + s.k, s.l, ["Yes", "No"], src)}<div class="grid-form" data-when="${p + s.k}:Yes">${X.fields([...(s.extra ? [{ ...s.extra, n: p + s.extra.n, req: 1, v: src[p + s.extra.n] }] : []), { n: p + s.k + "No", l: s.id, req: 1, v: src[p + s.k + "No"] }])}${upl(p + s.k + "Doc", { l: s.doc, hint: "Optional." })}</div>`).join("")}
      <div data-senior="${p}" ${senior ? "" : "hidden"}><div class="notice">${X.icon("user-round")}<span>Senior citizen (60 or older) — the OSCA / Senior Citizen ID number is required.</span></div><div class="grid-form" style="margin-top:12px">${X.fields([{ n: p + "oscaNo", l: "OSCA / Senior Citizen ID number", req: 1, v: src[p + "oscaNo"] }])}${upl(p + "oscaDoc", { l: "Senior Citizen ID", hint: "Optional." })}</div></div>
    </div>`;
  };
  const sectSpecs = (p) => Object.fromEntries([...SECT.map((s) => [p + s.k + "Doc", { l: s.doc, hint: "Optional." }]), [p + "oscaDoc", { l: "Senior Citizen ID", hint: "Optional." }]]);
  // Show/hide [data-when="name:value"] blocks, and disable their inputs so hidden fields aren't validated.
  const applyWhen = (root) => {
    const val = (n) => { const el = root.querySelector(`[name="${n}"]`); if (!el) return ""; if (el.type === "checkbox") return el.checked ? "on" : "off"; if (el.type === "radio") return root.querySelector(`[name="${n}"]:checked`)?.value || ""; return el.value; };
    root.querySelectorAll("[data-when]").forEach((b) => { const [n, v] = b.dataset.when.split(":"); const on = val(n) === v; b.hidden = !on; b.querySelectorAll("input,select,textarea").forEach((i) => { if (i.type !== "file") i.disabled = !on; }); b.querySelectorAll("[data-upl]").forEach((u) => (u.dataset.off = on ? "" : "1")); });
    root.querySelectorAll("[data-senior]").forEach((b) => { const p = b.dataset.senior; const a = age(root.querySelector(`[name="${p}dob"]`)?.value); const on = a !== null && a >= 60; b.hidden = !on; b.querySelectorAll("input,select").forEach((i) => { if (i.type !== "file") i.disabled = !on; }); b.querySelectorAll("[data-upl]").forEach((u) => (u.dataset.off = on ? "" : "1")); });
  };
  const liveWhen = (root) => { applyWhen(root); root.addEventListener("change", () => applyWhen(root)); root.addEventListener("input", (e) => { if (/dob$/.test(e.target.name || "")) applyWhen(root); }); };
  const pcnPattern = (root) => root.querySelectorAll('[name$="pcn"]').forEach((i) => { i.setAttribute("pattern", PCN); i.setAttribute("inputmode", "numeric"); });
  const checkVisibleUploads = (root) => { root.querySelectorAll("[data-upl][data-off='1']").forEach((u) => u.dataset.skip = "1"); const boxes = [...root.querySelectorAll("[data-upl]")].filter((u) => u.dataset.off !== "1"); let ok = true, first = null; boxes.forEach((box) => { const bad = (files[box.dataset.upl] || []).length < +box.dataset.min; box.classList.toggle("invalid", bad); if (bad) { ok = false; first = first || box; } }); first?.scrollIntoView({ block: "center", behavior: "smooth" }); return ok; };

  /* ---------- Person fields (head and members) ---------- */
  const personFields = (p, src, extra = []) => F([
    { n: p + "first", l: "First name", req: 1 }, { n: p + "middle", l: "Middle name", hint: "Leave blank only if none." }, { n: p + "last", l: "Last name", req: 1 },
    { n: p + "suffix", l: "Suffix", t: "select", o: ["None", "Jr.", "Sr.", "II", "III", "IV"], req: 1 },
    { n: p + "dob", l: "Date of birth", t: "date", req: 1 }, { n: p + "pob", l: "Place of birth", req: 1, ph: "City / municipality" },
    { n: p + "sex", l: "Sex", t: "select", o: ["Male", "Female"], req: 1, hint: "As recorded on the birth certificate." }, { n: p + "civil", l: "Civil status", t: "select", o: CIVIL, req: 1 },
    { n: p + "edu", l: "Highest educational attainment", t: "select", o: EDU, req: 1 }, { n: p + "occ", l: "Occupation", req: 1, ph: "e.g. Farmer, Student, None" },
    { n: p + "religion", l: "Religion", t: "select", o: ["Roman Catholic", "Christian (other)", "Iglesia ni Cristo", "Islam", "Seventh-day Adventist", "Indigenous belief", "None", "Prefer not to say"], req: 1, hint: "Choose “Prefer not to say” if you'd rather not answer." },
    { n: p + "philhealth", l: "PhilHealth number", req: 1, ph: "12-345678901-2", hint: "Type “None” if not a member, or “Dependent” if covered by a family member." },
    { n: p + "health", l: "Health status", t: "select", o: ["Healthy", "With maintenance medicine", "Hypertensive", "Diabetic", "Asthmatic", "Pregnant", "Bedridden", "Prefer not to say"], req: 1 },
    ...extra,
  ].map((f) => ({ ...f, v: src[f.n] ?? f.v })), src);

  /* ---------- Step views ---------- */
  const houseSpec = { l: "Photos of your house", req: 1, max: 4, cap: 1, accept: "image/*", hint: "1–4 photos. Include the front of the house, with the house number or a landmark visible if possible." };
  const proofSpec = { l: "Proof of residence", req: 1, max: 3, cap: 1, hint: "At least one: electricity or water bill, lease contract, or an ID that shows this address." };
  const otherSpec = { l: "Other supporting documents", max: 5, cap: 1, hint: "Anything else that supports your household information." };
  const views = [
    () => `<h2>Household & address</h2>
      ${F([{ n: "purok", l: "Purok", t: "select", o: D.PUROKS, req: 1 }, { n: "house", l: "House no.", req: 1, ph: "e.g. 124" }, { n: "street", l: "Street", t: "select", o: D.STREETS, req: 1 },
        { n: "landmark", l: "Nearest landmark", req: 1, span: "all", ph: "e.g. Beside the blue chapel, across Aling Nena's store", hint: "Helps staff find your house during the census visit." },
        { n: "since", l: "Living at this address since", t: "date", req: 1 }])}
      <div class="grid-form">${chipsF("hasHhNo", "Do you already have a household number?", ["Yes", "No"], saved, "It's printed on your census sticker or previous barangay forms, e.g. PRK3A-004.")}
        <div class="span-all grid-form" data-when="hasHhNo:Yes">${X.fields([{ n: "hhNo", l: "Household no.", req: 1, ph: "e.g. PRK3A-004", v: saved.hhNo }])}</div>
        <div class="span-all" data-when="hasHhNo:No"><div class="notice">${X.icon("hash")}<span id="hhNext">A household number will be assigned when staff verify your form.</span></div></div></div>
      ${F([{ n: "tenure", l: "Housing", t: "select", o: TENURE, req: 1 }, { n: "families", l: "Number of families living in this house", t: "number", req: 1, ph: "1", hint: "Count each couple or parent with their children as one family." }])}
      <div class="grid-form" data-when="tenure:Rented">${X.fields([{ n: "landlord", l: "Landlord or owner's name", req: 1, span: "all", hint: "Type “Unknown” if you don't know.", v: saved.landlord }])}</div>
      ${F([{ n: "income", l: "Total household annual income", t: "select", o: INCOME, req: 1, span: "all", hint: "Combined yearly income of everyone in the household, before deductions. Used only for program eligibility." }])}
      <div class="form-section"><h3>${X.icon("house")}House and sanitation</h3>${F([
        { n: "houseType", l: "Type of house", t: "select", o: ["Concrete", "Semi-concrete", "Light materials (wood, amakan)", "Makeshift"], req: 1 },
        { n: "toilet", l: "Type of toilet", t: "select", o: ["Water-sealed, own", "Water-sealed, shared", "Pit latrine", "None"], req: 1 },
        { n: "water", l: "Drinking water", t: "select", o: ["Level III — piped to the house", "Level II — communal faucet", "Level I — deep well / pump", "Purified water refilling station"], req: 1 },
        { n: "garbage", l: "Garbage disposal", t: "select", o: ["Collected by city garbage truck", "Segregated and composted", "Burned", "Buried"], req: 1 },
        { n: "drainage", l: "Drainage", t: "select", o: ["Open canal", "Closed drainage", "None"], req: 1 },
        { n: "familyPlanning", l: "Family planning method", t: "select", o: ["Pills", "Injectable", "Implant", "IUD", "Natural method", "None", "Not applicable"], req: 1 },
      ])}<div class="grid-form">${chipsF("nhts", "Listed in NHTS (Listahanan)?", ["Yes", "No", "Not sure"], saved)}</div></div>
      <div class="form-section"><h3>${X.icon("hand-heart")}Household programs</h3><p class="muted small" style="margin:-4px 0 4px">If you answer Yes, the number is required. Uploading the document is optional.</p>
        <div class="grid-form">${chipsF("hh4ps", "Is the household a 4Ps (Pantawid Pamilyang Pilipino Program) beneficiary?", ["Yes", "No"], saved)}</div>
        <div class="grid-form" data-when="hh4ps:Yes">${X.fields([{ n: "hh4psNo", l: "4Ps Household ID number", req: 1, v: saved.hh4psNo }])}${upl("hh4psDoc", { l: "4Ps ID or DSWD certification", hint: "Optional." })}</div>
        <div class="grid-form">${chipsF("hhIp", "Is it an Indigenous People (IP) household?", ["Yes", "No"], saved)}</div>
        <div class="grid-form" data-when="hhIp:Yes">${X.fields([{ n: "hhIpNo", l: "IP household / NCIP certificate number", req: 1, v: saved.hhIpNo }])}</div>
      </div>
      <div class="grid-form">${upl("house", houseSpec)}</div>`,
    () => `<h2>Household head</h2><p class="muted small" style="margin-top:-12px">The head or representative of the household.</p>
      ${personFields("h_", saved, [{ n: "h_contact", l: "Contact number", t: "tel", req: 1, v: saved.h_contact }])}
      ${idBlock("h_", saved, false)}
      ${sectBlock("h_", saved)}
      <div class="form-section"><h3>${X.icon("vote")}Voter information</h3><div class="grid-form">${chipsF("h_voter", "Are you a registered voter?", ["Yes", "No", "Not sure"], saved)}<div class="span-all grid-form" data-when="h_voter:Yes">${X.fields([{ n: "h_vloc", l: "Where are you registered?", t: "select", o: ["Barangay Southern Davao", "Another barangay in Panabo City", "Outside Panabo City"], req: 1, v: saved.h_vloc }])}</div></div></div>
      <details class="form-section opt-sec"><summary>${X.icon("shield-check")}Voluntary information <span class="opt">optional</span></summary><p class="muted small">Confidential and seen only by authorized staff. It never affects your access to services.</p>${F([{ n: "h_gender", l: "Gender identity", t: "select", o: ["Man", "Woman", "Transgender man", "Transgender woman", "Non-binary", "Prefer to self-describe", "Prefer not to say"], optional: 1 }])}</details>`,
    () => `<h2>Family members</h2><p class="muted" style="margin-top:-12px">Add everyone who lives in this house besides the household head — including extended family, boarders and helpers. Each person is filled in on their own form.</p>
      <div id="memList"></div>
      <button type="button" class="btn primary" id="addMem" style="align-self:flex-start">${X.icon("user-plus")}Add a family member</button>
      <label class="check"><input type="checkbox" name="alone"${saved.alone ? " checked" : ""}><span>I live alone (single-person household)</span></label>
      <span class="mem-err" id="memErr" hidden>Add at least one family member, or tick “I live alone”.</span>`,
    () => `<h2>Supporting documents</h2><p class="muted" style="margin-top:-12px">Upload proof that your household lives at this address. Clear phone photos are fine.</p>
      <div class="ev-grid">${[["zap", "Electricity bill", "Latest bill with your name and address"], ["droplets", "Water bill", "Latest bill with your name and address"], ["id-card", "Valid ID with address", "National ID, driver's license, voter's ID, postal ID"], ["file-signature", "Lease contract", "If you rent the house"], ["landmark", "Barangay certificate", "From your previous barangay, if you moved here recently"]].map(([i, t, s]) => `<div class="ev"><span class="ico">${X.icon(i)}</span><b>${t}</b><small>${s}</small></div>`).join("")}</div>
      <div class="grid-form">${upl("proof", proofSpec)}${upl("other", otherSpec)}</div>`,
    () => reviewView(),
  ];

  const memberRow = (m, i) => `<div class="mem-row"><span class="avatar">${X.initials(fullName(m))}</span><span class="mem-txt"><b>${X.esc(fullName(m))}</b><small>${X.esc(m.m_rel)} · ${X.esc(m.m_family)} · ${X.esc(m.m_sex)}, ${age(m.m_dob)} yrs${m.m_noId ? " · No National ID yet" : ""}</small></span><span class="mem-act"><button type="button" class="btn sm" data-edit="${i}">${X.icon("pencil")}Edit</button><button type="button" class="btn ghost sm" data-del="${i}" aria-label="Remove ${X.esc(fullName(m))}">${X.icon("trash-2")}</button></span></div>`;
  const drawMembers = () => {
    const el = document.getElementById("memList"); if (!el) return;
    el.innerHTML = members.length ? `<div class="mem-list">${members.map(memberRow).join("")}</div><p class="small muted" style="margin-top:8px">${members.length + 1} people in this household, ${new Set(["Head's family", ...members.map((m) => m.m_family)]).size} famil${new Set(["Head's family", ...members.map((m) => m.m_family)]).size === 1 ? "y" : "ies"}.</p>` : `<div class="empty-mini">${X.icon("users")}<span>No members added yet.</span></div>`;
    X.paint();
    el.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => memberWindow(+b.dataset.edit)));
    el.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
      const i = +b.dataset.del, mm = members[i];
      if (!(await X.confirmBox({ title: "Remove this member?", text: `${X.esc(fullName(mm))} and their attached files will be removed from the form.`, ok: "Remove", danger: true }))) return;
      Object.keys(files).forEach((k) => { if (k.startsWith(mm._k)) delete files[k]; });
      members.splice(i, 1); drawMembers();
    }));
    document.getElementById("memErr").hidden = true;
  };

  /* The "other window" for each family member. */
  function memberWindow(idx) {
    const editing = idx != null;
    const src = editing ? { ...members[idx] } : {};
    const key = editing ? src._k : "m" + Date.now().toString(36) + "_";
    const rel = (sel) => `<div class="field"><label for="f_m_rel">Relationship to the household head<span class="req" aria-hidden="true">*</span></label><select class="input" id="f_m_rel" name="m_rel" required><option value="">Select…</option><optgroup label="Immediate family">${REL_IMMEDIATE.map((r) => `<option${sel === r ? " selected" : ""}>${r}</option>`).join("")}</optgroup><optgroup label="Extended family">${REL_EXTENDED.map((r) => `<option${sel === r ? " selected" : ""}>${r}</option>`).join("")}</optgroup><optgroup label="Not related">${REL_OTHER.map((r) => `<option${sel === r ? " selected" : ""}>${r}</option>`).join("")}</optgroup></select><span class="hint">Grandparents, in-laws, uncles, aunts, nephews, nieces and cousins are under “Extended family”.</span><span class="err">Choose the relationship.</span></div>`;
    // Prefix the member's own field names with their key so uploads stay separate per person.
    const P = key;
    const s2 = Object.fromEntries(Object.entries(src).map(([k, v]) => [k.replace(/^m_/, P), v]));
    const m = X.modal({
      title: editing ? `Edit ${fullName(src)}` : "Add a family member", sub: "Fill in this person's details, as on their birth certificate or ID.", size: "lg",
      body: `<form id="mf" novalidate style="display:flex;flex-direction:column;gap:18px">
        <div class="grid-form">${rel(src.m_rel)}${X.fields([{ n: "m_family", l: "Which family do they belong to?", t: "select", o: ["Head's family", "Second family in the house", "Third family in the house", "Not part of a family (boarder / helper)"], req: 1, v: src.m_family || "Head's family", hint: "Use this when more than one family lives in the house." }])}</div>
        ${personFields(P, s2, [{ n: P + "cell", l: "Cellphone number", req: 1, ph: "09XXXXXXXXX or None", hint: "Type “None” if they don't have one.", err: "Enter an 11-digit number starting with 09, or type None." }])}
        ${idBlock(P, s2, true)}
        ${sectBlock(P, s2)}
      </form>`,
      foot: `<button class="btn" data-close>${X.icon("arrow-left")}Back</button><button class="btn primary" id="mSave">${X.icon("check")}${editing ? "Save changes" : "Add member"}</button>`,
    });
    const form = m.$("#mf");
    reqChips(form); pcnPattern(form); liveWhen(form);
    wireUploads(form, { ...idSpecs(P), ...sectSpecs(P) });
    m.$("#mSave").onclick = () => {
      const cellI = form.querySelector('[name$="cell"]'); if (cellI) { const v = cellI.value.trim(); const bad = v && !/^none$/i.test(v) && !/^09\d{9}$/.test(v.replace(/[\s-]/g, "")); cellI.closest(".field").classList.toggle("invalid", bad); if (bad) { X.toast("Check the cellphone number", "Use 09XXXXXXXXX or type None.", "err"); return; } }
      const okF = X.validate(form), okC = checkChips(form), okU = okF && okC && checkVisibleUploads(form);
      if (!okF || !okC || !okU) { X.toast("Some details are missing", "Check the fields marked in red.", "err"); return; }
      const v = X.formData(form);
      const rec = { _k: P, m_rel: v.m_rel, m_family: v.m_family };
      Object.entries(v).forEach(([k, val]) => { if (k.startsWith(P)) rec["m_" + k.slice(P.length)] = val; });
      if (rec.m_suffix === "None") rec.m_suffix = "";
      if (editing) members[idx] = rec; else members.push(rec);
      m.close(); drawMembers();
      X.toast(editing ? "Member updated" : "Member added", fullName(rec));
    };
  }

  function reviewView() {
    const d = saved;
    const row = (k, v) => `<div><span class="k">${k}</span><span class="v">${X.esc(v || "—")}</span></div>`;
    const sectors = (src, p) => [SECT.filter((s) => src[p + s.k] === "Yes").map((s) => s.k === "fourPs" ? "4Ps" : s.k === "ip" ? `IP (${src[p + "ipGroup"]})` : "PWD"), age(src[p + "dob"]) >= 60 ? ["Senior citizen"] : []].flat().join(", ") || "None";
    const nFiles = Object.values(files).reduce((n, l) => n + l.length, 0);
    return `<h2>Review your form</h2>
      <div class="form-section"><h3>Household</h3><div class="kv">${row("Purok", d.purok)}${row("Household no.", d.hasHhNo === "Yes" ? d.hhNo : "To be assigned")}${row("Address", `${d.house} ${d.street}`)}${row("Landmark", d.landmark)}${row("Housing", d.tenure + (d.tenure === "Rented" ? ` — landlord: ${d.landlord}` : ""))}${row("Families in the house", d.families)}${row("Annual household income", d.income)}${row("House photos", `${(files.house || []).length} attached`)}</div></div>
      <div class="form-section"><h3>Household head</h3><div class="kv">${row("Name", [d.h_first, d.h_middle, d.h_last, d.h_suffix === "None" ? "" : d.h_suffix].filter(Boolean).join(" "))}${row("Born", `${X.fmtDate(d.h_dob)} · ${d.h_pob} (${age(d.h_dob)} yrs)`)}${row("Sex · civil status", `${d.h_sex} · ${d.h_civil}`)}${row("Occupation", d.h_occ)}${row("National ID", mask(d.h_pcn))}${row("Programs", sectors(d, "h_"))}${row("Voter", d.h_voter + (d.h_voter === "Yes" ? ` — ${d.h_vloc}` : ""))}</div></div>
      <div class="form-section"><h3>Family members (${members.length})</h3>${members.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Relationship</th><th>Family</th><th>Age</th><th>National ID</th><th>Programs</th></tr></thead><tbody>${members.map((m) => `<tr><td>${X.esc(fullName(m))}</td><td>${X.esc(m.m_rel)}</td><td>${X.esc(m.m_family)}</td><td>${age(m.m_dob)}</td><td>${m.m_noId ? "None yet (PSA attached)" : mask(m.m_pcn)}</td><td>${X.esc(sectors(m, "m_"))}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted small">Single-person household.</p>`}</div>
      <div class="form-section"><h3>Attachments</h3><p class="small">${nFiles} files attached, including ${(files.proof || []).length} proof of residence.</p></div>
      <label class="check"><input type="checkbox" id="consent" required><span>I certify that the information above is true and complete, and I agree to its processing by Barangay Southern Davao for barangay services under the Data Privacy Act of 2012. I understand the form still has to be verified by barangay staff.</span></label>`;
  }

  /* ---------- Step engine ---------- */
  const keep = () => { const v = X.formData(document.getElementById("rf")); Object.entries(v).forEach(([k, x]) => { const el = body.querySelector(`[name="${k}"]`); if (el && el.disabled) return; saved[k] = x; }); };
  function draw() {
    document.getElementById("steps").innerHTML = STEPS.map((s, i) => `<li class="${i < step ? "done" : i === step ? "on" : ""}"${i === step ? ' aria-current="step"' : ""}><span>${s}</span></li>`).join("");
    body.innerHTML = views[step]();
    document.getElementById("back").style.visibility = step ? "visible" : "hidden";
    document.getElementById("next").innerHTML = step === STEPS.length - 1 ? `${X.icon("send")}Submit form` : `Continue${X.icon("arrow-right")}`;
    reqChips(body); pcnPattern(body); liveWhen(body); X.paint();
    if (step === 0) {
      wireUploads(body, { house: houseSpec, hh4psDoc: { l: "4Ps ID or DSWD certification", hint: "Optional." } });
      const hint = () => { const p = body.querySelector("[name=purok]").value; body.querySelector("#hhNext").textContent = p ? `If verified, your household will get the next number in ${p}, e.g. ${D.nextHhNo(p)}.` : "A household number will be assigned when staff verify your form."; };
      body.querySelector("[name=purok]").addEventListener("change", hint); hint();
    }
    if (step === 1) wireUploads(body, { ...idSpecs("h_"), ...sectSpecs("h_") });
    if (step === 2) { drawMembers(); document.getElementById("addMem").onclick = () => memberWindow(); }
    if (step === 3) wireUploads(body, { proof: proofSpec, other: otherSpec });
    document.getElementById("steps").children[step].scrollIntoView({ block: "nearest", inline: "center" });
  }
  document.getElementById("rf").onsubmit = (e) => {
    e.preventDefault();
    const okF = X.validate(body), okC = checkChips(body);
    if (!okF || !okC) { X.toast("Some details are missing", "Check the fields marked in red.", "err"); return; }
    if (!checkVisibleUploads(body)) { X.toast("A required upload is missing", "Attach the files marked in red.", "err"); return; }
    if (step === 0 && +body.querySelector("[name=families]").value < 1) { body.querySelector("[name=families]").closest(".field").classList.add("invalid"); return; }
    if (step === 1) { const a = age(body.querySelector("[name=h_dob]").value); if (a === null || a < 15 || a > 120) { const f = body.querySelector("[name=h_dob]").closest(".field"); f.classList.add("invalid"); f.querySelector(".err").textContent = "The household head must be at least 15 years old."; return; } }
    if (step === 2 && !members.length && !body.querySelector("[name=alone]").checked) { document.getElementById("memErr").hidden = false; return; }
    if (step === STEPS.length - 1) { if (!document.getElementById("consent").checked) { X.toast("Please confirm the declaration", "Tick the box to submit.", "err"); return; } return done(); }
    keep(); step++; draw(); window.scrollTo({ top: 0, behavior: "smooth" });
  };
  document.getElementById("back").onclick = () => { keep(); step--; draw(); window.scrollTo({ top: 0, behavior: "smooth" }); };

  /* ---------- Save the household as records (pending verification) ----------
     Prototype: kept in this browser so the household appears in Households, Residents
     and the Census form report. The backend will store it for staff review. */
  const ROLE = (rel) => /^(Spouse|Live-in partner)$/.test(rel) ? "Spouse" : /^(Son|Daughter|Stepson|Stepdaughter|Adopted child)$/.test(rel) ? "Child" : /^(Father|Mother)$/.test(rel) ? "Parent" : /^(Brother|Sister)$/.test(rel) ? "Sibling" : "Relative";
  function saveHousehold({ d, members: ms }) {
    try {
      const store = X.store.get("bims-hh-added", null) || { residents: [], households: [] };
      const allR = [...D.residents, ...store.residents], allH = [...D.households, ...store.households];
      let rn = allR.reduce((m, r) => Math.max(m, +String(r.id).split("-").pop() || 0), 0);
      let hn = allH.reduce((m, h) => Math.max(m, +String(h.id).split("-").pop() || 0), 0);
      const hhId = `HH-SD-${String(++hn).padStart(4, "0")}`, now = new Date().toISOString().slice(0, 10);
      const person = (src, p, relation, relLabel, contact) => {
        const a = age(src[p + "dob"]);
        return { id: `RES-SD-${String(++rn).padStart(4, "0")}`, barangay: "Southern Davao", first: src[p + "first"], middle: src[p + "middle"] || "", last: src[p + "last"], suffix: src[p + "suffix"] === "None" ? "" : src[p + "suffix"] || "",
          dob: src[p + "dob"], age: a, sex: src[p + "sex"], civil: src[p + "civil"], purok: d.purok, street: d.street, house: d.house, household: hhId, relation, relLabel,
          contact: /^none$/i.test(contact || "") ? "" : contact || "", education: src[p + "edu"], employment: "", occupation: src[p + "occ"], religion: src[p + "religion"], philhealth: /^none$/i.test(src[p + "philhealth"] || "") ? "" : src[p + "philhealth"],
          health: src[p + "health"], ip: src[p + "ip"] === "Yes" ? "Yes" : "No", tribe: src[p + "ip"] === "Yes" ? src[p + "ipGroup"] : "", pwd: src[p + "pwd"] === "Yes", pwdClass: "", senior: a >= 60, oscaNo: a >= 60 ? src[p + "oscaNo"] : "", solo: false,
          status: "Pending Verification", voter: relation === "Head" ? (src.h_voter === "Yes" ? "Unverified" : "Not Registered") : "Not Registered", voterLoc: relation === "Head" && src.h_voter === "Yes" ? src.h_vloc || "Unknown / Unverified" : "", gender: src.h_gender || "", since: d.since, updated: now, source: "Household information form" };
      };
      const head = person(d, "h_", "Head", "Head", d.h_contact);
      const rest = ms.map((m) => { const src = Object.fromEntries(Object.entries(m).map(([k, v]) => [k.replace(/^m_/, "x_"), v])); return person(src, "x_", ROLE(m.m_rel), m.m_rel, m.m_cell); });
      const people = [head, ...rest];
      store.residents.push(...people);
      store.households.push({ id: hhId, hhNo: d.hasHhNo === "Yes" ? d.hhNo : "", barangay: "Southern Davao", head: head.id, headName: `${head.first} ${head.last}`, purok: d.purok, street: d.street, house: d.house, landmark: d.landmark,
        members: people.map((x) => x.id), size: people.length, type: people.length === 1 ? "Single-person" : rest.some((x) => ["Parent", "Relative", "Sibling"].includes(x.relation)) ? "Extended family" : "Nuclear family",
        registered: now, status: "Pending Verification", income: d.income, families: d.families,
        garbage: d.garbage, toilet: d.toilet, houseType: d.houseType, houseStatus: d.tenure, water: d.water, drainage: d.drainage, familyPlanning: d.familyPlanning,
        fourPs: d.hh4ps === "Yes" ? d.hh4psNo : "", ipsNo: d.hhIp === "Yes" ? d.hhIpNo : "", nhts: d.nhts === "Yes", source: "Household information form" });
      X.store.set("bims-hh-added", store);
    } catch (e) { console.error(e); }
  }

  /* ---------- After submitting: PDF and printed copy ---------- */
  function done() {
    const ref = `HHF-2026-${String(Math.floor(Math.random() * 90000) + 10000)}`;
    const snap = { ref, when: new Date(), d: { ...saved }, members: members.map((m) => ({ ...m })), files: JSON.parse(JSON.stringify(files)) };
    saveHousehold(snap);
    const hhNo = saved.hasHhNo === "Yes" ? saved.hhNo : "";
    document.querySelector(".hh-form").innerHTML = `<div class="panel"><div class="panel-b" style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:16px;padding:clamp(28px,6vw,56px)"><span class="stamp gold" style="font-size:20px">${staffMode ? "SAVED" : "RECEIVED"}</span><h1>${staffMode ? "Household registered" : "Household form submitted"}</h1>
      <p class="muted" style="max-width:58ch">Reference <b style="color:var(--ink)">${ref}</b>${hhNo ? ` · household no. <b style="color:var(--ink)">${X.esc(hhNo)}</b>` : ""} · ${X.esc(saved.purok)}. ${staffMode ? `Waiting for verification by the Secretary or Barangay Admin. Saved by ${X.esc(X.meName())}.` : "Barangay staff will review it and may visit during the census. A household number is given when it's verified. Keep a copy for your records."}</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button class="btn primary" id="pdfBtn">${X.icon("file-down")}Download PDF copy</button><button class="btn" id="printBtn">${X.icon("printer")}Print form</button>${staffMode ? `<a class="btn" href="register.html">${X.icon("house-plus")}Register another household</a><a class="btn ghost" href="households.html">${X.icon("arrow-left")}Back to households</a>` : `<a class="btn ghost" href="index.html">${X.icon("house")}Back to home</a>`}</div>
      <p class="small muted">This copy is for the household. It is not a barangay certification.</p></div></div>`;
    X.paint(); window.scrollTo({ top: 0 });
    document.getElementById("pdfBtn").onclick = async (e) => {
      const b = e.currentTarget, old = b.innerHTML; b.disabled = true; b.innerHTML = `${X.icon("loader-circle", "spin")}Preparing PDF…`; X.paint();
      try { await X.saveFile(await formPdf(snap), `${ref} Household information form.pdf`); } catch (err) { X.toast("Couldn't create the PDF", "Check your internet connection and try again.", "err"); }
      finally { b.disabled = false; b.innerHTML = old; X.paint(); }
    };
    document.getElementById("printBtn").onclick = () => { document.getElementById("printSheet").innerHTML = printHtml(snap); setTimeout(() => window.print(), 50); };
    Object.keys(saved).forEach((k) => delete saved[k]); members.length = 0; Object.keys(files).forEach((k) => delete files[k]);
  }
  const headName = (d) => [d.h_first, d.h_middle, d.h_last, d.h_suffix === "None" ? "" : d.h_suffix].filter(Boolean).join(" ");
  const progOf = (src, p) => [SECT.filter((s) => src[p + s.k] === "Yes").map((s) => s.k === "fourPs" ? `4Ps (${src[p + "fourPsNo"]})` : s.k === "ip" ? `IP ${src[p + "ipGroup"]} (${src[p + "ipNo"]})` : `PWD (${src[p + "pwdNo"]})`), age(src[p + "dob"]) >= 60 ? [`Senior (${src[p + "oscaNo"]})`] : []].flat().join("; ") || "None";
  function printHtml({ ref, when, d, members: ms, files: fs }) {
    const r = (k, v) => `<tr><th>${k}</th><td>${X.esc(v || "—")}</td></tr>`;
    return `<div class="ps-page"><header class="ps-head"><div><b>Barangay Southern Davao</b><br>Panabo City, Davao del Norte</div><div style="text-align:right">Ref. no. <b>${ref}</b><br>Submitted ${when.toLocaleString("en-PH")}</div></header>
      <h1 style="margin:14px 0 4px">Household Information Form</h1><p style="margin:0 0 12px">Status: Submitted — pending verification by barangay staff.</p>
      <h2>Household</h2><table class="ps-kv">${r("Purok", d.purok)}${r("Household no.", d.hasHhNo === "Yes" ? d.hhNo : "To be assigned")}${r("Address", `${d.house} ${d.street}`)}${r("Landmark", d.landmark)}${r("Living here since", X.fmtDate(d.since))}${r("Housing", d.tenure + (d.tenure === "Rented" ? ` — landlord: ${d.landlord}` : ""))}${r("Families in the house", d.families)}${r("Annual household income", d.income)}</table>
      ${(fs.house || [])[0]?.thumb ? `<img src="${fs.house[0].thumb}" alt="House photo" style="max-width:60mm;max-height:45mm;border:1px solid #ccc;margin-top:6px">` : ""}
      <h2>Household head</h2><table class="ps-kv">${r("Name", headName(d))}${r("Date and place of birth", `${X.fmtDate(d.h_dob)}, ${d.h_pob}`)}${r("Sex / civil status", `${d.h_sex} / ${d.h_civil}`)}${r("Education / occupation", `${d.h_edu} / ${d.h_occ}`)}${r("Contact", d.h_contact)}${r("National ID", mask(d.h_pcn))}${r("Programs", progOf(d, "h_"))}${r("Registered voter", d.h_voter + (d.h_voter === "Yes" ? ` — ${d.h_vloc}` : ""))}</table>
      <h2>Family members (${ms.length})</h2>${ms.length ? `<table class="ps-tbl"><thead><tr><th>Name</th><th>Relationship</th><th>Family</th><th>Birthdate (age)</th><th>Sex</th><th>Civil status</th><th>Occupation</th><th>National ID</th><th>Programs</th></tr></thead><tbody>${ms.map((m) => `<tr><td>${X.esc(fullName(m))}</td><td>${X.esc(m.m_rel)}</td><td>${X.esc(m.m_family)}</td><td>${X.fmtDate(m.m_dob)} (${age(m.m_dob)})</td><td>${m.m_sex}</td><td>${m.m_civil}</td><td>${X.esc(m.m_occ)}</td><td>${m.m_noId ? "None yet" : mask(m.m_pcn)}</td><td>${X.esc(progOf(m, "m_"))}</td></tr>`).join("")}</tbody></table>` : "<p>Single-person household.</p>"}
      <h2>Attached documents</h2><p>${Object.entries(fs).filter(([, l]) => l.length).map(([k, l]) => `${l.length} × ${k === "house" ? "house photo" : k === "proof" ? "proof of residence" : k === "other" ? "other document" : /idFront|idBack/.test(k) ? "National ID photo" : /psa/.test(k) ? "PSA birth certificate" : "program ID"}`).join(", ")}</p>
      <div style="display:flex;justify-content:space-between;margin-top:22mm"><div style="text-align:center;width:70mm;border-top:1px solid #333;padding-top:4px">${X.esc(headName(d))}<br><small>Signature of household head</small></div><div style="text-align:center;width:70mm;border-top:1px solid #333;padding-top:4px">&nbsp;<br><small>Received by (barangay staff)</small></div></div>
      <p style="font-size:8.5pt;color:#666;margin-top:10mm">Copy for the household. This is not a barangay certification. National ID numbers are partly hidden for privacy.</p></div>`;
  }
  async function formPdf({ ref, when, d, members: ms, files: fs }) {
    const { jsPDF } = await X.loadJsPDF();
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const W = 210, M = 16, NAVY = [20, 83, 45], AMBER = [233, 162, 59], INK = [30, 38, 50], MUTED = [110, 118, 128];
    let y = 0, page = 1;
    doc.setProperties({ title: `Household Information Form ${ref}`, author: "Barangay Southern Davao", creator: "BIMS" });
    const foot = () => { doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...MUTED); doc.text(`${ref} · Copy for the household — not a barangay certification · Page ${page}`, W / 2, 289, { align: "center" }); };
    const header = () => {
      doc.setFillColor(...NAVY); doc.rect(0, 0, W, 26, "F"); doc.setFillColor(...AMBER); doc.rect(0, 26, W, 1.4, "F");
      if (window.BIMS_SEAL_PNG) { doc.setFillColor(255, 255, 255); doc.circle(M + 9, 13, 9.6, "F"); doc.addImage(window.BIMS_SEAL_PNG, "PNG", M, 4, 18, 18); } doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text("BARANGAY SOUTHERN DAVAO", M + 22, 11);
      doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.text("Panabo City, Davao del Norte · Barangay Information Management System", M + 22, 17);
      doc.setFont("helvetica", "bold"); doc.text(`Ref. no. ${ref}`, W - M, 11, { align: "right" }); doc.setFont("helvetica", "normal"); doc.text(`${X.fmtDate(when.toISOString().slice(0, 10))}, ${when.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" })}`, W - M, 17, { align: "right" });
      y = 36;
    };
    const need = (h) => { if (y + h > 280) { foot(); doc.addPage(); page++; header(); } };
    const h2 = (t) => { need(16); doc.setFont("helvetica", "bold"); doc.setFontSize(11.5); doc.setTextColor(...NAVY); doc.text(t, M, y); doc.setDrawColor(...AMBER); doc.setLineWidth(0.5); doc.line(M, y + 1.8, M + 16, y + 1.8); y += 8; };
    const kv = (rows) => { rows.forEach(([k, v]) => { const lines = doc.splitTextToSize(String(v || "—").replace(/₱/g, "PHP ").replace(/–/g, "-"), W - M * 2 - 52); need(lines.length * 5 + 2); doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...MUTED); doc.text(k, M, y); doc.setTextColor(...INK); doc.setFontSize(9.5); doc.text(lines, M + 52, y); y += lines.length * 5 + 1.6; }); y += 3; };
    header();
    doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(...INK); doc.text("Household Information Form", M, y); y += 6;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...MUTED); doc.text("Status: Submitted — pending verification by barangay staff.", M, y); y += 10;
    h2("Household");
    const photo = (fs.house || [])[0]?.thumb;
    const yTop = y;
    kv([["Purok", d.purok], ["Household no.", d.hasHhNo === "Yes" ? d.hhNo : "To be assigned on verification"], ["Address", `${d.house} ${d.street}`], ["Landmark", d.landmark], ["Living here since", X.fmtDate(d.since)], ["Housing", d.tenure + (d.tenure === "Rented" ? ` — landlord: ${d.landlord}` : "")], ["Families in the house", d.families], ["Annual household income", d.income], ["Type of house / toilet", `${d.houseType} / ${d.toilet}`], ["Drinking water", d.water], ["Garbage / drainage", `${d.garbage} / ${d.drainage}`], ["Family planning", d.familyPlanning], ["NHTS", d.nhts]]);
    if (photo) { try { const p = doc.getImageProperties(photo); const w = 46, h = Math.min(40, (p.height / p.width) * w); doc.addImage(photo, "JPEG", W - M - w, yTop - 4, w, h); } catch {} }
    h2("Household head");
    kv([["Name", headName(d)], ["Date and place of birth", `${X.fmtDate(d.h_dob)}, ${d.h_pob} (${age(d.h_dob)} yrs)`], ["Sex / civil status", `${d.h_sex} / ${d.h_civil}`], ["Education", d.h_edu], ["Occupation", d.h_occ], ["Contact", d.h_contact], ["National ID (PCN)", mask(d.h_pcn)], ["Programs and sectors", progOf(d, "h_")], ["Registered voter", d.h_voter + (d.h_voter === "Yes" ? ` — ${d.h_vloc}` : "")]]);
    h2(`Family members (${ms.length})`);
    if (!ms.length) kv([["", "Single-person household"]]);
    ms.forEach((m, i) => {
      need(34);
      doc.setFillColor(246, 239, 227); doc.roundedRect(M, y - 4.5, W - M * 2, 7, 1.5, 1.5, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...INK); doc.text(`${i + 1}. ${fullName(m)}`, M + 2.5, y); doc.setFont("helvetica", "normal"); doc.setTextColor(...MUTED); doc.text(`${m.m_rel} · ${m.m_family}`, W - M - 2.5, y, { align: "right" }); y += 7;
      kv([["Date and place of birth", `${X.fmtDate(m.m_dob)}, ${m.m_pob} (${age(m.m_dob)} yrs)`], ["Sex / civil status", `${m.m_sex} / ${m.m_civil}`], ["Education / occupation", `${m.m_edu} / ${m.m_occ}`], ["National ID (PCN)", m.m_noId ? "None yet — PSA birth certificate attached" : mask(m.m_pcn)], ["Programs and sectors", progOf(m, "m_")]]);
    });
    h2("Attached documents");
    const lab = (k) => k === "house" ? "House photos" : k === "proof" ? "Proof of residence" : k === "other" ? "Other documents" : /idFront|idBack/.test(k) ? "National ID photos" : /psa/.test(k) ? "PSA birth certificates" : "Program and sector IDs";
    const grouped = {}; Object.entries(fs).forEach(([k, l]) => { if (l.length) grouped[lab(k)] = (grouped[lab(k)] || 0) + l.length; });
    kv(Object.entries(grouped).map(([k, n]) => [k, `${n} file${n > 1 ? "s" : ""}`]));
    need(40); y += 14; doc.setDrawColor(60, 60, 60); doc.setLineWidth(0.3);
    doc.line(M, y, M + 70, y); doc.line(W - M - 70, y, W - M, y);
    doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); doc.setTextColor(...INK); doc.text(headName(d), M + 35, y + 5, { align: "center" });
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...MUTED); doc.text("Signature of household head", M + 35, y + 10, { align: "center" }); doc.text("Received by (barangay staff)", W - M - 35, y + 10, { align: "center" });
    y += 18; doc.setFontSize(8); doc.text(doc.splitTextToSize("I certify that the information in this form is true and complete. National ID numbers are partly hidden on this copy for privacy.", W - M * 2), M, y);
    foot();
    return doc.output("blob");
  }

  draw();
})();
