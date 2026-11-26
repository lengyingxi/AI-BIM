# AI-BIM 平台 Revit → IFC4 通用建模与属性映射规范（V2.0 · 模型无关版）

> **适用对象**：建筑、结构、暖通、给排水、医用气体、电气与弱电 BIM 建模工程师（Autodesk Revit 2022–2025）
> **核心目标**：建立**模型与平台功能完全解耦**的标准契约。建模人员只需在 Revit 中遵循本规范建模并加载配套的 `AIBIM_Revit_IFC4_UserDefinedPsets.txt` 导出标准 **IFC4（Reference View / Design Transfer View）**，拖入 AI-BIM 平台即可**零代码改造**自动启用承载力校核、可行房间推荐、中国消防规范审查、水/暖/气/弱电四专业阀门拓扑与强电回路分析等全部能力。

---

## 一、总体解耦架构与能力自动激活机制

AI-BIM 平台采用**数据驱动 + 模块化 MCP（Model Context Protocol）**架构，不绑定任何固定楼层轮廓、轴网或房号。导入任意 IFC4 模型后，平台 `mcpRegistry.capabilities(model)` 自动扫描实体与属性集，按需激活对应领域工具：

| MCP 领域模块 | 依赖的标准 IFC4 实体与属性集 | 自动激活的平台功能 |
| :--- | :--- | :--- |
| **空间视图域 (`spatial`)** | `IfcBuildingStorey`、`IfcSpace`、`Pset_SpaceCommon` | 楼层聚焦、房间隔离、模型树检索、空间属性展示、能力自省 |
| **设备与结构承载域 (`equipment`)** | `IfcSpace`、`IfcSlab`、`Pset_SlabCommon`、`Pset_AIBIM_RoomLoad` | 3D 精细设备落位、单板/合板承载力校核（PKPM 级计算书）、安全系数不足自动检索全楼「可放置房间」、周边净距量测 |
| **建筑门窗与消防规范域 (`architecture`)** | `IfcWall` / `IfcDoor` / `IfcWindow`、`Pset_WallCommon`、`Pset_DoorCommon`、`Pset_WindowCommon` | 开门/开窗/拓门/拆墙打通、GB 50016 / GB 55037 / GB 51039 / GBZ 130 消防规范自动拦截与合规整改指引 |
| **四专业机电与强电域 (`mep`)** | `IfcDuctSegment`、`IfcPipeSegment`、`IfcCableCarrierSegment`、`IfcValve`、`IfcDistributionSystem`、`Pset_AIBIM_Valve` | 水/暖/气/弱电四专业隔离建图、阀门开关与上下游影响追踪、多级澄清提问、强电暗敷与六路分路联动 |

---

## 二、Revit 几何建模与空间层级铁律

1. **单位与坐标系**：项目单位统一为**米（m）**或毫米（导出 IFC4 时自动写入 `IfcSIUnit`），项目基点位于建筑首层西南角附近，严禁超远坐标漂移（距原点 < 500m）。
2. **空间结构严格归属**：所有构件必须正确关联到所属 `标高（Level → IfcBuildingStorey）`，严禁跨层错挂。
3. **房间（Room → IfcSpace）闭合**：
   - 每个房间必须放置 Revit **房间（Room）** 并勾选「计算体积」，房间边界贴合墙体中心线/面层，**走廊**与**防烟楼梯间**也必须作为独立房间建模。
   - 房间名称/用途建议包含规范关键词（如 `手术室`、`ICU`、`MRI`、`CT`、`DR`、`病房`、`防烟楼梯间`、`机房`、`走廊`），供消防规范与活荷载自动识别。
4. **楼板与墙体**：
   - 异形/退台楼层按实际轮廓分别绘制楼板，楼板顶标高与层高一致；
   - 外墙在类型属性中将**功能（Function）**设为 `外部（Exterior）`（导出 `IsExternal = TRUE`），承重墙勾选**结构（Structural）**（导出 `LoadBearing = TRUE`）。
5. **门窗宿主关系**：门窗必须嵌入宿主墙，不得使用常规模型悬空摆放；导出时保留 `OverallWidth` 与 `OverallHeight`。
6. **四专业管网连接性（防断头、防跨专业串管）**：
   - 暖通（风管）、给排水（水管）、医用气体（脱脂铜管）、弱电（电缆桥架）必须分别建立独立的 **Revit 系统类型（System Type）**，并保证主干—支管在几何端点或 T 接处连通（端点容差 ≤ 0.50m）。
   - 阀门（风阀、水阀、医用气阀）必须直接附着在对应专业管段上（中心距管轴 ≤ 0.30m），且标明所属专业 `系统类型`。

---

## 三、Revit 共享参数与 IFC4 PropertySet 映射全表

将以下共享参数添加到 Revit 项目参数中，并使用配套的 `AIBIM_Revit_IFC4_UserDefinedPsets.txt` 导出：

### 3.1 房间与结构荷载 (`IfcSpace`)
| IFC4 属性集 | IFC 属性名 | 数据类型 | 必填 | 示例值 | 驱动的平台功能 |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `Pset_SpaceCommon` | `Number` / `房间编号` | Label | 必选 | `301` | 房号索引、语音/对话定位 |
| `Pset_SpaceCommon` | `Category` / `空间用途` | Label | 必选 | `I级百级杂交手术室` | 消防规范分类、室内语义、活荷载兜底 |
| `Pset_SpaceCommon` | `分区` | Label | 推荐 | `south` / `north` / `corr` / `core` | 走廊/核心筒/功能房识别（缺省时自动按用途推断） |
| `Pset_AIBIM_RoomLoad` | `楼面活荷载标准值` | Real (kN/m²) | 必选 | `5.0` | 楼板承载力与安全系数 K 校核 |
| `Pset_AIBIM_RoomLoad` | `板厚` | Real (mm) | 必选 | `220` | 楼板自重与受弯承载力计算 |
| `Pset_AIBIM_RoomLoad` | `混凝土强度等级` | Label | 必选 | `C35` | 查表获取 $f_c$、$f_t$ |
| `Pset_AIBIM_RoomLoad` | `配筋` | Label | 必选 | `14@130` | 自动解析钢筋直径、间距与配筋面积 $A_s$ |
| `Pset_AIBIM_FM_Space` | `所属部门`、`防火分区`、`耐火等级` | Label | 推荐 | `手术麻醉部`、`FZ-3F-01`、`一级(2.00h)` | 专业版运维卡片与消防分区联动 |

### 3.2 建筑墙体与门窗 (`IfcWall` / `IfcDoor` / `IfcWindow`)
| IFC4 实体 | 属性集 | 关键属性 | 示例值 | 驱动的平台功能 |
| :--- | :--- | :--- | :--- | :--- |
| `IfcWallStandardCase` | `Pset_WallCommon` | `IsExternal`、`LoadBearing`、`FireRating`、`WallKind` | `T` / `F`、`2.00h`、`ext`/`corr`/`part` | 承重外墙禁拆、防火墙拦截、走廊隔墙识别 |
| `IfcDoor` | `Pset_DoorCommon` | `防火等级`、`开启方式`、`五金配置` | `乙级防火门(1.00h)`、`双扇子母门` | 医院疏散净宽（≥1.10m/0.90m）与设备搬运拓门校核 |
| `IfcWindow` | `Pset_WindowCommon` | `窗台高度`、`玻璃配置`、`传热系数U值` | `0.90`、`6Low-E+12Ar+6` | 临空护栏与上下层窗间墙消防校验（GB 50016 第6.2.5条） |

### 3.3 四专业管网与阀门 (`IfcDuctSegment` / `IfcPipeSegment` / `IfcCableCarrierSegment` / `IfcValve`)
| IFC4 实体 | 属性集 | 关键属性 | 允许枚举 / 示例值 | 驱动的平台功能 |
| :--- | :--- | :--- | :--- | :--- |
| `IfcDuctSegment` | `Pset_DuctSegmentCommon` | `系统类型`、`系统编号`、`输送介质` | `hvac`、`FAU-3F`、`洁净新风` | 暖通独立建图与风管/散流器渲染 |
| `IfcPipeSegment` | `Pset_PipeSegmentCommon` | `系统类型`、`系统编号`、`输送介质` | `water`（给排水）或 `medgas`（医用气体） | 水管蓝/医气管青绿分色、跨专业拓扑严格隔离 |
| `IfcCableCarrierSegment` | `Pset_CableCarrierSegmentCommon` | `系统类型`、`系统编号` | `weak`、`WK-3F` | 弱电紫色金属桥架独立建图 |
| `IfcValve` | `Pset_AIBIM_Valve` | `阀门编号`、`系统类型`、`阀门代码`、`父阀编号`、`服务房间列表`、`型号规格`、`执行机构`、`BA监控点位` | `VW3B01`、`water`、`room`、`VW3W`、`301`、`Q911F-16P DN40` | 自动还原 `总阀→分区阀→支管阀` 树；多专业阀门自动触发多级澄清提问；专业版展示维修型号与 BA 点位 |

> **兼容第三方/无拓扑 Pset 的 Revit 模型**：即使建模人员未填写 `父阀编号` 与 `服务房间列表`，平台 `routes.js` 仍可完全基于同专业管网几何连通性与最短路径（BFS）自动反推出阀门上下游层级与影响房间。

---

## 四、Revit 导出 IFC4 操作步骤

1. 在 Revit 中打开项目，点击 **文件 → 导出 → IFC → 修改设置（Modify setup）**。
2. **常规（General）**：IFC 版本选择 **IFC 4 Reference View**（或 **IFC 4 Design Transfer View**），空间边界（Space boundaries）选择 **1st Level**。
3. **特性集（Property Sets）**：
   - 勾选 **导出 IFC 通用特性集（Export IFC common property sets）**；
   - 勾选 **导出用户定义的特性集（Export user defined property sets）**，浏览并选择配套文件 `AIBIM_Revit_IFC4_UserDefinedPsets.txt`。
4. **细节层次（Level of Detail）**：选择 **中（Medium）** 或 **高（High）**，勾选保留 `IfcExtrudedAreaSolid` 拉伸实体以加快前端解析速度。
5. 点击 **导出** 生成 `.ifc` 文件，直接在 AI-BIM 平台点击 **「导入自己的 IFC」** 上传即可完成全功能对接。

---

## 五、导入平台后的标准验收自检清单

1. **模型树核验**：各楼层名称、房间数量、结构柱梁、四专业机电管网（暖通/给排水/医用气体/弱电）分类准确无漏项。
2. **结构承载与可行房间核验**：在普通病房试放一台重型设备（如 `3.0T超导核磁共振` 或 `风冷冷水机组`），确认安全系数告警后出现「查看哪里能放置」按钮，且推荐房间均来自高荷载厚板房间。
3. **消防规范核验**：尝试在防烟楼梯间开窗或拆通手术室/MRI 隔墙，确认触发中国消防/放射规范拦截与整改指引。
4. **管网阀门与强电核验**：对同时配有多专业阀门的房间说「关闭 XXX 阀门」，确认触发水/气/风多级澄清提问；切至专业版确认显示阀门型号、执行机构、BA 点位与配电箱完整路由。
