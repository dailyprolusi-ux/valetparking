# Panduan Deploy ke Google Apps Script (Sistem Valet Parking)

Sistem ini dirancang untuk dapat berjalan menggunakan backend **Firebase** (untuk performa real-time terbaik) atau **Google Sheets** (untuk kemudahan manajemen spreadsheet).

## Langkah 1: Persiapan Google Sheets
1. Buat Google Spreadsheet baru.
2. Beri nama: `Database Valet Parking`.

## Langkah 2: Setup Apps Script
1. Di dalam Spreadsheet, klik menu **Extensions** > **Apps Script**.
2. Hapus semua kode di `Code.gs` dan tempelkan isi dari file `deploy_to_apps_script/code.gs` yang ada di proyek ini.
3. Klik ikon simpan (disk) dan beri nama proyek: `Valet API`.
4. Di bilah menu atas, pilih fungsi `setupSpreadsheet` lalu klik **Run**.
5. Berikan izin akses (Authorize) jika diminta. Spreadsheet Anda sekarang akan memiliki tab: `vehicles`, `staff`, `drivers`, `schedules`, dan `config`.

## Langkah 3: Deploy sebagai Web App
1. Klik tombol **Deploy** > **New Deployment**.
2. Pilih Type: **Web App**.
3. Deskripsi: `v1 Deployment`.
4. Execute as: **Me**.
5. Who has access: **Anyone** (ini diperlukan agar aplikasi React bisa memanggil API).
6. Klik **Deploy** dan copy **Web App URL** yang dihasilkan.

## Langkah 4: Hubungkan ke Aplikasi React (Opsional)
Jika Anda ingin aplikasi React ini menggunakan Google Sheets sebagai database utama, Anda bisa mengganti layanan fetching di `src/firebase.ts` dengan fetch API ke URL Web App tersebut.

---

### Fitur Baru Terimplementasi:
- **Manajemen Petugas Admin**: Mengatur role staff.
- **Manajemen Driver Valet**: Database driver yang bertugas mengambil/mengantar kendaraan.
- **Jadwal Piket (Shift)**: Penentuan petugas admin dan driver yang bertugas berdasarkan shift (Pagi, Siang, Malam) pada tanggal tertentu.
- **Filter Laporan**: Data laporan kini bisa diintegrasikan dengan jadwal piket.
