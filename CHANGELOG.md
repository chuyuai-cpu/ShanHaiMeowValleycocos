# 更新日志

## 2026-12-18 · 吉卜力治愈水彩风 UI 重制 v2 & Web 预览发布
- **视觉规范与技能归档**：
  - 归档整页视觉设计稿（主农场、集市抽屉、灵谷镇、剧情弹窗）、色彩/排版规范与验收截图至 `docs/ui-redesign/`。
  - 建立项目级 UI Skill `.agents/skills/shanhai-meow-ghibli-ui/`（含规范文档与 4 张锚点参考图），锁定后续长程迭代质量。
- **美术资源与 9-Slice 导入**：
  - 新增 `assets/resources/textures/ghibli/` 12 张吉卜力场景/地块/作物原画。
  - 新增 `assets/resources/textures/ui_ghibli/` 26 张独立 UI 切图（13 张 9-Slice 可拉伸木质/羊皮纸面板与立体按钮 + 13 张圆钮、操作球、底栏手绘图标与角色立绘），全部导入为 `cc.SpriteFrame`。
- **UI 表现层重构与 4 项缺陷修复**：
  - 重构 `UIHelper.ts`（增加 `UIArt`、`preloadUIArt()`、`applyPanelSprite`、9-Slice 立体按钮与圆木按钮）、`PlotCard.ts`、`StoryDialogUI.ts`、`PanelController.ts`、`TownStageUI.ts`、`Main.ts`、`ValleyBackground.ts`。
  - 修复城南水田初始角标脏显（`dirtyCount = 0 / 36`）、剧情文本横向溢出不换行、非 9:16 短屏重叠、以及顶部/底部横条堆叠问题。
  - 调整 `PanelController.ts` 抽屉层级，确保一体化雪松木底栏始终位于遮罩之上。
- **构建与发布文档**：
  - 新增 `docs/GIT_WORKFLOW_AND_PUBLISH.md`，记录分支策略（保留 `backup/ui-v1` 原版备份）、双仓库发布流程及 GitHub `GH007` 邮箱隐私拦截解决方案。

## 2026-12-18 · 竖屏手机版与治愈系视听重制
- **竖屏适配**：工程分辨率调整为 `720×1280`（`fitWidth: true`），新增 `AdaptManager.ts` 实现微信小游戏胶囊按钮与全面屏安全区避让，桌面横屏预览自动采用 `SHOW_ALL` 居中适配。
- **界面重构**：
  - 主舞台改为顶部两行 HUD + 中部全宽灵田（旱地 3×4 大格、水田 6×6）+ 底部选种/快捷操作 + 5 页签上滑抽屉面板（`PanelController`）。
  - 重绘 31 张 SVG 图标为透明底 `256×256` PNG 并强制 `Sprite.SizeMode.CUSTOM`，修复白块遮挡问题。
  - 修复 `PlotCard` 虫害角标初始误显、倒计时胶囊对比度、以及未解锁按钮无法弹出解锁提示的问题。
- **视听升级**：
  - 新增 `ValleyBackground.ts`（晴/阴/雨动态天气远山云海与粒子）与 `FXLayer.ts`（花瓣爆裂、飞金币、彩纸、灵兽/伙伴气泡）。
  - 重制 `AudioManager.ts` 为低通滤波五声音阶合成音效，并新增可开关的治愈系背景音乐。
- **稳定性与内存**：修复 `removeAllChildren()` 未销毁节点泄漏、同页签重建滚动条跳回顶部、双女主第 4 幕剧情同时触发覆盖及当康寻宝未标记面板脏状态等问题。
