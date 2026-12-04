import { getMyProfile } from "./api.js";

/* Profil user yang sedang login (avatar di Navbar, dsb). Dimuat sekali lalu dibagikan;
   setelah profil diubah, panggil setMe(profilBaru) supaya semua tampilan ikut berubah. */
let mePromise = null;
const listeners = new Set();

export function loadMe() {
  mePromise ??= getMyProfile().catch((err) => {
    mePromise = null;
    throw err;
  });
  return mePromise;
}

export function setMe(profile) {
  mePromise = Promise.resolve(profile);
  listeners.forEach((fn) => fn(profile));
}

export function resetMe() {
  mePromise = null;
}

export function onMeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
