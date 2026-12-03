//go:build linux

package learning

import (
	"os"
	"syscall"
)

// isolation: satu tingkat isolasi proses untuk kode user.
type isolation struct {
	name     string
	attr     *syscall.SysProcAttr
	asNobody bool // proses user berjalan sebagai uid/gid nobody
}

const nobodyID = 65534

// isolationLevels: dari yang paling kuat. Runner memakai tingkat pertama yang
// diizinkan platform (banyak PaaS memblokir namespace), tingkat terakhir selalu jalan.
//   - Server root (default container Docker): proses user di-drop ke "nobody",
//     jadi secret milik server (mis. /proc/1/environ) tidak bisa dibaca kernel-wise,
//     dan RLIMIT_NPROC=0 dari sandbox_boot.py berlaku (root mengabaikannya).
//   - Network namespace: proses user tidak punya jaringan sama sekali.
func isolationLevels() []isolation {
	if os.Getuid() == 0 {
		nobody := func() *syscall.Credential {
			return &syscall.Credential{Uid: nobodyID, Gid: nobodyID, Groups: []uint32{}}
		}
		return []isolation{
			{"user nobody + tanpa jaringan (netns)", &syscall.SysProcAttr{
				Cloneflags: syscall.CLONE_NEWNET | syscall.CLONE_NEWIPC,
				Credential: nobody(), Pdeathsig: syscall.SIGKILL,
			}, true},
			{"user nobody", &syscall.SysProcAttr{Credential: nobody(), Pdeathsig: syscall.SIGKILL}, true},
			{"tanpa isolasi proses (hanya sandbox Python)", &syscall.SysProcAttr{Pdeathsig: syscall.SIGKILL}, false},
		}
	}
	return []isolation{
		{"user namespace + tanpa jaringan (netns)", &syscall.SysProcAttr{
			Cloneflags:                 syscall.CLONE_NEWUSER | syscall.CLONE_NEWNET | syscall.CLONE_NEWIPC,
			UidMappings:                []syscall.SysProcIDMap{{ContainerID: 1000, HostID: os.Getuid(), Size: 1}},
			GidMappings:                []syscall.SysProcIDMap{{ContainerID: 1000, HostID: os.Getgid(), Size: 1}},
			GidMappingsEnableSetgroups: false,
			Pdeathsig:                  syscall.SIGKILL,
		}, false},
		{"tanpa isolasi proses (hanya sandbox Python)", &syscall.SysProcAttr{Pdeathsig: syscall.SIGKILL}, false},
	}
}

// unsafeAsRoot: true jika tingkat ini menjalankan kode user sebagai root tanpa
// isolasi apa pun. Di tingkat itu RLIMIT_NPROC tidak berlaku dan kode user bisa
// membaca secret server (/proc/1/environ) bila berhasil lolos dari audit hook,
// jadi di production server menolak memakainya (lihat PythonRunner.Strict).
func (i isolation) unsafeAsRoot() bool {
	return os.Getuid() == 0 && !i.asNobody
}

// prepareRunDir: jika proses user berjalan sebagai nobody, folder kerja dan main.py
// harus miliknya (supaya bisa dibaca dan ditulisi), selain itu tidak perlu apa-apa.
func prepareRunDir(dir, mainPy string, iso isolation) error {
	if !iso.asNobody {
		return nil
	}
	if err := os.Chown(dir, nobodyID, nobodyID); err != nil {
		return err
	}
	return os.Chown(mainPy, nobodyID, nobodyID)
}
