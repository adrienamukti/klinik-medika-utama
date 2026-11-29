import type { ErrorRequestHandler } from "express";
import { AppError } from "../utils/app-error.ts";

export const errorHandler: ErrorRequestHandler = (
    error,
    req,
    res,
    next
) => {
    if (res.headersSent) {
        next(error);
        return;
    }

    if (error instanceof AppError) {
        res.status(error.statusCode).json({
            success: false,
            message: error.message,
        });
        return;
    }

    if (
        error instanceof SyntaxError &&
        "status" in error &&
        error.status === 400
    ) {
        res.status(400).json({
            success: false,
            message: "Format JSON tidak valid.",
        });
        return;
    }

    console.error(error);

    res.status(500).json({
        success: false,
        message: "Terjadi kesalahan pada server.",
    });
};