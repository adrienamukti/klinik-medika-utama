import {z} from 'zod';
export const paySchema=z.object({
 method:z.enum(['CASH','NO_CHARGE']),
 receivedAmount:z.number().int().min(0).max(1000000000),
 referenceNumber:z.string().trim().max(100).nullable(),
 payerConfirmed:z.boolean(),
 expectedTotal:z.number().int().min(0).max(1000000000),
}).strict();
export type PayInput=z.infer<typeof paySchema>;
