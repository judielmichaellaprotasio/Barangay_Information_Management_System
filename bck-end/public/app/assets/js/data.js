/* =========================================================
   BIMS mock data
   ---------------------------------------------------------
   Everything here is SAMPLE data so the front end can be
   demonstrated without a server. Backend team: replace each
   BIMS.data.* collections with records from the approved backend
   API (for example, GET /api/residents). The field names below
   are prototype shapes and must match the final database/API design.
   ========================================================= */
window.BIMS = window.BIMS || {};
(function () {
  // Deterministic random so the sample data is identical on every load
  let seed = 20261211;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const int = (a, b) => Math.floor(rnd() * (b - a + 1)) + a;
  const pad = (n, l = 4) => String(n).padStart(l, "0");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
  const daysAgo = (n) => { const d = new Date(today); d.setDate(d.getDate() - n); return iso(d); };

  const CONFIG = window.BIMS_CONFIG || {};
  const PROFILE = CONFIG.barangay || {};
  const PUROKS = Array.isArray(CONFIG.puroks) ? [...CONFIG.puroks] : [];
  const BARANGAY = {
    name: PROFILE.name || "Barangay Name Not Set",
    code: PROFILE.code || "BRGY",
    city: PROFILE.city || "",
    province: PROFILE.province || "",
    region: PROFILE.region || "",
    zipCode: PROFILE.zipCode || "",
    captain: PROFILE.captain || "",
    secretary: PROFILE.secretary || "",
    hallAddress: PROFILE.hallAddress || "",
    officeHours: Array.isArray(PROFILE.officeHours) ? [...PROFILE.officeHours] : [],
    hotline: PROFILE.hotline || "",
    emergencyContact: PROFILE.emergencyContact || "",
    hh: Number(CONFIG.demo?.householdCount) || 0,
    puroks: PUROKS.length,
  };
  // Compatibility list for existing page modules. A deployment is restricted
  // to its configured barangay; this is not a city-wide barangay directory.
  const BARANGAYS = [BARANGAY];
  const CODE = { [BARANGAY.name]: BARANGAY.code };
  const STREETS = Array.isArray(CONFIG.streets) && CONFIG.streets.length ? [...CONFIG.streets] : ["Street A", "Street B", "Street C"];
  const FIRST_M = ["Juan", "Jose", "Mark", "John Paul", "Christian", "Rogelio", "Ramon", "Paolo", "Jerome", "Kenneth", "Angelo", "Ricardo", "Noel", "Emmanuel", "Joshua", "Vincent", "Arnel", "Dominador", "Rey", "Carlo"];
  const FIRST_F = ["Maria", "Ana", "Kristine", "Jessa", "Rowena", "Lorna", "Angelica", "Mary Grace", "Rosalinda", "Jocelyn", "Camille", "Princess", "Shiela", "Marites", "Liza", "Erlinda", "Trisha", "Janelle", "Nenita", "Joy"];
  const LAST = ["Dela Cruz", "Santos", "Reyes", "Garcia", "Mendoza", "Bautista", "Villanueva", "Ramos", "Aquino", "Castillo", "Flores", "Fernandez", "Tan", "Lim", "Abellana", "Cabahug", "Dumaguing", "Ampatuan", "Sumalinog", "Pacquiao", "Manlangit", "Bacalso", "Gomez", "Navarro", "Torres", "Delos Santos", "Ybañez", "Lumantas", "Cagas", "Duterte"];
  const CIVIL = ["Single", "Married", "Married", "Widowed", "Separated", "Single"];
  const EDU = ["Elementary Graduate", "Junior High School Graduate", "Senior High School Graduate", "College Level", "College Graduate", "College Graduate", "Vocational / Technical", "Senior High School Level", "Postgraduate"];
  const EMP = ["Employed", "Employed", "Self-Employed", "Unemployed", "Student", "Retired"];
  const OCC = { Employed: ["Teacher", "Nurse", "Banana Plantation Worker", "Call Center Agent", "Office Clerk", "Security Guard", "Government Employee", "Driver", "Engineer"], "Self-Employed": ["Sari-sari Store Owner", "Tricycle Driver", "Farmer", "Vendor", "Carpenter", "Online Seller", "Barber"], Unemployed: ["—"], Student: ["Student"], Retired: ["Retired"] };
  const RELIGION = ["Roman Catholic", "Roman Catholic", "Roman Catholic", "Christian", "Iglesia ni Cristo", "Islam", "Prefer not to say"];
  const TRIBES = ["Ata-Manobo", "Mandaya", "Dibabawon", "Mansaka", "Kagan"];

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
      const vLoc = voter === "Registered" ? (rnd() < 0.82 ? "This barangay" : pick([`Another barangay in ${BARANGAY.city || "the same city/municipality"}`, "Another city or municipality", "Another province"])) : voter === "Unverified" ? "Unknown / Unverified" : "—";
      // Keep the seeded sequence stable after removing inferred gender from sample residents.
      const previousGenderDraw = rnd();
      const middle = pick(LAST);
      const suffix = rnd() < 0.05 && sex === "Male" ? "Jr." : "";
      if (previousGenderDraw >= 0.9) rnd();
      const r = {
        id: `RES-${BR.code}-${pad(rid++)}`, barangay: BR.name,
        first, middle, last, suffix,
        dob: iso(dob), age, sex,
        civil: age < 20 ? "Single" : pick(CIVIL),
        purok, street, house, household: hhId, relation: role,
        contact: age >= 15 ? `09${int(10, 99)}${int(100, 999)}${int(1000, 9999)}` : "",
        email: age >= 18 && rnd() < 0.5 ? `${first.split(" ")[0].toLowerCase()}.${last.toLowerCase().replace(/\s|ñ/g, "")}@example.test` : "",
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
    });
  }
  }

  const fullName = (r) => [r?.first,r?.middle,r?.last,r?.suffix].filter(Boolean).join(" ") || "Unnamed resident";
  // LIVE-DATA BRIDGE: when bims-live.js fetched real rows from the BIMS
  // backend, replace the sample collection (and rebuild the byId index)
  // before anything reads them. Sample data stays the offline fallback.
  if (Array.isArray(window.__BIMS_LIVE_RESIDENTS__)) {
    residents.length = 0;
    residents.push(...window.__BIMS_LIVE_RESIDENTS__);
  }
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
  const verifiedAdults = residents.filter((r) => r.age >= 21 && r.status === "Verified");
  const adults = verifiedAdults.length ? verifiedAdults : residents.filter((r) => r.age >= 21);
  const businesses = Array.from({ length: 48 }, (_, i) => {
    const cat = pick(BIZ_CAT), owner = pick(adults);
    return { id: `BIZ-${pad(i + 1)}`, barangay: owner.barangay, name: pick(BIZ_NAMES[cat]), owner: owner.id, ownerName: fullName(owner), ownership: pick(["Owner", "Owner", "Co-owner", "Operator", "Family Business Member"]), category: cat, purok: owner.purok, address: `${owner.house} ${owner.street}`, permit: rnd() < 0.7 ? `BP-2026-${pad(int(1, 999), 3)}` : "", status: pick(["Operating", "Operating", "Operating", "Temporarily Closed", "Pending Verification", "Permanently Closed"]) };
  });

  // Farmers
  const FARM = ["Rice Farming", "Corn Farming", "Vegetable Farming", "Fruit Farming", "Coconut Farming", "Livestock Raising", "Poultry Raising", "Fishing / Aquaculture", "Root Crop Farming"];
  const PRODUCTS = { "Rice Farming": "Palay", "Corn Farming": "Yellow corn", "Vegetable Farming": "Eggplant, okra, ampalaya", "Fruit Farming": "Cavendish banana, durian", "Coconut Farming": "Copra", "Livestock Raising": "Hogs, goats", "Poultry Raising": "Native chicken, eggs", "Fishing / Aquaculture": "Tilapia, bangus", "Root Crop Farming": "Cassava, camote" };
  const farmers = adults.filter(() => rnd() < 0.22).slice(0, 56).map((r, i) => { const t = pick(FARM); r.occupation = t === "Fishing / Aquaculture" ? "Fisherfolk" : "Farmer"; return { id: `FARM-${pad(i + 1)}`, barangay: r.barangay, resident: r.id, name: fullName(r), purok: r.purok, type: t, products: PRODUCTS[t], arrangement: pick(["Landowner", "Tenant Farmer", "Farm Worker", "Farm Operator"]), area: (rnd() * 3 + 0.2).toFixed(2), location: `${pick((Array.isArray(CONFIG.sitios) && CONFIG.sitios.length ? CONFIG.sitios : ["Sitio A", "Sitio B", "Riverside", "Upper Zone"]))}, ${r.purok.split(" ").slice(0, 2).join(" ")}`, status: "Farmer" }; });

  // Census
  const STAFF = ["Ronald Cabahug", "Jessa Lumantas", "Mark Villanueva", "Liza Ybañez", "Paolo Navarro"];
  const census = [
    { id: `CEN-${BARANGAY.code}-2027-PLANNING`, barangay: BARANGAY.name, title: "2027 Barangay Census", start: "", end: "", status: "Planning", puroks: [] },
    { id: `CEN-${BARANGAY.code}-2026-02`, barangay: BARANGAY.name, title: "Mid-year population update", start: "2026-06-02", end: "2026-06-30", status: "Completed", puroks: [] },
    { id: `CEN-${BARANGAY.code}-2026-01`, barangay: BARANGAY.name, title: "PWD & senior citizen profiling", start: "2026-02-10", end: "2026-03-05", status: "Completed", puroks: [] },
  ];

  // Life events
  const EV = ["Birth", "Marriage", "Death", "Transfer of Residency", "Change of Address", "Change of Civil Status", "Separation"];
  const lifeEvents = Array.from({ length: 34 }, (_, i) => { const r = pick(residents); return { id: `EVT-${pad(i + 1)}`, barangay: r.barangay, resident: r.id, name: fullName(r), type: pick(EV), date: daysAgo(int(1, 90)), submittedBy: pick(["Public form", ...STAFF]), reviewer: i % 5 < 2 ? "" : pick(["Ma. Teresa Abellana", "Ronald Cabahug"]), status: i % 5 < 2 ? pick(["Submitted", "Under Review"]) : pick(["Approved", "Approved", "Approved", "Rejected"]), docs: pick(["PSA certificate", "Marriage contract", "Death certificate", "Barangay form", "—"]) }; });

  // Documents
  const DOC_TYPES = [
    { name: "Barangay Clearance", fee: 50, days: 1, reqs: ["Valid ID", "Cedula (CTC)"] },
    { name: "Certificate of Residency", fee: 30, days: 1, reqs: ["Valid ID", "Proof of residency (if newly registered)"] },
    { name: "Certificate of Indigency", fee: 0, days: 1, reqs: ["Valid ID", "Purpose (e.g. medical, scholarship)"] },
    { name: "Barangay Business Clearance", fee: 300, days: 3, reqs: ["DTI / SEC registration", "Valid ID of owner", "Lease contract (if rented)"] },
    { name: "Certificate of Good Moral Character", fee: 50, days: 2, reqs: ["Valid ID"] },
  ];
  /* Document request flow (Judiel J-06: tracking, preparation, pickup and release).
     Approved → Preparing Document → Ready for Pickup → Released. Needs Correction,
     Rejected and Cancelled always carry a reason. Seed records are fictional. */
  const DOC_FLOW = ["Submitted", "Under Review", "Approved", "Preparing Document", "Ready for Pickup", "Released"];
  const DOC_STATUSES = [...DOC_FLOW, "Needs Correction", "Rejected", "Cancelled"];
  const DOC_ST = ["Submitted", "Submitted", "Under Review", "Under Review", "Needs Correction", "Approved", "Preparing Document", "Ready for Pickup", "Ready for Pickup", "Released", "Released", "Released", "Released", "Rejected", "Cancelled"];
  // Pickup details come from config.js; unconfirmed office details stay generic.
  const PICKUP = { location: BARANGAY.hallAddress || "Barangay Hall front desk", hours: (BARANGAY.officeHours || []).length ? BARANGAY.officeHours.join("; ") : "During barangay office hours (please confirm with the barangay office)" };
  const REASONS = { "Needs Correction": ["Purpose is unclear — please state the agency or office it is for.", "The ID photo is blurred; please bring or upload a clearer copy.", "Name on the request does not match the resident record."], Rejected: ["Requester is not a verified resident of this barangay.", "Duplicate of an open request."], Cancelled: ["Cancelled at the requester's request.", "Not claimed within 30 days of being ready."] };
  const stampAt = (day, h, m2) => `${day}T${String(h).padStart(2, "0")}:${String(m2).padStart(2, "0")}`;
  const codeChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const trackCode = () => Array.from({ length: 6 }, () => codeChars[int(0, codeChars.length - 1)]).join("");
  const addDays = (isoDay, n) => { const x = new Date(isoDay + "T00:00"); x.setDate(x.getDate() + n); return iso(x); };
  const PURPOSES = ["Employment", "Scholarship application", "Bank requirement", "Medical assistance", "Police clearance", "Business permit renewal", "School enrollment", "Travel"];
  const verifiedResidents = residents.filter((r) => r.status === "Verified" && r.age >= 18);
  const verified = verifiedResidents.length
    ? verifiedResidents
    : residents.filter((r) => r.age >= 18);
  const BOSSES = ["Ma. Teresa L. Abellana", "Ramon Delos Santos"];
  const documents = Array.from({ length: 84 }, (_, i) => {
    const r = pick(verified), t = pick(DOC_TYPES), st = pick(DOC_ST), d = int(0, 75);
    const ref = `${CODE[r.barangay]}-${t.name.split(" ").map((w) => w[0]).join("").slice(0, 3).toUpperCase()}-2026-${pad(1200 - i)}`;
    const staff = pick(STAFF), boss = pick(BOSSES), channel = rnd() < 0.58 ? "Online" : "Walk-in";
    const date = daysAgo(d);
    // History the status implies, one step zero to two days apart (never later than today).
    const history = [{ status: "Submitted", at: stampAt(date, int(8, 16), int(0, 59)), by: channel === "Online" ? "Requester (online form)" : staff }];
    let day = date;
    const step = (status, by, extra = {}) => { day = addDays(day, int(0, 2)); if (day > iso(today)) day = iso(today); history.push({ status, at: stampAt(day, int(8, 16), int(0, 59)), by, ...extra }); };
    const path = { Submitted: [], "Under Review": ["Under Review"], "Needs Correction": ["Under Review", "Needs Correction"], Approved: ["Under Review", "Approved"], "Preparing Document": ["Under Review", "Approved", "Preparing Document"], "Ready for Pickup": ["Under Review", "Approved", "Preparing Document", "Ready for Pickup"], Released: ["Under Review", "Approved", "Preparing Document", "Ready for Pickup", "Released"], Rejected: ["Under Review", "Rejected"], Cancelled: ["Under Review", "Approved", "Cancelled"] }[st];
    path.forEach((s) => step(s, ["Approved", "Rejected", "Cancelled"].includes(s) ? boss : staff, REASONS[s] ? { reason: pick(REASONS[s]) } : {}));
    const last = history[history.length - 1];
    const fee = t.fee, released = st === "Released";
    const payment = !fee ? { status: "Not required" } : released ? (rnd() < 0.12 ? { status: "Exempt", reason: "Indigent resident (per barangay policy)", by: boss, at: last.at } : { status: "Paid", amount: fee, receipt: `OR-${pad(int(4000, 9999), 4)}`, at: last.at, by: staff }) : { status: "Unpaid", amount: fee };
    return {
      id: `REQ-${pad(900 - i)}`, barangay: r.barangay, resident: r.id, name: fullName(r), purok: r.purok, type: t.name, fee, channel, purpose: pick(PURPOSES),
      date, status: st, staff: st === "Submitted" ? "" : staff, history, reason: last.reason || "", payment, code: trackCode(),
      pickup: ["Ready for Pickup", "Released"].includes(st) ? { ...PICKUP, date: history.find((h) => h.status === "Ready for Pickup").at.slice(0, 10), idRequired: "Any valid government-issued ID", note: fee ? "Pay at the treasurer's window before release." : "" } : null,
      released: released ? last.at.slice(0, 10) : "", releasedBy: released ? staff : "", releasedTo: released ? "Requester in person (valid ID checked)" : "",
      issued: ["Ready for Pickup", "Released"].includes(st) ? history.find((h) => h.status === "Ready for Pickup").at.slice(0, 10) : "",
      ref: ["Approved", "Preparing Document", "Ready for Pickup", "Released", "Cancelled"].includes(st) ? ref : "",
      qr: released || st === "Cancelled" ? `v-${(rnd() * 1e9).toString(36).slice(0, 7)}` : "",
    };
  }).sort((a, b) => b.date.localeCompare(a.date));

  // Incidents / blotter (administrative records only)
  const INC_CAT = ["Noise complaint", "Boundary dispute", "Unpaid debt", "Neighbor dispute", "Stray animals", "Property damage", "Verbal altercation", "Illegal parking"];
  const INC_ST = ["Recorded", "Under Review", "For Mediation", "Mediation Scheduled", "Resolved", "Resolved", "Referred", "Closed"];
  const incidents = Array.from({ length: 30 }, (_, i) => { const a = pick(verified), b = pick(verified.filter((x) => x.barangay === a.barangay)), st = pick(INC_ST); return { id: `BLT-${CODE[a.barangay]}-2026-${pad(214 - i, 3)}`, barangay: a.barangay, date: daysAgo(int(0, 75)), time: `${pad(int(6, 21), 2)}:${pick(["00", "15", "30", "45"])}`, location: `${pick(STREETS)}, ${a.purok}`, category: pick(INC_CAT), complainant: fullName(a), respondent: fullName(b), assigned: pick(["Kgd. Arnel Bacalso", "Kgd. Rowena Torres", "Lupon: Noel Gomez"]), mediation: st === "Mediation Scheduled" ? "2026-12-" + int(14, 22) + " 9:00 AM" : "", status: st, description: "Parties were advised to appear before the Lupong Tagapamayapa for amicable settlement." }; }).sort((a, b) => b.date.localeCompare(a.date));

  // Users
  const users = [
    { id: "USR-001", name: "Ramon Delos Santos", email: "admin@example.test", role: "Administrator", barangay: BARANGAY.name, status: "Active", mfa: true, last: "Today, 8:02 AM" },
    { id: "USR-002", name: "Ma. Teresa L. Abellana", email: "secretary@example.test", role: "Secretary", barangay: BARANGAY.name, status: "Active", mfa: true, last: "Today, 9:14 AM" },
    { id: "USR-003", name: "Ronald Cabahug", email: "staff1@example.test", role: "Staff", barangay: BARANGAY.name, status: "Active", mfa: false, last: "Today, 7:48 AM" },
    { id: "USR-004", name: "Jessa Lumantas", email: "staff2@example.test", role: "Staff", barangay: BARANGAY.name, status: "Active", mfa: false, last: "Yesterday, 4:31 PM" },
    { id: "USR-005", name: "Mark Villanueva", email: "staff3@example.test", role: "Staff", barangay: BARANGAY.name, status: "Active", mfa: false, last: "Dec 9, 3:10 PM" },
    { id: "USR-006", name: "Liza Ybañez", email: "staff4@example.test", role: "Staff", barangay: BARANGAY.name, status: "Locked", mfa: false, last: "Dec 2, 10:05 AM" },
    { id: "USR-007", name: BARANGAY.captain || "Barangay Official", email: "official1@example.test", role: "Official", barangay: BARANGAY.name, status: "Active", mfa: true, last: "Dec 10, 6:22 PM" },
    { id: "USR-008", name: "Barangay Councilor", email: "official2@example.test", role: "Official", barangay: BARANGAY.name, status: "Active", mfa: false, last: "Dec 8, 1:40 PM" },
    { id: "USR-009", name: "Former Staff", email: "formerstaff@example.test", role: "Staff", barangay: BARANGAY.name, status: "Deactivated", mfa: false, last: "Oct 30, 9:00 AM" },
  ];

  const audit = [
    { t: "Today 09:41", user: "Ma. Teresa Abellana", action: "Approved", record: "REQ-0896 · Barangay Clearance", result: "Success", ip: "10.0.4.21", kind: "doc" },
    { t: "Today 09:32", user: "Ronald Cabahug", action: "Updated", record: "RES-2026-0041 · contact number", result: "Success", ip: "10.0.4.33", kind: "edit" },
    { t: "Today 09:15", user: "unknown", action: "Failed login (5×)", record: "admin@example.test", result: "Blocked", ip: "112.198.77.4", kind: "sec" },
    { t: "Today 08:58", user: "Jessa Lumantas", action: "Synced offline batch", record: `12 census entries · ${PUROKS[3] || "Purok"}`, result: "Success", ip: "Tablet-03", kind: "sync" },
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
    { id: "Q-118", what: `New resident · ${PUROKS[5] || PUROKS[0] || "Purok"} census`, device: "Tablet-02 (Mark V.)", queued: "Today 10:12", status: "Pending" },
    { id: "Q-117", what: "Household update · HH-0031", device: "Tablet-02 (Mark V.)", queued: "Today 10:05", status: "Pending" },
    { id: "Q-116", what: "New resident · possible duplicate of RES-2026-0077", device: "Tablet-03 (Jessa L.)", queued: "Today 08:51", status: "Conflict" },
    { id: "Q-115", what: `12 census entries · ${PUROKS[3] || PUROKS[0] || "Purok"}`, device: "Tablet-03 (Jessa L.)", queued: "Today 08:20", status: "Synced" },
  ];

  const errors = [
    { t: "Today 09:15", level: "Security", msg: "Login rate limit triggered for admin account (5 failed attempts)", source: "auth" },
    { t: "Today 07:02", level: "Warning", msg: "Slow query on residents search (1.8 s) — index suggested on purok", source: "database" },
    { t: "Yesterday 13:44", level: "Error", msg: "QR image generation timed out for REQ-0881 (retried successfully)", source: "documents" },
    { t: "Dec 9 18:10", level: "Warning", msg: "Backup BK-1208 integrity check pending", source: "backup" },
  ];

  const notifications = [
    { icon: "file-check-2", text: "<b>6 document requests</b> waiting for review", when: "5 min ago", href: "documents.html" },
    { icon: "user-plus", text: `<b>Online registration</b> from ${PUROKS[2] || PUROKS[0] || "a purok"} needs verification`, when: "22 min ago", href: "residents.html" },
    { icon: "shield-alert", text: "<b>Blocked login</b> attempts on an admin account", when: "1 h ago", href: "audit.html" },
    { icon: "refresh-cw", text: "<b>1 sync conflict</b> from Tablet-03", when: "2 h ago", href: "system.html" },
  ];

  BIMS.data = { DOC_FLOW, DOC_STATUSES, PICKUP, trackCode, BARANGAY, BARANGAYS, CODE, PUROKS, STREETS, residents, households, properties, rentals, businesses, businessCategories: BIZ_CAT, farmers, census, lifeEvents, documents, DOC_TYPES, incidents, users, audit, backups, syncQueue, errors, notifications, STAFF, TRIBES };
  BIMS.util = Object.assign(BIMS.util || {}, { fullName, byId, today, iso, daysAgo, pad });
})();

