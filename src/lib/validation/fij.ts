import { z } from 'zod';

export const fijInputSchema = z.object({
  name: z.string().trim().min(1),
  category: z.enum(['Jeunes', 'Jeunes Ados']),
  address: z.string().trim().min(1),
  city: z.string().trim().min(1),
  province: z.string().trim().min(1),
  country: z.string().trim().min(1),
  postalCode: z.string().trim().min(1),
  phone: z.string().trim().optional(),
  unitNumber: z.string().trim().optional(),
  status: z.enum(['open', 'closed']),
  statusNote: z.string().trim().max(160).optional(),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});
export const fijCreateSchema = fijInputSchema.extend({ zoneId: z.uuid() });
export const fijUpdateSchema = fijInputSchema.partial();
export const fijBatchSchema = z.array(fijInputSchema).min(1);
