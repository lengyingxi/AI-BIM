# 样例 IFC 建模规范

> 适用对象：需要参照当前 `AIBIM_Haibin_Tower_A.ifc` 样例，另建一份可被系统读取、导入并用于空间/设备/管线交互的 IFC4 模型。
>
> 事实依据：本规范按 `tools/build_ifc.py`、`web/js/ifc.js`、`tools/build_model.py` 的真实实现整理。当前系统能读取 IFC 几何、楼层、空间和部分属性；**不能保证第三方复杂 IFC 的全部语义被还原**。

---

## 1. 先选择建模路径

### 路径 A：用仓库脚本改参数生成新模型（推荐）

适用于你掌握楼层、房间、墙、结构、风管/阀件参数，且希望保留设备库、结构校核和阀件拓扑的场景。

```text
改 tools/build_model.py 的参数/房间定义
        ↓
python tools/build_model.py
        ↓
python tools/build_ifc.py
        ↓
python tools/pack_ifc.py
        ↓
页面导入 web/assets/AIBIM_Haibin_Tower_A.ifc
```

- `build_model.py` 生成 `outputs/model.json` 和 `web/data/model-data.js`
- `build_ifc.py` 读取 `outputs/model.json`，输出 `outputs/AIBIM_Haibin_Tower_A.ifc`
- `pack_ifc.py` 把 IFC 复制到 `web/assets/` 并生成 `web/data/ifc-data.js`
- 新模型可以直接覆盖样例文件名；如需改名，需同步修改 `build_ifc.py` 中的 `FILE_NAME` 和输出路径常量

### 路径 B：从 Revit / Archicad / 其他软件导出 IFC 后导入

适用于已有设计模型，只要求几何、楼层、房间定位与属性查询的场景。

**限制**：
- 阀件的 `parent`、`serves`、`kind`、`open` 不会从 IFC 自动恢复
- 设备库、资产属性、维护信息不会自动进入系统
- 房间边界、墙、门窗识别依赖规整的轴对齐几何
- 系统当前只按包围盒重建构件，原始 B-Rep 细节不会完整保留

---

## 2. IFC 文件基本要求

### 2.1 文件头

```step
ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');
FILE_NAME('CUSTOM_MODEL.ifc','2026-11-18T10:00:00',('Author'),('Org'),'AIbim Model Builder 1.0','AIbim','');
FILE_SCHEMA(('IFC4'));
ENDSEC;
DATA;
ENDSEC;
END-ISO-10303-21;
```

- schema 必须是 `IFC4`
- 每个实体使用唯一 `#数字` 编号
- 每个 `IfcRoot` 派生实体必须有唯一 22 位 `GlobalId`
- 中文可直接写入 UTF-8 字符串；属性值中不要出现未转义的单引号
- 文件大小建议控制在 **60 MB 以内**，读取器超过该上限会直接拒绝

### 2.2 单位与坐标

| 项 | 要求 |
|---|---|
| 长度 | `IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)`，使用米 |
| 面积 | `IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)` |
| 体积 | `IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)` |
| 角度 | `IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)` |
| 质量 | `IFCSIUNIT(*,.MASSUNIT.,$,.KILOGRAM.)` |
| 坐标系 | X 东、Y 北、Z 上；与系统内部坐标一致 |
| 几何精度 | 上下文精度建议 `1.E-05` |
| 原点 | 建议建筑首层主入口或轴网交点为 `(0,0,0)` |

如果使用毫米单位，必须正确声明 `MILLI` 前缀；读取器会把坐标按单位系数换算成米。为避免误差，建议直接用米。

### 2.3 几何上下文

```step
#100=IFCCARTESIANPOINT((0.,0.,0.));
#101=IFCDIRECTION((0.,0.,1.));
#102=IFCDIRECTION((1.,0.,0.));
#103=IFCAXIS2PLACEMENT3D(#100,#101,#102);
#104=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#103,#102);
#105=IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,#104,$,.MODEL_VIEW.,$);
```

每个构件必须同时具备：

- `ObjectPlacement`：通常是 `IFCLOCALPLACEMENT`
- `Representation`：指向 `IFCPRODUCTDEFINITIONSHAPE`
- `IFCSHAPEREPRESENTATION`：标识名用 `'Body'`，类型用 `'SweptSolid'`

读取器会忽略 `Axis` 表示，并从 `Body` 表示中计算世界坐标包围盒。

---

## 3. 项目层级与空间归属

必须建立以下层级：

```text
IfcProject
  └─ IfcRelAggregates
       └─ IfcSite
            └─ IfcRelAggregates
                 └─ IfcBuilding
                      └─ IfcRelAggregates
                           └─ IfcBuildingStorey（按 Elevation 升序）
```

构件必须用 `IFCRELCONTAINEDINSPATIALSTRUCTURE` 归属到楼层：

```step
#900=IFCRELCONTAINEDINSPATIALSTRUCTURE('GUID...',#owner,$,$,(#301,#302,#303),#storey1);
```

- 读取器按 `Storey.Elevation` 从低到高自动编号 `1,2,3...`
- 楼层名取 `IFCBUILDINGSTOREY.Name`
- 楼层标高取第 10 个参数，即 Elevation，单位按声明换算为米
- 若缺少空间归属关系，读取器会按构件中心高度猜测楼层，结果可能不准

---

## 4. 几何建模规则

### 4.1 推荐几何表达方式

优先使用：

```step
IFCEXTRUDEDAREASOLID(profile, placement, IFCDIRECTION((0.,0.,1.)), depth)
```

推荐轮廓：

| 构件 | 推荐轮廓 |
|---|---|
| 墙、楼板、柱、梁、门、窗、矩形风管 | `IFCRECTANGLEPROFILEDEF` |
| 圆管 | `IFCCIRCLEPROFILEDEF` / `IFCCIRCLEHOLLOWPROFILEDEF` |
| 异形平面 | `IFCARBITRARYCLOSEDPROFILEDEF` + `IFCPOLYLINE` |
| 复杂设备或构件 | `IFCFACETEDBREP` / `IFCFACETEDBREPWITHVOIDS` |

读取器支持 `IfcExtrudedAreaSolid`、`IfcExtrudedAreaSolidTapered`、`IfcFacetedBrep`、`IfcFacetedBrepWithVoids`、`IfcManifoldSolidBrep`。**不要使用 `IfcMappedItem` 作为唯一几何来源**，当前读取器不解析它。

### 4.2 轴对齐要求

当前系统是从包围盒反推构件尺寸的，因此：

- 房间必须是轴对齐矩形
- 墙、梁、风管、门、窗尽量沿 X 或 Y 轴布置
- 斜墙、弧形墙、斜向风管会被近似为横平竖直构件，可能失真
- 柱尽量采用正方形截面；矩形柱会被取最小水平边长近似为正方形
- 每段风管必须是直段；弯头应拆成相邻直段

### 4.3 门窗洞口

系统不依赖 `IfcRelVoidsElement` 开洞，而是用门/窗实体几何与墙实体做位置匹配：

- 门/窗必须落在墙厚度附近，允许垂直偏差约 `墙厚/2 + 0.45 m`
- 门/窗沿墙方向位置必须落在墙段范围内
- 门底标高建议为楼层标高；窗台高度由几何自动计算
- 必须正确填写 `OverallHeight` 和 `OverallWidth`

```step
#door=IFCDOOR('GUID...',#owner,'M1021',$,$,#placement,#shape,$,2.1,1.0,$,.DOOR.,.SINGLE_SWING_LEFT.,$);
```

第 9 个参数为高度，第 10 个参数为宽度，单位为米。

---

## 5. 实体映射表

| IFC 实体 | 系统内部类型 | 读取方式 | 注意事项 |
|---|---|---|---|
| `IFCSLAB` | `slab` | 包围盒厚度、与房间平面重叠 | 板厚取 0.08–0.6 m 范围 |
| `IFCWALL` / `IFCWALLSTANDARDCASE` / `IFCWALLELEMENTEDCASE` | `wall` | 包围盒长边作为墙走向，短边作为墙厚 | 墙厚需 ≥0.03 m，长度需 ≥0.2 m |
| `IFCCOLUMN` | `column` | 包围盒中心、平面最小边、高度 | 方柱最稳妥 |
| `IFCBEAM` | `beam` | 包围盒长边决定 X/Y 走向 | 矩形梁最稳妥 |
| `IFCDOOR` | `door` | 包围盒 + 标称高宽 + 宿主墙匹配 | 必须填 OverallHeight/Width |
| `IFCWINDOW` | `window` | 包围盒 + 标称高宽 + 宿主墙匹配 | 窗台高度由几何反推 |
| `IFCSPACE` | `space` → `room` | 包围盒作为房间范围 | 矩形房间最稳妥 |
| `IFCDUCTSEGMENT` / `IFCFLOWSEGMENT` | `duct` | 包围盒 longest axis 定为管段方向 | 每段直线独立建模 |
| `IFCPIPESEGMENT` | `duct` | 同上 | 当前会被当作风管处理，不能区分给排水 |
| `IFCVALVE` | `valve` | 包围盒中心、名称 | 拓扑属性当前不会被导入 |

楼层由 `IFCBUILDINGSTOREY` 建立，建筑名由 `IFCBUILDING.Name` 读取。

---

## 6. 房间与结构属性

### 6.1 房间编号

`IFCSPACE` 的房间编号按以下优先级读取：

1. `Pset_AIBIM_RoomLoad.房间编号`
2. `Pset_SpaceCommon.Number`
3. `Pset_SpaceCommon.number`
4. `IFCSPACE.Name` 中的 3–4 位数字
5. 自动生成：`楼层号 × 100 + 序号`

编号必须全模型唯一。重复时系统会自动追加 `-序号`，但会影响与其他系统对号。

### 6.2 房间用途

按以下优先级读取：

1. `IFCSPACE.LongName`，即生成器中的第 8 个参数
2. `Pset_SpaceCommon.Category`
3. `Pset_SpaceCommon.空间用途`
4. 默认“房间”

系统按用途关键词推断活荷载：

| 关键词 | 默认活荷载 kN/m² |
|---|---|
| 机房、设备间、配电、水泵 | 7.0 |
| 档案、资料、储藏、库房 | 5.0 |
| 实验、试验 | 4.0 |
| 会议、洽谈、走廊、过道 | 2.5 |
| 楼梯、前室、电梯 | 3.5 |
| 办公、研发、工位、卫生间、洗手、厕所 | 2.0 |
| 其他 | 2.0 |

**医院的 ICU、手术室、病区、净化机房等无法通过关键词正确推断活荷载，必须显式写入 Pset，不得依赖默认值。**

### 6.3 必须写入的属性集

#### `Pset_SpaceCommon`

| 属性名 | 类型 | 示例 | 说明 |
|---|---|---|---|
| `Category` | label | `办公室` | 房间用途 |
| `GrossPlannedArea` | real | `43.56` | 房间面积，m²，由几何仓计算，属性供复核 |

#### `Pset_AIBIM_RoomLoad`

| 属性名 | 类型 | 单位 | 示例 | 是否参与计算 |
|---|---|---|---|---|
| `房间编号` | label | — | `301` | 是 |
| `楼面活荷载标准值` | real | kN/m² | `5.0` | 是 |
| `板厚` | real | mm | `180` | 是 |
| `板跨X` | real | m | `6.6` | 是 |
| `板跨Y` | real | m | `6.6` | 是 |
| `混凝土强度等级` | label | — | `C30` | 是 |
| `配筋` | label | — | `12@150` | 是，展示用 |

#### `Pset_SlabCommon`

| 属性名 | 类型 | 单位 | 示例 |
|---|---|---|---|
| `板厚` | real | mm | `180` |
| `混凝土强度等级` | label | — | `C30` |
| `配筋` | label | — | `12@150 双层双向` |
| `楼面活荷载标准值` | real | kN/m² | `2.0` |

属性集关联方式：

```step
#p1=IFCPROPERTYSINGLEVALUE('房间编号',$,IFCLABEL('301'),$);
#p2=IFCPROPERTYSINGLEVALUE('楼面活荷载标准值',$,IFCREAL(5.0),$);
#ps=IFCPROPERTYSET('GUID...',#owner,'Pset_AIBIM_RoomLoad',$,(#p1,#p2));
#rel=IFCRELDEFINESBYPROPERTIES('GUID...',#owner,$,$,(#space301),#ps);
```

---

## 7. 阀件与拓扑属性

### 7.1 当前样例生成器写入的属性

`build_ifc.py` 会为 `IFCVALVE` 写入 `Pset_AIBIM_Valve`：

| 属性名 | 类型 | 示例 |
|---|---|---|
| `阀门编号` | label | `V3E` |
| `阀门类型` | label | `楼层总阀` / `分区阀` / `房间支管阀` |
| `所在房间` | label | `305` |
| `状态` | label | `开启` / `关闭` |

### 7.2 重要限制

当前 `web/js/ifc.js` **没有读取这些阀件属性**。IFC 导入后只保留：

- 阀件几何中心
- `IFCVALVE.Name`
- 自动生成的 `V + STEP实体编号`

不会恢复：

- `parent`
- `serves`
- `kind`
- `open`
- 与房间的稳定业务编号关联

因此：

- 仅导入 IFC 后，关门/关阀影响分析不会自动成立
- 若新模型需要“关阀查下游影响”，推荐走路径 A，从 `model-data.js` / `model.json` 生成
- 或从第三方 IFC 导入后，在 `ifc.js` 中扩展 `buckets.valve` 映射，读取上述 Pset，并建立“阀门编号 → 内部阀件 id”的映射表

建议扩展字段（供后续开发统一）：

| 建议属性名 | 类型 | 说明 |
|---|---|---|
| `阀门编号` | label | 稳定业务编号 |
| `父阀编号` | label | 顶层阀留空 |
| `服务房间列表` | label | 用 `,` 或 `;` 分隔 |
| `阀门类型` | label | `main` / `zone` / `room` |
| `系统编号` | label | 如 `VAV-3F` |
| `状态` | label | `开启` / `关闭` |

---

## 8. 医院模型的语义扩展建议

当前系统原生支持的是办公样例。另建医院模型时，建议按以下方式组织，不改动原有解析口径：

### 8.1 房间

- `IFCSPACE.Name`：`301 重症监护室`
- `IFCSPACE.LongName`：`ICU`
- `Pset_AIBIM_RoomLoad.房间编号`：`301`
- 新增 `Pset_AIBIM_HospitalRoom`：

| 属性名 | 示例 | 说明 |
|---|---|---|
| `科室编码` | `ICU-01` | 与医院系统对齐 |
| `科室名称` | `重症医学科` | — |
| `病区` | `住院三部` | — |
| `洁净等级` | `II级` | 无则留空 |
| `是否核心科室` | `是` | 用于供电/供水影响判断 |
| `床位或工位数量` | `12` | 整数 |

> 这些新增属性当前可保留在 IFC 中，但系统不会自动映射到界面，需扩展 `ifc.js` 的 Pset 映射。

### 8.2 系统拓扑

- 风管、阀件仍按当前规则建模
- 配电、给排水、医用气体如需区分，不能继续依赖 `IFCPIPESEGMENT`，否则都会进入内部 `duct`
- 需要分别建立 `IfcDistributionSystem`，并在 `ifc.js` 中增加系统类型映射

---

## 9. 新模型最小 JSON 骨架

若走路径 A，`tools/build_model.py` 最终必须输出如下顶层结构。字段名不可随意改：

```json
{
  "meta": {
    "name": "某某医院住院楼",
    "floors": 5,
    "roof": 20.1,
    "area": 2500.0,
    "span": { "x": [0, 33], "y": [0, 15.6] }
  },
  "floors": [
    { "level": 1, "name": "1F", "elev": 0.0, "height": 4.5 }
  ],
  "rooms": [
    {
      "id": "101", "floor": 1, "num": "101", "name": "101 办公室",
      "use": "办公室", "live": 2.0,
      "x0": 0, "y0": 0, "x1": 6.6, "y1": 6.6,
      "area": 43.56, "elev": 0.0,
      "slab": {
        "thk": 0.18, "dia": 12, "sp": 150, "cover": 20,
        "fc": 14.3, "ft": 1.43, "fy": 360,
        "grade": "C30", "steel": "HRB400", "asx": 754, "asy": 754
      },
      "sides": { "west": "W-1F-001", "east": "", "south": "", "north": "" }
    }
  ],
  "walls": [],
  "slabs": [],
  "columns": [],
  "beams": [],
  "doors": [],
  "windows": [],
  "ducts": [],
  "valves": [],
  "equipmentLibrary": [],
  "materials": {}
}
```

关键字段说明：

- `floors[].elev`：楼层结构标高，米
- `rooms[].live`：活荷载，kN/m²
- `slabs[].top`：板顶标高，通常等于该层 `elev`
- `slabs[].thk`：板厚，米；导出 IFC 时乘 1000 写入 Pset
- `doors/windows[].pos`：`[x, y, z]`，z 为洞口底标高
- `doors/windows[].dir`：墙走向单位向量 `[ux, uy]`
- `ducts[].a` / `ducts[].b`：管段起终点 `[x, y, z]`
- `valves[].parent`：父阀业务编号；`serves`：服务房间编号列表
- `equipmentLibrary`：设备库；若缺失，IFC 导入后会退化为默认空气压缩机

---

## 10. 建模与导入验收清单

### 10.1 文件级检查

- [ ] 文件以 `ISO-10303-21;` 开始、以 `END-ISO-10303-21;` 结束
- [ ] `FILE_SCHEMA(('IFC4'))`
- [ ] 所有 `#id` 唯一且连续/可解析
- [ ] 所有 `GlobalId` 为唯一 22 位字符串
- [ ] 文件大小 ≤ 60 MB
- [ ] 存在 `IfcProject / IfcSite / IfcBuilding / IfcBuildingStorey`
- [ ] 所有构件都有 `ObjectPlacement` 和 `ProductDefinitionShape`
- [ ] 所有构件都有 `Body` 表示，可读出包围盒
- [ ] 所有楼层构件都有 `IfcRelContainedInSpatialStructure`

### 10.2 几何检查

- [ ] 房间为轴对齐矩形，编号唯一
- [ ] 墙中心线贴近房间边界，间隙不超过约 0.42 m
- [ ] 门、窗与墙几何相交，且填写了标称高宽
- [ ] 柱、梁、风管、阀件均位于正确楼层标高
- [ ] 风管按直段拆分，无斜向弯头依赖
- [ ] 房间、墙、门、窗、风管、阀件能被读取器识别到

### 10.3 属性检查

- [ ] 每个房间有 `Pset_AIBIM_RoomLoad.房间编号`
- [ ] 医院核心科室显式填写 `楼面活荷载标准值`
- [ ] 关键房间显式填写 `板厚`、`板跨X`、`板跨Y`
- [ ] `混凝土强度等级`、`配筋`采用统一格式
- [ ] 阀件写入 `Pset_AIBIM_Valve`，但需知道当前导入不会恢复拓扑

### 10.4 运行检查

```bash
python tools/build_model.py
python tools/build_ifc.py
python tools/pack_ifc.py
python tools/serve.py --no-asr
```

然后打开 `http://127.0.0.1:8823/`，在页面导入 IFC，确认：

- [ ] 楼层数量正确
- [ ] 房间数量正确
- [ ] 房间名称与编号显示正确
- [ ] 模型树可展开各楼层
- [ ] 点击墙、板、柱、梁、门窗、风管、阀件能显示属性
- [ ] 需要拓扑分析时，确认走的是 JSON 模型或已扩展 IFC 阀件解析

---

## 11. 当前实现边界

1. 当前生成器只输出 `IFC4`  CoordinationView 风格 STEP，不等同于完整协调模型或 FM 交付模型。
2. 材质、COBie、设备资产、维护记录、传感器的语义未进入当前 IFC 生成链路。
3. 读取器按包围盒重建构件，非轴对齐几何、复杂布尔几何和映射构件会失真。
4. `IFCPIPESEGMENT` 被统一映射为内部 `duct`，不能区分给排水、医用气体与风管。
5. 阀件拓扑 Pset 已写入但未被当前读取器消费，必须扩展代码或直接使用内部 JSON。
6. 本项目未对 Revit、BIMvision、IfcOpenShell 等第三方复杂 IFC 做系统兼容性验收；新模型导入前应先做本仓库回读测试。
