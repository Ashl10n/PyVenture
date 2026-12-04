package learning

import (
	"bytes"
	"context"
	_ "embed"
	"errors"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

// sandboxBoot dijalankan python sebelum kode user: batas resource + audit hook
// yang memblokir jaringan, subprocess, dan file di luar folder kerja.
//
//go:embed sandbox_boot.py
var sandboxBoot string

type RunResult struct {
	Stdout     string
	Stderr     string
	ExitCode   int
	TimedOut   bool
	DurationMs int64 // lama proses berjalan (termasuk start interpreter)
	MemoryKB   int64 // puncak memori (RSS); 0 jika OS tidak mendukung (hanya Linux)

	// Mode fungsi: nilai return (bentuk kanonik dari sandbox_boot.py) dan apakah ada.
	Return    string
	HasReturn bool
}

// ErrUnsafeSandbox: mode Strict, dan platform hanya mengizinkan kode user berjalan
// sebagai root tanpa isolasi proses (mis. container tanpa CAP_SETUID / CAP_CHOWN).
var ErrUnsafeSandbox = errors.New("sandbox: platform hanya mengizinkan kode user berjalan sebagai root tanpa isolasi proses; " +
	"pastikan container punya CAP_SETUID, CAP_SETGID, dan CAP_CHOWN (user 'nobody')")

// returnMark = penanda nilai return di akhir stdout (lihat RETURN_MARK di sandbox_boot.py).
const returnMark = "\x00PYV-RETURN\x00"

// cleanEnv: environment minimal untuk kode user (JWT_SECRET / DATABASE_URL tidak ikut).
func cleanEnv() []string {
	env := []string{"PATH=" + os.Getenv("PATH")}
	if runtime.GOOS == "windows" {
		// Python di Windows gagal start tanpa SYSTEMROOT.
		env = append(env, "SYSTEMROOT="+os.Getenv("SYSTEMROOT"))
	}
	return env
}

// CodeRunner dibuat interface supaya grader bisa diuji dengan runner palsu,
// dan nanti bisa diganti (mis. ke layanan sandbox) tanpa mengubah handler.
type CodeRunner interface {
	// call kosong = program biasa (dinilai dari stdout); berisi ekspresi pemanggilan
	// (mis. "ganjil_genap(4)") = mode fungsi, dinilai dari nilai return.
	Run(ctx context.Context, code, stdin, call string) (RunResult, error)
}

// PythonRunner menjalankan kode user dengan python lokal di dalam sandbox berlapis
// (lihat sandbox_boot.py dan sandbox_linux.go). Menahan kode iseng, tetapi bukan
// pengganti isolasi container/VM (lihat catatan keamanan di README).
type PythonRunner struct {
	PythonBin string
	Timeout   time.Duration
	MaxOutput int // byte
	MemoryMB  int // batas memori proses user; 0 = 256

	// Strict (production): tolak menjalankan kode user sebagai root tanpa isolasi
	// proses, alih-alih diam-diam turun ke tingkat itu. Self-check saat start lalu
	// gagal, jadi server tidak jalan dengan sandbox yang lemah.
	Strict bool

	// Indeks tingkat isolasi proses yang dipakai (lihat isolationLevels). Naik
	// sekali-jalan jika platform menolak tingkat yang lebih kuat.
	level atomic.Int32

	resolveOnce sync.Once
	resolvedBin string
	startup     time.Duration // lama interpreter start (tidak dihitung sebagai waktu kode user)
	active      atomic.Int32  // jumlah proses python yang sedang berjalan
}

// maxStartupAllowance membatasi tambahan waktu untuk start interpreter.
const maxStartupAllowance = 5 * time.Second

// wallFactor: batas waktu dinilai dari WAKTU CPU kode user (Timeout). Jam dinding
// hanya pengaman untuk program yang menunggu tanpa memakai CPU (mis. sleep), dan
// diberi kelonggaran Timeout x wallFactor. Tanpa ini, saat banyak orang submit
// bersamaan di server kecil, kode yang benar ikut "waktu habis" karena antre CPU.
const wallFactor = 2

// measureStartup mengukur lama python start tanpa menjalankan apa pun. Di sebagian
// mesin Windows (antivirus memindai tiap proses baru) ini bisa > 1 detik, padahal
// batas waktu dimaksudkan untuk kode user, bukan untuk start interpreter.
func measureStartup(exe string) time.Duration {
	best := time.Duration(-1)
	for range 2 {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		cmd := exec.CommandContext(ctx, exe, "-I", "-X", "utf8", "-c", "pass")
		cmd.Env = cleanEnv()
		start := time.Now()
		err := cmd.Run()
		d := time.Since(start)
		cancel()
		if err != nil {
			return 0
		}
		if best < 0 || d < best {
			best = d
		}
	}
	return min(best, maxStartupAllowance)
}

// pythonExe mengembalikan path python.exe yang sebenarnya.
//
// Di Windows, "python"/"python3" sering berupa alias (WindowsApps / Python install
// manager). Alias itu butuh env seperti LOCALAPPDATA; karena kode user dijalankan
// dengan env minimal (cleanEnv), alias gagal menemukan instalasi lalu mencoba
// meng-install Python -> setiap run kena timeout. Jadi path asli dicari sekali
// dengan env lengkap, lalu kode user dijalankan langsung dengan exe itu.
func (p *PythonRunner) pythonExe() string {
	p.resolveOnce.Do(func() {
		p.resolvedBin = p.PythonBin
		if runtime.GOOS != "windows" {
			// Di CPU kecil (mis. Render free) start interpreter bisa ratusan ms;
			// itu juga tidak boleh memakan jatah waktu kode user.
			p.startup = measureStartup(p.resolvedBin)
			log.Printf("sandbox: start interpreter %d ms (tidak dihitung ke batas waktu)", p.startup.Milliseconds())
			return
		}
		ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
		defer cancel()
		cmd := exec.CommandContext(ctx, p.PythonBin, "-c", "import sys; print(sys.executable)")
		cmd.Stdin = strings.NewReader("")
		out, err := cmd.Output()
		if err != nil {
			log.Printf("sandbox: gagal mencari path asli %q: %v", p.PythonBin, err)
			return
		}
		lines := strings.Split(strings.TrimSpace(string(out)), "\n")
		exe := strings.TrimSpace(lines[len(lines)-1])
		if fi, err := os.Stat(exe); err == nil && !fi.IsDir() {
			p.resolvedBin = exe
		}
		p.startup = measureStartup(p.resolvedBin)
		log.Printf("sandbox: %q -> %s (start interpreter %d ms, tidak dihitung ke batas waktu)",
			p.PythonBin, p.resolvedBin, p.startup.Milliseconds())
	})
	return p.resolvedBin
}

// Isolation menjelaskan tingkat isolasi proses yang sedang dipakai.
func (p *PythonRunner) Isolation() string {
	levels := isolationLevels()
	return levels[min(int(p.level.Load()), len(levels)-1)].name
}

// downgrade: platform menolak isolasi levels[idx] (umum di PaaS), jadi turun satu
// tingkat secara permanen. Aman dipanggil bersamaan dari beberapa run.
func (p *PythonRunner) downgrade(levels []isolation, idx int, err error) {
	if p.level.CompareAndSwap(int32(idx), int32(idx+1)) {
		log.Printf("sandbox: isolasi %q tidak tersedia (%v), pakai %q", levels[idx].name, err, levels[idx+1].name)
	}
}

func (p *PythonRunner) memoryMB() int {
	if p.MemoryMB <= 0 {
		return 256
	}
	return p.MemoryMB
}

func (p *PythonRunner) Run(ctx context.Context, code, stdin, call string) (RunResult, error) {
	return p.run(ctx, code, stdin, call, p.Timeout)
}

// run = Run dengan batas waktu kode user yang ditentukan pemanggil (self-check
// memakai batas lebih longgar supaya server tidak gagal start di CPU lambat).
func (p *PythonRunner) run(ctx context.Context, code, stdin, call string, timeout time.Duration) (RunResult, error) {
	dir, err := os.MkdirTemp("", "pyv-")
	if err != nil {
		return RunResult{}, err
	}
	defer os.RemoveAll(dir)

	mainPy := filepath.Join(dir, "main.py")
	if err := os.WriteFile(mainPy, []byte(code), 0o600); err != nil {
		return RunResult{}, err
	}

	// Waktu start interpreter ditambahkan ke tenggat supaya batas waktu berlaku
	// untuk kode user saja (lihat measureStartup).
	exe := p.pythonExe()
	// Di sebagian mesin, start interpreter tidak bisa berjalan paralel (mis. antivirus
	// memindai satu per satu), jadi jatahnya dikalikan jumlah proses yang sedang aktif.
	running := time.Duration(p.active.Add(1))
	defer p.active.Add(-1)
	allowance := min(p.startup*running, maxStartupAllowance*2)
	runCtx, cancel := context.WithTimeout(ctx, timeout*wallFactor+allowance)
	defer cancel()

	// Batas CPU kernel sedikit di atas batas waktu, jadi yang biasanya memotong
	// tetap timeout di sini (dan TimedOut terisi dengan benar).
	cpuSec := int((timeout+time.Second-1)/time.Second) + 1

	var cmd *exec.Cmd
	var stdout, stderr *limitedBuffer
	start := time.Now()
	for {
		levels := isolationLevels()
		idx := min(int(p.level.Load()), len(levels)-1)
		iso := levels[idx]
		if p.Strict && iso.unsafeAsRoot() {
			return RunResult{}, ErrUnsafeSandbox
		}
		if err := prepareRunDir(dir, mainPy, iso); err != nil {
			// Mis. container tanpa CAP_CHOWN: tingkat "nobody" tidak bisa dipakai.
			if idx == len(levels)-1 {
				return RunResult{}, err
			}
			p.downgrade(levels, idx, err)
			continue
		}

		// -I : isolated mode (abaikan env PYTHON* & user site)
		// -X utf8 : output selalu UTF-8
		args := []string{"-I", "-X", "utf8", "-c", sandboxBoot, strconv.Itoa(p.memoryMB()), strconv.Itoa(cpuSec)}
		if call != "" {
			args = append(args, call)
		}
		cmd = exec.CommandContext(runCtx, exe, args...)
		cmd.Dir = dir
		cmd.Env = cleanEnv()
		cmd.Stdin = strings.NewReader(stdin)
		cmd.WaitDelay = 500 * time.Millisecond
		cmd.SysProcAttr = iso.attr
		stdout = &limitedBuffer{max: p.MaxOutput}
		stderr = &limitedBuffer{max: p.MaxOutput}
		cmd.Stdout, cmd.Stderr = stdout, stderr

		start = time.Now()
		err := cmd.Start()
		if err == nil {
			break
		}
		if errors.Is(err, exec.ErrNotFound) || idx == len(levels)-1 {
			return RunResult{}, err // mis. python3 tidak ditemukan
		}
		p.downgrade(levels, idx, err)
	}
	runErr := cmd.Wait()
	elapsed := time.Since(start)

	if ctx.Err() != nil { // klien membatalkan request
		return RunResult{}, ctx.Err()
	}
	// Waktu CPU proses (user + sys): tidak ikut membengkak saat CPU server sedang
	// dipakai proses lain. Termasuk start interpreter & sandbox (puluhan ms).
	var cpu time.Duration
	if ps := cmd.ProcessState; ps != nil {
		cpu = ps.UserTime() + ps.SystemTime()
	}
	wall := max(elapsed-allowance, 0)
	shown := wall
	if cpu > 0 {
		shown = cpu
	}
	res := RunResult{
		DurationMs: shown.Milliseconds(),
		MemoryKB:   maxRSSKB(cmd.ProcessState),
		// Path temp di traceback tidak berguna bagi user.
		Stderr: strings.ReplaceAll(stderr.String(), dir+string(filepath.Separator), ""),
	}
	res.Stdout, res.Return, res.HasReturn = splitReturn(stdout)
	// Waktu habis: CPU melewati batas (termasuk dimatikan RLIMIT_CPU), atau program
	// menunggu terlalu lama walau tidak memakai CPU (batas jam dinding).
	if errors.Is(runCtx.Err(), context.DeadlineExceeded) || cpu > timeout {
		res.TimedOut = true
		return res, nil
	}
	if runErr != nil {
		var exitErr *exec.ExitError
		if errors.As(runErr, &exitErr) {
			res.ExitCode = exitErr.ExitCode()
			return res, nil
		}
		return RunResult{}, runErr // mis. python3 tidak ditemukan
	}
	return res, nil
}

// limitedBuffer menyimpan output sampai batas tertentu; sisanya dibuang
// (tetap "diterima" supaya proses user tidak macet menulis ke pipe).
// splitReturn memisahkan penanda return (yang TERAKHIR) dari output user.
// Penanda dicari juga di ekor output, jadi tetap terbaca walau output user dipotong.
func splitReturn(out *limitedBuffer) (stdout, ret string, ok bool) {
	full := out.buf.String()
	if i := strings.LastIndex(full, returnMark); i >= 0 && !out.truncated {
		return full[:i], strings.TrimSuffix(full[i+len(returnMark):], "\n"), true
	}
	tail := string(out.tail)
	if i := strings.LastIndex(tail, returnMark); i >= 0 {
		visible := out.String()
		if j := strings.LastIndex(visible, returnMark); j >= 0 {
			visible = visible[:j] // penanda masih di bagian yang terlihat
		}
		return visible, strings.TrimSuffix(tail[i+len(returnMark):], "\n"), true
	}
	return out.String(), "", false
}

type limitedBuffer struct {
	buf       bytes.Buffer
	max       int
	truncated bool
	tail      []byte // 16 KB terakhir, selalu disimpan (untuk penanda return)
}

const tailSize = 16 << 10

func (l *limitedBuffer) Write(p []byte) (int, error) {
	if len(p) >= tailSize {
		l.tail = append(l.tail[:0], p[len(p)-tailSize:]...)
	} else {
		if drop := len(l.tail) + len(p) - tailSize; drop > 0 {
			l.tail = l.tail[drop:]
		}
		l.tail = append(l.tail, p...)
	}
	remain := l.max - l.buf.Len()
	switch {
	case remain <= 0:
		l.truncated = len(p) > 0 || l.truncated
	case len(p) > remain:
		l.buf.Write(p[:remain])
		l.truncated = true
	default:
		l.buf.Write(p)
	}
	return len(p), nil
}

func (l *limitedBuffer) String() string {
	if l.truncated {
		return l.buf.String() + "\n...[output dipotong]"
	}
	return l.buf.String()
}
