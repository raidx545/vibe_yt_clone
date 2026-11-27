import Link from "next/link";
import { Categories } from "@/components/categories";
import { Empty } from "@/components/feedback";
import { VideoGrid } from "@/components/video-card";
import { Pagination } from "@/components/pagination";
import { viewer } from "@/lib/http";
import { first, pageNumber, searchSort, type Query } from "@/lib/queries";
import { feed, validCategory } from "@/lib/videos";

export const metadata = { title: "Search" };
const sorts = { relevance: "Relevance", latest: "Newest", views: "Most viewed" } as const;

export default async function Search({ searchParams }: { searchParams: Query }) {
  const params = await searchParams;
  const q = first(params.q)?.trim().slice(0, 80) ?? "";
  const category = validCategory(first(params.category));
  const sort = searchSort(params.sort);
  const page = pageNumber(params.page);
  const [userId, result] = await Promise.all([viewer(), feed({ q, category, page, sort })]);
  const filters = { q, sort, ...(category ? { category: category.toLowerCase() } : {}) };
  return <div className="content-wrap feed-page">
    <Categories base="/search" active={category} params={{ q, sort }} />
    <div className="section-heading page-heading"><h1>{q ? `Results for “${q}”` : "Search videos"}</h1>
      <nav className="sort-links" aria-label="Sort results">{Object.entries(sorts).map(([key, label]) =>
        <Link href={`/search?${new URLSearchParams({ ...filters, sort: key })}`} key={key} aria-current={key === sort ? "page" : undefined}>{label}</Link>)}</nav>
    </div>
    {result.videos.length ? <VideoGrid videos={result.videos} signedIn={Boolean(userId)} /> : <Empty title="No videos found" description="Try another search term or category." />}
    <Pagination base="/search" params={filters} page={page} more={result.more} />
  </div>;
}
