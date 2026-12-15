/* Property, Landlord, Rental & Occupancy (Module 5) + House Type & Condition (Module 6) */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const page = X.shell({ page: "properties", title: "Properties & rentals", crumbs: ["Records", "Properties & rentals"], sub: "Property ownership is kept separate from residency. Occupancy history is never deleted when a new tenant moves in.", actions: X.can("edit") ? `<button class="btn" id="tenantBtn">${X.icon("key-round")}Record tenant</button><button class="btn primary" id="newBtn">${X.icon("building")}Register property</button>` : "" });
  if (!page) return;
  const P = D.properties, RT = D.rentals;
  const occ = X.countBy(P, "occupancy"), cons = X.countBy(P, "construction"), cond = X.countBy(P, "condition");
  const condOrder = ["Good Condition", "Needs Minor Repair", "Needs Major Repair", "Poor Condition", "Unsafe / Needs Inspection"];
  const condColor = [X.C.green, X.C.amber, X.C.orange, X.C.rust, X.C.deep];

  // Summary cards follow the table's filters (e.g. a purok); "all" shows every record.
  const kpi = (ROWS, f = {}) => { const P = ROWS, occ = X.countBy(P, "occupancy"), RT = D.rentals.filter((r) => P.some((p) => p.id === r.property)); return `${X.scopeNote(f, { purok: "", type: "Type", category: "Category", status: "Status", sex: "Sex" })}
  <section class="stats">
    ${X.stat({ l: "Properties", v: P.length, i: "building-2" })}
    ${X.stat({ l: "Owner-occupied", v: occ["Owner-Occupied"] || 0, i: "house", tone: "green" })}
    ${X.stat({ l: "Rented", v: occ["Rented"] || 0, i: "key-round", tone: "gold" })}
    ${X.stat({ l: "Vacant", v: occ["Vacant"] || 0, i: "door-open", tone: "violet" })}
    ${X.stat({ l: "Current tenants", v: RT.filter((r) => r.status === "Current").length, i: "users", tone: "orange", d: `${RT.filter((r) => r.status === "Former").length} former tenants on record` })}
  </section>`; };
  const drawKpi = (rows, f) => { const el = document.getElementById("kpi"); if (!el) return; el.innerHTML = kpi(rows, f); X.paint(); };
  page.innerHTML = `
  <div id="kpi"></div>
  <section class="panel"><div class="tabs" role="tablist" id="secTabs"><button class="on" data-s="props">Properties</button><button data-s="rent">Rentals & tenants</button><button data-s="cond">House type & condition</button></div><div id="sec"></div></section>`;

  const sec = document.getElementById("sec");
  const views = {
    props() {
      X.table(sec, {
    onScope: drawKpi,
        rows: P, keys: ["id", "owner", "street", "purok", "house"], ph: "Search property ID, owner or street",
        filters: [...X.brgyFilter(), { k: "occupancy", l: "Occupancy", o: ["Owner-Occupied", "Rented", "Shared", "Family-Owned", "Vacant"] }, { k: "purok", l: "Purok", o: D.PUROKS }],
        cols: [
          { k: "id", l: "Property", lead: true, r: (p) => `<b>${X.esc(p.house + " " + p.street)}</b><br><small class="muted">${p.id} · ${X.esc(X.shortPurok(p.purok))}</small>` },
          ...X.brgyCol(),
          { k: "owner", l: "Owner / landlord", r: (p) => `${X.esc(p.owner)}${p.ownerResident ? "" : '<br><small class="muted">Non-resident owner</small>'}` },
          { k: "construction", l: "Construction", hide: 1 },
          { k: "condition", l: "Condition", r: (p) => X.badge(p.condition, true) },
          { k: "occupancy", l: "Occupancy", r: (p) => X.badge(p.occupancy) },
        ],
        onRow: view,
      });
    },
    rent() {
      X.table(sec, {
        rows: RT, keys: ["id", "tenant", "landlord", "property"], ph: "Search tenant, landlord or property",
        tabs: { k: "status", o: ["Current", "Former"] },
        cols: [
          { k: "tenant", l: "Tenant", lead: true, r: (r) => X.person(r.tenant, `${r.id} · ${r.household}`) },
          ...X.brgyCol(),
          { k: "property", l: "Property", r: (r) => { const p = P.find((x) => x.id === r.property); return `${X.esc(p.house + " " + p.street)}<br><small class="muted">${r.property}</small>`; } },
          { k: "landlord", l: "Landlord", hide: 1 },
          { k: "moveIn", l: "Move-in", r: (r) => `<span class="mono">${X.fmtDate(r.moveIn)}</span>` },
          { k: "moveOut", l: "Move-out", r: (r) => `<span class="mono">${r.moveOut ? X.fmtDate(r.moveOut) : "—"}</span>` },
          { k: "occupants", l: "Occupants", cls: "r" },
          { k: "status", l: "Status", r: (r) => X.badge(r.status) },
        ],
        onRow: (r) => view(P.find((p) => p.id === r.property)),
      });
    },
    cond() {
      sec.innerHTML = `<div class="panel-b"><div class="grid g-2">
        <div><h3 style="margin-bottom:14px">General house condition</h3>${X.stackbar(condOrder.map((l, i) => ({ l: l.replace(" Condition", "").replace(" / Needs Inspection", ""), v: cond[l] || 0, c: condColor[i] })))}
          <div class="notice gold" style="margin-top:18px">${X.icon("clipboard-check")}<span>Conditions are recorded only from an inspection or documented source, not from assumptions. ${(cond["Unsafe / Needs Inspection"] || 0) + (cond["Poor Condition"] || 0)} houses are flagged for follow-up.</span></div></div>
        <div><h3 style="margin-bottom:14px">Construction type</h3>${X.bars(Object.entries(cons).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v })))}</div>
      </div></div>
      <div class="table-wrap" style="border-top:1px solid var(--line)"><table class="t stack"><thead><tr><th>Flagged property</th><th>Construction</th><th>Floors</th><th>Condition</th><th>Last assessed</th></tr></thead><tbody>${P.filter((p) => /Poor|Unsafe|Major/.test(p.condition)).map((p) => `<tr><td class="lead" data-l="Property"><b>${X.esc(p.house + " " + p.street)}</b><br><small class="muted">${p.id} · ${X.esc(X.shortPurok(p.purok))}</small></td><td data-l="Construction">${p.construction}</td><td data-l="Floors">${p.floors}</td><td data-l="Condition">${X.badge(p.condition)}</td><td data-l="Assessed"><span class="mono">${X.fmtDate(p.assessed)}</span></td></tr>`).join("")}</tbody></table></div>`;
      X.paint(); X.growBars(sec);
    },
  };
  document.getElementById("secTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-s]"); if (!b) return; [...b.parentElement.children].forEach((x) => x.classList.toggle("on", x === b)); views[b.dataset.s](); });
  views.props();

  function view(p) {
    const hist = RT.filter((r) => r.property === p.id).sort((a, b) => b.moveIn.localeCompare(a.moveIn));
    const hh = D.households.find((h) => h.id === p.household);
    const m = X.modal({
      title: `${p.house} ${p.street}`, sub: `${p.id} · ${X.esc(p.purok)}`, drawer: true,
      body: `<div style="display:flex;gap:8px;flex-wrap:wrap">${X.badge(p.occupancy)}${X.badge(p.condition, true)}</div>
      <div class="kv"><div><span class="k">Property type</span><span class="v">${p.type}</span></div><div><span class="k">Construction</span><span class="v">${p.construction}</span></div><div><span class="k">Floors</span><span class="v">${p.floors}</span></div><div><span class="k">Last assessed</span><span class="v">${X.fmtDate(p.assessed)}</span></div></div>
      <div class="form-section"><h3>Owner / landlord</h3><div class="kv"><div><span class="k">Name</span><span class="v">${X.esc(p.owner)}</span></div><div><span class="k">Residency</span><span class="v">${p.ownerResident ? "Barangay resident" : "Non-resident owner"}</span></div><div><span class="k">Ownership</span><span class="v">Verified title on file</span></div></div></div>
      <div class="form-section"><h3>Current occupants</h3>${hh ? `<a href="households.html#${hh.id}">${hh.id}</a> — ${X.esc(hh.headName)} household, ${hh.size} member${hh.size > 1 ? "s" : ""}` : '<span class="muted">No current occupants</span>'}</div>
      <div class="form-section"><h3>Occupancy history</h3>${hist.length ? `<div class="timeline">${hist.map((r) => `<div class="tl ${r.status === "Current" ? "now" : "done"}"><b>${X.esc(r.tenant)} ${r.status === "Current" ? "(current tenant)" : ""}</b><small>${X.fmtDate(r.moveIn)} – ${r.moveOut ? X.fmtDate(r.moveOut) : "present"} · ${r.occupants} occupants</small></div>`).join("")}</div>` : `<p class="muted small">${p.occupancy === "Vacant" ? "Vacant — no occupancy records." : "Owner-occupied since registration."}</p>`}</div>
      <div class="notice">${X.icon("shield")}<span>Releasing landlord or renter information outside the barangay needs a lawful purpose and an authorized request. Every disclosure is logged.</span></div>`,
      foot: X.can("edit") ? `${hist.some((r) => r.status === "Current") ? `<button class="btn" id="moveOut">${X.icon("log-out")}Record move-out</button>` : ""}<button class="btn primary" id="assess">${X.icon("clipboard-check")}New assessment</button>` : "",
    });
    m.$("#moveOut")?.addEventListener("click", async () => { m.close(); if (await X.confirmBox({ title: "Record move-out?", text: "The tenant's record will be kept as a former occupant with today's move-out date.", ok: "Record move-out" })) { const r = hist.find((x) => x.status === "Current"); r.status = "Former"; r.moveOut = U.iso(U.today); X.toast("Move-out recorded", "Occupancy history was preserved."); } });
    m.$("#assess")?.addEventListener("click", () => { m.close(); assess(p); });
  }

  function assess(p) {
    const m = X.modal({ title: "House assessment", sub: `${p.id} · ${X.esc(p.house + " " + p.street)}`, body: `<div class="grid-form">${X.fields([{ n: "c", l: "Construction type", t: "select", o: ["Concrete", "Semi-Concrete", "Wood", "Light Materials", "Bamboo / Nipa", "Mixed Materials", "Other"], v: p.construction, req: 1 }, { n: "f", l: "Number of floors", t: "number", v: p.floors }, { n: "cond", l: "General condition", t: "chips", o: ["Good Condition", "Needs Minor Repair", "Needs Major Repair", "Poor Condition", "Unsafe / Needs Inspection"], v: p.condition, span: "all" }, { n: "basis", l: "Basis of assessment", t: "select", o: ["On-site inspection", "Engineering office report", "Census enumerator observation"], req: 1, span: "all" }])}</div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">Save assessment</button>` });
    m.$("#ok").onclick = () => { if (!X.validate(m.el)) return; const d = X.formData(m.el); p.construction = d.c; p.condition = d.cond || p.condition; p.assessed = U.iso(U.today); m.close(); views.props(); X.toast("Assessment saved", `${p.id} updated.`); };
  }

  function form(tenant) {
    const m = X.modal({
      title: tenant ? "Record a tenant" : "Register a property", size: "lg",
      body: tenant ? `<div class="grid-form">${X.fields([{ n: "p", l: "Property", t: "select", o: P.filter((p) => p.occupancy === "Rented" || p.occupancy === "Vacant").map((p) => `${p.id} — ${p.house} ${p.street}`), req: 1, span: 2 }, { n: "hh", l: "Tenant household", t: "select", o: D.households.map((h) => `${h.id} — ${h.headName}`), req: 1 }, { n: "in", l: "Move-in date", t: "date", req: 1 }, { n: "n", l: "Number of occupants", t: "number" }])}</div><div class="notice">${X.icon("history")}<span>The previous tenant stays in the occupancy history.</span></div>`
        : `<div class="form-section"><h3>Location</h3><div class="grid-form">${X.fields([{ n: "house", l: "House no.", req: 1 }, { n: "street", l: "Street", t: "select", o: D.STREETS, req: 1 }, { n: "purok", l: "Purok", t: "select", o: D.PUROKS, req: 1 }, { n: "type", l: "Property type", t: "select", o: ["Residential", "Residential-Commercial", "Commercial", "Other"] }])}</div></div>
           <div class="form-section"><h3>Ownership & occupancy</h3><div class="grid-form">${X.fields([{ n: "owner", l: "Owner / landlord name", req: 1, hint: "The owner doesn't need to live in the barangay." }, { n: "ownerContact", l: "Owner contact", t: "tel", optional: 1 }, { n: "occ", l: "Occupancy type", t: "chips", o: ["Owner-Occupied", "Rented", "Shared", "Family-Owned", "Vacant", "Other"], span: "all" }])}</div></div>
           <div class="form-section"><h3>House type</h3><div class="grid-form">${X.fields([{ n: "cons", l: "Construction type", t: "select", o: ["Concrete", "Semi-Concrete", "Wood", "Light Materials", "Bamboo / Nipa", "Mixed Materials", "Other"] }, { n: "floors", l: "Floors", t: "number" }, { n: "cond", l: "Condition (if assessed)", t: "select", o: ["Good Condition", "Needs Minor Repair", "Needs Major Repair", "Poor Condition", "Unsafe / Needs Inspection"], optional: 1 }])}</div></div>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">${tenant ? "Save tenant" : "Register property"}</button>`,
    });
    m.$("#ok").onclick = () => { if (!X.validate(m.el)) return; m.close(); X.toast(tenant ? "Tenant recorded" : "Property registered", tenant ? "Linked to the property's occupancy record." : `PROP-${U.pad(P.length + 1)} created.`); };
  }
  document.getElementById("newBtn")?.addEventListener("click", () => form(false));
  document.getElementById("tenantBtn")?.addEventListener("click", () => form(true));
})();
