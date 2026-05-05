# Flip 7 Web Game Agent Notes

本仓库是一个非官方 Flip 7 网页版复刻原型。后续接手时请先阅读：

- `docs/PROJECT_STATE.md`
- `docs/FEEDBACK_BACKLOG.md`
- `docs/NEXT_SESSION_PROMPT.md`

## 工作边界

- 不要在未确认需求时继续扩大玩法或大改架构。
- 当前实现是静态网页：`index.html`、`styles.css`、`app.js`，没有构建步骤。
- 优先保持纯 HTML/CSS/原生 JavaScript 结构，除非用户明确要求引入框架。
- 用户已经提供正式卡牌 PNG，资源在 `assets/cards/`。
- 修改 UI 后要特别检查玩家底部操作区是否被对手区域挤压或遮挡。
- 修改动效后要特别检查是否因为 `render()` 重建 DOM 导致同一动效重复播放。
- 修改规则后要标明依据；若不能从当前代码或已知上下文确认，写“待确认”。

## 验证建议

- 基础静态检查：`node --check app.js`
- 浏览器验证：直接打开 `index.html`，或在本地静态服务器中测试。
- 重点场景：3 人、4 人、8 人；玩家要牌/停牌；对手摸牌；Freeze、Flip Three、Second Chance、爆牌、Flip 7；结算后重新开局。

## 当前环境备注

- 本次状态重建时，PowerShell 中 `git` 命令不可用，无法确认 git status/diff。
- PowerShell 读取部分中文源文件时会显示乱码，是否只是终端编码问题待确认。
