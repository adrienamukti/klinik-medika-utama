import "dotenv/config";
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw new Error("JWT_SECRET di .env wajib minimal 32 karakter acak.");
export const JWT_SECRET = secret;
// Sesi absolut 12 jam sejak login; tidak menggunakan idle timeout.
export const JWT_EXPIRES_SECONDS = 12 * 60 * 60;
