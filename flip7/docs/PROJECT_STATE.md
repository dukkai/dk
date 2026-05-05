# Project State

更新时间：2026-05-05

## 1. 可确定的项目目标

- 做一个 Flip 7 桌游的非官方网页版复刻。
- 目标体验是可直接游玩的单页网页游戏，而不是规则说明页或静态展示页。
- 玩家主视角固定在牌桌下方，右侧是牌局信息、分数和日志。
- 支持本地玩家和机器人 AI 对手。
- 使用用户准备的正式卡牌 PNG 资源替换临时卡牌资源。
- 强化特殊事件、抽牌、停牌结算、胜负结算等关键反馈。

## 2. 可确定的玩法规则

以下内容来自当前 `app.js` 与页面规则文案，规则来源准确性仍可后续复核。

- 数字牌：0 到 12。0 有 1 张，1 有 1 张，2 有 2 张，以此类推到 12 有 12 张。
- 修饰牌：`+2`、`+4`、`+6`、`+8`、`+10`、`x2` 各 1 张。
- 行动牌：Freeze、Flip Three、Second Chance 各 3 张。
- 抽到重复数字会爆牌，本轮计 0 分。
- 如果已有 Second Chance，第一次重复数字会消耗 Second Chance，并丢弃 Second Chance 与重复数字。
- 凑齐 7 个不同数字会触发 Flip 7，本轮结束并获得 15 分奖励。
- Freeze 会让目标立刻停牌结算。
- Flip Three 会让目标最多连续翻 3 张，行动牌在 Flip Three 结束后再处理。
- 计分逻辑：数字牌合计先乘 `x2`，再加加分修饰牌和 Flip 7 奖励。
- 如果有人达到目标分且单独最高，游戏结束；如果最高分并列且达到目标分，继续游戏。

## 3. 技术栈

- 静态网页。
- HTML：`index.html`
- CSS：`styles.css`
- JavaScript：`app.js`
- 无 package.json、无框架、无构建工具。
- 可直接打开 `index.html` 运行；是否需要本地服务器取决于浏览器对本地资源加载的限制，当前代码使用相对路径图片。

## 4. 当前目录结构

```text
.
├── AGENTS.md
├── app.js
├── index.html
├── styles.css
├── assets/
│   └── cards/
│       ├── 00_zero.png
│       ├── 01_one.png
│       ├── ...
│       ├── 21_second_chance.png
│       └── 22_card_back.png
└── docs/
    ├── PROJECT_STATE.md
    ├── FEEDBACK_BACKLOG.md
    └── NEXT_SESSION_PROMPT.md
```

`.chrome-profile/` 也存在于本地目录中，可能来自浏览器测试，是否应纳入版本管理待确认。

## 5. 从代码确认的已实现功能

- 牌桌设置页：目标分输入、席位编辑、机器人开关、添加/移除席位。
- 席位数量限制：3 到 8 人。
- 牌库构建、洗牌、回合开始、轮转、发初始牌。
- 本地玩家可要牌、停牌、下一回合。
- 机器人 AI 会根据当前分数、唯一数字数量和爆牌风险决定要牌或停牌。
- 行动牌目标选择：本地玩家弹出目标选择层；机器人自动选目标。
- Second Chance、Freeze、Flip Three、爆牌、Flip 7 的主逻辑已实现。
- 右侧面板显示分数排行和牌局日志。
- 玩家主视角固定在底部区域，手牌完整显示并自适应缩放。
- 对手区域采用紧凑信息卡，人数大于 6 时启用更紧凑的 `many-opponents` 布局。
- 对手默认不展示完整手牌；悬停对手 UI 框时用全局浮框展示该对手所有手牌，常驻的“悬停查看手牌”提示文本已移除。
- 对手抽牌有局部短暂展示动效。
- 玩家抽牌有牌背翻牌动效，使用 `assets/cards/22_card_back.png`；玩家抽牌会先播动画，再把牌交给规则结算并显示后续目标选择或特殊事件。
- 特殊事件有全屏牌效反馈，并通过 effect id 避免同一动效重复重建播放。
- 停牌/回合结算采用分数 UI 动效：计分块放大、本轮分递减、总分递增。
- 游戏胜利/失败有全屏结算层。
- 重新开局按钮会清理结算层与相关计时器。
- `drawCard()` 会清理 `bustDuplicate`，避免上一轮重复爆牌标记污染下一轮同一张卡。

## 6. 最近一次可确认的验证

- `node --check app.js` 通过。
- `styles.css` 大括号数量校验平衡。
- 确认 `assets/cards/22_card_back.png` 存在。
- 确认 `opponent-hand-popover`、`event-bank`、旧的停牌全屏事件标记未被 `rg` 检出。
- git 状态无法确认：当前环境中 `git` 命令不可用。

## 7. 不确定或待确认事项

- 官方规则细节是否完全准确：待确认。
- 早期上网查到的具体来源链接在当前上下文中不可完整恢复：待确认。
- 当前中文文本在浏览器中是否全部正常显示：待确认。PowerShell 读取时出现乱码，可能只是终端编码问题。
- 最新 UI 改动后的真实浏览器截图验证：待确认。
- 8 人局在不同窗口尺寸下是否完全无重叠：待确认。
- 所有卡牌图片是否与对应规则牌一一匹配且美术无缺失：待确认。
- `.chrome-profile/` 是否需要忽略或删除：待确认。

## 8. 当前最容易改坏的模块

- 回合队列与状态机：`runQueue()`、`handleOperation()`、`pending`、`phase`、`current`、`activeEffect` 之间耦合很强，容易出现回合卡住、连续执行或结算时机错误。
- 行动牌流程：`resolveActionCard()`、`requestTarget()`、`applyActionCard()`、Flip Three 的 `held` 暂存逻辑容易影响目标选择、连续抽牌和后续行动牌处理顺序。
- 爆牌与 Second Chance：`receiveNumberCard()`、`consumeSecondChance()`、`drawCard()` 会影响重复数字、弃牌、横线标记和本轮计分。
- 动效与渲染：`queueEffect()`、`renderEventEffect()`、`queueLocalDrawEffect()`、`markTransientEffectsRendered()` 依赖 DOM 重建时机，容易重新引入重复播放问题。
- 停牌计分动画：`startScoreBankAnimations()`、`getScoreDisplay()` 与真实 `player.total`、`player.roundScore` 同步，容易出现显示值和真实值短暂不一致。
- 玩家/对手布局：`.players-grid`、`.opponents-zone`、`.hero-zone`、`.hero-player`、`.many-opponents` 是避免 UI 重叠的关键区域。

## 9. 下一轮最适合继续推进的 3 个任务

1. 做浏览器视觉 QA：覆盖 3 人、4 人、8 人，确认对手区域不挤压玩家区域，抽牌、特殊牌效、停牌入账、结算重新开局都不重复、不遮挡。
2. 复核规则与 AI 策略：把当前实现逐条对照可确认的 Flip 7 规则；机器人当前是启发式策略，若要调整应先说明依据。
3. 做资源与文案体检：逐张确认 `assets/cards/` 映射是否正确，检查浏览器内中文显示是否正常，发现错配或编码问题再小范围修复。
