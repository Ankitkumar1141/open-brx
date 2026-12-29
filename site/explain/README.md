# The explainer videos

Six short narrated videos, each for a viewer with no context who watches once:

| Video | Page | The ideas |
| --- | --- | --- |
| `platform` | `/platform` | The phone on the gun shows your game. The laptop sets it up, then gets out of the way. |
| `manual` | `/manual` | The answers are in one place. Nothing goes in until it is confirmed. |
| `setup` | `/docs/host` | The same code on every part of a set. One Wi-Fi, with no internet. The phones run the game. |
| `host` | `/docs/host` | Three steps: get connected, pick a game, start. Then leave the laptop. |
| `weapons` | `/arsenal` | Each weapon needs a number of hits, and each one has a catch. No weapon is best. |
| `mcp` | `/` (section brx-mcp) | You ask an AI assistant in normal words, and it works the gun. A factory reset is blocked. |

Each video has one large-type moment (`big` in `scripts.mjs`). Keep it to one.

## Build

You need ffmpeg, a built `app/www/` and a built `webapp/mc/dist/`, and the voice (see below).

```sh
node site/explain/build.mjs --stills          # three frames per spoken line, about 30 s
node site/explain/build.mjs                   # all six videos, about 3 minutes each
node site/explain/build.mjs manual            # one video
```

The output goes to the ignored folder `site/explain/out/`. To publish a video, copy its three files
(`explain-<id>.mp4`, `explain-<id>-poster.jpg`, `explain-<id>.json`) to `site/media/`. The site build fails when
they come from different renders. All six videos add about 18 MB to the git history, so publish a render only
when a video changes.

## The files

- `scripts.mjs`: the words, and the `claims` that the build looks for in the docs. When a page stops saying
  what a video says, the render and the site tests fail. Then change the words and render again.
- `scenes.mjs`: the picture for each line. `at('p4', 0.5)` is the middle of spoken line `p4`.
- `stage.html` and `stage.mjs`: the canvas (1920 by 1080). `seek(t)` draws any moment without a clock.
- `capture.mjs`: takes the real screens (Mission Control `?mock`, the phone HUD, the manual).
  The phone and laptop screens show demo players. The chats in the `mcp` video are examples, and the video says so.
- `narrate.py` and `build.mjs`: the speech, the timing, the frames and the encoding.

## The voice

The voice is [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), which runs on your computer.
Install it once:

```sh
mkdir -p ~/.local/share/brx-voice && cd ~/.local/share/brx-voice
python3 -m venv venv && venv/bin/pip install kokoro-onnx soundfile
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
```

`EXPLAIN_VOICE_DIR` points to another folder. `--voice=bm_george` uses another voice.
