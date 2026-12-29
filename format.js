// Perintah untuk AI pembaca kitab dan pembaca (parser) jawabannya. Aplikasi sendiri tidak menghubungi AI mana pun.
const AR = /[\u0621-\u064A\u0671-\u06D3]/;
const toks = t => String(t || '').split(/\s+/).filter(Boolean);
const bare = s => String(s ?? '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').toLowerCase();
const rapat = s => bare(s).replace(/[^\u0621-\u064A\u0671-\u06D3]/g, '');

const PERINTAH = `Saya pengajar ilmu tajwid. Terlampir foto atau PDF halaman kitab tajwid berbahasa Arab (bila lebih dari satu, gabungkan sesuai urutan). Bacalah, lalu susun materinya untuk peserta Indonesia.

ATURAN
- Salin teks Arab PERSIS seperti tercetak. Harakat ditulis hanya bila tercetak. Jangan melengkapi dari hafalan dan jangan meringkas. Abaikan nomor halaman dan kepala halaman.
- Satu bagian = satu bait, satu ayat, atau satu kalimat/paragraf pendek (paling banyak 40 kata). Dua syatr bait dipisah tanda ~
- KATA: arti SETIAP kata pada AR, berurutan, satu kata per pasangan, sesuai konteks (1-5 kata). Istilah tajwid tidak diterjemahkan harfiah.
- Bila teks memuat, mensyarah, atau berkaitan dengan bait matan tajwid (Tuhfatul Athfal, al-Jazariyyah, asy-Syathibiyyah, dll.), isi [MATAN]. Bila tidak, hilangkan bagian itu. Kutip bait yang tidak tercetak hanya bila Anda hafal dengan pasti. Jangan pernah mengarang bait.
- Contoh ayat harus pasti benar dan menyebut nama surah serta nomor ayat.
- Buat 7 soal PG, 3 soal BS, 2 soal URAIAN, semuanya dapat dijawab dari materi ini. Pembahasan tidak menyebut huruf pilihan.
- Jawab HANYA dengan format di bawah, di dalam satu blok kode, tanpa kalimat pembuka atau penutup. Bila jawaban terpotong, lanjutkan dari bagian yang belum selesai ketika saya menulis "lanjutkan".

FORMAT
[JUDUL] judul singkat materi
[KITAB] nama kitab dan pengarang bila tercetak
[RAGU] kata Arab yang kurang jelas terbaca, dipisah |
[INTI] inti pembahasan 3-5 kalimat
[BAIT]
AR: teks Arab
KATA: كلمة = arti | كلمة = arti
ARTI: terjemah utuh
[SYARAH]
AR: ...
KATA: ...
ARTI: ...
(gunakan [BAIT], [SYARAH], [AYAT], atau [BAB] untuk judul bab; ulangi sampai seluruh teks selesai)
[MATAN]
NAMA: nama matan
PENGARANG: nama pengarang
BAIT: bait Arab = terjemahnya
BAHAS: maksud bait, istilah penting, dan penerapannya
[KAIDAH]
NAMA: nama kaidah
BAHAS: penjelasan
CONTOH: lafaz Arab = nama surah dan nomor ayat | lafaz = keterangan
[ISTILAH]
istilah Arab = makna bahasa dan istilah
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

const KEPALA = /^\s*\[\s*(JUDUL|KITAB|RAGU|INTI|BAIT|SYARAH|AYAT|BAB|MATAN|KAIDAH|ISTILAH|SOAL PG|SOAL BS|SOAL URAIAN|SELESAI)\s*\]\s*:?\s*(.*)$/i;
const ISIAN = /^\s*(AR|KATA|ARTI|NAMA|PENGARANG|BAIT|BAHAS|CONTOH|T|A|B|C|D|KUNCI)\s*:\s*(.*)$/;
function bacaJawaban(teks) {
  const bag = []; let b = null, f = '_';
  for (let l of String(teks || '').split(/\r?\n/)) {
    l = l.replace(/^\s*```.*$/, '').replace(/^\s*>\s?/, '').replace(/\*\*/g, '').trimEnd();
    if (!l.trim()) { if (b && b.f[f] && ['BAHAS', '_'].includes(f)) b.f[f] += '\n'; continue; }
    const h = l.match(KEPALA);
    if (h) { b = { j: h[1].toUpperCase(), f: { _: h[2].trim() } }; f = '_'; bag.push(b); continue; }
    if (!b) continue;
    const m = b.j === 'ISTILAH' ? null : l.match(ISIAN);
    if (m) { f = m[1]; b.f[f] = (b.f[f] ? b.f[f] + '\n' : '') + m[2].trim(); }
    else b.f[f] = (b.f[f] ? b.f[f] + '\n' : '') + l.trim();
  }
  const M = { judul: '', kitab: '', ring: '', ragu: [], seg: [], matan: { ada: false, nama: '', pengarang: '', asal: 'halaman', bait: [], bahas: '' }, kaidah: [], istilah: [], soal: [] }, catatan = [];
  const isi = (x, k) => (x.f[k] || '').trim(); let buang = 0;
  for (const x of bag) switch (x.j) {
    case 'JUDUL': M.judul = M.judul || isi(x, '_'); break;
    case 'KITAB': M.kitab = M.kitab || isi(x, '_'); break;
    case 'INTI': M.ring = [M.ring, isi(x, '_')].filter(Boolean).join('\n'); break;
    case 'RAGU': M.ragu.push(...isi(x, '_').split(/[|\n،,]/).map(s => s.trim()).filter(s => AR.test(s))); break;
    case 'BAIT': case 'SYARAH': case 'AYAT': case 'BAB': {
      const t = toks(isi(x, 'AR')).join(' '); if (!AR.test(t)) break;
      M.seg.push({ t, jenis: { BAIT: 'matan', SYARAH: 'syarah', AYAT: 'ayat', BAB: 'judul' }[x.j], arti: pasangArti(t, pasang2(isi(x, 'KATA'))), ter: isi(x, 'ARTI') }); break;
    }
    case 'MATAN': Object.assign(M.matan, { ada: true, nama: M.matan.nama || isi(x, 'NAMA'), pengarang: M.matan.pengarang || isi(x, 'PENGARANG'), bahas: [M.matan.bahas, isi(x, 'BAHAS')].filter(Boolean).join('\n\n') });
      M.matan.bait.push(...pasang2(isi(x, 'BAIT')).filter(p => AR.test(p[0])).map(p => ({ ar: p[0], ter: p[1] }))); break;
    case 'KAIDAH': if (isi(x, 'NAMA') || isi(x, 'BAHAS')) M.kaidah.push({ nama: isi(x, 'NAMA'), bahas: isi(x, 'BAHAS'), contoh: pasang2(isi(x, 'CONTOH')).map(p => ({ ar: p[0], ket: p[1] })) }); break;
    case 'ISTILAH': M.istilah.push(...pasang2(isi(x, '_')).map(p => ({ ar: p[0], arti: p[1] }))); break;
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
  if (M.ragu.length) catatan.push('Kurang jelas terbaca dari gambar: ' + M.ragu.join(' ، '));
  const kosong = M.seg.reduce((n, s) => n + toks(s.t).filter((k, i) => AR.test(k) && !s.arti[i]).length, 0), tt = M.seg.filter(s => !s.ter).length;
  if (kosong) catatan.push(`${kosong} kata belum ada artinya.`);
  if (tt) catatan.push(`${tt} bagian belum ada terjemahnya.`);
  if (buang) catatan.push(`${buang} soal dilewati karena tidak lengkap.`);
  if (M.seg.length && !bag.some(x => x.j === 'SELESAI')) catatan.push('Jawaban tampaknya terpotong. Tulis "lanjutkan" kepada AI, lalu tambahkan lanjutannya ke materi ini.');
  periksaAsal(M);
  delete M.ragu; M.catatan = catatan; return M;
}
/* Bait yang tidak ada pada teks kitab ditandai supaya dicocokkan */
function periksaAsal(M) { const t = rapat(M.seg.map(s => s.t).join('')); M.matan.asal = M.matan.bait.every(b => t.includes(rapat(b.ar))) ? 'halaman' : 'luar'; }

function pecah(t) {
  const o = [];
  for (const b of String(t || '').split(/\n+/).map(x => x.trim()).filter(x => AR.test(x))) {
    let a = [], n = 0;
    for (const k of toks(b)) { a.push(k); if ((a.length >= 20 && /[.؟!؛:،]$/.test(k)) || a.length >= 45) { o.push(a.join(' ')); n++; a = []; } }
    if (a.length) a.length < 4 && n ? o[o.length - 1] += ' ' + a.join(' ') : o.push(a.join(' '));
  }
  return o;
}
if (typeof module !== 'undefined') module.exports = { bacaJawaban, pasangArti, pecah, PERINTAH, toks, AR };
