
-- Seed Kuis Modul 5: 5 soal pilihan ganda (2 poin/soal, lulus jika >= 3 benar)
-- Sumber: Quiz Modul 5 di MATERI PROMNET MODUL 5. Aman dijalankan ulang. Jalankan setelah stage5.sql.
-- Tambah soal baru ke bank soal dengan position 6, 7, dst. (tiap percobaan mengundi 5 soal).


INSERT INTO quiz_questions (stage_id, position, question, code_snippet, explanation, points, is_active)
SELECT s.id, v.pos, v.question, v.code_snippet, v.explanation, 2, true
FROM (VALUES
(1, $q$Apa fungsi dari method __init__ di dalam sebuah class?$q$, $q$$q$, $q$__init__ otomatis dipanggil saat object dibuat untuk mengisi attribute.$q$),
(2, $q$Apa fungsi self di dalam method sebuah class?$q$, $q$$q$, $q$self merujuk ke object yang sedang memanggil method.$q$),
(3, $q$Apa output yang dihasilkan?$q$, $q$class Hewan:
    def bersuara(self):
        return "..."

class Kucing(Hewan):
    def bersuara(self):
        return "Meong"

print(Kucing().bersuara())$q$, $q$Kucing meng-override bersuara(), sehingga yang dipanggil adalah versi milik Kucing.$q$),
(4, $q$Apa output dari kode di atas?$q$, $q$class Rekening:
    def __init__(self, saldo):
        self.__saldo = saldo

    def cek_saldo(self):
        return self.__saldo

r = Rekening(100000)
print(r.cek_saldo())$q$, $q$__saldo dibaca lewat method cek_saldo() dari dalam class, jadi tidak error.$q$),
(5, $q$Apa output dari kode di atas?$q$, $q$class Karyawan:
    def __init__(self, nama, gaji):
        self.nama = nama
        self.gaji = gaji

    def info(self):
        return f"{self.nama}: {self.gaji}"

class Manajer(Karyawan):
    def __init__(self, nama, gaji, tunjangan):
        super().__init__(nama, gaji)
        self.tunjangan = tunjangan

    def info(self):
        return f"{self.nama} (Manajer): {self.gaji + self.tunjangan}"

m = Manajer("Budi", 5000, 2000)
print(m.info())$q$, $q$Manajer meng-override info() dan menjumlahkan gaji + tunjangan = 7000.$q$)
) AS v(pos, question, code_snippet, explanation)
CROSS JOIN stages s
WHERE s.slug = 'modul-5'
ON CONFLICT (stage_id, position) DO UPDATE SET
    question = EXCLUDED.question, code_snippet = EXCLUDED.code_snippet,
    explanation = EXCLUDED.explanation, points = EXCLUDED.points, is_active = EXCLUDED.is_active;

-- Reset kunci dulu agar index "satu jawaban benar per soal" tidak bentrok saat kunci dipindah.
UPDATE quiz_options SET is_correct = false
WHERE question_id IN (SELECT q.id FROM quiz_questions q JOIN stages s ON s.id = q.stage_id
                      WHERE s.slug = 'modul-5');

INSERT INTO quiz_options (question_id, label, content, is_correct)
SELECT q.id, v.label, v.content, v.is_correct
FROM (VALUES
(1, 'A', $q$Menghapus object dari memori$q$, false),
(1, 'B', $q$Menginisialisasi attribute saat object pertama kali dibuat$q$, true),
(1, 'C', $q$Menampilkan isi object ke layar$q$, false),
(1, 'D', $q$Mengubah nama class$q$, false),
(2, 'A', $q$Merujuk ke class induk$q$, false),
(2, 'B', $q$Merujuk ke object itu sendiri$q$, true),
(2, 'C', $q$Menandai bahwa method bersifat statis$q$, false),
(2, 'D', $q$Menghapus object$q$, false),
(3, 'A', $q$...$q$, false),
(3, 'B', $q$Meong$q$, true),
(3, 'C', $q$Error$q$, false),
(3, 'D', $q$Hewan$q$, false),
(4, 'A', $q$Error, karena __saldo bersifat private$q$, false),
(4, 'B', $q$100000$q$, true),
(4, 'C', $q$None$q$, false),
(4, 'D', $q$0$q$, false),
(5, 'A', $q$Budi: 5000$q$, false),
(5, 'B', $q$Budi (Manajer): 5000$q$, false),
(5, 'C', $q$Budi (Manajer): 7000$q$, true),
(5, 'D', $q$Error, karena info() didefinisikan dua kali$q$, false)
) AS v(pos, label, content, is_correct)
JOIN stages s ON s.slug = 'modul-5'
JOIN quiz_questions q ON q.stage_id = s.id AND q.position = v.pos
ON CONFLICT (question_id, label) DO UPDATE SET content = EXCLUDED.content, is_correct = EXCLUDED.is_correct;
