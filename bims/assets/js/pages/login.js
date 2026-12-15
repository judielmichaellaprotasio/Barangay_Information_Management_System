/* Sign in — barangay personnel only (with MFA step for privileged roles).
   Residents don't have accounts: they use the public request, household and tracking forms. */
(function () {
  const { ui: X } = BIMS;
  X.store.set("bims-user", null); // opening the sign-in page signs the current user out
  document.body.innerHTML = `
  <div class="auth-wrap">
    <aside class="auth-art">
      <a class="brand" href="index.html" style="padding:0;color:#fffaf2">${X.seal()}<span><b>Barangay Southern Davao</b><small>Information Management System</small></span></a>
      <div class="hide-m" style="max-width:440px;position:relative;z-index:1">
        <h1 style="font-size:clamp(28px,3.4vw,42px);line-height:1.08;color:#fff">One record for every resident, household and request.</h1>
        <p style="color:#d3e6d8;margin-top:14px">For barangay personnel and officials only. What you can see depends on your role.</p>
      </div>
      <div style="position:absolute;inset:auto 0 0 0;height:38%;pointer-events:none" aria-hidden="true">${X.waves("auth")}</div>
    </aside>
    <main class="auth-form" style="position:relative"><div class="auth-home"><a class="btn" href="index.html" aria-label="Back to home page">${X.icon("house")}<span>Back to home</span></a></div><div style="position:fixed;top:14px;right:14px;z-index:5;background:var(--panel);border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow)">${X.themeBtn()}</div>
      <div class="auth-card" id="card"></div>
    </main>
  </div>`;

  const card = document.getElementById("card");
  // Role options on the sign-in form. The chosen role must match the account's own role.
  const ROLE_OPTS = [["admin", "Barangay Admin", "user-cog"], ["secretary", "Secretary", "file-text"], ["staff", "Staff", "users"], ["official", "Official", "badge-check"]];
  const ROLE_NAME = { admin: "Administrator", secretary: "Secretary", staff: "Staff", official: "Official" };
  const LABEL = Object.fromEntries(ROLE_OPTS.map(([k, l]) => [k, l]));
  let pick = X.store.get("bims-last-role", "");
  const sample = (k) => BIMS.data.users.find((u) => u.role === ROLE_NAME[k] && u.status === "Active");
  const tab = "staff";
  const draw = () => {
    card.innerHTML = `
      <div><h2 style="font-size:28px">Sign in</h2><p class="muted" style="margin-top:6px">For barangay personnel and officials.</p></div>
      <form id="lf" novalidate style="display:flex;flex-direction:column;gap:16px">
        ${tab === "staff" ? `<div class="field" role="radiogroup" aria-labelledby="roleLbl"><span class="label" id="roleLbl">Sign in as<span class="req" aria-hidden="true">*</span></span><div class="chips">${ROLE_OPTS.map(([k, l, i]) => `<label class="chip-opt"><input type="radio" name="role" value="${k}"${k === pick ? " checked" : ""}><span>${X.icon(i)}${l}</span></label>`).join("")}</div><span class="hint" id="roleHint"></span><span class="err" id="roleErr">Choose your role.</span></div>` : ""}
        ${X.fields([{ n: "email", l: tab === "staff" ? "Work email" : "Email or mobile number", t: "text", req: 1, ph: tab === "staff" ? "name@barangay.gov.ph" : "Email or 09XXXXXXXXX" }])}
        <div class="field"><label for="pw">Password</label><div style="position:relative"><input class="input" id="pw" name="pw" type="password" required autocomplete="current-password" style="padding-right:48px"><button type="button" class="btn ghost sm icon" id="eye" style="position:absolute;right:4px;top:5px" aria-label="Show password">${X.icon("eye")}</button></div><span class="err">Enter your password.</span></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><label class="check"><input type="checkbox" checked><span>Keep me signed in on this device</span></label><a href="#" id="forgot" style="font-size:14px;font-weight:600">Forgot password?</a></div>
        <div id="msg"></div>
        <button class="btn primary" style="min-height:48px">${X.icon("log-in")}Sign in</button>
      </form>
      <p class="small muted" style="text-align:center">Personnel accounts are created by the Barangay Admin. Protected by HTTPS, multi-factor authentication and session timeouts.</p>
      <div class="notice">${X.icon("info")}<span>Residents don't need to sign in. <a href="request.html">Request a document</a>, <a href="register.html">fill up the household form</a> or <a href="track-request.html">track a request</a>.</span></div>`;
    X.paint();
    const hint = card.querySelector("#roleHint");
    const showHint = () => { if (hint) hint.textContent = pick ? `You'll sign in as ${LABEL[pick]}. For now, any email and password will work.` : "Choose a role. For now, any email and password will work."; };
    card.querySelectorAll("[name=role]").forEach((r) => r.addEventListener("change", () => { pick = r.value; card.querySelector("#roleErr").closest(".field").classList.remove("invalid"); showHint(); }));
    showHint();
    card.querySelector("#eye").onclick = (e) => { const p = card.querySelector("#pw"); p.type = p.type === "password" ? "text" : "password"; };
    card.querySelector("#forgot").onclick = (e) => { e.preventDefault(); X.toast("Reset link sent", "Check your email for instructions."); };
    card.querySelector("#lf").onsubmit = (e) => {
      e.preventDefault();
      if (!X.validate(card)) return;
      if (!pick) { const f = card.querySelector("#roleErr").closest(".field"); f.classList.add("invalid"); f.querySelector("input").focus(); return; }
      const email = card.querySelector("[name=email]").value.trim();
      // Prototype: any email and password are accepted. The chosen role decides what the user can see.
      const role = pick;
      X.store.set("bims-last-role", pick);
      X.store.set("bims-user", { email, role });
      if (role === "admin" || role === "secretary") mfa(); else location.href = "dashboard.html";
    };
  };

  function mfa() {
    card.innerHTML = `<div><span class="avatar lg blue" style="margin-bottom:16px">${X.icon("smartphone")}</span><h2 style="font-size:26px">Enter your verification code</h2><p class="muted" style="margin-top:6px">Privileged accounts need a second step. Open your authenticator app and enter the 6-digit code.</p></div>
      <form id="mf" style="display:flex;flex-direction:column;gap:18px"><div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px" id="otp">${Array.from({ length: 6 }, (_, i) => `<input class="input" inputmode="numeric" maxlength="1" aria-label="Digit ${i + 1}" style="text-align:center;font-size:22px;font-weight:700;padding:0;min-height:56px">`).join("")}</div>
      <p class="small muted">Prototype: any 6 digits will work.</p>
      <button class="btn primary" style="min-height:48px">Verify and continue</button><button type="button" class="btn ghost" id="back">Use a different account</button></form>`;
    X.paint();
    const ins = [...card.querySelectorAll("#otp input")];
    ins[0].focus();
    ins.forEach((inp, i) => {
      inp.addEventListener("input", () => { inp.value = inp.value.replace(/\D/g, ""); if (inp.value && ins[i + 1]) ins[i + 1].focus(); });
      inp.addEventListener("keydown", (e) => { if (e.key === "Backspace" && !inp.value && ins[i - 1]) ins[i - 1].focus(); });
      inp.addEventListener("paste", (e) => { const t = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6); if (t) { e.preventDefault(); t.split("").forEach((c, k) => ins[k] && (ins[k].value = c)); ins[Math.min(t.length, 5)].focus(); } });
    });
    card.querySelector("#back").onclick = draw;
    card.querySelector("#mf").onsubmit = (e) => { e.preventDefault(); if (ins.some((x) => !x.value)) { X.toast("Enter all 6 digits", "", "err"); return; } location.href = "dashboard.html"; };
  }
  draw();
})();
