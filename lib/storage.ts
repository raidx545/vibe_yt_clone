import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Readable } from "node:stream";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { HttpError } from "./http";
import { parseRange } from "./ranges";

const root = resolve(/* turbopackIgnore: true */ process.env.MEDIA_LOCAL_DIR || ".streamtube/media");
let client: S3Client | undefined;

function bucket() {
  if (process.env.MEDIA_STORAGE === "local" || (!process.env.MEDIA_STORAGE && process.env.NODE_ENV !== "production")) return null;
  const name = process.env.S3_BUCKET;
  if (!name) throw new HttpError(503, "Cloud media storage is not configured.");
  return name;
}

function s3() {
  return client ??= new S3Client({
    region: process.env.S3_REGION || "us-east-1",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
  });
}

function localPath(key: string) {
  if (!/^[a-z0-9-]+\.(mp4|webm|webp)$/.test(key)) throw new HttpError(404, "Media unavailable.");
  return join(/* turbopackIgnore: true */ root, key);
}

export async function storeMedia(key: string, body: Buffer, contentType: string) {
  const Bucket = bucket();
  if (Bucket) {
    await s3().send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }));
  } else {
    await mkdir(root, { recursive: true, mode: 0o700 });
    await writeFile(localPath(key), body, { flag: "wx", mode: 0o600 });
  }
}

export async function removeMedia(keys: (string | null)[]) {
  const results = await Promise.allSettled(keys.flatMap((key) => key ? [(async () => {
    const Bucket = bucket();
    if (Bucket) await s3().send(new DeleteObjectCommand({ Bucket, Key: key }));
    else await rm(localPath(key), { force: true });
  })()] : []));
  for (const result of results) if (result.status === "rejected") console.error("Media cleanup failed", result.reason);
}

export async function serveMedia(request: Request, key: string, mime: string, visibility: string) {
  const Bucket = bucket();
  const size = Bucket
    ? (await s3().send(new HeadObjectCommand({ Bucket, Key: key }))).ContentLength ?? 0
    : (await stat(/* turbopackIgnore: true */ localPath(key))).size;
  const requested = parseRange(request.headers.get("range"), size);
  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Content-Type": mime,
    "Cache-Control": visibility === "PUBLIC" ? "public, max-age=0, must-revalidate" : "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (requested === false) {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }

  const range = requested ? `bytes=${requested.start}-${requested.end}` : undefined;
  if (requested) headers.set("Content-Range", `bytes ${requested.start}-${requested.end}/${size}`);
  headers.set("Content-Length", String(requested ? requested.end - requested.start + 1 : size));
  if (request.method === "HEAD") return new Response(null, { status: requested ? 206 : 200, headers });

  const body = Bucket
    ? (await s3().send(new GetObjectCommand({ Bucket, Key: key, Range: range }), { abortSignal: request.signal })).Body?.transformToWebStream()
    : Readable.toWeb(createReadStream(/* turbopackIgnore: true */ localPath(key), requested ?? undefined)) as ReadableStream<Uint8Array>;
  if (!body) throw new HttpError(404, "Media unavailable.");
  return new Response(body, { status: requested ? 206 : 200, headers });
}
