/* AIbim 多专业管线路由引擎（暖通 hvac / 给排水 water / 医用气体 medgas / 弱电 weak）
   按专业隔离建图，杜绝跨专业串管：
   - 同楼层、同专业管段之间端点/T接相接才算连通
   - 阀件只挂到同楼层、同专业最近的一段管线上
   - 房间挂到从它上方穿过的管段上
   于是"关掉某个水阀/气阀/风阀 → 沿对应管网往下走能走到哪些房间"完全按真实拓扑与几何计算。
*/
(function () {
  window.BIM = window.BIM || {};
  const R = (window.BIM.routes = {});

  const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const TOUCH = 0.55;      // 端点相接判定的容差 m
  const sysOf = o => (o && o.system) || 'hvac';

  function ptSegDist(p, a, b) {
    const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2];
    const L2 = vx * vx + vy * vy + vz * vz || 1e-9;
    let t = ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy + (p[2] - a[2]) * vz) / L2;
    t = Math.max(0, Math.min(1, t));
    return dist3(p, [a[0] + vx * t, a[1] + vy * t, a[2] + vz * t]);
  }

  function rectOfDuct(d, g) {
    const pad = (g == null ? 0.18 : g);
    return {
      x0: Math.min(d.a[0], d.b[0]) - d.w / 2 - pad, x1: Math.max(d.a[0], d.b[0]) + d.w / 2 + pad,
      y0: Math.min(d.a[1], d.b[1]) - d.w / 2 - pad, y1: Math.max(d.a[1], d.b[1]) + d.w / 2 + pad
    };
  }
  const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

  /* 建索引：按专业隔离的管段图 + 阀→管 + 房间→管 */
  R.prepare = function (M) {
    const idx = { adj: {}, valveDuct: {}, ductValve: {}, roomDucts: {}, ductRooms: {}, floors: {}, ductSys: {} };
    const ducts = M.ducts || [];

    ducts.forEach(d => { idx.adj[d.id] = []; idx.ductSys[d.id] = sysOf(d); });

    for (let i = 0; i < ducts.length; i++) {
      const d1 = ducts[i];
      if (d1.floor) (idx.floors[d1.floor] = idx.floors[d1.floor] || []).push(d1.id);
      const s1 = sysOf(d1);
      for (let j = i + 1; j < ducts.length; j++) {
        const d2 = ducts[j];
        if (d1.floor !== d2.floor || s1 !== sysOf(d2)) continue;
        const ends1 = [d1.a, d1.b], ends2 = [d2.a, d2.b];
        let touch = false;
        for (const p of ends1) for (const q of ends2) if (dist3(p, q) < TOUCH) touch = true;
        if (!touch) {
          const mid2 = [(d2.a[0] + d2.b[0]) / 2, (d2.a[1] + d2.b[1]) / 2, (d2.a[2] + d2.b[2]) / 2];
          if (ends1.some(p => ptSegDist(p, d2.a, d2.b) < TOUCH)) touch = true;
          else if (ends2.some(p => ptSegDist(p, d1.a, d1.b) < TOUCH)) touch = true;
          else if (ptSegDist(mid2, d1.a, d1.b) < TOUCH) touch = true;
        }
        if (touch) { idx.adj[d1.id].push(d2.id); idx.adj[d2.id].push(d1.id); }
      }
    }

    // 阀 → 同楼层、同专业最近管段（2.2 m 以内）
    (M.valves || []).forEach(v => {
      const vsys = sysOf(v);
      let best = null;
      ducts.filter(d => d.floor === v.floor && sysOf(d) === vsys).forEach(d => {
        const dd = ptSegDist(v.pos, d.a, d.b);
        if (dd < 2.2 && (!best || dd < best.d)) best = { id: d.id, d: dd };
      });
      if (best) {
        idx.valveDuct[v.id] = best.id;
        (idx.ductValve[best.id] = idx.ductValve[best.id] || []).push(v.id);
      }
    });

    // 房间 → 从它上方穿过的管段
    (M.rooms || []).forEach(r => {
      const rr = { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 };
      const list = [];
      ducts.filter(d => d.floor === r.floor && d.a[2] > r.elev + 0.4).forEach(d => {
        if (overlap(rr, rectOfDuct(d))) {
          list.push(d.id);
          (idx.ductRooms[d.id] = idx.ductRooms[d.id] || []).push(r.id);
        }
      });
      idx.roomDucts[r.id] = list;
    });

    M._routes = idx;
    return idx;
  };

  R.index = function (M) { return M._routes || R.prepare(M); };

  function bfs(idx, startId) {
    const prev = {}, dist = {};
    if (!startId || !idx.adj[startId]) return { prev, dist };
    dist[startId] = 0;
    const q = [startId];
    while (q.length) {
      const u = q.shift();
      (idx.adj[u] || []).forEach(w => {
        if (dist[w] != null) return;
        dist[w] = dist[u] + 1;
        prev[w] = u;
        q.push(w);
      });
    }
    return { prev, dist };
  }

  function trace(prev, id) {
    const out = [];
    let cur = id, guard = 0;
    while (cur != null && guard++ < 400) { out.unshift(cur); cur = prev[cur]; }
    return out;
  }

  /* 按楼层+专业建立以总管/总阀为根的拓扑树，严格区分上下游，避免支管阀倒灌进走廊干管 */
  function sysRootTree(M, idx, floor, sys) {
    idx._rootTree = idx._rootTree || {};
    const key = floor + ':' + sys;
    if (idx._rootTree[key]) return idx._rootTree[key];
    const ds = (M.ducts || []).filter(d => d.floor === floor && sysOf(d) === sys);
    const rparent = {}, rdist = {};
    if (!ds.length) return (idx._rootTree[key] = { rparent, rdist, root: null });
    // 优先选该楼层该专业根阀（无 parent 或 kind==='main'）所在管段，否则选度数最高的主干管
    const rootValves = (M.valves || []).filter(v => v.floor === floor && sysOf(v) === sys && (!v.parent || v.kind === 'main'));
    let root = null;
    for (let i = 0; i < rootValves.length; i++) {
      const did = idx.valveDuct[rootValves[i].id];
      if (did && ds.some(d => d.id === did)) { root = did; break; }
    }
    if (!root) {
      let bestDeg = -1;
      ds.forEach(d => {
        const deg = (idx.adj[d.id] || []).length;
        if (deg > bestDeg) { bestDeg = deg; root = d.id; }
      });
    }
    const runBfs = (seed) => {
      rdist[seed] = 0; rparent[seed] = null;
      const q = [seed];
      while (q.length) {
        const u = q.shift();
        (idx.adj[u] || []).forEach(w => {
          if (rdist[w] != null) return;
          if (idx.ductSys[w] !== sys) return;
          rdist[w] = rdist[u] + 1;
          rparent[w] = u;
          q.push(w);
        });
      }
    };
    if (root) runBfs(root);
    ds.forEach(d => { if (rdist[d.id] == null) runBfs(d.id); });
    return (idx._rootTree[key] = { rparent, rdist, root });
  }

  function bfsDownstream(M, idx, startId, floor, sys) {
    const prev = {}, dist = {};
    if (!startId || !idx.adj[startId]) return { prev, dist };
    const { rparent } = sysRootTree(M, idx, floor, sys);
    const up = rparent[startId]; // 禁止从起点逆行回上游干管
    dist[startId] = 0;
    const q = [startId];
    while (q.length) {
      const u = q.shift();
      (idx.adj[u] || []).forEach(w => {
        if (dist[w] != null) return;
        if (u === startId && w === up) return;
        if (idx.ductSys[w] !== sys) return;
        dist[w] = dist[u] + 1;
        prev[w] = u;
        q.push(w);
      });
    }
    return { prev, dist };
  }

  /* 到某个房间的完整路由（同专业管段 id 序列：严格向下游延伸到房内全部末端管段，绝不在入口短管截断） */
  R.pathToRoom = function (M, valve, roomId) {
    const idx = R.index(M);
    const start = idx.valveDuct[valve.id];
    if (!start) return null;
    const vsys = sysOf(valve);
    const targets = (idx.roomDucts[roomId] || []).filter(tid => idx.ductSys[tid] === vsys);
    if (!targets.length) return null;
    // 优先仅沿下游遍历，防止支管阀把走廊上游干管误算进房间路由
    let { prev, dist } = bfsDownstream(M, idx, start, valve.floor, vsys);
    let reached = targets.filter(t => dist[t] != null);
    if (!reached.length) {
      const full = bfs(idx, start);
      prev = full.prev; dist = full.dist;
      reached = targets.filter(t => dist[t] != null);
    }
    if (!reached.length) return null;
    // 按深度由浅到深合并该房间全部可达末端管段的完整路径（含拐弯/绕楼梯间/房内末端段）
    reached.sort((a, b) => dist[a] - dist[b]);
    const out = [], seen = {};
    const pushId = id => { if (!seen[id]) { seen[id] = 1; out.push(id); } };
    reached.forEach(t => {
      trace(prev, t).forEach(pushId);
    });
    return out;
  };

  /* 给 imported 模型按楼层+专业补出阀门层级：
     优先使用 IFC Pset_AIBIM_Valve 携带的拓扑关系（_psetId / _psetParent / _psetServes / _psetKind），
     若第三方 IFC 未提供，则按"离总管多远"定上下游 */
  R.buildTree = function (M) {
    const idx = R.index(M);
    if ((M.valves || []).some(v => v.parent)) return false;
    if (!(M.valves || []).length || !(M.ducts || []).length) return false;

    const psetMap = {};
    let hasPsetTopo = false;
    (M.valves || []).forEach(v => {
      if (v._psetId) psetMap[v._psetId] = v;
      if (v._psetParent) hasPsetTopo = true;
    });

    const systems = ['hvac', 'water', 'medgas'];
    (M.floors || []).forEach(fl => {
      systems.forEach(sys => {
        const ducts = (M.ducts || []).filter(d => d.floor === fl.level && sysOf(d) === sys);
        const vs = (M.valves || []).filter(v => v.floor === fl.level && sysOf(v) === sys && idx.valveDuct[v.id]);
        if (!ducts.length || !vs.length) return;

        let root = null, best = -1;
        ducts.forEach(d => { const deg = (idx.adj[d.id] || []).length; if (deg > best) { best = deg; root = d.id; } });
        const dist = bfs(idx, root).dist;

        vs.forEach(v => {
          const dd = dist[idx.valveDuct[v.id]];
          v._dist = dd == null ? 9999 : dd;
        });
        vs.sort((a, b) => a._dist - b._dist);

        if (hasPsetTopo) {
          vs.sort((a, b) => (a._psetKind === 'main' ? -1 : b._psetKind === 'main' ? 1 : (a._dist - b._dist)));
          const mainV = vs[0];
          mainV.parent = null;
          mainV.kind = 'main';
          for (let i = 1; i < vs.length; i++) {
            const psetPar = vs[i]._psetParent && psetMap[vs[i]._psetParent];
            vs[i].parent = (psetPar && psetPar.floor === fl.level && sysOf(psetPar) === sys && psetPar !== vs[i]) ? psetPar.id : mainV.id;
            vs[i].kind = vs[i]._psetKind || 'room';
          }
          // 优先恢复 Pset 服务房间，若未提供则按几何最近分配
          const anyPsetServes = vs.some(v => v._psetServes && v._psetServes.length);
          if (anyPsetServes) {
            vs.forEach(v => { v.serves = (v._psetServes || []).slice(); });
          } else {
            vs.forEach(v => { v.serves = []; v._bfs = bfs(idx, idx.valveDuct[v.id]).dist; });
            (M.rooms || []).filter(r => r.floor === fl.level).forEach(r => {
              const rds = (idx.roomDucts[r.id] || []).filter(tid => idx.ductSys[tid] === sys);
              if (!rds.length) return;
              let bestV = null, bd = 1e9;
              vs.forEach(v => { rds.forEach(t => { const x = v._bfs[t]; if (x != null && x < bd) { bd = x; bestV = v; } }); });
              if (bestV) bestV.serves.push(r.id);
            });
          }
        } else {
          vs[0].parent = null;
          vs[0].kind = 'main';
          for (let i = 1; i < vs.length; i++) {
            let par = null;
            for (let j = i - 1; j >= 0; j--) if (vs[j]._dist < vs[i]._dist) { par = vs[j]; break; }
            vs[i].parent = (par || vs[0]).id;
            vs[i].kind = 'room';
          }
          vs.forEach(v => { v.serves = []; v._bfs = bfs(idx, idx.valveDuct[v.id]).dist; });
          (M.rooms || []).filter(r => r.floor === fl.level).forEach(r => {
            const rds = (idx.roomDucts[r.id] || []).filter(tid => idx.ductSys[tid] === sys);
            if (!rds.length) return;
            let bestV = null, bd = 1e9;
            vs.forEach(v => { rds.forEach(t => { const x = v._bfs[t]; if (x != null && x < bd) { bd = x; bestV = v; } }); });
            if (bestV) bestV.serves.push(r.id);
          });
        }
        vs.forEach(v => { delete v._bfs; delete v._dist; });
      });
    });
    return true;
  };

  /* 几何可达：从阀所在管出发，沿同专业管网走，遇到别的阀就停 */
  R.geoReach = function (M, valve) {
    const idx = R.index(M);
    const start = idx.valveDuct[valve.id];
    if (!start) return { rooms: [], paths: [] };
    const vsys = sysOf(valve);
    const { rparent } = sysRootTree(M, idx, valve.floor, vsys);
    const up = rparent[start];
    const seen = {}, prev = {}, q = [start];
    seen[start] = true;
    const hitDucts = [];
    while (q.length) {
      const u = q.shift();
      hitDucts.push(u);
      (idx.adj[u] || []).forEach(w => {
        if (seen[w]) return;
        if (u === start && w === up) return;
        const blockers = (idx.ductValve[w] || []).filter(id => id !== valve.id);
        if (blockers.length) return;
        seen[w] = true; prev[w] = u;
        q.push(w);
      });
    }
    const roomIds = [];
    hitDucts.forEach(d => (idx.ductRooms[d] || []).forEach(rid => { if (roomIds.indexOf(rid) < 0) roomIds.push(rid); }));

    const groups = {};
    roomIds.forEach(rid => {
      const targets = (idx.roomDucts[rid] || []).filter(t => seen[t] && idx.ductSys[t] === vsys);
      if (!targets.length) return;
      const ids = [], used = {};
      targets.map(t => trace(prev, t)).sort((a, b) => a.length - b.length).forEach(p => {
        p.forEach(id => { if (!used[id]) { used[id] = 1; ids.push(id); } });
      });
      const key = ids.join('>');
      if (!groups[key]) groups[key] = { ids: ids, rooms: [] };
      groups[key].rooms.push(rid);
    });

    const rooms = roomIds.map(id => M.rooms.find(r => r.id === id)).filter(Boolean);
    const paths = Object.keys(groups).map(k => groups[k]);
    return { rooms: rooms, paths: paths };
  };

  R.bounds = function (M, ids) {
    const xs = [], ys = [];
    (ids || []).forEach(id => {
      const d = (M.ducts || []).find(x => x.id === id);
      if (!d) return;
      xs.push(d.a[0], d.b[0]); ys.push(d.a[1], d.b[1]);
    });
    if (!xs.length) return null;
    return { x0: Math.min.apply(null, xs), y0: Math.min.apply(null, ys), x1: Math.max.apply(null, xs), y1: Math.max.apply(null, ys) };
  };
})();
