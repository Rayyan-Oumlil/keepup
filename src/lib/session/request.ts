import { z } from "zod";
import { LIMITS } from "@/lib/spec/limits";
import { specSchema } from "@/lib/spec/schema";
import { MAX_PINS } from "./pins";

export const MAX_IMAGES = 3;
/** Base64 length. About 5 MB of picture, the smallest provider limit. */
const MAX_IMAGE_CHARS = 7_000_000;
export const MAX_BODY_BYTES = 24_000_000;

export const imageSchema = z.object({
  mediaType: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif"]),
  data: z.string().regex(/^[A-Za-z0-9+/]+=*$/).max(MAX_IMAGE_CHARS),
});

export type ReferenceImage = z.infer<typeof imageSchema>;

export const generateRequestSchema = z.object({
  utterance: z.string().trim().min(1).max(4000),
  spec: specSchema,
  scope: z.string().max(LIMITS.key).nullable(),
  /** Several picked elements. Only these may change. */
  pins: z.array(z.string().max(LIMITS.key)).min(2).max(MAX_PINS).optional(),
  /** What the pointer is over, and what was changed last: what "this" or "it" may mean. */
  pointer: z.string().max(LIMITS.key).nullable().optional(),
  recent: z.string().max(LIMITS.key).nullable().optional(),
  /** The name of the page being looked at, when the screen has several. */
  page: z.string().max(LIMITS.value).nullable().optional(),
  /** Which of several designs of the same request this one is. */
  variant: z.number().int().min(1).max(3).optional(),
  feedback: z.string().max(1000).optional(),
  images: z.array(imageSchema).max(MAX_IMAGES).optional(),
});

export type GenerateRequest = z.infer<typeof generateRequestSchema>;
