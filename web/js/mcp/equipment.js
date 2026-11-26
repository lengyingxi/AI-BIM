/* AIbim MCP 领域模块：设备与结构承载域 MCP（模型无关，按 IFC 标准属性自动生效） */
(function () {
  const Reg = window.BIM && window.BIM.mcpRegistry;
  if (!Reg) return;
  Reg.register("equipment", {
    title: "设备与结构承载域 MCP",
    description: "模型无关的设备增删改查移、楼板承载力校核、净距量测与全楼可行房间检索",
    requires: ["IfcSpace", "IfcSlab", "Pset_AIBIM_RoomLoad"],
    tools: [
  {
    "type": "function",
    "function": {
      "name": "place_equipment",
      "description": "【设备·增】把设备放到房间楼板上并做承重校核。用户说\"放/摆/安装/搬进来/加一台\"时用。返回放置结果、安全系数、还能不能再加。★ 房间已经被打通时（两块板连成一块），承重按**合并后的大板**校核，返回里带 plate:{merged,size_m,rooms,K,verdict}；用户说\"放到这两间中间\"就传任意一间或把两间房号一起写进 room，落位默认为合并板正中；说\"放左边/右边/靠镜头这边\"照常传 side，系统按合并大板换算。放得下但搬不进门时返回 door_pass，里面列出这块板上每一间各一扇的门，让用户挑一扇拓。",
      "parameters": {
        "type": "object",
        "properties": {
          "device": {
            "type": "string",
            "description": "设备名或简称，如\"空压机\"\"精密空调\"。用设备库里的名字或它的简称"
          },
          "room": {
            "type": "string",
            "description": "房号如\"202\"；省略则沿用当前房间"
          },
          "floor": {
            "type": "integer",
            "description": "楼层；房号已含楼层时可省略"
          },
          "count": {
            "type": "integer",
            "description": "放几台，1~4，默认 1"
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
            "description": "摆放偏好：靠走廊/靠门/靠窗/墙角/靠柱/靠梁/靠里/居中/贴墙"
          },
          "weight": {
            "type": "number",
            "description": "单台重量（吨），设备库没有这个型号时填"
          },
          "near": {
            "type": "string",
            "description": "要靠近某个东西时说，如\"门\"\"窗\"\"柱子\"\"墙角\""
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
            "description": "用户指定\"放在左边/靠东边墙\"时填，left/right/front/back 由系统按当前镜头换算；和 pref 可同时用，side 管哪一面、pref 管贴墙还是居中"
          }
        },
        "required": [
          "device"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "remove_equipment",
      "description": "【设备·删】撤掉设备。用户说\"撤掉/删掉/拿掉/不要了/清空这间\"时用。默认撤当前这台。",
      "parameters": {
        "type": "object",
        "properties": {
          "target": {
            "type": "string",
            "description": "设备名；省略=当前选中的那台"
          },
          "room": {
            "type": "string",
            "description": "房号；配合 all=true 可整间清空"
          },
          "all": {
            "type": "boolean",
            "description": "true=把这间房里的设备全撤掉"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "move_equipment",
      "description": "【设备·移动】挪设备：① 方向+距离（\"往左一点\"）② 挪到某个方位（\"靠里\"\"贴墙\"\"墙角\"）③ 搬到别的房间（给 room，系统会在新房间自动挑最合适的位置并重算承重）。默认操作当前这台。",
      "parameters": {
        "type": "object",
        "properties": {
          "target": {
            "type": "string",
            "description": "设备名；省略=当前这台"
          },
          "direction": {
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
              "north"
            ],
            "description": "相对方向：left/right/front/back/up/down 按用户屏幕；in/out 往房间里/门口；east/south/west/north 按方位"
          },
          "distance": {
            "type": "number",
            "description": "挪多远（米）；\"一点\"0.3、\"半米\"0.5，没说要给 0.4"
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
            "description": "直接挪到某个方位时填（靠里/贴墙/墙角/靠窗/居中）；搬家时填了就在新房间按这个方位放"
          },
          "room": {
            "type": "string",
            "description": "搬到另一间房时给房号（\"把它放到 506\"就是这个）；不填=原地挪"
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
      "name": "find_rooms_for_equipment",
      "description": "【设备·找位】在某一层里找出真放得下这台设备的房间，按楼板余量排序。用户说\"哪间能放\"\"这层哪儿有地方\"\"换个房间\"时用。只查不改。",
      "parameters": {
        "type": "object",
        "properties": {
          "device": {
            "type": "string",
            "description": "设备名；省略=当前这台"
          },
          "floor": {
            "type": "integer",
            "description": "楼层；省略=当前楼层"
          },
          "count": {
            "type": "integer",
            "description": "返回几个候选，默认 3"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "replace_equipment",
      "description": "【设备·替换】把现场这台换成另一种设备，位置不变；换完重新校核，放不下会自动挪到最近的空位并说明。用户说\"换成/改成 XX 设备\"时用。",
      "parameters": {
        "type": "object",
        "properties": {
          "device": {
            "type": "string",
            "description": "换成什么设备（名称或简称）"
          },
          "target": {
            "type": "string",
            "description": "被替换的那台；省略=当前这台"
          },
          "weight": {
            "type": "number",
            "description": "新设备单重（吨），库里有就不用填"
          }
        },
        "required": [
          "device"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "resize_equipment",
      "description": "【设备·改】仅用于核对参数（真实医疗/机电设备外形尺寸与自重由厂家规格固定，严禁改小设备尺寸或减轻自重来凑门洞/荷载）。",
      "parameters": {
        "type": "object",
        "properties": {
          "target": {
            "type": "string",
            "description": "设备名；省略=当前这台"
          },
          "width": {
            "type": "number",
            "description": "平面长边（米）"
          },
          "depth": {
            "type": "number",
            "description": "平面短边（米）"
          },
          "height": {
            "type": "number",
            "description": "高度（米）"
          },
          "weight": {
            "type": "number",
            "description": "重量（吨）"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "query_equipment",
      "description": "【设备·查】查当前（或指定）设备的详情：重量尺寸、所在房间、安全系数、最多可放、周围有没有挡道的。",
      "parameters": {
        "type": "object",
        "properties": {
          "target": {
            "type": "string",
            "description": "设备名；省略=当前这台"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "query_clearance",
      "description": "【设备·查】量设备四周净距，并在模型楼板上用虚框把左/右/南/北各多少米标出来（还会指出正面检修面朝哪边、剩多少）。用户问\"旁边还有多少空间\"\"离墙多远\"\"够不够检修\"\"周边余量\"时用。只量不改。",
      "parameters": {
        "type": "object",
        "properties": {
          "target": {
            "type": "string",
            "description": "设备名；省略=当前这台"
          },
          "room": {
            "type": "string",
            "description": "房号，可选"
          },
          "show": {
            "type": "boolean",
            "description": "默认 true=在模型上画虚框；false=只报数字不动画面"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "list_devices",
      "description": "【设备·查】列出已放设备（某间房、某层或全楼）。用户问\"这里放了什么/一共几台\"时用。",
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
      "name": "suggest_positions",
      "description": "【设备·引导】用户说不清该放哪（\"你看着放\"\"放得合适一点\"\"不太对\"）时用：系统会算 2~4 个可行位置，挑最合适的一个直接把设备放上去，其余作为可改选项返回。用户明确只想听建议、不要动手时传 apply=false。",
      "parameters": {
        "type": "object",
        "properties": {
          "device": {
            "type": "string",
            "description": "要放的设备；省略=当前这台"
          },
          "room": {
            "type": "string",
            "description": "房号；省略=当前房间"
          },
          "count": {
            "type": "integer",
            "description": "要几个候选，默认 3"
          },
          "apply": {
            "type": "boolean",
            "description": "默认 true=挑最好的直接放；false=只给建议不动手"
          }
        }
      }
    }
  }
]
  });
})();
