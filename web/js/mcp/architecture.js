/* AIbim MCP 领域模块：建筑门窗与消防规范域 MCP（模型无关，按 IFC 标准属性自动生效） */
(function () {
  const Reg = window.BIM && window.BIM.mcpRegistry;
  if (!Reg) return;
  Reg.register("architecture", {
    title: "建筑门窗与消防规范域 MCP",
    description: "门窗增删改移、拆墙打通、墙内线管避让及中国消防与医院建筑规范审查",
    requires: ["IfcWall", "IfcDoor", "IfcWindow", "Pset_WallCommon", "Pset_DoorCommon"],
    tools: [
  {
    "type": "function",
    "function": {
      "name": "open_door",
      "description": "【门·增】在某面墙开一个门洞，并判断是否撞到窗/柱/设备/别的门。用户说\"开门/开个洞口/加个门\"时用。返回门宽门高、能不能开、撞了什么。**门只能开在走廊墙和内隔墙上，外墙一律不开**（承重+防水），点在/说在外墙上会被挡回并换成走廊墙或内墙，回执里的 side_from 就是被换掉的那一面。开完会同时在回执里给\"我自己点位置\"\"撤掉这扇门\"两个按钮。",
      "parameters": {
        "type": "object",
        "properties": {
          "room": {
            "type": "string",
            "description": "房号"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          },
          "side": {
            "type": "string",
            "enum": [
              "west",
              "east",
              "south",
              "north",
              "left",
              "right",
              "front",
              "back"
            ],
            "description": "开在哪面墙。用户说的是左/右/前/后就填 left/right/front/back（系统按当前镜头换算成墙）；明说东南西北才填 west/east/south/north；不确定就省略，系统按偏好挑"
          },
          "width": {
            "type": "number",
            "description": "门宽（米），默认 1.0"
          },
          "height": {
            "type": "number",
            "description": "门高（米），默认 2.1"
          },
          "pref": {
            "type": "string",
            "enum": [
              "corridor",
              "door",
              "window",
              "corner",
              "column",
              "beam",
              "inner",
              "center",
              "wall"
            ],
            "description": "只说\"靠走廊\"没说哪面墙时填 corridor"
          }
        },
        "required": [
          "room"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "open_window",
      "description": "【窗·增】在某面墙开一扇窗（含窗框、中梃、玻璃、窗台板），并校核窗垛、窗顶标高、是否撞到别的门窗/柱/风管。用户说\"开个窗/加扇窗/这儿开个 1.5 米的窗/落地窗\"时用。外墙优先。返回窗宽窗高窗台高、能不能开、撞了什么、给什么提醒。",
      "parameters": {
        "type": "object",
        "properties": {
          "room": {
            "type": "string",
            "description": "房号"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          },
          "side": {
            "type": "string",
            "enum": [
              "west",
              "east",
              "south",
              "north",
              "left",
              "right",
              "front",
              "back"
            ],
            "description": "开在哪面墙。用户说左/右/前/后就填 left/right/front/back（系统按当前镜头换算）；明说东南西北才填方位；不确定就省略，系统优先挑外墙"
          },
          "width": {
            "type": "number",
            "description": "窗宽（米），默认 1.5"
          },
          "height": {
            "type": "number",
            "description": "窗高（米），默认 1.5"
          },
          "sill": {
            "type": "number",
            "description": "窗台高（米），默认 0.9；落地窗填 0.1"
          },
          "pref": {
            "type": "string",
            "enum": [
              "corridor",
              "door",
              "window",
              "corner",
              "column",
              "beam",
              "inner",
              "center",
              "wall"
            ],
            "description": "只说\"靠窗/朝南\"没说哪面墙时填"
          }
        },
        "required": [
          "room"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "remove_window",
      "description": "【窗·删】拆掉一扇自己开的窗（原有窗只能说明不能拆）。用户说\"把这扇窗封了/撤掉这个窗\"时用。",
      "parameters": {
        "type": "object",
        "properties": {
          "window": {
            "type": "string",
            "description": "窗编号；省略=最近开的那扇"
          },
          "room": {
            "type": "string",
            "description": "房号"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "move_window",
      "description": "【窗·改】挪一扇已经开好的窗，整扇平移、窗宽窗高不变。上下=抬降窗台标高，左右前后=沿着墙滑。用户说\"把窗往上挪一点/抬高一些/降下来/往左挪半米/挪到墙中间\"时用。方向按当前镜头换算（用户说左就填 left，别自己换算成东南西北）。会自动校核压墙角、撞柱、贴上别的门窗、顶到梁；挪不过去会返回卡在哪。返回挪了多少、现在轴位与窗台高、两头离墙角还剩多少。",
      "parameters": {
        "type": "object",
        "properties": {
          "window": {
            "type": "string",
            "description": "窗编号；省略=最近操作的那扇"
          },
          "room": {
            "type": "string",
            "description": "房号，可选"
          },
          "floor": {
            "type": "integer",
            "description": "楼层，可选"
          },
          "direction": {
            "type": "string",
            "enum": [
              "up",
              "down",
              "left",
              "right",
              "front",
              "back",
              "center",
              "east",
              "south",
              "west",
              "north"
            ],
            "description": "up/down=抬高或降低窗台；left/right/front/back=沿墙滑（按当前镜头）；center=滑到这段墙的中间；东南西北只有用户明说才用"
          },
          "distance": {
            "type": "number",
            "description": "挪多少米，默认 0.3。用户说\"一点\"就 0.3，\"半米\"就 0.5"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "query_window",
      "description": "【窗·查】查某间房或某扇窗的现状：编号、洞口宽高、窗台高、离墙角还剩多少、所在墙与楼层。用户问\"这扇窗多大/窗台多高/还有多少余地\"时用。只查不改。",
      "parameters": {
        "type": "object",
        "properties": {
          "window": {
            "type": "string",
            "description": "窗编号；省略则按 room 查"
          },
          "room": {
            "type": "string",
            "description": "房号"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "resize_window",
      "description": "【窗·改尺寸】把**已经存在的某一扇窗**改宽/改高/改窗台高，洞口原地不动。用户说\"把这扇窗加宽到2米\"\"窗高改成1.2米\"\"窗台抬到1.1米\"\"这个窗太大了缩小点\"时用。★ 改位置走 move_window，改尺寸走这个，两者不要混。省略 window 时作用于**用户刚用鼠标点中的那一扇**（点了窗会高亮）。会自动校核压墙角、撞柱、撞梁、贴上别的门窗和管线；开不了会返回卡在哪、并给出能开的尺寸。",
      "parameters": {
        "type": "object",
        "properties": {
          "window": {
            "type": "string",
            "description": "窗编号；省略=当前点中的那一扇 / 最近操作的那扇"
          },
          "width": {
            "type": "number",
            "description": "改完的窗宽（米），不改就不传"
          },
          "height": {
            "type": "number",
            "description": "改完的窗高（米），不改就不传"
          },
          "sill": {
            "type": "number",
            "description": "改完的窗台高（米），不改就不传"
          },
          "room": {
            "type": "string",
            "description": "房号，可选"
          },
          "floor": {
            "type": "integer",
            "description": "楼层，可选"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "select_opening",
      "description": "【门窗·选中】把某一扇门或窗选中并高亮，之后说\"这扇门/这扇窗\"就都指它。用户在场景里点了门或窗（已经自动选中）、或者用户说\"选中 306 的门\"\"把 505 那扇窗选出来\"时用。返回这扇门/窗的编号、洞口尺寸、窗台高、所在房间。选中之后紧接着可以调 resize_door / move_door / resize_window / move_window，不传门名也会作用在它身上。",
      "parameters": {
        "type": "object",
        "properties": {
          "kind": {
            "type": "string",
            "enum": [
              "door",
              "window"
            ],
            "description": "选门还是选窗"
          },
          "name": {
            "type": "string",
            "description": "门/窗编号，如 M1021；省略则按 room + side 找"
          },
          "room": {
            "type": "string",
            "description": "房号"
          },
          "side": {
            "type": "string",
            "enum": [
              "west",
              "east",
              "south",
              "north",
              "left",
              "right",
              "front",
              "back"
            ],
            "description": "哪面墙上的一扇，可用 left/right/front/back 表示屏幕方向"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          }
        },
        "required": [
          "kind"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "remove_door",
      "description": "【门·删】撤掉一扇门，**墙体恢复成开门之前的样子**：洞口补上、开门时为它改道的线管放回原走法、被它让开的原有门窗装回去。用户说\"把这个门撤了/封起来/不要这个门/撤掉这扇门\"时用。模型里原有的门点中了也能撤（回执会提醒图纸上会少一道门）。",
      "parameters": {
        "type": "object",
        "properties": {
          "door": {
            "type": "string",
            "description": "门编号（唯一代号如 M1021-07，或内部 id）；省略=当前选中/最近开的那个"
          },
          "room": {
            "type": "string",
            "description": "房号；配合 side 用"
          },
          "side": {
            "type": "string",
            "enum": [
              "west",
              "east",
              "south",
              "north",
              "left",
              "right",
              "front",
              "back"
            ],
            "description": "拆哪面墙上的门，可用 left/right/front/back 表示屏幕方向"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "move_door",
      "description": "【门·移动】门沿墙挪位置（\"往左挪一点\"\"挪到墙中间\"），也可以换到另一面墙。会重新判断碰撞。",
      "parameters": {
        "type": "object",
        "properties": {
          "door": {
            "type": "string",
            "description": "门编号；省略=最近开的门"
          },
          "along": {
            "type": "string",
            "enum": [
              "left",
              "right",
              "front",
              "back",
              "up",
              "down",
              "in",
              "out",
              "east",
              "south",
              "west",
              "north",
              "center"
            ],
            "description": "沿墙往哪挪：left/right 按屏幕方向；center=这面墙的中间"
          },
          "distance": {
            "type": "number",
            "description": "挪多远（米），默认 0.5"
          },
          "side": {
            "type": "string",
            "enum": [
              "west",
              "east",
              "south",
              "north",
              "left",
              "right",
              "front",
              "back"
            ],
            "description": "要换到另一面墙时填，可用 left/right/front/back 表示屏幕方向"
          },
          "room": {
            "type": "string",
            "description": "房号"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "resize_door",
      "description": "【门·改】改门宽/门高（\"加宽到 1.5 米\"\"门矮一点 2 米\"）。系统分别量门洞左右两侧余量，自动选\"两侧各扩一半 / 只扩余量大的一侧 / 顺墙让一段\"，并重新做开门校核；改完把设备的最终安全系数一并给出。**墙里压着线管不算改不了**：系统会按新洞口把线管重新上翻/下翻绕过（回执里 rerouted 就是重新改线的根数），不要说\"和管线碰撞所以改不了\"。",
      "parameters": {
        "type": "object",
        "properties": {
          "door": {
            "type": "string",
            "description": "门编号；省略=最近开的门"
          },
          "width": {
            "type": "number",
            "description": "新门宽（米）"
          },
          "height": {
            "type": "number",
            "description": "新门高（米）"
          },
          "room": {
            "type": "string",
            "description": "房号"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "query_door",
      "description": "【门·查】查一扇门的详情：哪面墙、宽高、离最近的设备/窗多远、现在能不能通行。",
      "parameters": {
        "type": "object",
        "properties": {
          "door": {
            "type": "string",
            "description": "门编号；省略=最近开的门"
          },
          "room": {
            "type": "string",
            "description": "房号"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "list_doors",
      "description": "【门·查】列出一间房（或一层）所有的门，含原有门和自己开的门。",
      "parameters": {
        "type": "object",
        "properties": {
          "room": {
            "type": "string",
            "description": "房号，可选"
          },
          "floor": {
            "type": "integer",
            "description": "楼层，可选"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "open_passage",
      "description": "【墙·拆/穿】把两间房打通。\"打通\"= 把这面墙整段去掉（mode=demolish，默认），不是墙上开个小洞；只有用户明说\"打个洞/开个口子/挖个洞\"才是 mode=cut。会自动判承重（外墙一律拒绝）、查墙内线管；挖洞时线管能改道就改道，整面拆时墙里的线管随墙作废（返回 conduit_hit 里列出，需从吊顶重新敷设）。执行后场景会切到打通视图：被拆的墙 30% 半透明、这块板上被牵涉的分路 50% 半透明（其余分路压暗）、随墙作废的那几段线管按 50% 留在原位并描虚线，两块楼板按一块整板算。返回拆除/洞口尺寸、above_m、连通到哪一间、demolish 是否为 true。★ 用户点明了隔壁房间号（\"和 202 打通\"\"这两间连起来\"）就传 to、**不要传 side** —— 系统自己取两间共用的那面墙；只有用户指着某一个方向说\"这面墙拆了\"才传 side。两个都传时 side 会被忽略。",
      "parameters": {
        "type": "object",
        "properties": {
          "room": {
            "type": "string",
            "description": "房间号，如\"306\"；省略则沿用当前房间"
          },
          "to": {
            "type": "string",
            "description": "要打通到哪一间（有明确隔壁时填，如\"307\"）"
          },
          "side": {
            "type": "string",
            "enum": [
              "south",
              "north",
              "east",
              "west",
              "left",
              "right",
              "front",
              "back"
            ],
            "description": "指定哪面墙；left/right/front/back 按当前镜头换算。省略则自动挑一面内隔墙"
          },
          "width": {
            "type": "number",
            "description": "洞口宽（米）；cut 默认 1.8，demolish 不用传（自动打满这间房在这一段墙上的长度）"
          },
          "height": {
            "type": "number",
            "description": "洞口高（米）；cut 默认 2.2（最高到墙净高减 0.3），demolish 不用传（自动拆到梁底）"
          },
          "mode": {
            "type": "string",
            "enum": [
              "cut",
              "demolish"
            ],
            "description": "demolish=整面拆掉这面墙（默认，\"打通\"就走这个）；cut=只在墙上开一个洞"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          }
        },
        "required": [
          "room"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "query_conduits",
      "description": "【电·查墙里的管】查某面墙里埋了哪些线管：走向、标高、属于哪条分路、是哪一级（走廊干线 / 房间支线）、现在通不通。用户问\"这面墙里有没有线/开洞会不会打到管/墙里埋了什么\"时用；也可以在执行 open_passage / open_door / open_window 之前先探一眼。只查不改。场景里只显示这面墙命中的管线，其它全部收起。",
      "parameters": {
        "type": "object",
        "properties": {
          "room": {
            "type": "string",
            "description": "房号"
          },
          "side": {
            "type": "string",
            "enum": [
              "south",
              "north",
              "east",
              "west",
              "left",
              "right",
              "front",
              "back"
            ],
            "description": "哪面墙；按镜头的话填 left 等"
          },
          "floor": {
            "type": "integer",
            "description": "楼层"
          }
        }
      }
    }
  }
]
  });
})();
