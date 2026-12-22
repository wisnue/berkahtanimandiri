# 🌳 Sistem Informasi KTH Berkah Tani Mandiri

> **Sistem Administrasi Resmi KTH** — Tertib Administrasi, Kepatuhan PNBP, Transparansi Keuangan, Kesiapan Audit

[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18.3-61dafb)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-green)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-3ecf8e)](https://supabase.com/)
[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088ff)](.github/workflows/ci.yml)
[![Frontend](https://img.shields.io/badge/Frontend-Vercel-black)](https://vercel.com/)
[![Backend](https://img.shields.io/badge/Backend-Vercel-black)](https://vercel.com/)

---

## 📋 Deskripsi

Web Application untuk **Kelompok Tani Hutan (KTH) Berkah Tani Mandiri** yang mendukung:

- ✅ Tertib administrasi anggota & lahan KHDPK
- ✅ Perhitungan, rekonsiliasi & pencatatan PNBP otomatis
- ✅ Manajemen keuangan transparan & buku kas
- ✅ Laporan resmi siap audit (PDF & Excel)
- ✅ PWA installable (cache aset statis tanpa menyimpan data sensitif API)
- ✅ Keamanan berlapis: RBAC terpadu, isolasi data pribadi `anggota`, audit trail ter-redaksi, CSRF protection, dan `trust proxy`
- ✅ Two-Factor Authentication (2FA/TOTP) dengan backup code kriptografis (`crypto`)
- ✅ Reset password persisten di PostgreSQL (token SHA-256, sekali pakai)
- ✅ Registrasi akun terkendali (validasi NIK 16 digit, password kuat, status pending verifikasi admin/ketua)
- ✅ Upload file siap serverless (**Supabase Storage** via REST API + fallback disk lokal saat development)
- ✅ Monitoring & CI otomatis (Jest security tests + type-check + build di GitHub Actions)

---

## ✨ Pembaruan Terbaru

| Kategori | Fitur / Peningkatan |
|---|---|
| **Keamanan Auth** | Registrasi publik wajib NIK 16 digit, validasi password kuat, dan akun berstatus nonaktif sampai disetujui `admin`/`ketua`. Login menjaga kompatibilitas hash password lama yang pernah ter-escape dan otomatis me-rehash ulang. |
| **Reset Password Persisten** | Token reset password kini disimpan sebagai hash SHA-256 di tabel `password_reset_tokens` (migrasi `005_password_reset_tokens.sql`) sehingga aman untuk cold start Vercel serverless. |
| **Sanitasi & Audit Log** | `sanitizeInput` tidak lagi meng-escape password/token secara global. `auditLog` otomatis meredaksi field sensitif (`password`, `token`, `otp`, `secret`, `_csrf`) menjadi `[REDACTED]`. |
| **RBAC & Isolasi Data** | Middleware RBAC disatukan di `auth.middleware.ts`, seluruh route diselaraskan dengan matriks role resmi, dan role `anggota` hanya dapat membaca data pribadi miliknya sendiri. Frontend juga memiliki guard `allowedRoles` dengan halaman `403 Akses Ditolak` serta redirect `401` otomatis. |
| **Upload Serverless** | `storageService` mendukung **Supabase Storage** (`multer.memoryStorage()` + REST API) dengan fallback disk lokal saat env Supabase belum diisi di lokal. |
| **Frontend UX & Performa** | Tombol logout Sidebar terhubung, deteksi menu aktif mendukung sub-route (`/anggota/:id`), komponen `<LiveClock />` mencegah re-render grafik Recharts tiap detik, `DashboardPage` memakai `useAuth()` + TanStack Query (`useQuery`) + `PageSkeleton`. |
| **Settings Real-Time** | Statistik jumlah pengguna per role diambil langsung dari database, endpoint `testEmail` dan `triggerExpiryNotifications` aktif, sedangkan restore DB lokal & CRUD role dinamis mengembalikan `501` (dikelola via Supabase / matriks RBAC tetap). |
| **Persetujuan Akun & Notifikasi** | Halaman `/users` (khusus `admin`/`ketua`) untuk verifikasi pendaftar baru berdasarkan NIK (otomatis terhubung ke record `anggota` yang cocok). Lonceng notifikasi Header kini mengambil data riil dari `GET /api/notifications/summary`. |
| **UX Modul & WA Reminder** | Filter & pagination `PNBP`/`Keuangan`/`Lahan` memakai hitungan backend aktual + debounce pencarian + reset halaman otomatis. Halaman `PNBP` menambahkan tombol **Ingatkan WA** 1-klik (`wa.me`) untuk tagihan belum lunas. Komponen `<Can />` dan `MainLayout` otomatis membaca `useAuth()`. |
| **Testing & CI** | Paket `packages/shared` diperluas (tipe API/User, `ROLE_GROUPS`, role `admin`), dead code dibersihkan (`socket.io`, file `*.old.*`, duplikat `lib/api.ts`), test keamanan backend (`Jest`) dan workflow [ci.yml](.github/workflows/ci.yml) ditambahkan. |

---

## 🏗️ Arsitektur

### Development (Lokal)
```
Browser → Frontend :5173 (proxy /api) → Backend :5000 → PostgreSQL
```

### Production (Cloud)
```
Browser → Vercel (Frontend) → Vercel Serverless (Backend) → Supabase (PostgreSQL + Storage)
```

```
Monorepo Structure:
├── .github/workflows/ci.yml   → CI (type-check, build, test)
├── apps/
│   ├── frontend/              → React + Vite + PWA + TanStack Query (deploy: Vercel)
│   └── backend/               → Node.js + Express + Drizzle ORM     (deploy: Vercel)
│       ├── api/index.ts       → Vercel Serverless entry point
│       └── migrations/        → SQL migrations (001..005)
├── packages/
│   └── shared/                → Shared constants, ROLE_GROUPS & types
├── supabase/
│   └── setup.sql              → SQL awal setup database Supabase
└── docs/                      → Dokumentasi & SOP
```

---

## 🛠️ Tech Stack

### Frontend
- **React 18.3** + **TypeScript 5.6**
- **Vite 5.4** (build tool)
- **Wouter** (routing) + **TanStack Query v5** (data fetching & caching)
- **TailwindCSS 3.4** (styling)
- **React Hook Form + Zod** (form & validasi)
- **Recharts** (grafik & chart)
- **Vite PWA** (installable, static asset caching only)

### Backend
- **Node.js 20+** + **Express 4.21** + **TypeScript**
- **Drizzle ORM** + **PostgreSQL**
- **Express Session** + **connect-pg-simple**
- **bcrypt** (password hashing)
- **Helmet + CORS + CSRF + Rate Limiter** (keamanan, dengan `trust proxy`)
- **Speakeasy** (2FA/TOTP + backup code `crypto`)
- **Nodemailer** (email & reset password)
- **Supabase Storage REST API** (upload file serverless dengan fallback disk lokal)

### Database, Testing & Deployment
- **Supabase** — PostgreSQL cloud & Storage (production)
- **Vercel** — Frontend + Backend serverless hosting (production)
- **Jest + ts-jest + Supertest** — Pengujian otomatis backend
- **GitHub Actions** — Pipeline CI

---

## 🚀 Cara Menjalankan Webapp (Development Lokal)

### Prerequisites
- `Node.js >= 20.0.0`
- `npm >= 10.0.0`
- `PostgreSQL >= 16.0` (atau database Supabase dev/staging)

### Langkah-Langkah

**1. Clone & Install Dependencies**
```bash
git clone https://github.com/NAMA/kth-btm.git
cd kth-btm
npm install
```

**2. Konfigurasi Environment Variables**

Salin template env dan buat file `apps/backend/.env`:
```bash
cp .env.example apps/backend/.env
```

Minimal variabel penting di `apps/backend/.env`:
```env
NODE_ENV=development
PORT=5000
DATABASE_URL=postgresql://postgres:password@localhost:5432/kth_btm
SESSION_SECRET=ganti-dengan-string-acak-minimal-32-karakter
CORS_ORIGIN=http://localhost:5173

# Opsional di lokal (jika kosong, upload disimpan ke folder ./uploads)
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=kth-uploads

# Opsional untuk fitur email & reset password
EMAIL_HOST=
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=
EMAIL_PASS=
EMAIL_FROM=
APP_URL=http://localhost:5173
```

Untuk frontend (`apps/frontend/.env`), opsional saat lokal karena proxy Vite otomatis meneruskan `/api` ke `http://localhost:5000`:
```env
VITE_API_URL=http://localhost:5000/api
```

**3. Setup & Migrasi Database**

Jalankan `supabase/setup.sql` pada database baru, **lalu wajib jalankan migrasi tambahan** (non-destruktif / aman untuk database yang sudah berisi data):
```bash
# Jalankan SQL ini di PostgreSQL / SQL Editor Supabase:
# 1. supabase/setup.sql (hanya untuk DB baru)
# 2. apps/backend/migrations/005_password_reset_tokens.sql
```

Jika ingin menjalankan seed/migrasi lama via script:
```bash
cd apps/backend
npx tsx scripts/run-migration-001.ts
```

**4. Jalankan Development Server**
```bash
# Dari root folder — jalankan backend (:5000) + frontend (:5173) sekaligus
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api`
- Health Check: `http://localhost:5000/health`

**5. Verifikasi Type-Check, Build & Test**
```bash
npm --prefix apps/frontend run type-check
npm run build
npm --prefix apps/backend test
```

> **Catatan Login & Registrasi:**
> - Pengguna baru yang mendaftar melalui `/register` akan berstatus nonaktif (`isActive: false`) hingga diverifikasi dan diaktifkan oleh `admin`/`ketua`.
> - Untuk mengaktifkan akun uji/admin pertama kali, gunakan `seed` atau ubah `is_active = true` pada tabel `users`.

---

## 📦 Modul Sistem

| No | Modul | Fitur Utama |
|----|-------|-------------|
| 1 | **Manajemen Anggota** | Registrasi, kartu anggota, QR code, import Excel |
| 2 | **Manajemen Lahan KHDPK** | Register lahan, peta koordinat, status legalitas |
| 3 | **Manajemen PNBP** | Perhitungan otomatis, bukti setor, rekap & rekonsiliasi tahunan |
| 4 | **Manajemen Keuangan & Buku Kas** | Kas masuk/keluar, buku kas bulanan, laporan keuangan, verifikasi |
| 5 | **Manajemen Aset** | Inventaris aset KTH, kondisi, nilai perolehan |
| 6 | **Manajemen Kegiatan** | Tanam, panen, produksi, dokumentasi |
| 7 | **Manajemen Dokumen & Organisasi** | SK, AD/ART, arsip digital, masa berlaku & notifikasi |
| 8 | **Audit Trail** | Log perubahan data ter-redaksi, kesiapan audit |
| 9 | **Settings** | Profil organisasi, statistik role real-time, test email, backup info |

---

## 🔐 Keamanan

- ✅ Session-based authentication (`connect-pg-simple` + `trust proxy`)
- ✅ Password hashing (`bcrypt`) dengan kompatibilitas fallback legacy hash
- ✅ Role-based access control (RBAC) terpadu di backend & frontend (`ProtectedRoute`)
- ✅ Isolasi data pribadi untuk role `anggota`
- ✅ Two-Factor Authentication (2FA/TOTP) + backup codes via `crypto.randomBytes`
- ✅ Reset password token SHA-256 tersimpan di PostgreSQL (sekali pakai)
- ✅ CSRF Protection, Helmet security headers, Rate limiting (termasuk `/register` & `/reset-password`)
- ✅ Redaksi otomatis data sensitif di `activity_logs`
- ✅ Validasi NIK unik 16 digit & kebijakan password kuat

---

## 👥 Role & Akses

| Role | Akses |
|------|-------|
| **admin** | Full access semua modul operasional + Settings & Audit Trail |
| **ketua** | Full access semua modul operasional (termasuk hapus & verifikasi) |
| **sekretaris** | Kelola Anggota, Lahan, Dokumen, Dokumen Organisasi, Kegiatan |
| **bendahara** | Kelola Keuangan, Buku Kas, PNBP, Aset |
| **anggota** | Read-only data pribadi miliknya sendiri |

**Default login** (hanya untuk seed development — jangan dipakai di produksi):
- Email / Username: `admin@kthbtm.id` / `admin`
- Password: `Admin@2024`
- ⚠️ **Segera ganti password setelah login pertama!**

---

## 📊 Output Laporan

Semua laporan tersedia dalam format **PDF** dan **Excel**:

- Buku Induk Anggota
- Register Lahan KHDPK
- Rekap & Rekonsiliasi PNBP Tahunan
- Laporan Keuangan & Buku Kas
- Inventaris Aset
- Laporan Kegiatan & Produksi

---

## 📝 Scripts

```bash
npm run dev                                  # Jalankan backend (:5000) + frontend (:5173)
npm run dev:frontend                         # Frontend only (port 5173)
npm run dev:backend                          # Backend only (port 5000)
npm run build                                # Build production (frontend + backend)
npm run build:frontend                       # Build frontend only
npm run build:backend                        # Build backend only
npm --prefix apps/frontend run type-check    # TypeScript check frontend
npm --prefix apps/backend test               # Jalankan Jest security tests backend
npm run db:generate                          # Generate Drizzle migrations
npm run db:migrate                           # Jalankan migrations
npm run db:studio                            # Drizzle Studio GUI (browser)
npm run lint                                 # Lint code
npm run format                               # Format code dengan Prettier
```

---

## 🌐 Deploy ke Production (Vercel + Supabase)

Aplikasi ini siap deploy dengan arsitektur **Supabase** (PostgreSQL + Storage) + **Vercel** (Frontend + Backend Serverless).

Lihat panduan lengkap di **[docs/DEPLOY_GUIDE.md](docs/DEPLOY_GUIDE.md)**.

### Ringkasan Langkah Deploy

| # | Langkah | Platform |
|---|---|---|
| 1 | Setup database, jalankan `supabase/setup.sql` (DB baru) & `apps/backend/migrations/005_password_reset_tokens.sql` | Supabase |
| 2 | Buat Storage bucket (mis. `kth-uploads`) untuk menyimpan dokumen/bukti upload | Supabase |
| 3 | Deploy backend (root dir: `apps/backend`) & set Environment Variables | Vercel |
| 4 | Deploy frontend (root dir: `apps/frontend`) & set `VITE_API_URL` | Vercel |
| 5 | Update `CORS_ORIGIN` & `APP_URL` di backend dengan URL frontend Vercel | Vercel |

### Environment Variables Backend (Vercel)

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | *(Supabase Transaction Pooler URL — port 6543)* |
| `SESSION_SECRET` | *(random string ≥ 32 karakter)* |
| `CORS_ORIGIN` | `https://[nama-frontend].vercel.app` |
| `APP_URL` | `https://[nama-frontend].vercel.app` |
| `SUPABASE_URL` | *(Project URL Supabase)* |
| `SUPABASE_SERVICE_ROLE_KEY` | *(Service Role Key — hanya di server!)* |
| `SUPABASE_STORAGE_BUCKET` | `kth-uploads` |
| `EMAIL_HOST` / `EMAIL_PORT` / `EMAIL_USER` / `EMAIL_PASS` | *(opsional, untuk reset password & notifikasi)* |

### Environment Variables Frontend (Vercel)

| Key | Value |
|---|---|
| `VITE_API_URL` | `https://[nama-backend].vercel.app/api` |

### ⚠️ Catatan Penting Produksi

| # | Hal | Keterangan |
|---|---|---|
| 1 | **Cold start Vercel** | Delay ~1–3 detik pada request pertama setelah idle — normal |
| 2 | **File upload permanen** | Aktifkan env `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, dan `SUPABASE_STORAGE_BUCKET` agar file disimpan di Supabase Storage (bukan `/tmp`) |
| 3 | **Backup & Scheduler** | Cron `pg_dump` lokal dinonaktifkan otomatis di Vercel (`VERCEL=1`); gunakan fitur Backup / Point-in-Time Recovery di dashboard Supabase |
| 4 | **Ikon PWA** | Tambahkan file ikon PNG pada `apps/frontend/public/icons/` (`72x72` s.d. `512x512`) sesuai manifest di `vite.config.ts` |
| 5 | **Custom domain** | Vercel mendukung custom domain di semua tier (SSL otomatis) |

---

## 📚 Dokumentasi

Lihat folder [docs/](docs/) untuk panduan lengkap:

| File | Isi |
|------|-----|
| [QUICKSTART.md](docs/QUICKSTART.md) | Panduan cepat mulai |
| [SETUP_GUIDE.md](docs/SETUP_GUIDE.md) | Setup detail development |
| [Database_ERD.md](docs/Database_ERD.md) | Skema & relasi database |
| [USER_ROLES_ACCESS.md](docs/USER_ROLES_ACCESS.md) | Hak akses per role |
| [SOP_Penggunaan.md](docs/SOP_Penggunaan.md) | SOP penggunaan sistem |
| [Security_Guide.md](docs/Security_Guide.md) | Panduan keamanan |
| [BULK_IMPORT_GUIDE.md](docs/BULK_IMPORT_GUIDE.md) | Import data massal via Excel |
| [DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | Rencana pengembangan fitur |

---

## 📄 License

Proprietary — KTH Berkah Tani Mandiri © 2026

---

**Built with ❤️ for KTH Berkah Tani Mandiri**
