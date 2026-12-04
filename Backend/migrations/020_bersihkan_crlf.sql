-- 020: Bersihkan karakter CR (\r) di test case & teks soal. Aman dijalankan ulang.
--
-- Kenapa: file seed yang dibuka/disalin di Windows berakhiran baris CRLF, sehingga
-- output yang diharapkan tersimpan sebagai "Baris pertama\r\nBaris kedua". Program
-- peserta di server Linux mencetak "\n", jadi soal dengan output/input lebih dari
-- satu baris bisa dinilai salah padahal hasilnya sama (mis. Modul 1 Tantangan 2).
-- Backend sekarang juga membuang \r saat membaca test case; migrasi ini merapikan datanya.

UPDATE test_cases
SET input           = replace(input, chr(13), ''),
    expected_output = replace(expected_output, chr(13), '')
WHERE position(chr(13) IN input) > 0 OR position(chr(13) IN expected_output) > 0;

-- Teks soal ikut dirapikan supaya tampilan konsisten.
UPDATE exercises
SET description   = replace(description, chr(13), ''),
    input_format  = replace(input_format, chr(13), ''),
    output_format = replace(output_format, chr(13), ''),
    starter_code  = replace(starter_code, chr(13), ''),
    solution_code = replace(solution_code, chr(13), '')
WHERE position(chr(13) IN description) > 0 OR position(chr(13) IN input_format) > 0
   OR position(chr(13) IN output_format) > 0 OR position(chr(13) IN starter_code) > 0
   OR position(chr(13) IN solution_code) > 0;
