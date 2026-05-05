const CARD_IMAGE_BASE = "assets/cards/";

const NUMBER_CARD_IMAGES = [
  "00_zero.png",
  "01_one.png",
  "02_two.png",
  "03_three.png",
  "04_four.png",
  "05_five.png",
  "06_six.png",
  "07_seven.png",
  "08_eight.png",
  "09_nine.png",
  "10_ten.png",
  "11_eleven.png",
  "12_twelve.png",
];

const MODIFIER_CARD_IMAGES = {
  x2: "13_x2.png",
  plus2: "14_plus_2.png",
  plus4: "15_plus_4.png",
  plus6: "16_plus_6.png",
  plus8: "17_plus_8.png",
  plus10: "18_plus_10.png",
};

const ACTION_CARD_IMAGES = {
  flip3: "19_flip_three.png",
  freeze: "20_freeze.png",
  second: "21_second_chance.png",
};

const CARD_BACK_IMAGE = `${CARD_IMAGE_BASE}22_card_back.png`;
const HERO_DRAW_DURATION = 1150;
const LOCAL_DRAW_DURATION = 1150;

const ACTION_LABELS = {
  freeze: "Freeze 冻结",
  flip3: "Flip Three 翻三张",
  second: "Second Chance 第二次机会",
};

const DEFAULT_SEATS = [
  { name: "你", isBot: false },
  { name: "北辰", isBot: true },
  { name: "青禾", isBot: true },
  { name: "星野", isBot: true },
];

const dom = {
  setupPanel: document.querySelector("#setupPanel"),
  setupForm: document.querySelector("#setupForm"),
  playerEditor: document.querySelector("#playerEditor"),
  targetScoreInput: document.querySelector("#targetScoreInput"),
  addPlayerBtn: document.querySelector("#addPlayerBtn"),
  resetBtn: document.querySelector("#resetBtn"),
  rulesBtn: document.querySelector("#rulesBtn"),
  rulesDialog: document.querySelector("#rulesDialog"),
  hud: document.querySelector("#hud"),
  roundValue: document.querySelector("#roundValue"),
  deckValue: document.querySelector("#deckValue"),
  targetValue: document.querySelector("#targetValue"),
  turnValue: document.querySelector("#turnValue"),
  tableWrap: document.querySelector("#tableWrap"),
  playersGrid: document.querySelector("#playersGrid"),
  scoreboard: document.querySelector("#scoreboard"),
  logList: document.querySelector("#logList"),
  targetLayer: document.querySelector("#targetLayer"),
  targetKicker: document.querySelector("#targetKicker"),
  targetTitle: document.querySelector("#targetTitle"),
  targetOptions: document.querySelector("#targetOptions"),
  opponentHoverLayer: document.querySelector("#opponentHoverLayer"),
  eventLayer: document.querySelector("#eventLayer"),
  settlementLayer: document.querySelector("#settlementLayer"),
};

let setupSeats = structuredClone(DEFAULT_SEATS);

let state = createEmptyState();

function createEmptyState() {
  return {
    started: false,
    phase: "setup",
    targetScore: 200,
    players: [],
    deck: [],
    discard: [],
    pending: [],
    round: 0,
    dealer: 0,
    current: 0,
    log: [],
    targetRequest: null,
    activeEffect: null,
    effectQueue: [],
    effectTimer: null,
    effectSequence: 0,
    heroDrawEffect: null,
    heroDrawTimer: null,
    drawLocked: false,
    localEffects: {},
    localEffectTimers: {},
    localEffectSequence: 0,
    scoreBankDisplays: {},
    scoreBankTimers: {},
    hoveredOpponentId: null,
    hoveredOpponentSignature: "",
    hoverHideTimer: null,
    botTimer: null,
    winnerIds: [],
    roundReason: "",
  };
}

function buildDeck() {
  const deck = [];
  let uid = 1;

  for (let value = 0; value <= 12; value += 1) {
    const count = value === 0 ? 1 : value;
    for (let copy = 0; copy < count; copy += 1) {
      deck.push({
        uid: `N-${value}-${copy}-${uid++}`,
        kind: "number",
        value,
        label: String(value),
      });
    }
  }

  [2, 4, 6, 8, 10].forEach((value) => {
    deck.push({
      uid: `M-plus-${value}-${uid++}`,
      kind: "modifier",
      modifier: "plus",
      value,
      label: `+${value}`,
    });
  });

  deck.push({
    uid: `M-x2-${uid++}`,
    kind: "modifier",
    modifier: "x2",
    value: 2,
    label: "x2",
  });

  ["freeze", "flip3", "second"].forEach((action) => {
    for (let copy = 0; copy < 3; copy += 1) {
      deck.push({
        uid: `A-${action}-${copy}-${uid++}`,
        kind: "action",
        action,
        label: ACTION_LABELS[action],
      });
    }
  });

  return deck;
}

function shuffle(cards) {
  const next = [...cards];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  return next;
}

function init() {
  renderSetup();
  wireEvents();
  render();
}

function wireEvents() {
  dom.setupForm.addEventListener("submit", (event) => {
    event.preventDefault();
    startGame();
  });

  dom.addPlayerBtn.addEventListener("click", () => {
    if (setupSeats.length >= 8) return;
    setupSeats.push({ name: `席位 ${setupSeats.length + 1}`, isBot: true });
    renderSetup();
  });

  dom.resetBtn.addEventListener("click", () => {
    clearBotTimer();
    clearEffectTimer();
    clearLocalEffectTimers();
    clearScoreBankTimers();
    state = createEmptyState();
    setupSeats = structuredClone(DEFAULT_SEATS);
    dom.targetScoreInput.value = "200";
    renderSetup();
    render();
  });

  dom.rulesBtn.addEventListener("click", () => {
    if (typeof dom.rulesDialog.showModal === "function") {
      dom.rulesDialog.showModal();
    }
  });

  dom.playersGrid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-turn-action]");
    if (!button) return;
    if (button.dataset.turnAction === "nextRound") {
      if (state.phase === "roundEnd") startRound();
      return;
    }
    if (!canHumanAct()) return;
    if (button.dataset.turnAction === "hit") {
      takeHit(state.current);
      return;
    }
    if (button.dataset.turnAction === "stay") {
      stayCurrentPlayer();
    }
  });

  dom.playersGrid.addEventListener("pointerover", (event) => {
    const panel = event.target.closest(".opponent-player[data-player-id]");
    if (!panel || !dom.playersGrid.contains(panel)) return;
    showOpponentHover(panel);
  });

  dom.playersGrid.addEventListener("pointermove", (event) => {
    if (state.hoveredOpponentId === null) return;
    const panel = event.target.closest(".opponent-player[data-player-id]");
    if (!panel || !dom.playersGrid.contains(panel)) return;
    positionOpponentHover(panel);
  });

  dom.playersGrid.addEventListener("pointerout", (event) => {
    const panel = event.target.closest(".opponent-player[data-player-id]");
    if (!panel) return;
    if (event.relatedTarget && panel.contains(event.relatedTarget)) return;
    scheduleOpponentHoverHide();
  });

  window.addEventListener("resize", hideOpponentHover);
  window.addEventListener("scroll", () => {
    if (state.hoveredOpponentId === null) return;
    const panel = dom.playersGrid.querySelector(`.opponent-player[data-player-id="${state.hoveredOpponentId}"]`);
    if (panel) positionOpponentHover(panel);
  });

  dom.settlementLayer.addEventListener("click", (event) => {
    const button = event.target.closest("[data-settlement-action]");
    if (!button) return;
    if (button.dataset.settlementAction === "new") {
      clearBotTimer();
      clearEffectTimer();
      clearLocalEffectTimers();
      clearScoreBankTimers();
      state = createEmptyState();
      setupSeats = structuredClone(DEFAULT_SEATS);
      dom.targetScoreInput.value = "200";
      dom.settlementLayer.hidden = true;
      dom.settlementLayer.innerHTML = "";
      dom.settlementLayer.dataset.settlementKey = "";
      renderSetup();
      render();
    }
  });
}

function renderSetup() {
  dom.playerEditor.innerHTML = setupSeats
    .map(
      (seat, index) => `
        <div class="player-row">
          <label class="field">
            <span>席位 ${index + 1}</span>
            <input type="text" data-seat-name="${index}" value="${escapeHtml(seat.name)}" maxlength="16" />
          </label>
          <label class="switch">
            <input type="checkbox" data-seat-bot="${index}" ${seat.isBot ? "checked" : ""} />
            <span>机器人</span>
          </label>
          <button class="secondary-button remove-seat" type="button" data-seat-remove="${index}" title="移除席位" ${
            setupSeats.length <= 3 ? "disabled" : ""
          }>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
          </button>
        </div>
      `,
    )
    .join("");

  dom.playerEditor.querySelectorAll("[data-seat-name]").forEach((input) => {
    input.addEventListener("input", () => {
      setupSeats[Number(input.dataset.seatName)].name = input.value;
    });
  });

  dom.playerEditor.querySelectorAll("[data-seat-bot]").forEach((input) => {
    input.addEventListener("change", () => {
      setupSeats[Number(input.dataset.seatBot)].isBot = input.checked;
    });
  });

  dom.playerEditor.querySelectorAll("[data-seat-remove]").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.seatRemove);
      if (setupSeats.length <= 3) return;
      setupSeats.splice(index, 1);
      renderSetup();
    });
  });
}

function startGame() {
  const target = clamp(Number(dom.targetScoreInput.value) || 200, 50, 500);
  setupSeats = setupSeats.slice(0, 8).map((seat, index) => ({
    name: (seat.name || `席位 ${index + 1}`).trim().slice(0, 16) || `席位 ${index + 1}`,
    isBot: Boolean(seat.isBot),
  }));

  state = createEmptyState();
  state.started = true;
  state.phase = "initial";
  state.targetScore = target;
  state.deck = shuffle(buildDeck());
  state.players = setupSeats.map((seat, index) => createPlayer(index, seat));
  state.dealer = state.players.length - 1;
  addLog("牌桌已开局。");
  startRound();
}

function createPlayer(index, seat) {
  return {
    id: index,
    name: seat.name,
    isBot: seat.isBot,
    total: 0,
    roundScore: 0,
    cards: [],
    actionCards: [],
    status: "active",
    secondChance: false,
    frozen: false,
    flip7Bonus: false,
  };
}

function startRound() {
  clearBotTimer();
  state.round += 1;
  state.phase = "initial";
  state.roundReason = "";
  state.winnerIds = [];
  state.pending = [];
  state.targetRequest = null;
  state.activeEffect = null;
  state.effectQueue = [];
  clearEffectTimer();
  clearLocalEffectTimers();
  clearScoreBankTimers();
  state.dealer = nextSeat(state.dealer);
  state.current = nextSeat(state.dealer);

  state.players.forEach((player) => {
    discardPlayerCards(player);
    player.status = "active";
    player.roundScore = 0;
    player.secondChance = false;
    player.frozen = false;
    player.flip7Bonus = false;
  });

  const dealOrder = orderedSeatsFrom(nextSeat(state.dealer));
  dealOrder.forEach((playerId) => {
    state.pending.push({ type: "draw", playerId, context: "initial" });
  });
  state.pending.push({ type: "finishInitial" });
  addLog(`第 ${state.round} 回合开始。${playerName(state.dealer)} 发牌。`);
  runQueue();
}

function discardPlayerCards(player) {
  if (player.cards.length || player.actionCards.length) {
    state.discard.push(...player.cards, ...player.actionCards);
  }
  player.cards = [];
  player.actionCards = [];
}

function orderedSeatsFrom(firstSeat) {
  return state.players.map((_, offset) => (firstSeat + offset) % state.players.length);
}

function nextSeat(seat) {
  return (seat + 1) % state.players.length;
}

function activePlayers() {
  return state.players.filter((player) => player.status === "active");
}

function queueEffect(effect) {
  const duration = Math.round((effect.duration ?? 1150) * 1.5);
  state.effectQueue.push({
    duration,
    tone: "neutral",
    ...effect,
    id: `effect-${++state.effectSequence}`,
    duration,
  });
  if (!state.activeEffect) {
    startNextEffect();
  }
}

function queueLocalDrawEffect(player, card, drawOptions, afterDraw) {
  if (!player || player.id === getHeroPlayerId()) return false;
  const key = String(player.id);
  if (state.localEffectTimers[key]) {
    window.clearTimeout(state.localEffectTimers[key]);
  }
  state.drawLocked = true;
  state.localEffects[key] = {
    id: `local-${++state.localEffectSequence}`,
    card,
    label: cardLogName(card),
    rendered: false,
  };
  state.localEffectTimers[key] = window.setTimeout(() => {
    if (state.localEffects[key]?.card?.uid !== card.uid) return;
    delete state.localEffects[key];
    delete state.localEffectTimers[key];
    state.drawLocked = false;
    state.pending.unshift({
      type: "completeDraw",
      playerId: player.id,
      card,
      drawOptions,
      afterDraw,
    });
    runQueue();
  }, LOCAL_DRAW_DURATION);
  return true;
}

function queueHeroDrawEffect(player, card, drawOptions, afterDraw) {
  if (!player || player.id !== getHeroPlayerId()) return false;
  if (state.heroDrawTimer) {
    window.clearTimeout(state.heroDrawTimer);
  }
  state.drawLocked = true;
  state.heroDrawEffect = {
    id: `hero-draw-${++state.localEffectSequence}`,
    card,
    label: cardLogName(card),
    rendered: false,
  };
  state.heroDrawTimer = window.setTimeout(() => {
    if (state.heroDrawEffect?.card?.uid === card.uid) {
      state.heroDrawEffect = null;
      state.heroDrawTimer = null;
      state.drawLocked = false;
      state.pending.unshift({
        type: "completeDraw",
        playerId: player.id,
        card,
        drawOptions,
        afterDraw,
      });
      runQueue();
    }
  }, HERO_DRAW_DURATION);
  return true;
}

function startNextEffect() {
  clearEffectTimer();
  const effect = state.effectQueue.shift();
  if (!effect) return;
  state.activeEffect = effect;
  render();
  state.effectTimer = window.setTimeout(() => {
    state.activeEffect = null;
    state.effectTimer = null;
    if (state.effectQueue.length) {
      startNextEffect();
      return;
    }
    maybeEndRound();
    runQueue();
  }, effect.duration);
}

function clearEffectTimer() {
  if (state.effectTimer) {
    window.clearTimeout(state.effectTimer);
    state.effectTimer = null;
  }
}

function clearLocalEffectTimers() {
  Object.values(state.localEffectTimers).forEach((timer) => window.clearTimeout(timer));
  state.localEffectTimers = {};
  state.localEffects = {};
  if (state.heroDrawTimer) {
    window.clearTimeout(state.heroDrawTimer);
    state.heroDrawTimer = null;
  }
  state.drawLocked = false;
  state.heroDrawEffect = null;
  hideOpponentHover();
}

function clearScoreBankTimers() {
  Object.values(state.scoreBankTimers).forEach((timer) => window.clearTimeout(timer));
  state.scoreBankTimers = {};
  state.scoreBankDisplays = {};
}

function startScoreBankAnimations(effects) {
  effects.forEach((effect) => {
    const key = String(effect.playerId);
    const started = Date.now();
    const duration = 980;
    const step = () => {
      const progress = Math.min(1, (Date.now() - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      state.scoreBankDisplays[key] = {
        round: Math.max(0, Math.round(effect.fromRound * (1 - eased))),
        total: Math.round(effect.fromTotal + (effect.toTotal - effect.fromTotal) * eased),
        active: progress < 1,
      };
      render();
      if (progress < 1) {
        state.scoreBankTimers[key] = window.setTimeout(step, 40);
      } else {
        window.setTimeout(() => {
          delete state.scoreBankDisplays[key];
          delete state.scoreBankTimers[key];
          render();
        }, 220);
      }
    };
    step();
  });
}

function runQueue() {
  let guard = 0;
  while (
    !state.activeEffect &&
    !state.targetRequest &&
    !state.drawLocked &&
    state.pending.length &&
    state.phase !== "roundEnd" &&
    state.phase !== "gameOver"
  ) {
    guard += 1;
    if (guard > 1000) {
      throw new Error("Queue guard tripped");
    }
    const op = state.pending.shift();
    handleOperation(op);
  }

  render();
  scheduleBotTurn();
}

function handleOperation(op) {
  if (op.type === "draw") {
    handleDrawOperation(op);
    return;
  }

  if (op.type === "flip3Draw") {
    handleFlipThreeDraw(op);
    return;
  }

  if (op.type === "completeDraw") {
    completeDelayedDraw(op);
    return;
  }

  if (op.type === "resolveAction") {
    resolveActionCard(op.card, op.ownerId);
    maybeEndRound();
    return;
  }

  if (op.type === "finishInitial") {
    if (maybeEndRound()) return;
    state.phase = "turn";
    state.current = nextActiveFrom(state.dealer);
    addLog(`先轮到 ${playerName(state.current)}。`);
    maybeEndRound();
    return;
  }

  if (op.type === "endTurn") {
    finishTurn(op.playerId);
  }
}

function handleDrawOperation(op) {
  const player = state.players[op.playerId];
  if (!player || player.status !== "active") return;
  const held = op.context === "flip3" ? op.held : null;
  const result = drawForPlayer(player, {
    deferMajorActions: Boolean(held),
    held,
    context: op.context,
  });
  if (result.delayed) return;
  maybeEndRound();
}

function handleFlipThreeDraw(op) {
  const player = state.players[op.playerId];
  if (!player || player.status !== "active") {
    discardHeldActions(op.held);
    return;
  }

  const result = drawForPlayer(player, {
    deferMajorActions: true,
    held: op.held,
    context: "flip3",
    afterDraw: {
      type: "flip3",
      playerId: op.playerId,
      remaining: op.remaining,
      held: op.held,
    },
  });
  if (result.delayed) return;

  continueFlipThreeAfterDraw(op);
}

function completeDelayedDraw(op) {
  const player = state.players[op.playerId];
  if (!player || player.status !== "active") {
    if (op.afterDraw?.type === "flip3") {
      discardHeldActions(op.afterDraw.held);
    }
    return;
  }

  applyDrawnCard(player, op.card, op.drawOptions);
  if (op.afterDraw?.type === "flip3") {
    continueFlipThreeAfterDraw(op.afterDraw);
    return;
  }
  maybeEndRound();
}

function continueFlipThreeAfterDraw(op) {
  const player = state.players[op.playerId];

  if (maybeEndRound()) return;

  if (!player || player.status !== "active") {
    discardHeldActions(op.held);
    return;
  }

  const remaining = op.remaining - 1;
  if (remaining > 0) {
    state.pending.unshift({
      type: "flip3Draw",
      playerId: op.playerId,
      remaining,
      held: op.held,
    });
    return;
  }

  const actions = [...op.held];
  op.held.length = 0;
  actions
    .slice()
    .reverse()
    .forEach((card) => {
      state.pending.unshift({ type: "resolveAction", ownerId: op.playerId, card });
    });
}

function discardHeldActions(held) {
  if (!held || held.length === 0) return;
  state.discard.push(...held);
  held.length = 0;
}

function drawForPlayer(player, options) {
  const card = drawCard();
  if (!card) return { delayed: false, card: null };
  addLog(`${player.name} 翻到 ${cardLogName(card)}。`);

  const drawOptions = {
    deferMajorActions: Boolean(options.deferMajorActions),
    held: options.held,
    context: options.context,
  };

  if (queueHeroDrawEffect(player, card, drawOptions, options.afterDraw)) {
    return { delayed: true, card };
  }

  if (queueLocalDrawEffect(player, card, drawOptions, options.afterDraw)) {
    return { delayed: true, card };
  }

  applyDrawnCard(player, card, drawOptions);
  return { delayed: false, card };
}

function applyDrawnCard(player, card, options) {
  if (card.kind === "number") {
    receiveNumberCard(player, card);
    return;
  }

  if (card.kind === "modifier") {
    player.cards.push(card);
    addLog(`${player.name} 留下 ${card.label}。`);
    return;
  }

  if (card.action === "second") {
    receiveSecondChance(player, card);
    return;
  }

  if (options.deferMajorActions) {
    options.held.push(card);
    addLog(`${player.name} 暂存 ${card.label}，等 Flip Three 结束后再处理。`);
    return;
  }

  state.pending.unshift({ type: "resolveAction", ownerId: player.id, card });
}

function receiveNumberCard(player, card) {
  if (hasNumber(player, card.value)) {
    if (player.secondChance) {
      consumeSecondChance(player, card);
      return;
    }
    card.bustDuplicate = true;
    player.cards.push(card);
    player.status = "busted";
    addLog(`${player.name} 翻到重复的 ${card.value}，爆牌。`);
    queueEffect({
      type: "bust",
      tone: "danger",
      title: "爆牌",
      subtitle: `${player.name} 翻到重复的 ${card.value}`,
      playerName: player.name,
      card,
      duration: 1250,
    });
    return;
  }

  player.cards.push(card);
  const unique = uniqueNumberCount(player);
  if (unique >= 7) {
    player.flip7Bonus = true;
    player.status = "stayed";
    addLog(`${player.name} 达成 Flip 7，获得 15 分奖励。`);
    queueEffect({
      type: "flip7",
      tone: "win",
      title: "FLIP 7",
      subtitle: `${player.name} 凑齐 7 个不同数字，+15`,
      playerName: player.name,
      card,
      duration: 1500,
    });
  }
}

function receiveSecondChance(player, card) {
  if (!player.secondChance) {
    player.secondChance = true;
    player.actionCards.push(card);
    addLog(`${player.name} 获得 Second Chance。`);
    queueEffect({
      type: "second",
      tone: "good",
      title: "Second Chance",
      subtitle: `${player.name} 获得一次防爆机会`,
      playerName: player.name,
      card,
      duration: 1100,
    });
    return;
  }

  const eligibleIds = state.players
    .filter((candidate) => candidate.status === "active" && !candidate.secondChance && candidate.id !== player.id)
    .map((candidate) => candidate.id);

  if (eligibleIds.length === 0) {
    state.discard.push(card);
    addLog(`${player.name} 无法放置第二张 Second Chance，将其弃掉。`);
    return;
  }

  requestTarget({
    ownerId: player.id,
    card,
    action: "second",
    eligibleIds,
    title: "放置 Second Chance",
  });
}

function consumeSecondChance(player, duplicateCard) {
  const index = player.actionCards.findIndex((card) => card.action === "second");
  if (index >= 0) {
    const [secondChanceCard] = player.actionCards.splice(index, 1);
    state.discard.push(secondChanceCard);
  }
  state.discard.push(duplicateCard);
  player.secondChance = false;
  addLog(`${player.name} 使用 Second Chance，弃掉重复的 ${duplicateCard.value}。`);
  queueEffect({
    type: "second-used",
    tone: "good",
    title: "Second Chance",
    subtitle: `${player.name} 抵消重复的 ${duplicateCard.value}`,
    playerName: player.name,
    card: duplicateCard,
    duration: 1250,
  });
}

function hasNumber(player, value) {
  return player.cards.some((card) => card.kind === "number" && card.value === value);
}

function uniqueNumberCount(player) {
  return new Set(player.cards.filter((card) => card.kind === "number").map((card) => card.value)).size;
}

function drawCard() {
  if (state.deck.length === 0) {
    if (state.discard.length === 0) {
      state.deck = shuffle(buildDeck());
      addLog("牌库重建。");
    } else {
      state.deck = shuffle(state.discard);
      state.discard = [];
      addLog("弃牌堆洗回牌库。");
    }
  }
  const card = state.deck.pop();
  if (card) {
    delete card.bustDuplicate;
  }
  return card;
}

function resolveActionCard(card, ownerId) {
  const owner = state.players[ownerId];
  if (!owner) {
    state.discard.push(card);
    return;
  }

  const eligibleIds = activePlayers().map((player) => player.id);
  if (eligibleIds.length === 0) {
    state.discard.push(card);
    return;
  }

  if (owner.isBot) {
    const targetId = chooseBotTarget(card.action, ownerId, eligibleIds);
    applyActionCard(card, ownerId, targetId);
    return;
  }

  requestTarget({
    ownerId,
    card,
    action: card.action,
    eligibleIds,
    title: `打出 ${card.label}`,
  });
}

function requestTarget(request) {
  const owner = state.players[request.ownerId];
  if (owner?.isBot) {
    const targetId = chooseBotTarget(request.action, request.ownerId, request.eligibleIds);
    applyActionCard(request.card, request.ownerId, targetId);
    return;
  }
  state.targetRequest = request;
}

function chooseTarget(targetId) {
  const request = state.targetRequest;
  if (!request) return;
  state.targetRequest = null;
  applyActionCard(request.card, request.ownerId, targetId);
  runQueue();
}

function applyActionCard(card, ownerId, targetId) {
  const owner = state.players[ownerId];
  const target = state.players[targetId];
  if (!target || target.status !== "active") {
    state.discard.push(card);
    addLog(`${card.label} 没有合法目标，弃掉。`);
    return;
  }

  if (card.action === "second") {
    if (target.secondChance) {
      state.discard.push(card);
      addLog(`${target.name} 已经有 Second Chance。`);
      return;
    }
    target.secondChance = true;
    target.actionCards.push(card);
    addLog(`${owner.name} 把 Second Chance 给了 ${target.name}。`);
    queueEffect({
      type: "second",
      tone: "good",
      title: "Second Chance",
      subtitle: `${owner.name} 给 ${target.name} 放置防爆机会`,
      playerName: owner.name,
      targetName: target.name,
      card,
      duration: 1150,
    });
    maybeEndRound();
    return;
  }

  target.actionCards.push(card);

  if (card.action === "freeze") {
    target.status = "stayed";
    target.frozen = true;
    addLog(`${owner.name} 冻结 ${target.name}。`);
    queueEffect({
      type: "freeze",
      tone: "ice",
      title: "Freeze",
      subtitle: `${target.name} 被冻结并立刻停牌`,
      playerName: owner.name,
      targetName: target.name,
      targetId: target.id,
      card,
      duration: 1250,
    });
    maybeEndRound();
    return;
  }

  if (card.action === "flip3") {
    addLog(`${owner.name} 让 ${target.name} 执行 Flip Three。`);
    queueEffect({
      type: "flip3",
      tone: "hot",
      title: "Flip Three",
      subtitle: `${target.name} 将连续翻最多 3 张`,
      playerName: owner.name,
      targetName: target.name,
      targetId: target.id,
      card,
      duration: 1250,
    });
    state.pending.unshift({
      type: "flip3Draw",
      playerId: target.id,
      remaining: 3,
      held: [],
    });
  }
}

function takeHit(playerId) {
  state.pending.push({ type: "draw", playerId, context: "turn" });
  state.pending.push({ type: "endTurn", playerId });
  runQueue();
}

function stayCurrentPlayer() {
  const player = state.players[state.current];
  if (!player || player.status !== "active") return;
  player.status = "stayed";
  addLog(`${player.name} 停牌。`);
  state.pending.unshift({ type: "endTurn", playerId: player.id });
  render();
  runQueue();
}

function finishTurn(playerId) {
  if (state.phase !== "turn") return;
  maybeEndRound();
  if (state.phase === "roundEnd" || state.phase === "gameOver") return;
  state.current = nextActiveFrom(playerId);
  if (state.current === -1) {
    endRound("所有玩家都已离场。");
  }
}

function nextActiveFrom(seat) {
  for (let offset = 1; offset <= state.players.length; offset += 1) {
    const index = (seat + offset) % state.players.length;
    if (state.players[index].status === "active") {
      return index;
    }
  }
  return -1;
}

function maybeEndRound() {
  if (state.phase === "roundEnd" || state.phase === "gameOver" || !state.started) return true;
  if (state.activeEffect) return false;
  const flip7Player = state.players.find((player) => player.flip7Bonus);
  if (flip7Player) {
    endRound(`${flip7Player.name} 完成 Flip 7。`);
    return true;
  }
  if (activePlayers().length === 0) {
    endRound("所有玩家都已离场。");
    return true;
  }
  return false;
}

function endRound(reason) {
  if (state.phase === "roundEnd" || state.phase === "gameOver") return;
  state.phase = "roundEnd";
  state.roundReason = reason;
  state.pending = [];
  state.targetRequest = null;
  clearBotTimer();

  const bankEffects = [];
  state.players.forEach((player) => {
    const roundScore = calculateRoundScore(player).total;
    player.roundScore = roundScore;
    if (roundScore > 0) {
      bankEffects.push({
        playerId: player.id,
        fromRound: roundScore,
        fromTotal: player.total,
        toTotal: player.total + roundScore,
      });
    }
    player.total += roundScore;
  });
  startScoreBankAnimations(bankEffects);

  const scores = state.players.map((player) => player.total);
  const highScore = Math.max(...scores);
  const highPlayers = state.players.filter((player) => player.total === highScore);

  if (highScore >= state.targetScore && highPlayers.length === 1) {
    state.phase = "gameOver";
    state.winnerIds = [highPlayers[0].id];
    addLog(`${highPlayers[0].name} 以 ${highScore} 分获胜。`);
  } else if (highScore >= state.targetScore && highPlayers.length > 1) {
    addLog(`最高分 ${highScore} 出现并列，继续游戏。`);
  } else {
    addLog(reason);
  }
}

function calculateRoundScore(player) {
  if (player.status === "busted") {
    return { numbers: 0, plus: 0, multiplier: 1, bonus: 0, total: 0 };
  }

  const numberTotal = player.cards
    .filter((card) => card.kind === "number")
    .reduce((sum, card) => sum + card.value, 0);
  const plus = player.cards
    .filter((card) => card.kind === "modifier" && card.modifier === "plus")
    .reduce((sum, card) => sum + card.value, 0);
  const multiplier = player.cards.some((card) => card.kind === "modifier" && card.modifier === "x2") ? 2 : 1;
  const bonus = player.flip7Bonus ? 15 : 0;
  return {
    numbers: numberTotal,
    plus,
    multiplier,
    bonus,
    total: numberTotal * multiplier + plus + bonus,
  };
}

function canHumanAct() {
  const player = state.players[state.current];
  return (
    state.phase === "turn" &&
    !state.activeEffect &&
    !state.targetRequest &&
    !state.drawLocked &&
    player &&
    !player.isBot &&
    player.status === "active"
  );
}

function clearBotTimer() {
  if (state.botTimer) {
    window.clearTimeout(state.botTimer);
    state.botTimer = null;
  }
}

function scheduleBotTurn() {
  clearBotTimer();
  if (state.phase !== "turn" || state.activeEffect || state.targetRequest || state.drawLocked) return;
  const player = state.players[state.current];
  if (!player || !player.isBot || player.status !== "active") return;

  if (botShouldHit(player)) {
    takeHit(player.id);
    return;
  }

  state.botTimer = window.setTimeout(() => {
    if (state.phase !== "turn" || state.activeEffect || state.targetRequest || state.drawLocked || state.current !== player.id) return;
    player.status = "stayed";
    addLog(`${player.name} 停牌。`);
    state.pending.unshift({ type: "endTurn", playerId: player.id });
    render();
    runQueue();
  }, 280);
}

function botShouldHit(player) {
  const score = calculateRoundScore(player).total;
  const unique = uniqueNumberCount(player);
  const risk = estimateBustRisk(player);

  if (unique < 2) return true;
  if (player.secondChance && unique < 6) return score < 42 || risk < 0.46;
  if (unique >= 6) return risk < 0.16;
  if (score < 18) return true;
  if (score < 30) return risk < 0.3;
  if (score < 42) return risk < 0.2;
  return Math.random() < 0.08;
}

function estimateBustRisk(player) {
  const numbers = new Set(player.cards.filter((card) => card.kind === "number").map((card) => card.value));
  if (numbers.size === 0 || state.deck.length === 0) return 0;
  const badCards = state.deck.filter((card) => card.kind === "number" && numbers.has(card.value)).length;
  return badCards / state.deck.length;
}

function chooseBotTarget(action, ownerId, eligibleIds) {
  const owner = state.players[ownerId];
  const candidates = eligibleIds.map((id) => state.players[id]).filter(Boolean);
  if (candidates.length === 0) return ownerId;

  if (action === "second") {
    return candidates.sort((a, b) => a.total + calculateRoundScore(a).total - (b.total + calculateRoundScore(b).total))[0].id;
  }

  if (action === "freeze") {
    const selfCanScore = candidates.find((candidate) => candidate.id === ownerId && calculateRoundScore(candidate).total >= 25);
    if (selfCanScore) return selfCanScore.id;
    return candidates
      .filter((candidate) => candidate.id !== ownerId)
      .sort((a, b) => calculateRoundScore(b).total - calculateRoundScore(a).total)[0]?.id ?? ownerId;
  }

  if (action === "flip3") {
    const self = candidates.find((candidate) => candidate.id === ownerId);
    if (self && self.secondChance && uniqueNumberCount(self) <= 4 && calculateRoundScore(self).total < 30) {
      return self.id;
    }
    return candidates
      .filter((candidate) => candidate.id !== ownerId)
      .sort((a, b) => estimateBustRisk(b) - estimateBustRisk(a) || calculateRoundScore(b).total - calculateRoundScore(a).total)[0]?.id ?? ownerId;
  }

  return candidates[0].id;
}

function render() {
  const started = state.started;
  dom.setupPanel.hidden = started;
  dom.hud.hidden = !started;
  dom.tableWrap.hidden = !started;

  if (!started) {
    dom.targetLayer.hidden = true;
    dom.eventLayer.hidden = true;
    dom.eventLayer.innerHTML = "";
    dom.eventLayer.dataset.effectId = "";
    dom.settlementLayer.hidden = true;
    dom.settlementLayer.innerHTML = "";
    dom.settlementLayer.dataset.settlementKey = "";
    hideOpponentHover();
    return;
  }

  dom.roundValue.textContent = String(state.round);
  dom.deckValue.textContent = String(state.deck.length);
  dom.targetValue.textContent = String(state.targetScore);
  dom.turnValue.textContent = currentTurnLabel();

  renderPlayers();
  renderScoreboard();
  renderPrompt();
  renderLog();
  renderTargetRequest();
  renderEventEffect();
  renderSettlement();
}

function renderPlayers() {
  const heroId = getHeroPlayerId();
  const hero = state.players.find((player) => player.id === heroId) ?? state.players[0];
  const opponents = state.players.filter((player) => player.id !== hero.id);
  const opponentClass = opponents.length > 6 ? "many-opponents" : "";

  dom.playersGrid.innerHTML = `
    <section class="opponents-zone ${opponentClass}" style="--opponent-count: ${Math.max(opponents.length, 1)}">
      ${opponents.map((player) => renderPlayerPanel(player, false)).join("")}
    </section>
    <section class="hero-zone">
      ${renderPlayerPanel(hero, true)}
    </section>
  `;
  markTransientEffectsRendered();
  refreshOpponentHover();
}

function markTransientEffectsRendered() {
  Object.values(state.localEffects).forEach((effect) => {
    effect.rendered = true;
  });
  if (state.heroDrawEffect) {
    state.heroDrawEffect.rendered = true;
  }
}

function showOpponentHover(panel) {
  clearOpponentHoverHideTimer();
  const playerId = Number(panel.dataset.playerId);
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (!player) return;
  const signature = opponentHoverSignature(player);
  if (state.hoveredOpponentId === playerId && state.hoveredOpponentSignature === signature && !dom.opponentHoverLayer.hidden) {
    positionOpponentHover(panel);
    return;
  }
  state.hoveredOpponentId = playerId;
  state.hoveredOpponentSignature = signature;
  dom.opponentHoverLayer.innerHTML = renderOpponentHover(player);
  dom.opponentHoverLayer.hidden = false;
  positionOpponentHover(panel);
}

function scheduleOpponentHoverHide() {
  clearOpponentHoverHideTimer();
  state.hoverHideTimer = window.setTimeout(() => {
    state.hoverHideTimer = null;
    hideOpponentHover();
  }, 90);
}

function clearOpponentHoverHideTimer() {
  if (state.hoverHideTimer) {
    window.clearTimeout(state.hoverHideTimer);
    state.hoverHideTimer = null;
  }
}

function refreshOpponentHover() {
  if (state.hoveredOpponentId === null || dom.opponentHoverLayer.hidden) return;
  const player = state.players.find((candidate) => candidate.id === state.hoveredOpponentId);
  const panel = dom.playersGrid.querySelector(`.opponent-player[data-player-id="${state.hoveredOpponentId}"]`);
  if (!player || !panel) {
    hideOpponentHover();
    return;
  }
  const signature = opponentHoverSignature(player);
  if (state.hoveredOpponentSignature !== signature) {
    state.hoveredOpponentSignature = signature;
    dom.opponentHoverLayer.innerHTML = renderOpponentHover(player);
  }
  dom.opponentHoverLayer.hidden = false;
  positionOpponentHover(panel);
}

function hideOpponentHover() {
  clearOpponentHoverHideTimer();
  state.hoveredOpponentId = null;
  state.hoveredOpponentSignature = "";
  if (!dom.opponentHoverLayer) return;
  dom.opponentHoverLayer.hidden = true;
  dom.opponentHoverLayer.innerHTML = "";
  dom.opponentHoverLayer.style.left = "";
  dom.opponentHoverLayer.style.top = "";
}

function positionOpponentHover(panel) {
  if (!panel || dom.opponentHoverLayer.hidden) return;
  const margin = 12;
  const rect = panel.getBoundingClientRect();
  const width = Math.min(540, Math.max(280, window.innerWidth - margin * 2));
  dom.opponentHoverLayer.style.width = `${width}px`;

  const popup = dom.opponentHoverLayer.firstElementChild;
  const popupHeight = popup?.getBoundingClientRect().height || 220;
  let left = rect.left;
  let top = rect.bottom + 10;

  left = Math.min(Math.max(left, margin), window.innerWidth - width - margin);
  if (top + popupHeight > window.innerHeight - margin) {
    top = rect.top - popupHeight - 10;
  }
  if (top < margin) {
    top = margin;
  }

  dom.opponentHoverLayer.style.left = `${left}px`;
  dom.opponentHoverLayer.style.top = `${top}px`;
}

function opponentHoverSignature(player) {
  const cards = [...player.cards, ...player.actionCards].map((card) => card.uid).join("|");
  const score = calculateRoundScore(player).total;
  return `${player.id}:${player.status}:${player.total}:${score}:${cards}`;
}

function renderOpponentHover(player) {
  const cards = [...player.cards, ...player.actionCards];
  const score = calculateRoundScore(player);
  const cardSize = cards.length >= 10 ? 58 : cards.length >= 7 ? 66 : 76;
  return `
    <div class="opponent-hover-card">
      <div class="opponent-hover-head">
        <strong>${escapeHtml(player.name)} 的手牌</strong>
        <span>${cards.length} 张 · 本轮 +${score.total} · 总分 ${player.total}</span>
      </div>
      <div class="opponent-hover-hand" style="--card-size: ${cardSize}px">
        ${cards.length ? cards.map(renderCard).join("") : '<span class="opponent-hover-empty">暂无手牌</span>'}
      </div>
    </div>
  `;
}

function getHeroPlayerId() {
  const current = state.players[state.current];
  if (current && !current.isBot) return current.id;
  return state.players.find((player) => !player.isBot)?.id ?? state.players[0]?.id ?? 0;
}

function getScoreDisplay(player, score) {
  const bankDisplay = state.scoreBankDisplays[String(player.id)];
  if (bankDisplay) {
    return {
      round: bankDisplay.round,
      total: bankDisplay.total,
      banking: true,
    };
  }
  return {
    round: player.roundScore || score.total,
    total: player.total,
    banking: false,
  };
}

function renderPlayerPanel(player, isHero) {
  const score = calculateRoundScore(player);
  const scoreDisplay = getScoreDisplay(player, score);
  const isCurrent = state.phase === "turn" && state.current === player.id;
  const cardCount = player.cards.length + player.actionCards.length;
  const classes = [
    "player-panel",
    isHero ? "hero-player" : "opponent-player",
    isCurrent ? "current" : "",
    player.status === "busted" ? "status-busted" : "",
    player.status === "stayed" ? "status-stayed" : "",
    player.frozen ? "status-frozen" : "",
    player.flip7Bonus ? "status-flip7" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (!isHero) {
    return `
      <article class="${classes}" data-player-id="${player.id}">
        <div class="player-head">
          <div>
            <div class="player-name">${escapeHtml(player.name)}</div>
            <div class="seat-kind">${player.isBot ? "机器人" : "本地"} - ${statusLabel(player)}</div>
          </div>
          <div class="score-stack compact-score ${scoreDisplay.banking ? "is-banking" : ""}">
            <span class="score-pill round"><small>本轮</small><strong>+${scoreDisplay.round}</strong></span>
            <span class="score-pill total"><small>总分</small><strong>${scoreDisplay.total}</strong></span>
          </div>
        </div>
        ${renderOpponentPanelBody(player, isCurrent, cardCount)}
      </article>
    `;
  }

  return `
    <article class="${classes}" data-player-id="${player.id}">
      <div class="player-head">
        <div>
          <div class="player-name">${escapeHtml(player.name)}</div>
          <div class="seat-kind">${player.isBot ? "机器人" : "本地"} - ${statusLabel(player)}</div>
        </div>
        <div class="score-stack ${scoreDisplay.banking ? "is-banking" : ""}">
          <span class="score-pill round"><small>本轮</small><strong>+${scoreDisplay.round}</strong></span>
          <span class="score-pill total"><small>总分</small><strong>${scoreDisplay.total}</strong></span>
        </div>
      </div>
      ${renderStatusBanner(player, isCurrent)}
      ${isHero ? renderHeroActions(player) : ""}
      ${isHero ? renderHeroDrawEffect() : ""}
      <div class="badge-row">
        ${renderBadges(player)}
      </div>
      <div class="card-row ${isHero ? "hero-hand" : "opponent-hand"}" style="--cards: ${Math.max(cardCount, 1)}; --card-size: ${cardSizeForHand(cardCount, isHero)}px">
        ${renderCards(player, isHero)}
      </div>
    </article>
  `;
}

function renderOpponentPanelBody(player, isCurrent, cardCount) {
  const unique = uniqueNumberCount(player);
  const localEffect = state.localEffects[String(player.id)];
  return `
    <div class="opponent-status-row">
      <span class="mini-stat ${isCurrent ? "active" : ""}">${isCurrent ? "行动中" : statusLabel(player)}</span>
      <span class="mini-stat">${unique}/7</span>
      <span class="mini-stat">${cardCount} 张</span>
      ${player.secondChance ? '<span class="mini-stat good">Second</span>' : ""}
    </div>
    ${renderStatusBanner(player, isCurrent)}
    <div class="opponent-draw-spot">
      ${
        localEffect && !localEffect.rendered
          ? `<div class="opponent-draw-flash">${renderCard(localEffect.card)}<span>抽到 ${escapeHtml(localEffect.label)}</span></div>`
          : '<span class="draw-placeholder">等待抽牌</span>'
      }
    </div>
  `;
}

function renderHeroDrawEffect() {
  const effect = state.heroDrawEffect;
  if (!effect || effect.rendered) return "";
  const frontImage = getCardImage(effect.card);
  return `
    <div class="hero-draw-effect">
      <div class="draw-flip-card">
        <div class="draw-face draw-back"><img src="${escapeHtml(CARD_BACK_IMAGE)}" alt="牌背" /></div>
        <div class="draw-face draw-front">${
          frontImage
            ? `<img src="${escapeHtml(frontImage)}" alt="${escapeHtml(effect.label)}" />`
            : `<span>${escapeHtml(effect.label)}</span>`
        }</div>
      </div>
      <span>你抽到 ${escapeHtml(effect.label)}</span>
    </div>
  `;
}

function cardSizeForHand(cardCount, isHero) {
  if (isHero) {
    if (cardCount >= 11) return 88;
    if (cardCount >= 9) return 96;
    if (cardCount >= 7) return 108;
    return 124;
  }
  if (cardCount >= 10) return 50;
  if (cardCount >= 7) return 58;
  if (cardCount >= 5) return 66;
  return 76;
}

function renderStatusBanner(player, isCurrent) {
  if (player.flip7Bonus) {
    return '<div class="status-banner status-win">Flip 7 完成</div>';
  }
  if (player.status === "busted") {
    return '<div class="status-banner status-danger">爆牌，本轮 0 分</div>';
  }
  if (player.frozen) {
    return '<div class="status-banner status-ice">冻结，已结算</div>';
  }
  if (player.status === "stayed") {
    return '<div class="status-banner status-bank">停牌，分数入账</div>';
  }
  if (isCurrent) {
    return '<div class="status-banner status-live">正在行动</div>';
  }
  return "";
}

function renderHeroActions(player) {
  const prompt = getPromptInfo();
  const controls = [];

  if (canHumanAct() && state.current === player.id) {
    controls.push(`
      <button class="primary-button" type="button" data-turn-action="hit" title="要牌">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        <span>要牌</span>
      </button>
      <button class="secondary-button" type="button" data-turn-action="stay" title="停牌">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
        <span>停牌</span>
      </button>
    `);
  }

  if (state.phase === "roundEnd") {
    controls.push(`
      <button class="primary-button" type="button" data-turn-action="nextRound" title="下一回合">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13" /><path d="m13 6 6 6-6 6" /></svg>
        <span>下一回合</span>
      </button>
    `);
  }

  return `
    <div class="hero-control-strip ${canHumanAct() ? "is-live" : ""}">
      <div class="hero-prompt">
        <span>${escapeHtml(prompt.kicker)}</span>
        <strong>${escapeHtml(prompt.text)}</strong>
        <em>第 ${state.round} 回合 · 牌库 ${state.deck.length} · 目标 ${state.targetScore}</em>
      </div>
      <div class="hero-actions">
        ${controls.length ? controls.join("") : `<span>${escapeHtml(heroActionText(player))}</span>`}
      </div>
    </div>
  `;
}

function heroActionText(player) {
  if (state.phase === "initial") return "正在发初始牌";
  if (state.targetRequest) return "请选择行动牌目标";
  if (state.phase === "roundEnd") return "本回合已结算";
  if (state.phase === "gameOver") return "牌局结束";
  if (player.status !== "active") return statusLabel(player);
  const current = state.players[state.current];
  return current ? `等待 ${current.name} 行动` : "等待下一步";
}

function renderBadges(player) {
  const badges = [];
  const unique = uniqueNumberCount(player);
  if (unique > 0) badges.push(`<span class="badge cool">${unique}/7</span>`);
  if (player.secondChance) badges.push('<span class="badge good">Second</span>');
  if (player.frozen) badges.push('<span class="badge warn">冻结</span>');
  if (player.flip7Bonus) badges.push('<span class="badge good">Flip 7</span>');
  if (player.status === "stayed" && !player.frozen && !player.flip7Bonus) badges.push('<span class="badge warn">停牌</span>');
  if (player.status === "busted") badges.push('<span class="badge danger">爆牌</span>');
  if (badges.length === 0) badges.push('<span class="badge">等待</span>');
  return badges.join("");
}

function renderCards(player) {
  const cards = [...player.cards, ...player.actionCards];
  if (cards.length === 0) return '<div class="empty-cards">等待发牌</div>';
  return cards.map(renderCard).join("");
}

function renderCard(card) {
  const image = getCardImage(card);
  const className = [
    "game-card",
    card.kind,
    image ? "has-image" : "image-missing",
    card.bustDuplicate ? "bust-card" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const label = card.kind === "action" ? ACTION_LABELS[card.action] : card.label;

  return `
    <div class="${className}" data-card-label="${escapeHtml(label)}">
      ${
        image
          ? `<img class="card-image" src="${escapeHtml(image)}" alt="${escapeHtml(label)}" loading="lazy" decoding="async" onerror="this.closest('.game-card').classList.add('image-missing'); this.remove();" />`
          : ""
      }
      <span class="card-fallback">${escapeHtml(card.label)}</span>
    </div>
  `;
}

function getCardImage(card) {
  if (card.kind === "number") {
    return `${CARD_IMAGE_BASE}${NUMBER_CARD_IMAGES[card.value]}`;
  }
  if (card.kind === "modifier" && card.modifier === "x2") {
    return `${CARD_IMAGE_BASE}${MODIFIER_CARD_IMAGES.x2}`;
  }
  if (card.kind === "modifier" && card.modifier === "plus") {
    return `${CARD_IMAGE_BASE}${MODIFIER_CARD_IMAGES[`plus${card.value}`]}`;
  }
  if (card.kind === "action") {
    return `${CARD_IMAGE_BASE}${ACTION_CARD_IMAGES[card.action]}`;
  }
  return "";
}

function renderScoreboard() {
  dom.scoreboard.innerHTML = state.players
    .slice()
    .sort((a, b) => b.total - a.total)
    .map(
      (player, index) => {
        const display = getScoreDisplay(player, calculateRoundScore(player));
        return `
        <div class="score-row ${state.current === player.id && state.phase === "turn" ? "is-current" : ""} ${display.banking ? "is-banking" : ""}">
          <span class="rank">${index + 1}</span>
          <span class="name">${escapeHtml(player.name)}</span>
          <span class="score-state">${statusLabel(player)}</span>
          <span class="round-score">+${display.round}</span>
          <span class="total-score">${display.total}</span>
        </div>
      `;
      },
    )
    .join("");
}

function renderPrompt() {
  // The actionable turn prompt is rendered inside the fixed hero control strip.
}

function getPromptInfo() {
  const current = state.players[state.current];

  if (state.activeEffect) {
    return { kicker: "事件", text: state.activeEffect.title };
  }
  if (state.targetRequest) {
    return { kicker: "选目标", text: `${state.players[state.targetRequest.ownerId].name} 需要选择目标。` };
  }
  if (state.phase === "initial") {
    return { kicker: "发牌", text: "正在发初始牌。" };
  }
  if (state.phase === "gameOver") {
    const winner = state.players[state.winnerIds[0]];
    return { kicker: "游戏结束", text: `${winner?.name ?? "胜者"} 赢下牌桌。` };
  }
  if (state.phase === "roundEnd") {
    return { kicker: "回合结束", text: state.roundReason || "分数已结算。" };
  }
  return {
    kicker: current?.isBot ? "机器人回合" : "你的回合",
    text: current ? `${current.name}：要牌或停牌。` : "回合即将结束。",
  };
}

function renderLog() {
  dom.logList.innerHTML = state.log
    .slice(-12)
    .reverse()
    .map((entry) => `<li>${escapeHtml(entry)}</li>`)
    .join("");
}

function renderTargetRequest() {
  if (!state.targetRequest) {
    dom.targetLayer.hidden = true;
    dom.targetLayer.className = "target-layer";
    return;
  }

  const request = state.targetRequest;
  const owner = state.players[request.ownerId];
  dom.targetLayer.hidden = false;
  dom.targetLayer.className = `target-layer target-${escapeHtml(request.action)}`;
  dom.targetKicker.textContent = ACTION_LABELS[request.action] || "Action";
  dom.targetTitle.textContent = `${request.title}：选择目标`;
  dom.targetOptions.innerHTML = request.eligibleIds
    .map((targetId) => renderTargetOption(state.players[targetId], owner, request.action))
    .join("");

  dom.targetOptions.querySelectorAll("[data-target]").forEach((button) => {
    button.addEventListener("click", () => chooseTarget(Number(button.dataset.target)));
  });
}

function renderTargetOption(target, owner, action) {
  const score = calculateRoundScore(target);
  const unique = uniqueNumberCount(target);
  const cards = [...target.cards, ...target.actionCards];
  const previewCards = cards.slice(0, 8);
  const extraCount = Math.max(0, cards.length - previewCards.length);
  const risk = Math.round(estimateBustRisk(target) * 100);
  const isOwner = owner && target.id === owner.id;
  const actionHint =
    action === "freeze"
      ? "冻结并停牌"
      : action === "flip3"
        ? "强制翻三张"
        : "放置防爆";

  return `
    <button class="target-option tactical-target ${isOwner ? "is-self" : ""}" type="button" data-target="${target.id}">
      <div class="target-card-head">
        <span class="target-name">${escapeHtml(target.name)}</span>
        <span class="target-status">${escapeHtml(statusLabel(target))}</span>
      </div>
      <div class="target-stats">
        <span><small>本轮</small><strong>+${score.total}</strong></span>
        <span><small>总分</small><strong>${target.total}</strong></span>
        <span><small>数字</small><strong>${unique}/7</strong></span>
        <span><small>风险</small><strong>${risk}%</strong></span>
      </div>
      <div class="target-hand-preview" style="--card-size: ${cards.length >= 7 ? 42 : 48}px">
        ${
          previewCards.length
            ? previewCards.map(renderCard).join("")
            : '<span class="target-empty-hand">暂无手牌</span>'
        }
        ${extraCount ? `<span class="target-more">+${extraCount}</span>` : ""}
      </div>
      <div class="target-intent">
        <span>${escapeHtml(actionHint)}</span>
        ${isOwner ? "<em>自己</em>" : ""}
      </div>
    </button>
  `;
}

function renderEventEffect() {
  const effect = state.activeEffect;
  if (!effect) {
    dom.eventLayer.hidden = true;
    dom.eventLayer.innerHTML = "";
    dom.eventLayer.dataset.effectId = "";
    dom.eventLayer.className = "event-layer";
    dom.eventLayer.style.removeProperty("--target-x");
    dom.eventLayer.style.removeProperty("--target-y");
    return;
  }

  if (dom.eventLayer.dataset.effectId === effect.id && !dom.eventLayer.hidden) {
    return;
  }

  const cardImage = effect.card ? getCardImage(effect.card) : "";
  const targetPoint = getEffectTargetPoint(effect);
  const isAimed = Boolean(targetPoint && (effect.type === "freeze" || effect.type === "flip3"));
  dom.eventLayer.hidden = false;
  dom.eventLayer.dataset.effectId = effect.id;
  dom.eventLayer.className = `event-layer ${isAimed ? "is-aimed" : ""}`;
  if (targetPoint) {
    dom.eventLayer.style.setProperty("--target-x", `${targetPoint.x}px`);
    dom.eventLayer.style.setProperty("--target-y", `${targetPoint.y}px`);
    dom.eventLayer.style.setProperty("--target-distance", `${targetPoint.distance}px`);
    dom.eventLayer.style.setProperty("--target-angle", `${targetPoint.angle}deg`);
  } else {
    dom.eventLayer.style.removeProperty("--target-x");
    dom.eventLayer.style.removeProperty("--target-y");
    dom.eventLayer.style.removeProperty("--target-distance");
    dom.eventLayer.style.removeProperty("--target-angle");
  }
  dom.eventLayer.innerHTML = `
    <div class="event-burst event-${escapeHtml(effect.tone)} ${isAimed ? "event-aimed" : ""}" style="--event-duration: ${effect.duration}ms">
      <div class="event-card-shell">
        ${
          cardImage
            ? `<img src="${escapeHtml(cardImage)}" alt="${escapeHtml(effect.title)}" />`
            : `<span>${escapeHtml(effect.title)}</span>`
        }
      </div>
      <div class="event-copy">
        <span>${escapeHtml(effect.playerName || "事件")}${effect.targetName ? ` → ${escapeHtml(effect.targetName)}` : ""}</span>
        <strong>${escapeHtml(effect.title)}</strong>
        <p>${escapeHtml(effect.subtitle || "")}</p>
      </div>
    </div>
    ${
      isAimed
        ? `
          <div class="event-strike-line" style="--event-duration: ${effect.duration}ms"></div>
          <div class="event-target-pulse" style="--event-duration: ${effect.duration}ms"></div>
          <div class="event-flying-card" style="--event-duration: ${effect.duration}ms">
            ${
              cardImage
                ? `<img src="${escapeHtml(cardImage)}" alt="${escapeHtml(effect.title)}" />`
                : `<span>${escapeHtml(effect.title)}</span>`
            }
          </div>
        `
        : ""
    }
  `;
}

function getEffectTargetPoint(effect) {
  if (typeof effect.targetId !== "number") return null;
  const panel = dom.playersGrid.querySelector(`.player-panel[data-player-id="${effect.targetId}"]`);
  if (!panel) return null;
  const rect = panel.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const dx = x - window.innerWidth / 2;
  const dy = y - window.innerHeight / 2;
  return {
    x,
    y,
    distance: Math.hypot(dx, dy),
    angle: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
}

function renderSettlement() {
  if (state.phase !== "gameOver") {
    dom.settlementLayer.hidden = true;
    dom.settlementLayer.innerHTML = "";
    dom.settlementLayer.dataset.settlementKey = "";
    return;
  }

  const winner = state.players[state.winnerIds[0]];
  const hero = state.players.find((player) => !player.isBot) ?? state.players[0];
  const heroWon = winner && hero && winner.id === hero.id;
  const settlementKey = [
    winner?.id ?? "none",
    winner?.total ?? 0,
    state.targetScore,
    ...state.players.map((player) => `${player.id}:${player.total}`),
  ].join("|");

  if (!dom.settlementLayer.hidden && dom.settlementLayer.dataset.settlementKey === settlementKey) {
    return;
  }

  dom.settlementLayer.hidden = false;
  dom.settlementLayer.dataset.settlementKey = settlementKey;
  dom.settlementLayer.innerHTML = `
    <div class="settlement-card ${heroWon ? "victory" : "defeat"}">
      <span>${heroWon ? "VICTORY" : "DEFEAT"}</span>
      <h2>${heroWon ? "你赢下了牌桌" : `${escapeHtml(winner?.name ?? "对手")} 获胜`}</h2>
      <p>${escapeHtml(winner?.name ?? "胜者")} 以 ${winner?.total ?? 0} 分结束游戏，目标分 ${state.targetScore}。</p>
      <div class="settlement-scores">
        ${state.players
          .slice()
          .sort((a, b) => b.total - a.total)
          .map(
            (player, index) => `
              <div>
                <span>${index + 1}. ${escapeHtml(player.name)}</span>
                <strong>${player.total}</strong>
              </div>
            `,
          )
          .join("")}
      </div>
      <button class="primary-button" type="button" data-settlement-action="new">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v6h6" /></svg>
        <span>重新开局</span>
      </button>
    </div>
  `;
}

function currentTurnLabel() {
  if (state.phase === "setup") return "-";
  if (state.phase === "roundEnd") return "回合结束";
  if (state.phase === "gameOver") return "游戏结束";
  if (state.targetRequest) return `${playerName(state.targetRequest.ownerId)} 选目标`;
  if (state.phase === "initial") return "发牌";
  return state.players[state.current]?.name ?? "-";
}

function statusLabel(player) {
  if (player.flip7Bonus) return "Flip 7";
  if (player.status === "active") return "在场";
  if (player.status === "stayed" && player.frozen) return "冻结";
  if (player.status === "stayed") return "停牌";
  return "爆牌";
}

function playerName(playerId) {
  return state.players[playerId]?.name ?? "玩家";
}

function cardLogName(card) {
  if (card.kind === "number") return card.label;
  if (card.kind === "modifier") return card.label;
  return card.label;
}

function addLog(message) {
  state.log.push(message);
  if (state.log.length > 80) state.log.shift();
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

init();
