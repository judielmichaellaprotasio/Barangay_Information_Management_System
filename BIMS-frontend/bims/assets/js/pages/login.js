/* Sign in — residents and barangay personnel (with MFA step for privileged roles) */
(function () {
  const { ui: X } = BIMS;
  X.store.set("bims-user", null); // opening the sign-in page signs the current user out
  const asResident = new URLSearchParams(location.search).get("as") === "resident";
  document.body.innerHTML = `
  <div class="auth-wrap">
    <aside class="auth-art">
      <a class="brand" href="index.html" style="padding:0;color:#fffaf2">${X.seal()}<span><b>Barangay Southern Davao</b><small>Information Management System</small></span></a>
      <div class="hide-m" style="max-width:440px;position:relative;z-index:1">
        <h1 style="font-size:clamp(28px,3.4vw,42px);line-height:1.08;color:#fff">One record for every resident, household and request.</h1>
        <p style="color:#cfdde7;margin-top:14px">Staff, officials and residents sign in here. What you can see depends on your role.</p>
      </div>
      <div style="position:absolute;inset:auto 0 0 0;height:38%;pointer-events:none" aria-hidden="true">${X.waves("auth")}</div>
    </aside>
    <main class="auth-form"><div style="position:fixed;top:14px;right:14px;z-index:5;background:var(--panel);border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow)">${X.themeBtn()}</div>
      <div class="auth-card" id="card"></div>
    </main>
  </div>`;

  const card = document.getElementById("card");
  let tab = asResident ? "resident" : "staff";
  const draw = () => {
    card.innerHTML = `
      <div><h2 style="font-size:28px">Sign in</h2><p class="muted" style="margin-top:6px">${tab === "staff" ? "For barangay personnel and officials." : "For registered residents of Southern Davao."}</p></div>
      <div class="tabs" style="padding:0" role="tablist"><button role="tab" data-t="staff" class="${tab === "staff" ? "on" : ""}">${X.icon("building-2")}Barangay personnel</button><button role="tab" data-t="resident" class="${tab === "resident" ? "on" : ""}">${X.icon("user")}Resident</button></div>
      <form id="lf" novalidate style="display:flex;flex-direction:column;gap:16px">
        ${X.fields([{ n: "email", l: tab === "staff" ? "Work email" : "Email or mobile number", t: tab === "staff" ? "email" : "text", req: 1, ph: tab === "staff" ? "name@barangay.gov.ph" : "Email or 09XXXXXXXXX" }])}
        <div class="field"><label for="pw">Password</label><div style="position:relative"><input class="input" id="pw" name="pw" type="password" required autocomplete="current-password" style="padding-right:48px"><button type="button" class="btn ghost sm icon" id="eye" style="position:absolute;right:4px;top:5px" aria-label="Show password">${X.icon("eye")}</button></div><span class="err">Enter your password.</span></div>
        ${tab === "staff" ? `<div class="field"><label for="as">Preview as</label><select class="input" id="as">${Object.entries(X.ROLES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select><span class="hint">Prototype only: used when the email isn't a registered personnel account. Remove once real accounts are connected.</span></div>` : ""}
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><label class="check"><input type="checkbox" checked><span>Keep me signed in on this device</span></label><a href="#" id="forgot" style="font-size:14px;font-weight:600">Forgot password?</a></div>
        <div id="msg"></div>
        <button class="btn primary" style="min-height:48px">${X.icon("log-in")}Sign in</button>
      </form>
      ${tab === "resident" ? `<p class="muted" style="text-align:center">New to the online portal? <a href="register.html" style="font-weight:650">Register as a resident</a></p>` : `<p class="small muted" style="text-align:center">Accounts are created by the barangay administrator. Protected by HTTPS, multi-factor authentication and session timeouts.</p>`}`;
    X.paint();
    card.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => { tab = b.dataset.t; draw(); }));
    card.querySelector("#eye").onclick = (e) => { const p = card.querySelector("#pw"); p.type = p.type === "password" ? "text" : "password"; };
    card.querySelector("#forgot").onclick = (e) => { e.preventDefault(); X.toast("Reset link sent", "Check your email for instructions."); };
    card.querySelector("#lf").onsubmit = (e) => {
      e.preventDefault();
      if (!X.validate(card)) return;
      if (tab === "resident") { location.href = "portal.html"; return; }
      const email = card.querySelector("[name=email]").value.trim();
      const acct = BIMS.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (acct && acct.status !== "Active") { card.querySelector("#msg").innerHTML = `<div class="notice red">${X.icon("lock")}<span>This account is ${acct.status.toLowerCase()}. Contact the barangay administrator.</span></div>`; X.paint(); return; }
      const ROLE_OF = { "Super Administrator": "super", Administrator: "admin", Secretary: "secretary", Staff: "staff", Official: "official" };
      const role = acct ? ROLE_OF[acct.role] : card.querySelector("#as").value;
      X.store.set("bims-user", { email });
      X.store.set("bims-role", role);
      if (role === "super" || role === "admin" || role === "secretary") mfa(); else location.href = "dashboard.html";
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
