/* Dashboard — Module 1 */
(function () {
  const { ui: X, data: D, util: U } = BIMS;
  const R = D.residents;
  const role = X.role;
  const greet = { admin: "Here's the state of the system and the barangay today.", secretary: "Here's what needs your review today.", staff: "Here are your encoding and census tasks for today.", official: "Aggregated population figures for planning. Personal records are not shown to officials." }[role] || `Managing Barangay ${X.scope}: every record and sensitive field is visible to you.`;
  // Greeting follows the current time in the Philippines (Asia/Manila):
  // umaga 4:00 AM–11:59 AM, hapon 12:00 NN–5:59 PM, gabi 6:00 PM–3:59 AM.
  const TZ = "Asia/Manila";
  const firstName = X.me.nickname || (X.me.name ? X.me.name.replace(/^(Hon\.|Ma\.|Kgd\.)\s*/, "").split(" ")[0] : "");
  const partOfDay = (d = new Date()) => { const h = +new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: TZ }).format(d); return h >= 4 && h < 12 ? "umaga" : h >= 12 && h < 18 ? "hapon" : "gabi"; };
  const greetFor = (d) => `Magandang ${partOfDay(d)}${firstName ? ", " + firstName : ""}`;
  const nowLine = (d = new Date()) => `${new Intl.DateTimeFormat("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: TZ }).format(d)} · ${new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ }).format(d)}`;
  const greetTitle = greetFor();
  const heroActions = X.can("edit") ? `<a class="btn" href="census.html">${X.icon("clipboard-list")}Census</a><a class="btn gold" href="residents.html#new">${X.icon("user-plus")}Register resident</a>` : `<a class="btn primary" href="reports.html">${X.icon("chart-column")}Open reports</a>`;
  const page = X.shell({ page: "dashboard", title: greetTitle, hero: " " });
  if (!page) return;

  const active = R.filter((r) => !["Deceased", "Transferred", "Archived"].includes(r.status));
  const verified = R.filter((r) => r.status === "Verified").length;
  const pending = R.filter((r) => r.status === "Pending Verification").length;
  const pendDocs = D.documents.filter((d) => ["Submitted", "Under Review"].includes(d.status)).length;
  // Monthly issuance (Rev03 J-02 / J-F1): count each document once, on its RELEASE date,
  // inside the chosen month. Requests that are only approved, preparing or ready don't count;
  // a request made last month and released this month counts this month.
  const releasedIn = (y, m) => D.documents.filter((d) => d.released && +d.released.slice(0, 4) === y && +d.released.slice(5, 7) === m + 1);
  const nowD = new Date();
  let moY = nowD.getFullYear(), moM = nowD.getMonth();
  const moName = (y, m) => new Date(y, m, 1).toLocaleDateString("en-PH", { month: "long", year: "numeric" });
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

  // Quick access: shortcuts to the most-used actions, filtered by role
  const pendRegs = R.filter((r) => r.status === "Pending Verification").length;
  const pendLife = D.lifeEvents.filter((e) => ["Submitted", "Under Review"].includes(e.status)).length;
  const QUICK = [
    { p: "edit", i: "user-plus", t: "Register resident", d: "Add a new resident record", href: "residents.html#new" },
    { p: "documents", i: "file-plus", t: "New document request", d: "Walk-in clearance or certificate", href: "documents.html#new" },
    { p: "approve", i: "badge-check", t: "Verify registrations", d: "Approve pending residents", href: "residents.html", n: pendRegs },
    { p: "documents", i: "file-clock", t: "Review requests", d: "Requests waiting in the queue", href: "documents.html", n: pendDocs },
    { p: "edit", i: "house", t: "Register household", d: "Create a household and link members", href: "households.html#new" },
    { p: "census", i: "clipboard-list", t: "Encode census visit", d: "Record a house-to-house visit", href: "census.html#encode" },
    { p: "life-events", i: "calendar-heart", t: "Record life event", d: "Birth, marriage, death or move", href: "life-events.html#new", n: X.can("approve") ? pendLife : 0 },
    { p: "blotter", i: "notebook-pen", t: "Record incident", d: "Add a blotter entry", href: "blotter.html#new" },
    { p: "dashboard", i: "scan-qr-code", t: "Verify a document", d: "Check a QR code or reference no.", href: "verify.html" },
    { p: "reports", i: "chart-column", t: "Reports", d: "Print or export as PDF", href: "reports.html" },
    { p: "users", i: "user-cog", t: "Create account", d: "Add a staff or official account", href: "users.html#new" },
    { p: "system", i: "server-cog", t: "Backup & sync", d: "Back up data, resolve sync", href: "system.html" },
  ].filter((q) => X.can(q.p));
  const quickPanel = `<section class="panel" aria-labelledby="qkTitle"><div class="panel-h"><div><h2 id="qkTitle">Quick access</h2><p>Shortcuts to everyday tasks</p></div><button class="btn sm hide-sm" type="button" onclick="BIMS.ui.openPalette()">${X.icon("search")}Search <span class="kbd">Ctrl K</span></button></div>
    <div class="panel-b"><div class="qk-grid">${QUICK.map((q) => `<a class="qk" href="${q.href}"><span class="qk-ico">${X.icon(q.i)}</span><span class="qk-txt"><b>${q.t}</b><small>${q.d}</small></span>${q.n ? `<span class="qk-n" aria-label="${q.n} waiting">${q.n}</span>` : ""}<span class="qk-go" aria-hidden="true">${X.icon("arrow-up-right")}</span></a>`).join("")}</div></div></section>`;

  page.innerHTML = `
  ${quickPanel}
  <section class="stats" aria-label="Key figures">
    ${X.stat({ l: "Registered residents", v: active.length, i: "users", d: `<span class="up">+${R.filter((r) => r.updated >= U.daysAgo(30)).length > 20 ? 14 : 9}</span> this month` })}
    ${X.stat({ l: "Households", v: D.households.length, i: "home", tone: "gold", d: `Avg. ${(active.length / D.households.length).toFixed(1)} members` })}
    ${X.stat({ l: "Verified residents", v: verified, i: "badge-check", tone: "green", d: `${Math.round((verified / R.length) * 100)}% of all records` })}
    ${X.stat({ l: "Pending registrations", v: pending, i: "hourglass", tone: "orange", d: "Awaiting residency verification" })}
    ${X.stat({ l: "Pending document requests", v: pendDocs, i: "file-clock", tone: "red", d: `<a href="documents.html">Submitted or under review</a>` })}
    <div class="stat blue" id="moStat"><div class="k"><span class="ico">${X.icon("file-check-2")}</span>Documents released</div><div class="v" id="moVal">0</div><div class="d mstep"><button type="button" class="btn ghost icon sm" data-mo="-1" aria-label="Previous month">${X.icon("chevron-left")}</button><span id="moLbl" aria-live="polite"></span><button type="button" class="btn ghost icon sm" data-mo="1" aria-label="Next month">${X.icon("chevron-right")}</button></div></div>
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
        ? `<div class="list">${[["Senior citizens", active.filter((r) => r.senior).length, "heart-handshake"], ["Persons with disability", active.filter((r) => r.pwd).length, "accessibility"], ["Solo parents", active.filter((r) => r.solo).length, "baby"], ["Registered businesses", D.businesses.length, "store"], ["Recorded farmers", D.farmers.length, "sprout"], ["Documents released (all time)", D.documents.filter((d) => d.status === "Released").length, "file-check-2"]].map(([l, v, i]) => `<div class="list-item"><span class="ico">${X.icon(i)}</span><span class="body">${l}</span><b class="num">${v}</b></div>`).join("")}</div>`
        : `<div class="list">${tasks.map((t) => `<a class="list-item" href="${t.href}" style="text-decoration:none;color:inherit;align-items:center"><span class="ico" style="background:var(--${t.tone}-soft);color:var(--${t.tone === "blue" ? "blue" : t.tone === "gold" ? "gold-ink" : t.tone})">${X.icon(t.i)}</span><span class="body">${t.t}</span>${X.icon("chevron-right")}</a>`).join("")}</div>`}
    </section>
  </div>

  <div class="grid g-4">
    <section class="panel">
      <div class="panel-h"><div><h2>Residents per ${X.multi ? "barangay" : "purok"}</h2><p>Active records</p></div></div>
      <div class="panel-b">${X.multi ? X.bars(byPurok) : X.purokGrid(D.PUROKS.map((p) => ({ p, v: active.filter((r) => r.purok === p).length })), { color: "var(--steel, #23864a)", unit: "residents" })}</div>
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

  document.querySelector(".hero-card .hero-copy").innerHTML = `<div class="hero-me">${X.meAvatar("xl")}<h1 id="greetH">${X.esc(greetTitle)}</h1></div><p><time id="nowLine">${nowLine()}</time> · ${greet}</p>
    <div class="hero-meta"><span class="chip">${X.icon(X.multi ? "globe" : "map-pin")}${X.esc(X.multi ? `All ${D.BARANGAYS.length} barangays` : X.brgyName)}</span><span class="chip">${X.icon("users")}${X.num(active.length)} residents</span><span class="chip">${X.icon("file-clock")}${pendDocs} requests waiting</span></div>
    <div class="hero-actions">${heroActions}</div>`;
  X.paint();
  const drawMo = () => {
    const list = releasedIn(moY, moM), cur = moY === nowD.getFullYear() && moM === nowD.getMonth();
    document.getElementById("moVal").textContent = X.num(list.length);
    document.getElementById("moLbl").textContent = `${cur ? "This month · " : ""}${moName(moY, moM)}`;
    document.querySelector('[data-mo="1"]').disabled = cur;
    document.getElementById("moStat").title = list.length ? `Counted on release date: ${list.map((d) => d.id).join(", ")}` : "No documents were released in this month.";
  };
  document.getElementById("moStat").addEventListener("click", (e) => { const b = e.target.closest("[data-mo]"); if (!b || b.disabled) return; moM += +b.dataset.mo; if (moM < 0) { moM = 11; moY--; } if (moM > 11) { moM = 0; moY++; } drawMo(); });
  drawMo();
  setInterval(() => { const d = new Date(), h = document.getElementById("greetH"), t = document.getElementById("nowLine"); if (!h) return; const g = greetFor(d); if (h.textContent !== g) { h.textContent = g; document.title = document.title.replace(/^Magandang \w+/, "Magandang " + partOfDay(d)); } t.textContent = nowLine(d); }, 20000);
  X.growBars(page);
  X.growRings(page);
  X.chart(document.getElementById("occChart"), { type: "doughnut", data: { labels: occRows.map((o) => o.l), datasets: [{ data: occRows.map((o) => o.v), backgroundColor: X.PALETTE, borderColor: X.cssColor("--panel"), borderWidth: 3, hoverOffset: 6 }] }, options: { cutout: "58%", plugins: { legend: { display: false } } } });
  X.chart(document.getElementById("ageChart"), {
    type: "bar",
    data: { labels: groups.map((g) => g[0]), datasets: [{ label: "Male", data: ageM, backgroundColor: X.C.navy, borderRadius: 6, maxBarThickness: 28 }, { label: "Female", data: ageF, backgroundColor: X.C.amber, borderRadius: 6, maxBarThickness: 28 }] },
    options: { plugins: { legend: { position: "top", align: "end" } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } } },
  });
})();
