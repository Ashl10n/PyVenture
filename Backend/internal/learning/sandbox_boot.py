# Sandbox PyVenture: dijalankan SEBELUM kode user.
#   python -I -X utf8 -c <file ini> <memori_MB> <cpu_detik>
# Folder kerja = folder run sementara yang berisi main.py.
#
# Lapisan:
#  1. Batas kernel (resource): memori, waktu CPU, ukuran file, jumlah file, tanpa fork.
#  2. Audit hook (PEP 578): blok jaringan, subprocess, ctypes, dan akses file di luar
#     folder run (baca juga boleh di folder library Python).
#
# Hook sengaja TIDAK memakai global/closure: semua yang dipakainya diikat sebagai
# default argument saat didefinisikan, jadi kode user tidak bisa mengubah perilakunya
# dengan mengganti builtins / os.path / variabel modul.
# Catatan: ini menahan kode iseng, tetapi bukan pengganti isolasi container/VM.

import sys


def _pyv_main():
    import os
    import pathlib
    import traceback

    run_dir = os.path.realpath(os.getcwd())
    mem_mb = int(sys.argv[1])
    cpu_s = int(sys.argv[2])

    with open("main.py", encoding="utf-8") as f:
        source = f.read()

    # ---------- 1. batas kernel ----------
    try:
        import resource

        def limit(name, soft, hard=None):
            res = getattr(resource, name, None)
            if res is None:
                return
            try:
                resource.setrlimit(res, (soft, soft if hard is None else hard))
            except (ValueError, OSError):
                pass  # mis. macOS tidak mendukung RLIMIT_AS

        limit("RLIMIT_AS", mem_mb << 20)
        limit("RLIMIT_CPU", cpu_s, cpu_s + 1)
        limit("RLIMIT_FSIZE", 1 << 20)
        limit("RLIMIT_NOFILE", 64)
        limit("RLIMIT_NPROC", 0)  # tidak bisa fork (tidak berlaku jika root)
        limit("RLIMIT_CORE", 0)
    except ImportError:
        pass  # Windows

    # ---------- 2. audit hook ----------
    read_roots = [run_dir]
    for p in sys.path:
        if p and os.path.isabs(p) and os.path.exists(p):
            read_roots.append(os.path.realpath(p))
    if os.path.isdir("/usr/share/zoneinfo"):
        read_roots.append("/usr/share/zoneinfo")

    blocked_exact = frozenset({
        "subprocess.Popen", "os.system", "os.posix_spawn", "os.posix_spawnp",
        "os.fork", "os.forkpty", "os.kill", "os.killpg", "os.chdir", "os.chroot",
        "os.startfile", "pty.spawn", "signal.pthread_kill",
        "gc.get_objects", "gc.get_referrers", "gc.get_referents",
        "sys._current_frames", "sys.remote_exec",
    })
    blocked_prefix = ("socket.", "os.exec", "os.spawn", "ctypes.", "_winapi.", "winreg.", "msvcrt.")
    # Modul native yang dipakai `import subprocess` di-import DI SINI (sebelum hook
    # dipasang) supaya `import subprocess` milik user tetap jalan dari cache, lalu
    # import ulang modul itu (mis. setelah `del sys.modules[...]`) diblokir hook.
    # _posixsubprocess.fork_exec tidak memunculkan audit event, jadi fungsinya diganti;
    # memuat ulang modulnya untuk mendapatkan fork_exec asli juga lewat event "import".
    blocked_modules = {"ctypes", "_ctypes"}
    if os.name == "nt":
        import msvcrt, _winapi  # noqa: F401  (dipakai subprocess di Windows)
        blocked_modules |= {"_winapi", "winreg", "msvcrt"}
    else:
        try:
            import _posixsubprocess

            def fork_exec(*args, **kwargs):
                raise PermissionError("subprocess diblokir sandbox PyVenture")

            _posixsubprocess.fork_exec = fork_exec
            del fork_exec
        except ImportError:
            pass
        blocked_modules |= {"_posixsubprocess"}
    blocked_modules = frozenset(blocked_modules)
    write_events = frozenset({
        "os.remove", "os.rmdir", "os.mkdir", "os.rename", "os.chmod", "os.chown",
        "os.chflags", "os.link", "os.symlink", "os.truncate", "os.utime",
        "os.setxattr", "os.removexattr", "shutil.chown",
    })
    read_events = frozenset({"os.listdir", "os.scandir", "os.listxattr", "os.getxattr"})
    path_types = tuple({pathlib.PurePosixPath, pathlib.PureWindowsPath, pathlib.PosixPath, pathlib.WindowsPath, pathlib.Path})
    osmod = sys.modules["nt" if os.name == "nt" else "posix"]
    normpath = getattr(osmod, "_path_normpath", os.path.normpath)
    write_flags = os.O_WRONLY | os.O_RDWR | os.O_APPEND | os.O_CREAT | os.O_TRUNC

    def hook(event, args, *,
             run_dir=run_dir, read_roots=tuple(read_roots), sep=os.sep,
             blocked_exact=blocked_exact, blocked_prefix=blocked_prefix,
             blocked_modules=blocked_modules, write_events=write_events,
             read_events=read_events, write_flags=write_flags,
             path_types=path_types, purepath_fspath=pathlib.PurePath.__fspath__,
             purepath_str=pathlib.PurePath.__str__, normpath=normpath,
             fspath=osmod.fspath,
             type=type, str=str, bytes=bytes, int=int, len=len, any=any,
             PermissionError=PermissionError):

        def deny(what):
            raise PermissionError(what + " diblokir sandbox PyVenture")

        def allowed(path, write):
            # path -> str absolut yang sudah dinormalisasi; tipe aneh ditolak
            # (objek dengan __fspath__ buatan sendiri bisa berbohong).
            t = type(path)
            if t is int or path is None:
                return True  # file descriptor yang sudah terbuka / folder kerja
            if t in path_types:
                if t.__fspath__ is not purepath_fspath or t.__str__ is not purepath_str:
                    return False
                path = fspath(path)
                t = type(path)
            if t is bytes:
                path = bytes.decode(path, "utf-8", "surrogateescape")
            elif t is not str:
                return False
            if "\x00" in path:
                return False
            # "/" juga absolut di Windows (akar drive), bukan relatif ke folder kerja.
            if not str.startswith(path, (sep, "/")) and not (len(path) > 1 and path[1] == ":"):
                path = run_dir + sep + path
            path = normpath(path)
            roots = (run_dir,) if write else read_roots
            for r in roots:
                if path == r or str.startswith(path, r + sep):
                    return True
            return False

        if event in blocked_exact or str.startswith(event, blocked_prefix):
            deny(event)
        elif event == "open":
            path, mode, flags = args[0], args[1], args[2]
            write = (type(mode) is str and any(c in mode for c in "wax+")) or (
                type(flags) is int and flags & write_flags != 0)
            if not allowed(path, write):
                deny("akses file " + (str(path) if type(path) in (str, bytes) else "ini"))
        elif event in read_events:
            if len(args) and not allowed(args[0], False):
                deny("membaca folder ini")
        elif event in write_events:
            for a in args:
                if type(a) in (str, bytes) or type(a) in path_types:
                    if not allowed(a, True):
                        deny("mengubah file di luar folder kerja")
        elif event == "import":
            if args[0] in blocked_modules:
                deny("modul " + args[0])

    sys.addaudithook(hook)
    del hook

    # ---------- 3. jalankan kode user ----------
    # Mode fungsi: argumen ke-3 = ekspresi pemanggilan dari data soal, mis. "ganjil_genap(4)".
    # Setelah kode user selesai, ekspresi itu dievaluasi dan nilai return-nya (bentuk kanonik)
    # ditulis di akhir stdout setelah penanda RETURN_MARK. Nilai yang diharapkan TIDAK pernah ada
    # di proses ini, jadi kode user tidak bisa mencontek jawabannya.
    call = sys.argv[3] if len(sys.argv) > 3 else ""
    sys.argv = ["main.py"]
    user_globals = {"__name__": "__main__", "__file__": os.path.join(run_dir, "main.py"),
                    "__builtins__": __builtins__}

    def report(e):
        # Buang frame sandbox ("<string>") dan ekspresi test ("<test>") dari traceback.
        te = traceback.TracebackException(type(e), e, e.__traceback__)
        te.stack = traceback.StackSummary.from_list(
            [f for f in te.stack if f.filename not in ("<string>", "<test>")])
        sys.stderr.write("".join(te.format()))

    try:
        code = compile(source, "main.py", "exec")
    except SyntaxError as e:
        traceback.print_exception(type(e), e, None)
        sys.exit(1)
    try:
        exec(code, user_globals)
    except SystemExit:
        if not call:
            raise
        # Mode fungsi: exit() di level modul tidak menghentikan penilaian fungsi.
    except BaseException as e:
        report(e)
        sys.exit(1)
    if not call:
        return

    expr = compile(call, "<test>", "eval")  # data soal (tepercaya); error di sini = soal rusak
    try:
        result = eval(expr, user_globals)
    except NameError as e:
        name = getattr(e, "name", None)
        tb = e.__traceback__
        while tb.tb_next is not None:
            tb = tb.tb_next
        # Nama tidak ditemukan langsung di ekspresi test (bukan di dalam kode user).
        if name and name not in user_globals and tb.tb_frame.f_code.co_filename == "<test>":
            sys.stderr.write("NameError: fungsi '%s' belum dibuat. Pastikan nama fungsinya sama "
                             "persis dengan yang diminta soal.\n" % name)
        else:
            report(e)
        sys.exit(1)
    except SystemExit:
        sys.stderr.write("SystemExit: fungsi memanggil exit() sebelum me-return nilai.\n")
        sys.exit(1)
    except BaseException as e:
        report(e)
        sys.exit(1)

    text = canonical(result)
    try:
        sys.stdout.flush()
    except Exception:
        pass
    os.write(1, RETURN_MARK + text.encode("utf-8", "backslashreplace") + b"\n")


RETURN_MARK = b"\x00PYV-RETURN\x00"


def canonical(v, depth=0):
    """Bentuk teks baku nilai return, supaya bisa dibandingkan persis sebagai string:
    dict/set diurutkan, float dibulatkan 6 desimal, 5.0 dianggap sama dengan 5."""
    if depth > 40:
        return "<terlalu dalam>"
    d = depth + 1
    if v is None or isinstance(v, bool):
        return "True" if v is True else "False" if v is False else "None"
    if isinstance(v, int):
        return int.__repr__(int(v))
    if isinstance(v, float):
        v = float(v)
        if v != v or v in (float("inf"), float("-inf")):
            return float.__repr__(v)
        if v.is_integer():
            return int.__repr__(int(v))
        return float.__repr__(round(v, 6))
    if isinstance(v, str):
        return str.__repr__(str(v))
    if isinstance(v, list):
        return "[" + ", ".join(canonical(x, d) for x in v) + "]"
    if isinstance(v, tuple):
        inner = ", ".join(canonical(x, d) for x in v)
        return "(" + inner + ("," if len(v) == 1 else "") + ")"
    if isinstance(v, dict):
        items = sorted((canonical(k, d), canonical(x, d)) for k, x in v.items())
        return "{" + ", ".join(k + ": " + x for k, x in items) + "}"
    if isinstance(v, (set, frozenset)):
        if not v:
            return "set()"
        return "{" + ", ".join(sorted(canonical(x, d) for x in v)) + "}"
    return "<" + type(v).__name__ + ">"


_pyv_main()
