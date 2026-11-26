#!/bin/sh
# 容器启动入口：把环境变量翻译成 tools/serve.py 的命令行参数
set -e

ARGS="--host 0.0.0.0 --port ${PORT:-8823}"

[ -n "${LLM_TARGET:-}" ] && ARGS="$ARGS --target $LLM_TARGET"
[ -n "${LLM_MODEL:-}"  ] && ARGS="$ARGS --model $LLM_MODEL"

# Key 优先用挂载的文件（tools/.llm_key 未入库），其次用环境变量
if [ -f /app/tools/.llm_key ]; then
  ARGS="$ARGS --key-file /app/tools/.llm_key"
elif [ -n "${LLM_KEY:-}" ]; then
  ARGS="$ARGS --key $LLM_KEY"
fi

# 离线语音：挂了模型目录就启用，否则退回浏览器识别
if [ -d "${ASR_MODEL_DIR:-/app/tools/asr}" ] && \
   ls "${ASR_MODEL_DIR:-/app/tools/asr}" 2>/dev/null | grep -q .; then
  ARGS="$ARGS --asr-model ${ASR_MODEL_DIR:-/app/tools/asr}"
else
  ARGS="$ARGS --no-asr"
fi

echo "启动参数：$ARGS"

# 语音合成自检：能把问题暴露在日志里，不用等用户在页面上发现"声音不对"
if python -c "import importlib.util,sys; sys.exit(0 if importlib.util.find_spec('edge_tts') else 1)" 2>/dev/null; then
  echo "语音合成：edge-tts 已安装（/tts 可用，页面用真人音色）"
else
  echo "语音合成：**未安装 edge-tts**，/tts 会返回 503，页面自动回落浏览器合成音（机械音）"
fi

exec python tools/serve.py $ARGS
