/* Pilihan tampilan profil (harus sama dengan daftar di backend: internal/profile/model.go). */

export const initials = (name = "") =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

export const BANNERS = [
  { key: "summit", label: "Puncak" },
  { key: "aurora", label: "Aurora" },
  { key: "ember", label: "Bara" },
  { key: "forest", label: "Hutan" },
  { key: "ocean", label: "Samudra" },
  { key: "midnight", label: "Malam" },
];

export const ACCENTS = [
  { key: "peach", label: "Peach" },
  { key: "ice", label: "Es" },
  { key: "mint", label: "Mint" },
  { key: "violet", label: "Ungu" },
  { key: "gold", label: "Emas" },
];
