const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Checks whether a value is a valid UUID v4-formatted string.
 * @param {unknown} val
 * @returns {boolean}
 */
export const isUuid = (val) => typeof val === "string" && UUID_REGEX.test(val.trim());

/**
 * Builds a Prisma `where` clause matching either `uuid` or integer `id`.
 * Returns null if the parameter is neither a valid UUID nor a positive integer.
 * @param {string|number} param
 * @returns {{ uuid: string } | { id: number } | null}
 */
export const idOrUuidWhere = (param) => {
  if (isUuid(param)) return { uuid: param.trim() };
  const num = Number(param);
  return !isNaN(num) && num > 0 ? { id: num } : null;
};

