"""Rehearse tenant database restores in temporary storage."""
import gzip
import json
import os
import pathlib
import re
import shutil
import sqlite3
import stat
import subprocess
import sys
import tempfile
import time
from contextlib import closing

MAX_BYTES = 256 * 1024 * 1024


def backup_source(base, directory, suffixes, label):
    root = pathlib.Path(base).resolve(strict=True)
    backups = (root / directory).resolve(strict=True)
    if not backups.is_relative_to(root) or not backups.is_dir():
        raise ValueError("Backup directory must be inside the application")
    files = []
    for position, path in enumerate(backups.iterdir()):
        if position >= 4000:
            raise ValueError("Backup directory has more than 4000 entries")
        if path.name.endswith(suffixes) and not path.is_symlink() and path.is_file():
            files.append(path)
    if not files:
        raise ValueError(f"No standalone {label} backup found")
    return max(files, key=lambda path: path.stat().st_mtime)


def unpack_backup(source, destination):
    flags = os.O_RDONLY | getattr(os, 'O_NOFOLLOW', 0) | getattr(os, 'O_NONBLOCK', 0) | getattr(os, 'O_BINARY', 0)
    with os.fdopen(os.open(source, flags), "rb") as raw:
        meta = os.fstat(raw.fileno())
        if not stat.S_ISREG(meta.st_mode):
            raise ValueError("Backup is not a regular file")
        with (gzip.GzipFile(fileobj=raw) if source.name.endswith(".gz") else raw) as reader, destination.open("xb") as writer:
            remaining = MAX_BYTES
            while chunk := reader.read(1024 * 1024):
                remaining -= len(chunk)
                if remaining < 0:
                    raise ValueError("Restored backup exceeds 256 MiB")
                writer.write(chunk)
    return int(meta.st_mtime)


def check_tables(required, table_names):
    missing = set(required) - table_names
    if missing:
        raise ValueError("Required tables missing: " + ", ".join(sorted(missing)))


def drill(base, directory, required):
    source = backup_source(base, directory, (".sqlite", ".sqlite.gz"), "SQLite")
    with tempfile.TemporaryDirectory(prefix="resman-restore-") as tmp:
        destination = pathlib.Path(tmp) / "restored.sqlite"
        backup_at = unpack_backup(source, destination)
        with closing(sqlite3.connect(destination.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
            if db.execute("PRAGMA quick_check").fetchone() != ("ok",):
                raise ValueError("SQLite integrity check failed")
            table_names = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            check_tables(required, table_names)
        return {"ok": True, "engine": "sqlite", "backup": source.name[:180], "backup_at": backup_at, "tables": len(table_names)}


def mariadb_tools():
    daemon = shutil.which("mariadbd") or shutil.which("mysqld")
    client = shutil.which("mariadb")
    if daemon and client:
        basedir = pathlib.Path(daemon).resolve().parent.parent
        installer = shutil.which("mariadb-install-db")
        if not installer:
            installer = next((str(path) for folder in ("scripts", "bin") if os.access(
                path := basedir / folder / "mariadb-install-db", os.X_OK)), None)
        if installer:
            return basedir, daemon, client, installer
    raise ValueError("The host needs MariaDB server, client and mariadb-install-db for SQL restore drills")


def run_sql(client, command, **kwargs):
    return subprocess.run([*client, *command], stderr=subprocess.DEVNULL, check=True, timeout=25, **kwargs)


def check_server_ready(server, client):
    deadline = time.monotonic() + 25
    while server.poll() is None and time.monotonic() < deadline:
        check = subprocess.run([*client, "-e", "SELECT 1"], stdout=subprocess.DEVNULL,
                               stderr=subprocess.DEVNULL, timeout=3)
        if check.returncode == 0:
            return
        time.sleep(0.5)
    raise ValueError("Temporary MariaDB server did not start")


def drill_sql(base, directory, required, schema):
    if not re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]{0,63}', schema) or schema.lower() in {
        'mysql', 'sys', 'performance_schema', 'information_schema',
    }:
        raise ValueError("Enter a non-system SQL database name")
    source = backup_source(base, directory, (".sql", ".sql.gz"), "SQL")
    basedir, daemon, client_bin, installer = mariadb_tools()
    with tempfile.TemporaryDirectory(prefix="resman-restore-", dir="/tmp") as directory:
        work = pathlib.Path(directory)
        data = work / "data"
        sql = work / "backup.sql"
        backup_at = unpack_backup(source, sql)
        subprocess.run([installer, "--no-defaults", f"--basedir={basedir}", f"--datadir={data}",
                        "--skip-test-db", "--auth-root-authentication-method=normal"], timeout=25, check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        sock = work / "db.sock"
        client = [client_bin, "--no-defaults", "--protocol=socket", f"--socket={sock}", "--user=root",
                  "--connect-timeout=2", "--local-infile=0", "--batch", "--skip-column-names", "--binary-mode"]
        with subprocess.Popen([daemon, "--no-defaults", f"--basedir={basedir}", f"--datadir={data}",
                               f"--socket={sock}", f"--pid-file={work / 'db.pid'}", f"--tmpdir={work}",
                               "--skip-networking", "--skip-name-resolve", "--skip-log-bin",
                               "--event-scheduler=DISABLED", "--skip-slave-start", "--wsrep-on=OFF",
                               "--innodb-buffer-pool-size=32M", "--key-buffer-size=4M",
                               "--max-connections=10", "--local-infile=0", f"--secure-file-priv={work}"],
                              cwd=work, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as server:
            try:
                check_server_ready(server, client)
                run_sql(client, ["-e", f"CREATE DATABASE IF NOT EXISTS `{schema}`"], stdout=subprocess.DEVNULL)
                with sql.open('rb') as data_stream:
                    run_sql(client, [schema], stdin=data_stream, stdout=subprocess.DEVNULL)
                listed = run_sql(client, ["-e", "SHOW FULL TABLES WHERE Table_type='BASE TABLE'", schema],
                                 stdout=subprocess.PIPE, text=True)
                table_names = {line.split('\t', 1)[0] for line in listed.stdout.splitlines()}
                check_tables(required, table_names)
                if required:
                    statement = "CHECK TABLE " + ", ".join(f"`{table}`" for table in required)
                    checked = run_sql(client, ["-e", statement, schema], stdout=subprocess.PIPE, text=True)
                    rows = [line.split('\t') for line in checked.stdout.splitlines()]
                    if any(len(row) < 4 or row[2].lower() == "error" for row in rows) or sum(
                        row[2].lower() == "status" and row[3] == "OK" for row in rows
                    ) != len(required):
                        raise ValueError("MariaDB integrity check failed for one or more required tables")
            finally:
                server.terminate()
                try:
                    server.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    server.kill()
                    server.wait()
        return {"ok": True, "engine": "mariadb", "backup": source.name[:180], "backup_at": backup_at, "tables": len(table_names)}


if __name__ == "__main__":
    try:
        required = json.loads(sys.argv[3])
        if not isinstance(required, list) or not 1 <= len(required) <= 16 or any(
            not isinstance(table, str) or not re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]{0,63}', table) for table in required
        ):
            raise ValueError("Configure 1 to 16 valid required table names")
        args = (sys.argv[1], sys.argv[2], list(dict.fromkeys(required)))
        result = drill_sql(*args, sys.argv[5]) if sys.argv[4:5] == ['mariadb'] else drill(*args)
    except (OSError, ValueError, EOFError, sqlite3.Error, subprocess.SubprocessError) as exc:
        result = {"ok": False, "error": str(exc) if isinstance(exc, ValueError) else "Backup could not be restored into the temporary database"}
    print(json.dumps(result))
