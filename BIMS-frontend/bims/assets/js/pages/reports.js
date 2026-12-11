/* Reports & Analytics — Module 15 */
(function () {
  const { ui: X, data: D } = BIMS;
  const page = X.shell({ page: "reports", title: "Reports & analytics", crumbs: ["Insights", "Reports"], sub: "Aggregated figures for planning. Sensitive fields (religion, tribal affiliation, gender identity, PWD details) never appear in unrestricted reports.", actions: `<button class="btn" id="copyBtn">${X.icon("copy")}Copy summary</button><button class="btn primary" id="exportBtn">${X.icon("file-down")}Export PDF</button>` });
  if (!page) return;
  const A = D.residents.filter((r) => !["Deceased", "Transferred", "Archived"].includes(r.status));
  const adults = A.filter((r) => r.age >= 18);
  const TABS = { pop: "Population", voters: "Voters", housing: "Households & property", live: "Livelihood", svc: "Services" };

  page.innerHTML = `
  <section class="panel"><div class="tabs" id="rt">${Object.entries(TABS).map(([k, v], i) => `<button data-r="${k}" class="${i ? "" : "on"}">${v}</button>`).join("")}</div>
  <div class="toolbar"><select class="input" aria-label="Period"><option>As of Dec 11, 2026</option><option>Q3 2026</option><option>Mid-year 2026</option></select><select class="input" aria-label="Purok"><option>All puroks</option>${D.PUROKS.map((p) => `<option>${p}</option>`).join("")}</select></div>
  <div class="panel-b" id="rb"></div></section>`;

  const charts = [];
  const bar = (id, labels, sets, horiz) => charts.push(X.chart(document.getElementById(id), { type: "bar", data: { labels, datasets: sets.map((s, i) => ({ borderRadius: 6, maxBarThickness: 34, backgroundColor: [X.C.navy, X.C.amber, X.C.steel][i] || X.PALETTE[i], ...s })) }, options: { indexAxis: horiz ? "y" : "x", plugins: { legend: { display: sets.length > 1, position: "top", align: "end" } }, scales: { x: { grid: { display: !!horiz }, beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: !horiz }, beginAtZero: true, ticks: { precision: 0 } } } } }));
  const donut = (id, obj) => charts.push(X.chart(document.getElementById(id), { type: "doughnut", data: { labels: Object.keys(obj), datasets: [{ data: Object.values(obj), backgroundColor: X.PALETTE, borderWidth: 2, borderColor: X.cssColor("--panel") }] }, options: { cutout: "62%", plugins: { legend: { position: "bottom" } } } }));
  const box = (t, p, id, sm) => `<div class="panel" style="box-shadow:none"><div class="panel-h"><div><h3>${t}</h3>${p ? `<p>${p}</p>` : ""}</div></div><div class="panel-b"><div class="chart-box${sm ? " sm" : ""}"><canvas id="${id}"></canvas></div></div></div>`;
  const ord = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k]).map((k) => [k, obj[k]]));

  const R = {
    pop() {
      const groups = [["0–4", 0, 4], ["5–12", 5, 12], ["13–17", 13, 17], ["18–29", 18, 29], ["30–44", 30, 44], ["45–59", 45, 59], ["60+", 60, 200]];
      return [`<div class="stats" style="margin-bottom:20px">${X.stat({ l: "Total population", v: A.length, i: "users" })}${X.stat({ l: "Male", v: A.filter((r) => r.sex === "Male").length, i: "user", tone: "gold" })}${X.stat({ l: "Female", v: A.filter((r) => r.sex === "Female").length, i: "user", tone: "red" })}${X.stat({ l: "Median age", v: [...A].sort((a, b) => a.age - b.age)[Math.floor(A.length / 2)].age, i: "cake", tone: "green" })}</div>
      <div class="grid g-2">${box("Population by purok", "", "c1")}${box("Age distribution", "", "c2")}${box("Civil status", "", "c3", 1)}${box("Educational attainment", "Residents 18+", "c4", 1)}${box("Employment status", "", "c5", 1)}${box("Special population", "Aggregated", "c6", 1)}</div>`, () => {
        bar("c1", D.PUROKS.map(X.shortPurok), [{ label: "Residents", data: D.PUROKS.map((p) => A.filter((r) => r.purok === p).length) }]);
        bar("c2", groups.map((g) => g[0]), [{ label: "Male", data: groups.map(([, a, b]) => A.filter((r) => r.sex === "Male" && r.age >= a && r.age <= b).length) }, { label: "Female", data: groups.map(([, a, b]) => A.filter((r) => r.sex === "Female" && r.age >= a && r.age <= b).length) }]);
        donut("c3", X.countBy(A, "civil"));
        const ed = X.countBy(adults, "education"); bar("c4", Object.keys(ed), [{ label: "Residents", data: Object.values(ed) }], true);
        donut("c5", X.countBy(A, "employment"));
        bar("c6", ["Seniors", "PWD", "Solo parents"], [{ label: "Residents", data: [A.filter((r) => r.senior).length, A.filter((r) => r.pwd).length, A.filter((r) => r.solo).length], backgroundColor: [X.C.amber, X.C.steel, X.C.rust] }]);
      }];
    },
    voters() {
      const c = X.countBy(adults, "voter");
      return [`<div class="notice" style="margin-bottom:20px">${X.icon("info")}<span>Residents registered in another barangay are not counted as local voters of the barangay where they live.</span></div><div class="stats" style="margin-bottom:20px">${X.stat({ l: "Registered", v: c["Registered"] || 0, i: "vote" })}${X.stat({ l: "Registered here", v: adults.filter((r) => r.voterLoc === "This barangay").length, i: "map-pin", tone: "green" })}${X.stat({ l: "Not registered", v: c["Not Registered"] || 0, i: "circle-slash", tone: "orange" })}${X.stat({ l: "Pending verification", v: c["Unverified"] || 0, i: "hourglass", tone: "gold" })}</div>
      <div class="grid g-2">${box("Voter status by purok", "Adult residents", "v1")}${box("Registration location", "Registered voters", "v2")}</div>`, () => {
        bar("v1", D.PUROKS.map(X.shortPurok), ["Registered", "Unverified", "Not Registered"].map((s) => ({ label: s, data: D.PUROKS.map((p) => adults.filter((r) => r.purok === p && r.voter === s).length) })));
        donut("v2", X.countBy(adults.filter((r) => r.voter === "Registered"), "voterLoc"));
      }];
    },
    housing() {
      return [`<div class="grid g-2">${box("Occupancy", "", "h1", 1)}${box("Construction type", "", "h2", 1)}${box("General house condition", "", "h3", 1)}${box("Household size", "Members per household", "h4", 1)}</div>`, () => {
        donut("h1", X.countBy(D.properties, "occupancy"));
        const c = X.countBy(D.properties, "construction"); bar("h2", Object.keys(c), [{ label: "Properties", data: Object.values(c) }], true);
        const k = ["Good Condition", "Needs Minor Repair", "Needs Major Repair", "Poor Condition", "Unsafe / Needs Inspection"], cc = X.countBy(D.properties, "condition");
        bar("h3", k.map((x) => x.replace(" Condition", "").replace(" / Needs Inspection", "")), [{ label: "Properties", data: k.map((x) => cc[x] || 0), backgroundColor: [X.C.green, X.C.amber, X.C.orange, X.C.rust, X.C.deep] }]);
        const s = X.countBy(D.households, "size"); bar("h4", Object.keys(s).map((x) => x + (x === "1" ? " member" : " members")), [{ label: "Households", data: Object.values(s) }]);
      }];
    },
    live() {
      return [`<div class="grid g-2">${box("Business categories", "", "l1")}${box("Business status", "", "l2")}${box("Farming types", "", "l3")}${box("Farming arrangements", "", "l4")}</div>`, () => {
        const c = X.countBy(D.businesses, "category"); bar("l1", Object.keys(c), [{ label: "Businesses", data: Object.values(c), backgroundColor: X.C.green }], true);
        donut("l2", X.countBy(D.businesses, "status"));
        const f = X.countBy(D.farmers, "type"); bar("l3", Object.keys(f), [{ label: "Farmers", data: Object.values(f), backgroundColor: X.C.green }], true);
        donut("l4", X.countBy(D.farmers, "arrangement"));
      }];
    },
    svc() {
      return [`<div class="grid g-2">${box("Document requests by type", "", "s1")}${box("Request status", "", "s2")}${box("Incidents by status", "", "s3", 1)}${box("Online vs walk-in", "", "s4", 1)}</div>`, () => {
        const t = X.countBy(D.documents, "type"); bar("s1", Object.keys(t).map((x) => x.replace("Certificate of ", "Cert. of ").replace("Barangay ", "Brgy. ")), [{ label: "Requests", data: Object.values(t) }], true);
        donut("s2", X.countBy(D.documents, "status"));
        const i = X.countBy(D.incidents, "status"); bar("s3", Object.keys(i), [{ label: "Cases", data: Object.values(i), backgroundColor: X.C.steel }]);
        donut("s4", X.countBy(D.documents, "channel"));
      }];
    },
  };
  const show = (k) => { charts.splice(0).forEach((c) => c && c.destroy()); const [html, run] = R[k](); const rb = document.getElementById("rb"); rb.innerHTML = html; X.paint(); run(); };
  document.getElementById("rt").addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (!b) return; [...b.parentElement.children].forEach((x) => x.classList.toggle("on", x === b)); show(b.dataset.r); });
  show("pop");
  document.getElementById("exportBtn").onclick = () => X.toast("Report prepared", "In the live system this generates a PDF. Exports are recorded in the audit log.");
  document.getElementById("copyBtn").onclick = async () => {
    const txt = `${X.brgyName} — population summary (Dec 11, 2026)\nTotal population: ${A.length}\nHouseholds: ${D.households.length}\nRegistered voters (local): ${adults.filter((r) => r.voterLoc === "This barangay").length}\nSenior citizens: ${A.filter((r) => r.senior).length}\nBusinesses: ${D.businesses.length} · Farmers: ${D.farmers.length}`;
    try { await navigator.clipboard.writeText(txt); X.toast("Summary copied", "Paste it into a memo or message."); } catch { X.toast("Couldn't copy", "Your browser blocked clipboard access.", "err"); }
  };
})();
