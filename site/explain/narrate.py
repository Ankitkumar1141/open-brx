"""Speak each line of one explainer video with a local Kokoro voice.

Usage: python narrate.py <model folder> <lines.json> <out folder> <voice>
lines.json: [{"id": "p1", "text": "..."}]. Writes <id>.wav (24 kHz mono) and durations.json.
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

models, lines, out, voice = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4]
kokoro = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))
lang = "en-gb" if voice.startswith("b") else "en-us"
durations = {}
for line in json.loads(lines.read_text()):
    audio, rate = kokoro.create(line["text"], voice=voice, speed=1.0, lang=lang)
    loud = np.flatnonzero(np.abs(audio) > 0.01)      # trim the silence the model adds at both ends
    audio = audio[max(0, loud[0] - rate // 50): loud[-1] + rate // 12]
    sf.write(out / f"{line['id']}.wav", audio, rate)
    durations[line["id"]] = len(audio) / rate
(out / "durations.json").write_text(json.dumps(durations))
