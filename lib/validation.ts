import { z } from "zod";
import { CATEGORIES, VISIBILITIES } from "./constants";

export const email = z.string().trim().toLowerCase().email().max(254);
export const password = z.string().min(8).max(72).refine((value) =>
  new TextEncoder().encode(value).length <= 72, "Use no more than 72 bytes");
export const loginInput = z.object({ email, password });
export const signupInput = loginInput.extend({ name: z.string().trim().min(2).max(60) });
export const id = z.string().min(1).max(100).regex(/^[a-zA-Z0-9_-]+$/);
export const videoInput = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(5000),
  category: z.enum(CATEGORIES),
  visibility: z.enum(VISIBILITIES),
  isShort: z.boolean(),
});
export const channelInput = z.object({
  name: z.string().trim().min(2).max(60),
  handle: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9_-]{2,29}$/),
  description: z.string().trim().max(1000),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
export const playlistInput = z.object({
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().max(400),
});
export const commentInput = z.object({
  body: z.string().trim().min(1).max(2000),
  parentId: id.optional(),
});
export const sortInput = z.enum(["relevance", "latest", "views"]);
export type Sort = z.infer<typeof sortInput>;
