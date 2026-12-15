/* QR document verification — shows only the minimum information */
(function () {
  const { ui: X, data: D } = BIMS;
  const samples = D.documents.filter((d) => d.ref && (d.status === "Released" || (d.status === "Cancelled" && d.qr)));
  const valid = samples.find((d) => d.status === "Released"), revoked = samples.find((d) => d.status === "Cancelled");

  document.body.innerHTML = `${X.pubTop()}
  <main class="band" style="min-height:70dvh"><div class="wrap" style="max-width:720px;display:flex;flex-direction:column;gap:20px">
    <a class="btn ghost sm back-link" href="index.html">${X.icon("arrow-left")}Back</a>
    <div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px"><span class="avatar lg blue">${X.icon("scan-qr-code")}</span><h1>Verify a barangay document</h1><p class="muted" style="max-width:56ch">Scan the QR code on the document with your phone camera, or type the reference number printed beside it.</p></div>
    <form class="panel" id="vf"><div class="panel-b" style="display:flex;gap:10px;flex-wrap:wrap"><div class="input-icon" style="flex:1 1 260px"><i data-lucide="hash"></i><input class="input" id="ref" placeholder="e.g. ${valid?.ref || "SD-BC-2026-1163"}" aria-label="Reference number" autocomplete="off" style="text-transform:uppercase"></div><button class="btn primary" style="min-height:44px">Check document</button></div>
    <div style="padding:0 20px 16px;font-size:13.5px" class="muted">Try a sample: <button type="button" class="btn ghost sm" data-s="${valid?.ref}">${valid?.ref}</button> <button type="button" class="btn ghost sm" data-s="${revoked?.ref}">${revoked?.ref}</button> <button type="button" class="btn ghost sm" data-s="SD-XX-2026-0000">Unknown</button></div></form>
    <div id="out" aria-live="polite"></div>
    <p class="small muted" style="text-align:center">This page shows only what's needed to confirm authenticity. No personal details of the document holder are displayed, and no document can be downloaded here.</p>
    <p class="small muted" style="text-align:center">Prototype: results come from sample records. Real QR codes, revocation and secure verification need the barangay server.</p>
  </div></main>${X.pubFoot()}`;
  X.paint();

  const out = document.getElementById("out");
  const check = (ref) => {
    ref = ref.trim().toUpperCase();
    if (!ref) return;
    document.getElementById("ref").value = ref;
    const d = D.documents.find((x) => x.ref.toUpperCase() === ref);
    if (!d || !(d.status === "Released" || (d.status === "Cancelled" && d.qr))) {
      out.innerHTML = `<div class="panel"><div class="panel-b" style="display:flex;gap:16px;align-items:flex-start"><span class="stamp gold">NOT FOUND</span><div><h2>We couldn't find that document</h2><p class="muted" style="margin-top:6px">Check the reference number for typos. If it's correct, the document may not have been issued by Barangay Southern Davao — call the barangay hall to confirm.</p></div></div></div>`;
    } else {
      const ok = d.status === "Released";
      const exp = new Date(d.issued); exp.setMonth(exp.getMonth() + 6);
      out.innerHTML = `<div class="panel" style="border-color:var(--${ok ? "green" : "red"});overflow:hidden"><div class="panel-b" style="display:flex;flex-direction:column;gap:20px;background:var(--${ok ? "green" : "red"}-soft)"><div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><span class="stamp ${ok ? "" : "red"}" style="font-size:20px">${ok ? "VALID" : "REVOKED"}</span><div><h2>${ok ? "This document is genuine and valid" : "This document has been cancelled"}</h2><p style="margin-top:4px">${ok ? "Issued and signed by Barangay Southern Davao." : "It was revoked by the barangay and must not be accepted."}</p></div></div></div>
      <div class="panel-b"><div class="kv"><div><span class="k">Reference no.</span><span class="v num">${d.ref}</span></div><div><span class="k">Document type</span><span class="v">${d.type}</span></div><div><span class="k">Issuing barangay</span><span class="v">${X.esc(d.barangay)}, Panabo City</span></div><div><span class="k">Date issued</span><span class="v">${X.fmtDate(d.issued || d.date)}</span></div><div><span class="k">Valid until</span><span class="v">${ok ? X.fmtDate(`${exp.getFullYear()}-${String(exp.getMonth() + 1).padStart(2, "0")}-${String(exp.getDate()).padStart(2, "0")}`) : "—"}</span></div><div><span class="k">Status</span><span class="v">${X.badge(ok ? "Valid" : "Revoked")}</span></div></div></div></div>`;
    }
    X.paint();
  };
  document.getElementById("vf").onsubmit = (e) => { e.preventDefault(); check(document.getElementById("ref").value); };
  document.querySelectorAll("[data-s]").forEach((b) => (b.onclick = () => check(b.dataset.s)));
  if (location.hash.length > 1) check(decodeURIComponent(location.hash.slice(1)));
})();
