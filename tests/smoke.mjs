import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";

const baseURL = process.env.STREAMTUBE_TEST_URL || "http://localhost:3000";
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined });
const suffix = Date.now().toString(36);
const creatorContext = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 }, colorScheme: "light" });
const viewerContext = await browser.newContext({ baseURL });
const mobileContext = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const creator = await creatorContext.newPage();
const viewer = await viewerContext.newPage();
const mobile = await mobileContext.newPage();
const errors = [];
for (const page of [creator, viewer, mobile]) {
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (error) => errors.push(error.message));
}
const fixture = fileURLToPath(new URL("../public/media/desk.mp4", import.meta.url));
let uploadedId;

async function register(page, name) {
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Display name").fill(name);
  await page.getByLabel("Email").fill(`${name.toLowerCase()}-${suffix}@example.test`);
  await page.locator('input[name="password"]').fill("example-test-password");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

async function api(context, path, options = {}) {
  return context.request.fetch(path, { ...options, headers: { origin: new URL(baseURL).origin, ...options.headers } });
}

try {
  await creator.goto("/");
  await expect(creator.getByRole("heading", { name: "Somewhere in the Rockies" })).toBeVisible();
  await creator.getByRole("button", { name: "Next featured video" }).click();
  await expect(creator.getByRole("heading", { name: "Where the land meets the sea" })).toBeVisible();
  await creator.getByRole("link", { name: "Technology", exact: true }).click();
  await expect(creator.getByRole("heading", { name: "Technology", exact: true })).toBeVisible();
  await creator.goto("/?page=2");
  await expect(creator.getByRole("link", { name: "Somewhere in the Rockies", exact: true })).toBeVisible();
  await creator.getByRole("combobox", { name: "Search" }).fill("desk");
  await expect(creator.getByRole("option", { name: "I rebuilt my desk setup from scratch" })).toBeVisible();
  await creator.getByRole("combobox", { name: "Search" }).press("ArrowDown");
  await creator.getByRole("combobox", { name: "Search" }).press("Enter");
  await expect(creator.getByRole("heading", { name: /Results for/ })).toBeVisible();
  await creator.getByRole("link", { name: "Most viewed" }).click();
  await expect(creator).toHaveURL(/sort=views/);
  await creator.goto("/trending");
  await expect(creator.getByRole("heading", { name: "Trending" })).toBeVisible();
  console.log("Passed browsing, categories, pagination, search suggestions, sorting and trending");

  await creator.goto("/watch/rockies");
  await creator.getByRole("button", { name: "Play video", exact: true }).click();
  await expect.poll(() => creator.locator("video").evaluate((video) => video.currentTime)).toBeGreaterThan(0.2);
  await creator.getByRole("button", { name: "Playback settings" }).click();
  await creator.getByLabel("Speed", { exact: true }).selectOption("1.5");
  await creator.getByLabel("Quality", { exact: true }).selectOption("360p");
  await expect.poll(() => creator.locator("video").evaluate((video) => video.currentSrc)).toContain("rockies-360.mp4");
  await expect.poll(() => creator.locator("video").evaluate((video) => video.playbackRate)).toBe(1.5);
  await creator.getByRole("button", { name: "Mute", exact: true }).click();
  await expect.poll(() => creator.locator("video").evaluate((video) => video.muted)).toBe(true);
  await creator.getByRole("button", { name: "Fullscreen", exact: true }).click();
  await expect.poll(() => creator.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await creator.getByRole("button", { name: "Exit fullscreen", exact: true }).click();
  await creator.getByLabel("Autoplay next").check();
  await creator.locator("video").evaluate((video) => { video.currentTime = video.duration - 0.4; });
  await creator.waitForURL((url) => url.pathname.startsWith("/watch/") && url.pathname !== "/watch/rockies");

  await mobile.goto("/");
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), 390);
  await mobile.getByRole("button", { name: "Open search" }).click();
  await expect(mobile.getByRole("combobox", { name: "Search" })).toBeFocused();
  await mobile.getByRole("button", { name: "Close search" }).click();
  await mobile.getByRole("button", { name: "Toggle navigation" }).click();
  await expect(mobile.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await mobile.getByRole("button", { name: "Toggle color theme" }).click();
  await mobile.reload();
  await expect(mobile.locator("html")).toHaveAttribute("data-theme", "dark");
  await creator.goto("/shorts");
  const shorts = creator.locator(".short-slot video");
  await expect.poll(() => shorts.nth(0).evaluate((video) => video.paused)).toBe(false);
  await creator.getByRole("button", { name: "Next short" }).click();
  await expect.poll(() => shorts.nth(1).evaluate((video) => video.paused)).toBe(false);
  await expect.poll(() => shorts.nth(0).evaluate((video) => video.paused)).toBe(true);
  console.log("Passed playback, speed, resolution, mute, fullscreen, autoplay, Shorts and mobile navigation");

  const anonymousUpload = await api(viewerContext, "/api/videos", { method: "POST" });
  assert.equal(anonymousUpload.status(), 401);
  const missingOrigin = await viewerContext.request.post("/api/register", { data: {} });
  assert.equal(missingOrigin.status(), 403);

  await creator.goto("/studio");
  await expect(creator).toHaveURL(/\/login\?next=%2Fstudio/);
  await register(creator, "Creator");
  await expect(creator.getByRole("heading", { name: "Create your channel" })).toBeVisible();
  await creator.getByRole("link", { name: "Create a channel" }).click();
  await creator.getByLabel("Channel name").fill("Smoke Studio");
  await creator.getByLabel("Handle").fill(`smoke-${suffix}`);
  await creator.getByLabel("Description").fill("Temporary verification channel");
  await creator.getByRole("button", { name: "Create channel" }).click();
  await expect(creator.getByRole("heading", { name: "Your channel" })).toBeVisible();
  await creator.getByLabel("Display name").fill("Studio Creator");
  await creator.getByRole("button", { name: "Save profile" }).click();
  await expect(creator.getByRole("status").filter({ hasText: "Changes saved" }).first()).toBeVisible();
  await viewer.goto("/login");
  await register(viewer, "Viewer");
  await viewer.goto(`/channel/smoke-${suffix}`);
  await viewer.getByRole("button", { name: "Subscribe", exact: true }).click();
  await expect(viewer.getByRole("button", { name: "Subscribed", exact: true })).toBeVisible();
  await creator.getByRole("button", { name: "Notifications" }).click();
  await expect(creator.getByText("Viewer subscribed to your channel")).toBeVisible();
  await creator.getByRole("button", { name: "Mark all as read" }).click();

  await creator.goto("/upload");
  const selectedFile = creator.getByLabel("Video file", { exact: true });
  await expect(async () => {
    await selectedFile.setInputFiles(fixture);
    await expect(creator.getByText("desk.mp4", { exact: true })).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
  await creator.getByLabel("Title", { exact: true }).fill("Smoke test upload");
  await creator.getByLabel("Description").fill("Searchable verification clip");
  await creator.getByLabel("Category").selectOption("Travel");
  await creator.getByLabel("Visibility").selectOption("PRIVATE");
  await creator.getByRole("button", { name: "Upload video", exact: true }).click();
  await expect(creator.getByText("Video uploaded.")).toBeVisible({ timeout: 30_000 });
  const href = await creator.getByRole("link", { name: /Smoke test upload/ }).getAttribute("href");
  uploadedId = href.split("/").at(-1);
  assert.equal((await api(viewerContext, `/api/media/${uploadedId}/video`)).status(), 404);
  assert.equal((await api(viewerContext, `/api/media/${uploadedId}/thumbnail`)).status(), 404);
  assert.equal((await api(viewerContext, `/api/videos/${uploadedId}`, { method: "DELETE" })).status(), 404);
  const range = await api(creatorContext, `/api/media/${uploadedId}/video`, { headers: { range: "bytes=0-63" } });
  assert.equal(range.status(), 206);
  assert.equal((await range.body()).byteLength, 64);

  await creator.getByRole("button", { name: "Edit Smoke test upload" }).click();
  const edit = creator.getByRole("dialog", { name: "Edit video" });
  await edit.getByLabel("Title", { exact: true }).fill("Smoke test posted");
  await edit.getByLabel("Visibility").selectOption("UNLISTED");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(creator.getByRole("link", { name: /Smoke test posted/ })).toBeVisible();
  assert.equal((await api(viewerContext, `/api/media/${uploadedId}/video`, { method: "HEAD" })).status(), 200);
  await viewer.goto("/search?q=Smoke+test+posted");
  await expect(viewer.getByRole("heading", { name: "No videos found" })).toBeVisible();
  await creator.getByRole("button", { name: "Edit Smoke test posted" }).click();
  await edit.getByLabel("Visibility").selectOption("PUBLIC");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit).not.toBeVisible();
  await expect(creator.getByText("public", { exact: true })).toBeVisible();
  await viewer.goto("/subscriptions");
  await expect(viewer.getByRole("link", { name: "Smoke test posted", exact: true })).toBeVisible();
  await viewer.getByRole("button", { name: "Notifications" }).click();
  await expect(viewer.getByText("Smoke Studio uploaded Smoke test posted")).toBeVisible();
  console.log("Passed sign-up, protected routes, profile, channels, real upload, range streaming, visibility and notifications");

  await viewer.goto(href);
  await viewer.getByRole("button", { name: "Like", exact: true }).click();
  await expect(viewer.getByRole("button", { name: "Like", exact: true })).toHaveAttribute("aria-pressed", "true");
  await viewer.getByRole("button", { name: "Dislike", exact: true }).click();
  await expect(viewer.getByRole("button", { name: "Dislike", exact: true })).toHaveAttribute("aria-pressed", "true");
  await viewer.getByRole("button", { name: "Like", exact: true }).click();
  await expect(viewer.getByRole("button", { name: "Like", exact: true })).toHaveAttribute("aria-pressed", "true");
  await viewer.getByLabel("Your comment").fill("A verified comment");
  await viewer.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(viewer.getByText("A verified comment", { exact: true })).toBeVisible();
  await viewer.getByRole("button", { name: "Reply", exact: true }).click();
  await viewer.getByLabel("Your reply").fill("A verified reply");
  await viewer.getByRole("button", { name: "Reply", exact: true }).last().click();
  await expect(viewer.getByText("A verified reply", { exact: true })).toBeVisible();
  await viewer.getByRole("button", { name: "Share", exact: true }).click();
  await expect(viewer.getByLabel("Video link")).toHaveValue(baseURL + href);
  await viewer.getByRole("button", { name: "Close share" }).click();
  await viewer.getByRole("button", { name: "Save", exact: true }).click();
  await viewer.getByRole("checkbox", { name: "Watch later" }).click();
  await expect(viewer.getByRole("checkbox", { name: "Watch later" })).toBeChecked();
  await viewer.getByLabel("New playlist name").fill("Smoke collection");
  await viewer.getByRole("button", { name: "Create", exact: true }).click();
  await expect(viewer.getByRole("checkbox", { name: "Smoke collection" })).toBeChecked();
  await viewer.getByRole("button", { name: "Close playlists" }).click();
  await viewer.getByRole("button", { name: "Play video", exact: true }).click();
  await expect.poll(() => viewer.locator("video").evaluate((video) => video.currentTime), { timeout: 15_000 }).toBeGreaterThan(6);
  await viewer.getByRole("button", { name: "Pause", exact: true }).click();

  await viewer.goto("/library/history");
  await expect(viewer.getByRole("link", { name: "Smoke test posted", exact: true })).toBeVisible();
  await viewer.goto("/library/liked");
  await expect(viewer.getByRole("link", { name: "Smoke test posted", exact: true })).toBeVisible();
  await viewer.goto("/library/watch-later");
  await expect(viewer.getByRole("link", { name: "Smoke test posted", exact: true })).toBeVisible();
  await viewer.getByRole("button", { name: "Remove from playlist" }).click();
  await expect(viewer.getByRole("heading", { name: "Watch later is empty" })).toBeVisible();
  await viewer.goto("/library/playlists");
  await viewer.getByRole("link", { name: /Smoke collection/ }).click();
  await expect(viewer.getByRole("link", { name: "Smoke test posted", exact: true })).toBeVisible();
  await viewer.getByRole("button", { name: "Edit playlist" }).click();
  const list = viewer.getByRole("dialog", { name: "Edit playlist" });
  await list.getByLabel("Name", { exact: true }).fill("Updated collection");
  await list.getByRole("button", { name: "Save changes" }).click();
  await expect(viewer.getByRole("heading", { name: "Updated collection" })).toBeVisible();
  await viewer.getByRole("button", { name: "Account menu" }).click();
  await viewer.getByRole("button", { name: "Sign out" }).click();
  await viewer.waitForURL(baseURL + "/");
  await viewer.goto("/login");
  await viewer.getByLabel("Email").fill(`viewer-${suffix}@example.test`);
  await viewer.locator('input[name="password"]').fill("example-test-password");
  await viewer.getByRole("button", { name: "Sign in", exact: true }).click();
  await viewer.waitForURL(baseURL + "/");
  await viewer.goto("/subscriptions");
  await viewer.getByRole("button", { name: "Subscribed", exact: true }).click();
  await expect(viewer.getByRole("heading", { name: "Your subscription feed is empty" })).toBeVisible();
  await creator.goto("/studio");
  await expect(creator.getByRole("region", { name: "Views in the last 7 days" })).toBeVisible();
  await expect(creator.locator(".stat-panel").filter({ hasText: "Total views" }).locator("strong")).toHaveText("1");
  await creator.getByRole("button", { name: "Delete Smoke test posted" }).click();
  await creator.getByRole("button", { name: "Delete video", exact: true }).click();
  await expect(creator.getByRole("heading", { name: "You haven’t uploaded a video yet" })).toBeVisible();
  assert.equal((await api(viewerContext, `/api/media/${uploadedId}/video`)).status(), 404);
  uploadedId = undefined;
  assert.deepEqual(errors, []);
  console.log("Passed reactions, comments and replies, sharing, both kinds of playlists, history, logout/login, analytics and deletion");
} finally {
  if (uploadedId) await api(creatorContext, `/api/videos/${uploadedId}`, { method: "DELETE" }).catch(() => {});
  await browser.close();
}
