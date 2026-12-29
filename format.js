// Perintah untuk AI pembaca kitab dan pembaca (parser) jawabannya. Aplikasi sendiri tidak menghubungi AI mana pun.
const AR = /[\u0621-\u064A\u0671-\u06D3]/;
const toks = t => String(t || '').split(/\s+/).filter(Boolean);
const bare = s => String(s ?? '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').toLowerCase();
const rapat = s => bare(s).replace(/[^\u0621-\u064A\u0671-\u06D3]/g, '');

const ATURAN_BLOK = 'Jawab HANYA dengan format di bawah, di dalam satu blok kode, tanpa kalimat pembuka atau penutup. Bila jawaban terpotong, lanjutkan dari bagian yang belum selesai ketika saya menulis "lanjutkan".';
/* 1. Menyusun bab dari halaman kitab atau buku */
const perintahBab = kat => `Saya pengajar ilmu tajwid dan sedang menyusun bab untuk "${kat}". Terlampir foto atau PDF halaman kitab/buku tajwid (bisa lebih dari satu kitab). Susunlah menjadi satu bab bacaan seperti isi buku untuk peserta Indonesia.

ATURAN
- NARASI ([SUB] dan [TEKS]) ditulis dalam bahasa Indonesia, berupa paragraf yang mengalir seperti buku. Bila sumbernya berbahasa Indonesia, pertahankan kalimatnya. Bila sumbernya berbahasa Arab, sampaikan isinya dalam bahasa Indonesia tanpa menuliskan teks Arabnya, kecuali istilah, lafaz, atau contoh ayat yang diperlukan.
- [BAIT] HANYA untuk bait matan/nazham yang tercetak di halaman. Letakkan tepat di tempat bait itu dibahas dalam bacaan. Satu [BAIT] untuk satu bait. Dua syatr dipisah tanda ~
- Salin bait PERSIS seperti tercetak beserta harakatnya. Jangan menambah bait dari hafalan.
- KATA: arti SETIAP kata pada bait, berurutan, sesuai konteks (1-5 kata). ARTI: terjemah utuh satu bait.
- KITAB dan JELAS: penjelasan bait menurut halaman yang terlampir, dalam bahasa Indonesia, beserta nama kitab sumbernya. Bila ada beberapa kitab, ulangi pasangan KITAB dan JELAS untuk masing-masing. Jangan menisbatkan penjelasan kepada kitab yang tidak terlampir.
- Contoh ayat harus pasti benar dan menyebut nama surah serta nomor ayat.
- Di dalam TEKS dan JELAS boleh memakai **tebal** dan daftar yang diawali tanda "- ".
- Terakhir buat 7 soal PG, 3 soal BS, 2 soal URAIAN yang semuanya dapat dijawab dari bab ini. Pembahasan tidak menyebut huruf pilihan.
- ${ATURAN_BLOK}

FORMAT
[JUDUL] judul bab
[RAGU] kata yang kurang jelas terbaca, dipisah |
[TEKS]
paragraf narasi
[SUB] subjudul
[TEKS]
paragraf narasi
[BAIT]
AR: syatr pertama ~ syatr kedua
KATA: كلمة = arti | كلمة = arti
ARTI: terjemah bait
KITAB: nama kitab sumber
JELAS: penjelasan bait
[TEKS]
paragraf berikutnya
(ulangi sesuai urutan bacaan)
[SOAL PG]
T: pertanyaan
A: pilihan
B: pilihan
C: pilihan
D: pilihan
KUNCI: A
BAHAS: alasan singkat
[SOAL BS]
T: pernyataan
KUNCI: Benar
BAHAS: alasan singkat
[SOAL URAIAN]
T: pertanyaan
KUNCI: contoh jawaban
[SELESAI]`;
const daftarBait = L => baitDari(L).map((b, i) => `${i + 1}. ${b.t}`).join('\n');
/* 2. Mengambil penjelasan bait yang sama dari kitab lain */
const perintahPenjelasan = L => `Saya pengajar ilmu tajwid. Terlampir foto atau PDF halaman kitab yang menjelaskan bait-bait berikut:

${daftarBait(L)}

Untuk setiap bait yang dijelaskan di halaman terlampir, tuliskan penjelasannya dalam bahasa Indonesia yang jelas dan setia pada kitab itu. Lewati bait yang tidak dibahas. Jangan menambah penjelasan dari luar halaman. Nomor mengikuti daftar di atas.
${ATURAN_BLOK}

[PENJELASAN 1]
KITAB: nama kitab dan pengarang
JELAS: penjelasan bait nomor 1
[PENJELASAN 2]
KITAB: ...
JELAS: ...
[SELESAI]`;
/* 3. Menggabungkan penjelasan beberapa kitab menjadi satu bacaan */
const perintahGabung = L => `Saya pengajar ilmu tajwid. Berikut penjelasan beberapa kitab untuk bait-bait yang sama. Gabungkan menjadi SATU penjelasan yang mengalir untuk setiap bait, dalam bahasa Indonesia, seperti isi buku.
- Pakai hanya isi di bawah. Jangan menambah pendapat atau keterangan baru.
- Hal yang sama cukup disebut sekali. Bila kitab-kitab itu berbeda pendapat atau salah satunya menambah keterangan penting, sebutkan nama kitabnya.
- Nomor mengikuti nomor bait.
- ${ATURAN_BLOK}

${baitDari(L).map((b, i) => arr(b.bahan).length ? `BAIT ${i + 1}: ${b.t}\n${b.bahan.map(x => `(${x.kitab || 'tanpa nama kitab'}) ${x.isi}`).join('\n')}` : '').filter(Boolean).join('\n\n')}

FORMAT
[GABUNGAN 1]
penjelasan gabungan bait nomor 1
[GABUNGAN 2]
...
[SELESAI]`;
const baitDari = L => arr(L.isi).filter(b => b.j === 'bait');
const arr = v => Array.isArray(v) ? v : [];

/* Pasangkan arti dengan kata pada teks. Teks Arab tetap milik kitab; arti hanya ditempelkan. */
function pasangArti(teks, pasangan) {
  const T = toks(teks), out = T.map(() => ''), ix = T.map((k, i) => AR.test(k) ? i : -1).filter(i => i >= 0);
  const P = pasangan.filter(p => rapat(p[0]));
  if (P.length === ix.length && P.every(p => toks(p[0]).length === 1)) { P.forEach((p, i) => { out[ix[i]] = p[1]; }); return out; }
  let pos = 0;
  for (const [k, a] of P) {
    const w = toks(k).filter(x => AR.test(x)).map(rapat);
    for (let i = pos; i + w.length <= ix.length; i++) {
      if (w.every((x, j) => rapat(T[ix[i + j]]) === x)) { w.forEach((_, j) => { out[ix[i + j]] = j ? '″' : a; }); pos = i + w.length; break; }
    }
  }
  return out;
}
const pasang2 = s => String(s || '').split(/\s*[|\n]\s*/).map(x => { const i = x.indexOf('='); return i < 0 ? null : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; }).filter(p => p && p[0]);
const acak = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

const KEPALA = /^\s*\[\s*(JUDUL|RAGU|SUB|TEKS|BAIT|PENJELASAN|GABUNGAN|SOAL PG|SOAL BS|SOAL URAIAN|SELESAI)\s*(\d*)\s*\]\s*:?\s*(.*)$/i;
const ISIAN = /^\s*(AR|KATA|ARTI|KITAB|JELAS|BAHAS|T|A|B|C|D|KUNCI)\s*:\s*(.*)$/;
const NARASI = ['SUB', 'TEKS', 'GABUNGAN', 'JUDUL', 'RAGU'];
function bacaJawaban(teks) {
  const bag = []; let b = null, f = '_';
  for (let l of String(teks || '').split(/\r?\n/)) {
    l = l.replace(/^\s*```.*$/, '').trimEnd();
    const h = l.replace(/\*\*/g, '').match(KEPALA);
    if (h) { b = { j: h[1].toUpperCase(), n: +h[2], bahan: [], f: { _: h[3].trim() } }; f = '_'; bag.push(b); continue; }
    if (!b) continue;
    const m = NARASI.includes(b.j) ? null : l.match(ISIAN);
    if (m && m[1] === 'KITAB') { b.bahan.push({ kitab: m[2].trim(), isi: '' }); f = 'KITAB'; }
    else if (m && m[1] === 'JELAS') { let x = b.bahan.at(-1); if (!x || x.isi) b.bahan.push(x = { kitab: '', isi: '' }); x.isi = m[2].trim(); f = 'JELAS'; }
    else if (m) { f = m[1]; b.f[f] = (b.f[f] ? b.f[f] + '\n' : '') + m[2].trim(); }
    else if (f === 'JELAS') b.bahan.at(-1).isi += '\n' + l.trim();
    else if (f === 'KITAB') { if (l.trim()) b.bahan.at(-1).kitab += ' ' + l.trim(); }
    else b.f[f] = (b.f[f] ? b.f[f] + '\n' : '') + l.trim();
  }
  const M = { judul: '', isi: [], soal: [], penjelasan: [], gabungan: [], catatan: [] }, ragu = [], isi = (x, k) => (x.f[k] || '').trim(); let buang = 0;
  const bahan = x => x.bahan.map(y => ({ kitab: y.kitab.trim(), isi: y.isi.trim() })).filter(y => y.isi);
  for (const x of bag) switch (x.j) {
    case 'JUDUL': M.judul = M.judul || isi(x, '_'); break;
    case 'RAGU': ragu.push(...isi(x, '_').split(/[|\n]/).map(s => s.trim()).filter(s => s && !/^(-|tidak ada|kosong)$/i.test(s))); break;
    case 'SUB': if (isi(x, '_')) M.isi.push({ j: 'sub', t: isi(x, '_') }); break;
    case 'TEKS': isi(x, '_').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean).forEach(t => M.isi.push({ j: 'teks', t })); break;
    case 'BAIT': { const t = toks(isi(x, 'AR')).join(' '); if (AR.test(t)) M.isi.push({ j: 'bait', t, arti: pasangArti(t, pasang2(isi(x, 'KATA'))), ter: isi(x, 'ARTI'), jelas: '', bahan: bahan(x) }); break; }
    case 'PENJELASAN': bahan(x).forEach(y => M.penjelasan.push({ n: x.n, ...y })); break;
    case 'GABUNGAN': if (isi(x, '_')) M.gabungan.push({ n: x.n, t: isi(x, '_') }); break;
    case 'SOAL PG': {
      const o = ['A', 'B', 'C', 'D'].map(k => isi(x, k)), k = 'ABCD'.indexOf((isi(x, 'KUNCI').match(/[A-D]/i) || ['?'])[0].toUpperCase());
      if (!isi(x, 'T') || k < 0 || !o[k] || o.filter(Boolean).length < 2) { buang++; break; }
      const ix = acak([0, 1, 2, 3].filter(i => o[i]));
      M.soal.push({ tipe: 'pg', q: isi(x, 'T'), opsi: ix.map(i => o[i]), kunci: ix.indexOf(k), bahas: isi(x, 'BAHAS') }); break;
    }
    case 'SOAL BS': {
      const k = isi(x, 'KUNCI'); if (!isi(x, 'T') || !/^(benar|salah)/i.test(k)) { buang++; break; }
      M.soal.push({ tipe: 'bs', q: isi(x, 'T'), opsi: ['Benar', 'Salah'], kunci: /^benar/i.test(k) ? 0 : 1, bahas: isi(x, 'BAHAS') }); break;
    }
    case 'SOAL URAIAN': isi(x, 'T') ? M.soal.push({ tipe: 'uraian', q: isi(x, 'T'), kunci: isi(x, 'KUNCI') }) : buang++; break;
  }
  const B = baitDari(M), kosong = B.reduce((n, s) => n + toks(s.t).filter((k, i) => AR.test(k) && !s.arti[i]).length, 0), c = M.catatan;
  if (ragu.length) c.push('Kurang jelas terbaca dari gambar: ' + ragu.join(' | '));
  if (kosong) c.push(`${kosong} kata pada bait belum ada artinya.`);
  if (B.some(s => !s.ter)) c.push(`${B.filter(s => !s.ter).length} bait belum ada terjemahnya.`);
  if (B.some(s => !s.bahan.length)) c.push(`${B.filter(s => !s.bahan.length).length} bait belum ada penjelasannya.`);
  if (buang) c.push(`${buang} soal dilewati karena tidak lengkap.`);
  if (bag.length && !bag.some(x => x.j === 'SELESAI')) c.push('Jawaban tampaknya terpotong. Tulis "lanjutkan" kepada AI, lalu tambahkan lanjutannya ke bab ini.');
  return M;
}
/* Teks buku yang diketik atau ditempel: paragraf dipisah baris kosong; paragraf yang seluruhnya Arab menjadi bait */
function pecahBuku(t) {
  return String(t || '').split(/\n\s*\n/).map(x => x.trim()).filter(Boolean).flatMap(x => /[A-Za-z]/.test(x) || !AR.test(x) ? [{ j: x.startsWith('# ') ? 'sub' : 'teks', t: x.replace(/^# /, '') }]
    : x.split('\n').filter(y => AR.test(y)).map(y => { const b = toks(y.replace(/\s*(\*{2,}|…|\.{3,}|۞)\s*/g, ' ~ ')).join(' '); return { j: 'bait', t: b, arti: toks(b).map(() => ''), ter: '', jelas: '', bahan: [] }; }));
}
/* Materi yang tersimpan dengan susunan lama tetap bisa dibuka */
function samakan(L) {
  if (Array.isArray(L.isi)) return L;
  const { seg, ring, matan, kaidah, istilah, kitab, ...x } = L, o = [];
  if (ring) o.push({ j: 'teks', t: ring });
  arr(seg).forEach(s => s.jenis === 'matan' ? o.push({ j: 'bait', t: s.t, arti: arr(s.arti), ter: s.ter || '', jelas: '', bahan: [] }) : s.ter && o.push({ j: s.jenis === 'judul' ? 'sub' : 'teks', t: s.ter }));
  if (matan && matan.bahas) o.push({ j: 'sub', t: 'Pembahasan matan' }, { j: 'teks', t: matan.bahas });
  arr(kaidah).forEach(k => o.push({ j: 'sub', t: k.nama || 'Kaidah' }, { j: 'teks', t: [k.bahas, ...arr(k.contoh).map(c => `- ${c.ar} (${c.ket})`)].filter(Boolean).join('\n') }));
  if (arr(istilah).length) o.push({ j: 'sub', t: 'Istilah' }, { j: 'teks', t: istilah.map(k => `- ${k.ar}: ${k.arti}`).join('\n') });
  return { ...x, isi: o };
}
