import type { Response } from "express";
import { AppError } from "../../utils/app-error.ts";
export interface LoginInput { email: string; password: string }
export interface AuthUser { id: string; email: string; fullName: string; role: string; permissions: string[] }
export interface AuthContext { user: AuthUser; sessionId: bigint }
export function getAuth(res: Response): AuthContext {
    const auth = res.locals.auth as AuthContext | undefined;
    if (!auth) throw new AppError("Autentikasi diperlukan.", 401);
    return auth;
}
