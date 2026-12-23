/* =========================================================
   bims-live.js — BIMS live-data bridge (backend integration copy)
   ---------------------------------------------------------
   Loaded BEFORE data.js on pages that read resident records.

   Fetches live resident rows from the BIMS backend (GET /api/residents,
   same origin) and stashes them on window.__BIMS_LIVE_RESIDENTS__ so
   data.js can swap the sample collection for real database rows.

   Why synchronous XHR: every BIMS page controller is a parse-time IIFE
   that reads BIMS.data at parse time — there is no async boot phase to
   await. This file only runs when the page is served by the BIMS PHP
   backend (same origin as /api/*). If the API is unreachable or the
   viewer has no staff session yet (login page), data.js falls back to
   the shipped sample data, so every page still works offline.
   ========================================================= */
(function () {
  "use strict";

  var win = window;

  function fetchSync(url) {
    try {
      var xhr = new XMLHttpRequest();
      // false = synchronous: blocks page parse until data (or failure).
      xhr.open("GET", url, false);
      xhr.setRequestHeader("Accept", "application/json");
      xhr.send(null);
      if (xhr.status === 200) {
        var parsed = JSON.parse(xhr.responseText);
        if (parsed && parsed.ok) return parsed.data || null;
      }
    } catch (e) {
      /* API unreachable — fall back to sample data */
    }
    return null;
  }

  function publicWorkspaceKey() {
    var key = sessionStorage.getItem("bims-public-workspace-key");
    if (!key) {
      key = "PUB-" + Array.from(crypto.getRandomValues(new Uint8Array(16)))
        .map(function (v) { return v.toString(16).padStart(2, "0"); })
        .join("")
        .toUpperCase();
      sessionStorage.setItem("bims-public-workspace-key", key);
    }
    return key;
  }

  function apiRequest(method, url, body) {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open(method, url, false);
      xhr.setRequestHeader("Accept", "application/json");
      if (body !== undefined) {
        xhr.setRequestHeader("Content-Type", "application/json");
      }
      if (method !== "GET" && method !== "HEAD") {
        var csrf = sessionStorage.getItem("bims-csrf");
        if (csrf) xhr.setRequestHeader("X-CSRF-Token", csrf);
      }
      xhr.send(body === undefined ? null : JSON.stringify(body));
      var parsed = JSON.parse(xhr.responseText);
      if (xhr.status >= 200 && xhr.status < 300 && parsed && parsed.ok) {
        return parsed.data;
      }
      var message = parsed && parsed.error && parsed.error.message;
      throw Error(message || "The backend request failed.");
    } catch (e) {
      if (e && e.message) throw e;
      throw Error("Cannot reach the backend service.");
    }
  }

  function normalizeSex(value) {
    var sex = String(value || "").toLowerCase();
    if (sex === "male") return "male";
    if (sex === "female") return "female";
    if (sex === "intersex") return "other";
    return undefined;
  }

  win.BIMS = win.BIMS || {};
  win.BIMS.api = {
    createResident: function (values) {
      var body = {
        last_name: values.last,
        first_name: values.first,
        middle_name: values.middle || null,
        birth_date: values.dob || null,
        purok_code: values.purok,
        mobile_number: values.contact || null,
        email: values.email || null,
      };
      var sex = normalizeSex(values.sex);
      if (sex) body.sex = sex;
      return apiRequest("POST", "/api/residents", body);
    },
    updateResident: function (residentId, revision, values) {
      var body = { revision: revision };
      if (values.purok !== undefined) body.purok_code = values.purok;
      if (values.contact !== undefined) body.mobile_number = values.contact;
      if (values.email !== undefined) body.email = values.email;
      if (values.dob !== undefined) body.birth_date = values.dob;
      return apiRequest("PUT", "/api/residents/" + encodeURIComponent(residentId), body);
    },
    saveWorkspaceState: function (state) {
      if (sessionStorage.getItem("bims-staff")) {
        return apiRequest("PUT", "/api/workspace/state", { state: state });
      }
      return apiRequest("PUT", "/api/public/workspace/state", {
        state_key: publicWorkspaceKey(),
        state: state,
      });
    },
    createDocumentRequest: function (typeName, applicantName, contact, purpose, copies, staffMode, residentId) {
      var codes = {
        "Barangay Clearance": "BARANGAY_CLEARANCE",
        "Certificate of Residency": "CERT_OF_RESIDENCY",
        "Certificate of Indigency": "CERT_OF_INDIGENCY",
        "Barangay Identification": "BARANGAY_ID",
        "First Time Job Seeker Certificate": "FIRST_TIME_JOB_SEEKER",
        "Barangay Business Clearance": "BUSINESS_CLEARANCE",
      };
      var body = {
        type_code: codes[typeName] || "BARANGAY_CLEARANCE",
        applicant_name: applicantName,
        applicant_contact: contact || null,
        purpose: purpose || null,
        copies: copies || 1,
      };
      if (residentId) body.applicant_resident_id = residentId;
      return apiRequest(
        "POST",
        staffMode ? "/api/documents/requests" : "/api/public/documents/requests",
        body
      );
    },
    uploadEvidence: function (requestRef, evidence) {
      return apiRequest("POST", "/api/public/evidence/upload", {
        request_ref: requestRef,
        purpose: "document_request",
        evidence_type: evidence.requirement || evidence.type || "supporting_evidence",
        file_name: evidence.file.name,
        content: evidence.file.content,
      });
    },
    getPublicDocumentStatus: function (requestRef) {
      return apiRequest("GET", "/api/public/requests/" + encodeURIComponent(requestRef));
    },
    verifyPublicDocumentPin: function (requestRef, pin) {
      return apiRequest("POST", "/api/public/requests/" + encodeURIComponent(requestRef) + "/verify", { pin: pin });
    },
  };

  function ageFrom(dob) {
    if (!dob) return "";
    var b = new Date(dob + "T00:00:00");
    if (isNaN(b.getTime())) return "";
    var now = new Date();
    var a = now.getFullYear() - b.getFullYear();
    if (now < new Date(b.getFullYear() + a, b.getMonth(), b.getDate())) a--;
    return a;
  }

  // Frontend status label from backend enums. record_status governs
  // transferred/deceased; otherwise verification_status decides.
  function statusLabel(verification, record) {
    if (record === "transferred") return "Transferred";
    if (record === "deceased") return "Deceased";
    if (verification === "verified") return "Verified";
    return "Pending Verification"; // unverified | pending
  }

  var isLoginPage = /login\.html$/.test(location.pathname);
  // The residents list endpoint requires resident.view — i.e. a staff
  // session. On the public login page there is no session yet, so skip
  // the fetch entirely and let sample data stand in until sign-in.
  var live = isLoginPage ? null : fetchSync("/api/residents?per_page=200");
  var workspaceUrl = isLoginPage ? null :
    (sessionStorage.getItem("bims-staff") ?
      "/api/workspace/state" :
      "/api/public/workspace/state?state_key=" + encodeURIComponent(publicWorkspaceKey()));
  var workspace = workspaceUrl ? fetchSync(workspaceUrl) : null;
  if (workspace && workspace.state) {
    win.__BIMS_LIVE_WORKSPACE_STATE__ = workspace.state;
  }

  if (live && Array.isArray(live.data)) {
    var profile = (win.BIMS_CONFIG && win.BIMS_CONFIG.barangay) || {};
    win.__BIMS_LIVE_RESIDENTS__ = live.data.map(function (row) {
      var age = ageFrom(row.birth_date);
      return {
        id: row.resident_ref,
        backendId: row.resident_id,
        backendRevision: row.revision,
        barangay: "Barangay " + (profile.name || "Name Not Set"),
        first: row.first_name || "",
        middle: row.middle_name || "",
        last: row.last_name || "",
        suffix: row.name_suffix || "",
        dob: row.birth_date || "",
        age: age,
        sex: row.sex || "",
        civil: row.civil_status || "",
        purok: row.purok_code || "",
        street: row.street || "",
        house: row.house_no || "",
        household: "", // live rows are not grouped into mock household objects
        relation: "",
        contact: row.mobile_number || "",
        email: row.email || "",
        education: "",
        employment: "",
        occupation: "",
        senior: age !== "" && age >= 60 ? "Yes" : "No",
        pwd: "",
        solo: "",
        pwdClass: "",
        religion: "",
        ip: "",
        tribe: "",
        status: statusLabel(row.verification_status, row.record_status),
        voter: "",
        voterLoc: "",
        voterVerified: "",
        since: row.created_at || "",
        updated: row.updated_at || row.created_at || "",
      };
    });
  }
})();
