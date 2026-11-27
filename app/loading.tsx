import { GridSkeleton } from "@/components/feedback";

export default function Loading() {
  return <div className="content-wrap feed-page"><div className="skeleton loading-feature" /><GridSkeleton /></div>;
}
