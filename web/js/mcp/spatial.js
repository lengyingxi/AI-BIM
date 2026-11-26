/* AIbim MCP 领域模块：空间视图与模型自省域 MCP（模型无关，按 IFC 标准属性自动生效） */
(function () {
  const Reg = window.BIM && window.BIM.mcpRegistry;
  if (!Reg) return;
  Reg.register("spatial", {
    title: "空间视图与模型自省域 MCP",
    description: "楼层聚焦、房间/设备隔离、视图控制、模型能力自省与操作撤回",
    requires: ["IfcBuildingStorey", "IfcSpace"],
    tools: [
  {
    "type": "function",
    "function": {
      "name": "show_properties",
      "description": "【设备·查】打开当前设备的属性卡片（query_equipment 的可视化版）。用户说\"看看参数/这是啥\"时用。",
      "parameters": {
        "type": "object",
        "properties": { "scope": { "type": "string", "description": "检查范围，默认 all" } }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "query_capacity",
      "description": "【设备·查】当前房间楼板还能再加几台同类设备（余量、还能放几台）。",
      "parameters": {
        "type": "object",
        "properties": { "scope": { "type": "string", "description": "检查范围，默认 all" } }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "focus_view",
      "description": "【视图】聚焦到某间房/某层/某台设备，并把无关的楼层和别的房间藏起来。用户说\"挡住看不清/只看这间/把这层藏起来/带我看看 202\"时用。",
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
          "device": {
            "type": "string",
            "description": "设备名（聚焦到某台设备）"
          },
          "only_this": {
            "type": "boolean",
            "description": "true=只显示这一间，别的全藏起来；false=只高亮和取景"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "show_all",
      "description": "【视图】恢复全楼视图，把之前藏起来的都放出来。用户说\"回到全楼/都显示出来\"时用。",
      "parameters": {
        "type": "object",
        "properties": { "scope": { "type": "string", "description": "检查范围，默认 all" } }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "set_view",
      "description": "【视图】切到某一层（0=全楼）。只切层不改显隐。",
      "parameters": {
        "type": "object",
        "properties": {
          "floor": {
            "type": "integer",
            "description": "楼层号，0 表示全楼"
          }
        },
        "required": [
          "floor"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "list_scene",
      "description": "【读场景】拿当前情况：楼层、房间清单、设备库、已放设备、最近开的门、上下文和相机朝向。不确定房号/设备名/\"往左是哪边\"时先调它。",
      "parameters": {
        "type": "object",
        "properties": {
          "what": {
            "type": "string",
            "enum": [
              "all",
              "rooms",
              "equipment",
              "placed",
              "doors"
            ],
            "description": "要哪部分，默认 all"
          }
        }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "undo_last",
      "description": "【撤回】撤销上一步对模型的操作（放/挪/换/改/删设备、开门/改门/拆门）。用户说\"撤回去/刚才那步不要了/弄错了\"时用。",
      "parameters": {
        "type": "object",
        "properties": { "scope": { "type": "string", "description": "检查范围，默认 all" } }
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "focus_floor",
      "description": "【视图·整体聚焦】把镜头和显隐整体聚焦到某一层，或回到全楼（floor=0）。聚焦后：本层不透明看得清，**本层以上的楼层和顶梁收起**（它们正好挡在这一层和镜头之间），**以下的楼层留 50% 半透明当参照**，管线也只画本层的。用户说\"看 3 楼\"\"整体看这层\"\"切到 2 楼\"\"到这层看看\"\"回到全楼/整栋看看\"时用。注意它和 focus_view 的分工：focus_view 是聚焦到**某间房/某台设备**并可以把别的藏起来；focus_floor 只管**楼层**这一级，不动房间。",
      "parameters": {
        "type": "object",
        "properties": {
          "floor": {
            "type": "integer",
            "description": "楼层号；0 = 回到全楼（整栋，全部楼层和管线都画出来）"
          }
        },
        "required": [
          "floor"
        ]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "query_model_capabilities",
      "description": "【模型自省】检查当前导入的 Revit/IFC 模型具备哪些标准属性集与专业能力（结构承载、消防审查、水暖气弱电管网、强电回路）。",
      "parameters": {
        "type": "object",
        "properties": { "scope": { "type": "string", "description": "检查范围，默认 all" } }
      }
    }
  }
]
  });
})();
