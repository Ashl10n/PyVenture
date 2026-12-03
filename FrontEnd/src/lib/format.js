/* Format tampilan kecil yang dipakai beberapa halaman. */

export const formatRupiah = (n) => (n == null ? "—" : "Rp " + n.toLocaleString("id-ID"));

/* Pratinjau URL kompetisi (server tetap membuat slug final yang unik). */
export const slugify = (s) =>
  String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
