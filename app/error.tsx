"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <div className="content-wrap page-pad empty"><h1>Something interrupted this page</h1><p>Try loading it again.</p><button className="button button-primary" onClick={reset}>Try again</button></div>;
}
