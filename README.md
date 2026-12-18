# 山海喵谷（Cocos Creator 3.8.8 竖屏版）

温暖治愈系山海题材模拟经营游戏，由 Godot 4 原版移植并重构为 **720×1280 竖屏手机 / 微信小游戏版**。

## 核心玩法与特色
- **山海灵田（6 大格 × 12 块）**：种植祝余草、薰草、沙棠果、荀草、迷谷花、丹木果，体验晴 / 阴 / 雨三态天气、灵肥增产、三种虫害与草本驱虫药水。
- **城南荒田（Lv.7 解锁，36 块水田）**：种植青萍露、寒潭灵菱、沧溟水莲、瑶池霜莲，天然润泽免浇水，联动灵谷镇隐藏店铺。
- **五座山谷工坊**：石臼坊、织造坊、酿造坊、香膏坊、毕方丹炉，支持 Lv.1–3 升级与自动循环炼制。
- **八只山海灵兽**：腓腓、当康、耳鼠、毕方、九尾狐、夫诸、文鳐鱼、赢鱼，各自具备周期产出与山谷被动加成。
- **灵谷镇与剧情**：G土匠三阶土壤（黄土 / 黑土 / 红土）升级、4 家常规商铺 + 3 家隐藏商铺，以及陈芊芊、青禾 1–5 幕剧情与院内自动化协助。
- **治愈系视听重制**：动态天气远山云海背景、花瓣爆裂与飞金币特效、五声音阶低通滤波合成音效与舒缓背景音乐。
- **微信小游戏适配**：支持 `wx.getMenuButtonBoundingClientRect()` 胶囊避让、`safeArea` 底部手势条适配与轻触震动反馈。

## 目录结构
- `assets/scenes/Main.scene`：720×1280 竖屏主场景
- `assets/scripts/Main.ts`：主舞台、顶部 HUD、快捷操作与弹窗管理
- `assets/scripts/core/GameState.ts`：核心状态机、数值计算、存档持久化
- `assets/scripts/core/AudioManager.ts`：WebAudio 治愈系五声音阶音效与 BGM
- `assets/scripts/core/AdaptManager.ts`：微信小游戏胶囊/安全区与桌面预览适配
- `assets/scripts/data/GameData.ts` & `StoryData.ts`：作物/工坊/灵兽/店铺/剧情全量配置
- `assets/scripts/ui/`：`PanelController`（底部 5 页签上滑抽屉）、`PlotCard`、`TownStageUI`、`StoryDialogUI`、`ValleyBackground`、`FXLayer`、`UIHelper`

## 本地开发与预览
1. 使用 **Cocos Creator 3.8.8** 打开工程目录。
2. 打开 `assets/scenes/Main.scene`，点击顶部运行预览（`Browser` / `Simulator`）。
3. 桌面快捷键：`◀`/`▶` 切换地图、`1`~`6` 选种、`W` 浇水、`F` 施肥、`H` 收获、`M` 静音、`Esc` 收起弹窗/抽屉。
