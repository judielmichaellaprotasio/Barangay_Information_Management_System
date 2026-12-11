/* User & Access Management — Module 16 */
(function () {
  const { ui: X, data: D } = BIMS;
  const page = X.shell({ page: "users", title: "Users & roles", crumbs: ["Administration", "Users & roles"], sub: X.can("allbrgy") ? "Manage accounts for every barangay. Barangay accounts can only see their own barangay; Super Admin accounts can see all of them." : "Role-based access control: each account only gets the functions its responsibilities require.", actions: `<button class="btn primary" id="newBtn">${X.icon("user-plus")}Create account</button>` });
  if (!page) return;
  const Us = D.users;
  const PERMS = [
    ["View dashboard", "dashboard"], ["Resident records", "residents"], ["Voter information", "voters"], ["Households & properties", "households"], ["Businesses & farmers", "businesses"],
    ["Special population (restricted)", "special"], ["Census", "census"], ["Life events", "life-events"], ["Document requests", "documents"], ["Incidents & blotter", "blotter"],
    ["Reports", "reports"], ["Sensitive fields", "sensitive"], ["Approve & verify", "approve"], ["Manage users", "users"], ["Audit & security", "audit"], ["System & backups", "system"], ["View all barangays", "allbrgy"],
  ];
  const roleKeys = ["super", "admin", "secretary", "staff", "official"];

  page.innerHTML = `
  <section class="stats">
    ${X.stat({ l: "Active accounts", v: Us.filter((u) => u.status === "Active").length, i: "user-check", tone: "green" })}
    ${X.stat({ l: "Privileged with MFA", v: `${Us.filter((u) => ["Administrator", "Secretary"].includes(u.role) && u.mfa).length}/${Us.filter((u) => ["Administrator", "Secretary"].includes(u.role)).length}`, i: "smartphone", d: "Required for privileged roles" })}
    ${X.stat({ l: "Locked", v: Us.filter((u) => u.status === "Locked").length, i: "lock", tone: "red", d: "After failed sign-in attempts" })}
    ${X.stat({ l: "Deactivated", v: Us.filter((u) => u.status === "Deactivated").length, i: "user-x", tone: "violet" })}
  </section>
  <section class="panel" id="tbl"></section>
  <section class="panel">
    <div class="panel-h"><div><h2>Permission matrix</h2><p>Residents use the portal and can only see their own records.</p></div><button class="btn sm" id="saveP">Save permissions</button></div>
    <div class="table-wrap"><table class="t matrix"><thead><tr><th>Permission</th>${roleKeys.map((k) => `<th>${X.ROLES[k].label}</th>`).join("")}</tr></thead><tbody>
      ${PERMS.map(([l, p]) => `<tr><td>${l}</td>${roleKeys.map((k) => `<td><input type="checkbox" aria-label="${l} for ${X.ROLES[k].label}" ${X.ROLES[k].perms.includes(p) ? "checked" : ""} ${k === "super" ? "disabled" : ""}></td>`).join("")}</tr>`).join("")}
    </tbody></table></div>
  </section>`;

  const tbl = X.table(document.getElementById("tbl"), {
    rows: Us, keys: ["name", "email", "role"], ph: "Search name or email",
    tabs: { k: "role", o: [...(X.multi ? ["Super Administrator"] : []), "Administrator", "Secretary", "Staff", "Official"] },
    filters: X.multi ? [{ k: "barangay", l: "Barangay", o: ["All barangays", ...D.BARANGAYS.map((b) => b.name)] }] : [],
    cols: [
      { k: "name", l: "User", lead: true, r: (u) => X.person(u.name, u.email) },
      ...(X.multi ? [{ k: "barangay", l: "Barangay", r: (u) => (u.barangay === "All barangays" ? `<span class="badge b-violet plain">All barangays</span>` : `<span class="badge b-blue plain">${X.esc(u.barangay.replace(" (Poblacion)", ""))}</span>`) }] : []),
      { k: "role", l: "Role", r: (u) => `<span class="badge ${u.role === "Super Administrator" ? "b-violet" : u.role === "Administrator" ? "b-red" : u.role === "Secretary" ? "b-blue" : u.role === "Official" ? "b-gold" : "b-grey"} plain">${u.role}</span>` },
      { k: "mfa", l: "MFA", r: (u) => (u.mfa ? `<span class="badge b-green plain">On</span>` : `<span class="badge b-grey plain">Off</span>`) },
      { k: "last", l: "Last sign-in", hide: 1, r: (u) => `<span class="mono">${u.last}</span>` },
      { k: "status", l: "Status", r: (u) => X.badge(u.status) },
    ],
    onRow: edit,
  });

  function edit(u) {
    const m = X.modal({ title: u ? u.name : "Create account", sub: u ? u.email : "A temporary password is emailed; the user must change it on first sign-in.",
      body: `<div class="grid-form">${X.fields([{ n: "name", l: "Full name", req: 1, v: u?.name, span: 2 }, { n: "email", l: "Email", t: "email", req: 1, v: u?.email, span: 2 }, { n: "role", l: "Role", t: "select", o: [...(X.can("allbrgy") ? ["Super Administrator"] : []), "Administrator", "Secretary", "Staff", "Official"], req: 1, v: u?.role }, ...(X.can("allbrgy") ? [{ n: "barangay", l: "Barangay", t: "select", o: ["All barangays", ...D.BARANGAYS.map((b) => b.name)], req: 1, v: u?.barangay || (X.multi ? "" : X.scope), hint: "Barangay accounts only see their own barangay's records." }] : []), { n: "status", l: "Account status", t: "select", o: ["Active", "Locked", "Deactivated"], v: u?.status || "Active" }, { n: "mfa", l: "Require multi-factor authentication", t: "check", v: u?.mfa, span: "all" }])}</div>`,
      foot: `${u ? `<button class="btn" id="reset">${X.icon("key-round")}Reset password</button>` : ""}<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">${u ? "Save changes" : "Create account"}</button>` });
    m.$("#reset")?.addEventListener("click", () => X.toast("Password reset link sent", u.email));
    m.$("#ok").onclick = () => {
      if (!X.validate(m.el)) return;
      const d = X.formData(m.el);
      if (["Super Administrator", "Administrator", "Secretary"].includes(d.role) && !d.mfa) { X.toast("MFA is required for privileged roles", "Turn on multi-factor authentication for this account.", "err"); return; }
      if (u) Object.assign(u, d); else Us.push({ id: `USR-0${Us.length + 1}`, barangay: X.multi ? "All barangays" : X.scope, ...d, last: "Never" });
      m.close(); tbl.render(); X.toast(u ? "Account updated" : "Account created", "The change was recorded in the audit log.");
    };
  }
  document.getElementById("newBtn").onclick = () => edit(null);
  document.getElementById("saveP").onclick = () => X.toast("Permissions saved", "Changes apply at each user's next sign-in.");
})();
