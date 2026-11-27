import { Empty } from "@/components/feedback";

export default function NotFound() {
  return <div className="content-wrap page-pad"><Empty title="This page is unavailable" description="The content may have been removed or made private." href="/" action="Back to home" /></div>;
}
