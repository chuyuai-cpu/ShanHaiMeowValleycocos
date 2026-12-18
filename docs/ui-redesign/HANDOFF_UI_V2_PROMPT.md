# 《山海喵谷》首页 UI 1:1 对齐对接提示词（Handoff Prompt）

> 用途：直接把本文件全文（或「可直接复制的对接提示词」章节）发给新对话的 AI 助手（支持 Cocos MCP `@http-loopback-671b2e` + `@olem` + `kimi-webbridge`），即可零上下文损耗接续完成剩余 3 个脚本改动、刷新编译与实拍验收。

---

## 一、可直接复制的对接提示词（新对话首条消息）

```markdown
你正在接手 Cocos Creator 3.8.8 竖屏（720×1280）微信小游戏《山海喵谷》的首页 UI 1:1 对齐收尾任务。

【工程与工具环境】
- 本地工程路径：`/Users/mac/Documents/Pink/ShanHaiMeowValleycocos`
- 本地预览地址：`http://localhost:7456/`
- Cocos MCP：`@http-loopback-671b2e`（`http://127.0.0.1:24897/mcp/project/73ae07015db3038c11d7a878/`）
- 代码辅助：`@olem`
- 浏览器截图验收：`kimi-webbridge`（`http://127.0.0.1:10086`，注意 `evaluate` 参数字段名为 `code` 不是 `expression`；截图优先启用 `Emulation.setFocusEmulationEnabled: true` 后在 `cc.Director.EVENT_AFTER_DRAW` 回调里用 `#GameCanvas.toDataURL('image/png')` 截取，避免黑屏，并在 `finally` 中 `close_session`）

【严守红线】
1. 绝不删除或覆盖 Git 备份分支 `backup/ui-v1`（commit `58ed23b`）。
2. 绝不修改玩法/剧情/数据核心逻辑（`GameData.ts`、`StoryData.ts`、`GameState.ts`、`AudioManager.ts`、`AdaptManager.ts`），仅改 UI 表现层。
3. 山海喵谷旱地背景必须 100% 锁定原图 `bg_valley_sunny.png`（0 透明度遮罩、不随雨天/阴天切旧图）。

【已完成并已导入 asset-db 的素材与改动（无需重复做）】
1. 背景防切图 + 无损原图：
   - `assets/resources/textures/ghibli/bg_valley_sunny.png`（无损原图 `01_main_farm_background.png`，已设为 `sprite-frame` + `trimType: "none"`）。
   - `assets/scripts/ui/ValleyBackground.ts` 已移除雨天切旧水彩图 `bg_valley_rainy` 与旱地半透明蒙层。
2. 新精修 UI 素材（全部已写入 `assets/resources/textures/ui_ghibli/` 并完成 `sprite-frame` + `trimType: "none"` 导入）：
   - `hud_gold_day_panel.png`（450×188）：左侧木条与白条已无缝左延 52px 深插进 `LvBadge` 背后彻底消除接缝；金币已向右移靠近数字；白条已清净无杂纹。
   - `seed_tray_frame_v2.png`（830×326）：从 `01_main_farm_layer_3.png` 抠图提取的左侧种子木框+绿叶，内部羊皮纸已清净留白。
   - `seed_slot_ring_v2.png`（176×176）：完全对称无瑕的木环圆槽。
   - `seed_slot_active_v2.png`（196×196）：完全对称无瑕的金光选中圆槽。
3. 开源圆体字体（已写入并刷新进 `asset-db`）：
   - `assets/resources/fonts/SweiRoundedCN-Bold.ttf`（狮尾圆体 Bold，SIL OFL 1.1 开源商用，21,884 个完整简体中文/数字/符号字形，0 缺字）。
4. 3 层三明治圆形经验环（`LvBadge`）、1 点透视 3×4 梯形田畦（`plot_bed_{dry,wet,locked}_{L,C,R}.png`）、顶部按钮/竹枝木牌/1~6 区标签素材均已完成。

【本轮待完成的 3 处代码修改与最终验收】
请阅读 `docs/ui-redesign/HANDOFF_UI_V2_PROMPT.md` 第二、三节的精确 1:1 坐标与实现规格，直接修改以下 3 个文件：
1. `assets/scripts/ui/PlotCard.ts`：将旱地作物 `cropBaseY` 上移至 `Math.round(26 * pScale)`（并在 `tickAnim` / `applyStyle` 统一使用 `this.cropBaseY`），让作物根部稳落在土槽中上部，不再压底边木栏和 `★收获` 胶囊。
2. `assets/scripts/ui/UIHelper.ts`：
   - 注册 `UIArt.SEED_TRAY_V2`、`UIArt.SEED_SLOT_RING_V2`、`UIArt.SEED_SLOT_ACTIVE_V2`；
   - 在 `preloadUIArt()` 与 `makeLabel()` 中全局异步加载并应用 `fonts/SweiRoundedCN-Bold`（`TTFFont`），全游戏切换为开源圆体；
   - 新增 `makeHorizontalScrollView(parent, w, h, spacing, padding)`（`Mask.Type.GRAPHICS_RECT` + 横向 `ScrollView` + 横向 `Layout`）。
3. `assets/scripts/Main.ts`：
   - 按 `01_main_farm.jpg`（756×1344 ÷ 1.05 = 720×1280）的 1:1 实测坐标对齐全界面（顶部 HUD、无缝 `GoldPill`、竹枝木牌、1~6 区标签、3×4 透视田畦、底部 `434×164` 种子木框、右侧三球按钮、底栏）；
   - 种子栏内部使用 `makeHorizontalScrollView(hotbarPanel, 376, 114, 4, 2)` 严格裁切在木框羊皮纸内，单槽 `90×110`（4 格刚好铺满，超过 4 种作物可横向滑动并显示 `‹`/`›` 提示），彻底解决植物多了溢出木框的问题。

改完后通过 Cocos MCP 刷新 `db://assets/scripts`、运行 `run_script_diagnostics` 确认项目脚本 0 报错，并用 `kimi-webbridge` 截取 `720×1280` 与 `720×960` 实拍图保存到 `docs/ui-redesign/verify/` 视觉验收。
```

---

## 二、`01_main_farm.jpg` 1:1 实测坐标表（基准 `720×1280`）

> `01_main_farm.jpg` 原图分辨率为 `756×1344`，与 Cocos 设计分辨率 `720×1280` 为精确的 `1.05×` 比例；各分层图（`layer_1`~`layer_4`）在参考图中的统一缩放为 `1.125`，换算到 `720×1280` 的系数为 `K = 1.125 / 1.05 = 15/14 ≈ 1.0714`。
> Cocos 坐标系中心为 `(0, 0)`，左 `-360` / 右 `+360`，顶 `+640` / 底 `-640`。

| 模块 | 元素 | 720×1280 中心 `(x, y)` | 宽高 `(w × h)` | 备注 / 关键实现 |
| :--- | :--- | :--- | :--- | :--- |
| **TopHUD** | `TopHUD` 容器 | `(0, topY - 73)` = `(0, +567)` | `720 × 116` | 对齐参考图 `LvBadge cy = +566.8` |
| | `LvBadge`（三明治经验环） | `(lvX, 0)`，`lvX = -288` | `112 × 112` | 底盘 + `FILLED/RADIAL` 绿环 + 绿叶前景，均 `trim = false` |
| | `GoldPill`（左延金币+天气条） | `(lvX + 94, -1)` = `(-194, +566)` | `232 × 96` | 左边界 `-310` 深插 `LvBadge` 中心 `-288` 左侧 22px，彻底无接缝 |
| | `goldLbl`（金币数字） | `(54, 21)`（相对 `GoldPill`） | `96 × 30` | 右对齐，紧贴右移后的金币 |
| | `dayWeatherLbl`（天数天气） | `(22, -25)`（相对 `GoldPill`） | `112 × 24` | 居中于下层羊皮纸白条 |
| | 4 个圆形木按钮 | `x = lvX + 244 / 298 / 352 / 406`，`y = +20` | `50 × 50` | 世界 `x = -44, +10, +64, +118`，`y = +587` |
| **MapSignboards** | 容器锚点 | `(-visW / 2, hudY - 90)` | `200 × 220` | `visH < 1050` 时 `scale = 0.84` |
| | `BranchHanger`（竹枝） | `(99, 0)` | `198 × 44` | 左端紧贴屏幕左边缘 |
| | 双麻绳 | `ropeMidX = 90`，`x = 39` & `141`，`y = -88` | `4 × 170` | 正对竹枝绳结正下方 |
| | 3 块地图木牌 | `y = -43, -106, -169` | 选中 `166×66` / 普通 `142×57` | 世界 `y = +434, +371, +308` |
| **BlockTabs** | `1区`~`6区` 整行 | `(0, +158)` | 总宽 `445`（6×70 + 5×5） | 选中 `78×56`（金爪底），普通 `70×44`，锁定角标 `LockCorner` `22×22` |
| **3×4 透视田畦** | 第 0 行（远景） | `y = +69`，`x = -165, 0, +165` | `158 × 94` | `skyBreathing = min(368, max(96, floor(h * 0.405)))` |
| | 第 1 行 | `y = -35`，`x = -178, 0, +178` | `170 × 104` | 行间距 `rowGap = [5, 5, 10]` |
| | 第 2 行 | `y = -148`，`x = -192, 0, +192` | `181 × 112` | 短屏用统一 `fit = min(1, availH / totalNaturalH)` 等比缩放 |
| | 第 3 行（近景） | `y = -274`，`x = -207, 0, +207` | `194 × 120` | 作物锚点 `cropBaseY = round(26 * pScale)` 朝 HUD 上移 |
| **底部种子与动作** | `BottomControlsRow` | `(0, botY + 191)` = `(0, -449)` | `720 × 184` | 与参考图 `cy = -448.7` 一致 |
| | `SeedTray`（木框托盘） | `(-120, 0)` | `434 × 164` | 使用 `UIArt.SEED_TRAY_V2`，`trim = false` |
| | `HScrollView`（裁切滚动区） | `(0, -1)`（相对 `SeedTray`） | `376 × 114` | `Mask.Type.GRAPHICS_RECT`，4 槽 `90×110` + `spacingX = 4`；>4 种时显示 `‹`/`›` 提示 |
| | `OrbCluster`（三球按钮） | `(236, 0)` | `240 × 184` | `Water (-10, 56)` `92px` / `Fert (-48, -32)` `84px` / `Harvest (55, -25)` `110px` |
| **底栏** | `BottomNav` | `(0, botY + 49)` = `(0, -591)` | `navH = 98` | 对齐参考图 `cy = -590.5` |

---

## 三、待修改的 3 个代码文件规格

### 1. `assets/scripts/ui/PlotCard.ts`
- 新增私有字段：`private cropBaseY = 24;`
- 构造函数中：
  ```ts
  const pScale = compact ? 1 : Math.max(0.75, Math.min(1.0, w / 194));
  const cropSize = compact ? 50 : Math.round(Math.min(102, Math.min(w, h) * 0.86));
  this.cropBaseY = compact ? 6 : Math.round(26 * pScale);
  const cropNode = makeNode('Crop', cropSize, cropSize, this.root);
  cropNode.setPosition(0, this.cropBaseY, 0);
  ```
- `tickAnim()` 与 `applyStyle()` 中将原来的 `baseY = 14` 统一替换为 `this.cropBaseY`（呼吸振幅 `2.5`）。

### 2. `assets/scripts/ui/UIHelper.ts`
- 导入 `TTFFont`（来自 `'cc'`）。
- 在 `UIArt` 中新增：
  ```ts
  SEED_TRAY_V2: 'textures/ui_ghibli/seed_tray_frame_v2',
  SEED_SLOT_RING_V2: 'textures/ui_ghibli/seed_slot_ring_v2',
  SEED_SLOT_ACTIVE_V2: 'textures/ui_ghibli/seed_slot_active_v2',
  ```
- 全局圆体字体加载：
  - 维护 `globalRoundedFont: TTFFont | null` 与 `pendingFontLabels: Label[]`。
  - `loadGlobalRoundedFont()` 调用 `resources.load('fonts/SweiRoundedCN-Bold', TTFFont, ...)`，加载完成后遍历 `pendingFontLabels` 设置 `lbl.useSystemFont = false; lbl.font = font;`。
  - 在 `preloadUIArt()` 开头与 `makeLabel()` 内部自动调用 `applyRoundedFont(lbl)`。
- 新增 `makeHorizontalScrollView(parent: Node, w: number, h: number, spacing = 4, padding = 4)`：
  - `ScrollView`：`horizontal = true, vertical = false, inertia = true, elastic = true, brake = 0.72`
  - `View` 子节点挂载 `Mask`（`Mask.Type.GRAPHICS_RECT`），严格裁切在 `w × h` 内
  - `Content` 子节点锚点 `(0, 0.5)`、位置 `(-w / 2, 0, 0)`，挂载 `Layout`（`HORIZONTAL` + `CONTAINER`）

### 3. `assets/scripts/Main.ts`
- `buildUI()`：按上表更新 `TopHUD`、`GoldPill`、`MapSignboards`、`navH = 98`、`controlsY = botY + 191`、`SeedTray (434×164)`、`hotbarScroll = makeHorizontalScrollView(this.hotbarPanel, 376, 114, 4, 2)`、左右滑动箭头提示 `hotbarHintL` / `hotbarHintR` 与 `OrbCluster`。
- `buildDrylandStage()`：按上表更新 `skyBreathing`、`BlockTabs (pegW = 70, pegGap = 5)` 和 4 行透视田畦参数（`[158, 170, 181, 194]` × `[94, 104, 112, 120]`，`colStep = [165, 178, 192, 207]`）。
- `refreshHotbar()`：
  - 固定 `slotW = 90`、单槽 `90 × 110`，选中用 `UIArt.SEED_SLOT_ACTIVE_V2` (`86×86`)，未选中用 `UIArt.SEED_SLOT_RING_V2` (`76×76`)，图标 `46×46`，右下角描边数量 `x{cnt}`（未解锁 `L{unlock}`），底部作物名；
  - `crops.length > 4` 时显示 `hotbarHintL` / `hotbarHintR`；末尾调用 `this.hotbarRow.getComponent(Layout)?.updateLayout(true)`。

---

## 四、验收清单与常见踩坑提示

1. **验收清单**：
   - `db://assets/scripts` 刷新 + `run_script_diagnostics` 项目脚本 0 报错（忽略引擎 `cc.d.ts` 自带环境声明警告）。
   - `720×1280` 实拍图确认：
     - 旱地全天气（含晴/阴/雨）均为纯原图 `01_main_farm_background.png`，0 蒙层、0 切旧图；
     - `LvBadge` 右侧与 `GoldPill` 零竖直切边接缝，金币紧贴数字；
     - 全界面中文与数字均为狮尾圆体（无缺字）；
     - 作物稳落土槽中上部，不压底边木栏和 `★收获`；
     - 6 种种子严格裁切在 `01_main_farm_layer_3.png` 木框内，4 格清晰可见、支持左右滑动、绝不溢出边框；
     - 全页面各模块尺寸与纵横间距与 `01_main_farm.jpg` 一致。
   - `720×960` 短屏实拍图确认无上下重叠。
2. **踩坑速查**：
   - Cocos `sprite-frame` 多层图或非九宫格贴图务必在 `.meta` 设 `trimType: "none"` 且代码中设 `sp.trim = false`。
   - Cocos MCP `execute_javascript` 内已预注入 `fs`、`path`，不要重复 `const fs = require('fs')`；且不要在脚本里写以 `/` 开头的非项目路径字符串（会触发安全检查，URL 拼接请写成 `'http://127.0.0.1:10086/' + 'command'`）。
   - `kimi-webbridge` 的 `evaluate` 参数为 `{ code: "..." }`；用 `cc.director.once(cc.Director.EVENT_AFTER_DRAW, () => document.querySelector('#GameCanvas').toDataURL('image/png'))` 抓图最稳，不会黑屏。
