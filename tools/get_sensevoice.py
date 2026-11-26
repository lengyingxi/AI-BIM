#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
一键下载开源高精度离线中文语音模型到 tools/asr/ 目录（跨平台：Windows / macOS / Linux）。

默认模型：阿里通义 SenseVoiceSmall INT8（via k2-fsa/sherpa-onnx，纯 ONNX 推理，无需 PyTorch）：
  - 开源仓库：https://github.com/QwenAudio/SenseVoice
  - 推理引擎：https://github.com/k2-fsa/sherpa-onnx
  - 特点：中英混合识别（MRI / CT / ICU / 401 / 1.5米）、内置 ITN 自动数字规整、CPU 毫秒级响应。

用法：
    python tools/get_sensevoice.py                 # 默认下载 SenseVoiceSmall INT8（推荐，约 156MB）
    python tools/get_sensevoice.py --model paraformer   # 可选：下载阿里 Paraformer-zh INT8
"""
import argparse
import os
import sys
import tarfile
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASR_DIR = os.path.join(ROOT, 'tools', 'asr')

MODELS = {
    'sensevoice': {
        'folder': 'sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17',
        'filename': 'sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17.tar.bz2',
        'urls': [
            'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17.tar.bz2',
            'https://gh-proxy.com/https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17.tar.bz2',
            'https://hf-mirror.com/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17/resolve/main/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17.tar.bz2',
        ],
    },
    'paraformer': {
        'folder': 'sherpa-onnx-paraformer-zh-2023-09-14',
        'filename': 'sherpa-onnx-paraformer-zh-2023-09-14.tar.bz2',
        'urls': [
            'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-paraformer-zh-2023-09-14.tar.bz2',
            'https://gh-proxy.com/https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-paraformer-zh-2023-09-14.tar.bz2',
        ],
    },
}


def download(url, dst):
    print(f'正在下载：{url}')
    req = urllib.request.Request(url, headers={'User-Agent': 'AI-BIM-ASR-Installer/1.0'})
    with urllib.request.urlopen(req, timeout=60) as resp:
        total = int(resp.headers.get('Content-Length') or 0)
        got = 0
        with open(dst, 'wb') as f:
            while True:
                chunk = resp.read(256 * 1024)
                if not chunk:
                    break
                f.write(chunk)
                got += len(chunk)
                if total > 0:
                    pct = got * 100.0 / total
                    sys.stdout.write(f'\r  进度：{got / 1048576:.1f} / {total / 1048576:.1f} MB ({pct:.1f}%)')
                    sys.stdout.flush()
    print()
    return os.path.getsize(dst) > 1024 * 1024


def main():
    ap = argparse.ArgumentParser(description='下载 AI-BIM 高精度中文离线语音模型')
    ap.add_argument('--model', choices=['sensevoice', 'paraformer'], default='sensevoice',
                    help='选择模型：sensevoice（默认推荐）或 paraformer')
    ap.add_argument('--url', default='', help='自定义模型压缩包下载地址（可选）')
    args = ap.parse_args()

    os.makedirs(ASR_DIR, exist_ok=True)
    meta = MODELS[args.model]
    target_dir = os.path.join(ASR_DIR, meta['folder'])
    if os.path.isdir(target_dir) and os.path.isfile(os.path.join(target_dir, 'tokens.txt')):
        print(f'模型已就绪：{target_dir}')
        return 0

    archive = os.path.join(ASR_DIR, meta['filename'])
    urls = ([args.url] if args.url else []) + meta['urls']
    ok = False
    for u in urls:
        try:
            if download(u, archive):
                ok = True
                break
        except Exception as e:
            print(f'  源不可用（{e}），尝试下一个镜像源...')
    if not ok:
        print('下载失败，请检查网络或手动下载压缩包并解压到 tools/asr/ 目录：')
        print('  ' + meta['urls'][0])
        return 1

    print(f'正在解压到 {ASR_DIR} ...')
    with tarfile.open(archive, 'r:bz2') as tf:
        tf.extractall(ASR_DIR)
    try:
        os.remove(archive)
    except OSError:
        pass

    if os.path.isfile(os.path.join(target_dir, 'tokens.txt')):
        print(f'安装完成！模型目录：{target_dir}')
        print('现在运行 python tools/serve.py 即可自动启用高精度 SenseVoiceSmall / Paraformer-zh 语音识别。')
        return 0
    print('解压完成，但未在预期目录找到 tokens.txt，请检查 tools/asr/ 内容。')
    return 1


if __name__ == '__main__':
    sys.exit(main())
