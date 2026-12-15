/* Business & Livelihood — Module 7 */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const page = X.shell({ page: "businesses", title: "Businesses", crumbs: ["Records", "Businesses"], sub: "Businesses owned or operated by residents. One resident can be linked to several businesses.", actions: X.can("edit") ? `<button class="btn primary" id="newBtn">${X.icon("store")}Register business</button>` : "" });
  if (!page) return;
  const Bz = D.businesses, st = X.countBy(Bz, "status"), cat = X.countBy(Bz, "category");
  const selfEmp = D.residents.filter((r) => r.employment === "Self-Employed").length;

  // Summary cards follow the table's filters (e.g. a purok); "all" shows every record.
  const kpi = (ROWS, f = {}) => { const Bz = ROWS, st = X.countBy(Bz, "status"), selfEmp = D.residents.filter((r) => r.employment === "Self-Employed" && (!f.purok || r.purok === f.purok)).length; return `${X.scopeNote(f, { purok: "", type: "Type", category: "Category", status: "Status", sex: "Sex" })}
  <section class="stats">
    ${X.stat({ l: "Registered businesses", v: Bz.length, i: "store" })}
    ${X.stat({ l: "Operating", v: st["Operating"] || 0, i: "circle-check", tone: "green" })}
    ${X.stat({ l: "Temporarily closed", v: st["Temporarily Closed"] || 0, i: "pause-circle", tone: "gold" })}
    ${X.stat({ l: "Pending verification", v: st["Pending Verification"] || 0, i: "hourglass", tone: "orange" })}
    ${X.stat({ l: "Self-employed residents", v: selfEmp, i: "briefcase", tone: "violet" })}
  </section>`; };
  const drawKpi = (rows, f) => { const el = document.getElementById("kpi"); if (!el) return; el.innerHTML = kpi(rows, f); X.paint(); };
  page.innerHTML = `
  <div id="kpi"></div>
  <div class="grid g-main">
    <section class="panel" id="tbl"></section>
    <section class="panel" style="align-self:start"><div class="panel-h"><div><h2>By category</h2><p>All statuses</p></div></div><div class="panel-b">${X.bars(Object.entries(cat).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v })), X.C.green)}</div></section>
  </div>`;
  X.growBars(page);

  const tbl = X.table(document.getElementById("tbl"), {
    onScope: drawKpi,
    rows: Bz, keys: ["id", "name", "ownerName", "category", "address"], ph: "Search business, owner or address",
    tabs: { k: "status", o: ["Operating", "Temporarily Closed", "Pending Verification", "Permanently Closed"] },
    filters: [...X.brgyFilter(), { k: "purok", l: "Purok", o: D.PUROKS }, { k: "category", l: "Category", o: Object.keys(cat) }],
    cols: [
      { k: "name", l: "Business", lead: true, r: (b) => `<b>${X.esc(b.name)}</b><br><small class="muted">${b.id} · ${X.esc(b.category)}</small>` },
      ...X.brgyCol(),
      { k: "ownerName", l: "Owner", r: (b) => `<a href="residents.html#${b.owner}">${X.esc(b.ownerName)}</a><br><small class="muted">${b.ownership}</small>` },
      { k: "purok", l: "Location", hide: 1, r: (b) => `${X.esc(b.address)}<br><small class="muted">${X.esc(X.shortPurok(b.purok))}</small>` },
      { k: "permit", l: "Permit", r: (b) => (b.permit ? `<span class="mono">${b.permit}</span>` : '<span class="muted small">None on file</span>') },
      { k: "status", l: "Status", r: (b) => X.badge(b.status) },
    ],
    onRow: (b) => {
      const m = X.modal({ title: b.name, sub: `${b.id} · ${b.category}`, drawer: true, body: `<div>${X.badge(b.status)}</div><div class="kv"><div><span class="k">Owner</span><span class="v"><a href="residents.html#${b.owner}">${X.esc(b.ownerName)}</a></span></div><div><span class="k">Ownership type</span><span class="v">${b.ownership}</span></div><div><span class="k">Address</span><span class="v">${X.esc(b.address)}</span></div><div><span class="k">Purok</span><span class="v">${X.esc(b.purok)}</span></div><div><span class="k">Permit no.</span><span class="v">${b.permit || "None on file"}</span></div></div>`, foot: X.can("edit") ? `<button class="btn" id="st">Change status</button><a class="btn primary" href="documents.html#new-${b.owner}">${X.icon("file-plus")}Business clearance</a>` : "" });
      m.$("#st")?.addEventListener("click", () => { const s = ["Operating", "Temporarily Closed", "Permanently Closed"]; b.status = s[(s.indexOf(b.status) + 1) % 3]; m.close(); tbl.render(); X.toast("Status changed", `${b.name} is now ${b.status.toLowerCase()}.`); });
    },
  });

  document.getElementById("newBtn")?.addEventListener("click", () => {
    const m = X.modal({ title: "Register a business", size: "lg", body: `<div class="grid-form">${X.fields([
      { n: "name", l: "Business name", req: 1, span: 2 }, { n: "cat", l: "Category", t: "select", o: ["Sari-sari Store", "Food Business", "Restaurant / Eatery", "Retail", "Wholesale", "Agriculture-Related Business", "Transportation", "Construction", "Online Business", "Personal Services", "Repair Services", "Manufacturing", "Other"], req: 1 },
      { n: "owner", l: "Owner / operator (resident)", t: "select", o: D.residents.filter((r) => r.age >= 18).slice(0, 80).map((r) => `${r.id} — ${U.fullName(r)}`), req: 1, span: 2 }, { n: "own", l: "Ownership type", t: "select", o: ["Owner", "Co-owner", "Operator", "Family Business Member", "Other"], req: 1 },
      { n: "addr", l: "Business address", req: 1, span: 2 }, { n: "purok", l: "Purok", t: "select", o: D.PUROKS, req: 1 }, { n: "permit", l: "Permit / registration no.", optional: 1 }, { n: "contact", l: "Contact number", t: "tel", optional: 1 },
    ])}</div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">Submit for review</button>` });
    m.$("#ok").onclick = () => { if (!X.validate(m.el)) return; m.close(); X.toast("Business submitted", "Marked pending verification and linked to the owner's record."); };
  });
})();
