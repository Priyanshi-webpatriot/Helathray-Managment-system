/**
 * Country-wise phone validation for:
 * - India (+91): 10 digits
 * - US (+1): 10 digits
 * - UK (+44): 10-11 digits
 * - Dubai / UAE (+971): 9 digits
 * - Europe (+30..+49 / +35x): 8-12 digits
 * - Legacy bare 10-digit numbers (backward compatibility)
 */

const COUNTRY_RULES = [
  { name: "India", code: "+91", regex: /^\+91\d{10}$/, message: "India (+91) phone number must be 10 digits." },
  { name: "US", code: "+1", regex: /^\+1\d{10}$/, message: "US (+1) phone number must be 10 digits." },
  { name: "UK", code: "+44", regex: /^\+44\d{10,11}$/, message: "UK (+44) phone number must be 10 or 11 digits." },
  { name: "Dubai (UAE)", code: "+971", regex: /^\+971\d{9}$/, message: "Dubai / UAE (+971) phone number must be 9 digits." },
  {
    name: "Europe",
    code: "+49",
    regex: /^\+(?:3[0-469]|4[0135-9]|35[1-9]|37[0-9]|38[0-9])\d{7,12}$/,
    message: "Europe phone number must have 8 to 12 digits.",
  },
];

export const validatePhoneNumber = (rawValue) => {
  if (rawValue === undefined || rawValue === null) {
    return { valid: true, normalized: rawValue };
  }
  const str = String(rawValue).trim();
  if (!str || str === "N/A") {
    return { valid: true, normalized: str };
  }

  const compact = str.replace(/[\s\-()]/g, "");

  // Legacy bare 10-digit support
  if (/^\d{10}$/.test(compact)) {
    return { valid: true, normalized: compact };
  }

  if (!compact.startsWith("+")) {
    return {
      valid: false,
      error: "Please select a valid country code (India, US, UK, Dubai, or Europe) and enter a valid phone number.",
    };
  }

  for (const rule of COUNTRY_RULES) {
    if (compact.startsWith(rule.code) || (rule.name === "Europe" && /^\+(?:3[0-469]|4[0135-9]|35[1-9]|37[0-9]|38[0-9])/.test(compact))) {
      if (rule.regex.test(compact)) {
        return { valid: true, normalized: compact };
      }
      return { valid: false, error: rule.message };
    }
  }

  return {
    valid: false,
    error: "Supported phone countries: India (+91), US (+1), UK (+44), Dubai (+971), and Europe (+49).",
  };
};

