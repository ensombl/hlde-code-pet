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
  duckling: { bodyHalfWidth: 11, bodyHalfHeight: 7, headRadius: 9.5, beakLength: 5, eyeSize: 3, hasFluffTuft: true, backdrop: "bath-bubbles" },
  // A teen with a pink mohawk, then a grown duck's consulting career.
  teen: { bodyHalfWidth: 17, bodyHalfHeight: 11, headRadius: 10, beakLength: 8, eyeSize: 3, neckLength: 5, hasMohawk: true, backdrop: "boombox" },
  // The intern wears nothing but its feathers, a beanie and everyone's coffee.
  intern: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: null, neckwear: null, hasPropellerBeanie: true, hasCoffeeTray: true }, backdrop: "paper-stack" },
  consultant: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#33364a", neckwear: "turtleneck", hasHeadsetMic: true }, backdrop: "slide" },
  "senior-consultant": { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#2c3a66", neckwear: "loosened-tie", hasMessyHair: true, hasMarkerBehindHead: true, hasCoffee: true }, backdrop: "whiteboard" },
  partner: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#24262f", neckwear: "silk-tie", hasPocketSquare: true, hasSlickedHair: true, hasWhiskey: true }, backdrop: "skyline" },
  "consultant-of-consultants": { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#1a1b22", neckwear: "popped-collar", hasGoldChain: true, hasPompadour: true, hasSunglasses: true, hasAura: true }, backdrop: "lambo" },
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
const MOHAWK_COLOR = "#ff4fa3";
const MOHAWK_SHINE_COLOR = "#ff9fd0";
const MOHAWK_TIP_COLOR = "#c2257a";
const TURTLENECK_COLOR = "#15161c";
const TIE_RED = "#d63a4a";
const SILK_TIE_BURGUNDY = "#7a1a30";
const WHISKY_AMBER = "#d98a2b";
const POMADE_BROWN = "#4a3020";
const POMADE_SHINE = "#8a6440";
const LAMBO_PURPLE = "#7b3fe4";
const MONEY_GREEN = "#4caf50";
const PHONE_BLACK = "#1c1d24";
const COFFEE_BROWN = "#6b3e22";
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
  // A grown duck's outfit covers its body, tail and wing; a ghost has left it all behind.
  const outfit = isGhost ? null : duckShape.outfit ?? null;
  const suitColorOrNull = outfit?.suitColor ?? null;
  const suitPalette = suitColorOrNull ? { ...paletteOf(suitColorOrNull), highlight: mixOf(suitColorOrNull, "#ffffff", 0.18) } : bodyPalette;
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
  if (duckShape.hasMohawk) {
    // A teen's hot pink mohawk, swaying as it bobs.
    for (let spikeIndex = 0; spikeIndex < 5; spikeIndex++) {
      const spikeBaseX = headCenterX - 6 + spikeIndex * 3;
      const spikeHeight = [5, 7, 8, 7, 5][spikeIndex];
      const spikeBaseY = headCenterY - headRadius + 2 + Math.abs(spikeIndex - 2) * 0.5;
      const sway = frameNumber % 4 < 2 ? 0 : -1;
      for (let step = 0; step < spikeHeight; step++) {
        const spikeWidth = Math.max(1, Math.round(3 * (1 - step / spikeHeight)));
        for (let offsetX = 0; offsetX < spikeWidth; offsetX++) setPixel(grid, spikeBaseX + offsetX - Math.round((step / spikeHeight) * 2) + (step > 3 ? sway : 0), spikeBaseY - step, step > spikeHeight - 3 ? MOHAWK_TIP_COLOR : offsetX === 0 ? MOHAWK_SHINE_COLOR : MOHAWK_COLOR);
      }
    }
  }
  outlineGrid(grid, bodyPalette.outline);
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
    // What it wears at the neck, then whatever the rank carries.
    const neckTopY = Math.round(bodyCenterY - bodyHalfHeight + 1);
    const neckCenterX = Math.round(headCenterX + headRadius * 0.15);
    drawNeckwear(grid, outfit, { neckCenterX, neckTopY, bodyCenterY, headCenterX, headCenterY, headRadius });
    drawCareerProps(grid, outfit, { headCenterX, headCenterY, headRadius, bodyCenterX, bodyCenterY, bodyHalfWidth, bodyHalfHeight, neckCenterX, neckTopY, beakStartX, beakY }, frameNumber);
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
  if (outfit?.hasSunglasses && !isGhost) {
    // Dark shades over its eyes whatever its mood, an arm to the ear, and a glint that sweeps across.
    for (let y = eyeY - 1; y <= eyeY + eyeSize; y++) for (let x = eyeX - 2; x <= eyeX + eyeSize + 3; x++) setPixel(grid, x, y, y === eyeY - 1 ? "#000000" : "#101018");
    for (let x = eyeX - 9; x < eyeX - 2; x++) setPixel(grid, x, eyeY - 1 + Math.round((eyeX - 2 - x) * 0.15), "#101018");
    const glintX = eyeX - 1 + (frameNumber % 12);
    if (glintX <= eyeX + eyeSize + 2) for (let step = 0; step < 2; step++) setPixel(grid, glintX + step, eyeY + eyeSize - 1 - step, "#ffffff");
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
    const haloCenterY = Math.max(2, headCenterY - headRadius - (outfit?.hasPropellerBeanie || outfit?.hasPompadour ? 9 : 4) + Math.round(Math.sin(frameNumber / 2)));
    for (let angle = 0; angle < Math.PI * 2; angle += 0.12) setPixel(grid, haloCenterX + Math.cos(angle) * 7, haloCenterY + Math.sin(angle) * 1.6, Math.sin(angle) < -0.3 ? HALO_SHINE_COLOR : HALO_COLOR);
  }
  const ghostOpacity = GHOST_MINIMUM_OPACITY + (GHOST_MAXIMUM_OPACITY - GHOST_MINIMUM_OPACITY) * (0.5 + 0.5 * Math.sin(frameNumber / 2.5));
  if (duckShape.backdrop && !isGhost) {
    // What stands behind it: painted first and never outlined.
    const backdropGrid = createCanvasGrid();
    drawBackdrop(backdropGrid, duckShape.backdrop, frameNumber);
    paintGrid(drawingContext, backdropGrid, pixelSize, 1);
  }
  // Its aura outlives it.
  if (duckShape.outfit?.hasAura) drawAura(drawingContext, grid, frameNumber, pixelSize);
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

function drawNeckwear(grid, { neckwear }, { neckCenterX, neckTopY, bodyCenterY, headCenterX, headCenterY, headRadius }) {
  const colorOf = (color) => color;
  if (neckwear === "turtleneck") {
    // A black ribbed turtleneck rolled all the way up the neck to the jaw, and down the front under the blazer.
    const collarTopY = Math.round(headCenterY + headRadius * 0.85);
    const collarHalfWidth = Math.round(headRadius * 0.62);
    const collarCenterX = Math.round(headCenterX - 1.5);
    for (let y = collarTopY; y <= neckTopY + 2; y++) for (let x = collarCenterX - collarHalfWidth; x <= collarCenterX + collarHalfWidth; x++) {
      const isFold = y <= collarTopY + 1;
      setPixel(grid, x, y, isFold ? (x % 2 ? "#3a3c48" : "#2e303a") : x % 2 ? TURTLENECK_COLOR : "#2a2c36");
    }
    fillTriangle(grid, [neckCenterX - 5, neckTopY + 2], [neckCenterX + 4, neckTopY + 2], [neckCenterX - 1, bodyCenterY + 5], TURTLENECK_COLOR);
  } else if (neckwear === "tie") {
    // A white shirt and a red tie.
    fillTriangle(grid, [neckCenterX - 5, neckTopY], [neckCenterX + 4, neckTopY], [neckCenterX - 1, bodyCenterY + 5], colorOf(SHIRT_WHITE));
    for (let x = neckCenterX - 1; x <= neckCenterX + 1; x++) setPixel(grid, x, neckTopY + 1, colorOf(TIE_RED));
    for (let y = neckTopY + 2; y <= bodyCenterY + 2; y++) for (let x = neckCenterX - (y > neckTopY + 4 ? 1 : 0); x <= neckCenterX; x++) setPixel(grid, x, y, colorOf(TIE_RED));
  } else if (neckwear === "polo") {
    // A white polo collar, points out.
    for (const [offsetX, offsetY] of [[-6, 0], [-5, 0], [-4, 0], [-3, 1], [-5, 1], [-4, 1], [-4, 2], [3, 0], [2, 0], [1, 0], [1, 1], [2, 1], [0, 1], [1, 2], [-1, 0], [-2, 0], [0, 0]])
      setPixel(grid, neckCenterX + offsetX, neckTopY + offsetY, colorOf(offsetY === 2 ? "#c9ccd6" : SHIRT_WHITE));
  } else if (neckwear === "loosened-tie") {
    // Top button undone, tie pulled loose and askew: it has been at the whiteboard all night.
    fillTriangle(grid, [neckCenterX - 5, neckTopY], [neckCenterX + 4, neckTopY], [neckCenterX - 1, bodyCenterY + 5], SHIRT_WHITE);
    for (const [offsetX, offsetY] of [[-4, 0], [-3, 0], [-3, 1], [2, 0], [3, 0], [2, 1]]) setPixel(grid, neckCenterX + offsetX, neckTopY + offsetY, "#c9ccd6");
    for (const [offsetX, offsetY] of [[-1, 3], [0, 3], [-1, 4], [0, 4]]) setPixel(grid, neckCenterX + offsetX, neckTopY + offsetY, darkOf(TIE_RED, 0.2));
    for (let y = neckTopY + 5; y <= bodyCenterY + 3; y++) for (let x = 0; x <= (y > neckTopY + 7 ? 1 : 0); x++) setPixel(grid, neckCenterX - 1 - Math.round((y - neckTopY - 5) * 0.35) + x, y, TIE_RED);
  } else if (neckwear === "silk-tie") {
    // A crisp white shirt, a burgundy silk tie and a gold tie bar.
    fillTriangle(grid, [neckCenterX - 5, neckTopY], [neckCenterX + 4, neckTopY], [neckCenterX - 1, bodyCenterY + 5], SHIRT_WHITE);
    for (let x = neckCenterX - 1; x <= neckCenterX + 1; x++) setPixel(grid, x, neckTopY + 1, SILK_TIE_BURGUNDY);
    for (let y = neckTopY + 2; y <= bodyCenterY + 3; y++) for (let x = neckCenterX - (y > neckTopY + 4 ? 1 : 0); x <= neckCenterX; x++) setPixel(grid, x, y, (x + y) % 3 === 0 ? "#a8324a" : SILK_TIE_BURGUNDY);
    for (let x = neckCenterX - 2; x <= neckCenterX + 1; x++) setPixel(grid, x, neckTopY + 6, GOLD);
  } else if (neckwear === "popped-collar") {
    // A black polo: its collar folded flat over the chest in two points, the placket open.
    for (let row = 0; row <= 3; row++) {
      for (let x = neckCenterX - 8 + row; x <= neckCenterX - 3; x++) setPixel(grid, x, neckTopY + row, row === 0 ? "#3a3c48" : x === neckCenterX - 8 + row ? "#101018" : "#2a2c36");
      for (let x = neckCenterX + 1; x <= neckCenterX + 5 - row; x++) setPixel(grid, x, neckTopY + row, row === 0 ? "#3a3c48" : x === neckCenterX + 5 - row ? "#101018" : "#2a2c36");
    }
    for (let y = neckTopY; y <= neckTopY + 6; y++) setPixel(grid, neckCenterX - 1, y, "#101018");
    for (const buttonY of [neckTopY + 3, neckTopY + 5]) setPixel(grid, neckCenterX, buttonY, "#c9ccd6");
  }
}

// A golden aura flaming up off its outline, pulsing.
function drawAura(drawingContext, grid, frameNumber, pixelSize) {
  const pulse = 0.5 + 0.5 * Math.sin(frameNumber / 2);
  const auraReach = 4;
  for (let y = 0; y < WATERLINE_ROW; y++) for (let x = 0; x < SPRITE_SIZE; x++) {
    if (pixelAt(grid, x, y)) continue;
    let nearestDistance = Infinity;
    // Looking further down than up stretches the aura upward, like flames.
    for (let offsetY = -2; offsetY <= 9; offsetY++) for (let offsetX = -auraReach; offsetX <= auraReach; offsetX++) if (pixelAt(grid, x + offsetX, y + offsetY)) nearestDistance = Math.min(nearestDistance, Math.hypot(offsetX, offsetY * 0.55));
    if (nearestDistance > auraReach) continue;
    const flameFlicker = ((x * 7 + Math.floor((y + frameNumber * 2) / 2) * 3) % 9) / 9;
    if (nearestDistance > 2.5 && flameFlicker < 0.45) continue;
    const strength = (1 - nearestDistance / (auraReach + 0.5)) * (0.45 + 0.35 * pulse);
    drawingContext.fillStyle = nearestDistance < 1.6 ? `rgba(255, 246, 180, ${Math.min(1, strength * 1.2)})` : nearestDistance < 3 ? `rgba(255, 205, 60, ${strength})` : `rgba(255, 150, 30, ${strength * 0.8})`;
    drawingContext.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
  }
}

function drawBackdrop(grid, backdrop, frameNumber) {
  if (backdrop === "bath-bubbles") {
    // Bath bubbles drifting up around a duckling.
    for (const [bubbleX, bubbleOffset, bubbleRadius] of [[9, 0, 2], [16, 13, 1.4], [50, 6, 2.4], [57, 20, 1.4]]) {
      const bubbleY = WATERLINE_ROW - 2 - ((frameNumber + bubbleOffset) % 30) * 1.4;
      const swayX = bubbleX + Math.round(Math.sin((frameNumber + bubbleOffset) / 3));
      for (let angle = 0; angle < Math.PI * 2; angle += 0.3) setPixel(grid, swayX + Math.cos(angle) * bubbleRadius, bubbleY + Math.sin(angle) * bubbleRadius, "#a8d8ff");
      setPixel(grid, swayX - 1, bubbleY - 1, "#ffffff");
    }
  } else if (backdrop === "boombox") {
    // A boombox, its speakers thumping, notes floating off it.
    const boxLeftX = 1;
    const boxTopY = 8;
    const thump = frameNumber % 2;
    for (let x = boxLeftX + 4; x <= boxLeftX + 13; x++) setPixel(grid, x, boxTopY - 2, "#6b7387");
    for (const x of [boxLeftX + 4, boxLeftX + 13]) setPixel(grid, x, boxTopY - 1, "#6b7387");
    for (let y = boxTopY; y <= boxTopY + 9; y++) for (let x = boxLeftX; x <= boxLeftX + 17; x++) setPixel(grid, x, y, y === boxTopY || x === boxLeftX || x === boxLeftX + 17 ? "#9aa0b4" : "#4a5064");
    for (const speakerCenterX of [boxLeftX + 4, boxLeftX + 13]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      const distance = Math.hypot(x, y);
      if (distance <= 2.6 + thump * 0.4) setPixel(grid, speakerCenterX + x, boxTopY + 5 + y, distance < 1.2 ? "#9aa0b4" : "#1c1d24");
    }
    for (let x = boxLeftX + 7; x <= boxLeftX + 10; x++) setPixel(grid, x, boxTopY + 2, MOHAWK_COLOR);
    for (let noteIndex = 0; noteIndex < 2; noteIndex++) {
      const noteAge = (frameNumber + noteIndex * 4) % 8;
      const noteX = boxLeftX + 19 + noteAge + noteIndex * 3;
      const noteY = boxTopY + 4 - noteAge;
      const noteColor = noteIndex ? "#5fe0ff" : MOHAWK_COLOR;
      for (const [offsetX, offsetY] of [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [2, 0], [2, -1], [2, -2], [2, -3], [3, -3]]) setPixel(grid, noteX + offsetX, noteY + offsetY, noteColor);
    }
  } else if (backdrop === "paper-stack") {
    // A teetering stack of photocopies the intern still has to collate, with a sticky note on top.
    const sway = frameNumber % 8 < 4 ? 0 : 1;
    for (let sheetIndex = 0; sheetIndex < 14; sheetIndex++) {
      const sheetY = WATERLINE_ROW - 3 - sheetIndex * 2;
      const sheetLeftX = 1 + ((sheetIndex * 7) % 3) + (sheetIndex > 8 ? sway : 0);
      for (let x = sheetLeftX; x <= sheetLeftX + 11; x++) {
        setPixel(grid, x, sheetY, SHIRT_WHITE);
        setPixel(grid, x, sheetY + 1, x === sheetLeftX || x === sheetLeftX + 11 ? "#9aa0b4" : "#d4d8e2");
      }
    }
    const topY = WATERLINE_ROW - 3 - 13 * 2;
    for (let y = topY - 5; y < topY; y++) for (let x = 4 + sway; x <= 9 + sway; x++) setPixel(grid, x, y, y === topY - 5 ? "#f0c020" : "#ffe066");
    setPixel(grid, 6 + sway, topY - 4, "#c0392b");
    setPixel(grid, 6 + sway, topY - 3, "#c0392b");
    setPixel(grid, 6 + sway, topY - 1, "#c0392b");
  } else if (backdrop === "slide") {
    // A floating slide whose chart only goes up and to the right.
    const slideLeftX = 1;
    const slideTopY = 3 + (frameNumber % 8 < 4 ? 0 : 1);
    for (let y = slideTopY; y <= slideTopY + 11; y++) for (let x = slideLeftX; x <= slideLeftX + 16; x++) setPixel(grid, x, y, y === slideTopY || y === slideTopY + 11 || x === slideLeftX || x === slideLeftX + 16 ? "#9aa0b4" : SHIRT_WHITE);
    for (let barIndex = 0; barIndex < 4; barIndex++) for (let y = slideTopY + 9 - barIndex * 2; y <= slideTopY + 9; y++) setPixel(grid, slideLeftX + 3 + barIndex * 3, y, "#9fb4e0");
    for (let step = 0; step <= 10; step++) setPixel(grid, slideLeftX + 3 + step, slideTopY + 8 - Math.round(step * 0.55), "#4caf50");
    for (const [offsetX, offsetY] of [[0, 0], [-1, 0], [0, 1]]) setPixel(grid, slideLeftX + 13 + offsetX, slideTopY + 2 + offsetY, "#4caf50");
  } else if (backdrop === "whiteboard") {
    // A whiteboard on an easel: a 2x2 matrix, one quadrant circled, sticky notes everywhere.
    const boardLeftX = 1;
    const boardTopY = 2;
    for (let y = boardTopY; y <= boardTopY + 17; y++) for (let x = boardLeftX; x <= boardLeftX + 23; x++) setPixel(grid, x, y, y === boardTopY || y === boardTopY + 17 || x === boardLeftX || x === boardLeftX + 23 ? "#9aa0b4" : SHIRT_WHITE);
    for (const legX of [boardLeftX + 4, boardLeftX + 19]) for (let y = boardTopY + 18; y < WATERLINE_ROW; y++) setPixel(grid, legX + Math.round((y - boardTopY - 18) * (legX < boardLeftX + 10 ? -0.12 : 0.12)), y, "#6b7387");
    for (let x = boardLeftX + 3; x <= boardLeftX + 15; x++) setPixel(grid, x, boardTopY + 9, "#2a2c36");
    for (let y = boardTopY + 3; y <= boardTopY + 15; y++) setPixel(grid, boardLeftX + 9, y, "#2a2c36");
    for (let angle = 0; angle < Math.PI * 2; angle += 0.4) setPixel(grid, boardLeftX + 13 + Math.cos(angle) * 2.6, boardTopY + 5 + Math.sin(angle) * 2, TIE_RED);
    setPixel(grid, boardLeftX + 5, boardTopY + 12, "#3d6fd6");
    setPixel(grid, boardLeftX + 6, boardTopY + 5, "#4caf50");
    for (const [noteX, noteY, noteColor] of [[boardLeftX + 18, boardTopY + 2, "#ffe066"], [boardLeftX + 18, boardTopY + 7, "#ff9fd0"], [boardLeftX + 18, boardTopY + 12, "#9be89b"]]) for (let y = noteY; y < noteY + 4; y++) for (let x = noteX; x < noteX + 4; x++) setPixel(grid, x, y, noteColor);
    if (frameNumber % 10 < 5) setPixel(grid, boardLeftX + 19, boardTopY + 8, "#2a2c36");
  } else if (backdrop === "skyline") {
    // The view from the corner office: a city at night, windows lit, a moon.
    const moonCenterX = 9;
    const moonCenterY = 7;
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) <= 3.2) setPixel(grid, moonCenterX + x, moonCenterY + y, (x === 1 && y === -1) || (x === -1 && y === 1) ? "#e8dca8" : "#fff3c4");
    for (const [starX, starY] of [[20, 4], [30, 9], [45, 3], [58, 8], [3, 15]]) if ((frameNumber + starX) % 7 < 5) setPixel(grid, starX, starY, "#dfe6ff");
    let buildingLeftX = 0;
    for (const [buildingWidth, buildingHeight, buildingColor] of [[8, 26, "#1e2538"], [7, 34, "#262f48"], [9, 22, "#1e2538"], [6, 30, "#2b3552"], [10, 38, "#222a40"], [7, 25, "#262f48"], [8, 32, "#1e2538"], [9, 27, "#2b3552"]]) {
      const buildingTopY = WATERLINE_ROW - buildingHeight;
      for (let y = buildingTopY; y < WATERLINE_ROW; y++) for (let x = buildingLeftX; x < buildingLeftX + buildingWidth; x++) {
        const isWindow = (x - buildingLeftX) % 3 === 1 && (y - buildingTopY) % 3 === 2 && x < buildingLeftX + buildingWidth - 1;
        const isLit = isWindow && (x * 7 + y * 13 + Math.floor(frameNumber / 8)) % 5 < 3;
        setPixel(grid, x, y, isLit ? "#ffd66b" : isWindow ? "#3a4566" : buildingColor);
      }
      if (buildingHeight >= 34) for (let y = buildingTopY - 4; y < buildingTopY; y++) setPixel(grid, buildingLeftX + Math.floor(buildingWidth / 2), y, "#3a4566");
      if (buildingHeight >= 34 && frameNumber % 4 < 2) setPixel(grid, buildingLeftX + Math.floor(buildingWidth / 2), buildingTopY - 5, "#ff4a4a");
      buildingLeftX += buildingWidth;
    }
  } else if (backdrop === "lambo") {
    // A purple Lambo parked behind it, its paint gleaming, under a sky of money-green sparkles.
    // Parked right behind it, big and close.
    const carLeftX = 0;
    const carBottomY = 27;
    const carProfile = [[0, 4], [3, 5], [7, 7], [11, 10], [15, 11], [19, 11], [23, 10], [27, 8], [31, 7], [35, 5], [38, 4]];
    for (let x = 0; x <= 38; x++) {
      const nextIndex = carProfile.findIndex(([profileX]) => profileX >= x);
      const [rightX, rightHeight] = carProfile[nextIndex];
      const [leftX, leftHeight] = carProfile[Math.max(0, nextIndex - 1)];
      const roofHeight = rightX === leftX ? rightHeight : Math.round(leftHeight + ((x - leftX) / (rightX - leftX)) * (rightHeight - leftHeight));
      for (let y = carBottomY - roofHeight; y <= carBottomY; y++) {
        const isWindow = y < carBottomY - 6 && x > 12 && x < 28 && y > carBottomY - roofHeight;
        const isGleam = (x + y * 2 + frameNumber * 2) % 26 < 2;
        setPixel(grid, carLeftX + x, y, isWindow ? "#1a2030" : isGleam ? "#e4c8ff" : y === carBottomY - roofHeight ? "#b07cff" : y > carBottomY - 2 ? "#4a1f8c" : LAMBO_PURPLE);
      }
    }
    for (const wheelX of [carLeftX + 8, carLeftX + 30]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) <= 3.3) setPixel(grid, wheelX + x, carBottomY + y, Math.hypot(x, y) < 1.4 ? "#c9ccd6" : "#101018");
    for (let y = carBottomY - 3; y <= carBottomY - 2; y++) setPixel(grid, carLeftX + 38, y, "#fff3b0");
    for (let y = carBottomY - 3; y <= carBottomY - 2; y++) setPixel(grid, carLeftX, y, "#ff4a4a");
    for (let sparkleIndex = 0; sparkleIndex < 5; sparkleIndex++) {
      const sparklePhase = (frameNumber + sparkleIndex * 3) % 10;
      if (sparklePhase < 3) setPixel(grid, [36, 46, 58, 8, 22][sparkleIndex], [6, 3, 10, 30, 4][sparkleIndex] - sparklePhase, sparkleIndex % 2 ? GOLD : "#9be89b");
    }
  }
}

// What each rank of the career carries or wears beyond its jacket.
function drawCareerProps(grid, outfit, { headCenterX, headCenterY, headRadius, bodyCenterX, bodyCenterY, bodyHalfWidth, bodyHalfHeight, neckCenterX, neckTopY, beakStartX, beakY }, frameNumber) {
  const headTopY = headCenterY - headRadius;
  if (outfit.hasPropellerBeanie) {
    // A four-colour beanie with a propeller that spins.
    const beanieCenterX = Math.round(headCenterX - 1);
    for (let y = Math.round(headTopY - 2); y <= headTopY + 2; y++) {
      const halfWidth = Math.round(7 - Math.max(0, headTopY - y + 1) * 2);
      for (let x = beanieCenterX - halfWidth; x <= beanieCenterX + halfWidth; x++) setPixel(grid, x, y, x < beanieCenterX ? (y < headTopY ? "#e84a4a" : "#3d6fd6") : y < headTopY ? "#ffd43b" : "#4caf50");
    }
    const propellerY = Math.round(headTopY - 4);
    setPixel(grid, beanieCenterX, propellerY + 1, "#2a2c36");
    const propellerHalfWidth = [4, 2, 0, 2][frameNumber % 4];
    for (let x = beanieCenterX - propellerHalfWidth; x <= beanieCenterX + propellerHalfWidth; x++) setPixel(grid, x, propellerY, x < beanieCenterX ? "#e84a4a" : "#3d6fd6");
    if (propellerHalfWidth === 0) setPixel(grid, beanieCenterX, propellerY - 1, "#e84a4a");
  }
  if (outfit.hasCoffeeTray) {
    // A tray of takeaway coffees for everyone, wobbling.
    const trayLeftX = Math.round(bodyCenterX + bodyHalfWidth - 9);
    const trayY = Math.round(bodyCenterY - 1);
    for (let x = trayLeftX; x <= trayLeftX + 14; x++) for (let y = trayY; y <= trayY + 1; y++) setPixel(grid, x, y, y === trayY ? "#c8a46e" : "#8a6a3e");
    for (let cupIndex = 0; cupIndex < 3; cupIndex++) {
      const cupLeftX = trayLeftX + 1 + cupIndex * 5;
      const cupTopY = trayY - 7 + (frameNumber % 2 && cupIndex === 1 ? -1 : 0);
      for (let y = cupTopY; y < trayY; y++) for (let x = cupLeftX - (y === cupTopY ? 1 : 0); x <= cupLeftX + 3 + (y === cupTopY ? 1 : 0); x++) setPixel(grid, x, y, y === cupTopY ? "#3a3f4c" : y >= cupTopY + 3 && y <= cupTopY + 4 ? "#c8a46e" : SHIRT_WHITE);
      if ((frameNumber + cupIndex) % 3 === 0) setPixel(grid, cupLeftX + 1 + (frameNumber % 2), cupTopY - 2, "#c9d2e8");
    }
  }
  if (outfit.hasHeadsetMic) {
    // A keynote headset: a thin boom from the ear to beside the beak.
    const earX = Math.round(headCenterX - 3);
    const earY = Math.round(headCenterY + 1);
    for (let y = earY - 1; y <= earY + 1; y++) for (let x = earX - 1; x <= earX; x++) setPixel(grid, x, y, PHONE_BLACK);
    const micX = Math.round(beakStartX - 1);
    const micY = Math.round(beakY + 4);
    for (let step = 0; step <= 8; step++) setPixel(grid, earX + ((micX - earX) * step) / 8, earY + ((micY - earY) * step) / 8 + Math.sin((step / 8) * Math.PI) * 1.5, PHONE_BLACK);
    setPixel(grid, micX, micY, "#3a3f4c");
    setPixel(grid, micX + 1, micY, "#3a3f4c");
  }
  if (outfit.hasSlickedHair) {
    // Slicked back, with a little shine.
    for (let step = 0; step < 6; step++) setPixel(grid, headCenterX - 2 - step, headCenterY - headRadius + 1 + Math.floor(step / 2), darkOf(DUCK_YELLOW, 0.3));
    setPixel(grid, headCenterX - 3, headCenterY - headRadius + 2, "#ffffff");
  }
  if (outfit.hasCoffee) {
    // A coffee in the wing; it steams.
    const cupLeftX = Math.round(bodyCenterX + bodyHalfWidth - 3);
    const cupTopY = Math.round(bodyCenterY - 3);
    for (let y = cupTopY; y <= cupTopY + 5; y++) for (let x = cupLeftX; x <= cupLeftX + 4; x++) setPixel(grid, x, y, x === cupLeftX || x === cupLeftX + 4 || y === cupTopY + 5 ? "#9aa0b4" : y === cupTopY ? COFFEE_BROWN : SHIRT_WHITE);
    setPixel(grid, cupLeftX + 5, cupTopY + 2, "#9aa0b4");
    setPixel(grid, cupLeftX + 5, cupTopY + 3, "#9aa0b4");
    for (let steamIndex = 0; steamIndex < 3; steamIndex++) setPixel(grid, cupLeftX + 1 + steamIndex + ((frameNumber + steamIndex) % 2), cupTopY - 2 - ((frameNumber + steamIndex) % 3), "#c9d2e8");
  }
  if (outfit.hasMarkerBehindHead) {
    // A whiteboard marker tucked behind its head, cap on.
    const markerX = Math.round(headCenterX - headRadius + 1);
    const markerY = Math.round(headCenterY - headRadius + 3);
    for (let step = 0; step < 7; step++) setPixel(grid, markerX - step, markerY - Math.round(step * 0.6), step < 2 ? SHIRT_WHITE : step === 6 ? "#1d4fbf" : "#3d6fd6");
  }
  if (outfit.hasPompadour) {
    // Hair slicked flat and straight back over the crown, comb lines raking back, a wet shine.
    const hairlineY = headCenterY - headRadius * 0.3;
    const hairFrontX = headCenterX + headRadius * 0.35;
    for (let y = Math.floor(headTopY - 1); y <= hairlineY + 3; y++) for (let x = Math.floor(headCenterX - headRadius - 1); x <= hairFrontX; x++) {
      const isOnHead = Math.hypot(x + 0.5 - headCenterX, y + 0.5 - headCenterY) <= headRadius + 0.8;
      // The hairline slopes down toward the back of the head.
      const isAboveHairline = y <= hairlineY - (x - headCenterX) * 0.25;
      if (!isOnHead || !isAboveHairline) continue;
      const isCombLine = (x + Math.round(y * 1.6)) % 4 === 0;
      setPixel(grid, x, y, isCombLine ? "#2a1c12" : y <= headTopY + 1 ? POMADE_SHINE : POMADE_BROWN);
    }
    const shineX = Math.round(headCenterX - 4 + (frameNumber % 8));
    if (shineX < hairFrontX - 1) for (let step = 0; step < 3; step++) setPixel(grid, shineX - step, Math.round(headTopY + 1 + step * 0.5), "#c89a66");
  }
  if (outfit.hasGoldChain) {
    // A heavy gold chain over the polo.
    for (let step = 0; step <= 16; step++) {
      const chainX = neckCenterX - 9 + step;
      const chainY = neckTopY + 1 + Math.round(Math.sin((step / 16) * Math.PI) * 6);
      setPixel(grid, chainX, chainY, step % 2 ? GOLD : "#fff0a8");
    }
  }
  if (outfit.hasMessyHair) {
    // An all-nighter: three feathers sticking up every which way.
    for (const [offsetX, strand] of [[-4, [[0, 0], [-1, -1], [-1, -2]]], [-1, [[0, 0], [0, -1], [1, -2], [1, -3]]], [2, [[0, 0], [1, -1], [2, -1]]]]) for (const [strandX, strandY] of strand) setPixel(grid, headCenterX + offsetX + strandX, headTopY + strandY, darkOf(DUCK_YELLOW, 0.12));
  }
  if (outfit.hasPocketSquare) {
    // A white pocket square, folded to two points.
    const squareX = neckCenterX - 10;
    const squareY = neckTopY + 2;
    for (const [offsetX, offsetY] of [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1]]) setPixel(grid, squareX + offsetX, squareY + offsetY, SHIRT_WHITE);
  }
  if (outfit.hasWhiskey) {
    // A glass of whisky on the rocks, catching the light.
    const glassLeftX = Math.round(bodyCenterX + bodyHalfWidth - 3);
    const glassTopY = Math.round(bodyCenterY - 4);
    for (let y = glassTopY; y <= glassTopY + 6; y++) for (let x = glassLeftX; x <= glassLeftX + 5; x++) {
      const isGlassEdge = x === glassLeftX || x === glassLeftX + 5 || y === glassTopY + 6;
      setPixel(grid, x, y, isGlassEdge ? "#c9d2e8" : y < glassTopY + 2 ? "#e9eef8" : y === glassTopY + 2 && x < glassLeftX + 3 ? "#f4f8ff" : WHISKY_AMBER);
    }
    if (frameNumber % 6 < 3) setPixel(grid, glassLeftX + 1, glassTopY + 1, "#ffffff");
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

// An evolution, by progress from 0 to 1: the duck glows white, its old and new shapes swap faster and faster
// inside a ring of light, a flash, and the new duck appears in a burst of sparkles.
const EVOLUTION_GLOW_UNTIL = 0.15;
const EVOLUTION_FLASH_FROM = 0.8;
const EVOLUTION_REVEAL_AT = 0.88;
const EVOLUTION_SWAP_COUNT = 16;
const EVOLUTION_LIGHT_COLOR = "255, 246, 214";
const EVOLUTION_SPARKLE_COUNT = 8;
const evolutionCanvases = [];

function evolutionCanvasOf(canvasIndex, canvasSize) {
  evolutionCanvases[canvasIndex] ??= document.createElement("canvas");
  const evolutionCanvas = evolutionCanvases[canvasIndex];
  if (evolutionCanvas.width !== canvasSize) evolutionCanvas.width = evolutionCanvas.height = canvasSize;
  return evolutionCanvas;
}

export function drawEvolution(canvas, fromPetState, toPetState, progress, frameNumber) {
  const drawingContext = canvas.getContext("2d");
  const canvasSize = canvas.width;
  const pixelSize = canvasSize / SPRITE_SIZE;
  const centerX = canvasSize / 2;
  const centerY = canvasSize * 0.55;
  drawingContext.clearRect(0, 0, canvasSize, canvasSize);
  drawingContext.imageSmoothingEnabled = false;

  if (progress >= EVOLUTION_REVEAL_AT) {
    // The new duck, with the flash fading off it and sparkles flying out.
    const revealProgress = (progress - EVOLUTION_REVEAL_AT) / (1 - EVOLUTION_REVEAL_AT);
    const newDuckCanvas = evolutionCanvasOf(0, canvasSize);
    drawPet(newDuckCanvas, toPetState, frameNumber, "happy");
    drawingContext.drawImage(newDuckCanvas, 0, 0);
    drawTintedSilhouette(drawingContext, newDuckCanvas, 1 - revealProgress, canvasSize);
    drawEvolutionSparkles(drawingContext, centerX, centerY, canvasSize * (0.2 + revealProgress * 0.35), frameNumber, 1 - revealProgress, pixelSize);
    return;
  }

  // A ring of turning light rays behind the duck, brighter as it goes.
  const rayStrength = Math.min(1, progress / EVOLUTION_FLASH_FROM);
  drawingContext.save();
  drawingContext.translate(centerX, centerY);
  drawingContext.rotate(frameNumber * 0.08);
  for (let rayIndex = 0; rayIndex < 10; rayIndex++) {
    drawingContext.rotate((Math.PI * 2) / 10);
    drawingContext.fillStyle = `rgba(${EVOLUTION_LIGHT_COLOR}, ${0.12 + 0.25 * rayStrength})`;
    drawingContext.beginPath();
    drawingContext.moveTo(0, 0);
    drawingContext.lineTo(canvasSize * 0.7, -canvasSize * 0.06);
    drawingContext.lineTo(canvasSize * 0.7, canvasSize * 0.06);
    drawingContext.fill();
  }
  drawingContext.restore();

  // The silhouette swaps between the old shape and the new one, slowly at first, then in a blur.
  const swapProgress = Math.max(0, (progress - EVOLUTION_GLOW_UNTIL) / (EVOLUTION_REVEAL_AT - EVOLUTION_GLOW_UNTIL));
  const isShowingNewShape = Math.floor(swapProgress ** 2 * EVOLUTION_SWAP_COUNT) % 2 === 1;
  const shapeCanvas = evolutionCanvasOf(0, canvasSize);
  drawPet(shapeCanvas, isShowingNewShape ? toPetState : fromPetState, frameNumber, null);
  drawingContext.save();
  drawingContext.shadowColor = `rgba(${EVOLUTION_LIGHT_COLOR}, 1)`;
  drawingContext.shadowBlur = canvasSize * 0.08 * Math.min(1, progress / EVOLUTION_GLOW_UNTIL);
  drawingContext.drawImage(shapeCanvas, 0, 0);
  drawingContext.restore();
  drawTintedSilhouette(drawingContext, shapeCanvas, Math.min(1, progress / EVOLUTION_GLOW_UNTIL), canvasSize);
  drawEvolutionSparkles(drawingContext, centerX, centerY, canvasSize * (0.44 - swapProgress * 0.18), frameNumber, 0.5 + swapProgress * 0.5, pixelSize);

  if (progress >= EVOLUTION_FLASH_FROM) {
    // The flash, swelling from the middle until it fills the canvas.
    const flashProgress = (progress - EVOLUTION_FLASH_FROM) / (EVOLUTION_REVEAL_AT - EVOLUTION_FLASH_FROM);
    const flashGradient = drawingContext.createRadialGradient(centerX, centerY, 0, centerX, centerY, canvasSize * (0.2 + flashProgress * 0.6));
    flashGradient.addColorStop(0, `rgba(255, 255, 255, ${flashProgress})`);
    flashGradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    drawingContext.fillStyle = flashGradient;
    drawingContext.fillRect(0, 0, canvasSize, canvasSize);
  }
}

// The sprite's shape filled with warm white light, over whatever is drawn.
function drawTintedSilhouette(drawingContext, shapeCanvas, lightStrength, canvasSize) {
  if (lightStrength <= 0) return;
  const silhouetteCanvas = evolutionCanvasOf(1, canvasSize);
  const silhouetteContext = silhouetteCanvas.getContext("2d");
  silhouetteContext.clearRect(0, 0, canvasSize, canvasSize);
  silhouetteContext.globalCompositeOperation = "source-over";
  silhouetteContext.drawImage(shapeCanvas, 0, 0);
  silhouetteContext.globalCompositeOperation = "source-atop";
  silhouetteContext.fillStyle = `rgba(${EVOLUTION_LIGHT_COLOR}, ${lightStrength})`;
  silhouetteContext.fillRect(0, 0, canvasSize, canvasSize);
  silhouetteContext.globalCompositeOperation = "source-over";
  drawingContext.drawImage(silhouetteCanvas, 0, 0);
}

// Four-pointed sparkles circling the duck.
function drawEvolutionSparkles(drawingContext, centerX, centerY, orbitRadius, frameNumber, opacity, pixelSize) {
  drawingContext.fillStyle = `rgba(255, 255, 255, ${opacity})`;
  for (let sparkleIndex = 0; sparkleIndex < EVOLUTION_SPARKLE_COUNT; sparkleIndex++) {
    const angle = frameNumber * 0.15 + (sparkleIndex * Math.PI * 2) / EVOLUTION_SPARKLE_COUNT;
    const sparkleX = Math.round((centerX + Math.cos(angle) * orbitRadius) / pixelSize) * pixelSize;
    const sparkleY = Math.round((centerY + Math.sin(angle) * orbitRadius * 0.8) / pixelSize) * pixelSize;
    const armLength = (sparkleIndex + frameNumber) % 3 === 0 ? 2 : 1;
    drawingContext.fillRect(sparkleX, sparkleY, pixelSize, pixelSize);
    for (let step = 1; step <= armLength; step++) for (const [directionX, directionY] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) drawingContext.fillRect(sparkleX + directionX * step * pixelSize, sparkleY + directionY * step * pixelSize, pixelSize, pixelSize);
  }
}
