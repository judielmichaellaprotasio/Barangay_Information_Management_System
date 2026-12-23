/* Personnel sign in.
   LIVE: credentials are checked against the BIMS backend (POST /api/auth/login).
   The server decides the account's role (mapped to the workspace role key) and
   issues the session cookie + CSRF token. The client-side test session
   (staff-session.js) is still started so idle timeout, logout and permission
   checks keep working in the workspace pages. Residents don't have accounts:
   they use the public forms. */
(function () {
  const { ui: X, data: D, residentWorkflow: W, staffSession: A } = BIMS;
  // Backend role -> workspace role key (server is the authority).
  const ROLE_MAP = { super_admin: "super", system_admin: "super", barangay_admin: "admin", secretary: "secretary", official: "official", staff: "staff" };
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

  // LIVE sign-in: POST /api/auth/login. On success the server has set the
  // BIMSSID session cookie and returned roles + CSRF token. The workspace
  // role comes from the SERVER's role assignment, not the radio chip.
  async function serverSignIn(username, password, chosenRole) {
    let res, payload;
    try {
      res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username: username, password: password })
      });
      payload = await res.json();
    } catch (e) {
      throw Error("Cannot reach the sign-in service. Is the backend running?");
    }
    if (!res.ok || !payload || !payload.ok) {
      const msg = (payload && payload.error && payload.error.message) || "Invalid username or password.";
      if (res.status === 429) throw Error("Too many attempts. Wait a few minutes and try again.");
      if (res.status === 0) throw Error("Cannot reach the sign-in service.");
      throw Error(msg);
    }
    const d = payload.data;
    // The server's role is authoritative — ignore the chip if they differ.
    const serverRole = ROLE_MAP[d.roles && d.roles[0]] || "staff";
    if (chosenRole && serverRole !== chosenRole) {
      throw Error("WRONG_ROLE:" + serverRole);
    }
    // Stash CSRF for later mutating calls + the live-data bridge.
    try {
      sessionStorage.setItem("bims-csrf", d.csrf);
      sessionStorage.setItem("bims-staff", JSON.stringify({
        staffId: d.staff_id, username: d.username, fullName: d.full_name,
        roles: d.roles, permissions: d.permissions
      }));
    } catch (e) { /* private mode: session still works, CSRF retried per call */ }
    return serverRole;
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
      <p class="small muted" style="text-align:center">LIVE sign-in: credentials are verified by the BIMS backend. Your workspace role is assigned by the server.</p>
      <div class="notice">${X.icon("info")}<span>Residents don't need to sign in. <a href="request-document.html">Request a document</a>, <a href="register.html">submit resident information</a> or <a href="track-request.html">track a request</a>.</span></div>`;
    X.paint();
    const hint = card.querySelector("#roleHint");
    const showHint = () => { hint.textContent = pick ? `You'll sign in as ${LABEL[pick]}. For now, any email and password will work.` : "Choose a role. For now, any email and password will work."; };
    card.querySelectorAll("[name=role]").forEach((r) => r.addEventListener("change", () => { pick = r.value; card.querySelector("#roleErr").closest(".field").classList.remove("invalid"); showHint(); }));
    showHint();
    card.querySelector("#eye").onclick = () => { const p = card.querySelector("#pw"); const show = p.type === "password"; p.type = show ? "text" : "password"; card.querySelector("#eye").setAttribute("aria-label", show ? "Hide password" : "Show password"); };
    card.querySelector("#lf").onsubmit = async (e) => {
      e.preventDefault();
      const roleOk = Boolean(pick);
      card.querySelector("#roleErr").closest(".field").classList.toggle("invalid", !roleOk);
      if (!X.validate(card) || !roleOk) { if (!roleOk) card.querySelector("[name=role]").focus(); return; }
      const username = card.querySelector("[name=email]").value.trim();
      const password = card.querySelector("#pw").value;
      const btn = card.querySelector('button[type=submit], #lf button:not([type=button])');
      if (btn) btn.disabled = true;
      card.querySelector("#msg").textContent = "";
      try {
        const serverRole = await serverSignIn(username, password, pick);
        // Server accepted. Start the workspace session under the server's role.
        A.start(serverRole, "", username);
        X.store.set("bims-last-role", serverRole);
        location.replace(next);
      } catch (err) {
        if (btn) btn.disabled = false;
        const m = String(err.message || err);
        if (m.startsWith("WRONG_ROLE:")) {
          const real = m.slice("WRONG_ROLE:".length);
          card.querySelector("#msg").innerHTML = `<p class="notice warn">${X.icon("triangle-alert")}<span>This account signs in as ${X.esc(LABEL[real] || real)}. Choose that role and try again.</span></p>`;
          X.paint();
        } else {
          card.querySelector("#msg").textContent = m;
        }
      }
    };
  };

  if(A.read().status==='active'&&X.role){
    card.innerHTML='<h2>Personnel session is active</h2><p>Return to the workspace or choose to sign in as a different account.</p>'+
      '<div class="workflow-actions"><a class="btn primary" href="'+X.esc(next)+'">Return to staff workspace</a>'+
      '<button type="button" class="btn" id="switch-account">Use a different account</button></div>';
    card.querySelector('#switch-account').onclick=draw;
    X.paint();
  }else draw();
})();
