# Kelas Tajwid

Aplikasi belajar tajwid dari kitab para ulama: bacaan seperti buku, bait matan dengan arti per kata, arti bait, dan penjelasan dari beberapa kitab, serta latihan. Bisa dipasang di HP seperti aplikasi biasa.

Aplikasi ini halaman web di **GitHub Pages** dengan data di **Firebase** milik Anda (paket gratis Spark). Aplikasinya **tidak memakai AI, tidak perlu API key, dan peserta tidak perlu akun apa pun**.

## Pengaturan awal (sekali saja)

Gunakan **proyek Firebase baru**, terpisah dari aplikasi lain.

1. **Buat proyek.** <https://console.firebase.google.com> → Create a project → nama `kelas-tajwid`. Gemini dan Google Analytics boleh dimatikan.
2. **Daftarkan aplikasi web.** Klik ikon Web `</>` → nama `kelas-tajwid` → Firebase Hosting tidak dicentang → Register app. Salin `firebaseConfig` yang muncul ke `config.js`.
3. **Nyalakan login.** Authentication → Get started → Sign-in method, aktifkan:
   - **Email/Password** dan **Google** (untuk pengajar)
   - **Anonymous** (untuk peserta)
4. **Izinkan alamat web.** Authentication → Settings → Authorized domains → Add domain → `latiefbugis-rgb.github.io`.
5. **Buat database.** Firestore Database → Create database → `asia-southeast2 (Jakarta)` → production mode.
6. **Pasang aturan keamanan.** Tab Rules → hapus isinya → tempel seluruh isi [`firestore.rules`](firestore.rules) → **Publish**. Ulangi setiap kali file itu berubah.
7. **Nyalakan GitHub Pages.** Repo harus publik → Settings → Pages → Deploy from a branch → `main` / `(root)` → Save.

Email pengajar utama: `thahirlatief92@gmail.com`. Bila diganti, ubah di `config.js` **dan** `firestore.rules`.

## Alur pakai

**Pengajar**
1. **Atur**: tambah kelas dan kode kelasnya. **Peserta**: tambah nama peserta.
2. **Materi** terbagi per matan (Tuhfatul Athfal, Muqaddimah Jazariyah, dan lainnya yang Anda tambahkan). Buka salah satunya → **Tambah bab**: salin perintah → tempel di aplikasi AI pilihan Anda bersama foto atau PDF → salin jawabannya kembali ke aplikasi. Isi buku juga bisa ditempel atau diketik sendiri tanpa AI.
3. Isi bab berupa bacaan berbahasa Indonesia. Di tempat bait dibahas, tampil bait, arti per kata, arti bait, dan penjelasannya. **Penjelasan kitab** menambah penjelasan dari kitab lain dan menggabungkannya. Setelah diperiksa, pilih kelasnya lalu **Terbitkan**.
4. **Atur → Undang lewat WhatsApp**.
5. **Peserta**: lihat nilai, soal yang perlu diulang, dan jawaban uraian.

**Peserta**: buka tautan → kode kelas → pilih nama → baca bab dan kerjakan latihan → **Kirim hasil ke pengajar**.

## Isi berkas

| Berkas | Isi |
|---|---|
| `index.html`, `app.js` | tampilan dan alur aplikasi |
| `format.js` | perintah untuk AI dan pembaca jawabannya |
| `contoh.js` | materi contoh |
| `config.js` | pengaturan Firebase dan email pengajar |
| `firestore.rules` | aturan keamanan data |
| `sw.js`, `manifest.json` | pemasangan di HP dan pemakaian offline |

Huruf Arab: Amiri (`LICENSE-font.txt`). Huruf Latin: Outfit (`LICENSE-font-outfit.txt`). Gambar latar `latar.jpg` dan ikon dibuat khusus untuk aplikasi ini.
