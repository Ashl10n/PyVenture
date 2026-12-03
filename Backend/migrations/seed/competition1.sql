
-- Seed Kompetisi 1: Python Starter Challenge: Code Your Logic
-- URL: pyventure.com/competition/python-starter-challenge
-- Sumber: KOMPETISI PROMNET PYVENTURE. Aman dijalankan ulang. Butuh migrasi 011.


-- Kompetisi. Waktu: 24 jam sejak seed pertama kali dijalankan
-- (menjalankan ulang TIDAK menggeser waktu; ubah starts_at/ends_at manual bila perlu).
INSERT INTO competitions (slug, title, subtitle, description, starts_at, ends_at, penalty_minutes,
                          created_as, access, python_version, rules, scoring_rules, prize_pool, reward_note)
VALUES ('python-starter-challenge', $q$Python Starter Challenge: Code Your Logic$q$, $q$Solve coding challenges and improve your Python programming skills!$q$, $q$Python Starter Challenge merupakan kompetisi pemrograman yang ditujukan bagi pemula untuk mengasah kemampuan dasar dalam menggunakan bahasa Python. Peserta ditantang untuk menyelesaikan berbagai permasalahan pemrograman melalui penerapan logika, variabel, operasi aritmatika, percabangan, dan perulangan.$q$,
        now(), now() + interval '24 hours', 0,
        $q$pyVenture$q$, 'public', '3.12',
        ARRAY[$q$Peserta wajib menggunakan Python 3.12.$q$, $q$Peserta harus mengerjakan soal sesuai instruksi yang diberikan.$q$, $q$Setiap soal dikerjakan dengan membuat fungsi sesuai nama yang diminta; jawaban dinilai dari nilai return fungsi (bukan print).$q$, $q$Peserta dapat menggunakan fitur Run Code untuk menguji program sebelum melakukan pengumpulan jawaban.$q$, $q$Setiap soal memiliki dua contoh pemanggilan fungsi dan nilai return-nya sebagai panduan pengerjaan.$q$, $q$Pengumpulan jawaban harus dilakukan sebelum waktu kompetisi berakhir.$q$]::text[], ARRAY[$q$Total skor maksimal: 5.000 pts (Soal 1 – 800, Soal 2 – 900, Soal 3 – 1.000, Soal 4 – 1.100, Soal 5 – 1.200).$q$, $q$Jawaban benar mendapat seluruh nilai sesuai bobot soal.$q$, $q$Jawaban salah mendapat 0 pts.$q$, $q$Peserta bebas menggunakan pendekatan apa pun selama hasilnya benar.$q$, $q$Setiap soal hanya dapat memperoleh nilai maksimal satu kali.$q$, $q$Skor akhir merupakan akumulasi nilai dari seluruh soal yang berhasil dijawab dengan benar.$q$, $q$Peserta dengan skor tertinggi menempati peringkat teratas pada leaderboard.$q$, $q$Apabila terdapat skor yang sama, peserta dengan waktu penyelesaian lebih cepat mendapat peringkat lebih tinggi.$q$]::text[], NULL, $q$Juara 1-3: +150 / +100 / +50 XP$q$)
ON CONFLICT (slug) DO UPDATE SET
    title = EXCLUDED.title, subtitle = EXCLUDED.subtitle, description = EXCLUDED.description,
    penalty_minutes = EXCLUDED.penalty_minutes, created_as = EXCLUDED.created_as, access = EXCLUDED.access,
    python_version = EXCLUDED.python_version, rules = EXCLUDED.rules, scoring_rules = EXCLUDED.scoring_rules,
    prize_pool = EXCLUDED.prize_pool, reward_note = EXCLUDED.reward_note;

-- Soal kompetisi = exercises dengan is_public = false (tidak muncul di Learning).
-- Mode fungsi: peserta menulis fungsi; dinilai dari nilai return (butuh migrasi 012).
INSERT INTO exercises (slug, title, description, difficulty, order_index,
                       input_format, output_format, solution_code, starter_code, xp, stage_id, is_public)
SELECT v.*, 0, NULL, false
FROM (VALUES
('psc-soal-1', $q$Jumlah Digit$q$, $q$Diberikan sebuah bilangan bulat positif N. Buatlah fungsi jumlah_digit(n) yang me-return jumlah seluruh digit dari bilangan tersebut.$q$, 'beginner', 1,
 $q$Parameter n: bilangan bulat positif.$q$, $q$Return jumlah seluruh digit n.$q$, $q$def jumlah_digit(n):
    return sum(int(c) for c in str(n))
$q$,
 $q$def jumlah_digit(n):
    # Tulis kode kamu di sini
    pass
$q$),
('psc-soal-2', $q$Bilangan Terbesar Kedua$q$, $q$Diberikan list berisi N bilangan bulat yang berbeda. Buatlah fungsi terbesar_kedua(angka) yang me-return bilangan terbesar kedua dari list tersebut.$q$, 'beginner', 2,
 $q$Parameter angka: list N bilangan bulat berbeda (N ≥ 2).$q$, $q$Return bilangan terbesar kedua.$q$, $q$def terbesar_kedua(angka):
    return sorted(angka)[-2]
$q$,
 $q$def terbesar_kedua(angka):
    # Tulis kode kamu di sini
    pass
$q$),
('psc-soal-3', $q$Palindrome$q$, $q$Diberikan sebuah kata. Buatlah fungsi palindrome(kata) yang me-return "YES" jika kata tersebut palindrome (tetap sama jika dibaca dari depan maupun belakang), atau "NO" jika bukan.$q$, 'intermediate', 3,
 $q$Parameter kata: string huruf kecil.$q$, $q$Return "YES" atau "NO".$q$, $q$def palindrome(kata):
    return "YES" if kata == kata[::-1] else "NO"
$q$,
 $q$def palindrome(kata):
    # Tulis kode kamu di sini
    pass
$q$),
('psc-soal-4', $q$Hitung Kemunculan$q$, $q$Diberikan list berisi N bilangan bulat dan sebuah bilangan X. Buatlah fungsi hitung_kemunculan(angka, x) yang me-return berapa kali bilangan X muncul dalam list tersebut.$q$, 'intermediate', 4,
 $q$Parameter angka: list bilangan bulat.
Parameter x: bilangan bulat yang dicari.$q$, $q$Return jumlah kemunculan x.$q$, $q$def hitung_kemunculan(angka, x):
    return angka.count(x)
$q$,
 $q$def hitung_kemunculan(angka, x):
    # Tulis kode kamu di sini
    pass
$q$),
('psc-soal-5', $q$Geser ke Kanan$q$, $q$Diberikan list berisi N bilangan bulat dan sebuah bilangan K. Buatlah fungsi geser_kanan(angka, k) yang me-return list baru hasil menggeser seluruh elemen sebanyak K posisi ke kanan. Elemen yang melewati posisi terakhir kembali ke posisi awal.$q$, 'advanced', 5,
 $q$Parameter angka: list N bilangan bulat (N ≥ 1).
Parameter k: bilangan bulat 0 ≤ K ≤ 1.000 (boleh lebih besar dari N).$q$, $q$Return list setelah digeser ke kanan sebanyak K posisi.$q$, $q$def geser_kanan(angka, k):
    n = len(angka)
    k %= n
    return angka[n - k:] + angka[:n - k]
$q$,
 $q$def geser_kanan(angka, k):
    # Tulis kode kamu di sini
    pass
$q$)
) AS v(slug, title, description, difficulty, order_index, input_format, output_format, solution_code, starter_code)
ON CONFLICT (slug) DO UPDATE SET
    title = EXCLUDED.title, description = EXCLUDED.description, difficulty = EXCLUDED.difficulty,
    order_index = EXCLUDED.order_index, input_format = EXCLUDED.input_format,
    output_format = EXCLUDED.output_format, solution_code = EXCLUDED.solution_code,
    starter_code = EXCLUDED.starter_code,
    xp = EXCLUDED.xp, stage_id = EXCLUDED.stage_id, is_public = EXCLUDED.is_public;

-- Sample 1 & 2 ditampilkan (is_hidden = false), sisanya test case tersembunyi.
DELETE FROM test_cases WHERE exercise_id IN (SELECT id FROM exercises WHERE slug LIKE 'psc-soal-%');

INSERT INTO test_cases (exercise_id, position, input, expected_output, is_hidden, description, match_mode)
SELECT e.id, v.pos, v.input, v.expected, v.hidden, v.descr, v.mode
FROM (VALUES
('psc-soal-1', 1, $q$jumlah_digit(123)$q$, $q$6$q$, false, $q$Sample 1$q$, 'function'),
('psc-soal-1', 2, $q$jumlah_digit(4567)$q$, $q$22$q$, false, $q$Sample 2$q$, 'function'),
('psc-soal-1', 3, $q$jumlah_digit(1)$q$, $q$1$q$, true, $q$Hidden 1$q$, 'function'),
('psc-soal-1', 4, $q$jumlah_digit(1000000)$q$, $q$1$q$, true, $q$Hidden 2$q$, 'function'),
('psc-soal-1', 5, $q$jumlah_digit(999999)$q$, $q$54$q$, true, $q$Hidden 3$q$, 'function'),
('psc-soal-1', 6, $q$jumlah_digit(908070)$q$, $q$24$q$, true, $q$Hidden 4$q$, 'function'),
('psc-soal-2', 1, $q$terbesar_kedua([10, 5, 8, 20, 15])$q$, $q$15$q$, false, $q$Sample 1$q$, 'function'),
('psc-soal-2', 2, $q$terbesar_kedua([3, 12, 7, 9])$q$, $q$9$q$, false, $q$Sample 2$q$, 'function'),
('psc-soal-2', 3, $q$terbesar_kedua([-5, -1])$q$, $q$-5$q$, true, $q$Hidden 1$q$, 'function'),
('psc-soal-2', 4, $q$terbesar_kedua([-1000, 1000, 0, 999, -999, 5])$q$, $q$999$q$, true, $q$Hidden 2$q$, 'function'),
('psc-soal-2', 5, $q$terbesar_kedua([7, -3, 2])$q$, $q$2$q$, true, $q$Hidden 3$q$, 'function'),
('psc-soal-3', 1, $q$palindrome("katak")$q$, $q$'YES'$q$, false, $q$Sample 1$q$, 'function'),
('psc-soal-3', 2, $q$palindrome("python")$q$, $q$'NO'$q$, false, $q$Sample 2$q$, 'function'),
('psc-soal-3', 3, $q$palindrome("a")$q$, $q$'YES'$q$, true, $q$Hidden 1$q$, 'function'),
('psc-soal-3', 4, $q$palindrome("abba")$q$, $q$'YES'$q$, true, $q$Hidden 2$q$, 'function'),
('psc-soal-3', 5, $q$palindrome("ab")$q$, $q$'NO'$q$, true, $q$Hidden 3$q$, 'function'),
('psc-soal-3', 6, $q$palindrome("kasurrusak")$q$, $q$'YES'$q$, true, $q$Hidden 4$q$, 'function'),
('psc-soal-3', 7, $q$palindrome("level")$q$, $q$'YES'$q$, true, $q$Hidden 5$q$, 'function'),
('psc-soal-3', 8, $q$palindrome("pyventure")$q$, $q$'NO'$q$, true, $q$Hidden 6$q$, 'function'),
('psc-soal-4', 1, $q$hitung_kemunculan([2, 4, 2, 5, 2, 7], 2)$q$, $q$3$q$, false, $q$Sample 1$q$, 'function'),
('psc-soal-4', 2, $q$hitung_kemunculan([1, 3, 5, 7, 9], 4)$q$, $q$0$q$, false, $q$Sample 2$q$, 'function'),
('psc-soal-4', 3, $q$hitung_kemunculan([-1000], -1000)$q$, $q$1$q$, true, $q$Hidden 1$q$, 'function'),
('psc-soal-4', 4, $q$hitung_kemunculan([0, 0, 0, 0, 0], 0)$q$, $q$5$q$, true, $q$Hidden 2$q$, 'function'),
('psc-soal-4', 5, $q$hitung_kemunculan([10, -10, 10, -10], -10)$q$, $q$2$q$, true, $q$Hidden 3$q$, 'function'),
('psc-soal-5', 1, $q$geser_kanan([1, 2, 3, 4, 5], 2)$q$, $q$[4, 5, 1, 2, 3]$q$, false, $q$Sample 1$q$, 'function'),
('psc-soal-5', 2, $q$geser_kanan([10, 20, 30, 40], 1)$q$, $q$[40, 10, 20, 30]$q$, false, $q$Sample 2$q$, 'function'),
('psc-soal-5', 3, $q$geser_kanan([7, 8, 9], 0)$q$, $q$[7, 8, 9]$q$, true, $q$Hidden 1$q$, 'function'),
('psc-soal-5', 4, $q$geser_kanan([7, 8, 9], 3)$q$, $q$[7, 8, 9]$q$, true, $q$Hidden 2$q$, 'function'),
('psc-soal-5', 5, $q$geser_kanan([-5], 1000)$q$, $q$[-5]$q$, true, $q$Hidden 3$q$, 'function'),
('psc-soal-5', 6, $q$geser_kanan([1, 2, 3, 4, 5], 1000)$q$, $q$[1, 2, 3, 4, 5]$q$, true, $q$Hidden 4$q$, 'function'),
('psc-soal-5', 7, $q$geser_kanan([-1, -2, -3, -4], 7)$q$, $q$[-2, -3, -4, -1]$q$, true, $q$Hidden 5$q$, 'function')
) AS v(slug, pos, input, expected, hidden, descr, mode)
JOIN exercises e ON e.slug = v.slug;

-- Bobot soal: 800 / 900 / 1.000 / 1.100 / 1.200 = 5.000 pts
INSERT INTO competition_problems (competition_id, exercise_id, label, points, position, constraints)
SELECT c.id, e.id, v.label, v.points, v.pos, v.constraints
FROM (VALUES
('psc-soal-1', '1', 800, 1, ARRAY[$q$1 ≤ N ≤ 1.000.000$q$]::text[]),
('psc-soal-2', '2', 900, 2, ARRAY[$q$2 ≤ N ≤ 100$q$, $q$-1.000 ≤ A[i] ≤ 1.000$q$, $q$Seluruh bilangan berbeda$q$]::text[]),
('psc-soal-3', '3', 1000, 3, ARRAY[$q$1 ≤ Panjang kata ≤ 100$q$, $q$Kata terdiri dari huruf kecil.$q$]::text[]),
('psc-soal-4', '4', 1100, 4, ARRAY[$q$1 ≤ N ≤ 100$q$, $q$-1.000 ≤ A[i], X ≤ 1.000$q$]::text[]),
('psc-soal-5', '5', 1200, 5, ARRAY[$q$1 ≤ N ≤ 100$q$, $q$0 ≤ K ≤ 1.000$q$, $q$-1.000 ≤ A[i] ≤ 1.000$q$]::text[])
) AS v(slug, label, points, pos, constraints)
JOIN exercises e ON e.slug = v.slug
JOIN competitions c ON c.slug = 'python-starter-challenge'
ON CONFLICT (competition_id, label) DO UPDATE SET
    exercise_id = EXCLUDED.exercise_id, points = EXCLUDED.points,
    position = EXCLUDED.position, constraints = EXCLUDED.constraints;

-- Hadiah XP juara (diberikan otomatis saat kompetisi selesai, lihat competition/leaderboard.go).
-- Kecil dibanding total XP kurikulum (900) supaya leaderboard global tetap adil.
DELETE FROM competition_prizes
WHERE competition_id = (SELECT id FROM competitions WHERE slug = 'python-starter-challenge');
INSERT INTO competition_prizes (competition_id, rank_from, rank_to, reward, xp)
SELECT c.id, v.rank, v.rank, v.reward, v.xp
FROM (VALUES
(1, $q$Juara 1$q$, 150),
(2, $q$Juara 2$q$, 100),
(3, $q$Juara 3$q$, 50)
) AS v(rank, reward, xp)
JOIN competitions c ON c.slug = 'python-starter-challenge';
