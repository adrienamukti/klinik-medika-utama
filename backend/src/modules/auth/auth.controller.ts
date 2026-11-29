import type { RequestHandler } from "express";

import * as authService from "./auth.service.ts";
import { loginSchema } from "./auth.validation.ts";
import { getAuth } from "./auth.types.ts";
import { AppError } from "../../utils/app-error.ts";

export const login: RequestHandler = async (
    req,
    res,
    next
) => {
    try {
        const validation = loginSchema.safeParse(req.body);

        if (!validation.success) {
            throw new AppError(
                validation.error.issues[0]?.message ||
                    "Input login tidak valid.",
                400
            );
        }

        const result = await authService.login(
            validation.data
        );

        res.status(200).json({
            success: true,
            message: "Login berhasil.",
            data: result,
        });
    } catch (error) {
        next(error);
    }
};

export const me: RequestHandler = (
    req,
    res,
    next
) => {
    try {
        const { user } = getAuth(res);

        res.status(200).json({
            success: true,
            data: user,
        });
    } catch (error) {
        next(error);
    }
};

export const logout: RequestHandler = async (
    req,
    res,
    next
) => {
    try {
        const { sessionId } = getAuth(res);

        await authService.logout(sessionId);

        res.status(200).json({
            success: true,
            message: "Logout berhasil.",
        });
    } catch (error) {
        next(error);
    }
};