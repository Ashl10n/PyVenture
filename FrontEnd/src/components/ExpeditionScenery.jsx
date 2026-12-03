/*
  Gambar untuk Jalur Ekspedisi (lihat ExpeditionTrail.jsx & lib/scenes.js):
    - RegionLand : latar SVG per wilayah modul (koordinat 1000 x 170, sama dengan jalur)
    - Landmark   : bangunan/benda tujuan di ujung jalur, sesuai judul soal
    - Weather    : partikel cuaca, jumlahnya mengikuti tingkat kesulitan
  Semua titik puncak wilayah bertemu di SUMMIT (925, 62) supaya landmark berdiri di tanah.
*/
import "./ExpeditionScenery.css";

/* ---------- Latar per wilayah ---------- */
const NEAR_DEFAULT = "0,170 0,154 180,147 360,158 540,150 720,160 880,152 1000,158 1000,170";

const LANDS = {
  gunung: {
    far: "0,120 90,70 170,95 260,40 350,85 430,55 520,92 610,30 700,80 790,45 880,70 930,30 1000,60 1000,170 0,170",
    mid: "0,150 110,110 200,128 300,92 400,120 500,86 600,112 700,70 800,96 925,62 1000,92 1000,170 0,170",
    near: "0,170 0,152 160,146 330,158 520,150 700,160 860,150 1000,156 1000,170",
    deco: (
      <>
        <polygon className="xp-snow" points="700,70 684,84 700,80 714,86" />
        <polygon className="xp-snow" points="925,62 903,80 914,76 925,84 937,76 948,80" />
      </>
    ),
  },

  desa: {
    back: (
      <>
        {/* rumah-rumah desa di bukit jauh */}
        {[
          [340, 92],
          [372, 96],
          [588, 88],
        ].map(([x, y], i) => (
          <g key={i} className="xp-house">
            <rect x={x} y={y} width="20" height="12" />
            <polygon points={`${x - 3},${y} ${x + 10},${y - 10} ${x + 23},${y}`} />
            <rect className="xp-window" x={x + 7} y={y + 4} width="5" height="4" />
          </g>
        ))}
      </>
    ),
    far: "0,118 100,100 210,112 330,96 450,108 570,92 690,104 810,88 1000,98 1000,170 0,170",
    mid: "0,148 130,126 260,136 390,116 520,130 650,110 780,98 870,76 925,62 975,72 1000,84 1000,170 0,170",
    near: NEAR_DEFAULT,
    deco: (
      <>
        {[150, 172, 470, 494, 690, 712, 250].map((x, i) => {
          const y = [126, 124, 124, 126, 108, 106, 132][i];
          return <polygon key={x} className="xp-tree" points={`${x - 8},${y} ${x},${y - 22} ${x + 8},${y}`} />;
        })}
      </>
    ),
  },

  kuil: {
    back: (
      <>
        <polygon className="xp-pyramid" points="230,100 280,56 330,100" />
        <polygon className="xp-pyramid" points="300,100 335,72 370,100" />
        <polygon className="xp-pyramid" points="630,94 694,42 758,94" />
      </>
    ),
    far: "0,112 120,100 240,108 380,94 520,106 660,92 800,104 1000,96 1000,170 0,170",
    mid: "0,150 150,130 300,140 450,118 600,134 750,108 860,84 925,62 980,76 1000,88 1000,170 0,170",
    near: "0,170 0,156 200,150 400,160 600,150 800,158 1000,152 1000,170",
    deco: (
      <>
        <polygon className="xp-obelisk" points="482,122 486,92 490,88 494,92 498,122" />
        <path className="xp-cactus" d="M160 140 v-16 M160 130 h-6 v-6 M160 134 h6 v-8" />
      </>
    ),
  },

  gua: {
    back: (
      <polygon
        className="xp-ceiling"
        points="0,0 1000,0 1000,12 972,18 945,8 900,24 850,8 800,34 750,10 700,24 650,6 600,32 550,10 490,28 430,6 380,30 330,10 270,26 220,6 170,32 120,8 70,24 30,6 0,16"
      />
    ),
    far: "0,120 140,98 280,110 420,92 560,104 700,88 840,100 1000,92 1000,170 0,170",
    mid: "0,150 150,132 300,142 450,122 600,136 750,112 860,88 925,62 985,80 1000,92 1000,170 0,170",
    near: NEAR_DEFAULT,
    deco: (
      <>
        {[
          [230, 136],
          [520, 128],
          [700, 118],
          [380, 140],
        ].map(([x, y], i) => (
          <g key={i} className={"xp-crystal" + (i % 2 ? " is-pink" : "")}>
            <polygon points={`${x - 5},${y} ${x - 2},${y - 18} ${x + 2},${y - 22} ${x + 5},${y}`} />
            <polygon points={`${x + 3},${y} ${x + 8},${y - 11} ${x + 11},${y}`} />
          </g>
        ))}
      </>
    ),
  },

  menara: {
    back: (
      <>
        {[
          [262, 52, 14],
          [300, 70, 10],
          [618, 40, 16],
          [660, 66, 10],
        ].map(([x, y, w], i) => (
          <g key={i} className="xp-far-tower">
            <rect x={x} y={y} width={w} height={120 - y} />
            <polygon points={`${x - 2},${y} ${x + w / 2},${y - 14} ${x + w + 2},${y}`} />
          </g>
        ))}
        <ellipse className="xp-cloud" cx="420" cy="70" rx="70" ry="10" />
        <ellipse className="xp-cloud" cx="820" cy="40" rx="60" ry="8" />
      </>
    ),
    far: "0,122 80,112 160,118 240,104 320,114 400,100 480,110 560,96 640,106 720,94 800,104 1000,98 1000,170 0,170",
    mid: "0,146 60,136 120,142 180,128 250,136 320,120 390,130 460,114 530,124 600,108 670,118 740,100 810,108 870,86 925,62 980,78 1000,90 1000,170 0,170",
    near: "0,170 0,152 70,146 140,154 210,144 280,154 350,146 420,156 490,146 560,154 630,144 700,154 770,146 840,156 910,146 1000,152 1000,170",
  },

  kastel: {
    back: (
      <>
        <polygon
          className="xp-castle-far"
          points="0,170 0,120 60,120 60,96 66,96 66,90 74,90 74,96 82,96 82,90 90,90 90,120 200,120 200,80 212,62 224,80 224,120 400,118 400,92 408,92 408,86 416,86 416,92 424,92 424,86 432,86 432,92 440,92 440,118 640,116 640,70 652,52 664,70 664,116 1000,110 1000,170"
        />
      </>
    ),
    far: "0,128 160,116 320,124 480,110 640,120 800,108 1000,114 1000,170 0,170",
    mid: "0,150 160,130 320,142 480,120 640,134 780,108 870,86 925,62 980,78 1000,90 1000,170 0,170",
    near: NEAR_DEFAULT,
    deco: (
      <>
        {[300, 560].map((x) => (
          <g key={x} className="xp-banner">
            <path d={`M${x} 140 V112`} />
            <polygon points={`${x},112 ${x + 12},116 ${x},121`} />
          </g>
        ))}
      </>
    ),
  },
};

/* Matahari/bulan dibuat elemen HTML (bukan bagian SVG yang ditarik melebar),
   supaya tetap bulat di layar sempit. x/y dalam koordinat 1000 x 170, size dalam px. */
const ORBS = {
  desa: { kind: "sun", x: 640, y: 50, size: 44 },
  kuil: { kind: "sun is-dusk", x: 150, y: 80, size: 58 },
  menara: { kind: "moon", x: 130, y: 38, size: 24 },
  kastel: { kind: "moon", x: 120, y: 36, size: 22 },
};

export function RegionLand({ region, pathD }) {
  const land = LANDS[region] ?? LANDS.gunung;
  const orb = ORBS[region];
  return (
    <>
      {orb && (
        <span
          className={"xp-orb is-" + orb.kind}
          style={{ left: orb.x / 10 + "%", top: (orb.y / 170) * 100 + "%", width: orb.size, height: orb.size }}
          aria-hidden="true"
        />
      )}
      <svg className="xp-land" viewBox="0 0 1000 170" preserveAspectRatio="none" aria-hidden="true">
        {land.back}
        <polygon className="xp-ridge-far" points={land.far} />
        <polygon className="xp-ridge-mid" points={land.mid} />
        {land.deco}
        <polygon className="xp-ridge-near" points={land.near} />
        <path className="xp-path" d={pathD} vectorEffect="non-scaling-stroke" />
      </svg>
    </>
  );
}

/* ---------- Landmark tujuan (viewBox 48 x 44, alas di y = 44) ---------- */
const LM = {
  gate: (
    <>
      <path className="lm-glow" d="M15 44V22Q24 14 33 22V44z" />
      <path className="lm-door" d="M15 44V22Q24 14 33 22V44z" />
      <rect className="lm-stone" x="5" y="12" width="10" height="32" />
      <rect className="lm-stone" x="33" y="12" width="10" height="32" />
      <path className="lm-stone" d="M4 15Q24-5 44 15V21Q24 5 4 21z" />
      <rect className="lm-accent" x="21" y="4" width="6" height="5" rx="1" />
    </>
  ),
  tower: (
    <>
      <rect className="lm-stone" x="14" y="10" width="20" height="34" />
      <path className="lm-stone" d="M12 10h4V5h4v5h3V5h4v5h3V5h4v5h4v4H12z" />
      <path className="lm-roof" d="M14 5 24-4 34 5z" />
      <rect className="lm-glow" x="21" y="16" width="6" height="8" rx="3" />
      <path className="lm-door" d="M19 44V35Q24 30 29 35V44z" />
    </>
  ),
  temple: (
    <>
      <rect className="lm-stone" x="2" y="40" width="44" height="4" />
      <rect className="lm-stone" x="5" y="36" width="38" height="4" />
      <rect className="lm-glow" x="19" y="18" width="10" height="18" />
      {[8, 15, 29, 36].map((x) => (
        <rect key={x} className="lm-stone" x={x} y="18" width="4" height="18" />
      ))}
      <rect className="lm-stone" x="5" y="14" width="38" height="4" />
      <path className="lm-roof" d="M3 14 24 2 45 14z" />
    </>
  ),
  tunnel: (
    <>
      <path className="lm-stone" d="M0 44Q3 10 24 6Q45 10 48 44z" />
      <path className="lm-dark" d="M14 44V28Q24 14 34 28V44z" />
      <path className="lm-glow" d="M17 44V30Q24 20 31 30V44z" />
      <rect className="lm-accent" x="8" y="24" width="2" height="8" />
      <circle className="lm-fire" cx="9" cy="22" r="2.4" />
      <rect className="lm-accent" x="38" y="24" width="2" height="8" />
      <circle className="lm-fire" cx="39" cy="22" r="2.4" />
    </>
  ),
  hourglass: (
    <>
      <rect className="lm-wood" x="10" y="4" width="28" height="4" rx="1" />
      <rect className="lm-wood" x="10" y="38" width="28" height="4" rx="1" />
      <rect className="lm-wood" x="12" y="8" width="2.5" height="30" />
      <rect className="lm-wood" x="33.5" y="8" width="2.5" height="30" />
      <path className="lm-glass" d="M16 8H32L26 23L32 38H16L22 23z" />
      <path className="lm-sand lm-sand-top" d="M18 10H30L24 20z" />
      <path className="lm-sand lm-sand-bottom" d="M18 37Q24 28 30 37z" />
      <path className="lm-glow" d="M23.4 21h1.2v14h-1.2z" />
    </>
  ),
  chest: (
    <>
      <ellipse className="lm-glow" cx="24" cy="22" rx="14" ry="6" />
      <rect className="lm-wood" x="7" y="24" width="34" height="18" rx="2" />
      <g className="lm-lid">
        <path className="lm-wood" d="M7 24V18Q24 8 41 18V24z" />
        <rect className="lm-gold" x="7" y="21" width="34" height="3" />
      </g>
      <rect className="lm-gold" x="13" y="24" width="3" height="18" />
      <rect className="lm-gold" x="32" y="24" width="3" height="18" />
      <rect className="lm-gold" x="21" y="27" width="6" height="7" rx="1" />
    </>
  ),
  scroll: (
    <>
      <rect className="lm-stone" x="14" y="38" width="20" height="6" />
      <ellipse className="lm-glow" cx="24" cy="22" rx="18" ry="16" />
      <rect className="lm-paper" x="10" y="10" width="28" height="26" />
      <rect className="lm-roll" x="6" y="6" width="36" height="6" rx="3" />
      <rect className="lm-roll" x="6" y="33" width="36" height="6" rx="3" />
      <path className="lm-ink" d="M15 17h18M15 21h14M15 25h18M15 29h10" />
      <circle className="lm-seal" cx="33" cy="30" r="3" />
    </>
  ),
  crystal: (
    <>
      <ellipse className="lm-glow" cx="24" cy="28" rx="20" ry="16" />
      <polygon className="lm-crystal" points="24,2 32,18 28,44 20,44 16,18" />
      <polygon className="lm-crystal is-alt" points="10,20 16,30 14,44 6,44 4,30" />
      <polygon className="lm-crystal is-alt" points="38,16 44,28 42,44 34,44 32,28" />
      <path className="lm-shine" d="M22 10 19 20M8 26 7 32M40 22 39 28" />
    </>
  ),
  books: (
    <>
      <rect className="lm-stone" x="4" y="20" width="40" height="24" />
      <path className="lm-roof" d="M8 20Q24 0 40 20z" />
      <rect className="lm-accent" x="23" y="0" width="2" height="6" />
      {[9, 33].map((x) => (
        <path key={x} className="lm-glow" d={`M${x} 34V27Q${x + 3} 23 ${x + 6} 27V34z`} />
      ))}
      <path className="lm-door" d="M19 44V31Q24 26 29 31V44z" />
      <path className="lm-paper" d="M17 22h6v5h-6zM25 22h6v5h-6z" />
    </>
  ),
  shed: (
    <>
      <path className="lm-wood" d="M4 44V20L24 6L44 20V44z" />
      <path className="lm-roof-line" d="M1 22 24 4 47 22" />
      <circle className="lm-glow" cx="24" cy="17" r="3" />
      <rect className="lm-door" x="15" y="26" width="18" height="18" />
      <path className="lm-roof-line is-thin" d="M15 26 33 44M33 26 15 44" />
    </>
  ),
  castle: (
    <>
      <rect className="lm-stone" x="2" y="14" width="10" height="30" />
      <rect className="lm-stone" x="36" y="14" width="10" height="30" />
      <path className="lm-stone" d="M1 14h3v-4h3v4h3v-4h3v4H1zM35 14h3v-4h3v4h3v-4h3v4H35z" />
      <rect className="lm-stone" x="12" y="20" width="24" height="24" />
      <rect className="lm-stone" x="19" y="6" width="10" height="14" />
      <path className="lm-roof" d="M18 6 24-3 30 6z" />
      <path className="lm-banner" d="M24-3V-9l6 2-6 2" />
      <rect className="lm-glow" x="22" y="9" width="4" height="6" rx="2" />
      <rect className="lm-glow" x="5" y="20" width="4" height="6" rx="2" />
      <rect className="lm-glow" x="39" y="20" width="4" height="6" rx="2" />
      <path className="lm-door" d="M19 44V33Q24 27 29 33V44z" />
    </>
  ),
  hall: (
    <>
      <rect className="lm-stone" x="4" y="22" width="40" height="22" />
      <path className="lm-roof" d="M11 22Q24 2 37 22z" />
      <rect className="lm-accent" x="23" y="2" width="2" height="6" />
      {[8, 14, 32, 38].map((x) => (
        <rect key={x} className="lm-dark" x={x} y="26" width="2.5" height="16" />
      ))}
      <path className="lm-glow" d="M19 44V30Q24 25 29 30V44z" />
      <path className="lm-door" d="M19 44V30Q24 25 29 30V44z" />
    </>
  ),
  door: (
    <>
      <path className="lm-stone" d="M8 44V16Q24 0 40 16V44z" />
      <path className="lm-glow" d="M13 44V18Q24 6 35 18V44z" />
      <path className="lm-door" d="M13 44V18Q24 6 35 18V44z" />
      <circle className="lm-gold" cx="31" cy="30" r="1.6" />
      <path className="lm-ink is-light" d="M24 10v34" />
    </>
  ),
  desk: (
    <>
      <rect className="lm-wood" x="2" y="26" width="44" height="4" rx="1" />
      <rect className="lm-wood" x="6" y="30" width="3" height="14" />
      <rect className="lm-wood" x="39" y="30" width="3" height="14" />
      <rect className="lm-device" x="14" y="6" width="20" height="20" rx="2" />
      <rect className="lm-glow" x="17" y="9" width="14" height="5" rx="1" />
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => (
          <rect key={`${r}${c}`} className="lm-key" x={18 + c * 4.5} y={16 + r * 3} width="3" height="2" rx="0.6" />
        )),
      )}
    </>
  ),
  stone: (
    <>
      <path className="lm-stone" d="M6 44Q4 24 16 14Q28 6 38 16Q46 28 42 44z" />
      <path className="lm-rune" d="M18 22v12M18 28l6-6M30 20l-4 8h6l-4 8" />
    </>
  ),
};

export function Landmark({ kind, planted }) {
  const art = LM[kind];
  if (!art) {
    // "flag": puncak gunung biasa, hanya tiang bendera
    return (
      <span className={"xp-summit" + (planted ? " is-planted" : "")}>
        <svg viewBox="0 0 30 40" width="26" height="34" aria-hidden="true">
          <path d="M6 40V4" stroke="#e6edf7" strokeWidth="2.4" strokeLinecap="round" />
          <path className="xp-flag-cloth" d="M7 5h18l-5 6 5 6H7z" fill="#ff7a59" />
        </svg>
      </span>
    );
  }
  return (
    <span className={`xp-landmark lm-${kind}` + (planted ? " is-planted" : "")}>
      <svg className="xp-lm-art" viewBox="0 -10 48 54" aria-hidden="true">
        {art}
      </svg>
      <svg className="xp-lm-flag" viewBox="0 0 30 40" aria-hidden="true">
        <path d="M6 40V4" stroke="#e6edf7" strokeWidth="2.4" strokeLinecap="round" />
        <path className="xp-flag-cloth" d="M7 5h18l-5 6 5 6H7z" fill="#ff7a59" />
      </svg>
    </span>
  );
}

/* ---------- Cuaca ---------- */
const COUNT = { cerah: 5, angin: 12, badai: 26 };

export function Weather({ particle, weather }) {
  const n = COUNT[weather] ?? 0;
  return (
    <span className={`xp-weather is-${particle} is-${weather}`} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37) % 100) + "%",
            top: ((i * 53) % 90) + "%",
            animationDelay: -((i * 0.73) % 6).toFixed(2) + "s",
            "--s": 0.6 + ((i * 7) % 5) / 10,
          }}
        />
      ))}
    </span>
  );
}
