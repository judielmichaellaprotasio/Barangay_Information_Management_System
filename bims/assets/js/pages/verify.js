(function () {
  const { ui: X } = BIMS;
  document.body.innerHTML = `${X.pubTop()}
    <main class="band" style="min-height:65dvh"><div class="wrap" style="max-width:720px">
      <section class="panel"><div class="panel-b" style="text-align:center;display:grid;gap:16px">
        <div><span class="avatar lg blue" style="margin-inline:auto">${X.icon('scan-qr-code')}</span><h1>Document verification</h1></div>
        <p>Online verification is unavailable. Contact the barangay office to verify an issued document.</p>
        <div><a class="btn primary" href="index.html#office">Barangay office</a></div>
      </div></section>
    </div></main>${X.pubFoot()}`;
  X.paint();
})();

