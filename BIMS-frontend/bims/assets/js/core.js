/* =========================================================
   BIMS core — app shell, role-based navigation and shared UI
   components (tables, modals, toasts, command palette, forms).
   Every page loads data.js → core.js → its own page script.
   ========================================================= */
(function () {
  const B = window.BIMS;
  const D = B.data;
  const U = B.util;

  /* ---------- helpers ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icon = (n, cls = "") => `<i data-lucide="${n}"${cls ? ` class="${cls}"` : ""}></i>`;
  const paint = (root) => { if (window.lucide) lucide.createIcons({ attrs: { "aria-hidden": "true" }, nameAttr: "data-lucide" }); };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmtDate = (s) => { if (!s) return "—"; const [y, m, d] = s.split("-").map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };
  const initials = (name) => name.replace(/\(.*?\)/g, "").replace(/^(Hon\.|Kgd\.|Ma\.)\s*/, "").split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const num = (n) => Number(n).toLocaleString("en-PH");
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

  /* ---------- Theme (light / dark) ---------- */
  // Each user picks Light, Dark or Match device. Saved per account (by email) on this browser,
  // so people sharing one office computer keep their own choice. Backend: save it to the user profile.
  const themeKey = () => { const u = store.get("bims-user", null); return `bims-theme:${(u && u.email ? u.email : "guest").toLowerCase()}`; };
  const themePref = () => store.get(themeKey(), store.get("bims-theme", "system")) || "system";
  const theme = () => document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const setTheme = (t) => { store.set(themeKey(), t); if (t === "system") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; location.reload(); };
  const THEMES = [["light", "Light", "sun"], ["dark", "Dark", "moon"], ["system", "Match device", "monitor"]];
  const themeBtn = () => { const p = themePref(); const cur = THEMES.find((x) => x[0] === p) || THEMES[2]; return `<div class="rel theme-wrap"><button class="btn ghost icon theme-btn" data-theme-menu aria-haspopup="menu" aria-expanded="false" aria-label="Appearance: ${cur[1]}" title="Appearance: ${cur[1]}">${icon(cur[2])}</button></div>`; };
  document.addEventListener("click", (e) => {
    const pick = e.target.closest("[data-set-theme]"); if (pick) { setTheme(pick.dataset.setTheme); return; }
    const b = e.target.closest("[data-theme-menu]");
    document.querySelectorAll(".theme-pop").forEach((x) => { if (!b || !x.parentElement.contains(b)) { x.remove(); x.parentElement?.querySelector("[data-theme-menu]")?.setAttribute("aria-expanded", "false"); } });
    if (!b) return;
    const host = b.parentElement, open = host.querySelector(".theme-pop");
    if (open) { open.remove(); b.setAttribute("aria-expanded", "false"); return; }
    const p = themePref();
    const pop = document.createElement("div");
    pop.className = "pop theme-pop"; pop.setAttribute("role", "menu");
    pop.innerHTML = `<div class="pop-h"><b>Appearance</b></div><div style="padding:8px;display:flex;flex-direction:column;gap:4px">${THEMES.map(([k, l, i]) => `<button class="pal-item${k === p ? " on" : ""}" role="menuitemradio" aria-checked="${k === p}" data-set-theme="${k}">${icon(i)}<span>${l}</span>${k === p ? `<small>${icon("check")}</small>` : ""}</button>`).join("")}</div><p class="small muted" style="padding:0 16px 14px">Saved for ${esc(store.get("bims-user", null)?.email || "this browser")}.</p>`;
    host.appendChild(pop); b.setAttribute("aria-expanded", "true"); paint();
    pop.querySelector(".pal-item.on")?.focus();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") document.querySelectorAll(".theme-pop").forEach((x) => x.remove()); });

  /* ---------- Custom dropdowns ----------
     Every <select class="input"> is upgraded automatically (also ones added later,
     e.g. in modals). The real <select> stays in the page, hidden, so form values,
     "required" checks and change events keep working exactly as before. */
  function enhanceSelect(sel) {
    if (sel.dataset.cs || sel.multiple) return;
    sel.dataset.cs = "1";
    const wrap = document.createElement("span");
    wrap.className = "cs " + [...sel.classList].filter((c) => c !== "input").join(" ");
    if (sel.getAttribute("style")) { wrap.setAttribute("style", sel.getAttribute("style")); sel.removeAttribute("style"); }
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.tabIndex = -1;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "input cs-btn";
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-expanded", "false");
    const lab = sel.id && document.querySelector(`label[for="${sel.id}"]`);
    btn.setAttribute("aria-label", (lab ? lab.textContent.replace("*", "").trim() : sel.getAttribute("aria-label") || sel.title || "Choose") );
    if (sel.title) btn.title = sel.title;
    wrap.insertBefore(btn, sel);
    if (lab) lab.addEventListener("click", (e) => { e.preventDefault(); btn.focus(); });
    const sync = () => { const o = sel.options[sel.selectedIndex]; const ph = !o || o.value === "" && /^Select|: all$/.test(o.text) && o.text.startsWith("Select"); btn.innerHTML = `<span class="cs-val${ph ? " ph" : ""}">${esc(o ? o.text : "Select…")}</span><span class="cs-chev">${icon("chevron-down")}</span>`; paint(); };
    sync();
    sel.addEventListener("change", sync);
    sel.addEventListener("focus", () => btn.focus());
    btn.addEventListener("click", () => (wrap.classList.contains("open") ? closeMenu() : openMenu(wrap, sel, btn, sync)));
    btn.addEventListener("keydown", (e) => { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); openMenu(wrap, sel, btn, sync); } });
  }
  let openCS = null;
  function closeMenu(refocus) {
    if (!openCS) return;
    const { wrap, btn, menu, bg } = openCS;
    menu.remove(); bg && bg.remove();
    wrap.classList.remove("open"); btn.setAttribute("aria-expanded", "false");
    openCS = null;
    if (refocus) btn.focus();
  }
  function openMenu(wrap, sel, btn, sync) {
    closeMenu();
    const opts = [...sel.options].map((o, i) => ({ i, t: o.text, v: o.value, ph: o.value === "" && o.text.startsWith("Select") }));
    const sheet = innerWidth <= 600;
    const menu = document.createElement("div");
    menu.className = "cs-menu" + (sheet ? " sheet" : "");
    menu.setAttribute("role", "listbox");
    const many = opts.length > 8;
    menu.innerHTML = `<div class="cs-head">${esc(btn.getAttribute("aria-label"))}</div>${many ? `<div class="cs-search"><div class="input-icon">${icon("search")}<input class="input" placeholder="Type to filter…" aria-label="Filter options"></div></div>` : ""}<div class="cs-list"></div>`;
    document.body.appendChild(menu);
    let bg = null;
    if (sheet) { bg = document.createElement("div"); bg.className = "cs-sheet-bg"; bg.onclick = () => closeMenu(true); document.body.insertBefore(bg, menu); }
    const list = menu.querySelector(".cs-list");
    let shown = opts, hi = Math.max(0, opts.findIndex((o) => o.i === sel.selectedIndex));
    const draw = () => {
      list.innerHTML = shown.length ? shown.map((o, k) => `<button type="button" role="option" aria-selected="${o.i === sel.selectedIndex}" class="cs-opt${o.i === sel.selectedIndex ? " sel" : ""}${k === hi ? " hi" : ""}${o.ph ? " ph" : ""}" data-k="${k}"><span class="cs-txt">${esc(o.t)}</span><span class="cs-tick">${icon("check")}</span></button>`).join("") : `<div class="cs-empty">No matches</div>`;
      paint();
      const el = list.querySelector(".hi");
      if (el) { if (el.offsetTop < list.scrollTop) list.scrollTop = el.offsetTop - 6; else if (el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = el.offsetTop + el.offsetHeight - list.clientHeight + 6; }
    };
    if (!sheet) {
      const r = btn.getBoundingClientRect(), w = Math.max(r.width, 220), below = innerHeight - r.bottom - 12, above = r.top - 12;
      const up = below < 200 && above > below;
      menu.style.width = `${Math.min(w, innerWidth - 16)}px`;
      menu.style.left = `${Math.min(Math.max(8, r.left), innerWidth - Math.min(w, innerWidth - 16) - 8)}px`;
      menu.style.maxHeight = `${Math.min(360, (up ? above : below))}px`;
      if (up) { menu.classList.add("up"); menu.style.top = "auto"; menu.style.bottom = `${innerHeight - r.top + 6}px`; } else menu.style.top = `${r.bottom + 6}px`;
    }
    draw();
    wrap.classList.add("open"); btn.setAttribute("aria-expanded", "true");
    const choose = (o) => { if (sel.selectedIndex !== o.i) { sel.selectedIndex = o.i; sel.dispatchEvent(new Event("change", { bubbles: true })); sel.dispatchEvent(new Event("input", { bubbles: true })); sel.closest(".field")?.classList.remove("invalid"); } sync(); closeMenu(true); };
    list.addEventListener("click", (e) => { const b = e.target.closest(".cs-opt"); if (b) choose(shown[+b.dataset.k]); });
    list.addEventListener("mousemove", (e) => { const b = e.target.closest(".cs-opt"); if (b && +b.dataset.k !== hi) { hi = +b.dataset.k; list.querySelectorAll(".cs-opt").forEach((x, k) => x.classList.toggle("hi", k === hi)); } });
    const search = menu.querySelector(".cs-search input");
    const key = (e) => {
      if (e.key === "ArrowDown") { hi = Math.min(hi + 1, shown.length - 1); draw(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { hi = Math.max(hi - 1, 0); draw(); e.preventDefault(); }
      else if (e.key === "Enter" && shown[hi]) { choose(shown[hi]); e.preventDefault(); }
      else if (e.key === "Escape" || e.key === "Tab") { closeMenu(e.key === "Escape"); e.stopPropagation(); }
      else if (!search && e.key.length === 1) { const k = shown.findIndex((o) => o.t.toLowerCase().startsWith(e.key.toLowerCase())); if (k >= 0) { hi = k; draw(); } }
    };
    menu.addEventListener("keydown", key);
    if (search) { search.addEventListener("input", () => { const q = search.value.trim().toLowerCase(); shown = opts.filter((o) => o.t.toLowerCase().includes(q)); hi = 0; draw(); }); if (!sheet) search.focus(); else menu.focus(); }
    else { menu.tabIndex = -1; menu.focus(); }
    openCS = { wrap, btn, menu, bg, at: Date.now() };
  }
  document.addEventListener("pointerdown", (e) => { if (openCS && !openCS.menu.contains(e.target) && !openCS.wrap.contains(e.target) && !(openCS.bg && openCS.bg.contains(e.target))) closeMenu(); }, true);
  addEventListener("resize", () => { if (openCS && !openCS.bg) closeMenu(); });
  document.addEventListener("scroll", (e) => { if (openCS && !openCS.bg && Date.now() - openCS.at > 250 && !openCS.menu.contains(e.target)) closeMenu(); }, true);
  const enhanceAll = (root = document) => root.querySelectorAll && root.querySelectorAll("select.input:not([data-cs])").forEach(enhanceSelect);
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.matches?.("select.input")) enhanceSelect(n); else enhanceAll(n); } }))).observe(document.documentElement, { childList: true, subtree: true });
  enhanceAll();

  /* ---------- Pointer spotlight + gentle 3D tilt on cards ---------- */
  const TILT = ".stat,.qa,.stage,.svc .item";
  if (matchMedia("(hover:hover) and (pointer:fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.addEventListener("pointermove", (e) => {
      const el = e.target.closest?.(TILT); if (!el) return;
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--mx", `${x * 100}%`); el.style.setProperty("--my", `${y * 100}%`);
      el.style.setProperty("--ry", `${(x - 0.5) * 8}deg`); el.style.setProperty("--rx", `${(0.5 - y) * 8}deg`);
    }, { passive: true });
    document.addEventListener("pointerout", (e) => { const el = e.target.closest?.(TILT); if (el && !el.contains(e.relatedTarget)) { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); } });
  }

  /* ---------- Paper-cut waves (original artwork, palette from the reference) ---------- */
  function waves(kind = "hero") {
    const f = `<defs><filter id="ps-${kind}" x="-10%" y="-20%" width="120%" height="140%"><feDropShadow dx="-3" dy="-3" stdDeviation="5" flood-color="#06121f" flood-opacity=".35"/></filter><radialGradient id="orb-${kind}" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".45" stop-color="currentColor"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient></defs>`;
    if (kind === "side") return `<svg viewBox="0 0 300 170" preserveAspectRatio="none" aria-hidden="true">${f}<g filter="url(#ps-side)"><path class="w1" d="M-20 170 C40 110 90 120 150 95 C210 70 250 40 320 30 V170Z" fill="#2f6f91"/><path d="M-20 170 C50 135 110 140 170 120 C230 100 270 90 320 80 V170Z" fill="#7fb0c2"/><path class="w3" d="M-20 170 C60 150 120 158 190 145 C250 134 290 128 320 122 V170Z" fill="#e9a23b"/><path d="M-20 170 C80 160 160 168 240 160 C280 156 300 152 320 150 V170Z" fill="#c4532a"/></g></svg>`;
    if (kind === "ring") return `<svg viewBox="0 0 300 46" preserveAspectRatio="none" aria-hidden="true"><path d="M0 46 V26 C40 10 80 30 120 22 C170 12 210 30 250 18 C275 11 290 14 300 16 V46Z" fill="#7fb0c2" opacity=".55"/><path d="M0 46 V34 C50 24 90 40 140 32 C190 24 230 40 300 28 V46Z" fill="#e9a23b" opacity=".75"/><path d="M0 46 V40 C60 34 120 46 180 40 C230 35 270 42 300 38 V46Z" fill="#c4532a"/></svg>`;
    // hero / auth: layered waves flowing in from the right
    return `<svg viewBox="0 0 1200 260" preserveAspectRatio="${kind === "auth" ? "xMaxYMax slice" : "xMaxYMid slice"}" aria-hidden="true" style="width:100%;height:100%;display:block">${f}
      <g filter="url(#ps-${kind})">
        <path class="w1" d="M520 260 C640 200 700 110 840 96 C980 82 1060 30 1220 -10 V260Z" fill="#2f6f91"/>
        <path d="M640 260 C740 210 820 160 940 152 C1060 144 1130 104 1220 84 V260Z" fill="#7fb0c2"/>
        <path class="w3" d="M760 260 C850 226 920 206 1010 204 C1100 202 1160 176 1220 166 V260Z" fill="#f6efe3"/>
        <path d="M880 260 C950 242 1020 244 1090 240 C1150 236 1190 220 1220 214 V260Z" fill="#e9a23b"/>
        <path d="M960 -10 C1000 40 1070 64 1220 40 V-10Z" fill="#c4532a"/>
        <path d="M1060 -10 C1090 18 1140 24 1220 14 V-10Z" fill="#e9a23b"/>
      </g>
      <circle cx="1120" cy="62" r="13" fill="url(#orb-${kind})" style="color:#2f6f91"/><circle cx="1176" cy="138" r="8" fill="url(#orb-${kind})" style="color:#f6efe3"/><circle cx="1000" cy="228" r="10" fill="url(#orb-${kind})" style="color:#e9a23b"/>
    </svg>`;
  }
  const ring = (pct, label = "") => { const r = 52, c = 2 * Math.PI * r; return `<div class="ring" role="img" aria-label="${pct}% ${esc(label)}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--grey-soft)" stroke-width="11"/><circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--c-navy)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-off="${c * (1 - pct / 100)}" style="transition:stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)"/></svg><div class="val"><b>${pct}%</b><small>${esc(label)}</small></div></div>`; };
  const growRings = (root = document) => requestAnimationFrame(() => $$(".ring circle[data-off]", root).forEach((c) => (c.style.strokeDashoffset = c.dataset.off)));

  /* ---------- Barangay seal (original artwork) ---------- */
  const seal = (cls = "seal") => `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="#e9a23b"/><circle cx="32" cy="32" r="26.5" fill="#1b3553"/><circle cx="32" cy="32" r="26.5" fill="none" stroke="#fff" stroke-opacity=".5" stroke-dasharray="1.2 2.4"/><g fill="#e9a23b">${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 32 30)" d="M32 13.5l2.2 8h-4.4z"/>`).join("")}<circle cx="32" cy="30" r="6.2"/></g><path d="M16 44c5-5 10-6.5 16-6.5S43 39 48 44" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M19 48.5c4-3 8.5-4 13-4s9 1 13 4" fill="none" stroke="#7fb0c2" stroke-width="2" stroke-linecap="round"/></svg>`;

  /* ---------- Roles & permissions (RBAC demo) ---------- */
  const ROLES = {
    super: { label: "Super Admin", perms: ["allbrgy", "dashboard", "residents", "voters", "households", "properties", "businesses", "farmers", "special", "census", "life-events", "documents", "blotter", "reports", "users", "audit", "system", "sensitive", "edit", "approve"] },
    admin: { label: "Barangay Admin", perms: ["dashboard", "residents", "voters", "households", "properties", "businesses", "farmers", "special", "census", "life-events", "documents", "blotter", "reports", "users", "audit", "system", "sensitive", "edit", "approve"] },
    secretary: { label: "Secretary", perms: ["dashboard", "residents", "voters", "households", "properties", "businesses", "farmers", "special", "census", "life-events", "documents", "blotter", "reports", "sensitive", "edit", "approve"] },
    staff: { label: "Staff", perms: ["dashboard", "residents", "voters", "households", "properties", "businesses", "farmers", "census", "life-events", "documents", "edit"] },
    official: { label: "Official", perms: ["dashboard", "reports"] },
  };
  /* ---------- Signed-in user ----------
     login.html stores the email that was used to sign in. If it belongs to a
     personnel account, that account's name, role and barangay are used.
     Otherwise no name is shown — only the role. (Backend: replace with the
     real session from the server.) */
  const ROLE_OF = { "Super Administrator": "super", Administrator: "admin", Secretary: "secretary", Staff: "staff", Official: "official" };
  const session = store.get("bims-user", null);
  const account = session && session.email ? D.users.find((u) => u.email.toLowerCase() === session.email.toLowerCase() && u.status === "Active") : null;
  let role = account ? ROLE_OF[account.role] : store.get("bims-role", "super");
  if (!ROLES[role]) role = "super";
  const can = (p) => ROLES[role].perms.includes(p);
  const me = { name: account ? account.name : "", email: session?.email || "", barangay: account && account.barangay !== "All barangays" ? account.barangay : "" };
  const meName = () => me.name || (me.email ? me.email : ROLES[role].label);

  /* ---------- Barangay scope ----------
     Barangay-level accounts only ever see their own barangay.
     The Super Admin can view "All barangays" or switch into any one. */
  const HOME_BRGY = me.barangay || "Southern Davao";
  let scope = can("allbrgy") ? store.get("bims-brgy", "All") : HOME_BRGY;
  if (scope !== "All" && !D.BARANGAYS.some((b) => b.name === scope)) scope = "All";
  const multi = scope === "All";
  if (!multi) ["residents", "households", "properties", "rentals", "businesses", "farmers", "census", "lifeEvents", "documents", "incidents", "users"].forEach((k) => (D[k] = D[k].filter((x) => x.barangay === scope)));
  const brgyName = multi ? "Panabo City" : `Barangay ${scope}`;
  const brgyCol = () => (multi ? [{ k: "barangay", l: "Barangay", r: (x) => `<span class="badge b-blue plain">${esc(x.barangay.replace(" (Poblacion)", ""))}</span>` }] : []);
  const brgyFilter = () => (multi ? [{ k: "barangay", l: "Barangay", o: D.BARANGAYS.map((b) => b.name) }] : []);
  const setScope = (b) => { store.set("bims-brgy", b); location.reload(); };

  const NAV = [
    { group: "", items: [{ k: "dashboard", t: "Dashboard", i: "layout-dashboard", href: "dashboard.html" }] },
    { group: "Records", items: [
      { k: "residents", t: "Residents", i: "users", href: "residents.html" },
      { k: "households", t: "Households & families", i: "home", href: "households.html" },
      { k: "voters", t: "Voter information", i: "vote", href: "voters.html" },
      { k: "properties", t: "Properties & rentals", i: "building-2", href: "properties.html" },
      { k: "businesses", t: "Businesses", i: "store", href: "businesses.html" },
      { k: "farmers", t: "Farmers & agriculture", i: "sprout", href: "farmers.html" },
      { k: "special", t: "PWD & special groups", i: "accessibility", href: "special-population.html" },
    ] },
    { group: "Services", items: [
      { k: "documents", t: "Document requests", i: "file-text", href: "documents.html", count: () => D.documents.filter((d) => ["Submitted", "Under Review"].includes(d.status)).length },
      { k: "census", t: "Census", i: "clipboard-list", href: "census.html" },
      { k: "life-events", t: "Life events", i: "calendar-heart", href: "life-events.html", count: () => D.lifeEvents.filter((e) => ["Submitted", "Under Review"].includes(e.status)).length },
      { k: "blotter", t: "Incidents & blotter", i: "notebook-pen", href: "blotter.html" },
    ] },
    { group: "Insights", items: [{ k: "reports", t: "Reports & analytics", i: "chart-column", href: "reports.html" }] },
    { group: "Administration", items: [
      { k: "users", t: "Users & roles", i: "user-cog", href: "users.html" },
      { k: "audit", t: "Security & audit log", i: "shield-check", href: "audit.html" },
      { k: "system", t: "System, backup & sync", i: "server-cog", href: "system.html" },
    ] },
  ];

  /* ---------- Status → badge colour ---------- */
  const TONE = {
    green: ["Verified", "Registered", "Active", "Approved", "Issued", "Operating", "Resolved", "Completed", "Current", "Success", "Synced", "Good Condition", "Owner-Occupied", "Valid", "Farmer", "Closed"],
    gold: ["Pending Verification", "Pending", "Under Review", "Submitted", "Unverified", "Needs Minor Repair", "For Mediation", "Ongoing", "Temporarily Closed", "Mediation Scheduled", "Recorded", "Warning", "Shared"],
    red: ["Rejected", "Cancelled", "Deceased", "Unsafe / Needs Inspection", "Poor Condition", "Blocked", "Denied", "Conflict", "Locked", "Permanently Closed", "Error", "Revoked", "Security"],
    orange: ["Needs Correction", "Needs Major Repair", "Referred", "Inactive"],
    blue: ["Transferred", "Rented", "Online", "Former", "Family-Owned", "Walk-in"],
    violet: ["Archived", "Vacant", "Deactivated"],
  };
  const toneOf = (s) => Object.keys(TONE).find((k) => TONE[k].includes(s)) || "grey";
  const badge = (s, plain) => `<span class="badge b-${toneOf(s)}${plain ? " plain" : ""}">${esc(s)}</span>`;
  const locked = (label = "Restricted") => `<span class="lock" title="Your role cannot view this field">${icon("lock")}${esc(label)}</span>`;
  const sens = (v) => (can("sensitive") ? esc(v || "—") : locked());

  /* ---------- Shell ---------- */
  function shell(o) {
    document.title = `${o.title} · BIMS ${multi ? "Panabo City" : scope}`;
    const R = ROLES[role];
    const allowed = can(o.page);
    const navHTML = NAV.map((g) => {
      const items = g.items.filter((it) => can(it.k));
      if (!items.length) return "";
      return `<div class="nav-group">${g.group ? `<p>${g.group}</p>` : ""}${items.map((it) => { const c = it.count ? it.count() : 0; return `<a href="${it.href}" class="${it.k === o.page ? "active" : ""}"${it.k === o.page ? ' aria-current="page"' : ""}>${icon(it.i)}<span>${it.t}</span>${c ? `<span class="count">${c}</span>` : ""}</a>`; }).join("")}</div>`;
    }).join("");
    const offline = store.get("bims-offline", false);
    document.body.innerHTML = `
    <a class="sr-only" href="#content">Skip to content</a>
    <div class="app">
      <aside class="side" id="side" aria-label="Main navigation">
        <a class="brand" href="dashboard.html">${seal()}<span><b>${esc(multi ? "Panabo City BIMS" : brgyName)}</b><small>${multi ? "All barangays · Super Admin" : "Information Management System"}</small></span></a>
        <nav class="nav">${navHTML}</nav>
        <div class="side-waves">${waves("side")}</div>
        <div class="side-foot">
          <div class="side-user"><span class="avatar">${me.name ? initials(me.name) : icon("user-round")}</span><span style="flex:1"><b>${esc(me.name || R.label)}</b><small>${me.name ? R.label : esc(me.email || "Not signed in")}</small></span><a class="btn ghost sm icon" style="color:inherit" href="login.html" title="Sign out" aria-label="Sign out">${icon("log-out")}</a></div>
        </div>
      </aside>
      <div class="scrim" id="scrim"></div>
      <div class="main">
        <header class="top">
          <button class="btn ghost icon menu-btn" id="menuBtn" aria-label="Open navigation">${icon("menu")}</button>
          <button class="search-trigger" id="searchBtn" aria-label="Search">${icon("search")}<span>Search residents, requests, pages…</span><kbd class="kbd">Ctrl K</kbd></button>
          <div class="top-right">
            <button class="net${offline ? " off" : ""}" id="netBtn" title="Connection status — click to simulate offline mode"><span class="dot"></span><b>${offline ? "Offline · 2 queued" : "Online"}</b></button>
            ${can("allbrgy") ? `<label class="sr-only" for="brgySel">Barangay</label><select class="input role-select brgy-select" id="brgySel" title="Choose which barangay to view">${["All", ...D.BARANGAYS.map((b) => b.name)].map((b) => `<option value="${esc(b)}"${b === scope ? " selected" : ""}>${b === "All" ? "All barangays" : esc(b)}</option>`).join("")}</select>` : ""}
            <label class="sr-only" for="roleSel">View as role</label>
            <select class="input role-select" id="roleSel" title="Preview the system as a different role">${Object.entries(ROLES).map(([k, v]) => `<option value="${k}"${k === role ? " selected" : ""}>${v.label}</option>`).join("")}</select>
            ${themeBtn()}
            <div class="rel">
              <button class="btn ghost icon icon-btn" id="bellBtn" aria-label="Notifications" aria-expanded="false">${icon("bell")}<span class="pip"></span></button>
            </div>
          </div>
        </header>
        <main class="content" id="content" tabindex="-1">
          ${o.hero ? `<section class="hero-card"><div class="waves">${waves("hero")}</div><div class="hero-copy">${o.hero}</div></section>` : ""}
          <div class="page-head"${o.hero ? ' style="display:none"' : ""}>
            <div>
              ${o.crumbs ? `<div class="crumbs">${o.crumbs.map(esc).join(` ${icon("chevron-right")} `)}</div>` : ""}
              <h1>${esc(o.title)}</h1>
              ${o.sub ? `<p class="sub">${o.sub}</p>` : ""}
            </div>
            <div class="page-actions" id="pageActions">${allowed ? o.actions || "" : ""}</div>
          </div>
          ${can("allbrgy") && allowed ? `<div class="notice ${multi ? "" : "gold"}" style="align-items:center">${icon(multi ? "globe" : "map-pin")}<span style="flex:1">${multi ? `Viewing <b>all ${D.BARANGAYS.length} barangays</b> as Super Admin. Every record and sensitive field is visible, and each access is logged.` : `Viewing <b>Barangay ${esc(scope)}</b> only.`}</span>${multi ? "" : `<button class="btn sm hide-sm" onclick="BIMS.ui.setScope('All')">Back to all barangays</button>`}<select class="input brgy-inline" aria-label="Barangay" onchange="BIMS.ui.setScope(this.value)">${["All", ...D.BARANGAYS.map((b) => b.name)].map((b) => `<option value="${esc(b)}"${b === scope ? " selected" : ""}>${b === "All" ? "All barangays" : esc(b)}</option>`).join("")}</select></div>` : ""}
          <div id="page" style="display:contents"></div>
        </main>
        <footer class="foot"><span>© 2026 ${multi ? "City Government of Panabo" : esc(brgyName) + ", Panabo City"}, Davao del Norte</span><span>Protected under the Data Privacy Act of 2012 (RA 10173) · All access is logged</span></footer>
      </div>
    </div>
    <div class="toasts" id="toasts" aria-live="polite"></div>`;

    // events
    const close = () => document.body.classList.remove("nav-open");
    $("#menuBtn").onclick = () => document.body.classList.add("nav-open");
    $("#scrim").onclick = close;
    $("#roleSel").onchange = (e) => { store.set("bims-role", e.target.value); location.reload(); };
    $("#brgySel") && ($("#brgySel").onchange = (e) => setScope(e.target.value));
    $("#searchBtn").onclick = openPalette;
    $("#netBtn").onclick = toggleNet;
    $("#bellBtn").onclick = (e) => { e.stopPropagation(); toggleBell(); };
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); }
      if (e.key === "Escape") close();
    });
    window.addEventListener("online", () => toast("Back online", "Queued records will sync now."));
    window.addEventListener("offline", () => toast("You are offline", "Census and registration entries will be saved locally.", "warn"));

    const page = $("#page");
    if (!allowed) {
      page.innerHTML = `<div class="panel"><div class="empty" style="padding:64px 20px">${icon("shield-x")}<b>Your role can't open this page</b><p style="max-width:52ch">${R.label} accounts don't have permission for ${esc(o.title.toLowerCase())}. Each user only sees the functions their responsibilities need. This attempt was recorded in the audit log.</p><a class="btn primary" href="dashboard.html">Go to dashboard</a></div></div>`;
      paint();
      return null;
    }
    return page;
  }

  function toggleNet() {
    const off = !store.get("bims-offline", false);
    store.set("bims-offline", off);
    const b = $("#netBtn");
    b.classList.toggle("off", off);
    b.querySelector("b").textContent = off ? "Offline · 2 queued" : "Online";
    off ? toast("Offline mode", "New census and registration entries are saved to encrypted local storage and queued.", "warn")
        : toast("Back online · 2 records synced", "Synchronization results were logged.");
  }

  function toggleBell() {
    const host = $("#bellBtn").parentElement;
    const ex = host.querySelector(".pop");
    if (ex) { ex.remove(); $("#bellBtn").setAttribute("aria-expanded", "false"); return; }
    const p = document.createElement("div");
    p.className = "pop";
    p.innerHTML = `<div class="pop-h"><b>Notifications</b><button class="btn ghost sm" id="markRead">Mark all read</button></div><div class="list">${D.notifications.map((n) => `<a class="list-item" href="${n.href}" style="text-decoration:none;color:inherit"><span class="ico">${icon(n.icon)}</span><span class="body">${n.text}<br><small class="muted">${n.when}</small></span></a>`).join("")}</div>`;
    host.appendChild(p);
    $("#bellBtn").setAttribute("aria-expanded", "true");
    paint();
    $("#markRead").onclick = () => { $(".pip")?.remove(); p.remove(); };
    setTimeout(() => document.addEventListener("click", function h(e) { if (!p.contains(e.target)) { p.remove(); document.removeEventListener("click", h); } }), 0);
  }

  /* ---------- Toast ---------- */
  function toast(msg, sub = "", type = "ok") {
    let host = $("#toasts");
    if (!host) { host = document.createElement("div"); host.id = "toasts"; host.className = "toasts"; document.body.appendChild(host); }
    const t = document.createElement("div");
    t.className = `toast ${type}`;
    t.innerHTML = `${icon(type === "err" ? "circle-x" : type === "warn" ? "triangle-alert" : "circle-check")}<div><b>${esc(msg)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div>`;
    host.appendChild(t);
    paint();
    setTimeout(() => { t.style.transition = "opacity .3s"; t.style.opacity = "0"; setTimeout(() => t.remove(), 300); }, 3800);
  }

  /* ---------- Modal / drawer ---------- */
  function modal({ title, sub = "", body = "", foot = "", size = "", drawer = false, onOpen }) {
    const last = document.activeElement;
    const o = document.createElement("div");
    o.className = `overlay${drawer ? " drawer" : ""}`;
    o.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="mTitle"><div class="modal-h"><div><h2 id="mTitle">${esc(title)}</h2>${sub ? `<p>${sub}</p>` : ""}</div><button class="btn ghost icon sm" data-close aria-label="Close">${icon("x")}</button></div><div class="modal-b">${body}</div>${foot ? `<div class="modal-f">${foot}</div>` : ""}</div>`;
    document.body.appendChild(o);
    document.body.style.overflow = "hidden";
    const close = () => { o.remove(); if (!$(".overlay")) document.body.style.overflow = ""; last?.focus?.(); document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    o.addEventListener("click", (e) => { if (e.target === o || e.target.closest("[data-close]")) close(); });
    paint();
    const f = o.querySelector(".modal-b input, .modal-b select, .modal-b textarea");
    (f && window.innerWidth > 600 ? f : o.querySelector("[data-close]")).focus();
    const api = { el: o, close, $: (s) => o.querySelector(s), $$: (s) => [...o.querySelectorAll(s)] };
    onOpen && onOpen(api);
    return api;
  }
  function confirmBox({ title, text, ok = "Confirm", danger = false }) {
    return new Promise((res) => {
      const m = modal({ title, size: "sm", body: `<p>${text}</p>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn ${danger ? "danger" : "primary"}" id="cOk">${esc(ok)}</button>` });
      m.$("#cOk").onclick = () => { m.close(); res(true); };
      m.el.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) res(false); });
    });
  }

  /* ---------- Form builder ---------- */
  // field: {n:name,l:label,t:type,o:options,req,hint,span,v:value,sens:true,ph}
  function fields(list) {
    return list.map((f) => {
      if (f.sens && !can("sensitive")) return `<div class="field ${f.span ? "span-" + f.span : ""}"><span class="label">${esc(f.l)}</span>${locked("Restricted to authorized personnel")}</div>`;
      const id = `f_${f.n}`;
      const lab = `<label for="${id}">${esc(f.l)}${f.req ? '<span class="req" aria-hidden="true">*</span>' : f.optional ? '<span class="opt">optional</span>' : ""}</label>`;
      let ctl;
      const v = f.v ?? "";
      if (f.t === "select") ctl = `<select class="input" id="${id}" name="${f.n}"${f.req ? " required" : ""}><option value="">Select…</option>${f.o.map((x) => `<option${x === v ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
      else if (f.t === "textarea") ctl = `<textarea class="input" id="${id}" name="${f.n}" placeholder="${esc(f.ph || "")}"${f.req ? " required" : ""}>${esc(v)}</textarea>`;
      else if (f.t === "chips") return `<div class="field ${f.span ? "span-" + f.span : ""}" role="group" aria-labelledby="${id}_l"><span class="label" id="${id}_l">${esc(f.l)}${f.optional ? '<span class="opt">optional</span>' : ""}</span><div class="chips">${f.o.map((x, i) => `<label class="chip-opt"><input type="radio" name="${f.n}" value="${esc(x)}"${x === v ? " checked" : ""}><span>${esc(x)}</span></label>`).join("")}</div>${f.hint ? `<span class="hint">${f.hint}</span>` : ""}</div>`;
      else if (f.t === "check") return `<label class="check ${f.span ? "span-" + f.span : ""}"><input type="checkbox" name="${f.n}"${v ? " checked" : ""}><span>${esc(f.l)}</span></label>`;
      else ctl = `<input class="input" id="${id}" name="${f.n}" type="${f.t || "text"}" value="${esc(v)}" placeholder="${esc(f.ph || "")}"${f.req ? " required" : ""}${f.t === "tel" ? ' inputmode="numeric" pattern="09[0-9]{9}"' : ""}>`;
      return `<div class="field ${f.span ? "span-" + f.span : ""}">${lab}${ctl}${f.hint ? `<span class="hint">${f.hint}</span>` : ""}<span class="err">${esc(f.err || (f.t === "tel" ? "Enter an 11-digit mobile number starting with 09." : "This field is required."))}</span></div>`;
    }).join("");
  }
  function validate(root) {
    let ok = true, first = null;
    $$("[required], input[pattern]", root).forEach((el) => {
      const bad = (el.required && !el.value.trim()) || (el.value && el.pattern && !new RegExp(`^${el.pattern}$`).test(el.value));
      el.closest(".field")?.classList.toggle("invalid", bad);
      el.setAttribute("aria-invalid", bad ? "true" : "false");
      if (bad) { ok = false; first = first || el; }
    });
    first?.focus();
    return ok;
  }
  const formData = (root) => { const o = {}; $$("input,select,textarea", root).forEach((el) => { if (!el.name) return; if (el.type === "radio") { if (el.checked) o[el.name] = el.value; } else if (el.type === "checkbox") o[el.name] = el.checked; else o[el.name] = el.value; }); return o; };

  /* ---------- Stats & bars ---------- */
  const stat = ({ l, v, i = "users", tone = "", d = "" }) => `<div class="stat ${tone}"><div class="k"><span class="ico">${icon(i)}</span>${esc(l)}</div><div class="v">${typeof v === "number" ? num(v) : esc(v)}</div>${d ? `<div class="d">${d}</div>` : ""}</div>`;
  const bars = (rows, color = "var(--blue)") => { const max = Math.max(...rows.map((r) => r.v), 1); return `<div class="bars">${rows.map((r) => `<div class="bar-row"><span title="${esc(r.l)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.l)}</span><span class="t"><i data-w="${(r.v / max) * 100}" style="background:${r.c || color}"></i></span><span class="n">${num(r.v)}</span></div>`).join("")}</div>`; };
  const growBars = (root = document) => requestAnimationFrame(() => $$(".bar-row .t i[data-w]", root).forEach((i) => (i.style.width = i.dataset.w + "%")));
  const stackbar = (parts) => { const t = parts.reduce((a, p) => a + p.v, 0) || 1; return `<div class="stackbar" role="img" aria-label="${parts.map((p) => `${p.l} ${p.v}`).join(", ")}">${parts.map((p) => `<i style="width:${(p.v / t) * 100}%;background:${p.c}" title="${esc(p.l)}: ${p.v}"></i>`).join("")}</div><div class="legend" style="margin-top:10px">${parts.map((p) => `<span style="--c:${p.c}">${esc(p.l)} <b style="color:var(--ink)">${num(p.v)}</b></span>`).join("")}</div>`; };
  const countBy = (arr, fn) => arr.reduce((m, x) => { const k = typeof fn === "function" ? fn(x) : x[fn]; m[k] = (m[k] || 0) + 1; return m; }, {});
  const person = (name, sub) => `<div class="person"><span class="avatar blue">${initials(name)}</span><span><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span></div>`;
  const shortPurok = (p) => p.split(" ").slice(0, 2).join(" ");

  /* ---------- Chart.js theme ---------- */
  function chart(canvas, cfg) {
    if (!window.Chart) return null;
    const ink = cssColor("--muted"), line = cssColor("--line");
    Chart.defaults.font.family = "Instrument Sans, system-ui, sans-serif";
    Chart.defaults.font.size = 12.5;
    Chart.defaults.color = ink;
    Chart.defaults.borderColor = line;
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    Chart.defaults.plugins.legend.labels.boxWidth = 8;
    Chart.defaults.plugins.tooltip.backgroundColor = "#14263b";
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
    cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false }, cfg.options || {});
    return new Chart(canvas, cfg);
  }
  function cssColor(v) { const e = document.createElement("span"); e.style.color = `var(${v})`; document.body.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c; }
  const C = {}; ["navy", "steel", "teal", "amber", "rust", "green", "orange", "grey", "deep"].forEach((k) => (C[k] = cssColor(`--c-${k}`)));
  const PALETTE = [C.navy, C.steel, C.teal, C.amber, C.rust, C.green, C.orange, C.grey];

  /* ---------- Data table ---------- */
  // cols: [{k, l, r:(row)=>html, sort:true, cls, lead:true, hide:'sm'}]
  function table(mount, o) {
    const st = { q: "", f: {}, tab: o.tabs ? o.tabs.v || "All" : null, sort: o.sort || null, dir: o.dir || 1, page: 1, size: o.pageSize || 10, rows: o.rows };
    const tabsHTML = o.tabs ? `<div class="tabs" role="tablist">${["All", ...o.tabs.o].map((t) => `<button role="tab" data-tab="${esc(t)}">${esc(t)} <span class="c"></span></button>`).join("")}</div>` : "";
    mount.innerHTML = `${tabsHTML}<div class="toolbar">${o.search !== false ? `<div class="input-icon">${icon("search")}<input class="input" type="search" placeholder="${esc(o.ph || "Search…")}" aria-label="Search table" data-q></div>` : ""}${(o.filters || []).map((f) => `<select class="input" data-f="${f.k}" aria-label="${esc(f.l)}"><option value="">${esc(f.l)}: all</option>${f.o.map((x) => `<option>${esc(x)}</option>`).join("")}</select>`).join("")}<span class="spacer"></span>${o.tools || ""}</div><div class="table-wrap"><table class="t stack"><thead><tr>${o.cols.map((c) => `<th${c.sort !== false ? ` data-sort="${c.k}"` : ""} class="${c.cls || ""}" scope="col">${esc(c.l)}${c.sort !== false ? `<span class="arr">↕</span>` : ""}</th>`).join("")}</tr></thead><tbody></tbody></table></div><div class="pager"></div>`;
    const tb = $("tbody", mount), pg = $(".pager", mount);
    const match = (r) => {
      if (st.tab && st.tab !== "All" && r[o.tabs.k] !== st.tab) return false;
      for (const [k, v] of Object.entries(st.f)) if (v && String(r[k]) !== v) return false;
      if (st.q) { const q = st.q.toLowerCase(); return (o.keys || Object.keys(r)).some((k) => String(r[k] ?? "").toLowerCase().includes(q)); }
      return true;
    };
    function render() {
      let rows = st.rows.filter(match);
      if (o.tabs) $$("[data-tab]", mount).forEach((b) => { const t = b.dataset.tab; b.classList.toggle("on", t === st.tab); b.setAttribute("aria-selected", t === st.tab); b.querySelector(".c").textContent = st.rows.filter((r) => t === "All" || r[o.tabs.k] === t).length; });
      if (st.sort) rows = [...rows].sort((a, b) => { const x = a[st.sort], y = b[st.sort]; return (typeof x === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? ""))) * st.dir; });
      const pages = Math.max(1, Math.ceil(rows.length / st.size));
      st.page = Math.min(st.page, pages);
      const slice = rows.slice((st.page - 1) * st.size, st.page * st.size);
      tb.innerHTML = slice.length ? slice.map((r, i) => `<tr${o.onRow ? ` class="click" tabindex="0" data-i="${st.rows.indexOf(r)}"` : ""}>${o.cols.map((c) => `<td data-l="${esc(c.l)}" class="${c.cls || ""}${c.lead ? " lead" : ""}${c.hide ? " hsm" : ""}"><span class="cv">${c.r ? c.r(r) : esc(r[c.k] ?? "—")}</span></td>`).join("")}</tr>`).join("")
        : `<tr><td colspan="${o.cols.length}"><div class="empty">${icon("search-x")}<b>No matching records</b><span>Try a different search or clear the filters.</span></div></td></tr>`;
      const from = rows.length ? (st.page - 1) * st.size + 1 : 0;
      pg.innerHTML = `<span>Showing ${from}–${Math.min(st.page * st.size, rows.length)} of ${num(rows.length)}</span><span class="pg"><button class="btn sm" data-p="-1" ${st.page <= 1 ? "disabled" : ""} aria-label="Previous page">${icon("chevron-left")}</button><span style="align-self:center;padding:0 6px">Page ${st.page} of ${pages}</span><button class="btn sm" data-p="1" ${st.page >= pages ? "disabled" : ""} aria-label="Next page">${icon("chevron-right")}</button></span>`;
      $$("th[data-sort] .arr", mount).forEach((a) => { const k = a.parentElement.dataset.sort; a.textContent = st.sort === k ? (st.dir > 0 ? "↑" : "↓") : "↕"; a.style.opacity = st.sort === k ? 1 : 0.4; });
      paint();
    }
    mount.addEventListener("input", (e) => { if (e.target.matches("[data-q]")) { st.q = e.target.value; st.page = 1; render(); } });
    mount.addEventListener("change", (e) => { if (e.target.matches("[data-f]")) { st.f[e.target.dataset.f] = e.target.value; st.page = 1; render(); } });
    mount.addEventListener("click", (e) => {
      const t = e.target.closest("[data-tab]"); if (t) { st.tab = t.dataset.tab; st.page = 1; render(); return; }
      const s = e.target.closest("th[data-sort]"); if (s) { const k = s.dataset.sort; st.dir = st.sort === k ? -st.dir : 1; st.sort = k; render(); return; }
      const p = e.target.closest("[data-p]"); if (p) { st.page += +p.dataset.p; render(); return; }
      if (e.target.closest("a,button,input,select")) return;
      const tr = e.target.closest("tr[data-i]"); if (tr && o.onRow) o.onRow(st.rows[+tr.dataset.i]);
    });
    mount.addEventListener("keydown", (e) => { const tr = e.target.closest("tr[data-i]"); if (tr && e.key === "Enter" && o.onRow) o.onRow(st.rows[+tr.dataset.i]); });
    render();
    return { render, set(rows) { st.rows = rows; render(); }, state: st };
  }

  /* ---------- Command palette ---------- */
  function openPalette() {
    if ($(".palette")) return;
    const pages = NAV.flatMap((g) => g.items).filter((it) => can(it.k)).map((it) => ({ t: it.t, i: it.i, href: it.href, s: "Page" }));
    const o = document.createElement("div");
    o.className = "overlay";
    o.innerHTML = `<div class="palette" role="dialog" aria-label="Search"><div class="input-icon">${icon("search")}<input class="input" placeholder="Search residents, request IDs, households or pages" aria-label="Search everything"></div><div class="pal-list" role="listbox"></div></div>`;
    document.body.appendChild(o);
    const inp = $("input", o), list = $(".pal-list", o);
    let items = [], sel = 0;
    const draw = () => {
      const q = inp.value.trim().toLowerCase();
      const pg = pages.filter((p) => !q || p.t.toLowerCase().includes(q));
      const res = q && can("residents") ? D.residents.filter((r) => `${r.first} ${r.middle} ${r.last} ${r.id}`.toLowerCase().includes(q)).slice(0, 6).map((r) => ({ t: U.fullName(r), i: "user", href: `residents.html#${r.id}`, s: `${r.id} · ${shortPurok(r.purok)}` })) : [];
      const docs = q && can("documents") ? D.documents.filter((d) => `${d.id} ${d.ref} ${d.name}`.toLowerCase().includes(q)).slice(0, 4).map((d) => ({ t: `${d.type} — ${d.name}`, i: "file-text", href: `documents.html#${d.id}`, s: d.id })) : [];
      const hh = q && can("households") ? D.households.filter((h) => `${h.id} ${h.headName}`.toLowerCase().includes(q)).slice(0, 3).map((h) => ({ t: `${h.headName} household`, i: "home", href: `households.html#${h.id}`, s: h.id })) : [];
      items = [...res, ...docs, ...hh, ...pg];
      sel = Math.min(sel, Math.max(0, items.length - 1));
      const sec = (title, arr, off) => (arr.length ? `<p>${title}</p>` + arr.map((x, i) => `<a class="pal-item${i + off === sel ? " on" : ""}" href="${x.href}" role="option">${icon(x.i)}<span>${esc(x.t)}</span><small>${esc(x.s)}</small></a>`).join("") : "");
      list.innerHTML = items.length ? sec("Residents", res, 0) + sec("Document requests", docs, res.length) + sec("Households", hh, res.length + docs.length) + sec("Pages", pg, res.length + docs.length + hh.length) : `<div class="empty">${icon("search-x")}<b>Nothing found</b><span>Search by name, resident ID (RES-SD-…) or request ID (REQ-…).</span></div>`;
      paint();
    };
    const close = () => { o.remove(); document.removeEventListener("keydown", key); };
    const key = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowDown") { sel = Math.min(sel + 1, items.length - 1); draw(); e.preventDefault(); }
      if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); }
      if (e.key === "Enter" && items[sel]) { location.href = items[sel].href; if (items[sel].href.includes("#")) setTimeout(() => location.reload(), 30); }
    };
    document.addEventListener("keydown", key);
    o.addEventListener("click", (e) => { if (e.target === o) close(); });
    inp.addEventListener("input", () => { sel = 0; draw(); });
    draw();
    inp.focus();
  }

  /* ---------- QR (uses qrcode-generator when loaded) ---------- */
  function qr(text, cell = 3) {
    if (window.qrcode) { const q = qrcode(0, "M"); q.addData(text); q.make(); return q.createSvgTag({ cellSize: cell, margin: 0, scalable: true }); }
    return `<svg viewBox="0 0 10 10"><rect width="10" height="10" fill="#eee"/></svg>`;
  }

  /* ---------- Certificate renderer (shared by documents & portal) ---------- */
  function certificate(d, r) {
    const BR = D.BARANGAYS.find((b) => b.name === (r?.barangay || d.barangay)) || D.BARANGAYS[0];
    const B0 = { ...D.BARANGAY, name: BR.name, captain: BR.captain };
    const title = d.type.toUpperCase();
    const name = r ? U.fullName(r).toUpperCase() : d.name.toUpperCase();
    const addr = r ? `${r.house} ${r.street}, ${r.purok}` : d.purok;
    const body = {
      "Barangay Clearance": `This is to certify that <b>${esc(name)}</b>, of legal age, a bona fide resident of ${esc(addr)}, Barangay ${B0.name}, ${B0.city}, has no derogatory record on file in this barangay as of this date.`,
      "Certificate of Residency": `This is to certify that <b>${esc(name)}</b> is a resident of ${esc(addr)}, Barangay ${B0.name}, ${B0.city}, ${B0.province}, and has been residing in this barangay since ${fmtDate(r?.since)}.`,
      "Certificate of Indigency": `This is to certify that <b>${esc(name)}</b>, a resident of ${esc(addr)}, Barangay ${B0.name}, belongs to an indigent family in this barangay as per records on file.`,
      "Barangay Business Clearance": `This is to certify that the business owned and operated by <b>${esc(name)}</b>, located at ${esc(addr)}, Barangay ${B0.name}, has complied with barangay requirements and is granted clearance to operate.`,
    }[d.type] || `This is to certify that <b>${esc(name)}</b>, a resident of ${esc(addr)}, Barangay ${B0.name}, ${B0.city}, is known to be of good moral character in this community.`;
    const verifyUrl = `https://bims.southerndavao.gov.ph/verify?ref=${d.qr || "preview"}`;
    return `<div class="doc-paper"><div class="wm">${seal("")}</div>
      <div class="doc-head">${seal("seal")}<div>Republic of the Philippines<br>Province of ${B0.province}<br>${B0.city}<br><b>BARANGAY ${B0.name.toUpperCase()}</b><br><i>Office of the Punong Barangay</i></div></div>
      <div class="doc-title">${esc(title)}</div>
      <div class="doc-body"><p style="margin-bottom:14px">TO WHOM IT MAY CONCERN:</p><p style="text-indent:2.5em;margin-bottom:14px">${body}</p><p style="text-indent:2.5em">This certification is issued upon the request of the above-named person for <b>${esc(d.purpose.toLowerCase())}</b> purposes, given this ${fmtDate(d.issued || U.iso(U.today))} at Barangay ${B0.name}, ${B0.city}.</p></div>
      <div class="doc-foot"><div class="doc-qr"><div class="qr">${qr(verifyUrl)}</div><div>Ref. No. <b>${esc(d.ref || "Assigned on issuance")}</b><br>Scan to verify authenticity<br>Valid for 6 months</div></div><div class="doc-sign"><div style="height:34px"></div><div class="line">${esc(B0.captain.toUpperCase())}</div>Punong Barangay</div></div>
      ${d.status === "Cancelled" ? `<div style="position:absolute;top:42%;left:50%;transform:translate(-50%,-50%) rotate(-12deg)"><span class="stamp red" style="font-size:28px">CANCELLED</span></div>` : ""}
    </div>`;
  }


  /* ---------- Public header / footer (landing, verify, register, portal) ---------- */
  const pubTop = (extra = "") => `<header class="pub-top"><a class="brand" href="index.html">${seal()}<span><b>Barangay Southern Davao</b><small>Panabo City · Davao del Norte</small></span></a><nav class="pub-nav" aria-label="Site">${themeBtn()}${extra || `<a class="link" href="index.html#services">Services</a><a class="link" href="verify.html">Verify a document</a><a class="link" href="index.html#office">Contact</a><a class="btn" href="login.html">Sign in</a><a class="btn primary" href="register.html">Register</a>`}</nav></header>`;
  const pubFoot = () => `<footer class="pub-foot"><div class="wrap" style="display:flex;flex-wrap:wrap;gap:24px 48px;justify-content:space-between"><div style="display:flex;gap:14px;align-items:center;max-width:420px">${seal("seal")}<p><b style="color:#fff">Barangay Southern Davao</b><br>Barangay Hall, National Highway, Panabo City, Davao del Norte 8105</p></div><div><b style="color:#fff">Office hours</b><br>Monday–Friday, 8:00 AM – 5:00 PM<br>Saturday, 8:00 AM – 12:00 NN</div><div><b style="color:#fff">Online services</b><br><a href="register.html">Resident registration</a><br><a href="verify.html">Document verification</a><br><a href="login.html">Staff sign-in</a></div></div><p class="wrap" style="margin-top:24px;padding-top:16px;border-top:1px solid rgba(255,255,255,.15);color:var(--side-muted);font-size:13px">Personal information is processed under the Data Privacy Act of 2012 (RA 10173). © 2026 Barangay Southern Davao.</p></footer>`;

  B.ui = { esc, icon, paint, $, $$, fmtDate, initials, num, store, seal, shell, toast, modal, confirmBox, fields, validate, formData, stat, bars, growBars, stackbar, countBy, person, shortPurok, chart, cssColor, PALETTE, table, badge, toneOf, locked, sens, can, qr, certificate, openPalette, theme, themeBtn, themePref, setTheme, waves, ring, growRings, C, me, meName, multi, scope, brgyName, brgyCol, brgyFilter, setScope, pubTop, pubFoot, ROLES, get role() { return role; } };
})();
