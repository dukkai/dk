# Next Session Prompt

你正在接手 `C:\Users\du\Documents\Codex\2026-05-04\flip7`。

请先阅读：

- `AGENTS.md`
- `docs/PROJECT_STATE.md`
- `docs/FEEDBACK_BACKLOG.md`

当前任务背景：

- 这是一个 Flip 7 桌游的非官方网页版复刻。
- 技术栈是纯静态 HTML/CSS/原生 JavaScript，无构建工具。
- 主要文件是 `index.html`、`styles.css`、`app.js`。
- 正式牌面资源在 `assets/cards/`，牌背为 `assets/cards/22_card_back.png`。
- 用户最近要求先做“压缩后项目状态重建”，不要继续开发新功能或大改代码。

继续推进前请先做：

1. 读取当前文件和 git 状态。如果当前环境仍无法使用 git，请明确说明。
2. 运行 `node --check app.js`。
3. 如果要做 UI 或动效改动，先用浏览器验证当前状态，重点看 8 人局、玩家底部操作区、对手区域、结算后重新开局。

下一轮最适合推进的 3 个任务：

1. 做浏览器视觉 QA：3 人、4 人、8 人，确认对手区域不会和玩家区域重叠，抽牌/停牌/结算动效不重复、不遮挡。
2. 复核规则与 AI 策略：把当前实现和可确认的 Flip 7 规则逐条对照，标出差异；机器人策略如果要改，先给用户说明它目前是启发式。
3. 做资源与文案体检：逐张确认 `assets/cards/` 的映射是否正确，检查浏览器内中文是否正常显示，若有编码或图片错配再做小范围修复。
