/* AIbim MCP 领域模块：四专业机电管网与强电回路域 MCP（模型无关，按 IFC 标准属性自动生效） */
(function () {
  const Reg = window.BIM && window.BIM.mcpRegistry;
  if (!Reg) return;
  Reg.register("mep", {
    title: "四专业机电管网与强电回路域 MCP",
    description: "给排水/暖通/医用气体阀门开关与拓扑影响追踪，以及强电总开关与六路分路控制",
    requires: ["IfcDuctSegment", "IfcPipeSegment", "IfcCableCarrierSegment", "IfcValve", "Pset_AIBIM_Valve"],
    tools: [
  {
    "type": "function",
    "function": {
      "name": "toggle_valve",
      "description": "【拓扑】关掉或打开阀门，并列出受影响的路由与房间。用户说\"关阀门/断了/停掉\"时用。",
      "parameters": {
        "type": "object",
        "properties": {
          "room": {
            "type": "string",
            "description": "阀门所在房号"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          },
          "valve": {
            "type": "string",
            "description": "阀门编号，可省略"
          },
          "action": {
            "type": "string",
            "enum": [
              "close",
              "open"
            ],
            "description": "默认 close"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "query_impact",
      "description": "【拓扑】只查不改：某阀门关掉会影响哪些路由和房间。",
      "parameters": {
        "type": "object",
        "properties": {
          "room": {
            "type": "string",
            "description": "房号"
          },
          "valve": {
            "type": "string",
            "description": "阀门编号，可省略"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "query_circuits",
      "description": "【电·查】查配电：某间房由哪几路电供、某层有哪几条分路、每条带多少间房、现在通还是断、以及这一路的走向（layers 里分主干立管/层进线/走廊干线/墙内下引/房间支线各几段）。用户说\"这间有几路电/3 楼照明是哪一路/配电怎么分的/电从哪进来到房间\"时用。只查不改。每层六路：照明1、照明2、插座1、插座2、动力1（空调主机）、动力2（房间空调末端）；用户口中的\"空开 / 空气开关 / 电闸 / 断路器\"就是这六路本身。问\"总开关现在什么状态 / 总开关管哪些\"时传 main_switch=true，会报这只进线断路器的位置、整层覆盖范围和六路各自的状态。",
      "parameters": {
        "type": "object",
        "properties": {
          "room": {
            "type": "string",
            "description": "房号；填了就查这间房的分路"
          },
          "floor": {
            "type": "integer",
            "description": "楼层；不填房间号时列这层全部分路"
          },
          "scope": {
            "type": "string",
            "enum": [
              "room",
              "floor"
            ],
            "description": "room=只看这间（默认，有房间号时）；floor=列整层"
          },
          "main_switch": {
            "type": "boolean",
            "description": "true = 只报这层配电箱总开关（进线断路器）的状态和整层覆盖范围，不列分路"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "toggle_circuit",
      "description": "【电·控】断/合一路电（相当于在配电箱上扳那个分路空开/电闸/空气开关）。每层六路，编号 1~6，固定对应：照明1 / 照明2 / 插座1 / 插座2 / 动力1（空调主机）/ 动力2（房间空调末端）。三种说法都要能接住：① 按编号\"关掉 2 楼第 3 个空开\"→ circuit_no=3；② 按类别+序号\"把 2 楼照明 2 断电\"→ kind=light, circuit_sub=2；③ 只说类别\"3 楼插座断电\"→ kind=socket（默认第 1 条）。执行后镜头会先推到该层配电箱、对应的手柄落到断开位（红色），图上一层之外的东西全部不画（只留本层），管身上有发光条纹从这只空开沿干线、下引、支路一路流向房间；回复里给「查看回路影响」气泡，点了只显示本层主干 + 本回路 + 受影响房间。★ 两层控制别混：说\"总开关/总闸/总断路器/进线开关/整层断电/这层全停\"时，必须传 main_switch=true —— 那只箱子最左边的进线断路器管整层六路，一断六路一起停；而 circuit_no / kind 指的是右边六个分路手柄，各管自己那一路。断总开关时六个分路手柄不会跟着动（现场就是这样），别把两者说成一回事。",
      "parameters": {
        "type": "object",
        "properties": {
          "circuit": {
            "type": "string",
            "description": "分路编号，如 L3A；省略则按 circuit_no / kind+circuit_sub / room 自动找"
          },
          "circuit_no": {
            "type": "integer",
            "description": "本层第几个回路（空开），1~6。用户说\"第3个空开\"\"第一回路\"就填数字"
          },
          "room": {
            "type": "string",
            "description": "房号（按时找这间房所属的分路）"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          },
          "kind": {
            "type": "string",
            "enum": [
              "light",
              "socket",
              "power"
            ],
            "description": "分路类型：照明/插座/动力"
          },
          "circuit_sub": {
            "type": "integer",
            "enum": [
              1,
              2
            ],
            "description": "同类里的第几条：用户说\"照明2\"\"插座1\"\"动力2\"时填 1 或 2；只说类别不填，默认第 1 条"
          },
          "main_switch": {
            "type": "boolean",
            "description": "★ 总开关（进线断路器）：true = 操作这层配电箱最左边那只总开关，一断整层六路全停。用户说\"总开关/总闸/总断路器/进线开关/整层断电/这层全停\"时传 true，此时别同时传 circuit_no 或 kind"
          },
          "action": {
            "type": "string",
            "enum": [
              "off",
              "on"
            ],
            "description": "off=断电（默认），on=合闸"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "view_circuit",
      "description": "【电·看回路走向】把某一条分路的完整走向单独画出来：本层主干立管 → 层配电箱 → 走廊干线 → 墙内下引 → 房间支线，别的分路整条不画，管身上有流动条纹表示电流方向，受影响的房间会高亮。这一屏**只留当前楼层**，当前楼层的墙、梁、柱 50% 半透明；管子粗细和接头跟\"看所有分路\"时完全一致。用户说\"看看这一路怎么走的\"\"这条线喂哪几间\"\"查看回路\"\"这条路从哪到哪\"时用。只画不看状态，不改通断（改通断走 toggle_circuit）。",
      "parameters": {
        "type": "object",
        "properties": {
          "circuit": {
            "type": "string",
            "description": "分路编号，如 L3A"
          },
          "circuit_no": {
            "type": "integer",
            "description": "本层第几个回路（空开），1~6"
          },
          "room": {
            "type": "string",
            "description": "房号；按这间房所属的分路来找"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          },
          "kind": {
            "type": "string",
            "enum": [
              "light",
              "socket",
              "power"
            ],
            "description": "分路类型：照明/插座/动力"
          },
          "circuit_sub": {
            "type": "integer",
            "enum": [
              1,
              2
            ],
            "description": "同类里的第几条（照明2、插座1…）"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "show_conduits",
      "description": "【电·看管线】显示或隐藏线管，并决定看哪一层的管。scope=all → 看**所有楼层**的管线，此时整栋楼压到 20% 半透明（楼体仍然画出来，不是不显示）；scope=floor → **只看某一层**（默认当前聚焦层）：别的楼层整层收起，当前楼层的墙、梁、柱压到 50% 半透明；scope=off → 全部收起。用户说\"看一下管线/把管子都显示出来/只看这层的管/关了管线\"时用。★ 记住：管线只跟楼层有关，聚焦某层时永远只画那层；只有明确说\"看所有管线/整栋的管\"才用 scope=all。",
      "parameters": {
        "type": "object",
        "properties": {
          "scope": {
            "type": "string",
            "enum": [
              "all",
              "floor",
              "off"
            ],
            "description": "all=所有楼层（楼体 20% 半透明）；floor=只看某层；off=收起"
          },
          "floor": {
            "type": "integer",
            "description": "楼层（scope=floor 时用；省略则用当前聚焦层）"
          }
        },
        "required": [
          "scope"
        ]
      }
    }
  }
]
  });
})();
