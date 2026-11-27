import { createHash } from "node:crypto";
import { db } from "./db";

export async function allowAttempt(scope: string, identity: string, limit: number) {
  const key = createHash("sha256").update(scope + ":" + identity).digest("hex");
  const window = 15 * 60 * 1000;
  const bucket = new Date(Math.floor(Date.now() / window) * window);
  const [record] = await db.$transaction([
    db.authThrottle.upsert({
      where: { key_bucket: { key, bucket } },
      create: { key, bucket },
      update: { attempts: { increment: 1 } },
    }),
    db.authThrottle.deleteMany({ where: { bucket: { lt: new Date(bucket.getTime() - window) } } }),
  ]);
  return record.attempts <= limit;
}

export function clientAddress(headers: Headers) {
  return headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "local";
}
