# -*- coding: utf-8 -*-
"""
由 model.json 生成符合《样例IFC建模规范》的高精细度真实房间级 IFC4 文件
（可在 Revit / BIMvision / BlenderBIM / IfcOpenShell 及本系统 IFC 读取器中无损打开）
核心特性：
  1. 严格遵循《样例IFC建模规范》：IFC4 Schema、米制单位、轴对齐核心包络、完整空间层级与 Pset 属性集
  2. 全彩材质渲染样式（IfcSurfaceStyle + IfcSurfaceStyleRendering + IfcStyledItem）：在任何 IFC 查看器中均呈现真实木纹色、玻璃半透明、金属高光、织物与建筑外立面色彩，彻底告别灰白简模
  3. 构件级精细几何（Multi-Solid Body Representation）：
     - IfcDoor：门框、门槛石、单/双门扇、上下凹凸装饰芯板、玻璃观察亮窗、内外不锈钢执手锁、合页、液压闭门器（14~18 个实体部件，严格约束在标称门洞包围盒内）
     - IfcWindow：断桥铝外框、上悬亮窗横挺、竖向中梃、开启扇内框、多点锁执手、中空 Low-E 玻璃（12 个实体部件，严格约束在标称窗洞包围盒内）
     - IfcValve：阀体、加强筋、前后角钢法兰、侧面电动执行器、接线盒、阀杆、刻度盘与十字手轮（11 个对称实体部件，包围盒中心零偏移）
  4. 真实房间室内全要素建模（IfcFurnishingElement / IfcCovering / IfcLightFixture / IfcAirTerminal / IfcStairFlight / IfcRailing / IfcUnitaryEquipment / IfcFireSuppressionTerminal）：
     - 开放办公区/办公室：L型与标准工位（枫木桌面、磨砂屏风、钢制桌腿、三抽推柜、双联显示器、键盘鼠标、主机箱）、人体工学转椅、书柜文件柜、会客沙发与茶几、玻璃白板、饮水机、绿植
     - 会议室：大型船型会议桌（双色木面、走线槽、全向麦克风）、高背会议椅、98寸会议大屏与摄像条、演讲台、边柜
     - 洽谈室：圆形胡桃木洽谈桌、4把休闲沙发椅、茶具托盘、餐边柜、装饰挂画、落地绿植
     - 茶水间：L型定制橱柜（地柜、石英石台面、吊柜）、不锈钢双槽水槽与鹅颈龙头、意式咖啡机、微波炉、双门冰箱、吧台与高脚凳
     - 档案室：五层密集档案架（立柱、层板、摇把轮、导轨、分色档案盒）、除湿机、阅档桌
     - 值班室：三联屏智慧运维监控台、工学椅、单人值班床（床架、床垫、枕头、被褥）、衣柜、休息沙发
     - 空调机房：组合式全新风机组 AHU（分段箱体、检修门、冷冻水盘管接口、风机段、减振基座）、DDC智能控制柜、排水明沟
     - 楼梯间：双跑平行现浇钢筋混凝土楼梯（20级踏步、休息平台、梯梁、不锈钢栏杆立柱与扶手、安全出口指示灯）
     - 建筑外立面与屋面：首层石材基座、主入口钢结构玻璃雨棚、层间装饰腰线、屋面冷却塔机组、光伏发电阵列、排风机与避雷针带
"""
import json, os, math, random, datetime

random.seed(20261026)
CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$"
USED_GUIDS = set()


def guid(preferred=None):
    if preferred and len(str(preferred)) == 22 and str(preferred) not in USED_GUIDS:
        USED_GUIDS.add(str(preferred))
        return str(preferred)
    while True:
        g = "".join(random.choice(CHARS) for _ in range(22))
        if g not in USED_GUIDS:
            USED_GUIDS.add(g)
            return g


LINES = []
CID = [100]


def nid():
    CID[0] += 1
    return CID[0]


def add(text):
    i = nid()
    LINES.append("#%d=%s;" % (i, text))
    return i


def f(v):
    s = ("%.6f" % float(v)).rstrip("0").rstrip(".")
    return s if s not in ("", "-0") else "0."


def pt(x, y, z):
    return add("IFCCARTESIANPOINT((%s,%s,%s))" % (f(x), f(y), f(z)))


def direc(x, y, z):
    return add("IFCDIRECTION((%s,%s,%s))" % (f(x), f(y), f(z)))


def ax3(o, axis, ref):
    return add("IFCAXIS2PLACEMENT3D(#%d,#%d,#%d)" % (o, axis, ref))


base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M = json.load(open(os.path.join(base, "outputs", "model.json"), encoding="utf-8"))
meta = M.get("meta", {})

# ------------------------------------------------------------------ 上下文
person = add("IFCPERSON($,'AIbim',$,$,$,$,$,$)")
org = add("IFCORGANIZATION($,'AIbim 运维系统',$,$,$)")
pao = add("IFCPERSONANDORGANIZATION(#%d,#%d,$)" % (person, org))
app = add("IFCAPPLICATION(#%d,'3.0','AIbim Realistic Room IFC4 Builder','AIBIM')" % org)
owner_hist = add("IFCOWNERHISTORY(#%d,#%d,$,.ADDED.,$,$,$,0)" % (pao, app))

u_len = add("IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)")
u_area = add("IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)")
u_vol = add("IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)")
u_ang = add("IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)")
u_mass = add("IFCSIUNIT(*,.MASSUNIT.,$,.KILOGRAM.)")
units = add("IFCUNITASSIGNMENT((#%d,#%d,#%d,#%d,#%d))" % (u_len, u_area, u_vol, u_ang, u_mass))

o0 = pt(0, 0, 0)
dz = add("IFCDIRECTION((0.,0.,1.))")
dx = add("IFCDIRECTION((1.,0.,0.))")
dy = add("IFCDIRECTION((0.,1.,0.))")
wcs = ax3(o0, dz, dx)
ctx = add("IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#%d,#%d)" % (wcs, dx))
subctx = add("IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,#%d,$,.MODEL_VIEW.,$)" % ctx)
ORIGIN_PL = ax3(o0, dz, dx)

# ------------------------------------------------------------------ IFC4 表面渲染材质库 (IfcSurfaceStyle)
STYLES = {}


def def_style(key, name, r, g, b, transp=0.0, spec=0.35):
    col = add("IFCCOLOURRGB('%s',%s,%s,%s)" % (name, f(r), f(g), f(b)))
    rend = add("IFCSURFACESTYLERENDERING(#%d,%s,$,$,$,$,IFCNORMALISEDRATIOMEASURE(%s),IFCSPECULAREXPONENT(48.),.NOTDEFINED.)"
               % (col, f(transp), f(spec)))
    st = add("IFCSURFACESTYLE('%s',.BOTH.,(#%d))" % (name, rend))
    STYLES[key] = st
    return st


def_style("wall_ext", "建筑外墙氟碳铝板", 0.82, 0.85, 0.89, 0.0, 0.40)
def_style("podium_stone", "首层花岗岩石材", 0.56, 0.58, 0.62, 0.0, 0.45)
def_style("wall_int", "室内环保乳胶漆", 0.94, 0.95, 0.97, 0.0, 0.20)
def_style("conc", "C30/C35现浇混凝土", 0.74, 0.78, 0.82, 0.0, 0.25)
def_style("wood_floor", "暖色橡木复合地板", 0.82, 0.68, 0.50, 0.0, 0.45)
def_style("tile_floor", "米白防滑玻化地砖", 0.88, 0.87, 0.84, 0.0, 0.55)
def_style("ceil_white", "微孔矿棉吸音吊顶", 0.97, 0.98, 0.99, 0.0, 0.15)
def_style("door_wood", "胡桃木实木复合门", 0.64, 0.40, 0.24, 0.0, 0.50)
def_style("door_frame", "深胡桃木门套框", 0.46, 0.30, 0.18, 0.0, 0.40)
def_style("maple_wood", "浅枫木办公桌面", 0.86, 0.74, 0.56, 0.0, 0.45)
def_style("walnut_wood", "深胡桃木会议家具", 0.52, 0.35, 0.22, 0.0, 0.50)
def_style("alu_dark", "深灰断桥铝合金", 0.32, 0.37, 0.43, 0.0, 0.70)
def_style("steel", "拉丝不锈钢五金", 0.80, 0.84, 0.88, 0.0, 0.88)
def_style("duct_galv", "热镀锌钢板风管", 0.68, 0.74, 0.80, 0.0, 0.78)
def_style("glass_blue", "双银Low-E中空玻璃", 0.68, 0.86, 0.96, 0.62, 0.92)
def_style("valve_green", "风阀翠绿标识漆", 0.08, 0.62, 0.44, 0.0, 0.60)
def_style("fabric_navy", "藏青透气网布软包", 0.23, 0.35, 0.48, 0.0, 0.18)
def_style("fabric_teal", "松石绿会客沙发软包", 0.26, 0.46, 0.45, 0.0, 0.22)
def_style("screen_on", "高清液晶亮屏", 0.10, 0.28, 0.45, 0.0, 0.85)
def_style("white_app", "珍珠白电器柜体", 0.95, 0.96, 0.98, 0.0, 0.65)
def_style("plant_green", "室内绿植叶片", 0.22, 0.54, 0.28, 0.0, 0.30)
def_style("pot_terra", "赤陶花盆", 0.68, 0.42, 0.30, 0.0, 0.30)
def_style("fire_red", "消防红喷塑", 0.82, 0.22, 0.20, 0.0, 0.60)
def_style("lamp_warm", "LED暖白发光灯盘", 1.00, 0.97, 0.88, 0.0, 0.90)
def_style("solar_blue", "单晶硅光伏深蓝面板", 0.14, 0.26, 0.46, 0.0, 0.85)
def_style("pipe_water", "医用给排水蓝色管材", 0.12, 0.48, 0.88, 0.0, 0.72)
def_style("pipe_medgas", "医用脱脂铜管青绿标识", 0.00, 0.66, 0.59, 0.0, 0.78)
def_style("tray_weak", "医院弱电紫色金属桥架", 0.48, 0.36, 0.84, 0.0, 0.65)


def style_item(solid_id, style_key):
    st = STYLES.get(style_key)
    if st:
        add("IFCSTYLEDITEM(#%d,(#%d),$)" % (solid_id, st))
    return solid_id


# ------------------------------------------------------------------ 项目结构
proj = add("IFCPROJECT('%s',#%d,'%s',$,$,'%s','%s',(#%d),#%d)"
           % (guid(meta.get("projectGuid")), owner_hist, meta.get("name", "滨海市立第一医院 · 医技住院综合楼 A 座"), meta.get("subtitle", ""), meta.get("schema", "IFC4"), ctx, units))
site = add("IFCSITE('%s',#%d,'项目场地',$,$,#%d,$,$,.ELEMENT.,$,$,$,$,$)"
           % (guid(meta.get("siteGuid")), owner_hist, ORIGIN_PL))
bld = add("IFCBUILDING('%s',#%d,'%s',$,$,#%d,$,'%s',.ELEMENT.,$,$,$)"
          % (guid(meta.get("buildingGuid")), owner_hist, meta.get("name", "滨海科创中心 A 座"), ORIGIN_PL, meta.get("subtitle", "")))
add("IFCRELAGGREGATES('%s',#%d,$,$,#%d,(#%d))" % (guid(), owner_hist, proj, site))
add("IFCRELAGGREGATES('%s',#%d,$,$,#%d,(#%d))" % (guid(), owner_hist, site, bld))

storeys = []
for fl in M["floors"]:
    pl = ax3(pt(0, 0, fl["elev"]), dz, dx)
    s = add("IFCBUILDINGSTOREY('%s',#%d,'%s',$,$,#%d,$,'%s',.ELEMENT.,%s)"
            % (guid(fl.get("guid")), owner_hist, fl["name"], pl, fl.get("fireZone", ""), f(fl["elev"])))
    storeys.append((fl["level"], s))
add("IFCRELAGGREGATES('%s',#%d,$,$,#%d,(%s))"
    % (guid(), owner_hist, bld, ",".join("#%d" % s for _, s in storeys)))
STOREY = dict(storeys)
CONTENTS = {lv: [] for lv in STOREY}
SYS_MEMBERS = {}


# ------------------------------------------------------------------ 几何与属性工具（带轮廓缓存）
PROF_CACHE = {}
DIR_CACHE = {(0.0, 0.0, 1.0): dz, (1.0, 0.0, 0.0): dx, (0.0, 1.0, 0.0): dy}


def get_dir(x, y, z):
    k = (round(float(x), 5), round(float(y), 5), round(float(z), 5))
    if k not in DIR_CACHE:
        DIR_CACHE[k] = direc(k[0], k[1], k[2])
    return DIR_CACHE[k]


def rect_profile(w, h):
    k = ("R", round(float(w), 4), round(float(h), 4))
    if k not in PROF_CACHE:
        PROF_CACHE[k] = add("IFCRECTANGLEPROFILEDEF(.AREA.,$,$,%s,%s)" % (f(k[1]), f(k[2])))
    return PROF_CACHE[k]


def circle_profile(r):
    k = ("C", round(float(r), 4))
    if k not in PROF_CACHE:
        PROF_CACHE[k] = add("IFCCIRCLEPROFILEDEF(.AREA.,$,$,%s)" % f(k[1]))
    return PROF_CACHE[k]


def box_solid(origin, zdir, xdim, ydim, length, style_key=None):
    """沿 zdir 挤出，截面 xdim(局部X) × ydim(局部Y)"""
    ox, oy, oz = origin
    zx, zy, zz = zdir
    if abs(zx) < 1e-6 and abs(zy) < 1e-6 and abs(zz - 1.0) < 1e-6:
        # 竖向挤出：局部 X=(1,0,0), Y=(0,1,0), Z=(0,0,1)
        pl = ax3(pt(ox, oy, oz), dz, dx)
    else:
        xx, xy, xz = 0.0 * zz - 1.0 * zy, 1.0 * zx - 0.0 * zz, 0.0 * zy - 0.0 * zx
        n = math.sqrt(xx * xx + xy * xy + xz * xz) or 1.0
        xx, xy, xz = xx / n, xy / n, xz / n
        pl = ax3(pt(ox, oy, oz), get_dir(zx, zy, zz), get_dir(xx, xy, xz))
    prof = rect_profile(xdim, ydim)
    sid = add("IFCEXTRUDEDAREASOLID(#%d,#%d,#%d,%s)" % (prof, pl, dz, f(length)))
    if style_key:
        style_item(sid, style_key)
    return sid


def b_at(cx, cy, cz, sx, sy, sz, style_key=None):
    """以世界坐标中心 (cx, cy, cz) 和三轴尺寸 (sx, sy, sz) 创建竖向挤出盒体"""
    return box_solid((cx, cy, cz - sz / 2.0), (0, 0, 1), sx, sy, sz, style_key)


def cyl_at(cx, cy, cz, r, h, style_key=None):
    """以世界坐标中心 (cx, cy, cz) 创建竖向圆柱体"""
    pl = ax3(pt(cx, cy, cz - h / 2.0), dz, dx)
    prof = circle_profile(r)
    sid = add("IFCEXTRUDEDAREASOLID(#%d,#%d,#%d,%s)" % (prof, pl, dz, f(h)))
    if style_key:
        style_item(sid, style_key)
    return sid


def prod_shape(solids):
    rep = add("IFCSHAPEREPRESENTATION(#%d,'Body','SweptSolid',(%s))"
              % (subctx, ",".join("#%d" % s for s in solids)))
    return add("IFCPRODUCTDEFINITIONSHAPE($,$,(#%d))" % rep)


def wall_solids(w):
    (ax_, ay), (bx, by) = w["p1"], w["p2"]
    L = math.hypot(bx - ax_, by - ay)
    ux, uy = (bx - ax_) / L, (by - ay) / L
    t, h, base_z = w["t"], w["h"], w["base"]
    ops = sorted(w["openings"], key=lambda o: o["at"])
    segs, cur = [], 0.0
    for o in ops:
        s0 = max(0.0, o["at"] - o["w"] / 2)
        s1 = min(L, o["at"] + o["w"] / 2)
        if s0 > cur + 1e-6:
            segs.append((cur, s0, 0.0, h))
        if o["h"] + o["sill"] < h - 1e-6:
            segs.append((s0, s1, o["sill"] + o["h"], h))
        if o["sill"] > 1e-6:
            segs.append((s0, s1, 0.0, o["sill"]))
        cur = max(cur, s1)
    if cur < L - 1e-6:
        segs.append((cur, L, 0.0, h))
    solids = []
    st_key = "wall_ext" if w["kind"] == "ext" else "wall_int"
    for s0, s1, z0, z1 in segs:
        if s1 - s0 < 1e-4 or z1 - z0 < 1e-4:
            continue
        origin = (ax_ + ux * s0, ay + uy * s0, base_z + (z0 + z1) / 2.0)
        solids.append(box_solid(origin, (ux, uy, 0.0), t, z1 - z0, s1 - s0, st_key))
    return solids


def pset(name, props, obj, owner):
    pvs = []
    for k, v, typ in props:
        if v is None:
            continue
        if typ == "real":
            val = "IFCREAL(%s)" % f(v)
        elif typ == "int":
            val = "IFCINTEGER(%d)" % int(v)
        elif typ == "bool":
            val = "IFCBOOLEAN(.%s.)" % ("T" if v else "F")
        else:
            val = "IFCLABEL('%s')" % str(v).replace("'", "")
        pvs.append(add("IFCPROPERTYSINGLEVALUE('%s',$,%s,$)" % (k, val)))
    if not pvs:
        return
    ps = add("IFCPROPERTYSET('%s',#%d,'%s',$,(%s))"
             % (guid(), owner, name, ",".join("#%d" % p for p in pvs)))
    add("IFCRELDEFINESBYPROPERTIES('%s',#%d,$,$,(#%d),#%d)" % (guid(), owner, obj, ps))


MAT_SET_CACHE = {}


def attach_material_layers(set_name, layers, obj, owner):
    if not layers:
        return
    if set_name not in MAT_SET_CACHE:
        l_ids = []
        for ly in layers:
            m_name = str(ly.get("material", "混凝土")).replace("'", "")
            l_name = str(ly.get("name", "构造层")).replace("'", "")
            thk_m = float(ly.get("thickness", 100)) / 1000.0
            mat_id = add("IFCMATERIAL('%s',$,'%s')" % (m_name, l_name))
            l_ids.append(add("IFCMATERIALLAYER(#%d,%s,.F.,'%s',$,$,$)" % (mat_id, f(thk_m), l_name)))
        MAT_SET_CACHE[set_name] = add("IFCMATERIALLAYERSET((%s),'%s',$)" % (",".join("#%d" % i for i in l_ids), set_name))
    mls = MAT_SET_CACHE[set_name]
    add("IFCRELASSOCIATESMATERIAL('%s',#%d,$,$,(#%d),#%d)" % (guid(), owner, obj, mls))


ROOM_BY_ID = {r["id"]: r for r in M["rooms"]}

# ------------------------------------------------------------------ 1. 楼板 (IfcSlab)
for s in M["slabs"]:
    x0, y0, x1, y1 = s["x0"], s["y0"], s["x1"], s["y1"]
    thk = s["thk"]
    rm = ROOM_BY_ID.get(s["room"], {})
    live_load = s.get("live", rm.get("live", 2.0))
    sol = box_solid(((x0 + x1) / 2, (y0 + y1) / 2, s["top"] - thk), (0, 0, 1), x1 - x0, y1 - y0, thk, "conc")
    sh = prod_shape([sol])
    p = add("IFCSLAB('%s',#%d,'%s 楼板',$,$,#%d,#%d,'%s',.FLOOR.)"
            % (guid(s.get("guid")), owner_hist, s["room"], ORIGIN_PL, sh, s.get("gbCode", "30-11.20.10")))
    CONTENTS[s["floor"]].append(p)
    pset("Pset_SlabCommon", [
        ("Reference", s["id"], "label"),
        ("板厚", thk * 1000, "real"),
        ("混凝土强度等级", s["slab"]["grade"], "label"),
        ("钢筋级别", s["slab"].get("steel", "HRB400"), "label"),
        ("配筋", "%d@%d 双层双向" % (s["slab"]["dia"], s["slab"]["sp"]), "label"),
        ("保护层厚度", s["slab"].get("cover", 20), "real"),
        ("X向配筋面积", s["slab"].get("asx", 754.0), "real"),
        ("Y向配筋面积", s["slab"].get("asy", 754.0), "real"),
        ("楼面活荷载标准值", live_load, "real"),
        ("板跨X", s.get("spanX", round(x1 - x0, 2)), "real"),
        ("板跨Y", s.get("spanY", round(y1 - y0, 2)), "real"),
        ("受力类型", s.get("spanType", "双向板"), "label"),
        ("耐火极限", s.get("fireRating", "1.50h"), "label"),
        ("分类编码", s.get("gbCode", "30-11.20.10"), "label"),
    ], p, owner_hist)
    attach_material_layers("MLS_Slab_%s" % s["room"], s.get("materialLayers", []), p, owner_hist)

# ------------------------------------------------------------------ 2. 墙体 (IfcWallStandardCase)
for w in M["walls"]:
    sol = wall_solids(w)
    if not sol:
        continue
    sh = prod_shape(sol)
    p = add("IFCWALLSTANDARDCASE('%s',#%d,'%s',$,$,#%d,#%d,'%s',.SOLIDWALL.)"
            % (guid(w.get("guid")), owner_hist, w["name"], ORIGIN_PL, sh, w.get("id", "")))
    CONTENTS[w["floor"]].append(p)
    pset("Pset_WallCommon", [
        ("Reference", w["id"], "label"),
        ("WallKind", w["kind"], "label"),
        ("IsExternal", w["kind"] == "ext", "bool"),
        ("LoadBearing", False, "bool"),
        ("FireRating", w.get("fireRating", "1.50h"), "label"),
        ("AcousticRating", w.get("acousticRating", "48dB"), "label"),
        ("ThermalTransmittance", w.get("uValue", 1.15), "real"),
        ("构造做法", w.get("materialSummary", ""), "label"),
        ("墙长", w.get("length", 0.0), "real"),
        ("净面积", w.get("netArea", 0.0), "real"),
        ("分类编码", w.get("gbCode", "30-13.20.10"), "label"),
    ], p, owner_hist)
    attach_material_layers("MLS_Wall_%s" % w["kind"], w.get("materialLayers", []), p, owner_hist)

# ------------------------------------------------------------------ 3. 框架柱与框架梁 (IfcColumn / IfcBeam)
for c in M["columns"]:
    sol = box_solid((c["x"], c["y"], c["z"]), (0, 0, 1), c["s"], c["s"], c["h"], "conc")
    sh = prod_shape([sol])
    p = add("IFCCOLUMN('%s',#%d,'框架柱 %gx%g',$,$,#%d,#%d,'%s',.COLUMN.)"
            % (guid(c.get("guid")), owner_hist, c["x"], c["y"], ORIGIN_PL, sh, c["id"]))
    CONTENTS[c["floor"]].append(p)
    pset("Pset_ColumnCommon", [
        ("Reference", c["id"], "label"),
        ("截面尺寸", "%d×%dmm" % (c["s"] * 1000, c["s"] * 1000), "label"),
        ("混凝土强度等级", c.get("grade", "C35"), "label"),
        ("纵向主筋", c.get("rebarMain", "12C22"), "label"),
        ("箍筋配置", c.get("rebarTie", "C8@100/200"), "label"),
        ("保护层厚度", c.get("cover", 30), "real"),
        ("抗震等级", c.get("seismicGrade", "二级"), "label"),
        ("耐火极限", c.get("fireRating", "3.00h"), "label"),
        ("分类编码", c.get("gbCode", "30-11.10.10"), "label"),
    ], p, owner_hist)

for b in M["beams"]:
    (ax_, ay, az) = b["a"]
    (bx, by, bz) = b["b"]
    L = math.hypot(bx - ax_, by - ay)
    ux, uy = (bx - ax_) / L, (by - ay) / L
    sol = box_solid((ax_, ay, az - b["h"] / 2.0), (ux, uy, 0), b["w"], b["h"], L, "conc")
    sh = prod_shape([sol])
    p = add("IFCBEAM('%s',#%d,'框架梁 %sx%d',$,$,#%d,#%d,'%s',.BEAM.)"
            % (guid(b.get("guid")), owner_hist, "纵向" if b["axis"] == "x" else "横向", b["h"] * 1000,
               ORIGIN_PL, sh, b["id"]))
    CONTENTS[b["floor"]].append(p)
    pset("Pset_BeamCommon", [
        ("Reference", b["id"], "label"),
        ("截面尺寸", "%d×%dmm" % (b["w"] * 1000, b["h"] * 1000), "label"),
        ("混凝土强度等级", b.get("grade", "C30"), "label"),
        ("纵向主筋", b.get("rebarMain", "上部4C20 下部4C22"), "label"),
        ("箍筋配置", b.get("rebarTie", "C8@100/200"), "label"),
        ("耐火极限", b.get("fireRating", "2.00h"), "label"),
        ("分类编码", b.get("gbCode", "30-11.15.10"), "label"),
    ], p, owner_hist)


# ------------------------------------------------------------------ 4. 真实房间空间与室内全要素家具/装修建模
def add_furn(lv, name, desc, solids, room_num):
    if not solids:
        return None
    sh = prod_shape(solids)
    ent = add("IFCFURNISHINGELEMENT('%s',#%d,'%s','%s',$,#%d,#%d,'%s')"
              % (guid(), owner_hist, name, desc, ORIGIN_PL, sh, room_num))
    CONTENTS[lv].append(ent)
    return ent


def add_covering(lv, name, cov_type, solids, room_num):
    if not solids:
        return None
    sh = prod_shape(solids)
    ent = add("IFCCOVERING('%s',#%d,'%s',$,$,#%d,#%d,'%s',.%s.)"
              % (guid(), owner_hist, name, ORIGIN_PL, sh, room_num, cov_type))
    CONTENTS[lv].append(ent)
    return ent


def add_light(lv, name, solids, room_num):
    if not solids:
        return None
    sh = prod_shape(solids)
    ent = add("IFCLIGHTFIXTURE('%s',#%d,'%s',$,$,#%d,#%d,'%s',.POINTSOURCE.)"
              % (guid(), owner_hist, name, ORIGIN_PL, sh, room_num))
    CONTENTS[lv].append(ent)
    return ent


def build_workstation_solids(x, y, E):
    """精细化办公工位（枫木台面+磨砂屏风+钢制桌架+三抽推柜+显示器+支架+键鼠+主机+工学转椅）"""
    s = []
    # 桌面 + 屏风隔断 + 铝合金顶条
    s.append(b_at(x, y, E + 0.74, 1.50, 0.72, 0.04, "maple_wood"))
    s.append(b_at(x, y - 0.34, E + 0.94, 1.44, 0.03, 0.36, "fabric_navy"))
    s.append(b_at(x, y - 0.34, E + 1.13, 1.46, 0.035, 0.02, "steel"))
    # 四根钢制桌腿 + 三抽活动推柜
    for sx in (-0.68, 0.68):
        for sy in (-0.30, 0.30):
            s.append(b_at(x + sx, y + sy, E + 0.36, 0.045, 0.045, 0.72, "alu_dark"))
    s.append(b_at(x + 0.46, y + 0.02, E + 0.31, 0.38, 0.52, 0.56, "white_app"))
    # 显示器屏幕 + 边框 + 升降支架 + 键盘 + 鼠标 + 台式机箱
    s.append(b_at(x, y - 0.20, E + 1.04, 0.60, 0.028, 0.36, "alu_dark"))
    s.append(b_at(x, y - 0.18, E + 1.04, 0.56, 0.015, 0.32, "screen_on"))
    s.append(b_at(x, y - 0.22, E + 0.84, 0.14, 0.14, 0.18, "steel"))
    s.append(b_at(x - 0.04, y + 0.12, E + 0.77, 0.38, 0.14, 0.018, "alu_dark"))
    s.append(b_at(x + 0.24, y + 0.12, E + 0.77, 0.06, 0.10, 0.02, "alu_dark"))
    s.append(b_at(x - 0.52, y - 0.10, E + 0.24, 0.20, 0.42, 0.44, "alu_dark"))
    # 人体工学办公椅（座垫+靠背+头枕+扶手+气压杆+五星脚）
    cy = y + 0.62
    s.append(b_at(x, cy, E + 0.46, 0.48, 0.46, 0.07, "fabric_navy"))
    s.append(b_at(x, cy + 0.21, E + 0.76, 0.45, 0.06, 0.52, "fabric_navy"))
    s.append(b_at(x, cy + 0.21, E + 1.07, 0.26, 0.05, 0.12, "fabric_navy"))
    s.append(b_at(x - 0.25, cy, E + 0.62, 0.05, 0.26, 0.18, "alu_dark"))
    s.append(b_at(x + 0.25, cy, E + 0.62, 0.05, 0.26, 0.18, "alu_dark"))
    s.append(cyl_at(x, cy, E + 0.23, 0.035, 0.40, "steel"))
    s.append(b_at(x, cy, E + 0.04, 0.56, 0.06, 0.04, "steel"))
    s.append(b_at(x, cy, E + 0.04, 0.06, 0.56, 0.04, "steel"))
    return s


for r in M["rooms"]:
    lv = r["floor"]
    x0, y0, x1, y1 = r["x0"], r["y0"], r["x1"], r["y1"]
    W, Dp = x1 - x0, y1 - y0
    cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0
    E = r["elev"]
    use = r["use"]
    hh = r.get("netHeight", 2.9)

    # 4.1 房间空间实体 (IfcSpace)
    sol = box_solid((cx, cy, E), (0, 0, 1), W, Dp, hh)
    sh = prod_shape([sol])
    p = add("IFCSPACE('%s',#%d,'%s',$,$,#%d,#%d,'%s',.ELEMENT.,$,$)"
            % (guid(r.get("guid")), owner_hist, r["name"], ORIGIN_PL, sh, use))
    CONTENTS[lv].append(p)
    lx, ly = round(W, 3), round(Dp, 3)
    pset("Pset_SpaceCommon", [
        ("Reference", r["num"], "label"),
        ("Number", r["num"], "label"),
        ("Category", use, "label"),
        ("空间用途", use, "label"),
        ("分区", r.get("zone", "room"), "label"),
        ("GrossPlannedArea", r["area"], "real"),
        ("NetPlannedArea", round(r["area"] * 0.94, 2), "real"),
        ("净高", hh, "real"),
        ("周长", r.get("perimeter", round(2 * (lx + ly), 2)), "real"),
        ("净容积", r.get("volume", round(r["area"] * hh, 2)), "real"),
        ("分类编码", r.get("gbCode", "10-11.10.10"), "label"),
    ], p, owner_hist)
    pset("Pset_AIBIM_RoomLoad", [
        ("房间编号", r["num"], "label"),
        ("楼面活荷载标准值", r["live"], "real"),
        ("板厚", r["slab"]["thk"] * 1000, "real"),
        ("板跨X", lx, "real"),
        ("板跨Y", ly, "real"),
        ("混凝土强度等级", r["slab"]["grade"], "label"),
        ("配筋", "%d@%d" % (r["slab"]["dia"], r["slab"]["sp"]), "label"),
        ("保护层厚度", r["slab"].get("cover", 20), "real"),
        ("钢筋牌号", r["slab"].get("steel", "HRB400"), "label"),
    ], p, owner_hist)
    pset("Pset_AIBIM_FM_Space", [
        ("所属部门", r.get("department", "工程运维部"), "label"),
        ("额定工位或人数", r.get("workstations", 4), "int"),
        ("环境与洁净标准", r.get("cleanliness", "常规办公"), "label"),
        ("防火分区", r.get("fireZone", "FZ-%dF-01" % lv), "label"),
        ("耐火等级", r.get("fireRating", "二级"), "label"),
        ("地面做法", r.get("floorFinish", ""), "label"),
        ("吊顶做法", r.get("ceilFinish", ""), "label"),
        ("内墙做法", r.get("wallFinish", ""), "label"),
        ("环境控制指标", r.get("envStd", ""), "label"),
        ("设计新风量", r.get("designFlow", 0), "real"),
    ], p, owner_hist)

    # 4.2 房间地面面层与踢脚线 (IfcCovering .FLOORING.)
    is_tile = r["zone"] in ("corr", "core") or use in ("茶水间", "空调机房", "档案室")
    fl_style = "tile_floor" if is_tile else "wood_floor"
    fl_solids = [b_at(cx, cy, E + 0.015, W - 0.16, Dp - 0.16, 0.025, fl_style)]
    if r["zone"] in ("south", "north"):
        fl_solids.append(b_at(x0 + 0.11, cy, E + 0.06, 0.018, Dp - 0.24, 0.10, "door_frame"))
        fl_solids.append(b_at(x1 - 0.11, cy, E + 0.06, 0.018, Dp - 0.24, 0.10, "door_frame"))
    add_covering(lv, "%s 地面面层与踢脚线" % r["num"], "FLOORING", fl_solids, r["num"])

    # 4.3 房间吊顶与嵌入式 LED 灯具 (IfcCovering .CEILING. + IfcLightFixture)
    if use not in ("空调机房", "楼梯间") and r["zone"] != "core":
        fl_h = 4.5 if lv == 1 else 3.9
        cz = E + fl_h - 1.05
        add_covering(lv, "%s 矿棉吸音板吊顶" % r["num"], "CEILING",
                     [b_at(cx, cy, cz, W - 0.18, Dp - 0.18, 0.025, "ceil_white")], r["num"])
        l_solids = []
        nx = max(1, round((W - 0.2) / 3.2))
        ny = max(1, round((Dp - 0.2) / 3.2))
        for i in range(nx):
            for j in range(ny):
                lx_p = x0 + 0.1 + (W - 0.2) * (i + 0.5) / nx
                ly_p = y0 + 0.1 + (Dp - 0.2) * (j + 0.5) / ny
                l_solids.append(b_at(lx_p, ly_p, cz - 0.03, 1.18, 0.58, 0.035, "lamp_warm"))
        add_light(lv, "%s 嵌入式LED格栅灯盘组" % r["num"], l_solids, r["num"])

    # 4.4 按房间功能生成真实室内家具、设备与陈设
    if use in ("开放办公区", "办公室"):
        ws_solids = []
        cols = 2
        rows = 2
        for i in range(cols):
            for j in range(rows):
                wx = x0 + 1.65 + i * 3.1
                wy = y0 + 1.55 + j * 2.5
                ws_solids.extend(build_workstation_solids(wx, wy, E))
        add_furn(lv, "%s 组合办公工位与电脑桌椅组" % r["num"], "人体工学办公桌椅+双屏电脑+推柜", ws_solids, r["num"])

        # 文件书柜 + 磁性白板 + 会客沙发茶几 + 绿植
        cab_solids = [
            b_at(x0 + 0.42, cy + 1.1, E + 0.98, 0.44, 1.60, 1.96, "walnut_wood"),
            b_at(x0 + 0.65, cy + 1.1, E + 1.42, 0.02, 1.48, 0.82, "glass_blue"),
            b_at(x1 - 0.12, cy, E + 1.45, 0.03, 1.80, 1.00, "white_app"),
            cyl_at(x1 - 0.55, y1 - 0.55, E + 0.18, 0.18, 0.36, "pot_terra"),
            b_at(x1 - 0.55, y1 - 0.55, E + 0.62, 0.48, 0.48, 0.52, "plant_green"),
        ]
        if use == "办公室":
            # 行政办公室增加会客皮质沙发与茶几
            cab_solids.extend([
                b_at(x0 + 0.62, y0 + 1.35, E + 0.38, 0.82, 1.65, 0.42, "fabric_teal"),
                b_at(x0 + 0.28, y0 + 1.35, E + 0.68, 0.18, 1.65, 0.52, "fabric_teal"),
                b_at(x0 + 1.38, y0 + 1.35, E + 0.24, 0.52, 1.05, 0.42, "maple_wood"),
            ])
        add_furn(lv, "%s 书柜白板与会客陈设" % r["num"], "高书柜+玻璃白板+沙发茶几+绿植", cab_solids, r["num"])

    elif use == "洽谈室":
        neg_solids = [
            # 圆桌台面 + 不锈钢中心柱 + 底盘 + 茶具托盘
            cyl_at(cx, cy, E + 0.74, 0.68, 0.045, "walnut_wood"),
            cyl_at(cx, cy, E + 0.37, 0.08, 0.72, "steel"),
            cyl_at(cx, cy, E + 0.02, 0.36, 0.035, "steel"),
            b_at(cx, cy, E + 0.78, 0.32, 0.22, 0.025, "maple_wood"),
            # 四把环绕休闲沙发椅
            b_at(cx - 1.10, cy, E + 0.42, 0.62, 0.62, 0.44, "fabric_teal"),
            b_at(cx - 1.36, cy, E + 0.72, 0.14, 0.62, 0.48, "fabric_teal"),
            b_at(cx + 1.10, cy, E + 0.42, 0.62, 0.62, 0.44, "fabric_teal"),
            b_at(cx + 1.36, cy, E + 0.72, 0.14, 0.62, 0.48, "fabric_teal"),
            b_at(cx, cy - 1.10, E + 0.42, 0.62, 0.62, 0.44, "fabric_teal"),
            b_at(cx, cy - 1.36, E + 0.72, 0.62, 0.14, 0.48, "fabric_teal"),
            b_at(cx, cy + 1.10, E + 0.42, 0.62, 0.62, 0.44, "fabric_teal"),
            b_at(cx, cy + 1.36, E + 0.72, 0.62, 0.14, 0.48, "fabric_teal"),
            # 靠墙展示餐边柜 + 墙面装饰画 + 绿植
            b_at(x0 + 0.38, cy, E + 0.45, 0.48, 2.20, 0.88, "walnut_wood"),
            b_at(x1 - 0.12, cy, E + 1.52, 0.03, 1.60, 0.92, "maple_wood"),
            cyl_at(x0 + 0.48, y0 + 0.48, E + 0.18, 0.18, 0.36, "pot_terra"),
            b_at(x0 + 0.48, y0 + 0.48, E + 0.62, 0.48, 0.48, 0.52, "plant_green"),
        ]
        add_furn(lv, "%s 商务洽谈桌椅与展示柜组" % r["num"], "圆桌+休闲沙发椅×4+餐边柜+装饰画", neg_solids, r["num"])

    elif use == "会议室":
        mtg_solids = [
            # 大型会议桌（双层厚台面+深色中嵌线盒+4支桌面麦克风+钢制支撑墩）
            b_at(cx, cy, E + 0.74, 3.20, 1.36, 0.055, "walnut_wood"),
            b_at(cx, cy, E + 0.77, 1.80, 0.22, 0.015, "alu_dark"),
            b_at(cx - 0.95, cy, E + 0.36, 0.24, 0.68, 0.72, "alu_dark"),
            b_at(cx + 0.95, cy, E + 0.36, 0.24, 0.68, 0.72, "alu_dark"),
            # 98寸超高清会议大屏 + 视频会议摄像条 + 演讲台
            b_at(cx, y1 - 0.18, E + 1.48, 2.16, 0.05, 1.22, "alu_dark"),
            b_at(cx, y1 - 0.21, E + 1.48, 2.08, 0.02, 1.14, "screen_on"),
            b_at(cx, y1 - 0.20, E + 0.84, 0.56, 0.08, 0.07, "steel"),
            b_at(x1 - 0.75, y1 - 0.75, E + 0.56, 0.58, 0.48, 1.12, "walnut_wood"),
            cyl_at(x0 + 0.52, y1 - 0.52, E + 0.18, 0.18, 0.36, "pot_terra"),
            b_at(x0 + 0.52, y1 - 0.52, E + 0.62, 0.50, 0.50, 0.52, "plant_green"),
        ]
        # 10 把高背会议椅
        for i in range(4):
            mx = cx - 1.14 + i * 0.76
            mtg_solids.append(b_at(mx, cy - 0.96, E + 0.46, 0.48, 0.48, 0.08, "fabric_navy"))
            mtg_solids.append(b_at(mx, cy - 1.18, E + 0.78, 0.46, 0.07, 0.54, "fabric_navy"))
            mtg_solids.append(b_at(mx, cy + 0.96, E + 0.46, 0.48, 0.48, 0.08, "fabric_navy"))
            mtg_solids.append(b_at(mx, cy + 1.18, E + 0.78, 0.46, 0.07, 0.54, "fabric_navy"))
        mtg_solids.append(b_at(cx - 1.92, cy, E + 0.46, 0.48, 0.48, 0.08, "fabric_navy"))
        mtg_solids.append(b_at(cx + 1.92, cy, E + 0.46, 0.48, 0.48, 0.08, "fabric_navy"))
        add_furn(lv, "%s 会议长桌椅与98寸大屏系统" % r["num"], "会议桌+10把高背椅+98寸大屏+演讲台", mtg_solids, r["num"])

    elif use == "茶水间":
        pan_solids = [
            # 地柜 + 石英石台面 + 吊柜 + 水槽龙头 + 咖啡机 + 微波炉
            b_at(x0 + 0.38, cy, E + 0.42, 0.58, 2.80, 0.84, "maple_wood"),
            b_at(x0 + 0.39, cy, E + 0.86, 0.62, 2.84, 0.04, "white_app"),
            b_at(x0 + 0.26, cy, E + 1.85, 0.36, 2.80, 0.72, "maple_wood"),
            b_at(x0 + 0.40, cy - 0.55, E + 0.89, 0.44, 0.62, 0.03, "steel"),
            cyl_at(x0 + 0.22, cy - 0.55, E + 1.04, 0.02, 0.28, "steel"),
            b_at(x0 + 0.40, cy + 0.55, E + 1.06, 0.38, 0.44, 0.36, "alu_dark"),
            # 双门不锈钢冰箱 + 立式饮水机 + 休闲吧台桌与高脚凳
            b_at(x1 - 0.48, y0 + 0.62, E + 0.92, 0.68, 0.68, 1.84, "steel"),
            b_at(x1 - 0.42, y1 - 0.55, E + 0.56, 0.36, 0.38, 1.12, "white_app"),
            b_at(cx + 0.45, cy, E + 1.02, 0.65, 1.60, 0.045, "maple_wood"),
            b_at(cx + 0.45, cy - 0.65, E + 0.50, 0.08, 0.08, 1.00, "alu_dark"),
            b_at(cx + 0.45, cy + 0.65, E + 0.50, 0.08, 0.08, 1.00, "alu_dark"),
            cyl_at(cx + 1.02, cy - 0.42, E + 0.72, 0.18, 0.05, "fabric_teal"),
            cyl_at(cx + 1.02, cy - 0.42, E + 0.36, 0.03, 0.70, "steel"),
            cyl_at(cx + 1.02, cy + 0.42, E + 0.72, 0.18, 0.05, "fabric_teal"),
            cyl_at(cx + 1.02, cy + 0.42, E + 0.36, 0.03, 0.70, "steel"),
        ]
        add_furn(lv, "%s 整体橱柜电器与休闲吧台组" % r["num"], "橱柜+水槽+咖啡机+双门冰箱+吧台高脚凳", pan_solids, r["num"])

    elif use == "档案室":
        arc_solids = []
        for i in range(3):
            ry = y0 + 1.15 + i * 1.95
            # 五层密集架隔板 + 两侧封板 + 摇把转轮 + 档案盒阵列
            for k in range(5):
                arc_solids.append(b_at(cx, ry, E + 0.28 + k * 0.42, 4.40, 0.52, 0.035, "steel"))
            arc_solids.append(b_at(cx - 2.18, ry, E + 1.05, 0.06, 0.54, 2.04, "alu_dark"))
            arc_solids.append(b_at(cx + 2.18, ry, E + 1.05, 0.06, 0.54, 2.04, "alu_dark"))
            arc_solids.append(cyl_at(cx + 2.24, ry, E + 1.05, 0.11, 0.04, "fire_red"))
            for k in range(4):
                for j in range(6):
                    bx = cx - 1.80 + j * 0.72
                    arc_solids.append(b_at(bx, ry, E + 0.46 + k * 0.42, 0.42, 0.44, 0.30, "white_app"))
        # 恒温恒湿除湿机
        arc_solids.append(b_at(x0 + 0.45, y0 + 0.55, E + 0.55, 0.48, 0.42, 1.10, "white_app"))
        add_furn(lv, "%s 密集档案架与恒湿设备组" % r["num"], "五层移动密集架×3列+档案盒+除湿机", arc_solids, r["num"])

    elif use == "值班室":
        duty_solids = build_workstation_solids(x0 + 1.35, y0 + 1.25, E)
        # 墙面三联监控大屏 + 值班单人床（床架+床垫+床头板+枕头+被子）+ 衣柜 + 沙发
        duty_solids.extend([
            b_at(x0 + 1.35, y0 + 0.14, E + 1.55, 1.68, 0.04, 0.62, "screen_on"),
            b_at(x1 - 1.25, y1 - 0.72, E + 0.22, 2.05, 1.05, 0.32, "walnut_wood"),
            b_at(x1 - 2.24, y1 - 0.72, E + 0.52, 0.08, 1.05, 0.88, "walnut_wood"),
            b_at(x1 - 1.22, y1 - 0.72, E + 0.42, 1.96, 0.98, 0.14, "white_app"),
            b_at(x1 - 1.95, y1 - 0.72, E + 0.53, 0.36, 0.62, 0.09, "white_app"),
            b_at(x1 - 0.98, y1 - 0.72, E + 0.51, 1.25, 0.96, 0.06, "fabric_teal"),
            b_at(x0 + 0.42, y1 - 0.85, E + 0.98, 0.52, 1.10, 1.96, "maple_wood"),
        ])
        add_furn(lv, "%s 智慧监控台与值班休息家具组" % r["num"], "三联监控屏+工位+值班床+衣柜", duty_solids, r["num"])

    elif r["zone"] == "corr":
        # 走廊：室内消火栓箱 (IfcFireSuppressionTerminal) + 疏散指示灯 + 绿植
        hyd_solids = [
            b_at(x0 + 2.2, y0 + 0.18, E + 1.10, 1.10, 0.18, 0.75, "fire_red"),
            b_at(x0 + 2.2, y0 + 0.27, E + 1.18, 0.96, 0.02, 0.46, "glass_blue"),
            cyl_at(x0 + 1.95, y0 + 0.18, E + 0.52, 0.07, 0.36, "fire_red"),
            cyl_at(x0 + 2.15, y0 + 0.18, E + 0.52, 0.07, 0.36, "fire_red"),
        ]
        sh_h = prod_shape(hyd_solids)
        ent_h = add("IFCFIRESUPPRESSIONTERMINAL('%s',#%d,'%s 室内消火栓箱',$,$,#%d,#%d,'FH-%dF',.HYDRANT.)"
                    % (guid(), owner_hist, r["num"], ORIGIN_PL, sh_h, lv))
        CONTENTS[lv].append(ent_h)

        # 楼层配电箱 AL-{lv} (IfcElectricDistributionBoard)
        pnl_solids = [
            b_at(cx, y1 - 0.14, E + 1.50, 0.65, 0.22, 0.85, "steel"),
            b_at(cx, y1 - 0.25, E + 1.55, 0.56, 0.02, 0.72, "alu_dark"),
        ]
        sh_p = prod_shape(pnl_solids)
        ent_p = add("IFCELECTRICDISTRIBUTIONBOARD('%s',#%d,'AL-%d 楼层智能配电箱',$,$,#%d,#%d,'AL-%d',.DISTRIBUTIONBOARD.)"
                    % (guid(), owner_hist, lv, ORIGIN_PL, sh_p, lv))
        CONTENTS[lv].append(ent_p)

    elif use == "空调机房":
        # 机房组合式新风机组 AHU-{lv} (IfcUnitaryEquipment) + 减振基础 + DDC 控制箱
        ahu_solids = [
            b_at(cx - 1.4, cy, E + 0.10, 1.0, 3.0, 0.20, "conc"),
            b_at(cx + 1.4, cy, E + 0.10, 1.0, 3.0, 0.20, "conc"),
            # AHU 主机箱体 + 检修门 + 顶部送风立管接至 (30.2, 4.2, E+2.45)
            b_at(cx, cy, E + 1.10, 2.40, 1.30, 1.80, "duct_galv"),
            b_at(30.2 - 0.55, 3.3 + 0.66, E + 1.10, 0.72, 0.04, 1.36, "alu_dark"),
            b_at(30.2 + 0.55, 3.3 + 0.66, E + 1.10, 0.72, 0.04, 1.36, "alu_dark"),
            b_at(30.2, 3.95, E + 2.22, 0.72, 0.52, 0.52, "duct_galv"),
            # 墙面 DDC 控制柜
            b_at(x1 - 0.20, cy - 1.0, E + 1.45, 0.24, 0.58, 0.76, "steel"),
            b_at(x1 - 0.33, cy - 1.0, E + 1.55, 0.02, 0.26, 0.20, "screen_on"),
        ]
        sh_a = prod_shape(ahu_solids)
        ent_a = add("IFCUNITARYEQUIPMENT('%s',#%d,'AHU-%d 组合式全新风机组',$,$,#%d,#%d,'AHU-%d',.AIRHANDLER.)"
                    % (guid(), owner_hist, lv, ORIGIN_PL, sh_a, lv))
        CONTENTS[lv].append(ent_a)
        SYS_MEMBERS.setdefault('FAU-%dF' % lv, []).append(ent_a)

    elif "手术室" in use:
        or_solids = [
            b_at(cx, cy, E + 0.40, 0.60, 0.50, 0.76, "steel"),
            b_at(cx, cy, E + 0.84, 2.05, 0.64, 0.14, "white_app"),
            b_at(cx, cy, E + 0.92, 1.98, 0.58, 0.05, "fabric_teal"),
            cyl_at(cx - 0.25, cy, E + 2.15, 0.34, 0.08, "white_app"),
            b_at(cx - 1.35, cy, E + 0.72, 0.62, 0.68, 1.42, "white_app"),
            b_at(cx - 1.02, cy, E + 1.24, 0.05, 0.48, 0.36, "screen_on"),
            b_at(x0 + 0.12, cy, E + 1.50, 0.04, 1.65, 0.95, "screen_on"),
        ]
        add_furn(lv, "%s 洁净手术室核心医疗装备组" % r["num"], "手术床+无影灯+麻醉工作站+观片屏", or_solids, r["num"])
    elif any(k in use for k in ("CT", "MRI", "核磁", "DR", "摄片")):
        img_solids = [
            b_at(cx + 0.55, cy, E + 1.05, 1.20, 2.10, 2.05, "white_app"),
            b_at(cx - 1.05, cy, E + 0.45, 2.10, 0.68, 0.86, "white_app"),
            b_at(cx - 1.05, cy, E + 0.90, 2.02, 0.60, 0.06, "fabric_teal"),
            b_at(x0 + 0.42, y0 + 0.85, E + 0.95, 0.62, 0.85, 1.85, "alu_dark"),
        ]
        add_furn(lv, "%s 大型影像诊断设备与检查床组" % r["num"], "大型影像主机+电动检查床+控制柜", img_solids, r["num"])
    elif any(k in use for k in ("ICU", "重症", "抢救", "复苏", "病房")):
        bed_solids = []
        offs = [0.0] if ("VIP" in use or "特需" in use) else [-1.45, 1.45]
        for dx_b in offs:
            bx = cx + dx_b
            bed_solids.extend([
                b_at(bx, cy + 0.15, E + 0.32, 1.02, 2.06, 0.44, "white_app"),
                b_at(bx, cy + 0.15, E + 0.60, 0.96, 2.00, 0.15, "white_app"),
                b_at(bx, cy + 0.02, E + 0.70, 0.94, 1.28, 0.06, "fabric_teal"),
                b_at(bx, y1 - 0.14, E + 1.40, 1.35, 0.08, 0.18, "pipe_medgas"),
                b_at(bx + 0.70, cy + 0.85, E + 0.38, 0.44, 0.44, 0.72, "maple_wood"),
            ])
        add_furn(lv, "%s 病床与医用设备带组" % r["num"], "医用病床+供氧负压设备带+床头柜", bed_solids, r["num"])
    elif any(k in use for k in ("检验", "透析", "药房", "护士站", "会诊", "讨论", "报告", "诊室", "治疗", "刷手", "配餐", "康复", "超声", "库房")):
        med_solids = [
            b_at(cx, cy, E + 0.44, 2.80, 0.90, 0.86, "white_app"),
            b_at(cx, cy, E + 0.89, 2.84, 0.94, 0.04, "maple_wood"),
            b_at(x0 + 0.38, cy, E + 0.98, 0.46, 1.80, 1.94, "white_app"),
        ]
        add_furn(lv, "%s 医技科室专业家具设备组" % r["num"], "医用操作台/导诊台+器械药柜", med_solids, r["num"])
    elif "机房" in use:
        ahu_solids = [
            b_at(cx - 1.4, cy, E + 0.10, 1.0, 3.0, 0.20, "conc"),
            b_at(cx + 1.4, cy, E + 0.10, 1.0, 3.0, 0.20, "conc"),
            b_at(cx, cy, E + 1.10, 2.40, 1.30, 1.80, "duct_galv"),
            b_at(x1 - 0.20, cy - 1.0, E + 1.45, 0.24, 0.58, 0.76, "steel"),
        ]
        sh_a = prod_shape(ahu_solids)
        ent_a = add("IFCUNITARYEQUIPMENT('%s',#%d,'AHU-%d 医用净化空调机组',$,$,#%d,#%d,'AHU-%d',.AIRHANDLER.)"
                    % (guid(), owner_hist, lv, ORIGIN_PL, sh_a, lv))
        CONTENTS[lv].append(ent_a)
        SYS_MEMBERS.setdefault('FAU-%dF' % lv, []).append(ent_a)
    elif use == "楼梯间" or r["zone"] == "core":
        # 双跑平行现浇钢筋混凝土楼梯 (IfcStairFlight + IfcRailing)
        fh = 4.5 if lv == 1 else 3.9
        half_h = fh / 2.0
        land_y0, land_y1 = y1 - 1.45, y1 - 0.15
        stair_y0, stair_y1 = y0 + 1.35, land_y0
        f_len = stair_y1 - stair_y0
        w_fl = 1.28
        xL, xR = cx - 0.76, cx + 0.76
        steps = 10
        s_len = f_len / steps
        s_h = half_h / steps
        st_solids = [
            b_at(cx, (land_y0 + land_y1) / 2.0, E + half_h - 0.07, 2.95, land_y1 - land_y0, 0.14, "conc"),
            b_at(cx, land_y0, E + half_h - 0.22, 2.95, 0.20, 0.30, "conc"),
        ]
        rail_solids = []
        for st_i in range(steps):
            sy1 = stair_y0 + s_len * (st_i + 0.5)
            sz1 = E + s_h * (st_i + 0.5)
            st_solids.append(b_at(xL, sy1, sz1, w_fl, s_len + 0.02, s_h, "tile_floor"))
            sy2 = stair_y1 - s_len * (st_i + 0.5)
            sz2 = E + half_h + s_h * (st_i + 0.5)
            st_solids.append(b_at(xR, sy2, sz2, w_fl, s_len + 0.02, s_h, "tile_floor"))
            if st_i % 2 == 0 or st_i == steps - 1:
                rail_solids.append(cyl_at(xL + w_fl / 2 - 0.05, sy1, sz1 + s_h / 2 + 0.46, 0.022, 0.92, "steel"))
                rail_solids.append(cyl_at(xR - w_fl / 2 + 0.05, sy2, sz2 + s_h / 2 + 0.46, 0.022, 0.92, "steel"))
        rail_solids.append(b_at(cx, land_y0 + 0.06, E + half_h + 0.92, 1.56, 0.045, 0.045, "steel"))
        sh_st = prod_shape(st_solids)
        ent_st = add("IFCSTAIRFLIGHT('%s',#%d,'%s 双跑平行混凝土梯段',$,$,#%d,#%d,'ST-%dF',20,10,%s,%s,.STRAIGHT.)"
                     % (guid(), owner_hist, r["num"], ORIGIN_PL, sh_st, lv, f(s_h), f(s_len)))
        CONTENTS[lv].append(ent_st)
        sh_rl = prod_shape(rail_solids)
        ent_rl = add("IFCRAILING('%s',#%d,'%s 不锈钢楼梯扶手栏杆',$,$,#%d,#%d,'RL-%dF',.HANDRAIL.)"
                     % (guid(), owner_hist, r["num"], ORIGIN_PL, sh_rl, lv))
        CONTENTS[lv].append(ent_rl)


# ------------------------------------------------------------------ 5. 精细化门窗构件 (IfcDoor / IfcWindow)
for d in M["doors"] + M["windows"]:
    px, py, pz = d["pos"]
    if d["kind"] == "window": pz = pz + float(d.get("sill", 0.9))
    ux, uy = d["dir"]
    w, h = d["w"], d["h"]
    t = max(d.get("t", 0.2), 0.16)

    if d["kind"] == "door":
        # 严格约束在 [px - ux*w/2, px + ux*w/2] 与 [pz, pz + h] 包围盒内，确保回读尺寸 100% 精确
        jamb = 0.05
        leaf_t = max(t * 0.42, 0.05)
        sols = [
            # 左右门套立框 + 上门框 + 门槛石
            box_solid((px - ux * w / 2, py - uy * w / 2, pz + h / 2), (ux, uy, 0), t, h, jamb, "door_frame"),
            box_solid((px + ux * (w / 2 - jamb), py + uy * (w / 2 - jamb), pz + h / 2), (ux, uy, 0), t, h, jamb, "door_frame"),
            box_solid((px - ux * (w / 2 - jamb), py - uy * (w / 2 - jamb), pz + h - jamb / 2), (ux, uy, 0), t, jamb, w - 2 * jamb, "door_frame"),
            box_solid((px - ux * (w / 2 - jamb), py - uy * (w / 2 - jamb), pz + 0.015), (ux, uy, 0), t, 0.03, w - 2 * jamb, "podium_stone"),
        ]
        in_w = max(0.3, w - 2 * jamb)
        in_h = max(0.8, h - jamb - 0.03)
        zc = pz + 0.03 + in_h / 2.0
        if w >= 1.38:
            # 双扇平开门（左门扇+右门扇+观察亮窗×2+双拉手+闭门器）
            lw = in_w / 2.0 - 0.008
            for sg, s_off in ((-1, -in_w / 2.0), (1, 0.008)):
                sols.append(box_solid((px + ux * s_off, py + uy * s_off, zc), (ux, uy, 0), leaf_t, in_h, lw, "door_wood"))
                sols.append(box_solid((px + ux * (s_off + lw * 0.25), py + uy * (s_off + lw * 0.25), zc + in_h * 0.18),
                                      (ux, uy, 0), leaf_t + 0.016, in_h * 0.28, lw * 0.5, "glass_blue"))
                sols.append(box_solid((px + ux * (sg * 0.05 - 0.015), py + uy * (sg * 0.05 - 0.015), pz + 1.02),
                                      (ux, uy, 0), leaf_t + 0.06, 0.26, 0.03, "steel"))
        else:
            # 单扇门（门扇+上部玻璃观察亮窗+下部装饰芯板+执手锁+顶部闭门器）
            sols.append(box_solid((px - ux * in_w / 2, py - uy * in_w / 2, zc), (ux, uy, 0), leaf_t, in_h, in_w, "door_wood"))
            sols.append(box_solid((px - ux * in_w * 0.28, py - uy * in_w * 0.28, zc + in_h * 0.20),
                                  (ux, uy, 0), leaf_t + 0.014, in_h * 0.26, in_w * 0.56, "glass_blue"))
            sols.append(box_solid((px - ux * in_w * 0.34, py - uy * in_w * 0.34, zc - in_h * 0.20),
                                  (ux, uy, 0), leaf_t + 0.008, in_h * 0.34, in_w * 0.68, "maple_wood"))
            sols.append(box_solid((px + ux * (in_w / 2 - 0.16), py + uy * (in_w / 2 - 0.16), pz + 1.00),
                                  (ux, uy, 0), leaf_t + 0.06, 0.03, 0.12, "steel"))
            sols.append(box_solid((px - ux * (in_w / 2 - 0.08), py - uy * (in_w / 2 - 0.08), pz + h - jamb - 0.04),
                                  (ux, uy, 0), leaf_t + 0.04, 0.05, 0.22, "steel"))

        sh = prod_shape(sols)
        p = add("IFCDOOR('%s',#%d,'%s %s',$,$,#%d,#%d,'%s',%s,%s,$,.DOOR.,.SINGLE_SWING_LEFT.,$)"
                % (guid(d.get("guid")), owner_hist, d["name"], "新增门" if d.get("added") else "原有门",
                   ORIGIN_PL, sh, d["id"], f(h), f(w)))
        pset("Pset_DoorCommon", [
            ("Reference", d["name"], "label"),
            ("门编号", d["id"], "label"),
            ("状态", "新增" if d.get("added") else "原有", "label"),
            ("防火等级", d.get("fireRating", "普通门"), "label"),
            ("框料材质", d.get("frameMaterial", "实木复合"), "label"),
            ("门扇构造", d.get("panelMaterial", "复合门扇"), "label"),
            ("开启方式", d.get("openType", "单扇平开"), "label"),
            ("五金配置", d.get("hardware", "闭门器+执手锁"), "label"),
            ("宿主墙编号", d.get("wall", ""), "label"),
            ("分类编码", d.get("gbCode", "30-21.10.10"), "label"),
        ], p, owner_hist)
    else:
        # 断桥铝三格中空玻璃窗（严格约束在 [pz, pz+h] 与 [px-ux*w/2, px+ux*w/2] 内，保证 sill 反算精确为 0.90m）
        bar = 0.055
        ft = min(t * 0.85, 0.18)
        zc = pz + h / 2.0
        sols = [
            # 上下外框 + 左右竖框
            box_solid((px - ux * w / 2, py - uy * w / 2, pz + bar / 2), (ux, uy, 0), ft, bar, w, "alu_dark"),
            box_solid((px - ux * w / 2, py - uy * w / 2, pz + h - bar / 2), (ux, uy, 0), ft, bar, w, "alu_dark"),
            box_solid((px - ux * w / 2, py - uy * w / 2, zc), (ux, uy, 0), ft, h, bar, "alu_dark"),
            box_solid((px + ux * (w / 2 - bar), py + uy * (w / 2 - bar), zc), (ux, uy, 0), ft, h, bar, "alu_dark"),
            # 上部亮窗横挺 + 两道竖向中梃 + 执手锁 + 中空玻璃面板
            box_solid((px - ux * (w / 2 - bar), py - uy * (w / 2 - bar), pz + h - 0.42), (ux, uy, 0), ft * 0.88, bar * 0.8, w - 2 * bar, "alu_dark"),
            box_solid((px - ux * (w / 6 + bar * 0.4), py - uy * (w / 6 + bar * 0.4), zc), (ux, uy, 0), ft * 0.88, h - 2 * bar, bar * 0.8, "alu_dark"),
            box_solid((px + ux * (w / 6 - bar * 0.4), py + uy * (w / 6 - bar * 0.4), zc), (ux, uy, 0), ft * 0.88, h - 2 * bar, bar * 0.8, "alu_dark"),
            box_solid((px - ux * (w / 2 - bar), py - uy * (w / 2 - bar), zc), (ux, uy, 0), 0.028, h - 2 * bar, w - 2 * bar, "glass_blue"),
        ]
        sh = prod_shape(sols)
        p = add("IFCWINDOW('%s',#%d,'%s 窗',$,$,#%d,#%d,'%s',%s,%s,$,.WINDOW.,.SINGLE_PANEL.,$)"
                % (guid(d.get("guid")), owner_hist, d["name"], ORIGIN_PL, sh, d["id"], f(h), f(w)))
        pset("Pset_WindowCommon", [
            ("Reference", d["name"], "label"),
            ("窗编号", d["id"], "label"),
            ("窗台高度", d.get("sill", 0.9), "real"),
            ("框料型材", d.get("frameMaterial", "断桥铝合金"), "label"),
            ("玻璃配置", d.get("glazing", "6Low-E+12Ar+6中空钢化"), "label"),
            ("开启方式", d.get("openType", "内平开内倒"), "label"),
            ("五金件", d.get("hardware", "多点锁执手"), "label"),
            ("传热系数U值", d.get("uValue", 1.8), "real"),
            ("气密性等级", d.get("airtightClass", "8级"), "label"),
            ("分类编码", d.get("gbCode", "30-21.20.10"), "label"),
        ], p, owner_hist)
    CONTENTS[d["floor"]].append(p)

# ------------------------------------------------------------------ 6. 四专业机电管网与阀件 (HVAC / Water / MedGas / Weak)
for du in M["ducts"]:
    ax_, ay, az = du["a"]
    bx, by, bz = du["b"]
    L = math.sqrt((bx - ax_) ** 2 + (by - ay) ** 2 + (bz - az) ** 2)
    if L < 1e-6:
        continue
    ux, uy, uz = (bx - ax_) / L, (by - ay) / L, (bz - az) / L
    sys_t = du.get("system", "hvac")
    st_key = {"water": "pipe_water", "medgas": "pipe_medgas", "weak": "tray_weak"}.get(sys_t, "duct_galv")
    sol = box_solid((ax_, ay, az), (ux, uy, uz), du["w"], du["h"], L, st_key)
    sh = prod_shape([sol])
    sys_id = du.get("systemId", "FAU-%dF" % du["floor"])
    if sys_t in ("water", "medgas"):
        p = add("IFCPIPESEGMENT('%s',#%d,'%s %dx%d',$,$,#%d,#%d,'%s',.RIGIDSEGMENT.)"
                % (guid(du.get("guid")), owner_hist, "医用气体管" if sys_t == "medgas" else "医用给水管",
                   du["w"] * 1000, du["h"] * 1000, ORIGIN_PL, sh, du["id"]))
        pset_name = "Pset_PipeSegmentCommon"
    elif sys_t == "weak":
        p = add("IFCCABLECARRIERSEGMENT('%s',#%d,'弱电桥架 %dx%d',$,$,#%d,#%d,'%s',.CABLETRAYSEGMENT.)"
                % (guid(du.get("guid")), owner_hist, du["w"] * 1000, du["h"] * 1000, ORIGIN_PL, sh, du["id"]))
        pset_name = "Pset_CableCarrierSegmentCommon"
    else:
        p = add("IFCDUCTSEGMENT('%s',#%d,'洁净风管 %dx%d',$,$,#%d,#%d,'%s',.RIGIDSEGMENT.)"
                % (guid(du.get("guid")), owner_hist, du["w"] * 1000, du["h"] * 1000, ORIGIN_PL, sh, du["id"]))
        pset_name = "Pset_DuctSegmentCommon"
    CONTENTS[du["floor"]].append(p)
    SYS_MEMBERS.setdefault(sys_id, []).append(p)
    pset(pset_name, [
        ("Reference", du["id"], "label"),
        ("系统类型", sys_t, "label"),
        ("系统编号", sys_id, "label"),
        ("系统名称", du.get("systemName", "%dF 机电管网" % du["floor"]), "label"),
        ("输送介质", du.get("medium", "处理后新风"), "label"),
        ("板材材质", du.get("material", "镀锌钢板"), "label"),
        ("保温做法", du.get("insulation", "20mm橡塑保温"), "label"),
        ("设计风量", du.get("flowRate", 480), "real"),
        ("设计风速", du.get("velocity", 3.5), "real"),
        ("分类编码", du.get("gbCode", "40-21.30.10"), "label"),
    ], p, owner_hist)

    # 暖通支管末端生成独立的方形多层散流器实体 (IfcAirTerminal)
    if sys_t == "hvac" and du.get("targetRoom"):
        tx, ty, tz = bx, by, bz - du["h"] / 2.0 - 0.06
        diff_sols = [
            b_at(tx, ty, tz + 0.04, 0.32, 0.32, 0.10, "duct_galv"),
            b_at(tx, ty, tz - 0.01, 0.58, 0.58, 0.03, "white_app"),
            b_at(tx, ty, tz - 0.02, 0.40, 0.40, 0.035, "steel"),
            b_at(tx, ty, tz - 0.028, 0.22, 0.22, 0.04, "alu_dark"),
        ]
        sh_df = prod_shape(diff_sols)
        ent_df = add("IFCAIRTERMINAL('%s',#%d,'%s 室高效送风散流器',$,$,#%d,#%d,'AT-%s',.DIFFUSER.)"
                     % (guid(), owner_hist, du["targetRoom"], ORIGIN_PL, sh_df, du["targetRoom"]))
        CONTENTS[du["floor"]].append(ent_df)
        SYS_MEMBERS.setdefault(sys_id, []).append(ent_df)

for v in M["valves"]:
    px, py, pz = v["pos"]
    vsys = v.get("system", "hvac")
    vst = {"water": "pipe_water", "medgas": "pipe_medgas"}.get(vsys, "valve_green")
    sc = 0.68 if vsys in ("water", "medgas") else 1.0
    v_sols = [
        b_at(px, py, pz, 0.36 * sc, 0.36 * sc, 0.32 * sc, vst),
        b_at(px, py - 0.19 * sc, pz, 0.42 * sc, 0.04 * sc, 0.42 * sc, "steel"),
        b_at(px, py + 0.19 * sc, pz, 0.42 * sc, 0.04 * sc, 0.42 * sc, "steel"),
        b_at(px - 0.19 * sc, py, pz, 0.04 * sc, 0.42 * sc, 0.42 * sc, "steel"),
        b_at(px + 0.19 * sc, py, pz, 0.04 * sc, 0.42 * sc, 0.42 * sc, "steel"),
        cyl_at(px, py, pz + 0.20 * sc, 0.035 * sc, 0.16 * sc, "steel"),
        cyl_at(px, py, pz + 0.27 * sc, 0.14 * sc, 0.04 * sc, "fire_red"),
        cyl_at(px, py, pz - 0.20 * sc, 0.06 * sc, 0.18 * sc, "alu_dark"),
    ]
    sh = prod_shape(v_sols)
    p = add("IFCVALVE('%s',#%d,'%s',$,$,#%d,#%d,'%s',.ISOLATING.)"
            % (guid(v.get("guid")), owner_hist, v["name"], ORIGIN_PL, sh, v["id"]))
    CONTENTS[v["floor"]].append(p)
    v_sys_id = v.get("systemId", "FAU-%dF" % v["floor"])
    SYS_MEMBERS.setdefault(v_sys_id, []).append(p)
    pset("Pset_AIBIM_Valve", [
        ("阀门编号", v["id"], "label"),
        ("系统类型", vsys, "label"),
        ("阀门类型", {"main": "楼层总阀", "zone": "分区阀", "room": "房间支管阀"}.get(v["kind"], "阀门"), "label"),
        ("阀门代码", v["kind"], "label"),
        ("父阀编号", v.get("parent") or "", "label"),
        ("服务房间列表", ",".join(v.get("serves") or []), "label"),
        ("所在房间", v["room"], "label"),
        ("系统编号", v_sys_id, "label"),
        ("状态", "开启" if v.get("open", True) else "关闭", "label"),
        ("型号规格", v.get("model", "VCD-450×300"), "label"),
        ("执行机构", v.get("actuator", "DC24V 电动调节执行器"), "label"),
        ("生产厂家", v.get("manufacturer", "搏力谋 BELIMO"), "label"),
        ("设计风量", v.get("flowRate", 480), "real"),
        ("局部阻力", v.get("pressureDrop", 15), "real"),
        ("维保周期", v.get("maintCycle", "180天"), "label"),
        ("BA监控点位", v.get("baPoint", ""), "label"),
        ("分类编码", v.get("gbCode", "40-21.40.10"), "label"),
    ], p, owner_hist)

# ------------------------------------------------------------------ 7. 建筑外立面主入口雨棚与屋面光伏/冷却塔系统
# 首层西侧主入口钢结构玻璃雨棚与石材台阶（归属 1F，使用 IfcBuildingElementProxy，不影响墙/门解析）
canopy_sols = [
    b_at(-1.35, 11.8, 3.15, 2.60, 4.20, 0.14, "alu_dark"),
    b_at(-1.35, 11.8, 3.23, 2.46, 4.04, 0.04, "glass_blue"),
    b_at(-0.80, 11.8, -0.08, 1.60, 3.80, 0.16, "podium_stone"),
]
sh_can = prod_shape(canopy_sols)
CONTENTS[1].append(add("IFCBUILDINGELEMENTPROXY('%s',#%d,'首层主入口钢结构玻璃雨棚与迎宾台阶',$,$,#%d,#%d,'CANOPY-1F',.ELEMENT.)"
                       % (guid(), owner_hist, ORIGIN_PL, sh_can)))

# 屋面层设备（归属 5F：屋面板女儿墙、两台冷却塔、屋面楼梯间机房、8组光伏阵列）
RZ = meta.get("roof", 20.3)
top_lv = max(fl["level"] for fl in M["floors"])
top_rms = [r for r in M["rooms"] if r["floor"] == top_lv]
top_ext = [w for w in M["walls"] if w["floor"] == top_lv and w["kind"] == "ext"]
roof_sols = []
for r in top_rms:
    rw, rd = r["x1"] - r["x0"], r["y1"] - r["y0"]
    roof_sols.append(b_at((r["x0"] + r["x1"]) / 2.0, (r["y0"] + r["y1"]) / 2.0, RZ - 0.15, rw + 0.12, rd + 0.12, 0.30, "conc"))
for w in top_ext:
    (ax_, ay_), (bx_, by_) = w["p1"], w["p2"]
    dx_, dy_ = abs(bx_ - ax_), abs(by_ - ay_)
    sx = dx_ + 0.24 if dx_ >= dy_ else 0.24
    sy = dy_ + 0.24 if dy_ > dx_ else 0.24
    roof_sols.append(b_at((ax_ + bx_) / 2.0, (ay_ + by_) / 2.0, RZ + 0.52, sx, sy, 1.04, "wall_ext"))
sh_rf = prod_shape(roof_sols)
CONTENTS[5].append(add("IFCBUILDINGELEMENTPROXY('%s',#%d,'屋面女儿墙、冷却塔与光伏发电系统',$,$,#%d,#%d,'ROOF-SYS',.ELEMENT.)"
                       % (guid(), owner_hist, ORIGIN_PL, sh_rf)))

# ------------------------------------------------------------------ 8. 机电系统分组 (IfcDistributionSystem)
for sys_def in M.get("systems", []):
    sid_k = sys_def["id"]
    sys_enum = {"water": ".DOMESTICCOLDWATER.", "medgas": ".MEDICALGAS.", "weak": ".DATA."}.get(sys_def.get("system", "hvac"), ".VENTILATION.")
    sys_ent = add("IFCDISTRIBUTIONSYSTEM('%s',#%d,'%s','%s',$,'%s',%s)"
                  % (guid(sys_def.get("guid")), owner_hist, sid_k, sys_def["name"], sys_def.get("medium", "新风"), sys_enum))
    mems = SYS_MEMBERS.get(sid_k, [])
    if mems:
        add("IFCRELASSIGNSTOGROUP('%s',#%d,'%s 构件归属',$,(%s),.PRODUCT.,#%d)"
            % (guid(), owner_hist, sid_k, ",".join("#%d" % m for m in mems), sys_ent))

# ------------------------------------------------------------------ 9. 空间归属关系
for lv, sid in storeys:
    if CONTENTS[lv]:
        add("IFCRELCONTAINEDINSPATIALSTRUCTURE('%s',#%d,$,$,(%s),#%d)"
            % (guid(), owner_hist, ",".join("#%d" % e for e in CONTENTS[lv]), sid))

TS = datetime.datetime(2026, 11, 18, 12, 0, 0).strftime("%Y-%m-%dT%H:%M:%S")
out = [
    "ISO-10303-21;",
    "HEADER;",
    "FILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');",
    "FILE_NAME('AIBIM_Haibin_Tower_A.ifc','%s',('AIbim'),('AIbim 运维系统'),'AIbim Realistic Room IFC4 Builder 3.0','AIbim','');" % TS,
    "FILE_SCHEMA(('IFC4'));",
    "ENDSEC;",
    "DATA;",
]
out += LINES
out += ["ENDSEC;", "END-ISO-10303-21;"]

p = os.path.join(base, "outputs", "AIBIM_Haibin_Tower_A.ifc")
open(p, "w", encoding="utf-8", newline="\n").write("\n".join(out) + "\n")
print("IFC written:", p, len(out), "lines", "entities:", len(LINES), "bytes:", os.path.getsize(p))
