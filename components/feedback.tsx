import Link from "next/link";
import { Film } from "lucide-react";

export function Empty({ title, description, href, action }: { title: string; description?: string; href?: string; action?: string }) {
  return <div className="empty"><div className="empty-icon"><Film size={25} /></div><h2>{title}</h2>{description && <p>{description}</p>}{href && action && <Link className="button button-primary" href={href}>{action}</Link>}</div>;
}

export function GridSkeleton({ count = 6 }: { count?: number }) {
  return <div className="video-grid" aria-label="Loading videos" role="status">
    {Array.from({ length: count }, (_, index) => <div className="skeleton-card" key={index}><div className="skeleton skeleton-thumb" /><div className="skeleton skeleton-title" /><div className="skeleton skeleton-caption" /></div>)}
  </div>;
}
