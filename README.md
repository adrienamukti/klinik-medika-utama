# Sistem Informasi Klinik Medika Utama

Aplikasi berbasis web untuk membantu pengelolaan operasional Klinik Medika Utama, mulai dari pendaftaran pasien, pengelolaan antrean, pemeriksaan dokter, pelayanan farmasi, hingga transaksi pembayaran.

## Teknologi yang Digunakan

### Frontend
- React
- TypeScript
- Tailwind CSS
- Vite

### Backend
- Node.js
- TypeScript
- Express.js / REST API
- Prisma ORM
- JSON Web Token (JWT)

### Database
- MySQL 8.0

## Fitur Utama

- **Manajemen Pengguna:** Pengelolaan akun dan hak akses berdasarkan role.
- **Pendaftaran Pasien:** Pengelolaan data pasien, rekam medis, dan pendaftaran kunjungan.
- **Manajemen Antrean:** Pengelolaan nomor antrean dan pemanggilan pasien.
- **Pemeriksaan Dokter:** Pengelolaan proses pemeriksaan dan riwayat kunjungan pasien.
- **Manajemen Farmasi:** Pengelolaan obat dan pelayanan resep.
- **Pembayaran:** Pengelolaan transaksi dan pembayaran pasien.

## Role Pengguna

Aplikasi memiliki enam role dengan hak akses sesuai tanggung jawab masing-masing:

1. Administrator Sistem
2. Kepala Klinik
3. Admin Pendaftaran
4. Dokter
5. Apoteker
6. Kasir

## Persyaratan Sistem

Pastikan perangkat sudah memiliki:
- Node.js (disarankan versi 24.x)
- npm
- MySQL 8.0
- Git

Untuk pengelolaan database, aplikasi ini dapat menggunakan Laragon dan DBeaver.

## Instalasi

### 1. Clone Repository

```bash
git clone https://github.com/USERNAME/sistem-informasi-klinik-medika-utama.git
cd sistem-informasi-klinik-medika-utama
```

Ganti `USERNAME` dengan username GitHub pemilik repository.

### 2. Instalasi Backend

Masuk ke direktori backend:

```bash
cd backend
```

Instal dependency:

```bash
npm install
```

Buat file `.env` berdasarkan `.env.example`, kemudian sesuaikan konfigurasi database dan environment.

Contoh konfigurasi:

```env
NODE_ENV=development
PORT=5000

DATABASE_URL="mysql://USERNAME:PASSWORD@localhost:3306/klinik_medika_utama"

SHADOW_DATABASE_URL="mysql://USERNAME:PASSWORD@localhost:3306/klinik_medika_utama_shadow"

JWT_SECRET="GANTI_DENGAN_SECRET_YANG_AMAN"
```

Sesuaikan `USERNAME` dan `PASSWORD` dengan konfigurasi MySQL lokal.

### 3. Konfigurasi Database

Pastikan MySQL sudah berjalan.

Buat dua database melalui MySQL atau DBeaver:

```sql
CREATE DATABASE klinik_medika_utama;
CREATE DATABASE klinik_medika_utama_shadow;
```

Keterangan:
- `klinik_medika_utama`: Database utama aplikasi.
- `klinik_medika_utama_shadow`: Database shadow yang digunakan Prisma untuk proses migrasi.

Pastikan akun MySQL yang digunakan memiliki hak akses yang diperlukan pada kedua database.

### 4. Setup Prisma

Pastikan konfigurasi database pada file `.env` sudah benar.

Jalankan perintah berikut dari direktori `backend`:

Format schema Prisma:

```bash
npx prisma format
```

Validasi schema:

```bash
npx prisma validate
```

Generate Prisma Client:

```bash
npx prisma generate
```

Jalankan migrasi database:

```bash
npx prisma migrate dev
```

Perintah migrasi akan menerapkan struktur database berdasarkan file migrasi yang tersedia.

**Catatan:** Jika repository sudah memiliki folder `prisma/migrations`, gunakan migrasi yang tersedia. Jangan membuat ulang migrasi awal secara sembarangan.

### 5. Menjalankan Backend

Dari direktori `backend`, jalankan:

```bash
npm run dev
```

Backend berjalan pada:

```text
http://localhost:5000
```

### 6. Instalasi Frontend

Buka terminal baru dan masuk ke direktori utama proyek:

```bash
cd frontend
```

Instal dependency:

```bash
npm install
```

### 7. Menjalankan Frontend

Jalankan aplikasi frontend:

```bash
npm run dev -- --port 5173 --strictPort
```

Frontend dapat diakses melalui:

```text
http://localhost:5173
```

Pastikan backend dan MySQL sudah berjalan agar aplikasi dapat berkomunikasi dengan database melalui API.

## Perintah Pengembangan

### Backend

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan backend dalam mode development |
| `npm run build` | Build backend |
| `npm run start` | Menjalankan hasil build |
| `npm run typecheck` | Memeriksa tipe TypeScript |
| `npx prisma format` | Memformat schema Prisma |
| `npx prisma validate` | Memvalidasi schema Prisma |
| `npx prisma generate` | Generate Prisma Client |
| `npx prisma migrate dev` | Menjalankan migrasi database |

### Frontend

| Perintah | Fungsi |
|---|---|
| `npm install` | Instalasi dependency |
| `npm run dev -- --port 5173 --strictPort` | Menjalankan frontend |
| `npm run build` | Build frontend untuk production |

## Struktur Proyek

```text
klinik-medika-utama/
│
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── src/
│   └── package.json
│
├── .gitignore
└── README.md
```

## Keamanan

- File `.env` tidak disertakan dalam repository.
- Gunakan `.env.example` sebagai referensi konfigurasi.
- Jangan menyimpan password, JWT secret, atau API key di source code.
- Jangan mengunggah database yang berisi informasi pribadi atau data pasien.
- Pastikan konfigurasi production menggunakan kredensial yang aman.

## Pengembang

**Sistem Informasi Klinik Medika Utama**

Aplikasi ini dikembangkan untuk mendukung digitalisasi proses operasional dan pelayanan klinik.