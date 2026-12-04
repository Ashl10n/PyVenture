import { useEffect, useRef } from "react";
import { formatRemaining, useNow } from "../lib/useNow.js";

/* Hitung mundur "HH:MM:SS" ke `target` (ISO). Komponen sendiri supaya hanya angka ini
   yang di-render ulang tiap detik, bukan seluruh halaman (editor, daftar kartu).
   onEnd dipanggil sekali saat waktu habis. */
export default function Countdown({ target, onEnd, className, before = null, after = null }) {
  const now = useNow();
  const time = target ? formatRemaining(Date.parse(target) - now) : null;
  const fired = useRef(false);

  // Target baru (mis. kompetisi berganti dari "segera" ke "berlangsung"): onEnd boleh dipanggil lagi.
  useEffect(() => {
    fired.current = false;
  }, [target]);

  useEffect(() => {
    if (time === null && !fired.current) {
      fired.current = true;
      onEnd?.();
    }
  }, [time, onEnd]);

  return (
    <strong className={className} role="timer">
      {before}
      {time ?? "00:00:00"}
      {after}
    </strong>
  );
}
