import Link from "next/link";
import { Flame } from "lucide-react";
import { Categories } from "@/components/categories";
import { Feature } from "@/components/feature";
import { Empty } from "@/components/feedback";
import { VideoGrid } from "@/components/video-card";
import { Pagination } from "@/components/pagination";
import { db } from "@/lib/db";
import { viewer } from "@/lib/http";
import { first, pageNumber, type Query } from "@/lib/queries";
import { cardSelect, feed, preferredCategories, toCard, validCategory } from "@/lib/videos";

export default async function Home({ searchParams }: { searchParams: Query }) {
  const query = await searchParams;
  const category = validCategory(first(query.category));
  const page = pageNumber(query.page);
  const userId = await viewer();
  const [result, featured] = await Promise.all([
    preferredCategories(userId).then((preferred) => feed({ page, category, preferred })),
    !category && page === 1 ? db.video.findMany({
      where: { visibility: "PUBLIC", featuredRank: { not: null } }, select: { ...cardSelect, description: true },
      orderBy: { featuredRank: "asc" }, take: 3,
    }) : [],
  ]);
  return <div className="feed-page content-wrap">
    <Categories active={category} />
    {featured.length > 0 && <Feature videos={featured.map((video) => ({ ...toCard(video), description: video.description }))} />}
    <section className="feed-section" aria-labelledby="feed-title">
      <div className="section-heading"><h2 id="feed-title">{category ?? "Recommended"}</h2><Link className="section-link" href="/trending"><Flame size={16} /> See trending</Link></div>
      {result.videos.length ? <VideoGrid videos={result.videos} signedIn={Boolean(userId)} /> : <Empty title="No videos here yet" description="Pick another category to keep exploring." href="/" action="Browse all videos" />}
      <Pagination base="/" page={page} more={result.more} params={category ? { category: category.toLowerCase() } : undefined} />
    </section>
  </div>;
}
