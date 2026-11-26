#!/usr/bin/env bash
# 一键下载阿里开源高精度离线语音模型 SenseVoiceSmall INT8（via sherpa-onnx）
set -euo pipefail
cd "$(dirname "$0")/.."
python3 tools/get_sensevoice.py "$@"
