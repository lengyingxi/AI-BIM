/* ============================================================================
   AIbim 模块化 MCP 工具注册中心（模型无关架构）
   将平台所有 AI 工具按专业领域解耦拆分，支持动态能力自省：
     - spatial      : 空间、楼层与视图域
     - equipment    : 医疗/机电设备与楼板承载域
     - architecture : 建筑门窗改造与国家消防规范域
     - mep          : 四专业管网（水/暖/气/弱电）与强电回路域
   任何按《Revit → IFC4 通用建模与属性映射规范》导入的模型，只需具备标准 IFC 属性集，
   即可被本注册中心自动识别并激活对应 MCP 工具，彻底解耦具体楼栋与代码。
   ========================================================================== */
(function () {
  const B = (window.BIM = window.BIM || {});
  const Reg = (B.mcpRegistry = {
    domains: {},
    handlers: {},
    register(domain, meta) {
      this.domains[domain] = {
        id: domain,
        title: meta.title || domain,
        description: meta.description || '',
        requires: meta.requires || [],
        guide: meta.guide || [],
        tools: meta.tools || []
      };
    },
    listDomains() {
      return Object.keys(this.domains).map(k => ({
        id: k,
        title: this.domains[k].title,
        count: this.domains[k].tools.length,
        requires: this.domains[k].requires
      }));
    },
    allTools() {
      const out = [];
      Object.keys(this.domains).forEach(k => {
        (this.domains[k].tools || []).forEach(t => out.push(t));
      });
      return out;
    },
    allGuides() {
      const lines = [];
      Object.keys(this.domains).forEach(k => {
        const g = this.domains[k].guide;
        if (Array.isArray(g)) g.forEach(x => lines.push(x));
        else if (typeof g === 'string' && g) lines.push(g);
      });
      return lines.join('\n');
    },
    capabilities(model) {
      const M = model || window.BIM_MODEL || {};
      const rooms = M.rooms || [], walls = M.walls || [], ducts = M.ducts || [], valves = M.valves || [];
      const sysSet = {};
      ducts.forEach(d => { sysSet[d.system || 'hvac'] = true; });
      valves.forEach(v => { sysSet[v.system || 'hvac'] = true; });
      return {
        modelName: (M.meta && M.meta.name) || '未命名模型',
        floors: (M.floors || []).length,
        rooms: rooms.length,
        hasStructuralLoad: rooms.some(r => r.slab && r.slab.thk > 0 && r.live > 0),
        hasFireCodeMetadata: walls.some(w => w.kind) && rooms.some(r => r.use),
        mepSystems: Object.keys(sysSet),
        hasValves: valves.length > 0,
        hasElectrical: !!(window.BIM.elec && window.BIM.elec.data && (window.BIM.elec.data.circuits || []).length > 0),
        domains: this.listDomains()
      };
    },
    bind(map) {
      Object.assign(this.handlers, map || {});
    },
    async call(name, args) {
      const fn = this.handlers[name];
      if (!fn) return { ok: false, say: '工具 ' + name + ' 尚未绑定执行器。' };
      return await fn(args || {});
    }
  });
})();
