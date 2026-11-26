/* AIbim MCP 领域模块：建筑与运维资产统计域 MCP（模型无关，供大模型与本地运维问答调用）
   覆盖：房间/科室数量与面积、室内家具与固定医疗设施（椅子/工位/病床/手术床/柜子/消火栓等）、
   已放与可用医疗设备清单、四专业机电管线/阀门/强电回路统计、全楼资产总览。 */
(function () {
  const B = (window.BIM = window.BIM || {});
  const Reg = B.mcpRegistry;

  function model() { return window.BIM_MODEL || {}; }
  function furnMap() { return (B.detail && B.detail.furnRects) || {}; }
  function placedList() { return (B.state && B.state.placed) || []; }

  const ROOM_SYNONYMS = [
    { key: '办公室', pat: /办公|医办|护办|主任|值班|行政|院办|示教/ },
    { key: '病房', pat: /病房|住院|床位|产房|观察室|留观/ },
    { key: '手术室', pat: /手术|洁净手术|DSA|杂交/ },
    { key: 'ICU/监护', pat: /icu|重症|监护|nicu|ccu/i },
    { key: '诊室', pat: /诊室|门诊|急诊|抢救|分诊|治疗|处置|换药/ },
    { key: '影像/检验', pat: /mri|ct|dr|核磁|影像|放射|超声|检验|病理|药房|药库|消毒|供应/i },
    { key: '机房/配电', pat: /强电|弱电|配电|机房|空调|水气|管井|设备间/ },
    { key: '楼梯/电梯', pat: /楼梯|电梯|核心筒/ },
    { key: '卫生间', pat: /卫生间|洗手间|厕所|污洗/ },
    { key: '走廊/大厅', pat: /走廊|大厅|候诊|门厅|走道/ }
  ];

  function matchRoomKeyword(room, kw) {
    if (!kw) return true;
    const k = String(kw).trim();
    const hay = ((room.num || '') + ' ' + (room.use || '') + ' ' + (room.dept || '') + ' ' + (room.zone || '')).toLowerCase();
    if (hay.indexOf(k.toLowerCase()) >= 0) return true;
    for (let i = 0; i < ROOM_SYNONYMS.length; i++) {
      const s = ROOM_SYNONYMS[i];
      if (s.pat.test(k) && s.pat.test(hay)) return true;
    }
    return false;
  }

  function matchFurnKeyword(label, kw) {
    if (!kw) return true;
    const k = String(kw).trim().toLowerCase();
    const l = String(label || '').toLowerCase();
    if (l.indexOf(k) >= 0) return true;
    if (/椅|座/.test(k) && /椅/.test(l)) return true;
    if (/床|病床/.test(k) && /床/.test(l)) return true;
    if (/桌|工位|台/.test(k) && /桌|工位|台/.test(l)) return true;
    if (/柜|架/.test(k) && /柜|架/.test(l)) return true;
    if (/沙发/.test(k) && /沙发/.test(l)) return true;
    if (/绿植|盆栽/.test(k) && /绿植/.test(l)) return true;
    if (/消火栓|消防/.test(k) && /消火栓/.test(l)) return true;
    return false;
  }

  const A = {};

  A.roomStats = function (opts) {
    const o = opts || {};
    const M = model();
    let rs = (M.rooms || []).slice();
    if (o.floor) rs = rs.filter(r => r.floor === Number(o.floor));
    if (o.keyword) rs = rs.filter(r => matchRoomKeyword(r, o.keyword));
    const byFloor = {}, byUse = {};
    let totalArea = 0;
    rs.forEach(r => {
      byFloor[r.floor + 'F'] = (byFloor[r.floor + 'F'] || 0) + 1;
      const u = r.use || '未分类';
      byUse[u] = (byUse[u] || 0) + 1;
      totalArea += Number(r.area || 0);
    });
    const topUses = Object.keys(byUse).map(k => ({ use: k, count: byUse[k] }))
      .sort((a, b) => b.count - a.count);
    return {
      ok: true,
      floor: o.floor || 0,
      keyword: o.keyword || '',
      count: rs.length,
      totalArea: Math.round(totalArea * 10) / 10,
      byFloor: byFloor,
      byUse: topUses,
      rooms: rs,
      roomNums: rs.map(r => r.num + ' ' + (r.use || ''))
    };
  };

  A.furnitureStats = function (opts) {
    const o = opts || {};
    const M = model();
    const fmap = furnMap();
    let rs = (M.rooms || []).slice();
    if (o.floor) rs = rs.filter(r => r.floor === Number(o.floor));
    if (o.room) {
      const rk = String(o.room).replace(/室/g, '').trim();
      rs = rs.filter(r => String(r.num) === rk || String(r.id) === rk || (r.use || '').indexOf(rk) >= 0);
    }
    const byType = {};
    const matchedRooms = [];
    let total = 0;
    rs.forEach(r => {
      const items = fmap[r.id] || [];
      let rCnt = 0;
      items.forEach(it => {
        if (!matchFurnKeyword(it.label, o.item)) return;
        const lb = it.label || '室内设施';
        byType[lb] = (byType[lb] || 0) + 1;
        total++;
        rCnt++;
      });
      if (rCnt > 0) matchedRooms.push({ room: r, count: rCnt });
    });
    const breakdown = Object.keys(byType).map(k => ({ type: k, count: byType[k] }))
      .sort((a, b) => b.count - a.count);
    matchedRooms.sort((a, b) => b.count - a.count);
    return {
      ok: true,
      floor: o.floor || 0,
      item: o.item || '',
      total: total,
      breakdown: breakdown,
      rooms: matchedRooms.map(x => x.room),
      roomDetails: matchedRooms.map(x => ({ num: x.room.num, use: x.room.use, floor: x.room.floor, count: x.count }))
    };
  };

  A.equipmentStats = function (opts) {
    const o = opts || {};
    const M = model();
    const lib = (M.equipmentLibrary || []).slice();
    let placed = placedList().slice();
    if (o.floor) placed = placed.filter(e => e.floor === Number(o.floor));
    if (o.room) {
      const rk = String(o.room).replace(/室/g, '').trim();
      placed = placed.filter(e => String(e.room || '').indexOf(rk) >= 0);
    }
    if (o.category) {
      const ck = String(o.category).toLowerCase();
      placed = placed.filter(e => ((e.cat || '') + ' ' + (e.name || '')).toLowerCase().indexOf(ck) >= 0);
    }
    // 同时统计模型室内已建模的固定大型医疗/机电设备（如 MRI/CT/DR/手术床/麻醉机/配电柜/弱电机柜）
    const fmap = furnMap();
    const fixedPat = /MRI|CT|DR|手术床|麻醉|血透|检验台|配电柜|弱电机柜|消火栓|冰箱/i;
    const fixedByType = {};
    const fixedRooms = [];
    let fixedTotal = 0;
    (M.rooms || []).forEach(r => {
      if (o.floor && r.floor !== Number(o.floor)) return;
      const items = (fmap[r.id] || []).filter(it => fixedPat.test(it.label || ''));
      let hit = 0;
      items.forEach(it => {
        if (o.category && (it.label || '').toLowerCase().indexOf(String(o.category).toLowerCase()) < 0) return;
        fixedByType[it.label] = (fixedByType[it.label] || 0) + 1;
        fixedTotal++;
        hit++;
      });
      if (hit > 0) fixedRooms.push(r);
    });
    const libByCat = {};
    lib.forEach(e => {
      const c = e.cat || '医用设备';
      if (!libByCat[c]) libByCat[c] = [];
      libByCat[c].push(e.name + '（' + (e.weight / 1000).toFixed(2) + 't）');
    });
    const placedRooms = [];
    placed.forEach(e => {
      const r = (M.rooms || []).find(x => x.id === e.room);
      if (r && placedRooms.indexOf(r) < 0) placedRooms.push(r);
    });
    return {
      ok: true,
      libraryCount: lib.length,
      libraryByCategory: libByCat,
      libraryNames: lib.map(e => e.name),
      placedCount: placed.length,
      placedList: placed.map(e => ({ id: e.id, name: e.name, floor: e.floor, room: e.room, weight_t: +(e.weight / 1000).toFixed(2) })),
      fixedEquipmentCount: fixedTotal,
      fixedByType: Object.keys(fixedByType).map(k => ({ type: k, count: fixedByType[k] })).sort((a, b) => b.count - a.count),
      rooms: placedRooms.length ? placedRooms : fixedRooms
    };
  };

  A.mepStats = function (opts) {
    const o = opts || {};
    const M = model();
    const fl = o.floor ? Number(o.floor) : 0;
    let ducts = (M.ducts || []).slice();
    let valves = (M.valves || []).slice();
    if (fl) {
      ducts = ducts.filter(d => d.floor === fl);
      valves = valves.filter(v => v.floor === fl);
    }
    if (o.system) {
      ducts = ducts.filter(d => (d.system || 'hvac') === o.system);
      valves = valves.filter(v => (v.system || 'hvac') === o.system);
    }
    const sysNames = { hvac: '暖通空调', water: '医用给排水', medgas: '医用气体', weak: '弱电智能化' };
    const bySys = {};
    Object.keys(sysNames).forEach(k => { bySys[k] = { name: sysNames[k], ducts: 0, valves: 0, openValves: 0 }; });
    ducts.forEach(d => { const k = d.system || 'hvac'; if (bySys[k]) bySys[k].ducts++; });
    valves.forEach(v => { const k = v.system || 'hvac'; if (bySys[k]) { bySys[k].valves++; if (v.open) bySys[k].openValves++; } });
    let circuits = 0, panels = 0;
    if (B.elec && B.elec.list) {
      const fls = fl ? [fl] : (M.floors || []).map(x => x.level);
      fls.forEach(L => {
        if (B.elec.panelOf && B.elec.panelOf(L)) panels++;
        circuits += (B.elec.list(L) || []).length;
      });
    }
    return {
      ok: true,
      floor: fl,
      ductCount: ducts.length,
      valveCount: valves.length,
      openValves: valves.filter(v => v.open).length,
      closedValves: valves.filter(v => !v.open).length,
      panelCount: panels,
      circuitCount: circuits,
      bySystem: bySys
    };
  };

  A.buildingSummary = function (opts) {
    const o = opts || {};
    const M = model();
    const fl = o.floor ? Number(o.floor) : 0;
    const rs = A.roomStats({ floor: fl });
    const fs = A.furnitureStats({ floor: fl });
    const es = A.equipmentStats({ floor: fl });
    const ms = A.mepStats({ floor: fl });
    const filt = arr => fl ? (arr || []).filter(x => x.floor === fl) : (arr || []);
    return {
      ok: true,
      buildingName: (M.meta && M.meta.name) || 'AI-BIM 医院建筑',
      floors: fl ? 1 : (M.floors || []).length,
      rooms: rs.count,
      totalArea: rs.totalArea,
      doors: filt(M.doors).length,
      windows: filt(M.windows).length,
      columns: filt(M.columns).length,
      beams: filt(M.beams).length,
      furnitureTotal: fs.total,
      topFurniture: fs.breakdown.slice(0, 6),
      equipmentLibraryCount: es.libraryCount,
      placedEquipmentCount: es.placedCount,
      fixedEquipmentCount: es.fixedEquipmentCount,
      ducts: ms.ductCount,
      valves: ms.valveCount,
      panels: ms.panelCount,
      circuits: ms.circuitCount
    };
  };

  B.assets = A;

  if (!Reg) return;
  Reg.register("assets", {
    title: "建筑与运维资产统计域 MCP",
    description: "统计房间/科室数量与面积、椅子/病床/工位等室内家具设施、医疗设备清单与机电管网阀门回路资产",
    requires: ["IfcSpace", "IfcBuildingStorey"],
    tools: [
      {
        "type": "function",
        "function": {
          "name": "query_room_stats",
          "description": "【资产统计】统计全楼或指定楼层的房间总数、总面积，或按科室/用途关键词（如办公室、病房、手术室、ICU、诊室、机房、楼梯间、卫生间）筛选房间数量并在 3D 地板发光高亮对应房间。",
          "parameters": {
            "type": "object",
            "properties": {
              "floor": { "type": "integer", "description": "楼层号（1~5）；若上轮对话已提楼层须沿用该楼层" },
              "scope": { "type": "string", "enum": ["all", "floor"], "description": "仅当用户明确说整栋楼/全楼时传 all，否则省略" },
              "keyword": { "type": "string", "description": "房间用途或科室关键词（如 办公室、病房、手术室、诊室、机房），省略则统计全部房间" }
            }
          }
        }
      },
      {
        "type": "function",
        "function": {
          "name": "query_furniture_stats",
          "description": "【资产统计】统计全楼、指定楼层或房间的室内家具与固定设施数量（如椅子、工位、病床、手术床、沙发、柜子、会议桌、绿植、消火栓、冰箱等），并在 3D 地板发光高亮对应房间。",
          "parameters": {
            "type": "object",
            "properties": {
              "floor": { "type": "integer", "description": "楼层号（1~5）；若上轮对话已提楼层须沿用该楼层" },
              "scope": { "type": "string", "enum": ["all", "floor"], "description": "仅当用户明确说整栋楼/全楼时传 all，否则省略" },
              "room": { "type": "string", "description": "房号，省略则不限房间" },
              "item": { "type": "string", "description": "设施/家具关键词（如 椅子、病床、工位、手术床、消火栓），省略则统计全部室内设施" }
            }
          }
        }
      },
      {
        "type": "function",
        "function": {
          "name": "query_equipment_stats",
          "description": "【资产统计】统计医疗与机电设备资产：包含医院设备库有哪些类型与型号、当前场景已放置设备数量及位置、以及各专业房间已建固定大型医疗/配电设备统计。",
          "parameters": {
            "type": "object",
            "properties": {
              "floor": { "type": "integer", "description": "楼层号（1~5）；若上轮对话已提楼层须沿用该楼层" },
              "scope": { "type": "string", "enum": ["all", "floor"], "description": "仅当用户明确说整栋楼/全楼时传 all，否则省略" },
              "room": { "type": "string", "description": "房号，省略则不限房间" },
              "category": { "type": "string", "description": "设备类别或名称关键词（如 影像、手术、医气、配电），省略则全部" }
            }
          }
        }
      },
      {
        "type": "function",
        "function": {
          "name": "query_mep_stats",
          "description": "【资产统计】统计暖通/给排水/医用气体/弱电管线段数、阀门总数与启闭状态、以及强电配电箱和回路数量。",
          "parameters": {
            "type": "object",
            "properties": {
              "floor": { "type": "integer", "description": "楼层号（1~5）；若上轮对话已提楼层须沿用该楼层" },
              "scope": { "type": "string", "enum": ["all", "floor"], "description": "仅当用户明确说整栋楼/全楼时传 all，否则省略" },
              "system": { "type": "string", "enum": ["hvac", "water", "medgas", "weak"], "description": "机电专业，省略则全部四专业" }
            }
          }
        }
      },
      {
        "type": "function",
        "function": {
          "name": "query_building_summary",
          "description": "【资产统计】汇总整栋建筑或单层的全面运维资产台账（楼层数、房间数、总面积、门窗柱梁构件数、家具设施总数、医疗设备种数与台数、管网阀门及强电回路数）。",
          "parameters": {
            "type": "object",
            "properties": {
              "floor": { "type": "integer", "description": "楼层号（1~5）；若上轮对话已提楼层须沿用该楼层" },
              "scope": { "type": "string", "enum": ["all", "floor"], "description": "仅当用户明确说整栋楼/全楼时传 all，否则省略" }
            }
          }
        }
      }
    ]
  });
})();
