// Kelas Tajwid: halaman statis (GitHub Pages) + Firebase. Tidak menghubungi layanan AI.
const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const klon = o => JSON.parse(JSON.stringify(o));
const idBaru = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const syatr = t => t.split(' ~ ').map(x => `<span>${esc(x)}</span>`).join(' ');
/* Narasi: paragraf, daftar, tebal, dan huruf Arab di tengah kalimat */
const hias = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/[\u0600-\u06FF\u0750-\u077F](?:[\s\u0600-\u06FF\u0750-\u077F]*[\u0600-\u06FF\u0750-\u077F])?/g, '<span class="ari" lang="ar" dir="rtl">$&</span>');
function narasi(t) {
  let o = '', d = '';
  for (const l of String(t || '').split('\n').map(x => x.trim()).filter(Boolean)) {
    const m = l.match(/^(?:[-•]|(\d+)[.)])\s+(.*)$/), j = m ? (m[1] ? 'ol' : 'ul') : '';
    if (j !== d) { o += (d ? `</${d}>` : '') + (j ? `<${j}>` : ''); d = j; }
    o += m ? `<li>${hias(m[2])}</li>` : /[A-Za-z]/.test(l) || !AR.test(l) ? `<p>${hias(l)}</p>` : `<p class="ar" lang="ar">${esc(l)}</p>`;
  }
  return o + (d ? `</${d}>` : '');
}
let fb = null, U = null, ROLE = '', ADMIN = false, ME = {}, pesanMasuk = '';
let MATERI = null, KATDOC = [], DRAF = [], KELAS = [], PESERTA = [], HASIL = [], GURU = [], lepas = [];
let S = { tab: 'baca', cari: '' }, cur = null, halaman = '', tampilan = '';

let tt; function toast(t) { clearTimeout(tt); $('#toast').innerHTML = `<span>${esc(t)}</span>`; tt = setTimeout(() => { $('#toast').innerHTML = ''; }, 3500); }
const galat = e => { console.error(e); return ({ 'permission-denied': 'Akses ditolak. Periksa aturan Firebase (firestore.rules) sudah terpasang.', unavailable: 'Tidak ada koneksi internet.' })[e?.code] || 'Terjadi gangguan. Coba lagi.'; };
const aman = p => Promise.resolve(p).catch(e => toast(galat(e)));
const authErr = e => ({ 'auth/invalid-email': 'Alamat email tidak benar.', 'auth/user-not-found': 'Email belum terdaftar.', 'auth/wrong-password': 'Kata sandi salah.', 'auth/invalid-credential': 'Email atau kata sandi salah. Kalau baru pertama kali memakai aplikasi ini, ketuk Daftar akun baru atau Masuk dengan Google.', 'auth/invalid-login-credentials': 'Email atau kata sandi salah. Kalau baru pertama kali memakai aplikasi ini, ketuk Daftar akun baru atau Masuk dengan Google.', 'auth/email-already-in-use': 'Email sudah terdaftar. Tekan Masuk.', 'auth/weak-password': 'Kata sandi paling sedikit 6 huruf atau angka.', 'auth/operation-not-allowed': 'Cara masuk ini belum diaktifkan di Firebase.', 'auth/unauthorized-domain': 'Alamat web ini belum ditambahkan di Authorized domains Firebase.', 'auth/network-request-failed': 'Tidak ada koneksi internet.', 'auth/too-many-requests': 'Terlalu banyak percobaan. Tunggu beberapa menit.', 'auth/popup-blocked': 'Jendela Google diblokir browser. Izinkan popup lalu coba lagi.' })[e.code] || 'Gagal masuk. Coba lagi.';
async function salin(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } }
const col = n => fb.db.collection(n), guru = () => ROLE === 'guru';
const jalur = l => col(l.terbit ? 'materi' : 'draf').doc(l.id);
const simpan = l => { const d = klon(l); delete d.id; delete d.terbit; return aman(jalur(l).set(d)); };
const rute = () => decodeURIComponent(location.hash.slice(1)) || 'materi';
const semua = () => [...DRAF, ...(MATERI || [])].sort((a, b) => (a.urut ?? 1e6) - (b.urut ?? 1e6) || (a.dibuat || 0) - (b.dibuat || 0));
/* Pembagian materi. Yang bawaan bisa diganti nama atau dihapus; perubahannya disimpan sebagai dokumen kat-… di koleksi materi */
const BAWAAN = [{ id: 'tuhfah', nama: 'Matan Tuhfatul Athfal', urut: 1 }, { id: 'jazari', nama: 'Matan Muqaddimah Jazariyah', urut: 2 }];
const kategori = () => [...BAWAAN.filter(b => !KATDOC.some(k => k.id === b.id)), ...KATDOC.filter(k => !k.hapus)].sort((a, b) => a.urut - b.urut);
const babDi = id => { const ada = kategori().map(k => k.id); return semua().filter(m => id === 'lain' ? !ada.includes(m.kat) : m.kat === id); };
const katById = id => kategori().find(k => k.id === id) || (id === 'lain' ? { id: 'lain', nama: 'Materi lainnya' } : null);
const simpanKat = k => { const { id, ...x } = k; return aman(col('materi').doc('kat-' + id).set({ ...x, tipe: 'kat', kelas: ['*'] })); };
const persen = h => Math.round(h.benar / h.total * 100);
const tgl = t => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const namaKelas = k => KELAS.find(x => x.id === k)?.nama || '';

/* ---------- potongan tampilan ---------- */
const ed = (p, v, label, c = '') => `<label>${label}<textarea rows="1" class="${c}" data-p="${p}">${esc(v)}</textarea></label>`;
const buangBtn = (p, i, n) => S.edit ? `<button data-a="kurang" data-l="${p}" data-i="${i}">Hapus ${n}</button>` : '';
const tambahBtn = (p, n, j) => S.edit ? `<button data-a="tambah" data-l="${p}" data-j="${j}" style="margin:8px 8px 8px 0">Tambah ${n}</button>` : '';
function gloss(s, i) {
  const tutup = S.tutup && !S.edit && i >= 0, el = tutup ? 'button' : 'div';
  return '<div class="gl">' + toks(s.t).map((k, j) => !AR.test(k) ? '' : S.edit && i >= 0
    ? `<div class="k"><b lang="ar">${esc(k)}</b><input data-p="isi.${i}.arti.${j}" aria-label="Arti ${esc(k)}" value="${esc(s.arti?.[j])}"></div>`
    : `<${el} class="k" ${tutup ? 'data-a="buka"' : ''}><b lang="ar">${esc(k)}</b><span>${esc(s.arti?.[j])}</span></${el}>`).join('') + '</div>';
}
const terbaik = (mid, sid) => { const h = HASIL.filter(x => x.mid === mid && x.mode === 'materi' && (!sid || x.sid === sid)); return h.length ? Math.max(...h.map(persen)) : null; };
const kartu = (m, no, atur) => { const n = ROLE === 'peserta' ? terbaik(m.id) : null, b = baitDari(m).length; return `<li><a href="#m-${esc(m.id)}"><span class="no">${no}</span><div><h3>${esc(m.judul || 'Tanpa judul')}</h3><span class="soft">${[m.terbit ? '' : '<b class="err">Draf</b>', b ? `${b} bait` : '', arr(m.soal).length ? `${m.soal.length} soal` : '', n != null ? `Nilai terbaik ${n}` : ''].filter(Boolean).join(' · ')}</span></div></a>${atur ? `<div class="urut"><button data-a="naik" data-i="${esc(m.id)}" aria-label="Naikkan ${esc(m.judul)}">↑</button><button data-a="turun" data-i="${esc(m.id)}" aria-label="Turunkan ${esc(m.judul)}">↓</button></div>` : ''}</li>`; };
const IKON = { kata: '<path d="M4 5h16M4 11h10M4 17h7M15 15l2.5 5 2.5-5"/>', arti: '<path d="M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zm0 0v14"/>', matan: '<path d="M7 3h11v18H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM8 8h6M8 12h6"/>', latihan: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>', peserta: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3.200 2.700 3.500 5.500"/>', atur: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>', nilai: '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>' };
IKON.materi = IKON.arti; const ikon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IKON[n]}</svg>`;

/* ---------- masuk ---------- */
const siapDipakai = () => window.FIREBASE_CONFIG && !/GANTI/.test(FIREBASE_CONFIG.apiKey);
const vAwal = () => `<div class="w"><section class="salam"><h1>Ahlan wa sahlan</h1><p>Belajar tajwid langsung dari kitab para ulama, kata demi kata.</p>
  ${pesanMasuk ? `<p class="err">${esc(pesanMasuk)}</p>` : ''}${siapDipakai() ? (fb ? '<div class="row"><a class="b p" href="#gabung">Saya peserta</a><a class="b" href="#guru">Saya pengajar</a></div>' : '<p class="err">Sambungkan internet, lalu muat ulang halaman ini.</p>') : '<div class="box"><b>Aplikasi belum tersambung ke Firebase.</b><p style="margin:0">Ikuti "Pengaturan awal" di README.md, lalu isi config.js.</p></div>'}</section>
  <h2>Coba bab contoh</h2><a class="bait0" href="#m-contoh" aria-label="Buka bab contoh ${esc(CONTOH.judul)}">${gloss(baitDari(CONTOH)[0], -1)}</a>
  <div class="kotak"><a href="#m-contoh" data-a="contoh" data-t="baca">${ikon('arti')}Baca bab contoh</a><a href="#m-contoh" data-a="contoh" data-t="latihan">${ikon('latihan')}Coba latihannya</a></div></div>`;
const vGabung = () => `<div class="w"><h1>Masuk sebagai peserta</h1>${pesanMasuk ? `<p class="err">${esc(pesanMasuk)}</p>` : ''}
  ${ME.pilih ? `<p>Kelas <b>${esc(ME.kelas?.nama)}</b>. Pilih nama Anda.</p>${PESERTA.length ? `<div class="row">${[...PESERTA].sort((a, b) => a.nama.localeCompare(b.nama, 'id')).map(p => `<button data-a="pilihnama" data-i="${esc(p.id)}">${esc(p.nama)}</button>`).join('')}</div>` : '<p>Belum ada nama peserta. Minta pengajar menambahkan nama Anda.</p>'}<p style="margin-top:20px"><button data-a="keluar">Ganti kode kelas</button></p>`
    : `<form data-f="kode"><label>Kode kelas<input id="kode" autocapitalize="none" autocomplete="off" required value="${esc(new URLSearchParams(location.search).get('kode') || '')}"></label><div class="row"><button class="p">Lanjut</button><a class="b" href="#awal">Kembali</a></div></form>`}</div>`;
const vGuru = () => `<div class="w"><h1>Masuk sebagai pengajar</h1><p id="lmsg" class="err" role="alert">${esc(pesanMasuk)}</p>
  ${ME.verif ? `<p>Buka email <b>${esc(U.email)}</b> dan ketuk link verifikasinya. Periksa juga folder Spam.</p><div class="row"><button class="p" data-a="cekverif">Sudah saya verifikasi</button><button data-a="kirimverif">Kirim ulang</button><button data-a="keluar">Keluar</button></div>`
    : `<form data-f="login"><label>Email<input id="em" type="email" autocomplete="username" required></label><label>Kata sandi<input id="pw" type="password" autocomplete="current-password" required></label>
  <div class="row"><button class="p" value="masuk">Masuk</button><button value="daftar">Daftar akun baru</button></div></form><div class="row" style="margin-top:14px"><button data-a="google">Masuk dengan Google</button><button data-a="lupa">Lupa kata sandi</button><a class="b" href="#awal">Kembali</a></div>`}</div>`;

/* ---------- daftar materi ---------- */
function vMateri() {
  const q = bare(S.cari), l = semua(), lain = babDi('lain').length ? [katById('lain')] : [];
  const h = q ? l.filter(m => bare([m.judul, ...arr(m.isi).map(b => [b.t, b.ter, b.jelas].join(' '))].join(' ')).includes(q)) : [];
  return `<div class="w"><h1>Pembahasan tajwid</h1>${l.length > 3 || S.cari ? `<input id="cari" type="search" placeholder="Cari bab, bait, atau isi bacaan" aria-label="Cari" value="${esc(S.cari)}">` : ''}
  ${!MATERI ? '<p>Memuat materi…</p>' : q ? `<ul class="list">${h.map((m, i) => kartu(m, i + 1)).join('')}</ul>${h.length ? '' : '<p>Tidak ada yang cocok.</p>'}`
    : `<div class="bagi">${[...kategori(), ...lain].map(k => { const n = babDi(k.id).length; return `<a href="#k-${esc(k.id)}">${ikon('matan')}<b>${esc(k.nama)}</b><span>${n ? n + ' bab' : 'Belum ada bab'}</span></a>`; }).join('')}</div>
  ${guru() ? '<form data-f="kat" style="margin-top:24px"><label>Tambah pembagian lain<input name="nama" required maxlength="80" placeholder="Contoh: Matan Hidayatush Shibyan"></label><button>Tambah</button></form>' : ''}`}</div>`;
}
function vKategori() {
  const id = rute().slice(2), k = katById(id); if (!k) return '<div class="w"><p>Pembagian ini tidak ditemukan.</p><a class="b" href="#materi">Kembali</a></div>';
  const l = babDi(id);
  return `<div class="w"><p><a href="#materi">Pembahasan tajwid</a></p><h1>${esc(k.nama)}</h1>${guru() && id !== 'lain' ? `<div class="row"><a class="b p" href="#baru-${esc(id)}">Tambah bab</a><button data-a="namakat" data-i="${esc(id)}">Ganti nama</button><button data-a="hapuskat" data-i="${esc(id)}">Hapus</button></div>` : ''}
  <ul class="list">${l.map((m, i) => kartu(m, i + 1, guru() && l.length > 1)).join('')}</ul>${!MATERI ? '<p>Memuat…</p>' : l.length ? '' : `<p>${guru() ? 'Belum ada bab. Mulai dari satu pembahasan pendek.' : 'Pengajar belum menerbitkan bab di bagian ini.'}</p>`}</div>`;
}
const LINKAI = '<div class="row" style="margin-top:6px"><a class="b" target="_blank" rel="noopener" href="https://claude.ai/new">Claude</a><a class="b" target="_blank" rel="noopener" href="https://chatgpt.com/">ChatGPT</a><a class="b" target="_blank" rel="noopener" href="https://gemini.google.com/app">Gemini</a></div>';
const kotakTempel = (id, tombol) => `<form data-f="impor" data-id="${esc(id)}"><textarea id="jawab" rows="6" aria-label="Jawaban AI" style="margin:6px 0 10px;max-height:300px">${esc(S.jawab)}</textarea><button class="p">${tombol}</button></form>`;
/* baru-<pembagian>: bab baru; tambah-<bab>: menyambung bab yang ada */
function vBaru() {
  const r = rute(), m = r.startsWith('tambah-') && semua().find(x => x.id === r.slice(7)), k = katById(m ? m.kat : r.slice(5)) || kategori()[0], id = m ? m.id : '';
  return `<div class="w"><p><a href="#${m ? 'm-' + esc(id) : 'k-' + esc(k.id)}">${esc(m ? m.judul : k.nama)}</a></p><h1>${m ? 'Sambung bab ini' : 'Tambah bab'}</h1>
  <h2>Dari foto atau PDF</h2><ol class="lk"><li>Salin perintah yang sudah disiapkan.<br><button class="p" data-a="salinperintah" data-m="bab" data-i="${esc(k.nama)}" style="margin-top:6px">Salin perintah</button></li>
  <li>Buka aplikasi AI pilihan Anda, tempel perintah itu, <b>lampirkan foto atau PDF</b> satu pembahasan (boleh dari beberapa kitab), lalu kirim.${LINKAI}</li>
  <li>Salin seluruh jawabannya dan tempel di sini. Bila jawabannya dua bagian, tempel keduanya berurutan.${kotakTempel(id, 'Periksa hasil')}</li></ol>
  <h2 style="margin-top:28px">Tulis atau tempel sendiri</h2><p>Tempel isi bukunya apa adanya. Pisahkan paragraf dengan baris kosong. Paragraf yang seluruhnya Arab menjadi bait, dan baris yang diawali <b># </b> menjadi subjudul.</p>
  <form data-f="tulis" data-id="${esc(id)}">${m ? '' : '<label>Judul bab<input name="judul" maxlength="150"></label>'}<label>Isi bacaan<textarea id="tulis" rows="6">${esc(S.tulis)}</textarea></label><button>${m ? 'Sambungkan' : 'Buat bab'}</button></form></div>`;
}
function vKitab() {
  const L = semua().find(x => x.id === rute().slice(6)); if (!L) return '<div class="w"><p>Memuat…</p></div>';
  const B = baitDari(L), ada = B.some(b => arr(b.bahan).length);
  return `<div class="w"><p><a href="#m-${esc(L.id)}">${esc(L.judul)}</a></p><h1>Penjelasan dari beberapa kitab</h1>${!B.length ? '<p>Bab ini belum memiliki bait.</p>' : `
  <h2>1. Tambah penjelasan dari kitab lain</h2><p>Perintah ini sudah memuat ${B.length} bait dari bab ini. Lampirkan halaman kitab lain yang menjelaskannya. Boleh diulang untuk setiap kitab.</p><button class="p" data-a="salinperintah" data-m="jelas" data-i="${esc(L.id)}">Salin perintah penjelasan</button>
  <h2 style="margin-top:26px">2. Gabungkan menjadi satu bacaan</h2><p>Setelah semua kitab masuk, penjelasannya bisa disatukan. Penjelasan tiap kitab tetap tersimpan.</p><button class="p" data-a="salinperintah" data-m="gabung" data-i="${esc(L.id)}" ${ada ? '' : 'disabled'}>Salin perintah gabungan</button>
  <h2 style="margin-top:26px">Tempel jawabannya di sini</h2><p>Kotak ini mengenali jawaban dari kedua perintah.</p>${LINKAI}${kotakTempel(L.id, 'Masukkan ke bab')}
  <h2 style="margin-top:26px">Yang sudah masuk</h2>${B.map((b, i) => `<div class="seg"><div class="ar matan" lang="ar">${esc(b.t.replace(' ~ ', ' … '))}</div><p style="margin:0">${arr(b.bahan).map(x => esc(x.kitab || 'Tanpa nama kitab')).join(', ') || 'Belum ada penjelasan kitab.'}${b.jelas ? ' <b>Sudah ada penjelasan gabungan.</b>' : ''}</p></div>`).join('')}`}</div>`;
}

/* ---------- membaca bab ---------- */
const TAB = { baca: 'Bacaan', latihan: 'Latihan' };
function vPelajaran(L) {
  const kelas = arr(L.kelas), k = katById(L.kat) || katById('lain'), sela = L.contoh ? [] : babDi(k.id), n = sela.findIndex(x => x.id === L.id), pindahBab = (x, t) => x ? `<a class="b" href="#m-${esc(x.id)}">${t}: ${esc(x.judul)}</a>` : '';
  const alat = guru() && !L.contoh ? `<div class="box alat">${arr(L.catatan).length ? `<b>Perlu diperiksa</b><ul>${L.catatan.map(c => `<li dir="auto">${esc(c)}</li>`).join('')}</ul><button data-a="hapuscatatan" style="margin-bottom:12px">Sudah diperiksa</button>` : ''}
    <div class="row"><button data-a="sunting" aria-pressed="${!!S.edit}">${S.edit ? 'Selesai menyunting' : 'Sunting isi'}</button><a class="b" href="#kitab-${esc(L.id)}">Penjelasan kitab</a><a class="b" href="#tambah-${esc(L.id)}">Sambung bab</a>${L.terbit ? '<button data-a="tarik">Jadikan draf</button>' : '<button class="p" data-a="terbit">Terbitkan</button>'}<button data-a="hapus">Hapus</button></div>
    <div class="row" style="margin-top:8px"><b>Untuk:</b><label class="ck"><input type="checkbox" data-k="*" ${kelas.includes('*') ? 'checked' : ''}>Semua kelas</label>${kelas.includes('*') ? '' : KELAS.map(x => `<label class="ck"><input type="checkbox" data-k="${esc(x.id)}" ${kelas.includes(x.id) ? 'checked' : ''}>${esc(x.nama)}</label>`).join('')}</div>
    ${L.terbit ? '' : '<p class="soft" style="margin:8px 0 0">Masih draf, belum terlihat peserta. Cocokkan bait, arti, penjelasan, contoh ayat, dan kunci jawaban dengan kitab sebelum menerbitkan.</p>'}</div>` : '';
  return `<div class="w buku"><p>${L.contoh ? '<a href="#awal">Bab contoh</a>' : `<a href="#k-${esc(k.id)}">${esc(k.nama)}</a>`}</p><h1>${esc(L.judul || 'Tanpa judul')}</h1>${alat}
  ${S.edit ? `<div class="two"><label>Judul bab<input data-p="judul" value="${esc(L.judul)}"></label><label>Pembagian<select data-p="kat">${[...kategori(), ...(katById(L.kat) ? [] : [katById('lain')])].map(x => `<option value="${esc(x.id)}" ${x.id === L.kat ? 'selected' : ''}>${esc(x.nama)}</option>`).join('')}</select></label></div>` : ''}
  <div class="tabs" role="tablist">${Object.entries(TAB).map(([t, v]) => `<button role="tab" data-a="tab" data-t="${t}" aria-selected="${S.tab === t}">${v}</button>`).join('')}</div>${S.tab === 'latihan' ? tLatihan(L) : tBaca(L)}
  ${!S.edit && n >= 0 ? `<div class="row" style="margin-top:26px">${pindahBab(sela[n - 1], 'Sebelumnya')}${pindahBab(sela[n + 1], 'Berikutnya')}</div>` : ''}</div>`;
}
const sisip = i => `<div class="row sisip"><span class="soft">Sisipkan di sini:</span>${[['teks', 'Paragraf'], ['sub', 'Subjudul'], ['bait', 'Bait']].map(([j, n]) => `<button data-a="sisip" data-i="${i}" data-j="${j}">${n}</button>`).join('')}</div>`;
function tBaca(L) {
  if (S.edit) return sisip(0) + arr(L.isi).map((b, i) => `<div class="seg" id="b${i}">${b.j === 'sub' ? `<label>Subjudul<input data-p="isi.${i}.t" value="${esc(b.t)}"></label>` : b.j === 'teks' ? ed(`isi.${i}.t`, b.t, 'Paragraf') : suntingBait(b, i)}
    <div class="row"><button data-a="geser" data-i="${i}" data-n="-1" ${i ? '' : 'disabled'}>Naikkan</button><button data-a="geser" data-i="${i}" data-n="1" ${i < L.isi.length - 1 ? '' : 'disabled'}>Turunkan</button>${buangBtn('isi', i, 'bagian')}</div></div>${sisip(i + 1)}`).join('');
  const ada = baitDari(L).length;
  return `${ada ? `<div class="row" style="margin-bottom:16px"><button data-a="tutup" aria-pressed="${!!S.tutup}">${S.tutup ? 'Tampilkan arti per kata' : 'Tutup arti per kata untuk menghafal'}</button>${S.tutup ? '<span class="soft">Ketuk kata untuk membuka artinya.</span>' : ''}</div>` : ''}
  <article class="${S.tutup ? 'tutup' : ''}">${arr(L.isi).map((b, i) => b.j === 'sub' ? `<h2>${hias(b.t)}</h2>` : b.j === 'teks' ? narasi(b.t) : tampilBait(b, i)).join('') || '<p>Bab ini belum ada isinya.</p>'}</article>`;
}
function tampilBait(b, i) {
  const x = arr(b.bahan).filter(y => y.isi), per = x.map(y => `${y.kitab ? `<h4>${esc(y.kitab)}</h4>` : ''}${narasi(y.isi)}`).join('');
  return `<section class="bt"><div class="matan mt" lang="ar" dir="rtl">${syatr(b.t)}</div>
  ${arr(b.arti).some(Boolean) ? `<h3>Arti per kata</h3>${gloss(b, i)}` : ''}${b.ter ? `<h3>Arti bait</h3><p>${hias(b.ter)}</p>` : ''}
  ${b.jelas || per ? `<h3>Penjelasan</h3>${b.jelas ? narasi(b.jelas) + (per ? `<details><summary>Lihat penjelasan tiap kitab</summary>${per}</details>` : '') : per}` : ''}</section>`;
}
const suntingBait = (b, i) => `<label>Bait (dua syatr dipisah tanda ~)<textarea rows="1" class="ar" lang="ar" data-p="isi.${i}.t">${esc(b.t)}</textarea></label><h3>Arti per kata</h3>${gloss(b, i)}<div style="height:14px"></div>${ed(`isi.${i}.ter`, b.ter, 'Arti bait')}
  ${arr(b.bahan).map((x, n) => `<div class="box"><label>Nama kitab<input data-p="isi.${i}.bahan.${n}.kitab" value="${esc(x.kitab)}"></label>${ed(`isi.${i}.bahan.${n}.isi`, x.isi, 'Penjelasan menurut kitab ini')}${buangBtn(`isi.${i}.bahan`, n, 'kitab')}</div>`).join('')}${tambahBtn(`isi.${i}.bahan`, 'penjelasan kitab', 'bahan')}
  ${ed(`isi.${i}.jelas`, b.jelas, 'Penjelasan gabungan (bila diisi, ini yang tampil lebih dahulu)')}`;

/* ---------- latihan ---------- */
function kosa(L) {
  const m = new Map; baitDari(L).forEach(s => toks(s.t).forEach((k, j) => { const a = String(s.arti?.[j] || '').trim(); if (a && a !== '″' && AR.test(k) && !m.has(rapat(k))) m.set(rapat(k), { k, a }); }));
  const v = [...m.values()], arti = [...new Set(v.map(x => x.a))]; if (arti.length < 4) return [];
  return acak(v).slice(0, 10).map(x => { const o = acak([x.a, ...acak(arti.filter(a => a !== x.a)).slice(0, 3)]); return { tipe: 'pg', q: x.k, kata: true, opsi: o, kunci: o.indexOf(x.a), bahas: '' }; });
}
const mulai = (L, mode) => { S.q = { id: L.id, mode, ans: {}, ur: {}, lihat: {}, deck: mode === 'kosakata' ? kosa(L) : klon(arr(L.soal)) }; };
const pilihan = d => d.map((s, i) => [s, i]).filter(x => x[0].tipe !== 'uraian');
function tLatihan(L) {
  if (S.edit) return arr(L.soal).map((s, i) => `<div class="box">${ed(`soal.${i}.q`, s.q, 'Soal ' + (i + 1))}${s.tipe === 'uraian' ? ed(`soal.${i}.kunci`, s.kunci, 'Kunci') : `${s.opsi.map((o, j) => s.tipe === 'bs' ? '' : ed(`soal.${i}.opsi.${j}`, o, 'Pilihan ' + (j + 1))).join('')}<label>Jawaban benar<select data-p="soal.${i}.kunci" data-num="1">${s.opsi.map((o, j) => `<option value="${j}" ${j === s.kunci ? 'selected' : ''}>${j + 1}. ${esc(o)}</option>`).join('')}</select></label>${ed(`soal.${i}.bahas`, s.bahas, 'Pembahasan')}`}${buangBtn('soal', i, 'soal')}</div>`).join('') + tambahBtn('soal', 'pilihan ganda', 'pg') + tambahBtn('soal', 'benar/salah', 'bs') + tambahBtn('soal', 'uraian', 'uraian');
  if (S.q?.id !== L.id) mulai(L, 'materi');
  const Q = S.q, A = Q.ans, pil = pilihan(Q.deck), jwb = pil.filter(([, i]) => A[i] != null), bnr = jwb.filter(([s, i]) => A[i] === s.kunci).length, usai = pil.length && jwb.length === pil.length;
  return `<div class="row" style="margin-bottom:14px"><button data-a="mode" data-m="materi" class="${Q.mode === 'materi' ? 'p' : ''}">Soal bab</button><button data-a="mode" data-m="kosakata" class="${Q.mode === 'kosakata' ? 'p' : ''}">Kosakata</button><span>${jwb.length} dari ${pil.length} terjawab, ${bnr} benar</span></div>
  ${Q.deck.length ? '' : `<p>${Q.mode === 'kosakata' ? 'Latihan kosakata memerlukan bait dengan arti per kata.' : 'Belum ada soal untuk bab ini.'}</p>`}
  ${Q.deck.map((s, i) => `<div class="seg"><h3 ${s.kata ? 'class="ar" lang="ar" style="font-size:36px"' : 'dir="auto"'}>${s.kata ? '' : i + 1 + '. '}${esc(s.q)}</h3>${s.tipe === 'uraian' ? `<textarea rows="2" data-u="${i}" aria-label="Jawaban soal ${i + 1}" placeholder="Tulis jawaban Anda" ${Q.kirim ? 'disabled' : ''}>${esc(Q.ur[i])}</textarea>${Q.lihat[i] ? `<div class="box" style="margin-top:10px"><b>Kunci</b><p style="margin:0">${esc(s.kunci)}</p></div>` : `<button data-a="kunci" data-i="${i}" style="margin-top:8px">Bandingkan dengan kunci</button>`}` : s.opsi.map((o, j) => `<button class="o ${A[i] != null ? (j === s.kunci ? 'y' : A[i] === j ? 'n' : '') : ''}" dir="auto" data-a="jawab" data-i="${i}" data-j="${j}" ${A[i] != null ? 'disabled' : ''}>${esc(o)}</button>`).join('') + (A[i] != null ? `<p style="margin:12px 0 0"><b>${A[i] === s.kunci ? 'Benar.' : 'Belum tepat.'}</b> ${esc(s.bahas)}</p>` : '')}</div>`).join('')}
  ${usai ? `<div class="box" style="margin-top:20px"><div class="big">Nilai ${Math.round(bnr / pil.length * 100)}</div><p>${bnr} dari ${pil.length} benar.</p><div class="row">${ROLE === 'peserta' && !L.contoh ? `<button class="p" data-a="kirim" ${Q.kirim ? 'disabled' : ''}>${Q.kirim ? 'Hasil sudah dikirim' : 'Kirim hasil ke pengajar'}</button>` : ''}<button data-a="ulang">Kerjakan lagi</button></div></div>` : ''}`;
}

/* ---------- peserta, nilai, pengaturan ---------- */
const hasilHtml = l => l.length ? l.map(h => `<div class="seg"><div class="row"><b style="font-size:22px">${persen(h)}</b><div><b>${esc(h.judul)}</b><br><span class="soft">${tgl(h.t)} · ${h.mode === 'kosakata' ? 'Kosakata' : 'Soal bab'} · ${h.benar} dari ${h.total} benar</span></div></div>${arr(h.salah).length ? `<p class="soft" dir="auto" style="margin:6px 0 0">Perlu diulang: ${h.salah.map(esc).join('; ')}</p>` : ''}${arr(h.uraian).map(u => `<p style="margin:8px 0 0"><b>${esc(u.q)}</b><br>${esc(u.j)}</p>`).join('')}</div>`).join('') : '<p>Belum ada hasil latihan.</p>';
const urutH = sid => HASIL.filter(h => !sid || h.sid === sid).sort((a, b) => b.t - a.t);
const vNilai = () => `<div class="w"><h1>Nilai saya</h1>${hasilHtml(urutH())}<p style="margin-top:24px"><button data-a="keluar">Keluar dari kelas</button></p></div>`;
function vPeserta() {
  const id = rute().slice(8), p = PESERTA.find(x => x.id === id);
  if (p) return `<div class="w"><h1>${esc(p.nama)}</h1><p>${esc(namaKelas(p.kelas))}</p><div class="row"><a class="b" href="#peserta">Semua peserta</a><button data-a="hapuspeserta" data-i="${esc(id)}">Hapus peserta</button></div>${hasilHtml(urutH(id))}</div>`;
  return `<div class="w"><h1>Peserta</h1>${KELAS.length ? '' : '<p>Buat kelas dahulu di tab Atur.</p>'}${KELAS.map(k => {
    const l = PESERTA.filter(x => x.kelas === k.id).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    return `<h2 style="margin-top:20px">${esc(k.nama)}</h2><ul class="list">${l.map(x => { const h = HASIL.filter(y => y.sid === x.id), mids = [...new Set(h.filter(y => y.mode === 'materi').map(y => y.mid))], r = mids.length ? Math.round(mids.reduce((n, m) => n + terbaik(m, x.id), 0) / mids.length) : null; return `<li><a href="#peserta-${esc(x.id)}"><h3 style="margin:0">${esc(x.nama)}</h3><span class="soft">${h.length ? `${h.length} latihan${r != null ? `, rata-rata nilai terbaik ${r}` : ''}` : 'Belum berlatih'}</span></a></li>`; }).join('')}</ul>
    <form data-f="peserta" data-id="${esc(k.id)}" style="margin-top:12px"><label>Tambah nama, satu per baris<textarea rows="2" name="nama" required></textarea></label><button>Tambah ke ${esc(k.nama)}</button></form>`; }).join('')}</div>`;
}
const tautan = k => location.origin + location.pathname + '?kode=' + encodeURIComponent(k.kode) + '#gabung';
const vAtur = () => `<div class="w"><h1>Atur</h1><h2>Kelas</h2>${KELAS.map(k => `<div class="box"><h3>${esc(k.nama)}</h3><p>Kode kelas: <b>${esc(k.kode)}</b></p><div class="row"><a class="b p" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`Assalamu'alaikum. Silakan masuk ke ${k.nama} di aplikasi Kelas Tajwid:\n${tautan(k)}\n\nKode kelas: ${k.kode}`)}">Undang lewat WhatsApp</a><button data-a="salintautan" data-i="${esc(k.id)}">Salin tautan</button><button data-a="hapuskelas" data-i="${esc(k.id)}">Hapus kelas</button></div></div>`).join('')}
  <form data-f="kelas"><div class="two"><label>Nama kelas<input name="nama" required maxlength="60"></label><label>Kode kelas<input name="kode" required pattern="[A-Za-z0-9_\\-]{4,40}" title="4 sampai 40 huruf atau angka tanpa spasi" autocapitalize="none" placeholder="Contoh: tajwid2027"></label></div><button>Tambah kelas</button></form>
  ${ADMIN ? `<h2 style="margin-top:30px">Pengajar lain</h2>${GURU.map((g, i) => `<div class="row" style="margin-bottom:8px"><span>${esc(g)}</span><button data-a="hapusguru" data-i="${i}">Hapus</button></div>`).join('')}<form data-f="guru"><label>Email pengajar<input name="email" type="email" required></label><button>Tambah pengajar</button></form>` : ''}
  <h2 style="margin-top:30px">Akun</h2><p>${esc(U?.email)}</p><button data-a="keluar">Keluar</button></div>`;

/* ---------- render ---------- */
function gambar() {
  let r = rute(); if (r !== halaman) { halaman = r; S.edit = false; S.jawab = S.tulis = ''; if (S.q && r !== 'm-' + S.q.id) S.q = null; cur = null; scrollTo(0, 0); }
  const y = scrollY; let h, tabs = ROLE === 'guru' ? [['materi', 'Materi'], ['peserta', 'Peserta'], ['atur', 'Atur']] : ROLE === 'peserta' ? [['materi', 'Materi'], ['nilai', 'Nilai saya']] : null;
  if (r === 'm-contoh') { cur = cur || { ...klon(CONTOH), terbit: true }; h = vPelajaran(cur); }
  else if (!ROLE) h = r === 'guru' || ME.verif ? vGuru() : r === 'gabung' || ME.pilih ? vGabung() : vAwal();
  else if (r.startsWith('m-')) { const id = r.slice(2); if (cur?.id !== id) { const d = semua().find(x => x.id === id); cur = d ? klon(d) : null; } h = cur ? vPelajaran(cur) : `<div class="w"><p>${MATERI ? 'Materi tidak ditemukan atau sudah ditarik.' : 'Memuat materi…'}</p><a class="b" href="#materi">Ke daftar</a></div>`; }
  else if (r.startsWith('k-')) h = vKategori();
  else if (guru() && /^(baru|tambah-)/.test(r)) h = vBaru();
  else if (guru() && r.startsWith('kitab-')) h = vKitab();
  else if (guru() && r.startsWith('peserta')) h = vPeserta();
  else if (guru() && r === 'atur') h = vAtur();
  else if (ROLE === 'peserta' && r === 'nilai') h = vNilai();
  else h = vMateri();
  app.innerHTML = h; document.body.classList.toggle('awal', !ROLE && r !== 'm-contoh'); $('#siapa').textContent = ROLE === 'peserta' ? ME.nama : '';
  $('nav').hidden = !tabs; if (tabs) { const on = tabs.find(t => r.startsWith(t[0]))?.[0] || 'materi'; $('nav div').innerHTML = tabs.map(([k, n]) => `<a href="#${k}" class="${k === on ? 'on' : ''}" ${k === on ? 'aria-current="page"' : ''}>${ikon(k)}${n}</a>`).join(''); }
  const tb = $('.tabs'), on = tb?.querySelector('[aria-selected=true]'); if (on) tb.scrollLeft = on.offsetLeft - tb.offsetLeft - (tb.clientWidth - on.offsetWidth) / 2;
  scrollTo(0, y);
}
addEventListener('hashchange', gambar);
/* Data berubah dari server: jangan mengganggu yang sedang menyunting, mengetik, atau mengerjakan soal */
function segar() {
  const r = rute(), a = document.activeElement;
  if (/^(baru|tambah-|kitab-)/.test(r) && (S.jawab || S.tulis)) return;
  if (r.startsWith('m-')) { if (cur && (S.edit || S.tab === 'latihan' || cur.contoh)) return; cur = null; }
  if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && app.contains(a) || [...app.querySelectorAll('form input,form textarea')].some(x => x.value && x.value !== x.defaultValue)) return;
  gambar();
}

/* ---------- aksi ---------- */
const ambil = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const POLA = { teks: () => ({ j: 'teks', t: '' }), sub: () => ({ j: 'sub', t: '' }), bait: () => ({ j: 'bait', t: '', arti: [], ter: '', jelas: '', bahan: [] }), bahan: () => ({ kitab: '', isi: '' }), pg: () => ({ tipe: 'pg', q: '', opsi: ['', '', '', ''], kunci: 0, bahas: '' }), bs: () => ({ tipe: 'bs', q: '', opsi: ['Benar', 'Salah'], kunci: 0, bahas: '' }), uraian: () => ({ tipe: 'uraian', q: '', kunci: '' }) };
/* Simpan urutan baru satu pembagian; hanya bab yang nomornya berubah yang ditulis */
function urutkan(id, arah) {
  const m = semua().find(x => x.id === id), l = babDi(katById(m.kat) ? m.kat : 'lain'), i = l.indexOf(m), j = i + arah; if (j < 0 || j >= l.length) return;
  l.splice(i, 1); l.splice(j, 0, m); const b = fb.db.batch(); l.forEach((x, n) => { if (x.urut !== n + 1) { x.urut = n + 1; b.update(jalur(x), { urut: n + 1 }); } }); aman(b.commit());
}
async function pindah(t) {
  const L = cur, kosong = arr(L.soal).filter(s => !s.q.trim() || (s.tipe === 'pg' && s.opsi.some(o => !o.trim()))).length;
  if (t && !arr(L.kelas).length) return toast('Pilih dahulu bab ini untuk kelas mana.');
  if (t && !arr(L.isi).some(b => b.t.trim())) return toast('Bab ini belum ada isinya.');
  if (t && kosong) return toast(`${kosong} soal masih kosong atau belum lengkap.`);
  if (t && !confirm('Terbitkan bab ini? Pastikan bait, arti, penjelasan, contoh ayat, dan kunci jawaban sudah dicocokkan dengan kitab.')) return;
  const d = klon(L); delete d.id; delete d.terbit; const b = fb.db.batch(); b.set(col(t ? 'materi' : 'draf').doc(L.id), d); b.delete(jalur(L));
  try { await b.commit(); L.terbit = t; S.edit = false; toast(t ? 'Bab terbit.' : 'Bab kembali menjadi draf.'); gambar(); } catch (e) { toast(galat(e)); }
}
const aksi = {
  tab(d) { S.tab = d.t; }, contoh(d) { S.tab = d.t; return true; }, tutup() { S.tutup = !S.tutup; }, buka(d, b) { b.classList.toggle('buka'); return true; },
  sunting() { S.edit = !S.edit; S.q = null; }, terbit() { pindah(true); return true; }, tarik() { pindah(false); return true; },
  hapuscatatan() { cur.catatan = []; simpan(cur); },
  hapus() { if (!confirm(`Hapus "${cur.judul || 'bab ini'}" selamanya?`)) return true; const k = cur.kat; aman(jalur(cur).delete()); location.hash = katById(k) ? 'k-' + k : 'materi'; return true; },
  tambah(d) { ambil(cur, d.l).push(POLA[d.j]()); simpan(cur); }, kurang(d) { ambil(cur, d.l).splice(+d.i, 1); simpan(cur); },
  sisip(d) { cur.isi.splice(+d.i, 0, POLA[d.j]()); simpan(cur); gambar(); $(`#b${d.i} textarea, #b${d.i} input`)?.focus(); return true; },
  geser(d) { const i = +d.i, j = i + +d.n, l = cur.isi;[l[i], l[j]] = [l[j], l[i]]; simpan(cur); gambar(); $('#b' + j)?.scrollIntoView({ block: 'center' }); return true; },
  naik(d) { urutkan(d.i, -1); }, turun(d) { urutkan(d.i, 1); },
  namakat(d) { const k = katById(d.i), n = prompt('Nama pembagian', k.nama)?.trim(); if (n) simpanKat({ id: k.id, urut: k.urut, nama: n.slice(0, 80) }); return true; },
  hapuskat(d) { const k = katById(d.i); if (babDi(k.id).length) return toast('Pindahkan atau hapus dahulu semua bab di dalamnya.'), true; if (!confirm(`Hapus pembagian "${k.nama}"?`)) return true; BAWAAN.some(b => b.id === k.id) ? simpanKat({ ...k, hapus: true }) : aman(col('materi').doc('kat-' + k.id).delete()); location.hash = 'materi'; return true; },
  mode(d) { mulai(cur, d.m); }, ulang() { mulai(cur, S.q.mode); }, jawab(d) { S.q.ans[d.i] = +d.j; }, kunci(d) { S.q.lihat[d.i] = true; },
  async kirim(d, b) {
    const Q = S.q, L = cur, p = pilihan(Q.deck), s = p.filter(([x, i]) => Q.ans[i] !== x.kunci); b.disabled = true;
    try { await col('hasil').add({ sid: ME.sid, t: Date.now(), mid: L.id, judul: String(L.judul || '').slice(0, 300), mode: Q.mode, benar: p.length - s.length, total: p.length, salah: s.map(x => x[0].q.slice(0, 300)), uraian: Q.deck.map((x, i) => x.tipe === 'uraian' && Q.ur[i]?.trim() ? { q: x.q, j: Q.ur[i].trim().slice(0, 3000) } : null).filter(Boolean) }); Q.kirim = true; toast('Hasil terkirim ke pengajar.'); } catch (e) { toast(galat(e)); }
    gambar(); },
  async salinperintah(d) {
    const L = semua().find(x => x.id === d.i), t = d.m === 'bab' ? perintahBab(d.i) : d.m === 'jelas' ? perintahPenjelasan(L) : perintahGabung(L);
    toast(await salin(t) ? 'Perintah tersalin. Tempel di aplikasi AI.' : 'Gagal menyalin. Coba sekali lagi.'); return true; },
  async salintautan(d) { toast(await salin(tautan(KELAS.find(k => k.id === d.i))) ? 'Tautan tersalin.' : 'Gagal menyalin.'); },
  hapuskelas(d) { const k = KELAS.find(x => x.id === d.i); if (PESERTA.some(p => p.kelas === k.id)) return toast('Hapus dahulu semua peserta di kelas ini.'), true; if (!confirm(`Hapus kelas ${k.nama}?`)) return true; const b = fb.db.batch(); b.delete(col('kelas').doc(k.id)); b.delete(col('kode').doc(k.kode)); aman(b.commit()); return true; },
  hapuspeserta(d) { if (!confirm('Hapus peserta ini beserta seluruh hasil latihannya?')) return true; const b = fb.db.batch(); b.delete(col('peserta').doc(d.i)); HASIL.filter(h => h.sid === d.i).slice(0, 450).forEach(h => b.delete(col('hasil').doc(h.id))); aman(b.commit()); location.hash = 'peserta'; return true; },
  hapusguru(d) { aman(col('config').doc('guru').set({ emails: GURU.filter((_, i) => i !== +d.i) })); return true; },
  google() { const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); fb.auth.signInWithPopup(p).catch(e => { if (!/popup-closed|cancelled/.test(e.code)) $('#lmsg').textContent = authErr(e); }); return true; },
  lupa() { const e = $('#em').value.trim(); if (!e) return $('#lmsg').textContent = 'Isi email dahulu, lalu tekan Lupa kata sandi.', true; fb.auth.sendPasswordResetEmail(e).then(() => toast('Link pengganti kata sandi dikirim ke email.')).catch(x => { $('#lmsg').textContent = authErr(x); }); return true; },
  kirimverif() { U.sendEmailVerification().then(() => toast('Email verifikasi dikirim.')).catch(e => toast(authErr(e))); return true; },
  async cekverif() { await U.reload(); await fb.auth.currentUser.getIdToken(true); pesanMasuk = fb.auth.currentUser.emailVerified ? '' : 'Email belum terverifikasi.'; masuk(fb.auth.currentUser); },
  pilihnama(d) { aman((async () => { await col('akses').doc(U.uid).set({ kode: ME.kode, sid: d.i, t: Date.now() }); location.hash = 'materi'; await masuk(U); })()); return true; },
  keluar() { if (ROLE === 'peserta' && !confirm('Keluar? Anda perlu kode kelas untuk masuk lagi.')) return true; pesanMasuk = ''; history.replaceState(null, '', location.pathname + '#awal'); fb.auth.signOut(); return true; }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const r = aksi[b.dataset.a](b.dataset, b); if (r === undefined) gambar(); });
document.addEventListener('input', e => { const t = e.target, d = t.dataset; if (d.u != null) S.q.ur[d.u] = t.value; if (t.id === 'jawab' || t.id === 'tulis') S[t.id] = t.value; if (t.id === 'cari') { S.cari = t.value; const p = t.selectionStart; gambar(); const c = $('#cari'); if (c) { c.focus(); c.setSelectionRange(p, p); } } });
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset; if (!cur || cur.contoh) return;
  if (d.k) { cur.kelas = d.k === '*' ? (t.checked ? ['*'] : []) : t.checked ? [...arr(cur.kelas), d.k] : arr(cur.kelas).filter(k => k !== d.k); simpan(cur); return gambar(); }
  const p = d.p || d.c; if (!p) return; const k = p.split('.'), akhir = k.pop(), o = k.length ? ambil(cur, k.join('.')) : cur, seg = k.length === 2 && akhir === 't' && o.j === 'bait';
  if (seg) { const lama = toks(o.t).map((w, i) => [w, o.arti[i]]).filter(x => x[1]), T = toks(t.value).join(' '); o.arti = isiArti(T, pasangArti(T, lama)); o.t = T; }
  else o[akhir] = d.c ? t.checked : d.num ? +t.value : t.value;
  simpan(cur); if (d.c) gambar(); else if (seg) t.closest('.seg').querySelector('.gl').outerHTML = gloss(o, +k[1]); // hanya baris ini, supaya ketukan berikutnya tidak hilang
});
/* Kamus pribadi: arti yang pernah diisi pada materi lain */
function isiArti(t, arti) { const m = new Map; semua().forEach(x => baitDari(x).forEach(s => toks(s.t).forEach((w, i) => { const a = s.arti?.[i]; if (a && a !== '″' && !m.has(rapat(w))) m.set(rapat(w), a); }))); return toks(t).map((w, i) => arti[i] || (AR.test(w) && m.get(rapat(w))) || ''); }
function gabung(id, M, kat) {
  const lama = id && semua().find(x => x.id === id), { penjelasan, gabungan, ...B } = M, L = lama ? klon(lama) : { id: idBaru(), dibuat: Date.now(), urut: Math.max(0, ...babDi(kat).map(x => x.urut || 0)) + 1, kat, kelas: ['*'], terbit: false, ...B };
  if (lama) for (const k of ['isi', 'soal', 'catatan']) L[k] = [...arr(L[k]), ...B[k]];
  const b = baitDari(L); let lewat = 0;
  for (const x of arr(penjelasan)) { const t = b[x.n - 1]; t ? (t.bahan = [...arr(t.bahan), { kitab: x.kitab, isi: x.isi }]) : lewat++; }
  for (const x of arr(gabungan)) { const t = b[x.n - 1]; t ? t.jelas = x.t : lewat++; }
  if (lewat) L.catatan = [...arr(L.catatan), `${lewat} penjelasan dilewati karena nomor baitnya tidak cocok.`];
  if (!lama) DRAF.push(L); else Object.assign(lama, L);
  simpan(L); S.jawab = S.tulis = ''; S.tab = 'baca'; location.hash = 'm-' + L.id; return L;
}
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, v = n => f.elements[n]?.value.trim(), id = f.dataset.id;
  switch (f.dataset.f) {
    case 'impor': { const M = bacaJawaban($('#jawab').value), ada = M.isi.length || (id && (M.soal.length || M.penjelasan.length || M.gabungan.length)); if (!ada) return toast('Format jawaban tidak dikenali. Pastikan seluruh jawaban disalin, mulai dari tanda kurung siku pertama.'); baitDari(M).forEach(s => { s.arti = isiArti(s.t, s.arti); }); gabung(id, M, rute().slice(5)); break; }
    case 'tulis': { const isi = pecahBuku($('#tulis').value); if (id && !isi.length) return toast('Isi bacaannya dahulu.'); isi.filter(b => b.j === 'bait').forEach(b => { b.arti = isiArti(b.t, []); }); const judul = v('judul') || ''; if (!id && !judul) return toast('Isi judul bab dahulu.'); gabung(id, { ...bacaJawaban(''), judul, isi }, rute().slice(5)); setTimeout(() => { S.edit = true; gambar(); }); break; }
    case 'kat': { const n = v('nama'); f.reset(); document.activeElement?.blur(); simpanKat({ id: idBaru(), nama: n, urut: Math.max(0, ...kategori().map(k => k.urut)) + 1 }); break; }
    case 'kode': { const k = $('#kode').value.trim().toLowerCase(); pesanMasuk = ''; try { if (!/^[a-z0-9_-]{4,40}$/.test(k)) throw 0; if (!fb.auth.currentUser) { ME.tunda = true; await fb.auth.signInAnonymously(); } U = fb.auth.currentUser; const x = await col('kode').doc(k).get(); if (!x.exists) throw 0; await col('akses').doc(U.uid).set({ kode: k, sid: '', t: Date.now() }); } catch (x) { pesanMasuk = x === 0 ? 'Kode kelas tidak ditemukan.' : x.code?.startsWith('auth/') ? authErr(x) : galat(x); ME = {}; return gambar(); } ME = {}; masuk(U); break; }
    case 'login': { const [m, p] = [$('#em').value.trim(), $('#pw').value], daftar = e.submitter?.value === 'daftar'; $('#lmsg').textContent = ''; try { if (daftar) { const c = await fb.auth.createUserWithEmailAndPassword(m, p); await c.user.sendEmailVerification(); } else await fb.auth.signInWithEmailAndPassword(m, p); } catch (x) { $('#lmsg') && ($('#lmsg').textContent = authErr(x)); } break; }
    case 'kelas': { const nama = v('nama'), kode = v('kode').toLowerCase(), kid = idBaru(); if (KELAS.some(k => k.kode === kode)) return toast('Kode itu sudah dipakai kelas lain.'); const b = fb.db.batch(); b.set(col('kelas').doc(kid), { nama, kode, t: Date.now() }); b.set(col('kode').doc(kode), { kid }); f.reset(); aman(b.commit()); break; }
    case 'peserta': { const n = v('nama').split('\n').map(x => x.trim().slice(0, 80)).filter(Boolean).slice(0, 400), b = fb.db.batch(); n.forEach(nama => b.set(col('peserta').doc(idBaru()), { nama, kelas: id })); f.reset(); document.activeElement?.blur(); aman(b.commit()); break; }
    case 'guru': { const m = v('email').toLowerCase(); f.reset(); document.activeElement?.blur(); aman(col('config').doc('guru').set({ emails: [...new Set([...GURU, m])] })); break; }
  }
});

/* ---------- sesi ---------- */
const daftar = s => s.docs.map(d => ({ ...d.data(), id: d.id }));
const pantau = (q, fn, gagal) => lepas.push(q.onSnapshot(s => { fn(daftar(s)); segar(); }, gagal || (e => toast(galat(e)))));
const terimaMateri = l => { KATDOC = l.filter(x => x.tipe === 'kat').map(x => ({ ...x, id: x.id.slice(4) })); MATERI = l.filter(x => x.tipe !== 'kat').map(x => ({ ...samakan(x), terbit: true })); };
function bersih() { lepas.forEach(f => f()); lepas = []; MATERI = null; KATDOC = []; DRAF = []; KELAS = []; PESERTA = []; HASIL = []; GURU = []; cur = null; ROLE = ''; ADMIN = false; }
let sesi = 0;
async function masuk(u) {
  const no = ++sesi, usang = () => no !== sesi; // bila ada proses masuk yang lebih baru, yang lama berhenti
  bersih(); U = u; ME = {};
  if (!u) return gambar();
  try {
    if (u.isAnonymous) {
      const a = (await col('akses').doc(u.uid).get()).data(); if (usang()) return; if (!a?.kode) return gambar();
      const k = (await col('kode').doc(a.kode).get()).data(); if (usang()) return; if (!k) { pesanMasuk = 'Kode kelas sudah diganti. Minta kode baru kepada pengajar.'; return gambar(); }
      const kelas = (await col('kelas').doc(k.kid).get()).data();
      const n = a.sid && daftar(await col('peserta').where('kelas', '==', k.kid).get()).find(p => p.id === a.sid);
      if (usang()) return; ME = { kode: a.kode, kid: k.kid, kelas };
      if (!n) { ME.pilih = true; pantau(col('peserta').where('kelas', '==', k.kid), l => { PESERTA = l; }); return gambar(); }
      Object.assign(ME, { sid: n.id, nama: n.nama }); ROLE = 'peserta';
      pantau(col('materi').where('kelas', 'array-contains-any', [k.kid, '*']), terimaMateri, e => { if (e.code === 'permission-denied') { pesanMasuk = 'Akses kelas berakhir. Masukkan kode kelas yang baru.'; bersih(); ME = {}; gambar(); } else toast(galat(e)); });
      pantau(col('hasil').where('sid', '==', n.id), l => { HASIL = l; });
    } else {
      if (!u.emailVerified) { ME.verif = true; return gambar(); }
      const m = (u.email || '').toLowerCase(); ADMIN = arr(window.GURU_EMAILS).includes(m);
      if (!ADMIN) { let ok = false; try { await col('config').doc('guru').get(); ok = true; } catch (e) { if (e.code !== 'permission-denied') throw e; } if (usang()) return; if (!ok) { pesanMasuk = `${m} belum terdaftar sebagai pengajar.`; await fb.auth.signOut(); return; } }
      pesanMasuk = ''; ROLE = 'guru'; if (['guru', 'awal', 'gabung'].includes(rute())) location.hash = 'materi';
      pantau(col('materi'), terimaMateri); pantau(col('draf'), l => { DRAF = l.map(x => ({ ...samakan(x), terbit: false })); });
      pantau(col('kelas'), l => { KELAS = l.sort((a, b) => a.t - b.t); }); pantau(col('peserta'), l => { PESERTA = l; }); pantau(col('hasil'), l => { HASIL = l; });
      if (ADMIN) lepas.push(col('config').doc('guru').onSnapshot(s => { GURU = arr(s.data()?.emails); segar(); }, () => { }));
    }
  } catch (e) { if (usang()) return; pesanMasuk = galat(e); bersih(); ME = {}; }
  gambar();
}
if (siapDipakai() && window.firebase) {
  // Nama sendiri supaya sesi tidak bercampur dengan aplikasi lain di alamat github.io yang sama
  const F = firebase.initializeApp(FIREBASE_CONFIG, 'tajwid'); fb = { auth: F.auth(), db: F.firestore() };
  fb.db.enablePersistence({ synchronizeTabs: true }).catch(() => { });
  fb.auth.onAuthStateChanged(u => { if (ME.tunda) return; masuk(u); });
} else gambar();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
