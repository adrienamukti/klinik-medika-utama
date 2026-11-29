import type { RequestHandler } from 'express';
import * as service from './doctor.service.ts';
import { AppError } from '../../utils/app-error.ts';

function handle(fn: RequestHandler): RequestHandler {
    return async (req, res, next) => {
        try { await fn(req, res, next); }
        catch (error) { next(error); }
    };
}

export const list = handle(async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: await service.listDoctors() });
});

export const detail = handle(async (req, res) => {
    const rawId = req.params.id;
    const raw = typeof rawId === 'string' ? rawId : '';
    if (!/^[1-9]\d{0,18}$/.test(raw) || BigInt(raw) > 9223372036854775807n) {
        throw new AppError('ID dokter tidak valid.', 400);
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: await service.getDoctor(BigInt(raw)) });
});
