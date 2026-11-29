import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { createHash, randomUUID } from "node:crypto";
import prisma from "../../config/database.ts";
import { JWT_SECRET, JWT_EXPIRES_SECONDS } from "../../config/jwt.ts";
import { AppError } from "../../utils/app-error.ts";
import { Prisma } from "../../generated/prisma/client.ts";
import type { LoginInput, AuthUser } from "./auth.types.ts";

export const authUserInclude = {
    role: { include: { permissions: { include: { permission: true } } } },
} as const;
type UserWithRole = Prisma.UserGetPayload<{ include: typeof authUserInclude }>;

export function toAuthUser(user: UserWithRole): AuthUser {
    return {
        id: user.id.toString(),
        email: user.email,
        fullName: user.fullName,
        role: user.role.name,
        permissions: user.role.permissions.map(item => item.permission.code),
    };
}

export function hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

export async function login(input: LoginInput) {
    const user = await prisma.user.findUnique({
        where: { email: input.email.trim().toLowerCase() },
        include: authUserInclude,
    });
    // Pesan generik: hindari pengungkapan akun mana yang terdaftar.
    if (!user || !user.isActive || !(await bcrypt.compare(input.password, user.passwordHash))) {
        throw new AppError("Email atau password salah.", 401);
    }
    const token = jwt.sign({}, JWT_SECRET, {
        algorithm: "HS256",
        subject: user.id.toString(),
        jwtid: randomUUID(),
        expiresIn: JWT_EXPIRES_SECONDS,
    });
    const expiresAt = new Date(Date.now() + JWT_EXPIRES_SECONDS * 1000);
    await prisma.authSession.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt } });
    return { token, expiresAt, user: toAuthUser(user) };
}

export async function logout(sessionId: bigint) {
    await prisma.authSession.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: new Date() },
    });
}
