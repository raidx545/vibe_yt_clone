# StreamTube

StreamTube is a video platform built with Next.js App Router, React, TypeScript, and Tailwind CSS. PostgreSQL and Prisma persist the catalog, accounts, and viewer activity. Auth.js handles sign-in. Video files and thumbnails live in local files during development or a private S3-compatible bucket in production.

## Run locally

Install Node.js 22.12 or newer and FFmpeg with `ffprobe` on your PATH. On macOS, `brew install ffmpeg` installs both media tools.

```sh
npm ci
npm run dev:local
```

Open [StreamTube at localhost:3000](http://localhost:3000). The launcher starts a real PostgreSQL server bound to loopback on port 55432, applies the checked-in migrations, seeds the demo library, and starts Next.js. It generates a local Auth.js secret and database password on first run. The database and uploaded files persist in the ignored `.streamtube/` directory.

Browse the demo catalog without an account. To try creator tools, use **Create** in the header, register, set up your channel, then upload a file. The bundled `public/media/desk.mp4` and `public/media/short-coast.mp4` work as landscape and vertical test files.

Set `PORT` or `STREAMTUBE_DB_PORT` if the default ports are in use. The embedded launcher requires a regular user on a supported macOS, Linux, or Windows architecture. Use an external PostgreSQL instance if the embedded binaries are unavailable.

## Use your own PostgreSQL instance

1. Create a PostgreSQL database and copy `.env.example` to `.env`.
2. Set `DATABASE_URL`, `AUTH_URL`, and `AUTH_SECRET`. Generate a fresh secret with `openssl rand -base64 48`.
3. Set `MEDIA_STORAGE=local` for filesystem storage, or configure the S3 settings below.
4. Install dependencies and initialize the database.

```sh
npm ci
npm run db:deploy
npm run db:seed   # Optional demo catalog
npm run dev
```

## Production

Run on a Node.js host with a persistent PostgreSQL instance, FFmpeg, and access to your S3-compatible bucket.

- Set `AUTH_URL` to the public HTTPS origin and provide a dedicated `AUTH_SECRET`. When terminating TLS at a reverse proxy, configure it to validate the external host and replace incoming forwarding headers. Account throttling uses the client address supplied by that proxy.
- Set `MEDIA_STORAGE=s3`, `S3_BUCKET`, and `S3_REGION`. Use IAM or set AWS credentials on the server. For non-AWS providers, set `S3_ENDPOINT` and enable `S3_FORCE_PATH_STYLE` if your provider requires it. Give the service list-independent object read, write, and delete access to its bucket. Keep the bucket private. The app checks access in PostgreSQL before serving media, including byte-range requests.
- For Google OAuth, set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`. In your Google OAuth client, register `https://YOUR_HOST/api/auth/callback/google` as the redirect URL. For local OAuth, register the matching `http://localhost:3000/api/auth/callback/google` URL. The sign-in form displays Google only when both credentials are configured. Password accounts with a matching email retain their existing sign-in method.
- Uploads accept up to 100 MB per video and 5 MB per thumbnail. Configure your proxy to allow roughly 106 MB per request and accommodate processing time. Allow enough memory and temporary disk for concurrent uploads. The service validates video streams with `ffprobe` and generates a thumbnail with FFmpeg when needed. `FFPROBE_PATH` and `FFMPEG_PATH` can override the executable paths.
- Host the app on infrastructure you control if your hosting provider imposes a request body limit below the documented maximum.

```sh
npm ci
npm run db:deploy
npm run build
npm start
```

Public videos appear in discovery. Unlisted videos are viewable through their direct links. Private videos, thumbnails, and media are restricted to the channel owner. Playback quality selection is available for clips with alternate encodes. Uploads serve the original file and do not automatically create an adaptive rendition ladder.

Trending uses recorded views from the past seven days and uses lifetime totals to break ties. Recommendations use the watched video’s category and categories from recent watch history. Studio shows recorded views, subscribers, likes, and comments, with a daily UTC views chart. The demo clips are short, silent examples animated from original generated stills. Their lifetime view counts, channel names, and example comment are seed data. Manrope is bundled under its included SIL Open Font License.

## Deploy a demo on Vercel

1. Provision hosted PostgreSQL with Neon or another [Vercel Marketplace Postgres provider](https://vercel.com/docs/postgres). Use the provider's pooled connection string for the app and its direct connection string for local migrations if the provider supplies both.
2. In the project folder, create an ignored `.env` from `.env.example` if needed. Set its `DATABASE_URL` to the hosted database's direct URL, then run:

   ```sh
   npm ci
   npm run db:deploy
   npm run db:seed
   ```

   Seeding is optional, but it populates the featured feed and sample Shorts. Run `npm run db:deploy` against the hosted database again whenever you release a schema migration.
3. In [Vercel's New Project screen](https://vercel.com/new), import `raidx545/vibe_yt_clone`. Select **Next.js**, use the repository root, choose **Node.js 22.x** or newer, and keep the build command `npm run build`.
4. Add these production environment variables in Vercel:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | Hosted Postgres connection string, preferably pooled |
   | `AUTH_SECRET` | A fresh value from `openssl rand -base64 48` |
   | `AUTH_URL` | The exact production origin shown by Vercel, such as `https://your-project.vercel.app` |

   If the domain is assigned after the first deploy, add `AUTH_URL` in **Settings → Environment Variables** and redeploy. Use that production domain to sign in. For Google sign-in, also set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` and register the production origin plus `/api/auth/callback/google` with Google.
5. Open the production URL and verify the seeded feed, playback, email sign-up, and sign-in.

The demo plays the clips bundled in the repository. User uploads currently send a multipart request through a Next.js function and need FFmpeg and `ffprobe` at runtime. Vercel's default function request limit is 4.5 MB, which includes the video, thumbnail, and form data. S3 credentials alone do not resolve either constraint. For the full 100 MB upload path, use the Node.js hosting setup above. To support full uploads with a Vercel frontend, the application would need direct-to-storage uploads and a separate media-processing step. [Vercel Functions limits](https://vercel.com/docs/functions/limitations) · [Direct-upload guidance](https://vercel.com/kb/guide/how-to-bypass-vercel-body-size-limit-serverless-functions)

## Tests

```sh
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

Run the browser test with the seeded local server active. Use `STREAMTUBE_TEST_URL` for another test origin or `PLAYWRIGHT_EXECUTABLE_PATH` for a locally installed Chromium browser. The smoke test creates disposable accounts and a channel in the target database. It deletes the uploaded test clip after the run. Use a development or disposable database.
