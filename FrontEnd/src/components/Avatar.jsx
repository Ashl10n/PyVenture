import { mediaUrl } from "../lib/api.js";
import { initials } from "../lib/profileLook.js";
import "./Avatar.css";

/* Avatar user: foto bila ada, selain itu inisial dengan warna aksen profil.
   user = { username, display_name?, avatar_url?, accent? } */
export default function Avatar({ user, size = 36, ring = false, className = "" }) {
  const name = user?.display_name || user?.username || "";
  const src = mediaUrl(user?.avatar_url);
  return (
    <span
      className={`av accent-${user?.accent || "peach"}${ring ? " av-ring" : ""} ${className}`}
      style={{ "--av-size": size + "px" }}
      aria-hidden="true"
    >
      {src ? <img src={src} alt="" loading="lazy" decoding="async" /> : initials(name)}
    </span>
  );
}

/* Banner profil: gambar unggahan bila ada, selain itu preset gradien. */
export function Banner({ user, className = "", children }) {
  const src = mediaUrl(user?.banner_url);
  return (
    <div className={`pf-banner banner-${user?.banner_preset || "summit"} ${className}`}>
      {src && <img className="pf-banner-img" src={src} alt="" decoding="async" />}
      {children}
    </div>
  );
}
