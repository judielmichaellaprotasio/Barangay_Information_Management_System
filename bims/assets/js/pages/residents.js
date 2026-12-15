/* Resident Information Management — Module 2 */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const page = X.shell({ page: "residents", title: "Residents", crumbs: ["Records", "Residents"], sub: "The official resident database. Online registrations stay pending until residency is verified by authorized staff.", actions: `<button class="btn" id="exportBtn">${X.icon("download")}Export list</button>${X.can("edit") ? `<button class="btn primary" id="newBtn">${X.icon("user-plus")}Register resident</button>` : ""}` });
  if (!page) return;
  const R = D.residents;
  const cnt = X.countBy(R, "status");

  // Summary cards follow the table's filters (e.g. a purok); "all" shows every record.
  const kpi = (ROWS, f = {}) => { const R = ROWS, cnt = X.countBy(R, "status"); return `${X.scopeNote(f, { purok: "", type: "Type", category: "Category", status: "Status", sex: "Sex" })}
  <section class="stats">
    ${X.stat({ l: "All records", v: R.length, i: "users" })}
    ${X.stat({ l: "Verified", v: cnt["Verified"] || 0, i: "badge-check", tone: "green" })}
    ${X.stat({ l: "Pending verification", v: cnt["Pending Verification"] || 0, i: "hourglass", tone: "gold" })}
    ${X.stat({ l: "Inactive / transferred", v: (cnt["Inactive"] || 0) + (cnt["Transferred"] || 0), i: "user-minus", tone: "orange" })}
    ${X.stat({ l: "Deceased (retained)", v: cnt["Deceased"] || 0, i: "archive", tone: "violet", d: "History is never erased" })}
  </section>`; };
  const drawKpi = (rows, f) => { const el = document.getElementById("kpi"); if (!el) return; el.innerHTML = kpi(rows, f); X.paint(); };
  page.innerHTML = `
  <div id="kpi"></div>
  <section class="panel" id="tbl"></section>`;

  const tbl = X.table(document.getElementById("tbl"), {
    onScope: drawKpi,
    rows: R,
    keys: ["id", "first", "last", "middle", "purok", "street", "contact", "household"],
    ph: "Search by name, resident ID, street or household",
    tabs: { k: "status", o: ["Verified", "Pending Verification", "Inactive", "Transferred", "Deceased"] },
    filters: [...X.brgyFilter(), { k: "purok", l: "Purok", o: D.PUROKS }, { k: "sex", l: "Sex", o: ["Male", "Female"] }],
    sort: "last",
    cols: [
      { k: "last", l: "Resident", lead: true, r: (r) => X.person(U.fullName(r), r.id) },
      ...X.brgyCol(),
      { k: "age", l: "Age", cls: "r", r: (r) => `<span class="num">${r.age}</span>` },
      { k: "sex", l: "Sex", hide: 1 },
      { k: "purok", l: "Purok", r: (r) => `${X.esc(X.shortPurok(r.purok))}<br><small class="muted">${X.esc(r.house + " " + r.street)}</small>` },
      { k: "household", l: "Household", r: (r) => `<a href="households.html#${r.household}">${r.household}</a><br><small class="muted">${r.relation}</small>` },
      { k: "voter", l: "Voter", r: (r) => X.badge(r.voter, true) },
      { k: "status", l: "Status", r: (r) => X.badge(r.status) },
    ],
    onRow: profile,
  });

  function profile(r) {
    const hh = D.households.find((h) => h.id === r.household);
    const mates = hh ? hh.members.filter((m) => m !== r.id).map((m) => U.byId[m]) : [];
    const biz = D.businesses.filter((b) => b.owner === r.id);
    const farm = D.farmers.find((f) => f.resident === r.id);
    const docs = D.documents.filter((d) => d.resident === r.id);
    const kv = (pairs) => `<div class="kv">${pairs.map(([k, v]) => `<div><span class="k">${k}</span><span class="v">${v}</span></div>`).join("")}</div>`;
    const m = X.modal({
      title: U.fullName(r), sub: `${r.id} · ${X.esc(r.purok)}, ${X.esc(r.barangay)}`, drawer: true,
      body: `
        <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><span class="avatar lg">${X.initials(r.first + " " + r.last)}</span><div style="flex:1"><div style="display:flex;gap:8px;flex-wrap:wrap">${X.badge(r.status)}${r.senior ? '<span class="badge b-gold plain">Senior citizen</span>' : ""}${r.pwd && X.can("sensitive") ? '<span class="badge b-violet plain">PWD</span>' : ""}${r.solo ? '<span class="badge b-red plain">Solo parent</span>' : ""}</div><small class="muted" style="display:block;margin-top:6px">Last updated ${X.fmtDate(r.updated)} by Ronald Cabahug</small></div></div>
        ${r.status === "Pending Verification" ? `<div class="notice gold">${X.icon("info")}<span>This registration has not been verified yet. Confirm residency through approved procedures before approving.</span></div>` : ""}
        <div class="form-section"><h3>Personal information</h3>${kv([["Date of birth", X.fmtDate(r.dob)], ["Age", r.age], ["Sex", r.sex], ["Gender identity", X.sens(r.gender)], ["Civil status", r.civil], ["Contact", r.contact || "—"], ["Email", r.email || "—"], ["Nationality", "Filipino"]])}</div>
        <div class="form-section"><h3>Address & residency</h3>${kv([["Address", X.esc(`${r.house} ${r.street}`)], ["Purok", X.esc(r.purok)], ["Barangay", X.esc(r.barangay)], ["Resident since", X.fmtDate(r.since)], ["Residency", r.status === "Verified" ? "Verified" : "Not yet verified"]])}</div>
        <div class="form-section"><h3>Household</h3>${hh ? `<p class="muted small"><a href="households.html#${hh.id}">${hh.id}</a> · ${r.relation} · ${hh.type}</p><div class="list" style="border:1px solid var(--line);border-radius:12px">${mates.length ? mates.map((x) => `<div class="list-item" style="padding:10px 14px;align-items:center">${X.person(U.fullName(x), `${x.relation} · ${x.age} yrs`)}</div>`).join("") : '<div class="list-item muted">Lives alone</div>'}</div>` : "—"}</div>
        <div class="form-section"><h3>Education & livelihood</h3>${kv([["Education", r.education], ["Employment", r.employment], ["Occupation", r.occupation], ["Businesses", biz.length ? biz.map((b) => X.esc(b.name)).join(", ") : "None recorded"], ["Farming", farm ? X.esc(farm.type) : "Not a farmer"]])}</div>
        <div class="form-section"><h3>Voter information <span class="lock">${X.icon("lock")}separate from residency</span></h3>${kv([["Status", X.badge(r.voter, true)], ["Registered at", X.esc(r.voterLoc)], ["Verified on", X.fmtDate(r.voterVerified)]])}</div>
        <div class="form-section"><h3>Voluntary & sensitive information <span class="lock">${X.icon("lock")}restricted</span></h3>${kv([["Religion", X.sens(r.religion)], ["Indigenous / tribal affiliation", X.sens(r.ip === "Yes" ? `${r.ip} — ${r.tribe}` : r.ip)], ["PWD classification", X.sens(r.pwd ? r.pwdClass : "Not applicable")]])}</div>
        <div class="form-section"><h3>Document requests</h3>${docs.length ? `<div class="list" style="border:1px solid var(--line);border-radius:12px">${docs.map((d) => { const last = (d.history || []).slice(-1)[0]; return `<a class="list-item" href="documents.html#${d.id}" style="padding:10px 12px"><span class="body"><b>${X.esc(d.type)}</b><br><small class="muted">${d.id} · requested ${X.fmtDate(d.date)}${last ? ` · ${X.esc(last.status)} ${X.fmtDate(last.at.slice(0, 10))} by ${X.esc(last.by)}` : ""}${d.released ? ` · released ${X.fmtDate(d.released)}` : ""}</small></span>${X.badge(d.status)}</a>`; }).join("")}</div>` : `<p class="muted small">No document requests.</p>`}</div>
        <div class="form-section"><h3>Record history</h3><div class="timeline">
          <div class="tl done"><b>Contact number updated</b><small>${X.fmtDate(r.updated)} · Ronald Cabahug</small></div>
          <div class="tl ${r.status === "Verified" ? "done" : "now"}"><b>${r.status === "Verified" ? "Residency verified" : "Waiting for verification"}</b><small>${r.status === "Verified" ? "Ma. Teresa Abellana" : "Submitted through the online household form"}</small></div>
          <div class="tl done"><b>Record created</b><small>${X.fmtDate(r.since)}</small></div>
        </div></div>`,
      foot: `${X.can("edit") ? `<button class="btn" id="pEdit">${X.icon("pencil")}Edit</button>` : ""}${r.status === "Pending Verification" && X.can("approve") ? `<button class="btn danger" id="pReturn">Return for correction</button><button class="btn primary" id="pApprove">${X.icon("badge-check")}Verify & approve</button>` : `<a class="btn primary" href="documents.html#new-${r.id}">${X.icon("file-plus")}New document request</a>`}`,
    });
    m.$("#pApprove")?.addEventListener("click", () => { r.status = "Verified"; m.close(); tbl.render(); X.toast("Resident verified", `${U.fullName(r)} was approved and linked to ${r.household}.`); });
    m.$("#pReturn")?.addEventListener("click", () => { m.close(); X.toast("Returned for correction", "The resident will be notified by SMS to correct it at the barangay hall.", "warn"); });
    m.$("#pEdit")?.addEventListener("click", () => { m.close(); form(r); });
  }

  function form(r) {
    const v = r || {};
    const m = X.modal({
      title: r ? `Edit ${U.fullName(r)}` : "Register a resident", sub: r ? "Changes are saved with your name in the record history." : "Staff-assisted registration. Required fields are marked with *.", size: "lg",
      body: `<form id="rf" novalidate autocomplete="off" style="display:flex;flex-direction:column;gap:24px">
        <div class="form-section"><h3>Personal information</h3><div class="grid-form">${X.fields([
          { n: "first", l: "First name", req: 1, v: v.first }, { n: "middle", l: "Middle name", optional: 1, v: v.middle }, { n: "last", l: "Last name", req: 1, v: v.last }, { n: "suffix", l: "Suffix", t: "select", o: ["Jr.", "Sr.", "II", "III", "IV"], optional: 1, v: v.suffix },
          { n: "dob", l: "Date of birth", t: "date", req: 1, v: v.dob, hint: "Age is calculated automatically." }, { n: "sex", l: "Sex", t: "select", o: ["Male", "Female"], req: 1, v: v.sex, hint: "Recorded for legitimate administrative purposes." },
          { n: "civil", l: "Civil status", t: "select", o: ["Single", "Married", "Widowed", "Separated", "Annulled"], req: 1, v: v.civil }, { n: "contact", l: "Mobile number", t: "tel", ph: "09XXXXXXXXX", optional: 1, v: v.contact },
          { n: "email", l: "Email", t: "email", optional: 1, v: v.email }, { n: "pob", l: "Place of birth", optional: 1 },
        ])}</div></div>
        <div class="form-section"><h3>Address</h3><div class="grid-form">${X.fields([
          ...(X.multi ? [{ n: "barangay", l: "Barangay", t: "select", o: D.BARANGAYS.map((b) => b.name), req: 1, v: v.barangay, span: "all" }] : []),
          { n: "house", l: "House no.", req: 1, v: v.house }, { n: "street", l: "Street", t: "select", o: D.STREETS, req: 1, v: v.street }, { n: "purok", l: "Purok", t: "select", o: D.PUROKS, req: 1, v: v.purok }, { n: "since", l: "Resident since", t: "date", v: v.since, optional: 1 },
          { n: "household", l: "Link to household", t: "select", o: ["Create new household", ...D.households.map((h) => `${h.id} — ${h.headName}`)], v: v.household ? `${v.household} — ${D.households.find((h) => h.id === v.household)?.headName}` : "", span: 2 }, { n: "relation", l: "Relationship to head", t: "select", o: ["Head", "Spouse", "Child", "Parent", "Sibling", "Relative", "Other"], v: v.relation },
        ])}</div></div>
        <div class="form-section"><h3>Education & employment</h3><div class="grid-form">${X.fields([
          { n: "education", l: "Highest educational attainment", t: "select", o: ["Elementary Level", "Elementary Graduate", "Junior High School Level", "Junior High School Graduate", "Senior High School Level", "Senior High School Graduate", "College Level", "College Graduate", "Vocational / Technical", "Postgraduate", "Other"], v: v.education },
          { n: "employment", l: "Employment status", t: "select", o: ["Employed", "Self-Employed", "Unemployed", "Student", "Retired", "Other"], v: v.employment }, { n: "occupation", l: "Occupation", optional: 1, v: v.occupation },
        ])}</div></div>
        <div class="form-section"><h3>Special population</h3><div class="grid-form">${X.fields([{ n: "senior", l: "Senior citizen", t: "check", v: v.senior }, { n: "pwd", l: "Person with disability (PWD)", t: "check", v: v.pwd }, { n: "solo", l: "Solo parent", t: "check", v: v.solo }])}</div></div>
        <div class="form-section"><h3>Voter registration <span class="lock">${X.icon("lock")}recorded separately</span></h3><div class="grid-form">${X.fields([
          { n: "voter", l: "Registered voter?", t: "chips", o: ["Registered", "Not Registered", "Unverified"], v: v.voter || "Unverified", hint: "Don't assume registration from age or residency." },
          { n: "voterLoc", l: "Registration location", t: "select", o: ["This barangay", "Another barangay in Panabo City", "Another city or municipality", "Another province", "Unknown / Unverified"], v: v.voterLoc },
        ])}</div></div>
        <div class="form-section"><h3>Voluntary information <span class="lock">${X.icon("lock")}optional · confidential</span></h3>
          <div class="notice">${X.icon("shield")}<span>Residents never have to answer these. They cannot affect access to services, documents or assistance.</span></div>
          <div class="grid-form">${X.fields([
            { n: "gender", l: "Gender identity", t: "select", o: ["Man", "Woman", "Transgender Man", "Transgender Woman", "Non-binary", "Other (self-describe)", "Prefer not to say"], v: v.gender, sens: 1, optional: 1 },
            { n: "religion", l: "Religion", t: "select", o: ["Roman Catholic", "Christian", "Islam", "Iglesia ni Cristo", "Indigenous / Traditional Beliefs", "Other", "Prefer not to say"], v: v.religion, sens: 1, optional: 1 },
            { n: "ip", l: "Indigenous / tribal affiliation", t: "select", o: ["Yes", "No", "Prefer not to say"], v: v.ip, sens: 1, optional: 1 },
            { n: "tribe", l: "Tribe / indigenous group", t: "select", o: [...D.TRIBES, "Other"], v: v.tribe, sens: 1, optional: 1 },
          ])}</div></div>
        <div id="dupWarn"></div>
      </form>`,
      foot: `<button class="btn" data-close>Cancel</button>${r ? "" : `<button class="btn" id="saveDraft">${X.icon("save")}Save draft</button>`}<button class="btn primary" id="saveR">${X.icon("check")}${r ? "Save changes" : "Submit for verification"}</button>`,
    });
    const f = m.$("#rf");
    const dupCheck = () => {
      const d = X.formData(f);
      const hit = !r && d.first && d.last && R.find((x) => x.first.toLowerCase() === d.first.trim().toLowerCase() && x.last.toLowerCase() === d.last.trim().toLowerCase());
      m.$("#dupWarn").innerHTML = hit ? `<div class="notice red">${X.icon("copy")}<span><b>Possible duplicate:</b> ${X.esc(U.fullName(hit))} (${hit.id}), born ${X.fmtDate(hit.dob)}, ${X.esc(X.shortPurok(hit.purok))}. Check before creating a new record.</span></div>` : "";
      X.paint();
    };
    f.addEventListener("change", dupCheck);
    m.$("#saveDraft")?.addEventListener("click", () => { m.close(); X.toast("Draft saved", "You can finish this registration later."); });
    m.$("#saveR").onclick = () => {
      if (!X.validate(f)) { X.toast("Check the highlighted fields", "Some required information is missing.", "err"); return; }
      const d = X.formData(f);
      if (r) { Object.assign(r, { first: d.first, last: d.last, middle: d.middle, contact: d.contact, civil: d.civil, purok: d.purok, street: d.street, house: d.house, updated: U.iso(U.today) }); X.toast("Changes saved", "The previous values were kept in the record history."); }
      else {
        const dob = new Date(d.dob); const age = Math.floor((U.today - dob) / 31557600000);
        const nb = X.multi ? d.barangay : X.scope; const code = D.CODE[nb] || "SD"; const nr = { id: `RES-${code}-${U.pad(R.filter((x) => x.barangay === nb).length + 1)}`, barangay: nb, first: d.first, middle: d.middle, last: d.last, suffix: d.suffix, dob: d.dob, age, sex: d.sex, gender: d.gender || "Prefer not to say", civil: d.civil, purok: d.purok, street: d.street, house: d.house, household: (d.household || "").split(" — ")[0].startsWith("HH") ? d.household.split(" — ")[0] : `HH-${code}-${U.pad(D.households.filter((x) => x.barangay === nb).length + 1)}`, relation: d.relation || "Head", contact: d.contact, email: d.email, education: d.education || "—", employment: d.employment || "—", occupation: d.occupation || "—", senior: d.senior, pwd: d.pwd, solo: d.solo, religion: d.religion, ip: d.ip || "Prefer not to say", tribe: d.tribe, status: "Pending Verification", voter: d.voter || "Unverified", voterLoc: d.voterLoc || "Unknown / Unverified", since: d.since || U.iso(U.today), updated: U.iso(U.today) };
        R.unshift(nr); U.byId[nr.id] = nr;
        X.toast("Registration submitted", `${nr.id} is now pending verification.`);
      }
      m.close(); tbl.render();
    };
  }

  document.getElementById("newBtn")?.addEventListener("click", () => form());
  document.getElementById("exportBtn").onclick = () => X.toast("Export prepared", "In the live system this downloads a CSV of the filtered list (access is logged).");
  const h = decodeURIComponent(location.hash.slice(1));
  if (h === "new" && X.can("edit")) form();
  else if (U.byId[h]) profile(U.byId[h]);
})();
