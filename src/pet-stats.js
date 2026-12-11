// The pet's stats page, plain DOM so the desktop pane and the phone page share it.
import { MAXIMUM_HAPPINESS, MAXIMUM_HEALTH, ageInDaysOf, moodOf, nextStageOf, stageOf } from "./pet-life.js";
import { drawPet } from "./pet-renderer.js";

const STATS_CSS = `
.ducky-stats{display:flex;flex-direction:column;gap:16px;padding:20px;max-width:520px;color:var(--color-ink,#ececf1);font:13px/1.5 -apple-system,BlinkMacSystemFont,sans-serif}
.ducky-stats-header{display:flex;align-items:center;gap:16px}
.ducky-stats-header canvas{image-rendering:pixelated;width:128px;height:128px}
.ducky-stats h2{margin:0;font-size:18px}
.ducky-name-field{font:inherit;color:inherit;background:transparent;border:0;border-bottom:1px dashed var(--color-line-strong,#3a3a42);padding:0;width:12em}
.ducky-name-field:focus{outline:none;border-bottom-color:var(--color-focus-blue,#6a9cf0)}
.ducky-start-over{font:inherit;color:inherit;background:var(--color-surface-raised,#1a1a20);border:1px solid var(--color-line-strong,#3a3a42);border-radius:6px;padding:6px 10px;margin-top:10px;cursor:pointer}
.ducky-stats-subtitle{color:var(--color-ink-muted,#8a8a96)}
.ducky-meter{display:grid;grid-template-columns:90px 1fr 48px;align-items:center;gap:8px}
.ducky-meter-track{height:8px;border-radius:4px;background:var(--color-field,#1a1a20);overflow:hidden}
.ducky-meter-fill{height:100%;border-radius:4px}
.ducky-meals{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;list-style:none}
.ducky-meal{display:flex;gap:8px;color:var(--color-ink-soft,#c4c4cc)}
.ducky-meal-score{width:40px;text-align:right;font-variant-numeric:tabular-nums}
.ducky-stats h3{margin:0;font-size:13px;color:var(--color-ink-muted,#8a8a96);font-weight:500}
`;
const MOOD_TEXTS = { happy: "Happy", calm: "Calm", sick: "Sick", ghost: "Dead" };
const MEAL_TEXTS = { good: "Clean meal", meh: "Meh", slop: "Slop" };
const SPARKLINE_WIDTH = 480;
const SPARKLINE_HEIGHT = 48;

function element(tagName, className, textContent) {
  const createdElement = document.createElement(tagName);
  if (className) createdElement.className = className;
  if (textContent !== undefined) createdElement.textContent = textContent;
  return createdElement;
}

function meter(label, value, maximum, colorToken) {
  const meterRow = element("div", "ducky-meter");
  const meterTrack = element("div", "ducky-meter-track");
  const meterFill = element("div", "ducky-meter-fill");
  meterFill.style.width = `${Math.round((value / maximum) * 100)}%`;
  meterFill.style.background = `var(${colorToken})`;
  meterTrack.append(meterFill);
  meterRow.append(element("span", "", label), meterTrack, element("span", "", `${value}`));
  return meterRow;
}

// Meal scores oldest to newest, around a zero line.
function scoreSparkline(meals) {
  const svgNamespace = "http://www.w3.org/2000/svg";
  const sparkline = document.createElementNS(svgNamespace, "svg");
  sparkline.setAttribute("viewBox", `0 0 ${SPARKLINE_WIDTH} ${SPARKLINE_HEIGHT}`);
  sparkline.setAttribute("width", "100%");
  sparkline.setAttribute("role", "img");
  sparkline.setAttribute("aria-label", "Scores of the latest meals");
  const scores = [...meals].reverse().map((meal) => meal.score);
  const yOf = (score) => SPARKLINE_HEIGHT / 2 - (score / 100) * (SPARKLINE_HEIGHT / 2 - 2);
  const zeroLine = document.createElementNS(svgNamespace, "line");
  Object.entries({ x1: 0, x2: SPARKLINE_WIDTH, y1: yOf(0), y2: yOf(0), stroke: "var(--color-ink-muted,#8a8a96)", "stroke-dasharray": "2 4" }).forEach(([name, value]) => zeroLine.setAttribute(name, value));
  sparkline.append(zeroLine);
  if (scores.length > 1) {
    const scoreLine = document.createElementNS(svgNamespace, "polyline");
    scoreLine.setAttribute("points", scores.map((score, index) => `${(index / (scores.length - 1)) * SPARKLINE_WIDTH},${yOf(score)}`).join(" "));
    scoreLine.setAttribute("fill", "none");
    scoreLine.setAttribute("stroke", "var(--color-focus-blue,#6a9cf0)");
    scoreLine.setAttribute("stroke-width", "2");
    sparkline.append(scoreLine);
  }
  return sparkline;
}

// onRenameOrNull adds a name field and onStartOverOrNull a Start over button for a dead pet (the desktop's; the phone only reads).
export function renderPetStats(containerElement, petState, nowMilliseconds, onRenameOrNull = null, onStartOverOrNull = null) {
  containerElement.replaceChildren();
  const style = element("style", "", STATS_CSS);
  const stats = element("div", "ducky-stats");
  const header = element("div", "ducky-stats-header");
  const canvas = element("canvas");
  canvas.width = canvas.height = 128;
  drawPet(canvas, petState, 1);
  const titles = element("div");
  const stageTitle = stageOf(petState).stageTitle;
  const nextStage = nextStageOf(petState);
  const nameElement = element("h2", "", petState.petName);
  if (onRenameOrNull) {
    const nameField = element("input", "ducky-name-field");
    nameField.value = petState.petName;
    nameField.maxLength = 24;
    nameField.setAttribute("aria-label", "Pet name");
    nameField.addEventListener("change", () => nameField.value.trim() && onRenameOrNull(nameField.value.trim()));
    nameElement.replaceChildren(nameField);
  }
  titles.append(
    nameElement,
    element("div", "ducky-stats-subtitle", `${stageTitle} · ${MOOD_TEXTS[moodOf(petState)]} · ${ageInDaysOf(petState, nowMilliseconds)} days old`),
    element("div", "ducky-stats-subtitle", nextStage ? `${nextStage.minimumExperience - petState.experience} XP to ${nextStage.stageTitle}` : "Fully grown"),
  );
  header.append(canvas, titles);
  stats.append(
    header,
    meter("Health", petState.health, MAXIMUM_HEALTH, "--color-go-green"),
    meter("Happiness", petState.happiness, MAXIMUM_HAPPINESS, "--color-here-amber"),
    element("div", "ducky-stats-subtitle", petState.isGhost ? `Died at ${petState.experience} XP. It cannot come back.` : `${petState.experience} XP · ${petState.goodMealStreak} clean meals in a row`),
  );
  if (petState.isGhost && onStartOverOrNull) {
    const startOverButton = element("button", "ducky-start-over", "Start over with a new egg");
    startOverButton.addEventListener("click", onStartOverOrNull);
    stats.append(startOverButton);
  }
  if (petState.meals.length) {
    const meals = element("ul", "ducky-meals");
    for (const meal of petState.meals.slice(0, 10)) {
      const mealRow = element("li", "ducky-meal");
      mealRow.append(element("span", "ducky-meal-score", `${meal.score}`), element("span", "", meal.cause ? `${MEAL_TEXTS[meal.mealKind]}: ${meal.cause}` : MEAL_TEXTS[meal.mealKind]));
      meals.append(mealRow);
    }
    stats.append(element("h3", "", "Meals"), scoreSparkline(petState.meals), meals);
  } else stats.append(element("div", "ducky-stats-subtitle", "No meals yet. Finish an agent run and HLDE's code health judges will feed it."));
  containerElement.append(style, stats);
}

export function renderGraveyard(containerElement, tombstones) {
  containerElement.replaceChildren();
  const stats = element("div", "ducky-stats");
  stats.append(element("h2", "", "Graveyard"));
  if (!tombstones.length) stats.append(element("div", "ducky-stats-subtitle", "Nobody here yet. Keep it that way."));
  for (const tombstone of tombstones) {
    const tombstoneRow = element("div");
    tombstoneRow.append(
      element("div", "", `🪦 ${tombstone.petName}, ${tombstone.stageName}`),
      element("div", "ducky-stats-subtitle", `${tombstone.ageInDays} days, ${tombstone.experience} XP. Died of ${tombstone.causeOfDeath} on ${new Date(tombstone.diedAtMilliseconds).toLocaleDateString()}.`),
    );
    stats.append(tombstoneRow);
  }
  containerElement.append(element("style", "", STATS_CSS), stats);
}
