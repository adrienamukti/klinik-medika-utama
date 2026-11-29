import { z } from "zod";
export const idSchema = z.string().regex(/^[1-9]\d{0,18}$/, "ID tidak valid.")
    .refine(value => BigInt(value) <= 9223372036854775807n, "ID tidak valid.");
const optionalText = (max: number) => z.union([z.string().trim().max(max), z.null()]).optional();
const dateText = z.union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Gunakan tanggal YYYY-MM-DD.")
        .refine(value => !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0,10) === value,
                "Tanggal tidak valid."),
    z.literal(""), z.null(),
]).optional();
export const updateUserSchema = z.object({
    fullName: z.string().trim().min(2, "Nama lengkap wajib diisi.").max(150),
    email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(150),
    phone: optionalText(20), roleId: idSchema,
    gender: z.union([z.enum(["MALE", "FEMALE"]), z.literal(""), z.null()]).optional(),
    birthDate: dateText, domicileCity: optionalText(100), joinedAt: dateText,
    strNumber: optionalText(100),
}).strict();
// Tidak menerima password dari client. Hanya backend yang membuat password baru.
export const createUserSchema = updateUserSchema;
export const statusSchema = z.object({isActive:z.boolean()}).strict();
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type CreateUserInput = UpdateUserInput;
