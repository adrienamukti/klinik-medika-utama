import 'dotenv/config';
import prisma from '../src/config/database.ts';
import { createTariff } from '../src/modules/tariffs/tariff.service.ts';
import type { TariffInput } from '../src/modules/tariffs/tariff.validation.ts';

/**
 * Seeder Master Tarif — Klinik Medika Utama (DATA DUMMY UNTUK DEVELOPMENT).
 *
 * - Hanya menambah tarif yang belum memiliki pasangan AKTIF dengan nama,
 *   kategori, dan cakupan jenis kunjungan yang sama.
 * - Tarif lama yang NONAKTIF dibiarkan apa adanya: tidak dihapus, tidak diedit,
 *   dan TIDAK diaktifkan kembali.
 * - Kode tarif dibangkitkan oleh service bawaan (TRF-...).
 * - Nominal adalah CONTOH; sesuaikan dengan kebijakan klinik sebelum produksi.
 * - Aman dijalankan ulang: tarif aktif yang sama dilewati.
 * - Untuk tindakan medis, hanya membuat tarif bila tindakan sudah ada,
 *   aktif, dan BELUM terhubung dengan tarif apa pun (termasuk nonaktif).
 */

type VisitType = 'SICK' | 'EMERGENCY' | 'MCU' | 'HEALTH_CERTIFICATE';
type Category = 'ADMINISTRATION' | 'CONSULTATION' | 'PROCEDURE' | 'CERTIFICATE' | 'MCU';

type SeedTariff = {
  name: string;
  category: Category;
  amount: number;
  description: string;
  isDefault: boolean;
  applicableVisitType: VisitType | null;
  includesConsultation: boolean;
};

const seedTariffs: SeedTariff[] = [
  {
    name: 'Administrasi Kunjungan', category: 'ADMINISTRATION', amount: 10000,
    description: 'Biaya administrasi per kunjungan, diterapkan otomatis.',
    isDefault: true, applicableVisitType: null, includesConsultation: false,
  },
  {
    name: 'Pemeriksaan Umum', category: 'CONSULTATION', amount: 50000,
    description: 'Pemeriksaan dokter umum; pilihan otomatis jika tidak diganti dokter.',
    isDefault: true, applicableVisitType: null, includesConsultation: false,
  },
  {
    name: 'Pemeriksaan Kontrol', category: 'CONSULTATION', amount: 35000,
    description: 'Contoh tarif pemeriksaan kontrol; dipilih dokter bila sesuai.',
    isDefault: false, applicableVisitType: 'SICK', includesConsultation: false,
  },
  {
    name: 'Pemeriksaan Khusus', category: 'CONSULTATION', amount: 75000,
    description: 'Contoh pemeriksaan khusus yang dipilih dokter sesuai layanan.',
    isDefault: false, applicableVisitType: 'SICK', includesConsultation: false,
  },
  {
    name: 'Pemeriksaan Gawat Darurat', category: 'CONSULTATION', amount: 90000,
    description: 'Contoh tarif pemeriksaan gawat darurat; hanya dipilih bila diberikan.',
    isDefault: false, applicableVisitType: 'EMERGENCY', includesConsultation: false,
  },
  {
    name: 'Surat Keterangan Sehat', category: 'CERTIFICATE', amount: 30000,
    description: 'Contoh tarif penerbitan Surat Keterangan Sehat; termasuk pemeriksaan dokter.',
    isDefault: false, applicableVisitType: null, includesConsultation: true,
  },
  {
    name: 'MCU Dasar', category: 'MCU', amount: 150000,
    description: 'Contoh paket Medical Check Up dasar; termasuk pemeriksaan dokter. Sesuaikan rincian pemeriksaan dengan layanan klinik.',
    isDefault: false, applicableVisitType: null, includesConsultation: true,
  },
  {
    name: 'MCU Lengkap', category: 'MCU', amount: 300000,
    description: 'Contoh paket Medical Check Up lengkap; termasuk pemeriksaan dokter. Hanya gunakan jika seluruh komponen paket tersedia.',
    isDefault: false, applicableVisitType: null, includesConsultation: true,
  },
];

// Tambahan opsional. Harus ada di Master Tindakan Medis terlebih dahulu.
// Jangan membuat tindakan baru dengan nama yang sama, dan jangan menggunakan
// tarif nonaktif yang sudah terhubung ke tindakan tersebut.
const procedureExamples = [
  { serviceName: 'Perawatan Luka', amount: 100000 },
  { serviceName: 'Nebulisasi', amount: 65000 },
] as const;

function money(value: number) {
  return `Rp${value.toLocaleString('id-ID')}`;
}

async function main() {
  let created = 0;
  let skipped = 0;
  let needReview = 0;

  // Validasi konfigurasi default lebih dulu agar tidak menyisipkan sebagian
  // data jika sudah ada default AKTIF lain pada kategori/cakupan yang sama.
  for (const entry of seedTariffs.filter(item => item.isDefault)) {
    const conflicting = await prisma.tariff.findFirst({
      where: {
        category: entry.category,
        applicableVisitType: entry.applicableVisitType,
        isActive: true,
        isDefault: true,
        name: { not: entry.name },
      },
      select: { name: true, code: true },
    });
    if (conflicting) {
      throw new Error(
        `Ada tarif default AKTIF lain (${conflicting.code} - ${conflicting.name}) untuk kategori ${entry.category}. ` +
        'Periksa/nonaktifkan tarif default tersebut melalui Master Tarif jika memang tidak digunakan. ' +
        'Seeder dihentikan tanpa mengubah tarif lama.',
      );
    }
  }

  console.log('=== SEED MASTER TARIF (NOMINAL DUMMY) ===');

  for (const entry of seedTariffs) {
    const active = await prisma.tariff.findFirst({
      where: {
        name: entry.name,
        category: entry.category,
        applicableVisitType: entry.applicableVisitType,
        isActive: true,
      },
      select: {
        code: true, amount: true, isDefault: true,
        includesConsultation: true,
      },
    });

    if (active) {
      skipped++;
      console.log(`LEWATI: ${active.code} | ${entry.name} sudah aktif (${money(active.amount)}).`);
      if (
        active.amount !== entry.amount ||
        active.isDefault !== entry.isDefault ||
        active.includesConsultation !== entry.includesConsultation
      ) {
        needReview++;
        console.warn(`  PERIKSA: atribut tarif aktif berbeda dari contoh seed. Seeder tidak menimpanya.`);
      }
      continue;
    }

    const inactive = await prisma.tariff.findFirst({
      where: {
        name: entry.name,
        category: entry.category,
        applicableVisitType: entry.applicableVisitType,
        isActive: false,
      },
      select: { code: true },
    });
    if (inactive) {
      console.log(`INFO: tarif lama ${inactive.code} nonaktif dan tetap disimpan; dibuat tarif aktif baru.`);
    }

    const input: TariffInput = {
      name: entry.name,
      category: entry.category,
      medicalServiceId: null,
      amount: entry.amount,
      description: entry.description,
      isDefault: entry.isDefault,
      applicableVisitType: entry.applicableVisitType,
      includesConsultation: entry.includesConsultation,
    };

    // Pakai service resmi agar kode otomatis & validasi default konsisten.
    const result = await createTariff(input);
    created++;
    console.log(`DIBUAT: ${result.code} | ${entry.name} | ${money(entry.amount)}${entry.isDefault ? ' | DEFAULT' : ''}`);
  }

  // Tarif tindakan medis harus terhubung ke Master Tindakan.
  // Karena hubungan satu tindakan : satu tarif bersifat unik, tarif lama
  // nonaktif tidak boleh digantikan dengan INSERT untuk tindakan yang sama.
  for (const example of procedureExamples) {
    const service = await prisma.medicalService.findFirst({
      where: { name: example.serviceName },
      select: {
        id: true, name: true, isActive: true,
        tariff: { select: { code: true, isActive: true, amount: true } },
      },
    });
    if (!service) {
      skipped++;
      console.log(`LEWATI TINDAKAN: ${example.serviceName} belum ada di Master Tindakan.`);
      continue;
    }
    if (!service.isActive) {
      skipped++;
      console.log(`LEWATI TINDAKAN: ${example.serviceName} berstatus nonaktif.`);
      continue;
    }
    if (service.tariff) {
      skipped++;
      console.log(
        `LEWATI TINDAKAN: ${example.serviceName} sudah memiliki tarif ${service.tariff.code} ` +
        `(${service.tariff.isActive ? 'aktif' : 'NONAKTIF'}). Tarif lama tidak diubah.`,
      );
      if (!service.tariff.isActive) {
        needReview++;
        console.warn('  PERIKSA: aktifkan kembali tarif melalui Master Tarif HANYA jika nominal dan layanannya sudah benar.');
      }
      continue;
    }

    const result = await createTariff({
      name: service.name,
      category: 'PROCEDURE',
      medicalServiceId: service.id.toString(),
      amount: example.amount,
      description: 'Contoh tarif tindakan medis untuk pengujian; sesuaikan tarif klinik.',
      isDefault: false,
      applicableVisitType: null,
      includesConsultation: false,
    });
    created++;
    console.log(`DIBUAT TINDAKAN: ${result.code} | ${service.name} | ${money(example.amount)}`);
  }

  console.log('\n=== RINGKASAN ===');
  console.log(`Tarif dibuat: ${created}; dilewati: ${skipped}; perlu ditinjau: ${needReview}.`);
  console.log('Tarif lama nonaktif tidak dihapus, diubah, atau diaktifkan kembali.');
  console.log('Seluruh nominal ini CONTOH DEVELOPMENT, bukan tarif resmi Klinik Medika Utama.');
}

main()
  .catch(error => {
    console.error('Seed Master Tarif gagal:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
