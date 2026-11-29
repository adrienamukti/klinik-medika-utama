import { z } from "zod";

export const loginSchema = z.object({
    email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(150),
    password: z.string().min(1, "Password wajib diisi."),
}).strict();
