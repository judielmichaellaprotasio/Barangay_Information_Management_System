/* Dashboard — Module 1 */
(function () {
  const { ui: X, data: D, util: U, residentWorkflow: W } = BIMS;
  const R = D.residents;
  const role = X.role;
  const greet = { super: "Here's the state of the system and the barangay today.", admin: "Here's the state of the system and the barangay today.", secretary: "Here's what needs your review today.", staff: "Here are your encoding and census tasks for today.", official: "Aggregated population figures for planning. Personal records are not shown to officials." }[role] || `Barangay ${X.scope} workspace`;
  // Greeting follows the current time in the Philippines (Asia/Manila):
  // umaga 4:00 AM–11:59 AM, hapon 12:00 NN–5:59 PM, gabi 6:00 PM–3:59 AM.
  const TZ = "Asia/Manila";
  const firstName = X.me.nickname || (X.me.name ? X.me.name.replace(/^(Hon\.|Ma\.|Kgd\.)\s*/, "").split(" ")[0] : "");
  const partOfDay = (d = new Date()) => { const h = +new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: TZ }).format(d); return h >= 4 && h < 12 ? "umaga" : h >= 12 && h < 18 ? "hapon" : "gabi"; };
  const greetFor = (d) => `Magandang ${partOfDay(d)}${firstName ? ", " + firstName : ""}`;
  const nowLine = (d = new Date()) => `${new Intl.DateTimeFormat("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: TZ }).format(d)} · ${new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ }).format(d)}`;
  const greetTitle = greetFor();
  const heroActions = [
    X.can("census") && `<a class="btn" href="census.html">${X.icon("clipboard-list")}Census</a>`,
    X.can("residents") && X.can("edit") && `<a class="btn gold" href="residents.html#new">${X.icon("user-plus")}Register resident</a>`,
    X.can("reports") && `<a class="btn" href="reports.html">${X.icon("chart-column")}Open reports</a>`
  ].filter(Boolean).join("");
  const page = X.shell({ page: "dashboard", title: greetTitle, hero: " " });
  if (!page) return;

  const active = W.verifiedResidents(R);
  const verified = active.length;
  const restrictedCount=field=>{
    const n=active.filter(r=>/^yes$/i.test(String(W.fromRecord(r)[field]??'').trim())).length;
    const low=Math.floor(n/5)*5;
    return n<5 ? 'Suppressed' : low+'\u2013'+(low+4);
  };
  const pending = BIMS.residentWorkflow.read().requests.filter((r) => r.status === "Pending Review").length;
  const pendDocs = D.documents.filter((d) => ["Submitted", "Under Review"].includes(d.status)).length;
  const issued = D.documents.filter((d) => d.status === "Issued").length;
  // Documents released, counted by the date they were released (not the request date):
  // a request made last month and released this month counts this month.
  const releasedIn = (y, m) => D.documents.filter((d) => d.released && +d.released.slice(0, 4) === y && +d.released.slice(5, 7) === m + 1);
  const releasedAll = D.documents.filter((d) => d.released).length;
  const nowD = new Date(); let moY = nowD.getFullYear(), moM = nowD.getMonth();
  const moName = (y, m) => new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric" }).format(new Date(y, m, 1));
  const { counts: voters } = W.voterSummary(R);
  const voterColors = ["navy","steel","grey","amber","teal","rust"].map(name=>`var(--c-${name})`);
  const workspace=W.read();
  const localVisits=workspace.visits.filter(visit=>visit.censusReceipt||!W.isPublicRegistration(visit));
  const census=W.latestCensusReport(workspace);

  // Age groups
  const groups = [["0–4", 0, 4], ["5–12", 5, 12], ["13–17", 13, 17], ["18–29", 18, 29], ["30–44", 30, 44], ["45–59", 45, 59], ["60+", 60, 200]];
  const ageM = groups.map(([, a, b]) => active.filter((r) => Number.isFinite(r.age) && r.age >= a && r.age <= b && r.sex === "Male").length);
  const ageF = groups.map(([, a, b]) => active.filter((r) => Number.isFinite(r.age) && r.age >= a && r.age <= b && r.sex === "Female").length);
  const byPurok = X.multi ? D.BARANGAYS.map((b) => ({ l: b.name.replace(" (Poblacion)", ""), v: active.filter((r) => r.barangay === b.name).length })) : D.PUROKS.map((p) => ({ l: X.shortPurok(p), v: active.filter((r) => r.purok === p).length }));
  const brgyRows = D.BARANGAYS.map((b) => {
    const rs = R.filter((r) => r.barangay === b.name), c = D.census.find((x) => x.barangay === b.name && x.status === "Ongoing");
    const cv = c ? c.puroks.reduce((a, p) => a + p.visited, 0) : 0, ct = c ? c.puroks.reduce((a, p) => a + p.target, 0) : 1;
    return { b, res: W.verifiedResidents(rs).length, hh: D.households.filter((h) => h.barangay === b.name).length, ver: Math.round((rs.filter((r) => r.status === "Verified").length / Math.max(rs.length, 1)) * 100), pend: rs.filter((r) => r.status === "Pending Verification").length, docs: D.documents.filter((d) => d.barangay === b.name && ["Submitted", "Under Review"].includes(d.status)).length, cen: Math.round((cv / ct) * 100), admin: D.users.find((u) => u.barangay === b.name && u.role === "Administrator") };
  });

  const props = D.properties;
  const occupancies = W.currentOccupancies();
  const occRows = Object.entries(X.countBy(occupancies, "tenure")).map(([l, v]) => ({ l, v })).sort((a, b) => b.v - a.v);
  const tasks = [
    X.can("review-resident") && X.can("submissions") && { i: "user-check", t: `${pending} resident submissions to review`, href: "submissions.html", tone: "gold" },
    X.can("documents") && { i: "file-clock", t: `${pendDocs} document requests in queue`, href: "documents.html", tone: "blue" },
    X.can("life-events") && { i: "calendar-heart", t: `${D.lifeEvents.filter((e) => ["Submitted", "Under Review"].includes(e.status)).length} life-event updates to review`, href: "life-events.html", tone: "blue" },
    
    X.can("system") && { i: "server-cog", t: "Backend services are not connected", href: "system.html", tone: "red" },
    X.can("census") && { i: "map-pin", t: `Census: ${localVisits.filter(v=>v.status==="Pending Review").length} entries awaiting review`, href: "census.html", tone: "green" },
  ].filter(Boolean);

  const brgyPanel = X.multi ? `<section class="panel">
    <div class="panel-h"><div><h2>Barangays</h2><p>Click a barangay to view and manage only its records</p></div><span class="badge b-blue plain">${D.BARANGAYS.length} barangays · ${X.num(active.length)} residents</span></div>
    <div class="table-wrap"><table class="t stack"><thead><tr><th>Barangay</th><th class="r">Residents</th><th class="r">Households</th><th>Verified</th><th class="r">Pending registrations</th><th class="r">Pending documents</th><th>Census</th><th></th></tr></thead><tbody>
    ${brgyRows.map((x) => `<tr class="click" tabindex="0" data-brgy="${X.esc(x.b.name)}"><td class="lead" data-l="Barangay"><span class="cv">${X.person(x.b.name, `${x.b.code} · Admin: ${x.admin ? x.admin.name : "not assigned"}`)}</span></td><td class="r num" data-l="Residents"><span class="cv">${x.res}</span></td><td class="r num hsm" data-l="Households"><span class="cv">${x.hh}</span></td><td data-l="Verified"><span class="cv" style="display:flex;gap:8px;align-items:center;min-width:110px"><span class="stackbar" style="flex:1;height:8px"><i style="width:${x.ver}%;background:var(--green)"></i></span><b class="num">${x.ver}%</b></span></td><td class="r num" data-l="Pending registrations"><span class="cv">${x.pend ? `<span class="badge b-gold plain">${x.pend}</span>` : 0}</span></td><td class="r num hsm" data-l="Pending documents"><span class="cv">${x.docs}</span></td><td data-l="Census"><span class="cv num">${x.cen}%</span></td><td data-l=""><span class="cv"><button class="btn sm" data-brgy="${X.esc(x.b.name)}">Open${X.icon("chevron-right")}</button></span></td></tr>`).join("")}
    </tbody></table></div></section>` : "";
  page.addEventListener("click", (e) => { const b = e.target.closest("[data-brgy]"); if (b) X.setScope(b.dataset.brgy); });
  page.addEventListener("keydown", (e) => { const b = e.target.closest("tr[data-brgy]"); if (b && e.key === "Enter") X.setScope(b.dataset.brgy); });

  const dateLabel = new Intl.DateTimeFormat("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(U.today);
  page.innerHTML = `
  <section class="stats" aria-label="Key figures">
    ${X.stat({ l: "Registered residents", link:{"page":"residents","query":{"scope":"Current verified"},"fragment":"lists"}, v: active.length, i: "users", d: "Current verified population" })}
    ${X.stat({ l: "Households", link:{"page":"households","fragment":"table"}, v: D.households.length, i: "home", tone: "gold", d: `Avg. ${D.households.length ? (active.length / D.households.length).toFixed(1) : "0.0"} members` })}
    ${X.stat({ l: "Verified residents", link:{"page":"residents","query":{"scope":"Current verified"},"fragment":"lists"}, v: verified, i: "badge-check", tone: "green", d: `${R.length ? Math.round((verified / R.length) * 100) : 0}% of resident records` })}
    ${X.stat({ l: "Pending registrations", link:{"page":"submissions","query":{"status":"Pending Review"},"fragment":"submissions"}, v: pending, i: "hourglass", tone: "orange", d: "Awaiting staff review" })}
    ${X.stat({ l: "Pending document requests", link:{"page":"documents","query":{"queue":"Awaiting review"},"fragment":"table"}, v: pendDocs, i: "file-clock", tone: "red", d: "Submitted or under review" })}
    ${X.can("documents") ? `<div class="stat blue" id="moStat"><div class="k"><span class="ico">${X.icon("file-check-2")}</span><span>Documents released</span></div><div class="v" id="moVal">0</div><div class="d mstep"><button type="button" class="btn ghost icon sm" data-mo="-1" aria-label="Previous month">${X.icon("chevron-left")}</button><span id="moLbl" aria-live="polite"></span><button type="button" class="btn ghost icon sm" data-mo="1" aria-label="Next month">${X.icon("chevron-right")}</button></div></div>` : ""}
    ${census?X.stat({l:'Census '+census.year+' residents',v:census.residents,i:'clipboard-list',tone:'violet',d:census.label+' \u00b7 '+census.referenceDate,link:{page:'census',permission:'census-report',query:{year:census.year,revision:census.revision},fragment:'historicalCensus'}}):''}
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
        ? `<div class="list">${[["Senior citizens", active.filter((r) => W.seniorAgeStatus(r.dob) === 'Yes').length, "heart-handshake"], ["Recorded farmers", active.filter(W.isFarmer).length, "sprout"], ["Documents released (all time)", releasedAll, "file-check-2"]].map(([l, v, i]) => `<div class="list-item"><span class="ico">${X.icon(i)}</span><span class="body">${l}</span><b class="num">${v}</b></div>`).join("")}</div>`
        : `<div class="list">${tasks.map((t) => `<a class="list-item" href="${t.href}" style="text-decoration:none;color:inherit;align-items:center"><span class="ico" style="background:var(--${t.tone}-soft);color:var(--${t.tone === "blue" ? "blue" : t.tone === "gold" ? "gold-ink" : t.tone})">${X.icon(t.i)}</span><span class="body">${t.t}</span>${X.icon("chevron-right")}</a>`).join("")}</div>`}
    </section>
  </div>

  <div class="grid g-4">
    <section class="panel">
      <div class="panel-h"><div><h2>Residents per ${X.multi ? "barangay" : "purok"}</h2><p>Active records</p></div></div>
      <div class="panel-b">${X.bars(byPurok)}</div>
    </section>
    <section class="panel">
      <div class="panel-h"><div><h2>Housing & occupancy</h2><p>${occupancies.length} current household occupancies across ${props.length} dwellings</p></div></div>
      <div class="panel-b"><div class="donut-wrap"><div class="chart-box"><canvas id="occChart" aria-label="Donut chart of property occupancy"></canvas></div><div class="dlegend">${occRows.map((o, i) => `<div><i style="background:${X.PALETTE_VARS[i]}"></i><span>${o.l}</span><b>${props.length ? Math.round((o.v / props.length) * 100) : 0}%</b></div>`).join("")}</div></div>
        <div class="kv" style="margin-top:16px"><div><span class="k">Rental properties</span><span class="v num">${props.filter((p) => p.occupancy === "Rented").length}</span></div><div><span class="k">Need repair</span><span class="v num">${props.filter((p) => /Major|Poor|Unsafe/.test(p.condition)).length}</span></div></div></div>
    </section>
    <section class="panel">
      <div class="panel-h"><div><h2>Voter registration</h2><p>Reported by verified residents</p></div></div>
      <div class="panel-b" style="display:flex;flex-direction:column;gap:18px">
        ${X.stackbar(Object.entries(W.voterLabels).map(([key,label],index)=>({l:label,v:voters[key],c:voterColors[index]})))}
        <div class="kv" id="dashboardVoterCounts">${Object.entries(W.voterLabels).map(([key,label])=>`<div data-voter-class="${key}"><span class="k">${X.esc(label)}</span><span class="v num">${voters[key]}</span></div>`).join("")}</div>
      </div>
    </section>
    <section class="panel" style="display:flex;flex-direction:column">
      <div class="panel-h"><div><h2>Verification rate</h2><p>Records confirmed by staff</p></div></div>
      <div class="panel-b" style="flex:1;display:flex;flex-direction:column;justify-content:space-between">${X.ring(R.length ? Math.round((verified / R.length) * 100) : 0, "verified")}<div class="ring-wave">${X.waves("ring")}</div></div>
    </section>
  </div>
  <div class="grid g-main">
    <section class="panel">
      <div class="panel-h"><div><h2>Special population & livelihood</h2><p>Counts shown in aggregate; individual records stay restricted</p></div></div>
      <div class="panel-b"><div class="stats mini">
        ${X.stat({ l: "Senior citizens", link:{"page":"residents","query":{"view":"directory","category":"seniors"},"fragment":"lists"}, v: active.filter((r) => W.seniorAgeStatus(r.dob) === 'Yes').length, i: "heart-handshake", tone: "gold" })}
        ${X.can("sensitive") ? X.stat({ l: "PWD residents", v: restrictedCount("pwdStatus"), i: "accessibility", tone: "violet",link:{page:"residents",permission:"sensitive",query:{view:"directory",category:"pwd"},fragment:"lists"} }) : ""}
        ${X.can("sensitive") ? X.stat({ l: "Solo parents", v: restrictedCount("soloStatus"), i: "baby", tone: "red",link:{page:"residents",permission:"sensitive",query:{view:"directory",category:"solo"},fragment:"lists"} }) : ""}
        
        ${X.stat({ l: "Farmers", link:{"page":"residents","query":{"view":"directory","category":"farmers"},"fragment":"lists"}, v: active.filter(W.isFarmer).length, i: "sprout", tone: "green" })}
      </div></div>
    </section>
    ${X.can("audit") ? `<section class="panel">
      <div class="panel-h"><div><h2>Recent activity</h2></div>${X.can("audit") ? `<a class="btn sm" href="audit.html">View all</a>` : ""}</div>
      ${D.audit.length ? `<div class="list">${D.audit.slice(0, 5).map((a) => `<div class="list-item"><span class="ico">${X.icon({ doc: "file-text", edit: "pencil", sec: "shield-alert", sync: "refresh-cw", auth: "key-round", sys: "database" }[a.kind])}</span><span class="body"><b>${X.esc(a.user)}</b> ${X.esc(a.action.toLowerCase())}<br><small class="muted">${X.esc(a.record)}</small></span><span class="when">${X.esc(a.t)}</span></div>`).join("")}</div>` : `<div class="empty" style="padding:28px 18px">${X.icon("history")}<b>No activity recorded yet</b><span>Reviews, approvals and record changes made in this tab will appear here.</span></div>`}
    </section>` : ""}
  </div>`;

  document.querySelector(".hero-card .hero-copy").innerHTML = `<div class="hero-me">${X.meAvatar("xl")}<h1 id="greetH">${X.esc(greetTitle)}</h1></div><p><time id="nowLine">${nowLine()}</time> · ${greet}</p>
    <div class="hero-meta"><span class="chip">${X.icon(X.multi ? "globe" : "map-pin")}${X.esc(X.multi ? `All ${D.BARANGAYS.length} barangays` : X.brgyName)}</span><span class="chip">${X.icon("users")}${X.num(active.length)} residents</span><span class="chip">${X.icon("file-clock")}${pendDocs} requests waiting</span></div>
    <div class="hero-actions">${heroActions}</div>`;
  X.paint();
  const moStat = document.getElementById("moStat");
  const drawMo = () => {
    if (!moStat) return;
    const list = releasedIn(moY, moM), cur = moY === nowD.getFullYear() && moM === nowD.getMonth();
    document.getElementById("moVal").textContent = X.num(list.length);
    document.getElementById("moLbl").textContent = `${cur ? "This month · " : ""}${moName(moY, moM)}`;
    moStat.querySelector('[data-mo="1"]').disabled = cur;
    moStat.title = list.length ? `Counted on release date: ${list.map((d) => d.id).join(", ")}` : "No documents were released in this month.";
  };
  moStat?.addEventListener("click", (e) => { const b = e.target.closest("[data-mo]"); if (!b || b.disabled) return; moM += +b.dataset.mo; if (moM < 0) { moM = 11; moY--; } if (moM > 11) { moM = 0; moY++; } drawMo(); });
  drawMo();
  // Keep the greeting and clock current without reloading.
  setInterval(() => { const d = new Date(), h = document.getElementById("greetH"), t = document.getElementById("nowLine"); if (!h) return; const g = greetFor(d); if (h.textContent !== g) h.textContent = g; t.textContent = nowLine(d); }, 20000);
  X.growBars(page);
  X.growRings(page);
  X.chart(document.getElementById("occChart"), { type: "doughnut", data: { labels: occRows.map((o) => o.l), datasets: [{ data: occRows.map((o) => o.v), backgroundColor: X.PALETTE, borderColor: () => X.C.panel, borderWidth: 3, hoverOffset: 6 }] }, options: { cutout: "58%", plugins: { legend: { display: false } } } });
  X.chart(document.getElementById("ageChart"), {
    type: "bar",
    data: { labels: groups.map((g) => g[0]), datasets: [{ label: "Male", data: ageM, backgroundColor: () => X.C.navy, borderRadius: 6, maxBarThickness: 28 }, { label: "Female", data: ageF, backgroundColor: () => X.C.amber, borderRadius: 6, maxBarThickness: 28 }] },
    options: { plugins: { legend: { position: "top", align: "end" } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } } },
  });
})();

