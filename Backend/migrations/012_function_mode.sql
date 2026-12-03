-- =====================================================================
-- 012: Test case mode "function" (penilaian dari nilai return, bukan print).
--   input           = ekspresi pemanggilan Python, mis. ganjil_genap(4)
--   expected_output = nilai return dalam bentuk kanonik, mis. 'genap'
-- Aman dijalankan ulang. Jalankan setelah 011, sebelum seed learning2-6 & competition1.
-- =====================================================================
ALTER TABLE test_cases DROP CONSTRAINT IF EXISTS test_cases_match_mode_check;
ALTER TABLE test_cases ADD CONSTRAINT test_cases_match_mode_check
    CHECK (match_mode IN ('exact', 'regex', 'function'));
