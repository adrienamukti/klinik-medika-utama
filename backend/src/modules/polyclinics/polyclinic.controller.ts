import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../../utils/app-error.ts';
import * as service from './polyclinic.service.ts';
import { idSchema, polyclinicInputSchema, statusSchema } from './polyclinic.validation.ts';

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
    const result = schema.safeParse(input);
    if (!result.success) throw new AppError(result.error.issues[0]?.message || 'Data tidak valid.', 400);
    return result.data;
}
const wrap = (handler: RequestHandler): RequestHandler => async (req, res, next) => {
    try { await handler(req, res, next); } catch (error) { next(error); }
};
const idFrom = (raw: unknown) => BigInt(parse(idSchema, raw));

export const list = wrap(async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: await service.listPolyclinics() });
});
export const detail = wrap(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: await service.getPolyclinic(idFrom(req.params.id)) });
});
export const create = wrap(async (req, res) => {
    const input = parse(polyclinicInputSchema, req.body);
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({ success: true, message: 'Poli berhasil ditambahkan.', data: await service.createPolyclinic(input) });
});
export const update = wrap(async (req, res) => {
    const id = idFrom(req.params.id);
    const input = parse(polyclinicInputSchema, req.body);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, message: 'Poli berhasil diperbarui.', data: await service.updatePolyclinic(id, input) });
});
export const status = wrap(async (req, res) => {
    const id = idFrom(req.params.id);
    const { isActive } = parse(statusSchema, req.body);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, message: `Poli berhasil ${isActive ? 'diaktifkan' : 'dinonaktifkan'}.`, data: await service.setPolyclinicStatus(id, isActive) });
});
