(function () {
  const { ui: X } = BIMS;
  document.body.innerHTML = `${X.pubTop()}
    <main class="band" style="min-height:65dvh"><div class="wrap" style="max-width:720px">
      <a class="btn back-link" href="index.html#services">${X.icon('arrow-left')}Back to services</a>
      <section class="panel"><div class="panel-b" style="text-align:center;display:grid;gap:16px">
        <div><span class="avatar lg blue" style="margin-inline:auto">${X.icon('map-pin')}</span><h1>Online document verification has retired</h1></div>
        <p>Authorized barangay staff can check an issued document at the office. Bring your document or its control number.</p>
        <div><a class="btn primary" href="index.html#office">Barangay office</a>
        <a class="btn" href="request-document.html">Request a document</a><a class="btn" href="track-request.html">Track My Request</a></div>
      </div></section>
    </div></main>${X.pubFoot()}`;
  X.paint();
})();

