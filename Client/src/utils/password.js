// Characters that are easy to read aloud or copy by hand (no 0/O, 1/l/I).
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

export function generatePassword(length = 12) {
  const values = new Uint32Array(length);
  window.crypto.getRandomValues(values);
  return Array.from(values, (value) => CHARS[value % CHARS.length]).join("");
}
