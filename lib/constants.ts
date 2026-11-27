export const CATEGORIES = [
  "Technology", "Travel", "Music", "Food", "Design", "Gaming",
  "Photography", "Lifestyle", "Science", "Education",
] as const;

export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_THUMB_BYTES = 5 * 1024 * 1024;
export const VIDEO_TYPES = ["video/mp4", "video/webm"] as const;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const VISIBILITIES = ["PUBLIC", "UNLISTED", "PRIVATE"] as const;
export const WATCH_LATER = "watch-later";
