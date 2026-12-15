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
  /* ---------- BIMS icon set ----------
     Original duotone icons drawn for barangay work. "s" = soft fill (tint of the
     icon colour), "a" = amber accent. Any name not listed falls back to Lucide,
     which gets a matching two-tone style in CSS. */
  const BI = {
    "layout-dashboard": `<rect class="s" x="3" y="3" width="8" height="9" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect class="a" x="13" y="11" width="8" height="10" rx="2"/><rect x="3" y="15" width="8" height="6" rx="2"/>`,
    users: `<circle cx="16.5" cy="8" r="3"/><path d="M14.2 14.1c.7-.2 1.5-.3 2.3-.3 2.8 0 5 1.8 5 4.7V20"/><circle class="s" cx="9" cy="8.5" r="3.5"/><path class="s" d="M2.5 20v-1.2C2.5 15.6 5.4 13.5 9 13.5s6.5 2.1 6.5 5.3V20z"/><circle class="a" cx="9" cy="17.4" r="1.2" stroke="none"/>`,
    home: `<path class="s" d="M5 11h14v6.5H5z"/><path class="a" d="M2.5 11 12 4l9.5 7z"/><path d="M8.2 8.6 7.4 11M12 6v5M15.8 8.6l.8 2.4" stroke-width="1.2"/><path d="M10.5 17.5V14h3v3.5M6.5 17.5V21M17.5 17.5V21M12 17.5V21"/>`,
    vote: `<path class="a" d="M8.5 3h7v7.5h-7z"/><path d="M10.3 6.8l1.2 1.2 2.3-2.4" stroke-width="1.5"/><path class="s" d="M3.5 11.5h17v8a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M3.5 11.5 5.5 9h13l2 2.5M8 11.5h8M7 16.5h10"/>`,
    "building-2": `<rect class="s" x="3.5" y="4" width="11" height="17" rx="1.5"/><path d="M6.8 7.5h1.4M10 7.5h1.4M6.8 11h1.4M10 11h1.4M6.8 14.5h1.4M2 21h20"/><circle class="a" cx="17.5" cy="13.5" r="2.6"/><path d="M17.5 16.1V21M17.5 18.6h2"/>`,
    store: `<path class="a" d="M3 9.5 4.5 4h15L21 9.5z"/><path d="M8 4l-1 5.5M12 4v5.5M16 4l1 5.5" stroke-width="1.3"/><path class="s" d="M3 9.5c0 1.2.9 2 2.25 2S7.5 10.7 7.5 9.5c0 1.2.9 2 2.25 2S12 10.7 12 9.5c0 1.2.9 2 2.25 2s2.25-.8 2.25-2c0 1.2.9 2 2.25 2S21 10.7 21 9.5"/><path d="M4.5 11.5V20h15v-8.5M3 20h18"/><rect class="s" x="7" y="14" width="10" height="3.5" rx=".8"/>`,
    sprout: `<path d="M3 20.5h18M12 20.5V9"/><path class="s" d="M12 14.5c-4.5 0-7-2.5-7.5-6 3.8 0 6.6 1.6 7.5 6z"/><path class="s" d="M12 12c3.8-.2 6.6-2.4 7.2-6-3.8.2-6.5 2.2-7.2 6z"/><circle class="a" cx="12" cy="6" r="1.7" stroke="none"/><circle class="a" cx="9.5" cy="4" r="1.15" stroke="none"/><circle class="a" cx="14.5" cy="4" r="1.15" stroke="none"/>`,
    accessibility: `<circle class="s" cx="9.5" cy="16" r="4.6"/><circle cx="9.5" cy="16" r="1.2" fill="currentColor" stroke="none"/><circle class="a" cx="10" cy="4" r="2" stroke="none"/><path d="M10 7v5.5h5.5l2 5h2M10 9.5h4.5"/>`,
    "file-text": `<path class="s" d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 9h6M8 12.5h8M8 16h3"/><path d="M13.8 18.6 13.2 21.5l1.8-1 1.8 1-.6-2.9"/><circle class="a" cx="15" cy="16.5" r="2.6"/>`,
    "clipboard-list": `<rect class="s" x="4.5" y="4.5" width="15" height="17" rx="2"/><rect class="a" x="8.5" y="2.5" width="7" height="4" rx="1.2"/><path d="M8.5 13.5 12 10.5l3.5 3M9.6 12.6V17h4.8v-4.4"/>`,
    "calendar-heart": `<rect class="s" x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path class="a" d="M12 18.4s-3.3-1.9-3.3-4.1c0-1 .8-1.8 1.8-1.8.7 0 1.2.4 1.5.9.3-.5.8-.9 1.5-.9 1 0 1.8.8 1.8 1.8 0 2.2-3.3 4.1-3.3 4.1z" stroke-width="1.2"/>`,
    "notebook-pen": `<path class="s" d="M5.5 3h11a1.5 1.5 0 0 1 1.5 1.5v15a1.5 1.5 0 0 1-1.5 1.5h-11z"/><path d="M3.5 7h3M3.5 12h3M3.5 17h3M12 7.5v9M9.6 16.5h4.8M9 9.2h6"/><path class="a" d="M7.7 12.6 9 9.4l1.3 3.2a1.3 1.3 0 0 1-2.6 0zM13.7 12.6 15 9.4l1.3 3.2a1.3 1.3 0 0 1-2.6 0z" stroke-width="1.1"/>`,
    "chart-column": `<path d="M3.5 20.5h17"/><rect class="s" x="5" y="12" width="3.4" height="8.5" rx="1"/><rect class="s" x="10.3" y="8" width="3.4" height="12.5" rx="1"/><rect class="a" x="15.6" y="4.5" width="3.4" height="16" rx="1"/>`,
    "user-cog": `<circle class="s" cx="9" cy="8" r="3.5"/><path class="s" d="M2.5 20v-1c0-3 2.9-5 6.5-5 1.1 0 2.2.2 3.1.6"/><path d="M17.5 12.8v1.4M17.5 19.8v1.4M21.7 17h-1.4M14.7 17h-1.4M20.5 14l-1 1M15.5 19l-1 1M20.5 20l-1-1M15.5 15l-1-1"/><circle class="a" cx="17.5" cy="17" r="2.1"/>`,
    "shield-check": `<path class="s" d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6z"/><path class="ak" d="M8.8 12.1l2.2 2.2 4.4-4.6" stroke-width="2.2"/>`,
    "server-cog": `<rect class="s" x="3.5" y="3.5" width="17" height="7" rx="2"/><rect class="s" x="3.5" y="13.5" width="17" height="7" rx="2"/><path d="M11 7h6M11 17h6"/><circle class="a" cx="7.5" cy="7" r="1.3" stroke="none"/><circle class="a" cx="7.5" cy="17" r="1.3" stroke="none"/>`,
    bell: `<path class="s" d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M12 3v2"/><path class="a" d="M9.8 20.2a2.2 2.2 0 0 0 4.4 0z" stroke-width="1.3"/>`,
    "badge-check": `<path class="s" d="M12 2.8l2.3 1.7 2.8-.2.9 2.7 2.4 1.5-.9 2.7.9 2.7-2.4 1.5-.9 2.7-2.8-.2L12 21.2l-2.3-1.7-2.8.2-.9-2.7-2.4-1.5.9-2.7-.9-2.7L6 8.5l.9-2.7 2.8.2z"/><path class="ak" d="M8.8 12.2l2.2 2.2 4.2-4.4" stroke-width="2.1"/>`,
    "file-clock": `<path class="s" d="M5 3h9l4 4v14H5z"/><path d="M14 3v4h4M8 9h5M8 12.5h3"/><circle class="a" cx="16.5" cy="16.5" r="4.3"/><path d="M16.5 14.6v2.1l1.4 1" stroke="#2b1d07" stroke-width="1.5"/>`,
    hourglass: `<path class="s" d="M6.5 3h11c0 4-2.5 6-5.5 9-3-3-5.5-5-5.5-9z"/><path d="M6.5 21h11c0-4-2.5-6-5.5-9-3 3-5.5 5-5.5 9zM5 3h14M5 21h14"/><path class="a" d="M9 21c.5-2 1.6-3 3-4 1.4 1 2.5 2 3 4z" stroke="none"/>`,
    house: `<path class="s" d="M5 10.5V20h14v-9.5"/><path class="a" d="M3 11.5 12 4l9 7.5z"/><path d="M10 20v-5h4v5"/>`,
    "key-round": `<circle class="a" cx="8" cy="15" r="4.5"/><path d="M11.3 11.7 20 3M16.5 6.5l2 2M14 9l1.8 1.8"/><circle cx="7" cy="16" r="1.2" fill="#2b1d07" stroke="none"/>`,
    "scan-qr-code": `<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><rect class="s" x="7" y="7" width="4" height="4" rx=".6"/><rect class="s" x="13" y="13" width="4" height="4" rx=".6"/><rect class="a" x="13" y="7" width="4" height="4" rx=".6"/><rect class="a" x="7" y="13" width="4" height="4" rx=".6"/>`,
    "map-pin": `<path class="s" d="M12 21.5s-7-6.1-7-11.5a7 7 0 0 1 14 0c0 5.4-7 11.5-7 11.5z"/><circle class="a" cx="12" cy="10" r="2.6"/>`,
    globe: `<circle class="s" cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/><circle class="a" cx="17.5" cy="6.5" r="2" stroke="none"/>`,
    "heart-handshake": `<path class="s" d="M12 20.5S3 15 3 8.8A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 9 2.2C21 15 12 20.5 12 20.5z"/><path class="ak" d="M7.5 11.5h3l1.5-1.6 1.8 2.6 1.4-1h1.3" stroke-width="1.8"/>`,
    baby: `<circle class="s" cx="8" cy="5.5" r="2.6"/><path class="s" d="M4.5 21v-6.5a3.5 3.5 0 0 1 7 0V21z"/><path d="M11.3 14.8l2.6 1.3"/><circle class="a" cx="16.5" cy="10.2" r="2.1"/><path class="a" d="M14 21v-3.8a2.5 2.5 0 0 1 5 0V21z"/>`,
    "user-plus": `<circle class="s" cx="9" cy="8" r="3.5"/><path class="s" d="M2.5 20v-1c0-3 2.9-5 6.5-5s6.5 2 6.5 5v1z"/><circle class="a" cx="18" cy="9" r="3.6"/><path d="M18 7.3v3.4M16.3 9h3.4" stroke="#2b1d07" stroke-width="1.6"/>`,
    "file-plus": `<path class="s" d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4"/><circle class="a" cx="12" cy="14" r="3.8"/><path d="M12 12.2v3.6M10.2 14h3.6" stroke="#2b1d07" stroke-width="1.6"/>`,
    stamp: `<path class="s" d="M9.5 3.5h5l-1 7h-3z"/><path class="a" d="M4 13.5h16v3.5H4z"/><path d="M6 20.5h12M10.5 10.5l-.5 3M13.5 10.5l.5 3"/>`,
    megaphone: `<path class="s" d="M3.5 10v4h3l9 5V5l-9 5z"/><path d="M6.5 14l1.5 6h2.5l-1.3-5.2"/><path class="ak" d="M18.5 9.5a3.5 3.5 0 0 1 0 5M20.5 7.5a6.5 6.5 0 0 1 0 9" stroke-width="1.8"/>`,
    "shield-alert": `<path class="s" d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6z"/><path d="M12 8v4.5" stroke-width="2.2"/><circle class="a" cx="12" cy="16" r="1.5" stroke="none"/>`,
    scale: `<path d="M12 3.5v16M8 20.5h8M5 6.5h14"/><path class="s" d="M2.8 13.5 5 7.5l2.2 6a2.2 2.2 0 0 1-4.4 0z"/><path class="a" d="M16.8 13.5 19 7.5l2.2 6a2.2 2.2 0 0 1-4.4 0z"/><circle class="a" cx="12" cy="4" r="1.4" stroke="none"/>`,
  };
  const icon = (n, cls = "") => (BI[n] ? `<svg class="bi bi-${n}${cls ? " " + cls : ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${BI[n]}</svg>` : `<i data-lucide="${n}"${cls ? ` class="${cls}"` : ""}></i>`);
  const paint = (root) => { if (window.lucide) lucide.createIcons({ attrs: { "aria-hidden": "true" }, nameAttr: "data-lucide" }); };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmtDate = (s) => { if (!s) return "—"; const [y, m, d] = s.split("-").map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };
  const initials = (name) => { const w = String(name || "").replace(/\(.*?\)/g, "").replace(/^(Hon\.|Kgd\.|Ma\.)\s*/, "").split(/\s+/).filter((x) => x && !/^([A-Z]\.|Jr\.?|Sr\.?|II|III|IV)$/.test(x)); return ((w[0] || "?")[0] + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase(); };
  const num = (n) => Number(n).toLocaleString("en-PH");
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

  /* ---------- Theme (light / dark) ---------- */
  // Each user picks Light, Dark or Match device. Saved per account (by email) on this browser,
  // so people sharing one office computer keep their own choice. Backend: save it to the user profile.
  const themeKey = () => { const u = store.get("bims-user", null); return `bims-theme:${(u && u.email ? u.email : "guest").toLowerCase()}`; };
  const themePref = () => store.get(themeKey(), store.get("bims-theme", "system")) || "system";
  const theme = () => document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  // Save for this account AND as this device's last choice, so a choice made before signing in
  // (or by a new account) carries over instead of falling back to the device setting.
  const setTheme = (t) => { store.set(themeKey(), t); store.set("bims-theme", t); if (t === "system") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; location.reload(); };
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
    sel.addEventListener("cs-sync", sync); // value set from code (no change event)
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
    const opts = [...sel.options].map((o, i) => ({ i, t: o.text, v: o.value, ph: o.value === "" && o.text.startsWith("Select"), g: o.parentElement.tagName === "OPTGROUP" ? o.parentElement.label : "" }));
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
      list.innerHTML = shown.length ? shown.map((o, k) => `${o.g && (k === 0 || shown[k - 1].g !== o.g) ? `<div class="cs-group" role="presentation">${esc(o.g)}</div>` : ""}<button type="button" role="option" aria-selected="${o.i === sel.selectedIndex}" class="cs-opt${o.i === sel.selectedIndex ? " sel" : ""}${k === hi ? " hi" : ""}${o.ph ? " ph" : ""}" data-k="${k}"><span class="cs-txt">${esc(o.t)}</span><span class="cs-tick">${icon("check")}</span></button>`).join("") : `<div class="cs-empty">No matches</div>`;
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
  const TILT = ".stat,.qa,.stage,.svc .item,.qk";
  if (matchMedia("(hover:hover) and (pointer:fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.addEventListener("pointermove", (e) => {
      if (document.documentElement.dataset.motion === "reduce") return;
      const el = e.target.closest?.(TILT); if (!el) return;
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--mx", `${x * 100}%`); el.style.setProperty("--my", `${y * 100}%`);
      el.style.setProperty("--ry", `${(x - 0.5) * 8}deg`); el.style.setProperty("--rx", `${(0.5 - y) * 8}deg`);
    }, { passive: true });
    document.addEventListener("pointerout", (e) => { const el = e.target.closest?.(TILT); if (el && !el.contains(e.relatedTarget)) { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); } });
  }

  /* ---------- Paper-cut waves (original artwork, palette from the reference) ---------- */
  function waves(kind = "hero") {
    const f = `<defs><filter id="ps-${kind}" x="-10%" y="-20%" width="120%" height="140%"><feDropShadow dx="-3" dy="-3" stdDeviation="5" flood-color="#04140b" flood-opacity=".35"/></filter><radialGradient id="orb-${kind}" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".45" stop-color="currentColor"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient></defs>`;
    if (kind === "side") return `<svg viewBox="0 0 300 170" preserveAspectRatio="none" aria-hidden="true">${f}<g filter="url(#ps-side)"><path class="w1" d="M-20 170 C40 110 90 120 150 95 C210 70 250 40 320 30 V170Z" fill="#23864a"/><path d="M-20 170 C50 135 110 140 170 120 C230 100 270 90 320 80 V170Z" fill="#9fd3a9"/><path class="w3" d="M-20 170 C60 150 120 158 190 145 C250 134 290 128 320 122 V170Z" fill="#e9a23b"/><path d="M-20 170 C80 160 160 168 240 160 C280 156 300 152 320 150 V170Z" fill="#c4532a"/></g></svg>`;
    if (kind === "ring") return `<svg viewBox="0 0 300 46" preserveAspectRatio="none" aria-hidden="true"><path d="M0 46 V26 C40 10 80 30 120 22 C170 12 210 30 250 18 C275 11 290 14 300 16 V46Z" fill="#9fd3a9" opacity=".55"/><path d="M0 46 V34 C50 24 90 40 140 32 C190 24 230 40 300 28 V46Z" fill="#e9a23b" opacity=".75"/><path d="M0 46 V40 C60 34 120 46 180 40 C230 35 270 42 300 38 V46Z" fill="#c4532a"/></svg>`;
    // hero / auth: layered waves flowing in from the right
    return `<svg viewBox="0 0 1200 260" preserveAspectRatio="${kind === "auth" ? "xMaxYMax slice" : "xMaxYMid slice"}" aria-hidden="true" style="width:100%;height:100%;display:block">${f}
      <g filter="url(#ps-${kind})">
        <path class="w1" d="M520 260 C640 200 700 110 840 96 C980 82 1060 30 1220 -10 V260Z" fill="#23864a"/>
        <path d="M640 260 C740 210 820 160 940 152 C1060 144 1130 104 1220 84 V260Z" fill="#9fd3a9"/>
        <path class="w3" d="M760 260 C850 226 920 206 1010 204 C1100 202 1160 176 1220 166 V260Z" fill="#f6efe3"/>
        <path d="M880 260 C950 242 1020 244 1090 240 C1150 236 1190 220 1220 214 V260Z" fill="#e9a23b"/>
        <path d="M960 -10 C1000 40 1070 64 1220 40 V-10Z" fill="#c4532a"/>
        <path d="M1060 -10 C1090 18 1140 24 1220 14 V-10Z" fill="#e9a23b"/>
      </g>
      <circle cx="1120" cy="62" r="13" fill="url(#orb-${kind})" style="color:#23864a"/><circle cx="1176" cy="138" r="8" fill="url(#orb-${kind})" style="color:#f6efe3"/><circle cx="1000" cy="228" r="10" fill="url(#orb-${kind})" style="color:#e9a23b"/>
    </svg>`;
  }
  const ring = (pct, label = "") => { const r = 52, c = 2 * Math.PI * r; return `<div class="ring" role="img" aria-label="${pct}% ${esc(label)}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--grey-soft)" stroke-width="11"/><circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--c-navy)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-off="${c * (1 - pct / 100)}" style="transition:stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)"/></svg><div class="val"><b>${pct}%</b><small>${esc(label)}</small></div></div>`; };
  const growRings = (root = document) => requestAnimationFrame(() => $$(".ring circle[data-off]", root).forEach((c) => (c.style.strokeDashoffset = c.dataset.off)));

  /* ---------- Barangay seal (original artwork) ---------- */
  // Official seal of Barangay Southern Davao (image files in assets/img).
  const seal = (cls = "seal") => `<img class="${cls}" src="assets/img/seal-256.png" srcset="assets/img/seal-128.png 128w, assets/img/seal-256.png 256w, assets/img/seal-512.png 512w" sizes="64px" alt="" aria-hidden="true" draggable="false">`;

  /* ---------- Roles & permissions (RBAC demo) ---------- */
  const ROLES = {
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
  const ROLE_OF = { Administrator: "admin", Secretary: "secretary", Staff: "staff", Official: "official" };
  const session = store.get("bims-user", null);
  const account = session && session.email ? D.users.find((u) => u.email.toLowerCase() === session.email.toLowerCase() && u.status === "Active") : null;
  // The role is the one chosen at sign-in (any email works for now); there is no role switcher inside the system.
  let role = session && session.role ? session.role : account ? ROLE_OF[account.role] : "staff";
  if (!ROLES[role]) role = "staff";
  const can = (p) => ROLES[role].perms.includes(p);
  const nameFromEmail = (e) => (e || "").split("@")[0].split(/[._\-\s]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(" ");
  const me = { name: account ? account.name : nameFromEmail(session?.email), email: session?.email || "", barangay: account && account.barangay !== "All barangays" ? account.barangay : "" };
  // Each user can edit their own profile in Settings (saved on this device; backend: save to the user record).
  const profKey = () => `bims-profile:${(me.email || "guest").toLowerCase()}`;
  const prof = store.get(profKey(), {}) || {};
  if (prof.name) me.name = prof.name;
  Object.assign(me, { photo: prof.photo || "", position: prof.position || "", phone: prof.phone || "", nickname: prof.nickname || "" });
  // Redraw every avatar of the signed-in user on the page (top bar, sidebar, greeting…).
  const refreshMe = () => document.querySelectorAll("[data-me-av]").forEach((a) => { a.innerHTML = me.photo ? `<img src="${me.photo}" alt="">` : initials(me.name); });
  const saveProf = (patch) => { const p = { ...(store.get(profKey(), {}) || {}), ...patch }; try { localStorage.setItem(profKey(), JSON.stringify(p)); return true; } catch { return false; } };
  const meAvatar = (cls = "") => `<span class="avatar ${cls}" data-me-av>${me.photo ? `<img src="${me.photo}" alt="">` : initials(me.name)}</span>`;
  const meName = () => me.name || (me.email ? me.email : ROLES[role].label);

  /* ---------- Barangay scope ----------
     The system serves Barangay Southern Davao only, so every account works
     within that one barangay. */
  const HOME_BRGY = me.barangay || "Southern Davao";
  let scope = HOME_BRGY;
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
    green: ["Verified", "Registered", "Active", "Approved", "Issued", "Released", "Ready for Pickup", "Paid", "Exempt", "Operating", "Resolved", "Completed", "Current", "Success", "Synced", "Good Condition", "Owner-Occupied", "Valid", "Farmer", "Closed"],
    gold: ["Pending Verification", "Pending", "Under Review", "Submitted", "Unpaid", "Simulated", "Unverified", "Needs Minor Repair", "For Mediation", "Ongoing", "Temporarily Closed", "Mediation Scheduled", "Recorded", "Warning", "Shared"],
    red: ["Rejected", "Cancelled", "Deceased", "Unsafe / Needs Inspection", "Poor Condition", "Blocked", "Denied", "Conflict", "Locked", "Permanently Closed", "Error", "Revoked", "Security"],
    orange: ["Needs Correction", "Needs Major Repair", "Referred", "Inactive"],
    blue: ["Transferred", "Rented", "Online", "Preparing Document", "Former", "Family-Owned", "Walk-in"],
    violet: ["Archived", "Vacant", "Deactivated"],
  };
  const toneOf = (s) => Object.keys(TONE).find((k) => TONE[k].includes(s)) || "grey";
  const badge = (s, plain) => `<span class="badge b-${toneOf(s)}${plain ? " plain" : ""}">${esc(s)}</span>`;
  const locked = (label = "Restricted") => `<span class="lock" title="Your role cannot view this field">${icon("lock")}${esc(label)}</span>`;
  const sens = (v) => (can("sensitive") ? esc(v || "—") : locked());

  /* ---------- Shell ---------- */
  function shell(o) {
    if (!session || !session.email) { location.replace("login.html"); return null; } // staff pages need someone signed in
    document.title = o.page === "dashboard" ? `Barangay Information Management System` : `${o.tabTitle || o.title} · Barangay Information Management System`; // the browser tab always names the system (never the greeting)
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
        <a class="brand" href="dashboard.html">${seal()}<span><b>${esc(brgyName)}</b><small>BIMS · Panabo City</small></span></a>
        <nav class="nav">${navHTML}</nav>
        <div class="side-waves">${waves("side")}</div>
        <div class="side-foot">
          <div class="side-user">${meAvatar()}<span style="flex:1"><b>${esc(me.name)}</b><small>${R.label}</small></span><a class="btn ghost sm icon" style="color:inherit" href="login.html" title="Sign out" aria-label="Sign out">${icon("log-out")}</a></div>
        </div>
      </aside>
      <div class="scrim" id="scrim"></div>
      <div class="main">
        <header class="top">
          <button class="btn ghost icon menu-btn" id="menuBtn" aria-label="Open navigation">${icon("menu")}</button>
          <button class="search-trigger" id="searchBtn" aria-label="Search">${icon("search")}<span>Search residents, requests, pages…</span><kbd class="kbd">Ctrl K</kbd></button>
          <div class="top-right">
            <div class="who" title="Signed in as ${esc(me.name)} (${esc(R.label)})">${meAvatar()}<span class="who-txt"><b>${esc(me.name)}</b><small>${esc(R.label)}</small></span></div>
            <button class="btn ghost icon icon-btn set-btn${offline ? " is-off" : ""}" id="setBtn" aria-label="Settings" title="Settings">${icon("settings")}<span class="pip net-pip"></span></button>
            <div class="rel">
              <button class="btn ghost icon icon-btn" id="bellBtn" aria-label="Notifications" aria-expanded="false">${icon("bell")}<span class="pip"></span></button>
            </div>
          </div>
        </header>
        <main class="content" id="content" tabindex="-1">
          ${o.hero ? `<section class="hero-card"><div class="waves">${waves("hero")}</div><div class="hero-copy">${o.hero}</div></section>` : ""}
          <div class="page-head"${o.hero ? ' style="display:none"' : ""}>
            <div>
              ${o.page !== "dashboard" ? `<button type="button" class="btn ghost sm back-btn" data-back>${icon("arrow-left")}Back</button>` : ""}
              ${o.crumbs ? `<div class="crumbs">${o.crumbs.map(esc).join(` ${icon("chevron-right")} `)}</div>` : ""}
              <h1>${esc(o.title)}</h1>
              ${o.sub ? `<p class="sub">${o.sub}</p>` : ""}
            </div>
            <div class="page-actions" id="pageActions">${allowed ? o.actions || "" : ""}</div>
          </div>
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
    $("#brgySel") && ($("#brgySel").onchange = (e) => setScope(e.target.value));
    $("#searchBtn").onclick = openPalette;
    $$("[data-back]").forEach((b) => (b.onclick = () => { const same = document.referrer && new URL(document.referrer, location.href).origin === location.origin && !/login\.html/.test(document.referrer); if (same && history.length > 1) history.back(); else location.href = "dashboard.html"; }));
    $("#setBtn").onclick = openSettings;
    const reopen = sessionStorage.getItem("bims-reopen-settings");
    if (reopen) { sessionStorage.removeItem("bims-reopen-settings"); setTimeout(() => { openSettings(); if (reopen === "saved") toast("Profile saved", "Your name and photo are updated across the system."); }, 50); }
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

  /* ---------- Settings ----------
     One place for connection status, appearance, text size, motion and the
     account. Saved per user on this browser (backend: save to the user profile). */
  const prefKey = () => `bims-prefs:${(store.get("bims-user", null)?.email || "guest").toLowerCase()}`;
  const prefs = () => store.get(prefKey(), {}) || {};
  const setPref = (k, v) => { const p = prefs(); p[k] = v; store.set(prefKey(), p); document.documentElement.dataset[k] = v; };

  function setOffline(off) {
    store.set("bims-offline", off);
    $("#setBtn")?.classList.toggle("is-off", off);
    off ? toast("Offline mode", "New census and registration entries are saved on this device and queued.", "warn")
        : toast("Back online · 2 records synced", "Synchronization results were logged.");
  }

  /* Crop and zoom a picture before it becomes the profile photo. */
  function cropPhoto(img, done, cleanup) {
    const S = 280;
    let z = 1, x = 0, y = 0;
    const base = S / Math.min(img.width, img.height);
    const m2 = modal({
      title: "Adjust your photo", sub: "Drag to move it. Use the slider to zoom.", size: "sm",
      body: `<div class="crop"><canvas width="${S * 2}" height="${S * 2}" style="width:${S}px;height:${S}px" aria-label="Photo preview"></canvas></div>
        <label class="crop-zoom">${icon("zoom-out")}<input type="range" min="1" max="3" step="0.01" value="1" aria-label="Zoom">${icon("zoom-in")}</label>
        <button type="button" class="btn ghost sm" id="crRot" style="align-self:center">${icon("rotate-cw")}Rotate</button>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="crOk">${icon("check")}Use this photo</button>`,
    });
    const cv = m2.$("canvas"), g = cv.getContext("2d");
    let rot = 0;
    const clamp = () => { const sc = base * z, w = (rot % 2 ? img.height : img.width) * sc, h = (rot % 2 ? img.width : img.height) * sc; const mx = Math.max(0, (w - S) / 2), my = Math.max(0, (h - S) / 2); x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y)); };
    const draw = (ctx, size) => { const k = size / S, sc = base * z * k; ctx.save(); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, size, size); ctx.translate(size / 2 + x * k, size / 2 + y * k); ctx.rotate(rot * Math.PI / 2); ctx.drawImage(img, -img.width * sc / 2, -img.height * sc / 2, img.width * sc, img.height * sc); ctx.restore(); };
    const paintC = () => { clamp(); draw(g, S * 2); };
    paintC();
    let drag = null;
    cv.addEventListener("pointerdown", (e) => { drag = { sx: e.clientX - x, sy: e.clientY - y }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => { if (!drag) return; x = e.clientX - drag.sx; y = e.clientY - drag.sy; paintC(); });
    cv.addEventListener("pointerup", () => (drag = null));
    cv.addEventListener("wheel", (e) => { e.preventDefault(); z = Math.min(3, Math.max(1, z - e.deltaY * 0.002)); m2.$("[type=range]").value = z; paintC(); }, { passive: false });
    m2.$("[type=range]").oninput = (e) => { z = +e.target.value; paintC(); };
    m2.$("#crRot").onclick = () => { rot = (rot + 1) % 4; paintC(); };
    const fin = () => cleanup && cleanup();
    m2.el.addEventListener("click", (e) => { if (e.target === m2.el || e.target.closest("[data-close]")) fin(); });
    m2.$("#crOk").onclick = () => { const out = document.createElement("canvas"); out.width = out.height = 256; draw(out.getContext("2d"), 256); done(out.toDataURL("image/jpeg", 0.86)); m2.close(); fin(); };
  }

  /* Take a live picture with the device camera (front or back), preview it,
     then crop it. Needs HTTPS or localhost, and camera permission. When the
     browser can't give the page a live camera, phones open their own camera app. */
  function openCamera(use, fallback) {
    const pol = document.permissionsPolicy || document.featurePolicy;
    const policyOK = !pol || !pol.allowsFeature || pol.allowsFeature("camera");
    const live = !!navigator.mediaDevices?.getUserMedia && window.isSecureContext !== false && policyOK;
    const touch = matchMedia("(pointer:coarse)").matches;
    if (!live && touch) { fallback(); return; } // phone camera app via <input capture>
    let stream = null, facing = "user", cams = [];
    const m3 = modal({
      title: "Take a photo", sub: "Center your face in the circle, then press Capture.", size: "sm",
      body: `<div class="crop cam"><video playsinline muted autoplay></video><img class="cam-shot" alt="Captured photo" hidden><span class="cam-flash"></span></div>
        <div id="camMsg" class="small muted" style="text-align:center">Starting camera…</div>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn ghost" id="camFlip" hidden>${icon("switch-camera")}Switch camera</button><button class="btn" id="camRetake" hidden>${icon("rotate-ccw")}Retake</button><button class="btn primary" id="camShot" disabled>${icon("camera")}Capture</button><button class="btn primary" id="camUse" hidden>${icon("check")}Use photo</button>`,
    });
    const v = m3.$("video"), shot = m3.$(".cam-shot"), msg = m3.$("#camMsg");
    const stop = () => { stream && stream.getTracks().forEach((k) => k.stop()); stream = null; };
    m3.el.addEventListener("click", (e) => { if (e.target === m3.el || e.target.closest("[data-close]")) stop(); });
    document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { stop(); document.removeEventListener("keydown", k); } });
    const fail = (why) => {
      stop(); m3.$("#camShot").disabled = true;
      msg.innerHTML = `<div class="notice gold" style="text-align:left">${icon("camera-off")}<span>${why}</span></div><button class="btn sm" id="camAlt" style="margin-top:10px">${icon("upload")}Choose a picture instead</button>`;
      paint(); m3.$("#camAlt").onclick = () => { m3.close(); fallback(); };
    };
    if (!live) {
      fail(!window.isSecureContext ? "The camera only works when the system is opened over HTTPS (or on localhost)." : !policyOK ? "This preview window doesn't allow camera access. Open the system in its own browser tab to take a live photo." : "This browser can't use the camera.");
      return;
    }
    const start = () => {
      stop(); msg.textContent = "Starting camera…"; m3.$("#camShot").disabled = true;
      navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false }).then(async (s) => {
        stream = s; v.srcObject = s; v.classList.toggle("mirror", facing === "user");
        await v.play().catch(() => {});
        msg.textContent = ""; m3.$("#camShot").disabled = false;
        try { cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"); } catch {}
        m3.$("#camFlip").hidden = cams.length < 2;
      }).catch((err) => {
        const n = err && err.name;
        fail(n === "NotAllowedError" || n === "SecurityError" ? "Camera access was blocked. Allow the camera for this site in your browser's settings, then try again."
          : n === "NotFoundError" || n === "OverconstrainedError" ? "No camera was found on this device."
          : n === "NotReadableError" ? "The camera is being used by another app. Close that app and try again."
          : "The camera couldn't be started.");
      });
    };
    start();
    m3.$("#camFlip").onclick = () => { facing = facing === "user" ? "environment" : "user"; start(); };
    let blob = null;
    m3.$("#camShot").onclick = () => {
      const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
      const cx = c.getContext("2d");
      if (facing === "user") { cx.translate(c.width, 0); cx.scale(-1, 1); } // save selfies the way they looked on screen
      cx.drawImage(v, 0, 0);
      const fl = m3.$(".cam-flash"); fl.classList.remove("go"); void fl.offsetWidth; fl.classList.add("go");
      c.toBlob((b) => { blob = b; shot.src = URL.createObjectURL(b); shot.hidden = false; v.hidden = true; stop(); msg.textContent = "Happy with it? Use it, or retake.";
        ["camShot", "camFlip"].forEach((id) => (m3.$("#" + id).hidden = true)); ["camRetake", "camUse"].forEach((id) => (m3.$("#" + id).hidden = false)); }, "image/jpeg", 0.92);
    };
    m3.$("#camRetake").onclick = () => { URL.revokeObjectURL(shot.src); shot.hidden = true; v.hidden = false; blob = null;
      ["camShot"].forEach((id) => (m3.$("#" + id).hidden = false)); m3.$("#camFlip").hidden = cams.length < 2; ["camRetake", "camUse"].forEach((id) => (m3.$("#" + id).hidden = true)); start(); };
    m3.$("#camUse").onclick = () => { if (!blob) return; m3.close(); use(new File([blob], "camera.jpg", { type: "image/jpeg" })); };
  }

  function openSettings() {
    const seg = (name, cur, opts) => `<div class="seg" role="radiogroup" aria-label="${name}">${opts.map(([k, l, i]) => `<label><input type="radio" name="${name}" value="${k}"${k === cur ? " checked" : ""}><span>${i ? icon(i) : ""}${l}</span></label>`).join("")}</div>`;
    const sw = (id, on, label, sub) => `<label class="set-row" for="${id}"><span class="set-txt"><b>${label}</b><small>${sub}</small></span><span class="switch"><input type="checkbox" id="${id}"${on ? " checked" : ""}><span></span></span></label>`;
    const p = prefs();
    const off = store.get("bims-offline", false);
    const m = modal({
      title: "Settings", sub: "Saved for this account on this device.", drawer: true,
      body: `
        <section class="set-sec"><h3>${icon("user-round")}Profile</h3>
          <div class="set-acct"><span id="pfAv">${meAvatar("lg")}</span><span style="display:flex;flex-direction:column;gap:6px;min-width:0"><span class="badge blue" style="align-self:flex-start">${esc(ROLES[role].label)}</span><span style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn sm" for="pfPhoto">${icon("upload")}Upload from device</label><button type="button" class="btn sm" id="pfCam">${icon("camera")}Take a photo</button><button type="button" class="btn ghost sm" id="pfRm"${me.photo ? "" : " hidden"}>Remove</button></span><small class="muted set-hint">JPG, PNG, WebP or HEIC, up to 10 MB. You can also drag a picture onto your photo.</small><input type="file" id="pfPhoto" accept="image/*" hidden><input type="file" id="pfCapture" accept="image/*" capture="user" hidden></span></div>
          <form id="pf" novalidate class="set-form">
            ${fields([
              { n: "pfName", l: "Full name", req: 1, v: me.name },
              { n: "pfNick", l: "Preferred name", v: me.nickname, ph: "Used in greetings, e.g. Judiel" },
              { n: "pfPos", l: "Position or title", v: me.position, ph: "e.g. Records clerk" },
              { n: "pfPhone", l: "Mobile number", v: me.phone, ph: "09XXXXXXXXX" },
            ])}
            <div class="field"><label>Email</label><input class="input" value="${esc(me.email)}" disabled><span class="hint">Used to sign in. Ask the Barangay Admin to change it.</span></div>
            <button class="btn primary" style="align-self:flex-start">${icon("check")}Save profile</button>
          </form>
        </section>

        <section class="set-sec"><h3>${icon("key-round")}Password</h3>
          <form id="pw2" novalidate class="set-form">
            ${fields([{ n: "pwCur", l: "Current password", t: "password", req: 1 }, { n: "pwNew", l: "New password", t: "password", req: 1, hint: "At least 8 characters." }, { n: "pwCf", l: "Confirm new password", t: "password", req: 1 }])}
            <div id="pwMsg"></div>
            <button class="btn" style="align-self:flex-start">${icon("key-round")}Change password</button>
          </form>
        </section>

        <section class="set-sec"><h3>${icon("wifi")}Connection</h3>
          <div class="set-status ${off ? "off" : ""}" id="netState"><span class="dot"></span><span><b>${off ? "Offline" : "Online"}</b><small>${off ? "2 records waiting to sync" : "All records are synced"}</small></span></div>
          ${sw("offSw", off, "Work offline", "Save census and registration entries on this device, then sync when you're back online.")}
        </section>

        <section class="set-sec"><h3>${icon("palette")}Appearance</h3>
          <span class="set-lbl">Theme</span>${seg("theme", themePref(), THEMES)}
          <span class="set-lbl">Text size</span>${seg("text", p.text || "default", [["default", "Default"], ["large", "Large"], ["larger", "Larger"]])}
          ${sw("motSw", p.motion === "reduce", "Reduce motion", "Turn off moving effects, tilting cards and animations.")}
        </section>

        <section class="set-sec"><h3>${icon("keyboard")}Keyboard shortcuts</h3>
          <div class="set-keys"><span>Search anything</span><kbd class="kbd">Ctrl K</kbd><span>Close a window or menu</span><kbd class="kbd">Esc</kbd></div>
        </section>

        <section class="set-sec"><h3>${icon("info")}About</h3>
          <p class="small muted">BIMS for Barangay Southern Davao, Panabo City · Front-end prototype, version 1.0. Personal information is handled under the Data Privacy Act of 2012 (RA 10173).</p>
        </section>`,
      foot: `<a class="btn danger" href="login.html">${icon("log-out")}Sign out</a><button class="btn primary" data-close>Done</button>`,
    });
    m.el.classList.add("settings");
    let photo = me.photo;
    const drawAv = () => { m.$("#pfAv").innerHTML = photo ? `<span class="avatar lg"><img src="${photo}" alt=""></span>` : `<span class="avatar lg">${initials(m.$("[name=pfName]").value || me.name)}</span>`; m.$("#pfRm").hidden = !photo; };
    const applyPhoto = () => {
      if (!saveProf({ photo })) { toast("Couldn't save the photo", "This browser's storage is full or blocked. Try a smaller picture.", "err"); return; }
      me.photo = photo; refreshMe();
      toast(photo ? "Profile photo updated" : "Profile photo removed", photo ? "It now shows beside your name across the system." : "Your initials are shown instead.");
    };
    const usePhoto = (f) => {
      if (!f) return;
      if (!f.type.startsWith("image/") && !/\.(heic|heif)$/i.test(f.name)) { toast("Choose a picture", "JPG, PNG, WebP or HEIC files only.", "err"); return; }
      if (f.size > 10 * 1024 * 1024) { toast("That picture is too large", "Choose one under 10 MB.", "err"); return; }
      const url = URL.createObjectURL(f), img = new Image();
      img.onload = () => cropPhoto(img, (out) => { photo = out; drawAv(); applyPhoto(); }, () => URL.revokeObjectURL(url));
      img.onerror = () => { URL.revokeObjectURL(url); toast("This picture can't be opened here", "Try saving it as JPG or PNG first.", "err"); };
      img.src = url;
    };
    m.$("#pfPhoto").onchange = (e) => { usePhoto(e.target.files[0]); e.target.value = ""; };
    m.$("#pfCapture").onchange = (e) => { usePhoto(e.target.files[0]); e.target.value = ""; };
    m.$("#pfCam").onclick = () => openCamera(usePhoto, () => m.$("#pfCapture").click());
    const av = m.$("#pfAv");
    ["dragenter", "dragover"].forEach((k) => av.addEventListener(k, (e) => { e.preventDefault(); av.classList.add("drop"); }));
    ["dragleave", "drop"].forEach((k) => av.addEventListener(k, (e) => { e.preventDefault(); av.classList.remove("drop"); }));
    av.addEventListener("drop", (e) => usePhoto(e.dataTransfer.files[0]));
    m.$("#pfRm").onclick = () => { photo = ""; m.$("#pfPhoto").value = ""; drawAv(); applyPhoto(); };
    m.$("#pf").onsubmit = (e) => {
      e.preventDefault(); if (!validate(m.$("#pf"))) return;
      const v = formData(m.$("#pf"));
      if (v.pfPhone && !/^(09|\+639)\d{9}$/.test(v.pfPhone.replace(/[\s-]/g, ""))) { toast("Check the mobile number", "Use 09XXXXXXXXX or +639XXXXXXXXX.", "err"); return; }
      try { store.set(profKey(), { name: v.pfName.trim(), nickname: v.pfNick.trim(), position: v.pfPos.trim(), phone: v.pfPhone.trim(), photo }); localStorage.getItem(profKey()); } catch {}
      sessionStorage.setItem("bims-reopen-settings", "saved"); location.reload();
    };
    m.$("#pw2").onsubmit = (e) => {
      e.preventDefault(); if (!validate(m.$("#pw2"))) return;
      const v = formData(m.$("#pw2")), msg = m.$("#pwMsg");
      const bad = v.pwNew.length < 8 ? "The new password needs at least 8 characters." : v.pwNew !== v.pwCf ? "The new passwords don't match." : v.pwNew === v.pwCur ? "Choose a password different from your current one." : "";
      if (bad) { msg.innerHTML = `<div class="notice red">${icon("circle-x")}<span>${bad}</span></div>`; paint(); return; }
      msg.innerHTML = ""; m.$("#pw2").reset(); toast("Password changed", "Use your new password the next time you sign in.");
    };
    m.$$("[name=theme]").forEach((r) => r.onchange = () => { sessionStorage.setItem("bims-reopen-settings", "1"); setTheme(r.value); });
    m.$$("[name=text]").forEach((r) => r.onchange = () => setPref("text", r.value));
    m.$("#motSw").onchange = (e) => setPref("motion", e.target.checked ? "reduce" : "full");
    m.$("#offSw").onchange = (e) => {
      const o = e.target.checked; setOffline(o);
      const s = m.$("#netState"); s.classList.toggle("off", o);
      s.querySelector("b").textContent = o ? "Offline" : "Online";
      s.querySelector("small").textContent = o ? "2 records waiting to sync" : "All records are synced";
    };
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
      if (el.disabled) { el.closest(".field")?.classList.remove("invalid"); return; } // hidden/inactive fields are not checked
      const bad = !!((el.required && !el.value.trim()) || (el.value && el.pattern && !new RegExp(`^${el.pattern}$`).test(el.value))); // boolean, so classList.toggle never flips
      el.closest(".field")?.classList.toggle("invalid", bad);
      el.setAttribute("aria-invalid", bad ? "true" : "false");
      if (bad) { ok = false; first = first || el; }
    });
    first?.focus();
    return ok;
  }
  const formData = (root) => { const o = {}; $$("input,select,textarea", root).forEach((el) => { if (!el.name) return; if (el.type === "radio") { if (el.checked) o[el.name] = el.value; } else if (el.type === "checkbox") o[el.name] = el.checked; else o[el.name] = el.value; }); return o; };

  /* ---------- Stats & bars ---------- */
  // Small note shown above summary cards when a filter narrows them, e.g. "Showing Purok 3A".
  const scopeNote = (f, labels = {}) => { const on = Object.entries(f || {}).filter(([, v]) => v); return on.length ? `<div class="scope-note">${icon("filter")}<span>Showing <b>${on.map(([k, v]) => esc(labels[k] ? `${labels[k]}: ${v}` : v)).join(" · ")}</b> only. Choose “all” in the filter to see every record.</span></div>` : ""; };
  const stat = ({ l, v, i = "users", tone = "", d = "" }) => `<div class="stat ${tone}"><div class="k"><span class="ico">${icon(i)}</span>${esc(l)}</div><div class="v">${typeof v === "number" ? num(v) : esc(v)}</div>${d ? `<div class="d">${d}</div>` : ""}</div>`;
  const bars = (rows, color = "var(--blue)") => { const max = Math.max(...rows.map((r) => r.v), 1); return `<div class="bars">${rows.map((r) => `<div class="bar-row"><span title="${esc(r.l)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.l)}</span><span class="t"><i data-w="${(r.v / max) * 100}" style="background:${r.c || color}"></i></span><span class="n">${num(r.v)}</span></div>`).join("")}</div>`; };
  // Compact purok heat grid: all 19 puroks in a few rows instead of a long bar list.
  // rows: [{ p: "Purok 3A", v: 6 }]. With clickable, tiles carry data-purok for filtering.
  const purokGrid = (rows, { color = "var(--blue)", clickable = false, on = "", unit = "" } = {}) => {
    const max = Math.max(...rows.map((r) => r.v), 1), total = rows.reduce((a, r) => a + r.v, 0), top = rows.slice().sort((a, b) => b.v - a.v)[0];
    return `<div class="pgrid">${rows.map((r) => { const k = r.v / max; const tag = clickable ? "button" : "div"; return `<${tag}${clickable ? ` type="button" data-purok="${esc(r.p)}" aria-pressed="${on === r.p}"` : ""} class="pg-t${on === r.p ? " on" : ""}" title="${esc(r.p)}: ${num(r.v)}${unit ? " " + unit : ""}" style="--k:${(0.08 + k * 0.62).toFixed(2)};--c:${color}"><b>${esc(String(r.p).replace(/^Purok\s*/, ""))}</b><span>${num(r.v)}</span></${tag}>`; }).join("")}</div>
      <div class="pg-foot"><span>${num(total)} total${top && top.v ? ` · highest: ${esc(top.p)} (${num(top.v)})` : ""}</span><span class="pg-key"><i style="--k:.12;--c:${color}"></i>fewer<i style="--k:.7;--c:${color}"></i>more</span></div>`;
  };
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
    Chart.defaults.plugins.tooltip.backgroundColor = "#142a1e";
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
    cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false }, cfg.options || {});
    return new Chart(canvas, cfg);
  }
  function cssColor(v) { const e = document.createElement("span"); e.style.color = `var(${v})`; document.body.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c; }
  const C = {}, PALETTE = [];
  // Re-reads the theme colours in place (used when printing/exporting in light colours)
  const refreshColors = () => { ["navy", "steel", "teal", "amber", "rust", "green", "orange", "grey", "deep"].forEach((k) => (C[k] = cssColor(`--c-${k}`))); PALETTE.splice(0, PALETTE.length, C.navy, C.steel, C.teal, C.amber, C.rust, C.green, C.orange, C.grey); };
  refreshColors();

  /* ---------- Data table ---------- */
  // cols: [{k, l, r:(row)=>html, sort:true, cls, lead:true, hide:'sm'}]
  function table(mount, o) {
    const st = { q: "", f: {}, tab: o.tabs ? o.tabs.v || "All" : null, sort: o.sort || null, dir: o.dir || 1, page: 1, size: o.pageSize || 10, rows: o.rows };
    const tabsHTML = o.tabs ? `<div class="tabs" role="tablist">${["All", ...o.tabs.o].map((t) => `<button role="tab" data-tab="${esc(t)}">${esc(t)} <span class="c"></span></button>`).join("")}</div>` : "";
    mount.innerHTML = `${tabsHTML}<div class="toolbar">${o.search !== false ? `<div class="input-icon">${icon("search")}<input class="input" type="search" placeholder="${esc(o.ph || "Search…")}" aria-label="Search table" data-q></div>` : ""}${(o.filters || []).map((f) => `<select class="input" data-f="${f.k}" aria-label="${esc(f.l)}"><option value="">${esc(f.l)}: all</option>${f.o.map((x) => `<option>${esc(x)}</option>`).join("")}</select>`).join("")}<span class="spacer"></span>${o.tools || ""}</div><div class="table-wrap"><table class="t stack"><thead><tr>${o.cols.map((c) => `<th${c.sort !== false ? ` data-sort="${c.k}"` : ""} class="${c.cls || ""}" scope="col">${esc(c.l)}${c.sort !== false ? `<span class="arr">↕</span>` : ""}</th>`).join("")}</tr></thead><tbody></tbody></table></div><div class="pager"></div>`;
    const tb = $("tbody", mount), pg = $(".pager", mount);
    // Dropdown filters (purok, sex, type…) define the "scope". Summary cards and tab counts follow it.
    const inScope = (r) => { for (const [k, v] of Object.entries(st.f)) if (v && String(r[k]) !== v) return false; return true; };
    const inSearch = (r) => { if (!st.q) return true; const q = st.q.toLowerCase(); return (o.keys || Object.keys(r)).some((k) => String(r[k] ?? "").toLowerCase().includes(q)); };
    const match = (r) => {
      if (st.tab && st.tab !== "All" && r[o.tabs.k] !== st.tab) return false;
      return inScope(r) && inSearch(r);
    };
    function render() {
      let rows = st.rows.filter(match);
      if (o.tabs) $$("[data-tab]", mount).forEach((b) => { const t = b.dataset.tab; b.classList.toggle("on", t === st.tab); b.setAttribute("aria-selected", t === st.tab); b.querySelector(".c").textContent = st.rows.filter((r) => inScope(r) && inSearch(r)).filter((r) => t === "All" || r[o.tabs.k] === t).length; });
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
      if (o.onScope) { const ign = o.scopeIgnore || [], sf = Object.fromEntries(Object.entries(st.f).filter(([k]) => !ign.includes(k))); const sr = st.rows.filter((r) => Object.entries(sf).every(([k, v]) => !v || String(r[k]) === v)); const key = JSON.stringify(sf) + "|" + sr.length; if (key !== lastScope) { lastScope = key; o.onScope(sr, sf); } }
    }
    let lastScope = null;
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
    return { render, set(rows) { st.rows = rows; lastScope = null; render(); }, state: st, scope: () => st.rows.filter(inScope), setFilter(k, v) { st.f[k] = v; st.page = 1; const sel = mount.querySelector(`[data-f="${k}"]`); if (sel) { sel.value = v; sel.dispatchEvent(new Event("cs-sync")); } render(); } };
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


  /* ---------- PDF soft copy of a document ----------
     Built with jsPDF (loaded only when someone asks for a PDF). Text, seal and
     QR code are drawn as vectors, so the file stays sharp and small. */
  let jspdfP = null;
  const loadJsPDF = () => jspdfP || (jspdfP = new Promise((res, rej) => { if (window.jspdf) return res(window.jspdf); const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js"; s.onload = () => res(window.jspdf); s.onerror = () => { jspdfP = null; rej(new Error("load")); }; document.head.appendChild(s); }));
  const dlP = window.claude && window.claude.use ? Promise.resolve().then(() => window.claude.use("downloads")).catch(() => null) : Promise.resolve(null);
  async function saveFile(blob, filename) {
    const dl = await Promise.race([dlP, new Promise((r) => setTimeout(() => r(undefined), 1200))]);
    if (dl) {
      try { await dl.save({ filename, data: blob }); toast("PDF saved", filename); } catch (e) { if (e && e.code === "declined") return; toast("Couldn't save the PDF here", "Open the system in a browser to download it.", "err"); }
      return;
    }
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast("PDF downloaded", filename);
  }
  function certText(d, r) {
    const BR = D.BARANGAYS.find((b) => b.name === (r?.barangay || d.barangay)) || D.BARANGAYS[0];
    const name = (r ? U.fullName(r) : d.name).toUpperCase();
    const addr = r ? `${r.house} ${r.street}, ${r.purok}` : d.purok;
    const P = `Barangay ${BR.name}, ${D.BARANGAY.city}`;
    const body = {
      "Barangay Clearance": `This is to certify that ${name}, of legal age, a bona fide resident of ${addr}, ${P}, has no derogatory record on file in this barangay as of this date.`,
      "Certificate of Residency": `This is to certify that ${name} is a resident of ${addr}, ${P}, ${D.BARANGAY.province}, and has been residing in this barangay since ${fmtDate(r?.since)}.`,
      "Certificate of Indigency": `This is to certify that ${name}, a resident of ${addr}, ${P}, belongs to an indigent family in this barangay as per records on file.`,
      "Barangay Business Clearance": `This is to certify that the business owned and operated by ${name}, located at ${addr}, ${P}, has complied with barangay requirements and is granted clearance to operate.`,
    }[d.type] || `This is to certify that ${name}, a resident of ${addr}, ${P}, is known to be of good moral character in this community.`;
    const when = fmtDate(d.issued || U.iso(U.today));
    return { BR, name, body, purpose: `This certification is issued upon the request of the above-named person for ${d.purpose.toLowerCase()} purposes, given this ${when} at ${P}.` };
  }
  async function documentPdf(d, r) {
    const { jsPDF } = await loadJsPDF();
    const t = certText(d, r);
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const W = 210, NAVY = [20, 83, 45], AMBER = [233, 162, 59], GOLD = [201, 183, 122];
    doc.setProperties({ title: `${d.type} — ${t.name}`, subject: d.ref || d.id, author: `Barangay ${t.BR.name}`, creator: "BIMS" });
    // paper + double gold border
    doc.setFillColor(255, 253, 247); doc.rect(0, 0, W, 297, "F");
    doc.setDrawColor(...GOLD); doc.setLineWidth(0.8); doc.rect(10, 10, W - 20, 277); doc.setLineWidth(0.3); doc.rect(12.5, 12.5, W - 25, 272);
    // seal
    const seal = (cx, cy, k) => { const d = 24 * k; if (window.BIMS_SEAL_PNG) doc.addImage(window.BIMS_SEAL_PNG, "PNG", cx - d / 2, cy - d / 2, d, d); };
    doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: 0.07 })); seal(W / 2, 160, 4.6); doc.restoreGraphicsState();
    seal(W / 2, 34, 1.05);
    doc.setTextColor(40, 40, 40); doc.setFont("times", "normal"); doc.setFontSize(11);
    let y = 54;
    ["Republic of the Philippines", `Province of ${D.BARANGAY.province}`, D.BARANGAY.city].forEach((l) => { doc.text(l, W / 2, y, { align: "center" }); y += 5.2; });
    doc.setFont("times", "bold"); doc.setFontSize(13); doc.text(`BARANGAY ${t.BR.name.toUpperCase()}`, W / 2, y + 0.8, { align: "center" }); y += 6;
    doc.setFont("times", "italic"); doc.setFontSize(10.5); doc.text("Office of the Punong Barangay", W / 2, y, { align: "center" });
    doc.setDrawColor(...GOLD); doc.setLineWidth(0.4); doc.line(40, y + 5, W - 40, y + 5);
    doc.setFont("times", "bold"); doc.setFontSize(22); doc.setTextColor(...NAVY);
    { let fs = 22; const T = d.type.toUpperCase(); while (fs > 14 && doc.getStringUnitWidth(T) * fs / doc.internal.scaleFactor + T.length * 0.8 > W - 44) fs -= 1; doc.setFontSize(fs); doc.text(T, W / 2, y + 19, { align: "center", charSpace: fs > 18 ? 0.8 : 0.4 }); }
    doc.setTextColor(30, 30, 30); doc.setFont("times", "normal"); doc.setFontSize(12.5);
    y += 36; doc.text("TO WHOM IT MAY CONCERN:", 28, y); y += 10;
    const para = (txt) => { const lines = doc.splitTextToSize(txt, W - 56 - 10); doc.text(lines, 38, y, { maxWidth: W - 66, align: "justify", lineHeightFactor: 1.7 }); y += lines.length * 7.5 + 6; };
    para(t.body); para(t.purpose);
    // QR (vector)
    const url = `https://bims.panabocity.gov.ph/verify?ref=${d.qr || d.ref || d.id}`;
    const qx = 28, qy = 222, qs = 34;
    if (window.qrcode) { const q = qrcode(0, "M"); q.addData(url); q.make(); const n = q.getModuleCount(), m = qs / n; doc.setFillColor(255, 255, 255); doc.rect(qx - 1.5, qy - 1.5, qs + 3, qs + 3, "F"); doc.setFillColor(20, 20, 20); for (let r0 = 0; r0 < n; r0++) for (let c0 = 0; c0 < n; c0++) if (q.isDark(r0, c0)) doc.rect(qx + c0 * m, qy + r0 * m, m + 0.02, m + 0.02, "F"); }
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(80, 80, 80);
    doc.text([`Ref. No. ${d.ref || "—"}`, "Scan to verify authenticity", "Valid for 6 months from issuance", `Status: ${d.status}${d.issued ? " · " + fmtDate(d.issued) : ""}`], qx + qs + 5, qy + 6, { lineHeightFactor: 1.5 });
    doc.setTextColor(20, 20, 20); doc.setDrawColor(40, 40, 40); doc.setLineWidth(0.3); doc.line(W - 92, 250, W - 28, 250);
    doc.setFont("times", "bold"); doc.setFontSize(12); doc.text(t.BR.captain.toUpperCase(), W - 60, 255.5, { align: "center" });
    doc.setFont("times", "normal"); doc.setFontSize(10.5); doc.text("Punong Barangay", W - 60, 261, { align: "center" });
    if (["Approved", "Preparing Document"].includes(d.status)) { doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...AMBER); doc.text("FOR SIGNATURE — NOT YET RELEASED", W - 60, 243, { align: "center" }); }
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(120, 120, 120);
    doc.text(`System-generated soft copy from the Barangay Information Management System · ${d.id}. Verify using the QR code or reference number.`, W / 2, 279, { align: "center", maxWidth: W - 40 });
    // Anything printed before approval carries a DRAFT watermark (Rev03 J-06B).
    if (["Draft", "Submitted", "Under Review", "Needs Correction"].includes(d.status)) { doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: 0.18 })); doc.setTextColor(120, 120, 120); doc.setFont("helvetica", "bold"); doc.setFontSize(110); doc.text("DRAFT", W / 2, 175, { align: "center", angle: 35 }); doc.restoreGraphicsState(); doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(196, 83, 42); doc.text("DRAFT — NOT APPROVED, NOT VALID", W - 60, 243, { align: "center" }); }
    if (d.status === "Cancelled") { doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: 0.8 })); doc.setTextColor(196, 83, 42); doc.setDrawColor(196, 83, 42); doc.setLineWidth(1.4); doc.setFont("helvetica", "bold"); doc.setFontSize(46); doc.text("CANCELLED", W / 2, 150, { align: "center", angle: 12 }); doc.restoreGraphicsState(); }
    return doc.output("blob");
  }
  async function downloadDocPdf(d, r, btn) {
    const old = btn && btn.innerHTML;
    if (btn) { btn.disabled = true; btn.innerHTML = `${icon("loader-circle", "spin")}Preparing PDF…`; paint(); }
    try {
      const blob = await documentPdf(d, r);
      const safe = `${d.ref || d.id} ${d.type}`.replace(/[^A-Za-z0-9 ._-]/g, "").replace(/\s+/g, " ").trim();
      await saveFile(blob, `${safe}.pdf`);
    } catch (e) { toast("Couldn't create the PDF", "Check your internet connection and try again.", "err"); }
    finally { if (btn) { btn.disabled = false; btn.innerHTML = old; paint(); } }
  }

  /* ---------- Public header / footer (landing, verify, register, portal) ---------- */
  const pubTop = (extra = "") => `<header class="pub-top"><a class="brand" href="index.html" aria-label="Barangay Southern Davao — home">${seal()}<span><b>Barangay Southern Davao</b><small>Panabo City · Davao del Norte</small></span></a><nav class="pub-nav" aria-label="Site">${themeBtn()}${extra ? extra + `<a class="btn" href="login.html" aria-label="Personnel sign in">${icon("log-in")}<span class="hide-sm">Personnel sign in</span></a>` : `<a class="link" href="index.html#services">Services</a><a class="link" href="verify.html">Verify a document</a><a class="link" href="index.html#office">Contact</a><a class="link" href="track-request.html">Track a request</a><a class="btn" href="login.html" aria-label="Personnel sign in">${icon("log-in")}<span class="hide-sm">Personnel sign in</span></a><a class="btn primary" href="request.html">Request a document</a>`}</nav></header>`;
  const pubFoot = () => `<footer class="pub-foot"><div class="wrap" style="display:flex;flex-wrap:wrap;gap:24px 48px;justify-content:space-between"><div style="display:flex;gap:14px;align-items:center;max-width:420px">${seal("seal")}<p><b style="color:#fff">Barangay Southern Davao</b><br>Barangay Hall, National Highway, Panabo City, Davao del Norte 8105</p></div><div><b style="color:#fff">Office hours</b><br>Monday–Friday, 8:00 AM – 5:00 PM<br>Saturday, 8:00 AM – 12:00 NN</div><div><b style="color:#fff">Online services</b><br><a href="request.html">Request a document</a><br><a href="register.html">Household information form</a><br><a href="track-request.html">Track a document request</a><br><a href="verify.html">Document verification</a><br><a href="login.html">Personnel sign-in</a></div></div><p class="wrap" style="margin-top:24px;padding-top:16px;border-top:1px solid rgba(255,255,255,.15);color:rgba(255,255,255,.72);font-size:13px">Personal information is processed under the Data Privacy Act of 2012 (RA 10173). © 2026 Barangay Southern Davao.</p></footer>`;

  B.ui = { purokGrid, scopeNote, esc, icon, paint, $, $$, fmtDate, initials, num, store, seal, shell, toast, modal, confirmBox, fields, validate, formData, stat, bars, growBars, stackbar, countBy, person, shortPurok, chart, cssColor, PALETTE, refreshColors, refreshMe, table, badge, toneOf, locked, sens, can, qr, certificate, openPalette, downloadDocPdf, documentPdf, loadJsPDF, saveFile, theme, themeBtn, themePref, setTheme, waves, ring, growRings, C, me, meName, meAvatar, multi, scope, brgyName, brgyCol, brgyFilter, setScope, pubTop, pubFoot, ROLES, get role() { return role; } };
})();
