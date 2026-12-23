/* =========================================================
   BIMS core — app shell, role-based navigation and shared UI
   components (tables, modals, toasts, command palette, forms).
   Every page loads data.js → core.js → its own page script.
   ========================================================= */
(function () {
  const B = window.BIMS;
  const D = B.data;
  const U = B.util;
  const access = B.staffSession;
  const initialSession = access.read();
  const staffTestPage = access.local() && location.pathname.endsWith("/staff-test.html");
  if (initialSession.status === "active" || staffTestPage) {
    try { B.residentWorkflow.applyRecords(); } catch { /* Browser storage may be disabled. */ }
  }
  if (!D.residents.length && Array.isArray(window.__BIMS_LIVE_RESIDENTS__)) {
    D.residents.push(...window.__BIMS_LIVE_RESIDENTS__);
  }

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
  const fmtDate = (s) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s ?? ""))) return "—"; const [y, m, d] = s.split("-").map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };
  const initials = (name) => { const w = String(name || "").replace(/\(.*?\)/g, "").replace(/^(Hon\.|Kgd\.|Ma\.)\s*/, "").split(/\s+/).filter((x) => x && !/^([A-Z]\.|Jr\.?|Sr\.?|II|III|IV)$/.test(x)); return ((w[0] || "?")[0] + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase(); };
  const num = (n) => Number(n).toLocaleString("en-PH");
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

  /* ---------- Theme (light / dark) ---------- */
  // Frontend preview only: appearance is saved for this browser, not a signed-in account.
  const themeKey = "bims-theme:guest";
  const THEMES = [["light", "Light", "sun"], ["dark", "Dark", "moon"], ["system", "Match device", "monitor"]];
  const rootTheme = document.documentElement.dataset.theme;
  const savedTheme = store.get(themeKey, rootTheme || store.get("bims-theme", "system"));
  let appearance = THEMES.some(([key]) => key === savedTheme) ? savedTheme : "system";
  const systemTheme = matchMedia("(prefers-color-scheme: dark)");
  const themePref = () => appearance;
  const theme = () => document.documentElement.dataset.theme || (systemTheme.matches ? "dark" : "light");
  function applyTheme() {
    if (appearance === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = appearance;
  }
  function closeThemeMenu(pop) {
    const trigger = pop.parentElement.querySelector("[data-theme-menu]");
    trigger?.setAttribute("aria-expanded", "false");
    pop.remove();
    return trigger;
  }
  function refreshThemeCharts() {
    refreshColors();
    for (const chart of Object.values(window.Chart?.instances || {})) chart.update("none");
  }
  function setTheme(value) {
    const choice = THEMES.find(([key]) => key === value);
    if (!choice) return;
    const previous = theme();
    appearance = value;
    store.set(themeKey, value);
    applyTheme();
    if (theme() !== previous) refreshThemeCharts();
    const [, label, glyph] = choice;
    for (const pop of document.querySelectorAll(".theme-pop")) closeThemeMenu(pop);
    for (const trigger of document.querySelectorAll("[data-theme-menu]")) {
      trigger.title = "Appearance: " + label;
      trigger.setAttribute("aria-label", trigger.title);
      trigger.innerHTML = icon(glyph);
    }
    paint();
  }
  const themeBtn = () => { const p = themePref(); const cur = THEMES.find((x) => x[0] === p) || THEMES[2]; return `<div class="rel theme-wrap"><button class="btn ghost icon theme-btn" data-theme-menu aria-haspopup="menu" aria-expanded="false" aria-label="Appearance: ${cur[1]}" title="Appearance: ${cur[1]}">${icon(cur[2])}</button></div>`; };
  document.addEventListener("click", (e) => {
    const pick = e.target.closest("[data-set-theme]");
    if (pick) {
      const trigger = pick.closest(".theme-wrap").querySelector("[data-theme-menu]");
      setTheme(pick.dataset.setTheme);
      trigger?.focus({ preventScroll: true });
      return;
    }
    const b = e.target.closest("[data-theme-menu]");
    document.querySelectorAll(".theme-pop").forEach(pop => { if (!b || !pop.parentElement.contains(b)) closeThemeMenu(pop); });
    if (!b) return;
    const host = b.parentElement, open = host.querySelector(".theme-pop");
    if (open) { closeThemeMenu(open); return; }
    const p = themePref();
    const pop = document.createElement("div");
    pop.className = "pop theme-pop"; pop.setAttribute("role", "menu");
    pop.innerHTML = `<div class="pop-h"><b>Appearance</b></div><div style="padding:8px;display:flex;flex-direction:column;gap:4px">${THEMES.map(([k, l, i]) => `<button class="pal-item${k === p ? " on" : ""}" role="menuitemradio" aria-checked="${k === p}" data-set-theme="${k}">${icon(i)}<span>${l}</span>${k === p ? `<small>${icon("check")}</small>` : ""}</button>`).join("")}</div><p class="small muted" style="padding:0 16px 14px">Saved in this browser only.</p>`;
    host.appendChild(pop); b.setAttribute("aria-expanded", "true"); paint();
    pop.querySelector(".pal-item.on")?.focus();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const pop = document.querySelector(".theme-pop");
    if (pop) closeThemeMenu(pop)?.focus({ preventScroll: true });
  });

  /* ---------- Custom dropdowns ----------
     Every <select class="input"> is upgraded automatically (also ones added later,
     e.g. in modals). The real <select> stays in the page, hidden, so form values,
     "required" checks and change events keep working exactly as before. */
  function enhanceSelect(sel) {
    if (sel.dataset.cs || sel.multiple) return;
    const wasFocused = document.activeElement === sel;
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
    const choiceHelp = sel.getAttribute("aria-describedby");
    const selectedLabel = choiceHelp ? sel.id + "_selected" : "";
    if (choiceHelp) btn.setAttribute("aria-describedby", selectedLabel + " " + choiceHelp);
    if (sel.title) btn.title = sel.title;
    wrap.insertBefore(btn, sel);
    if (lab) lab.addEventListener("click", (e) => { e.preventDefault(); btn.focus(); });
    const sync = () => { const o = sel.options[sel.selectedIndex]; const ph = !o || o.value === "" && /^Select|: all$/.test(o.text) && o.text.startsWith("Select"); btn.innerHTML = `<span class="cs-val${ph ? " ph" : ""}"${selectedLabel ? ` id="${esc(selectedLabel)}"` : ""}>${esc(o ? o.text : "Select…")}</span><span class="cs-chev">${icon("chevron-down")}</span>`; paint(); };

    sel.setAttribute("aria-hidden", "true");
    const syncSelection = () => {
      sync();
      const selected = sel.options[sel.selectedIndex];
      btn.setAttribute("aria-description", selected?.text || "");
      btn.title=selected?.text||sel.title||"";
      if (openCS?.btn === btn) closeMenu(true);
    };
    syncSelection();
    sel.addEventListener("change", syncSelection);
    sel.addEventListener("bims:sync", syncSelection);
    sel.addEventListener("cs-sync", syncSelection);
    sel.addEventListener("focus", () => btn.focus({ preventScroll: true }));
    btn.addEventListener("click", () => {
      if (openCS?.btn === btn) closeMenu(true);
      else openMenu(wrap, sel, btn);
    });
    btn.addEventListener("keydown", e => {
      if (!["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) return;
      e.preventDefault();
      openMenu(wrap, sel, btn, true);
    });
    if (wasFocused) btn.focus({ preventScroll: true });
  }

  let openCS = null;
  let listboxId = 0;

  function closeMenu(refocus = false) {
    if (!openCS) return;
    const { wrap, btn, menu, backdrop } = openCS;
    openCS = null;
    wrap.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    btn.removeAttribute("aria-controls");
    if (refocus && btn.isConnected) btn.focus({ preventScroll: true });
    menu.remove();
    backdrop?.remove();
  }

  function openMenu(wrap, sel, btn, keyboard = false) {
    if (sel.matches(":disabled") || openCS?.btn === btn) return;
    closeMenu();
    const options = [...sel.options].map((option, index) => ({
      index, text: option.text, value: option.value, disabled: option.matches(":disabled"),
      hidden: option.hidden,
      placeholder: option.value === "" && option.text.startsWith("Select"),
      group: option.parentElement.tagName === "OPTGROUP" ? option.parentElement.label : ""
    })).filter(option => !option.hidden);
    const id = "cs-list-" + ++listboxId;
    const label = btn.getAttribute("aria-label");
    const guidance = options.some(option => option.disabled) ? sel.closest(".field")?.querySelector("[data-choice-feedback]")?.textContent : "";
    const menu = document.createElement("div");
    menu.className = "cs-menu";
    menu.innerHTML = `<div class="cs-head" aria-hidden="true">${esc(label)}</div>
      ${guidance ? `<div class="cs-guidance" id="${id}-guidance">${esc(guidance)}</div>` : ""}
      ${options.length > 8 ? `<div class="cs-search"><div class="input-icon">${icon("search")}<input class="input" placeholder="Type to filter\u2026" aria-label="Filter options" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="${id}"></div></div>` : ""}
      <div class="cs-list" id="${id}" role="listbox" aria-label="${esc(label)}"${guidance ? ` aria-describedby="${id}-guidance"` : ""} tabindex="-1"></div>`;
    const list = menu.querySelector(".cs-list");
    const search = menu.querySelector(".cs-search input");
    document.body.appendChild(menu);

    let shown = options;
    let active = null;
    function highlight(option, scroll = true) {
      active?.classList.remove("hi");
      active = option || null;
      active?.classList.add("hi");
      for (const control of search ? [list, search] : [list]) {
        if (active) control.setAttribute("aria-activedescendant", active.id);
        else control.removeAttribute("aria-activedescendant");
      }
      if (!active || !scroll) return;
      const bounds = active.getBoundingClientRect();
      const viewport = list.getBoundingClientRect();
      if (bounds.top < viewport.top) list.scrollTop += bounds.top - viewport.top;
      else if (bounds.bottom > viewport.bottom) list.scrollTop += bounds.bottom - viewport.bottom;
    }
    function renderOptions(preferred) {
      list.innerHTML = shown.length ? shown.map((option, k) => {
        const selected = option.index === sel.selectedIndex;
        const head = option.group && (k === 0 || shown[k - 1].group !== option.group) ? `<div class="cs-group" role="presentation">${esc(option.group)}</div>` : "";
        return head + `<button type="button" role="option" tabindex="-1" id="${id}-${option.index}" data-index="${option.index}" aria-selected="${selected}"${option.disabled ? ' disabled aria-disabled="true"' : ""} class="cs-opt${selected ? " sel" : ""}${option.placeholder ? " ph" : ""}"><span class="cs-txt">${esc(option.text)}</span><span class="cs-tick">${icon("check")}</span></button>`;
      }).join("") : '<div class="cs-empty" role="status">No matches</div>';
      const first = list.querySelector(".cs-opt:not(:disabled)");
      const initial = preferred == null ? first : list.querySelector(`[data-index="${preferred}"]:not(:disabled)`) || first;
      list.scrollTop = 0;
      highlight(initial);
      paint();
    }
    function choose(option) {
      if (!option || option.disabled || sel.matches(":disabled")) return;
      const index = Number(option.dataset.index);
      closeMenu(true);
      if (sel.selectedIndex === index) return;
      sel.selectedIndex = index;
      const scope = sel.closest(".modal, form") || document;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      sel.dispatchEvent(new Event("input", { bubbles: true }));
      // Some dependent forms replace the select as part of their change handler.
      if (!btn.isConnected && sel.id && document.activeElement === document.body) {
        const replacement = scope.querySelector("#" + CSS.escape(sel.id));
        if (replacement?.isConnected && replacement.matches("select.input")) {
          enhanceSelect(replacement);
          replacement.closest(".cs")?.querySelector(".cs-btn")?.focus({ preventScroll: true });
        }
      }
    }
    list.addEventListener("click", e => choose(e.target.closest(".cs-opt")));
    list.addEventListener("mousemove", e => {
      const option = e.target.closest(".cs-opt:not(:disabled)");
      if (option && option !== active) highlight(option, false);
    });
    menu.addEventListener("keydown", e => {
      if (e.isComposing) return;
      if (e.key === "Tab") {
        // Restore the trigger before the browser advances in normal tab order.
        closeMenu(true);
        if (!btn.closest(".overlay")) e.stopPropagation();
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      } else if (e.key === "Enter") {
        e.preventDefault();
        choose(e.target.closest(".cs-opt") || active);
      } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
        if (search === e.target && (e.key === "Home" || e.key === "End")) return;
        e.preventDefault();
        const enabled = [...list.querySelectorAll(".cs-opt:not(:disabled)")];
        const current = enabled.indexOf(active);
        const next = e.key === "Home" ? 0 : e.key === "End" ? enabled.length - 1
          : e.key === "ArrowDown" ? Math.min(current + 1, enabled.length - 1) : Math.max(current - 1, 0);
        highlight(enabled[next]);
      } else if (!search && e.key.length === 1) {
        const found = options.find(o => !o.disabled && o.text.toLowerCase().startsWith(e.key.toLowerCase()));
        if (found) highlight(list.querySelector(`[data-index="${found.index}"]`));
      }
    });
    search?.addEventListener("input", () => {
      const query = search.value.trim().toLowerCase();
      shown = options.filter(option => option.text.toLowerCase().includes(query) || matchesPurok(option.value, query));
      renderOptions();
    });

    openCS = { wrap, btn, menu };
    wrap.classList.add("open");
    btn.setAttribute("aria-expanded", "true");
    btn.setAttribute("aria-controls", id);
    renderOptions(sel.selectedIndex);
    positionDropdown();
    if (!openCS) return;
    highlight(active);
    (search && (innerWidth > 600 || keyboard) ? search : list).focus({ preventScroll: true });
  }

  function positionDropdown(scrollRoot) {
    if (!openCS) return;
    const { btn, menu } = openCS;
    if (!btn.isConnected || btn.closest("[hidden]")) {
      closeMenu();
      return;
    }
    const visual = window.visualViewport;
    const top = Math.max(visual?.offsetTop ?? 0, document.querySelector(".pub-top")?.getBoundingClientRect().bottom ?? 0), left = visual?.offsetLeft ?? 0;
    const bottom = (visual?.offsetTop ?? 0) + (visual?.height ?? innerHeight);
    const right = left + (visual?.width ?? innerWidth);
    const rect = btn.getBoundingClientRect();
    const clip = (scrollRoot?.nodeType === 1 ? scrollRoot : btn.closest(".modal-b"))?.getBoundingClientRect();
    if (rect.bottom <= Math.max(top, clip?.top ?? top) || rect.top >= Math.min(bottom, clip?.bottom ?? bottom)) {
      closeMenu();
      return;
    }
    const footer = btn.closest("form, .modal")?.querySelector(".modal-f")?.getBoundingClientRect();
    const lowerEdge = footer && footer.top >= rect.bottom ? Math.min(bottom, footer.top) : bottom;
    const below = lowerEdge - Math.max(rect.bottom, top) - 12;
    const above = Math.min(rect.top, bottom) - top - 12;
    const list = menu.querySelector(".cs-list");
    const guidanceHeight = menu.querySelector(".cs-guidance")?.offsetHeight ?? 0;
    const naturalHeight = list.scrollHeight + (menu.querySelector(".cs-search")?.offsetHeight ?? 0) + guidanceHeight + 6;
    const up = below < Math.min(360, naturalHeight) && above > below;
    const sheet = Math.max(above, below) < (menu.querySelector(".cs-search") ? 118 : 66) + guidanceHeight;
    if (sheet && !openCS.backdrop) {
      const backdrop = document.createElement("div");
      backdrop.className = "cs-sheet-bg";
      backdrop.onclick = () => closeMenu(true);
      document.body.appendChild(backdrop);
      openCS.backdrop = backdrop;
    } else if (!sheet) {
      openCS.backdrop?.remove();
      openCS.backdrop = null;
    }
    const width = sheet ? right - left : Math.min(Math.max(rect.width, 220), right - left - 16);
    menu.classList.toggle("sheet", sheet);
    menu.classList.toggle("up", up && !sheet);
    menu.style.width = width + "px";
    menu.style.left = (sheet ? left : Math.min(Math.max(left + 8, rect.left), right - width - 8)) + "px";
    menu.style.maxHeight = (sheet ? (bottom - top) * .82 : Math.min(360, up ? above : below)) + "px";
    menu.style.top = sheet || up ? "auto" : Math.max(rect.bottom, top) + 6 + "px";
    menu.style.bottom = sheet ? innerHeight - bottom + "px" : up ? innerHeight - Math.min(rect.top, bottom) + 6 + "px" : "auto";
  }

  document.addEventListener("pointerdown", e => {
    if (openCS && !openCS.menu.contains(e.target) && !openCS.wrap.contains(e.target) && e.target !== openCS.backdrop) closeMenu();
  }, true);
  document.addEventListener("focusin", e => {
    if (openCS && !openCS.menu.contains(e.target) && !openCS.wrap.contains(e.target)) closeMenu();
  });
  addEventListener("resize", () => positionDropdown());
  window.visualViewport?.addEventListener("resize", () => positionDropdown());
  window.visualViewport?.addEventListener("scroll", () => positionDropdown());
  document.addEventListener("scroll", e => {
    if (openCS && e.target.contains?.(openCS.btn)) positionDropdown(e.target);
  }, true);
  const enhanceAll = (root = document) => root.querySelectorAll && root.querySelectorAll("select.input:not([data-cs])").forEach(enhanceSelect);
  new MutationObserver(records => {
    if (openCS && !openCS.btn.isConnected) closeMenu();
    for (const record of records) for (const node of record.addedNodes) {
      if (node.nodeType !== 1) continue;
      if (node.matches?.("select.input")) enhanceSelect(node);
      else enhanceAll(node);
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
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
  const censusEncoding = ['census-add','census-edit'];
  const censusReview = ['census-review','census-report'];
  const censusManagement = ['census-manage','census-control-public','census-control-internal','census-audit'];
  const supportingDocumentReview = ['view-supporting-documents','verify-supporting-documents'];
  const documentEncoding=['doc-receive','doc-review','doc-view'];
  const documentProcessing=['doc-verify','doc-approve','doc-prepare','doc-print','doc-pdf','doc-pay','doc-issue','doc-claim','doc-release','doc-reprint','doc-report'];
  const documentAdministration=['doc-configure','doc-exempt','doc-invalidate'];
  const ROLES = {
    super: { label: "System Administrator", perms: ["download-supporting-documents", ...supportingDocumentReview, ...censusEncoding, ...censusReview, ...censusManagement, "census-finalize", "census-reopen", "census-correct", "dashboard", "residents", "voters", "households", "families", "puroks", "properties", "businesses", "farmers", "special", "census", "life-events", "documents", "reports", "users", "audit", "system", "sensitive", "edit", "approve", "review-resident", "duplicates", "migration"] },
    admin: { label: "Barangay Admin", perms: [...supportingDocumentReview, ...censusEncoding, ...censusReview, ...censusManagement, "dashboard", "residents", "voters", "households", "families", "puroks", "properties", "businesses", "farmers", "special", "census", "life-events", "documents", "reports", "users", "audit", "system", "sensitive", "edit", "approve", "review-resident", "duplicates", "migration"] },
    secretary: { label: "Secretary", perms: [...supportingDocumentReview, ...censusEncoding, ...censusReview, "dashboard", "residents", "voters", "households", "families", "puroks", "properties", "businesses", "farmers", "special", "census", "life-events", "documents", "reports", "sensitive", "edit", "approve", "review-resident", "duplicates", "migration"] },
    staff: { label: "Staff", perms: [...censusEncoding, "dashboard", "residents", "voters", "households", "families", "puroks", "properties", "businesses", "farmers", "census", "life-events", "documents", "edit"] },
    official: { label: "Official", perms: ["dashboard", "reports"] },
  };
  ROLES.staff.perms.push(...documentEncoding);
  ROLES.official.perms.push('doc-report');
  for(const key of ['super','admin','secretary']) ROLES[key].perms.push(...documentEncoding,...documentProcessing);
  for(const key of ['super','admin']) ROLES[key].perms.push(...documentAdministration);
  const session = initialSession.session;
  const accountRole = (account) => account.roleKey || ({ Administrator: "admin", Secretary: "secretary", Official: "official" }[account.role] || "staff");
  const account = session?.accountId ? D.users.find(u => u.id === session.accountId && u.status === "Active") : null;
  const role = session?.accountId ? (account ? accountRole(account) : "") : session?.role || "";
  const usableSession = () => Boolean(session && Object.hasOwn(ROLES, role) &&
    (!session.accountId || account?.status === "Active" && accountRole(account) === role));
  const can = (p) => {
    if (!usableSession() || ["blotter", "voters", "farmers", "special"].includes(p)) return false;
    if(typeof p==='string'&&p.startsWith('doc-')){
      const current=access.read();
      if(current.status!=='active'||current.session.token!==session.token)return false;
    }
    const perm = p === "submissions" ? "residents" : p;
    return (account?.permissions || ROLES[role].perms).includes(perm);
  };
  const staffPermissions = user => user ? (user.permissions || ROLES[accountRole(user)]?.perms || []) : [];
  function canManageStaff() {
    const current = access.read();
    return current.status === "active" && current.session.token === session?.token && can("users");
  }
  function canChangeStaffGrant(permission, targetId, adding) {
    if (!canManageStaff() || (adding && targetId && targetId === account?.id)) return false;
    return can(permission) || (can("system") &&
      ["view-identifiable-minors", "export-identifiable-minors"].includes(permission));
  }
  function canIdentifyResident(record,output=false,asOf) {
    if(!record||!usableSession())return false;
    const workflow=B.residentWorkflow;
    return Boolean(workflow?.identifiableAgeAllowed(workflow.age(record.dob,asOf),can,output));
  }
  // Name shown in the workspace: the individual account, else the sign-in email (prototype), else the role.
  const nameFromEmail = (e) => (e || "").split("@")[0].split(/[._\-\s]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(" ");
  const me = { name: account?.name || nameFromEmail(session?.email), email: account?.email || session?.email || "", barangay: "" };
  // Each user can edit their own profile in Settings (saved on this device; backend: save to the user record).
  const profKey = () => `bims-profile:${(me.email || account?.id || role || "guest").toLowerCase()}`;
  const prof = store.get(profKey(), {}) || {};
  if (prof.name) me.name = prof.name;
  Object.assign(me, { photo: prof.photo || "", position: prof.position || "", phone: prof.phone || "", nickname: prof.nickname || "" });
  if (!me.name) me.name = ROLES[role]?.label || "";
  // Redraw every avatar and name of the signed-in user on the page (top bar, sidebar, greeting…).
  const refreshMe = () => {
    document.querySelectorAll("[data-me-av]").forEach((a) => { a.innerHTML = me.photo ? `<img src="${me.photo}" alt="">` : esc(initials(me.name)); });
    document.querySelectorAll("[data-me-name]").forEach((a) => { a.textContent = me.name; });
    document.querySelectorAll("[data-me-nick]").forEach((a) => { a.textContent = me.nickname || String(me.name).split(" ")[0]; });
  };
  const saveProf = (patch) => { const p = { ...(store.get(profKey(), {}) || {}), ...patch }; try { localStorage.setItem(profKey(), JSON.stringify(p)); return true; } catch { return false; } };
  const meAvatar = (cls = "") => `<span class="avatar ${cls}" data-me-av>${me.photo ? `<img src="${me.photo}" alt="">` : esc(initials(me.name))}</span>`;
  const meName = () => me.name || ROLES[role]?.label || "Public form";

  /* ---------- Barangay scope ----------
     One deployment is configured for one barangay. Cross-barangay views
     require a separately approved architecture and are not enabled here. */
  const HOME_BRGY = D.BARANGAY.name;
  // One isolated barangay per deployment. A future barangay re-use gets its
  // own configuration and database; this interface never switches tenants.
  const scope = HOME_BRGY;
  const multi = false;
  ["residents", "households", "families", "puroks", "properties", "rentals", "businesses", "farmers", "census", "lifeEvents", "documents", "incidents", "users"].forEach((k) => {
    if (Array.isArray(D[k])) D[k] = D[k].filter((x) => x.barangay === scope);
  });
  const brgyName = `Barangay ${scope}`;
  const brgyCol = () => [];
  const brgyFilter = () => [];
  const setScope = () => false;

  const NAV = [
    {group:"",items:[{k:"dashboard",t:"Dashboard",i:"layout-dashboard",href:"dashboard.html"}]},
    {group:"Resident Management",items:[
      {k:"residents",t:"Resident Records",i:"users",href:"residents.html"},
      {k:"submissions",t:"Resident Submissions",i:"clipboard-list",href:"submissions.html"},
      {k:"duplicates",t:"Duplicate Review",i:"copy",href:"duplicates.html"},
      {k:"life-events",t:"Life Events",i:"calendar-heart",href:"life-events.html"}]},
    {group:"Community Records",items:[
      {k:"households",t:"Households",i:"home",href:"households.html"},
      {k:"families",t:"Families",i:"users",href:"families.html"},
      {k:"properties",t:"Dwellings & Occupancy",i:"building-2",href:"properties.html"},
      {k:"puroks",t:"Puroks",i:"map-pin",href:"puroks.html"},
      {k:"businesses",t:"Businesses",i:"store",href:"businesses.html"}]},
    {group:"Census & Services",items:[
      {k:"census",t:"Census",i:"clipboard-list",href:"census.html"},
      {k:"documents",t:"Documents",i:"file-text",href:"documents.html"},
      {k:"reports",t:"Reports",i:"chart-column",href:"reports.html"}]},
    {group:"Administration",items:[
      {k:"migration",t:"Record Migration",i:"database-backup",href:"migration.html"},
      {k:"users",t:"Users & Permissions",i:"user-cog",href:"users.html"},
      {k:"audit",t:"Audit Logs",i:"shield-check",href:"audit.html"},
      {k:"system",t:"System Settings",i:"server-cog",href:"system.html"}]}
  ];

  /* ---------- Status → badge colour ---------- */
  const TONE = {
    green: ["Verified", "Registered", "Active", "Approved", "Issued", "Released", "Ready for Pickup", "Paid", "Exempt", "Operating", "Resolved", "Completed", "Current", "Success", "Synced", "Good Condition", "Owner-Occupied", "Valid", "Farmer", "Closed"],
    gold: ["Pending Review", "On Hold", "Unpaid", "Pending Verification", "Pending", "Under Review", "Submitted", "Unverified", "Needs Minor Repair", "For Mediation", "Ongoing", "Temporarily Closed", "Mediation Scheduled", "Recorded", "Warning", "Shared"],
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
    let redirecting = false;
    function checkSession(touch = false) {
      if (redirecting) return false;
      const current = access.read();
      if (current.status === "active" && current.session.token === session?.token && usableSession()) {
        if (touch) access.touch(current.session);
        return true;
      }
      const reason = current.status === "expired" || initialSession.status === "expired" ? "expired"
        : current.session?.token === session?.token && current.session ? "unavailable" : "required";
      if (reason === "unavailable") access.end();
      redirecting = true;
      document.body.replaceChildren();
      const next = location.pathname.split("/").pop() + location.search + location.hash;
      location.replace(access.login(reason, next));
      return false;
    }
    if (!checkSession(true)) return null;
    // Recheck cached pages after Back and prevent an expired session from acting.
    window.addEventListener("pageshow", () => checkSession());
    document.addEventListener("visibilitychange", () => { if (!document.hidden) checkSession(); });
    for (const event of ["click", "submit", "keydown"]) {
      document.addEventListener(event, e => {
        if (!checkSession(true)) { e.preventDefault(); e.stopImmediatePropagation(); }
      }, true);
    }
    setInterval(checkSession, 10000);

    document.title = o.page === "dashboard" ? "Barangay Information Management System" : `${o.tabTitle || o.title} · Barangay Information Management System`; // the browser tab always names the system (never the greeting)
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
        <a class="brand" href="dashboard.html">${seal()}<span><b>${esc(brgyName)}</b><small>BIMS · ${esc(D.BARANGAY.city || "")}</small></span></a>
        <nav class="nav">${navHTML}</nav>
        <div class="side-waves">${waves("side")}</div>
        <div class="side-foot">
          <div class="side-user">${meAvatar()}<span style="flex:1;min-width:0"><b data-me-name>${esc(me.name)}</b><small>${esc(R.label)}</small></span><button class="btn ghost sm icon" style="color:inherit" type="button" id="staffLogout" title="Log out" aria-label="Log out">${icon("log-out")}</button></div>
        </div>
      </aside>
      <div class="scrim" id="scrim"></div>
      <div class="main">
        <header class="top">
          <button class="btn ghost icon menu-btn" id="menuBtn" aria-label="Open navigation">${icon("menu")}</button>
          <button class="search-trigger" id="searchBtn" aria-label="Search">${icon("search")}<span>Search residents, requests, pages…</span><kbd class="kbd">Ctrl K</kbd></button>
          <div class="top-right">
            <div class="who" title="Signed in as ${esc(me.name)} (${esc(R.label)})">${meAvatar()}<span class="who-txt"><b data-me-name>${esc(me.name)}</b><small>${esc(R.label)}</small></span></div>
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
        <footer class="foot"><span>© ${new Date().getFullYear()} ${esc(brgyName)}${D.BARANGAY.city ? ", " + esc(D.BARANGAY.city) : ""}${D.BARANGAY.province ? ", " + esc(D.BARANGAY.province) : ""}</span><span>Local workspace · Fictional records only</span></footer>
      </div>
    </div>
    <div class="toasts" id="toasts" aria-live="polite"></div>`;

    // events
    const close = () => document.body.classList.remove("nav-open");
    $("#menuBtn").onclick = () => document.body.classList.add("nav-open");
    $("#scrim").onclick = close;
    $("#staffLogout").onclick = () => {
      redirecting = true;
      access.end();
      document.body.replaceChildren();
      location.replace(access.login("logout"));
    };
    $("#searchBtn").onclick = openPalette;
    $$("[data-back]").forEach((b) => (b.onclick = () => { const same = document.referrer && new URL(document.referrer, location.href).origin === location.origin && !/(login|staff-test)\.html/.test(document.referrer); if (same && history.length > 1) history.back(); else location.href = "dashboard.html"; }));
    $("#setBtn").onclick = openSettings;
    const reopen = sessionStorage.getItem("bims-reopen-settings");
    if (reopen) { sessionStorage.removeItem("bims-reopen-settings"); setTimeout(openSettings, 50); }
    const bell = $("#bellBtn");
    bell.onclick = (e) => { e.stopPropagation(); toggleBell(); };
    document.addEventListener("click", (e) => {
      if (!bell.parentElement.contains(e.target)) closeBell(bell);
    });
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); }
      if (e.key === "Escape") close();
    });
    window.addEventListener("online", () => toast("Browser is back online", "Offline synchronization is unavailable."));
    window.addEventListener("offline", () => toast("Browser is offline", "Offline submissions are unavailable.", "warn"));

    const page = $("#page");
    if (!allowed) {
      page.innerHTML = `<div class="panel"><div class="empty" style="padding:64px 20px">${icon("shield-x")}<h2>Access denied</h2><p style="max-width:52ch">${R.label} accounts don't have permission for ${esc(o.title.toLowerCase())}. Contact your system administrator if you need access.</p><a class="btn primary" href="dashboard.html">Go to dashboard</a></div></div>`;
      paint();
      return null;
    }
    return page;
  }

  /* ---------- Settings ----------
     One place for connection status, appearance, text size, motion and the
     account. Saved per user on this browser (backend: save to the user profile). */
  const prefKey = () => "bims-prefs"; // saved for this browser, like the theme
  const prefs = () => store.get(prefKey(), {}) || {};
  const setPref = (k, v) => { const p = prefs(); p[k] = v; store.set(prefKey(), p); document.documentElement.dataset[k] = v; };

  function setOffline(off) {
    store.set("bims-offline", off);
    $("#setBtn")?.classList.toggle("is-off", off);
    toast("Connection mode changed", "Offline synchronization is unavailable in this prototype.", "warn");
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
      title: "Settings", sub: "Saved in this browser.", drawer: true,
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
            <div class="field"><label>Email</label><input class="input" value="${esc(me.email || "Not set for this test session")}" disabled><span class="hint">Used to sign in. Ask the Barangay Admin to change it.</span></div>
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
          <div class="set-status ${off ? "off" : ""}" id="netState"><span class="dot"></span><span><b>${off ? "Offline" : "Online"}</b><small>${off ? "Offline mode selected" : "Online mode selected"}</small></span></div>
          ${sw("offSw", off, "Work offline", "A display mode only. Offline saving and syncing need the server and are not available yet.")}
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
      foot: `<button type="button" class="btn danger" id="setOut">${icon("log-out")}Sign out</button><button class="btn primary" data-close>Done</button>`,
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
      const next = { name: v.pfName.trim(), nickname: v.pfNick.trim(), position: v.pfPos.trim(), phone: v.pfPhone.trim(), photo };
      if (!saveProf(next)) { toast("Couldn't save your profile", "This browser's storage is full or blocked.", "err"); return; }
      Object.assign(me, next); refreshMe();
      toast("Profile saved", "Your name and photo are updated across the system.");
    };
    m.$("#pw2").onsubmit = (e) => {
      e.preventDefault(); if (!validate(m.$("#pw2"))) return;
      const v = formData(m.$("#pw2")), msg = m.$("#pwMsg");
      const bad = v.pwNew.length < 8 ? "The new password needs at least 8 characters." : v.pwNew !== v.pwCf ? "The new passwords don't match." : v.pwNew === v.pwCur ? "Choose a password different from your current one." : "";
      if (bad) { msg.innerHTML = `<div class="notice red">${icon("circle-x")}<span>${bad}</span></div>`; paint(); return; }
      msg.innerHTML = ""; m.$("#pw2").reset(); toast("Password checked", "Saving a new password needs the server. Nothing was stored in this browser.", "warn");
    };
    m.$$("[name=theme]").forEach((r) => r.onchange = () => setTheme(r.value)); // no reload, so drafts on the page are kept
    m.$$("[name=text]").forEach((r) => r.onchange = () => setPref("text", r.value));
    m.$("#setOut").onclick = () => { m.close(); $("#staffLogout")?.click(); };
    m.$("#motSw").onchange = (e) => setPref("motion", e.target.checked ? "reduce" : "full");
    m.$("#offSw").onchange = (e) => {
      const o = e.target.checked; setOffline(o);
      const s = m.$("#netState"); s.classList.toggle("off", o);
      s.querySelector("b").textContent = o ? "Offline" : "Online";
      s.querySelector("small").textContent = o ? "Offline mode selected" : "Online mode selected";
    };
  }

  function closeBell(bell) {
    const panel = bell.parentElement.querySelector(".pop");
    if (!panel) return;
    panel.remove();
    bell.setAttribute("aria-expanded", "false");
  }

  function toggleBell() {
    const bell = $("#bellBtn");
    const host = bell.parentElement;
    const ex = host.querySelector(".pop");
    if (ex) { closeBell(bell); return; }
    const p = document.createElement("div");
    p.className = "pop";
    p.innerHTML = `<div class="pop-h"><b>Notifications</b><button class="btn ghost sm" id="markRead">Mark all read</button></div><div class="list">${D.notifications.filter(n => NAV.some(group => group.items.some(item => item.href === n.href && can(item.k)))).map((n) => `<a class="list-item" href="${n.href}" style="text-decoration:none;color:inherit"><span class="ico">${icon(n.icon)}</span><span class="body">${n.text}<br><small class="muted">${n.when}</small></span></a>`).join("")}</div>`;
    host.appendChild(p);
    bell.setAttribute("aria-expanded", "true");
    paint();
    $("#markRead").onclick = () => { $(".pip")?.remove(); closeBell(bell); bell.focus(); };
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
  let modalTitleId = 0;
  function modal({ title, sub = "", body = "", foot = "", size = "", drawer = false, onOpen, onClose }) {
    const last = document.activeElement;
    const o = document.createElement("div");
    const headingId = "bims-modal-title-" + ++modalTitleId;
    o.className = `overlay${drawer ? " drawer" : ""}`;
    o.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="${headingId}"><div class="modal-h"><div><h2 id="${headingId}">${esc(title)}</h2>${sub ? `<p>${sub}</p>` : ""}</div><button class="btn ghost icon sm" data-close aria-label="Close">${icon("x")}</button></div><div class="modal-b">${body}</div>${foot ? `<div class="modal-f">${foot}</div>` : ""}</div>`;
    document.body.appendChild(o);
    document.body.style.overflow = "hidden";
    const close = () => {
      if(!o.isConnected)return;
      o.remove(); if (!$(".overlay")) document.body.style.overflow = "";
      last?.focus?.(); document.removeEventListener("keydown", onKey); onClose?.();
    };
    const onKey = (e) => {
      if (e.defaultPrevented || o !== $$(".overlay").at(-1)) return;
      if (e.key === "Escape") { close(); return; }
      if (e.key !== "Tab") return;
      const focusable = $$('a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]', o)
        .filter(element => element.tabIndex >= 0 && !element.matches(":disabled") &&
          !element.closest("[inert]") && element.getClientRects().length && getComputedStyle(element).visibility === "visible");
      const first = focusable[0], end = focusable.at(-1), current = document.activeElement;
      if (!first || (o.contains(current) && current !== (e.shiftKey ? first : end))) return;
      e.preventDefault();
      (e.shiftKey ? end : first).focus();
    };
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
      const m = modal({ title, size: "sm", onClose:()=>res(false), body: `<p>${text}</p>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn ${danger ? "danger" : "primary"}" id="cOk">${esc(ok)}</button>` });
      m.$("#cOk").onclick = () => { res(true); m.close(); };
    });
  }

  function protectPublicDraft() {
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    let dirty = false;
    let confirming = false;
    const mark = () => {
      if (!dirty) addEventListener("beforeunload", warn);
      dirty = true;
    };
    const clear = () => {
      dirty = false;
      removeEventListener("beforeunload", warn);
    };
    document.addEventListener("click", async event => {
      const link = event.target.closest("a[href]");
      if (!dirty || !link || link.download || link.target && link.target !== "_self" ||
          event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const destination = new URL(link.href);
      if (!["http:", "https:", "file:"].includes(destination.protocol) ||
          destination.origin === location.origin && destination.pathname === location.pathname && destination.search === location.search) return;
      event.preventDefault();
      if (confirming) return;
      confirming = true;
      const discard = await confirmBox({title:"Leave this form?",text:"Your unsaved answers will be discarded.",ok:"Discard and leave"});
      confirming = false;
      if (discard) {
        clear();
        location.assign(link.href);
      }
    });
    return {mark, clear};
  }

  /* ---------- Form builder ---------- */
  // field: {n:name,l:label,t:type,o:options,req,hint,span,v:value,sens:true,ph}
  function fields(list) {
    return list.map((f) => {
      if (f.sens && !can("sensitive")) return `<div class="field ${f.span ? "span-" + f.span : ""}"><span class="label">${esc(f.l)}</span>${locked("Restricted to authorized personnel")}</div>`;
      const id = `f_${f.n}`;
      const lab = `<label for="${id}">${esc(f.l)}${f.req ? '<span class="req" aria-hidden="true">*</span>' : f.optional && !/\(optional\)/i.test(f.l) ? '<span class="opt">optional</span>' : ""}</label>`;
      let ctl;
      const v = f.v ?? "";
      if (f.t === "multi") {
        const values = String(v).split("|").filter(Boolean);
        const choices = f.o.map(choice => `<label class="check" data-multi-option><input type="checkbox" value="${esc(choice)}"${values.includes(choice) ? " checked" : ""}><span>${esc(choice)}</span></label>`).join("");
        const selections = f.showSelections ? `<div class="workflow-selections" data-multi-selections aria-label="Selected ${esc(f.l.toLowerCase())}" role="group"${values.length ? "" : " hidden"}>
          ${f.o.map(choice => `<button type="button" class="btn sm" value="${esc(choice)}" aria-label="Remove ${esc(choice)}"${values.includes(choice) ? "" : " hidden"}>${esc(choice)} <span aria-hidden="true">×</span></button>`).join("")}</div>` : "";
        return `<div class="field ${f.span ? "span-" + f.span : ""}"><details class="workflow-multi" data-multi>
          <summary id="${id}_label">${esc(f.l)}${f.req ? '<span class="req" aria-hidden="true">*</span>' : ""} <span class="muted" data-multi-count>${values.length ? values.length + " selected" : "Choose options"}</span></summary>
          <input type="hidden" id="${id}" name="${f.n}" value="${esc(v)}">
          ${f.o.length > 8 ? `<input type="search" class="input" aria-label="Search ${esc(f.l)}" data-multi-search placeholder="Search options…">` : ""}
          <div class="workflow-multi-options" role="group" aria-labelledby="${id}_label">${choices}</div>
        </details>${selections}<span class="err">Check the selected options.</span></div>`;
      }
      if (f.t === "select") ctl = `<select class="input" id="${id}" name="${f.n}"${f.req ? " required" : ""}${f.choiceFeedback ? ` aria-describedby="${id}_choices"` : ""}><option value="">Select…</option>${f.o.map((x) => `<option value="${esc(x)}"${x === v ? " selected" : ""}>${esc(f.labels && Object.hasOwn(f.labels,x) ? f.labels[x] : shortPurok(x))}</option>`).join("")}</select>`;
      else if (f.t === "textarea") ctl = `<textarea class="input" id="${id}" name="${f.n}" placeholder="${esc(f.ph || "")}"${f.req ? " required" : ""}>${esc(v)}</textarea>`;
      else if (f.t === "chips") return `<div class="field ${f.span ? "span-" + f.span : ""}" role="group" aria-labelledby="${id}_l"><span class="label" id="${id}_l">${esc(f.l)}${f.optional ? '<span class="opt">optional</span>' : ""}</span><div class="chips">${f.o.map((x, i) => `<label class="chip-opt"><input type="radio" name="${f.n}" value="${esc(x)}"${x === v ? " checked" : ""}><span>${esc(x)}</span></label>`).join("")}</div>${f.hint ? `<span class="hint">${f.hint}</span>` : ""}</div>`;
      else if (f.t === "check") return `<label class="check ${f.span ? "span-" + f.span : ""}"><input type="checkbox" id="${id}" name="${f.n}"${v ? " checked" : ""}><span>${esc(f.l)}${f.req ? '<span class="req" aria-hidden="true">*</span>' : ""}</span>${f.req ? '<span class="err">This response is required.</span>' : ""}</label>`;
      else ctl = `<input class="input" id="${id}" name="${f.n}" type="${f.t || "text"}" value="${esc(v)}" placeholder="${esc(f.ph || "")}"${f.req ? " required" : ""}${f.readOnly ? " readonly" : ""}${f.t === "tel" && !f.workflowPhone ? ' inputmode="numeric" pattern="09[0-9]{9}"' : ""}>`;
      return `<div class="field ${f.span ? "span-" + f.span : ""}">${lab}${ctl}${f.hint ? `<span class="hint">${f.hint}</span>` : ""}${f.choiceFeedback ? `<span class="hint" id="${id}_choices" data-choice-feedback role="status"></span>` : ""}<span class="err">${esc(f.err || (f.t === "tel" ? "Enter an 11-digit mobile number starting with 09." : "This field is required."))}</span></div>`;
    }).join("");
  }
  const liveValidation = new WeakSet();
  const invalidField = el => !el.disabled && (
    (el.required && !el.value.trim()) || el.validity?.badInput || el.validity?.typeMismatch || el.validity?.patternMismatch
  );
  function markField(el, bad, message) {
    const field = el.closest(".field,.check,.declaration");
    const error = field?.querySelector(".err");
    const proxy = el.closest(".cs")?.querySelector(".cs-btn") || el.closest("[data-multi]")?.querySelector("summary");
    field?.classList.toggle("invalid", bad);
    if (message && error) {
      error.dataset.defaultError ??= error.textContent;
      error.textContent = message;
    } else if (!bad && error?.dataset.defaultError) {
      error.textContent = error.dataset.defaultError;
    }
    if (error && el.id) error.id ||= el.id + "_error";
    for (const input of [el, proxy].filter(Boolean)) {
      if (!bad && input===proxy) input.removeAttribute("aria-invalid");
      else input.setAttribute("aria-invalid", String(bad));
      if (error?.id) {
        const described = new Set((input.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean));
        if (bad) described.add(error.id); else described.delete(error.id);
        if (described.size) input.setAttribute("aria-describedby", [...described].join(" "));
        else input.removeAttribute("aria-describedby");
      }
    }
  }
  function validate(root) {
    const inputs = $$("[required], input[pattern], input[type=email]", root);
    let first = null;
    for (const el of inputs) {
      const bad = Boolean(invalidField(el));
      liveValidation.add(el);
      markField(el, bad);
      if (bad) first ||= el;
    }
    first?.focus();
    return !first;
  }
  for (const event of ["input", "change", "bims:sync"]) {
    document.addEventListener(event, ({ target }) => {
      if (liveValidation.has(target)) markField(target, Boolean(invalidField(target)));
    }, true);
  }
  const formData = (root) => { const o = {}; $$("input,select,textarea", root).forEach((el) => { if (!el.name) return; if (el.type === "radio") { if (el.checked) o[el.name] = el.value; } else if (el.type === "checkbox") o[el.name] = el.checked; else o[el.name] = el.value; }); return o; };

  /* ---------- Stats & bars ---------- */
  function stat({ l, v, i = "users", tone = "", d = "", link }) {
    const allowed = link && /^[a-z-]+$/.test(link.page) && can(link.page) && (!link.permission || can(link.permission));
    const params = allowed ? new URLSearchParams(Object.entries(link.query || {}).filter(([, value]) => value !== "" && value != null)).toString() : "";
    const href = allowed ? link.page + ".html" + (params ? "?" + params : "") + (link.fragment ? "#" + encodeURIComponent(link.fragment) : "") : "";
    const body = `<div class="k"><span class="ico">${icon(i)}</span><span>${esc(l)}</span>${href ? `<span class="stat-arrow" aria-hidden="true">${icon("chevron-right")}</span>` : ""}</div><div class="v">${typeof v === "number" ? num(v) : esc(v)}</div>${d ? `<div class="d">${d}</div>` : ""}`;
    return href ? `<a class="stat stat-link ${tone}" href="${esc(href)}">${body}</a>` : `<div class="stat ${tone}">${body}</div>`;
  }
  const bars = (rows, color = "var(--blue)") => { const max = Math.max(...rows.map((r) => r.v), 1); return `<div class="bars">${rows.map((r) => `<div class="bar-row"><span title="${esc(r.l)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.l)}</span><span class="t"><i data-w="${(r.v / max) * 100}" style="background:${r.c || color}"></i></span><span class="n">${num(r.v)}</span></div>`).join("")}</div>`; };
  const growBars = (root = document) => requestAnimationFrame(() => $$(".bar-row .t i[data-w]", root).forEach((i) => (i.style.width = i.dataset.w + "%")));
  const stackbar = (parts) => { const t = parts.reduce((a, p) => a + p.v, 0) || 1; return `<div class="stackbar" role="img" aria-label="${parts.map((p) => `${p.l} ${p.v}`).join(", ")}">${parts.map((p) => `<i style="width:${(p.v / t) * 100}%;background:${p.c}" title="${esc(p.l)}: ${p.v}"></i>`).join("")}</div><div class="legend" style="margin-top:10px">${parts.map((p) => `<span style="--c:${p.c}">${esc(p.l)} <b style="color:var(--ink)">${num(p.v)}</b></span>`).join("")}</div>`; };
  const countBy = (arr, fn) => arr.reduce((m, x) => { const k = typeof fn === "function" ? fn(x) : x[fn]; m[k] = (m[k] || 0) + 1; return m; }, {});
  const person = (name, sub) => `<div class="person"><span class="avatar blue">${initials(name)}</span><span><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span></div>`;
  const shortPurok = p => window.BIMS_CONFIG?.purokLabel?.(p ?? "\u2014") ?? p ?? "\u2014";
  const matchesPurok = (value, query) => {
    const code = window.BIMS_CONFIG?.purokCode?.(value);
    if (!code) return false;
    const requested = window.BIMS_CONFIG.purokCode(query);
    return requested ? code === requested : [code, shortPurok(code)].some(label => label.toLowerCase().includes(query));
  };

  /* ---------- Chart.js theme ---------- */
  function chart(canvas, cfg) {
    if (!window.Chart) return null;
    Chart.defaults.font.family = "Instrument Sans, system-ui, sans-serif";
    Chart.defaults.font.size = 12.5;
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
  const paletteNames = ["navy", "steel", "teal", "amber", "rust", "green", "orange", "grey"];
  const PALETTE_VARS = paletteNames.map(name => `var(--c-${name})`);
  // Resolve CSS tokens for canvas and the temporary light-theme report export.
  const refreshColors = () => {
    for (const name of [...paletteNames, "deep"]) C[name] = cssColor(`--c-${name}`);
    C.panel = cssColor("--panel");
    PALETTE.splice(0, PALETTE.length, ...paletteNames.map(name => C[name]));
    if (window.Chart) {
      Chart.defaults.color = cssColor("--muted");
      Chart.defaults.borderColor = cssColor("--line");
    }
  };
  applyTheme();
  refreshColors();
  systemTheme.addEventListener?.("change", () => {
    if (appearance === "system") refreshThemeCharts();
  });

  /* ---------- Data table ---------- */
  // cols: [{k, l, r:(row)=>html, sort:true, cls, lead:true, hide:'sm'}]
  function table(mount, o) {
    const st = { q: "", f: {}, tab: o.tabs ? o.tabs.v || "All" : null, sort: o.sort || null, dir: o.dir || 1, page: 1, size: o.pageSize || 10, rows: o.rows, puroks: [], from: "", to: "" };
    const filters = o.filters || [];

    const puroks = o.puroks || [];
    const period = o.dateRange;
    const dateValue = value => /^\d{4}-\d{2}-\d{2}$/.test(value || "") ? value : "";
    const invalidPeriod = () => st.from && st.to && st.from > st.to;

    if (o.summaryFilters) {
      const params = new URLSearchParams(location.search);
      for (const filter of filters) {
        const raw = params.get(filter.k);
        const value = filter.k === "purok" ? window.BIMS_CONFIG?.purokCode?.(raw) || raw : raw;
        if (filter.o.includes(value)) st.f[filter.k] = value;
      }
      if (o.tabs?.o.includes(params.get(o.tabs.k))) st.tab = params.get(o.tabs.k);
    }
    const sortChoices=o.sortChoices||[];
    const stateKey=o.returnState&&`bims-table:${account?.id||role}:${o.returnState}`;
    const history=window.history;
    const saved=stateKey&&history?.state?.[stateKey];
    if(saved){
      st.q=typeof saved.q==="string"?saved.q:"";
      for(const filter of filters) if(filter.o.includes(saved.f?.[filter.k]))st.f[filter.k]=saved.f[filter.k];else delete st.f[filter.k];
      if(saved.tab==="All"||o.tabs?.o.includes(saved.tab))st.tab=saved.tab;
      if(o.cols.some(column=>column.k===saved.sort&&column.sort!==false))st.sort=saved.sort;
      st.dir=saved.dir===-1?-1:1;
      st.page=Number.isSafeInteger(saved.page)?Math.max(1,saved.page):1;
      st.puroks=puroks.filter(value=>Array.isArray(saved.puroks)&&saved.puroks.includes(value));
      if(st.puroks.length)delete st.f.purok;
      if(period){st.from=dateValue(saved.from);st.to=dateValue(saved.to);}
    }
    function remember(){
      if(!stateKey||!history)return;
      const value={q:st.q,f:st.f,tab:st.tab,sort:st.sort,dir:st.dir,page:st.page,puroks:st.puroks,from:st.from,to:st.to};
      if(JSON.stringify(history.state?.[stateKey])!==JSON.stringify(value))history.replaceState({...history.state,[stateKey]:value},"");
    }


    const puroksHTML=puroks.length?'<details class="table-puroks"><summary class="btn">Select multiple puroks</summary>'+
      '<div class="table-purok-panel"><input type="search" class="input" aria-label="Search puroks" placeholder="Search puroks">'+
      '<div class="workflow-actions"><button type="button" class="btn sm" data-purok-command="all">Select all</button>'+
      '<button type="button" class="btn sm" data-purok-command="clear">Clear selection</button></div>'+
      '<p class="small muted" data-purok-status aria-live="polite"></p><fieldset><legend>Include puroks</legend>'+puroks.map(value=>
      '<label class="check"><input type="checkbox" data-table-purok value="'+esc(value)+'"'+(st.puroks.includes(value)?' checked':'')+'><span>'+esc(shortPurok(value))+'</span></label>').join('')+
      '</fieldset></div></details>':'';
    const datesHTML=period?'<div class="table-dates"><label>'+esc(period.label)+' from <input class="input" type="date" data-table-date="from" value="'+esc(st.from)+'"></label>'+
      '<label>'+esc(period.label)+' through <input class="input" type="date" data-table-date="to" value="'+esc(st.to)+'"></label><small data-date-issue role="status"></small></div>':'';
    const sortHTML=sortChoices.length?'<select class="input" aria-label="'+esc(o.sortLabel||'Sort submissions')+'" data-sort-choice>'+sortChoices.map(([key,dir,label])=>'<option value="'+key+':'+dir+'">'+esc(label)+'</option>').join('')+'</select>':'';
    const tabsHTML = o.tabs ? `<div class="tabs" role="tablist">${["All", ...o.tabs.o].map((t) => `<button role="tab" data-tab="${esc(t)}">${esc(t)} <span class="c"></span></button>`).join("")}</div>` : "";
    const scrollRegion = o.scrollLabel ? ` role="region" aria-label="${esc(o.scrollLabel)}" tabindex="0"` : "";
    const searchHTML = o.search !== false ? `<div class="input-icon">${icon("search")}<input class="input" type="search" placeholder="${esc(o.ph || "Search…")}" aria-label="Search table" data-q></div>` : "";
    const filterHTML = filters.map(f => {
      const select = `<select class="input" data-f="${f.k}" aria-label="${esc(f.l)}"><option value="">${o.groupControls ? "All" : esc(f.l) + ": all"}</option>${f.o.map(x => `<option value="${esc(x)}"${x === st.f[f.k] ? " selected" : ""}>${esc(shortPurok(x))}</option>`).join("")}</select>`;
      return o.groupControls ? `<div class="table-filter"><span aria-hidden="true">${esc(f.l)}</span>${select}</div>` : select;
    }).join("");
    const toolsHTML = o.tools || "";
    const toolbar = o.groupControls
      ? `<div class="toolbar toolbar-grouped">
          <div class="table-search-sort">${searchHTML}${sortHTML}</div>
          <div class="table-filter-grid">${filterHTML}</div>
          <div class="table-dates-actions">${datesHTML}${toolsHTML ? `<div class="workflow-actions">${toolsHTML}</div>` : ""}</div>
          ${puroksHTML}
        </div>`
      : `<div class="toolbar">${searchHTML}${filterHTML}${puroksHTML}${datesHTML}${sortHTML}<span class="spacer"></span>${toolsHTML}</div>`;
    mount.innerHTML = `${tabsHTML}${toolbar}<div class="table-wrap"${scrollRegion}><table class="t${o.keepColumns ? "" : " stack"}"><thead><tr>${o.cols.map((c) => `<th${c.sort !== false ? ` data-sort="${c.k}" tabindex="0" aria-sort="none"` : ""} class="${c.cls || ""}" scope="col">${esc(c.heading || c.l)}${c.sort !== false ? `<span class="arr">↕</span>` : ""}</th>`).join("")}</tr></thead><tbody></tbody></table></div><div class="pager"></div>`;
    const tb = $("tbody", mount), pg = $(".pager", mount), sortControl = $("[data-sort-choice]", mount);
    const search=$("[data-q]",mount);
    if(saved&&search)search.value=st.q;
    const region = o.scrollLabel ? $('.table-wrap', mount) : null;
    region?.addEventListener('keydown', event => {
      if (event.target !== region || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || region.scrollWidth <= region.clientWidth) return;
      event.preventDefault();
      region.scrollLeft += event.key === 'ArrowRight' ? 80 : -80;
    });

    const purokPicker=$(".table-puroks",mount);
    function updatePurokLabel() {
      if(!purokPicker)return;
      $("summary",purokPicker).textContent=st.puroks.length?st.puroks.length+(st.puroks.length===1?" purok selected":" puroks selected"):"Select multiple puroks";
      $("[data-purok-status]",purokPicker).textContent=st.puroks.length?st.puroks.map(shortPurok).join(", "):"Use these checkboxes or the single-purok filter.";
    }
    if(purokPicker){
      const anchor=$("summary",purokPicker),searchPuroks=$('input[type="search"]',purokPicker);
      const checks=$$("[data-table-purok]",purokPicker);
      purokPicker.addEventListener("toggle",()=>{
        if(purokPicker.open)searchPuroks.focus({preventScroll:true});
      });
      searchPuroks.addEventListener("input",()=>{
        const query=searchPuroks.value.trim().toLowerCase();
        for(const check of checks)check.closest("label").hidden=!matchesPurok(check.value, query);
      });
      purokPicker.addEventListener("click",event=>{
        const command=event.target.closest("[data-purok-command]");
        if(!command)return;
        for(const check of checks)check.checked=command.dataset.purokCommand==="all";
        checks[0]?.dispatchEvent(new Event("change",{bubbles:true}));
      });
      purokPicker.addEventListener("keydown",event=>{
        if(event.key!=="Escape"||!purokPicker.open)return;
        event.preventDefault();event.stopPropagation();purokPicker.open=false;anchor.focus({preventScroll:true});
      });
    }
    let searchTimer,displayed,lastScope=null;
    // Purok scope: the single purok filter and/or the multi-purok picker. Summary cards
    // (o.onScope) and tab counts follow it, so choosing a purok updates every count.
    const purokKey=o.purokKey||"purok";
    const inPurok=r=>(!st.puroks.length||st.puroks.includes(r[purokKey]))&&(!st.f[purokKey]||String(r[purokKey])===st.f[purokKey]);
    const selectedPuroks=()=>st.f[purokKey]?[st.f[purokKey]]:[...st.puroks];
    const match = (r) => {
      if(st.puroks.length&&!st.puroks.includes(r.purok))return false;
      if(period&&(st.from||st.to)){
        const date=dateValue(r[period.k]);
        if(!date||st.from&&date<st.from||st.to&&date>st.to)return false;
      }
      if (st.tab && st.tab !== "All" && r[o.tabs.k] !== st.tab) return false;
      for (const { k, test } of filters) {
        const value = st.f[k];
        if (value && !(test ? test(r, value) : String(r[k]) === value)) return false;
      }
      if (st.q) { const q = st.q; return (o.keys || Object.keys(r)).some((k) => (window.BIMS_CONFIG?.purokCode?.(r[k]) ? matchesPurok(r[k], q) : String(r[k] ?? "").toLowerCase().includes(q))); }
      return true;
    };
    function filteredRows() {
      const rows=invalidPeriod()?[]:st.rows.filter(match);
      const compare=o.cols.find(column=>column.k===st.sort)?.compare;
      if(compare)rows.sort((a,b)=>compare(a,b,st.dir));
      else if (st.sort) rows.sort((a, b) => { const x = a[st.sort], y = b[st.sort]; return (typeof x === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? ""))) * st.dir; });
      return rows;
    }
    function render() {
      clearTimeout(searchTimer);searchTimer=undefined;
      const rows = filteredRows();
      const scoped = st.rows.filter(inPurok);

      if(o.tabs){
        for(const b of $$("[data-tab]",mount)){
          const selected=b.dataset.tab===st.tab;
          b.classList.toggle("on",selected);b.setAttribute("aria-selected",String(selected));b.tabIndex=selected?0:-1;
          b.querySelector(".c").textContent=scoped.filter(row=>b.dataset.tab==="All"||row[o.tabs.k]===b.dataset.tab).length;
          if(selected){
            const container=b.parentElement,outer=container.getBoundingClientRect(),inner=b.getBoundingClientRect();
            if(inner.left<outer.left)container.scrollLeft+=inner.left-outer.left;
            if(inner.right>outer.right)container.scrollLeft+=inner.right-outer.right;
          }
        }
      }

      const pages = Math.max(1, Math.ceil(rows.length / st.size));
      st.page = Math.min(st.page, pages);
      remember();
      const offset=(st.page-1)*st.size;
      const slice=rows.slice(offset,offset+st.size);
      displayed={rows,slice,offset};
      updatePurokLabel();
      const dateIssue=$("[data-date-issue]",mount);
      if(dateIssue)dateIssue.textContent=invalidPeriod()?"The start date must be on or before the end date.":"";
      const emptyTitle = st.rows.length ? o.noMatchesTitle || "No matching records" : o.emptyTitle || "No records yet";
      const emptyHint = st.rows.length ? "Try a different search or clear the filters." : o.emptyHint;
      tb.innerHTML = slice.length ? slice.map((r, i) => `<tr${o.onRow ? ` class="click" tabindex="0" data-i="${st.rows.indexOf(r)}"` : ""}>${o.cols.map((c) => `<td data-l="${esc(c.l)}" class="${c.cls || ""}${c.lead ? " lead" : ""}${c.hide ? " hsm" : ""}"><span class="cv">${c.r ? c.r(r) : esc(shortPurok(r[c.k]))}</span></td>`).join("")}</tr>`).join("")
        : `<tr><td colspan="${o.cols.length}" data-empty><div class="empty">${icon("search-x")}<b>${esc(emptyTitle)}</b>${emptyHint ? `<span>${esc(emptyHint)}</span>` : ""}</div></td></tr>`;
      const from = rows.length ? (st.page - 1) * st.size + 1 : 0;
      pg.innerHTML = `<span>Showing ${from}–${Math.min(st.page * st.size, rows.length)} of ${num(rows.length)}</span><span class="pg"><button class="btn sm" data-p="-1" ${st.page <= 1 ? "disabled" : ""} aria-label="Previous page">${icon("chevron-left")}</button><span style="align-self:center;padding:0 6px">Page ${st.page} of ${pages}</span><button class="btn sm" data-p="1" ${st.page >= pages ? "disabled" : ""} aria-label="Next page">${icon("chevron-right")}</button></span>`;
      $$("th[data-sort] .arr", mount).forEach((a) => { const header=a.parentElement,k=header.dataset.sort; header.setAttribute('aria-sort',st.sort===k?(st.dir>0?'ascending':'descending'):'none'); a.textContent = st.sort === k ? (st.dir > 0 ? "↑" : "↓") : "↕"; a.style.opacity = st.sort === k ? 1 : 0.4; });
      if(sortControl){
        sortControl.value=st.sort+':'+st.dir;
        sortControl.dispatchEvent(new Event('bims:sync'));
      }
      if(o.onScope){
        const key=JSON.stringify([selectedPuroks(),st.rows.length]);
        if(key!==lastScope){lastScope=key;o.onScope(scoped,selectedPuroks());}
      }
      if(o.onResults){
        const filtered=Boolean(st.q||st.from||st.to||st.puroks.length||Object.values(st.f).some(Boolean)||(st.tab&&st.tab!=="All"));
        o.onResults(rows.length,filtered);
      }
      paint();
    }
    mount.addEventListener('input',e=>{
      if(!e.target.matches('[data-q]'))return;
      st.q=e.target.value.trim().toLowerCase();
      st.page=1;
      clearTimeout(searchTimer);
      if(o.searchDelay)searchTimer=setTimeout(render,o.searchDelay);
      else render();
    });
    sortControl?.addEventListener('change',()=>{
      const choice=sortChoices.find(([key,dir])=>key+':'+dir===sortControl.value);
      if(!choice)return;
      [st.sort,st.dir]=choice;
      st.page=1;
      render();
    });
    mount.addEventListener("change", e => {
      const control=e.target;
      if(control.matches("[data-table-purok]")){
        st.puroks=$$("[data-table-purok]:checked",mount).map(input=>input.value);
        if(st.puroks.length){
          delete st.f.purok;
          const single=$(`[data-f="purok"]`,mount);
          if(single){single.value="";single.dispatchEvent(new Event("bims:sync"));}
        }
      }else if(control.matches("[data-table-date]")){
        st[control.dataset.tableDate]=dateValue(control.value);
      }else if(control.matches("[data-f]")){
        const key=control.dataset.f;st.f[key]=control.value;
        if(key==="purok"){
          st.puroks=[];$$("[data-table-purok]",mount).forEach(input=>input.checked=false);
        }
      }else return;
      st.page=1;render();
    });
    mount.addEventListener("click", (e) => {
      const t = e.target.closest("[data-tab]"); if (t) { st.tab = t.dataset.tab; st.page = 1; render(); return; }
      const s = e.target.closest("th[data-sort]"); if (s) { const k = s.dataset.sort; st.dir = st.sort === k ? -st.dir : 1; st.sort = k; if(sortControl)st.page=1; render(); return; }
      const p = e.target.closest("[data-p]"); if (p) { st.page += +p.dataset.p; render(); return; }
      if(e.target.closest("a"))remember();
      if (e.target.closest("a,button,input,select")) return;
      const tr = e.target.closest("tr[data-i]"); if (tr && o.onRow) o.onRow(st.rows[+tr.dataset.i]);
    });
    mount.addEventListener("keydown", (e) => {
      if(e.target.matches("[role=tab][data-tab]")&&["ArrowLeft","ArrowRight","Home","End"].includes(e.key)){
        const tabs=$$("[data-tab]",e.target.parentElement);
        const position=tabs.indexOf(e.target);
        const index=e.key==="Home"?0:e.key==="End"?tabs.length-1:(position+(e.key==="ArrowLeft"?-1:1)+tabs.length)%tabs.length;
        e.preventDefault();tabs[index].click();tabs[index].focus({preventScroll:true});return;
      }
      if (e.target.matches("th[data-sort]") && ["Enter"," "].includes(e.key)) { e.preventDefault(); e.target.click(); return; }
      const tr = e.target.closest("tr[data-i]");
      if (tr && e.target === tr && e.key === "Enter" && o.onRow) {
        e.preventDefault();
        o.onRow(st.rows[+tr.dataset.i]);
      }
    });
    render();

    function listing(scope) {
      if(searchTimer)render();
      if(invalidPeriod())return null;
      const {rows,slice,offset}=displayed;
      const details=filters.filter(filter=>st.f[filter.k]).map(filter=>[filter.l,st.f[filter.k]]);
      if(st.puroks.length)details.push(["Puroks",st.puroks.map(shortPurok).join(", ")]);
      if(st.tab&&st.tab!=="All")details.push(["View",st.tab]);
      if(st.q)details.push(["Search","Applied"]);
      if(period&&(st.from||st.to))details.push([period.label,(st.from||"Any start")+" through "+(st.to||"Any end")]);
      if(st.sort){
        const sort=sortChoices.find(([key,dir])=>key===st.sort&&dir===st.dir);
        details.push(["Sort",sort?.[2]||(o.cols.find(column=>column.k===st.sort)?.l||st.sort)+(st.dir===1?" ascending":" descending")]);
      }
      return {rows:scope==="page"?slice:rows,total:rows.length,offset:scope==="page"?offset:0,page:st.page,details};
    }
    return { render, listing, filteredRows, set(rows) { st.rows = rows; lastScope = null; render(); }, state: st };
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
      const asOf=B.residentWorkflow?.philippineToday();
      const res = q && can("residents") ? D.residents.filter((r) => (`${r.first} ${r.middle} ${r.last} ${r.id}`.toLowerCase().includes(q) || matchesPurok(r.purok,q))&&canIdentifyResident(r,false,asOf)).slice(0, 6).map((r) => ({ t: U.fullName(r), i: "user", href: `residents.html#${r.id}`, s: `${r.id} · ${shortPurok(r.purok)}` })) : [];
      const documentState=q&&can('documents')&&can('doc-view')?B.residentWorkflow?.read():null;
      const docs = documentState ? D.documents.filter(d=>`${d.id} ${d.publicReference||''} ${d.ref} ${d.name}`.toLowerCase().includes(q)&&
        B.residentWorkflow.documentPartiesAllowed(d,documentState)).slice(0,4)
        .map(d=>({t:`${d.type} — ${d.name}`,i:"file-text",href:`documents.html#${d.id}`,s:d.publicReference||d.id})) : [];
      const hh = q && can("households") ? D.households.map(h=>({h,label:canIdentifyResident(U.byId[h.head],false,asOf)?h.headName+' household':'Household'}))
        .filter(({h,label})=>`${h.id} ${label}`.toLowerCase().includes(q)).slice(0,3)
        .map(({h,label})=>({t:label,i:"home",href:`households.html#${h.id}`,s:h.id})) : [];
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

  /* ---------- Personnel sample documents ---------- */
  function clearanceHold(document, resident) {
    if (document.type !== "Barangay Clearance" && document.typeId !== "clearance") return "";
    const workflow = B.residentWorkflow;
    const recordedIssue = ["Ready for Pickup", "Released", "Issued"].includes(document.status);
    const referenceDate = document.issued || (recordedIssue ? "" : workflow?.philippineToday());
    const years = workflow?.age(resident?.dob, referenceDate);
    return Number.isFinite(years) && years >= 18 ? "" :
      "Barangay Clearance is on hold for this resident. Confirm age and the applicable wording or eligibility with the barangay office before issuance.";
  }

  function sampleSource(doc,grant,reprint=false) {
    const workflow=B.residentWorkflow, state=workflow?.read();
    const current=state?.documents[doc.id]||D.documents.find(row=>row.id===doc.id);
    if(!workflow||!current||!can('doc-view')||grant&&!can(grant)||
        (current.revision||0)!==(doc.revision||0)||!workflow.documentPartiesAllowed(current,state,Boolean(grant)))
      throw Error('Document view or output permission is required.');
    const resident=U.byId[current.resident];
    const held=clearanceHold(current,current.issuance?.person||resident||current.subject);
    if(held)throw Error(held);
    if(grant&&(current.invalidation||current.issuance&&(!reprint||!can('doc-reprint')||
      current.events?.at(-1)?.action!=='reprint'||B.docFlow.validity(current,workflow.philippineToday())==='Expired')))
      throw Error('Record an authorized reprint of a valid issued document before generating another copy.');
    if(current.typeId&&!current.draft&&!current.issuance)throw Error('Prepare the sample document before opening it.');
    return {current,resident};
  }
  function documentSampleRecord(doc,_resident,grant,reprint=false) {
    const {current,resident}=sampleSource(doc,grant,reprint);
    const p=current.issuance||current.draft||{
      name:resident?U.fullName(resident):current.name,purok:resident?.purok||current.purok,
      address:[resident?.house,resident?.street].filter(Boolean).join(' '),type:current.type,purpose:current.purpose,
      templateText:'Provisional legacy sample. Original issued-document content may be unavailable.',
      signatory:'Authorized signatory (sample designation)'
    };
    return {title:p.type,filename:'Sample-'+(current.issuance?.control||current.publicReference||current.id),
      metadata:[['Document marking','SAMPLE — NOT FOR OFFICIAL USE'],
        ['Record',current.issuance?B.docFlow.validity(current,B.residentWorkflow.philippineToday()):'UNISSUED COPY'],
        ['Request reference',current.publicReference||current.id],
        ...(current.issuance?[['Control number',p.control],['Issuance date',fmtDate(p.date)],['Template version',p.configurationVersion]]:[])],
      note:p.templateText,sections:[{title:'Document information',fields:[['Document subject',p.name],['Address',p.address],
        ['Purok',window.BIMS_CONFIG?.purokLabel?.(p.purok)||p.purok],['Purpose',p.purpose],
        ...(p.age==null?[]:[['Age at preparation or issuance',p.age]]),
        ...(p.business?[['Verified business',p.business]]:[])]},
        {title:'Sample signatory designation',fields:[['Designation',p.signatory]]}]};
  }
  function certificate(doc,resident) {
    try {return B.workspaceUI.printableMarkup(documentSampleRecord(doc,resident));}
    catch(error){return '<p class="notice" role="status">'+esc(error.message)+'</p>';}
  }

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
  async function documentPdf(doc,resident,{reprint=false}={}) {
    documentSampleRecord(doc,resident,'doc-pdf',reprint);
    const {jsPDF}=await loadJsPDF();
    const record=documentSampleRecord(doc,resident,'doc-pdf',reprint);
    if(!window.BIMS_SEAL_PNG)throw Error('The existing barangay seal could not be loaded.');
    const pdf=new jsPDF({unit:'mm',format:'a4'});
    const left=18,width=174,bottom=275;
    let y=0;
    pdf.setProperties({title:record.title+' — sample',subject:record.filename,creator:'BIMS'});
    function heading(){
      pdf.setFillColor(255);pdf.rect(0,0,210,297,'F');
      pdf.addImage(window.BIMS_SEAL_PNG,'PNG',left,15,20,20);
      pdf.setFont('helvetica','bold');pdf.setFontSize(10);pdf.setTextColor(20,65,39);
      pdf.text('Barangay Southern Davao, Panabo City',44,23);
      pdf.text('SAMPLE — NOT FOR OFFICIAL USE',44,31);
      pdf.setDrawColor(183,156,96);pdf.line(left,39,left+width,39);y=49;
    }
    function line(text,size=10,bold=false){
      pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(size);pdf.setTextColor(24,38,29);
      const lines=pdf.splitTextToSize(String(text),width);
      for(const value of lines){
        if(y>bottom){pdf.addPage();heading();pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(size);pdf.setTextColor(24,38,29);}
        pdf.text(value,left,y);y+=size>=14?7:5;
      }
    }
    heading();
    line(record.title,16,true);
    for(const [label,value] of record.metadata.slice(1))line(label+': '+value);
    y+=4;line(record.note);y+=4;
    for(const section of record.sections){
      line(section.title,12,true);
      for(const [label,value] of section.fields)if(value!==undefined&&value!=='')line(label+': '+value);
      y+=4;
    }
    for(let i=1;i<=pdf.getNumberOfPages();i++){
      pdf.setPage(i);pdf.setFontSize(8);
      pdf.text('Page '+i+' of '+pdf.getNumberOfPages(),192,286,{align:'right'});
    }
    return pdf.output('blob');
  }
  async function downloadDocPdf(doc,resident,button,options) {
    if(button?.disabled)return false;
    if(button)button.disabled=true;
    try {
      const file=await documentPdf(doc,resident,options);
      const name=documentSampleRecord(doc,resident,'doc-pdf',options?.reprint).filename;
      await saveFile(file,name.replace(/[^A-Za-z0-9 _.-]/g,'')+'.pdf');
      return true;
    }catch(error){toast('PDF unavailable',error.message,'err');return false;}
    finally{if(button)button.disabled=false;}
  }

  /* ---------- Public service navigation ---------- */
  const publicPage=location.pathname.split('/').at(-1)||'index.html';
  const publicLinks={
    home:['index.html','Home','house'],request:['request-document.html','Request a Document','file-plus-2'],
    track:['track-request.html','Track My Request','route'],register:['register.html','Submit Information','user-plus']
  };
  const publicRoutes={
    'request-document.html':['home','track','register'],
    'register.html':['home','track','request'],
    'track-request.html':['home','register','request'],
    'verify.html':['home','track','request']
  };
  function pubTop(extra='') {
    const route=publicRoutes[publicPage];
    const services=route?.map((key,index)=>{
      const [href,label,symbol]=publicLinks[key];
      return `<a class="btn${index===route.length-1?' gold pub-service-primary':''}" href="${href}">${icon(symbol)}${label}</a>`;
    }).join('');
    const personnel=`<a class="btn" href="login.html" aria-label="Personnel sign in">${icon("log-in")}<span class="hide-sm">Personnel sign in</span></a>`;
    const links=services||(extra?extra+(/login\.html/.test(extra)?'':personnel):
      `<a class="link" href="index.html">Home</a><a class="link" href="request-document.html">Request a document</a><a class="link" href="track-request.html">Track My Request</a>${personnel}<a class="btn primary" href="register.html">Submit information</a>`);
    return `<header class="pub-top${route?" pub-top-service":extra?"":" pub-top-full"}"><a class="brand" href="index.html">${seal()}<span><b>${esc(brgyName)}</b><small>${esc([D.BARANGAY.city,D.BARANGAY.province].filter(Boolean).join(" · "))}</small></span></a><nav class="pub-nav" aria-label="Site">${themeBtn()}${links}</nav></header>`;
  }
  const pubFoot = () => {
    const address = D.BARANGAY.hallAddress || ["Barangay Hall", D.BARANGAY.name, D.BARANGAY.city, D.BARANGAY.province].filter(Boolean).join(", ");
    const hours = D.BARANGAY.officeHours.length ? D.BARANGAY.officeHours.map((h) => esc(h)).join("<br>") : "Please contact the barangay office for current hours.";
    return `<footer class="pub-foot"><div class="wrap" style="display:flex;flex-wrap:wrap;gap:24px 48px;justify-content:space-between"><div style="display:flex;gap:14px;align-items:center;max-width:420px">${seal("seal")}<p><b style="color:#fff">${esc(brgyName)}</b><br>${esc(address)}</p></div><div><b style="color:#fff">Office hours</b><br>${hours}</div><div><b style="color:#fff">Public services</b><br><a href="register.html">Resident information submission</a><br><a href="request-document.html">Document requests</a><br><a href="track-request.html">Track My Request</a>${publicPage==="index.html"?'<br><a href="login.html">Personnel sign in</a>':''}${D.BARANGAY.hotline ? `<br>Hotline: ${esc(D.BARANGAY.hotline)}` : ""}${D.BARANGAY.emergencyContact ? `<br>Emergency: ${esc(D.BARANGAY.emergencyContact)}` : ""}</div></div><p class="wrap" style="margin-top:24px;padding-top:16px;border-top:1px solid rgba(255,255,255,.15);color:rgba(255,255,255,.72);font-size:13px">© ${new Date().getFullYear()} ${esc(brgyName)}.</p></footer>`;
  };

  // Note above summary cards when a purok filter narrows them.
  const scopeNote = (puroks = []) => puroks.length ? `<div class="scope-note" role="status">${icon("map-pin")}<span>Showing <b>${esc(puroks.length > 3 ? puroks.length + " puroks" : puroks.map(shortPurok).join(", "))}</b> only. Choose All puroks to see every record.</span></div>` : "";
  B.ui = { scopeNote, meAvatar, refreshMe, individualAccount: Boolean(account), reviewAccountId: account?.id || "", esc, icon, paint, $, $$, fmtDate, initials, num, store, seal, shell, toast, modal, confirmBox, protectPublicDraft, fields, validate, markField, formData, stat, bars, growBars, stackbar, countBy, person, shortPurok, chart, cssColor, PALETTE, PALETTE_VARS, refreshColors, table, badge, toneOf, locked, sens, can, canIdentifyResident, canManageStaff, canChangeStaffGrant, staffPermissions, certificate, documentSampleRecord, clearanceHold, openPalette, downloadDocPdf, documentPdf, loadJsPDF, saveFile, theme, themeBtn, themePref, setTheme, waves, ring, growRings, C, me, meName, multi, scope, brgyName, brgyCol, brgyFilter, setScope, pubTop, pubFoot, ROLES, get role() { return role; } };
})();

