const FIELD_RULES = {
  name: { label: "Full name", min: 2, max: 100, pattern: /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u, hint: "Use letters, spaces, apostrophes, periods, or hyphens." },
  specialty: { label: "Medical specialty", min: 2, max: 100, pattern: /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} &/().,+-]*$/u, hint: "Use letters, numbers, spaces, and common punctuation." },
  clinicName: { label: "Clinic / hospital name", min: 2, max: 150, pattern: /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} &/().,'+#-]*$/u, hint: "Use letters, numbers, spaces, and common punctuation." },
  city: { label: "City", min: 2, max: 100, pattern: /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u, hint: "Use letters, spaces, apostrophes, periods, or hyphens." },
  state: { label: "State / Province", min: 2, max: 100, pattern: /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u, hint: "Use letters, spaces, apostrophes, periods, or hyphens." },
  organizationName: { label: "Organization name", min: 2, max: 150, pattern: /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} &/().,'+#-]*$/u, hint: "Use letters, numbers, spaces, and common punctuation." },
};

export const PROFILE_TEXT_MAX_LENGTHS = Object.fromEntries(
  Object.entries(FIELD_RULES).map(([key, rule]) => [key, rule.max])
);

export function validateProfileText(value, field, { required = false } = {}) {
  const rule = FIELD_RULES[field];
  if (!rule) return null;
  const text = String(value ?? "").trim();
  if (!text) return required ? `${rule.label} is required.` : null;
  if (text.length < rule.min || text.length > rule.max) {
    return `${rule.label} must be between ${rule.min} and ${rule.max} characters.`;
  }
  if (!rule.pattern.test(text)) return `${rule.label}: ${rule.hint}`;
  return null;
}

export function validateProfileTextFields(values, fields) {
  const errors = {};
  fields.forEach(({ field, required = false }) => {
    const error = validateProfileText(values?.[field], field, { required });
    if (error) errors[field] = error;
  });
  return errors;
}

export function validateAgeYears(value, { required = false, min = 0, max = 150 } = {}) {
  const text = String(value ?? "").trim();
  if (!text) return required ? "Age is required." : null;
  if (!/^\d{1,3}$/.test(text) || Number(text) < min || Number(text) > max) {
    return `Age must be a whole number between ${min} and ${max} years.`;
  }
  return null;
}
