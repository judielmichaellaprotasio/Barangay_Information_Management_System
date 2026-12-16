/* Document request flow helpers (Judiel J-06: tracking, preparation, pickup and release).
   Approved → Preparing Document → Ready for Pickup → Released.
   Prototype only: tracking codes, history and payment records live in this browser.
   The backend must generate codes, enforce transitions and log every change. */
(function () {
  const D = BIMS.data;
  const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I, easy to read aloud
  const newCode = () => {
    const n = crypto.getRandomValues(new Uint32Array(6));
    return Array.from(n, (x) => CHARS[x % CHARS.length]).join("");
  };
  const pad2 = (n) => String(n).padStart(2, "0");
  const stamp = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  // Returns a copy of the request with one more history entry.
  const withHistory = (doc, status, by, reason = "") => ({
    ...doc,
    history: [...(doc.history || []), { status, at: stamp(), by, ...(reason ? { reason } : {}) }],
  });
  // Older records (made before tracking existed) get a code and a history on first use.
  const ensure = (doc) => {
    if (!doc.code) doc.code = newCode();
    if (!Array.isArray(doc.history) || !doc.history.length) doc.history = [{ status: "Submitted", at: (doc.date || "") + "T08:00", by: doc.channel === "Online" ? "Requester (online form)" : doc.staff || "Barangay staff" }];
    if (!doc.payment) doc.payment = doc.fee ? { status: "Unpaid", amount: doc.fee } : { status: "Not required" };
    return doc;
  };
  const feeOf = (type) => D.DOC_TYPES.find((t) => t.name === type)?.fee || 0;
  BIMS.docFlow = { FLOW: D.DOC_FLOW, STATUSES: D.DOC_STATUSES, PICKUP: D.PICKUP, newCode, stamp, withHistory, ensure, feeOf };
})();
