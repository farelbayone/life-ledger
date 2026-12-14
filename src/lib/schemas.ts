import { z } from "zod";
export const transactionSchema = z.object({
  account_id: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().min(1).max(300),
  amount: z.number().positive().max(1e13),
  type: z.enum(["in", "out"]),
  category: z.string().max(50).optional(),
});
export const importPayloadSchema = z.object({ transactions: z.array(transactionSchema).min(1).max(2000) });
export type TransactionInput = z.infer<typeof transactionSchema>;
