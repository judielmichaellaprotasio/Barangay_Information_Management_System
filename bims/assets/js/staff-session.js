/* Prototype test sessions. Production login and permissions must use the backend.
   The front-end prototype allows a test session on any host (local server, GitHub Pages,
   artifact preview) so the team can review staff pages. This is NOT authentication:
   the backend must replace it with real sign-in and server-side permission checks. */
(function () {
  const folder = location.pathname.slice(0, location.pathname.lastIndexOf('/') + 1);
  const key = 'bims-staff-test-session-v1:' + folder;
  const idleLimit = 30 * 60 * 1000;
  const loopback = ['localhost', '127.0.0.1', '[::1]'];
  const loopbackHost = () => ['http:', 'https:'].includes(location.protocol) && loopback.includes(location.hostname);
  const local = () => ['http:', 'https:', 'file:'].includes(location.protocol);
  const routes = new Set([
    'dashboard.html', 'residents.html', 'submissions.html', 'duplicates.html',
    'life-events.html', 'households.html', 'families.html', 'properties.html',
    'puroks.html', 'businesses.html', 'census.html', 'documents.html', 'reports.html',
    'migration.html', 'users.html', 'audit.html', 'system.html'
  ]);
  function target(value) {
    const path = String(value || '').split(/[?#]/, 1)[0];
    return routes.has(path) ? value : 'dashboard.html';
  }
  function end() {
    try { sessionStorage.removeItem(key); } catch { /* Browser storage may be disabled. */ }
  }
  function read(now = Date.now()) {
    if (!local()) return { status: 'signed-out' };
    try {
      const session = JSON.parse(sessionStorage.getItem(key));
      if (!session) return { status: 'signed-out' };
      if (typeof session.role !== 'string' || typeof session.accountId !== 'string' ||
          !Number.isFinite(session.lastActive) || session.lastActive > now ||
          typeof session.token !== 'string' || !session.token) {
        end();
        return { status: 'signed-out' };
      }
      if (now - session.lastActive >= idleLimit) {
        end();
        return { status: 'expired' };
      }
      return { status: 'active', session };
    } catch {
      end();
      return { status: 'signed-out' };
    }
  }
  function start(role, accountId = '', email = '') {
    if (!local()) throw Error('Staff testing is unavailable in this browser.');
    const token = Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0')).join('');
    sessionStorage.setItem(key, JSON.stringify({ token, role, accountId, email: String(email || ''), lastActive: Date.now() }));
  }
  function touch(session) {
    if (Date.now() - session.lastActive < 1000) return;
    try { sessionStorage.setItem(key, JSON.stringify({ ...session, lastActive: Date.now() })); } catch { /* Keep the previous expiry. */ }
  }
  function login(reason, next) {
    const params = new URLSearchParams({ reason });
    if (next) params.set('next', target(next));
    return 'login.html?' + params;
  }
  window.BIMS.staffSession = { loopbackHost, local, target, read, start, touch, end, login };
})();

