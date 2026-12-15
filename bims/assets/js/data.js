/* =========================================================
   BIMS mock data
   ---------------------------------------------------------
   Everything here is SAMPLE data so the front end can be
   demonstrated without a server. Backend team: replace each
   BIMS.data.* collection with responses from your servlets
   (e.g. GET /api/residents) — the field names below mirror
   the blueprint's database fields.
   ========================================================= */
window.BIMS = window.BIMS || {};
(function () {
  // Deterministic random so the sample data is identical on every load
  let seed = 20261211;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const int = (a, b) => Math.floor(rnd() * (b - a + 1)) + a;
  const pad = (n, l = 4) => String(n).padStart(l, "0");
  const today = new Date(2026, 11, 11);
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
  const daysAgo = (n) => { const d = new Date(today); d.setDate(d.getDate() - n); return iso(d); };

  const BARANGAY = { name: "Southern Davao", city: "Panabo City", province: "Davao del Norte", region: "Region XI", captain: "Hon. Rogelio M. Dacanay", secretary: "Ma. Teresa L. Abellana" };
  // The system covers Barangay Southern Davao only
  const BARANGAYS = [
    { name: "Southern Davao", code: "SD", captain: "Hon. Rogelio M. Dacanay", hh: 64, puroks: 19 },
  ];
  const CODE = Object.fromEntries(BARANGAYS.map((b) => [b.name, b.code]));
  // The 19 puroks of Barangay Southern Davao (codes from the team's Rev03 guide).
  const PUROK_CODES = ["PRK1", "PRK2", "PRK3", "PRK3A", "PRK4", "PRK4A", "PRK5", "PRK5A", "PRK5B", "PRK5C", "PRK5D", "PRK6", "PRK7", "PRK7A", "PRK7B", "PRK8", "PRK8A", "PRK9", "PRK10"];
  const PUROKS = PUROK_CODES.map((c) => "Purok " + c.slice(3));
  const purokCode = (p) => "PRK" + String(p || "").replace(/^Purok\s*/i, "").replace(/[\s-]/g, "").toUpperCase();
  const STREETS = ["Mabini St.", "Rizal St.", "Bonifacio St.", "Del Pilar St.", "Luna St.", "Magsaysay Ave.", "Quezon St.", "Aguinaldo St.", "National Highway", "Banana Road"];
  const FIRST_M = ["Juan", "Jose", "Mark", "John Paul", "Christian", "Rogelio", "Ramon", "Paolo", "Jerome", "Kenneth", "Angelo", "Ricardo", "Noel", "Emmanuel", "Joshua", "Vincent", "Arnel", "Dominador", "Rey", "Carlo"];
  const FIRST_F = ["Maria", "Ana", "Kristine", "Jessa", "Rowena", "Lorna", "Angelica", "Mary Grace", "Rosalinda", "Jocelyn", "Camille", "Princess", "Shiela", "Marites", "Liza", "Erlinda", "Trisha", "Janelle", "Nenita", "Joy"];
  const LAST = ["Dela Cruz", "Santos", "Reyes", "Garcia", "Mendoza", "Bautista", "Villanueva", "Ramos", "Aquino", "Castillo", "Flores", "Fernandez", "Tan", "Lim", "Abellana", "Cabahug", "Dumaguing", "Ampatuan", "Sumalinog", "Pacquiao", "Manlangit", "Bacalso", "Gomez", "Navarro", "Torres", "Delos Santos", "Ybañez", "Lumantas", "Cagas", "Duterte"];
  const CIVIL = ["Single", "Married", "Married", "Widowed", "Separated", "Single"];
  const EDU = ["Elementary Graduate", "Junior High School Graduate", "Senior High School Graduate", "College Level", "College Graduate", "College Graduate", "Vocational / Technical", "Senior High School Level", "Postgraduate"];
  const EMP = ["Employed", "Employed", "Self-Employed", "Unemployed", "Student", "Retired"];
  const OCC = { Employed: ["Teacher", "Nurse", "Banana Plantation Worker", "Call Center Agent", "Office Clerk", "Security Guard", "Government Employee", "Driver", "Engineer"], "Self-Employed": ["Sari-sari Store Owner", "Tricycle Driver", "Farmer", "Vendor", "Carpenter", "Online Seller", "Barber"], Unemployed: ["—"], Student: ["Student"], Retired: ["Retired"] };
  const RELIGION = ["Roman Catholic", "Roman Catholic", "Roman Catholic", "Christian", "Iglesia ni Cristo", "Islam", "Prefer not to say"];
  const TRIBES = ["Ata-Manobo", "Mandaya", "Dibabawon", "Mansaka", "Kagan"];

  // Census form fields (Census Form 2027). A separate random stream keeps the rest of the sample data unchanged.
  let s2 = 20271;
  const r2 = () => ((s2 = (s2 * 16807) % 2147483647) / 2147483647);
  const p2 = (a) => a[Math.floor(r2() * a.length)];
  const HEALTH = ["Healthy", "Healthy", "Healthy", "Healthy", "With maintenance medicine", "Hypertensive", "Diabetic", "Asthmatic", "Pregnant", "Bedridden"];
  const residents = [];
  const households = [];
  for (const BR of BARANGAYS) {
  let rid = 1, hid = 1;
  const PK = PUROKS.slice(0, BR.puroks);
  for (let h = 0; h < BR.hh; h++) {
    const purok = pick(PK);
    const street = pick(STREETS);
    const house = String(int(1, 240));
    const last = pick(LAST);
    const size = int(1, 6);
    const hhId = `HH-${BR.code}-${pad(hid++)}`;
    const members = [];
    for (let m = 0; m < size; m++) {
      const role = m === 0 ? "Head" : m === 1 && size > 2 ? "Spouse" : pick(["Child", "Child", "Child", "Parent", "Sibling", "Relative"]);
      let age = role === "Head" ? int(26, 78) : role === "Spouse" ? int(24, 72) : role === "Parent" ? int(60, 88) : role === "Child" ? int(1, 30) : int(10, 65);
      const sex = role === "Spouse" ? "Female" : rnd() > 0.5 ? "Male" : "Female";
      const first = sex === "Male" ? pick(FIRST_M) : pick(FIRST_F);
      const dob = new Date(today.getFullYear() - age, int(0, 11), int(1, 28));
      age = Math.floor((today - dob) / 31557600000);
      const emp = age < 18 ? "Student" : age >= 65 ? pick(["Retired", "Retired", "Self-Employed"]) : pick(EMP);
      const stR = rnd();
      const status = stR < 0.74 ? "Verified" : stR < 0.88 ? "Pending Verification" : stR < 0.93 ? "Inactive" : stR < 0.97 ? "Transferred" : "Deceased";
      const vR = rnd();
      const voter = age < 18 ? "Not Registered" : vR < 0.7 ? "Registered" : vR < 0.84 ? "Unverified" : "Not Registered";
      const vLoc = voter === "Registered" ? (rnd() < 0.82 ? "This barangay" : pick(["Another barangay in Panabo City", "Another city or municipality", "Another province"])) : voter === "Unverified" ? "Unknown / Unverified" : "—";
      const gR = rnd();
      const r = {
        id: `RES-${BR.code}-${pad(rid++)}`, barangay: BR.name,
        first, middle: pick(LAST), last, suffix: rnd() < 0.05 && sex === "Male" ? "Jr." : "",
        dob: iso(dob), age, sex,
        gender: gR < 0.82 ? (sex === "Male" ? "Man" : "Woman") : gR < 0.9 ? "Prefer not to say" : pick(["Non-binary", "Transgender Woman", "Transgender Man", "Other (self-describe)"]),
        civil: age < 20 ? "Single" : pick(CIVIL),
        purok, street, house, household: hhId, relation: role,
        contact: age >= 15 ? `09${int(10, 99)}${int(100, 999)}${int(1000, 9999)}` : "",
        email: age >= 18 && rnd() < 0.5 ? `${first.split(" ")[0].toLowerCase()}.${last.toLowerCase().replace(/\s|ñ/g, "")}@gmail.com` : "",
        education: age < 7 ? "None (pre-school)" : age < 13 ? "Elementary Level" : age < 17 ? "Junior High School Level" : pick(EDU),
        employment: emp, occupation: pick(OCC[emp] || ["—"]),
        senior: age >= 60, pwd: rnd() < 0.06, solo: age > 20 && rnd() < 0.06,
        pwdClass: "", religion: pick(RELIGION),
        ip: rnd() < 0.12 ? "Yes" : rnd() < 0.9 ? "No" : "Prefer not to say",
        tribe: "",
        status, voter, voterLoc: vLoc,
        voterVerified: voter === "Registered" ? daysAgo(int(10, 400)) : "",
        since: iso(new Date(today.getFullYear() - int(0, Math.min(age, 40)), int(0, 11), int(1, 28))),
        updated: daysAgo(int(0, 120)),
      };
      r.philhealth = age >= 18 && r2() < 0.72 ? `${String(Math.floor(r2() * 90) + 10)}-${String(Math.floor(r2() * 9e8) + 1e8)}-${Math.floor(r2() * 10)}` : age < 18 && r2() < 0.4 ? "Dependent" : "";
      r.health = r.pwd ? "PWD" : p2(age < 15 ? ["Healthy", "Healthy", "Healthy", "Asthmatic"] : age > 59 ? ["Healthy", "Hypertensive", "With maintenance medicine", "Diabetic", "Bedridden"] : HEALTH.filter((h) => h !== "Pregnant" || sex === "Female"));
      r.fourPs = false;
      if (r.ip === "Yes") r.tribe = pick(TRIBES);
      if (r.pwd) r.pwdClass = pick(["Physical / Orthopedic", "Visual", "Hearing", "Speech and language", "Psychosocial", "Learning"]);
      members.push(r);
      residents.push(r);
    }
    households.push({
      id: hhId, barangay: BR.name, head: members[0].id, headName: `${members[0].first} ${members[0].last}`,
      purok, street, house, members: members.map((m) => m.id), size: members.length,
      type: members.length === 1 ? "Single-person" : members.some((m) => m.relation === "Parent" || m.relation === "Relative") ? "Extended family" : "Nuclear family",
      registered: daysAgo(int(20, 900)), status: members[0].status === "Pending Verification" ? "Pending Verification" : "Active",
      // Household items from the census form
      garbage: p2(["Collected by city garbage truck", "Collected by city garbage truck", "Segregated and composted", "Burned", "Buried"]),
      toilet: p2(["Water-sealed, own", "Water-sealed, own", "Water-sealed, shared", "Pit latrine", "None"]),
      houseType: p2(["Concrete", "Semi-concrete", "Semi-concrete", "Light materials (wood, amakan)", "Makeshift"]),
      houseStatus: p2(["Owned", "Owned", "Rented", "Rent-free with owner's consent", "Informal settler"]),
      water: p2(["Level III — piped to the house", "Level III — piped to the house", "Level II — communal faucet", "Level I — deep well / pump", "Purified water refilling station"]),
      drainage: p2(["Open canal", "Closed drainage", "Closed drainage", "None"]),
      familyPlanning: p2(["Pills", "Injectable", "Implant", "Natural method", "None", "Not applicable"]),
      fourPs: r2() < 0.18 ? `4PS-${String(Math.floor(r2() * 9e5) + 1e5)}` : "",
      ipsNo: members.some((m) => m.ip === "Yes") ? `IP-${String(Math.floor(r2() * 9e4) + 1e4)}` : "",
      nhts: r2() < 0.25,
    });
  }
  }
  // Household no. is numbered per purok (e.g. PRK3A-004) so each purok's household count is visible.
  const hhSeq = {};
  households.slice().sort((a, b) => a.registered.localeCompare(b.registered)).forEach((h) => { const c = purokCode(h.purok); hhSeq[c] = (hhSeq[c] || 0) + 1; h.hhNo = `${c}-${String(hhSeq[c]).padStart(3, "0")}`; });
  const nextHhNo = (purok) => { const c = purokCode(purok); const n = households.filter((h) => purokCode(h.purok) === c).reduce((m, h) => Math.max(m, +String(h.hhNo || "").split("-").pop() || 0), 0); return `${c}-${String(n + 1).padStart(3, "0")}`; };

  const fullName = (r) => `${r.first} ${r.middle ? r.middle[0] + ". " : ""}${r.last}${r.suffix ? " " + r.suffix : ""}`;
  // Prototype: households sent through the household information form in this browser
  // (pending verification) are added so they appear in lists and the Census form report.
  try { const add = JSON.parse(localStorage.getItem("bims-hh-added") || "null"); if (add) { (add.residents || []).forEach((r) => { if (!residents.some((x) => x.id === r.id)) residents.push(r); }); (add.households || []).forEach((h) => { if (!households.some((x) => x.id === h.id)) households.push(h); }); } } catch (e) {}
  const byId = Object.fromEntries(residents.map((r) => [r.id, r]));

  // Properties & rentals
  const CONSTR = ["Concrete", "Concrete", "Semi-Concrete", "Semi-Concrete", "Wood", "Light Materials", "Bamboo / Nipa", "Mixed Materials"];
  const COND = ["Good Condition", "Good Condition", "Needs Minor Repair", "Needs Minor Repair", "Needs Major Repair", "Poor Condition", "Unsafe / Needs Inspection"];
  const OWNERS_EXT = ["Evelyn Sy (Davao City)", "Benjamin Uy (Tagum City)", "Spouses Lacson (Manila)", "Gloria Ocampo (Cebu City)"];
  const properties = households.map((h, i) => {
    const occ = i % 5 === 1 ? "Rented" : i % 11 === 3 ? "Shared" : i % 7 === 2 ? "Family-Owned" : "Owner-Occupied";
    return {
      id: `PROP-${pad(i + 1)}`, barangay: h.barangay, house: h.house, street: h.street, purok: h.purok,
      type: pick(["Residential", "Residential", "Residential", "Residential-Commercial"]),
      owner: occ === "Rented" ? pick(OWNERS_EXT) : h.headName,
      ownerResident: occ !== "Rented",
      occupancy: occ, construction: pick(CONSTR), condition: pick(COND), floors: int(1, 2),
      household: h.id, status: "Occupied", assessed: daysAgo(int(5, 300)),
    };
  });
  for (let i = 0; i < 9; i++) properties.push({ id: `PROP-${pad(properties.length + 1)}`, barangay: BARANGAYS[i % BARANGAYS.length].name, house: String(int(1, 240)), street: pick(STREETS), purok: pick(PUROKS), type: "Residential", owner: pick(OWNERS_EXT), ownerResident: false, occupancy: "Vacant", construction: pick(CONSTR), condition: pick(COND), floors: 1, household: "", status: "Vacant", assessed: daysAgo(int(5, 300)) });

  const rentals = [];
  properties.filter((p) => p.occupancy === "Rented").forEach((p, i) => {
    const h = households.find((x) => x.id === p.household);
    // a former tenant (history is never deleted)
    rentals.push({ id: `RENT-${pad(rentals.length + 1)}`, barangay: p.barangay, property: p.id, tenant: `${pick(FIRST_F)} ${pick(LAST)}`, household: "—", landlord: p.owner, moveIn: daysAgo(int(900, 1500)), moveOut: daysAgo(int(400, 880)), status: "Former", occupants: int(2, 5) });
    rentals.push({ id: `RENT-${pad(rentals.length + 1)}`, barangay: p.barangay, property: p.id, tenant: h.headName, tenantId: h.head, household: h.id, landlord: p.owner, moveIn: daysAgo(int(30, 380)), moveOut: "", status: "Current", occupants: h.size });
  });

  // Businesses
  const BIZ_CAT = ["Sari-sari Store", "Food Business", "Restaurant / Eatery", "Retail", "Transportation", "Online Business", "Personal Services", "Repair Services", "Agriculture-Related Business"];
  const BIZ_NAMES = { "Sari-sari Store": ["Aling Nena Store", "JM Sari-sari", "Tindahan ni Lorna", "3 Sisters Store"], "Food Business": ["Lutong Bahay ni Inday", "Panabo Lechon Manok", "BBQ sa Kanto"], "Restaurant / Eatery": ["Karinderya Southern", "Kusina de Davao"], Retail: ["RJ Hardware", "Ukay-Ukay Corner", "Gemini Pharmacy"], Transportation: ["Bautista Tricycle Line", "SD Habal-Habal Terminal"], "Online Business": ["DurianDelights PH", "Panabo Crafts Online"], "Personal Services": ["Kuya Jun Barbershop", "Glam Nails & Salon"], "Repair Services": ["Ramos Vulcanizing", "FixIt Cellphone Repair"], "Agriculture-Related Business": ["Cavendish Banana Packing", "Agri-Vet Supply"] };
  const adults = residents.filter((r) => r.age >= 21 && r.status === "Verified");
  const businesses = Array.from({ length: 48 }, (_, i) => {
    const cat = pick(BIZ_CAT), owner = pick(adults);
    return { id: `BIZ-${pad(i + 1)}`, barangay: owner.barangay, name: pick(BIZ_NAMES[cat]), owner: owner.id, ownerName: fullName(owner), ownership: pick(["Owner", "Owner", "Co-owner", "Operator", "Family Business Member"]), category: cat, purok: owner.purok, address: `${owner.house} ${owner.street}`, permit: rnd() < 0.7 ? `BP-2026-${pad(int(1, 999), 3)}` : "", status: pick(["Operating", "Operating", "Operating", "Temporarily Closed", "Pending Verification", "Permanently Closed"]) };
  });

  // Farmers
  const FARM = ["Rice Farming", "Corn Farming", "Vegetable Farming", "Fruit Farming", "Coconut Farming", "Livestock Raising", "Poultry Raising", "Fishing / Aquaculture", "Root Crop Farming"];
  const PRODUCTS = { "Rice Farming": "Palay", "Corn Farming": "Yellow corn", "Vegetable Farming": "Eggplant, okra, ampalaya", "Fruit Farming": "Cavendish banana, durian", "Coconut Farming": "Copra", "Livestock Raising": "Hogs, goats", "Poultry Raising": "Native chicken, eggs", "Fishing / Aquaculture": "Tilapia, bangus", "Root Crop Farming": "Cassava, camote" };
  const farmers = adults.filter(() => rnd() < 0.22).slice(0, 56).map((r, i) => { const t = pick(FARM); return { id: `FARM-${pad(i + 1)}`, barangay: r.barangay, resident: r.id, name: fullName(r), purok: r.purok, type: t, products: PRODUCTS[t], arrangement: pick(["Landowner", "Tenant Farmer", "Farm Worker", "Farm Operator"]), area: (rnd() * 3 + 0.2).toFixed(2), location: `${pick(["Sitio Lapaz", "Sitio Malinao", "Riverside", "Upper Southern"])}, ${r.purok.split(" ").slice(0, 2).join(" ")}`, status: "Farmer" }; });

  // Census
  const STAFF = ["Ronald Cabahug", "Jessa Lumantas", "Mark Villanueva", "Liza Ybañez", "Paolo Navarro"];
  const census = BARANGAYS.map((BR, k) => ({ id: `CEN-${BR.code}-2026-03`, barangay: BR.name, title: "Year-end household census 2026", start: daysAgo(18 - k), end: "2026-12-23", status: "Ongoing", puroks: PUROKS.slice(0, BR.puroks).map((p, i) => ({ purok: p, staff: STAFF[(i + k) % STAFF.length], target: households.filter((h) => h.barangay === BR.name && h.purok === p).length + int(2, 6), visited: 0 })) }));
  census.push(
    { id: "CEN-SD-2026-02", barangay: "Southern Davao", title: "Mid-year population update", start: "2026-06-02", end: "2026-06-30", status: "Completed", puroks: [] },
    { id: "CEN-SD-2026-01", barangay: "Southern Davao", title: "PWD & senior citizen profiling", start: "2026-02-10", end: "2026-03-05", status: "Completed", puroks: [] },
  );
  census.forEach((c) => c.puroks.forEach((p) => { p.visited = Math.min(p.target, int(Math.floor(p.target * 0.35), p.target)); p.verified = int(Math.floor(p.visited * 0.5), p.visited); p.flags = int(0, 3); }));

  // Life events
  const EV = ["Birth", "Marriage", "Death", "Transfer of Residency", "Change of Address", "Change of Civil Status", "Separation"];
  const lifeEvents = Array.from({ length: 34 }, (_, i) => { const r = pick(residents); return { id: `EVT-${pad(i + 1)}`, barangay: r.barangay, purok: r.purok, resident: r.id, name: fullName(r), type: pick(EV), date: daysAgo(int(1, 90)), submittedBy: pick(["Resident (online form)", ...STAFF]), reviewer: i % 5 < 2 ? "" : pick(["Ma. Teresa Abellana", "Ronald Cabahug"]), status: i % 5 < 2 ? pick(["Submitted", "Under Review"]) : pick(["Approved", "Approved", "Approved", "Rejected"]), docs: pick(["PSA certificate", "Marriage contract", "Death certificate", "Barangay form", "—"]) }; });

  // Documents
  const DOC_TYPES = [
    { name: "Barangay Clearance", fee: 50, days: 1, reqs: ["Valid ID", "Cedula (CTC)"] },
    { name: "Certificate of Residency", fee: 30, days: 1, reqs: ["Valid ID", "Proof of residency (if newly registered)"] },
    { name: "Certificate of Indigency", fee: 0, days: 1, reqs: ["Valid ID", "Purpose (e.g. medical, scholarship)"] },
    { name: "Barangay Business Clearance", fee: 300, days: 3, reqs: ["DTI / SEC registration", "Valid ID of owner", "Lease contract (if rented)"] },
    { name: "Certificate of Good Moral Character", fee: 50, days: 2, reqs: ["Valid ID"] },
  ];
  // Document request status contract (Rev03 J-06). "Approved" does not mean ready:
  // Approved → Preparing Document → Ready for Pickup → Released (in person, after ID check and payment/exemption).
  const DOC_FLOW = ["Submitted", "Under Review", "Approved", "Preparing Document", "Ready for Pickup", "Released"];
  const DOC_STATUSES = [...DOC_FLOW, "Needs Correction", "Rejected", "Cancelled"];
  const DOC_ST = ["Submitted", "Submitted", "Under Review", "Under Review", "Needs Correction", "Approved", "Preparing Document", "Ready for Pickup", "Ready for Pickup", "Released", "Released", "Released", "Released", "Released", "Rejected", "Cancelled"];
  const PICKUP = { location: "Barangay Hall front desk, National Highway, Southern Davao", hours: "Monday–Friday, 8:00 AM – 5:00 PM" };
  const REASONS = { "Needs Correction": ["Purpose is unclear — please state the agency or office it is for.", "Uploaded ID is blurred; please upload a clearer photo.", "Name on the request does not match the resident record."], Rejected: ["Requester is not a verified resident of this barangay.", "Duplicate of an open request."], Cancelled: ["Cancelled at the requester's request.", "Not claimed within 30 days of being ready."] };
  const at = (day, h, m2) => `${day}T${String(h).padStart(2, "0")}:${String(m2).padStart(2, "0")}`;
  const codeChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const trackCode = () => Array.from({ length: 6 }, () => codeChars[int(0, codeChars.length - 1)]).join("");
  const addDays = (isoDay, n) => { const x = new Date(isoDay); x.setDate(x.getDate() + n); return iso(x); };
  const PURPOSES = ["Employment", "Scholarship application", "Bank requirement", "Medical assistance", "Police clearance", "Business permit renewal", "School enrollment", "Travel"];
  const verified = residents.filter((r) => r.status === "Verified" && r.age >= 18);
  const documents = Array.from({ length: 96 }, (_, i) => {
    const r = pick(verified), t = pick(DOC_TYPES), st = pick(DOC_ST), d = int(0, 75);
    const ref = `${CODE[r.barangay]}-${t.name.split(" ").map((w) => w[0]).join("").slice(0, 3).toUpperCase()}-2026-${pad(1200 - i)}`;
    const staff = pick(STAFF), boss = pick(["Ma. Teresa L. Abellana", "Ramon Delos Santos"]);
    const date = daysAgo(d);
    // Build the history the status implies, one step a day or two apart (never later than "today").
    const hist = [{ status: "Submitted", at: at(date, int(8, 16), int(0, 59)), by: "Resident (online form)" }];
    let day = date;
    const step = (status, by, extra = {}) => { day = addDays(day, int(0, 2)); if (day > iso(today)) day = iso(today); hist.push({ status, at: at(day, int(8, 16), int(0, 59)), by, ...extra }); };
    const path = { Submitted: [], "Under Review": ["Under Review"], "Needs Correction": ["Under Review", "Needs Correction"], Approved: ["Under Review", "Approved"], "Preparing Document": ["Under Review", "Approved", "Preparing Document"], "Ready for Pickup": ["Under Review", "Approved", "Preparing Document", "Ready for Pickup"], Released: ["Under Review", "Approved", "Preparing Document", "Ready for Pickup", "Released"], Rejected: ["Under Review", "Rejected"], Cancelled: ["Under Review", "Approved", "Cancelled"] }[st];
    path.forEach((s) => step(s, ["Approved", "Rejected", "Cancelled"].includes(s) ? boss : staff, REASONS[s] ? { reason: pick(REASONS[s]) } : {}));
    const last = hist[hist.length - 1];
    const fee = t.fee;
    const released = st === "Released";
    const pay = !fee ? { status: "Not required" } : released ? (rnd() < 0.12 ? { status: "Exempt", reason: "Indigent resident (per barangay policy)", by: boss, at: last.at } : { status: "Paid", amount: fee, receipt: `OR-${pad(int(4000, 9999), 4)}`, at: last.at, by: staff }) : { status: "Unpaid", amount: fee };
    return {
      id: `REQ-${pad(900 - i)}`, barangay: r.barangay, resident: r.id, name: fullName(r), purok: r.purok, type: t.name, fee, channel: rnd() < 0.58 ? "Online" : "Walk-in", purpose: pick(PURPOSES),
      date, status: st, staff: st === "Submitted" ? "" : staff, history: hist, reason: last.reason || "", payment: pay,
      code: trackCode(),
      pickup: ["Ready for Pickup", "Released"].includes(st) ? { ...PICKUP, idRequired: "Any valid government-issued ID", note: fee ? "Pay at the treasurer's window before release." : "" } : null,
      released: released ? last.at.slice(0, 10) : "", releasedBy: released ? staff : "", releasedTo: released ? "Requester in person (valid ID checked)" : "",
      issued: released ? last.at.slice(0, 10) : "",
      ref: ["Approved", "Preparing Document", "Ready for Pickup", "Released", "Cancelled"].includes(st) ? ref : "",
      qr: released || st === "Cancelled" ? `v-${(rnd() * 1e9).toString(36).slice(0, 7)}` : "",
    };
  }).sort((a, b) => b.date.localeCompare(a.date));
  // Prototype: status changes made on the Document requests page in this browser (no backend yet).
  try {
    const st = JSON.parse(localStorage.getItem("bims-doc-state") || "null");
    if (st) {
      (st.added || []).forEach((x) => { if (!documents.some((y) => y.id === x.id)) documents.unshift({ ...x, _new: 1 }); });
      Object.entries(st.changed || {}).forEach(([id, ch]) => { const x = documents.find((y) => y.id === id); if (x) Object.assign(x, ch, { _touched: 1 }); });
    }
  } catch (e) {}

  // Incidents / blotter (administrative records only)
  const INC_CAT = ["Noise complaint", "Boundary dispute", "Unpaid debt", "Neighbor dispute", "Stray animals", "Property damage", "Verbal altercation", "Illegal parking"];
  const INC_ST = ["Recorded", "Under Review", "For Mediation", "Mediation Scheduled", "Resolved", "Resolved", "Referred", "Closed"];
  const incidents = Array.from({ length: 30 }, (_, i) => { const a = pick(verified), b = pick(verified.filter((x) => x.barangay === a.barangay)), st = pick(INC_ST); return { id: `BLT-${CODE[a.barangay]}-2026-${pad(214 - i, 3)}`, barangay: a.barangay, date: daysAgo(int(0, 75)), time: `${pad(int(6, 21), 2)}:${pick(["00", "15", "30", "45"])}`, purok: a.purok, location: `${pick(STREETS)}, ${a.purok}`, category: pick(INC_CAT), complainant: fullName(a), respondent: fullName(b), assigned: pick(["Kgd. Arnel Bacalso", "Kgd. Rowena Torres", "Lupon: Noel Gomez"]), mediation: st === "Mediation Scheduled" ? "2026-12-" + int(14, 22) + " 9:00 AM" : "", status: st, description: "Parties were advised to appear before the Lupong Tagapamayapa for amicable settlement." }; }).sort((a, b) => b.date.localeCompare(a.date));

  // Users
  const users = [
    { id: "USR-001", name: "Ramon Delos Santos", email: "admin@southerndavao.gov.ph", role: "Administrator", barangay: "Southern Davao", status: "Active", mfa: true, last: "Today, 8:02 AM" },
    { id: "USR-002", name: "Ma. Teresa L. Abellana", email: "secretary@southerndavao.gov.ph", role: "Secretary", barangay: "Southern Davao", status: "Active", mfa: true, last: "Today, 9:14 AM" },
    { id: "USR-003", name: "Ronald Cabahug", email: "r.cabahug@southerndavao.gov.ph", role: "Staff", barangay: "Southern Davao", status: "Active", mfa: false, last: "Today, 7:48 AM" },
    { id: "USR-004", name: "Jessa Lumantas", email: "j.lumantas@southerndavao.gov.ph", role: "Staff", barangay: "Southern Davao", status: "Active", mfa: false, last: "Yesterday, 4:31 PM" },
    { id: "USR-005", name: "Mark Villanueva", email: "m.villanueva@southerndavao.gov.ph", role: "Staff", barangay: "Southern Davao", status: "Active", mfa: false, last: "Dec 9, 3:10 PM" },
    { id: "USR-006", name: "Liza Ybañez", email: "l.ybanez@southerndavao.gov.ph", role: "Staff", barangay: "Southern Davao", status: "Locked", mfa: false, last: "Dec 2, 10:05 AM" },
    { id: "USR-007", name: "Hon. Rogelio M. Dacanay", email: "captain@southerndavao.gov.ph", role: "Official", barangay: "Southern Davao", status: "Active", mfa: true, last: "Dec 10, 6:22 PM" },
    { id: "USR-008", name: "Kgd. Arnel Bacalso", email: "a.bacalso@southerndavao.gov.ph", role: "Official", barangay: "Southern Davao", status: "Active", mfa: false, last: "Dec 8, 1:40 PM" },
    { id: "USR-009", name: "Paolo Navarro", email: "p.navarro@southerndavao.gov.ph", role: "Staff", barangay: "Southern Davao", status: "Deactivated", mfa: false, last: "Oct 30, 9:00 AM" },
  ];

  const audit = [
    { t: "Today 09:41", user: "Ma. Teresa Abellana", action: "Approved", record: "REQ-0896 · Barangay Clearance", result: "Success", ip: "10.0.4.21", kind: "doc" },
    { t: "Today 09:32", user: "Ronald Cabahug", action: "Updated", record: "RES-2026-0041 · contact number", result: "Success", ip: "10.0.4.33", kind: "edit" },
    { t: "Today 09:15", user: "unknown", action: "Failed login (5×)", record: "admin@southerndavao.gov.ph", result: "Blocked", ip: "112.198.77.4", kind: "sec" },
    { t: "Today 08:58", user: "Jessa Lumantas", action: "Synced offline batch", record: "12 census entries · Purok 4", result: "Success", ip: "Tablet-03", kind: "sync" },
    { t: "Today 08:40", user: "Ma. Teresa Abellana", action: "Viewed restricted field", record: "RES-2026-0018 · PWD details", result: "Success", ip: "10.0.4.21", kind: "sec" },
    { t: "Today 08:02", user: "Ramon Delos Santos", action: "Signed in (MFA)", record: "Administrator account", result: "Success", ip: "10.0.4.10", kind: "auth" },
    { t: "Yesterday 17:20", user: "System", action: "Automated backup", record: "bims_db_2026-12-10.sql.enc", result: "Success", ip: "—", kind: "sys" },
    { t: "Yesterday 16:05", user: "Ronald Cabahug", action: "Created", record: "HH-0047 · new household", result: "Success", ip: "10.0.4.33", kind: "edit" },
    { t: "Yesterday 15:47", user: "Mark Villanueva", action: "Attempted access", record: "Users & roles page", result: "Denied", ip: "10.0.4.38", kind: "sec" },
    { t: "Yesterday 14:12", user: "Ma. Teresa Abellana", action: "Cancelled document", record: "SD-BC-2026-1171", result: "Success", ip: "10.0.4.21", kind: "doc" },
    { t: "Dec 9 11:30", user: "Ramon Delos Santos", action: "Changed role", record: "USR-005 → Staff", result: "Success", ip: "10.0.4.10", kind: "auth" },
    { t: "Dec 9 10:02", user: "Kgd. Arnel Bacalso", action: "Exported report", record: "Population by purok (aggregated)", result: "Success", ip: "10.0.4.52", kind: "doc" },
  ];

  const backups = [
    { id: "BK-1210", file: "bims_db_2026-12-10.sql.enc", size: "48.2 MB", type: "Automated", when: "Dec 10, 11:00 PM", verified: true, location: "Offsite storage (encrypted)" },
    { id: "BK-1209", file: "bims_db_2026-12-09.sql.enc", size: "48.0 MB", type: "Automated", when: "Dec 9, 11:00 PM", verified: true, location: "Offsite storage (encrypted)" },
    { id: "BK-1208M", file: "bims_db_manual_pre-census.sql.enc", size: "47.9 MB", type: "Manual", when: "Dec 8, 4:12 PM", verified: true, location: "Offsite storage (encrypted)" },
    { id: "BK-1208", file: "bims_db_2026-12-08.sql.enc", size: "47.9 MB", type: "Automated", when: "Dec 8, 11:00 PM", verified: false, location: "Offsite storage (encrypted)" },
    { id: "BK-1207", file: "bims_db_2026-12-07.sql.enc", size: "47.7 MB", type: "Automated", when: "Dec 7, 11:00 PM", verified: true, location: "Offsite storage (encrypted)" },
  ];

  const syncQueue = [
    { id: "Q-118", what: "New resident · Purok 6 census", device: "Tablet-02 (Mark V.)", queued: "Today 10:12", status: "Pending" },
    { id: "Q-117", what: "Household update · HH-0031", device: "Tablet-02 (Mark V.)", queued: "Today 10:05", status: "Pending" },
    { id: "Q-116", what: "New resident · possible duplicate of RES-2026-0077", device: "Tablet-03 (Jessa L.)", queued: "Today 08:51", status: "Conflict" },
    { id: "Q-115", what: "12 census entries · Purok 4", device: "Tablet-03 (Jessa L.)", queued: "Today 08:20", status: "Synced" },
  ];

  const errors = [
    { t: "Today 09:15", level: "Security", msg: "Login rate limit triggered for admin account (5 failed attempts)", source: "auth" },
    { t: "Today 07:02", level: "Warning", msg: "Slow query on residents search (1.8 s) — index suggested on purok", source: "database" },
    { t: "Yesterday 13:44", level: "Error", msg: "QR image generation timed out for REQ-0881 (retried successfully)", source: "documents" },
    { t: "Dec 9 18:10", level: "Warning", msg: "Backup BK-1208 integrity check pending", source: "backup" },
  ];

  const notifications = [
    { icon: "file-check-2", text: "<b>6 document requests</b> waiting for review", when: "5 min ago", href: "documents.html" },
    { icon: "user-plus", text: "<b>Online registration</b> from Purok 3 needs verification", when: "22 min ago", href: "residents.html" },
    { icon: "shield-alert", text: "<b>Blocked login</b> attempts on an admin account", when: "1 h ago", href: "audit.html" },
    { icon: "refresh-cw", text: "<b>1 sync conflict</b> from Tablet-03", when: "2 h ago", href: "system.html" },
  ];

  // SAMPLE = true marks this as demonstration data (shown on exported reports). Set false with real data.
  BIMS.data = { SAMPLE: true, DOC_FLOW, DOC_STATUSES, PICKUP, BARANGAY, BARANGAYS, CODE, PUROKS, PUROK_CODES, purokCode, nextHhNo, STREETS, residents, households, properties, rentals, businesses, farmers, census, lifeEvents, documents, DOC_TYPES, incidents, users, audit, backups, syncQueue, errors, notifications, STAFF, TRIBES };
  BIMS.util = Object.assign(BIMS.util || {}, { fullName, byId, today, iso, daysAgo, pad });
})();
