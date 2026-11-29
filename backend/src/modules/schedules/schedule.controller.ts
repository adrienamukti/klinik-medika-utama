import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../../utils/app-error.ts';
import * as service from './schedule.service.ts';
import { idSchema, scheduleInputSchema, statusSchema } from './schedule.validation.ts';

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
    const result = schema.safeParse(input);
    if (!result.success) throw new AppError(result.error.issues[0]?.message || 'Data tidak valid.', 400);
    return result.data;
}
const wrap = (handler: RequestHandler): RequestHandler => async (req, res, next) => {
    try { await handler(req, res, next); } catch (error) { next(error); }
};
const idFrom = (raw: unknown) => BigInt(parse(idSchema, raw));
const noStore = (res: { setHeader: (name: string, value: string) => unknown }) => res.setHeader('Cache-Control', 'no-store');

export const list = wrap(async (_req, res) => {
    noStore(res);
    res.json({ success: true, data: await service.listSchedules() });
});
export const detail = wrap(async (req, res) => {
    noStore(res);
    res.json({ success: true, data: await service.getSchedule(idFrom(req.params.id)) });
});
export const create = wrap(async (req, res) => {
    noStore(res);
    res.status(201).json({ success: true, message: 'Jadwal praktik berhasil ditambahkan.', data: await service.createSchedule(parse(scheduleInputSchema, req.body)) });
});
export const update = wrap(async (req, res) => {
    noStore(res);
    res.json({ success: true, message: 'Jadwal praktik berhasil diperbarui.', data: await service.updateSchedule(idFrom(req.params.id), parse(scheduleInputSchema, req.body)) });
});
export const status = wrap(async (req, res) => {
    noStore(res);
    const { isActive } = parse(statusSchema, req.body);
    res.json({ success: true, message: `Jadwal praktik berhasil ${isActive ? 'diaktifkan' : 'dinonaktifkan'}.`, data: await service.setScheduleStatus(idFrom(req.params.id), isActive) });
});
