/**
 * Parses a finite numeric value, using a fallback for missing or invalid input.
 * @param {*} value The value to parse.
 * @param {number} fallback The fallback value.
 * @returns {number} The parsed value or fallback.
 */
export function parseNumber(value, fallback) {
    if (
        value === null ||
        value === undefined ||
        `${value}`.trim() === ''
    ) {
        return fallback;
    }

    const number = Number(value);

    return Number.isFinite(number) ? number : fallback;
}
