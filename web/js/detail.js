/* AIbim 真实感增强层 (LOD400 建筑与室内真实精装房间级精细构造层)
   —— 程序化高清材质贴图（橡木人字拼/条形木地板、米白大理石地砖、胡桃木/枫木纹理、编织地毯、清水混凝土、矿棉吸音吊顶，全离线可用）
   —— 建筑外立面精装构造（首层石材基座、西侧主入口钢结构玻璃雨棚与迎宾台阶、层间铝合金幕墙腰线）
   —— 室内精装墙地面构造（木格栅背景墙、精装挂画、双侧落地窗帘与窗幔盒、铝合金百叶窗、编织地毯、实木踢脚线、86型开关/液晶温控器/五孔插座面板）
   —— 真实房间级高模家具与机电陈设（彻底告别方块简模，植物采用16片放射状自然枝叶，电脑/巨幕采用带UI界面的发光显示屏）：
      · 开放办公区 / 办公室：双联发光屏人体工学工位（台式机箱、显示器支臂、键鼠、长臂台灯、三抽推柜、深蓝吸音屏风）、五爪网布工学转椅、玻璃门高书柜（含分色书籍）、磁性玻璃白板、饮水机、会客沙发与茶几
      · 会议室：双色船型胡桃木会议大桌（中嵌线槽、6支鹅颈麦克风、4台亮屏笔记本电脑）、10把高背会议椅、木格栅背景墙+98寸发光数据巨幕+视频会议音柱、演讲台、餐边柜、编织地毯
      · 洽谈室：胡桃木圆桌+茶盘茶具组、4把松石绿环形休闲沙发椅、编织圆毯、展示书柜、艺术挂画、自然枝叶绿植
      · 茶水间：整体定制橱柜（地柜门板拉手、石英石台面、吊柜）、不锈钢双槽水槽与高抛鹅颈龙头、商用双头意式咖啡机、微波炉、双门大冰箱、吧台与高脚凳
      · 档案室：三列五层移动密集架（含地轨、胡桃木封板、红色摇把转轮、分色档案盒）、恒湿机
      · 值班室：24h三联曲面屏监控指挥台+墙面2×2拼接大屏、工学椅、单人值班床（床头板、床垫、枕头、松石绿被褥）、双门衣柜、双人沙发
      · 空调机房：完整组合式全新风机组 AHU（进风段、过滤段、表冷段、风机段、双检修门、观察窗、冷冻水红蓝立管、顶部送风静压箱直连主干风管）、墙面DDC自控柜、地面不锈钢排水明沟
      · 楼梯间：双跑平行现浇钢筋混凝土楼梯（20级防滑踏步、休息平台、梯梁、不锈钢栏杆立柱与胡桃木扶手、安全出口发光标志灯）
   由 scene.js 在建模时调用；所有图形都挂在楼层组下，跟着聚焦/隔离一起走，且严格保持 D.furnRects 碰撞基准不变。 */
(function () {
  window.BIM = window.BIM || {};
  const D = (window.BIM.detail = {});
  const S = () => window.BIM.scene;

  D.on = { ceil: true, furn: true, flow: false };

  /* ================= 程序化贴图 ================= */
  const TEX = {};
  const clamp255 = v => (v < 0 ? 0 : v > 255 ? 255 : v);

  function mkTex(key, size, draw) {
    if (TEX[key]) return TEX[key];
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    draw(x, size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    TEX[key] = t;
    return t;
  }

  function grain(x, s, amp) {
    const img = x.getImageData(0, 0, s, s), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - .5) * amp;
      d[i] = clamp255(d[i] + n); d[i + 1] = clamp255(d[i + 1] + n); d[i + 2] = clamp255(d[i + 2] + n);
    }
    x.putImageData(img, 0, 0);
  }

  function speckle(x, s, n, color) {
    x.fillStyle = color;
    for (let i = 0; i < n; i++) {
      x.globalAlpha = .06 + Math.random() * .16;
      const r = .5 + Math.random() * 1.6;
      x.beginPath(); x.arc(Math.random() * s, Math.random() * s, r, 0, 6.2832); x.fill();
    }
    x.globalAlpha = 1;
  }

  /* 内墙暖白乳胶漆 */
  const texPaint = () => mkTex('paint', 256, (x, s) => {
    x.fillStyle = '#f6f5f1'; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 7; i++) {
      const g = x.createRadialGradient(Math.random() * s, Math.random() * s, 4, Math.random() * s, Math.random() * s, s * .5);
      g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(225,222,215,0)');
      x.fillStyle = g; x.fillRect(0, 0, s, s);
    }
    grain(x, s, 6);
  });

  /* 建筑外立面与结构混凝土 */
  const texConc = () => mkTex('conc', 256, (x, s) => {
    x.fillStyle = '#d0d7df'; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 5; i++) {
      const g = x.createRadialGradient(Math.random() * s, Math.random() * s, 2, Math.random() * s, Math.random() * s, s * .55);
      g.addColorStop(0, 'rgba(170,182,195,.15)'); g.addColorStop(1, 'rgba(210,218,226,0)');
      x.fillStyle = g; x.fillRect(0, 0, s, s);
    }
    grain(x, s, 16);
    speckle(x, s, 180, '#96a3b0');
  });

  /* 胡桃木门与高档深色木饰面 */
  const texWood = () => mkTex('wood', 256, (x, s) => {
    x.fillStyle = '#9a6238'; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 95; i++) {
      x.strokeStyle = 'rgba(' + (75 + Math.random() * 55 | 0) + ',' + (42 + Math.random() * 35 | 0) + ',22,' + (.07 + Math.random() * .16).toFixed(2) + ')';
      x.lineWidth = .6 + Math.random() * 1.8;
      const px = Math.random() * s;
      x.beginPath(); x.moveTo(px, 0);
      x.bezierCurveTo(px + (Math.random() - .5) * 14, s * .35, px + (Math.random() - .5) * 14, s * .7, px + (Math.random() - .5) * 8, s);
      x.stroke();
    }
    grain(x, s, 8);
  });

  /* 镀锌钢板：横向拉丝 */
  const texGalv = () => mkTex('galv', 256, (x, s) => {
    x.fillStyle = '#bcc6d0'; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 420; i++) {
      x.strokeStyle = 'rgba(255,255,255,' + (Math.random() * .14).toFixed(2) + ')';
      x.lineWidth = .5 + Math.random();
      const y = Math.random() * s;
      x.beginPath(); x.moveTo(0, y); x.lineTo(s, y); x.stroke();
    }
    grain(x, s, 7);
  });

  /* 三甲医院室内同质透心医用抗菌PVC卷材地板（清雅医疗浅灰白，带微颗粒防滑纹理） */
  const texCarpet = () => mkTex('carpet', 256, (x, s) => {
    x.fillStyle = '#e6edf3'; x.fillRect(0, 0, s, s);
    speckle(x, s, 900, 'rgba(148,163,184,.26)');
    speckle(x, s, 500, 'rgba(255,255,255,.55)');
    // 医用PVC热熔焊缝细线
    x.strokeStyle = 'rgba(180,194,208,.45)';
    x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(0, s * 0.5); x.lineTo(s, s * 0.5); x.stroke();
    x.beginPath(); x.moveTo(s * 0.5, 0); x.lineTo(s * 0.5, s); x.stroke();
    grain(x, s, 4);
  });

  /* 医院走廊/大厅：浅灰白无机水磨石防滑地砖 */
  const texTile = () => mkTex('tile', 256, (x, s) => {
    x.fillStyle = '#eef2f6'; x.fillRect(0, 0, s, s);
    speckle(x, s, 700, 'rgba(148,163,184,.22)');
    speckle(x, s, 400, 'rgba(203,213,225,.35)');
    grain(x, s, 4);
    x.strokeStyle = 'rgba(186,198,210,.58)'; x.lineWidth = 1.5;
    const n = 4, st = s / n;
    for (let i = 0; i <= n; i++) {
      x.beginPath(); x.moveTo(i * st, 0); x.lineTo(i * st, s); x.stroke();
      x.beginPath(); x.moveTo(0, i * st); x.lineTo(s, i * st); x.stroke();
    }
  });

  /* 矿棉板吊顶 */
  const texCeil = () => mkTex('ceilTile', 256, (x, s) => {
    x.fillStyle = '#f8f9fb'; x.fillRect(0, 0, s, s);
    grain(x, s, 6);
    for (let i = 0; i < 1200; i++) {
      x.fillStyle = 'rgba(190,198,206,.45)';
      x.fillRect(Math.random() * s, Math.random() * s, 1, 1);
    }
    x.strokeStyle = 'rgba(176,186,196,.9)'; x.lineWidth = 4;
    x.strokeRect(2, 2, s - 4, s - 4);
    x.beginPath(); x.moveTo(s / 2, 0); x.lineTo(s / 2, s); x.stroke();
    x.beginPath(); x.moveTo(0, s / 2); x.lineTo(s, s / 2); x.stroke();
  });

  /* 屋面卷材 */
  const texRoof = () => mkTex('roof', 256, (x, s) => {
    x.fillStyle = '#8f979f'; x.fillRect(0, 0, s, s);
    grain(x, s, 22);
    speckle(x, s, 600, '#6c757e');
  });

  /* 家具木纹（浅色枫木桌面） */
  const texMaple = () => mkTex('maple', 256, (x, s) => {
    x.fillStyle = '#e2c69e'; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      x.strokeStyle = 'rgba(145,102,58,' + (.05 + Math.random() * .11).toFixed(2) + ')';
      x.lineWidth = .8 + Math.random() * 1.6;
      const y = Math.random() * s;
      x.beginPath(); x.moveTo(0, y);
      x.bezierCurveTo(s * .35, y + (Math.random() - .5) * 8, s * .7, y + (Math.random() - .5) * 8, s, y);
      x.stroke();
    }
    grain(x, s, 7);
  });

  /* 精装地毯织物纹理 */
  const texRug = () => mkTex('rug', 128, (x, s) => {
    x.fillStyle = '#d9d2c5'; x.fillRect(0, 0, s, s);
    x.strokeStyle = '#8c7a64'; x.lineWidth = 6;
    x.strokeRect(6, 6, s - 12, s - 12);
    x.strokeStyle = '#4a6b7c'; x.lineWidth = 3;
    x.strokeRect(14, 14, s - 28, s - 28);
    grain(x, s, 14);
  });

  function rep(t, rx, ry) {
    const c = t.clone();
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    c.repeat.set(rx, ry);
    c.needsUpdate = true;
    return c;
  }

  /* ================= 材质 ================= */
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({
    roughness: .88, metalness: 0, envMapIntensity: .5
  }, o));

  D.mats = function () {
    const m = {
      wallExt: std({ color: 0xd0d8e0, map: rep(texConc(), 6, 4), roughness: .88 }),
      wallInt: std({ color: 0xf6f5f1, map: rep(texPaint(), 7, 4), roughness: .92 }),
      slab: std({ color: 0xc2cbd4, map: rep(texConc(), 8, 8), roughness: .92 }),
      col: std({ color: 0xbac4ce, map: rep(texConc(), 2, 2), roughness: .86 }),
      beam: std({ color: 0xc2ccd6, map: rep(texConc(), 4, 1), roughness: .88 }),
      door: std({ color: 0xa66c3e, map: rep(texWood(), 1, 2), roughness: .55, metalness: .06, vertexColors: true }),
      duct: std({ color: 0x8694a2, map: texGalv(), roughness: .34, metalness: .62, envMapIntensity: .88, vertexColors: true }),
      pipeWater: std({ color: 0x1f7ae0, roughness: .30, metalness: .45, envMapIntensity: .85, vertexColors: true }),
      pipeMedgas: std({ color: 0x00a896, roughness: .28, metalness: .58, envMapIntensity: .90, vertexColors: true }),
      trayWeak: std({ color: 0x7b5cd6, roughness: .38, metalness: .48, envMapIntensity: .75, vertexColors: true }),

      ceil: new THREE.MeshStandardMaterial({
        color: 0xf8f9fb, map: texCeil(), roughness: .92, metalness: 0,
        side: THREE.DoubleSide, envMapIntensity: .3
      }),
      lamp: new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: .4, metalness: 0,
        emissive: new THREE.Color(0xfff2d6), emissiveIntensity: 1.15
      }),
      carpet: std({ color: 0xd8b88e, map: rep(texCarpet(), 8, 8), roughness: .62, metalness: .04, envMapIntensity: .48 }),
      tile: std({ color: 0xeae6df, map: rep(texTile(), 10, 10), roughness: .42, metalness: .06, envMapIntensity: .55 }),
      rug: std({ color: 0xdfd8cc, map: texRug(), roughness: .95, metalness: 0 }),

      deskWood: std({ color: 0xe4c79c, map: rep(texMaple(), 2, 1), roughness: .46, metalness: .05 }),
      walnut: std({ color: 0x8a5630, map: rep(texWood(), 2, 1), roughness: .44, metalness: .06 }),
      deskMetal: std({ color: 0x525e6c, roughness: .36, metalness: .74 }),
      fab: std({ color: 0x2f4d6c, roughness: .90, envMapIntensity: .25 }),
      teal: std({ color: 0x38756f, roughness: .86, envMapIntensity: .28 }),
      screen: new THREE.MeshStandardMaterial({
        color: 0x0e2238, roughness: .14, metalness: .45,
        emissive: new THREE.Color(0x1a5f96), emissiveIntensity: .72, envMapIntensity: 1.15
      }),
      white: std({ color: 0xf3f6f9, roughness: .32, metalness: .12 }),
      pot: std({ color: 0xb86b48, roughness: .72 }),
      leaf: std({ color: 0x2e7a38, roughness: .82 }),
      fireRed: std({ color: 0xcc3730, roughness: .40, metalness: .38 }),
      exitGreen: new THREE.MeshStandardMaterial({
        color: 0x148f5a, roughness: .30, metalness: .1,
        emissive: new THREE.Color(0x24e08a), emissiveIntensity: .98
      }),

      winFrame: std({ color: 0x4c5a68, roughness: .28, metalness: .85, envMapIntensity: .95 }),
      roof: std({ color: 0x8b939b, map: rep(texRoof(), 10, 10), roughness: .95 }),
      parapet: std({ color: 0xc8d1da, map: rep(texConc(), 6, 1), roughness: .88 }),

      glass: new THREE.MeshPhysicalMaterial({
        color: 0xcce8ff, transparent: true, opacity: .34, roughness: .05, metalness: .08,
        envMapIntensity: 1.5, clearcoat: .9, clearcoatRoughness: .08, side: THREE.DoubleSide
      })
    };
    Object.keys(m).forEach(k => { m[k].userData.baseOpacity = m[k].opacity; });
    return m;
  };

  /* ================= 环境贴图 ================= */
  D.env = function (renderer, scene) {
    if (!renderer || !THREE.PMREMGenerator || scene.environment) return null;
    try {
      const pm = new THREE.PMREMGenerator(renderer);
      const s = new THREE.Scene();
      const c = document.createElement('canvas'); c.width = 8; c.height = 256;
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#dbe8f6'); g.addColorStop(.44, '#f5f7fa');
      g.addColorStop(.56, '#c4cdd7'); g.addColorStop(1, '#7f8b97');
      x.fillStyle = g; x.fillRect(0, 0, 8, 256);
      const tex = new THREE.CanvasTexture(c);
      const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }));
      s.add(sky);
      const lit = new THREE.MeshBasicMaterial({ color: 0xffffff });
      [[0, 20, -56, 46, 30], [0, 32, 56, 46, 22], [-56, 15, 0, 34, 26], [56, 15, 0, 34, 26]].forEach(a => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(a[3], a[4]), lit);
        p.position.set(a[0], a[1], a[2]);
        p.lookAt(0, 10, 0);
        s.add(p);
      });
      const rt = pm.fromScene(s, .02);
      pm.dispose();
      s.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      sky.material.map.dispose(); sky.material.dispose();
      scene.environment = rt.texture;
      return rt.texture;
    } catch (e) {
      console.warn('环境贴图没做成，用普通光照', e);
      return null;
    }
  };

  /* ================= 几何合并工具 ================= */
  function baseNi(g) {
    if (!g.userData._ni) g.userData._ni = g.index ? g.toNonIndexed() : g.clone();
    return g.userData._ni;
  }
  function mergeParts(parts) {
    if (!parts.length) return null;
    const gs = parts.map(p => {
      const g = baseNi(p.g).clone();
      g.applyMatrix4(p.m);
      return g;
    });
    let n = 0;
    gs.forEach(g => { n += g.attributes.position.count; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let o = 0;
    gs.forEach(g => {
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      o += g.attributes.position.count;
      g.dispose();
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    return out;
  }

  const BOX = new THREE.BoxGeometry(1, 1, 1);
  function boxM(sx, sy, sz, x, y, z, rot) {
    const m = new THREE.Matrix4();
    if (rot) m.makeRotationY(rot);
    m.scale(new THREE.Vector3(sx, sy, sz));
    m.setPosition(x, y, z);
    return { g: BOX, m: m };
  }
  function boxEuler(sx, sy, sz, x, y, z, rx, ry, rz) {
    const e = new THREE.Euler(rx || 0, ry || 0, rz || 0, 'YXZ');
    const q = new THREE.Quaternion().setFromEuler(e);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
    return { g: BOX, m: m };
  }
  const CYLS = {};
  function cylM(r, h, x, y, z, seg) {
    const k = r.toFixed(3) + '_' + h.toFixed(3) + '_' + (seg || 14);
    const g = CYLS[k] || (CYLS[k] = new THREE.CylinderGeometry(r, r, h, seg || 14));
    return { g: g, m: new THREE.Matrix4().makeTranslation(x, y, z) };
  }
  const TAPERS = {};
  function taperM(rTop, rBot, h, x, y, z, seg) {
    const k = rTop.toFixed(3) + '_' + rBot.toFixed(3) + '_' + h.toFixed(3) + '_' + (seg || 16);
    const g = TAPERS[k] || (TAPERS[k] = new THREE.CylinderGeometry(rTop, rBot, h, seg || 16));
    return { g: g, m: new THREE.Matrix4().makeTranslation(x, y, z) };
  }

  const P = (x, y, z) => new THREE.Matrix4().makeTranslation(x, z, -y);

  /* ================= 地面面层 ================= */
  D.floorFinish = function (room, mats) {
    const w = room.x1 - room.x0 - .08, d = room.y1 - room.y0 - .08;
    if (w <= 0 || d <= 0) return null;
    const geo = new THREE.PlaneGeometry(w, d);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / .6, pos.getZ(i) / .6);
    const soft = room.zone === 'corr' || room.zone === 'core' || room.use === '茶水间' || room.use === '空调机房' || room.use === '档案室';
    const m = new THREE.Mesh(geo, soft ? mats.tile : mats.carpet);
    m.position.set((room.x0 + room.x1) / 2, room.elev + .012, -(room.y0 + room.y1) / 2);
    m.userData = { kind: 'floorfin', room: room.id, floor: room.floor };
    return m;
  };

  /* ================= 吊顶 + 灯盘 + 消防喷淋与感烟探头 + 回风口 ================= */
  D.ceiling = function (room, mats, fl) {
    if (room.use === '空调机房' || room.zone === 'core') return null;
    const w = room.x1 - room.x0 - .12, d = room.y1 - room.y0 - .12;
    if (w < 1 || d < 1) return null;
    const z = room.elev + (fl.height - 1.05);
    const g = new THREE.Group();
    g.userData = { kind: 'ceil', room: room.id, floor: room.floor };

    const geo = new THREE.PlaneGeometry(w, d);
    geo.rotateX(Math.PI / 2);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / .6, pos.getZ(i) / .6);
    const p = new THREE.Mesh(geo, mats.ceil);
    p.position.set((room.x0 + room.x1) / 2, z, -(room.y0 + room.y1) / 2);
    p.userData = { kind: 'ceil', room: room.id, floor: room.floor };
    g.add(p);

    const items = [], metalItems = [];
    const nx = Math.max(1, Math.round(w / 3.0)), ny = Math.max(1, Math.round(d / 3.0));
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const x = room.x0 + .06 + w * (i + .5) / nx;
        const y = room.y0 + .06 + d * (j + .5) / ny;
        const lw = w / nx > 2.6 ? 1.2 : .6;
        items.push(boxM(lw, .035, .6, x, z - .045, -y));
        metalItems.push(boxM(lw + .04, .02, .64, x, z - .032, -y));
        metalItems.push(cylM(.055, .04, x + lw * .5 + .35, z - .03, -y, 12));
        metalItems.push(cylM(.028, .05, x - lw * .5 - .35, z - .035, -y, 10));
      }
    }
    if (room.zone !== 'corr') {
      const ry = room.zone === 'south' ? (room.y1 - .9) : (room.y0 + .9);
      const rx = (room.x0 + room.x1) / 2 + 1.4;
      metalItems.push(boxM(.58, .025, .58, rx, z - .025, -ry));
      for (let k = -2; k <= 2; k++) {
        metalItems.push(boxM(.52, .015, .03, rx, z - .038, -(ry + k * .09)));
      }
    }
    if (!mats.ceilLamp) {
      mats.ceilLamp = mats.lamp.clone();
      mats.ceilLamp.transparent = true;
      mats.ceilLamp.depthWrite = false;
    }
    if (!mats.ceilMetal) {
      mats.ceilMetal = mats.deskMetal.clone();
      mats.ceilMetal.transparent = true;
      mats.ceilMetal.depthWrite = false;
    }
    if (items.length) {
      const lg = mergeParts(items);
      const lm = new THREE.Mesh(lg, mats.ceilLamp);
      lm.userData = { kind: 'ceil', room: room.id, floor: room.floor, ceilFixture: true };
      g.add(lm);
    }
    if (metalItems.length) {
      const mg = mergeParts(metalItems);
      const mm = new THREE.Mesh(mg, mats.ceilMetal);
      mm.userData = { kind: 'ceil', room: room.id, floor: room.floor, ceilFixture: true };
      g.add(mm);
    }
    return g;
  };

  /* ================= 真实房间室内高模家具陈设与精装细节 ================= */
  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const rotPt = (ox, oy, a) => {
    const c = Math.cos(a), s = Math.sin(a);
    return [ox * c - oy * s, ox * s + oy * c];
  };

  function buildRoom(room, mats) {
    const E = room.elev;
    const B = {
      deskWood: [], walnut: [], deskMetal: [], fab: [], teal: [],
      screen: [], white: [], pot: [], leaf: [], fireRed: [], exitGreen: [], rug: [], lamp: []
    };
    const KEEP = [];
    function mark(label, x, y, w, d, rot, h) {
      KEEP.push({ label: label, x: x, y: y, w: w, d: d, rot: rot || 0, h: h || 1 });
    }
    function put(b, x, y, z, sx, sy, sz, rot) { B[b].push(boxM(sx, sy, sz, x, z, -y, rot || 0)); }
    function putR(b, x, y, z, sx, sy, sz, rx, ry, rz) { B[b].push(boxEuler(sx, sy, sz, x, z, -y, rx, ry, rz)); }
    function putC(b, r, h, x, y, z, seg) { B[b].push(cylM(r, h, x, z, -y, seg || 16)); }
    function putT(b, rt, rb, h, x, y, z, seg) { B[b].push(taperM(rt, rb, h, x, z, -y, seg || 16)); }

    // 全楼门洞净距自动保护（防止任何桌子、台面、柜体、沙发、椅子、绿植挡住门洞或开启扇）
    const M_ALL = window.BIM_MODEL || {};
    const roomDoors = (M_ALL.doors || []).filter(d => {
      if (d.floor !== room.floor || !d.pos) return false;
      const dx = d.pos[0], dy = d.pos[1];
      return dx >= room.x0 - 0.55 && dx <= room.x1 + 0.55 && dy >= room.y0 - 0.55 && dy <= room.y1 + 0.55;
    }).map(d => {
      const wl = (M_ALL.walls || []).find(w => w.id === d.wall);
      const vx = wl ? (wl.p2[0] - wl.p1[0]) : 1, vy = wl ? (wl.p2[1] - wl.p1[1]) : 0;
      const L = Math.hypot(vx, vy) || 1;
      const ux = vx / L, uy = vy / L;
      const nx = -uy, ny = ux;
      return { x: d.pos[0], y: d.pos[1], ux, uy, nx, ny, hw: (d.w || 1.0) / 2 + 0.18 };
    });
    const hasDoorSide = {
      west: roomDoors.some(d => Math.abs(d.x - room.x0) < 0.35),
      east: roomDoors.some(d => Math.abs(d.x - room.x1) < 0.35),
      south: roomDoors.some(d => Math.abs(d.y - room.y0) < 0.35),
      north: roomDoors.some(d => Math.abs(d.y - room.y1) < 0.35)
    };
    function blocksDoor(x, y, bw, bd, clearD) {
      const cd = clearD == null ? 1.08 : clearD;
      const hx = (bw || 0.5) / 2, hy = (bd || 0.5) / 2;
      for (let i = 0; i < roomDoors.length; i++) {
        const d = roomDoors[i];
        const rx = x - d.x, ry = y - d.y;
        const u = Math.abs(rx * d.ux + ry * d.uy);
        const n = Math.abs(rx * d.nx + ry * d.ny);
        const fu = Math.abs(d.ux) * hx + Math.abs(d.uy) * hy;
        const fn = Math.abs(d.nx) * hx + Math.abs(d.ny) * hy;
        if (u < d.hw + fu && n < cd + fn) return true;
      }
      return false;
    }
    function safePos(x, y, bw, bd) {
      if (!blocksDoor(x, y, bw, bd)) return [x, y];
      const cands = [
        [room.x0 + room.x1 - x, y],
        [x, room.y0 + room.y1 - y],
        [room.x0 + room.x1 - x, room.y0 + room.y1 - y],
        [cx, cy]
      ];
      for (let i = 0; i < cands.length; i++) {
        const px = cands[i][0], py = cands[i][1];
        if (px - bw / 2 < room.x0 + 0.08 || px + bw / 2 > room.x1 - 0.08) continue;
        if (py - bd / 2 < room.y0 + 0.08 || py + bd / 2 > room.y1 - 0.08) continue;
        if (!blocksDoor(px, py, bw, bd)) return [px, py];
      }
      return null;
    }

    const W = room.x1 - room.x0, Dp = room.y1 - room.y0;
    const cx = (room.x0 + room.x1) / 2, cy = (room.y0 + room.y1) / 2;
    const use = room.use;
    const fh = (room.grossHeight || (room.floor === 1 ? 4.5 : 3.9));

    /* ---- 室内通用精装构造：胡桃木踢脚线 + 墙裙装饰条 + 开关/液晶温控器 + 五孔插座 ---- */
    if (room.zone === 'south' || room.zone === 'north') {
      const doorX = room.zone === 'south' ? (cx - 1.8) : (cx + 1.8);
      const corrY = room.zone === 'south' ? (room.y1 - .11) : (room.y0 + .11);
      const extY = room.zone === 'south' ? (room.y0 + .14) : (room.y1 - .14);
      const swX = room.zone === 'south' ? (doorX + .72) : (doorX - .72);
      // 86型双联照明开关 + 液晶空调温控器
      put('white', swX, corrY, E + 1.35, .086, .086, .016, 0);
      put('white', swX + .12, corrY, E + 1.35, .086, .086, .018, 0);
      put('screen', swX + .12, corrY, E + 1.355, .058, .048, .022, 0);
      // 走廊侧门牌号标牌
      const signY = room.zone === 'south' ? (room.y1 + .11) : (room.y0 - .11);
      put('walnut', swX - .06, signY, E + 1.62, .24, .11, .016, 0);
      put('white', swX - .06, signY, E + 1.62, .19, .075, .02, 0);
      // 东西侧墙脚五孔插座组
      [-1.4, 1.4].forEach(dy => {
        put('white', room.x0 + .11, cy + dy, E + .32, .016, .086, .172, 0);
        put('white', room.x1 - .11, cy + dy, E + .32, .016, .086, .172, 0);
      });
      // 室内四周胡桃木踢脚线 (高 100mm)
      put('walnut', room.x0 + .108, cy, E + .05, .018, .10, Dp - .24, 0);
      put('walnut', room.x1 - .108, cy, E + .05, .018, .10, Dp - .24, 0);
      put('walnut', cx, extY, E + .05, W - .24, .10, .018, 0);
      // 已移除外窗窗帘与百叶帘建模，保留纯净建筑外窗构造
      // 外墙层间铝合金幕墙装饰腰线
      const outFaceY = room.zone === 'south' ? (room.y0 - .16) : (room.y1 + .16);
      put('deskMetal', cx, outFaceY, E + fh - .09, W, .16, .08, 0);
      if (room.floor === 1) {
        put('deskMetal', cx, outFaceY, E + .22, W, .44, .06, 0);
      }
    }

    /* ---- 自然枝叶盆栽绿植（锥形赤陶花盆+白瓷盘+黑土层+3根木质主干+16片放射状拱形叶片，彻底告别方块树！） ---- */
    function plant(x, y) {
      putC('white', .21, .025, x, y, E + .015, 18);
      putT('pot', .19, .13, .36, x, y, E + .19, 18);
      putC('pot', .20, .035, x, y, E + .36, 18);
      putC('walnut', .175, .02, x, y, E + .375, 16);
      // 三根主茎干
      putC('walnut', .022, .42, x, y, E + .55, 10);
      putC('walnut', .018, .36, x - .04, y + .03, E + .52, 10);
      putC('walnut', .018, .34, x + .04, y - .03, E + .50, 10);
      // 下层 8 片舒展散尾葵/龟背竹大叶 + 上层 8 片嫩叶
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + .15;
        const r1 = .19;
        putR('leaf', x + Math.cos(a) * r1, y + Math.sin(a) * r1, E + .64 + (i % 2) * .04,
          .14, .018, .34, .42, -a + Math.PI / 2, .08);
      }
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + .52;
        const r2 = .12;
        putR('leaf', x + Math.cos(a) * r2, y + Math.sin(a) * r2, E + .82 + (i % 2) * .05,
          .11, .016, .26, .68, -a + Math.PI / 2, -.06);
      }
      putC('leaf', .08, .12, x, y, E + .90, 12);
      mark('绿植', x, y, .52, .52, 0, 1.15);
    }

    /* ---- 精细化双联屏办公工位 ---- */
    function desk(x, y, rot) {
      // 枫木台面 + 胡桃木包边 + 走线圆孔盖
      put('deskWood', x, y, E + .74, 1.5, .042, .74, rot);
      put('walnut', x, y, E + .735, 1.51, .025, .75, rot);
      const fp = rotPt(0, -.35, rot);
      put('fab', x + fp[0], y + fp[1], E + .93, 1.44, .34, .03, rot);
      put('deskMetal', x + fp[0], y + fp[1], E + 1.105, 1.46, .018, .034, rot);
      [-1, 1].forEach(sx => [-1, 1].forEach(sy => {
        const p = rotPt(sx * .68, sy * .31, rot);
        put('deskMetal', x + p[0], y + p[1], E + .36, .045, .72, .045, rot);
      }));
      // 三抽活动推柜 + 左侧高性能工作站主机箱
      const ped = rotPt(.46, .02, rot);
      put('white', x + ped[0], y + ped[1], E + .31, .38, .56, .52, rot);
      put('deskMetal', x + ped[0], y + ped[1] + .265, E + .48, .14, .016, .02, rot);
      put('deskMetal', x + ped[0], y + ped[1] + .265, E + .32, .14, .016, .02, rot);
      const pc = rotPt(-.52, -.08, rot);
      put('deskMetal', x + pc[0], y + pc[1], E + .24, .20, .44, .42, rot);
      put('exitGreen', x + pc[0], y + pc[1] + .215, E + .38, .025, .025, .01, rot);
      // 主显示器（带亮屏UI状态条）+ 副显示器 + 悬臂支架 + 键盘鼠标垫 + 台灯
      const mp = rotPt(-.12, -.20, rot);
      put('deskMetal', x + mp[0], y + mp[1] - .015, E + 1.04, .58, .35, .018, rot);
      put('screen', x + mp[0], y + mp[1], E + 1.04, .54, .31, .022, rot);
      put('white', x + mp[0], y + mp[1] + .008, E + 1.06, .38, .18, .01, rot);
      put('teal', x + mp[0] - .08, y + mp[1] + .01, E + 1.06, .16, .12, .012, rot);
      put('deskMetal', x + mp[0], y + mp[1] - .02, E + .83, .14, .18, .14, rot);
      const mp2 = rotPt(.36, -.16, rot);
      put('deskMetal', x + mp2[0], y + mp2[1] - .01, E + 1.01, .42, .28, .018, rot - .22);
      put('screen', x + mp2[0], y + mp2[1], E + 1.01, .38, .24, .022, rot - .22);
      const kp = rotPt(-.08, .12, rot);
      put('fab', x + kp[0] + .06, y + kp[1], E + .763, .62, .006, .24, rot);
      put('deskMetal', x + kp[0], y + kp[1], E + .77, .38, .018, .13, rot);
      put('white', x + kp[0], y + kp[1], E + .776, .35, .01, .10, rot);
      const msp = rotPt(.22, .12, rot);
      put('white', x + msp[0], y + msp[1], E + .772, .06, .022, .10, rot);
      // 桌面阅读台灯
      const lp = rotPt(-.56, -.22, rot);
      putC('deskMetal', .07, .02, x + lp[0], y + lp[1], E + .77, 12);
      putC('deskMetal', .012, .32, x + lp[0], y + lp[1], E + .93, 8);
      put('lamp', x + lp[0] + .06, y + lp[1], E + 1.08, .16, .03, .08, rot);
      mark('工位', x, y, 1.5, .72, rot, .75);
    }

    function chair(x, y, rot) {
      // 座垫 + 弧形网布靠背 + 腰靠 + 头枕 + 左右T型扶手 + 气压杆 + 五星脚与滑轮
      put('fab', x, y, E + .46, .48, .075, .46, rot);
      const bp = rotPt(0, -.21, rot);
      put('fab', x + bp[0], y + bp[1], E + .76, .45, .52, .06, rot);
      put('deskMetal', x + bp[0], y + bp[1] - .02, E + .68, .42, .04, .04, rot);
      put('fab', x + bp[0], y + bp[1], E + 1.07, .26, .12, .05, rot);
      [-1, 1].forEach(s => {
        const ap = rotPt(s * .25, -.03, rot);
        put('deskMetal', x + ap[0], y + ap[1], E + .58, .035, .18, .04, rot);
        put('fab', x + ap[0], y + ap[1], E + .67, .06, .028, .24, rot);
      });
      putC('deskMetal', .032, .40, x, y, E + .23, 12);
      for (let i = 0; i < 5; i++) {
        const a = rot + i * Math.PI * 2 / 5 + Math.PI / 5;
        put('deskMetal', x + Math.cos(a) * .2, y + Math.sin(a) * .2, E + .05, .34, .035, .045, a);
        putC('deskMetal', .028, .03, x + Math.cos(a) * .33, y + Math.sin(a) * .33, E + .025, 10);
      }
      mark('椅子', x, y, .5, .5, rot, .95);
    }

    function cabinet(x, y, w, d, h, rot) {
      // 严禁任何白色储物柜挡在门洞前（含新开/拓宽门洞）
      if (blocksDoor(x, y, Math.max(w, d), Math.max(w, d), 0.75)) {
        const sp = safePos(x, y, w, d);
        if (!sp) return;
        x = sp[0]; y = sp[1];
      }
      // 现代医院纯白医用储物柜（带顶檐、双开柜门分缝与拉丝不锈钢竖拉手，无突兀色块）
      put('white', x, y, E + h / 2, w, h, d, rot);
      put('deskMetal', x, y, E + h + 0.015, w + 0.02, 0.03, d + 0.02, rot);
      put('deskMetal', x, y, E + 0.04, w * 0.96, 0.08, d * 0.96, rot);
      const hp1 = rotPt(w * 0.08, d * 0.51, rot);
      const hp2 = rotPt(-w * 0.08, d * 0.51, rot);
      put('deskMetal', x + hp1[0], y + hp1[1], E + h * 0.56, 0.018, 0.22, 0.022, rot);
      put('deskMetal', x + hp2[0], y + hp2[1], E + h * 0.56, 0.018, 0.22, 0.022, rot);
      mark('柜子', x, y, w, d, rot, h);
    }

    function sofa(x, y, w, rot) {
      put('teal', x, y, E + .38, w, .32, .84, rot);
      const bp = rotPt(0, -.32, rot);
      put('teal', x + bp[0], y + bp[1], E + .68, w, .56, .20, rot);
      [-1, 1].forEach(s => {
        const sp = rotPt(s * (w / 2 - .10), 0, rot);
        put('teal', x + sp[0], y + sp[1], E + .54, .20, .34, .84, rot);
        const pp = rotPt(s * (w / 2 - .28), -.16, rot);
        put('deskWood', x + pp[0], y + pp[1], E + .58, .28, .26, .12, rot + s * .2);
      });
      mark('沙发', x, y, w, .85, rot, .78);
    }

    /* 室内西墙木格栅背景墙辅助函数 */
    function woodSlatWall(xWall, yCenter, spanY) {
      put('deskMetal', xWall, yCenter, E + 1.45, .016, 2.50, spanY, 0);
      const nSlats = Math.floor(spanY / .14);
      for (let i = 0; i < nSlats; i++) {
        const sy = yCenter - spanY / 2 + (i + .5) * (spanY / nSlats);
        put('walnut', xWall + .018, sy, E + 1.45, .028, 2.48, .065, 0);
      }
    }

    const R = mulberry(hash(room.num));

    if (/诊室|门诊|急诊/.test(use) && !/大厅|挂号/.test(use)) {
      const spSink = safePos(room.x0 + .42, room.y0 + .72, .56, .48);
      if (spSink) {
        put('white', spSink[0], spSink[1], E + .78, .54, .18, .46, 0);
        putC('deskMetal', .018, .22, spSink[0] + (spSink[0] < cx ? -.20 : .20), spSink[1], E + .96, 10);
        mark('医用洗手盆', spSink[0], spSink[1], .56, .48, 0, 1.05);
      }
      cabinet(room.x1 - .42, room.y0 + .85, .52, .88, 1.85, 0);
    }
    if (use === '开放办公区' || use === '办公室') {
      const m = use === '办公室' ? 1.0 : .8;
      const ax0 = room.x0 + m, ax1 = room.x1 - m, ay0 = room.y0 + m, ay1 = room.y1 - m;
      const cols = Math.max(1, Math.floor((ax1 - ax0) / 2.05));
      const rows = Math.max(1, Math.floor((ay1 - ay0) / 2.15));
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const x = ax0 + (ax1 - ax0) * (i + .5) / cols;
          const y = ay0 + (ay1 - ay0) * (j + .5) / rows;
          desk(x, y, 0);
          chair(x, y - 1.0, 0);
        }
      }
      if (use === '办公室') {
        cabinet(room.x0 + .45, cy + 1.2, .42, 1.2, 1.9, Math.PI / 2);
        woodSlatWall(room.x0 + .11, cy - 1.2, 2.2);
      } else {
        // 开放办公区贴西墙整排高书柜与书籍展示 + 木格栅装饰墙
        put('walnut', room.x0 + .32, cy + 1.1, E + .96, .42, 1.92, 1.80, 0);
        put('white', room.x0 + .535, cy + 1.1, E + 1.38, .02, .76, 1.66, 0);
        woodSlatWall(room.x0 + .11, cy - 1.35, 2.0);
      }
      plant(room.x1 - .55, room.y1 - .55);
      // 东墙磁性玻璃白板 + 笔槽 + 角落立式饮水机
      put('deskMetal', room.x1 - .12, cy, E + 1.45, .025, 1.06, 1.88, 0);
      put('white', room.x1 - .132, cy, E + 1.45, .028, .98, 1.80, 0);
      put('deskMetal', room.x1 - .16, cy, E + .95, .06, .03, 1.20, 0);
      put('white', room.x1 - .36, room.y0 + .46, E + .52, .34, 1.04, .34, 0);
      putC('screen', .14, .28, room.x1 - .36, room.y0 + .46, E + 1.16);
    } else if (use === '会议室') {
      const tw = Math.min(2.6, W * .48), td = Math.min(1.2, Dp * .3);
      // 会议桌下编织大地毯
      put('rug', cx, cy, E + .018, tw + 1.8, .012, td + 1.8, 0);
      // 双色豪华会议长桌：胡桃木底框 + 枫木台面 + 深灰走线槽 + 6支鹅颈麦克风 + 4台亮屏笔记本电脑
      put('walnut', cx, cy, E + .72, tw, .04, td, 0);
      put('deskWood', cx, cy, E + .75, tw - .08, .03, td - .08, 0);
      put('deskMetal', cx, cy, E + .772, tw * .56, .014, .18, 0);
      [-.75, -.25, .25, .75].forEach(dx => {
        putC('deskMetal', .05, .025, cx + dx, cy - .18, E + .78);
        putC('deskMetal', .05, .025, cx + dx, cy + .18, E + .78);
      });
      [-.48, .48].forEach(dx => {
        put('deskMetal', cx + dx, cy - .36, E + .775, .32, .012, .22, 0);
        put('screen', cx + dx, cy - .25, E + .88, .32, .20, .012, 0);
        put('white', cx + dx, cy - .252, E + .88, .26, .14, .014, 0);
        put('deskMetal', cx + dx, cy + .36, E + .775, .32, .012, .22, Math.PI);
        put('screen', cx + dx, cy + .25, E + .88, .32, .20, .012, Math.PI);
      });
      mark('会议桌', cx, cy, tw, td, 0, .75);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
        put('walnut', cx + sx * (tw / 2 - .32), cy + sy * (td / 2 - .25), E + .36, .12, .72, .12, 0);
      });
      const n = Math.max(2, Math.floor(tw / .8));
      for (let i = 0; i < n; i++) {
        const x = cx - tw / 2 + tw * (i + .5) / n;
        chair(x, cy - td / 2 - .42, 0);
        chair(x, cy + td / 2 + .42, Math.PI);
      }
      chair(cx - tw / 2 - .42, cy, Math.PI / 2);
      chair(cx + tw / 2 - .42, cy, -Math.PI / 2);
      plant(room.x0 + .5, room.y1 - .5);
      // 西墙木格栅吸音背景墙 + 茶水边柜 + 98寸超高清发光会议巨幕（带图表卡片界面）+ 演讲台
      woodSlatWall(room.x0 + .11, cy, 4.2);
      put('walnut', room.x0 + .34, cy - .6, E + .42, .40, .84, 2.00, 0);
      put('walnut', cx, room.y1 - .18, E + 1.48, 2.36, 1.26, .04, 0);
      put('screen', cx, room.y1 - .21, E + 1.48, 2.18, 1.12, .05, 0);
      // 巨幕上的可视化汇报UI色块
      put('white', cx - .45, room.y1 - .24, E + 1.54, .95, .68, .01, 0);
      put('teal', cx + .52, room.y1 - .24, E + 1.68, .72, .38, .01, 0);
      put('fireRed', cx + .52, room.y1 - .24, E + 1.28, .72, .28, .01, 0);
      put('deskMetal', cx, room.y1 - .20, E + .84, .56, .065, .07, 0);
      put('walnut', room.x1 - .62, room.y1 - .62, E + .56, .54, 1.12, .44, -.4);
    } else if (use === '洽谈室') {
      // 洽谈区编织地毯 + 胡桃木圆桌 + 镀铬中心柱 + 茶盘茶具
      put('rug', cx, cy, E + .018, 2.85, .012, 2.85, 0);
      putC('walnut', .58, .05, cx, cy, E + .74);
      putC('deskMetal', .08, .72, cx, cy, E + .36);
      putC('deskMetal', .34, .025, cx, cy, E + .02);
      put('deskWood', cx, cy, E + .778, .32, .022, .24, .3);
      putC('white', .045, .085, cx - .07, cy, E + .815);
      putC('white', .045, .085, cx + .07, cy, E + .815);
      putC('fireRed', .055, .10, cx, cy + .04, E + .82);
      mark('洽谈桌', cx, cy, 1.12, 1.12, 0, .76);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094 + .4;
        chair(cx + Math.cos(a) * 1.05, cy + Math.sin(a) * 1.05, a + Math.PI / 2);
      }
      plant(room.x0 + .45, room.y0 + .45);
      woodSlatWall(room.x0 + .11, cy + .8, 2.6);
      put('walnut', room.x0 + .34, cy + .8, E + .44, .42, .88, 1.85, 0);
      // 东墙三联精装艺术挂画
      [-0.75, 0, 0.75].forEach(dy => {
        put('walnut', room.x1 - .12, cy + dy, E + 1.52, .03, .76, .58, 0);
        put('white', room.x1 - .132, cy + dy, E + 1.52, .032, .66, .48, 0);
        put(dy === 0 ? 'fireRed' : 'teal', room.x1 - .14, cy + dy, E + 1.52, .034, .44, .32, 0);
      });
    } else if (use === '茶水间') {
      const lx = room.x0 + .35;
      const cLen = Math.min(2.4, Dp - .6);
      put('deskWood', lx, cy, E + .86, .62, .05, cLen, 0);
      put('walnut', lx, cy, E + .42, .54, .82, Math.min(2.2, Dp - .9), 0);
      put('deskWood', lx - .1, cy, E + 1.85, .36, .72, Math.min(2.2, Dp - 1.0), 0);
      put('deskMetal', lx + .02, cy - .48, E + .89, .44, .02, .56, 0);
      put('screen', lx + .02, cy - .48, E + .895, .38, .02, .48, 0);
      putC('deskMetal', .018, .28, lx - .15, cy - .48, E + 1.02);
      put('deskMetal', lx - .06, cy - .48, E + 1.15, .18, .022, .022, 0);
      put('fireRed', lx + .02, cy + .48, E + 1.05, .36, .34, .40, 0);
      put('screen', lx + .04, cy + .48, E + 1.08, .34, .18, .32, 0);
      mark('茶水台', lx, cy, .6, cLen, 0, .9);
      put('white', room.x1 - .45, room.y0 + .55, E + .9, .65, 1.8, .6, 0);
      put('deskMetal', room.x1 - .78, room.y0 + .55, E + 1.15, .028, .48, .035, 0);
      mark('冰箱', room.x1 - .45, room.y0 + .55, .65, .6, 0, 1.8);
      put('white', room.x1 - .4, room.y1 - .5, E + .52, .34, 1.05, .38, 0);
      putC('screen', .16, .3, room.x1 - .4, room.y1 - .5, E + 1.15);
    } else if (use === '档案室') {
      const rowsN = Math.max(1, Math.floor((Dp - .8) / 1.7));
      const sw = Math.min(W - 1.0, 4.6);
      for (let i = 0; i < rowsN; i++) {
        const y = room.y0 + .6 + (Dp - 1.2) * (i + .5) / rowsN;
        put('deskMetal', cx, y, E + .02, sw + .2, .02, .12, 0);
        for (let k = 0; k < 5; k++) put('deskMetal', cx, y, E + .28 + k * .42, sw, .035, .5, 0);
        [-1, 1].forEach(s => put('walnut', cx + s * (sw / 2 - .04), y, E + 1.02, .07, 2.02, .52, 0));
        putC('fireRed', .10, .04, cx + sw / 2 + .02, y, E + 1.05);
        mark('档案架', cx, y, sw, .54, 0, 2.05);
        for (let k = 0; k < 5; k++) {
          const n = Math.floor(sw / .38);
          for (let j = 0; j < n; j++) {
            if (R() < .20) continue;
            put('white', cx - sw / 2 + .19 + j * .38, y, E + .28 + k * .42 + .16, .3, .3, .42, 0);
            put(j % 2 === 0 ? 'fireRed' : 'teal', cx - sw / 2 + .19 + j * .38, y + .212, E + .28 + k * .42 + .16, .18, .07, .012, 0);
          }
        }
      }
    } else if (use === '值班室') {
      desk(room.x0 + 1.1, room.y0 + 1.0, 0);
      chair(room.x0 + 1.1, room.y0 + .1, 0);
      put('rug', room.x1 - 1.7, room.y1 - 1.15, E + .018, 2.3, .012, 1.8, 0);
      sofa(room.x1 - 1.7, room.y1 - .6, 1.9, 0);
      put('deskWood', room.x1 - 1.7, room.y1 - 1.45, E + .22, 1.1, .42, .55, 0);
      cabinet(room.x0 + .45, room.y1 - .8, .42, .9, 1.8, Math.PI / 2);
      plant(room.x1 - .5, room.y0 + .5);
      // 墙面大型智慧运维 BAS/消防拼接监控大屏
      put('walnut', cx + .5, room.y0 + .12, E + 1.52, 1.84, .88, .035, 0);
      put('screen', cx + .5, room.y0 + .14, E + 1.52, 1.74, .78, .045, 0);
      put('teal', cx + .1, room.y0 + .16, E + 1.56, .68, .42, .01, 0);
      put('fireRed', cx + .9, room.y0 + .16, E + 1.56, .68, .42, .01, 0);
    } else if (room.zone === 'corr') {
      // 仅在主东西走廊宽幅无门段暗装消火栓箱，并配备真实 DN65 红色消防立管垂直接入走廊给水干管（绝不与绿植/房门/强电碰撞）
      const isMainCorr = W > Dp;
      const hx = room.x0 + 1.85, hy = room.y0 + 0.11;
      const n = Math.max(2, Math.floor(W / 8.5));
      for (let i = 0; i < n; i++) {
        const x = room.x0 + W * (i + .5) / n;
        const py = room.y0 + (i % 2 ? .42 : Dp - .42);
        // 严格避让消火栓箱与全层所有走廊门洞区域（零挡门）
        if (isMainCorr && Math.hypot(x - hx, py - hy) < 2.2) continue;
        if (!isMainCorr && Math.abs(x - cx) < 1.2) continue;
        if (blocksDoor(x, py, 0.72, 0.72, 1.35)) continue;
        plant(x, py);
        put('exitGreen', x + 1.4, room.y0 + .11, E + .35, .28, .12, .02, 0);
      }
      if (isMainCorr) {
        // 暗装嵌入式消火栓箱（贴墙 140mm，不凸出挡道）
        put('fireRed', hx, hy, E + 1.12, 0.80, 1.00, 0.14, 0);
        put('white', hx, hy + 0.072, E + 1.22, 0.66, 0.56, 0.02, 0);
        putC('fireRed', 0.055, 0.34, hx - 0.16, hy + 0.04, E + 0.42, 12);
        putC('fireRed', 0.055, 0.34, hx + 0.16, hy + 0.04, E + 0.42, 12);
        // 真实 DN65 红色消防供水支立管：从消火栓箱顶垂直引上至走廊给水干管标高(E + fh - 0.94)，水平接驳至给水干管(y = 23.92)
        const zTopBox = E + 1.62;
        const zWater = E + fh - 0.94;
        const hPipe = Math.max(0.3, zWater - zTopBox);
        putC('fireRed', 0.032, hPipe, hx, hy + 0.02, zTopBox + hPipe / 2, 12);
        const yWaterMain = 23.92;
        const tieLen = Math.max(0.1, Math.abs(yWaterMain - (hy + 0.02)));
        put('fireRed', hx, (hy + 0.02 + yWaterMain) / 2, zWater, 0.064, 0.064, tieLen, 0);
        putC('fireRed', 0.046, 0.05, hx, yWaterMain, zWater, 12);
        mark('消火栓箱', hx, hy, 0.85, 0.22, 0, 1.65);
        // 走廊宽幅无门段增设不锈钢医用三联候诊排椅（严格避让所有门洞 ≥1.45m）
        [room.x0 + W * 0.28, room.x0 + W * 0.68].forEach(bx => {
          const by = room.y1 - 0.36;
          if (!blocksDoor(bx, by, 1.65, 0.56, 1.45) && Math.hypot(bx - hx, by - hy) > 2.2) {
            put('deskMetal', bx, by, E + 0.42, 1.56, 0.05, 0.48, 0);
            put('teal', bx, by + 0.18, E + 0.66, 1.52, 0.38, 0.06, 0);
            put('deskMetal', bx - 0.62, by, E + 0.21, 0.05, 0.42, 0.42, 0);
            put('deskMetal', bx + 0.62, by, E + 0.21, 0.05, 0.42, 0.42, 0);
            mark('医用候诊排椅', bx, by, 1.60, 0.52, 0, 0.86);
          }
        });
      }
      if (room.floor === 1) {
        put('deskMetal', room.x0 - 1.35, cy, E + 3.12, 2.50, .14, 4.20, 0);
        put('white', room.x0 - 1.35, cy, E + 3.20, 2.36, .04, 4.04, 0);
        putC('deskMetal', .09, 3.12, room.x0 - 2.35, cy - 1.8, E + 1.56);
        putC('deskMetal', .09, 3.12, room.x0 - 2.35, cy + 1.8, E + 1.56);
        put('deskMetal', room.x0 - .95, cy, E - .08, 1.90, .16, 4.40, 0);
      }
    } else if (use === '空调机房') {
      put('deskMetal', cx - 1.4, cy, E + .1, 1.0, .2, 3.0, 0);
      put('deskMetal', cx + 1.4, cy, E + .1, 1.0, .2, 3.0, 0);
      put('deskMetal', cx, room.y1 - .42, E + .018, W - 1.2, .015, .22, 0);
      put('deskMetal', room.x1 - .18, cy - 1.0, E + 1.45, .22, .78, .62, 0);
      put('screen', room.x1 - .295, cy - 1.0, E + 1.55, .018, .20, .28, 0);
      put('exitGreen', room.x1 - .295, cy - .82, E + 1.35, .018, .045, .045, 0);
      putC('teal', .065, fh - .3, room.x1 - .26, room.y0 + .55, E + (fh - .3) / 2);
      putC('fireRed', .065, fh - .3, room.x1 - .26, room.y0 + .85, E + (fh - .3) / 2);
      put('deskMetal', cx, cy, E + Math.min(2.4, fh - .9), .86, .58, .72, 0);
      put('screen', cx, cy - .38, E + Math.min(2.4, fh - .9), .74, .46, .03, 0);
    } else if (/手术室/.test(use)) {
      // 层流手术室：无影灯吊臂 + 电动手术床 + 麻醉机 + 监护仪吊塔 + 器械台
      put('deskMetal', cx, cy, E + .38, .62, .72, .52, 0);
      put('white', cx, cy, E + .82, 2.05, .14, .64, 0);
      put('teal', cx, cy, E + .90, 1.98, .06, .58, 0);
      mark('电动手术床', cx, cy, 2.05, .64, 0, .95);
      // 顶装双头LED无影灯
      putC('deskMetal', .05, 1.1, cx, cy, E + 2.75);
      putC('white', .36, .08, cx - .28, cy, E + 2.15);
      putC('lamp', .30, .03, cx - .28, cy, E + 2.10);
      putC('white', .28, .07, cx + .34, cy + .18, E + 2.22);
      putC('lamp', .22, .03, cx + .34, cy + .18, E + 2.17);
      // 麻醉机 & 生命体征监护屏
      put('white', cx - 1.35, cy, E + .72, .62, 1.42, .68, 0);
      put('screen', cx - 1.02, cy, E + 1.24, .05, .36, .48, 0);
      put('exitGreen', cx - 1.00, cy, E + 1.24, .02, .12, .34, 0);
      mark('麻醉工作站', cx - 1.35, cy, .65, .70, 0, 1.45);
      // 器械推车 & 墙面嵌入式观片灯/情报面板
      put('deskMetal', cx + 1.28, cy + .85, E + .46, .82, .88, .50, 0);
      put('screen', room.x0 + .12, cy, E + 1.50, .04, .95, 1.65, 0);
      const orCabP = safePos(room.x1 - .28, cy, .46, 1.80);
      if (orCabP) {
        put('white', orCabP[0], orCabP[1], E + 1.05, .42, 1.95, 1.80, 0);
        mark('无菌器械柜', orCabP[0], orCabP[1], .46, 1.80, 0, 2.0);
      }
    } else if (/CT|MRI|核磁|DR|摄片/.test(use)) {
      // 大型放射影像检查室：扫描机架 Gantry + 检查床 + 铅玻璃观察窗/控制操作台
      const isMRI = /MRI|核磁/.test(use);
      const isDR = /DR|摄片/.test(use);
      if (isDR) {
        put('white', cx, cy, E + .42, 2.15, .82, .82, 0);
        put('teal', cx, cy, E + .86, 2.08, .06, .74, 0);
        put('deskMetal', cx, cy, E + 2.15, .28, .90, .28, 0);
        put('white', cx, cy, E + 1.62, .45, .32, .38, 0);
        const drCabP = safePos(room.x1 - .45, cy, .36, .78);
        if (drCabP) {
          put('white', drCabP[0], drCabP[1], E + 1.15, .32, 1.95, .75, 0);
          mark('DR立式胸片架', drCabP[0], drCabP[1], .36, .78, 0, 2.0);
        }
        mark('数字化DR机', cx, cy, 2.15, .85, 0, 1.9);
      } else {
        // CT / MRI 环形机架 + 中心孔 + 电动滑移床
        const gw = isMRI ? 2.25 : 2.05, gd = isMRI ? 1.55 : .92, gh = isMRI ? 2.20 : 1.98;
        put('white', cx + .55, cy, E + gh / 2, gd, gh, gw, 0);
        put('teal', cx + .55 - gd / 2 - .02, cy, E + gh * .52, .05, gh * .68, gw * .70, 0);
        put('deskMetal', cx + .55 - gd / 2 - .03, cy, E + gh * .52, .06, .78, .78, 0);
        put('white', cx - 1.05, cy, E + .44, 2.10, .86, .68, 0);
        put('teal', cx - 1.05, cy, E + .89, 2.02, .06, .60, 0);
        mark(isMRI ? '3.0T MRI磁体' : '螺旋CT机架', cx, cy, 2.8, gw, 0, gh);
      }
      // 墙面辐射警示灯 & 辅助设备柜
      put('fireRed', room.x0 + .14, room.y1 - .65, E + 2.15, .08, .18, .38, 0);
      put('deskMetal', room.x0 + .42, room.y0 + .85, E + .95, .62, 1.85, .85, 0);
    } else if (/ICU|重症|抢救室|复苏室/.test(use)) {
      // ICU / 急诊抢救室：2张高端监护病床 + 吊塔/设备带 + 多参数监护仪 + 抢救车
      [-1.45, 1.45].forEach(dx => {
        const bx = cx + dx;
        put('deskMetal', bx, cy - .15, E + .32, 1.02, .45, 2.08, 0);
        put('white', bx, cy - .15, E + .60, .98, .16, 2.02, 0);
        put('teal', bx, cy - .25, E + .70, .94, .06, 1.32, 0);
        put('white', bx, cy + .68, E + .72, .56, .10, .34, 0);
        // 床头设备带（严格避开外窗墙，安装于走廊侧实体隔墙）+ 监护屏 + 输液架
        const headY = room.zone === 'north' ? (room.y0 + .14) : (room.y1 - .14);
        put('white', bx, headY, E + 1.38, 1.30, .18, .06, 0);
        put('screen', bx + .42, headY + (room.zone === 'north' ? .14 : -.14), E + 1.52, .38, .28, .05, 0);
        putC('deskMetal', .022, 1.75, bx - .62, cy + .65, E + .90);
        mark('监护病床', bx, cy - .15, 1.05, 2.10, 0, .95);
      });
      put('fireRed', room.x0 + .48, room.y0 + .55, E + .48, .65, .94, .48, 0);
    } else if (/病房/.test(use)) {
      // 住院病房（双人/VIP）：病床 + 床头柜 + 医用设备带（供氧/负压/呼叫）+ 陪护沙发
      const isVIP = /VIP|特需/.test(use);
      const offs = isVIP ? [0] : [-1.45, 1.45];
      offs.forEach(dx => {
        const bx = cx + dx;
        put('white', bx, cy + .20, E + .28, 1.02, .42, 2.06, 0);
        put('white', bx, cy + .20, E + .55, .96, .15, 2.00, 0);
        put('fab', bx, cy + .05, E + .65, .94, .06, 1.25, 0);
        put('white', bx, cy + .98, E + .66, .52, .10, .32, 0);
        // 床头医疗气体与呼叫面板带（避开外窗墙，安装于内侧实体隔墙）
        const wHeadY = room.zone === 'north' ? (room.y0 + .14) : (room.y1 - .14);
        put('white', bx, wHeadY, E + 1.38, 1.25, .16, .06, 0);
        put('deskWood', bx + .72, cy + .85, E + .38, .44, .72, .44, 0);
        mark('床头柜', bx + .72, cy + .85, .44, .44, 0, .72);
        // 病床旁输液架 + 生命体征监护仪
        putC('deskMetal', .018, 1.72, bx - .64, cy + .62, E + .86, 10);
        put('screen', bx + .72, cy + .85, E + .92, .30, .24, .06, 0);
        mark('生命体征监护仪', bx + .72, cy + .85, .32, .12, 0, 1.05);
        mark('输液架', bx - .64, cy + .62, .30, .30, 0, 1.75);
        mark('住院病床', bx, cy + .20, 1.05, 2.08, 0, .85);
      });
      // 病房医用衣柜 + 入口侧医用洗手盆（全部纳入模型树室内资产）
      cabinet(room.x1 - .42, room.y0 + .85, .56, .92, 1.95, 0);
      put('white', room.x0 + .42, room.y0 + .72, E + .78, .54, .18, .46, 0);
      putC('deskMetal', .018, .22, room.x0 + .22, room.y0 + .72, E + .96, 10);
      mark('医用洗手盆', room.x0 + .42, room.y0 + .72, .56, .48, 0, 1.05);
      // 医院软装：陪护椅 + 病房壁挂电视 + 黄色脚踏医疗垃圾桶 + 医用隐私隔帘顶轨
      const spChair = safePos(cx, room.y0 + .85, .62, .62);
      if (spChair) {
        put('teal', spChair[0], spChair[1], E + .42, .54, .08, .52, 0);
        put('teal', spChair[0], spChair[1] - .24, E + .70, .54, .48, .08, 0);
        put('deskMetal', spChair[0] - .22, spChair[1], E + .21, .04, .42, .44, 0);
        put('deskMetal', spChair[0] + .22, spChair[1], E + .21, .04, .42, .44, 0);
        mark('陪护椅', spChair[0], spChair[1], .58, .56, 0, .92);
      }
      const tvY = room.zone === 'north' ? (room.y0 + .12) : (room.y1 - .12);
      if (!blocksDoor(cx, tvY, 1.15, .15, .6)) {
        put('deskMetal', cx, tvY, E + 1.85, 1.12, .64, .045, 0);
        put('screen', cx, tvY + (room.zone === 'north' ? .025 : -.025), E + 1.85, 1.04, .56, .02, 0);
        mark('病房电视', cx, tvY, 1.12, .12, 0, 2.2);
      }
      const spBin = safePos(room.x0 + .95, room.y0 + .45, .36, .36);
      if (spBin) {
        put('deskWood', spBin[0], spBin[1], E + .24, .30, .48, .26, 0);
        put('deskMetal', spBin[0], spBin[1], E + .50, .32, .04, .28, 0);
        mark('医疗垃圾桶', spBin[0], spBin[1], .32, .28, 0, .52);
      }
      // 病床间隐私隔帘铝合金吊轨（标高 2.55m）
      put('deskMetal', cx, cy + .20, E + 2.55, .035, .035, 2.15, 0);
      mark('隔帘轨道', cx, cy + .20, .06, 2.15, 0, 2.58);
      if (isVIP) {
        sofa(room.x0 + 1.25, room.y0 + .85, 1.65, 0);
        const spTbl = safePos(room.x0 + 1.25, room.y0 + 1.65, .95, .52);
        if (spTbl) {
          put('deskWood', spTbl[0], spTbl[1], E + .24, .95, .44, .52, 0);
          mark('陪护茶几', spTbl[0], spTbl[1], .95, .52, 0, .46);
        }
      }
      plant(room.x1 - .45, room.y0 + .45);
    } else if (/检验科|血液透析|治疗配药|刷手准备|康复理疗|超声/.test(use)) {
      // 医技检验 / 透析 / 配药 / 超声检查室
      if (/检验/.test(use)) {
        put('white', cx, cy, E + .44, 3.40, .86, 1.25, 0);
        put('deskMetal', cx, cy, E + .89, 3.44, .04, 1.28, 0);
        put('white', cx - .95, cy, E + 1.15, .72, .48, .55, 0);
        put('screen', cx - .95, cy - .28, E + 1.22, .36, .24, .04, 0);
        put('white', cx + .85, cy, E + 1.18, .85, .54, .58, 0);
        put('teal', cx + .85, cy - .30, E + 1.25, .42, .22, .04, 0);
        mark('生化检验台', cx, cy, 3.44, 1.30, 0, 1.4);
        cabinet(room.x0 + .38, cy, .46, 2.2, 2.0, Math.PI / 2);
      } else if (/透析/.test(use)) {
        [-1.6, 0, 1.6].forEach(dx => {
          put('teal', cx + dx, cy, E + .38, .78, .48, 1.48, 0);
          put('white', cx + dx + .55, cy + .35, E + .72, .42, 1.38, .42, 0);
          put('screen', cx + dx + .55, cy + .12, E + 1.22, .32, .22, .04, 0);
        });
        mark('血透治疗区', cx, cy, 4.2, 1.5, 0, 1.4);
      } else if (/超声|康复/.test(use)) {
        put('white', cx - .55, cy, E + .42, 1.95, .78, .72, 0);
        put('teal', cx - .55, cy, E + .84, 1.88, .06, .66, 0);
        put('white', cx + .95, cy, E + .68, .62, 1.25, .68, 0);
        put('screen', cx + .95, cy - .34, E + 1.15, .48, .34, .05, 0);
        mark('医技检查床', cx - .55, cy, 1.95, .72, 0, .9);
      } else {
        // 刷手准备间 / 治疗配药间：不锈钢医用洗手池 + 药品操作台 + 医用冰箱（自动避门）
        const px = hasDoorSide.west ? (room.x1 - .42) : (room.x0 + .42);
        const rx = hasDoorSide.west ? (room.x0 + .45) : (room.x1 - .45);
        const ry = blocksDoor(rx, cy, .62, .72) ? (room.y1 - .55) : cy;
        put('deskMetal', px, cy, E + .46, .62, .88, Math.min(2.40, Dp - .8), 0);
        put('white', px, cy, E + .92, .64, .04, Math.min(2.44, Dp - .8), 0);
        if (!blocksDoor(rx, ry, .62, .72)) put('white', rx, ry, E + .95, .62, 1.88, .72, 0);
        mark('医用操作台', px, cy, .64, Math.min(2.44, Dp - .8), 0, .95);
      }
    } else if (/药房|库房|档案/.test(use)) {
      const rowsN = Math.max(1, Math.floor((Dp - .8) / 1.7));
      const sw = Math.min(W - 1.0, 4.6);
      for (let i = 0; i < rowsN; i++) {
        const y = room.y0 + .6 + (Dp - 1.2) * (i + .5) / rowsN;
        for (let k = 0; k < 5; k++) put('deskMetal', cx, y, E + .28 + k * .42, sw, .035, .5, 0);
        [-1, 1].forEach(s => put('white', cx + s * (sw / 2 - .04), y, E + 1.02, .07, 2.02, .52, 0));
        mark('药架/档案架', cx, y, sw, .54, 0, 2.05);
        for (let k = 0; k < 4; k++) {
          const n = Math.floor(sw / .42);
          for (let j = 0; j < n; j++) {
            put(j % 2 === 0 ? 'white' : 'teal', cx - sw / 2 + .22 + j * .42, y, E + .28 + k * .42 + .16, .32, .28, .40, 0);
          }
        }
      }
    } else if (/护士站/.test(use)) {
      // 弧形/L型护士导诊台 + 双屏医疗HIS电脑 + 病历车
      put('white', cx, cy - .35, E + .52, 3.20, 1.02, .68, 0);
      put('teal', cx, cy - .68, E + .52, 3.16, .88, .05, 0);
      put('deskWood', cx, cy - .35, E + 1.05, 3.26, .04, .74, 0);
      [-.8, .8].forEach(dx => {
        put('screen', cx + dx, cy - .25, E + 1.26, .46, .28, .04, 0);
        chair(cx + dx, cy + .45, Math.PI);
      });
      mark('护士站导诊台', cx, cy - .35, 3.26, .74, 0, 1.1);
      cabinet(room.x0 + .38, cy + .8, .44, 1.8, 1.9, Math.PI / 2);
      const spCart = safePos(room.x1 - .85, cy + .45, .72, .48);
      if (spCart) {
        put('white', spCart[0], spCart[1], E + .46, .68, .82, .46, 0);
        put('teal', spCart[0], spCart[1], E + .89, .70, .04, .48, 0);
        put('deskMetal', spCart[0] - .32, spCart[1], E + .96, .03, .14, .44, 0);
        mark('护理治疗车', spCart[0], spCart[1], .72, .48, 0, 1.02);
      }
    } else if (/会诊|讨论|报告|会议/.test(use)) {
      const tw = Math.min(3.2, W - 2.0), td = 1.25;
      put('walnut', cx, cy, E + .74, tw, .055, td, 0);
      put('deskMetal', cx, cy, E + .36, tw * .6, .70, .28, 0);
      mark('会诊桌', cx, cy, tw, td, 0, .76);
      for (let i = 0; i < 3; i++) {
        const x = cx - tw / 2 + tw * (i + .5) / 3;
        chair(x, cy - td / 2 - .42, 0);
        chair(x, cy + td / 2 + .42, Math.PI);
      }
      put('walnut', cx, room.y1 - .18, E + 1.48, 2.20, 1.20, .04, 0);
      put('screen', cx, room.y1 - .21, E + 1.48, 2.04, 1.08, .05, 0);
    } else if (/弱电/.test(use)) {
      // 集中弱电智能化机房 (LOD400)：42U HIS/安防/呼叫服务器机柜阵列 + 运维台（严格避开垂直光纤井，零黑方块）
      const nRack = Math.max(2, Math.min(3, Math.floor((W - 1.6) / 1.15)));
      for (let i = 0; i < nRack; i++) {
        const kx = room.x0 + 0.72 + i * 0.96;
        if (Math.abs(kx - 22.4) < 0.65) continue;
        put('white', kx, room.y0 + 0.54, E + 1.02, 0.68, 2.02, 0.76, 0);
        put('screen', kx, room.y0 + 0.93, E + 1.08, 0.54, 1.56, 0.025, 0);
        for (let k = 0; k < 5; k++) {
          put('exitGreen', kx + 0.18, room.y0 + 0.95, E + 0.48 + k * 0.26, 0.06, 0.025, 0.02, 0);
        }
      }
      const wdp = safePos(room.x1 - 0.85, room.y1 - 0.65, 1.15, 0.65);
      if (wdp) {
        put('deskWood', wdp[0], wdp[1], E + 0.74, 1.10, 0.05, 0.58, 0);
        put('screen', wdp[0], wdp[1] + 0.13, E + 1.02, 0.48, 0.30, 0.04, 0);
        mark('运维工作台', wdp[0], wdp[1], 1.10, 0.58, 0, 1.05);
      }
      mark('弱电机柜阵列', cx, room.y0 + 0.65, W - 1.4, 1.0, 0, 2.15);
    } else if (/强电/.test(use)) {
      // 集中强电配电间 (LOD400)：高压/低压开关柜阵列 + 绝缘橡胶垫
      const nCab = Math.max(2, Math.min(4, Math.floor((W - 1.0) / 0.95)));
      for (let i = 0; i < nCab; i++) {
        const kx = room.x0 + 0.75 + i * 0.92;
        put('deskMetal', kx, room.y0 + 0.52, E + 1.05, 0.80, 2.08, 0.72, 0);
        put('white', kx, room.y0 + 0.89, E + 1.12, 0.68, 1.72, 0.03, 0);
        put('exitGreen', kx - 0.18, room.y0 + 0.91, E + 1.76, 0.06, 0.06, 0.02, 0);
        put('fireRed', kx + 0.18, room.y0 + 0.91, E + 1.76, 0.06, 0.06, 0.02, 0);
        put('screen', kx, room.y0 + 0.91, E + 1.50, 0.24, 0.16, 0.02, 0);
      }
      put('fab', cx, cy + 0.45, E + 0.015, W - 0.6, 0.012, 1.0, 0);
      mark('强电配电柜组', cx, room.y0 + 0.55, W - 1.2, 0.80, 0, 2.1);
    } else if (/机房/.test(use)) {
      // 净化空调与水气机房：移除悬空黑方块，改为标准洁净设备底座 + DDC 自控箱 + 立管
      put('white', room.x1 - .22, cy - 0.8, E + 1.45, .24, .82, .62, 0);
      put('screen', room.x1 - .345, cy - 0.8, E + 1.55, .018, .22, .28, 0);
      putC('teal', .065, fh - .3, room.x1 - .26, room.y0 + .55, E + (fh - .3) / 2);
      putC('fireRed', .065, fh - .3, room.x1 - .26, room.y0 + .85, E + (fh - .3) / 2);
      mark('楼层DDC自控柜', room.x1 - .25, cy - 0.8, .30, .65, 0, 1.9);
    } else if (/配餐|茶水/.test(use)) {
      const lx = hasDoorSide.west ? (room.x1 - .35) : (room.x0 + .35);
      const fx = hasDoorSide.west ? (room.x0 + .45) : (room.x1 - .45);
      const fy = blocksDoor(fx, room.y0 + .55, .65, .60) ? (room.y1 - .55) : (room.y0 + .55);
      put('deskWood', lx, cy, E + .86, .62, .05, Math.min(2.2, Dp - .8), 0);
      put('walnut', lx, cy, E + .42, .54, .82, Math.min(2.1, Dp - .9), 0);
      if (!blocksDoor(fx, fy, .65, .60)) {
        put('white', fx, fy, E + .9, .65, 1.8, .6, 0);
        mark('医用冰箱', fx, fy, .65, .60, 0, 1.8);
      }
      mark('配餐台', lx, cy, .62, Math.min(2.2, Dp - .8), 0, .9);
    } else if (/诊室|办公室|值班室/.test(use)) {
      desk(room.x0 + 1.35, room.y0 + 1.35, 0);
      chair(room.x0 + 1.35, room.y0 + .45, 0);
      chair(room.x0 + 1.35, room.y0 + 2.15, Math.PI);
      cabinet(room.x0 + .38, room.y1 - 1.0, .44, 1.4, 1.9, Math.PI / 2);
      if (/诊室/.test(use)) {
        const ebp = safePos(room.x1 - 1.05, cy, 1.78, .72);
        if (ebp) {
          put('white', ebp[0], ebp[1], E + .40, 1.75, .74, .68, 0);
          put('teal', ebp[0], ebp[1], E + .79, 1.68, .05, .62, 0);
          mark('医用检查床', ebp[0], ebp[1], 1.75, .68, 0, .82);
        }
        // 医用观片灯箱（墙面）+ 患者候诊圆凳 + 医疗垃圾桶
        if (!blocksDoor(room.x0 + .12, cy, .12, .95, .6)) {
          put('deskMetal', room.x0 + .12, cy, E + 1.55, .06, .62, .92, 0);
          put('lamp', room.x0 + .155, cy, E + 1.55, .02, .54, .84, 0);
          mark('医用观片灯箱', room.x0 + .14, cy, .10, .92, 0, 1.9);
        }
        const spStool = safePos(room.x0 + 2.35, room.y0 + 1.35, .42, .42);
        if (spStool) {
          putC('teal', .19, .06, spStool[0], spStool[1], E + .48, 12);
          putC('deskMetal', .03, .45, spStool[0], spStool[1], E + .23, 10);
          mark('患者候诊凳', spStool[0], spStool[1], .40, .40, 0, .52);
        }
        const spCBin = safePos(room.x1 - .45, room.y1 - .48, .34, .34);
        if (spCBin) {
          put('deskWood', spCBin[0], spCBin[1], E + .24, .30, .48, .26, 0);
          mark('医疗垃圾桶', spCBin[0], spCBin[1], .32, .28, 0, .52);
        }
      } else {
        sofa(room.x1 - 1.55, room.y1 - .65, 1.80, 0);
      }
      plant(room.x1 - .45, room.y0 + .45);

    } else if (/楼梯/.test(use) || room.zone === 'core') {
      // BIM LOD400 自动长轴标准坡度双跑楼梯（严控内缩 0.16m，100% 零穿模，标准 28~30° 坡度）
      const pad = 0.16;
      const inW = Math.max(1.2, W - pad * 2), inD = Math.max(1.2, Dp - pad * 2);
      const alongX = inW >= inD;
      const longLen = alongX ? inW : inD;
      const shortW = alongX ? inD : inW;
      const halfH = fh / 2;
      const landLen = Math.min(1.25, longLen * 0.22);
      const runLen = Math.max(1.6, longLen - landLen * 2);
      const wFlight = Math.max(0.85, (shortW - 0.18) / 2);
      const steps = Math.max(9, Math.min(13, Math.round(halfH / 0.165)));
      const sLen = runLen / steps, sH = halfH / steps;
      const offT = (shortW - wFlight) / 2;

      const slopeAng = Math.atan2(halfH, runLen);
      const railDiag = Math.hypot(runLen, halfH);
      if (alongX) {
        // 沿 X 轴双跑楼梯（如 1#防烟楼梯间 6.6m×3.2m）+ 连续斜向不锈钢双扶手栏杆
        const xLand = room.x1 - pad - landLen / 2;
        const xRun0 = room.x0 + pad + landLen;
        const yF1 = cy - offT, yF2 = cy + offT;
        const yR1 = yF1 + wFlight / 2 - 0.04, yR2 = yF2 - wFlight / 2 + 0.04;
        put('white', xLand, cy, E + halfH - 0.07, landLen, 0.14, shortW, 0);
        put('deskMetal', xLand - landLen / 2, cy, E + halfH - 0.20, 0.18, 0.26, shortW, 0);
        for (let s = 0; s < steps; s++) {
          const sx1 = xRun0 + sLen * (s + 0.5), sz1 = E + sH * (s + 0.5);
          put('white', sx1, yF1, sz1, sLen + 0.02, sH, wFlight, 0);
          put('deskMetal', sx1 - sLen * 0.44, yF1, sz1 + sH * 0.5 + 0.005, 0.026, 0.008, wFlight - 0.04, 0);
          const sx2 = xRun0 + runLen - sLen * (s + 0.5), sz2 = E + halfH + sH * (s + 0.5);
          put('white', sx2, yF2, sz2, sLen + 0.02, sH, wFlight, 0);
          put('deskMetal', sx2 + sLen * 0.44, yF2, sz2 + sH * 0.5 + 0.005, 0.026, 0.008, wFlight - 0.04, 0);
          if (s % 2 === 0 || s === steps - 1) {
            putC('deskMetal', 0.015, 0.94, sx1, yR1, sz1 + sH / 2 + 0.47, 10);
            putC('deskMetal', 0.015, 0.94, sx2, yR2, sz2 + sH / 2 + 0.47, 10);
          }
        }
        // 第一跑与第二跑连续斜向顶部扶手 + 中间横杆（贴合楼梯真实坡度）
        const xMid = xRun0 + runLen / 2;
        putR('deskMetal', xMid, yR1, E + halfH * 0.5 + 0.96, railDiag, 0.042, 0.042, 0, 0, slopeAng);
        putR('deskMetal', xMid, yR1, E + halfH * 0.5 + 0.52, railDiag, 0.022, 0.022, 0, 0, slopeAng);
        putR('deskMetal', xMid, yR2, E + halfH * 1.5 + 0.96, railDiag, 0.042, 0.042, 0, 0, -slopeAng);
        putR('deskMetal', xMid, yR2, E + halfH * 1.5 + 0.52, railDiag, 0.022, 0.022, 0, 0, -slopeAng);
        // 休息平台水平转角回护扶手
        put('deskMetal', xLand - landLen / 2, cy, E + halfH + 0.96, 0.045, 0.045, Math.abs(yR2 - yR1) + 0.05, 0);
        put('deskMetal', xLand - landLen / 2, cy, E + halfH + 0.52, 0.024, 0.024, Math.abs(yR2 - yR1) + 0.05, 0);
      } else {
        // 沿 Y 轴双跑楼梯（如 2#防烟楼梯间 3.0m×6.2m）+ 连续斜向不锈钢双扶手栏杆
        const yLand = room.y1 - pad - landLen / 2;
        const yRun0 = room.y0 + pad + landLen;
        const xF1 = cx - offT, xF2 = cx + offT;
        const xR1 = xF1 + wFlight / 2 - 0.04, xR2 = xF2 - wFlight / 2 + 0.04;
        put('white', cx, yLand, E + halfH - 0.07, shortW, 0.14, landLen, 0);
        put('deskMetal', cx, yLand - landLen / 2, E + halfH - 0.20, shortW, 0.26, 0.18, 0);
        for (let s = 0; s < steps; s++) {
          const sy1 = yRun0 + sLen * (s + 0.5), sz1 = E + sH * (s + 0.5);
          put('white', xF1, sy1, sz1, wFlight, sH, sLen + 0.02, 0);
          put('deskMetal', xF1, sy1 - sLen * 0.44, sz1 + sH * 0.5 + 0.005, wFlight - 0.04, 0.008, 0.026, 0);
          const sy2 = yRun0 + runLen - sLen * (s + 0.5), sz2 = E + halfH + sH * (s + 0.5);
          put('white', xF2, sy2, sz2, wFlight, sH, sLen + 0.02, 0);
          put('deskMetal', xF2, sy2 + sLen * 0.44, sz2 + sH * 0.5 + 0.005, wFlight - 0.04, 0.008, 0.026, 0);
          if (s % 2 === 0 || s === steps - 1) {
            putC('deskMetal', 0.015, 0.94, xR1, sy1, sz1 + sH / 2 + 0.47, 10);
            putC('deskMetal', 0.015, 0.94, xR2, sy2, sz2 + sH / 2 + 0.47, 10);
          }
        }
        const yMid = yRun0 + runLen / 2;
        putR('deskMetal', xR1, yMid, E + halfH * 0.5 + 0.96, 0.042, 0.042, railDiag, slopeAng, 0, 0);
        putR('deskMetal', xR1, yMid, E + halfH * 0.5 + 0.52, 0.022, 0.022, railDiag, slopeAng, 0, 0);
        putR('deskMetal', xR2, yMid, E + halfH * 1.5 + 0.96, 0.042, 0.042, railDiag, -slopeAng, 0, 0);
        putR('deskMetal', xR2, yMid, E + halfH * 1.5 + 0.52, 0.022, 0.022, railDiag, -slopeAng, 0, 0);
        put('deskMetal', cx, yLand - landLen / 2, E + halfH + 0.96, Math.abs(xR2 - xR1) + 0.05, 0.045, 0.045, 0);
        put('deskMetal', cx, yLand - landLen / 2, E + halfH + 0.52, Math.abs(xR2 - xR1) + 0.05, 0.024, 0.024, 0);
      }
      put('exitGreen', cx, room.y1 - 0.14, E + 2.25, 0.36, 0.14, 0.03, 0);
    }


    if (use === '开放办公区' || use === '办公室') {
      const n = 2 + Math.floor(R() * 3);
      for (let i = 0; i < n; i++) {
        putC('white', .045, .11, room.x0 + .6 + R() * (W - 1.2), room.y0 + .6 + R() * (Dp - 1.2), E + .78);
      }
    }

    D.furnRects[room.id] = KEEP;

    const g = new THREE.Group();
    g.userData = { kind: 'furn', room: room.id, floor: room.floor };
    const MAP = {
      deskWood: mats.deskWood, walnut: mats.walnut, deskMetal: mats.deskMetal,
      fab: mats.fab, teal: mats.teal, screen: mats.screen, white: mats.white,
      pot: mats.pot, leaf: mats.leaf, fireRed: mats.fireRed, exitGreen: mats.exitGreen,
      rug: mats.rug, lamp: mats.lamp
    };
    Object.keys(B).forEach(k => {
      if (!B[k].length) return;
      const geo = mergeParts(B[k]);
      if (!geo) return;
      const m = new THREE.Mesh(geo, MAP[k]);
      m.userData = { kind: 'furn', room: room.id, floor: room.floor };
      g.add(m);
    });
    return g.children.length ? g : null;
  }

  D.furniture = buildRoom;
  D.furnRects = {};

  /* ================= 管线附件 ================= */
  const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  function ptSeg(p, a, b) {
    const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2];
    const L2 = vx * vx + vy * vy + vz * vz || 1e-9;
    let t = ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy + (p[2] - a[2]) * vz) / L2;
    t = Math.max(0, Math.min(1, t));
    return dist3(p, [a[0] + vx * t, a[1] + vy * t, a[2] + vz * t]);
  }
  const termCache = {};
  function terminals(M, floor) {
    if (termCache[floor]) return termCache[floor];
    const ds = M.ducts.filter(d => d.floor === floor && (d.system || 'hvac') === 'hvac');
    const res = {};
    ds.forEach(d => {
      const ends = [];
      [d.a, d.b].forEach(p => {
        const touch = ds.some(o => o !== d && (dist3(p, o.a) < .5 || dist3(p, o.b) < .5 || ptSeg(p, o.a, o.b) < .5));
        ends.push(!touch);
      });
      res[d.id] = ends;
    });
    return (termCache[floor] = res);
  }
  D.terminals = terminals;

  D.ductItems = function (d, M) {
    const [ax, ay, az] = d.a, [bx, by, bz] = d.b;
    const hLen = Math.hypot(bx - ax, by - ay);
    const vLen = Math.abs((bz == null ? az : bz) - az);
    const sys = d.system || 'hvac';
    const C_FL = [.80, .83, .87], C_SUP = [.50, .54, .60], C_GRILL = [.62, .66, .71], C_DARK = [.34, .38, .43], C_FIRE = [.85, .24, .22];

    // 贯穿 1~5F 的垂直主立管：竖向挤出 + 穿楼板红色防火封堵套管 + 管箍支架
    if (vLen > hLen + 0.15) {
      const z0 = Math.min(az, bz), z1 = Math.max(az, bz), zc = (z0 + z1) / 2;
      const frV = (z) => S().frame(ax, ay, z, 1, 0);
      const pw = Math.max(0.04, d.w), ph = Math.max(0.04, d.h);
      const items = [
        { uv: true, size: [pw, vLen, ph], matrix: frV(zc) },
        // 上下穿楼板防火套管
        { size: [pw + 0.09, 0.14, ph + 0.09], c: C_FIRE, matrix: frV(z0 + 0.07) },
        { size: [pw + 0.09, 0.14, ph + 0.09], c: C_FIRE, matrix: frV(z1 - 0.07) },
        // 中部立管管卡支架
        { size: [pw + 0.06, 0.05, ph + 0.06], c: C_FL, matrix: frV(zc) }
      ];
      return items;
    }

    const len = hLen || 1e-6;
    const ux = (bx - ax) / len, uy = (by - ay) / len;
    const nx = uy, ny = -ux;
    const items = [];
    const fr = (x, y, z) => S().frame(x, y, z, ux, uy);


    if (sys === 'water' || sys === 'medgas') {
      // 给排水/医用气体管段：管身 + 管箍卡扣 + 吊杆（不放空调风口）
      const dia = Math.max(.06, d.w);
      items.push({ uv: true, size: [len, dia, dia], matrix: fr((ax + bx) / 2, (ay + by) / 2, az) });
      const stepC = len > 12 ? 3.2 : 2.2;
      for (let t = .4; t < len - .2; t += stepC) {
        items.push({ size: [.06, dia + .04, dia + .04], c: C_FL, matrix: fr(ax + ux * t, ay + uy * t, az) });
      }
      const flv = (M.floors || []).find(f => f.level === d.floor);
      const topZ = flv ? flv.elev + flv.height - .22 : az + .8;
      for (let t = 1.6; t < len - .4; t += 4.2) {
        const hh = Math.max(.1, topZ - az);
        items.push({ size: [.02, hh, .02], c: C_SUP, matrix: fr(ax + ux * t, ay + uy * t, az + hh / 2) });
      }
      return items;
    }
    if (sys === 'weak') {
      // 弱电金属梯式/槽式桥架：双侧边帮 + 底板 + 隔断横档 + 吊架
      const bw = Math.max(.10, d.w), bh = Math.max(.05, d.h);
      items.push({ uv: true, size: [len, bh * .35, bw], matrix: fr((ax + bx) / 2, (ay + by) / 2, az - bh * .3) });
      items.push({ size: [len, bh, .018], c: C_FL, matrix: fr((ax + bx) / 2 + nx * (bw / 2), (ay + by) / 2 + ny * (bw / 2), az) });
      items.push({ size: [len, bh, .018], c: C_FL, matrix: fr((ax + bx) / 2 - nx * (bw / 2), (ay + by) / 2 - ny * (bw / 2), az) });
      for (let t = .6; t < len - .3; t += 1.4) {
        items.push({ size: [.035, bh * .4, bw], c: C_SUP, matrix: fr(ax + ux * t, ay + uy * t, az) });
      }
      return items;
    }

    items.push({ uv: true, size: [len, Math.max(.06, d.h - .04), Math.max(.06, d.w - .04)], matrix: fr((ax + bx) / 2, (ay + by) / 2, az) });

    const fl = t => {
      items.push({
        size: [.085, d.h + .065, d.w + .065], c: C_FL,
        matrix: fr(ax + ux * t, ay + uy * t, az)
      });
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sy, sz]) => {
        items.push({
          size: [.11, .032, .032], c: C_SUP,
          matrix: fr(ax + ux * t + nx * sz * (d.w / 2 + .02), ay + uy * t + ny * sz * (d.w / 2 + .02), az + sy * (d.h / 2 + .02))
        });
      });
    };
    fl(.06); fl(len - .06);
    const stepF = len > 24 ? 3.6 : 3.0;
    for (let t = stepF; t < len - .3; t += stepF) fl(t);
    for (let t = stepF * .5; t < len - .3; t += stepF) {
      items.push({
        size: [.03, d.h + .025, d.w + .025], c: C_FL,
        matrix: fr(ax + ux * t, ay + uy * t, az)
      });
    }

    const flv = (M.floors || []).find(f => f.level === d.floor);
    const topZ = flv ? flv.elev + flv.height - .22 : az + d.h / 2 + 1.0;
    const stepS = len > 24 ? 4.2 : 3.4;
    for (let t = stepS * .55; t < len - .4; t += stepS) {
      const px = ax + ux * t, py = ay + uy * t;
      items.push({ size: [.055, .05, d.w + .36], c: C_SUP, matrix: fr(px, py, az - d.h / 2 - .03) });
      [1, -1].forEach(s => {
        const hx = px + nx * (d.w / 2 + .14) * s, hy = py + ny * (d.w / 2 + .14) * s;
        const bot = az - d.h / 2 - .02;
        const hh = Math.max(.12, topZ - bot);
        items.push({ size: [.026, hh, .026], c: C_SUP, matrix: fr(hx, hy, bot + hh / 2) });
        items.push({ size: [.09, .022, .09], c: C_DARK, matrix: fr(hx, hy, topZ - .01) });
      });
    }

    const term = terminals(M, d.floor)[d.id] || [false, false];
    term.forEach((isEnd, i) => {
      if (!isEnd || len < .7) return;
      const sg = i === 0 ? 1 : -1;
      const ex = i === 0 ? ax : bx, ey = i === 0 ? ay : by;
      const px = ex + ux * .34 * sg, py = ey + uy * .34 * sg;
      items.push({ size: [.32, .12, .32], c: C_SUP, matrix: fr(px, py, az - d.h / 2 - .04) });
      items.push({ size: [.58, .035, .58], c: C_FL, matrix: fr(px, py, az - d.h / 2 - .08) });
      items.push({ size: [.42, .042, .42], c: C_GRILL, matrix: fr(px, py, az - d.h / 2 - .088) });
      items.push({ size: [.24, .048, .24], c: C_DARK, matrix: fr(px, py, az - d.h / 2 - .094) });
      items.push({ size: [.09, .07, .54], c: C_GRILL, matrix: fr(px, py, az - d.h / 2 - .06) });
      items.push({ size: [.54, .07, .09], c: C_GRILL, matrix: fr(px, py, az - d.h / 2 - .06) });
    });
    return items;
  };

  /* ================= 窗 ================= */
  D.windowMesh = function (d, mats) {
    const [ux, uy] = d.dir;
    const t = Math.max(.08, d.t || .25);
    const M = S();
    const boxes = [];
    const z0 = d.pos[2] + (d.sill || 0);
    const zc = z0 + d.h / 2;
    const P = (x, y, z) => M.frame(x, y, z, ux, uy);
    const bar = .055;
    boxes.push({ size: [d.w, bar, t * .92], matrix: P(d.pos[0], d.pos[1], z0 + bar / 2) });
    boxes.push({ size: [d.w, bar, t * .92], matrix: P(d.pos[0], d.pos[1], z0 + d.h - bar / 2) });
    if (d.h >= 1.2) {
      boxes.push({ size: [d.w - bar * 1.5, bar * .78, t * .84], matrix: P(d.pos[0], d.pos[1], z0 + d.h - .42) });
    }
    boxes.push({ size: [bar, d.h, t * .92], matrix: P(d.pos[0] - ux * (d.w / 2 - bar / 2), d.pos[1] - uy * (d.w / 2 - bar / 2), zc) });
    boxes.push({ size: [bar, d.h, t * .92], matrix: P(d.pos[0] + ux * (d.w / 2 - bar / 2), d.pos[1] + uy * (d.w / 2 - bar / 2), zc) });
    const n = d.w > 2.4 ? 3 : d.w > 1.4 ? 3 : 2;
    for (let i = 1; i < n; i++) {
      const off = -d.w / 2 + d.w * i / n;
      boxes.push({ size: [bar * .82, d.h, t * .84], matrix: P(d.pos[0] + ux * off, d.pos[1] + uy * off, zc) });
      boxes.push({ size: [.028, .14, t * .98], matrix: P(d.pos[0] + ux * (off + (i === 1 ? -.04 : .04)), d.pos[1] + uy * (off + (i === 1 ? -.04 : .04)), z0 + d.h * .42) });
    }
    // LOD400 内开窗扇独立副框（中格开启扇）
    const sashW = d.w / n - bar * 1.1;
    const sashH = (d.h >= 1.2 ? d.h - .42 : d.h) - bar * 1.4;
    if (sashW > 0.35 && sashH > 0.45) {
      const szc = z0 + bar + sashH / 2;
      const sxOff = -d.w / 2 + d.w / (n * 2);
      boxes.push({ size: [sashW, .036, t * .62], matrix: P(d.pos[0] + ux * sxOff, d.pos[1] + uy * sxOff, z0 + bar + .022) });
      boxes.push({ size: [sashW, .036, t * .62], matrix: P(d.pos[0] + ux * sxOff, d.pos[1] + uy * sxOff, z0 + bar + sashH - .022) });
      boxes.push({ size: [.036, sashH, t * .62], matrix: P(d.pos[0] + ux * (sxOff - sashW / 2 + .018), d.pos[1] + uy * (sxOff - sashW / 2 + .018), szc) });
      boxes.push({ size: [.036, sashH, t * .62], matrix: P(d.pos[0] + ux * (sxOff + sashW / 2 - .018), d.pos[1] + uy * (sxOff + sashW / 2 - .018), szc) });
    }
    // 室内人造石窗台板 + 室外铝合金披水滴水檐 + 窗顶压条
    boxes.push({ size: [d.w + .14, .044, t + .16], matrix: P(d.pos[0], d.pos[1], z0 - .020) });
    boxes.push({ size: [d.w + .08, .030, t + .08], matrix: P(d.pos[0], d.pos[1], z0 + d.h + .015) });

    const g = new THREE.Group();
    const fg = S().boxGeo(boxes);
    const frame = new THREE.Mesh(fg, mats.winFrame);
    frame.userData = { kind: 'window', data: d, floor: d.floor };
    g.add(frame);

    const gg = S().boxGeo([
      { size: [d.w - .1, d.h - .1, .028], matrix: P(d.pos[0], d.pos[1], zc) }
    ]);
    const glass = new THREE.Mesh(gg, mats.glass);
    glass.userData = { kind: 'window', data: d, floor: d.floor };
    g.add(glass);
    g.userData = { kind: 'window', data: d, floor: d.floor };
    d._mesh = g; d._glass = glass;
    return g;
  };

  /* ================= 屋面 ================= */
  D.roof = function (M) {
    const topLv = Math.max.apply(null, (M.floors || [{ level: 1 }]).map(f => f.level));
    const topRooms = (M.rooms || []).filter(r => r.floor === topLv);
    const topExtWalls = (M.walls || []).filter(w => w.floor === topLv && w.kind === 'ext');
    const Z = M.meta.roof;
    const mats = {
      roof: std({ color: 0x9aa2aa, map: texRoof(), roughness: .95 }),
      concrete: std({ color: 0xd3dae2, map: texConc(), roughness: .88 }),
      metal: std({ color: 0x8f9aa6, roughness: .42, metalness: .7 }),
      dark: std({ color: 0x1e3a5f, roughness: .32, metalness: .6 })
    };
    const parts = { roof: [], concrete: [], metal: [], dark: [] };
    const B = (b, sx, sy, sz, x, y, z) => parts[b].push(boxM(sx, sy, sz, x, z, -y));
    const C = (b, r, h, x, y, z) => parts[b].push(cylM(r, h, x, z, -y, 18));

    // Exact contour roof slabs strictly over each top-floor room (zero overhang on L/U/T shapes!)
    topRooms.forEach(r => {
      const rw = r.x1 - r.x0, rd = r.y1 - r.y0, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
      B('concrete', rw + .12, .30, rd + .12, cx, cy, Z - .15);
      B('roof', rw + .04, .06, rd + .04, cx, cy, Z + .02);
    });

    // Exact contour parapet walls following EVERY exterior wall on the top floor
    const ph = 1.05;
    topExtWalls.forEach(w => {
      const [ax, ay] = w.p1, [bx, by] = w.p2;
      const dx = Math.abs(bx - ax), dy = Math.abs(by - ay);
      const cx = (ax + bx) / 2, cy = (ay + by) / 2;
      const sx = dx >= dy ? dx + .24 : .24;
      const sy = dy > dx ? dy + .24 : .24;
      B('concrete', sx, ph, sy, cx, cy, Z + ph / 2);
      B('roof', sx + .08, .07, sy + .08, cx, cy, Z + ph + .03);
      B('metal', sx + .04, .03, sy + .04, cx, cy, Z + ph + .14);
    });

    // Roof cooling towers & solar arrays strictly inside actual top-floor rooms
    const bigs = topRooms.filter(r => r.zone !== 'corr' && r.zone !== 'core' && (r.x1 - r.x0) >= 6 && (r.y1 - r.y0) >= 6)
      .sort((a, b) => b.area - a.area);
    if (bigs[0]) {
      const r0 = bigs[0], cx = (r0.x0 + r0.x1) / 2, cy = (r0.y0 + r0.y1) / 2;
      [-1.8, 1.8].forEach(dx => {
        B('concrete', 2.4, .26, 2.4, cx + dx, cy, Z + .13);
        B('metal', 2.0, 1.4, 2.0, cx + dx, cy, Z + .96);
        C('metal', .82, .16, cx + dx, cy, Z + 1.72);
      });
    }
    if (bigs[1]) {
      const r1 = bigs[1];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 2; j++) {
          const px = r1.x0 + 1.8 + i * 2.4, py = r1.y0 + 1.8 + j * 2.6;
          if (px < r1.x1 - 1.2 && py < r1.y1 - 1.2) {
            B('dark', 1.85, .06, 1.15, px, py, Z + .48);
          }
        }
      }
    }

    const g = new THREE.Group();
    g.name = 'roof';
    Object.keys(parts).forEach(k => {
      if (!parts[k].length) return;
      const geo = mergeParts(parts[k]);
      if (!geo) return;
      const m = new THREE.Mesh(geo, mats[k]);
      m.userData = { kind: 'roof', floor: topLv };
      g.add(m);
    });
    return g;
  };

  function pitchFactor(cam) {
    const v = new THREE.Vector3();
    cam.getWorldDirection(v);
    const p = Math.asin(Math.min(1, Math.abs(v.y)));
    const LO = .26, HI = .60;
    if (p <= LO) return 1;
    if (p >= HI) return .04;
    return 1 - .96 * (p - LO) / (HI - LO);
  }

  D.apply = function () {
    const s = S();
    (s.floors || []).forEach(fg => {
      const u = (fg.g.userData && fg.g.userData.deco) || {};
      const live = s.focus === 0 || fg.level === s.focus;
      const iso = s.isoRoom;
      const ok = r => (!iso || r === iso);
      (u.ceil || []).forEach(g => { g.visible = live && D.on.ceil && ok(g.userData.room); });
      (u.furn || []).forEach(g => { g.visible = live && D.on.furn && ok(g.userData.room); });
      (u.floor || []).forEach(g => { g.visible = live && ok(g.userData.room); });
    });
  };

  D.setCeiling = function (on) { D.on.ceil = on; D.apply(); };
  D.setFurniture = function (on) { D.on.furn = on; D.apply(); };

  /* ================= 流向 ================= */
  let flowGroup = null, flowLevel = -1, flowData = null, flowDirty = true;

  D.touch = function () { flowDirty = true; };

  function ptSegDist3(p, a, b) {
    const vx = b[0] - a[0], vy = b[1] - a[1], vz = (b[2] || 0) - (a[2] || 0);
    const l2 = vx * vx + vy * vy + vz * vz;
    if (l2 < 1e-8) return Math.hypot(p[0] - a[0], p[1] - a[1], (p[2] || 0) - (a[2] || 0));
    let t = ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy + ((p[2] || 0) - (a[2] || 0)) * vz) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - (a[0] + t * vx), p[1] - (a[1] + t * vy), (p[2] || 0) - ((a[2] || 0) + t * vz));
  }

  function flowInfo(M, floor) {
    const R = window.BIM.routes;
    if (!R) return [];
    const idx = R.index(M);
    const ds = M.ducts.filter(d => d.floor === floor);
    if (!ds.length) return [];

    const vclosed = id => (idx.ductValve[id] || []).some(vid => {
      const v = (M.valves || []).find(x => x.id === vid);
      return v && !v.open;
    });

    // 按专业分别寻根并 BFS（暖通/给排水/医用气体/弱电桥架各立根管），确保全部专业都有正确上游→末端流向与开关状态
    const dist = {}, parent = {}, flowOn = {};
    const bySys = {};
    ds.forEach(d => {
      const s = d.system || 'hvac';
      (bySys[s] = bySys[s] || []).push(d);
    });
    Object.keys(bySys).forEach(sys => {
      const list = bySys[sys];
      const rootValves = (M.valves || []).filter(v => v.floor === floor && (v.system || 'hvac') === sys && (!v.parent || v.kind === 'main'));
      let root = null;
      for (let i = 0; i < rootValves.length; i++) {
        const did = idx.valveDuct[rootValves[i].id];
        if (did && list.some(d => d.id === did)) { root = list.find(d => d.id === did); break; }
      }
      if (!root) {
        let best = -1;
        list.forEach(d => { const deg = (idx.adj[d.id] || []).length; if (deg > best) { best = deg; root = d; } });
      }
      const runBfs = (seed) => {
        if (!seed || dist[seed.id] != null) return;
        dist[seed.id] = 0; flowOn[seed.id] = true;
        const q = [seed.id];
        while (q.length) {
          const u = q.shift();
          (idx.adj[u] || []).forEach(w => {
            if (dist[w] != null) return;
            dist[w] = dist[u] + 1;
            parent[w] = u;
            flowOn[w] = flowOn[u] !== false && !vclosed(u);
            q.push(w);
          });
        }
      };
      runBfs(root);
      list.forEach(d => { if (dist[d.id] == null) runBfs(d); });
    });

    const dsMap = {};
    ds.forEach(d => { dsMap[d.id] = d; });
    return ds.map(d => {
      const pd = parent[d.id] ? dsMap[parent[d.id]] : null;
      let from, to;
      if (pd) {
        // 用端点到父管段的精确 3D 距离判定接口端，保证流光严格从父管接点流向末端
        const da = ptSegDist3(d.a, pd.a, pd.b);
        const db = ptSegDist3(d.b, pd.a, pd.b);
        if (da <= db) { from = d.a; to = d.b; } else { from = d.b; to = d.a; }
      } else { from = d.a; to = d.b; }
      const dx = to[0] - from[0], dy = to[1] - from[1], dz = (to[2] || 0) - (from[2] || 0);
      const len = Math.hypot(dx, dy, dz) || 1e-6;
      return {
        id: d.id, d: d, from: from, to: to,
        dir: [dx / len, dy / len, dz / len], len: len,
        on: flowOn[d.id] !== false && !vclosed(d.id),
        z: Math.max(d.a[2], d.b[2]) + (d.h || 0.18) / 2 + .05
      };
    });
  }

  function dropFlow() {
    if (flowGroup) {
      if (flowGroup.parent) flowGroup.parent.remove(flowGroup);
      flowGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      flowGroup = null;
    }
    flowLevel = -1; flowData = null;
  }

  const FLC = { live: 0x0fb5e0, dead: 0xff4d4f };

  // 统一高级贴面流光纹理（与强电管线共享同一套丝滑彗星流光视觉语言：暗透明底 + 渐变等离子尾迹 + 白热光头）
  const _mepFlowTexCache = {};
  function getMepFlowTexture(hexStr) {
    if (_mepFlowTexCache[hexStr]) return _mepFlowTexCache[hexStr];
    const W = 512, H = 32, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, W, H);
    // 沿管身纵向渐变（丝滑彗星光带）
    const lg = g.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0.00, 'rgba(0,0,0,0)');
    lg.addColorStop(0.16, 'rgba(0,0,0,0)');
    lg.addColorStop(0.42, hexStr + '44');
    lg.addColorStop(0.66, hexStr + 'cc');
    lg.addColorStop(0.78, '#ffffff');
    lg.addColorStop(0.85, hexStr + 'bb');
    lg.addColorStop(0.94, 'rgba(0,0,0,0)');
    lg.addColorStop(1.00, 'rgba(0,0,0,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, W, H);
    // 中心高光能量丝带（增加高级立体光感，彻底告别生硬块状/圆柱）
    const cg = g.createLinearGradient(0, 0, W, 0);
    cg.addColorStop(0.00, 'rgba(255,255,255,0)');
    cg.addColorStop(0.50, 'rgba(255,255,255,0.18)');
    cg.addColorStop(0.76, 'rgba(255,255,255,0.95)');
    cg.addColorStop(0.84, 'rgba(255,255,255,0.35)');
    cg.addColorStop(0.95, 'rgba(255,255,255,0)');
    g.fillStyle = cg;
    g.fillRect(0, H * 0.28, W, H * 0.44);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 4;
    _mepFlowTexCache[hexStr] = t;
    return t;
  }

  const SYS_FLOW_HEX = {
    hvac: '#00f0ff',
    water: '#38bdf8',
    medgas: '#00ffaa',
    weak: '#c084fc',
    dead: '#ff4d4f'
  };
  let _flowMats = [];

  function buildFlow(s) {
    const lv = s.focus;
    if (!lv) { dropFlow(); return; }
    const M = s.M || window.BIM_MODEL;
    const wantSys = D.flowSystem || null;
    const wantIds = (D.flowIds && D.flowIds.size) ? D.flowIds : null;
    // 严格只给「受影响的那一部分」管段加流光特效（暖通/给排水/医用气体/弱电桥架逻辑完全统一）
    const list = flowInfo(M, lv).filter(f => {
      if (f.len <= 0.05) return false;
      const du = f.d || (M.ducts || []).find(x => x.id === f.id);
      if (wantIds) return wantIds.has(f.id);
      if (wantSys && du && (du.system || 'hvac') !== wantSys) return false;
      // 若未指定受影响集合，仅对被关闭阀门影响的下游段加流光，绝不污染整层无关管线
      return !f.on;
    });
    if (!list.length) { dropFlow(); return; }
    dropFlow();
    _flowMats = [];

    const g = new THREE.Group();
    g.name = 'flow';
    g.renderOrder = 24;
    const PERIOD = 0.85; // 与强电统一周期感

    list.forEach(f => {
      const du = f.d || {};
      const sys = du.system || wantSys || 'hvac';
      const isRound = (sys === 'water' || sys === 'medgas');
      const hex = f.on ? (SYS_FLOW_HEX[sys] || '#00f0ff') : SYS_FLOW_HEX.dead;
      const baseTex = getMepFlowTexture(hex);
      const tex = baseTex.clone();
      tex.needsUpdate = true;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(Math.max(1, f.len / PERIOD), 1);

      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: 0xffffff,
        transparent: true,
        opacity: f.on ? 0.92 : 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      mat.userData = { speed: f.on ? 1.25 : 0.72, len: f.len, period: PERIOD, on: f.on };
      _flowMats.push(mat);

      let geo;
      const bw = Math.max(0.05, du.w || 0.24);
      const bh = Math.max(0.05, du.h || 0.18);
      if (isRound) {
        const r = Math.max(bw, bh) * 0.5 + 0.014;
        // 圆柱管套：将 V 映射到沿管长度方向后旋转 U/V，使贴图沿管轴平滑流动
        geo = new THREE.CylinderGeometry(r, r, f.len, 14, 1, true);
        geo.rotateZ(-Math.PI / 2);
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          const u0 = uv.getX(i), v0 = uv.getY(i);
          uv.setXY(i, v0, u0);
        }
      } else {
        // 矩形风管/弱电桥架：贴合管身外表面的透明能量光套（比管身仅微膨 16mm，精致高级不突兀）
        geo = new THREE.BoxGeometry(f.len, bh + 0.018, bw + 0.018);
        const uv = geo.attributes.uv;
        const pos = geo.attributes.position;
        for (let i = 0; i < uv.count; i++) {
          const px = pos.getX(i);
          const uAlong = (px + f.len * 0.5) / f.len;
          const vAcross = (pos.getY(i) / (bh + 0.018)) + 0.5;
          uv.setXY(i, uAlong, vAcross);
        }
      }

      const mesh = new THREE.Mesh(geo, mat);
      const tx = f.to ? f.to[0] : (f.from[0] + f.dir[0] * f.len);
      const ty = f.to ? f.to[1] : (f.from[1] + f.dir[1] * f.len);
      const tz = f.to ? (f.to[2] || 0) : (du.b ? du.b[2] : f.z);
      const fz = f.from[2] != null ? f.from[2] : (du.a ? du.a[2] : f.z);
      mesh.position.set((f.from[0] + tx) * 0.5, (fz + tz) * 0.5, -(f.from[1] + ty) * 0.5);
      // 3D 方向对齐（支持水平管、斜管及竖向立管/下引管）
      const dir3 = new THREE.Vector3(tx - f.from[0], tz - fz, -(ty - f.from[1])).normalize();
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir3);
      mesh.renderOrder = 24;
      mesh.userData = { flowDuctId: f.id, flowSys: sys, flowOn: f.on };
      g.add(mesh);
    });

    flowGroup = g; flowLevel = lv;
    flowData = { list: list, mats: _flowMats };
    const fg = (s.floors || []).find(f => f.level === lv);
    (fg ? fg.g : s.root()).add(g);
  }

  let _mepFlowPrev = 0;
  function tickFlow(t) {
    if (!flowGroup || !flowData || !flowData.mats || !flowData.mats.length) { _mepFlowPrev = 0; return; }
    const prev = _mepFlowPrev || t;
    const dt = Math.min(0.12, Math.max(0, (t - prev) / 1000));
    _mepFlowPrev = t;
    const pulse = 0.84 + 0.16 * Math.sin(t * 0.005);
    for (let i = 0; i < flowData.mats.length; i++) {
      const m = flowData.mats[i];
      if (!m || !m.map) continue;
      const u = m.userData || {};
      m.map.offset.x -= dt * (u.speed || 1.15) / (u.period || 0.85);
      m.opacity = (u.on ? 0.90 : 0.84) * pulse;
    }
  }

  D.setFlow = function (on, sys, hitIds) {
    if (sys !== undefined) { D.flowSystem = sys || null; flowDirty = true; }
    if (hitIds !== undefined) {
      D.flowIds = (hitIds && hitIds.length) ? new Set(hitIds) : null;
      flowDirty = true;
    }
    D.on.flow = on;
    if (!on) { D.flowIds = null; dropFlow(); if (D.onChange) D.onChange(); return; }
    if (D.on.ceil) {
      D.on.ceil = false;
      if (D.notify) D.notify('吊顶先收起来，风管在它上头', 'ceil');
    }
    buildFlow(S());
    flowDirty = false;
    D.apply();
    if (D.onChange) D.onChange();
  };

  /* ================= 每帧 ================= */
  let lastT = 0;
  D.update = function (t, cam) {
    const dt = lastT ? Math.min(.1, (t - lastT) / 1000) : 0;
    lastT = t;
    const s = S();
    if (!s) return;

    const f = pitchFactor(cam);
    // 俯视视角看楼层/房间时，弱化并隐去楼板顶部的吊顶板、灯盘与烟感喷淋示意模型，彻底不干扰视线
    (s.floors || []).forEach(fg => {
      if (!fg.mats) return;
      const lv = s.focus === 0 ? 1 : (fg.level === s.focus ? 1 : .07);
      const op = Math.max(.04, f * lv);
      const m = fg.mats.ceil;
      if (m && Math.abs(m.opacity - op) > .005) {
        m.opacity = op;
        const tr = op < .97;
        if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
        m.depthWrite = !tr;
      }
      // 顶部灯盘与传感器在俯视时(f < 0.35)直接弱化至极低透明或隐藏
      const fOp = f < 0.58 ? 0.0 : Math.min(1, (f - 0.58) / 0.38) * lv;
      [fg.mats.ceilLamp, fg.mats.ceilMetal].forEach(cm => {
        if (!cm) return;
        cm.opacity = fOp;
        cm.visible = fOp > 0.05;
        cm.transparent = fOp < 0.97;
        cm.depthWrite = fOp > 0.9;
      });
    });

    if (D.on.flow) {
      if (flowLevel !== s.focus || flowDirty) { buildFlow(s); flowDirty = false; }
      tickFlow(t);
    }
  };

  D.flowState = function () {
    const s = S();
    if (D.on.flow && s && (flowDirty || flowLevel !== s.focus)) {
      buildFlow(s);
      flowDirty = false;
    }
    if (!flowData) return null;
    return {
      level: flowLevel,
      count: flowData.list.length,
      blocked: flowData.list.filter(f => !f.on).map(f => f.id)
    };
  };
  D.flowInfo = flowInfo;

  D.util = { std: std, boxM: boxM, cylM: cylM, mergeParts: mergeParts, P: P, texGalv: texGalv, texPaint: texPaint };
})();

  window.BIM.detail.equipMesh = function (eq) { return (window.BIM && window.BIM.equip3d) ? window.BIM.equip3d.build(eq) : null; };
