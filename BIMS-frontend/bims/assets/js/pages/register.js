/* Online resident registration — Flow 1 (Resident Portal) */
(function () {
  const { ui: X, data: D } = BIMS;
  const STEPS = ["Account", "Personal details", "Address & household", "Livelihood", "Voluntary information", "Voter information", "Review & submit"];
  let step = 0;
  const saved = {}; // starts empty every time; kept only while the form is open
  X.store.set("bims-reg-draft", {}); // clear drafts saved by older versions

  document.body.innerHTML = `${X.pubTop(`<a class="link" href="index.html">Home</a><a class="btn" href="login.html?as=resident">Sign in</a>`)}
  <main class="band" style="padding-top:clamp(24px,4vw,48px)"><div class="wrap" style="max-width:880px;display:flex;flex-direction:column;gap:20px">
    <div><h1>Register as a resident</h1><p class="muted" style="margin-top:6px;max-width:64ch">Takes about 10 minutes. Your registration is reviewed by barangay staff — you can request documents once your residency is verified.</p></div>
    <ol class="steps" id="steps"></ol>
    <form class="panel" id="rf" novalidate autocomplete="off"><div class="panel-b" id="body" style="display:flex;flex-direction:column;gap:20px"></div>
      <div class="modal-f" style="justify-content:space-between"><button type="button" class="btn" id="back">${X.icon("arrow-left")}Back</button><span style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" id="next">Continue${X.icon("arrow-right")}</button></span></div>
    </form>
  </div></main>${X.pubFoot()}`;

  const body = document.getElementById("body");
  const F = (list) => `<div class="grid-form">${X.fields(list.map((f) => ({ ...f, v: f.v ?? saved[f.n] })))}</div>`;
  const views = [
    () => `<div><h2>Create your account</h2><p class="muted small" style="margin-top:4px">You'll use this to sign in and track requests.</p></div>${F([{ n: "email", l: "Email", t: "email", req: 1, span: 2 }, { n: "mobile", l: "Mobile number", t: "tel", req: 1, ph: "09XXXXXXXXX", hint: "For SMS updates on your requests." }, { n: "pw", l: "Password", t: "password", req: 1, hint: "At least 10 characters with a number and a symbol.", err: "Use at least 10 characters with a number and a symbol." }, { n: "pw2", l: "Confirm password", t: "password", req: 1, err: "Passwords don't match." }])}
      <div class="notice">${X.icon("users")}<span>Registering your whole family? Register yourself as household head first — you can add members after your account is verified.</span></div>`,
    () => `<h2>Personal details</h2>${F([{ n: "first", l: "First name", req: 1 }, { n: "middle", l: "Middle name", optional: 1 }, { n: "last", l: "Last name", req: 1 }, { n: "suffix", l: "Suffix", t: "select", o: ["Jr.", "Sr.", "II", "III"], optional: 1 }, { n: "dob", l: "Date of birth", t: "date", req: 1 }, { n: "sex", l: "Sex", t: "select", o: ["Male", "Female"], req: 1, hint: "As recorded on your birth certificate." }, { n: "civil", l: "Civil status", t: "select", o: ["Single", "Married", "Widowed", "Separated", "Annulled"], req: 1 }, { n: "pob", l: "Place of birth", optional: 1 }, { n: "emer", l: "Emergency contact name", optional: 1 }, { n: "emerNo", l: "Emergency contact number", t: "tel", optional: 1 }])}`,
    () => `<h2>Address & household</h2>${F([{ n: "house", l: "House no.", req: 1 }, { n: "street", l: "Street", t: "select", o: D.STREETS, req: 1 }, { n: "purok", l: "Purok", t: "select", o: D.PUROKS, req: 1 }, { n: "since", l: "Living here since", t: "date", req: 1 }, { n: "hhRole", l: "Your role in the household", t: "chips", o: ["Household head", "Member of an existing household"], span: "all" }, { n: "hhHead", l: "Household head's full name", optional: 1, span: 2, hint: "If you're a member, staff will link you to the right household." }, { n: "tenure", l: "Your home is", t: "select", o: ["Owned", "Rented", "Shared", "Family-owned", "Other"], optional: 1 }, { n: "prev", l: "Previous address", optional: 1, span: "all" }])}`,
    () => `<h2>Education & livelihood</h2>${F([{ n: "edu", l: "Highest educational attainment", t: "select", o: ["Elementary Level", "Elementary Graduate", "Junior High School Level", "Junior High School Graduate", "Senior High School Level", "Senior High School Graduate", "College Level", "College Graduate", "Vocational / Technical", "Postgraduate", "Other"], req: 1, span: 2 }, { n: "emp", l: "Employment status", t: "select", o: ["Employed", "Self-Employed", "Unemployed", "Student", "Retired", "Other"], req: 1 }, { n: "occ", l: "Occupation", optional: 1 }, { n: "biz", l: "I own or operate a business", t: "check" }, { n: "farm", l: "I'm involved in farming, livestock or fishing", t: "check" }, { n: "senior", l: "I'm a senior citizen", t: "check" }, { n: "pwd", l: "I'm a person with disability", t: "check" }, { n: "solo", l: "I'm a solo parent", t: "check" }])}`,
    () => `<h2>Voluntary information</h2><div class="notice green">${X.icon("shield-check")}<span>Every question on this step is optional. Your answers are confidential, seen only by authorized staff, and never affect your access to services, documents or assistance.</span></div>
      ${F([{ n: "gender", l: "Gender identity", t: "chips", o: ["Man", "Woman", "Transgender Man", "Transgender Woman", "Non-binary", "Other (self-describe)", "Prefer not to say"], optional: 1, span: "all", hint: "Gender identity is recorded separately from sex. LGBTQ+ residents may self-identify here." }, { n: "religion", l: "Religion", t: "select", o: ["Roman Catholic", "Christian", "Islam", "Iglesia ni Cristo", "Indigenous / Traditional Beliefs", "Other", "Prefer not to say"], optional: 1 }, { n: "ip", l: "Do you belong to an indigenous people or tribe?", t: "select", o: ["Yes", "No", "Prefer not to say"], optional: 1 }, { n: "tribe", l: "Tribe / indigenous group", t: "select", o: [...D.TRIBES, "Other"], optional: 1 }])}`,
    () => `<h2>Voter information</h2><p class="muted small">Recorded separately from residency for population profiling. We never ask who you vote for or your party.</p>${F([{ n: "voter", l: "Are you a registered voter?", t: "chips", o: ["Yes", "No", "Not sure"], span: "all" }, { n: "vloc", l: "Where are you registered?", t: "select", o: ["Barangay Southern Davao", "Another barangay in Panabo City", "Another city or municipality", "Another province", "I don't know"], optional: 1, span: 2 }])}<div class="notice gold">${X.icon("info")}<span>Staff will verify this with official COMELEC records. Until then it's shown as "unverified".</span></div>`,
    () => {
      const d = { ...saved, ...X.formData(document.getElementById("rf")) };
      const row = (k, v) => `<div><span class="k">${k}</span><span class="v">${X.esc(v || "—")}</span></div>`;
      return `<h2>Review your registration</h2>
      <div class="form-section"><h3>Personal</h3><div class="kv">${row("Name", [d.first, d.middle, d.last, d.suffix].filter(Boolean).join(" "))}${row("Date of birth", X.fmtDate(d.dob))}${row("Sex", d.sex)}${row("Civil status", d.civil)}${row("Mobile", d.mobile)}${row("Email", d.email)}</div></div>
      <div class="form-section"><h3>Address</h3><div class="kv">${row("Address", d.house && `${d.house} ${d.street}`)}${row("Purok", d.purok)}${row("Living here since", X.fmtDate(d.since))}${row("Household", d.hhRole)}</div></div>
      <div class="form-section"><h3>Livelihood & voter</h3><div class="kv">${row("Education", d.edu)}${row("Employment", d.emp)}${row("Registered voter", d.voter)}${row("Registered at", d.vloc)}</div></div>
      <label class="check"><input type="checkbox" id="consent" required><span>I confirm this information is true, and I agree to its processing by Barangay Southern Davao for barangay services under the Data Privacy Act of 2012. I understand my registration still has to be verified.</span></label>`;
    },
  ];

  const keep = () => { Object.assign(saved, X.formData(document.getElementById("rf"))); };
  function draw() {
    document.getElementById("steps").innerHTML = STEPS.map((s, i) => `<li class="${i < step ? "done" : i === step ? "on" : ""}"${i === step ? ' aria-current="step"' : ""}><span>${s}</span></li>`).join("");
    body.innerHTML = views[step]();
    document.getElementById("back").style.visibility = step ? "visible" : "hidden";
    document.getElementById("next").innerHTML = step === STEPS.length - 1 ? `${X.icon("send")}Submit registration` : `Continue${X.icon("arrow-right")}`;
    X.paint();
    document.getElementById("steps").children[step].scrollIntoView({ block: "nearest", inline: "center" });
  }
  document.getElementById("rf").onsubmit = (e) => {
    e.preventDefault();
    if (!X.validate(body)) return;
    if (step === 0) { const pw = body.querySelector("[name=pw]"), pw2 = body.querySelector("[name=pw2]"); const weak = !/^(?=.*\d)(?=.*[^\w\s]).{10,}$/.test(pw.value); pw.closest(".field").classList.toggle("invalid", weak); pw2.closest(".field").classList.toggle("invalid", !weak && pw.value !== pw2.value); if (weak || pw.value !== pw2.value) return; }
    if (step === STEPS.length - 1) { if (!document.getElementById("consent").checked) { X.toast("Please confirm the declaration", "Tick the box to submit.", "err"); return; } return done(); }
    keep(); step++; draw(); window.scrollTo({ top: 0, behavior: "smooth" });
  };
  document.getElementById("back").onclick = () => { keep(); step--; draw(); };
  function done() {
    Object.keys(saved).forEach((k) => delete saved[k]);
    document.querySelector("main .wrap").innerHTML = `<div class="panel"><div class="panel-b" style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:16px;padding:clamp(28px,6vw,56px)"><span class="stamp gold" style="font-size:20px">RECEIVED</span><h1>Registration submitted</h1><p class="muted" style="max-width:52ch">Your tracking number is <b style="color:var(--ink)">REG-2026-0418</b>. Barangay staff will verify your residency within 3 working days. We'll text and email you when it's done.</p><div class="timeline" style="text-align:left;margin-top:8px"><div class="tl done"><b>Submitted</b><small>Today</small></div><div class="tl now"><b>Residency verification</b><small>Staff may contact you or visit your address</small></div><div class="tl"><b>Approved & linked to household</b><small>Then you can request documents online</small></div></div><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><a class="btn" href="index.html">Back to home</a><a class="btn primary" href="portal.html">Go to resident portal</a></div></div></div>`;
    window.scrollTo({ top: 0 });
  }
  draw();
})();
