import Link from "next/link";
import { CATEGORIES } from "@/lib/constants";

function categoryUrl(base: string, category: string | undefined, params?: Record<string, string>) {
  const search = new URLSearchParams(params);
  if (category) search.set("category", category.toLowerCase());
  return base + (search.size ? `?${search}` : "");
}

export function Categories({ base = "/", active, params }: { base?: string; active?: string; params?: Record<string, string> }) {
  return <nav className="category-strip" aria-label="Video categories">
    <Link aria-current={!active ? "page" : undefined} href={categoryUrl(base, undefined, params)} scroll={false}>All</Link>
    {CATEGORIES.map((category) => <Link key={category} aria-current={active === category ? "page" : undefined} href={categoryUrl(base, category, params)} scroll={false}>{category}</Link>)}
  </nav>;
}
