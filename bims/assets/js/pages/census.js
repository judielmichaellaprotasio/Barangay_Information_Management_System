/* Census & Population — Module 9 */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const page = X.shell({ page: "census", title: "Census", crumbs: ["Services", "Census"], sub: "Plan house-to-house census activities, assign enumerators to puroks and review what they submit.", actions: X.can("approve") ? `<button class="btn primary" id="newBtn">${X.icon("plus")}New census activity</button>` : `<button class="btn primary" id="encBtn">${X.icon("clipboard-pen")}Encode household visit</button>` });
  if (!page) return;
  const C = D.census.find((c) => c.status === "Ongoing");
  const ongoing = D.census.filter((c) => c.status === "Ongoing");
  const vis = C.puroks.reduce((a, p) => a + p.visited, 0), tgt = C.puroks.reduce((a, p) => a + p.target, 0), ver = C.puroks.reduce((a, p) => a + p.verified, 0), flags = C.puroks.reduce((a, p) => a + p.flags, 0);
  const steps = ["Activity created", "Staff assigned to puroks", "Households visited", "Records checked for duplicates", "Submitted for verification", "Reviewed and approved", "Census report generated"];

  page.innerHTML = `
  <section class="panel">
    <div class="panel-h"><div><h2>${X.esc(C.title)}${X.multi ? ` — ${X.esc(C.barangay)}` : ""}</h2><p>${C.id} · ${X.fmtDate(C.start)} – ${X.fmtDate(C.end)} · 12 days left</p></div>${X.badge(C.status)}</div>
    <div class="panel-b" style="display:flex;flex-direction:column;gap:20px">
      <div class="stats">
        ${X.stat({ l: "Households visited", v: `${vis} / ${tgt}`, i: "door-open", d: `${Math.round((vis / tgt) * 100)}% complete` })}
        ${X.stat({ l: "Residents recorded", v: Math.round(vis * 3.2), i: "users", tone: "gold" })}
        ${X.stat({ l: "Verified households", v: ver, i: "badge-check", tone: "green" })}
        ${X.stat({ l: "Pending verification", v: vis - ver, i: "hourglass", tone: "orange" })}
        ${X.stat({ l: "Duplicates flagged", v: flags, i: "copy", tone: "red" })}
      </div>
      <div class="pipeline">${steps.map((s, i) => `<div class="stage" style="cursor:default;${i < 3 ? "border-color:var(--green)" : i === 3 ? "border-color:var(--blue);box-shadow:0 0 0 3px var(--blue-soft)" : ""}"><div class="l">Step ${i + 1}</div><b style="font-size:14px">${s}</b></div>`).join("")}</div>
    </div>
  </section>
  <section class="panel">
    <div class="panel-h"><div><h2>Progress by purok</h2><p>Assigned enumerators and field status</p></div></div>
    <div class="table-wrap"><table class="t stack"><thead><tr><th>Purok</th><th>Enumerator</th><th>Progress</th><th class="r">Visited</th><th class="r">Verified</th><th class="r">Flags</th><th></th></tr></thead><tbody>
      ${C.puroks.map((p, i) => { const pc = Math.round((p.visited / p.target) * 100); return `<tr><td class="lead" data-l="Purok"><b>${X.esc(p.purok)}</b></td><td data-l="Enumerator">${X.person(p.staff, i % 3 === 1 ? "Offline · 2 queued" : "Synced")}</td><td data-l="Progress"><span class="cv" style="display:flex;align-items:center;gap:10px;min-width:140px"><span class="stackbar" style="flex:1;height:8px"><i style="width:${pc}%;background:${pc === 100 ? "var(--green)" : "var(--blue)"}"></i></span><b class="num">${pc}%</b></span></td><td data-l="Visited" class="r num">${p.visited}/${p.target}</td><td data-l="Verified" class="r num">${p.verified}</td><td data-l="Flags" class="r">${p.flags ? `<span class="badge b-red plain">${p.flags}</span>` : "0"}</td><td data-l=""><button class="btn sm" data-review="${i}">Review</button></td></tr>`; }).join("")}
    </tbody></table></div>
  </section>
  ${X.multi ? `<section class="panel"><div class="panel-h"><div><h2>Ongoing census in every barangay</h2><p>Open a barangay to review its enumerators' submissions</p></div></div><div class="list">${ongoing.map((c) => { const v = c.puroks.reduce((a, p) => a + p.visited, 0), g = c.puroks.reduce((a, p) => a + p.target, 0), pc = Math.round((v / g) * 100); return `<div class="list-item" style="align-items:center;flex-wrap:wrap"><span class="ico">${X.icon("map-pin")}</span><span class="body" style="min-width:160px"><b>${X.esc(c.barangay)}</b><br><small class="muted">${c.id} · ${v} of ${g} households</small></span><span style="display:flex;align-items:center;gap:10px;flex:1 1 160px;max-width:260px"><span class="stackbar" style="flex:1;height:8px"><i style="width:${pc}%;background:var(--blue)"></i></span><b class="num">${pc}%</b></span><button class="btn sm" onclick="BIMS.ui.setScope('${X.esc(c.barangay)}')">Open</button></div>`; }).join("")}</div></section>` : ""}
  <div class="grid g-2">
    <section class="panel"><div class="panel-h"><div><h2>Past census activities</h2></div></div><div class="list">${D.census.filter((c) => c.status === "Completed").map((c) => `<div class="list-item" style="align-items:center"><span class="ico">${X.icon("clipboard-check")}</span><span class="body"><b>${X.esc(c.title)}</b><br><small class="muted">${X.multi ? X.esc(c.barangay) + " · " : ""}${c.id} · ${X.fmtDate(c.start)} – ${X.fmtDate(c.end)}</small></span>${X.badge(c.status)}</div>`).join("")}</div></section>
    <section class="panel"><div class="panel-h"><div><h2>Offline field collection</h2></div></div><div class="panel-b" style="display:flex;flex-direction:column;gap:12px"><p>Enumerators on approved tablets can keep encoding without signal. Entries are encrypted on the device and sync when the connection returns.</p><div class="notice">${X.icon("wifi-off")}<span>Try it: switch the <b>Online</b> chip at the top to offline, then encode a visit.</span></div></div></section>
  </div>`;
  X.paint();

  page.addEventListener("click", (e) => {
    const b = e.target.closest("[data-review]"); if (!b) return;
    const p = C.puroks[+b.dataset.review];
    const m = X.modal({ title: `Review — ${p.purok}`, sub: `${p.visited - p.verified} submissions waiting · enumerator ${p.staff}`, size: "lg",
      body: `${p.flags ? `<div class="notice red">${X.icon("copy")}<span>${p.flags} possible duplicate${p.flags > 1 ? "s" : ""} found. Compare before approving.</span></div>` : ""}<div class="list" style="border:1px solid var(--line);border-radius:12px">${D.households.filter((h) => h.purok === p.purok).slice(0, 5).map((h, i) => `<label class="list-item" style="align-items:center;cursor:pointer"><input type="checkbox" checked style="width:20px;height:20px;accent-color:var(--blue)"><span class="body"><b>${X.esc(h.headName)} household</b> · ${h.size} members<br><small class="muted">${X.esc(h.house + " " + h.street)} · visited ${X.fmtDate(U.daysAgo(i + 1))}</small></span>${i === 0 && p.flags ? '<span class="badge b-red plain">Possible duplicate</span>' : '<span class="badge b-gold plain">New data</span>'}</label>`).join("")}</div>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn danger" id="ret">Return selected</button><button class="btn primary" id="ok">Approve selected</button>` });
    m.$("#ok").onclick = () => { m.close(); X.toast("Census entries approved", "The central database was updated."); };
    m.$("#ret").onclick = () => { m.close(); X.toast("Returned to enumerator", "They'll see your notes on their tablet.", "warn"); };
  });

  const encode = () => {
    const off = X.store.get("bims-offline", false);
    const m = X.modal({ title: "Encode household visit", sub: off ? "Offline — this entry will be saved locally and synced later." : "Saved directly to the census activity.", size: "lg", body: `${off ? `<div class="notice gold">${X.icon("wifi-off")}<span>No connection. The entry is encrypted on this device and added to the sync queue.</span></div>` : ""}<div class="grid-form">${X.fields([{ n: "purok", l: "Purok", t: "select", o: D.PUROKS, req: 1 }, { n: "house", l: "House no.", req: 1 }, { n: "street", l: "Street", t: "select", o: D.STREETS, req: 1 }, { n: "head", l: "Household head", req: 1 }, { n: "members", l: "Number of members", t: "number", req: 1 }, { n: "occ", l: "Occupancy", t: "select", o: ["Owner-Occupied", "Rented", "Shared", "Family-Owned"] }, { n: "cons", l: "Construction type", t: "select", o: ["Concrete", "Semi-Concrete", "Wood", "Light Materials", "Bamboo / Nipa", "Mixed Materials"] }, { n: "notes", l: "Enumerator notes", t: "textarea", span: "all", optional: 1 }])}</div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">${off ? "Save offline" : "Submit visit"}</button>` });
    m.$("#ok").onclick = () => { if (!X.validate(m.el)) return; m.close(); off ? X.toast("Saved offline", "Added to the sync queue (3 pending).", "warn") : X.toast("Visit submitted", "Waiting for verification."); };
  };
  document.getElementById("encBtn")?.addEventListener("click", encode);
  document.getElementById("newBtn")?.addEventListener("click", () => {
    const m = X.modal({ title: "New census activity", size: "lg", body: `<div class="grid-form">${X.fields([{ n: "title", l: "Census title", req: 1, span: "all" }, { n: "start", l: "Start date", t: "date", req: 1 }, { n: "end", l: "End date", t: "date", req: 1 }])}</div><div class="form-section"><h3>Assign enumerators</h3><div class="grid-form">${D.PUROKS.map((p, i) => X.fields([{ n: "s" + i, l: p, t: "select", o: D.STAFF, v: D.STAFF[i % D.STAFF.length] }])).join("")}</div></div><div class="form-section"><h3>Include in this census</h3><div class="grid-form">${X.fields([{ n: "a", l: "Household & resident details", t: "check", v: 1 }, { n: "b", l: "Property, house type & occupancy", t: "check", v: 1 }, { n: "c", l: "Voter registration information", t: "check" }, { n: "d", l: "Livelihood & farming", t: "check", v: 1 }])}</div></div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn" id="enc2">Encode a visit instead</button><button class="btn primary" id="ok">Create activity</button>` });
    m.$("#ok").onclick = () => { if (!X.validate(m.el)) return; m.close(); X.toast("Census activity created", "Enumerators were notified of their purok assignments."); };
    m.$("#enc2").onclick = () => { m.close(); encode(); };
  });
  if (location.hash === "#encode") encode();
})();
