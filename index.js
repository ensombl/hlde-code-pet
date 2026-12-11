// src/pet-sprites.js
var SPRITE_SIZE = 16;
var SPRITES_BY_STAGE_NAME = {
  egg: [
    "................",
    "................",
    "......SSSS......",
    ".....SSSSSS.....",
    "....SSWSSSSS....",
    "....SWWSSSSS....",
    "...SSSSSSSSSS...",
    "...SSSDSSSSDS...",
    "...SSSSSSSSSS...",
    "...SDSSSSDSSS...",
    "...SSSSSSSSSS...",
    "....SSSSSDSS....",
    "....SSSSSSSS....",
    ".....SSSSSS.....",
    "................",
    "................"
  ],
  baby: [
    "................",
    "................",
    "................",
    "................",
    "................",
    "......BBBB......",
    ".....BBBBBB.....",
    "....BWBBBBBB....",
    "....BEBBBBEB....",
    "....BEBBBBEB....",
    "....CBBMMBBC....",
    "....BBBBBBBB....",
    ".....BBBBBB.....",
    ".....D....D.....",
    "................",
    "................"
  ],
  child: [
    "................",
    "................",
    "................",
    ".......L........",
    ".......B........",
    ".....BBBBBB.....",
    "....BWBBBBBB....",
    "...BWBBBBBBBB...",
    "...BBEEBBEEBB...",
    "...BBEEBBEEBB...",
    "...CBBBMMBBBC...",
    "...BBBBBBBBBB...",
    "....BBBBBBBB....",
    "....DD....DD....",
    "................",
    "................"
  ],
  teen: [
    "................",
    "................",
    "......L.L.......",
    ".......B........",
    "....B.BBBB.B....",
    "....BBBBBBBB....",
    "...BWBBBBBBBB...",
    "..BWBBBBBBBBBB..",
    "..BBBEEBBEEBBB..",
    "..BBBEEBBEEBBB..",
    "..BCBBBMMBBBCB..",
    "..BBBBBBBBBBBB..",
    "...BBBBBBBBBB...",
    "....BBBBBBBB....",
    "....DDD..DDD....",
    "................"
  ],
  adult: [
    "................",
    "......LLL.......",
    ".......B........",
    "...B.BBBBBB.B...",
    "...BBBBBBBBBB...",
    "..BWBBBBBBBBBB..",
    ".BWBBBBBBBBBBBB.",
    ".BBBBEEBBBEEBBB.",
    ".BBBBEEBBBEEBBB.",
    "DBBCBBBMMMBBCBBD",
    "DBBBBBBBBBBBBBBD",
    ".BBBBBBBBBBBBBB.",
    "..BBBBBBBBBBBB..",
    "...BBBBBBBBBB...",
    "...DDDD..DDDD...",
    "................"
  ],
  elder: [
    "................",
    "......LLL.......",
    ".......B........",
    "...B.BBBBBB.B...",
    "...BBBBBBBBBB...",
    "..BWBBBBBBBBBB..",
    ".BWBGGGBBGGGBBB.",
    ".BBBBEEBBBEEBBB.",
    ".BBBBBBBBBBBBBB.",
    "DBBCBBBMMMBBCBBD",
    "DBBBBBBBBBBBBBBD",
    ".BBBBBBBBBBBBBB.",
    "..BBBBBBBBBBBB..",
    "...BBBBBBBBBB...",
    "...DDDD..DDDD...",
    "................"
  ]
};

// src/pet-life.js
var STAGES = [
  { stageName: "egg", minimumExperience: 0 },
  { stageName: "baby", minimumExperience: 30 },
  { stageName: "child", minimumExperience: 150 },
  { stageName: "teen", minimumExperience: 400 },
  { stageName: "adult", minimumExperience: 1e3 },
  { stageName: "elder", minimumExperience: 2500 }
];
var MAXIMUM_HEALTH = 100;
var MAXIMUM_HAPPINESS = 100;
var SICK_HEALTH = 35;
var GOOD_MEAL_SCORE = 20;
var SLOP_MEAL_SCORE = -20;
var GOOD_MEALS_TO_REVIVE = 3;
var GHOST_CODING_DAYS_TO_DIE = 3;
var REINVENTION_HEALTH_LOSS_MULTIPLIER = 1.5;
var MAXIMUM_REMEMBERED_MEALS = 30;
var PET_NAMES = ["Bit", "Pixel", "Nibble", "Byte", "Glitch", "Mochi", "Pip", "Tofu", "Ziggy", "Biscuit", "Noodle", "Sprocket"];
var SLOP_CAUSES_BY_JUDGE_NAME = {
  duplication: "ate the same thing twice",
  reinvention: "grew a second head",
  "pr-slop": "bloated",
  size: "bloated",
  validator: "food poisoning"
};
var UNKNOWN_SLOP_CAUSE = "indigestion";
var clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
var dayOf = (milliseconds) => new Date(milliseconds).toISOString().slice(0, 10);
function hatchNewEgg(nowMilliseconds, takenNames = []) {
  const freeNames = PET_NAMES.filter((petName) => !takenNames.includes(petName));
  const namePool = freeNames.length ? freeNames : PET_NAMES;
  return {
    petName: namePool[Math.floor(Math.random() * namePool.length)],
    bornAtMilliseconds: nowMilliseconds,
    experience: 0,
    health: MAXIMUM_HEALTH,
    happiness: MAXIMUM_HAPPINESS / 2,
    goodMealStreak: 0,
    hasHatched: false,
    isGhost: false,
    ghostCodingDays: [],
    lastCauseOfSlop: null,
    lastFedAtMilliseconds: null,
    meals: []
  };
}
function stageOf(petState) {
  if (!petState.hasHatched) return STAGES[0];
  return [...STAGES].reverse().find((stage) => petState.experience >= stage.minimumExperience && stage.stageName !== "egg") ?? STAGES[1];
}
function nextStageOf(petState) {
  const stageIndex = STAGES.indexOf(stageOf(petState));
  return STAGES[stageIndex + 1] ?? null;
}
function ageInDaysOf(petState, nowMilliseconds) {
  return Math.floor((nowMilliseconds - petState.bornAtMilliseconds) / 864e5);
}
function moodOf(petState) {
  if (petState.isGhost) return "ghost";
  if (petState.health < SICK_HEALTH) return "sick";
  if (petState.happiness >= 70) return "happy";
  return "calm";
}
function worstJudgeOf(verdict) {
  const judgeEntries = Object.entries(verdict.judgeResultsByJudgeName ?? {}).sort(([, firstJudge], [, secondJudge]) => firstJudge.score - secondJudge.score);
  const [judgeName, judgeResult] = judgeEntries[0] ?? [null, null];
  return { judgeName, firstReason: judgeResult?.reasons?.[0] ?? null };
}
function eatVerdict(petState, verdict, nowMilliseconds) {
  const score = verdict.score;
  const pet = { ...petState, meals: [...petState.meals], ghostCodingDays: [...petState.ghostCodingDays], lastFedAtMilliseconds: nowMilliseconds };
  const mealKind = score >= GOOD_MEAL_SCORE ? "good" : score >= SLOP_MEAL_SCORE ? "meh" : "slop";
  const { judgeName, firstReason } = worstJudgeOf(verdict);
  const slopCause = SLOP_CAUSES_BY_JUDGE_NAME[judgeName] ?? UNKNOWN_SLOP_CAUSE;
  const meal = { runId: verdict.runId, score, mealKind, cause: mealKind === "slop" ? slopCause : null, atMilliseconds: nowMilliseconds };
  if (!pet.hasHatched && score < 0) return { petState: { ...pet, meals: [meal, ...pet.meals].slice(0, MAXIMUM_REMEMBERED_MEALS) }, speech: "The egg wobbles. Slop will not hatch it.", tombstoneOrNull: null };
  let speech;
  if (!pet.hasHatched) {
    pet.hasHatched = true;
    speech = `${pet.petName} hatched! Feed it clean code.`;
  }
  if (mealKind === "good") {
    if (!pet.isGhost) {
      pet.experience += Math.round(score / 5);
      pet.health = clamp(pet.health + Math.round(score / 10), 0, MAXIMUM_HEALTH);
    }
    pet.happiness = clamp(pet.happiness + 10, 0, MAXIMUM_HAPPINESS);
    pet.goodMealStreak += 1;
    speech ??= pet.goodMealStreak >= 3 ? `Yum! ${pet.goodMealStreak} clean meals in a row.` : "Yum! Clean code.";
  } else if (mealKind === "meh") {
    pet.happiness = clamp(pet.happiness - 3, 0, MAXIMUM_HAPPINESS);
    speech ??= firstReason ? `Meh. ${firstReason}` : "Meh.";
  } else {
    const healthLoss = Math.abs(score) / 4 * (judgeName === "reinvention" ? REINVENTION_HEALTH_LOSS_MULTIPLIER : 1);
    pet.health = clamp(Math.round(pet.health - healthLoss), 0, MAXIMUM_HEALTH);
    pet.happiness = clamp(pet.happiness - 15, 0, MAXIMUM_HAPPINESS);
    pet.goodMealStreak = 0;
    pet.lastCauseOfSlop = slopCause;
    speech ??= `Bleh, ${slopCause}. ${firstReason ?? ""}`.trim();
  }
  let tombstoneOrNull = null;
  if (pet.isGhost) {
    if (pet.goodMealStreak >= GOOD_MEALS_TO_REVIVE) {
      pet.isGhost = false;
      pet.health = SICK_HEALTH;
      pet.ghostCodingDays = [];
      speech = `${pet.petName} came back to life!`;
    } else {
      if (!pet.ghostCodingDays.includes(dayOf(nowMilliseconds))) pet.ghostCodingDays.push(dayOf(nowMilliseconds));
      if (pet.ghostCodingDays.length >= GHOST_CODING_DAYS_TO_DIE) tombstoneOrNull = tombstoneOf(pet, nowMilliseconds);
      else speech = `${speech} (${GOOD_MEALS_TO_REVIVE - pet.goodMealStreak} clean meals to come back)`;
    }
  } else if (pet.health === 0) {
    pet.isGhost = true;
    pet.goodMealStreak = 0;
    pet.ghostCodingDays = [dayOf(nowMilliseconds)];
    speech = `${pet.petName} became a ghost: ${slopCause}. ${GOOD_MEALS_TO_REVIVE} clean meals in a row bring it back.`;
  }
  pet.meals = [meal, ...pet.meals].slice(0, MAXIMUM_REMEMBERED_MEALS);
  if (tombstoneOrNull) speech = `${pet.petName} passed on: ${tombstoneOrNull.causeOfDeath}. A new egg appeared.`;
  return { petState: pet, speech, tombstoneOrNull };
}
function tombstoneOf(petState, nowMilliseconds) {
  return {
    petName: petState.petName,
    stageName: stageOf(petState).stageName,
    ageInDays: ageInDaysOf(petState, nowMilliseconds),
    experience: petState.experience,
    causeOfDeath: petState.lastCauseOfSlop ?? UNKNOWN_SLOP_CAUSE,
    diedAtMilliseconds: nowMilliseconds
  };
}
function statusSummaryOf(petState, nowMilliseconds) {
  const nextStage = nextStageOf(petState);
  return {
    name: petState.petName,
    stage: stageOf(petState).stageName,
    mood: moodOf(petState),
    health: petState.health,
    happiness: petState.happiness,
    experience: petState.experience,
    experience_to_next_stage: nextStage ? nextStage.minimumExperience - petState.experience : null,
    clean_meal_streak: petState.goodMealStreak,
    age_in_days: ageInDaysOf(petState, nowMilliseconds),
    is_ghost: petState.isGhost,
    last_meals: petState.meals.slice(0, 5).map((meal) => ({ score: meal.score, kind: meal.mealKind, cause: meal.cause }))
  };
}

// src/pet-renderer.js
var BODY_TOKENS_BY_STAGE_NAME = {
  egg: ["--color-ink-soft", "#c4c4cc"],
  baby: ["--color-here-amber", "#f2b23a"],
  child: ["--color-agent-orange", "#e8875a"],
  teen: ["--color-detail-blue", "#9fb4e0"],
  adult: ["--color-merged-violet", "#a371f7"],
  elder: ["--color-focus-blue", "#6a9cf0"]
};
var SICK_TOKEN = ["--color-go-green", "#4ade80"];
var EYE_TOKEN = ["--color-void", "#000000"];
var HIGHLIGHT_TOKEN = ["--color-white", "#ffffff"];
var CHEEK_TOKEN = ["--color-alarm-red", "#e05050"];
var LEAF_TOKEN = ["--color-go-green", "#4ade80"];
var GREY_TOKEN = ["--color-ink-muted", "#8a8a96"];
var GHOST_TOKEN = ["--color-ink", "#ececf1"];
var GHOST_OPACITY = 0.55;
var BLINK_EVERY_FRAMES = 14;
function tokenColor([tokenName, fallbackColor]) {
  return getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim() || fallbackColor;
}
function shadeOf(hexColor, amount) {
  const channels = (hexColor.match(/^#?([0-9a-f]{6})$/i)?.[1] ?? "888888").match(/../g).map((channel) => parseInt(channel, 16));
  const shaded = channels.map((channel) => Math.round(amount < 0 ? channel * (1 + amount) : channel + (255 - channel) * amount));
  return `rgb(${shaded.join(" ")})`;
}
function drawPet(canvas, petState, frameNumber, momentaryMoodOrNull = null) {
  const drawingContext = canvas.getContext("2d");
  const pixelSize = Math.floor(canvas.width / SPRITE_SIZE);
  const stageName = stageOf(petState).stageName;
  const mood = momentaryMoodOrNull ?? moodOf(petState);
  const bodyColor = tokenColor(mood === "sick" ? SICK_TOKEN : mood === "ghost" ? GHOST_TOKEN : BODY_TOKENS_BY_STAGE_NAME[stageName]);
  const colorsBySlot = {
    S: bodyColor,
    B: mood === "sick" ? shadeOf(bodyColor, -0.35) : bodyColor,
    D: shadeOf(bodyColor, -0.45),
    W: tokenColor(HIGHLIGHT_TOKEN),
    E: tokenColor(EYE_TOKEN),
    M: tokenColor(EYE_TOKEN),
    C: mood === "happy" ? tokenColor(CHEEK_TOKEN) : bodyColor,
    L: tokenColor(LEAF_TOKEN),
    G: tokenColor(GREY_TOKEN)
  };
  const isBlinking = frameNumber % BLINK_EVERY_FRAMES === 0 || mood === "sleeping";
  const isMouthOpen = mood === "eating" && frameNumber % 2 === 0;
  const verticalOffset = mood === "ghost" ? Math.round(Math.sin(frameNumber / 3) * 1.5) - 1 : stageName !== "egg" && frameNumber % 2 === 0 ? 1 : 0;
  const eggWobble = stageName === "egg" && frameNumber % 8 === 0 ? 1 : 0;
  drawingContext.clearRect(0, 0, canvas.width, canvas.height);
  drawingContext.globalAlpha = mood === "ghost" ? GHOST_OPACITY : 1;
  SPRITES_BY_STAGE_NAME[stageName].forEach((spriteRow, rowIndex) => {
    if (mood === "ghost" && rowIndex >= SPRITE_SIZE - 3) return;
    [...spriteRow].forEach((slotLetter, columnIndex) => {
      if (slotLetter === ".") return;
      let pixelColor = colorsBySlot[slotLetter];
      if (slotLetter === "E" && isBlinking) pixelColor = rowIndex % 2 ? colorsBySlot.D : colorsBySlot.B;
      if (slotLetter === "M" && !isMouthOpen && mood !== "happy" && columnIndex % 2) pixelColor = colorsBySlot.B;
      drawingContext.fillStyle = pixelColor;
      drawingContext.fillRect((columnIndex + eggWobble) * pixelSize, (rowIndex + verticalOffset) * pixelSize, pixelSize, pixelSize);
    });
  });
  drawingContext.globalAlpha = 1;
  if (mood === "sick") {
    drawingContext.fillStyle = tokenColor(EYE_TOKEN);
    for (const flyPhase of [0, Math.PI]) {
      const flyAngle = frameNumber / 2 + flyPhase;
      drawingContext.fillRect(Math.round((8 + Math.cos(flyAngle) * 6) * pixelSize), Math.round((4 + Math.sin(flyAngle) * 2) * pixelSize), pixelSize, pixelSize);
    }
  }
  if (mood === "sleeping") {
    drawingContext.fillStyle = tokenColor(GREY_TOKEN);
    drawingContext.font = `${pixelSize * 3}px ui-monospace, monospace`;
    drawingContext.fillText("z", 12 * pixelSize, (3 - frameNumber % 3) * pixelSize + pixelSize * 2);
  }
}

// src/pet-stats.js
var STATS_CSS = `
.code-pet-stats{display:flex;flex-direction:column;gap:16px;padding:20px;max-width:520px;color:var(--color-ink,#ececf1);font:13px/1.5 -apple-system,BlinkMacSystemFont,sans-serif}
.code-pet-stats-header{display:flex;align-items:center;gap:16px}
.code-pet-stats-header canvas{image-rendering:pixelated;width:96px;height:96px}
.code-pet-stats h2{margin:0;font-size:18px}
.code-pet-name-field{font:inherit;color:inherit;background:transparent;border:0;border-bottom:1px dashed var(--color-line-strong,#3a3a42);padding:0;width:12em}
.code-pet-name-field:focus{outline:none;border-bottom-color:var(--color-focus-blue,#6a9cf0)}
.code-pet-stats-subtitle{color:var(--color-ink-muted,#8a8a96)}
.code-pet-meter{display:grid;grid-template-columns:90px 1fr 48px;align-items:center;gap:8px}
.code-pet-meter-track{height:8px;border-radius:4px;background:var(--color-field,#1a1a20);overflow:hidden}
.code-pet-meter-fill{height:100%;border-radius:4px}
.code-pet-meals{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;list-style:none}
.code-pet-meal{display:flex;gap:8px;color:var(--color-ink-soft,#c4c4cc)}
.code-pet-meal-score{width:40px;text-align:right;font-variant-numeric:tabular-nums}
.code-pet-stats h3{margin:0;font-size:13px;color:var(--color-ink-muted,#8a8a96);font-weight:500}
`;
var MOOD_TEXTS = { happy: "Happy", calm: "Calm", sick: "Sick", ghost: "A ghost" };
var MEAL_TEXTS = { good: "Clean meal", meh: "Meh", slop: "Slop" };
var SPARKLINE_WIDTH = 480;
var SPARKLINE_HEIGHT = 48;
function element(tagName, className, textContent) {
  const createdElement = document.createElement(tagName);
  if (className) createdElement.className = className;
  if (textContent !== void 0) createdElement.textContent = textContent;
  return createdElement;
}
function meter(label, value, maximum, colorToken) {
  const meterRow = element("div", "code-pet-meter");
  const meterTrack = element("div", "code-pet-meter-track");
  const meterFill = element("div", "code-pet-meter-fill");
  meterFill.style.width = `${Math.round(value / maximum * 100)}%`;
  meterFill.style.background = `var(${colorToken})`;
  meterTrack.append(meterFill);
  meterRow.append(element("span", "", label), meterTrack, element("span", "", `${value}`));
  return meterRow;
}
function scoreSparkline(meals) {
  const svgNamespace = "http://www.w3.org/2000/svg";
  const sparkline = document.createElementNS(svgNamespace, "svg");
  sparkline.setAttribute("viewBox", `0 0 ${SPARKLINE_WIDTH} ${SPARKLINE_HEIGHT}`);
  sparkline.setAttribute("width", "100%");
  sparkline.setAttribute("role", "img");
  sparkline.setAttribute("aria-label", "Scores of the latest meals");
  const scores = [...meals].reverse().map((meal) => meal.score);
  const yOf = (score) => SPARKLINE_HEIGHT / 2 - score / 100 * (SPARKLINE_HEIGHT / 2 - 2);
  const zeroLine = document.createElementNS(svgNamespace, "line");
  Object.entries({ x1: 0, x2: SPARKLINE_WIDTH, y1: yOf(0), y2: yOf(0), stroke: "var(--color-ink-muted,#8a8a96)", "stroke-dasharray": "2 4" }).forEach(([name, value]) => zeroLine.setAttribute(name, value));
  sparkline.append(zeroLine);
  if (scores.length > 1) {
    const scoreLine = document.createElementNS(svgNamespace, "polyline");
    scoreLine.setAttribute("points", scores.map((score, index) => `${index / (scores.length - 1) * SPARKLINE_WIDTH},${yOf(score)}`).join(" "));
    scoreLine.setAttribute("fill", "none");
    scoreLine.setAttribute("stroke", "var(--color-focus-blue,#6a9cf0)");
    scoreLine.setAttribute("stroke-width", "2");
    sparkline.append(scoreLine);
  }
  return sparkline;
}
function renderPetStats(containerElement, petState, nowMilliseconds, onRenameOrNull = null) {
  containerElement.replaceChildren();
  const style = element("style", "", STATS_CSS);
  const stats = element("div", "code-pet-stats");
  const header = element("div", "code-pet-stats-header");
  const canvas = element("canvas");
  canvas.width = canvas.height = 96;
  drawPet(canvas, petState, 1);
  const titles = element("div");
  const stageName = stageOf(petState).stageName;
  const nextStage = nextStageOf(petState);
  const nameElement = element("h2", "", petState.petName);
  if (onRenameOrNull) {
    const nameField = element("input", "code-pet-name-field");
    nameField.value = petState.petName;
    nameField.maxLength = 24;
    nameField.setAttribute("aria-label", "Pet name");
    nameField.addEventListener("change", () => nameField.value.trim() && onRenameOrNull(nameField.value.trim()));
    nameElement.replaceChildren(nameField);
  }
  titles.append(
    nameElement,
    element("div", "code-pet-stats-subtitle", `${stageName[0].toUpperCase()}${stageName.slice(1)} \xB7 ${MOOD_TEXTS[moodOf(petState)]} \xB7 ${ageInDaysOf(petState, nowMilliseconds)} days old`),
    element("div", "code-pet-stats-subtitle", nextStage ? `${nextStage.minimumExperience - petState.experience} XP to ${nextStage.stageName}` : "Fully grown")
  );
  header.append(canvas, titles);
  stats.append(
    header,
    meter("Health", petState.health, MAXIMUM_HEALTH, "--color-go-green"),
    meter("Happiness", petState.happiness, MAXIMUM_HAPPINESS, "--color-here-amber"),
    element("div", "code-pet-stats-subtitle", `${petState.experience} XP \xB7 ${petState.goodMealStreak} clean meals in a row${petState.isGhost ? ` \xB7 ${3 - petState.goodMealStreak} more to come back` : ""}`)
  );
  if (petState.meals.length) {
    const meals = element("ul", "code-pet-meals");
    for (const meal of petState.meals.slice(0, 10)) {
      const mealRow = element("li", "code-pet-meal");
      mealRow.append(element("span", "code-pet-meal-score", `${meal.score}`), element("span", "", meal.cause ? `${MEAL_TEXTS[meal.mealKind]}: ${meal.cause}` : MEAL_TEXTS[meal.mealKind]));
      meals.append(mealRow);
    }
    stats.append(element("h3", "", "Meals"), scoreSparkline(petState.meals), meals);
  } else stats.append(element("div", "code-pet-stats-subtitle", "No meals yet. Finish an agent run and HLDE's code health judges will feed it."));
  containerElement.append(style, stats);
}
function renderGraveyard(containerElement, tombstones) {
  containerElement.replaceChildren();
  const stats = element("div", "code-pet-stats");
  stats.append(element("h2", "", "Graveyard"));
  if (!tombstones.length) stats.append(element("div", "code-pet-stats-subtitle", "Nobody here yet. Keep it that way."));
  for (const tombstone of tombstones) {
    const tombstoneRow = element("div");
    tombstoneRow.append(
      element("div", "", `\u{1FAA6} ${tombstone.petName}, ${tombstone.stageName}`),
      element("div", "code-pet-stats-subtitle", `${tombstone.ageInDays} days, ${tombstone.experience} XP. Died of ${tombstone.causeOfDeath} on ${new Date(tombstone.diedAtMilliseconds).toLocaleDateString()}.`)
    );
    stats.append(tombstoneRow);
  }
  containerElement.append(element("style", "", STATS_CSS), stats);
}

// src/pet-shared.js
var PET_STATE_SETTING_KEY = "petState";
var PET_CANVAS_PIXELS = 96;
var ON_DEMAND_REVIEW_RUN_ID_PREFIX = "review-";
function isRealAgentRunVerdict(verdict) {
  return typeof verdict?.runId === "string" && !verdict.runId.startsWith(ON_DEMAND_REVIEW_RUN_ID_PREFIX) && typeof verdict.score === "number";
}

// src/index.js
var GRAVEYARD_SETTING_KEY = "graveyard";
var POSITION_SETTING_KEY = "position";
var HIDDEN_SETTING_KEY = "isHidden";
var EATEN_RUN_IDS_SETTING_KEY = "eatenRunIds";
var MAXIMUM_EATEN_RUN_IDS = 200;
var FRAME_MILLISECONDS = 250;
var SPEECH_MILLISECONDS = 6e3;
var EATING_MILLISECONDS = 1500;
var SLEEP_AFTER_MILLISECONDS = 30 * 60 * 1e3;
var PETTING_HAPPINESS = 2;
var PETTING_COOLDOWN_MILLISECONDS = 2e3;
var DRAG_THRESHOLD_PIXELS = 4;
var DEFAULT_MARGIN_PIXELS = 24;
var STATUS_BAR_CLEARANCE_PIXELS = 40;
var OVERLAY_CSS = `
.code-pet{position:fixed;display:flex;flex-direction:column;align-items:center;user-select:none;-webkit-user-select:none;cursor:grab;touch-action:none}
.code-pet[data-dragging]{cursor:grabbing}
.code-pet canvas{width:${PET_CANVAS_PIXELS}px;height:${PET_CANVAS_PIXELS}px;image-rendering:pixelated}
.code-pet-bubble{position:absolute;bottom:calc(100% - 8px);max-width:220px;width:max-content;padding:6px 10px;border-radius:10px;background:var(--color-raised,#121217);color:var(--color-ink,#ececf1);box-shadow:0 0 0 1px var(--color-line-strong,#3a3a42),0 8px 24px rgb(0 0 0 / .4);font:12px/1.4 -apple-system,BlinkMacSystemFont,sans-serif;pointer-events:none}
.code-pet[data-bubble-side=left] .code-pet-bubble{right:0}
.code-pet[data-bubble-side=right] .code-pet-bubble{left:0}
.code-pet-bubble[hidden]{display:none}
`;
function activate(hlde) {
  let petState = null;
  let eatenRunIds = [];
  let speechTimer = 0;
  let momentaryMoodOrNull = null;
  let momentaryMoodTimer = 0;
  let lastPettedAtMilliseconds = 0;
  let frameNumber = 0;
  let settingsWriteQueue = Promise.resolve();
  const saveSetting = (settingKey, settingValue) => settingsWriteQueue = settingsWriteQueue.then(() => hlde.settings.set(settingKey, settingValue)).catch((error) => hlde.log("Could not save", settingKey, error));
  const repaintListeners = /* @__PURE__ */ new Set();
  const repaint = () => repaintListeners.forEach((listener) => listener());
  const petElement = document.createElement("div");
  petElement.className = "code-pet";
  petElement.title = "Your code pet. Drag it, click to pet it, double-click for stats.";
  const bubble = document.createElement("div");
  bubble.className = "code-pet-bubble";
  bubble.hidden = true;
  bubble.setAttribute("role", "status");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PET_CANVAS_PIXELS;
  petElement.append(bubble, canvas);
  const say = (speech) => {
    bubble.textContent = speech;
    bubble.hidden = false;
    clearTimeout(speechTimer);
    speechTimer = setTimeout(() => bubble.hidden = true, SPEECH_MILLISECONDS);
  };
  const showMomentaryMood = (mood) => {
    momentaryMoodOrNull = mood;
    clearTimeout(momentaryMoodTimer);
    momentaryMoodTimer = setTimeout(() => momentaryMoodOrNull = null, EATING_MILLISECONDS);
  };
  const currentMood = () => {
    if (momentaryMoodOrNull) return momentaryMoodOrNull;
    const isNapping = petState.lastFedAtMilliseconds && Date.now() - petState.lastFedAtMilliseconds > SLEEP_AFTER_MILLISECONDS && moodOf(petState) !== "ghost";
    return isNapping ? "sleeping" : null;
  };
  const savePet = () => {
    void saveSetting(PET_STATE_SETTING_KEY, petState);
    repaint();
  };
  const eat = async (verdict, isCatchingUp) => {
    if (!isRealAgentRunVerdict(verdict) || eatenRunIds.includes(verdict.runId)) return;
    eatenRunIds = [verdict.runId, ...eatenRunIds].slice(0, MAXIMUM_EATEN_RUN_IDS);
    void saveSetting(EATEN_RUN_IDS_SETTING_KEY, eatenRunIds);
    const meal = eatVerdict(petState, verdict, Date.now());
    petState = meal.petState;
    if (meal.tombstoneOrNull) {
      const graveyard = await hlde.settings.get(GRAVEYARD_SETTING_KEY) ?? [];
      void saveSetting(GRAVEYARD_SETTING_KEY, [meal.tombstoneOrNull, ...graveyard]);
      petState = hatchNewEgg(Date.now(), [meal.tombstoneOrNull.petName]);
    }
    savePet();
    if (!isCatchingUp) {
      showMomentaryMood("eating");
      say(meal.speech);
    }
  };
  let dragStartOrNull = null;
  petElement.addEventListener("pointerdown", (pointerEvent) => {
    const petBounds = petElement.getBoundingClientRect();
    dragStartOrNull = { pointerX: pointerEvent.clientX, pointerY: pointerEvent.clientY, left: petBounds.left, top: petBounds.top, hasMoved: false };
    petElement.setPointerCapture(pointerEvent.pointerId);
  });
  petElement.addEventListener("pointermove", (pointerEvent) => {
    if (!dragStartOrNull) return;
    const movedX = pointerEvent.clientX - dragStartOrNull.pointerX;
    const movedY = pointerEvent.clientY - dragStartOrNull.pointerY;
    if (!dragStartOrNull.hasMoved && Math.hypot(movedX, movedY) < DRAG_THRESHOLD_PIXELS) return;
    dragStartOrNull.hasMoved = true;
    petElement.dataset.dragging = "";
    placePet({ left: dragStartOrNull.left + movedX, top: dragStartOrNull.top + movedY });
  });
  petElement.addEventListener("pointerup", () => {
    const dragStart = dragStartOrNull;
    dragStartOrNull = null;
    delete petElement.dataset.dragging;
    if (dragStart?.hasMoved) return void saveSetting(POSITION_SETTING_KEY, { left: parseFloat(petElement.style.left), top: parseFloat(petElement.style.top) });
    if (!petState || Date.now() - lastPettedAtMilliseconds < PETTING_COOLDOWN_MILLISECONDS) return;
    lastPettedAtMilliseconds = Date.now();
    if (petState.isGhost) return say("Petting a ghost does nothing. Clean code does.");
    petState = { ...petState, happiness: Math.min(MAXIMUM_HAPPINESS, petState.happiness + PETTING_HAPPINESS) };
    showMomentaryMood("happy");
    say(petState.hasHatched ? "\u2665" : "The egg feels warm.");
    savePet();
  });
  petElement.addEventListener("dblclick", () => void hlde.panes.open("pet"));
  function placePet({ left, top }) {
    const maximumLeft = innerWidth - PET_CANVAS_PIXELS;
    const maximumTop = innerHeight - PET_CANVAS_PIXELS - STATUS_BAR_CLEARANCE_PIXELS;
    petElement.style.left = `${Math.max(0, Math.min(maximumLeft, left))}px`;
    petElement.style.top = `${Math.max(0, Math.min(maximumTop, top))}px`;
    petElement.dataset.bubbleSide = left + PET_CANVAS_PIXELS / 2 > innerWidth / 2 ? "left" : "right";
  }
  const defaultPosition = () => ({ left: innerWidth - PET_CANVAS_PIXELS - DEFAULT_MARGIN_PIXELS, top: innerHeight - PET_CANVAS_PIXELS - STATUS_BAR_CLEARANCE_PIXELS - DEFAULT_MARGIN_PIXELS });
  let savedPositionOrNull = null;
  const keepPetInWindow = () => placePet(savedPositionOrNull ?? defaultPosition());
  const animationTimer = setInterval(() => {
    if (!petState) return;
    frameNumber += 1;
    drawPet(canvas, petState, frameNumber, currentMood());
  }, FRAME_MILLISECONDS);
  let isHidden = false;
  let mountedOverlayOrNull = null;
  const overlayContribution = {
    id: "pet",
    render: (containerElement) => {
      const style = document.createElement("style");
      style.textContent = OVERLAY_CSS;
      containerElement.append(style, petElement);
      keepPetInWindow();
      addEventListener("resize", keepPetInWindow);
      return () => {
        removeEventListener("resize", keepPetInWindow);
        style.remove();
        petElement.remove();
      };
    }
  };
  const showOrHidePet = () => {
    if (isHidden) {
      mountedOverlayOrNull?.();
      mountedOverlayOrNull = null;
    } else if (!mountedOverlayOrNull) mountedOverlayOrNull = hlde.slots.add("window.overlay", overlayContribution);
  };
  hlde.slots.add("statusBar.right", {
    id: "pet-heart",
    render: (containerElement) => {
      const { React, createRoot } = hlde.react;
      const root = createRoot(containerElement);
      const StatusHeart = () => {
        const [, setRepaintCount] = React.useState(0);
        React.useEffect(() => {
          const listener = () => setRepaintCount((repaintCount) => repaintCount + 1);
          repaintListeners.add(listener);
          return () => repaintListeners.delete(listener);
        }, []);
        if (!petState) return null;
        const mood = moodOf(petState);
        const heart = mood === "ghost" ? "\u{1F47B}" : mood === "sick" ? "\u{1F922}" : "\u2665";
        return React.createElement(hlde.widgets.StatusBarItem, { title: `${petState.petName}: ${petState.health} health. Open its stats.`, onClick: () => hlde.panes.open("pet") }, `${heart} ${petState.health}`);
      };
      root.render(React.createElement(StatusHeart));
      return () => root.unmount();
    }
  });
  const registerLivePane = (id, title, renderInto) => hlde.panes.register({
    id,
    title,
    render: (containerElement) => {
      const renderPane = () => void renderInto(containerElement);
      renderPane();
      repaintListeners.add(renderPane);
      return () => repaintListeners.delete(renderPane);
    }
  });
  const renamePet = (newPetName) => {
    petState = { ...petState, petName: newPetName };
    savePet();
    say(`I'm ${petState.petName} now.`);
  };
  registerLivePane("pet", "Pet", (containerElement) => petState && renderPetStats(containerElement, petState, Date.now(), renamePet));
  registerLivePane("graveyard", "Graveyard", async (containerElement) => renderGraveyard(containerElement, await hlde.settings.get(GRAVEYARD_SETTING_KEY) ?? []));
  hlde.commands.register({ id: "show-stats", title: "Code Pet: Show Stats", run: () => hlde.panes.open("pet") });
  hlde.commands.register({ id: "show-graveyard", title: "Code Pet: Show Graveyard", run: () => hlde.panes.open("graveyard") });
  hlde.commands.register({
    id: "toggle",
    title: "Code Pet: Hide or Show",
    run: () => {
      isHidden = !isHidden;
      void saveSetting(HIDDEN_SETTING_KEY, isHidden);
      showOrHidePet();
    }
  });
  hlde.commands.register({ id: "rename", title: "Code Pet: Rename", run: () => hlde.panes.open("pet") });
  hlde.agentTools.register({
    name: "status",
    description: "How the developer's Code Pet is doing. It eats HLDE's code-health verdict on each finished agent run: clean, small changes make it grow; duplication, scope creep, reinvented features and changes that fail the validator make it sick, then a ghost. Returns its stage, mood, health, happiness, XP and latest meals with what made it sick.",
    inputSchema: { type: "object", properties: {} },
    run: async () => JSON.stringify(statusSummaryOf(petState, Date.now()), null, 2)
  });
  hlde.events.on("codeHealthVerdict", (verdict) => void eat(verdict, false).catch((error) => hlde.log("Could not eat a verdict:", error)));
  void (async () => {
    const [savedPetState, savedEatenRunIds, savedPosition, savedIsHidden] = await Promise.all([PET_STATE_SETTING_KEY, EATEN_RUN_IDS_SETTING_KEY, POSITION_SETTING_KEY, HIDDEN_SETTING_KEY].map((settingKey) => hlde.settings.get(settingKey)));
    const isFirstLaunch = !savedPetState;
    petState = savedPetState ?? hatchNewEgg(Date.now());
    eatenRunIds = savedEatenRunIds ?? [];
    savedPositionOrNull = savedPosition ?? null;
    isHidden = savedIsHidden === true;
    showOrHidePet();
    const recentVerdicts = (await hlde.codeHealth.recent()).filter(isRealAgentRunVerdict).reverse();
    if (isFirstLaunch) {
      eatenRunIds = recentVerdicts.map((verdict) => verdict.runId).reverse().slice(0, MAXIMUM_EATEN_RUN_IDS);
      void saveSetting(EATEN_RUN_IDS_SETTING_KEY, eatenRunIds);
      savePet();
      say("An egg appeared. Finish an agent run with clean code to hatch it.");
    } else for (const verdict of recentVerdicts) await eat(verdict, true);
    repaint();
    hlde.log(`Code Pet is ready: ${petState.petName}, ${petState.health} health`);
  })().catch((error) => hlde.log("Code Pet could not start:", error));
  return () => {
    clearInterval(animationTimer);
    clearTimeout(speechTimer);
    clearTimeout(momentaryMoodTimer);
    mountedOverlayOrNull?.();
  };
}
export {
  activate as default
};
