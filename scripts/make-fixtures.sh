#!/bin/sh
# Author: David Ralph
# Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
# Note: AI utilised for logic scaffolding and structural prototyping.
# Final implementation, refactoring, and debugging performed by the author.
set -e
cd "$(dirname "$0")/../test/fixtures"
ff() { ffmpeg -loglevel error -y "$@"; }

ff -f lavfi -i color=white:s=1x1 -frames:v 1 pixel.png                                      # 1x1 white PNG
ff -f lavfi -i color=white:s=2x2 -frames:v 1 photo.jpg                                      # 2x2 white JPEG
ff -f lavfi -i sine=frequency=440:sample_rate=22050:duration=0.2 -ac 2 stereo.flac          # stereo FLAC at 22.05 kHz
ff -f lavfi -i sine=frequency=440:duration=0.2 -c:a libopus tone.opus                       # Ogg Opus
ff -f lavfi -i color=red:s=16x16:d=1 -pix_fmt yuv420p clip.mp4                              # 1 s red square, no audio
