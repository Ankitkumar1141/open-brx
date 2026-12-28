#!/usr/bin/env python3
"""Exit when a Claude Code subagent missed the end of its own background job.

Claude Code queues a subagent's "your job ended" notice on the main session, and the queue does not move while the main
session is idle. On 2026-12-27 a review ended at 17:15 and its agent woke at 20:14. A background job that the MAIN
session owns does wake it, so run this file as one: its exit is the alarm. Wake the named agent, then start it again.

    python3 scripts/agent-watch.py [--ignore <job id>...]     (from the main session, in the background)

STALL: the job ended and its agent has written nothing since. SILENT: the job still runs but has printed nothing for a
long time (it can be healthy: look before you stop it). `--ignore` skips the jobs of agents that are finished.
It only reads files. Exit 0 with one line per job, 2 when it cannot find the session.
"""
from __future__ import annotations

import argparse
import os
import re
import sys
import time
from pathlib import Path

STARTED = re.compile(rb"running in background with ID: ([a-z0-9]+)")
ENDED = (b"[exited with code", b"[killed]")
AGENT = re.compile(r"^agent-a?|-[0-9a-f]{16}$")
MAX_AGE_S = 6 * 3600          # an agent older than this belongs to finished work


def has_ended(output: Path) -> bool:
    with output.open("rb") as f:
        f.seek(max(0, output.stat().st_size - 300))
        tail = f.read()
    return any(mark in tail for mark in ENDED)


def scan(subagents: Path, tasks: Path, now: float, *, grace: float, silent: float, ignore: frozenset[str] = frozenset()) -> list[str]:
    """One line for each job whose agent needs a look."""
    lines = []
    for transcript in subagents.glob("agent-*.jsonl"):
        spoke = transcript.stat().st_mtime
        if now - spoke > MAX_AGE_S:
            continue
        who = AGENT.sub("", transcript.stem)
        for job in {m.decode() for m in STARTED.findall(transcript.read_bytes())} - ignore:
            output = tasks / f"{job}.output"
            if not output.exists():
                continue
            wrote = output.stat().st_mtime
            if has_ended(output):
                if wrote > spoke and now - wrote > grace:
                    lines.append(f"STALL {who}: job {job} ended {int((now - wrote) / 60)} min ago and the agent has not woken")
            elif now - max(wrote, spoke) > silent:
                lines.append(f"SILENT {who}: job {job} has printed nothing for {int((now - wrote) / 60)} min")
    return sorted(lines)


def find_session(session_id: str) -> tuple[Path, Path] | None:
    """The session's subagent folder and task folder, from its id."""
    found = list((Path.home() / ".claude" / "projects").glob(f"*/{session_id}.jsonl")) if session_id else []
    if not found:
        return None
    transcript = found[0]
    return transcript.with_suffix("") / "subagents", Path(f"/tmp/claude-{os.getuid()}") / transcript.parent.name / session_id / "tasks"


def main(argv: list[str]) -> int:
    p = argparse.ArgumentParser(description="Exit when a subagent missed the end of its background job.")
    p.add_argument("--session", default=os.environ.get("CLAUDE_CODE_SESSION_ID", ""))
    p.add_argument("--grace", type=float, default=120, help="seconds an agent has to wake up (120)")
    p.add_argument("--silent", type=float, default=2700, help="seconds a running job may print nothing (2700)")
    p.add_argument("--every", type=float, default=20)
    p.add_argument("--ignore", nargs="*", default=[], metavar="JOB")
    a = p.parse_args(argv)
    where = find_session(a.session)
    if where is None or not where[1].is_dir():
        print(f"agent-watch: no Claude Code session {a.session or '(CLAUDE_CODE_SESSION_ID is not set)'} with a task folder here", file=sys.stderr)
        return 2
    while True:
        lines = scan(*where, time.time(), grace=a.grace, silent=a.silent, ignore=frozenset(a.ignore))
        if lines:
            print("\n".join(lines), flush=True)
            return 0
        time.sleep(a.every)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
