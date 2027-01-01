#!/usr/bin/env python3
"""Per-process memory / CPU / energy counters for an app and all its children (macOS).

usage: procstat.py <main pid>            -> one JSON snapshot
Uses proc_pid_rusage (the same counters Activity Monitor shows), no root needed.
"""
import ctypes, json, subprocess, sys, time

lib = ctypes.CDLL('/usr/lib/libproc.dylib')
libc = ctypes.CDLL('/usr/lib/libSystem.dylib')

F = ['user_time', 'system_time', 'pkg_idle_wkups', 'interrupt_wkups', 'pageins', 'wired_size',
     'resident_size', 'phys_footprint', 'proc_start_abstime', 'proc_exit_abstime',
     'child_user_time', 'child_system_time', 'child_pkg_idle_wkups', 'child_interrupt_wkups',
     'child_pageins', 'child_elapsed_abstime', 'diskio_bytesread', 'diskio_byteswritten',
     'cpu_time_qos_default', 'cpu_time_qos_maintenance', 'cpu_time_qos_background',
     'cpu_time_qos_utility', 'cpu_time_qos_legacy', 'cpu_time_qos_user_initiated',
     'cpu_time_qos_user_interactive', 'billed_system_time', 'serviced_system_time',
     'logical_writes', 'lifetime_max_phys_footprint', 'instructions', 'cycles',
     'billed_energy', 'serviced_energy', 'interval_max_phys_footprint', 'runnable_time']


class RU(ctypes.Structure):
    _fields_ = [('uuid', ctypes.c_uint8 * 16)] + [(n, ctypes.c_uint64) for n in F]


class TB(ctypes.Structure):
    _fields_ = [('numer', ctypes.c_uint32), ('denom', ctypes.c_uint32)]


tb = TB()
libc.mach_timebase_info(ctypes.byref(tb))
NS = tb.numer / tb.denom


def rusage(pid):
    r = RU()
    if lib.proc_pid_rusage(pid, 4, ctypes.byref(r)) != 0:
        return None
    return {
        'cpu_s': (r.user_time + r.system_time) * NS / 1e9,
        'mem_mb': r.phys_footprint / 1048576,
        'peak_mb': r.lifetime_max_phys_footprint / 1048576,
        'rss_mb': r.resident_size / 1048576,
        'wakeups': r.pkg_idle_wkups + r.interrupt_wkups,
        'energy_j': r.billed_energy / 1e9,
        'written_mb': r.diskio_byteswritten / 1048576,
    }


def tree(root):
    out = subprocess.run(['ps', '-axo', 'pid=,ppid=,command='], capture_output=True, text=True).stdout
    rows = []
    for ln in out.splitlines():
        p = ln.split(None, 2)
        if len(p) == 3:
            rows.append((int(p[0]), int(p[1]), p[2]))
    keep, grew = {root}, True
    while grew:
        grew = False
        for pid, ppid, _ in rows:
            if ppid in keep and pid not in keep:
                keep.add(pid)
                grew = True
    return [(pid, cmd) for pid, _, cmd in rows if pid in keep]


def kind(cmd, pid, root):
    if pid == root:
        return 'main'
    for k, tag in (('--type=renderer', 'renderer'), ('--type=gpu-process', 'gpu')):
        if k in cmd:
            return tag
    if 'network.mojom' in cmd:
        return 'network'
    if 'storage.mojom' in cmd:
        return 'storage'
    return 'utility' if '--type=' in cmd else 'other'


def snap(root):
    procs = []
    for pid, cmd in tree(root):
        r = rusage(pid)
        if r:
            procs.append({'pid': pid, 'kind': kind(cmd, pid, root), **r})
    return {'t': time.time(), 'procs': procs}


if __name__ == '__main__':
    print(json.dumps(snap(int(sys.argv[1]))))
