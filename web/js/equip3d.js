/* ============================================================================
   AIbim 高精度 3D 医疗与医用机电设备建模库（1:1 仿照 18 款实拍设备照片精细还原）
   模型无关：按 eq.id / eq.shape / eq.name 自动匹配，兼容 Revit→IFC4 导入。
   Three.js 坐标系：X=宽(w), Y=高(h, 向上), Z=深(d)。底面贴 y=0。
   ========================================================================== */
(function () {
  const B = (window.BIM = window.BIM || {});
  const E3 = (B.equip3d = {});

  function mat(color, opts) {
    return new THREE.MeshStandardMaterial(Object.assign({
      color: color, roughness: 0.36, metalness: 0.20
    }, opts || {}));
  }

  const M_WHITE = () => mat(0xf4f7fb, { roughness: 0.28, metalness: 0.08 });
  const M_CREAM = () => mat(0xebe7df, { roughness: 0.38, metalness: 0.05 });
  const M_SILVER = () => mat(0xcad4df, { roughness: 0.24, metalness: 0.68 });
  const M_STAINLESS = () => mat(0xb8c4d0, { roughness: 0.20, metalness: 0.80 });
  const M_STEEL = () => mat(0x556272, { roughness: 0.42, metalness: 0.62 });
  const M_DARK = () => mat(0x232a35, { roughness: 0.48, metalness: 0.32 });
  const M_BLACK = () => mat(0x161b22, { roughness: 0.52, metalness: 0.25 });
  const M_TEAL = () => mat(0x5fa6b8, { roughness: 0.30, metalness: 0.18 });
  const M_BLUE = () => mat(0x1d6fd6, { roughness: 0.30, metalness: 0.24 });
  const M_COBALT = () => mat(0x1652a8, { roughness: 0.28, metalness: 0.32 });
  const M_RED = () => mat(0xd12626, { roughness: 0.28, metalness: 0.35 });
  const M_BEIGE = () => mat(0xb8a898, { roughness: 0.65, metalness: 0.02 });
  const M_GLASS = () => mat(0x9ed8f5, { roughness: 0.08, metalness: 0.12, transparent: true, opacity: 0.45 });
  const M_SMOKE = () => mat(0x3a4654, { roughness: 0.15, metalness: 0.10, transparent: true, opacity: 0.55 });
  const M_GLOW = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.2 });

  function addBox(g, sx, sy, sz, x, y, z, m, rx, ry, rz) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.01, sx), Math.max(0.01, sy), Math.max(0.01, sz)), m);
    mesh.position.set(x, y, z);
    if (rx) mesh.rotation.x = rx;
    if (ry) mesh.rotation.y = ry;
    if (rz) mesh.rotation.z = rz;
    g.add(mesh);
    return mesh;
  }

  function addCyl(g, rt, rb, h, x, y, z, m, rx, rz, seg) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, Math.max(0.01, h), seg || 20), m);
    mesh.position.set(x, y, z);
    if (rx) mesh.rotation.x = rx;
    if (rz) mesh.rotation.z = rz;
    g.add(mesh);
    return mesh;
  }

  function addTorus(g, R, r, x, y, z, m, rx, ry, arc) {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(R, r, 12, 28, arc || Math.PI * 2), m);
    mesh.position.set(x, y, z);
    if (rx) mesh.rotation.x = rx;
    if (ry) mesh.rotation.y = ry;
    g.add(mesh);
    return mesh;
  }

  function inferKind(eq) {
    const id = String(eq.id || '').toUpperCase();
    const nm = (eq.name || '').toLowerCase();
    if (id === 'EQ-01' || /mri|核磁|磁共振/.test(nm)) return 'mri';
    if (id === 'EQ-02' || /ct|螺旋/.test(nm)) return 'ct';
    if (id === 'EQ-03' || /氧舱/.test(nm)) return 'hbo';
    if (id === 'EQ-04' || /加速器|放疗/.test(nm)) return 'linac';
    if (id === 'EQ-05' || /dsa|造影/.test(nm)) return 'dsa';
    if (id === 'EQ-06' || /dr|x线|拍片/.test(nm)) return 'dr';
    if (id === 'EQ-07' || /生化|免疫|流水线|检验/.test(nm)) return 'lab';
    if (id === 'EQ-08' || /灭菌|消毒/.test(nm)) return 'sterilizer';
    if (id === 'EQ-09' || /手术床|手术台|无影灯/.test(nm)) return 'orbed';
    if (id === 'EQ-10' || /血透|透析/.test(nm)) return 'dialysis';
    if (id === 'EQ-11' || /制氧/.test(nm)) return 'o2gen';
    if (id === 'EQ-12' || /负压|真空/.test(nm)) return 'vacuum';
    if (id === 'EQ-13' || /空压|压缩空气/.test(nm)) return 'compressor';
    if (id === 'EQ-14' || /纯水|反渗透|ro/.test(nm)) return 'ro_water';
    if (id === 'EQ-15' || /冷藏|药库|冰箱/.test(nm)) return 'fridge';
    if (id === 'EQ-16' || /冷水|空调|ahu/.test(nm)) return 'chiller';
    if (id === 'EQ-17' || /ups|应急电源|机柜|配电/.test(nm)) return 'ups';
    if (id === 'EQ-18' || /消防.*泵|水泵/.test(nm)) return 'firepump';
    return eq.shape || 'chiller';
  }

  E3.build = function (eq) {
    const W = Math.max(0.5, eq.w || 1.6);
    const H = Math.max(0.6, eq.h || 1.6);
    const D = Math.max(0.5, eq.d || 1.2);
    const kind = inferKind(eq);
    const g = new THREE.Group();
    const mW = M_WHITE(), mCr = M_CREAM(), mS = M_SILVER(), mSS = M_STAINLESS();
    const mSt = M_STEEL(), mD = M_DARK(), mBk = M_BLACK();
    const mT = M_TEAL(), mB = M_BLUE(), mCo = M_COBALT(), mR = M_RED();

    if (kind === 'mri') {
      // EQ-01 3.0T超导核磁共振(MRI)：宽圆筒超导磁体 + 青灰前装饰圈 + 顶前状态小屏 + 后上方失超管 + 悬臂头线圈检查床
      const gz = -D * 0.18, gThick = D * 0.48, gR = Math.min(W * 0.44, H * 0.43);
      addBox(g, W * 0.88, 0.06, D * 0.92, 0, 0.03, 0, mS);
      // 磁体底座与圆筒主壳
      addBox(g, gR * 1.92, gR * 0.90, gThick * 0.92, 0, gR * 0.48 + 0.06, gz, mW);
      addCyl(g, gR, gR, gThick, 0, gR + 0.08, gz, mW, Math.PI / 2, 0, 32);
      // 青灰色金属前环面 + 深孔径内壁 + 柔和蓝白孔内氛围灯
      addTorus(g, gR * 0.78, gR * 0.16, 0, gR + 0.08, gz + gThick * 0.48, mT, 0, 0);
      addCyl(g, gR * 0.48, gR * 0.48, gThick + 0.04, 0, gR + 0.08, gz, mD, Math.PI / 2, 0, 28);
      addTorus(g, gR * 0.49, 0.03, 0, gR + 0.08, gz + gThick * 0.50, M_GLOW(0xc8f0ff), 0, 0);
      // 顶前控制显示小屏 + 后顶部失超排气管盒
      addBox(g, 0.24, 0.15, 0.04, 0, gR * 1.72 + 0.08, gz + gThick * 0.50, M_GLOW(0x52c4ff));
      addBox(g, gR * 0.65, 0.36, 0.38, 0, gR * 2.02, gz - gThick * 0.25, mW);
      addCyl(g, 0.09, 0.09, 0.35, 0, gR * 2.24, gz - gThick * 0.25, mSS, 0, 0, 16);
      // 电动升降检查床底座 + 碳纤维滑床 + 头部线圈笼
      addBox(g, W * 0.30, 0.56, D * 0.38, 0, 0.34, D * 0.26, mW);
      addBox(g, W * 0.26, 0.07, D * 0.66, 0, 0.67, D * 0.14, mW);
      addBox(g, W * 0.22, 0.05, D * 0.56, 0, 0.72, D * 0.14, mS);
      addTorus(g, 0.14, 0.035, 0, 0.84, D * 0.02, mW, 0, 0, Math.PI);
    } else if (kind === 'ct') {
      // EQ-02 256排双源螺旋CT：收腰拱形机架 + 宽大检查孔 + 双侧按键面板 + 斜柱CT床 + 左侧双筒高压注射器推车
      const gz = -D * 0.20, gThick = D * 0.26, gR = Math.min(W * 0.42, H * 0.43);
      addBox(g, gR * 1.85, gR * 0.65, gThick * 1.08, 0, gR * 0.34, gz, mW);
      addCyl(g, gR, gR, gThick, 0, gR + 0.06, gz, mW, Math.PI / 2, 0, 32);
      addCyl(g, gR * 0.54, gR * 0.54, gThick + 0.03, 0, gR + 0.06, gz, mD, Math.PI / 2, 0, 28);
      addTorus(g, gR * 0.55, 0.025, 0, gR + 0.06, gz + gThick * 0.50, mS, 0, 0);
      // 顶部与双侧触控操作面板
      addBox(g, 0.22, 0.14, 0.03, 0, gR * 1.72, gz + gThick * 0.51, M_GLOW(0x38b6ff));
      [-1, 1].forEach(sg => addBox(g, 0.14, 0.22, 0.03, sg * gR * 0.72, gR * 1.05, gz + gThick * 0.51, mS));
      // 斜撑式白色CT床 + 碳纤维床板
      addBox(g, W * 0.24, 0.58, D * 0.26, 0, 0.30, D * 0.26, mW, -0.22, 0, 0);
      addBox(g, W * 0.24, 0.06, D * 0.68, 0, 0.68, D * 0.16, mW);
      addBox(g, W * 0.20, 0.04, D * 0.62, 0, 0.72, D * 0.16, mSt);
      // 左侧对比剂高压注射器移动立架
      addCyl(g, 0.025, 0.025, 1.35, -W * 0.42, 0.68, D * 0.18, mSS, 0, 0, 12);
      addBox(g, 0.22, 0.22, 0.16, -W * 0.42, 1.15, D * 0.18, mW);
      addCyl(g, 0.03, 0.03, 0.24, -W * 0.42, 1.38, D * 0.18, M_GLASS(), 0, 0, 12);
    } else if (kind === 'hbo') {
      // EQ-03 多人高压氧舱：大型白色卧式压力钢筒 + 重型双鞍座 + 弧形闭锁舱门双拉手 + 3个圆形螺栓舷窗 + 底部阀排管汇
      const R = Math.min(H * 0.40, D * 0.40);
      const bodyL = W * 0.78;
      // 底部白色重型鞍座支腿 × 2
      [-W * 0.26, W * 0.24].forEach(sx => {
        addBox(g, 0.26, R * 0.78, D * 0.78, sx, R * 0.39, 0, mW);
        addBox(g, 0.36, 0.08, D * 0.86, sx, 0.04, 0, mSt);
      });
      // 主压力钢筒 + 椭球形前后封头
      addCyl(g, R, R, bodyL, 0, R + 0.28, 0, mW, 0, Math.PI / 2, 32);
      const capGeo = new THREE.SphereGeometry(R, 24, 16);
      [-bodyL / 2, bodyL / 2].forEach(cx => {
        const cap = new THREE.Mesh(capGeo, mW);
        cap.scale.set(0.32, 1, 1);
        cap.position.set(cx, R + 0.28, 0);
        g.add(cap);
      });
      // 前端大舱门框 + 双弧形不锈钢拉手 + 中央压力表
      addBox(g, 0.12, R * 1.18, R * 0.90, -bodyL / 2 - R * 0.28, R + 0.28, 0, mW);
      [-R * 0.30, R * 0.30].forEach(hz => addCyl(g, 0.025, 0.025, 0.36, -bodyL / 2 - R * 0.38, R + 0.28, hz, mSS, 0, 0, 10));
      addCyl(g, 0.07, 0.07, 0.05, -bodyL / 2 - R * 0.35, R * 1.48, 0, mSS, 0, Math.PI / 2, 16);
      // 侧面 3 个圆形观察舷窗（深色压圈+玻璃）
      [-W * 0.22, 0, W * 0.22].forEach(wx => {
        addTorus(g, 0.20, 0.035, wx, R + 0.36, R - 0.02, mSt, 0, 0);
        addCyl(g, 0.18, 0.18, 0.05, wx, R + 0.36, R - 0.01, M_GLASS(), Math.PI / 2, 0, 18);
      });
      // 底部多联供排氧管汇与阀门 + 顶部立管
      addCyl(g, 0.04, 0.04, bodyL * 0.85, 0, 0.22, R * 0.72, mSS, 0, Math.PI / 2, 12);
      [-W * 0.24, -W * 0.08, W * 0.08, W * 0.24].forEach(vx => {
        addCyl(g, 0.03, 0.03, 0.32, vx, 0.36, R * 0.72, mSt, 0, 0, 10);
      });
      addCyl(g, 0.05, 0.05, 0.42, W * 0.15, R * 2 + 0.44, 0, mSS, 0, 0, 12);
    } else if (kind === 'linac') {
      // EQ-04 医用直线加速器：后置深灰立柱座 + 蓝白流线型悬臂照射机头 + 圆形准直器 + 折叠风琴升降治疗床 + 地面转盘
      addCyl(g, D * 0.28, D * 0.28, 0.04, 0, 0.02, D * 0.10, mS, 0, 0, 28);
      // 后立柱机架（蓝灰渐变感）
      addBox(g, W * 0.44, H * 0.84, D * 0.30, 0, H * 0.42, -D * 0.32, mW);
      addBox(g, W * 0.28, H * 0.68, D * 0.06, 0, H * 0.44, -D * 0.16, mT);
      // 顶部流线型悬臂机头 + 圆形准直器喷嘴
      addBox(g, W * 0.36, H * 0.24, D * 0.56, 0, H * 0.78, -D * 0.06, mW);
      addCyl(g, 0.26, 0.20, 0.32, 0, H * 0.60, D * 0.12, mS, 0, 0, 22);
      addTorus(g, 0.21, 0.022, 0, H * 0.45, D * 0.12, M_GLOW(0x38c8ff), Math.PI / 2, 0);
      // 折叠风琴升降底座 + 黑色碳纤维放疗床板
      for (let i = 0; i < 6; i++) {
        addBox(g, W * 0.24 + (i % 2) * 0.02, 0.075, D * 0.28 + (i % 2) * 0.02, 0, 0.09 + i * 0.095, D * 0.24, i % 2 === 0 ? mS : mSt);
      }
      addBox(g, W * 0.24, 0.06, D * 0.64, 0, 0.72, D * 0.14, mBk);
      addBox(g, W * 0.20, 0.03, D * 0.58, 0, 0.76, D * 0.14, mD);
    } else if (kind === 'dsa') {
      // EQ-05 数字减影血管造影机(DSA)：天轨悬吊大C形臂（真圆弧Torus）+ 平板探测器 + 导管床 + 6联大屏吊架
      // 天花双导轨
      [-W * 0.32, W * 0.32].forEach(rx => addBox(g, 0.08, 0.08, D * 0.88, rx, H * 0.96, 0, mS));
      // 悬吊立柱 + 真正半圆弧白色 C 形臂
      addBox(g, 0.22, H * 0.32, 0.24, -W * 0.12, H * 0.80, -D * 0.18, mW);
      const cR = Math.min(H * 0.36, D * 0.38);
      addTorus(g, cR, 0.09, 0, H * 0.46, -D * 0.06, mW, 0, Math.PI / 2, Math.PI * 1.18);
      // C臂顶部平板探测器 + 底部球管
      addBox(g, 0.38, 0.12, 0.38, 0, H * 0.46 + cR * 0.86, D * 0.08, mW);
      addCyl(g, 0.12, 0.14, 0.26, 0, H * 0.46 - cR * 0.78, D * 0.08, mS, 0, 0, 18);
      // 介入导管手术床
      addBox(g, W * 0.28, 0.58, D * 0.34, 0, 0.29, D * 0.24, mW);
      addBox(g, W * 0.26, 0.06, D * 0.72, 0, 0.64, D * 0.12, mBk);
      // 右侧悬吊 2×3 医学多联监视器吊架
      addCyl(g, 0.035, 0.035, H * 0.34, W * 0.34, H * 0.78, D * 0.06, mS, 0, 0, 12);
      addBox(g, 0.72, 0.42, 0.05, W * 0.34, H * 0.58, D * 0.06, mBk, 0, -0.35, 0);
      addBox(g, 0.66, 0.36, 0.06, W * 0.34, H * 0.58, D * 0.065, M_GLOW(0x2884d8), 0, -0.35, 0);
    } else if (kind === 'dr') {
      // EQ-06 DR数字化X线摄影系统：天轨伸缩悬吊球管 + 四向浮动拍片床 + 立式胸片架
      // 顶部天轨 + 伸缩立柱 + 球管准直器
      addBox(g, W * 0.85, 0.07, 0.10, 0, H * 0.96, 0, mS);
      addCyl(g, 0.055, 0.07, H * 0.38, 0.10, H * 0.76, 0, mW, 0, 0, 16);
      addBox(g, 0.34, 0.24, 0.28, 0.10, H * 0.54, 0, mW);
      addBox(g, 0.18, 0.12, 0.18, 0.10, H * 0.40, 0, mD);
      // 四向浮动摄影床
      addBox(g, W * 0.36, 0.58, D * 0.42, 0.16, 0.29, 0.05, mW);
      addBox(g, W * 0.66, 0.06, D * 0.58, 0.16, 0.62, 0.05, mW);
      addBox(g, W * 0.62, 0.02, D * 0.54, 0.16, 0.66, 0.05, mS);
      // 左侧立式胸片架（立柱+平板探测器）
      addBox(g, 0.14, H * 0.82, 0.14, -W * 0.40, H * 0.41, 0, mB);
      addBox(g, 0.08, 0.48, 0.48, -W * 0.31, H * 0.52, 0, mW);
      addBox(g, 0.03, 0.42, 0.42, -W * 0.27, H * 0.52, 0, mS);
    } else if (kind === 'lab') {
      // EQ-07 全自动生化免疫流水线：U形不锈钢标本传送轨道 + 彩帽试管架 + 双白色分析仪主机（熏黑透明试剂罩）+ 工作站屏
      addBox(g, W * 0.94, 0.72, D * 0.86, 0, 0.36, 0, mW);
      // 不锈钢双轨传输带
      addBox(g, W * 0.92, 0.06, 0.22, 0, 0.76, D * 0.26, mSS);
      addBox(g, W * 0.92, 0.03, 0.03, 0, 0.80, D * 0.35, mSt);
      addBox(g, W * 0.92, 0.03, 0.03, 0, 0.80, D * 0.17, mSt);
      // 彩色样本试管架
      for (let i = 0; i < 6; i++) {
        const tx = -W * 0.36 + i * (W * 0.14);
        addBox(g, 0.12, 0.08, 0.06, tx, 0.83, D * 0.26, i % 2 === 0 ? mB : mR);
      }
      // 后排双模块化生化/免疫分析主机 + 熏黑透明试剂翻盖
      [-W * 0.24, W * 0.22].forEach(ax => {
        addBox(g, W * 0.38, 0.56, D * 0.46, ax, 1.02, -D * 0.16, mW);
        addBox(g, W * 0.30, 0.22, D * 0.32, ax, 1.38, -D * 0.16, M_SMOKE());
      });
      // 操作员立式液晶显示器
      addBox(g, 0.38, 0.26, 0.04, W * 0.36, 1.24, D * 0.14, mBk);
      addBox(g, 0.34, 0.22, 0.045, W * 0.36, 1.24, D * 0.145, M_GLOW(0x40b8ff));
    } else if (kind === 'sterilizer') {
      // EQ-08 高压蒸汽灭菌器：高大拉丝不锈钢柜体 + 内凹矩形灭菌舱门 + 左侧黑底触控屏/红急停 + 右上双圆形压力表 + 顶蒸汽管汇
      addBox(g, W * 0.92, H * 0.92, D * 0.88, 0, H * 0.46, 0, mSS);
      // 内凹灭菌舱门（中偏右）
      addBox(g, W * 0.46, H * 0.42, 0.08, W * 0.02, H * 0.48, D * 0.43, mSt);
      addBox(g, W * 0.40, H * 0.36, 0.06, W * 0.02, H * 0.48, D * 0.45, mS);
      // 左侧触控屏 + 红色急停按钮
      addBox(g, 0.16, 0.24, 0.04, -W * 0.32, H * 0.54, D * 0.45, mBk);
      addBox(g, 0.12, 0.16, 0.045, -W * 0.32, H * 0.56, D * 0.455, M_GLOW(0x38c2ff));
      addCyl(g, 0.025, 0.025, 0.04, -W * 0.32, H * 0.38, D * 0.46, mR, Math.PI / 2, 0, 12);
      // 右上双圆形指针压力表
      [H * 0.72, H * 0.60].forEach(py => {
        addCyl(g, 0.055, 0.055, 0.04, W * 0.34, py, D * 0.45, mW, Math.PI / 2, 0, 16);
        addTorus(g, 0.056, 0.01, W * 0.34, py, D * 0.47, mSt, 0, 0);
      });
      // 顶部不锈钢蒸汽排气管汇
      [-0.12, 0.12].forEach(px => addCyl(g, 0.032, 0.032, H * 0.20, W * 0.22 + px, H * 0.98, 0, mSS, 0, 0, 12));
    } else if (kind === 'orbed') {
      // EQ-09 电动手术床与无影灯组：不锈钢T形重型底座 + 方形伸缩升降立柱 + 黑色五段式分体手术床垫 + 双头花瓣LED无影灯
      addBox(g, W * 0.42, 0.10, D * 0.68, 0, 0.05, 0, mSS);
      addBox(g, W * 0.20, 0.54, D * 0.32, 0, 0.36, 0, mSS);
      // 五段式黑色皮质手术床面（头/背/臀/分体腿板）+ 不锈钢侧边导轨
      [-W * 0.34, -W * 0.12, W * 0.10, W * 0.32].forEach(sx => {
        addBox(g, W * 0.20, 0.09, D * 0.66, sx, 0.70, 0, mBk);
      });
      [-D * 0.36, D * 0.36].forEach(rz => addBox(g, W * 0.86, 0.025, 0.025, 0, 0.68, rz, mSS));
      // 顶部双头悬吊 LED 无影灯（双圆形白色灯壳 + 发光花瓣灯面 + 悬臂）
      addCyl(g, 0.05, 0.05, H * 0.28, 0, H * 0.96, 0, mW, 0, 0, 14);
      [-W * 0.28, W * 0.28].forEach(lx => {
        addBox(g, Math.abs(lx), 0.04, 0.04, lx / 2, H * 0.86, 0, mW);
        addCyl(g, 0.30, 0.26, 0.07, lx, H * 0.78, 0, mW, lx < 0 ? 0.18 : -0.18, 0, 24);
        addCyl(g, 0.24, 0.24, 0.02, lx, H * 0.74, 0, M_GLOW(0xf0fbff), lx < 0 ? 0.18 : -0.18, 0, 22);
      });
    } else if (kind === 'dialysis') {
      // EQ-10 血液透析治疗机：左侧米白立式血透主机（大彩屏+双蠕动血泵+侧挂透明透析器+红蓝管路+输液架）+ 右侧米棕电动血透治疗椅
      const mx = -W * 0.24;
      // 血透主机
      addBox(g, W * 0.38, H * 0.80, D * 0.44, mx, H * 0.42, 0, mCr);
      addBox(g, W * 0.30, H * 0.20, 0.04, mx, H * 0.68, D * 0.23, mBk);
      addBox(g, W * 0.26, H * 0.16, 0.045, mx, H * 0.68, D * 0.235, M_GLOW(0x6ad8ff));
      // 蠕动血泵双转头 + 红色血路环 + 透明中空纤维透析器
      addCyl(g, 0.065, 0.065, 0.05, mx - 0.06, H * 0.44, D * 0.24, mD, Math.PI / 2, 0, 16);
      addTorus(g, 0.07, 0.012, mx - 0.06, H * 0.44, D * 0.26, mR, 0, 0);
      addCyl(g, 0.038, 0.038, 0.30, mx + W * 0.22, H * 0.54, D * 0.12, M_GLASS(), 0, 0, 14);
      addCyl(g, 0.015, 0.015, H * 0.45, mx + 0.06, H * 0.88, -D * 0.10, mSS, 0, 0, 10);
      // 右侧米棕色可调血透治疗躺椅
      const cx = W * 0.24;
      addBox(g, W * 0.42, 0.14, D * 0.54, cx, 0.44, 0.06, M_BEIGE());
      addBox(g, W * 0.42, 0.64, 0.12, cx, 0.78, -D * 0.20, M_BEIGE(), -0.18, 0, 0);
      [-W * 0.22, W * 0.22].forEach(ax => addBox(g, 0.08, 0.08, D * 0.46, cx + ax, 0.60, 0.02, M_BEIGE()));
      addBox(g, W * 0.34, 0.38, D * 0.36, cx, 0.20, 0.02, mSt);
    } else if (kind === 'o2gen') {
      // EQ-11 医用中心制氧机组：灰钢撬装框架 + 3座高耸分子筛吸附塔（1蓝2白）+ 不锈钢顶前管汇 + 蓝滤芯与辅助小气罐
      addBox(g, W * 0.94, 0.10, D * 0.90, 0, 0.05, 0, mSt);
      // 外框立柱与横梁
      [-W * 0.44, W * 0.44].forEach(fx => [-D * 0.42, D * 0.42].forEach(fz => addBox(g, 0.06, H * 0.76, 0.06, fx, H * 0.42, fz, mSt)));
      // 3 座立式压力吸附塔（左蓝、中白、右白）
      const rT = Math.min(W * 0.14, D * 0.24);
      [[-W * 0.24, mCo], [0, mW], [W * 0.22, mW]].forEach(([tx, tm]) => {
        addCyl(g, rT, rT, H * 0.74, tx, H * 0.48, -D * 0.08, tm, 0, 0, 24);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(rT, 18, 12), tm);
        cap.scale.set(1, 0.45, 1); cap.position.set(tx, H * 0.85, -D * 0.08); g.add(cap);
      });
      // 顶部与前置不锈钢管汇 + 精密过滤器组
      addCyl(g, 0.032, 0.032, W * 0.68, 0, H * 0.92, -D * 0.08, mSS, 0, Math.PI / 2, 12);
      addCyl(g, 0.025, 0.025, W * 0.56, 0, H * 0.42, D * 0.26, mSS, 0, Math.PI / 2, 12);
      [-0.12, 0.02, 0.16].forEach(fx => addCyl(g, 0.035, 0.035, 0.22, fx, H * 0.36, D * 0.26, mB, 0, 0, 12));
    } else if (kind === 'vacuum') {
      // EQ-12 医用真空负压吸引机组：钢撬座 + 后置大型不锈钢卧式真空罐 + 前置双真空泵电机 + 竖向保温立管 + 右侧灰电控柜
      addBox(g, W * 0.96, 0.10, D * 0.92, 0, 0.05, 0, mSt);
      const rT = Math.min(H * 0.26, D * 0.26);
      // 大型拉丝不锈钢卧式真空储罐
      addCyl(g, rT, rT, W * 0.58, -W * 0.14, rT + 0.32, -D * 0.14, mSS, 0, Math.PI / 2, 26);
      // 前置双并联真空泵 + 散热筋电机
      [-W * 0.22, W * 0.04].forEach(px => {
        addCyl(g, 0.14, 0.14, 0.38, px, 0.28, D * 0.22, mS, 0, Math.PI / 2, 18);
        addBox(g, 0.24, 0.22, 0.22, px - 0.18, 0.24, D * 0.22, mSt);
      });
      // 两根银色保温排气立管
      [-W * 0.14, W * 0.06].forEach(rx => addCyl(g, 0.06, 0.06, H * 0.62, rx, H * 0.66, -D * 0.02, mS, 0, 0, 14));
      // 右侧立式灰电控柜 + 触控屏
      addBox(g, W * 0.22, H * 0.72, D * 0.42, W * 0.34, H * 0.42, D * 0.08, mS);
      addBox(g, 0.14, 0.14, 0.03, W * 0.34, H * 0.62, D * 0.30, M_GLOW(0x38d896));
    } else if (kind === 'compressor') {
      // EQ-13 医用无油压缩空气机：银灰卧式大型储气罐 + 罐顶双V型散热缸无油压缩机头 + 不锈钢排气管 + 右侧电控盒
      const rT = Math.min(H * 0.30, D * 0.32);
      addBox(g, W * 0.92, 0.08, D * 0.82, 0, 0.04, 0, mSt);
      addCyl(g, rT, rT, W * 0.72, -W * 0.04, rT + 0.18, 0, mS, 0, Math.PI / 2, 28);
      // 罐顶双 V 型散热片压缩机缸头
      [-W * 0.20, W * 0.12].forEach(cx => {
        addBox(g, 0.32, 0.06, 0.32, cx, rT * 2 + 0.20, 0, mSt);
        addCyl(g, 0.085, 0.085, 0.26, cx - 0.07, rT * 2 + 0.36, 0, mD, 0, 0.36, 14);
        addCyl(g, 0.085, 0.085, 0.26, cx + 0.07, rT * 2 + 0.36, 0, mD, 0, -0.36, 14);
      });
      // 右侧白色电控箱 + 连接管
      addBox(g, 0.24, 0.42, 0.20, W * 0.38, rT * 2 + 0.22, D * 0.16, mW);
      addCyl(g, 0.025, 0.025, W * 0.54, 0, rT * 2 + 0.48, -0.06, mSS, 0, Math.PI / 2, 10);
    } else if (kind === 'ro_water') {
      // EQ-14 医用纯水制备机组(RO)：不锈钢方管撬架 + 前排4支立式不锈钢反渗透膜壳 + 后排4支卧式膜壳 + 立式多级增压泵 + 不锈钢电控箱
      addBox(g, W * 0.94, 0.07, D * 0.88, 0, 0.035, 0, mSS);
      [-W * 0.45, W * 0.45].forEach(fx => [-D * 0.40, D * 0.40].forEach(fz => addBox(g, 0.05, H * 0.92, 0.05, fx, H * 0.48, fz, mSS)));
      addBox(g, W * 0.92, 0.05, 0.05, 0, H * 0.94, D * 0.40, mSS);
      addBox(g, W * 0.92, 0.05, 0.05, 0, H * 0.94, -D * 0.40, mSS);
      // 前排 4 支立式不锈钢 RO 膜壳
      for (let i = 0; i < 4; i++) {
        const vx = -W * 0.26 + i * (W * 0.14);
        addCyl(g, 0.065, 0.065, H * 0.72, vx, H * 0.48, D * 0.18, mSS, 0, 0, 18);
      }
      // 后排 4 支上下叠放卧式不锈钢膜壳
      for (let i = 0; i < 4; i++) {
        addCyl(g, 0.06, 0.06, W * 0.62, -W * 0.10, H * (0.24 + i * 0.19), -D * 0.18, mSS, 0, Math.PI / 2, 16);
      }
      // 右侧不锈钢电控箱 + 双压力表 + PLC屏 + 立式水泵
      addBox(g, W * 0.22, H * 0.44, D * 0.36, W * 0.32, H * 0.66, D * 0.12, mSS);
      addBox(g, 0.16, 0.12, 0.03, W * 0.32, H * 0.68, D * 0.31, M_GLOW(0x36b8ff));
      addCyl(g, 0.07, 0.07, H * 0.36, W * 0.22, H * 0.26, D * 0.12, mBk, 0, 0, 16);
    } else if (kind === 'fridge') {
      // EQ-15 医用低温冷藏药库柜：白色冷链柜体 + 双开银框透视玻璃门 + 内部冷蓝照明 + 5层装满彩色药盒的层架 + 顶数显温控条
      addBox(g, W * 0.96, H * 0.96, D * 0.92, 0, H * 0.48, 0, mW);
      addBox(g, W * 0.92, H * 0.08, D * 0.93, 0, H * 0.92, 0, mS);
      addBox(g, 0.28, 0.07, 0.03, 0, H * 0.92, D * 0.47, M_GLOW(0x28e0a8));
      // 内部冷白照明背板 + 5 层药架与彩色药品盒
      addBox(g, W * 0.84, H * 0.74, 0.04, 0, H * 0.47, -D * 0.34, M_GLOW(0xdaf4ff));
      const boxCols = [mB, mT, mR, mW, mCo];
      for (let i = 0; i < 5; i++) {
        const sy = H * (0.16 + i * 0.145);
        addBox(g, W * 0.84, 0.025, D * 0.66, 0, sy, 0, mSS);
        for (let j = 0; j < 4; j++) {
          addBox(g, W * 0.14, 0.08, 0.16, -W * 0.30 + j * (W * 0.20), sy + 0.055, D * 0.08, boxCols[(i + j) % boxCols.length]);
        }
      }
      // 双开透视玻璃门与银色竖拉手
      [-W * 0.23, W * 0.23].forEach(dx => {
        addBox(g, W * 0.42, H * 0.76, 0.04, dx, H * 0.47, D * 0.46, M_GLASS());
        addBox(g, 0.025, H * 0.34, 0.04, dx + (dx < 0 ? W * 0.17 : -W * 0.17), H * 0.48, D * 0.49, mSS);
      });
    } else if (kind === 'chiller' || kind === 'ahu') {
      // EQ-16 医院净化空调冷水机组：白色钢架 + 双侧V型深灰翅片冷凝器 + 顶部 2×3 六联轴流风机圆罩 + 侧保温接管
      addBox(g, W * 0.98, 0.12, D * 0.94, 0, 0.06, 0, mSt);
      addBox(g, W * 0.94, H * 0.70, D * 0.88, 0, H * 0.44, 0, mW);
      // 两侧深灰百叶翅片冷凝器阵列
      addBox(g, W * 0.86, H * 0.56, D * 0.90, 0, H * 0.44, 0, mD);
      for (let i = 0; i < 5; i++) addBox(g, W * 0.88, 0.03, D * 0.92, 0, H * (0.20 + i * 0.12), 0, mS);
      // 顶部 2×3 六联圆形轴流风机罩
      const cols = W >= 2.0 ? 3 : 2, rows = D >= 1.2 ? 2 : 1;
      for (let ix = 0; ix < cols; ix++) {
        for (let iz = 0; iz < rows; iz++) {
          const fx = cols > 1 ? (-W * 0.30 + ix * (W * 0.60 / (cols - 1))) : 0;
          const fz = rows > 1 ? (-D * 0.22 + iz * (D * 0.44)) : 0;
          const fr = Math.min(W / (cols * 2.5), D / (rows * 2.4));
          addCyl(g, fr, fr * 1.08, 0.16, fx, H * 0.85, fz, mSt, 0, 0, 20);
          addCyl(g, fr * 0.82, fr * 0.82, 0.04, fx, H * 0.92, fz, mBk, 0, 0, 16);
        }
      }
      addBox(g, 0.38, H * 0.44, 0.12, -W * 0.32, H * 0.42, D * 0.46, mW);
      addBox(g, 0.16, 0.10, 0.03, -W * 0.32, H * 0.52, D * 0.53, M_GLOW(0x22e58b));
    } else if (kind === 'ups' || kind === 'cabinet') {
      // EQ-17 医院手术室UPS应急电源柜：三联哑光黑42U网孔机柜阵列 + 主机LCD液晶状态屏 + 绿蓝运行指示灯条
      const nBay = W >= 1.4 ? 3 : (W >= 0.9 ? 2 : 1);
      const bw = (W * 0.94) / nBay;
      addBox(g, W * 0.96, 0.08, D * 0.94, 0, 0.04, 0, mSt);
      for (let i = 0; i < nBay; i++) {
        const bx = -W * 0.47 + bw * (i + 0.5);
        addBox(g, bw * 0.94, H * 0.92, D * 0.90, bx, H * 0.50, 0, mBk);
        addBox(g, bw * 0.80, H * 0.82, 0.03, bx, H * 0.50, D * 0.45, mD);
        // 内部模块分隔条与绿色LED状态灯
        for (let u = 0; u < 6; u++) {
          const uy = H * (0.20 + u * 0.11);
          addBox(g, bw * 0.72, 0.02, 0.035, bx, uy, D * 0.455, mSt);
          addBox(g, 0.06, 0.018, 0.04, bx + bw * 0.24, uy + 0.03, D * 0.46, M_GLOW(u === 5 ? 0x22e58b : 0x38b6ff));
        }
        if (i === nBay - 1) {
          addBox(g, bw * 0.36, 0.10, 0.04, bx, H * 0.78, D * 0.46, M_GLOW(0x2ee6a0));
        }
      }
    } else if (kind === 'firepump' || kind === 'pump') {
      // EQ-18 医院消防水泵机组：混凝土基础台 + 双联大红色卧式离心消防泵与散热电机 + 红法兰集水总管/立管 + 黑色手轮闸阀 + 压力表
      addBox(g, W * 0.96, 0.14, D * 0.92, 0, 0.07, 0, mS);
      // 红色水平主集水管 + 法兰环
      addCyl(g, 0.09, 0.09, W * 0.82, 0, 0.36, D * 0.28, mR, 0, Math.PI / 2, 18);
      // 双并联红色消防离心泵 + 红色带散热筋驱动电机 + 红色竖向出水管 + 黑色手轮闸阀
      [-W * 0.22, W * 0.22].forEach(px => {
        // 卧式红色驱动电机
        addCyl(g, 0.16, 0.16, 0.44, px, 0.34, -D * 0.16, mR, Math.PI / 2, 0, 18);
        // 蜗壳离心泵头
        addCyl(g, 0.18, 0.18, 0.14, px, 0.36, D * 0.12, mR, Math.PI / 2, 0, 18);
        // 竖向红色出水管 + 法兰盘
        addCyl(g, 0.065, 0.065, H * 0.68, px, H * 0.56, D * 0.12, mR, 0, 0, 16);
        addCyl(g, 0.11, 0.11, 0.04, px, H * 0.46, D * 0.12, mR, 0, 0, 16);
        // 黑色闸阀手轮 + 白色压力表
        addTorus(g, 0.09, 0.016, px, H * 0.48, D * 0.26, mBk, 0, 0);
        addCyl(g, 0.045, 0.045, 0.03, px + 0.10, H * 0.70, D * 0.12, mW, Math.PI / 2, 0, 14);
      });
    } else {
      addBox(g, W * 0.94, H * 0.88, D * 0.90, 0, H * 0.44, 0, mW);
    }

    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  };
})();
