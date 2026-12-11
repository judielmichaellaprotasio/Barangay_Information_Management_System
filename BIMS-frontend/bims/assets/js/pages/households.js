/* Household & Family Management — Module 4 */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const page = X.shell({ page: "households", title: "Households & families", crumbs: ["Records", "Households"], sub: "Residents grouped by household, with each member's relationship to the household head.", actions: X.can("edit") ? `<button class="btn primary" id="newBtn">${X.icon("house-plus")}Register household</button>` : "" });
  if (!page) return;
  const H = D.households;
  const types = X.countBy(H, "type");
  const members = H.reduce((a, h) => a + h.size, 0);

  page.innerHTML = `
  <section class="stats">
    ${X.stat({ l: "Households", v: H.length, i: "home" })}
    ${X.stat({ l: "Household members", v: members, i: "users", tone: "gold" })}
    ${X.stat({ l: "Average size", v: (members / H.length).toFixed(1), i: "ruler", tone: "green" })}
    ${X.stat({ l: "Extended families", v: types["Extended family"] || 0, i: "network", tone: "violet" })}
    ${X.stat({ l: "Pending verification", v: H.filter((h) => h.status !== "Active").length, i: "hourglass", tone: "orange" })}
  </section>
  <div class="grid g-main">
    <section class="panel" id="tbl"></section>
    <section class="panel" style="align-self:start">
      <div class="panel-h"><div><h2>How residents join a household</h2><p>Four supported registration methods</p></div></div>
      <div class="panel-b"><div class="timeline">
        <div class="tl done"><b>Household-head registration</b><small>The head registers family members online or at the office.</small></div>
        <div class="tl done"><b>Individual registration</b><small>A resident registers alone and is linked to an existing household later.</small></div>
        <div class="tl done"><b>Staff-assisted</b><small>Authorized staff encode the information at the barangay hall.</small></div>
        <div class="tl done"><b>House-to-house census</b><small>Enumerators collect details during field activities.</small></div>
      </div>
      <div class="notice" style="margin-top:18px">${X.icon("copy-check")}<span>Before a member is added, the system checks for an existing record with the same name and birth date to prevent duplicates.</span></div></div>
    </section>
  </div>`;

  const tbl = X.table(document.getElementById("tbl"), {
    rows: H, keys: ["id", "headName", "purok", "street", "house"], ph: "Search household ID, head or street",
    filters: [...X.brgyFilter(), { k: "purok", l: "Purok", o: D.PUROKS }, { k: "type", l: "Type", o: ["Nuclear family", "Extended family", "Single-person"] }],
    sort: "id",
    cols: [
      { k: "id", l: "Household", lead: true, r: (h) => X.person(h.headName, h.id) },
      ...X.brgyCol(),
      { k: "purok", l: "Address", r: (h) => `${X.esc(h.house + " " + h.street)}<br><small class="muted">${X.esc(X.shortPurok(h.purok))}</small>` },
      { k: "size", l: "Members", cls: "r", r: (h) => `<span class="num">${h.size}</span>` },
      { k: "type", l: "Type", hide: 1 },
      { k: "status", l: "Status", r: (h) => X.badge(h.status) },
    ],
    onRow: view,
  });

  function view(h) {
    const ms = h.members.map((m) => U.byId[m]);
    const prop = D.properties.find((p) => p.household === h.id);
    const m = X.modal({
      title: `${h.headName} household`, sub: `${h.id} · ${X.esc(h.house + " " + h.street + ", " + h.purok)}`, drawer: true,
      body: `<div class="kv"><div><span class="k">Household type</span><span class="v">${h.type}</span></div><div><span class="k">Registered</span><span class="v">${X.fmtDate(h.registered)}</span></div><div><span class="k">Dwelling</span><span class="v">${prop ? `${prop.occupancy} · ${prop.construction}` : "—"}</span></div><div><span class="k">Status</span><span class="v">${X.badge(h.status)}</span></div></div>
      <div class="form-section"><h3>Members (${ms.length})</h3>
        <div class="list" style="border:1px solid var(--line);border-radius:12px">${ms.map((r) => `<a class="list-item" href="residents.html#${r.id}" style="text-decoration:none;color:inherit;align-items:center;padding:12px 14px">${X.person(U.fullName(r), `${r.age} yrs · ${r.occupation}`)}<span style="margin-left:auto;display:flex;gap:6px;align-items:center"><span class="badge ${r.relation === "Head" ? "b-blue" : "b-grey"} plain">${r.relation}</span></span></a>`).join("")}</div>
      </div>`,
      foot: X.can("edit") ? `<button class="btn" id="linkBtn">${X.icon("link")}Link existing resident</button><a class="btn primary" href="residents.html#new">${X.icon("user-plus")}Add new member</a>` : "",
    });
    m.$("#linkBtn")?.addEventListener("click", () => { m.close(); link(h); });
  }

  function link(h) {
    const m = X.modal({ title: `Link a resident to ${h.id}`, size: "sm", body: `<div class="grid-form">${X.fields([{ n: "res", l: "Resident", t: "select", o: D.residents.filter((r) => r.household !== h.id).slice(0, 60).map((r) => `${r.id} — ${U.fullName(r)}`), req: 1, span: "all" }, { n: "rel", l: "Relationship to head", t: "select", o: ["Spouse", "Child", "Parent", "Sibling", "Relative", "Other"], req: 1, span: "all" }])}</div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">Link resident</button>` });
    m.$("#ok").onclick = () => { if (!X.validate(m.el)) return; m.close(); X.toast("Resident linked", `Added to ${h.id}. Household statistics were updated.`); };
  }

  function form() {
    const m = X.modal({
      title: "Register a household", sub: "Creates a Household ID. Members are linked to existing resident records or registered new.", size: "lg",
      body: `<form id="hf" novalidate style="display:flex;flex-direction:column;gap:22px"><div class="form-section"><h3>Address</h3><div class="grid-form">${X.fields([{ n: "house", l: "House no.", req: 1 }, { n: "street", l: "Street", t: "select", o: D.STREETS, req: 1 }, { n: "purok", l: "Purok", t: "select", o: D.PUROKS, req: 1 }, { n: "type", l: "Household type", t: "select", o: ["Nuclear family", "Extended family", "Single-person", "Other"] }])}</div></div>
      <div class="form-section"><h3>Household head</h3><div class="grid-form">${X.fields([{ n: "head", l: "Search existing resident", t: "select", o: D.residents.filter((r) => r.age >= 18).slice(0, 80).map((r) => `${r.id} — ${U.fullName(r)}`), req: 1, span: 2, hint: "Not in the list? Register the resident first." }])}</div></div>
      <div class="form-section"><h3>Members</h3><div id="mem" style="display:flex;flex-direction:column;gap:10px"></div><button type="button" class="btn" id="addMem" style="align-self:flex-start">${X.icon("plus")}Add member</button></div></form>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">${X.icon("check")}Save household</button>`,
    });
    const add = () => { const d = document.createElement("div"); d.className = "grid-form"; d.innerHTML = X.fields([{ n: "m_" + Date.now(), l: "Resident", t: "select", o: D.residents.slice(0, 80).map((r) => `${r.id} — ${U.fullName(r)}`), span: 2 }, { n: "r_" + Date.now(), l: "Relationship", t: "select", o: ["Spouse", "Child", "Parent", "Sibling", "Relative", "Other"] }]); m.$("#mem").appendChild(d); };
    add();
    m.$("#addMem").onclick = add;
    m.$("#ok").onclick = () => { if (!X.validate(m.$("#hf"))) return; m.close(); X.toast("Household registered", `HH-${U.pad(H.length + 1)} was created and sent for verification.`); };
  }

  document.getElementById("newBtn")?.addEventListener("click", form);
  const hh = H.find((h) => h.id === location.hash.slice(1));
  if (hh) view(hh);
})();
