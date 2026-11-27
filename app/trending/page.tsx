import { Flame } from "lucide-react";
import { Categories } from "@/components/categories";
import { Empty } from "@/components/feedback";
import { VideoGrid } from "@/components/video-card";
import { Pagination } from "@/components/pagination";
import { viewer } from "@/lib/http";
import { first, pageNumber, type Query } from "@/lib/queries";
import { feed, validCategory } from "@/lib/videos";

export const metadata = { title: "Trending" };

export default async function Trending({ searchParams }: { searchParams: Query }) {
  const query = await searchParams;
  const category = validCategory(first(query.category));
  const page = pageNumber(query.page);
  const [userId, result] = await Promise.all([viewer(), feed({ page, category, trending: true })]);
  return <div className="content-wrap feed-page">
    <Categories base="/trending" active={category} />
    <div className="section-heading page-heading"><h1><Flame size={29} className="accent" /> Trending</h1></div>
    {result.videos.length ? <VideoGrid videos={result.videos} signedIn={Boolean(userId)} /> : <Empty title="No trending videos in this category" />}
    <Pagination base="/trending" page={page} more={result.more} params={category ? { category: category.toLowerCase() } : undefined} />
  </div>;
}
