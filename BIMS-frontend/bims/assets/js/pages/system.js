/* System Monitoring (18), Backup & Disaster Recovery (19), Offline Sync (20) */
(function () {
  const { ui: X, data: D } = BIMS;
  const page = X.shell({ page: "system", title: "System, backup & sync", crumbs: ["Administration", "System"], sub: "Health of the application and database, error logs, encrypted backups and the offline synchronization queue.", actions: `<button class="btn primary" id="bkBtn">${X.icon("database-backup")}Back up now</button>` });
  if (!page) return;
  const health = [["Application server", "Operational", "Tomcat · 99.98% uptime (30 d)"], ["Database", "Operational", "MySQL · 182 ms avg query"], ["Backup storage", "Operational", "Last verified 11:04 PM"], ["QR / document service", "Degraded", "1 timeout in 24 h"], ["Sync service", "Operational", "4 devices connected"]];

  page.innerHTML = `
  <section class="panel"><div class="panel-h"><div><h2>System health</h2><p>Checked every minute</p></div><span class="badge b-green">All core services running</span></div>
    <div class="panel-b"><div class="stats">${health.map(([n, s, d]) => `<div class="stat"><div class="k"><span class="ico" style="background:var(--${s === "Operational" ? "green" : "gold"}-soft);color:var(--${s === "Operational" ? "green" : "gold-ink"})">${X.icon(s === "Operational" ? "circle-check" : "triangle-alert")}</span>${n}</div><b>${s}</b><div class="d">${d}</div></div>`).join("")}</div></div></section>
  <div class="grid g-2">
    <section class="panel"><div class="panel-h"><div><h2>Offline sync queue</h2><p>Entries saved on field devices without internet</p></div><button class="btn sm" id="syncBtn">${X.icon("refresh-cw")}Sync now</button></div>
      <div class="list" id="queue"></div></section>
    <section class="panel"><div class="panel-h"><div><h2>Error log</h2><p>Technical details stay here — users only see plain messages</p></div></div>
      <div class="list">${D.errors.map((e) => `<div class="list-item"><span class="ico" style="background:var(--${{ Error: "red", Warning: "gold", Security: "violet" }[e.level]}-soft);color:var(--${{ Error: "red", Warning: "gold-ink", Security: "violet" }[e.level]})">${X.icon(e.level === "Error" ? "bug" : e.level === "Security" ? "shield-alert" : "triangle-alert")}</span><span class="body">${X.esc(e.msg)}<br><small class="muted">${e.source} · ${e.t}</small></span></div>`).join("")}</div></section>
  </div>
  <section class="panel"><div class="panel-h"><div><h2>Backups</h2><p>Automated nightly at 11:00 PM · encrypted · stored offsite · RPO 24 h / RTO 4 h</p></div></div>
    <div class="table-wrap"><table class="t stack"><thead><tr><th>Backup file</th><th>Type</th><th>Created</th><th class="r">Size</th><th>Integrity</th><th></th></tr></thead><tbody>${D.backups.map((b) => `<tr><td class="lead" data-l="File"><b>${b.file}</b><br><small class="muted">${b.location}</small></td><td data-l="Type">${X.badge(b.type, true)}</td><td data-l="Created"><span class="mono">${b.when}</span></td><td data-l="Size" class="r num">${b.size}</td><td data-l="Integrity">${b.verified ? '<span class="badge b-green">Verified</span>' : '<span class="badge b-gold">Pending check</span>'}</td><td data-l=""><button class="btn sm" data-restore="${b.id}">Restore</button></td></tr>`).join("")}</tbody></table></div></section>
  <section class="panel"><div class="panel-h"><div><h2>Disaster recovery procedure</h2><p>Last drill: Nov 28, 2026 · restored in 2 h 40 min</p></div></div><div class="panel-b"><div class="pipeline">${["Detect failure", "Notify administrator", "Pick latest verified backup", "Restore in a controlled environment", "Verify restored records", "Test key functions", "Return to service", "Record the recovery"].map((s, i) => `<div class="stage" style="cursor:default"><div class="l">Step ${i + 1}</div><b style="font-size:14px">${s}</b></div>`).join("")}</div></div></section>`;

  const q = document.getElementById("queue");
  const drawQ = () => { q.innerHTML = D.syncQueue.map((s, i) => `<div class="list-item" style="align-items:center"><span class="ico">${X.icon(s.status === "Conflict" ? "git-merge" : s.status === "Synced" ? "check" : "clock")}</span><span class="body"><b>${X.esc(s.what)}</b><br><small class="muted">${s.device} · ${s.queued}</small></span>${s.status === "Conflict" ? `<button class="btn sm" data-res="${i}">Resolve</button>` : X.badge(s.status)}</div>`).join(""); X.paint(); };
  drawQ();
  page.addEventListener("click", async (e) => {
    const r = e.target.closest("[data-res]");
    if (r) {
      const s = D.syncQueue[+r.dataset.res];
      const m = X.modal({ title: "Resolve sync conflict", sub: s.what, size: "lg", body: `<p>The tablet submitted a new resident that matches an existing record. Choose which data to keep.</p><div class="grid g-2"><div class="panel" style="box-shadow:none"><div class="panel-h"><h3>Existing record · RES-2026-0077</h3></div><div class="panel-b kv"><div><span class="k">Name</span><span class="v">Angelica S. Ramos</span></div><div><span class="k">Birth date</span><span class="v">Mar 4, 1996</span></div><div><span class="k">Contact</span><span class="v">0917 555 0193</span></div></div></div><div class="panel" style="box-shadow:none;border-color:var(--blue)"><div class="panel-h"><h3>From Tablet-03</h3></div><div class="panel-b kv"><div><span class="k">Name</span><span class="v">Angelica Santos Ramos</span></div><div><span class="k">Birth date</span><span class="v">Mar 4, 1996</span></div><div><span class="k">Contact</span><span class="v"><b>0928 401 7720</b> (new)</span></div></div></div></div>`, foot: `<button class="btn" id="keep">Keep existing</button><button class="btn" id="sep">Save as separate person</button><button class="btn primary" id="merge">Merge into existing</button>` });
      const done = (t) => { s.status = "Synced"; m.close(); drawQ(); X.toast(t, "The resolution was logged."); };
      m.$("#keep").onclick = () => done("Kept existing record"); m.$("#sep").onclick = () => done("Saved as a new record"); m.$("#merge").onclick = () => done("Records merged");
    }
    const b = e.target.closest("[data-restore]");
    if (b && (await X.confirmBox({ title: "Restore this backup?", text: "Restoration runs in a staging environment first. Records will be verified before the system returns to service.", ok: "Start restore", danger: true }))) X.toast("Restore started in staging", "You'll be notified when verification is ready.", "warn");
  });
  document.getElementById("syncBtn").onclick = () => { D.syncQueue.forEach((s) => { if (s.status === "Pending") s.status = "Synced"; }); drawQ(); X.toast("Sync complete", "2 entries validated and saved. 1 conflict needs review."); };
  document.getElementById("bkBtn").onclick = () => X.toast("Manual backup started", "bims_db_manual_2026-12-11.sql.enc — encrypted and stored offsite.");
})();
