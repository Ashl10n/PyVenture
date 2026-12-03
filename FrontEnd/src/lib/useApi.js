import { useCallback, useEffect, useState } from "react";

/* Muat data dari backend.
   const { data, error, loading, reload } = useApi(() => getStage(slug), [slug]);
   deps = nilai yang dipakai `load` (mis. slug di URL); data dimuat ulang saat berubah.
   Saat reload() (deps sama), data lama tetap ditampilkan sampai data baru datang;
   saat deps berubah, data lama disembunyikan agar tidak tertukar. */
export function useApi(load, deps) {
  const [tick, setTick] = useState(0);
  const depsKey = JSON.stringify(deps);
  const key = depsKey + "#" + tick;
  const [state, setState] = useState({ key: null, depsKey: null, data: null, error: null });

  useEffect(() => {
    let alive = true;
    load().then(
      (data) => alive && setState({ key, depsKey, data, error: null }),
      (error) => alive && setState({ key, depsKey, data: null, error }),
    );
    return () => {
      alive = false;
    };
    // `load` hanya bergantung pada deps, yang sudah tercakup oleh key.
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const loading = state.key !== key;
  const data = state.depsKey === depsKey ? state.data : null;
  return { data, error: loading ? null : state.error, loading, reload };
}
