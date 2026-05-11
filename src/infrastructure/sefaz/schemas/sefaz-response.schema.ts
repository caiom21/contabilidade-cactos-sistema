import { z } from 'zod';

export const SefazDocZipSchema = z.object({
  '@_schema': z.string().optional(),
  '@schema': z.string().optional(),
  '#text': z.string().optional(),
  '_text': z.string().optional(),
}).passthrough();

export const SefazRetDistDFeIntSchema = z.object({
  tpAmb: z.string().or(z.number()),
  verAplic: z.string(),
  cStat: z.string().or(z.number()),
  xMotivo: z.string(),
  dhResp: z.string(),
  ultNSU: z.string().or(z.number()),
  maxNSU: z.string().or(z.number()),
  loteDistDFeInt: z.object({
    docZip: z.array(SefazDocZipSchema).or(SefazDocZipSchema).optional(),
  }).optional(),
});

export type SefazRetDistDFeInt = z.infer<typeof SefazRetDistDFeIntSchema>;
