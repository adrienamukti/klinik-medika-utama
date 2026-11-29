import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";

import prisma from "../config/database.ts";
import { JWT_SECRET } from "../config/jwt.ts";
import { AppError } from "../utils/app-error.ts";

import {
    authUserInclude,
    hashToken,
    toAuthUser,
} from "../modules/auth/auth.service.ts";

import type {
    AuthContext,
} from "../modules/auth/auth.types.ts";

export const authenticate: RequestHandler = async (
    req,
    res,
    next
) => {
    try {
        const authorization = req.headers.authorization;

        if (!authorization?.startsWith("Bearer ")) {
            throw new AppError(
                "Token autentikasi diperlukan.",
                401
            );
        }

        const token = authorization.slice(7);

        let subject: string;

        try {
            const payload = jwt.verify(token, JWT_SECRET, {
                algorithms: ["HS256"],
            });

            if (
                typeof payload === "string" ||
                typeof payload.sub !== "string"
            ) {
                throw new Error("Invalid subject");
            }

            subject = payload.sub;
        } catch {
            throw new AppError(
                "Token tidak valid atau telah kedaluwarsa.",
                401
            );
        }

        const session = await prisma.authSession.findUnique({
            where: {
                tokenHash: hashToken(token),
            },
            include: {
                user: {
                    include: authUserInclude,
                },
            },
        });

        if (
            !session ||
            session.revokedAt !== null ||
            session.expiresAt <= new Date() ||
            session.userId.toString() !== subject ||
            !session.user.isActive
        ) {
            throw new AppError(
                "Sesi login tidak valid.",
                401
            );
        }

        const auth: AuthContext = {
            user: toAuthUser(session.user),
            sessionId: session.id,
        };

        res.locals.auth = auth;

        next();
    } catch (error) {
        next(error);
    }
};