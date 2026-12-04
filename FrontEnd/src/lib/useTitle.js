import { useEffect } from "react";

const DEFAULT_TITLE = "PyVenture: Belajar Python Sambil Berpetualang";

/* Judul tab browser per halaman: "Dashboard · PyVenture". Tanpa judul -> judul default. */
export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · PyVenture` : DEFAULT_TITLE;
  }, [title]);
}
