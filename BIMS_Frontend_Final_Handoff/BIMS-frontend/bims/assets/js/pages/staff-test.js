(function () {
  const { ui: X, data: D, staffSession: A } = BIMS;
  if (!A.local()) {
    location.replace(A.login('required'));
    return;
  }

  const active = D.users.filter(account => account.status === 'Active');
  const roles = Object.entries(X.ROLES);
  const next = A.target(new URLSearchParams(location.search).get('next'));
  document.body.innerHTML = `${X.pubTop('<a class="btn" href="login.html">Staff Login</a>')}
    <main class="band"><div class="wrap" style="max-width:640px">
      <form class="panel panel-b workflow-stack" id="staffTest">
        <div><h1>Local staff testing</h1><p class="muted">Use fictional records to test staff permissions in this tab.</p></div>
        <div class="field"><label for="testRole">Workspace role</label><select class="input" id="testRole" name="role">${roles.map(([key, info]) => '<option value="' + key + '"' + (key === 'staff' ? ' selected' : '') + '>' + X.esc(info.label) + '</option>').join('')}</select></div>
        <div class="field"><label for="testAccount">Individual staff account</label><select class="input" id="testAccount" name="account"><option value="">Use role defaults</option>${active.map(account => '<option value="' + X.esc(account.id) + '">' + X.esc(account.name + ' · ' + account.role) + '</option>').join('')}</select></div>
        <p class="small muted">An individual account uses its assigned role and permissions.</p>
        <button class="btn primary" type="submit">Open staff workspace</button>
        <p class="workflow-issue" id="testIssue" role="alert"></p>
      </form>
    </div></main>${X.pubFoot()}`;
  document.querySelector('#staffTest').onsubmit = event => {
    event.preventDefault();
    const {account, role} = X.formData(event.currentTarget);
    try {
      if (!Object.hasOwn(X.ROLES, role) || account && !active.some(u => u.id === account)) throw Error('Select an available test role or staff account.');
      A.start(role, account);
      location.replace(next);
    } catch (error) {
      document.querySelector('#testIssue').textContent = error.message;
    }
  };
  X.paint();
})();

