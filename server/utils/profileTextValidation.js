const PROFILE_TEXT_RULES = {
  name: { label: "Full name", max: 100, pattern: /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u },
  specialty: { label: "Medical specialty", max: 100, pattern: /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} &/().,+-]*$/u },
  clinicName: { label: "Clinic / hospital name", max: 150, pattern: /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} &/().,'+#-]*$/u },
  city: { label: "City", max: 100, pattern: /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u },
  state: { label: "State / Province", max: 100, pattern: /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u },
  organizationName: { label: "Organization name", max: 150, pattern: /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} &/().,'+#-]*$/u },
};

export const validateProfileTextField = (value, field, { required = false } = {}) => {
  const rule = PROFILE_TEXT_RULES[field];
  if (!rule || value === undefined || value === null) return null;
  if (typeof value !== "string") return `${rule.label} must be text.`;
  const text = value.trim();
  if (!text) return required ? `${rule.label} is required.` : null;
  if (text.length < 2 || text.length > rule.max) {
    return `${rule.label} must be between 2 and ${rule.max} characters.`;
  }
  if (!rule.pattern.test(text)) {
    return `${rule.label} contains invalid characters.`;
  }
  return null;
};

export const validateProfileTextFields = (values, fields) => {
  for (const [field, options] of fields) {
    const error = validateProfileTextField(values[field], field, options);
    if (error) return error;
  }
  return null;
};
