import { initials } from "@/lib/format";

export function Avatar({ name, image, color, size = 36 }: { name?: string | null; image?: string | null; color?: string; size?: number }) {
  return <span className="avatar" aria-hidden="true" style={{ backgroundColor: color, width: size, height: size, fontSize: size * 0.35 }}>
    {image ? <img src={image} alt="" referrerPolicy="no-referrer" /> : initials(name)}
  </span>;
}
