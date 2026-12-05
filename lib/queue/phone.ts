/**
 * Normalise a Pakistani mobile number to E.164 (+923XXXXXXXXX).
 * Accepts 03xx…, +92…, 92…, 0092… and 3xx…, with spaces, dashes, dots or
 * brackets. Returns null for anything that isn't a Pakistani mobile number.
 */
export function normalizePkPhone(input: string): string | null {
  const compact = input.trim().replace(/[\s\-().]/g, "");
  if (!/^\+?\d+$/.test(compact)) return null;

  let national: string;
  if (compact.startsWith("+92")) national = compact.slice(3);
  else if (compact.startsWith("0092")) national = compact.slice(4);
  else if (compact.startsWith("92") && compact.length === 12) national = compact.slice(2);
  else if (compact.startsWith("0") && compact.length === 11) national = compact.slice(1);
  else national = compact;

  if (!/^3\d{9}$/.test(national)) return null;
  return `+92${national}`;
}
