/* Farmer & Agricultural Information — Module 8 */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const page = X.shell({ page: "farmers", title: "Farmers & agriculture", crumbs: ["Records", "Farmers & agriculture"], sub: "Residents involved in farming, livestock and fishing — used for agricultural planning and authorized programs.", actions: X.can("edit") ? `<button class="btn primary" id="newBtn">${X.icon("sprout")}Register farmer</button>` : "" });
  if (!page) return;
  const F = D.farmers, types = X.countBy(F, "type"), arr = X.countBy(F, "arrangement");
  const area = F.reduce((a, f) => a + +f.area, 0);

  // Summary cards follow the table's filters (e.g. a purok); "all" shows every record.
  const kpi = (ROWS, f = {}) => { const F = ROWS, arr = X.countBy(F, "arrangement"), area = F.reduce((a, x) => a + +x.area, 0); return `${X.scopeNote(f, { purok: "", type: "Type", category: "Category", status: "Status", sex: "Sex" })}
  <section class="stats">
    ${X.stat({ l: "Recorded farmers", v: F.length, i: "sprout", tone: "green" })}
    ${X.stat({ l: "Total farm area", v: `${area.toFixed(1)} ha`, i: "land-plot", tone: "gold" })}
    ${X.stat({ l: "Landowners", v: arr["Landowner"] || 0, i: "file-badge" })}
    ${X.stat({ l: "Tenant farmers", v: arr["Tenant Farmer"] || 0, i: "handshake", tone: "violet" })}
    ${X.stat({ l: "Farm workers", v: arr["Farm Worker"] || 0, i: "hard-hat", tone: "orange" })}
  </section>`; };
  const drawKpi = (rows, f) => { const el = document.getElementById("kpi"); if (!el) return; el.innerHTML = kpi(rows, f); X.paint(); };
  page.innerHTML = `
  <div id="kpi"></div>
  <div class="grid g-2">
    <section class="panel"><div class="panel-h"><div><h2>Farming types</h2><p>Primary activity per farmer</p></div></div><div class="panel-b">${X.bars(Object.entries(types).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v })), X.C.green)}</div></section>
    <section class="panel"><div class="panel-h"><div><h2>Farming arrangement</h2><p>Ownership and tenancy</p></div></div><div class="panel-b">${X.stackbar(Object.entries(arr).map(([l, v], i) => ({ l, v, c: [X.C.green, X.C.amber, X.C.navy, X.C.steel][i] })))}
      <h3 style="margin:22px 0 10px">Main products</h3><div class="chips">${[...new Set(F.flatMap((f) => f.products.split(", ")))].slice(0, 14).map((p) => `<span class="badge b-green plain">${X.esc(p)}</span>`).join("")}</div></div></section>
  </div>
  <section class="panel" id="tbl"></section>`;
  X.growBars(page);

  X.table(document.getElementById("tbl"), {
    onScope: drawKpi,
    rows: F, keys: ["id", "name", "type", "products", "location"], ph: "Search farmer, product or location",
    filters: [...X.brgyFilter(), { k: "purok", l: "Purok", o: D.PUROKS }, { k: "type", l: "Farming type", o: Object.keys(types) }, { k: "arrangement", l: "Arrangement", o: Object.keys(arr) }],
    cols: [
      { k: "name", l: "Farmer", lead: true, r: (f) => X.person(f.name, `${f.id} · ${f.resident}`) },
      ...X.brgyCol(),
      { k: "type", l: "Farming type" },
      { k: "products", l: "Products", hide: 1 },
      { k: "area", l: "Area (ha)", cls: "r", r: (f) => `<span class="num">${f.area}</span>` },
      { k: "arrangement", l: "Arrangement", r: (f) => X.badge(f.arrangement, true) },
      { k: "location", l: "Farm location", hide: 1 },
    ],
    onRow: (f) => X.modal({ title: f.name, sub: `${f.id} · linked to ${f.resident}`, drawer: true, body: `<div class="kv"><div><span class="k">Farming status</span><span class="v">${X.badge(f.status)}</span></div><div><span class="k">Farming type</span><span class="v">${f.type}</span></div><div><span class="k">Arrangement</span><span class="v">${f.arrangement}</span></div><div><span class="k">Farm area</span><span class="v">${f.area} hectares</span></div><div><span class="k">Farm location</span><span class="v">${X.esc(f.location)}</span></div><div><span class="k">Main products</span><span class="v">${X.esc(f.products)}</span></div></div>`, foot: `<a class="btn" href="residents.html#${f.resident}">Open resident record</a>` }),
  });

  document.getElementById("newBtn")?.addEventListener("click", () => {
    const m = X.modal({ title: "Register a farmer", size: "lg", body: `<div class="grid-form">${X.fields([
      { n: "res", l: "Resident", t: "select", o: D.residents.filter((r) => r.age >= 15).slice(0, 80).map((r) => `${r.id} — ${U.fullName(r)}`), req: 1, span: 2 },
      { n: "status", l: "Farming status", t: "chips", o: ["Farmer", "Not a Farmer", "Prefer not to say"], v: "Farmer", span: "all" },
      { n: "type", l: "Farming type", t: "select", o: ["Rice Farming", "Corn Farming", "Vegetable Farming", "Fruit Farming", "Coconut Farming", "Root Crop Farming", "Livestock Raising", "Poultry Raising", "Fishing / Aquaculture", "Other"], req: 1 },
      { n: "arr", l: "Farming arrangement", t: "select", o: ["Landowner", "Tenant Farmer", "Farm Worker", "Farm Operator", "Other"], req: 1 },
      { n: "area", l: "Farm area (ha)", t: "number", optional: 1 }, { n: "loc", l: "Farm location", req: 1, span: 2 }, { n: "prod", l: "Main agricultural products", ph: "e.g. Cavendish banana, palay", span: 2 },
    ])}</div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">Submit for review</button>` });
    m.$("#ok").onclick = () => { if (!X.validate(m.el)) return; m.close(); X.toast("Farmer record submitted", "Agricultural reports update once it's approved."); };
  });
})();
