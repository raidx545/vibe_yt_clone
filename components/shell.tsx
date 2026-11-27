"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import { create } from "zustand";
import {
  AudioLines, Bell, ChevronRight, Clapperboard, Clock3, Compass, Flame, House, ListVideo, LogOut,
  Menu, Mic, Moon, Play, Plus, Search, Settings, Sun, ThumbsUp, UserRound, Video, X,
} from "lucide-react";
import { Avatar } from "./avatar";
import { send } from "@/lib/client";
import { ago } from "@/lib/format";

const primary = [
  { href: "/", label: "Home", icon: House },
  { href: "/shorts", label: "Shorts", icon: Clapperboard },
  { href: "/subscriptions", label: "Subscriptions", icon: AudioLines },
];
const library = [
  { href: "/library/history", label: "History", icon: Clock3 },
  { href: "/library/playlists", label: "Playlists", icon: ListVideo },
  { href: "/studio", label: "Your videos", icon: Video },
  { href: "/library/watch-later", label: "Watch later", icon: Clock3 },
  { href: "/library/liked", label: "Liked videos", icon: ThumbsUp },
];
const secondary = [
  { href: "/trending", label: "Trending", icon: Flame },
  { href: "/settings", label: "Settings", icon: Settings },
];
const mobile = [primary[0], { href: "/trending", label: "Explore", icon: Compass }, primary[1], primary[2], library[1]];
const useShell = create<{ compact: boolean; drawer: boolean; toggle: () => void; close: () => void }>((set) => ({
  compact: false, drawer: false,
  toggle: () => set((state) => matchMedia("(max-width: 900px)").matches ? { drawer: !state.drawer } : { compact: !state.compact }),
  close: () => set({ drawer: false }),
}));

const mobileQuery = "(max-width: 900px)";
function subscribeToLayout(onChange: () => void) {
  const layout = matchMedia(mobileQuery);
  layout.addEventListener("change", onChange);
  return () => layout.removeEventListener("change", onChange);
}

export function Brand() {
  return <Link href="/" className="brand" aria-label="StreamTube home"><span className="brand-mark"><Play size={14} fill="currentColor" strokeWidth={0} /></span><span>Stream<span className="brand-tube">Tube</span></span></Link>;
}

type Recognition = {
  lang: string;
  onresult: (event: { results: { transcript: string }[][] }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};

function SearchBox() {
  const router = useRouter();
  const query = useSearchParams().get("q") || "";
  const [value, setValue] = useState(query);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [expanded, setExpanded] = useState(false);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState("");
  const recognition = useRef<Recognition | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open || value.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search/suggestions?q=${encodeURIComponent(value)}`, { signal: controller.signal });
        if (response.ok) {
          setSuggestions(await response.json());
          setActive(-1);
        }
      } catch { /* Typing cancels the preceding request. */ }
    }, 170);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [value, open]);

  function search(text: string) {
    const q = text.trim();
    if (!q) return;
    setValue(q); setOpen(false); setExpanded(false); setMessage("");
    input.current?.blur();
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }
  function voice() {
    if (listening) { recognition.current?.stop(); return; }
    const browser = window as typeof window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Engine) { setMessage("Voice search is unavailable in this browser."); return; }
    const speech = new Engine();
    recognition.current = speech;
    speech.lang = navigator.language;
    speech.onresult = (event) => search(event.results[0][0].transcript);
    speech.onerror = (event) => setMessage(event.error === "not-allowed" ? "Allow microphone access to use voice search." : "Voice search could not hear you. Try again.");
    speech.onend = () => setListening(false);
    try { speech.start(); setListening(true); setMessage(""); }
    catch { setMessage("Voice search could not start."); }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    search(active >= 0 ? suggestions[active] ?? value : value);
  }
  const show = open && value.trim().length >= 2 && suggestions.length > 0;
  return <div className={`search-area ${expanded ? "search-expanded" : ""}`}>
    <button className="icon-button mobile-search" aria-label="Open search" onClick={() => { setExpanded(true); setTimeout(() => input.current?.focus(), 0); }}><Search size={20} /></button>
    <button className="icon-button close-search" aria-label="Close search" onClick={() => { setExpanded(false); setOpen(false); }}><X size={20} /></button>
    <form role="search" className="search-form" onSubmit={submit} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
      <Search size={18} className="search-leading" aria-hidden="true" />
      <input ref={input} type="search" placeholder="Search videos, channels, and more" aria-label="Search" role="combobox"
        aria-expanded={show} aria-autocomplete="list" aria-controls="search-suggestions"
        aria-activedescendant={show && active >= 0 ? `suggestion-${active}` : undefined}
        autoComplete="off" maxLength={80} value={value}
        onFocus={() => setOpen(true)}
        onChange={(event) => { setValue(event.target.value); setSuggestions([]); setActive(-1); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === "Escape") { setOpen(false); return; }
          if (!show || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
          event.preventDefault();
          setActive((current) => event.key === "ArrowDown" ? (current + 1) % suggestions.length : current <= 0 ? suggestions.length - 1 : current - 1);
        }} />
      <button className="search-submit" aria-label="Submit search"><Search size={18} /></button>
      <div id="search-suggestions" role="listbox" className="search-results" hidden={!show}>
        {suggestions.map((suggestion, index) => <button id={`suggestion-${index}`} type="button" role="option" aria-selected={active === index} key={suggestion} onClick={() => search(suggestion)}><Search size={16} />{suggestion}</button>)}
      </div>
    </form>
    <button className="icon-button mic-button" aria-label={listening ? "Stop listening" : "Search with your voice"} aria-pressed={listening} onClick={voice}><Mic size={19} /></button>
    {(message || listening) && <div className="voice-message" role="status">{message || "Listening…"}<button className="icon-button" aria-label="Dismiss voice message" onClick={() => { recognition.current?.stop(); setMessage(""); }}><X size={15} /></button></div>}
  </div>;
}

type Notice = {
  id: string; type: "UPLOAD" | "SUBSCRIPTION" | "COMMENT" | "REPLY"; videoId: string | null;
  readAt: string | null; createdAt: string; actor: { name: string | null } | null;
  channel: { handle: string; name: string } | null; video: { title: string } | null;
};

function noticeText(notice: Notice) {
  const name = notice.actor?.name || "Someone";
  if (notice.type === "UPLOAD") return `${notice.channel?.name ?? name} uploaded ${notice.video?.title ?? "a video"}`;
  if (notice.type === "SUBSCRIPTION") return `${name} subscribed to your channel`;
  return notice.type === "REPLY" ? `${name} replied to your comment` : `${name} commented on ${notice.video?.title ?? "your video"}`;
}

export function Shell({ children, user, unread }: { children: ReactNode; user: { name: string | null; image: string | null } | null; unread: number }) {
  const path = usePathname();
  const router = useRouter();
  const mobileLayout = useSyncExternalStore(subscribeToLayout, () => matchMedia(mobileQuery).matches, () => false);
  const compact = useShell((state) => state.compact);
  const drawer = useShell((state) => state.drawer);
  const toggle = useShell((state) => state.toggle);
  const close = useShell((state) => state.close);
  const [menu, setMenu] = useState<"profile" | "notifications" | null>(null);
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [noticeError, setNoticeError] = useState("");
  const [appearance, setAppearance] = useState<"light" | "dark">("light");
  const menus = useRef<HTMLDivElement>(null);
  const query = useSearchParams().get("q") || "";
  const login = `/login?next=${encodeURIComponent(path + (query ? "?q=" + encodeURIComponent(query) : ""))}`;
  useEffect(() => {
    const closeOnPointer = (event: PointerEvent) => { if (!menus.current?.contains(event.target as Node)) setMenu(null); };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") { setMenu(null); close(); } };
    document.addEventListener("pointerdown", closeOnPointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => { document.removeEventListener("pointerdown", closeOnPointer); document.removeEventListener("keydown", closeOnEscape); };
  }, [close]);
  function theme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setAppearance(next);
    try { localStorage.setItem("streamtube-theme", next); } catch {}
  }
  async function notifications() {
    if (menu === "notifications") { setMenu(null); return; }
    setMenu("notifications"); setNoticeError(""); setNotices(null);
    if (!user) return;
    try { setNotices(await send<Notice[]>("/api/notifications", "GET")); }
    catch (error) { setNoticeError((error as Error).message); }
  }
  async function markRead(id?: string) {
    try {
      await send("/api/notifications", "PATCH", { id });
      setNotices((items) => items?.map((item) => !id || item.id === id ? { ...item, readAt: new Date().toISOString() } : item) ?? null);
      router.refresh();
    } catch (error) { setNoticeError((error as Error).message); }
  }
  function navigation(items: typeof primary) {
    return items.map(({ href, label, icon: Icon }) => {
      const selected = href === "/" ? path === "/" : path.startsWith(href);
      return <Link href={href} key={href} aria-current={selected ? "page" : undefined} title={compact ? label : undefined} onClick={close}><Icon size={19} strokeWidth={selected ? 2.15 : 1.75} /><span>{label}</span></Link>;
    });
  }
  return <div className={`shell ${compact ? "rail-compact" : ""} ${drawer ? "drawer-open" : ""}`}>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="topbar">
      <div className="top-start"><button className="icon-button menu-button" aria-label="Toggle navigation" aria-controls="side-navigation" aria-expanded={mobileLayout ? drawer : !compact} onClick={toggle}><Menu size={22} strokeWidth={1.8} /></button><Brand /></div>
      <SearchBox key={query} />
      <div className="top-end" ref={menus}>
        <Link href="/upload" className="create-button"><Plus size={19} /> <span>Create</span></Link>
        <div className="popup-anchor">
          <button className="icon-button bell-button" aria-label="Notifications" aria-expanded={menu === "notifications"} onClick={notifications}><Bell size={21} strokeWidth={1.8} />{unread > 0 && <i className="notification-dot" />}</button>
          {menu === "notifications" && <section className="popup notifications" aria-label="Notifications">
            <div className="popup-heading"><strong>Notifications</strong>{notices?.some((item) => !item.readAt) && <button className="text-button" onClick={() => markRead()}>Mark all as read</button>}</div>
            {!user && <p className="notice">Sign in to see your activity. <Link href={login} onClick={() => setMenu(null)}>Sign in <ChevronRight size={14} /></Link></p>}
            {user && !notices && !noticeError && <p className="notice">Loading notifications…</p>}
            {noticeError && <p className="notice" role="alert">{noticeError}</p>}
            {notices?.length === 0 && <p className="notice">You’re all caught up.</p>}
            {notices?.map((item) => <Link className="notice-row" key={item.id} href={item.videoId ? `/watch/${item.videoId}` : item.channel ? `/channel/${item.channel.handle}` : "/studio"} onClick={() => { void markRead(item.id); setMenu(null); }}>
              <span className={`notice-indicator ${item.readAt ? "is-read" : ""}`} /><span>{noticeText(item)}<small>{ago(item.createdAt)}</small></span>
            </Link>)}
          </section>}
        </div>
        <div className="popup-anchor">
          <button className="profile-button" aria-label="Account menu" aria-expanded={menu === "profile"} onClick={() => { setAppearance(document.documentElement.dataset.theme === "dark" ? "dark" : "light"); setMenu(menu === "profile" ? null : "profile"); }}>
            {user ? <Avatar name={user.name} image={user.image} size={34} /> : <UserRound size={18} strokeWidth={1.9} />}
          </button>
          {menu === "profile" && <section className="popup account-menu" aria-label="Account">
            <div className="popup-heading"><strong>{user?.name || (user ? "Your account" : "Guest")}</strong></div>
            {user ? <>
              <Link href="/studio" onClick={() => setMenu(null)}><Video size={17} /> Creator Studio</Link>
              <Link href="/settings" onClick={() => setMenu(null)}><Settings size={17} /> Settings</Link>
            </> : <Link href={login} onClick={() => setMenu(null)}><UserRound size={17} /> Sign in</Link>}
            <button onClick={theme}>{appearance === "dark" ? <Sun size={17} /> : <Moon size={17} />}{appearance === "dark" ? "Light mode" : "Dark mode"}</button>
            {user && <button onClick={() => void signOut({ redirectTo: "/" })}><LogOut size={17} /> Sign out</button>}
          </section>}
        </div>
      </div>
    </header>
    {drawer && <button className="drawer-backdrop" aria-label="Close navigation" onClick={close} />}
    <aside className="rail" id="side-navigation">
      <nav aria-label="Main navigation">
        <div className="nav-group">{navigation(primary)}</div>
        <div className="nav-group"><h2>Library</h2>{navigation(library)}</div>
        <div className="nav-group"><h2>Explore</h2>{navigation(secondary)}</div>
      </nav>
      <button className="rail-theme" onClick={theme} aria-label="Toggle color theme"><Moon size={17} /><span>Appearance</span></button>
    </aside>
    <main id="main-content" className="main">{children}</main>
    <nav className="bottom-nav" aria-label="Mobile navigation">{navigation(mobile)}</nav>
  </div>;
}
