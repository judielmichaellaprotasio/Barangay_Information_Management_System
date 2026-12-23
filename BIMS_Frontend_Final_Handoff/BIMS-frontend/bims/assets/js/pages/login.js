/* Personnel sign in.
   Prototype: any email and password are accepted, and the role chosen here decides
   what the workspace shows. It starts the same test session the team baseline uses
   (staff-session.js), so idle timeout, logout and permission checks behave the same.
   The backend must replace this with real sign-in and server-side authorization.
   Residents don't have accounts: they use the public forms. */
(function () {
  const { ui: X, data: D, residentWorkflow: W, staffSession: A } = BIMS;
  const params = new URLSearchParams(location.search);
  const messages = {
    required: "Sign in to open the staff workspace.",
    expired: "Your session expired after 30 minutes without activity. Sign in again to continue.",
    unavailable: "This staff session is no longer available. Sign in again.",
    logout: "You have been signed out."
  };
  const notice = Object.hasOwn(messages, params.get("reason")) ? messages[params.get("reason")] : "";
  const next = A.target(params.get("next"));

  document.body.innerHTML = `
  <div class="auth-wrap">
    <aside class="auth-art">
      <a class="brand" href="index.html" style="padding:0;color:#fffaf2">${X.seal()}<span><b>${X.esc("Barangay " + D.BARANGAY.name)}</b><small>Information Management System</small></span></a>
      <div class="hide-m staff-auth-copy">
        <h1>One record for every resident, household and request.</h1>
        <p>For barangay personnel and officials only. What you can see depends on your role.</p>
      </div>
      <div class="staff-auth-waves" aria-hidden="true">${X.waves("auth")}</div>
    </aside>
    <main class="auth-form" style="position:relative"><div class="auth-home"><a class="btn" href="index.html" aria-label="Back to home page">${X.icon("house")}<span>Back to home</span></a></div><div style="position:fixed;top:14px;right:14px;z-index:5;background:var(--panel);border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow)">${X.themeBtn()}</div>
      <div class="auth-card" id="card"></div>
    </main>
  </div>`;

  const card = document.getElementById("card");
  const ROLE_ICON = { super: "server-cog", admin: "user-cog", secretary: "file-text", staff: "users", official: "badge-check" };
  const ROLE_OPTS = Object.entries(X.ROLES).map(([k, r]) => [k, r.label, ROLE_ICON[k] || "user"]);
  const LABEL = Object.fromEntries(ROLE_OPTS.map(([k, l]) => [k, l]));
  const accountRole = (u) => u.roleKey || ({ Administrator: "admin", Secretary: "secretary", Official: "official" }[u.role] || "staff");
  const findAccount = email => W.censusPersonnel().find(u => u.email?.trim().toLowerCase() === email.toLowerCase());
  let pick = X.store.get("bims-last-role", "");
  if (!LABEL[pick]) pick = "";

  function finishSignIn(role,acct,email) {
    try {
      const current=findAccount(email);
      if(current?.id!==acct?.id||current&&(current.status!=="Active"||accountRole(current)!==role)){
        throw Error("The personnel account changed or is unavailable. Start sign-in again.");
      }
      A.start(role,acct?.id||"",email);
      X.store.set("bims-last-role",role);
      location.replace(next);
    } catch(error) {
      const message=card.querySelector('[role=alert]');
      if(message)message.textContent=error.message;
      else X.toast('Sign-in unavailable',error.message,'err');
    }
  }

  const draw = () => {
    card.innerHTML = `
      <div><h2 style="font-size:28px">Sign in</h2><p class="muted" style="margin-top:6px">For barangay personnel and officials.</p></div>
      ${notice ? `<p class="notice">${X.icon("info")}<span>${X.esc(notice)}</span></p>` : ""}
      <form id="lf" novalidate style="display:flex;flex-direction:column;gap:16px">
        <div class="field" role="radiogroup" aria-labelledby="roleLbl"><span class="label" id="roleLbl">Sign in as<span class="req" aria-hidden="true">*</span></span><div class="chips">${ROLE_OPTS.map(([k, l, i]) => `<label class="chip-opt"><input type="radio" name="role" value="${k}"${k === pick ? " checked" : ""}><span>${X.icon(i)}${X.esc(l)}</span></label>`).join("")}</div><span class="hint" id="roleHint"></span><span class="err" id="roleErr">Choose your role.</span></div>
        ${X.fields([{ n: "email", l: "Work email or username", t: "text", req: 1, ph: "name@barangay.gov.ph" }])}
        <div class="field"><label for="pw">Password</label><div style="position:relative"><input class="input" id="pw" name="pw" type="password" required autocomplete="current-password" style="padding-right:48px"><button type="button" class="btn ghost sm icon" id="eye" style="position:absolute;right:4px;top:5px" aria-label="Show password">${X.icon("eye")}</button></div><span class="err">Enter your password.</span></div>
        <div id="msg" role="alert"></div>
        <button class="btn primary" style="min-height:48px">${X.icon("log-in")}Sign in</button>
      </form>
      <p class="small muted" style="text-align:center">Prototype sign-in: nothing is checked against a server. Personnel accounts will be created by the Barangay Admin once the backend is connected.</p>
      <div class="notice">${X.icon("info")}<span>Residents don't need to sign in. <a href="request-document.html">Request a document</a>, <a href="register.html">submit resident information</a> or <a href="track-request.html">track a request</a>.</span></div>`;
    X.paint();
    const hint = card.querySelector("#roleHint");
    const showHint = () => { hint.textContent = pick ? `You'll sign in as ${LABEL[pick]}. For now, any email and password will work.` : "Choose a role. For now, any email and password will work."; };
    card.querySelectorAll("[name=role]").forEach((r) => r.addEventListener("change", () => { pick = r.value; card.querySelector("#roleErr").closest(".field").classList.remove("invalid"); showHint(); }));
    showHint();
    card.querySelector("#eye").onclick = () => { const p = card.querySelector("#pw"); const show = p.type === "password"; p.type = show ? "text" : "password"; card.querySelector("#eye").setAttribute("aria-label", show ? "Hide password" : "Show password"); };
    card.querySelector("#lf").onsubmit = (e) => {
      e.preventDefault();
      const roleOk = Boolean(pick);
      card.querySelector("#roleErr").closest(".field").classList.toggle("invalid", !roleOk);
      if (!X.validate(card) || !roleOk) { if (!roleOk) card.querySelector("[name=role]").focus(); return; }
      const email = card.querySelector("[name=email]").value.trim();
      // A saved account is bound to its own status, role and permissions.
      const acct = findAccount(email);
      if(acct&&acct.status!=="Active"){
        card.querySelector("#msg").textContent="This personnel account is unavailable.";
        return;
      }
      const role = acct ? accountRole(acct) : pick;
      if (acct && role !== pick) {
        card.querySelector("#msg").innerHTML = `<p class="notice warn">${X.icon("triangle-alert")}<span>${X.esc(acct.email)} is a ${X.esc(LABEL[role] || role)} account. Choose that role to continue.</span></p>`;
        X.paint(); return;
      }
      const complete=()=>finishSignIn(role,acct,email);
      if (role === "super" || role === "admin" || role === "secretary") mfa(complete); else complete();
    };
  };

  function mfa(complete) {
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
    card.querySelector("#mf").onsubmit = (e) => { e.preventDefault(); if (ins.some((x) => !x.value)) { X.toast("Enter all 6 digits", "", "err"); return; } complete(); };
  }
  if(A.read().status==='active'&&X.role){
    card.innerHTML='<h2>Personnel session is active</h2><p>Return to the workspace or choose to sign in as a different account.</p>'+
      '<div class="workflow-actions"><a class="btn primary" href="'+X.esc(next)+'">Return to staff workspace</a>'+
      '<button type="button" class="btn" id="switch-account">Use a different account</button></div>';
    card.querySelector('#switch-account').onclick=draw;
    X.paint();
  }else draw();
})();
