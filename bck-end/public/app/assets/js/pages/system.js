/* System readiness page — backend services are not connected in this frontend prototype. */
(function () {
  const { ui: X } = BIMS;
  const page = X.shell({
    page: "system",
    title: "System Settings",
    crumbs: ["Administration", "System"],
    sub: "Status of connected services.",
    actions: "",
  });
  if (!page) return;

  const services = [
    ["Frontend interface", "Available", "The local frontend is available.", "green"],
    ["PHP application / API", "Not connected", "No server-side application or API endpoints are included.", "red"],
    ["MySQL database", "Not connected", "Data is held in the current browser session.", "red"],
    ["Authentication & MFA", "Not implemented", "Staff authentication is unavailable.", "gold"],
    ["Audit logging", "Not connected", "Local record history is available; protected server audit storage is not connected.", "gold"],
    ["Backup / restore & offline sync", "Not implemented", "No real backup files, encrypted local queue or synchronization service exists.", "gold"],
  ];

  page.innerHTML = `
    <section class="panel">
      <div class="panel-h"><div><h2>Service connection status</h2><p>Current availability</p></div><span class="badge b-gold">Backend not connected</span></div>
      <div class="panel-b">
        <div class="stats">
          ${services.map(([name, status, detail, tone]) => `<div class="stat"><div class="k"><span class="ico" style="background:var(--${tone === "green" ? "green" : tone === "red" ? "red" : "gold"}-soft);color:var(--${tone === "green" ? "green" : tone === "red" ? "red" : "gold-ink"})">${X.icon(tone === "green" ? "monitor-check" : tone === "red" ? "plug-zap" : "shield-alert")}</span>${X.esc(name)}</div><b>${X.esc(status)}</b><div class="d">${X.esc(detail)}</div></div>`).join("")}
        </div>
      </div>
    </section>
    <div class="grid g-2">
      <section class="panel">
        <div class="panel-h"><div><h2>Planned backup and recovery</h2><p>For the backend implementation phase</p></div></div>
        <div class="panel-b" style="display:flex;flex-direction:column;gap:12px">
          <div class="list">
            <div class="list-item"><span class="ico">${X.icon("database-backup")}</span><span class="body"><b>Automated database backup</b><br><small class="muted">To be implemented with encrypted storage and verified restore points.</small></span>${X.badge("Not implemented")}</div>
            <div class="list-item"><span class="ico">${X.icon("shield-check")}</span><span class="body"><b>Backup integrity checks</b><br><small class="muted">Define backup retention, access limits and scheduled restore tests.</small></span>${X.badge("Not implemented")}</div>
            <div class="list-item"><span class="ico">${X.icon("refresh-cw")}</span><span class="body"><b>Disaster recovery procedure</b><br><small class="muted">Set approved RPO/RTO targets and test the recovery process before live use.</small></span>${X.badge("Needs planning")}</div>
          </div>
        </div>
      </section>
      <section class="panel">
        <div class="panel-h"><div><h2>Planned offline collection</h2><p>Not available in this release</p></div></div>
        <div class="panel-b" style="display:flex;flex-direction:column;gap:12px">
          <p>Offline census collection must not be enabled until the team implements and tests secure local storage, device access controls, encryption, conflict review and authenticated synchronization.</p>
          <div class="notice gold">${X.icon("wifi-off")}<span>Offline entry and synchronization are unavailable.</span></div>
        </div>
      </section>
    </div>
    <section class="panel">
      <div class="panel-h"><div><h2>Before production deployment</h2><p>Required technical work</p></div></div>
      <div class="panel-b">
        <div class="grid g-2">
          ${[
            ["Server-side sign-in", "Individual staff accounts, password hashing, session security and MFA where required."],
            ["Role and permission checks", "Enforce access on every API endpoint and database operation, not only by hiding buttons."],
            ["Database and validation", "Approved schema, constraints, duplicate-review process, transactions and input validation."],
            ["Audit and privacy controls", "Access logs, change history, least privilege, privacy notice, retention rules and incident handling."],
            ["Backup and restore", "Encrypted backups, separate storage, integrity checks and documented recovery tests."],
            ["Performance and security testing", "Test older barangay computers, realistic record volumes, concurrent users and common web vulnerabilities."],
          ].map(([title, detail]) => `<div class="list-item" style="align-items:flex-start"><span class="ico">${X.icon("check-circle-2")}</span><span class="body"><b>${X.esc(title)}</b><br><small class="muted">${X.esc(detail)}</small></span></div>`).join("")}
        </div>
      </div>
    </section>`;
  X.paint();
})();
