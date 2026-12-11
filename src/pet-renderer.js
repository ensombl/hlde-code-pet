// Draws the pet on a canvas in HLDE's own colors, with a mood and an animation frame.
import { SPRITE_SIZE, SPRITES_BY_STAGE_NAME } from "./pet-sprites.js";
import { moodOf, stageOf } from "./pet-life.js";

// Body colors per stage, from HLDE's design tokens (with fallbacks outside HLDE).
const BODY_TOKENS_BY_STAGE_NAME = {
  egg: ["--color-ink-soft", "#c4c4cc"],
  baby: ["--color-here-amber", "#f2b23a"],
  child: ["--color-agent-orange", "#e8875a"],
  teen: ["--color-detail-blue", "#9fb4e0"],
  adult: ["--color-merged-violet", "#a371f7"],
  elder: ["--color-focus-blue", "#6a9cf0"],
};
const SICK_TOKEN = ["--color-go-green", "#4ade80"];
const EYE_TOKEN = ["--color-void", "#000000"];
const HIGHLIGHT_TOKEN = ["--color-white", "#ffffff"];
const CHEEK_TOKEN = ["--color-alarm-red", "#e05050"];
const LEAF_TOKEN = ["--color-go-green", "#4ade80"];
const GREY_TOKEN = ["--color-ink-muted", "#8a8a96"];
const GHOST_TOKEN = ["--color-ink", "#ececf1"];
const GHOST_OPACITY = 0.55;
// Frames (a frame is a quarter second) between blinks.
const BLINK_EVERY_FRAMES = 14;

function tokenColor([tokenName, fallbackColor]) {
  return getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim() || fallbackColor;
}

// Darkens or lightens a #rrggbb color by an amount from -1 to 1.
function shadeOf(hexColor, amount) {
  const channels = (hexColor.match(/^#?([0-9a-f]{6})$/i)?.[1] ?? "888888").match(/../g).map((channel) => parseInt(channel, 16));
  const shaded = channels.map((channel) => Math.round(amount < 0 ? channel * (1 + amount) : channel + (255 - channel) * amount));
  return `rgb(${shaded.join(" ")})`;
}

// mood: from moodOf, or "eating" and "sleeping" for a moment.
export function drawPet(canvas, petState, frameNumber, momentaryMoodOrNull = null) {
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
    G: tokenColor(GREY_TOKEN),
  };
  const isBlinking = frameNumber % BLINK_EVERY_FRAMES === 0 || mood === "sleeping";
  const isMouthOpen = mood === "eating" && frameNumber % 2 === 0;
  // Alive pets bounce a pixel; ghosts float on a slow wave.
  const verticalOffset = mood === "ghost" ? Math.round(Math.sin(frameNumber / 3) * 1.5) - 1 : stageName !== "egg" && frameNumber % 2 === 0 ? 1 : 0;
  const eggWobble = stageName === "egg" && frameNumber % 8 === 0 ? 1 : 0;
  drawingContext.clearRect(0, 0, canvas.width, canvas.height);
  drawingContext.globalAlpha = mood === "ghost" ? GHOST_OPACITY : 1;
  SPRITES_BY_STAGE_NAME[stageName].forEach((spriteRow, rowIndex) => {
    // A ghost's lowest rows fade into a wavy hem.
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
    // Two flies circle a sick pet.
    drawingContext.fillStyle = tokenColor(EYE_TOKEN);
    for (const flyPhase of [0, Math.PI]) {
      const flyAngle = frameNumber / 2 + flyPhase;
      drawingContext.fillRect(Math.round((8 + Math.cos(flyAngle) * 6) * pixelSize), Math.round((4 + Math.sin(flyAngle) * 2) * pixelSize), pixelSize, pixelSize);
    }
  }
  if (mood === "sleeping") {
    drawingContext.fillStyle = tokenColor(GREY_TOKEN);
    drawingContext.font = `${pixelSize * 3}px ui-monospace, monospace`;
    drawingContext.fillText("z", 12 * pixelSize, (3 - (frameNumber % 3)) * pixelSize + pixelSize * 2);
  }
}
