/* Incident & Barangay Blotter — Module 13 (administrative records only) */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const page = X.shell({ page: "blotter", title: "Incidents & blotter", crumbs: ["Services", "Incidents & blotter"], sub: "Administrative records of complaints, mediation and referrals. A blotter entry is not proof of wrongdoing.", actions: `<button class="btn primary" id="newBtn">${X.icon("notebook-pen")}Record incident</button>` });
  if (!page) return;
  const I = D.incidents, s = X.countBy(I, "status");
  const ST = ["Recorded", "Under Review", "For Mediation", "Mediation Scheduled", "Resolved", "Referred", "Closed"];

  // Summary cards follow the table's filters (e.g. a purok); "all" shows every record.
  const kpi = (ROWS, f = {}) => { const I = ROWS, s = X.countBy(I, "status"); return `${X.scopeNote(f, { purok: "", type: "Type", category: "Category", status: "Status", sex: "Sex" })}
  <section class="stats">
    ${X.stat({ l: "Open cases", v: I.filter((i) => !["Resolved", "Closed", "Referred"].includes(i.status)).length, i: "folder-open", tone: "gold" })}
    ${X.stat({ l: "Mediations scheduled", v: s["Mediation Scheduled"] || 0, i: "calendar-clock", tone: "violet" })}
    ${X.stat({ l: "Resolved (amicable)", v: s["Resolved"] || 0, i: "handshake", tone: "green" })}
    ${X.stat({ l: "Referred", v: s["Referred"] || 0, i: "arrow-up-right", tone: "orange" })}
  </section>`; };
  const drawKpi = (rows, f) => { const el = document.getElementById("kpi"); if (!el) return; el.innerHTML = kpi(rows, f); X.paint(); };
  page.innerHTML = `
  <div class="notice gold">${X.icon("scale")}<span>This module never tracks criminal or imprisonment history and never labels anyone guilty. Access is restricted and every view or change is logged.</span></div>
  <div id="kpi"></div>
  <section class="panel" id="tbl"></section>`;

  const tbl = X.table(document.getElementById("tbl"), {
    onScope: drawKpi,
    rows: I, keys: ["id", "category", "complainant", "respondent", "location"], ph: "Search reference no., party or location",
    filters: [...X.brgyFilter(), { k: "purok", l: "Purok", o: D.PUROKS }, { k: "status", l: "Status", o: ST }, { k: "category", l: "Category", o: [...new Set(I.map((i) => i.category))] }],
    sort: "date", dir: -1,
    cols: [
      { k: "id", l: "Blotter", lead: true, r: (i) => `<b>${X.esc(i.category)}</b><br><small class="muted">${i.id}</small>` },
      ...X.brgyCol(),
      { k: "complainant", l: "Parties", r: (i) => `${X.esc(i.complainant)}<br><small class="muted">vs. ${X.esc(i.respondent)}</small>` },
      { k: "date", l: "Date & time", r: (i) => `<span class="mono">${X.fmtDate(i.date)} · ${i.time}</span>` },
      { k: "assigned", l: "Assigned", hide: 1 },
      { k: "status", l: "Status", r: (i) => X.badge(i.status) },
    ],
    onRow: (i) => {
      const at = ST.indexOf(i.status);
      const m = X.modal({ title: i.category, sub: `${i.id} · ${X.fmtDate(i.date)}, ${i.time}`, drawer: true,
        body: `<div>${X.badge(i.status)}</div><div class="kv"><div><span class="k">Complainant</span><span class="v">${X.esc(i.complainant)}</span></div><div><span class="k">Respondent</span><span class="v">${X.esc(i.respondent)}</span></div><div><span class="k">Location</span><span class="v">${X.esc(i.location)}</span></div><div><span class="k">Assigned to</span><span class="v">${X.esc(i.assigned)}</span></div><div><span class="k">Mediation</span><span class="v">${i.mediation || "Not scheduled"}</span></div></div>
        <div class="form-section"><h3>Narrative</h3><p style="font-size:14.5px">${X.esc(i.description)}</p></div>
        <div class="form-section"><h3>Case progress</h3><div class="timeline">${["Recorded", "Under Review", "For Mediation", "Mediation Scheduled", "Resolved"].map((x, k) => `<div class="tl ${k < at ? "done" : k === at ? "now" : ""}"><b>${x}</b></div>`).join("")}</div></div>`,
        foot: `<button class="btn" id="sched">${X.icon("calendar-plus")}Schedule mediation</button><select class="input" id="mv" style="width:auto;flex:1;max-width:220px" aria-label="Update status">${ST.map((x) => `<option${x === i.status ? " selected" : ""}>${x}</option>`).join("")}</select><button class="btn primary" id="upd">Update status</button>` });
      m.$("#upd").onclick = () => { i.status = m.$("#mv").value; m.close(); tbl.render(); X.toast("Status updated", `${i.id} is now ${i.status.toLowerCase()}. The change was logged.`); };
      m.$("#sched").onclick = () => { i.status = "Mediation Scheduled"; i.mediation = "2026-12-18 9:00 AM"; m.close(); tbl.render(); X.toast("Mediation scheduled", "Dec 18, 9:00 AM at the Lupon session hall. Both parties will be notified."); };
    },
  });

  document.getElementById("newBtn").onclick = () => {
    const m = X.modal({ title: "Record an incident", sub: "A reference number is assigned when you save.", size: "lg", body: `<div class="grid-form">${X.fields([
      { n: "cat", l: "Category", t: "select", o: ["Noise complaint", "Boundary dispute", "Unpaid debt", "Neighbor dispute", "Stray animals", "Property damage", "Verbal altercation", "Illegal parking", "Other"], req: 1 },
      { n: "date", l: "Date", t: "date", req: 1, v: U.iso(U.today) }, { n: "time", l: "Time", t: "time", req: 1 }, { n: "loc", l: "Location", req: 1, span: 2 },
      { n: "comp", l: "Complainant", req: 1, span: 2 }, { n: "resp", l: "Respondent", req: 1, span: 2 }, { n: "wit", l: "Witnesses", optional: 1, span: "all" },
      { n: "desc", l: "Description", t: "textarea", req: 1, span: "all", ph: "Describe what was reported, in neutral terms." },
      { n: "file", l: "Supporting documents", t: "file", optional: 1, span: "all" },
    ])}</div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">Save record</button>` });
    m.$("#ok").onclick = () => { if (!X.validate(m.el)) return; m.close(); X.toast("Incident recorded", `Reference BLT-2026-${215} assigned.`); };
  };
  if (location.hash === "#new") document.getElementById("newBtn").click();
})();
