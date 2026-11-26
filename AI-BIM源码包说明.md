# AI-BIM 系统源码包说明

打包日期：2026-11-18  
来源：`F:/aibim/AI-BIM`，分支 `main`，打包时仓库跟踪文件与远端一致。

## 1. 包内内容

```text
AI-BIM/
├── README.md                         项目总说明
├── LICENSE
├── Dockerfile / docker-compose.yml   容器部署配置
├── web/                              前端源码与样例数据
│   ├── index.html
│   ├── css/app.css
│   ├── js/                           scene/tree/detail/equip/ifc/routes/calc
│   │                                 agent/nlp/mcp/elec
│   ├── js/vendor/                    Three.js 与 OrbitControls
│   ├── data/                         model-data.js、ifc-data.js
│   └── assets/                       样例 IFC
├── tools/                            服务端、建模与调试脚本
│   ├── serve.py                      静态服务 + LLM 同源转发 + ASR 接口
│   ├── build_model.py                参数化生成内部 JSON 模型
│   ├── build_ifc.py                  由 model.json 生成 IFC4
│   ├── pack_ifc.py                   将 IFC 打入 web/assets
│   ├── *.js                          端到端/截图/调试脚本
│   └── *.py                          ASR、LLM 与建模辅助脚本
├── docs/                             模型差距清单、语音部署说明
└── 样例IFC建模规范.md                 另建新模型的 IFC4 建模规范
```

## 2. 未包含内容

出于体积和安全考虑，源码包不包含：

- `tools/asr/*.wav` 测试音频与语音模型目录
- `tools/.llm_key` 等密钥文件
- `outputs/` 下的调试截图和临时产物
- `.git/` 版本库历史
- 与系统源码无关的 `patent/` 目录

## 3. 本地运行

```bash
cd AI-BIM
python tools/serve.py --no-asr
```

浏览器打开：`http://127.0.0.1:8823/`

如需配置大模型与语音识别，参见包内 `README.md` 和 `docs/离线语音识别部署说明.md`。

## 4. 重建样例模型

```bash
python tools/build_model.py
python tools/build_ifc.py
python tools/pack_ifc.py
```

- `build_model.py` 输出 `outputs/model.json` 与 `web/data/model-data.js`
- `build_ifc.py` 读取 `outputs/model.json`，输出 `outputs/AIBIM_Haibin_Tower_A.ifc`
- `pack_ifc.py` 复制 IFC 到 `web/assets/`，并生成 `web/data/ifc-data.js`

## 5. 另建模型

请先阅读包内 `样例IFC建模规范.md`。关键提醒：

1. 当前读取器按包围盒重建构件，房间、墙、梁、风管应尽量轴对齐。
2. 房间编号与活荷载等属性必须显式写入 Pset，尤其医院核心科室不要依赖默认值。
3. IFC 导入后阀件的父子/服务拓扑不会自动恢复；如需关阀影响分析，建议用 `build_model.py` 生成内部 JSON 模型，或扩展 `web/js/ifc.js` 的属性映射。
4. `IFCPIPESEGMENT` 当前会被统一映射为内部 `duct`，不能区分给排水、医用气体与风管。

## 6. 依赖

- Python 3.x 标准库即可运行服务端与生成器
- 浏览器端 Three.js 已放在 `web/js/vendor/`
- `tools/*.js` 调试脚本需要本地安装 `puppeteer-core`，非运行系统必需
