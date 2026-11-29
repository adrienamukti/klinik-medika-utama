import prisma from '../../config/database.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import { AppError } from '../../utils/app-error.ts';
import type { ServiceInput } from './medical-service.validation.ts';
import { generatedCode, temporaryCode } from '../pricing/pricing.utils.ts';

const include = { tariff: { select: { id: true, code: true, amount: true, isActive: true } } } as const;
type ServiceRow = Prisma.MedicalServiceGetPayload<{ include: typeof include }>;
function serialize(row: ServiceRow) {
  return {
    ...row,
    id: row.id.toString(),
    tariff: row.tariff ? { ...row.tariff, id: row.tariff.id.toString() } : null,
  };
}
function handlePrismaError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') throw new AppError('Nama tindakan sudah digunakan atau kode otomatis mengalami konflik. Silakan coba lagi.', 409);
    if (error.code === 'P2025') throw new AppError('Tindakan medis tidak ditemukan.', 404);
  }
  throw error;
}
export async function listServices() {
  return (await prisma.medicalService.findMany({ include, orderBy: [{ name: 'asc' }, { id: 'asc' }] })).map(serialize);
}
export async function getService(id: bigint) {
  const row = await prisma.medicalService.findUnique({ where: { id }, include });
  if (!row) throw new AppError('Tindakan medis tidak ditemukan.', 404);
  return serialize(row);
}
export async function createService(input: ServiceInput) {
  try {
    const row = await prisma.$transaction(async tx => {
      // Use the database-generated ID so codes are never calculated from the row count.
      const created = await tx.medicalService.create({
        data: { code: temporaryCode(), name: input.name, description: input.description || null },
      });
      let codeNumber = created.id;
      // Legacy manually-entered codes may occupy the expected number; skip them.
      let code = generatedCode('TIN', codeNumber);
      while (await tx.medicalService.findUnique({ where: { code }, select: { id: true } })) {
        codeNumber += 1n;
        code = generatedCode('TIN', codeNumber);
      }
      return tx.medicalService.update({ where: { id: created.id }, data: { code }, include });
    });
    return serialize(row);
  } catch (error) { return handlePrismaError(error); }
}
export async function updateService(id: bigint, input: ServiceInput) {
  try {
    // A generated or previously-entered code is immutable during editing.
    const row = await prisma.medicalService.update({ where: { id }, data: {
      name: input.name, description: input.description || null,
    }, include });
    return serialize(row);
  } catch (error) { return handlePrismaError(error); }
}
export async function setServiceStatus(id: bigint, isActive: boolean) {
  try {
    return await prisma.$transaction(async tx => {
      const current = await tx.medicalService.findUnique({ where: { id } });
      if (!current) throw new AppError('Tindakan medis tidak ditemukan.', 404);
      if (!isActive) {
        const activeTariff = await tx.tariff.findFirst({ where: { medicalServiceId: id, isActive: true } });
        if (activeTariff) throw new AppError('Nonaktifkan tarif tindakan ini terlebih dahulu.', 409);
      }
      return serialize(await tx.medicalService.update({ where: { id }, data: { isActive }, include }));
    });
  } catch (error) { return handlePrismaError(error); }
}
