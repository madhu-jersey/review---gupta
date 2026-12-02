import "server-only";
import { timingSafeEqual } from "crypto";

/** Checks ?key= against PRINT_KEY (guards /print and /stats). Unset PRINT_KEY = always false. */
export function adminKeyOk(given: string | undefined) {
  const expected = process.env.PRINT_KEY;
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
