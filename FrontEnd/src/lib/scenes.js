// src/lib/scenes.js — adegan "Jalur Ekspedisi" yang menyesuaikan soal.
//   - Wilayah (latar, warna, bahaya) ditentukan modul soal (slug stage "modul-N").
//   - Landmark tujuan ditentukan kata kunci di judul soal ("Gerbang", "Peti", "Kuil", ...).
//   - Cuaca ditentukan tingkat kesulitan (Easy cerah, Medium berangin, Hard badai).

/* Wilayah per modul. hazard dipakai di narasi saat gagal. */
const REGIONS = {
  desa: {
    name: "Desa Gerbang Python",
    weather: "daun",
    hazard: {
      timeout: "Kabut tebal",
      runtime: "Jembatan kayu patah",
      wrong: "Salah belok",
    },
  },
  kuil: {
    name: "Gurun Kuil Kontrol",
    weather: "pasir",
    hazard: {
      timeout: "Badai pasir",
      runtime: "Jebakan kuil aktif",
      wrong: "Lorong buntu",
    },
  },
  gua: {
    name: "Gua Kristal Data",
    weather: "debu",
    hazard: {
      timeout: "Obor padam",
      runtime: "Langit-langit gua runtuh",
      wrong: "Kristal palsu",
    },
  },
  menara: {
    name: "Menara Awan Fungsi",
    weather: "awan",
    hazard: {
      timeout: "Angin puyuh",
      runtime: "Tangga sihir retak",
      wrong: "Mantra meleset",
    },
  },
  kastel: {
    name: "Kerajaan Kastel Objek",
    weather: "kelopak",
    hazard: {
      timeout: "Gerbang besi tertutup",
      runtime: "Penjaga kastel menghadang",
      wrong: "Kunci tidak cocok",
    },
  },
  gunung: {
    name: "Jalur Ekspedisi",
    weather: "salju",
    hazard: {
      timeout: "Badai salju",
      runtime: "Peralatan rusak",
      wrong: "Jalur buntu",
    },
  },
};

const REGION_BY_MODULE = { 1: "desa", 2: "kuil", 3: "gua", 4: "menara", 5: "kastel", 6: "gunung" };

/* Landmark dari kata kunci judul; urutan = prioritas (frasa spesifik dulu). */
const LANDMARKS = [
  ["jam pasir", "hourglass"],
  ["peti", "chest"],
  ["harta", "chest"],
  ["gulungan", "scroll"],
  ["kristal", "crystal"],
  ["perpustakaan", "books"],
  ["gudang", "shed"],
  ["kastel", "castle"],
  ["kuil", "temple"],
  ["menara", "tower"],
  ["lorong", "tunnel"],
  ["gerbang", "gate"],
  ["aula", "hall"],
  ["meja", "desk"],
  ["ruang", "door"],
  ["batu", "stone"],
  ["kalkulator", "desk"],
];

/* Landmark cadangan per wilayah bila judul tidak menyebut tempat. */
const DEFAULT_LANDMARK = {
  desa: "gate",
  kuil: "temple",
  gua: "crystal",
  menara: "tower",
  kastel: "castle",
  gunung: "flag",
};

const WEATHER_BY_DIFFICULTY = { beginner: "cerah", intermediate: "angin", advanced: "badai" };

const moduleOf = (...slugs) => {
  for (const s of slugs) {
    const m = /modul-(\d+)/.exec(s ?? "");
    if (m) return Number(m[1]);
  }
  return 0;
};

/* "Mengiris Gulungan Kuno (Slicing)" -> "Mengiris Gulungan Kuno"
   (dipotong dari kurung pertama, jadi "Perpustakaan Ajaib (Dictionary get())" juga bersih) */
const placeOf = (title) => (title ?? "").replace(/\s*\(.*$/, "").trim() || "puncak";

/**
 * sceneFor({ title, stageSlug, slug, difficulty }) -> {
 *   region: "desa"|..., regionName, landmark, place, weather: "cerah"|"angin"|"badai",
 *   particle, hazard: { timeout, runtime, wrong }
 * }
 */
export function sceneFor({ title, stageSlug, slug, difficulty } = {}) {
  const region = REGION_BY_MODULE[moduleOf(stageSlug, slug)] ?? "gunung";
  const lower = (title ?? "").toLowerCase();
  const landmark = LANDMARKS.find(([kw]) => lower.includes(kw))?.[1] ?? DEFAULT_LANDMARK[region];
  const info = REGIONS[region];
  return {
    region,
    regionName: info.name,
    landmark,
    place: placeOf(title),
    weather: WEATHER_BY_DIFFICULTY[difficulty] ?? "cerah",
    particle: info.weather,
    hazard: info.hazard,
  };
}

export const DEFAULT_SCENE = sceneFor();

/**
 * Adegan jalur MODUL: pos = tantangan modul, tujuan = puncak modul (bendera).
 * moduleSceneFor({ stageTitle, stageSlug, difficulty }) -> scene (lihat sceneFor), place = "Puncak <modul>".
 */
export function moduleSceneFor({ stageTitle, stageSlug, difficulty } = {}) {
  const base = sceneFor({ title: stageTitle, stageSlug, difficulty });
  return { ...base, landmark: "flag", place: `Puncak ${placeOf(stageTitle)}` };
}
