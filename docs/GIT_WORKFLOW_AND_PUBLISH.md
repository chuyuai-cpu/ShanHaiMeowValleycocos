# Git 分支管理与 Web 预览发布记录

## 1. 仓库分工

| 用途 | 远程仓库 | 说明 |
| --- | --- | --- |
| 源码与设计资料备份 | `chuyuai-cpu/ShanHaiMeowValleycocos` | 主工程 `assets/`、`docs/`、`CHANGELOG.md` 等全部源文件（`.gitignore` 排除 `build/`、`library/`、`temp/` 等） |
| GitHub Pages 网页预览 | `chuyuai-cpu/ShanHaiMeowValleywebpreview` | 仅存放 Cocos Creator 构建生成的 `web-mobile` 静态产物与 `.nojekyll` |

## 2. 分支策略与当前基线

- `backup/ui-v1`（提交 `58ed23b`）：**原版 UI 完整备份分支，严禁删除或覆盖**。
- `main`：当前主开发分支，包含吉卜力治愈水彩风 UI 重制 v2 源码、26 张新 UI 切图（`ui_ghibli/`）、12 张原画（`ghibli/`）、`docs/ui-redesign/` 设计规范与验收截图。
- 说明：`.agents/` 目录当前在 `.gitignore` 中被忽略；若需同步备份项目级 UI Skill（`.agents/skills/shanhai-meow-ghibli-ui/`），可将其镜像至 `docs/` 或在 `.gitignore` 中为 `.agents/skills/` 添加例外规则。

## 3. 报错排查记录：GitHub `GH007` 邮箱隐私拦截

### 报错原文
```text
remote: error: GH007: Your push would publish a private email address.
remote: You can make your email public or disable this protection by visiting GitHub Settings -> Emails
To chuyuai-cpu/ShanHaiMeowValleywebpreview.git
 ! [remote rejected] main -> main (push declined due to email privacy restrictions)
```

### 原因
GitHub 账号开启了 **Keep my email addresses private**（隐私邮箱保护）和 **Block command line pushes that expose my email**（阻止命令行推送暴露私有邮箱），而本地 Git 提交作者（`user.email`）使用的是私有邮箱地址，因此两个仓库（`ShanHaiMeowValleycocos` 和 `ShanHaiMeowValleywebpreview`）在推送时都会被 GitHub 拒绝。

### 解决方法（二选一）

**方案 A（推荐，保护隐私邮箱）：改用 GitHub 提供的 `noreply` 邮箱**
1. 打开 GitHub **Settings → Emails**，复制页面上显示的 `noreply` 邮箱（格式类似 `12345678+chuyuai-cpu@users.noreply.github.com`）。
2. 在本机终端将全局提交邮箱替换为该地址（以后所有提交都不会再触发 `GH007`）：
   ```bash
   git config --global user.email "你的noreply邮箱@users.noreply.github.com"
   ```
3. 重写刚才尚未推送成功的最新提交作者信息并推送：
   ```bash
   # 1) 推送源码备份仓库
   cd /Users/mac/Documents/Pink/ShanHaiMeowValleycocos
   git commit --amend --reset-author --no-edit
   git push origin main

   # 2) 推送 Web 预览仓库
   cd /Users/mac/Documents/Pink/ShanHaiMeowValleycocos/build/web-mobile
   git commit --amend --reset-author --no-edit
   git push -u origin main --force
   ```

**方案 B（临时快速放行）**
1. 打开 GitHub **Settings → Emails**。
2. 取消勾选 **Block command line pushes that expose my email**。
3. 直接重新执行 `git push`（两个仓库均会通过）。

## 4. 后续每次更新 Web 预览的标准步骤

1. 在 Cocos Creator 中构建 `web-mobile`（产物目录：`build/web-mobile`）。
2. 确认根目录存在 `.nojekyll`（防止 GitHub Pages 忽略 `_` 开头文件）。
3. 推送 `build/web-mobile` 至 `ShanHaiMeowValleywebpreview` 的 `main` 分支。
4. 在 `ShanHaiMeowValleywebpreview` 的 **Settings → Pages** 确认 Source 指向 `main` 分支根目录即可在线预览。
