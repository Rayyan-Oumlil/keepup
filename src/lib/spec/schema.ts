import { z } from "zod";
import { LIMITS } from "./limits";

const key = z.string().max(LIMITS.key);

export const specSchema = z.object({
  root: key,
  elements: z.record(
    key,
    z.object({
      type: z.string().max(LIMITS.type),
      props: z.record(z.string(), z.string().max(LIMITS.value)),
      children: z.array(key).max(LIMITS.children),
    }),
  ),
});

export const historySchema = z
  .object({
    nodes: z
      .array(
        z.object({
          id: z.number().int().min(0),
          parent: z.number().int().min(0).nullable(),
          lastChild: z.number().int().min(0).nullable(),
          label: z.string().max(4000),
          spec: specSchema,
        }),
      )
      .min(1),
    current: z.number().int().min(0),
  })
  .refine((h) => h.current < h.nodes.length && h.nodes.every((n, i) => n.id === i), "History is inconsistent.");
