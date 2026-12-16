import { z } from 'zod';

export const ObjectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid resource ID');

export const IsoDateTimeNullableSchema = z
  .string()
  .datetime({ offset: true })
  .nullable()
  .optional();

export const IsoDateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
