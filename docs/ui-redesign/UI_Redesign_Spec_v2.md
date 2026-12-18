# 《山海喵谷》吉卜力治愈风竖版 UI v2 视觉与交互总规范

> 锁定日期：2026-12-18  
> 适用工程：`/Users/mac/Documents/Pink/ShanHaiMeowValleycocos`（Cocos Creator 3.8.8 · `720 × 1280` 竖版微信小游戏）  
> 备份基线：Git 分支 `backup/ui-v1`（严禁覆盖或删除）

---

## 1. 确认基线视觉稿（Golden References）

以下 4 张整页视觉稿已获确认，作为本项目后续所有切图、Prefab 组装、页面改版与验收对比的**唯一视觉真相源**：

| 页面 | 参考图路径 | 视觉焦点与核心约束 |
|---|---|---|
| 主农场界面 | `docs/ui-redesign/mockups/01_main_farm.jpg` | 上方 ≥28% 蓝天白云呼吸区；单行木质顶栏（避让微信胶囊）；左上垂挂式木牌切图；单排 6 大格木签；3×4 灵田；右下悬浮三圆钮 + 羊皮纸种子托盘 + 统一雕刻杉木 5 格底栏 |
| 集市滑出抽屉 | `docs/ui-redesign/mockups/02_market_drawer.jpg` | 手工田野手账风格：雕刻木框 + 铜钉 + 暖米羊皮纸内页 + 植物藤蔓分隔线 + 凹陷圆形水彩图标框 + 3D 微凸三色按钮（苔绿/晴蓝/暖金） |
| 灵谷镇界面 | `docs/ui-redesign/mockups/03_linggu_town.jpg` | 保留上方 ~26% 黄昏灯笼水乡夜景；半透暖羊皮纸木框卡片承载 G土匠灵土坊（3×2 土壤格）、陈芊芊/青禾圆框立绘奇遇卡、百草堂等高价商铺 |
| 剧情对话弹窗 | `docs/ui-redesign/mockups/04_story_dialog.jpg` | 吉卜力绘本风羊皮纸书页弹窗；左上出框角色水彩半身圆章 + 柿红木质名牌；宽裕留白与严格自动换行正文；木框羊皮纸分支选项 + 暖金「继续 ▸」按钮 |

---

## 2. 核心设计红线（长程任务防跑偏）

1. **禁止大面积 `Graphics.drawBox` 扁平灰白框**：所有主面板、抽屉、弹窗、卡片、按钮、顶栏胶囊、底栏托盘必须使用 `assets/resources/textures/ui_ghibli/` 下的真实 `cc.SpriteFrame`（九宫格 `SLICED` 或 `SIMPLE`），`Graphics` 仅允许用于极细微的遮罩、阴影辅助或动态进度条填充。
2. **禁止顶部/底部多层横条堆叠**：
   - 顶部严格控制为 **1 行轻量木质 HUD** + **左上垂挂式区域木牌**（绝不铺满整行遮挡蓝天）。
   - 6 大格切换严格控制为 **单排 6 枚木签**（高度 ≤ 36px）。
   - 底部严格控制为 **种子托盘与悬浮三圆钮同行** + **1 条统一杉木底栏**，不再出现 4 排堆叠横条。
3. **100% 保留核心玩法与数值层**：严禁修改 `GameData.ts`、`StoryData.ts`、`GameState.ts` 的数值与状态机逻辑；所有显示字段（3 地图：`山海喵谷 / 灵谷镇 / 城南水田`；5 底栏：`集市 / 工坊 / 灵兽 / 建设 / 目标`；资源：`金币 / Lv+XP / 天数天气 / 倍速+音效+菜单`）严格绑定真实 `GameState.S`。
4. **必须修复的 4 项实测缺陷**：
   - `PlotCard` 构造期默认隐藏 `waterIcon / fertBadge / pestBadge / timePill / readyBadge / progBar`，根治城南水田初始角标脏显。
   - `StoryDialogUI` 正文 `Label` 强制 `overflow = RESIZE_HEIGHT`、`enableWrapText = true`，固定内边距宽度（`cw - 72`），根治横向溢出。
   - 非 9:16 矮屏/宽屏下根据真实 `visibleH` 动态缩放/收紧地块高度与间距，保证第 4 排地块不压底栏、`ChengnanHdr` 不压顶栏。
   - 彻底消除 v1 的 6 排横条堆叠。

---

## 3. 配套项目 UI SKILL

为锁定规范并在跨会话/长程开发中防止风格漂移，已建立项目级 UI Skill：
- 技能目录：`.agents/skills/shanhai-meow-ghibli-ui/`
- 包含主规范 `SKILL.md`、配色排版 `references/palette-and-typography.md`、布局与九宫格映射 `references/layout-and-slice-map.md`，以及 `assets/` 下 4 张锁定参考图。
