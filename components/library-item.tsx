import { duration } from "@/lib/format";
import type { VideoCardData } from "@/lib/videos";
import { LibraryRemove } from "./library-actions";
import { VideoCard } from "./video-card";

export function LibraryItem({ video, progress, playlistId }: { video: VideoCardData; progress?: number; playlistId?: string }) {
  return <div className="library-item">
    <VideoCard video={video} signedIn />
    {progress !== undefined && <div className="library-progress">
      <progress value={progress} max={video.duration} aria-label={`Watched ${duration(progress)}`} />
      <span>{duration(progress)} watched</span>
    </div>}
    <LibraryRemove videoId={video.id} playlistId={playlistId} />
  </div>;
}
