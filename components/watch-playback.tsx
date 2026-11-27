"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Player } from "./player";

export function WatchPlayback({ next, ...player }: Omit<React.ComponentProps<typeof Player>, "onEnded"> & { next?: string }) {
  const router = useRouter();
  const [autoplay, setAutoplay] = useState(false);
  useEffect(() => { try { setAutoplay(localStorage.getItem("streamtube-autoplay") === "true"); } catch {} }, []);
  return <>
    <Player {...player} onEnded={() => { if (autoplay && next) router.push(`/watch/${next}?autoplay=1`); }} />
    {next && <div className="watch-autoplay"><label><span>Autoplay next</span><input type="checkbox" checked={autoplay} onChange={(event) => {
      setAutoplay(event.target.checked);
      try { localStorage.setItem("streamtube-autoplay", String(event.target.checked)); } catch {}
    }} /></label></div>}
  </>;
}
