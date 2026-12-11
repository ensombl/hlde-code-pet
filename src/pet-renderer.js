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
  // A teen with a pink mohawk, then a grown duck's consulting career.
  teen: { bodyHalfWidth: 17, bodyHalfHeight: 11, headRadius: 10, beakLength: 8, eyeSize: 3, neckLength: 5, hasMohawk: true },
  // The intern wears nothing but its feathers, a beanie and everyone's coffee.
  intern: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: null, neckwear: null, hasPropellerBeanie: true, hasCoffeeTray: true } },
  consultant: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#33364a", neckwear: "turtleneck", hasHeadsetMic: true, hasSlide: true } },
  "senior-consultant": { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#f4f6fb", neckwear: "loosened-tie", hasRolledSleeves: true, hasMarkerBehindHead: true, hasWhiteboard: true } },
  partner: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#b98a56", neckwear: "scarf", hasOvercoatButtons: true, hasPortfolio: true, hasFountainPen: true, hasSlickedHair: true } },
  "consultant-of-consultants": { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#2a1838", neckwear: "cape-collar", hasCapeLining: true, hasPuppets: true } },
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
const SCARF_BURGUNDY = "#8a2238";
const CAPE_LINING_RED = "#c22a3a";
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
  // A grown duck's outfit covers its body, tail and wing; a ghost keeps it, faded like the rest of it.
  const outfit = duckShape.outfit && isGhost ? { ...duckShape.outfit, suitColor: duckShape.outfit.suitColor && ghostlyColorOf(duckShape.outfit.suitColor) } : duckShape.outfit ?? null;
  const suitColorOrNull = outfit?.suitColor ?? null;
  const suitPalette = suitColorOrNull ? { ...paletteOf(suitColorOrNull), highlight: mixOf(suitColorOrNull, "#ffffff", 0.18) } : bodyPalette;
  const drawWorn = (drawing) => (isGhost ? drawFaded(grid, drawing) : drawing());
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
  if (duckShape.hasMohawk) drawWorn(() => {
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
  });
  if (outfit?.hasPuppets) drawWorn(() => {
    // The consultants it consults: two little suited ducks it works like puppets, dancing on its strings.
    for (const [puppetX, puppetPhase] of PUPPET_POSITIONS) {
      const puppetY = puppetYOf(frameNumber, puppetPhase);
      fillShadedEllipse(grid, puppetX, puppetY, 3.5, 2.5, paletteOf("#2c3a66"));
      fillShadedEllipse(grid, puppetX - 1, puppetY - 4, 2.4, 2.4, paletteOf(DUCK_YELLOW));
      setPixel(grid, puppetX - 4, puppetY - 4, BEAK_ORANGE);
      setPixel(grid, puppetX - 5, puppetY - 4, BEAK_ORANGE);
    }
  });
  outlineGrid(grid, bodyPalette.outline);
  if (outfit?.hasPuppets) drawWorn(() => {
    for (const [puppetX, puppetPhase] of PUPPET_POSITIONS) setPixel(grid, puppetX - 2, puppetYOf(frameNumber, puppetPhase) - 5, EYE_COLOR);
  });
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
      // Rolled shirt sleeves leave the wing tip's feathers bare past a folded cuff.
      const wingPalette = outfit?.hasRolledSleeves && normalizedX < -0.32 ? bodyPalette : suitPalette;
      const isCuff = outfit?.hasRolledSleeves && normalizedX >= -0.32 && normalizedX < -0.12;
      setPixel(grid, x, y, isCuff ? "#c9ccd6" : distance > 0.62 && normalizedY > -0.2 ? wingPalette.deepShade : normalizedY < -0.45 ? wingPalette.highlight : wingPalette.shade);
    }
  if (outfit) {
    // What it wears at the neck, then whatever the rank carries.
    const neckTopY = Math.round(bodyCenterY - bodyHalfHeight + 1);
    const neckCenterX = Math.round(headCenterX + headRadius * 0.15);
    drawWorn(() => {
      drawNeckwear(grid, outfit, { neckCenterX, neckTopY, bodyCenterY, headCenterX, headCenterY, headRadius });
      drawCareerProps(grid, outfit, { headCenterX, headCenterY, headRadius, bodyCenterX, bodyCenterY, bodyHalfWidth, bodyHalfHeight, neckCenterX, neckTopY, beakStartX, beakY }, frameNumber);
    });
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
    const haloCenterY = Math.max(2, headCenterY - headRadius - (outfit?.hasPropellerBeanie ? 9 : 4) + Math.round(Math.sin(frameNumber / 2)));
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

// Where the puppet consultants hang, and their dance: each hops in turn.
const PUPPET_POSITIONS = [[50, 0], [59, 2]];
const puppetYOf = (frameNumber, puppetPhase) => WATERLINE_ROW - 4 - ((frameNumber + puppetPhase) % 4 < 2 ? 3 : 0);

// Draws something a ghost wears: whatever the drawing paints is faded to the ghost's pale blue.
function drawFaded(grid, drawing) {
  const colorsBefore = grid.colors.map((row) => [...row]);
  drawing();
  for (let y = 0; y < SPRITE_SIZE; y++) for (let x = 0; x < SPRITE_SIZE; x++) if (grid.colors[y][x] && grid.colors[y][x] !== colorsBefore[y][x]) grid.colors[y][x] = ghostlyColorOf(grid.colors[y][x]);
}

const ghostlyColorOf = (color) => mixOf(color, GHOST_WHITE, 0.6);

function drawNeckwear(grid, { neckwear }, { neckCenterX, neckTopY, bodyCenterY, headCenterX, headCenterY, headRadius }) {
  const colorOf = (color) => color;
  if (neckwear === "turtleneck") {
    // A black ribbed turtleneck rolled all the way up the neck to the jaw, and down the front under the blazer.
    const collarTopY = Math.round(headCenterY + headRadius * 0.55);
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
    for (const [offsetX, offsetY] of [[-4, 0], [-3, 0], [-3, 1], [2, 0], [3, 0], [2, 1]]) setPixel(grid, neckCenterX + offsetX, neckTopY + offsetY, "#c9ccd6");
    for (const [offsetX, offsetY] of [[-1, 3], [0, 3], [-1, 4], [0, 4]]) setPixel(grid, neckCenterX + offsetX, neckTopY + offsetY, darkOf(TIE_RED, 0.2));
    for (let y = neckTopY + 5; y <= bodyCenterY + 3; y++) for (let x = 0; x <= (y > neckTopY + 7 ? 1 : 0); x++) setPixel(grid, neckCenterX - 1 - Math.round((y - neckTopY - 5) * 0.35) + x, y, TIE_RED);
  } else if (neckwear === "scarf") {
    // A burgundy cashmere scarf, wrapped once and hanging down the front.
    const scarfCenterX = Math.round(headCenterX - 1.5);
    for (let y = neckTopY - 3; y <= neckTopY + 1; y++) for (let x = scarfCenterX - 6; x <= scarfCenterX + 6; x++) setPixel(grid, x, y, y === neckTopY - 3 ? "#a8324a" : (x + y) % 3 === 0 ? "#6e1a2c" : SCARF_BURGUNDY);
    for (let y = neckTopY + 2; y <= bodyCenterY + 6; y++) for (let x = neckCenterX - 1; x <= neckCenterX + 2; x++) setPixel(grid, x, y, y >= bodyCenterY + 5 ? (x % 2 ? "#e8d9b0" : SCARF_BURGUNDY) : x === neckCenterX + 2 ? "#6e1a2c" : SCARF_BURGUNDY);
  } else if (neckwear === "cape-collar") {
    // A tall, pointed cape collar standing up behind its head.
    const collarBackX = Math.round(headCenterX - headRadius - 1);
    for (let step = 0; step < 12; step++) {
      const collarY = neckTopY + 1 - step;
      for (let x = collarBackX - Math.round(step * 0.35); x <= collarBackX + 2 - Math.round(step * 0.15); x++) setPixel(grid, x, collarY, step > 9 ? CAPE_LINING_RED : x === collarBackX + 2 - Math.round(step * 0.15) ? CAPE_LINING_RED : "#3d2452");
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
  if (outfit.hasSlide) {
    // A floating slide whose chart only goes up and to the right.
    const slideLeftX = 1;
    const slideTopY = 3 + (frameNumber % 8 < 4 ? 0 : 1);
    for (let y = slideTopY; y <= slideTopY + 11; y++) for (let x = slideLeftX; x <= slideLeftX + 16; x++) setPixel(grid, x, y, y === slideTopY || y === slideTopY + 11 || x === slideLeftX || x === slideLeftX + 16 ? "#9aa0b4" : SHIRT_WHITE);
    for (let barIndex = 0; barIndex < 4; barIndex++) for (let y = slideTopY + 9 - barIndex * 2; y <= slideTopY + 9; y++) setPixel(grid, slideLeftX + 3 + barIndex * 3, y, "#9fb4e0");
    for (let step = 0; step <= 10; step++) setPixel(grid, slideLeftX + 3 + step, slideTopY + 8 - Math.round(step * 0.55), MONEY_GREEN);
    for (const [offsetX, offsetY] of [[0, 0], [-1, 0], [0, 1]]) setPixel(grid, slideLeftX + 13 + offsetX, slideTopY + 2 + offsetY, MONEY_GREEN);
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
  if (outfit.hasWhiteboard) {
    // A little whiteboard with a 2x2 matrix, one quadrant circled.
    const boardLeftX = 1;
    const boardTopY = 2 + (frameNumber % 8 < 4 ? 0 : 1);
    for (let y = boardTopY; y <= boardTopY + 13; y++) for (let x = boardLeftX; x <= boardLeftX + 18; x++) setPixel(grid, x, y, y === boardTopY || y === boardTopY + 13 || x === boardLeftX || x === boardLeftX + 18 ? "#9aa0b4" : SHIRT_WHITE);
    for (let x = boardLeftX + 3; x <= boardLeftX + 16; x++) setPixel(grid, x, boardTopY + 7, "#2a2c36");
    for (let y = boardTopY + 2; y <= boardTopY + 12; y++) setPixel(grid, boardLeftX + 9, y, "#2a2c36");
    for (const [offsetX, offsetY] of [[12, 3], [13, 2], [14, 2], [15, 3], [15, 4], [14, 5], [13, 5], [12, 4]]) setPixel(grid, boardLeftX + offsetX, boardTopY + offsetY, TIE_RED);
    setPixel(grid, boardLeftX + 5, boardTopY + 10, "#3d6fd6");
    setPixel(grid, boardLeftX + 4, boardTopY + 4, "#4caf50");
    for (let x = boardLeftX + 2; x <= boardLeftX + 16; x++) setPixel(grid, x, boardTopY + 14, "#6b7387");
  }
  if (outfit.hasOvercoatButtons) {
    // A camel overcoat: a darker lapel edge and horn buttons.
    for (let step = 0; step < 9; step++) setPixel(grid, neckCenterX - 3 - Math.round(step * 0.4), neckTopY + 1 + step, darkOf(outfit.suitColor, 0.3));
    for (let buttonIndex = 0; buttonIndex < 3; buttonIndex++) setPixel(grid, neckCenterX - 6, neckTopY + 5 + buttonIndex * 3, "#4a3020");
  }
  if (outfit.hasPortfolio) {
    // A leather portfolio tucked under the wing, gold clasp.
    const portfolioLeftX = Math.round(bodyCenterX - 4);
    const portfolioTopY = Math.round(bodyCenterY - 2);
    for (let y = portfolioTopY; y <= portfolioTopY + 6; y++) for (let x = portfolioLeftX; x <= portfolioLeftX + 10; x++) setPixel(grid, x, y, y === portfolioTopY || x === portfolioLeftX ? "#7a4a26" : x === portfolioLeftX + 10 || y === portfolioTopY + 6 ? "#3e2412" : "#5c3418");
    setPixel(grid, portfolioLeftX + 10, portfolioTopY + 3, GOLD);
    setPixel(grid, portfolioLeftX + 9, portfolioTopY + 3, GOLD);
  }
  if (outfit.hasFountainPen) {
    // A fountain pen in the breast pocket.
    const penX = Math.round(neckCenterX - 9);
    for (let y = neckTopY + 2; y <= neckTopY + 6; y++) setPixel(grid, penX, y, y === neckTopY + 2 ? GOLD : "#16141f");
  }
  if (outfit.hasCapeLining) {
    // The cape's red lining shows along its hem.
    const capeColors = new Set([...Object.values(paletteOf(outfit.suitColor)), mixOf(outfit.suitColor, "#ffffff", 0.18)]);
    for (let x = 0; x < SPRITE_SIZE; x++) for (let y = WATERLINE_ROW - 1; y > 0; y--) {
      if (!capeColors.has(pixelAt(grid, x, y))) continue;
      setPixel(grid, x, y, CAPE_LINING_RED);
      break;
    }
  }
  if (outfit.hasPuppets) {
    // The control bar it holds out, with a string down to each puppet.
    const barY = Math.round(bodyCenterY - bodyHalfHeight - 4);
    const barLeftX = PUPPET_POSITIONS[0][0] - 3;
    const barRightX = PUPPET_POSITIONS[1][0];
    const barTilt = frameNumber % 4 < 2 ? 1 : -1;
    for (let x = barLeftX; x <= barRightX; x++) setPixel(grid, x, barY + Math.round(((x - barLeftX) / (barRightX - barLeftX) - 0.5) * barTilt * 2), "#7a4a26");
    for (let y = barY - 3; y <= barY + 3; y++) setPixel(grid, Math.round((barLeftX + barRightX) / 2), y, "#7a4a26");
    for (const [puppetX, puppetPhase] of PUPPET_POSITIONS) {
      const stringBottomY = puppetYOf(frameNumber, puppetPhase) - 7;
      for (let y = barY + 2; y <= stringBottomY; y++) setPixel(grid, puppetX - 1, y, "#d8d4e8");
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
