"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Check, Copy, Plus, Share2, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { send, copyLink } from "@/lib/client";
import { ago, number } from "@/lib/format";
import { Avatar } from "./avatar";

function useAction(signedIn: boolean) {
  const router = useRouter();
  return () => {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return false;
    }
    return true;
  };
}

export function SubscriptionButton({ channelId, subscribed, count, signedIn, refresh = false, detachedCount = false }: {
  channelId: string; subscribed: boolean; count: number; signedIn: boolean; refresh?: boolean; detachedCount?: boolean;
}) {
  const ask = useAction(signedIn);
  const router = useRouter();
  const [state, setState] = useState({ subscribed, count });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function toggle() {
    if (!ask()) return;
    setBusy(true); setError("");
    try {
      setState(await send<typeof state>(`/api/channels/${channelId}/subscription`, "POST", { subscribed: !state.subscribed }));
      if (refresh) router.refresh();
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  return <span className="subscribe-wrap">
    {detachedCount && <span className="subscriber-count">{number(state.count)} subscribers</span>}
    <button className={`button ${state.subscribed ? "" : "button-primary"}`} disabled={busy} aria-pressed={state.subscribed} onClick={toggle}>{state.subscribed ? "Subscribed" : "Subscribe"}</button>
    {error && <small className="form-error" role="alert">{error}</small>}
  </span>;
}

export type ReactionState = { value: "LIKE" | "DISLIKE" | null; likes: number; dislikes: number };
export function ReactionButtons({ videoId, signedIn, initial, short = false }: { videoId: string; signedIn: boolean; initial: ReactionState; short?: boolean }) {
  const [state, setState] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const allow = useAction(signedIn);
  async function toggle(value: "LIKE" | "DISLIKE") {
    if (!allow()) return;
    setBusy(true); setError("");
    try { setState(await send<ReactionState>(`/api/videos/${videoId}/activity`, "POST", { type: "reaction", value: state.value === value ? null : value })); }
    catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  return <div className={`reaction-wrap ${short ? "short-reaction" : ""}`}>
    <div className="reaction-buttons">
      <button disabled={busy} aria-label="Like" aria-pressed={state.value === "LIKE"} onClick={() => toggle("LIKE")}><ThumbsUp size={18} fill={state.value === "LIKE" ? "currentColor" : "none"} /> <span>{number(state.likes)}</span></button>
      {!short && <button disabled={busy} aria-label="Dislike" aria-pressed={state.value === "DISLIKE"} onClick={() => toggle("DISLIKE")}><ThumbsDown size={18} fill={state.value === "DISLIKE" ? "currentColor" : "none"} /></button>}
    </div>
    {error && <small role="alert" className="form-error">{error}</small>}
  </div>;
}

export function ShareButton({ path, short = false }: { path: string; short?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  return <>
    <button className={`button ${short ? "short-action" : ""}`} onClick={() => { setUrl(new URL(path, location.origin).href); setCopied(false); dialog.current?.showModal(); }}><Share2 size={18} /> Share</button>
    <dialog ref={dialog} className="dialog" aria-label="Share video">
      <div className="dialog-heading"><h2>Share video</h2><button className="icon-button" aria-label="Close share" onClick={() => dialog.current?.close()}><X size={20} /></button></div>
      <label className="field">Video link<input value={url} readOnly onFocus={(event) => event.currentTarget.select()} /></label>
      <button className="button button-primary" onClick={async () => {
        try { await copyLink(path); setCopied(true); } catch { dialog.current?.querySelector("input")?.select(); }
      }}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? "Copied" : "Copy link"}</button>
    </dialog>
  </>;
}

export type SaveList = { id: string; title: string; saved: boolean };
export function SaveButton({ videoId, signedIn, initial }: { videoId: string; signedIn: boolean; initial: SaveList[] }) {
  const allow = useAction(signedIn);
  const dialog = useRef<HTMLDialogElement>(null);
  const [lists, setLists] = useState(initial);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function toggle(list: SaveList) {
    setBusy(true); setError("");
    try {
      await send(`/api/playlists/${list.id}/videos`, "POST", { videoId, saved: !list.saved });
      setLists((current) => current.map((item) => item.id === list.id ? { ...item, saved: !list.saved } : item));
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const list = await send<{ id: string; title: string }>("/api/playlists", "POST", { title, description: "" });
      setLists((current) => [...current, { ...list, saved: false }]);
      setTitle("");
      await toggle({ ...list, saved: false });
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  return <>
    <button className="button" onClick={() => { if (allow()) dialog.current?.showModal(); }}><Bookmark size={18} /> Save</button>
    <dialog ref={dialog} className="dialog" aria-label="Save to playlist">
      <div className="dialog-heading"><h2>Save to playlist</h2><button className="icon-button" aria-label="Close playlists" onClick={() => dialog.current?.close()}><X size={20} /></button></div>
      <div className="save-list">{lists.map((list) => <label key={list.id}><input type="checkbox" checked={list.saved} disabled={busy} onChange={() => toggle(list)} />{list.title}</label>)}</div>
      <form className="inline-form" onSubmit={create}><input value={title} required maxLength={80} aria-label="New playlist name" placeholder="New playlist name" onChange={(event) => setTitle(event.target.value)} /><button className="button button-primary" disabled={busy}><Plus size={17} /> Create</button></form>
      {error && <small className="form-error" role="alert">{error}</small>}
      <Link className="text-button" href="/library/playlists" onClick={() => dialog.current?.close()}>Manage playlists</Link>
    </dialog>
  </>;
}

export type CommentData = {
  id: string; body: string; parentId: string | null; createdAt: string;
  user: { id: string; name: string | null; image: string | null };
  replies?: CommentData[];
};
export function Comments({ videoId, signedIn, initial, count }: { videoId: string; signedIn: boolean; initial: CommentData[]; count: number }) {
  const allow = useAction(signedIn);
  const [comments, setComments] = useState(initial);
  const [total, setTotal] = useState(count);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>, parentId?: string) {
    event.preventDefault();
    if (!allow()) return;
    setBusy(true); setError("");
    try {
      const added = await send<CommentData>(`/api/videos/${videoId}/activity`, "POST", { type: "comment", body: parentId ? reply : body, parentId });
      setComments((current) => parentId ? current.map((item) => item.id === parentId ? { ...item, replies: [...(item.replies ?? []), added] } : item) : [added, ...current]);
      setTotal((current) => current + 1);
      if (parentId) { setReply(""); setReplyTo(null); } else setBody("");
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  function comment(item: CommentData, nested = false) {
    return <article key={item.id} className={`comment ${nested ? "nested-comment" : ""}`}>
      <Avatar name={item.user.name} image={item.user.image} size={nested ? 31 : 38} />
      <div className="comment-body">
        <div><strong>{item.user.name ?? "StreamTube user"}</strong><small>{ago(item.createdAt)}</small></div>
        <p>{item.body}</p>
        {!nested && <button className="text-button" onClick={() => { if (allow()) { setReplyTo(replyTo === item.id ? null : item.id); setReply(""); } }}>Reply</button>}
        {replyTo === item.id && <form className="inline-form comment-form" onSubmit={(event) => submit(event, item.id)}>
          <input autoFocus required value={reply} maxLength={2000} aria-label="Your reply" placeholder="Write a reply" onChange={(event) => setReply(event.target.value)} />
          <button className="button button-primary" disabled={busy || !reply.trim()}>Reply</button>
        </form>}
        {item.replies?.map((child) => comment(child, true))}
      </div>
    </article>;
  }
  return <section className="comments" id="comments">
    <h2>{total ? `${total} ${total === 1 ? "comment" : "comments"}` : "Comments"}</h2>
    {signedIn ? <form className="inline-form comment-form" onSubmit={submit}>
      <input value={body} required maxLength={2000} aria-label="Your comment" placeholder="Add a comment…" onChange={(event) => setBody(event.target.value)} />
      <button className="button button-primary" disabled={busy || !body.trim()}>Comment</button>
    </form> : <button className="button" onClick={allow}>Sign in to comment</button>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {!comments.length && <p className="muted">Be the first to leave a comment.</p>}
    {comments.map((item) => comment(item))}
  </section>;
}
