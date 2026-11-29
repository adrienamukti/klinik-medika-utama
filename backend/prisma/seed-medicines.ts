import 'dotenv/config';
import prisma from '../src/config/database.ts';
import { createMedicine } from '../src/modules/pharmacy/pharmacy.service.ts';
import type { CreateMedicineInput } from '../src/modules/pharmacy/pharmacy.validation.ts';

// DATA DUMMY DEVELOPMENT: stok dan harga per STRIP bukan data operasional nyata.
const medicines = [
  { name: 'Paracetamol', strength: '500 mg', dosageForm: 'Tablet', unit: 'STRIP', packageDescription: '10 tablet per strip', unitPrice: 10000, initialStock: 12 },
  { name: 'Cetirizine', strength: '10 mg', dosageForm: 'Tablet', unit: 'STRIP', packageDescription: '10 tablet per strip', unitPrice: 18000, initialStock: 6 },
  { name: 'Amoxicillin', strength: '500 mg', dosageForm: 'Kapsul', unit: 'STRIP', packageDescription: '10 kapsul per strip', unitPrice: 25000, initialStock: 0 },
  { name: 'Ibuprofen', strength: '400 mg', dosageForm: 'Tablet', unit: 'STRIP', packageDescription: '10 tablet per strip', unitPrice: 20000, initialStock: 4 },
  { name: 'Omeprazole', strength: '20 mg', dosageForm: 'Kapsul', unit: 'STRIP', packageDescription: '10 kapsul per strip', unitPrice: 30000, initialStock: 3 },
  { name: 'Amlodipine', strength: '5 mg', dosageForm: 'Tablet', unit: 'STRIP', packageDescription: '10 tablet per strip', unitPrice: 15000, initialStock: 6 },
  { name: 'Metformin', strength: '500 mg', dosageForm: 'Tablet', unit: 'STRIP', packageDescription: '10 tablet per strip', unitPrice: 12000, initialStock: 9 },
  { name: 'Paracetamol', strength: '120 mg/5 mL', dosageForm: 'Sirup', unit: 'BOTOL', packageDescription: '60 mL per botol', unitPrice: 14000, initialStock: 12 },
  { name: 'Antasida DOEN', strength: null, dosageForm: 'Suspensi', unit: 'BOTOL', packageDescription: '60 mL per botol', unitPrice: 12500, initialStock: 10 },
  { name: 'Hydrocortisone', strength: '1%', dosageForm: 'Krim', unit: 'TUBE', packageDescription: '10 gram per tube', unitPrice: 22000, initialStock: 8 },
] satisfies CreateMedicineInput[];

async function main() {
  // Aktivitas seeder dicatat atas nama akun administrator aktif.
  const actor = await prisma.user.findFirst({
    where: { isActive: true, role: { name: 'SYSTEM_ADMIN' } },
    select: { id: true },
  });
  if (!actor) {
    throw new Error('Akun Administrator Sistem aktif tidak ditemukan. Seeder dibatalkan.');
  }

  let created = 0;
  let skipped = 0;

  for (const medicine of medicines) {
    const existing = await prisma.medicine.findFirst({
      where: {
        name: medicine.name,
        strength: medicine.strength,
        dosageForm: medicine.dosageForm,
        unit: medicine.unit,
      },
      select: { id: true },
    });

    if (existing) {
      skipped++;
      console.log(`LEWATI: ${medicine.name} ${medicine.strength ?? ''} (sudah ada)`);
      continue;
    }

    // Memakai service bawaan: kode otomatis + stok awal + riwayat stok.
    const result = await createMedicine(medicine, actor.id);
    created++;
    console.log(`DIBUAT: ${result.code} | ${result.name} ${result.strength ?? ''} | stok ${result.stockQty} ${result.unit}`);
  }

  console.log(`Selesai. ${created} obat dibuat, ${skipped} obat dilewati.`);
}

main()
  .catch((error) => {
    console.error('Seeder obat gagal:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
