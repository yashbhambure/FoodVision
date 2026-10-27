"""
backend/server_utils.py
========================
Diagnostic and port-binding safety utilities for FoodVision AI.
Detects existing server instances on target host:port, prevents duplicate
Uvicorn startup conflicts, and safely identifies occupying processes on Windows/Linux.
"""

import json
import logging
import os
import socket
import subprocess
import urllib.error
import urllib.request
from typing import Optional, Tuple

logger = logging.getLogger("foodvision.server")


def get_pid_listening_on_port(port: int = 8000) -> Optional[int]:
    """
    Finds the Process ID (PID) currently listening on the specified TCP port.
    Supports Windows (via netstat) and POSIX systems.
    """
    if os.name == "nt":
        try:
            output = subprocess.check_output(
                ["netstat", "-ano", "-p", "tcp"],
                stderr=subprocess.DEVNULL,
                text=True,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
            for line in output.splitlines():
                parts = line.strip().split()
                if len(parts) >= 5 and parts[0].upper() == "TCP":
                    local_addr = parts[1]
                    state = parts[3].upper()
                    pid_str = parts[4]
                    if local_addr.endswith(f":{port}") and state == "LISTENING":
                        return int(pid_str)
        except Exception as e:
            logger.debug("Failed to query netstat on Windows: %s", e)
    else:
        try:
            output = subprocess.check_output(
                ["lsof", "-ti", f":{port}"],
                stderr=subprocess.DEVNULL,
                text=True,
            )
            pids = output.strip().split()
            if pids:
                return int(pids[0])
        except Exception:
            pass
    return None


def get_process_name_by_pid(pid: int) -> str:
    """Resolves the executable process name for a given PID without external dependencies."""
    if os.name == "nt":
        try:
            output = subprocess.check_output(
                ["tasklist", "/FI", f"PID eq {pid}", "/FO", "CSV", "/NH"],
                stderr=subprocess.DEVNULL,
                text=True,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
            lines = [l.strip() for l in output.strip().splitlines() if l.strip()]
            if lines and lines[0].startswith('"'):
                # Format: "python.exe","15804","Console","1","45,200 K"
                return lines[0].split('","')[0].replace('"', '')
        except Exception:
            pass
    else:
        try:
            with open(f"/proc/{pid}/comm", "r", encoding="utf-8") as f:
                return f.read().strip()
        except Exception:
            pass
    return "Unknown"


def is_foodvision_health_responding(host: str = "127.0.0.1", port: int = 8000, timeout: float = 1.5) -> bool:
    """
    Checks if an existing, healthy FoodVision AI FastAPI instance is actively responding
    on the specified host:port.
    """
    url = f"http://{host}:{port}/api/health"
    try:
        req = urllib.request.Request(url, headers={"Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if resp.status == 200:
                data = json.loads(resp.read().decode("utf-8"))
                return (
                    isinstance(data, dict)
                    and data.get("status") == "ok"
                    and data.get("model_loaded") is True
                    and "architecture" in data
                )
    except Exception:
        pass
    return False


def check_port_conflict(host: str = "127.0.0.1", port: int = 8000) -> Optional[dict]:
    """
    Checks if host:port can be bound by a new server instance.
    Returns None if the port is completely free to bind.
    Returns a diagnostic dictionary if the port is occupied.
    """
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        s.bind((host, port))
        s.close()
        return None
    except OSError:
        pass
    finally:
        try:
            s.close()
        except Exception:
            pass

    pid = get_pid_listening_on_port(port)
    pname = get_process_name_by_pid(pid) if pid else "Unknown"
    is_fv = is_foodvision_health_responding(host, port)

    return {
        "occupied": True,
        "host": host,
        "port": port,
        "pid": pid,
        "process_name": pname,
        "is_foodvision_api": is_fv,
    }


def kill_process_by_pid(pid: int) -> bool:
    """Safely terminates a process by PID on Windows or POSIX."""
    if not pid or pid <= 4:
        return False
    try:
        if os.name == "nt":
            subprocess.run(
                ["taskkill", "/F", "/PID", str(pid)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=True,
            )
        else:
            os.kill(pid, 9)
        return True
    except Exception as e:
        logger.warning("Could not terminate PID %s: %s", pid, e)
        return False


def assert_single_server_startup(host: str = "127.0.0.1", port: int = 8000, auto_reclaim: bool = True) -> None:
    """
    Validates that no server instance is currently occupying host:port before starting.
    If auto_reclaim is True (default) and port is occupied, automatically terminates
    the existing occupant process (e.g. previous background python.exe server) so the server
    always binds cleanly without requiring manual taskkill commands.
    """
    import time

    conflict = check_port_conflict(host, port)
    if conflict:
        pid = conflict.get("pid")
        if auto_reclaim and pid:
            print(f"[FoodVision Port Manager] Port {port} is currently occupied by PID {pid} ({conflict['process_name']}). Auto-reclaiming port...")
            kill_process_by_pid(pid)
            for _ in range(30):
                time.sleep(0.1)
                if not check_port_conflict(host, port):
                    print(f"[FoodVision Port Manager] Port {port} successfully reclaimed and ready.")
                    return

        pid_info = f"PID {conflict['pid']} ({conflict['process_name']})" if conflict['pid'] else "an existing process"
        status_note = (
            "A healthy FoodVision AI server is already active on this port."
            if conflict["is_foodvision_api"]
            else "Another process is occupying this port."
        )
        msg = (
            f"\n{'='*75}\n"
            f"[ERROR] PORT BINDING CONFLICT: Cannot bind on address ('{host}', {port})\n"
            f"Port {port} is already occupied by {pid_info}.\n"
            f"Status: {status_note}\n"
            f"{'-'*75}\n"
            f"Only one server instance may bind to this address.\n"
            f"Duplicate startup aborted. To restart or replace the server, terminate the existing process first:\n"
        )
        if conflict["pid"]:
            msg += f"  PowerShell: Stop-Process -Id {conflict['pid']}\n"
            msg += f"  CMD:        taskkill /F /PID {conflict['pid']}\n"
        msg += f"  Or restart automatically with: python app.py --restart\n"
        msg += f"{'='*75}\n"
        print(msg)
        raise OSError(
            10048,
            f"error while attempting to bind on address ('{host}', {port}): "
            f"only one usage of each socket address is normally permitted (occupied by {pid_info})"
        )
