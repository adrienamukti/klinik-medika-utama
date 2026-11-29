import type { RequestHandler } from "express";

import { getAuth } from "../modules/auth/auth.types.ts";
import { AppError } from "../utils/app-error.ts";

export function requireRole(
    ...allowedRoles: string[]
): RequestHandler {
    return (req, res, next) => {
        const { user } = getAuth(res);

        if (!allowedRoles.includes(user.role)) {
            next(
                new AppError(
                    "Anda tidak memiliki akses.",
                    403
                )
            );
            return;
        }

        next();
    };
}

export function requirePermission(
    ...permissions: string[]
): RequestHandler {
    return (req, res, next) => {
        const { user } = getAuth(res);

        const allowed = permissions.every(
            (permission) =>
                user.permissions.includes(permission)
        );

        if (!allowed) {
            next(
                new AppError(
                    "Anda tidak memiliki hak akses tersebut.",
                    403
                )
            );
            return;
        }

        next();
    };
}