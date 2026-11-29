import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import * as authController from "./auth.controller.ts";
import {
    authenticate,
} from "../../middlewares/auth.middleware.ts";

const router = Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: {
        success: false,
        message: "Terlalu banyak percobaan login. Coba lagi nanti.",
    },
});

router.post(
    "/login",
    loginLimiter,
    authController.login
);

router.get(
    "/me",
    authenticate,
    authController.me
);

router.post(
    "/logout",
    authenticate,
    authController.logout
);

export default router;