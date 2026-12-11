// Draws Ducky as 64 × 64 pixel art: a rubber duck in profile, bobbing on a little waterline. It is
// built from shapes rather than fixed bitmaps, so every stage and mood shares one look: a dark
// outline, shading lit from the top left, a sparkly eye, and ripples that move.
import { moodOf, stageOf } from "./pet-life.js";

export const SPRITE_SIZE = 64;
const WATERLINE_ROW = 50;
// A grown duck: a longer neck, a taller body, and a head and eyes smaller next to it.
const GROWN_DUCK_SHAPE = { bodyHalfWidth: 20, bodyHalfHeight: 13, headRadius: 10, beakLength: 9, eyeSize: 3, neckLength: 8 };
// Per stage: body and head sizes in pixels, beak length, and the details it has grown.
const DUCK_SHAPES_BY_STAGE_NAME = {
  duckling: { bodyHalfWidth: 11, bodyHalfHeight: 7, headRadius: 9.5, beakLength: 5, eyeSize: 3, hasFluffTuft: true },
  fledgling: { bodyHalfWidth: 14, bodyHalfHeight: 9, headRadius: 9.5, beakLength: 6, eyeSize: 3, neckLength: 2, hasFluffTuft: true },
  // Growing up: a longer neck, a taller body, and a head and eyes smaller next to it.
  teen: { bodyHalfWidth: 17, bodyHalfHeight: 11, headRadius: 10, beakLength: 8, eyeSize: 3, neckLength: 5, hasCurl: true },
  duck: { bodyHalfWidth: 20, bodyHalfHeight: 13, headRadius: 10, beakLength: 9, eyeSize: 3, neckLength: 8, hasCurl: true },
  graduate: { ...GROWN_DUCK_SHAPE, hasGraduationCap: true },
  // The consulting career: each rank dresses the part.
  analyst: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: null, tieColor: "#3d6fd6", hasLanyard: true } },
  consultant: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#6b7387", tieColor: "#3d6fd6" } },
  "senior-consultant": { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#2c3a66", tieColor: "#d63a4a", hasCoffee: true, hasSlickedHair: true } },
  manager: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#3a3f4c", tieColor: "#d63a4a", hasPhone: true, hasSlickedHair: true } },
  principal: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#3b4152", tieColor: "#e8b730", hasPocketSquare: true, hasBriefcase: true, hasSlickedHair: true } },
  partner: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#30323e", hasPinstripes: true, tieColor: "#e8b730", hasPocketSquare: true, hasSunglassesUp: true, hasSlickedHair: true } },
  "consultant-of-consultants": { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#4b2a7a", tieColor: "#e8b730", hasPocketSquare: true, hasCrown: true, hasMiniConsultants: true } },
};
const DUCK_YELLOW = "#ffd43b";
const DUCKLING_YELLOW = "#ffe680";
const BEAK_ORANGE = "#ff8f1f";
const EGG_CREAM = "#f6eedc";
const NEST_BROWN = "#9a6a3a";
const SICK_GREEN = "#8fbf3a";
const GHOST_WHITE = "#e6edff";
const GHOST_EYE_COLOR = "#2a2f5c";
const HALO_COLOR = "#ffd84d";
const HALO_SHINE_COLOR = "#fff3b0";
const TONGUE_COLOR = "#ff8fb0";
const EYE_COLOR = "#1b1424";
const SPARKLE_COLOR = "#ffffff";
const BLUSH_COLOR = "#ff8a8a";
const MOUTH_COLOR = "#7a2230";
const WATER_COLOR = "#5fb4ff";
const SWEAT_COLOR = "#8fd0ff";
const HEART_COLOR = "#ff5c7a";
const SHIRT_WHITE = "#f4f6fb";
const GOLD = "#e8b730";
const GOLD_SHINE = "#fff0a8";
const JEWEL_RED = "#e0304a";
const PHONE_BLACK = "#1c1d24";
const LEATHER_BROWN = "#7a4a26";
const LANYARD_BLUE = "#2d4fa8";
const COFFEE_BROWN = "#6b3e22";
const CAP_COLOR = "#2b2840";
const CAP_EDGE_COLOR = "#16141f";
const TASSEL_COLOR = "#ffb020";
// A ghost flickers between these opacities.
const GHOST_MINIMUM_OPACITY = 0.5;
const GHOST_MAXIMUM_OPACITY = 0.8;
const SUBMERGED_TINT = 0.45;
// Frames (a frame is a quarter second) between blinks.
const BLINK_EVERY_FRAMES = 16;
const HEART_PIXELS = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];

const channelsOf = (hexColor) => hexColor.slice(1).match(/../g).map((channel) => parseInt(channel, 16));
const hexOf = (channels) => `#${channels.map((channel) => Math.round(Math.max(0, Math.min(255, channel))).toString(16).padStart(2, "0")).join("")}`;
const mixOf = (firstHex, secondHex, amount) => hexOf(channelsOf(firstHex).map((channel, index) => channel + (channelsOf(secondHex)[index] - channel) * amount));
// Light toward a warm white, dark toward a deep plum, which reads warmer than grey on yellow.
const lightOf = (hexColor, amount) => mixOf(hexColor, "#fffbea", amount);
const darkOf = (hexColor, amount) => mixOf(hexColor, "#2a1530", amount);
const paletteOf = (baseColor) => ({ base: baseColor, highlight: lightOf(baseColor, 0.55), shade: darkOf(baseColor, 0.22), deepShade: darkOf(baseColor, 0.42), outline: darkOf(baseColor, 0.85) });

// The pixel grid: null is empty, otherwise a color. Later writes win; parts tracks which shape owns a pixel.
function createCanvasGrid() {
  return { colors: Array.from({ length: SPRITE_SIZE }, () => Array(SPRITE_SIZE).fill(null)) };
}
function setPixel(grid, x, y, color) {
  const [roundedX, roundedY] = [Math.round(x), Math.round(y)];
  if (roundedX >= 0 && roundedY >= 0 && roundedX < SPRITE_SIZE && roundedY < SPRITE_SIZE) grid.colors[roundedY][roundedX] = color;
}
const pixelAt = (grid, x, y) => grid.colors[y]?.[x] ?? null;

// Fills an ellipse, shading each pixel by how it faces a light at the top left.
function fillShadedEllipse(grid, centerX, centerY, halfWidth, halfHeight, palette, isEggShaped = false) {
  for (let y = Math.floor(centerY - halfHeight - 1); y <= Math.ceil(centerY + halfHeight + 1); y++) {
    for (let x = Math.floor(centerX - halfWidth - 1); x <= Math.ceil(centerX + halfWidth + 1); x++) {
      const normalizedY = (y + 0.5 - centerY) / halfHeight;
      const widthHere = isEggShaped ? halfWidth * (1 - 0.2 * Math.max(0, -normalizedY)) : halfWidth;
      const normalizedX = (x + 0.5 - centerX) / widthHere;
      if (normalizedX ** 2 + normalizedY ** 2 > 1) continue;
      const facingLight = -(normalizedX * 0.5 + normalizedY * 0.85);
      setPixel(grid, x, y, facingLight > 0.6 ? palette.highlight : facingLight < -0.72 ? palette.deepShade : facingLight < -0.3 ? palette.shade : palette.base);
    }
  }
}

function fillTriangle(grid, [firstX, firstY], [secondX, secondY], [thirdX, thirdY], color) {
  const sideOf = (pointX, pointY, [startX, startY], [endX, endY]) => (pointX - endX) * (startY - endY) - (startX - endX) * (pointY - endY);
  for (let y = Math.floor(Math.min(firstY, secondY, thirdY)); y <= Math.ceil(Math.max(firstY, secondY, thirdY)); y++)
    for (let x = Math.floor(Math.min(firstX, secondX, thirdX)); x <= Math.ceil(Math.max(firstX, secondX, thirdX)); x++) {
      const sides = [sideOf(x + 0.5, y + 0.5, [firstX, firstY], [secondX, secondY]), sideOf(x + 0.5, y + 0.5, [secondX, secondY], [thirdX, thirdY]), sideOf(x + 0.5, y + 0.5, [thirdX, thirdY], [firstX, firstY])];
      if (sides.every((side) => side >= 0) || sides.every((side) => side <= 0)) setPixel(grid, x, y, color);
    }
}

// Every empty pixel touching a filled one becomes the outline, so the silhouette reads on any background.
function outlineGrid(grid, outlineColor) {
  const outlinePixels = [];
  for (let y = 0; y < SPRITE_SIZE; y++)
    for (let x = 0; x < SPRITE_SIZE; x++)
      if (!pixelAt(grid, x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([stepX, stepY]) => pixelAt(grid, x + stepX, y + stepY))) outlinePixels.push([x, y]);
  for (const [x, y] of outlinePixels) grid.colors[y][x] = outlineColor;
}

function drawEgg(grid, frameNumber) {
  const eggRock = frameNumber % 12 < 2 ? (frameNumber % 12 === 0 ? -1 : 1) : 0;
  const palette = paletteOf(EGG_CREAM);
  fillShadedEllipse(grid, 32 + eggRock, 36, 10, 13, palette, true);
  for (const [spotX, spotY] of [[-4, -4], [3, -7], [5, 2], [-2, 5], [-6, 1]]) {
    setPixel(grid, 32 + eggRock + spotX, 36 + spotY, palette.shade);
    setPixel(grid, 33 + eggRock + spotX, 36 + spotY, palette.shade);
    setPixel(grid, 32 + eggRock + spotX, 37 + spotY, palette.shade);
  }
  outlineGrid(grid, palette.outline);
  // A little nest of twigs.
  const nestPalette = paletteOf(NEST_BROWN);
  for (let x = 19; x <= 45; x++) {
    const curve = Math.round(((x - 32) / 13) ** 2 * 3);
    setPixel(grid, x, 47 - curve, (x + frameNumber) % 5 === 0 ? nestPalette.highlight : nestPalette.base);
    setPixel(grid, x, 48 - curve, nestPalette.shade);
    setPixel(grid, x, 49 - curve, (x % 3 === 0 ? nestPalette.base : nestPalette.deepShade));
  }
}

// mood: from moodOf, or "eating", "happy" and "sleeping" for a moment.
export function drawPet(canvas, petState, frameNumber, momentaryMoodOrNull = null) {
  const stageName = stageOf(petState).stageName;
  const mood = momentaryMoodOrNull ?? moodOf(petState);
  const grid = createCanvasGrid();
  const drawingContext = canvas.getContext("2d");
  const pixelSize = canvas.width / SPRITE_SIZE;
  drawingContext.clearRect(0, 0, canvas.width, canvas.height);
  if (stageName === "egg") {
    drawEgg(grid, frameNumber);
    paintGrid(drawingContext, grid, pixelSize, 1);
    if (mood === "sleeping") drawSleepingZ(drawingContext, frameNumber, pixelSize);
    return;
  }
  const isGhost = mood === "ghost";
  const duckShape = DUCK_SHAPES_BY_STAGE_NAME[stageName];
  let bodyColor = isGhost ? GHOST_WHITE : stageName === "duckling" ? DUCKLING_YELLOW : DUCK_YELLOW;
  let beakColor = isGhost ? "#b9c0d8" : BEAK_ORANGE;
  if (mood === "sick") {
    bodyColor = mixOf(bodyColor, SICK_GREEN, 0.5);
    beakColor = mixOf(beakColor, SICK_GREEN, 0.35);
  }
  // A ghost is shaded lightly, so it stays pale and see-through instead of turning grey.
  const bodyPalette = isGhost ? { ...paletteOf(bodyColor), highlight: "#ffffff", shade: "#b7c4ee", deepShade: "#8f9dd4", outline: "#4f5a96" } : paletteOf(bodyColor);
  const beakPalette = paletteOf(beakColor);
  const { bodyHalfWidth, bodyHalfHeight, headRadius, beakLength, eyeSize } = duckShape;

  // Bobbing on the water; a ghost floats higher on a slow wave, a sleeper bobs slowly.
  const bobOffset = isGhost ? Math.round(Math.sin(frameNumber / 3) * 2) - 6 : Math.round(Math.sin(frameNumber / (mood === "sleeping" ? 4 : 2)) * 0.8);
  const bodyCenterX = 30 - (duckShape.bodyHalfWidth - 14) * 0.25;
  const bodyCenterY = WATERLINE_ROW - bodyHalfHeight * 0.65 + bobOffset;
  // A sick or sleeping duck's head droops a little.
  const headDroop = mood === "sick" || mood === "sleeping" ? 2 : 0;
  const headCenterX = bodyCenterX + bodyHalfWidth * 0.38;
  const neckLength = duckShape.neckLength ?? 0;
  const headCenterY = bodyCenterY - bodyHalfHeight - headRadius * 0.42 - neckLength + headDroop;

  // Tail, body and head share one outline.
  // A Senior Consultant wears a navy suit over the body, tail and wing; a ghost's suit is as pale as the rest of it.
  const outfit = duckShape.outfit ?? null;
  const suitColorOrNull = outfit?.suitColor ?? null;
  const suitPalette = suitColorOrNull && !isGhost ? { ...paletteOf(suitColorOrNull), highlight: mixOf(suitColorOrNull, "#ffffff", 0.18) } : bodyPalette;
  const tailBaseX = bodyCenterX - bodyHalfWidth * 0.78;
  fillTriangle(grid, [tailBaseX, bodyCenterY - bodyHalfHeight * 0.05], [bodyCenterX - bodyHalfWidth * 1.12, bodyCenterY - bodyHalfHeight * 1.05], [tailBaseX + bodyHalfWidth * 0.3, bodyCenterY - bodyHalfHeight * 0.55], suitPalette.shade);
  fillShadedEllipse(grid, bodyCenterX, bodyCenterY, bodyHalfWidth, bodyHalfHeight, suitPalette);
  if (neckLength) {
    // The neck joins the head to the body, leaning slightly back.
    const neckTopY = headCenterY + headRadius * 0.4;
    const neckBottomY = bodyCenterY - bodyHalfHeight + 3;
    fillShadedEllipse(grid, headCenterX - 1.5, (neckTopY + neckBottomY) / 2, headRadius * 0.6, (neckBottomY - neckTopY) / 2 + 2, bodyPalette);
  }
  fillShadedEllipse(grid, headCenterX, headCenterY, headRadius, headRadius, bodyPalette);
  // The beak: an upper bill, and a lower one that drops when the duck quacks or eats.
  const isBeakOpen = mood === "eating" ? frameNumber % 2 === 0 : mood === "happy" || isGhost;
  const beakStartX = headCenterX + headRadius * 0.62;
  const beakY = headCenterY + headRadius * 0.18;
  fillShadedEllipse(grid, beakStartX + beakLength * 0.55, beakY, beakLength * 0.75, 2.4, beakPalette);
  fillShadedEllipse(grid, beakStartX + beakLength * 0.45, beakY + (isBeakOpen ? 4 : 2.6), beakLength * 0.6, 1.7, { ...beakPalette, base: beakPalette.shade, highlight: beakPalette.base });
  if (isGhost) {
    // No waterline: the body trails off into swaying, tattered wisps like a sheet ghost.
    const hemRow = Math.round(bodyCenterY + bodyHalfHeight * 0.55);
    for (let y = hemRow; y < SPRITE_SIZE; y++) for (let x = 0; x < SPRITE_SIZE; x++) grid.colors[y][x] = null;
    const tendrilCount = Math.max(3, Math.round(bodyHalfWidth / 4));
    const hemLeftX = bodyCenterX - bodyHalfWidth * 0.85;
    const tendrilSpacing = (bodyHalfWidth * 1.7) / tendrilCount;
    for (let tendrilIndex = 0; tendrilIndex < tendrilCount; tendrilIndex++) {
      const tendrilLength = 4 + ((tendrilIndex * 3 + Math.floor(frameNumber / 3)) % 4);
      for (let step = 0; step < tendrilLength; step++) {
        const sway = Math.round(Math.sin(frameNumber / 2 + tendrilIndex + step / 2) * (step / 3));
        const tendrilWidth = Math.max(1, Math.round((tendrilSpacing * 0.8) * (1 - step / tendrilLength)));
        for (let offsetX = 0; offsetX < tendrilWidth; offsetX++) setPixel(grid, hemLeftX + tendrilIndex * tendrilSpacing + offsetX + sway + (tendrilSpacing * 0.8 - tendrilWidth) / 2, hemRow + step, step < 2 ? bodyPalette.shade : bodyPalette.base);
      }
    }
  }
  if (duckShape.hasFluffTuft || duckShape.hasCurl) {
    const tuftColor = bodyPalette.base;
    const tuftTopY = headCenterY - headRadius;
    const tuftPixels = duckShape.hasCurl ? [[0, 0], [0, -1], [1, -2], [2, -2], [3, -1], [2, 0]] : [[-2, 0], [-2, -1], [0, 0], [0, -1], [0, -2], [2, 0], [2, -1]];
    for (const [offsetX, offsetY] of tuftPixels) setPixel(grid, headCenterX - 1 + offsetX, tuftTopY + offsetY, tuftColor);
  }
  if (outfit?.hasMiniConsultants) {
    // The consultants it consults: two little suited ducks bobbing in front, looking up at the boss.
    for (const [miniX, miniPhase] of [[51, 0], [59, 1]]) {
      const miniY = WATERLINE_ROW - 2 + ((frameNumber + miniPhase) % 2);
      fillShadedEllipse(grid, miniX, miniY, 3.5, 2.5, isGhost ? bodyPalette : paletteOf("#2c3a66"));
      fillShadedEllipse(grid, miniX - 1, miniY - 4, 2.4, 2.4, bodyPalette);
      setPixel(grid, miniX - 4, miniY - 4, isGhost ? bodyPalette.shade : BEAK_ORANGE);
      setPixel(grid, miniX - 5, miniY - 4, isGhost ? bodyPalette.shade : BEAK_ORANGE);
    }
  }
  outlineGrid(grid, bodyPalette.outline);
  if (outfit?.hasMiniConsultants) for (const [miniX, miniPhase] of [[51, 0], [59, 1]]) setPixel(grid, miniX - 2, WATERLINE_ROW - 7 + ((frameNumber + miniPhase) % 2), EYE_COLOR);
  if (duckShape.hasGraduationCap) {
    // The wise old duck graduated from rubber duck debugging: a mortarboard with a swinging tassel.
    const capCenterX = Math.round(headCenterX - 1);
    const capTopY = Math.round(headCenterY - headRadius - 4);
    for (let x = capCenterX - 9; x <= capCenterX + 9; x++) setPixel(grid, x, capTopY, x === capCenterX - 9 || x === capCenterX + 9 ? CAP_EDGE_COLOR : CAP_COLOR);
    for (let x = capCenterX - 7; x <= capCenterX + 7; x++) setPixel(grid, x, capTopY - 1, CAP_EDGE_COLOR);
    for (let y = capTopY + 1; y <= capTopY + 3; y++) for (let x = capCenterX - 5; x <= capCenterX + 5; x++) setPixel(grid, x, y, y === capTopY + 3 ? CAP_EDGE_COLOR : CAP_COLOR);
    setPixel(grid, capCenterX, capTopY - 1, TASSEL_COLOR);
    const tasselSwing = frameNumber % 8 < 4 ? 0 : 1;
    for (let x = capCenterX + 1; x <= capCenterX + 7; x++) setPixel(grid, x, capTopY - 1, TASSEL_COLOR);
    for (let y = capTopY; y <= capTopY + 5; y++) setPixel(grid, capCenterX + 8 + (y > capTopY + 2 ? tasselSwing : 0), y, TASSEL_COLOR);
  }
  if (isBeakOpen) for (let x = Math.round(beakStartX); x < beakStartX + beakLength * 0.9; x++) for (let y = Math.round(beakY + 2); y <= beakY + 2.6; y++) setPixel(grid, x, y, isGhost ? GHOST_EYE_COLOR : MOUTH_COLOR);
  if (isGhost) {
    // Its tongue lolls out of its open beak.
    const tongueX = Math.round(beakStartX + beakLength * 0.35);
    for (let y = Math.round(beakY + 3); y <= beakY + 7; y++) for (let x = tongueX; x <= tongueX + 1; x++) setPixel(grid, x, y, y === Math.round(beakY + 3) ? MOUTH_COLOR : TONGUE_COLOR);
    setPixel(grid, tongueX, beakY + 7.5, darkOf(TONGUE_COLOR, 0.2));
  }

  // The wing, raised when happy or eating, with a darker edge underneath.
  const isWingRaised = (mood === "happy" || mood === "eating") && frameNumber % 2 === 0;
  const wingCenterX = bodyCenterX - bodyHalfWidth * 0.12;
  const wingCenterY = bodyCenterY - bodyHalfHeight * 0.05 - (isWingRaised ? 2 : 0);
  const wingHalfWidth = bodyHalfWidth * 0.5;
  const wingHalfHeight = bodyHalfHeight * 0.42;
  for (let y = Math.floor(wingCenterY - wingHalfHeight); y <= Math.ceil(wingCenterY + wingHalfHeight); y++)
    for (let x = Math.floor(wingCenterX - wingHalfWidth); x <= Math.ceil(wingCenterX + wingHalfWidth); x++) {
      const normalizedX = (x + 0.5 - wingCenterX) / wingHalfWidth;
      // A teardrop pointing back toward the tail.
      const normalizedY = (y + 0.5 - wingCenterY) / (wingHalfHeight * (1 - 0.45 * Math.max(0, -normalizedX)));
      const distance = normalizedX ** 2 + normalizedY ** 2;
      if (distance > 1) continue;
      setPixel(grid, x, y, distance > 0.62 && normalizedY > -0.2 ? suitPalette.deepShade : normalizedY < -0.45 ? suitPalette.highlight : suitPalette.shade);
    }
  if (outfit) {
    // A white shirt and tie under the beak, then whatever the rank carries.
    const shirtTopY = Math.round(bodyCenterY - bodyHalfHeight + 1);
    const shirtCenterX = Math.round(headCenterX + headRadius * 0.15);
    fillTriangle(grid, [shirtCenterX - 5, shirtTopY], [shirtCenterX + 4, shirtTopY], [shirtCenterX - 1, bodyCenterY + 5], isGhost ? bodyPalette.highlight : SHIRT_WHITE);
    const tieColor = isGhost ? bodyPalette.shade : outfit.tieColor;
    for (let x = shirtCenterX - 1; x <= shirtCenterX + 1; x++) setPixel(grid, x, shirtTopY + 1, tieColor);
    for (let y = shirtTopY + 2; y <= bodyCenterY + 2; y++) for (let x = shirtCenterX - (y > shirtTopY + 4 ? 1 : 0); x <= shirtCenterX; x++) setPixel(grid, x, y, tieColor);
    if (!isGhost) drawCareerProps(grid, outfit, { headCenterX, headCenterY, headRadius, bodyCenterX, bodyCenterY, bodyHalfWidth, bodyHalfHeight, shirtCenterX, shirtTopY }, frameNumber, bodyPalette);
  }

  // The face.
  const eyeX = Math.round(headCenterX + headRadius * 0.18);
  const eyeY = Math.round(headCenterY - headRadius * 0.3);
  const isBlinking = mood === "sleeping" || frameNumber % BLINK_EVERY_FRAMES === 0;
  if (mood === "happy") {
    for (const [offsetX, offsetY] of [[-1, 1], [0, 0], [1, -1], [2, -1], [3, 0], [4, 1]]) setPixel(grid, eyeX - 1 + offsetX, eyeY + 1 + offsetY, EYE_COLOR);
  } else if (isGhost) {
    // Dead: big crossed-out eyes.
    for (let step = 0; step < 5; step++) {
      setPixel(grid, eyeX - 1 + step, eyeY - 1 + step, GHOST_EYE_COLOR);
      setPixel(grid, eyeX + 3 - step, eyeY - 1 + step, GHOST_EYE_COLOR);
    }
  } else if (mood === "sick") {
    // Dizzy: a little swirl.
    for (const [offsetX, offsetY] of [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1], [1, 1]].slice(0, 8)) setPixel(grid, eyeX + offsetX, eyeY + offsetY, EYE_COLOR);
    setPixel(grid, eyeX + 1, eyeY + 1, mixOf(bodyColor, "#ffffff", 0.3));
    for (let offsetX = -1; offsetX <= eyeSize; offsetX++) setPixel(grid, eyeX + offsetX, eyeY + eyeSize + 1, darkOf(bodyColor, 0.3));
  } else if (isBlinking) {
    for (let offsetX = -1; offsetX < eyeSize; offsetX++) setPixel(grid, eyeX + offsetX, eyeY + eyeSize - 1 + (offsetX === -1 || offsetX === eyeSize - 1 ? -1 : 0), EYE_COLOR);
  } else {
    for (let offsetY = 0; offsetY < eyeSize + 1; offsetY++) for (let offsetX = 0; offsetX < eyeSize; offsetX++) setPixel(grid, eyeX + offsetX, eyeY + offsetY, EYE_COLOR);
    if (!isGhost) {
      setPixel(grid, eyeX, eyeY, SPARKLE_COLOR);
      if (eyeSize > 3) setPixel(grid, eyeX + 1, eyeY, SPARKLE_COLOR);
      setPixel(grid, eyeX + eyeSize - 1, eyeY + eyeSize - 1, mixOf(EYE_COLOR, SPARKLE_COLOR, 0.5));
    }
  }
  if (!isGhost && mood !== "sick") for (let offsetX = 0; offsetX < 3; offsetX++) for (let offsetY = 0; offsetY < 2; offsetY++) setPixel(grid, eyeX + offsetX + 1, eyeY + eyeSize + 3 + offsetY, mixOf(bodyColor, BLUSH_COLOR, mood === "happy" ? 0.75 : 0.5));
  if (mood === "sick") for (const [offsetX, offsetY] of [[0, 0], [0, 1], [-1, 2], [0, 2], [1, 2]]) setPixel(grid, headCenterX - headRadius * 0.55 + offsetX, headCenterY - headRadius * 0.6 + offsetY, SWEAT_COLOR);

  // Specular glints, the shine of a rubber duck.
  if (!isGhost) {
    setPixel(grid, headCenterX - headRadius * 0.5, headCenterY - headRadius * 0.45, "#ffffff");
    setPixel(grid, headCenterX - headRadius * 0.5 + 1, headCenterY - headRadius * 0.6, "#ffffff");
    setPixel(grid, bodyCenterX - bodyHalfWidth * 0.55, bodyCenterY - bodyHalfHeight * 0.45, "#ffffff");
  }

  // Under the waterline the duck is tinted, and ripples drift past.
  if (!isGhost) {
    for (let y = WATERLINE_ROW; y < SPRITE_SIZE; y++) for (let x = 0; x < SPRITE_SIZE; x++) if (pixelAt(grid, x, y)) grid.colors[y][x] = mixOf(grid.colors[y][x], WATER_COLOR, SUBMERGED_TINT + (y - WATERLINE_ROW) * 0.08);
    const waterStartX = Math.round(bodyCenterX - bodyHalfWidth - 6);
    const waterEndX = Math.round(beakStartX + beakLength + 3);
    for (let x = waterStartX; x <= waterEndX; x++) if ((x + frameNumber) % 7 < 5) setPixel(grid, x, WATERLINE_ROW, pixelAt(grid, x, WATERLINE_ROW) ? lightOf(WATER_COLOR, 0.5) : WATER_COLOR);
    for (let x = waterStartX + 4; x <= waterEndX - 4; x++) if ((x - frameNumber) % 9 < 4) setPixel(grid, x, WATERLINE_ROW + 3, mixOf(WATER_COLOR, "#ffffff", 0.2));
  }
  if (isGhost) {
    // A halo hovers over its head.
    const haloCenterX = headCenterX - 1;
    const haloCenterY = Math.max(2, headCenterY - headRadius - (duckShape.hasGraduationCap || outfit?.hasCrown ? 8 : 4) + Math.round(Math.sin(frameNumber / 2)));
    for (let angle = 0; angle < Math.PI * 2; angle += 0.12) setPixel(grid, haloCenterX + Math.cos(angle) * 7, haloCenterY + Math.sin(angle) * 1.6, Math.sin(angle) < -0.3 ? HALO_SHINE_COLOR : HALO_COLOR);
  }
  const ghostOpacity = GHOST_MINIMUM_OPACITY + (GHOST_MAXIMUM_OPACITY - GHOST_MINIMUM_OPACITY) * (0.5 + 0.5 * Math.sin(frameNumber / 2.5));
  paintGrid(drawingContext, grid, pixelSize, isGhost ? ghostOpacity : 1);
  if (isGhost) {
    // Little wisps of soul drift up and fade.
    for (let wispIndex = 0; wispIndex < 3; wispIndex++) {
      const wispAge = (frameNumber + wispIndex * 5) % 15;
      drawingContext.globalAlpha = 0.6 * (1 - wispAge / 15);
      drawingContext.fillStyle = "#dfe6ff";
      drawingContext.fillRect((14 + wispIndex * 16 + Math.round(Math.sin(wispAge / 2 + wispIndex) * 2)) * pixelSize, (56 - wispAge * 2) * pixelSize, pixelSize * 2, pixelSize * 2);
    }
    drawingContext.globalAlpha = 1;
  }

  if (mood === "happy" && frameNumber % 8 < 5) {
    // A little heart floats up.
    drawingContext.fillStyle = HEART_COLOR;
    const heartTopY = 8 - (frameNumber % 8);
    HEART_PIXELS.forEach((heartRow, rowIndex) => [...heartRow].forEach((heartPixel, columnIndex) => heartPixel === "X" && drawingContext.fillRect((8 + columnIndex) * pixelSize, (heartTopY + rowIndex) * pixelSize, pixelSize, pixelSize)));
  }
  if (mood === "sick") {
    // Two flies circle a sick duck.
    drawingContext.fillStyle = EYE_COLOR;
    for (const flyPhase of [0, Math.PI]) {
      const flyAngle = frameNumber / 2 + flyPhase;
      const flyX = Math.round(headCenterX + Math.cos(flyAngle) * (headRadius + 7));
      const flyY = Math.round(headCenterY - headRadius + Math.sin(flyAngle) * 4);
      drawingContext.fillRect(flyX * pixelSize, flyY * pixelSize, pixelSize * 2, pixelSize * 2);
      drawingContext.fillStyle = "#c8d0e0";
      drawingContext.fillRect((flyX - 1 + (frameNumber % 2)) * pixelSize, (flyY - 1) * pixelSize, pixelSize, pixelSize);
      drawingContext.fillStyle = EYE_COLOR;
    }
  }
  if (mood === "sleeping") drawSleepingZ(drawingContext, frameNumber, pixelSize);
}

// What each consulting rank carries or wears beyond the suit and tie.
function drawCareerProps(grid, outfit, { headCenterX, headCenterY, headRadius, bodyCenterX, bodyCenterY, bodyHalfWidth, bodyHalfHeight, shirtCenterX, shirtTopY }, frameNumber, bodyPalette) {
  const bodyTopY = bodyCenterY - bodyHalfHeight;
  if (outfit.hasPinstripes) {
    // Pinstripes on every suit pixel of the body, every third column.
    const suitColors = new Set(Object.values(paletteOf(outfit.suitColor)).concat(mixOf(outfit.suitColor, "#ffffff", 0.18)));
    for (let y = Math.floor(bodyTopY); y < WATERLINE_ROW; y++) for (let x = 0; x < SPRITE_SIZE; x += 3) if (suitColors.has(pixelAt(grid, x, y))) setPixel(grid, x, y, mixOf(outfit.suitColor, "#ffffff", 0.3));
  }
  if (outfit.hasSlickedHair) {
    for (let step = 0; step < 6; step++) setPixel(grid, headCenterX - 2 - step, headCenterY - headRadius + 1 + Math.floor(step / 2), bodyPalette.deepShade);
    setPixel(grid, headCenterX - 3, headCenterY - headRadius + 2, "#ffffff");
  }
  if (outfit.hasLanyard) {
    // An analyst's lanyard and ID badge.
    for (let step = 0; step < 7; step++) setPixel(grid, shirtCenterX - 5 - Math.floor(step / 2), shirtTopY + step, LANYARD_BLUE);
    for (let y = shirtTopY + 7; y <= shirtTopY + 11; y++) for (let x = shirtCenterX - 11; x <= shirtCenterX - 7; x++) setPixel(grid, x, y, y === shirtTopY + 7 ? LANYARD_BLUE : y === shirtTopY + 9 && x > shirtCenterX - 11 && x < shirtCenterX - 7 ? "#9aa0b4" : SHIRT_WHITE);
  }
  if (outfit.hasCoffee) {
    const cupLeftX = Math.round(bodyCenterX + bodyHalfWidth - 3);
    const cupTopY = Math.round(bodyCenterY - 3);
    for (let y = cupTopY; y <= cupTopY + 5; y++) for (let x = cupLeftX; x <= cupLeftX + 4; x++) setPixel(grid, x, y, x === cupLeftX || x === cupLeftX + 4 || y === cupTopY + 5 ? "#9aa0b4" : y === cupTopY ? COFFEE_BROWN : SHIRT_WHITE);
    setPixel(grid, cupLeftX + 5, cupTopY + 2, "#9aa0b4");
    setPixel(grid, cupLeftX + 5, cupTopY + 3, "#9aa0b4");
    for (let steamIndex = 0; steamIndex < 3; steamIndex++) setPixel(grid, cupLeftX + 1 + steamIndex + ((frameNumber + steamIndex) % 2), cupTopY - 2 - ((frameNumber + steamIndex) % 3), "#c9d2e8");
  }
  if (outfit.hasPhone) {
    // A manager is always on a call: a phone held to the side of the head, its screen lit.
    const phoneLeftX = Math.round(headCenterX - headRadius - 2);
    const phoneTopY = Math.round(headCenterY - 3);
    for (let y = phoneTopY; y <= phoneTopY + 7; y++) for (let x = phoneLeftX; x <= phoneLeftX + 3; x++) setPixel(grid, x, y, x === phoneLeftX + 3 && y > phoneTopY && y < phoneTopY + 7 ? "#7cc4ff" : PHONE_BLACK);
    if (frameNumber % 4 < 2) for (const [offsetX, offsetY] of [[-2, 0], [-3, 2], [-2, 4]].filter(([offsetX]) => phoneLeftX + offsetX >= 0)) setPixel(grid, phoneLeftX + offsetX, phoneTopY + offsetY, "#c9d2e8");
  }
  if (outfit.hasPocketSquare) {
    const squareX = shirtCenterX - 10;
    const squareY = Math.round(bodyTopY + 6);
    for (const [offsetX, offsetY] of [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1]]) setPixel(grid, squareX + offsetX, squareY + offsetY, outfit.hasCrown ? GOLD : SHIRT_WHITE);
  }
  if (outfit.hasBriefcase) {
    // A principal's briefcase, floating beside it.
    const caseLeftX = Math.round(bodyCenterX + bodyHalfWidth + 2);
    const caseTopY = WATERLINE_ROW - 7;
    for (let y = caseTopY; y <= caseTopY + 6; y++) for (let x = caseLeftX; x <= caseLeftX + 10; x++) setPixel(grid, x, y, y === caseTopY || x === caseLeftX || x === caseLeftX + 10 ? darkOf(LEATHER_BROWN, 0.35) : y === caseTopY + 2 && (x === caseLeftX + 4 || x === caseLeftX + 6) ? GOLD : LEATHER_BROWN);
    for (let x = caseLeftX + 3; x <= caseLeftX + 7; x++) setPixel(grid, x, caseTopY - 2, darkOf(LEATHER_BROWN, 0.35));
    setPixel(grid, caseLeftX + 3, caseTopY - 1, darkOf(LEATHER_BROWN, 0.35));
    setPixel(grid, caseLeftX + 7, caseTopY - 1, darkOf(LEATHER_BROWN, 0.35));
  }
  if (outfit.hasSunglassesUp) {
    // A partner's sunglasses, pushed up on the head.
    const glassesY = Math.round(headCenterY - headRadius + 2);
    for (const lensLeftX of [Math.round(headCenterX - 5), Math.round(headCenterX + 1)]) for (let y = glassesY; y <= glassesY + 2; y++) for (let x = lensLeftX; x <= lensLeftX + 3; x++) setPixel(grid, x, y, y === glassesY && x === lensLeftX + 1 ? "#6b7387" : PHONE_BLACK);
    setPixel(grid, Math.round(headCenterX - 1), glassesY + 1, PHONE_BLACK);
  }
  if (outfit.hasCrown) {
    // The Consultant of Consultants is crowned, and glitters.
    const crownLeftX = Math.round(headCenterX - 6);
    const crownBaseY = Math.round(headCenterY - headRadius - 1);
    for (let x = crownLeftX; x <= crownLeftX + 11; x++) for (let y = crownBaseY - 1; y <= crownBaseY; y++) setPixel(grid, x, y, y === crownBaseY - 1 ? GOLD_SHINE : GOLD);
    for (const pointX of [crownLeftX, crownLeftX + 5, crownLeftX + 11]) for (let y = crownBaseY - 4; y < crownBaseY - 1; y++) setPixel(grid, pointX + (pointX === crownLeftX + 5 ? Math.min(1, y - crownBaseY + 4) : 0), y, GOLD);
    for (const jewelX of [crownLeftX + 3, crownLeftX + 8]) setPixel(grid, jewelX, crownBaseY, JEWEL_RED);
    for (let sparkleIndex = 0; sparkleIndex < 3; sparkleIndex++) {
      const sparklePhase = (frameNumber + sparkleIndex * 3) % 9;
      if (sparklePhase < 3) setPixel(grid, [6, 54, 14][sparkleIndex], [12, 8, 30][sparkleIndex] - sparklePhase, GOLD_SHINE);
    }
  }
}

function paintGrid(drawingContext, grid, pixelSize, opacity) {
  drawingContext.globalAlpha = opacity;
  grid.colors.forEach((gridRow, y) => gridRow.forEach((pixelColor, x) => pixelColor && ((drawingContext.fillStyle = pixelColor), drawingContext.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize))));
  drawingContext.globalAlpha = 1;
}

function drawSleepingZ(drawingContext, frameNumber, pixelSize) {
  drawingContext.fillStyle = "#9aa3c0";
  drawingContext.font = `bold ${pixelSize * 9}px ui-monospace, monospace`;
  drawingContext.fillText("z", (48 + (frameNumber % 3)) * pixelSize, (16 - (frameNumber % 3) * 3) * pixelSize);
  drawingContext.font = `bold ${pixelSize * 6}px ui-monospace, monospace`;
  drawingContext.fillText("z", (55 - (frameNumber % 2)) * pixelSize, (8 - (frameNumber % 3) * 2) * pixelSize);
}
