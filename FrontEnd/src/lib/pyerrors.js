// src/lib/pyerrors.js — membaca traceback Python dari server, menentukan bagian kode
// yang salah (untuk digarisbawahi merah di editor), dan menjelaskannya dalam bahasa Indonesia.
//
// Contoh stderr dari sandbox (frame milik sandbox sudah dibuang di server):
//     File "main.py", line 3
//       print("a"
//            ^
//   SyntaxError: '(' was never closed

const FRAME = /File "main\.py", line (\d+)/;
const MARKER = /^\s*[~^]+[\s~^]*$/;
const LAST_LINE = /^([A-Za-z_][\w.]*)(?::\s?(.*))?$/;

/**
 * parsePyError(stderr, code) -> null | {
 *   type, message,            // "SyntaxError", "'(' was never closed"
 *   line,                     // nomor baris (1-based) di kode user, null bila tidak diketahui
 *   start, end,               // kolom yang digarisbawahi pada baris itu [start, end)
 *   lineText,                 // isi baris saat error (untuk tahu apakah sudah diubah)
 * }
 */
export function parsePyError(stderr, code = "") {
  if (!stderr || !stderr.trim()) return null;
  const lines = stderr.replace(/\r/g, "").trimEnd().split("\n");

  const last = lines[lines.length - 1].trim();
  const m = LAST_LINE.exec(last);
  if (!m) return null;
  const type = m[1].split(".").pop();
  const message = (m[2] ?? "").trim();

  // Frame terakhir di kode user = tempat error terjadi.
  let frameAt = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (FRAME.test(lines[i])) {
      frameAt = i;
      break;
    }
  }
  const err = { type, message, line: null, start: 0, end: 0, lineText: "" };
  if (frameAt < 0) return err;

  const codeLines = code.split("\n");
  const lineNo = Math.min(Number(FRAME.exec(lines[frameAt])[1]), codeLines.length);
  if (lineNo < 1) return err;
  const text = codeLines[lineNo - 1];
  const indent = text.length - text.trimStart().length;
  const contentEnd = text.trimEnd().length;
  Object.assign(err, { line: lineNo, lineText: text, start: indent, end: Math.max(contentEnd, indent + 1) });
  // Indentasi berlebih: yang salah justru spasi di awal baris.
  if (/unexpected indent/.test(message) && indent > 0) return Object.assign(err, { start: 0, end: indent });

  // Baris kode yang dicetak traceback (tanpa indentasi aslinya), lalu baris penanda ^/~.
  const shown = lines[frameAt + 1];
  const marker = lines[frameAt + 2];
  if (shown == null || marker == null || !MARKER.test(marker) || FRAME.test(shown)) return err;
  const pad = shown.length - shown.trimStart().length;
  const first = marker.search(/[~^]/);
  const lastMark = Math.max(marker.lastIndexOf("^"), marker.lastIndexOf("~"));
  let start = indent + (first - pad);
  let end = indent + (lastMark - pad) + 1;
  if (start >= contentEnd) {
    // Penanda di ujung baris (mis. "expected ':'"): garisbawahi kata terakhir.
    const lastWord = /\S+\s*$/.exec(text.slice(0, contentEnd));
    start = lastWord ? lastWord.index : indent;
    end = contentEnd;
  }
  start = Math.max(indent, Math.min(start, contentEnd));
  end = Math.max(start + 1, Math.min(end, Math.max(contentEnd, start + 1)));
  return Object.assign(err, { start, end });
}

/** Baris error yang masih cocok dengan kode sekarang (belum diubah user), atau 0. */
export function errorLineOf(error, code) {
  if (!error?.line) return 0;
  return code.split("\n")[error.line - 1] === error.lineText ? error.line : 0;
}

/* ---------- Penjelasan ---------- */
const TITLES = {
  SyntaxError: "Kesalahan penulisan kode",
  IndentationError: "Kesalahan indentasi (spasi di awal baris)",
  TabError: "Tab dan spasi tercampur",
  NameError: "Nama belum dikenal",
  UnboundLocalError: "Variabel lokal dipakai sebelum diisi",
  TypeError: "Tipe data tidak cocok",
  ValueError: "Nilai tidak valid",
  ZeroDivisionError: "Pembagian dengan nol",
  IndexError: "Indeks di luar jangkauan",
  KeyError: "Key tidak ditemukan",
  AttributeError: "Atribut / method tidak ada",
  EOFError: "Input sudah habis",
  RecursionError: "Rekursi tidak berhenti",
  ModuleNotFoundError: "Modul tidak tersedia",
  ImportError: "Gagal meng-import",
  PermissionError: "Diblokir sandbox",
  MemoryError: "Memori habis",
  OverflowError: "Angka terlalu besar",
  AssertionError: "assert gagal",
};

const BUILTIN_TYPES = new Set(["str", "int", "float", "bool", "list", "dict", "tuple", "set", "NoneType"]);

// [pola terhadap "Tipe: pesan", penjelasan, cara memperbaiki]. Urutan = prioritas.
const RULES = [
  // --- SyntaxError ---
  [/was never closed/, "Ada tanda kurung ( [ { yang dibuka tapi tidak pernah ditutup.", "Tambahkan penutup yang sesuai: ) ] atau } di akhir bagian yang digarisbawahi."],
  [/unmatched '(.)'/, (x) => `Ada penutup ${x[1]} yang tidak punya pasangan pembukanya.`, "Hapus penutup yang berlebih, atau tambahkan tanda buka yang hilang."],
  [/closing parenthesis '(.)' does not match opening parenthesis '(.)'/, (x) => `Kurung penutup ${x[1]} tidak cocok dengan kurung pembuka ${x[2]}.`, "Pasangkan dengan benar: ( dengan ), [ dengan ], { dengan }."],
  [/unterminated triple-quoted string/, 'Teks dengan tiga tanda kutip (""" atau \'\'\') belum ditutup.', 'Tutup dengan tiga tanda kutip yang sama.'],
  [/unterminated string literal|EOL while scanning/, "Teks (string) dibuka dengan tanda kutip tapi tidak ditutup di baris yang sama.", 'Tutup teks dengan tanda kutip yang sama dengan pembukanya: "..." atau \'...\'.'],
  [/unterminated f-string|f-string/, "Penulisan f-string tidak lengkap.", 'Pastikan kutipnya ditutup dan setiap { punya pasangan }, mis. f"Halo {nama}".'],
  [/expected ':'/, "Baris if / elif / else / for / while / def / class harus diakhiri titik dua (:).", "Tambahkan : di akhir baris yang digarisbawahi."],
  [/Perhaps you forgot a comma/, "Sepertinya ada koma yang terlupa di antara beberapa nilai.", 'Pisahkan setiap nilai dengan koma, mis. print("Nilai:", x).'],
  [/Maybe you meant '==' or ':=' instead of '='/, "Di dalam kondisi, = berarti mengisi nilai, bukan membandingkan.", "Gunakan == untuk membandingkan, mis. if x == 5:"],
  [/Missing parentheses in call to '(\w+)'/, (x) => `Di Python 3, ${x[1]} adalah fungsi, jadi harus memakai tanda kurung.`, (x) => `Tulis ${x[1]}(...), mis. print("Halo").`],
  [/invalid character '(.)'/, (x) => `Ada karakter ${x[1]} yang tidak dikenali Python. Biasanya muncul dari copy-paste (kutip miring “ ”, tanda minus panjang –, dll.).`, "Hapus karakter itu dan ketik ulang memakai keyboard biasa."],
  [/invalid non-printable character/, "Ada karakter tak terlihat (mis. spasi khusus dari copy-paste).", "Hapus lalu ketik ulang bagian yang digarisbawahi."],
  [/invalid decimal literal/, "Angka langsung diikuti huruf, atau nama variabel diawali angka.", "Untuk perkalian pakai * (2*x, bukan 2x). Nama variabel tidak boleh diawali angka."],
  [/leading zeros in decimal integer literals/, "Bilangan bulat tidak boleh diawali angka 0 (mis. 007).", "Hapus angka 0 di depannya, atau jadikan teks bila memang kode seperti \"007\"."],
  [/cannot assign to (.+?)(?: here|$)/, (x) => `Sisi kiri tanda = berupa ${x[1]}, padahal harus nama variabel.`, "Letakkan nama variabel di kiri =, mis. total = a + b (bukan a + b = total)."],
  [/'return' outside function/, "return hanya boleh dipakai di dalam fungsi (def).", "Pindahkan ke dalam fungsi, atau ganti dengan print() bila ingin menampilkan hasil."],
  [/'break' outside loop|'continue' not properly in loop/, "break / continue hanya boleh di dalam perulangan for atau while.", "Pastikan baris ini menjorok di dalam blok perulangan."],
  [/expected '\('/, "Setelah nama fungsi/kelas harus ada tanda kurung.", "Tulis def nama_fungsi(): dengan tanda kurung."],
  [/expected 'in'/, "Perulangan for harus memakai kata in.", "Tulis for i in range(5):"],
  [/expected an indented block/, "Setelah baris yang diakhiri titik dua (:), isi bloknya harus menjorok ke dalam.", "Tambahkan 4 spasi (atau tekan Tab) di awal baris yang digarisbawahi."],
  [/unexpected indent/, "Baris ini menjorok ke dalam, padahal tidak berada di dalam blok mana pun.", "Hapus spasi berlebih di awal baris agar sejajar dengan baris sebelumnya."],
  [/unindent does not match any outer indentation level/, "Jarak menjorok baris ini tidak sama dengan blok mana pun di atasnya.", "Samakan jumlah spasinya dengan blok tujuannya (kelipatan 4 spasi)."],
  [/inconsistent use of tabs and spaces/, "Indentasi mencampur karakter Tab dan spasi.", "Pakai satu jenis saja, sebaiknya 4 spasi per tingkat."],
  [/^SyntaxError: invalid syntax/, "Python tidak bisa memahami penulisan di bagian yang digarisbawahi.", "Periksa ejaan kata kunci, tanda kurung, tanda kutip, titik dua, dan operator di baris ini atau baris sebelumnya."],

  // --- NameError ---
  [/fungsi '(\w+)' belum dibuat/, (x) => `Soal memanggil fungsi ${x[1]}, tetapi fungsi itu tidak ada di kodemu.`, (x) => `Buat fungsinya dengan nama persis: def ${x[1]}(...):`],
  [/cannot access local variable '(\w+)'|local variable '(\w+)' referenced before assignment/, (x) => `Variabel ${x[1] ?? x[2]} dipakai di dalam fungsi sebelum diberi nilai di fungsi itu.`, "Berikan nilai dulu di dalam fungsi, kirim lewat parameter, atau pakai global bila memang variabel luar."],
  [/name '(\w+)' is not defined/, (x) => `Nama ${x[1]} belum dikenal: variabel/fungsi itu belum dibuat sebelum baris ini, atau ada salah ketik (huruf besar/kecil berpengaruh).`, (x) => `Pastikan ${x[1]} sudah diberi nilai lebih dulu. Jika maksudnya teks, apit dengan tanda kutip: "${x[1]}".`],

  // --- TypeError ---
  [/can only concatenate str \(not "(\w+)"\) to str/, (x) => `Teks (str) tidak bisa digabung langsung dengan ${x[1]} memakai +.`, 'Ubah dulu menjadi teks dengan str(...), pisahkan dengan koma di print(), atau pakai f-string: f"Umur {umur}".'],
  [/unsupported operand type\(s\) for (.+?): '(\w+)' and '(\w+)'/, (x) => `Operator ${x[1]} tidak bisa dipakai antara ${x[2]} dan ${x[3]}.`, "Samakan tipenya. Angka dari input() masih berupa teks, jadi ubah dengan int(...) atau float(...)."],
  [/'(\w+)' object is not callable/, (x) => `Nilai bertipe ${x[1]} dipanggil seperti fungsi (ada tanda kurung setelahnya).`, "Mungkin nama variabel menimpa nama fungsi (mis. sum = 5 lalu sum(...)), atau ada tanda kurung berlebih."],
  [/'(\w+)' object is not subscriptable/, (x) => `Tipe ${x[1]} tidak bisa diakses dengan [indeks].`, "Indeks [ ] hanya untuk list, tuple, string, dan dictionary."],
  [/'(\w+)' object is not iterable/, (x) => `Tipe ${x[1]} tidak bisa diulang dengan for.`, "Untuk mengulang n kali, gunakan for i in range(n):"],
  [/'(\w+)' object cannot be interpreted as an integer/, (x) => `Diperlukan bilangan bulat, tapi yang diberikan bertipe ${x[1]}.`, "Ubah dulu dengan int(...), mis. range(int(n))."],
  [/(\w+)\(\) takes (\d+) positional arguments? but (\d+) (?:were|was) given/, (x) => `Fungsi ${x[1]}() menerima ${x[2]} argumen, tetapi dipanggil dengan ${x[3]}.`, "Samakan jumlah argumen saat memanggil. Untuk method di class, jangan lupa parameter self."],
  [/missing (\d+) required positional arguments?: (.+)/, (x) => `Fungsi dipanggil tanpa argumen ${x[2]}.`, "Lengkapi argumen saat memanggil fungsi, atau beri nilai default di definisinya."],
  [/string indices must be integers/, "Indeks string/list harus bilangan bulat.", "Gunakan angka atau variabel int sebagai indeks, mis. teks[0]."],
  [/'NoneType' object/, "Nilainya None: biasanya fungsi yang dipakai tidak me-return apa pun.", "Pastikan fungsinya memakai return, bukan hanya print()."],

  // --- ValueError ---
  [/invalid literal for int\(\) with base 10: (.*)/, (x) => `Teks ${x[1]} tidak bisa diubah menjadi bilangan bulat dengan int().`, "Pastikan inputnya angka bulat (untuk desimal pakai float()), dan urutan input() sesuai format input soal."],
  [/could not convert string to float: (.*)/, (x) => `Teks ${x[1]} tidak bisa diubah menjadi angka desimal dengan float().`, "Pastikan inputnya angka. Gunakan titik untuk desimal (3.5, bukan 3,5)."],
  [/not enough values to unpack|too many values to unpack/, "Jumlah variabel di kiri = tidak sama dengan jumlah nilai di kanan.", "Samakan jumlahnya, mis. a, b = 1, 2."],
  [/math domain error/, "Fungsi matematika menerima nilai di luar daerah asalnya (mis. akar bilangan negatif).", "Cek nilainya sebelum memanggil fungsi math."],

  // --- lainnya ---
  [/^ZeroDivisionError/, "Program membagi sebuah angka dengan nol.", "Periksa pembaginya. Tambahkan if pembagi != 0: sebelum membagi."],
  [/^IndexError/, "Indeks melebihi jumlah elemen. Indeks dimulai dari 0, jadi elemen terakhir ada di posisi len(x) - 1.", "Periksa batas indeks atau range() pada perulanganmu."],
  [/^KeyError: (.*)/, (x) => `Key ${x[1]} tidak ada di dictionary.`, "Cek dulu dengan if key in data:, atau pakai data.get(key)."],
  [/module '(\w+)' has no attribute '(\w+)'/, (x) => `Modul ${x[1]} tidak punya ${x[2]}.`, "Cek ejaan nama fungsi di modul itu."],
  [
    /'(\w+)' object has no attribute '(\w+)'/,
    (x) => `Nilai bertipe ${x[1]} tidak punya atribut/method ${x[2]}.`,
    (x) =>
      BUILTIN_TYPES.has(x[1])
        ? `Cek ejaannya dan method yang memang dimiliki ${x[1]} (mis. list memakai .append(), bukan .push()).`
        : `Cek ejaannya. Untuk objek class, pastikan self.${x[2]} sudah dibuat di __init__ atau method-nya sudah didefinisikan.`,
  ],
  [/^EOFError/, "Program memanggil input() lebih banyak dari baris input yang tersedia.", "Sesuaikan jumlah input() dengan format input soal."],
  [/^RecursionError/, "Fungsi memanggil dirinya sendiri terus-menerus tanpa berhenti.", "Tambahkan kondisi berhenti (base case) pada fungsi rekursif."],
  [/No module named '([\w.]+)'/, (x) => `Modul ${x[1]} tidak tersedia di server.`, "Gunakan pustaka standar Python saja (math, random, datetime, ...)."],
  [/diblokir sandbox/, "Operasi ini diblokir demi keamanan (membaca file sistem, jaringan, atau menjalankan program lain).", "Soal tidak membutuhkan operasi ini. Cukup gunakan input() dan print()."],
  [/^MemoryError/, "Program memakai memori terlalu banyak.", "Periksa perulangan yang terus menambah isi list/string."],
  [/^AssertionError/, "Pernyataan assert bernilai False.", "Periksa kondisi di assert tersebut."],
];

const fill = (v, m) => (typeof v === "function" ? v(m) : v);

/** explainPyError({type, message}) -> { title, explain, fix, suggestion } */
export function explainPyError({ type, message }) {
  const full = message ? `${type}: ${message}` : type;
  const title = TITLES[type] ?? type;
  const suggestion = /Did you mean:? '?([^'?]+)'?\??/.exec(message ?? "")?.[1];
  for (const [re, explain, fix] of RULES) {
    const m = re.exec(full);
    if (m) return { title, explain: fill(explain, m), fix: fill(fix, m), suggestion };
  }
  return {
    title,
    explain: "Terjadi error saat program dijalankan.",
    fix: "Baca pesan aslinya di bawah dan periksa bagian kode yang digarisbawahi.",
    suggestion,
  };
}
