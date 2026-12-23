/* =========================================================
   BIMS deployment configuration
   ---------------------------------------------------------
   This file contains editable, non-secret setup values for ONE
   barangay deployment. To reuse the same BIMS design for another
   barangay, update this file and provision a separate database.
   Never put passwords, API keys, or private data in this file.
   ========================================================= */
window.BIMS_CONFIG = {
  deploymentMode: "single-barangay",
  barangay: {
    name: "Southern Davao",
    code: "SD",
    city: "Panabo City",
    province: "Davao del Norte",
    region: "Region XI",
    zipCode: "8105",
    // Keep unconfirmed official details blank. Add them only after barangay confirmation.
    captain: "",
    secretary: "",
    hallAddress: "",
    officeHours: [],
    hotline: "",
    emergencyContact: ""
  },
  // Exact official purok codes supplied for Barangay Southern Davao.
  // For another barangay, replace this array with its approved purok master list.
  puroks: [
    "PRK1", "PRK2", "PRK3", "PRK3A", "PRK4", "PRK4A",
    "PRK5", "PRK5A", "PRK5B", "PRK5C", "PRK5D", "PRK6",
    "PRK7", "PRK7A", "PRK7B", "PRK8", "PRK8A", "PRK9", "PRK10"
  ],
  // Optional local additions to the shared prototype dropdowns. Keep canonical options for legacy reporting.
  formChoices: { occupations: [], crops: [], livestock: [], poultry: [], aquaculture: [], tribes: [], annualIncomeRanges: [] },
  // Demo-only address labels. Replace with approved local street/sitio names.
  streets: ["Mabini St.", "Rizal St.", "Bonifacio St.", "Del Pilar St.", "Luna St.", "Magsaysay Ave.", "Quezon St.", "Aguinaldo St.", "National Highway", "Banana Road"],
  sitios: ["Sitio A", "Sitio B", "Riverside", "Upper Zone"],
  demo: {
    householdCount: 46,
    // Local fictional demonstrations only. Both switches remain off pending approval.
    sensitiveIdentityCollection: false,
    sensitiveIdentityAggregates: false,
    dataLabel: "SAMPLE DATA — NOT OFFICIAL BARANGAY RECORDS"
  }
};

// Presentation and import aliases share the configured codes.
(() => {
  const config = window.BIMS_CONFIG;
  const codes = new Map(config.puroks.map(code => [code.replace(/^PRK/i, '').toUpperCase(), code]));
  config.purokCode = value => {
    const match = /^(?:purok|prk)\s*(\d+[a-z]?)$/i.exec(String(value ?? '').trim());
    return match ? codes.get(match[1].toUpperCase()) : undefined;
  };
  config.purokLabel = value => {
    const code = config.purokCode(value);
    return code ? 'Purok ' + code.replace(/^PRK/i, '') : value;
  };
})();

