import { z } from "zod";
import type { JSONContent } from "@tiptap/react";
export const idSchema = z.object({ id: z.uuid() });
export const filtersSchema = z.object({
  q: z.string().max(150).default(""),
  category: z.string().default(""),
  page: z.number().int().min(1).default(1),
});
export const postSchema = z.object({
  id: z.uuid(),
  revision: z.number().int().positive(),
  title: z.string().max(200),
  subtitle: z.string().max(300),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(200),
  category_id: z.uuid().nullable(),
  author_name: z.string().max(150),
  excerpt: z.string().max(600),
  content: z.custom<JSONContent>(
    (v) => typeof v === "object" && v !== null && "type" in v && v.type === "doc",
  ),
  cover_path: z.string().max(500),
  cover_alt: z.string().max(300),
  seo_title: z.string().max(200),
  seo_description: z.string().max(300),
  reading_minutes: z.number().int().min(1).max(999),
  tags: z.array(z.string().trim().min(1).max(60)).max(30),
  featured: z.boolean(),
  status: z.enum([
    "draft",
    "pending",
    "review",
    "needs_changes",
    "approved",
    "scheduled",
    "published",
    "archived",
  ]),
  review_note: z.string().max(2000),
  publish_at: z.string().datetime({ offset: true }).nullable(),
});
