#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
AIbim 演示服务：静态页面 + 大模型同源转发（一次解决跨域）

为什么需要它：
    https://llmapi.siruijie.com.cn 这类网关，POST 的响应里虽然带了
    Access-Control-Allow-Origin，但浏览器发出的 OPTIONS 预检被 nginx 直接
    403 且不带跨域头 —— 浏览器在预检那一步就被拦死，页面只能看到
    "Failed to fetch"。这不是 Key 的问题，改前端也绕不过去。

做法：
    页面和转发放在同一个端口（同源），浏览器根本不发预检请求。
    页面里接口地址填 /llm/v1 即可。

用法：
    python tools/serve.py                                  # 默认转发到 siruijie 网关
    python tools/serve.py --target https://api.deepseek.com/v1
    python tools/serve.py --key sk-xxx                     # Key 放服务端，页面不用填
    python tools/serve.py --port 8823 --host 127.0.0.1

    然后浏览器打开 http://127.0.0.1:8823/
    面板：点右下角「本地理解」→ 选「本机直连」→ 测试连接

不带 --key 时，页面里填的 Key 会原样转发给上游。
"""
import argparse
import json, importlib.util
HAS_EDGE_TTS = importlib.util.find_spec('edge_tts') is not None
_TTS_CACHE = {}
_TTS_LOOP = None
_TTS_LOCK = None

def _edge_tts_synth(text):
    global _TTS_LOOP, _TTS_LOCK
    if not HAS_EDGE_TTS:
        return None
    if text in _TTS_CACHE:
        return _TTS_CACHE[text]
    import asyncio, threading, edge_tts
    if _TTS_LOCK is None:
        _TTS_LOCK = threading.Lock()
    with _TTS_LOCK:
        if _TTS_LOOP is None:
            _TTS_LOOP = asyncio.new_event_loop()
            threading.Thread(target=_TTS_LOOP.run_forever, daemon=True).start()
    async def _run():
        buf = bytearray()
        comm = edge_tts.Communicate(text, voice='zh-CN-XiaoxiaoNeural', rate='+18%')
        async for chunk in comm.stream():
            if chunk.get('type') == 'audio' and chunk.get('data'):
                buf.extend(chunk['data'])
        return bytes(buf)
    def _once():
        fut = asyncio.run_coroutine_threadsafe(_run(), _TTS_LOOP)
        # 首次合成要现连微软语音服务，实测 3~7s；给足 15s，否则第一句必超时回落浏览器音
        return fut.result(timeout=15)

    data = b''
    # 微软语音服务偶发 NoAudioReceived / TLS 握手被掐，重试一次基本都能出；
    # 两次都拿不到音频才返回空，让前端回落浏览器合成音。
    for _attempt in (1, 2):
        try:
            data = _once() or b''
        except Exception:
            data = b''
        if data and len(data) > 200:
            break
    if data and len(data) > 200:
        if len(_TTS_CACHE) > 64:
            _TTS_CACHE.pop(next(iter(_TTS_CACHE)))
        _TTS_CACHE[text] = data
    return data
import os
import ssl
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

DEFAULT_TARGET = 'https://llmapi.siruijie.com.cn/v1'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, 'web')

ARGS = None
CFG = {'model': 'qwen3.8-27b', 'hasKey': True, 'target': DEFAULT_TARGET}
MODEL_IDS = ['qwen3.8-27b']          # 网关 /models 里真实存在的模型名（挑完模型后填充）


# ---------------------------------------------------------------- 离线语音识别
# 浏览器自带的 SpeechRecognition 在 Chrome 上要连 Google、Edge 要连 Azure，
# 内网/受限网络下必然报 network 错误，且对建筑/医院专业词识别率低。
# 本机离线语音引擎优先级（全部兼容同一套 /asr/* 接口，前端零改动）：
#   1) sherpa-onnx + SenseVoiceSmall（推荐默认，阿里通义开源 https://github.com/QwenAudio/SenseVoice ）
#      纯 ONNX 推理无需 PyTorch；中英混说（MRI/CT/ICU/401/1.5米）极准，内置 ITN 数字规整，CPU 毫秒级响应。
#      一键安装：python tools/get_sensevoice.py
#   2) sherpa-onnx + Paraformer-zh 离线版（阿里达摩院开源 https://github.com/modelscope/FunASR ）
#   3) FunASR 原生 Python AutoModel（若本机已 pip install funasr，自动加载 tools/asr_hotwords.txt 原生热词增强）
#   4) sherpa-onnx 流式 zipformer（老模型兼容，支持 modified_beam_search + 热词）
#   5) vosk（Kaldi 兜底）
import re

ASR_SESS = {}
ASR_LOCK = threading.Lock()
# 解码器不是线程安全的：两个线程同时解码会直接把进程 abort。这里串行化，代价可忽略。
ASR_REC = threading.Lock()
ASR = {
    'state': 'idle', 'err': '', 'engine': '', 'model': '', 'dir': '',
    'rec': None,        # sherpa-onnx OfflineRecognizer / OnlineRecognizer
    'funasr': None,     # funasr AutoModel
    'vosk': None,       # vosk 兜底模型
    'hotwords': '',     # 空格分隔的热词字符串（供 FunASR 使用）
}

# BIM 与医院运维高频同音纠错字典（结合 SenseVoiceSmall / Paraformer 输出做定向校准）
_BIM_TYPO_MAP = (
    ('高压养仓', '高压氧舱'), ('高压氧仓', '高压氧舱'), ('高压阳仓', '高压氧舱'),
    ('核磁共震', '核磁共振'), ('核词共振', '核磁共振'), ('合磁共振', '核磁共振'),
    ('防烟楼体间', '防烟楼梯间'), ('防烟楼提间', '防烟楼梯间'), ('防延楼梯间', '防烟楼梯间'),
    ('强电配电见', '强电配电间'), ('强电配电件', '强电配电间'),
    ('弱电乔架', '弱电桥架'), ('弱电桥价', '弱电桥架'), ('弱电巧架', '弱电桥架'),
    ('暖通心风', '暖通新风'), ('暖通新峰', '暖通新风'), ('暖通兴风', '暖通新风'),
    ('给排谁', '给排水'), ('急排水', '给排水'),
    ('医用气提', '医用气体'), ('医用起体', '医用气体'),
    ('配电相', '配电箱'), ('配电厢', '配电箱'),
    ('消火栓相', '消火栓箱'), ('消防栓相', '消火栓箱'),
    ('断路其', '断路器'), ('空压级', '空压机'), ('呼吸级', '呼吸机'),
    ('手术创', '手术床'), ('无影等', '无影灯'),
    ('开个们', '开个门'), ('开个创', '开个窗'), ('拆强', '拆墙'),
    ('发门', '阀门'), ('总发', '总阀'), ('回录', '回路'), ('穿台', '窗台'),
    ('风观', '风管'), ('水观', '水管'), ('流像', '流向'),
    ('城重墙', '承重墙'), ('承重强', '承重墙'), ('内隔强', '内隔墙'),
    ('楼班', '楼板'), ('计算舒', '计算书'), ('安全西数', '安全系数'),
    ('爱西优', 'ICU'), ('西梯', 'CT'), ('核磁', '核磁'),
)

_CN_DIGIT = {'零': '0', '〇': '0', '洞': '0', '一': '1', '幺': '1', '二': '2', '两': '2',
             '三': '3', '四': '4', '五': '5', '六': '6', '七': '7', '八': '8', '九': '9'}


def _load_hotwords_file():
    hw_path = os.path.join(ROOT, 'tools', 'asr_hotwords.txt')
    if not os.path.isfile(hw_path):
        return '', ''
    words = []
    try:
        with open(hw_path, encoding='utf-8') as f:
            for line in f:
                w = line.strip()
                if w and not w.startswith('#'):
                    words.append(w)
    except Exception:
        pass
    return hw_path, ' '.join(words)


def asr_bim_fix(text):
    """BIM 医院场景后处理：去特殊标签、同音专业词纠错、口语房号/楼层/尺寸数字规整"""
    t = (text or '').strip()
    if not t:
        return ''
    # 去掉 SenseVoice 偶尔残留的情感/事件/语种标签如 <|zh|><|NEUTRAL|><|Speech|><|woitn|>
    t = re.sub(r'<\|[^|>]+\|>', '', t).strip()
    # 去掉中文字符之间多余空格，保留英文单词空格
    t = re.sub(r'(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff0-9])', '', t)
    t = re.sub(r'(?<=[0-9])\s+(?=[\u4e00-\u9fff])', '', t)
    for bad, good in _BIM_TYPO_MAP:
        if bad in t:
            t = t.replace(bad, good)
    # 房号口语三位数字：如「四零一」「三零六」「幺零二」→「401」「306」「102」
    t = re.sub(
        r'([一幺二三四五])([零〇洞一幺二三四五六七八九])([零〇洞一幺二三四五六七八九])',
        lambda m: _CN_DIGIT[m.group(1)] + _CN_DIGIT[m.group(2)] + _CN_DIGIT[m.group(3)],
        t,
    )
    # 小数尺寸：如「一点五米」「零点八米」「二点二米」→「1.5米」「0.8米」「2.2米」
    t = re.sub(
        r'([零〇一二两三四五六七八九])点([零〇一二三四五六七八九]+)(?=[米mM宽高的])',
        lambda m: _CN_DIGIT[m.group(1)] + '.' + ''.join(_CN_DIGIT[c] for c in m.group(2)),
        t,
    )
    # 楼层与回路序数：「四楼」「三层」「第两回路/第二回路」→「4楼」「3层」「第2回路」
    t = re.sub(r'([一二两三四五])([楼层])', lambda m: _CN_DIGIT[m.group(1)] + m.group(2), t)
    t = re.sub(r'第([一二两三四五六七八九])(个?回路|路|空开)', lambda m: '第' + _CN_DIGIT[m.group(1)] + m.group(2), t)
    return t.strip()


def _asr_base():
    if ARGS and getattr(ARGS, 'asr_model', '') and os.path.isdir(ARGS.asr_model):
        return ARGS.asr_model
    return os.path.join(ROOT, 'tools', 'asr')


def asr_find_sensevoice():
    """查找 sherpa-onnx SenseVoiceSmall 模型目录（含 tokens.txt + model*.onnx，目录名含 sense）"""
    base = _asr_base()
    if not os.path.isdir(base):
        return None
    hits = []
    for root, dirs, files in os.walk(base):
        depth = root.count(os.sep) - base.count(os.sep)
        if depth >= 3:
            dirs[:] = []
            continue
        if 'sense' not in os.path.basename(root).lower() and 'sense' not in root.lower():
            continue
        pick = {}
        for f in files:
            lf = f.lower()
            if lf == 'tokens.txt':
                pick['tokens'] = os.path.join(root, f)
            elif lf.endswith('.onnx') and lf.startswith('model'):
                cur = pick.get('model', '')
                if not cur or ('.int8.' in lf and '.int8.' not in cur):
                    pick['model'] = os.path.join(root, f)
        if len(pick) == 2:
            pick['dir'] = root
            hits.append(pick)
    hits.sort(key=lambda x: x['dir'])
    return hits[0] if hits else None


def asr_find_paraformer():
    """查找 sherpa-onnx Paraformer-zh 离线模型目录（含 tokens.txt + model*.onnx，目录名含 paraformer）"""
    base = _asr_base()
    if not os.path.isdir(base):
        return None
    hits = []
    for root, dirs, files in os.walk(base):
        depth = root.count(os.sep) - base.count(os.sep)
        if depth >= 3:
            dirs[:] = []
            continue
        if 'paraformer' not in root.lower():
            continue
        pick = {}
        for f in files:
            lf = f.lower()
            if lf == 'tokens.txt':
                pick['tokens'] = os.path.join(root, f)
            elif lf.endswith('.onnx') and lf.startswith('model'):
                cur = pick.get('model', '')
                if not cur or ('.int8.' in lf and '.int8.' not in cur):
                    pick['model'] = os.path.join(root, f)
        if len(pick) == 2:
            pick['dir'] = root
            hits.append(pick)
    hits.sort(key=lambda x: x['dir'])
    return hits[0] if hits else None


def asr_find_sherpa():
    """找一个 sherpa-onnx 流式 zipformer 模型目录：同一层里要有 tokens.txt + encoder/decoder/joiner .onnx"""
    base = _asr_base()
    if not os.path.isdir(base):
        return None
    hits = []
    for root, dirs, files in os.walk(base):
        depth = root.count(os.sep) - base.count(os.sep)
        if depth >= 3:
            dirs[:] = []
            continue
        pick = {}
        for f in files:
            lf = f.lower()
            if lf.endswith('.onnx'):
                for k in ('encoder', 'decoder', 'joiner'):
                    if lf.startswith(k):
                        cur = pick.get(k, '')
                        if not cur or ('.int8.' in lf and '.int8.' not in cur):
                            pick[k] = os.path.join(root, f)
            elif lf == 'tokens.txt':
                pick['tokens'] = os.path.join(root, f)
        if len(pick) == 4:
            pick['dir'] = root
            hits.append(pick)
    if not hits:
        return None
    hits.sort(key=lambda p: p['dir'])
    return hits[0]


def asr_find_dir():
    """找 vosk 模型目录：tools/asr/vosk-model-*（兜底）"""
    base = _asr_base()
    if not os.path.isdir(base):
        return ''
    cands = [base] + [os.path.join(base, n) for n in sorted(os.listdir(base))]
    for p in cands:
        if not os.path.isdir(p):
            continue
        if (os.path.isfile(os.path.join(p, 'am', 'final.mdl'))
                or os.path.isfile(os.path.join(p, 'conf', 'model.conf'))
                or os.path.isfile(os.path.join(p, 'graph', 'HCLr.fst'))):
            return p
    return ''


def _asr_load_sensevoice(errs):
    p = asr_find_sensevoice()
    if not p:
        return False
    try:
        import sherpa_onnx
    except ImportError:
        errs.append('没装 sherpa-onnx（pip install sherpa-onnx numpy）')
        return False
    try:
        n = max(2, min(6, (os.cpu_count() or 4) // 2))
        ASR['rec'] = sherpa_onnx.OfflineRecognizer.from_sense_voice(
            model=p['model'],
            tokens=p['tokens'],
            language='zh',
            use_itn=True,
            num_threads=n,
            provider='cpu',
        )
        ASR['state'] = 'ready'
        ASR['engine'] = 'sherpa-sensevoice'
        ASR['dir'] = p['dir']
        ASR['model'] = 'SenseVoiceSmall (' + os.path.basename(p['dir']) + ')'
        return True
    except Exception as e:
        errs.append('SenseVoice 加载失败 %s: %s' % (type(e).__name__, e))
        return False


def _asr_load_paraformer(errs):
    p = asr_find_paraformer()
    if not p:
        return False
    try:
        import sherpa_onnx
    except ImportError:
        errs.append('没装 sherpa-onnx（pip install sherpa-onnx numpy）')
        return False
    try:
        n = max(2, min(6, (os.cpu_count() or 4) // 2))
        ASR['rec'] = sherpa_onnx.OfflineRecognizer.from_paraformer(
            paraformer=p['model'],
            tokens=p['tokens'],
            num_threads=n,
            provider='cpu',
        )
        ASR['state'] = 'ready'
        ASR['engine'] = 'sherpa-paraformer'
        ASR['dir'] = p['dir']
        ASR['model'] = 'Paraformer-zh (' + os.path.basename(p['dir']) + ')'
        return True
    except Exception as e:
        errs.append('Paraformer 加载失败 %s: %s' % (type(e).__name__, e))
        return False


def _asr_load_funasr(errs):
    want = os.environ.get('FUNASR_MODEL', '').strip()
    try:
        from funasr import AutoModel
    except ImportError:
        if want:
            errs.append('已配置 FUNASR_MODEL 但未安装 funasr（pip install funasr modelscope）')
        return False
    try:
        model_id = want or 'iic/SenseVoiceSmall'
        _, hw_str = _load_hotwords_file()
        ASR['hotwords'] = hw_str
        ASR['funasr'] = AutoModel(model=model_id, disable_update=True)
        ASR['state'] = 'ready'
        ASR['engine'] = 'funasr'
        ASR['dir'] = model_id
        ASR['model'] = 'FunASR (' + model_id + ')'
        return True
    except Exception as e:
        errs.append('FunASR 加载失败 %s: %s' % (type(e).__name__, e))
        return False


def _asr_load_sherpa(errs):
    p = asr_find_sherpa()
    if not p:
        errs.append('没找到 SenseVoice/Paraformer/zipformer 模型（运行 python tools/get_sensevoice.py 可一键安装高精度 SenseVoiceSmall）')
        return False
    try:
        import sherpa_onnx
    except ImportError:
        errs.append('没装 sherpa-onnx（pip install sherpa-onnx numpy）')
        return False
    try:
        n = max(1, min(4, (os.cpu_count() or 2) // 2))
        ASR['rec'] = sherpa_onnx.OnlineRecognizer.from_transducer(
            tokens=p['tokens'],
            encoder=p['encoder'],
            decoder=p['decoder'],
            joiner=p['joiner'],
            num_threads=n,
            sample_rate=16000,
            feature_dim=80,
            decoding_method='greedy_search',
            provider='cpu',
        )
        ASR['state'] = 'ready'
        ASR['engine'] = 'sherpa-onnx'
        ASR['dir'] = p['dir']
        ASR['model'] = os.path.basename(p['dir'])
        return True
    except Exception as e:
        errs.append('sherpa 加载失败 %s: %s' % (type(e).__name__, e))
        return False


def _asr_load_vosk(errs):
    d = asr_find_dir()
    if not d:
        errs.append('没找到 vosk 模型目录 tools/asr/vosk-model-*')
        return False
    try:
        import vosk
        vosk.SetLogLevel(-1)
        ASR['vosk'] = vosk.Model(d)
        ASR['state'] = 'ready'
        ASR['engine'] = 'vosk'
        ASR['dir'] = d
        ASR['model'] = os.path.basename(d)
        return True
    except ImportError:
        errs.append('没装 vosk（pip install vosk）')
        return False
    except Exception as e:
        errs.append('vosk 加载失败 %s: %s' % (type(e).__name__, e))
        return False


def asr_load():
    """加载模型（只加载一次），按 SenseVoiceSmall → Paraformer-zh → FunASR → zipformer → vosk 优先顺序"""
    with ASR_LOCK:
        if ASR['state'] == 'ready':
            return True
        if ASR['state'] == 'error':
            return False
        ASR['state'] = 'loading'
        errs = []
        if (_asr_load_sensevoice(errs)
                or _asr_load_paraformer(errs)
                or _asr_load_funasr(errs)
                or _asr_load_sherpa(errs)
                or _asr_load_vosk(errs)):
            ASR['err'] = ''
            return True
        ASR['state'] = 'error'
        ASR['err'] = '；'.join(errs) or '没有可用的离线识别模型'
        return False


def _asr_probe_model_name():
    sv = asr_find_sensevoice()
    if sv:
        return 'SenseVoiceSmall (' + os.path.basename(sv['dir']) + ')'
    pf = asr_find_paraformer()
    if pf:
        return 'Paraformer-zh (' + os.path.basename(pf['dir']) + ')'
    sp = asr_find_sherpa()
    if sp:
        return os.path.basename(sp['dir'])
    vd = asr_find_dir()
    return os.path.basename(vd) if vd else ''


def asr_info():
    d = ASR['dir'] or _asr_base()
    avail = bool(asr_find_sensevoice() or asr_find_paraformer() or asr_find_sherpa() or asr_find_dir() or os.environ.get('FUNASR_MODEL'))
    return {
        'ok': ASR['state'] == 'ready' or (ASR['state'] in ('idle', 'loading') and avail),
        'state': ASR['state'],
        'engine': ASR['engine'] or ('sherpa-sensevoice' if asr_find_sensevoice() else 'sherpa-onnx'),
        'model': ASR['model'] or _asr_probe_model_name(),
        'dir': ASR['dir'] or d,
        'err': ASR['err'],
        'sessions': len(ASR_SESS),
    }


def asr_tidy():
    """清理超时会话，避免长时间不说完把内存占住"""
    now = time.time()
    dead = [k for k, v in ASR_SESS.items() if now - v['ts'] > 120]
    for k in dead:
        ASR_SESS.pop(k, None)


def asr_new():
    if not asr_load():
        return ''
    asr_tidy()
    sid = uuid.uuid4().hex[:12]
    with ASR_REC:
        eng = ASR['engine']
        if eng in ('sherpa-sensevoice', 'sherpa-paraformer', 'funasr'):
            ASR_SESS[sid] = {'buf': bytearray(), 'last_dec': 0, 'text': '', 'ts': time.time(), 'got': 0}
        elif eng == 'sherpa-onnx':
            ASR_SESS[sid] = {'st': ASR['rec'].create_stream(), 'text': '', 'ts': time.time(), 'got': 0}
        else:
            import vosk
            rec = vosk.KaldiRecognizer(ASR['vosk'], 16000)
            rec.SetWords(False)
            ASR_SESS[sid] = {'rec': rec, 'text': '', 'ts': time.time(), 'got': 0}
    return sid


def asr_cn(t):
    """中文结果规整 + BIM/医院热词校准"""
    return asr_bim_fix(t)


def _pcm_to_float(data):
    """int16 PCM 字节 → [-1,1] 的浮点波形"""
    if not data:
        return None
    try:
        import numpy as np
        a = np.frombuffer(data, dtype=np.int16).astype(np.float32) / 32768.0
        return a if a.size else None
    except Exception:
        pass
    import array
    a = array.array('h')
    try:
        a.frombytes(data)
    except Exception:
        return None
    if sys.byteorder == 'big':
        a.byteswap()
    return [v / 32768.0 for v in a] or None


def _prep_audio(samples):
    """首尾静音裁剪 + 自适应峰值增益归一化（显著提升笔记本/远场低音量麦克风准确率）"""
    if samples is None:
        return None
    try:
        import numpy as np
        a = np.asarray(samples, dtype=np.float32)
        if a.size < 320:
            return a
        # 去除直流偏置
        a = a - float(np.mean(a))
        # 首尾静音裁剪（保留前后 120ms 缓冲，避免切掉首尾辅音）
        thr = 0.012
        idx = np.where(np.abs(a) > thr)[0]
        if idx.size > 0:
            pad = 1920  # 120ms @ 16kHz
            lo = max(0, int(idx[0]) - pad)
            hi = min(a.size, int(idx[-1]) + pad)
            a = a[lo:hi]
        peak = float(np.max(np.abs(a))) if a.size else 0.0
        if 0.008 < peak < 0.75:
            gain = min(6.0, 0.85 / peak)
            a = np.clip(a * gain, -1.0, 1.0)
        return a
    except Exception:
        return samples


def _offline_decode(raw_bytes):
    a = _prep_audio(_pcm_to_float(raw_bytes))
    if a is None:
        return ''
    eng = ASR['engine']
    if eng in ('sherpa-sensevoice', 'sherpa-paraformer'):
        rec = ASR['rec']
        st = rec.create_stream()
        st.accept_waveform(16000, a)
        rec.decode_stream(st)
        raw_txt = getattr(st.result, 'text', '') if hasattr(st, 'result') else ''
        return asr_cn(raw_txt)
    if eng == 'funasr':
        kw = {'input': a, 'cache': {}, 'language': 'zh', 'use_itn': True}
        if ASR.get('hotwords'):
            kw['hotword'] = ASR['hotwords']
        res = ASR['funasr'].generate(**kw)
        if isinstance(res, list) and res and isinstance(res[0], dict):
            return asr_cn(res[0].get('text', ''))
        return ''
    return ''


def _sherpa_feed(s, data):
    """流式喂 PCM(int16 mono 16k)，返回这半句目前的最佳文字"""
    rec = ASR['rec']
    st = s['st']
    a = _pcm_to_float(data)
    if a is None:
        return s['text'], ''
    st.accept_waveform(16000, a)
    while rec.is_ready(st):
        rec.decode_stream(st)
    t = asr_cn(rec.get_result(st))
    if t:
        s['text'] = t
    return s['text'], ''


def _vosk_feed(s, data):
    rec = s['rec']
    if rec.AcceptWaveform(data):
        j = json.loads(rec.Result() or '{}')
        t = asr_cn(j.get('text'))
        if t:
            s['text'] = (s['text'] + ' ' + t).strip()
        return s['text'], ''
    j = json.loads(rec.PartialResult() or '{}')
    return s['text'], asr_cn(j.get('partial'))


def asr_feed(sid, data):
    """喂一段 PCM，返回 (已确认文本, 正在说的半句)"""
    s = ASR_SESS.get(sid)
    if not s:
        return None, None
    s['ts'] = time.time()
    s['got'] += len(data)
    with ASR_REC:
        try:
            eng = ASR['engine']
            if eng in ('sherpa-sensevoice', 'sherpa-paraformer', 'funasr'):
                s['buf'].extend(data)
                # 每累计 ~0.85 秒新语音做一次快速预览，兼顾边说边出字与整句高精度
                if len(s['buf']) - s['last_dec'] >= 16000 * 2 * 0.85:
                    s['last_dec'] = len(s['buf'])
                    t = _offline_decode(bytes(s['buf']))
                    if t:
                        s['text'] = t
                return '', s['text']
            if eng == 'sherpa-onnx':
                return _sherpa_feed(s, data)
            return _vosk_feed(s, data)
        except Exception as e:
            ASR['err'] = '识别出错：%s' % e
            return s['text'], ''


def asr_end(sid):
    s = ASR_SESS.pop(sid, None)
    if not s:
        return ''
    with ASR_REC:
        try:
            eng = ASR['engine']
            if eng in ('sherpa-sensevoice', 'sherpa-paraformer', 'funasr'):
                if s['buf']:
                    t = _offline_decode(bytes(s['buf']))
                    if t:
                        s['text'] = t
            elif eng == 'sherpa-onnx':
                rec = ASR['rec']
                st = s['st']
                st.input_finished()
                while rec.is_ready(st):
                    rec.decode_stream(st)
                t = asr_cn(rec.get_result(st))
                if t:
                    s['text'] = t
            else:
                j = json.loads(s['rec'].FinalResult() or '{}')
                t = asr_cn(j.get('text'))
                if t:
                    s['text'] = (s['text'] + ' ' + t).strip()
        except Exception:
            pass
    return asr_cn(s['text'])

def parse_args():
    ap = argparse.ArgumentParser(description='AIbim demo server with same-origin LLM proxy')
    ap.add_argument('--target', default=DEFAULT_TARGET, help='上游大模型地址（含 /v1），默认 siruijie 网关')
    ap.add_argument('--key', default='', help='上游 Key；不填则转发页面带来的 Authorization')
    ap.add_argument('--key-file', default='', help='从文件读 Key（第一行），比命令行安全些')
    ap.add_argument('--model', default='', help='指定模型名；留空时自动从网关 /models 锁定 27b 模型')
    ap.add_argument('--port', type=int, default=8823)
    ap.add_argument('--host', default='127.0.0.1')
    ap.add_argument('--timeout', type=int, default=120, help='上游超时秒数，默认 120')
    ap.add_argument('--asr-model', default='',
                    help='识别模型根目录；默认 tools/asr/（自动找 sherpa 流式模型，找不到再退回 vosk）')
    ap.add_argument('--no-asr', action='store_true', help='关掉离线语音识别（页面退回浏览器识别）')
    return ap.parse_args()


def read_key():
    if ARGS.key:
        return ARGS.key.strip()
    if ARGS.key_file:
        try:
            with open(ARGS.key_file, encoding='utf-8') as f:
                return f.readline().strip()
        except Exception as e:
            print('读 key 文件失败：%s' % e, file=sys.stderr)
    return ''


# 自动挑模型时的偏好顺序（先按关键词命中，再按"看起来能聊"的兜底）
MODEL_PREF = ['27b', '2.7b', 'qwen3.8-27b', 'qwen3.5-27b', 'qwen3-27b', 'qwen']
MODEL_BAD = ('seedream', 'dall-e', 'image', 'tts', 'whisper', 'embed', 'rerank', 'video', 'sora', 'kling', 'midjourney')


TOOL_PROBE = [{
    'type': 'function',
    'function': {
        'name': 'ping',
        'description': '回一个 pong',
        'parameters': {'type': 'object', 'properties': {'n': {'type': 'string'}}, 'required': ['n']},
    },
}]


def _probe(model, key, target):
    """确认这个模型真的能用。返回 'ok'（能聊且支持工具调用）/ 'notools'（能聊但工具调用报错）/ False（用不了）"""
    headers = {'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 AI-BIM/2.0'}
    if key:
        headers['Authorization'] = 'Bearer ' + key
    url = target.rstrip('/') + '/chat/completions'

    def post(body):
        req = urllib.request.Request(url, data=json.dumps(body).encode(), headers=headers, method='POST')
        with urllib.request.urlopen(req, timeout=30, context=ssl._create_unverified_context()) as r:
            r.read()
            return r.status == 200

    try:
        if not post({'model': model, 'messages': [{'role': 'user', 'content': 'hi'}], 'max_tokens': 1}):
            print('  模型 %s 不可用：探测请求没返回 200' % model, file=sys.stderr)
            return False
    except Exception as e:
        print('  模型 %s 不可用：%s' % (model, e), file=sys.stderr)
        return False

    # 光能聊不够 —— 这个项目全靠 function calling，工具调用不通的模型接上也干不了活
    try:
        ok = post({'model': model, 'messages': [{'role': 'user', 'content': '调用 ping 工具，n=1'}],
                   'tools': TOOL_PROBE, 'tool_choice': 'auto', 'max_tokens': 64})
        return 'ok' if ok else 'notools'
    except Exception as e:
        print('  模型 %s 能聊，但工具调用不通过：%s' % (model, e), file=sys.stderr)
        return 'notools'


def pick_model(key, target):
    """从上游 /models 里挑一个能聊、且真的能通的模型"""
    url = target.rstrip('/') + '/models'
    headers = {'User-Agent': 'Mozilla/5.0 AI-BIM/2.0'}
    if key:
        headers['Authorization'] = 'Bearer ' + key
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=20, context=ssl._create_unverified_context()) as r:
            j = json.loads(r.read().decode('utf-8', 'ignore'))
    except Exception as e:
        print('  拉模型列表失败：%s' % e, file=sys.stderr)
        return ''
    arr = j.get('data') or j.get('models') or []
    ids = [m.get('id') if isinstance(m, dict) else str(m) for m in arr]
    ids = [i for i in ids if i and not any(b in i.lower() for b in MODEL_BAD)]
    # 严格优先锁定 27b / 2.7b 模型（若网关存在 27b 系列则只暴露并使用 27b，避免误选其他不可用模型）
    only27 = [i for i in ids if ('27b' in i.lower() or '2.7b' in i.lower())]
    if only27:
        ids = only27
    MODEL_IDS[:] = ids                      # 给 /llm-config 用：网关真实可聊的 27b 模型名

    ordered, seen = [], set()
    for p in MODEL_PREF:
        for i in ids:
            if p in i.lower() and i not in seen:
                ordered.append(i); seen.add(i)
    for i in ids:
        if i not in seen:
            ordered.append(i); seen.add(i)

    # 先找"能聊 + 工具调用也能用"的；退一步找"至少能聊"的
    soft = ''
    for m in ordered[:6]:
        r = _probe(m, key, target)
        if r == 'ok':
            return m
        if r == 'notools' and not soft:
            soft = m
    if soft:
        print('  注意：只有 %s 能聊，但工具调用不通过，接上只能聊天、不能操作模型' % soft, file=sys.stderr)
        return soft
    return ordered[0] if ordered else ''



class Handler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=WEB, **kw)

    # 转发前缀：/llm/xxx → <target>/xxx
    PREFIX = '/llm'

    def _upstream(self, path):
        base = ARGS.target.rstrip('/')
        tail = path[len(self.PREFIX):] or '/'
        if not tail.startswith('/'):
            tail = '/' + tail
        # 目标地址本身已带 /v1，而页面填的是 /llm/v1/... → 去掉重复的一层
        if base.endswith('/v1') and tail.startswith('/v1/'):
            tail = tail[3:]
        return base + tail

    def _proxy(self, method):
        n = int(self.headers.get('Content-Length') or 0)
        raw = self.rfile.read(n) if n else None
        url = self._upstream(self.path)

        headers = {'Content-Type': self.headers.get('Content-Type') or 'application/json', 'User-Agent': 'Mozilla/5.0 AI-BIM/2.0'}
        if ARGS.key:
            headers['Authorization'] = 'Bearer ' + ARGS.key
        elif self.headers.get('Authorization'):
            headers['Authorization'] = self.headers['Authorization']
        if self.headers.get('api-key'):
            headers['api-key'] = self.headers['api-key']

        req = urllib.request.Request(url, data=raw, headers=headers, method=method)
        _ssl_ctx = ssl.create_default_context()
        _ssl_ctx.check_hostname = False
        _ssl_ctx.verify_mode = ssl.CERT_NONE
        try:
            with urllib.request.urlopen(req, timeout=ARGS.timeout, context=_ssl_ctx) as r:
                body, code = r.read(), r.status
                ctype = r.headers.get('Content-Type', 'application/json')
        except urllib.error.HTTPError as e:
            body, code = e.read(), e.code
            ctype = e.headers.get('Content-Type', 'application/json') if e.headers else 'application/json'
        except Exception as e:
            body = json.dumps({'error': {'message': '本地转发失败：%s' % e}}).encode()
            code, ctype = 502, 'application/json; charset=utf-8'

        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if method != 'HEAD':
            try:
                self.wfile.write(body)
            except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
                pass
        sys.stderr.write('  · %s %s → %s %s\n' % (method, self.path, code, url))

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        try:
            self.send_response(code)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(body)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            pass                      # 页面刷新/关掉了，别往日志里倒堆栈

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        path = u.path
        # 离线语音识别是否可用（页面据此决定走本地 vosk 还是浏览器识别）
        if path == '/asr/health':
            return self._json(200, asr_info())
        if path == '/asr/warm':
            t0 = time.time()
            ok = asr_load()
            return self._json(200 if ok else 503, dict(asr_info(), ms=int((time.time() - t0) * 1000)))
        # 页面启动时来问一句：本机有没有配好网关？配好了就不用在界面上填任何东西
        if path == '/llm-config':
            body = json.dumps({
                'endpoint': '/llm/v1',
                'model': CFG['model'],
                'hasKey': CFG['hasKey'],
                'target': CFG['target'],
                # 本机有没有 edge-tts：页面据此决定走服务端真人音色，还是回落浏览器合成音
                'tts': HAS_EDGE_TTS,
                # 网关真实可用的模型名，页面拿它判断"用户存的模型名是不是个假的"
                'models': CFG.get('models') or []
            }).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(body)
            return
        if path.startswith(self.PREFIX + '/') or path == self.PREFIX:
            return self._proxy('GET')
        return super().do_GET()

    def do_HEAD(self):
        if self.path.startswith(self.PREFIX + '/'):
            return self._proxy('HEAD')
        return super().do_HEAD()

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        path, qs = u.path, urllib.parse.parse_qs(u.query)
        if path == '/tts':
            return self._tts_speak()
        if path.startswith('/asr/'):
            return self._asr(path, qs)
        if path.startswith(self.PREFIX + '/'):
            return self._proxy('POST')
        self.send_error(404, 'Not Found')

    # ---- 离线识别：会话式，边说边出字 ----
    def _tts_speak(self):
        if not HAS_EDGE_TTS:
            return self._json(503, {'error': 'edge-tts not installed'})
        try:
            body = json.loads(self._body().decode('utf-8', 'ignore') or '{}')
            text = str(body.get('text') or '').strip()[:260]
            if not text:
                return self._json(400, {'error': 'empty text'})
            data = _edge_tts_synth(text)
            if data and len(data) > 200:
                self.send_response(200)
                self.send_header('Content-Type', 'audio/mpeg')
                self.send_header('Content-Length', str(len(data)))
                self.send_header('Cache-Control', 'no-store')
                self.end_headers()
                self.wfile.write(data)
                return
            return self._json(503, {'error': 'tts empty'})
        except Exception as e:
            return self._json(503, {'error': str(e)})

    def _body(self):
        try:
            n = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            n = 0
        return self.rfile.read(n) if n > 0 else b''

    def _asr(self, path, qs):
        sid = (qs.get('sid') or [''])[0]
        if path == '/asr/start':
            sid = asr_new()
            if not sid:
                return self._json(503, dict(asr_info(), ok=False))
            return self._json(200, {'ok': True, 'sid': sid, 'model': asr_info()['model']})
        if path == '/asr/chunk':
            data = self._body()
            if not data:
                return self._json(200, {'ok': True, 'text': '', 'partial': ''})
            text, partial = asr_feed(sid, data)
            if text is None:
                return self._json(410, {'ok': False, 'err': '会话已过期'})
            return self._json(200, {'ok': True, 'text': text, 'partial': partial})
        if path == '/asr/final':
            tail = self._body()
            if tail:
                asr_feed(sid, tail)
            return self._json(200, {'ok': True, 'text': asr_end(sid)})
        if path == '/asr/cancel':
            self._body()
            ASR_SESS.pop(sid, None)
            return self._json(200, {'ok': True})
        if path == '/asr/transcribe':
            # 一整段 PCM 直接转（调试用 / 兜底用）
            data = self._body()
            sid = asr_new()
            if not sid:
                return self._json(503, dict(asr_info(), ok=False, text=''))
            t0 = time.time()
            asr_feed(sid, data)
            text = asr_end(sid)
            return self._json(200, {'ok': True, 'text': text, 'bytes': len(data),
                                    'ms': int((time.time() - t0) * 1000)})
        return self._json(404, {'ok': False, 'err': 'no such asr route'})

    def do_OPTIONS(self):
        # 同源本来不会预检；万一是跨端口访问，也给它一个能过的响应
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
        self.send_header('Content-Length', '0')
        self.end_headers()

    def end_headers(self):
        # 演示阶段别让浏览器缓存旧脚本
        if not self.path.startswith(self.PREFIX):
            self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, fmt, *a):
        # 注意：log_error() 内部也是转调这个方法，此时第一个参数是 HTTP 状态码
        # （Python 3.13 起还是 HTTPStatus 枚举），不能拿来做 'in' 判断，
        # 否则 404 之类一发生就抛 TypeError 把请求线程带崩。
        p = a[0] if a else ''
        if isinstance(p, str) and ('/llm' in p or '/asr/' in p):
            return
        sys.stderr.write('  %s\n' % (fmt % a))


class Srv(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        e = sys.exc_info()[1]
        # 页面刷新、关标签页都会硬断连接：这类不用刷屏
        if isinstance(e, (ConnectionAbortedError, ConnectionResetError, BrokenPipeError)):
            return
        ThreadingHTTPServer.handle_error(self, request, client_address)


def main():
    global ARGS
    ARGS = parse_args()
    ARGS.key = read_key()
    if not os.path.isdir(WEB):
        sys.exit('找不到 web 目录：%s' % WEB)

    CFG['hasKey'] = bool(ARGS.key)
    CFG['target'] = ARGS.target
    CFG['model'] = ARGS.model or pick_model(ARGS.key, ARGS.target) or 'qwen3.8-27b'
    CFG['models'] = list(MODEL_IDS)
    if CFG['model'] and CFG['model'] not in CFG['models']:
        CFG['models'].insert(0, CFG['model'])

    srv = Srv((ARGS.host, ARGS.port), Handler)
    print('AIbim 演示已启动：http://%s:%d/' % (ARGS.host, ARGS.port))
    print('页面会自动接上：地址 /llm/v1  模型 %s  %s' %
          (CFG['model'] or '(未识别，请手动填)', 'Key 由本服务注入' if ARGS.key else 'Key 请在页面填'))
    print('转发规则：%s/*  →  %s/*' % (Handler.PREFIX, ARGS.target.rstrip('/')))

    if ARGS.no_asr:
        print('语音：已按 --no-asr 关闭，页面用浏览器识别')
    else:
        has = asr_find_sensevoice() or asr_find_paraformer() or asr_find_sherpa() or asr_find_dir()
        if has:
            print('语音：准备加载离线识别模型（首次说话前已后台预热）')
            sys.stdout.flush()
            threading.Thread(target=lambda: (asr_load(),
                                             print('     模型加载完成：%s / %s' % (ASR['engine'], ASR['model'])
                                                   if ASR['state'] == 'ready'
                                                   else '     模型加载失败：%s' % ASR['err']),
                                             sys.stdout.flush()),
                             daemon=True).start()
        else:
            print('语音：没找到本地模型（运行 python tools/get_sensevoice.py 可一键下载高精度 SenseVoiceSmall 模型）')
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print('\n已停止')


if __name__ == '__main__':
    main()
