import { BUSINESSES } from "@/config/businesses";
import type { Business } from "./types";

export function getBusiness(slug: string): Business | null {
  return BUSINESSES.find((b) => b.slug === slug) ?? null;
}

export function allSlugs() {
  return BUSINESSES.map((b) => b.slug);
}
