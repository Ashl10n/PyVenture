import { useState } from "react";

/* Tombol salin ke clipboard ("Tersalin ✓" sebentar setelah diklik). */
export default function CopyButton({ text, label, className = "cc-btn is-small" }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      /* abaikan */
    }
  };
  return (
    <button type="button" className={className} onClick={copy}>
      {done ? "Tersalin ✓" : label}
    </button>
  );
}
