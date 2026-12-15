/* System Monitoring (18), Backup & Disaster Recovery (19), Offline Sync (20) */
(function () {
  const { ui: X, data: D } = BIMS;
  const page = X.shell({ page: "system", title: "System, backup & sync", crumbs: ["Administration", "System"], sub: "Health, error logs, backup and restore, and the offline sync queue. Prototype: everything here is simulated until the server is connected.", actions: `<button class="btn primary" id="bkBtn">${X.icon("database-backup")}Back up now</button>` });
  if (!page) return;
  const health = [["Application server", "Operational", "Tomcat · 99.98% uptime (30 d)"], ["Database", "Operational", "MySQL · 182 ms avg query"], ["Backup storage", "Operational", "Last verified 11:04 PM"], ["QR / document service", "Degraded", "1 timeout in 24 h"], ["Sync service", "Operational", "4 devices connected"]];

  page.innerHTML = `
  <div class="notice gold">${X.icon("plug-zap")}<span><b>Not connected to a server.</b> Health, backups and restores on this page are simulated with sample data. No real backup file is created, checked or restored here, and nothing on this page proves that a backup exists.</span></div>
  <section class="panel"><div class="panel-h"><div><h2>System health</h2><p>Sample status for the design — the server will report the real values</p></div>${X.badge("Simulated")}</div>
    <div class="panel-b"><div class="stats">${health.map(([n, s, d]) => `<div class="stat"><div class="k"><span class="ico" style="background:var(--${s === "Operational" ? "green" : "gold"}-soft);color:var(--${s === "Operational" ? "green" : "gold-ink"})">${X.icon(s === "Operational" ? "circle-check" : "triangle-alert")}</span>${n}</div><b>${s}</b><div class="d">${d}</div></div>`).join("")}</div></div></section>
  <div class="grid g-2">
    <section class="panel"><div class="panel-h"><div><h2>Offline sync queue</h2><p>Entries saved on field devices without internet</p></div><button class="btn sm" id="syncBtn">${X.icon("refresh-cw")}Sync now</button></div>
      <div class="list" id="queue"></div></section>
    <section class="panel"><div class="panel-h"><div><h2>Error log</h2><p>Technical details stay here — users only see plain messages</p></div></div>
      <div class="list">${D.errors.map((e) => `<div class="list-item"><span class="ico" style="background:var(--${{ Error: "red", Warning: "gold", Security: "violet" }[e.level]}-soft);color:var(--${{ Error: "red", Warning: "gold-ink", Security: "violet" }[e.level]})">${X.icon(e.level === "Error" ? "bug" : e.level === "Security" ? "shield-alert" : "triangle-alert")}</span><span class="body">${X.esc(e.msg)}<br><small class="muted">${e.source} · ${e.t}</small></span></div>`).join("")}</div></section>
  </div>
  <section class="panel" id="bkSettings"></section>
  <section class="stats" id="bkStats" aria-label="Backup status"></section>
  <section class="panel"><div class="panel-h"><div><h2>Backup history</h2><p>Every backup job, its checksum check and where it is kept (location class only)</p></div><div style="display:flex;gap:8px;flex-wrap:wrap">${X.can("system") ? `<button class="btn primary sm" id="bkRun">${X.icon("database-backup")}Run manual backup</button>` : ""}</div></div><div class="table-wrap" id="bkTbl"></div></section>
  <div class="grid g-2">
    <section class="panel"><div class="panel-h"><div><h2>Restore requests</h2><p>Restore needs a reason, an independent approver, and an isolated test restore first</p></div></div><div id="rsList"></div>
      <div class="panel-b"><div class="pipeline mini">${["Select verified backup", "Request + reason", "Separate approval", "Verify & isolate", "Restore / validate", "Audit outcome"].map((s, i) => `<div class="stage"><div class="n">${i + 1}</div><div class="l">${s}</div></div>`).join("")}</div></div></section>
    <section class="panel"><div class="panel-h"><div><h2>Backup activity log</h2><p>Actor, action, reason, time and result</p></div></div><div class="list" id="bkLog"></div></section>
  </div>
`;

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
    const b = null;
    if (b && false) X.toast("", "You'll be notified when verification is ready.", "warn");
  });
  document.getElementById("syncBtn").onclick = () => { D.syncQueue.forEach((s) => { if (s.status === "Pending") s.status = "Synced"; }); drawQ(); X.toast("Sync complete", "2 entries validated and saved. 1 conflict needs review."); };
  document.getElementById("bkBtn")?.addEventListener("click", () => document.getElementById("bkRun")?.click());
  BACKUP();

  /* ---------- Backup & restore (Rev03 J-08B) — simulated, never a real backup ---------- */
  function BACKUP() {
    const me = X.meName() || "You";
    const nowS = () => new Date().toLocaleString("en-PH", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
    const SETTINGS = Object.assign({ schedule: "Daily at 11:00 PM", offsite: "Weekly copy every Sunday", keepDaily: "30 days", keepWeekly: "90 days", dest: "Off-site encrypted storage", rpo: "24 hours", rto: "4 hours", status: "Proposed — pending official approval" }, X.store.get("bims-bk-settings", {}));
    const sum = () => Math.random().toString(16).slice(2, 10) + "…";
    const H = [
      { id: "BK-1210", type: "Automated", start: "Dec 10, 2026, 11:00 PM", end: "Dec 10, 2026, 11:06 PM", size: "48.2 MB", ver: "BIMS 1.0.3", sum: "9f2c41ab…", check: "Verified", loc: "Off-site encrypted storage", result: "Success", lastVer: "Dec 11, 2026, 1:15 AM" },
      { id: "BK-1209", type: "Automated", start: "Dec 9, 2026, 11:00 PM", end: "Dec 9, 2026, 11:05 PM", size: "48.0 MB", ver: "BIMS 1.0.3", sum: "1be09d77…", check: "Verified", loc: "Off-site encrypted storage", result: "Success", lastVer: "Dec 10, 2026, 1:12 AM" },
      { id: "BK-1208M", type: "Manual", start: "Dec 8, 2026, 4:12 PM", end: "Dec 8, 2026, 4:17 PM", size: "47.9 MB", ver: "BIMS 1.0.3", sum: "c4a7e310…", check: "Verified", loc: "Local encrypted disk", result: "Success", lastVer: "Dec 8, 2026, 4:20 PM", reason: "Before census import" },
      { id: "BK-1208", type: "Automated", start: "Dec 8, 2026, 11:00 PM", end: "Dec 8, 2026, 11:07 PM", size: "47.9 MB", ver: "BIMS 1.0.3", sum: "77d0e9c2…", check: "Verification failed", loc: "Off-site encrypted storage", result: "Warning", lastVer: "Dec 9, 2026, 1:10 AM" },
      { id: "BK-1207", type: "Automated", start: "Dec 7, 2026, 11:00 PM", end: "Dec 7, 2026, 11:01 PM", size: "—", ver: "BIMS 1.0.2", sum: "—", check: "Not checked", loc: "Off-site encrypted storage", result: "Failed", lastVer: "—", error: "Storage unreachable — previous good copy kept" },
    ].map((b) => ({ ...b, sim: true }));
    const RS = X.store.get("bims-bk-restores", []);
    const LOG = X.store.get("bims-bk-log", [
      { t: "Dec 11, 2026, 1:15 AM", who: "System (scheduler)", action: "Checksum verified", target: "BK-1210", reason: "Scheduled check", result: "Success" },
      { t: "Dec 9, 2026, 1:10 AM", who: "System (scheduler)", action: "Checksum verification", target: "BK-1208", reason: "Scheduled check", result: "Failed" },
      { t: "Dec 7, 2026, 11:01 PM", who: "System (scheduler)", action: "Automated backup", target: "BK-1207", reason: "Daily schedule", result: "Failed" },
    ]);
    const save = () => { X.store.set("bims-bk-restores", RS); X.store.set("bims-bk-log", LOG.slice(0, 40)); };
    const audit = (action, target, reason, result) => { LOG.unshift({ t: nowS(), who: me, action, target, reason, result }); (D.audit || []).unshift({ t: "Just now", user: me, action, record: `${target} · ${reason}`, result, ip: "—", kind: "sec" }); save(); drawLog(); };
    const chk = (s) => X.badge(s === "Verified" ? "Verified" : s === "Verification failed" ? "Error" : s === "Not checked" ? "Pending" : s, true).replace(">Error<", ">Verification failed<").replace(">Pending<", ">Not checked<");

    function drawSettings() {
      document.getElementById("bkSettings").innerHTML = `<div class="panel-h"><div><h2>Backup settings</h2><p>Proposed policy. The barangay must approve the schedule, retention and recovery targets.</p></div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${X.badge("Pending")}<button class="btn sm" id="bkEdit">${X.icon("settings-2")}Edit proposal</button></div></div>
        <div class="panel-b"><div class="kv">${[["Automatic schedule", SETTINGS.schedule], ["Off-site copy", SETTINGS.offsite], ["Keep daily backups", SETTINGS.keepDaily], ["Keep weekly backups", SETTINGS.keepWeekly], ["Destination class", SETTINGS.dest], ["Recovery point (RPO)", SETTINGS.rpo], ["Recovery time (RTO)", SETTINGS.rto], ["Policy status", SETTINGS.status]].map(([k, v]) => `<div><span class="k">${k}</span><span class="v">${X.esc(v)}</span></div>`).join("")}</div>
        <p class="small muted" style="margin-top:10px">Storage paths, keys and passwords are never entered or shown in the browser. They are set on the server.</p></div>`;
      X.paint();
      document.getElementById("bkEdit").onclick = () => {
        const m = X.modal({ title: "Edit backup policy proposal", sub: "Saved as a proposal. It doesn't change any real schedule.", body: `<form id="bs" novalidate class="set-form"><div class="grid-form">${X.fields([
          { n: "schedule", l: "Automatic schedule", t: "select", o: ["Daily at 11:00 PM", "Daily at 2:00 AM", "Twice a day (12:00 NN and 11:00 PM)"], req: 1, v: SETTINGS.schedule },
          { n: "offsite", l: "Off-site copy", t: "select", o: ["Weekly copy every Sunday", "Daily copy", "No off-site copy (not recommended)"], req: 1, v: SETTINGS.offsite },
          { n: "keepDaily", l: "Keep daily backups", t: "select", o: ["14 days", "30 days", "60 days"], req: 1, v: SETTINGS.keepDaily },
          { n: "keepWeekly", l: "Keep weekly backups", t: "select", o: ["60 days", "90 days", "180 days"], req: 1, v: SETTINGS.keepWeekly },
          { n: "dest", l: "Destination class", t: "select", o: ["Off-site encrypted storage", "Local encrypted disk", "Local disk + off-site copy"], req: 1, v: SETTINGS.dest },
          { n: "rpo", l: "Recovery point objective", t: "select", o: ["12 hours", "24 hours", "48 hours"], req: 1, v: SETTINGS.rpo },
          { n: "rto", l: "Recovery time objective", t: "select", o: ["2 hours", "4 hours", "8 hours", "24 hours"], req: 1, v: SETTINGS.rto },
          { n: "why", l: "Reason for the change", t: "textarea", req: 1, span: "all" },
        ])}</div></form>`, foot: `<button class="btn" data-close>${X.icon("arrow-left")}Back</button><button class="btn primary" id="bsOk">Save proposal</button>` });
        m.$("#bsOk").onclick = () => { const f = m.$("#bs"); if (!X.validate(f)) return; const v = X.formData(f); const why = v.why; delete v.why; Object.assign(SETTINGS, v, { status: "Proposed — pending official approval" }); X.store.set("bims-bk-settings", SETTINGS); m.close(); drawSettings(); audit("Edited backup policy proposal", "Backup settings", why, "Saved (proposal)"); X.toast("Proposal saved", "It still needs official approval."); };
      };
    }
    function drawStats() {
      const ok = H.filter((b) => b.result === "Success"), lastOk = ok[0], failed = H.filter((b) => b.result !== "Success").length;
      document.getElementById("bkStats").innerHTML = [
        X.stat({ l: "Last successful backup", v: lastOk ? lastOk.id : "None", i: "database", tone: "green", d: lastOk ? `${lastOk.end} · simulated` : "No successful backup" }),
        X.stat({ l: "Last verified", v: lastOk ? lastOk.lastVer.split(",").slice(0, 2).join(",") : "—", i: "shield-check", d: "Checksum check (simulated)" }),
        X.stat({ l: "Next scheduled", v: SETTINGS.schedule.replace("Daily at ", "Tonight "), i: "calendar-clock", tone: "gold", d: "Proposed schedule — not running" }),
        X.stat({ l: "Failed or warning", v: failed, i: "triangle-alert", tone: failed ? "red" : "green", d: "In the history below" }),
      ].join("");
      X.paint();
    }
    function drawTbl() {
      document.getElementById("bkTbl").innerHTML = `<table class="t stack"><thead><tr><th>Backup</th><th>Type</th><th>Started / ended</th><th class="r">Size</th><th>Version</th><th>Checksum</th><th>Location class</th><th>Result</th><th></th></tr></thead><tbody>${H.map((b) => `<tr>
        <td class="lead" data-l="Backup"><b class="mono">${b.id}</b>${b.sim ? ` <span class="badge b-gold plain">Simulated</span>` : ""}${b.reason ? `<br><small class="muted">${X.esc(b.reason)}</small>` : ""}${b.error ? `<br><small style="color:var(--red)">${X.esc(b.error)}</small>` : ""}</td>
        <td data-l="Type">${b.type}</td><td data-l="Started / ended"><small>${b.start}<br>${b.end}</small></td><td class="r" data-l="Size">${b.size}</td><td data-l="Version"><small>${b.ver}</small></td>
        <td data-l="Checksum"><div class="ck"><span class="mono small">${b.sum}</span>${chk(b.check)}<small class="muted">Last checked ${b.lastVer}</small></div></td><td data-l="Location"><small>${b.loc}</small></td>
        <td data-l="Result">${X.badge(b.result === "Success" ? "Success" : b.result === "Failed" ? "Error" : "Warning", true).replace(">Error<", ">Failed<")}</td>
        <td data-l="">${b.check === "Verified" && b.result === "Success" ? `<button class="btn sm" data-rq="${b.id}">${X.icon("history")}Request restore</button>` : `<span class="small muted">Can't restore — not verified</span>`}</td></tr>`).join("")}</tbody></table>`;
      X.paint();
    }
    function drawRs() {
      const el = document.getElementById("rsList");
      el.innerHTML = RS.length ? `<div class="list">${RS.map((r, i) => `<div class="list-item" style="align-items:flex-start"><span class="ico">${X.icon("history")}</span><span class="body"><b>Restore ${r.backup}</b> ${X.badge(r.status, true)}<br><small class="muted">Requested by ${X.esc(r.by)} · ${r.t}</small><br><small>Reason: ${X.esc(r.reason)}</small>${r.approver ? `<br><small class="muted">Approved by ${X.esc(r.approver)} · ${r.at}</small>` : ""}${r.status === "Approved" ? `<br><small style="color:var(--red)">Blocked: actual restore needs the server (isolated restore + validation).</small>` : ""}</span><span style="display:flex;flex-direction:column;gap:6px">${r.status === "Pending approval" ? `<button class="btn sm" data-ap="${i}">${X.icon("user-check")}Approve</button><button class="btn sm ghost" data-rj="${i}">Reject</button>` : ""}</span></div>`).join("")}</div>` : `<div class="panel-b"><p class="muted small">No restore requests.</p></div>`;
      X.paint();
    }
    function drawLog() {
      document.getElementById("bkLog").innerHTML = LOG.slice(0, 12).map((l) => `<div class="list-item"><span class="ico" style="background:var(--${l.result.startsWith("Fail") || l.result === "Rejected" || l.result === "Blocked" ? "red" : "green"}-soft);color:var(--${l.result.startsWith("Fail") || l.result === "Rejected" || l.result === "Blocked" ? "red" : "green"})">${X.icon(l.result.startsWith("Fail") ? "x" : "check")}</span><span class="body"><b>${X.esc(l.action)}</b> · ${X.esc(l.target)}<br><small class="muted">${X.esc(l.who)} · ${l.t} · ${X.esc(l.reason)} · ${X.esc(l.result)}</small></span></div>`).join("");
      X.paint();
    }

    // Manual backup: confirm + reason, then a simulated job. The tester picks the outcome.
    document.getElementById("bkRun")?.addEventListener("click", () => {
      const m = X.modal({ title: "Run a manual backup", sub: "Simulated — no real backup is created in this prototype.", size: "sm", body: `<form id="mb" novalidate class="set-form">${X.fields([{ n: "reason", l: "Reason", req: 1, ph: "e.g. Before importing census data" }, { n: "out", l: "Simulated outcome (for testing)", t: "select", o: ["Success", "Backup fails", "Checksum check fails"], req: 1, v: "Success" }])}</form><div id="mbProg" hidden class="bk-prog"></div>`, foot: `<button class="btn" data-close>${X.icon("arrow-left")}Back</button><button class="btn primary" id="mbOk">${X.icon("play")}Start backup</button>` });
      m.$("#mbOk").onclick = async () => {
        const f = m.$("#mb"); if (!X.validate(f)) return;
        const v = X.formData(f); const btn = m.$("#mbOk"); btn.disabled = true; f.hidden = true;
        const steps = ["Preparing", "Exporting database", "Encrypting", "Computing checksum", "Verifying"];
        const prog = m.$("#mbProg"); prog.hidden = false;
        const fail = v.out === "Backup fails" ? 2 : v.out === "Checksum check fails" ? 4 : -1;
        for (let i = 0; i < steps.length; i++) {
          prog.innerHTML = steps.map((s, k) => `<div class="bk-step ${k < i ? "done" : k === i ? "now" : ""}">${X.icon(k < i ? "check" : k === i ? "loader-circle" : "circle")}<span>${s}</span></div>`).join(""); X.paint();
          await new Promise((r) => setTimeout(r, 450));
          if (i === fail) break;
        }
        const id = `BK-SIM-${String(H.length + 1).padStart(2, "0")}`, now = nowS();
        const rec = { id, type: "Manual", start: now, end: now, size: fail === 2 ? "—" : "48.3 MB", ver: "BIMS 1.0.3", sum: fail === 2 ? "—" : sum(), check: fail === 2 ? "Not checked" : fail === 4 ? "Verification failed" : "Verified", loc: SETTINGS.dest, result: fail === 2 ? "Failed" : fail === 4 ? "Warning" : "Success", lastVer: fail === 2 ? "—" : now, reason: v.reason, error: fail === 2 ? "Export failed — previous good copy kept" : "", sim: true };
        H.unshift(rec); drawTbl(); drawStats();
        audit("Manual backup", id, v.reason, rec.result === "Success" ? "Success (simulated)" : rec.result === "Failed" ? "Failed — previous good copy kept" : "Failed checksum check");
        m.close();
        X.toast(rec.result === "Success" ? "Simulated backup finished" : rec.result === "Failed" ? "Backup failed" : "Checksum check failed", rec.result === "Success" ? `${id} — simulated only. A real backup needs the server.` : "The previous good backup is kept and can still be restored.", rec.result === "Success" ? "" : "err");
      };
    });

    page.addEventListener("click", async (e) => {
      const rq = e.target.closest("[data-rq]");
      if (rq) {
        const b = H.find((x) => x.id === rq.dataset.rq);
        if (!b || b.check !== "Verified") { X.toast("This backup can't be restored", "Only verified backups can be selected.", "err"); return; }
        const m = X.modal({ title: `Request restore from ${b.id}`, sub: `${b.end} · ${b.loc}`, body: `<form id="rq" novalidate class="set-form">
          <div class="notice red">${X.icon("triangle-alert")}<span>A restore replaces current records with older ones. It is never run straight on the live system: it is first restored in an isolated copy, checked, then approved by a second authorized person.</span></div>
          ${X.fields([{ n: "reason", l: "Reason for the restore", t: "textarea", req: 1, ph: "e.g. Records corrupted after failed import on Dec 11" }])}
          <label class="check"><input type="checkbox" name="ack" required><span>I understand this is a request only and needs independent approval.</span></label></form>`, foot: `<button class="btn" data-close>${X.icon("arrow-left")}Back</button><button class="btn danger" id="rqOk">Submit request</button>` });
        m.$("#rqOk").onclick = () => { const f = m.$("#rq"); if (!X.validate(f)) return; const v = X.formData(f); if (!v.ack) { X.toast("Tick the confirmation first", "", "err"); return; } RS.unshift({ backup: b.id, reason: v.reason, by: me, t: nowS(), status: "Pending approval" }); save(); drawRs(); m.close(); audit("Restore requested", b.id, v.reason, "Pending approval"); X.toast("Restore request submitted", "Another authorized person must approve it."); };
        return;
      }
      const ap = e.target.closest("[data-ap]"), rj = e.target.closest("[data-rj]");
      if (ap || rj) {
        const r = RS[+(ap || rj).dataset[ap ? "ap" : "rj"]];
        if (r.by === me) { X.toast("You can't approve your own request", "An independent approver is required.", "err"); audit(ap ? "Restore approval attempt" : "Restore rejection attempt", r.backup, "Same person as requester", "Blocked"); return; }
        r.status = ap ? "Approved" : "Rejected"; r.approver = me; r.at = nowS(); save(); drawRs();
        audit(ap ? "Restore approved" : "Restore rejected", r.backup, r.reason, ap ? "Approved — restore blocked until server is connected" : "Rejected");
        X.toast(ap ? "Approved — restore blocked" : "Request rejected", ap ? "The actual restore needs the server." : "");
      }
    });
    drawSettings(); drawStats(); drawTbl(); drawRs(); drawLog();
  }
})();
