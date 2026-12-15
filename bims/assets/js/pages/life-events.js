/* Life Events & Resident Record Updates — Module 10 */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const page = X.shell({ page: "life-events", title: "Life events", crumbs: ["Services", "Life events"], sub: "Births, marriages, deaths and residency changes. Approved updates change the resident record while the previous values stay in its history.", actions: `<button class="btn primary" id="newBtn">${X.icon("plus")}Record life event</button>` });
  if (!page) return;
  const E = D.lifeEvents, t = X.countBy(E, "type");
  const ic = { Birth: "baby", Marriage: "gem", Death: "flower-2", "Transfer of Residency": "truck", "Change of Address": "map-pin", "Change of Civil Status": "user-round-pen", Separation: "split" };

  // Summary cards follow the table's filters (e.g. a purok); "all" shows every record.
  const kpi = (ROWS, f = {}) => { const E = ROWS, t = X.countBy(E, "type"); return `${X.scopeNote(f, { purok: "", type: "Type", category: "Category", status: "Status", sex: "Sex" })}
  <section class="stats">
    ${X.stat({ l: "Waiting for review", v: E.filter((e) => ["Submitted", "Under Review"].includes(e.status)).length, i: "inbox", tone: "gold" })}
    ${X.stat({ l: "Births (90 days)", v: t["Birth"] || 0, i: "baby", tone: "green" })}
    ${X.stat({ l: "Marriages", v: t["Marriage"] || 0, i: "gem", tone: "violet" })}
    ${X.stat({ l: "Deaths", v: t["Death"] || 0, i: "flower-2" })}
    ${X.stat({ l: "Residency changes", v: (t["Transfer of Residency"] || 0) + (t["Change of Address"] || 0), i: "truck", tone: "orange" })}
  </section>`; };
  const drawKpi = (rows, f) => { const el = document.getElementById("kpi"); if (!el) return; el.innerHTML = kpi(rows, f); X.paint(); };
  page.innerHTML = `
  <div id="kpi"></div>
  <section class="panel" id="tbl"></section>`;

  const tbl = X.table(document.getElementById("tbl"), {
    onScope: drawKpi,
    rows: E, keys: ["id", "name", "type", "resident"], ph: "Search by resident or event ID",
    tabs: { k: "status", o: ["Submitted", "Under Review", "Approved", "Rejected"] },
    filters: [...X.brgyFilter(), { k: "purok", l: "Purok", o: D.PUROKS }, { k: "type", l: "Event type", o: Object.keys(ic) }],
    cols: [
      { k: "type", l: "Event", lead: true, r: (e) => `<div class="person"><span class="avatar blue">${X.icon(ic[e.type] || "calendar")}</span><span><b>${e.type}</b><small>${e.id}</small></span></div>` },
      ...X.brgyCol(),
      { k: "name", l: "Resident", r: (e) => `<a href="residents.html#${e.resident}">${X.esc(e.name)}</a>` },
      { k: "date", l: "Event date", r: (e) => `<span class="mono">${X.fmtDate(e.date)}</span>` },
      { k: "submittedBy", l: "Submitted by", hide: 1 },
      { k: "docs", l: "Documents", hide: 1 },
      { k: "status", l: "Status", r: (e) => X.badge(e.status) },
    ],
    onRow: (e) => {
      const r = U.byId[e.resident];
      const open = ["Submitted", "Under Review"].includes(e.status);
      const m = X.modal({ title: `${e.type} — ${e.name}`, sub: `${e.id} · submitted by ${X.esc(e.submittedBy)}`, drawer: true,
        body: `<div>${X.badge(e.status)}</div><div class="kv"><div><span class="k">Event date</span><span class="v">${X.fmtDate(e.date)}</span></div><div><span class="k">Supporting document</span><span class="v">${e.docs}</span></div><div><span class="k">Reviewed by</span><span class="v">${e.reviewer || "Not yet reviewed"}</span></div></div>
        <div class="form-section"><h3>Change to the record</h3><div class="table-wrap" style="border:1px solid var(--line);border-radius:12px"><table class="t"><thead><tr><th>Field</th><th>Current</th><th>Proposed</th></tr></thead><tbody>${e.type === "Change of Civil Status" || e.type === "Marriage" ? `<tr><td>Civil status</td><td>${r.civil}</td><td><b>Married</b></td></tr>` : e.type === "Death" ? `<tr><td>Record status</td><td>${r.status}</td><td><b>Deceased</b></td></tr>` : e.type === "Birth" ? `<tr><td>Household members</td><td>${D.households.find((h) => h.id === r.household)?.size}</td><td><b>+1 newborn</b></td></tr>` : `<tr><td>Address</td><td>${X.esc(r.house + " " + r.street)}</td><td><b>New address on form</b></td></tr>`}</tbody></table></div><p class="small muted">The current value is kept in the record history after approval.</p></div>
        ${open ? `<div class="field"><label for="rm">Review remarks</label><textarea class="input" id="rm" placeholder="Optional for approval, required when rejecting"></textarea></div>` : ""}`,
        foot: open && X.can("approve") ? `<button class="btn danger" id="rej">Reject</button><button class="btn primary" id="app">${X.icon("check")}Approve update</button>` : "" });
      m.$("#app")?.addEventListener("click", () => { e.status = "Approved"; e.reviewer = X.meName(); m.close(); tbl.render(); X.toast("Update approved", "The resident record was updated and the change logged."); });
      m.$("#rej")?.addEventListener("click", () => { if (!m.$("#rm").value.trim()) { m.$("#rm").focus(); X.toast("Add a reason for rejecting", "", "err"); return; } e.status = "Rejected"; m.close(); tbl.render(); X.toast("Update rejected", "The submitter will see your remarks.", "warn"); });
    },
  });

  document.getElementById("newBtn").onclick = () => {
    const m = X.modal({ title: "Record a life event", size: "lg", body: `<div class="grid-form">${X.fields([
      { n: "type", l: "Event type", t: "chips", o: Object.keys(ic).concat("Other"), span: "all" },
      { n: "res", l: "Resident", t: "select", o: D.residents.slice(0, 80).map((r) => `${r.id} — ${U.fullName(r)}`), req: 1, span: 2 }, { n: "date", l: "Event date", t: "date", req: 1 },
      { n: "doc", l: "Supporting document", t: "file", optional: 1, span: 2, hint: "PDF or image, up to 5 MB. Files are scanned and validated on upload." },
      { n: "rem", l: "Remarks", t: "textarea", optional: 1, span: "all" },
    ])}</div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">Submit for review</button>` });
    m.$("#ok").onclick = () => { if (!X.validate(m.el)) return; m.close(); X.toast("Life event submitted", "It will appear in the review queue."); };
  };
  if (location.hash === "#new") document.getElementById("newBtn").click();
})();
