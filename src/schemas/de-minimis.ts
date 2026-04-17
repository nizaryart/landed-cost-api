import { z } from "zod";

export const DeMinimisParamSchema = z
  .object({
    country_code: z
      .string()
      .length(2)
      .toUpperCase()
      .describe("ISO 3166-1 alpha-2 country code"),
  })
  .strict();

export type DeMinimisParam = z.infer<typeof DeMinimisParamSchema>;

export const DeMinimisResultSchema = z.object({
  country_code: z.string(),
  duty_threshold: z.number().describe("Value below which customs duty is waived"),
  tax_threshold: z.number().describe("Value below which import tax is waived"),
  currency: z.string().describe("Currency of the threshold values"),
  notes: z.string().describe("Explanation of the threshold rules"),
});

export type DeMinimisResult = z.infer<typeof DeMinimisResultSchema>;

export const DeMinimisResponseSchema = z.object({
  de_minimis: DeMinimisResultSchema,
  request_id: z.string(),
  meta: z.object({
    cached: z.boolean(),
    computation_time_ms: z.number(),
  }),
});

export type DeMinimisResponse = z.infer<typeof DeMinimisResponseSchema>;
