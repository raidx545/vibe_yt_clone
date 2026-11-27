import assert from "node:assert/strict";
import { test } from "node:test";
import { duration, internalPath } from "../lib/format";
import { parseRange } from "../lib/ranges";
import { signupInput, videoInput } from "../lib/validation";

test("byte ranges support seeking and reject malformed or impossible requests", () => {
  assert.equal(parseRange(null, 100), null);
  assert.deepEqual(parseRange("bytes=0-9", 100), { start: 0, end: 9 });
  assert.deepEqual(parseRange("bytes=50-", 100), { start: 50, end: 99 });
  assert.deepEqual(parseRange("bytes=-12", 100), { start: 88, end: 99 });
  assert.deepEqual(parseRange("bytes=96-150", 100), { start: 96, end: 99 });
  for (const input of ["bytes=100-", "bytes=-0", "bytes=8-3", "bytes=-", "bytes=0-1,5-8", "items=1-3"]) {
    assert.equal(parseRange(input, 100), false, input);
  }
});

test("account return URLs stay on StreamTube", () => {
  assert.equal(internalPath("/watch/test?autoplay=1"), "/watch/test?autoplay=1");
  for (const input of ["//outside.example", "/\\outside.example", "/\t/outside.example", "/a/..//outside.example", "https://outside.example"]) {
    assert.equal(internalPath(input), "/", input);
  }
});

test("video validation enforces supported categories and visibility", () => {
  const video = { title: "Trip to the coast", description: "", category: "Travel", visibility: "UNLISTED", isShort: false };
  assert.equal(videoInput.safeParse(video).success, true);
  assert.equal(videoInput.safeParse({ ...video, category: "Made up" }).success, false);
  assert.equal(videoInput.safeParse({ ...video, visibility: "ANYONE" }).success, false);
  assert.equal(duration(3671), "1:01:11");
});

test("credentials normalize email addresses and reject passwords truncated by bcrypt", () => {
  const account = { name: "Viewer", email: " Viewer@Example.test ", password: "Longpassword" };
  assert.equal(signupInput.parse(account).email, "viewer@example.test");
  assert.equal(signupInput.safeParse({ ...account, password: "🚀".repeat(20) }).success, false);
});
