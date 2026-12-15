/* PWD & Special Population — Module 11 (restricted) */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const page = X.shell({ page: "special", title: "PWD & special groups", crumbs: ["Records", "PWD & special groups"], sub: "Records for residents who may qualify for specific programs. Disability details are visible only to authorized personnel, and each view is logged." });
  if (!page) return;
  const A = D.residents.filter((r) => !["Deceased", "Transferred"].includes(r.status));
  const rows = [];
  A.forEach((r) => {
    if (r.pwd) rows.push({ ...r, cat: "PWD", detail: r.pwdClass, rec: `PWD-${r.id.slice(-4)}`, vs: r.status === "Verified" ? "Verified" : "Pending" });
    if (r.senior) rows.push({ ...r, cat: "Senior citizen", detail: `OSCA ID ${r.status === "Verified" ? "on file" : "pending"}`, rec: `SC-${r.id.slice(-4)}`, vs: r.status === "Verified" ? "Verified" : "Pending" });
    if (r.solo) rows.push({ ...r, cat: "Solo parent", detail: "Solo parent ID (RA 11861)", rec: `SP-${r.id.slice(-4)}`, vs: "Verified" });
  });
  const c = X.countBy(rows, "cat");

  // Summary cards follow the table's filters (e.g. a purok); "all" shows every record.
  const kpi = (ROWS, f = {}) => { const rows = ROWS, c = X.countBy(rows, "cat"); return `${X.scopeNote(f, { purok: "", type: "Type", category: "Category", status: "Status", sex: "Sex" })}
  <section class="stats">
    ${X.stat({ l: "Persons with disability", v: c["PWD"] || 0, i: "accessibility", tone: "violet" })}
    ${X.stat({ l: "Senior citizens", v: c["Senior citizen"] || 0, i: "heart-handshake", tone: "gold" })}
    ${X.stat({ l: "Solo parents", v: c["Solo parent"] || 0, i: "baby", tone: "red" })}
    ${X.stat({ l: "Pending verification", v: rows.filter((r) => r.vs === "Pending").length, i: "hourglass", tone: "orange" })}
  </section>`; };
  const drawKpi = (rows, f) => { const el = document.getElementById("kpi"); if (!el) return; el.innerHTML = kpi(rows, f); X.paint(); };
  page.innerHTML = `
  <div class="notice">${X.icon("lock")}<span>You're viewing restricted records. Use them only for program eligibility and assistance. Viewing a PWD's classification is recorded in the audit log.</span></div>
  <div id="kpi"></div>
  <section class="panel" id="tbl"></section>`;

  X.table(document.getElementById("tbl"), {
    onScope: drawKpi,
    rows, keys: ["rec", "first", "last", "purok", "cat"], ph: "Search by name or record ID",
    tabs: { k: "cat", o: ["PWD", "Senior citizen", "Solo parent"] },
    filters: [...X.brgyFilter(), { k: "purok", l: "Purok", o: D.PUROKS }],
    sort: "last",
    cols: [
      { k: "last", l: "Resident", lead: true, r: (r) => X.person(U.fullName(r), `${r.rec} · ${r.id}`) },
      ...X.brgyCol(),
      { k: "age", l: "Age", cls: "r" },
      { k: "cat", l: "Category", r: (r) => `<span class="badge ${r.cat === "PWD" ? "b-violet" : r.cat === "Solo parent" ? "b-red" : "b-gold"} plain">${r.cat}</span>` },
      { k: "detail", l: "Classification / ID", r: (r) => (r.cat === "PWD" ? X.sens(r.detail) : X.esc(r.detail)) },
      { k: "purok", l: "Purok", hide: 1, r: (r) => X.esc(X.shortPurok(r.purok)) },
      { k: "vs", l: "Verification", r: (r) => X.badge(r.vs) },
    ],
    onRow: (r) => X.modal({ title: U.fullName(r), sub: `${r.rec} · ${r.cat}`, drawer: true, body: `<div class="kv"><div><span class="k">Resident ID</span><span class="v">${r.id}</span></div><div><span class="k">Age</span><span class="v">${r.age}</span></div><div><span class="k">Category</span><span class="v">${r.cat}</span></div><div><span class="k">Classification</span><span class="v">${X.esc(r.detail)}</span></div><div><span class="k">Supporting documents</span><span class="v">${r.vs === "Verified" ? "ID copy on file (encrypted)" : "Waiting for upload"}</span></div><div><span class="k">Verification</span><span class="v">${X.badge(r.vs)}</span></div></div><div class="notice gold">${X.icon("eye")}<span>This view was logged under ${X.esc(X.meName())}.</span></div>`, foot: `<a class="btn" href="residents.html#${r.id}">Open resident record</a>` }),
  });
})();
