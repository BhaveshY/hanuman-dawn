#!/usr/bin/env python3
"""Serialize local game and art checks on the shared M4."""
import fcntl, os, sys, pathlib
root = pathlib.Path(__file__).resolve().parents[1]
lock = root / ".cache" / "dawn-test.lock"
lock.parent.mkdir(exist_ok=True)
if not sys.argv[1:]:
    raise SystemExit("Pass a command and its arguments")
file = open(lock, 'a')
fcntl.flock(file, fcntl.LOCK_EX)
os.set_inheritable(file.fileno(), True)
command = sys.argv[1:]
# Coordinate with the sibling project only on machines that have both.
slot = root.parent / 'hanuman-heart-of-the-wind' / 'tools' / 'browser-slot.mjs'
if command[0] == '--browser':
    command = command[1:]
    if slot.is_file():
        command = ['node', str(slot), '--', *command]
os.execvp(command[0], command)
