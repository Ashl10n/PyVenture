package learning

import (
	"context"
	"fmt"
	"strings"
	"time"
)

// selfCheckCode mencoba hal-hal yang harus diblokir sandbox.
const selfCheckCode = `import os, sys
bocor = []
def coba(nama, f):
    try:
        f()
        bocor.append(nama)
    except OSError:
        pass  # PermissionError dari sandbox (atau file memang tidak ada)
coba("baca file sistem", lambda: open("/etc/passwd" if os.name != "nt" else "C:/Windows/win.ini").read())
import socket
coba("jaringan", lambda: socket.socket())
import subprocess
coba("subprocess", lambda: subprocess.run([sys.executable, "-c", "0"]))
coba("os.system", lambda: os.system("echo x") and None)
if os.name != "nt":
    import _posixsubprocess
    try:
        _posixsubprocess.fork_exec()  # tidak memunculkan audit event; harus diganti sandbox
        bocor.append("fork_exec")
    except PermissionError:
        pass
    except Exception:
        bocor.append("fork_exec")
    if os.getuid() == 0:
        bocor.append("kode user berjalan sebagai root")
print("OK" if not bocor else "BOCOR: " + ", ".join(bocor))
`

// selfCheckTimeout: batas waktu kode self-check (di bawah 30 detik milik main.go).
const selfCheckTimeout = 15 * time.Second

// SelfCheck menjalankan kode uji lewat runner dan memastikan sandbox benar-benar
// memblokir akses berbahaya. Dipanggil sekali saat server start.
func (p *PythonRunner) SelfCheck(ctx context.Context) error {
	// Kode uji meng-import socket & subprocess (berat di start dingin), jadi diberi
	// batas waktu sendiri; yang diuji di sini blokirnya, bukan kecepatannya.
	res, err := p.run(ctx, selfCheckCode, "", "", max(p.Timeout, selfCheckTimeout))
	if err != nil {
		return fmt.Errorf("self-check sandbox tidak bisa jalan: %w", err)
	}
	if out := strings.TrimSpace(res.Stdout); res.ExitCode != 0 || out != "OK" {
		return fmt.Errorf("self-check sandbox gagal (exit %d, timeout %v): %s %s",
			res.ExitCode, res.TimedOut, out, strings.TrimSpace(res.Stderr))
	}
	return nil
}
