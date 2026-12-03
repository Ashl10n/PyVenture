//go:build !linux

package learning

import "syscall"

// Di luar Linux (macOS/Windows untuk development) tidak ada isolasi proses;
// perlindungan hanya dari sandbox_boot.py.
type isolation struct {
	name string
	attr *syscall.SysProcAttr
}

func isolationLevels() []isolation {
	return []isolation{{name: "tanpa isolasi proses (hanya sandbox Python)"}}
}

func prepareRunDir(string, string, isolation) error { return nil }

// unsafeAsRoot: di luar Linux hanya untuk development, jadi tidak pernah ditolak.
func (isolation) unsafeAsRoot() bool { return false }
