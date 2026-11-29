import { randomInt } from "node:crypto";

const rolePrefixes: Record<string, string> = {
    SYSTEM_ADMIN: "Administrator", CLINIC_HEAD: "KepalaKlinik",
    REGISTRATION_ADMIN: "Pendaftaran", DOCTOR: "Dokter",
    PHARMACIST: "Apoteker", CASHIER: "Kasir",
};
const lettersUpper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const lettersLower = "abcdefghjkmnpqrstuvwxyz";
const digits = "23456789";
const symbols = "!@#$%&*";
const alphabet = lettersUpper + lettersLower + digits + symbols;
const pick = (chars: string) => chars[randomInt(chars.length)];

// Bukan tanggal lahir, STR, email, nomor telepon, atau pola angka berurutan.
// Bagian akhir berisi 16 karakter acak kriptografis, termasuk angka dan simbol.
export function generateStaffPassword(roleName: string, fullName: string) {
    const role = rolePrefixes[roleName] || "Staf";
    const firstName = fullName.normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .split(/\s+/)[0].replace(/[^a-zA-Z]/g, "").slice(0, 14) || "Petugas";
    const suffix = [pick(lettersUpper), pick(lettersLower), pick(digits), pick(symbols)];
    for (let i = suffix.length; i < 16; i++) suffix.push(pick(alphabet));
    for (let i = suffix.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [suffix[i], suffix[j]] = [suffix[j], suffix[i]];
    }
    return `${role}-${firstName}-${suffix.join("")}`;
}
