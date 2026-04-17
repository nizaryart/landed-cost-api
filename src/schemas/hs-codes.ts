import { z } from "zod";

export const HsCodeSearchQuerySchema = z
  .object({
    q: z
      .string()
      .min(2, "Search query must be at least 2 characters")
      .max(200)
      .describe("Fuzzy search query — product description or partial HS code"),
    limit: z
      .coerce
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .default(10)
      .describe("Maximum results to return (1-50, default 10)"),
  })
  .strict();

export type HsCodeSearchQuery = z.infer<typeof HsCodeSearchQuerySchema>;

export const HsCodeResultSchema = z.object({
  code: z.string().describe("HS code (NNNN.NN format)"),
  description: z.string().describe("Official HS code description"),
  section: z.string().describe("HS section (Roman numeral)"),
  chapter: z.number().describe("HS chapter number"),
  score: z.number().describe("Relevance score (0-1, higher is better)"),
});

export type HsCodeResult = z.infer<typeof HsCodeResultSchema>;

export const HsCodeSearchResponseSchema = z.object({
  results: z.array(HsCodeResultSchema),
  query: z.string(),
  total: z.number(),
  request_id: z.string(),
  meta: z.object({
    cached: z.boolean(),
    computation_time_ms: z.number(),
  }),
});

export type HsCodeSearchResponse = z.infer<typeof HsCodeSearchResponseSchema>;
