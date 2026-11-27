import { sortInput } from "./validation";

export type Query = Promise<Record<string, string | string[] | undefined>>;

export function first(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export function pageNumber(value?: string | string[]) {
  const page = Number(first(value));
  return Number.isInteger(page) ? Math.min(1000, Math.max(1, page)) : 1;
}

export function searchSort(value?: string | string[]) {
  const sort = sortInput.safeParse(first(value));
  return sort.success ? sort.data : "relevance";
}
