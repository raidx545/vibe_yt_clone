import Link from "next/link";
import { ChannelForm, ProfileForm } from "@/components/settings-forms";
import { db } from "@/lib/db";
import { accountPage } from "@/lib/protected";
import { first, type Query } from "@/lib/queries";

export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: Query }) {
  const userId = await accountPage("/settings");
  const query = await searchParams;
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, include: { channel: true } });
  const upload = first(query.next) === "upload";
  return <div className="content-wrap page-pad settings-page">
    <div className="section-heading"><h1>Settings</h1></div>
    <div className="settings-grid">
      <section className="panel"><h2>Profile</h2><ProfileForm name={user.name ?? ""} email={user.email} /></section>
      <section className="panel" id="channel"><div className="section-heading"><h2>{user.channel ? "Your channel" : "Create a channel"}</h2>
        {user.channel && <Link className="text-button" href={`/channel/${user.channel.handle}`}>View channel</Link>}</div>
        <ChannelForm channel={user.channel} defaultName={user.name ?? ""} next={upload ? "/upload" : undefined} />
      </section>
    </div>
  </div>;
}
