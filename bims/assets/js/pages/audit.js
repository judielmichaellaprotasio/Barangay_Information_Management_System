/* Security & Access Monitoring — Module 17 */
(function () {
  const { ui: X, data: D } = BIMS;
  const page = X.shell({ page: "audit", title: "Security & audit log", crumbs: ["Administration", "Security & audit"], sub: "Who did what, when, and from where. Audit entries are append-only and cannot be edited.", actions: `<button class="btn" id="expBtn">${X.icon("download")}Export log</button>` });
  if (!page) return;
  const A = D.audit.map((a) => ({ ...a, type: { doc: "Documents", edit: "Records", sec: "Security", sync: "Sync", auth: "Accounts", sys: "System" }[a.kind] }));

  page.innerHTML = `
  <section class="stats">
    ${X.stat({ l: "Failed sign-ins (24 h)", v: 7, i: "shield-alert", tone: "red", d: "5 from one IP, blocked" })}
    ${X.stat({ l: "Access denied", v: 1, i: "shield-x", tone: "orange" })}
    ${X.stat({ l: "Restricted-field views", v: 4, i: "eye", tone: "violet" })}
    ${X.stat({ l: "Active sessions", v: 5, i: "monitor-smartphone", tone: "green", d: "Expire after 15 min idle" })}
  </section>
  <div class="grid g-main">
    <section class="panel" id="tbl"></section>
    <section class="panel" style="align-self:start"><div class="panel-h"><div><h2>Security alerts</h2></div></div>
      <div class="list">
        <div class="list-item"><span class="ico" style="background:var(--red-soft);color:var(--red)">${X.icon("shield-alert")}</span><span class="body"><b>Brute-force attempt blocked</b><br><small class="muted">5 failed sign-ins to the admin account from 112.198.77.4. IP rate-limited for 30 minutes.</small><div style="margin-top:8px;display:flex;gap:8px"><button class="btn sm" data-ack>Acknowledge</button><button class="btn sm danger" data-block>Block IP</button></div></span></div>
        <div class="list-item"><span class="ico" style="background:var(--gold-soft);color:var(--gold-ink)">${X.icon("user-x")}</span><span class="body"><b>Account locked</b><br><small class="muted">Liza Ybañez — too many failed attempts.</small></span></div>
        <div class="list-item"><span class="ico">${X.icon("smartphone")}</span><span class="body"><b>MFA off for 6 staff accounts</b><br><small class="muted">Recommended, not required, for staff roles.</small></span></div>
      </div>
      <div class="panel-b" style="border-top:1px solid var(--line)"><h3 style="margin-bottom:12px">Protections in place</h3><div class="chips">${["HTTPS", "Password hashing", "MFA for privileged roles", "Session expiry", "Rate limiting", "CSRF tokens", "XSS filtering", "Prepared statements", "Encrypted backups", "File-upload validation"].map((x) => `<span class="badge b-green plain">${x}</span>`).join("")}</div></div>
    </section>
  </div>`;

  X.table(document.getElementById("tbl"), {
    rows: A, keys: ["user", "action", "record", "ip"], ph: "Search user, action or record",
    tabs: { k: "type", o: ["Security", "Records", "Documents", "Accounts", "Sync", "System"] },
    pageSize: 8,
    cols: [
      { k: "t", l: "When", r: (a) => `<span class="mono">${a.t}</span>` },
      { k: "user", l: "User", lead: true, r: (a) => `<b>${X.esc(a.user)}</b><br><small class="muted">${X.esc(a.action)}</small>` },
      { k: "record", l: "Record affected" },
      { k: "ip", l: "IP / device", hide: 1, r: (a) => `<span class="mono">${a.ip}</span>` },
      { k: "result", l: "Result", r: (a) => X.badge(a.result) },
    ],
    onRow: (a) => X.modal({ title: a.action, sub: a.t, size: "sm", body: `<div class="kv"><div><span class="k">User</span><span class="v">${X.esc(a.user)}</span></div><div><span class="k">Record</span><span class="v">${X.esc(a.record)}</span></div><div><span class="k">IP / device</span><span class="v">${a.ip}</span></div><div><span class="k">Result</span><span class="v">${X.badge(a.result)}</span></div></div>${a.kind === "edit" ? `<div class="table-wrap" style="border:1px solid var(--line);border-radius:12px"><table class="t"><thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead><tbody><tr><td>contact</td><td><s>09171234567</s></td><td>09189876543</td></tr></tbody></table></div>` : ""}<p class="small muted">${X.icon("lock")} Entries are write-once and protected from modification.</p>` }),
  });
  page.addEventListener("click", (e) => { if (e.target.closest("[data-ack]")) X.toast("Alert acknowledged", ""); if (e.target.closest("[data-block]")) X.toast("IP blocked", "112.198.77.4 added to the deny list.", "warn"); });
  document.getElementById("expBtn").onclick = () => X.toast("Export prepared", "The export itself is also recorded in the log.");
})();
