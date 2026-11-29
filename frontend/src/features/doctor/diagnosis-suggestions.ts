// Daftar saran cepat terbatas, bukan katalog lengkap ICD-10.
// Dokter tetap menentukan diagnosis dan memverifikasi kodenya.
export const icd10Suggestions = [
  { code: 'J06.9', name: 'Infeksi Saluran Pernapasan Atas Akut, Tidak Spesifik' },
  { code: 'I10', name: 'Hipertensi Esensial (Primer)' },
  { code: 'E11.9', name: 'Diabetes Melitus Tipe 2 Tanpa Komplikasi' },
  { code: 'R50.9', name: 'Demam, Tidak Spesifik' },
  { code: 'K29.7', name: 'Gastritis, Tidak Spesifik' },
  { code: 'J00', name: 'Nasofaringitis Akut (Common Cold)' },
  { code: 'R51', name: 'Sakit Kepala' },
  { code: 'R05', name: 'Batuk' },
] as const;
