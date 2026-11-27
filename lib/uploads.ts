import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { HttpError } from "./http";
import { IMAGE_TYPES, MAX_THUMB_BYTES, MAX_VIDEO_BYTES, VIDEO_TYPES } from "./constants";

const run = promisify(execFile);

export async function readUpload(request: Request) {
  if (!request.body || !request.headers.get("content-type")?.startsWith("multipart/form-data;")) {
    throw new HttpError(400, "Select a video to upload.");
  }
  const max = MAX_VIDEO_BYTES + MAX_THUMB_BYTES + 128 * 1024;
  if (Number(request.headers.get("content-length")) > max) throw new HttpError(413, "The upload is too large.");
  let bytes = 0;
  const limited = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      if (bytes > max) throw new HttpError(413, "The upload is too large.");
      controller.enqueue(chunk);
    },
  }));
  try {
    return await new Response(limited, { headers: { "Content-Type": request.headers.get("content-type")! } }).formData();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "The upload could not be read.");
  }
}

export async function prepareMedia(video: FormDataEntryValue | null, thumbnail: FormDataEntryValue | null, isShort: boolean) {
  if (!(video instanceof File) || !video.size || video.size > MAX_VIDEO_BYTES || !VIDEO_TYPES.some((type) => type === video.type)) {
    throw new HttpError(400, "Choose an MP4 or WebM video up to 100 MB.");
  }
  const hasThumbnail = thumbnail instanceof File && thumbnail.size > 0;
  if (hasThumbnail && (thumbnail.size > MAX_THUMB_BYTES || !IMAGE_TYPES.some((type) => type === thumbnail.type))) {
    throw new HttpError(400, "Choose a JPEG, PNG, or WebP thumbnail up to 5 MB.");
  }
  const videoBytes = Buffer.from(await video.arrayBuffer());
  const extension = video.type === "video/mp4" ? "mp4" : "webm";
  if (extension === "mp4" ? videoBytes.toString("ascii", 4, 8) !== "ftyp" : videoBytes.subarray(0, 4).toString("hex") !== "1a45dfa3") {
    throw new HttpError(400, "The video format does not match the file.");
  }
  const directory = await mkdtemp(join(tmpdir(), "streamtube-upload-"));
  const input = join(directory, "upload." + extension);
  const still = join(directory, "thumbnail.jpg");
  try {
    await writeFile(input, videoBytes);
    let metadata: { format?: { duration?: string; format_name?: string }; streams?: { width: number; height: number; codec_name: string; codec_type: string; disposition?: { attached_pic: number } }[] };
    try {
      const { stdout } = await run(process.env.FFPROBE_PATH || "ffprobe", [
        "-v", "error", "-protocol_whitelist", "file", "-show_format", "-show_streams", "-of", "json", "-i", input,
      ], { timeout: 12_000, maxBuffer: 512 * 1024 });
      metadata = JSON.parse(stdout);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new HttpError(503, "Video processing is unavailable.");
      throw new HttpError(400, "The video could not be decoded.");
    }
    const duration = Math.ceil(Number(metadata.format?.duration));
    const stream = metadata.streams?.find((item) => item.codec_type === "video" && !item.disposition?.attached_pic);
    const codecs = extension === "mp4" ? ["h264", "av1"] : ["vp8", "vp9", "av1"];
    if (!stream?.width || !stream.height || !codecs.includes(stream.codec_name) || !Number.isFinite(duration) || duration < 1 || duration > 86_400) {
      throw new HttpError(400, "Use H.264 or AV1 for MP4, or VP8, VP9, or AV1 for WebM.");
    }
    if (isShort && (duration > 180 || stream.width >= stream.height)) {
      throw new HttpError(400, "Shorts must be vertical and up to 3 minutes long.");
    }

    let thumbnailBytes: Buffer;
    try {
      if (!hasThumbnail) {
        await run(process.env.FFMPEG_PATH || "ffmpeg", [
          "-nostdin", "-v", "error", "-protocol_whitelist", "file", "-threads", "2", "-i", input, "-map", "0:V:0",
          "-frames:v", "1", "-vf", "scale=960:-2", "-threads", "2", "-f", "image2", "-update", "1", still,
        ], { timeout: 10_000, maxBuffer: 128 * 1024 });
      }
      const image = hasThumbnail ? Buffer.from(await thumbnail.arrayBuffer()) : await readFile(still);
      thumbnailBytes = await sharp(image, { limitInputPixels: 32_000_000 }).rotate().resize(960, 540, { fit: "cover" }).webp({ quality: 85 }).toBuffer();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT" && !hasThumbnail) throw new HttpError(503, "Thumbnail processing is unavailable.");
      throw new HttpError(400, hasThumbnail ? "The thumbnail could not be read." : "A thumbnail could not be extracted. Try uploading a custom thumbnail.");
    }
    return { videoBytes, thumbnailBytes, duration, extension, mimeType: video.type };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
