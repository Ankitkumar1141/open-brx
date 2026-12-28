"""scripts/agent-watch.py: it names a subagent that missed the end of its job, and stays quiet for a healthy one."""
from __future__ import annotations

import importlib.util
import os
import tempfile
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "agent-watch.py"
_spec = importlib.util.spec_from_file_location("agent_watch", SCRIPT)
assert _spec and _spec.loader
watch = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(watch)

NOW = 1_000_000.0


def _scan(output: str, *, spoke_ago: float, wrote_ago: float, ignore=frozenset()) -> list[str]:
    """One agent `lane` with one job `b1`: what the watcher says at NOW."""
    with tempfile.TemporaryDirectory() as d:
        agent, job = Path(d) / "agent-alane-0123456789abcdef.jsonl", Path(d) / "b1.output"
        agent.write_text("Command running in background with ID: b1. Output is being written to")
        job.write_text(output)
        os.utime(agent, (NOW - spoke_ago, NOW - spoke_ago))
        os.utime(job, (NOW - wrote_ago, NOW - wrote_ago))
        return watch.scan(Path(d), Path(d), NOW, grace=120, silent=2700, ignore=ignore)


def test_a_job_that_ended_with_no_wake_up_is_a_stall():
    for end in ("[exited with code 0]\n", "[exited with code 1]\n", "[killed]\n"):
        assert _scan("ok\n" + end, spoke_ago=900, wrote_ago=300) == ["STALL lane: job b1 ended 5 min ago and the agent has not woken"], end


def test_a_healthy_agent_is_quiet():
    done = "[exited with code 0]\n"
    assert _scan(done, spoke_ago=200, wrote_ago=300) == []       # it woke and wrote after the job
    assert _scan(done, spoke_ago=900, wrote_ago=60) == []        # still inside the grace time
    assert _scan("test 4 ok\n", spoke_ago=900, wrote_ago=600) == []   # the job still runs
    assert _scan(done, spoke_ago=900, wrote_ago=300, ignore=frozenset({"b1"})) == []


def test_a_running_job_with_no_output_for_a_long_time_is_named():
    assert _scan("test 4 ok\n", spoke_ago=5000, wrote_ago=3600) == ["SILENT lane: job b1 has printed nothing for 60 min"]
