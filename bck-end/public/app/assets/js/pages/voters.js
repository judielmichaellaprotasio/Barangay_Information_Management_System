/* Voter Registration Information — Module 3 */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const page = X.shell({ page: "voters", title: "Voter information", crumbs: ["Records", "Voter information"], sub: "A resident is not automatically a voter here. Voter status is recorded and verified separately from residency." });
  if (!page) return;
  const adults = D.residents.filter((r) => r.age >= 18 && !["Deceased", "Transferred"].includes(r.status));
  const c = X.countBy(adults, "voter");
  const loc = X.countBy(adults.filter((r) => r.voter === "Registered"), "voterLoc");

  // Summary cards follow the table's filters (e.g. a purok); "all" shows every record.
  const kpi = (ROWS, f = {}) => { const adults = ROWS, c = X.countBy(adults, "voter"), loc = X.countBy(adults.filter((r) => r.voter === "Registered"), "voterLoc"); return `${X.scopeNote(f, { purok: "", type: "Type", category: "Category", status: "Status", sex: "Sex" })}
  <section class="stats">
    ${X.stat({ l: "Registered voters", v: c["Registered"] || 0, i: "vote", d: "Verified through official source" })}
    ${X.stat({ l: "Registered in this barangay", v: loc["This barangay"] || 0, i: "map-pin", tone: "green" })}
    ${X.stat({ l: "Registered elsewhere", v: (c["Registered"] || 0) - (loc["This barangay"] || 0), i: "map", tone: "violet" })}
    ${X.stat({ l: "Not registered", v: c["Not Registered"] || 0, i: "circle-slash", tone: "orange" })}
    ${X.stat({ l: "Pending verification", v: c["Unverified"] || 0, i: "hourglass", tone: "gold" })}
  </section>`; };
  const drawKpi = (rows, f) => { const el = document.getElementById("kpi"); if (!el) return; el.innerHTML = kpi(rows, f); X.paint(); };
  page.innerHTML = `
  <div id="kpi"></div>
  <div class="grid g-3">
    <section class="panel"><div class="panel-h"><div><h2>Where registered voters are registered</h2><p>Residents registered elsewhere aren't counted as local voters</p></div></div><div class="panel-b">${X.bars(Object.entries(loc).map(([l, v]) => ({ l: { "This barangay": "This barangay", "Another barangay in Panabo City": "Other brgy, Panabo", "Another city or municipality": "Other city / town", "Another province": "Other province" }[l] || l.replace("Another ", "Other "), v })))}</div></section>
    <section class="panel"><div class="panel-h"><div><h2>Registered voters per purok</h2><p>Local registrations only · select a purok to filter</p></div></div><div class="panel-b" id="vpg"></div></section>
    <section class="panel"><div class="panel-h"><div><h2>Rules for voter records</h2></div></div><div class="panel-b" style="display:flex;flex-direction:column;gap:10px;font-size:14.5px">
      ${["Never infer registration from age or residency.", "No political party, candidate preference or voting choice is collected.", "Voter status never affects access to barangay services.", "This is not a replacement for COMELEC's official records."].map((t) => `<div style="display:flex;gap:10px">${X.icon("check")}<span>${t}</span></div>`).join("")}
    </div></section>
  </div>
  <section class="panel" id="tbl"></section>`;
  X.growBars(page);

  const tbl = X.table(document.getElementById("tbl"), {
    onScope: drawKpi,
    rows: adults, keys: ["id", "first", "last", "purok", "voterLoc"], ph: "Search voter by name or resident ID",
    tabs: { k: "voter", o: ["Registered", "Unverified", "Not Registered"] },
    filters: [...X.brgyFilter(), { k: "purok", l: "Purok", o: D.PUROKS }, { k: "voterLoc", l: "Registered at", o: ["This barangay", "Another barangay in Panabo City", "Another city or municipality", "Another province", "Unknown / Unverified"] }],
    sort: "last",
    cols: [
      { k: "last", l: "Resident", lead: true, r: (r) => X.person(U.fullName(r), `VTR-${r.id.slice(-4)} · ${r.id}`) },
      ...X.brgyCol(),
      { k: "age", l: "Age", cls: "r", hide: 1, r: (r) => `<span class="num">${r.age}</span>` },
      { k: "purok", l: "Purok", r: (r) => X.esc(X.shortPurok(r.purok)) },
      { k: "voterLoc", l: "Registered at", r: (r) => X.esc(r.voterLoc) },
      { k: "voterVerified", l: "Verified", r: (r) => `<span class="mono">${X.fmtDate(r.voterVerified)}</span>` },
      { k: "voter", l: "Status", r: (r) => X.badge(r.voter) },
    ],
    onRow: verify,
  });

  function verify(r) {
    const m = X.modal({
      title: "Update voter information", sub: `${U.fullName(r)} · ${r.id}`,
      body: `<div class="notice gold">${X.icon("info")}<span>Record "Registered" only after checking an official source or document. Otherwise keep it as Unverified.</span></div>
      <div class="grid-form">${X.fields([
        { n: "voter", l: "Is the resident a registered voter?", t: "chips", o: ["Registered", "Not Registered", "Unverified"], v: r.voter, span: "all" },
        { n: "loc", l: "Registration location", t: "select", o: ["This barangay", "Another barangay in Panabo City", "Another city or municipality", "Another province", "Unknown / Unverified"], v: r.voterLoc, span: 2 },
        { n: "src", l: "Verified through", t: "select", o: ["COMELEC voter certification", "Voter's ID / record presented", "COMELEC precinct finder (official)", "Not yet verified"], req: 1 },
        { n: "date", l: "Verification date", t: "date", v: U.iso(U.today) },
        { n: "remarks", l: "Remarks", t: "textarea", optional: 1, span: "all" },
      ])}</div><p class="small muted">Saved with your account (${X.esc(X.meName())}) as the verifying staff.</p>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">Save voter record</button>`,
    });
    m.$("#ok").onclick = () => {
      if (!X.validate(m.el)) return;
      const d = X.formData(m.el);
      r.voter = d.voter || r.voter; r.voterLoc = d.loc || r.voterLoc; r.voterVerified = d.voter === "Registered" ? d.date : "";
      m.close(); tbl.render(); X.toast("Voter record saved", "Voter statistics were updated.");
    };
  }
  // Compact purok grid (was a 19-row bar list). Clicking a tile filters the table, and the
  // highlighted tile follows the Purok dropdown.
  const drawVpg = () => { const on = tbl.state.f.purok || ""; document.getElementById("vpg").innerHTML = X.purokGrid(D.PUROKS.map((p) => ({ p, v: adults.filter((r) => r.purok === p && r.voterLoc === "This barangay").length })), { color: "var(--amber)", clickable: true, on, unit: "local voters" }); X.paint(); };
  document.getElementById("vpg").addEventListener("click", (e) => { const b = e.target.closest("[data-purok]"); if (!b) return; tbl.setFilter("purok", tbl.state.f.purok === b.dataset.purok ? "" : b.dataset.purok); drawVpg(); });
  document.getElementById("tbl").addEventListener("change", (e) => { if (e.target.matches('[data-f="purok"]')) drawVpg(); });
  drawVpg();
})();
