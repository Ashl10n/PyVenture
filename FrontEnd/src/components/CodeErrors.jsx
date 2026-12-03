import { useRef } from "react";
import { errorLineOf, explainPyError } from "../lib/pyerrors.js";
import "./CodeErrors.css";

/*
  Penanda error Python di editor (lihat lib/pyerrors.js):
    - CodeArea     : textarea + lapisan transparan di atasnya yang menggarisbawahi merah
                     bagian kode yang error (mengikuti scroll textarea).
    - ErrorExplain : kotak penjelasan error dalam bahasa Indonesia + cara memperbaikinya.
  Nomor baris di gutter ditandai halaman memakai errorLineOf (lib/pyerrors.js).

  Garis bawah hanya tampil selama baris itu belum diubah; setelah diubah, penjelasan
  tetap ada (ditandai "kode sudah diubah") sampai kode dijalankan lagi.
*/

export function CodeArea({ code, error, className, onScroll, ...props }) {
  const ghostRef = useRef(null);
  const line = errorLineOf(error, code);

  const syncScroll = (e) => {
    const { scrollTop, scrollLeft } = e.target;
    if (ghostRef.current) ghostRef.current.style.transform = `translate(${-scrollLeft}px, ${-scrollTop}px)`;
    onScroll?.(e);
  };

  let ghost = null;
  if (line) {
    const before = code.split("\n").slice(0, line - 1);
    const text = error.lineText;
    ghost = (
      <>
        {before.map((l) => l + "\n").join("")}
        {text.slice(0, error.start)}
        <mark className="ce-squiggle" title={`${error.type}: ${error.message}`}>
          {text.slice(error.start, error.end) || " "}
        </mark>
      </>
    );
  }

  return (
    <div className="ce-wrap">
      <textarea
        {...props}
        className={className}
        value={code}
        onScroll={syncScroll}
        aria-invalid={line ? true : undefined}
        aria-describedby={line ? "ce-explain" : undefined}
      />
      {ghost && (
        <div className="ce-ghost-box" aria-hidden="true">
          <pre className={className + " ce-ghost"} ref={ghostRef}>
            {ghost}
          </pre>
        </div>
      )}
    </div>
  );
}

export function ErrorExplain({ error, code, onClose, light = false }) {
  if (!error) return null;
  const { title, explain, fix, suggestion } = explainPyError(error);
  const stale = error.line && !errorLineOf(error, code);
  return (
    <div id="ce-explain" className={"ce-explain" + (light ? " is-light" : "")} role="alert">
      <div className="ce-explain-head">
        <span className="ce-explain-icon" aria-hidden="true">!</span>
        <strong>
          {error.line ? `Baris ${error.line}: ` : ""}
          {title}
        </strong>
        <code className="ce-explain-type">{error.type}</code>
        {onClose && (
          <button type="button" className="ce-explain-close" onClick={onClose} aria-label="Tutup penjelasan error">
            ×
          </button>
        )}
      </div>
      <p className="ce-explain-text">{explain}</p>
      <p className="ce-explain-fix">
        <b>Cara memperbaiki:</b> {fix}
        {suggestion && (
          <>
            {" "}
            Mungkin maksudmu <code>{suggestion}</code>?
          </>
        )}
      </p>
      {error.message && (
        <p className="ce-explain-raw">
          Pesan asli Python: <code>{`${error.type}: ${error.message}`}</code>
        </p>
      )}
      {stale && <p className="ce-explain-stale">Kode di baris ini sudah kamu ubah. Jalankan lagi untuk mengecek.</p>}
    </div>
  );
}
