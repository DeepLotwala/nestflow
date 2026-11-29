import { randomBytes } from "node:crypto";

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnopqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%^&*";
const ALL = `${UPPER}${LOWER}${DIGITS}${SYMBOLS}`;

function pickChar(charset: string, byte: number): string {
  return charset[byte % charset.length] ?? "A";
}

/**
 * Generates a cryptographically random 16-character temporary password
 * containing uppercase, lowercase, digit, and symbol characters.
 */
export function generateTemporaryPassword(): string {
  const bytes = randomBytes(16);
  const chars = [
    pickChar(UPPER, bytes[0] ?? 0),
    pickChar(LOWER, bytes[1] ?? 1),
    pickChar(DIGITS, bytes[2] ?? 2),
    pickChar(SYMBOLS, bytes[3] ?? 3),
  ];

  for (let i = 4; i < 16; i += 1) {
    chars.push(pickChar(ALL, bytes[i] ?? i));
  }

  // Fisher-Yates shuffle using fresh random bytes
  const shuffleBytes = randomBytes(chars.length);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = (shuffleBytes[i] ?? 0) % (i + 1);
    const tmp = chars[i]!;
    chars[i] = chars[j]!;
    chars[j] = tmp;
  }

  return chars.join("");
}
