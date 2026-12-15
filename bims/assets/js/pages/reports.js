/* Reports & Analytics — Module 15 */
(function () {
  const { ui: X, data: D } = BIMS;
  const page = X.shell({ page: "reports", title: "Reports & analytics", crumbs: ["Insights", "Reports"], sub: "Aggregated figures for planning. Sensitive fields (religion, tribal affiliation, gender identity, PWD details) never appear in unrestricted reports.", actions: `<button class="btn" id="copyBtn">${X.icon("copy")}Copy summary</button><button class="btn" id="printBtn">${X.icon("printer")}Print</button><button class="btn primary" id="exportBtn">${X.icon("file-down")}Export PDF</button>` });
  if (!page) return;
  const A = D.residents.filter((r) => !["Deceased", "Transferred", "Archived"].includes(r.status));
  const adults = A.filter((r) => r.age >= 18);
  const TABS = { pop: "Population", voters: "Voters", housing: "Households & property", live: "Livelihood", svc: "Services" };
  // Census Form 2027 (barangay paper format). It lists names, religion, tribe and health status,
  // so only roles allowed to see sensitive fields (Secretary, Barangay Admin) get this tab.
  const CENSUS_OK = X.can("sensitive");

  page.innerHTML = `
  <section class="panel"><div class="tabs" id="rt">${Object.entries(TABS).map(([k, v], i) => `<button data-r="${k}" class="${i ? "" : "on"}">${v}</button>`).join("")}${CENSUS_OK ? `<button data-r="census">${X.icon("clipboard-list")}Census form</button>` : ""}</div>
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
  /* ---------- Census Form 2027 ---------- */
  const U = BIMS.util;
  const yn = (b) => (b ? "✓" : "");
  const cfRows = (h) => {
    const ms = h.members.map((id) => U.byId[id]).filter(Boolean);
    const head = ms.find((m) => m.relation === "Head") || ms[0];
    const spouse = ms.find((m) => m.relation === "Spouse");
    const kids = ms.filter((m) => m.relation === "Child");
    const others = ms.filter((m) => m !== head && m !== spouse && !kids.includes(m));
    const rows = [["F. HEAD", head], [spouse && spouse.sex === "Male" ? "HUSBAND" : "WIFE", spouse]];
    for (let i = 0; i < Math.max(8, kids.length); i++) rows.push([i === 0 ? "CHILD: 1." : `${i + 1}.`, kids[i]]);
    if (others.length) others.forEach((o, i) => rows.push([i === 0 ? `OTHERS: ${o.relLabel || o.relation}` : o.relLabel || o.relation, o])); else rows.push(["OTHERS: Relatives", null]);
    return rows;
  };
  const CF_COLS = ["Last name", "First name", "Middle name", "Birth date", "Age", "Sex", "Civil status", "Religion", "Educational attainment", "Occupation", "PhilHealth no.", "4Ps Yes", "4Ps No", "IP", "Cellphone #", "Tribe", "Senior citizen #", "Health status"];
  const cfCells = (r, h) => r ? [r.last, r.first, r.middle, X.fmtDate(r.dob), r.age, r.sex, r.civil, r.religion, r.education, r.occupation === "—" ? "" : r.occupation, r.philhealth, yn(!!h.fourPs), yn(!h.fourPs), yn(r.ip === "Yes"), r.contact, r.tribe, r.oscaNo || (r.senior ? `SC-${r.id.slice(-4)}` : ""), r.health] : CF_COLS.map(() => "");
  const cfBottom = (h) => [[["Garbage disposal", h.garbage], ["Type of toilet", h.toilet], ["Type of house", h.houseType], ["House status", h.houseStatus], ["Drinking water", h.water], ["Drainage", h.drainage]], [["Family planning", h.familyPlanning], ["4Ps", h.fourPs ? `Yes — ${h.fourPs}` : "No"], ["IPs", h.ipsNo ? `Yes — ${h.ipsNo}` : "No"], ["NHTS", h.nhts ? "Yes" : "No"]]];
  const cfHtml = (h) => `<div class="cf"><div class="cf-head"><h2>CENSUS FORM 2027</h2><p>Brgy. Southern Davao, Panabo City</p><p>Purok: <u>${X.esc(h.purok.replace("Purok ", ""))}</u> &nbsp; Household no.: <u>${X.esc(h.hhNo || "Pending")}</u>${h.status === "Pending Verification" ? ` <span class="cf-pending">Pending verification</span>` : ""} &nbsp; Address: <u>${X.esc(h.house + " " + h.street)}</u></p></div>
    <div class="cf-scroll"><table class="cf-t"><thead><tr><th></th>${CF_COLS.map((c) => `<th>${X.esc(c)}</th>`).join("")}</tr></thead><tbody>${cfRows(h).map(([l, r]) => `<tr><th scope="row">${X.esc(l)}</th>${cfCells(r, h).map((v) => `<td>${X.esc(v ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <div class="cf-bot">${cfBottom(h).map((col) => `<div>${col.map(([k, v]) => `<p><span>${k}:</span> <b>${X.esc(v || "")}</b></p>`).join("")}</div>`).join("")}</div>
    <div class="cf-sign"><div>Enumerator</div><div>Respondent</div><div>Date of interview</div></div></div>`;
  const cfHousehold = (purok) => D.households.filter((h) => h.purok === purok).sort((a, b) => String(a.hhNo || "zz").localeCompare(String(b.hhNo || "zz"), undefined, { numeric: true }));
  let cfPurok = D.PUROKS.find((p) => D.households.some((h) => h.purok === p)), cfId = "";
  R.census = () => {
    const opts = () => cfHousehold(cfPurok).map((h) => `${h.hhNo || h.id} — ${h.headName}${h.status === "Pending Verification" ? " (pending)" : ""}`);
    return [`<div class="cf-tools"><div class="grid-form">${X.fields([{ n: "cfP", l: "Purok", t: "select", o: D.PUROKS, v: cfPurok }, { n: "cfH", l: "Household", t: "select", o: opts(), v: opts()[0] || "" }])}</div>
      <div class="cf-actions"><button class="btn" id="cfPrint1">${X.icon("printer")}Print this household</button><button class="btn" id="cfPdf1">${X.icon("file-down")}PDF this household</button><button class="btn" id="cfPrintAll">${X.icon("printer")}Print whole purok</button><button class="btn primary" id="cfPdfAll">${X.icon("file-down")}PDF whole purok</button></div></div>
      <div class="notice gold">${X.icon("lock")}<span>Contains names, religion, tribe and health status. Restricted to the Secretary and Barangay Admin. Handle printed copies under the Data Privacy Act.</span></div>
      <div id="cfView"></div>`, () => {
      const rb = document.getElementById("rb");
      const cur = () => { const v = rb.querySelector("[name=cfH]").value; return cfHousehold(cfPurok).find((h) => v.startsWith((h.hhNo || h.id) + " ")) || cfHousehold(cfPurok)[0]; };
      const draw = () => { const h = cur(); document.getElementById("cfView").innerHTML = h ? cfHtml(h) : `<div class="empty-mini">${X.icon("home")}<span>No households recorded in ${X.esc(cfPurok)} yet.</span></div>`; X.paint(); };
      rb.onchange = (e) => { if (e.target.name === "cfP") { cfPurok = e.target.value; const s = rb.querySelector("[name=cfH]"); const o = opts(); s.innerHTML = `<option value="">Select…</option>` + o.map((x, i) => `<option${i === 0 ? " selected" : ""}>${X.esc(x)}</option>`).join(""); s.dispatchEvent(new Event("cs-sync")); } if (["cfP", "cfH"].includes(e.target.name)) draw(); };
      rb.querySelector("#cfPrint1").onclick = () => { const h = cur(); if (h) cfPrint([h]); };
      rb.querySelector("#cfPrintAll").onclick = () => { const l = cfHousehold(cfPurok); if (l.length) cfPrint(l); else X.toast("No households in this purok", "", "warn"); };
      rb.querySelector("#cfPdf1").onclick = (e) => { const h = cur(); if (h) cfPdf([h], e.currentTarget); };
      rb.querySelector("#cfPdfAll").onclick = (e) => { const l = cfHousehold(cfPurok); if (l.length) cfPdf(l, e.currentTarget); else X.toast("No households in this purok", "", "warn"); };
      draw();
    }];
  };
  function cfPrint(list) {
    const sheet = document.createElement("div"); sheet.id = "printSheet"; sheet.className = "cf-print";
    sheet.innerHTML = list.map((h) => `<div class="cf-page">${cfHtml(h)}</div>`).join("");
    document.body.appendChild(sheet);
    const done = () => { sheet.remove(); removeEventListener("afterprint", done); };
    addEventListener("afterprint", done);
    try { window.print(); } catch {}
    setTimeout(() => { if (document.body.contains(sheet) && !matchMedia("print").matches) done(); }, 1500);
    (D.audit || []).unshift({ t: "Just now", user: X.meName(), action: "Printed census forms", record: `${list.length} household(s) · ${list[0].purok}`, result: "Success", ip: "—", kind: "sec" });
  }
  async function cfPdf(list, btn) {
    const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = `${X.icon("loader-circle", "spin")}Preparing…`; X.paint();
    try {
      const { jsPDF } = await X.loadJsPDF();
      const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
      const W = 297, M = 8;
      // column widths (mm) for: label + 18 columns = 281 mm
      const cw = [20, 19, 18, 16, 15, 7, 9, 13, 16, 22, 17, 18, 7, 7, 6, 18, 14, 14, 25];
      list.forEach((h, pi) => {
        if (pi) doc.addPage();
        doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.setTextColor(20, 20, 20); doc.text("CENSUS FORM 2027", W / 2, 13, { align: "center" });
        doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.text("Brgy. Southern Davao, Panabo City", W / 2, 18.5, { align: "center" });
        doc.text(`Purok: ${h.purok.replace("Purok ", "")}     Household no.: ${h.hhNo || "Pending verification"}     Address: ${h.house} ${h.street}`, W / 2, 24, { align: "center" });
        let y = 29, x;
        const head = ["", ...CF_COLS];
        const hh = 9;
        doc.setDrawColor(60, 60, 60); doc.setLineWidth(0.2); doc.setFillColor(240, 236, 226);
        x = M; head.forEach((c, i) => { doc.setFillColor(240, 236, 226); doc.setTextColor(20, 20, 20); doc.rect(x, y, cw[i], hh, "FD"); doc.setFont("helvetica", "bold"); doc.setFontSize(5.6); doc.text(doc.splitTextToSize(c.toUpperCase(), cw[i] - 1.2), x + cw[i] / 2, y + 3, { align: "center" }); x += cw[i]; });
        y += hh;
        const rows = cfRows(h), rh = Math.min(7.2, (150 - y + 29) / rows.length);
        rows.forEach(([l, r]) => {
          x = M; const cells = [l, ...cfCells(r, h).map((v) => String(v ?? ""))];
          cells.forEach((v, i) => {
            if (i === 0) { doc.setFillColor(248, 244, 234); doc.rect(x, y, cw[i], rh, "FD"); } else doc.rect(x, y, cw[i], rh);
            if (v === "✓") { const cx = x + cw[i] / 2, cy = y + rh / 2; doc.setLineWidth(0.45); doc.line(cx - 1.6, cy, cx - 0.4, cy + 1.3); doc.line(cx - 0.4, cy + 1.3, cx + 1.8, cy - 1.4); doc.setLineWidth(0.2); }
            else { doc.setFont("helvetica", i === 0 ? "bold" : "normal"); doc.setFontSize(i === 0 ? 5.8 : 6.2); doc.setTextColor(20, 20, 20); const lines = doc.splitTextToSize(v, cw[i] - 1.2).slice(0, 2); doc.text(lines, x + 0.8, y + (lines.length > 1 ? 2.6 : rh / 2 + 1.1)); }
            x += cw[i];
          });
          y += rh;
        });
        y += 6;
        const [L, Rr] = cfBottom(h);
        doc.setFontSize(8.5);
        L.forEach(([k, v], i) => { doc.setFont("helvetica", "bold"); doc.text(`${k.toUpperCase()}:`, M, y + i * 5.4); doc.setFont("helvetica", "normal"); doc.text(String(v || ""), M + 36, y + i * 5.4); });
        Rr.forEach(([k, v], i) => { doc.setFont("helvetica", "bold"); doc.text(`${k.toUpperCase()}:`, W / 2 + 10, y + i * 5.4); doc.setFont("helvetica", "normal"); doc.text(String(v || ""), W / 2 + 44, y + i * 5.4); });
        const sy = 200; doc.setLineWidth(0.3); [["Enumerator", M], ["Respondent", M + 95], ["Date of interview", M + 190]].forEach(([s, sx]) => { doc.line(sx, sy, sx + 75, sy); doc.setFontSize(7.5); doc.setFont("helvetica", "normal"); doc.text(s, sx, sy + 3.5); });
        doc.setFontSize(6.5); doc.setTextColor(120, 120, 120); doc.text(`Confidential — contains personal and sensitive information (Data Privacy Act of 2012). Generated by BIMS${D.SAMPLE ? " from sample data" : ""}. Page ${pi + 1} of ${list.length}`, W - M, 207, { align: "right" });
        doc.setTextColor(20, 20, 20);
      });
      const name = `Census Form 2027 ${list.length > 1 ? list[0].purok : list[0].hhNo}`.replace(/[^A-Za-z0-9 ._-]/g, "");
      await X.saveFile(doc.output("blob"), `${name}.pdf`);
      (D.audit || []).unshift({ t: "Just now", user: X.meName(), action: "Exported census forms (PDF)", record: `${list.length} household(s) · ${list[0].purok}`, result: "Success", ip: "—", kind: "sec" });
    } catch (e) { console.error(e); X.toast("Couldn't build the PDF", "Check your internet connection and try again.", "err"); }
    finally { btn.disabled = false; btn.innerHTML = old; X.paint(); }
  }

  let current = "pop";
  const show = (k) => { current = k; const tb = document.querySelector("#rt + .toolbar"); if (tb) tb.hidden = k === "census"; charts.splice(0).forEach((c) => c && c.destroy()); const [html, run] = R[k](); const rb = document.getElementById("rb"); rb.innerHTML = html; X.paint(); run(); };
  document.getElementById("rt").addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (!b) return; [...b.parentElement.children].forEach((x) => x.classList.toggle("on", x === b)); show(b.dataset.r); });
  show("pop");

  /* ---------- Print & PDF export ----------
     Each section is redrawn in light colours at 2× resolution, its figures and
     charts captured as images, then laid out for paper (print) or a PDF file. */
  const today = "December 11, 2026";
  const scopeLabel = X.multi ? `All ${D.BARANGAYS.length} barangays, Panabo City` : X.brgyName;
  async function capture(keys) {
    const theme0 = document.documentElement.dataset.theme, back = current;
    const cover = document.createElement("div");
    cover.className = "overlay"; cover.innerHTML = `<div class="panel" style="padding:22px 26px;display:flex;gap:12px;align-items:center">${X.icon("loader-circle", "spin")}<b>Preparing your report…</b></div>`;
    document.body.appendChild(cover); X.paint();
    const anim = Chart.defaults.animation, dpr = Chart.defaults.devicePixelRatio;
    Chart.defaults.animation = false; Chart.defaults.devicePixelRatio = 2.5;
    document.documentElement.dataset.theme = "light"; X.refreshColors();
    const out = [];
    try {
      for (const k of keys) {
        show(k);
        await new Promise((r) => setTimeout(r, 60));
        const rb = document.getElementById("rb");
        out.push({
          title: TABS[k],
          notice: rb.querySelector(".notice span")?.textContent || "",
          stats: [...rb.querySelectorAll(".stat")].map((s) => ({ l: s.querySelector(".k").textContent.trim(), v: s.querySelector(".v").textContent.trim() })),
          charts: [...rb.querySelectorAll(".panel")].filter((p) => p.querySelector("canvas")).map((p) => { const cv = p.querySelector("canvas"); return { t: p.querySelector("h3")?.textContent || "", p: p.querySelector(".panel-h p")?.textContent || "", img: cv.toDataURL("image/png"), w: cv.width, h: cv.height }; }),
        });
      }
    } finally {
      Chart.defaults.animation = anim; Chart.defaults.devicePixelRatio = dpr;
      if (theme0) document.documentElement.dataset.theme = theme0; else delete document.documentElement.dataset.theme;
      X.refreshColors();
      show(back); cover.remove();
    }
    return out;
  }

  /* ---------- Report content (computed from the records) ----------
     Every number and sentence below is calculated from BIMS data, so the
     exported report always matches what is on screen. */
  const pct = (n, d) => (d ? `${((n / d) * 100).toFixed(1)}%` : "0.0%");
  const N = (n) => X.num(n);
  const sortCount = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]);
  const share = (obj, total) => sortCount(obj).map(([k, v]) => [k, N(v), pct(v, total)]);
  const plural = (n, one, many) => `${N(n)} ${n === 1 ? one : many}`;
  const brgy = `Barangay ${D.BARANGAYS[0].name}`;

  function buildModel(keys) {
    const ALL = D.residents, n = A.length, H = D.households, P = D.properties;
    const male = A.filter((r) => r.sex === "Male").length, female = n - male;
    // Median age (Rev03 J-F2): skip missing/invalid ages; even count = mean of the two middle values (20 and 40 → 30).
    const ages = A.map((r) => r.age).filter((v) => typeof v === "number" && Number.isFinite(v) && v >= 0).sort((a, b) => a - b);
    const mid = Math.floor(ages.length / 2);
    const median = !ages.length ? "—" : ages.length % 2 ? ages[mid] : Math.round(((ages[mid - 1] + ages[mid]) / 2) * 10) / 10;
    const G = [["0–4", 0, 4], ["5–12", 5, 12], ["13–17", 13, 17], ["18–29", 18, 29], ["30–44", 30, 44], ["45–59", 45, 59], ["60 and above", 60, 200]];
    const seniors = A.filter((r) => r.senior).length, pwd = A.filter((r) => r.pwd).length, solo = A.filter((r) => r.solo).length;
    const byPurok = D.PUROKS.map((p) => [p, A.filter((r) => r.purok === p).length]).sort((a, b) => b[1] - a[1]);
    const st = X.countBy(ALL, "status");
    const minors = A.filter((r) => r.age < 18).length;
    // voters
    const reg = adults.filter((r) => r.voter === "Registered").length, local = adults.filter((r) => r.voterLoc === "This barangay").length;
    const unv = adults.filter((r) => r.voter === "Unverified").length, notReg = adults.filter((r) => r.voter === "Not Registered").length;
    // households & property
    const members = H.reduce((a, h) => a + h.size, 0), occ = X.countBy(P, "occupancy"), cond = X.countBy(P, "condition");
    const flagged = P.filter((p) => /Major|Poor|Unsafe/.test(p.condition)).length;
    const curRent = D.rentals.filter((r) => r.status === "Current").length, oldRent = D.rentals.filter((r) => r.status === "Former").length;
    // livelihood
    const B = D.businesses, F = D.farmers, bSt = X.countBy(B, "status"), area = F.reduce((a, f) => a + +f.area, 0);
    const emp = X.countBy(A.filter((r) => r.age >= 15), "employment"), working = A.filter((r) => r.age >= 15).length;
    // services
    const DOC = D.documents, dSt = X.countBy(DOC, "status"), pend = (dSt["Submitted"] || 0) + (dSt["Under Review"] || 0);
    const online = DOC.filter((d) => d.channel === "Online").length, I = D.incidents, iSt = X.countBy(I, "status");
    const openCases = I.filter((i) => !["Resolved", "Closed", "Referred"].includes(i.status)).length;
    const cen = D.census.find((c) => c.status === "Ongoing"), cv = cen ? cen.puroks.reduce((a, p) => a + p.visited, 0) : 0, ct = cen ? cen.puroks.reduce((a, p) => a + p.target, 0) : 0;
    const topCat = sortCount(X.countBy(B, "category"))[0] || ["—", 0], topFarm = sortCount(X.countBy(F, "type"))[0] || ["—", 0];
    const topDoc = sortCount(X.countBy(DOC, "type"))[0] || ["—", 0];

    const S = {
      pop: {
        title: "Population profile",
        intro: [
          `As of ${today}, ${brgy} has ${plural(n, "active resident", "active residents")} living in ${plural(H.length, "household", "households")} across ${D.PUROKS.length} puroks. Of these, ${N(male)} (${pct(male, n)}) are male and ${N(female)} (${pct(female, n)}) are female, and the median age is ${median === "—" ? "not available (no valid birth dates)" : median + " years"}.`,
          `${byPurok[0][0]} is the most populated purok with ${N(byPurok[0][1])} residents (${pct(byPurok[0][1], n)}), while ${byPurok[byPurok.length - 1][0]} has the fewest with ${N(byPurok[byPurok.length - 1][1])} (${pct(byPurok[byPurok.length - 1][1], n)}). Minors below 18 years old number ${N(minors)} (${pct(minors, n)}), and residents aged 60 and above number ${N(A.filter((r) => r.age >= 60).length)} (${pct(A.filter((r) => r.age >= 60).length, n)}).`,
          `The barangay records ${N(seniors)} senior citizens (${pct(seniors, n)}), ${N(pwd)} persons with disability (${pct(pwd, n)}) and ${N(solo)} solo parents (${pct(solo, n)}). These groups may qualify for specific assistance programs.`,
        ],
        figs: [["Active residents", N(n)], ["Households", N(H.length)], ["Male / female", `${N(male)} / ${N(female)}`], ["Median age", median === "—" ? "No ages on record" : `${median} years`]],
        tables: [
          { t: "Population by age group and sex", h: ["Age group", "Male", "Female", "Total", "Share"], a: "lrrrr", r: G.map(([l, lo, hi]) => { const m = A.filter((r) => r.sex === "Male" && r.age >= lo && r.age <= hi).length, f = A.filter((r) => r.sex === "Female" && r.age >= lo && r.age <= hi).length; return [l, N(m), N(f), N(m + f), pct(m + f, n)]; }).concat([["Total", N(male), N(female), N(n), "100.0%"]]) },
          { t: "Residents per purok", h: ["Purok", "Residents", "Share"], a: "lrr", r: D.PUROKS.map((p) => { const c = A.filter((r) => r.purok === p).length; return [p, N(c), pct(c, n)]; }) },
          { t: "Civil status", h: ["Civil status", "Residents", "Share"], a: "lrr", r: share(X.countBy(A, "civil"), n) },
          { t: "Highest educational attainment (18 and above)", h: ["Attainment", "Residents", "Share"], a: "lrr", r: share(X.countBy(adults, "education"), adults.length) },
          { t: "Special population groups", h: ["Group", "Residents", "Share"], a: "lrr", r: [["Senior citizens (60+)", N(seniors), pct(seniors, n)], ["Persons with disability", N(pwd), pct(pwd, n)], ["Solo parents", N(solo), pct(solo, n)]] },
          { t: "Status of all resident records", h: ["Record status", "Records", "Share"], a: "lrr", r: share(st, ALL.length) },
        ],
        notes: ["Active residents are records with Verified, Pending Verification or Inactive status. Deceased and transferred residents are excluded from counts but kept in the record history.", `${N(st["Pending Verification"] || 0)} records are still waiting for residency verification and are included in the totals above.`],
      },
      voters: {
        title: "Voter registration",
        intro: [
          `Of the ${N(adults.length)} residents aged 18 and above, ${N(reg)} (${pct(reg, adults.length)}) are recorded as registered voters. ${N(local)} of them are registered in ${brgy} itself, while ${N(reg - local)} are registered in another barangay, city or province.`,
          `${N(notReg)} adults (${pct(notReg, adults.length)}) are not registered, and ${N(unv)} (${pct(unv, adults.length)}) still have an unverified voter status. Residents registered elsewhere are not counted as local voters.`,
        ],
        figs: [["Adults (18+)", N(adults.length)], ["Registered voters", N(reg)], ["Registered in this barangay", N(local)], ["Not yet verified", N(unv)]],
        tables: [
          { t: "Voter status of adult residents", h: ["Status", "Adults", "Share"], a: "lrr", r: [["Registered", N(reg), pct(reg, adults.length)], ["Unverified", N(unv), pct(unv, adults.length)], ["Not registered", N(notReg), pct(notReg, adults.length)]] },
          { t: "Where registered voters are registered", h: ["Registration location", "Voters", "Share"], a: "lrr", r: share(X.countBy(adults.filter((r) => r.voter === "Registered"), "voterLoc"), reg) },
          { t: "Voter status per purok", h: ["Purok", "Registered", "Unverified", "Not registered", "Adults"], a: "lrrrr", r: D.PUROKS.map((p) => { const a = adults.filter((r) => r.purok === p); return [p, N(a.filter((r) => r.voter === "Registered").length), N(a.filter((r) => r.voter === "Unverified").length), N(a.filter((r) => r.voter === "Not Registered").length), N(a.length)]; }) },
        ],
        notes: ["Voter information is recorded and verified by barangay staff for population profiling only. It is not an official COMELEC list.", "No political party, candidate preference or voting choice is collected."],
      },
      housing: {
        title: "Households and property",
        intro: [
          `${brgy} has ${plural(H.length, "registered household", "registered households")} with ${N(members)} members in total, an average of ${(members / Math.max(H.length, 1)).toFixed(1)} persons per household. ${N(P.length)} properties are on record.`,
          `${N(occ["Owner-Occupied"] || 0)} properties (${pct(occ["Owner-Occupied"] || 0, P.length)}) are owner-occupied and ${N(occ["Rented"] || 0)} (${pct(occ["Rented"] || 0, P.length)}) are rented, with ${N(curRent)} current tenancies and ${N(oldRent)} former tenancies kept in the occupancy history. ${N(flagged)} houses (${pct(flagged, P.length)}) need major repair, are in poor condition or need inspection.`,
        ],
        figs: [["Households", N(H.length)], ["Average size", `${(members / Math.max(H.length, 1)).toFixed(1)} persons`], ["Properties", N(P.length)], ["Flagged for follow-up", N(flagged)]],
        tables: [
          { t: "Household size", h: ["Members", "Households", "Share"], a: "lrr", r: Object.entries(X.countBy(H, "size")).sort((a, b) => a[0] - b[0]).map(([k, v]) => [`${k} ${k === "1" ? "member" : "members"}`, N(v), pct(v, H.length)]) },
          { t: "Household type", h: ["Type", "Households", "Share"], a: "lrr", r: share(X.countBy(H, "type"), H.length) },
          { t: "Property occupancy", h: ["Occupancy", "Properties", "Share"], a: "lrr", r: share(occ, P.length) },
          { t: "Construction type", h: ["Construction", "Properties", "Share"], a: "lrr", r: share(X.countBy(P, "construction"), P.length) },
          { t: "General house condition", h: ["Condition", "Properties", "Share"], a: "lrr", r: ["Good Condition", "Needs Minor Repair", "Needs Major Repair", "Poor Condition", "Unsafe / Needs Inspection"].map((k) => [k, N(cond[k] || 0), pct(cond[k] || 0, P.length)]) },
        ],
        notes: ["House conditions are recorded only from an inspection, engineering report or census enumerator observation.", "Releasing landlord or tenant details outside the barangay requires a lawful purpose and an authorized request."],
      },
      live: {
        title: "Livelihood: businesses and farming",
        intro: [
          `${N(B.length)} businesses owned or operated by residents are on record, of which ${N(bSt["Operating"] || 0)} (${pct(bSt["Operating"] || 0, B.length)}) are operating. The most common category is ${topCat[0].toLowerCase()} with ${N(topCat[1])} businesses.`,
          `${plural(F.length, "resident is", "residents are")} recorded as farmers, working a combined ${area.toFixed(2)} hectares. ${topFarm[0]} is the most common activity (${N(topFarm[1])} farmers).`,
          `Among the ${N(working)} residents aged 15 and above, ${N(emp["Employed"] || 0)} (${pct(emp["Employed"] || 0, working)}) are employed, ${N(emp["Self-Employed"] || 0)} (${pct(emp["Self-Employed"] || 0, working)}) are self-employed and ${N(emp["Unemployed"] || 0)} (${pct(emp["Unemployed"] || 0, working)}) are unemployed.`,
        ],
        figs: [["Businesses", N(B.length)], ["Operating", N(bSt["Operating"] || 0)], ["Farmers", N(F.length)], ["Farm area", `${area.toFixed(1)} ha`]],
        tables: [
          { t: "Employment status (15 and above)", h: ["Status", "Residents", "Share"], a: "lrr", r: share(emp, working) },
          { t: "Businesses by category", h: ["Category", "Businesses", "Share"], a: "lrr", r: share(X.countBy(B, "category"), B.length) },
          { t: "Businesses by status", h: ["Status", "Businesses", "Share"], a: "lrr", r: share(bSt, B.length) },
          { t: "Farmers by farming type", h: ["Farming type", "Farmers", "Share"], a: "lrr", r: share(X.countBy(F, "type"), F.length) },
          { t: "Farming arrangement", h: ["Arrangement", "Farmers", "Share"], a: "lrr", r: share(X.countBy(F, "arrangement"), F.length) },
        ],
        notes: ["Farm areas are as declared by the farmer or recorded during the census, in hectares."],
      },
      svc: {
        title: "Barangay services",
        intro: [
          `${N(DOC.length)} document requests are on record: ${N(dSt["Released"] || 0)} released to requesters, ${N((dSt["Approved"] || 0) + (dSt["Preparing Document"] || 0))} approved or being prepared, ${N(dSt["Ready for Pickup"] || 0)} ready for pickup, and ${N(pend)} still pending review. ${N(online)} requests (${pct(online, DOC.length)}) were filed online and ${N(DOC.length - online)} as walk-ins. The most requested document is the ${topDoc[0]} (${N(topDoc[1])} requests).`,
          `The blotter has ${plural(I.length, "incident record", "incident records")}, ${N(openCases)} of which are still open. ${N(iSt["Resolved"] || 0)} were resolved through amicable settlement and ${N(iSt["Referred"] || 0)} were referred to other offices.`,
          cen ? `The ${cen.title.toLowerCase()} has reached ${N(cv)} of ${N(ct)} target households (${pct(cv, ct)}).` : "",
        ].filter(Boolean),
        figs: [["Document requests", N(DOC.length)], ["Released", N(dSt["Released"] || 0)], ["Pending review", N(pend)], ["Open incident cases", N(openCases)]],
        tables: [
          { t: "Document requests by type", h: ["Document", "Requests", "Released", "Pending"], a: "lrrr", r: sortCount(X.countBy(DOC, "type")).map(([k, v]) => [k, N(v), N(DOC.filter((d) => d.type === k && d.status === "Released").length), N(DOC.filter((d) => d.type === k && ["Submitted", "Under Review"].includes(d.status)).length)]) },
          { t: "Document requests by status", h: ["Status", "Requests", "Share"], a: "lrr", r: share(dSt, DOC.length) },
          { t: "Incidents by status", h: ["Status", "Cases", "Share"], a: "lrr", r: share(iSt, I.length) },
          ...(cen ? [{ t: "Census progress per purok", h: ["Purok", "Visited", "Target", "Progress"], a: "lrrr", r: cen.puroks.map((p) => [p.purok, N(p.visited), N(p.target), pct(p.visited, p.target)]) }] : []),
        ],
        notes: ["Blotter entries are administrative records of complaints and mediation. They are not proof of wrongdoing.", "Request counts cover all requests on record, including cancelled and rejected ones."],
      },
    };
    const summary = [
      `${N(n)} active residents in ${N(H.length)} households across ${D.PUROKS.length} puroks; median age ${median === "—" ? "not available" : median + " years"}.`,
      `${N(seniors)} senior citizens, ${N(pwd)} persons with disability and ${N(solo)} solo parents.`,
      `${N(reg)} of ${N(adults.length)} adults (${pct(reg, adults.length)}) are registered voters; ${N(local)} are registered in this barangay.`,
      `${N(P.length)} properties on record; ${N(occ["Rented"] || 0)} rented and ${N(flagged)} flagged for repair or inspection.`,
      `${N(B.length)} resident businesses (${N(bSt["Operating"] || 0)} operating) and ${N(F.length)} farmers on ${area.toFixed(1)} hectares.`,
      `${N(DOC.length)} document requests (${N(dSt["Released"] || 0)} released, ${N(pend)} pending) and ${N(openCases)} open incident cases.`,
    ];
    return { sections: keys.map((k) => ({ key: k, ...S[k] })), summary };
  }
  const METHOD = [
    `Source: records in the Barangay Information Management System of ${brgy}, ${D.BARANGAY.city}, as of ${today}.`,
    "Population counts include residents with Verified, Pending Verification or Inactive records. Deceased and transferred residents are excluded.",
    "Percentages are rounded to one decimal place, so some columns may not add up to exactly 100%.",
    "Sex is recorded for administrative purposes. Religion, tribal affiliation, gender identity and disability details are confidential and are not included in this report.",
    "This report contains aggregated counts only. No individual can be identified from it.",
  ];

  async function exportPdf(keys, btn) {
    const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = `${X.icon("loader-circle", "spin")}Building PDF…`; X.paint();
    try {
      const [{ jsPDF }, caps] = await Promise.all([X.loadJsPDF(), capture(keys)]);
      const M0 = buildModel(keys), full = keys.length > 1;
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const W = 210, H = 297, M = 16, CW = W - 2 * M, NAVY = [20, 83, 45], AMBER = [233, 162, 59], INK = [20, 42, 30], MUTED = [97, 112, 128], LINE = [222, 212, 196], ZEBRA = [250, 246, 238];
      const title = full ? "Barangay Profile and Services Report" : `${M0.sections[0].title} report`;
      doc.setProperties({ title: `${title} — ${brgy}`, author: X.me.name || X.ROLES[X.role].label, subject: `As of ${today}`, creator: "BIMS" });
      let y = 0;
      const newPage = () => { doc.addPage(); y = 20; };
      const need = (h) => { if (y + h > H - 18) newPage(); };
      const para = (txt, size = 10, color = INK, style = "normal", gap = 2.6) => { doc.setFont("helvetica", style); doc.setFontSize(size); doc.setTextColor(...color); const lines = doc.splitTextToSize(txt, CW); const lh = size * 0.43; need(lines.length * lh + gap); doc.text(lines, M, y + lh * 0.8, { lineHeightFactor: 1.35 }); y += lines.length * lh + gap; };
      const h1 = (txt, num) => { need(26); y += 2; doc.setFillColor(...AMBER); doc.rect(M, y, 3, 9, "F"); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.setTextColor(...INK); doc.text(`${num ? num + ". " : ""}${txt}`, M + 6, y + 7); y += 14; };
      const h2 = (txt) => { doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...INK); doc.text(txt, M, y + 4); y += 7; };
      const bullets = (arr, size = 9.5) => arr.forEach((b) => { doc.setFont("helvetica", "normal"); doc.setFontSize(size); const lines = doc.splitTextToSize(b, CW - 6); const lh = size * 0.43; need(lines.length * lh + 1.8); doc.setTextColor(...AMBER); doc.text("•", M + 1, y + lh * 0.8); doc.setTextColor(...INK); doc.text(lines, M + 6, y + lh * 0.8, { lineHeightFactor: 1.35 }); y += lines.length * lh + 1.8; });
      // table: measures, breaks across pages, repeats header
      const table = (tb, x, w) => {
        const cols = tb.h.length, first = Math.min(w * (cols > 3 ? 0.36 : 0.52), w - (cols - 1) * 16), rest = (w - first) / (cols - 1);
        const cx = [x]; for (let i = 1; i <= cols; i++) cx.push(x + first + rest * (i - 1));
        const rowH = 6.2;
        const head = () => { doc.setFillColor(...NAVY); doc.rect(x, y, w, 7, "F"); doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(255, 250, 242); tb.h.forEach((c, i) => { const al = tb.a[i] === "r"; doc.text(c, al ? cx[i + 1] - 2.5 : cx[i] + 2.5, y + 4.8, { align: al ? "right" : "left" }); }); y += 7; };
        need(13 + rowH * Math.min(tb.r.length, 3));
        doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); doc.setTextColor(...INK); doc.text(tb.t, x, y + 3.5); y += 6;
        head();
        tb.r.forEach((row, ri) => {
          if (y + rowH > H - 18) { newPage(); head(); }
          const total = /^Total$/.test(row[0]);
          if (total) { doc.setFillColor(240, 233, 220); doc.rect(x, y, w, rowH, "F"); } else if (ri % 2) { doc.setFillColor(...ZEBRA); doc.rect(x, y, w, rowH, "F"); }
          doc.setFont("helvetica", total ? "bold" : "normal"); doc.setFontSize(8.6); doc.setTextColor(...INK);
          row.forEach((c, i) => { const al = tb.a[i] === "r"; const txt = doc.splitTextToSize(String(c), (i ? rest : first) - 4)[0]; doc.text(txt, al ? cx[i + 1] - 2.5 : cx[i] + 2.5, y + 4.2, { align: al ? "right" : "left" }); });
          doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.line(x, y + rowH, x + w, y + rowH); y += rowH;
        });
        y += 5;
      };

      // ---- cover band ----
      doc.setFillColor(...NAVY); doc.rect(0, 0, W, 50, "F"); doc.setFillColor(...AMBER); doc.rect(0, 50, W, 2.2, "F");
      doc.setFillColor(255, 255, 255); doc.circle(W - 28, 24, 12, "F"); if (window.BIMS_SEAL_PNG) doc.addImage(window.BIMS_SEAL_PNG, "PNG", W - 39.5, 12.5, 23, 23);
      doc.setTextColor(207, 221, 231); doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.text(`Republic of the Philippines · ${D.BARANGAY.city}, ${D.BARANGAY.province}`, M, 14);
      doc.setTextColor(255, 250, 242); doc.setFont("helvetica", "bold"); doc.setFontSize(19); doc.text(doc.splitTextToSize(title, CW - 30), M, 24);
      doc.setFont("helvetica", "normal"); doc.setFontSize(10.5); doc.setTextColor(207, 221, 231);
      doc.text(`${brgy}  ·  Data as of ${today}`, M, 37);
      doc.text(`Prepared by ${X.me.name ? `${X.me.name}, ${X.ROLES[X.role].label}` : `the ${X.ROLES[X.role].label} account`}  ·  Generated by BIMS`, M, 43);
      y = 62;

      if (full) {
        h1("Summary");
        para(`This report presents the population, voter, housing, livelihood and service records of ${brgy} as of ${today}. It is intended for barangay planning, program targeting and reporting to the city government.`);
        h2("Key findings"); bullets(M0.summary); y += 2;
        h2("Contents"); bullets(M0.sections.map((s, i) => `${i + 1}. ${s.title}`)); y += 2;
      }

      M0.sections.forEach((s, si) => {
        if (full && si > 0) newPage(); else if (full) newPage();
        h1(s.title, full ? si + 1 : 0);
        s.intro.forEach((p) => para(p));
        // key figures
        need(22); const fw = (CW - 9) / 4;
        s.figs.forEach((f, i) => { const x = M + i * (fw + 3); doc.setFillColor(248, 242, 231); doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.roundedRect(x, y, fw, 17, 2, 2, "FD"); doc.setFont("helvetica", "normal"); doc.setFontSize(7.8); doc.setTextColor(...MUTED); doc.text(doc.splitTextToSize(f[0], fw - 6)[0], x + 3, y + 5.5); doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(...INK); doc.text(String(f[1]), x + 3, y + 13); });
        y += 23;
        // charts captured from the page
        const ch = (caps.find((c) => c.title === TABS[s.key]) || { charts: [] }).charts;
        const cw = (CW - 6) / 2;
        for (let i = 0; i < ch.length; i += 2) {
          const row = ch.slice(i, i + 2), hs = row.map((c) => Math.min(58, (cw - 8) * (c.h / c.w))), rh = Math.max(...hs) + 14;
          need(rh + 2);
          row.forEach((c, j) => { const x = M + j * (cw + 6); doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.roundedRect(x, y, cw, rh, 2, 2, "S"); doc.setFont("helvetica", "bold"); doc.setFontSize(8.8); doc.setTextColor(...INK); doc.text(`Figure ${si + 1}.${i + j + 1}  ${c.t}`, x + 3, y + 5.5); const ih = hs[j], iw = ih * (c.w / c.h); doc.addImage(c.img, "PNG", x + (cw - iw) / 2, y + 9, iw, ih, undefined, "FAST"); });
          y += rh + 4;
        }
        // tables (narrow ones side by side)
        const tbs = s.tables.slice();
        while (tbs.length) {
          const a = tbs.shift();
          if (a.h.length <= 3 && tbs[0] && tbs[0].h.length <= 3) {
            const b = tbs.shift(), w2 = (CW - 6) / 2, est = (t) => 13 + t.r.length * 6.2 + 5;
            need(Math.max(est(a), est(b)));
            const y0 = y; table(a, M, w2); const ya = y; y = y0; table(b, M + w2 + 6, w2); y = Math.max(ya, y);
          } else table(a, M, CW);
        }
        if (s.notes.length) { h2("Notes"); bullets(s.notes, 8.8); }
      });

      // methodology + sign-off
      need(70); y += 4;
      h1("About this report"); bullets(METHOD, 8.8);
      if (D.SAMPLE) para("This copy was generated from the system's sample (demonstration) data.", 8.5, [180, 70, 31], "italic");
      need(36); y += 10;
      const sx = [M, M + CW / 2 + 6];
      [["Prepared by", X.me.name || " ", X.me.name ? X.ROLES[X.role].label : `${X.ROLES[X.role].label}`], ["Noted by", D.BARANGAYS[0].captain, "Punong Barangay"]].forEach(([lab, name, role], i) => {
        doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...MUTED); doc.text(lab, sx[i], y);
        doc.setDrawColor(40, 40, 40); doc.setLineWidth(0.3); doc.line(sx[i], y + 14, sx[i] + 70, y + 14);
        doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...INK); doc.text(name.toUpperCase(), sx[i], y + 19);
        doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...MUTED); doc.text(role, sx[i], y + 24);
      });

      const pages = doc.getNumberOfPages();
      for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(M, H - 13, W - M, H - 13); doc.setFont("helvetica", "normal"); doc.setFontSize(7.8); doc.setTextColor(...MUTED); doc.text(`${brgy} · ${title} · As of ${today}`, M, H - 8); doc.text(`Page ${i} of ${pages}`, W - M, H - 8, { align: "right" }); }
      const name = `BIMS ${full ? "Barangay Report" : TABS[keys[0]] + " Report"} Southern Davao 2026-12-11`.replace(/[^A-Za-z0-9 ._-]/g, "").replace(/\s+/g, " ");
      await X.saveFile(doc.output("blob"), `${name}.pdf`);
    } catch (e) { console.error(e); X.toast("Couldn't build the PDF", "Check your internet connection and try again.", "err"); }
    finally { btn.disabled = false; btn.innerHTML = old; X.paint(); }
  }

  async function printReport(keys) {
    const caps = await capture(keys), M0 = buildModel(keys), full = keys.length > 1;
    const title = full ? "Barangay Profile and Services Report" : `${M0.sections[0].title} report`;
    const tbl = (t) => `<table class="ps-tbl"><caption>${X.esc(t.t)}</caption><thead><tr>${t.h.map((c, i) => `<th class="${t.a[i] === "r" ? "r" : ""}">${X.esc(c)}</th>`).join("")}</tr></thead><tbody>${t.r.map((r) => `<tr class="${r[0] === "Total" ? "tot" : ""}">${r.map((c, i) => `<td class="${t.a[i] === "r" ? "r" : ""}">${X.esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    const sheet = document.createElement("div");
    sheet.id = "printSheet";
    sheet.innerHTML = `<header class="ps-head"><div><small>Republic of the Philippines · ${X.esc(D.BARANGAY.city)}, ${X.esc(D.BARANGAY.province)}</small><h1>${X.esc(title)}</h1><p>${X.esc(brgy)} · Data as of ${today} · Prepared by ${X.esc(X.me.name ? `${X.me.name}, ${X.ROLES[X.role].label}` : `the ${X.ROLES[X.role].label} account`)}</p></div>${X.seal("seal")}</header>
      ${full ? `<section class="ps-sec"><h2>Summary</h2><p>This report presents the population, voter, housing, livelihood and service records of ${X.esc(brgy)} as of ${today}. It is intended for barangay planning, program targeting and reporting to the city government.</p><h3>Key findings</h3><ul>${M0.summary.map((s) => `<li>${X.esc(s)}</li>`).join("")}</ul></section>` : ""}
      ${M0.sections.map((s, si) => { const ch = (caps.find((c) => c.title === TABS[s.key]) || { charts: [] }).charts; return `<section class="ps-sec${full ? " brk" : ""}"><h2>${full ? si + 1 + ". " : ""}${X.esc(s.title)}</h2>${s.intro.map((p) => `<p>${X.esc(p)}</p>`).join("")}<div class="ps-stats">${s.figs.map((f) => `<div><span>${X.esc(f[0])}</span><b>${X.esc(f[1])}</b></div>`).join("")}</div><div class="ps-charts">${ch.map((c, i) => `<figure><figcaption><b>Figure ${si + 1}.${i + 1} ${X.esc(c.t)}</b></figcaption><img src="${c.img}" alt="${X.esc(c.t)}"></figure>`).join("")}</div><div class="ps-tables">${s.tables.map(tbl).join("")}</div>${s.notes.length ? `<h3>Notes</h3><ul class="ps-notes">${s.notes.map((n) => `<li>${X.esc(n)}</li>`).join("")}</ul>` : ""}</section>`; }).join("")}
      <section class="ps-sec"><h2>About this report</h2><ul class="ps-notes">${METHOD.map((m) => `<li>${X.esc(m)}</li>`).join("")}</ul>${D.SAMPLE ? `<p class="ps-sample">This copy was generated from the system's sample (demonstration) data.</p>` : ""}
      <div class="ps-sign"><div><span>Prepared by</span><b>${X.esc((X.me.name || "").toUpperCase()) || "&nbsp;"}</b><small>${X.esc(X.ROLES[X.role].label)}</small></div><div><span>Noted by</span><b>${X.esc(D.BARANGAYS[0].captain.toUpperCase())}</b><small>Punong Barangay</small></div></div></section>
      <footer class="ps-foot">${X.esc(brgy)} · ${X.esc(title)} · As of ${today}. Aggregated figures only.</footer>`;
    document.body.appendChild(sheet);
    const done = () => { sheet.remove(); removeEventListener("afterprint", done); };
    addEventListener("afterprint", done);
    try { window.print(); } catch {}
    setTimeout(() => { if (document.body.contains(sheet) && !matchMedia("print").matches) done(); }, 1500);
    X.toast("Print dialog opened", "If nothing appeared, export a PDF instead and print that file.");
  }

  function outputDialog(mode) {
    const m = X.modal({ title: mode === "pdf" ? "Export report as PDF" : "Print report", sub: `${X.esc(scopeLabel)} · as of ${today}`, size: "sm",
      body: `<div class="grid-form">${X.fields([{ n: "what", l: "What to include", t: "chips", o: [`This section (${TABS[current]})`, "Full report (all sections)"], v: `This section (${TABS[current]})`, span: "all" }])}</div>
      <div class="notice">${X.icon("shield-check")}<span>Reports contain counts only. Names and sensitive fields are never included.</span></div>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn${mode === "pdf" ? "" : " primary"}" id="doPrint">${X.icon("printer")}Print</button><button class="btn${mode === "pdf" ? " primary" : ""}" id="doPdf">${X.icon("file-down")}Download PDF</button>` });
    const keys = () => (String(X.formData(m.el).what).startsWith("Full") ? Object.keys(TABS) : [current]);
    m.$("#doPdf").onclick = async (e) => { const k = keys(); await exportPdf(k, e.currentTarget); m.close(); };
    m.$("#doPrint").onclick = async () => { const k = keys(); m.close(); await printReport(k); };
  }
  document.getElementById("exportBtn").onclick = () => (current === "census" ? document.getElementById("cfPdfAll")?.click() : outputDialog("pdf"));
  document.getElementById("printBtn").onclick = () => (current === "census" ? document.getElementById("cfPrintAll")?.click() : outputDialog("print"));
  document.getElementById("copyBtn").onclick = async () => {
    const txt = `${X.brgyName} — population summary (Dec 11, 2026)\nTotal population: ${A.length}\nHouseholds: ${D.households.length}\nRegistered voters (local): ${adults.filter((r) => r.voterLoc === "This barangay").length}\nSenior citizens: ${A.filter((r) => r.senior).length}\nBusinesses: ${D.businesses.length} · Farmers: ${D.farmers.length}`;
    try { await navigator.clipboard.writeText(txt); X.toast("Summary copied", "Paste it into a memo or message."); } catch { X.toast("Couldn't copy", "Your browser blocked clipboard access.", "err"); }
  };
})();
