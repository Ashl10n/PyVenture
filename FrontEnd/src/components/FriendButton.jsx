import { useState } from "react";
import { acceptFriend, addFriend, removeFriend } from "../lib/api.js";

/* Tombol aksi pertemanan sesuai status hubungan:
   none -> Tambah teman, outgoing -> Batalkan, incoming -> Terima / Tolak, friends -> Hapus teman.
   onChange(relasiBaru) dipanggil setelah server menyetujui. */
export default function FriendButton({ username, relation, onChange, compact = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);

  if (relation === "self") return null;

  const run = async (fn) => {
    setBusy(true);
    setError("");
    try {
      const res = await fn(username);
      setConfirm(false);
      onChange?.(res.relation);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  let buttons;
  if (relation === "incoming") {
    buttons = (
      <>
        <button type="button" className="fb-btn is-primary" disabled={busy} onClick={() => run(acceptFriend)}>
          Terima
        </button>
        <button type="button" className="fb-btn" disabled={busy} onClick={() => run(removeFriend)}>
          Tolak
        </button>
      </>
    );
  } else if (relation === "outgoing") {
    buttons = (
      <button type="button" className="fb-btn" disabled={busy} onClick={() => run(removeFriend)} title="Batalkan permintaan">
        <span className="fb-label-idle">Menunggu</span>
        <span className="fb-label-hover">Batalkan</span>
      </button>
    );
  } else if (relation === "friends") {
    buttons = confirm ? (
      <>
        <button type="button" className="fb-btn is-danger" disabled={busy} onClick={() => run(removeFriend)}>
          Ya, hapus
        </button>
        <button type="button" className="fb-btn" disabled={busy} onClick={() => setConfirm(false)}>
          Batal
        </button>
      </>
    ) : (
      <button type="button" className="fb-btn is-friend" onClick={() => setConfirm(true)} title="Hapus teman">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M5 12l5 5 9-10" />
        </svg>
        {compact ? "Teman" : "Berteman"}
      </button>
    );
  } else {
    buttons = (
      <button type="button" className="fb-btn is-primary" disabled={busy} onClick={() => run(addFriend)}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        {compact ? "Tambah" : "Tambah teman"}
      </button>
    );
  }

  return (
    <div className="fb">
      <div className="fb-row">{buttons}</div>
      {error && (
        <p className="fb-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
