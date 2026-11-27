import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Pagination({ base, page, more, params = {} }: { base: string; page: number; more: boolean; params?: Record<string, string> }) {
  if (page === 1 && !more) return null;
  function url(next: number) {
    const query = new URLSearchParams(params);
    if (next > 1) query.set("page", String(next));
    return base + (query.size ? `?${query}` : "");
  }
  return <nav className="pagination" aria-label="Result pages">
    {page > 1 && <Link className="button" href={url(page - 1)}><ChevronLeft size={17} /> Previous</Link>}
    <span>Page {page}</span>
    {more && page < 1000 && <Link className="button" href={url(page + 1)}>Next <ChevronRight size={17} /></Link>}
  </nav>;
}
