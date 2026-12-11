/* Dashboard — Module 1 */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const R = D.residents;
  const role = X.role;
  const greet = X.multi && role === "super" ? `Overview of all ${D.BARANGAYS.length} barangays in Panabo City. Choose a barangay to manage its records.` : { admin: "Here's the state of the system and the barangay today.", secretary: "Here's what needs your review today.", staff: "Here are your encoding and census tasks for today.", official: "Aggregated population figures for planning. Personal records are not shown to officials." }[role] || `Managing Barangay ${X.scope}: every record and sensitive field is visible to you.`;
  const greetTitle = X.me.name ? `Magandang umaga, ${X.me.name.replace(/^(Hon\.|Ma\.|Kgd\.)\s*/, "").split(" ")[0]}` : "Magandang umaga";
  const heroActions = X.can("edit") ? `<a class="btn" href="census.html">${X.icon("clipboard-list")}Census</a><a class="btn gold" href="residents.html#new">${X.icon("user-plus")}Register resident</a>` : `<a class="btn primary" href="reports.html">${X.icon("chart-column")}Open reports</a>`;
  const page = X.shell({ page: "dashboard", title: greetTitle, hero: " " });
  if (!page) return;

  const active = R.filter((r) => !["Deceased", "Transferred", "Archived"].includes(r.status));
  const verified = R.filter((r) => r.status === "Verified").length;
  const pending = R.filter((r) => r.status === "Pending Verification").length;
  const pendDocs = D.documents.filter((d) => ["Submitted", "Under Review"].includes(d.status)).length;
  const issued = D.documents.filter((d) => d.status === "Issued").length;
  const voters = X.countBy(active.filter((r) => r.age >= 18), "voter");
  const cen = D.census.find((c) => c.status === "Ongoing"); const cens = D.census.filter((c) => c.status === "Ongoing");
  const cenV = cens.reduce((a, c) => a + c.puroks.reduce((s, p) => s + p.visited, 0), 0), cenT = cens.reduce((a, c) => a + c.puroks.reduce((s, p) => s + p.target, 0), 0);

  // Age groups
  const groups = [["0–4", 0, 4], ["5–12", 5, 12], ["13–17", 13, 17], ["18–29", 18, 29], ["30–44", 30, 44], ["45–59", 45, 59], ["60+", 60, 200]];
  const ageM = groups.map(([, a, b]) => active.filter((r) => r.age >= a && r.age <= b && r.sex === "Male").length);
  const ageF = groups.map(([, a, b]) => active.filter((r) => r.age >= a && r.age <= b && r.sex === "Female").length);
  const byPurok = X.multi ? D.BARANGAYS.map((b) => ({ l: b.name.replace(" (Poblacion)", ""), v: active.filter((r) => r.barangay === b.name).length })) : D.PUROKS.map((p) => ({ l: X.shortPurok(p), v: active.filter((r) => r.purok === p).length }));
  const brgyRows = D.BARANGAYS.map((b) => {
    const rs = R.filter((r) => r.barangay === b.name), c = D.census.find((x) => x.barangay === b.name && x.status === "Ongoing");
    const cv = c ? c.puroks.reduce((a, p) => a + p.visited, 0) : 0, ct = c ? c.puroks.reduce((a, p) => a + p.target, 0) : 1;
    return { b, res: rs.filter((r) => !["Deceased", "Transferred", "Archived"].includes(r.status)).length, hh: D.households.filter((h) => h.barangay === b.name).length, ver: Math.round((rs.filter((r) => r.status === "Verified").length / Math.max(rs.length, 1)) * 100), pend: rs.filter((r) => r.status === "Pending Verification").length, docs: D.documents.filter((d) => d.barangay === b.name && ["Submitted", "Under Review"].includes(d.status)).length, cen: Math.round((cv / ct) * 100), admin: D.users.find((u) => u.barangay === b.name && u.role === "Administrator") };
  });

  const props = D.properties;
  const occRows = Object.entries(X.countBy(props, "occupancy")).map(([l, v]) => ({ l, v })).sort((a, b) => b.v - a.v);
  const tasks = [
    X.can("approve") && { i: "user-check", t: `${pending} resident registrations to verify`, href: "residents.html", tone: "gold" },
    X.can("documents") && { i: "file-clock", t: `${pendDocs} document requests in queue`, href: "documents.html", tone: "blue" },
    X.can("life-events") && { i: "calendar-heart", t: `${D.lifeEvents.filter((e) => ["Submitted", "Under Review"].includes(e.status)).length} life-event updates to review`, href: "life-events.html", tone: "blue" },
    X.can("blotter") && { i: "scale", t: `${D.incidents.filter((i) => i.status === "Mediation Scheduled").length} mediations scheduled this week`, href: "blotter.html", tone: "violet" },
    X.can("system") && { i: "git-merge", t: "1 offline sync conflict to resolve", href: "system.html", tone: "red" },
    X.can("census") && { i: "map-pin", t: `Census: ${cenT - cenV} households left to visit`, href: "census.html", tone: "green" },
  ].filter(Boolean);

  const brgyPanel = X.multi ? `<section class="panel">
    <div class="panel-h"><div><h2>Barangays</h2><p>Click a barangay to view and manage only its records</p></div><span class="badge b-blue plain">${D.BARANGAYS.length} barangays · ${X.num(active.length)} residents</span></div>
    <div class="table-wrap"><table class="t stack"><thead><tr><th>Barangay</th><th class="r">Residents</th><th class="r">Households</th><th>Verified</th><th class="r">Pending registrations</th><th class="r">Pending documents</th><th>Census</th><th></th></tr></thead><tbody>
    ${brgyRows.map((x) => `<tr class="click" tabindex="0" data-brgy="${X.esc(x.b.name)}"><td class="lead" data-l="Barangay"><span class="cv">${X.person(x.b.name, `${x.b.code} · Admin: ${x.admin ? x.admin.name : "not assigned"}`)}</span></td><td class="r num" data-l="Residents"><span class="cv">${x.res}</span></td><td class="r num hsm" data-l="Households"><span class="cv">${x.hh}</span></td><td data-l="Verified"><span class="cv" style="display:flex;gap:8px;align-items:center;min-width:110px"><span class="stackbar" style="flex:1;height:8px"><i style="width:${x.ver}%;background:var(--green)"></i></span><b class="num">${x.ver}%</b></span></td><td class="r num" data-l="Pending registrations"><span class="cv">${x.pend ? `<span class="badge b-gold plain">${x.pend}</span>` : 0}</span></td><td class="r num hsm" data-l="Pending documents"><span class="cv">${x.docs}</span></td><td data-l="Census"><span class="cv num">${x.cen}%</span></td><td data-l=""><span class="cv"><button class="btn sm" data-brgy="${X.esc(x.b.name)}">Open${X.icon("chevron-right")}</button></span></td></tr>`).join("")}
    </tbody></table></div></section>` : "";
  page.addEventListener("click", (e) => { const b = e.target.closest("[data-brgy]"); if (b) X.setScope(b.dataset.brgy); });
  page.addEventListener("keydown", (e) => { const b = e.target.closest("tr[data-brgy]"); if (b && e.key === "Enter") X.setScope(b.dataset.brgy); });

  page.innerHTML = `
  <section class="stats" aria-label="Key figures">
    ${X.stat({ l: "Registered residents", v: active.length, i: "users", d: `<span class="up">+${R.filter((r) => r.updated >= U.daysAgo(30)).length > 20 ? 14 : 9}</span> this month` })}
    ${X.stat({ l: "Households", v: D.households.length, i: "home", tone: "gold", d: `Avg. ${(active.length / D.households.length).toFixed(1)} members` })}
    ${X.stat({ l: "Verified residents", v: verified, i: "badge-check", tone: "green", d: `${Math.round((verified / R.length) * 100)}% of all records` })}
    ${X.stat({ l: "Pending registrations", v: pending, i: "hourglass", tone: "orange", d: "Awaiting residency verification" })}
    ${X.stat({ l: "Pending document requests", v: pendDocs, i: "file-clock", tone: "red", d: `${issued} issued this month` })}
    ${X.stat({ l: "Census progress", v: `${Math.round((cenV / cenT) * 100)}%`, i: "clipboard-list", tone: "violet", d: `${cenV} of ${cenT} households visited` })}
  </section>
  ${brgyPanel}

  <div class="grid g-main">
    <section class="panel">
      <div class="panel-h"><div><h2>Population by age group</h2><p>Active residents, by sex recorded for administrative purposes</p></div><span class="badge b-blue plain">${X.num(active.length)} people</span></div>
      <div class="panel-b"><div class="chart-box"><canvas id="ageChart" aria-label="Bar chart of population by age group"></canvas></div></div>
    </section>
    <section class="panel">
      <div class="panel-h"><div><h2>${role === "official" ? "Quick figures" : "Needs attention"}</h2><p>${role === "official" ? "Aggregated counts only" : "Tasks for your role"}</p></div></div>
      ${role === "official"
        ? `<div class="list">${[["Senior citizens", active.filter((r) => r.senior).length, "heart-handshake"], ["Persons with disability", active.filter((r) => r.pwd).length, "accessibility"], ["Solo parents", active.filter((r) => r.solo).length, "baby"], ["Registered businesses", D.businesses.length, "store"], ["Recorded farmers", D.farmers.length, "sprout"], ["Documents issued", issued, "file-check-2"]].map(([l, v, i]) => `<div class="list-item"><span class="ico">${X.icon(i)}</span><span class="body">${l}</span><b class="num">${v}</b></div>`).join("")}</div>`
        : `<div class="list">${tasks.map((t) => `<a class="list-item" href="${t.href}" style="text-decoration:none;color:inherit;align-items:center"><span class="ico" style="background:var(--${t.tone}-soft);color:var(--${t.tone === "blue" ? "blue" : t.tone === "gold" ? "gold-ink" : t.tone})">${X.icon(t.i)}</span><span class="body">${t.t}</span>${X.icon("chevron-right")}</a>`).join("")}</div>`}
    </section>
  </div>

  <div class="grid g-4">
    <section class="panel">
      <div class="panel-h"><div><h2>Residents per ${X.multi ? "barangay" : "purok"}</h2><p>Active records</p></div></div>
      <div class="panel-b">${X.bars(byPurok)}</div>
    </section>
    <section class="panel">
      <div class="panel-h"><div><h2>Housing & occupancy</h2><p>${props.length} recorded properties</p></div></div>
      <div class="panel-b"><div class="donut-wrap"><div class="chart-box"><canvas id="occChart" aria-label="Donut chart of property occupancy"></canvas></div><div class="dlegend">${occRows.map((o, i) => `<div><i style="background:${X.PALETTE[i]}"></i><span>${o.l}</span><b>${Math.round((o.v / props.length) * 100)}%</b></div>`).join("")}</div></div>
        <div class="kv" style="margin-top:16px"><div><span class="k">Rental properties</span><span class="v num">${props.filter((p) => p.occupancy === "Rented").length}</span></div><div><span class="k">Need repair</span><span class="v num">${props.filter((p) => /Major|Poor|Unsafe/.test(p.condition)).length}</span></div></div></div>
    </section>
    <section class="panel">
      <div class="panel-h"><div><h2>Voter registration</h2><p>Adults · separate from residency</p></div></div>
      <div class="panel-b" style="display:flex;flex-direction:column;gap:18px">
        ${X.stackbar([{ l: "Registered", v: voters["Registered"] || 0, c: X.C.navy }, { l: "Unverified", v: voters["Unverified"] || 0, c: X.C.amber }, { l: "Not registered", v: voters["Not Registered"] || 0, c: X.C.grey }])}
        <div class="kv"><div><span class="k">In own barangay</span><span class="v num">${active.filter((r) => r.voterLoc === "This barangay").length}</span></div><div><span class="k">Registered elsewhere</span><span class="v num">${active.filter((r) => r.voter === "Registered" && r.voterLoc !== "This barangay").length}</span></div></div>
      </div>
    </section>
    <section class="panel" style="display:flex;flex-direction:column">
      <div class="panel-h"><div><h2>Verification rate</h2><p>Records confirmed by staff</p></div></div>
      <div class="panel-b" style="flex:1;display:flex;flex-direction:column;justify-content:space-between">${X.ring(Math.round((verified / R.length) * 100), "verified")}<div class="ring-wave">${X.waves("ring")}</div></div>
    </section>
  </div>
  <div class="grid g-main">
    <section class="panel">
      <div class="panel-h"><div><h2>Special population & livelihood</h2><p>Counts shown in aggregate; individual records stay restricted</p></div></div>
      <div class="panel-b"><div class="stats five">
        ${X.stat({ l: "Senior citizens", v: active.filter((r) => r.senior).length, i: "heart-handshake", tone: "gold" })}
        ${X.stat({ l: "PWD residents", v: active.filter((r) => r.pwd).length, i: "accessibility", tone: "violet" })}
        ${X.stat({ l: "Solo parents", v: active.filter((r) => r.solo).length, i: "baby", tone: "red" })}
        ${X.stat({ l: "Businesses", v: D.businesses.filter((b) => b.status === "Operating").length, i: "store", tone: "green", d: "Operating" })}
        ${X.stat({ l: "Farmers", v: D.farmers.length, i: "sprout", tone: "green" })}
      </div></div>
    </section>
    <section class="panel">
      <div class="panel-h"><div><h2>Recent activity</h2><p>From the audit log</p></div>${X.can("audit") ? `<a class="btn sm" href="audit.html">View all</a>` : ""}</div>
      <div class="list">${D.audit.filter((a) => X.can("audit") || a.kind !== "sec").slice(0, 5).map((a) => `<div class="list-item"><span class="ico">${X.icon({ doc: "file-text", edit: "pencil", sec: "shield-alert", sync: "refresh-cw", auth: "key-round", sys: "database" }[a.kind])}</span><span class="body"><b>${X.esc(a.user)}</b> ${X.esc(a.action.toLowerCase())}<br><small class="muted">${X.esc(a.record)}</small></span><span class="when">${X.esc(a.t)}</span></div>`).join("")}</div>
    </section>
  </div>`;

  document.querySelector(".hero-card .hero-copy").innerHTML = `<h1>${X.esc(greetTitle)}</h1><p>Friday, December 11, 2026 · ${greet}</p>
    <div class="hero-meta"><span class="chip">${X.icon(X.multi ? "globe" : "map-pin")}${X.esc(X.multi ? `All ${D.BARANGAYS.length} barangays` : X.brgyName)}</span><span class="chip">${X.icon("users")}${X.num(active.length)} residents</span><span class="chip">${X.icon("file-clock")}${pendDocs} requests waiting</span></div>
    <div class="hero-actions">${heroActions}</div>`;
  X.paint();
  X.growBars(page);
  X.growRings(page);
  X.chart(document.getElementById("occChart"), { type: "doughnut", data: { labels: occRows.map((o) => o.l), datasets: [{ data: occRows.map((o) => o.v), backgroundColor: X.PALETTE, borderColor: X.cssColor("--panel"), borderWidth: 3, hoverOffset: 6 }] }, options: { cutout: "58%", plugins: { legend: { display: false } } } });
  X.chart(document.getElementById("ageChart"), {
    type: "bar",
    data: { labels: groups.map((g) => g[0]), datasets: [{ label: "Male", data: ageM, backgroundColor: X.C.navy, borderRadius: 6, maxBarThickness: 28 }, { label: "Female", data: ageF, backgroundColor: X.C.amber, borderRadius: 6, maxBarThickness: 28 }] },
    options: { plugins: { legend: { position: "top", align: "end" } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } } },
  });
})();
