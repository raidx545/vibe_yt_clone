import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const creators = [
  ["northbound", "Northbound Films", "#365f52", "Small stories from the great outdoors."],
  ["ordinary", "Ordinary Studio", "#814d3d", "Considered spaces and everyday rituals."],
  ["fieldnotes", "Field Notes", "#276371", "Postcards from places worth getting lost in."],
  ["signal", "Signal Lab", "#484688", "A closer look at the things we listen to and live with."],
  ["kitchen", "The Midnight Kitchen", "#9a4832", "Comfort food for late nights."],
  ["grain", "Silver Grain", "#605946", "Photography, film, and the joy of looking closely."],
  ["afterdark", "After Dark", "#633b7a", "Small escapes after the sun goes down."],
  ["orbit", "Out of Orbit", "#2f507d", "A little perspective from space."],
];

const clips = [
  { id: "desk", title: "I rebuilt my desk setup from scratch", author: "ordinary", category: "Technology", days: 2, views: 128000, duration: 26, description: "Warm light, a walnut desk, and a little room to think. A visual tour of a workspace reset." },
  { id: "coast", title: "The wild coast of the Pacific Northwest", author: "fieldnotes", category: "Travel", days: 4, views: 246000, duration: 33, description: "A short aerial study of breaking waves, old-growth forest, and the meeting of sea and stone." },
  { id: "headphones", title: "The headphones I keep coming back to", author: "signal", category: "Music", days: 7, views: 89000, duration: 21, description: "A studio close-up of a pair of everyday headphones in cobalt light." },
  { id: "ramen", title: "A bowl of ramen worth staying up for", author: "kitchen", category: "Food", days: 12, views: 74000, duration: 29, description: "An overhead visual study of late-night ramen, with jammy egg, scallions, and a deep golden broth." },
  { id: "film", title: "Taking my film camera everywhere", author: "grain", category: "Photography", days: 13, views: 57000, duration: 28, description: "An ode to the simple pleasure of carrying an old camera." },
  { id: "city", title: "Night drive through a neon city", author: "afterdark", category: "Gaming", days: 14, views: 326000, duration: 30, description: "A neon cityscape and a retro coupe, inspired by late-night driving games." },
  { id: "forms", title: "In praise of simple forms", author: "ordinary", category: "Design", days: 16, views: 48000, duration: 28, description: "Concrete forms and the way shadows change what we see." },
  { id: "slow", title: "The quiet art of a slow morning", author: "ordinary", category: "Lifestyle", days: 18, views: 102000, duration: 25, description: "Coffee, a book, and a moment away from the rush." },
  { id: "orbit", title: "Earth, from a little farther away", author: "orbit", category: "Science", days: 20, views: 172000, duration: 32, description: "A blue-hour look at our home from orbit." },
  { id: "rockies", title: "Somewhere in the Rockies", author: "northbound", category: "Travel", days: 23, views: 316000, duration: 48, description: "A still morning, an alpine lake, and the Rockies waking up in their own time.", feature: 0, qualities: { "540p": "/media/rockies.mp4", "360p": "/media/rockies-360.mp4" } },
  { id: "coast-cut", art: "coast", title: "Where the land meets the sea", author: "fieldnotes", category: "Travel", days: 32, views: 22000, duration: 33, description: "A visual postcard from the rugged Pacific Coast.", feature: 1 },
  { id: "city-cut", art: "city", title: "Neon after hours", author: "afterdark", category: "Gaming", days: 34, views: 47000, duration: 30, description: "A pocket of neon light on an otherwise quiet night.", feature: 2 },
  { id: "light-study", art: "forms", title: "How the sun shapes a room", author: "ordinary", category: "Education", days: 39, views: 8400, duration: 28, description: "A short example of direct light and shadow in architectural photography." },
];

async function main() {
  const channels = new Map<string, string>();
  for (const [handle, name, color, description] of creators) {
    const user = await db.user.upsert({
      where: { email: handle + "@demo.streamtube.invalid" }, update: {},
      create: { email: handle + "@demo.streamtube.invalid", name },
    });
    const channel = await db.channel.upsert({
      where: { userId: user.id }, update: {}, create: { userId: user.id, handle: "st-" + handle, name, color, description },
    });
    channels.set(handle, channel.id);
  }
  const now = Date.now();
  for (const clip of clips) {
    const art = clip.art ?? clip.id;
    await db.video.upsert({
      where: { id: clip.id }, update: {},
      create: {
        id: clip.id, title: clip.title, description: clip.description, duration: clip.duration,
        views: clip.views, category: clip.category, featuredRank: clip.feature, qualities: clip.qualities,
        thumbnail: `/media/${art}.webp`, sampleSource: `/media/${art}.mp4`, channelId: channels.get(clip.author)!,
        createdAt: new Date(now - clip.days * 86_400_000),
      },
    });
  }
  for (const [art, author, title, category] of [
    ["coast", "fieldnotes", "Twelve seconds on the coast", "Travel"],
    ["city", "afterdark", "A moment under neon lights", "Gaming"],
    ["ramen", "kitchen", "A little midnight comfort", "Food"],
  ]) {
    await db.video.upsert({
      where: { id: "short-" + art }, update: {},
      create: { id: "short-" + art, title, category, duration: 12, isShort: true, views: 17000,
        thumbnail: `/media/${art}.webp`, sampleSource: `/media/short-${art}.mp4`, channelId: channels.get(author)! },
    });
  }
  const commenter = await db.user.findUniqueOrThrow({ where: { email: "fieldnotes@demo.streamtube.invalid" } });
  await db.comment.upsert({
    where: { id: "rockies-demo-comment" }, update: {},
    create: { id: "rockies-demo-comment", videoId: "rockies", userId: commenter.id, body: "That reflection on the lake is my favorite part." },
  }).catch((error) => {
    if (error.code !== "P2003") throw error;
  });
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
