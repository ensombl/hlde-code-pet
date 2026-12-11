// src/pet-life.js
var STAGES = [
  { stageName: "egg", stageTitle: "Egg", minimumExperience: 0 },
  { stageName: "duckling", stageTitle: "Duckling", minimumExperience: 30 },
  { stageName: "teen", stageTitle: "Teen", minimumExperience: 300 },
  // Then a consulting career, all the way up.
  { stageName: "intern", stageTitle: "Intern", minimumExperience: 1e3 },
  { stageName: "consultant", stageTitle: "Consultant", minimumExperience: 2500 },
  { stageName: "senior-consultant", stageTitle: "Senior Consultant", minimumExperience: 5e3 },
  { stageName: "partner", stageTitle: "Partner", minimumExperience: 9e3 },
  { stageName: "consultant-of-consultants", stageTitle: "Consultant of Consultants", minimumExperience: 15e3 }
];
var MAXIMUM_HEALTH = 100;
var MAXIMUM_HAPPINESS = 100;
var SICK_HEALTH = 35;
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

// src/pet-renderer.js
var SPRITE_SIZE = 64;
var WATERLINE_ROW = 50;
var GROWN_DUCK_SHAPE = { bodyHalfWidth: 20, bodyHalfHeight: 13, headRadius: 10, beakLength: 9, eyeSize: 3, neckLength: 8 };
var DUCK_SHAPES_BY_STAGE_NAME = {
  duckling: { bodyHalfWidth: 11, bodyHalfHeight: 7, headRadius: 9.5, beakLength: 5, eyeSize: 3, hasFluffTuft: true },
  // A teen with a pink mohawk, then a grown duck's consulting career.
  teen: { bodyHalfWidth: 17, bodyHalfHeight: 11, headRadius: 10, beakLength: 8, eyeSize: 3, neckLength: 5, hasMohawk: true },
  intern: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#2bb3a3", neckwear: null, hasCompanyLogo: true, hasPropellerBeanie: true, hasCoffeeTray: true } },
  consultant: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#33364a", neckwear: "turtleneck", hasHeadsetMic: true, hasSlide: true } },
  "senior-consultant": { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#2c3a66", neckwear: "tie", hasNeckPillow: true, hasCarryOn: true } },
  partner: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#f1e4c6", neckwear: "polo", hasArgyle: true, hasFlatCap: true, hasGolfClub: true, hasGolfFlag: true } },
  "consultant-of-consultants": { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#5b2a8c", neckwear: "ermine", hasCrown: true, hasScepter: true, hasMiniConsultants: true } }
};
var DUCK_YELLOW = "#ffd43b";
var DUCKLING_YELLOW = "#ffe680";
var BEAK_ORANGE = "#ff8f1f";
var EGG_CREAM = "#f6eedc";
var NEST_BROWN = "#9a6a3a";
var SICK_GREEN = "#8fbf3a";
var GHOST_WHITE = "#e6edff";
var GHOST_EYE_COLOR = "#2a2f5c";
var HALO_COLOR = "#ffd84d";
var HALO_SHINE_COLOR = "#fff3b0";
var TONGUE_COLOR = "#ff8fb0";
var EYE_COLOR = "#1b1424";
var SPARKLE_COLOR = "#ffffff";
var BLUSH_COLOR = "#ff8a8a";
var MOUTH_COLOR = "#7a2230";
var WATER_COLOR = "#5fb4ff";
var SWEAT_COLOR = "#8fd0ff";
var HEART_COLOR = "#ff5c7a";
var SHIRT_WHITE = "#f4f6fb";
var GOLD = "#e8b730";
var MOHAWK_COLOR = "#ff4fa3";
var MOHAWK_SHINE_COLOR = "#ff9fd0";
var MOHAWK_TIP_COLOR = "#c2257a";
var TURTLENECK_COLOR = "#15161c";
var TIE_RED = "#d63a4a";
var ARGYLE_PINK = "#e8789a";
var ARGYLE_NAVY = "#2c3a66";
var TWEED_BROWN = "#8a6a4a";
var PILLOW_BLUE = "#9fc3ea";
var SUITCASE_GREY = "#5d6577";
var ERMINE_WHITE = "#f6f4ee";
var MONEY_GREEN = "#4caf50";
var LASER_RED = "#ff2d3d";
var GOLD_SHINE = "#fff0a8";
var JEWEL_RED = "#e0304a";
var PHONE_BLACK = "#1c1d24";
var GHOST_MINIMUM_OPACITY = 0.5;
var GHOST_MAXIMUM_OPACITY = 0.8;
var SUBMERGED_TINT = 0.45;
var BLINK_EVERY_FRAMES = 16;
var HEART_PIXELS = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
var channelsOf = (hexColor) => hexColor.slice(1).match(/../g).map((channel) => parseInt(channel, 16));
var hexOf = (channels) => `#${channels.map((channel) => Math.round(Math.max(0, Math.min(255, channel))).toString(16).padStart(2, "0")).join("")}`;
var mixOf = (firstHex, secondHex, amount) => hexOf(channelsOf(firstHex).map((channel, index) => channel + (channelsOf(secondHex)[index] - channel) * amount));
var lightOf = (hexColor, amount) => mixOf(hexColor, "#fffbea", amount);
var darkOf = (hexColor, amount) => mixOf(hexColor, "#2a1530", amount);
var paletteOf = (baseColor) => ({ base: baseColor, highlight: lightOf(baseColor, 0.55), shade: darkOf(baseColor, 0.22), deepShade: darkOf(baseColor, 0.42), outline: darkOf(baseColor, 0.85) });
function createCanvasGrid() {
  return { colors: Array.from({ length: SPRITE_SIZE }, () => Array(SPRITE_SIZE).fill(null)) };
}
function setPixel(grid, x, y, color) {
  const [roundedX, roundedY] = [Math.round(x), Math.round(y)];
  if (roundedX >= 0 && roundedY >= 0 && roundedX < SPRITE_SIZE && roundedY < SPRITE_SIZE) grid.colors[roundedY][roundedX] = color;
}
var pixelAt = (grid, x, y) => grid.colors[y]?.[x] ?? null;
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
function outlineGrid(grid, outlineColor) {
  const outlinePixels = [];
  for (let y = 0; y < SPRITE_SIZE; y++)
    for (let x = 0; x < SPRITE_SIZE; x++)
      if (!pixelAt(grid, x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([stepX, stepY]) => pixelAt(grid, x + stepX, y + stepY))) outlinePixels.push([x, y]);
  for (const [x, y] of outlinePixels) grid.colors[y][x] = outlineColor;
}
function drawEgg(grid, frameNumber) {
  const eggRock = frameNumber % 12 < 2 ? frameNumber % 12 === 0 ? -1 : 1 : 0;
  const palette = paletteOf(EGG_CREAM);
  fillShadedEllipse(grid, 32 + eggRock, 36, 10, 13, palette, true);
  for (const [spotX, spotY] of [[-4, -4], [3, -7], [5, 2], [-2, 5], [-6, 1]]) {
    setPixel(grid, 32 + eggRock + spotX, 36 + spotY, palette.shade);
    setPixel(grid, 33 + eggRock + spotX, 36 + spotY, palette.shade);
    setPixel(grid, 32 + eggRock + spotX, 37 + spotY, palette.shade);
  }
  outlineGrid(grid, palette.outline);
  const nestPalette = paletteOf(NEST_BROWN);
  for (let x = 19; x <= 45; x++) {
    const curve = Math.round(((x - 32) / 13) ** 2 * 3);
    setPixel(grid, x, 47 - curve, (x + frameNumber) % 5 === 0 ? nestPalette.highlight : nestPalette.base);
    setPixel(grid, x, 48 - curve, nestPalette.shade);
    setPixel(grid, x, 49 - curve, x % 3 === 0 ? nestPalette.base : nestPalette.deepShade);
  }
}
function drawPet(canvas, petState, frameNumber, momentaryMoodOrNull = null) {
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
  const bodyPalette = isGhost ? { ...paletteOf(bodyColor), highlight: "#ffffff", shade: "#b7c4ee", deepShade: "#8f9dd4", outline: "#4f5a96" } : paletteOf(bodyColor);
  const beakPalette = paletteOf(beakColor);
  const { bodyHalfWidth, bodyHalfHeight, headRadius, beakLength, eyeSize } = duckShape;
  const bobOffset = isGhost ? Math.round(Math.sin(frameNumber / 3) * 2) - 6 : Math.round(Math.sin(frameNumber / (mood === "sleeping" ? 4 : 2)) * 0.8);
  const bodyCenterX = 30 - (duckShape.bodyHalfWidth - 14) * 0.25;
  const bodyCenterY = WATERLINE_ROW - bodyHalfHeight * 0.65 + bobOffset;
  const headDroop = mood === "sick" || mood === "sleeping" ? 2 : 0;
  const headCenterX = bodyCenterX + bodyHalfWidth * 0.38;
  const neckLength = duckShape.neckLength ?? 0;
  const headCenterY = bodyCenterY - bodyHalfHeight - headRadius * 0.42 - neckLength + headDroop;
  const outfit = duckShape.outfit && isGhost ? { ...duckShape.outfit, suitColor: ghostlyColorOf(duckShape.outfit.suitColor) } : duckShape.outfit ?? null;
  const suitColorOrNull = outfit?.suitColor ?? null;
  const suitPalette = suitColorOrNull ? { ...paletteOf(suitColorOrNull), highlight: mixOf(suitColorOrNull, "#ffffff", 0.18) } : bodyPalette;
  const drawWorn = (drawing) => isGhost ? drawFaded(grid, drawing) : drawing();
  const tailBaseX = bodyCenterX - bodyHalfWidth * 0.78;
  fillTriangle(grid, [tailBaseX, bodyCenterY - bodyHalfHeight * 0.05], [bodyCenterX - bodyHalfWidth * 1.12, bodyCenterY - bodyHalfHeight * 1.05], [tailBaseX + bodyHalfWidth * 0.3, bodyCenterY - bodyHalfHeight * 0.55], suitPalette.shade);
  fillShadedEllipse(grid, bodyCenterX, bodyCenterY, bodyHalfWidth, bodyHalfHeight, suitPalette);
  if (neckLength) {
    const neckTopY = headCenterY + headRadius * 0.4;
    const neckBottomY = bodyCenterY - bodyHalfHeight + 3;
    fillShadedEllipse(grid, headCenterX - 1.5, (neckTopY + neckBottomY) / 2, headRadius * 0.6, (neckBottomY - neckTopY) / 2 + 2, bodyPalette);
  }
  fillShadedEllipse(grid, headCenterX, headCenterY, headRadius, headRadius, bodyPalette);
  const isBeakOpen = mood === "eating" ? frameNumber % 2 === 0 : mood === "happy" || isGhost;
  const beakStartX = headCenterX + headRadius * 0.62;
  const beakY = headCenterY + headRadius * 0.18;
  fillShadedEllipse(grid, beakStartX + beakLength * 0.55, beakY, beakLength * 0.75, 2.4, beakPalette);
  fillShadedEllipse(grid, beakStartX + beakLength * 0.45, beakY + (isBeakOpen ? 4 : 2.6), beakLength * 0.6, 1.7, { ...beakPalette, base: beakPalette.shade, highlight: beakPalette.base });
  if (isGhost) {
    const hemRow = Math.round(bodyCenterY + bodyHalfHeight * 0.55);
    for (let y = hemRow; y < SPRITE_SIZE; y++) for (let x = 0; x < SPRITE_SIZE; x++) grid.colors[y][x] = null;
    const tendrilCount = Math.max(3, Math.round(bodyHalfWidth / 4));
    const hemLeftX = bodyCenterX - bodyHalfWidth * 0.85;
    const tendrilSpacing = bodyHalfWidth * 1.7 / tendrilCount;
    for (let tendrilIndex = 0; tendrilIndex < tendrilCount; tendrilIndex++) {
      const tendrilLength = 4 + (tendrilIndex * 3 + Math.floor(frameNumber / 3)) % 4;
      for (let step = 0; step < tendrilLength; step++) {
        const sway = Math.round(Math.sin(frameNumber / 2 + tendrilIndex + step / 2) * (step / 3));
        const tendrilWidth = Math.max(1, Math.round(tendrilSpacing * 0.8 * (1 - step / tendrilLength)));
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
    for (let spikeIndex = 0; spikeIndex < 5; spikeIndex++) {
      const spikeBaseX = headCenterX - 6 + spikeIndex * 3;
      const spikeHeight = [5, 7, 8, 7, 5][spikeIndex];
      const spikeBaseY = headCenterY - headRadius + 2 + Math.abs(spikeIndex - 2) * 0.5;
      const sway = frameNumber % 4 < 2 ? 0 : -1;
      for (let step = 0; step < spikeHeight; step++) {
        const spikeWidth = Math.max(1, Math.round(3 * (1 - step / spikeHeight)));
        for (let offsetX = 0; offsetX < spikeWidth; offsetX++) setPixel(grid, spikeBaseX + offsetX - Math.round(step / spikeHeight * 2) + (step > 3 ? sway : 0), spikeBaseY - step, step > spikeHeight - 3 ? MOHAWK_TIP_COLOR : offsetX === 0 ? MOHAWK_SHINE_COLOR : MOHAWK_COLOR);
      }
    }
  });
  if (outfit?.hasMiniConsultants) drawWorn(() => {
    for (const [miniX, miniPhase] of [[51, 0], [59, 1]]) {
      const miniY = WATERLINE_ROW - 2 + (frameNumber + miniPhase) % 2;
      fillShadedEllipse(grid, miniX, miniY, 3.5, 2.5, paletteOf("#2c3a66"));
      fillShadedEllipse(grid, miniX - 1, miniY - 4, 2.4, 2.4, paletteOf(DUCK_YELLOW));
      setPixel(grid, miniX - 4, miniY - 4, BEAK_ORANGE);
      setPixel(grid, miniX - 5, miniY - 4, BEAK_ORANGE);
    }
  });
  outlineGrid(grid, bodyPalette.outline);
  if (outfit?.hasMiniConsultants) for (const [miniX, miniPhase] of [[51, 0], [59, 1]]) setPixel(grid, miniX - 2, WATERLINE_ROW - 7 + (frameNumber + miniPhase) % 2, EYE_COLOR);
  if (isBeakOpen) for (let x = Math.round(beakStartX); x < beakStartX + beakLength * 0.9; x++) for (let y = Math.round(beakY + 2); y <= beakY + 2.6; y++) setPixel(grid, x, y, isGhost ? GHOST_EYE_COLOR : MOUTH_COLOR);
  if (isGhost) {
    const tongueX = Math.round(beakStartX + beakLength * 0.35);
    for (let y = Math.round(beakY + 3); y <= beakY + 7; y++) for (let x = tongueX; x <= tongueX + 1; x++) setPixel(grid, x, y, y === Math.round(beakY + 3) ? MOUTH_COLOR : TONGUE_COLOR);
    setPixel(grid, tongueX, beakY + 7.5, darkOf(TONGUE_COLOR, 0.2));
  }
  const isWingRaised = (mood === "happy" || mood === "eating") && frameNumber % 2 === 0;
  const wingCenterX = bodyCenterX - bodyHalfWidth * 0.12;
  const wingCenterY = bodyCenterY - bodyHalfHeight * 0.05 - (isWingRaised ? 2 : 0);
  const wingHalfWidth = bodyHalfWidth * 0.5;
  const wingHalfHeight = bodyHalfHeight * 0.42;
  for (let y = Math.floor(wingCenterY - wingHalfHeight); y <= Math.ceil(wingCenterY + wingHalfHeight); y++)
    for (let x = Math.floor(wingCenterX - wingHalfWidth); x <= Math.ceil(wingCenterX + wingHalfWidth); x++) {
      const normalizedX = (x + 0.5 - wingCenterX) / wingHalfWidth;
      const normalizedY = (y + 0.5 - wingCenterY) / (wingHalfHeight * (1 - 0.45 * Math.max(0, -normalizedX)));
      const distance = normalizedX ** 2 + normalizedY ** 2;
      if (distance > 1) continue;
      setPixel(grid, x, y, distance > 0.62 && normalizedY > -0.2 ? suitPalette.deepShade : normalizedY < -0.45 ? suitPalette.highlight : suitPalette.shade);
    }
  if (outfit) {
    const neckTopY = Math.round(bodyCenterY - bodyHalfHeight + 1);
    const neckCenterX = Math.round(headCenterX + headRadius * 0.15);
    drawWorn(() => {
      drawNeckwear(grid, outfit, neckCenterX, neckTopY, bodyCenterY);
      drawCareerProps(grid, outfit, { headCenterX, headCenterY, headRadius, bodyCenterX, bodyCenterY, bodyHalfWidth, bodyHalfHeight, neckCenterX, neckTopY, beakStartX, beakY }, frameNumber);
    });
  }
  const eyeX = Math.round(headCenterX + headRadius * 0.18);
  const eyeY = Math.round(headCenterY - headRadius * 0.3);
  const isBlinking = mood === "sleeping" || frameNumber % BLINK_EVERY_FRAMES === 0;
  if (mood === "happy") {
    for (const [offsetX, offsetY] of [[-1, 1], [0, 0], [1, -1], [2, -1], [3, 0], [4, 1]]) setPixel(grid, eyeX - 1 + offsetX, eyeY + 1 + offsetY, EYE_COLOR);
  } else if (isGhost) {
    for (let step = 0; step < 5; step++) {
      setPixel(grid, eyeX - 1 + step, eyeY - 1 + step, GHOST_EYE_COLOR);
      setPixel(grid, eyeX + 3 - step, eyeY - 1 + step, GHOST_EYE_COLOR);
    }
  } else if (mood === "sick") {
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
  if (!isGhost) {
    setPixel(grid, headCenterX - headRadius * 0.5, headCenterY - headRadius * 0.45, "#ffffff");
    setPixel(grid, headCenterX - headRadius * 0.5 + 1, headCenterY - headRadius * 0.6, "#ffffff");
    setPixel(grid, bodyCenterX - bodyHalfWidth * 0.55, bodyCenterY - bodyHalfHeight * 0.45, "#ffffff");
  }
  if (!isGhost) {
    for (let y = WATERLINE_ROW; y < SPRITE_SIZE; y++) for (let x = 0; x < SPRITE_SIZE; x++) if (pixelAt(grid, x, y)) grid.colors[y][x] = mixOf(grid.colors[y][x], WATER_COLOR, SUBMERGED_TINT + (y - WATERLINE_ROW) * 0.08);
    const waterStartX = Math.round(bodyCenterX - bodyHalfWidth - 6);
    const waterEndX = Math.round(beakStartX + beakLength + 3);
    for (let x = waterStartX; x <= waterEndX; x++) if ((x + frameNumber) % 7 < 5) setPixel(grid, x, WATERLINE_ROW, pixelAt(grid, x, WATERLINE_ROW) ? lightOf(WATER_COLOR, 0.5) : WATER_COLOR);
    for (let x = waterStartX + 4; x <= waterEndX - 4; x++) if ((x - frameNumber) % 9 < 4) setPixel(grid, x, WATERLINE_ROW + 3, mixOf(WATER_COLOR, "#ffffff", 0.2));
  }
  if (isGhost) {
    const haloCenterX = headCenterX - 1;
    const haloCenterY = Math.max(2, headCenterY - headRadius - (outfit?.hasCrown || outfit?.hasFlatCap || outfit?.hasPropellerBeanie ? 9 : 4) + Math.round(Math.sin(frameNumber / 2)));
    for (let angle = 0; angle < Math.PI * 2; angle += 0.12) setPixel(grid, haloCenterX + Math.cos(angle) * 7, haloCenterY + Math.sin(angle) * 1.6, Math.sin(angle) < -0.3 ? HALO_SHINE_COLOR : HALO_COLOR);
  }
  const ghostOpacity = GHOST_MINIMUM_OPACITY + (GHOST_MAXIMUM_OPACITY - GHOST_MINIMUM_OPACITY) * (0.5 + 0.5 * Math.sin(frameNumber / 2.5));
  paintGrid(drawingContext, grid, pixelSize, isGhost ? ghostOpacity : 1);
  if (isGhost) {
    for (let wispIndex = 0; wispIndex < 3; wispIndex++) {
      const wispAge = (frameNumber + wispIndex * 5) % 15;
      drawingContext.globalAlpha = 0.6 * (1 - wispAge / 15);
      drawingContext.fillStyle = "#dfe6ff";
      drawingContext.fillRect((14 + wispIndex * 16 + Math.round(Math.sin(wispAge / 2 + wispIndex) * 2)) * pixelSize, (56 - wispAge * 2) * pixelSize, pixelSize * 2, pixelSize * 2);
    }
    drawingContext.globalAlpha = 1;
  }
  if (mood === "happy" && frameNumber % 8 < 5) {
    drawingContext.fillStyle = HEART_COLOR;
    const heartTopY = 8 - frameNumber % 8;
    HEART_PIXELS.forEach((heartRow, rowIndex) => [...heartRow].forEach((heartPixel, columnIndex) => heartPixel === "X" && drawingContext.fillRect((8 + columnIndex) * pixelSize, (heartTopY + rowIndex) * pixelSize, pixelSize, pixelSize)));
  }
  if (mood === "sick") {
    drawingContext.fillStyle = EYE_COLOR;
    for (const flyPhase of [0, Math.PI]) {
      const flyAngle = frameNumber / 2 + flyPhase;
      const flyX = Math.round(headCenterX + Math.cos(flyAngle) * (headRadius + 7));
      const flyY = Math.round(headCenterY - headRadius + Math.sin(flyAngle) * 4);
      drawingContext.fillRect(flyX * pixelSize, flyY * pixelSize, pixelSize * 2, pixelSize * 2);
      drawingContext.fillStyle = "#c8d0e0";
      drawingContext.fillRect((flyX - 1 + frameNumber % 2) * pixelSize, (flyY - 1) * pixelSize, pixelSize, pixelSize);
      drawingContext.fillStyle = EYE_COLOR;
    }
  }
  if (mood === "sleeping") drawSleepingZ(drawingContext, frameNumber, pixelSize);
}
function drawFaded(grid, drawing) {
  const colorsBefore = grid.colors.map((row) => [...row]);
  drawing();
  for (let y = 0; y < SPRITE_SIZE; y++) for (let x = 0; x < SPRITE_SIZE; x++) if (grid.colors[y][x] && grid.colors[y][x] !== colorsBefore[y][x]) grid.colors[y][x] = ghostlyColorOf(grid.colors[y][x]);
}
var ghostlyColorOf = (color) => mixOf(color, GHOST_WHITE, 0.6);
function drawNeckwear(grid, { neckwear, suitColor }, neckCenterX, neckTopY, bodyCenterY) {
  const colorOf = (color) => color;
  if (neckwear === "turtleneck") {
    const suitColors = /* @__PURE__ */ new Set([...Object.values(paletteOf(suitColor)), mixOf(suitColor, "#ffffff", 0.18)]);
    for (let y = neckTopY - 2; y <= neckTopY + 1; y++) for (let x = neckCenterX - 6; x <= neckCenterX + 4; x++) if (pixelAt(grid, x, y)) setPixel(grid, x, y, colorOf(x % 2 ? TURTLENECK_COLOR : "#2a2c36"));
    for (let y = neckTopY + 2; y < WATERLINE_ROW; y++) {
      const lapelX = neckCenterX - 6 + Math.round((y - neckTopY) * 0.25);
      for (let x = lapelX; x < SPRITE_SIZE; x++) {
        if (!suitColors.has(pixelAt(grid, x, y))) continue;
        setPixel(grid, x, y, colorOf(x === lapelX ? mixOf(suitColor, "#ffffff", 0.3) : x % 2 ? TURTLENECK_COLOR : "#24262f"));
      }
    }
  } else if (neckwear === "tie") {
    fillTriangle(grid, [neckCenterX - 5, neckTopY], [neckCenterX + 4, neckTopY], [neckCenterX - 1, bodyCenterY + 5], colorOf(SHIRT_WHITE));
    for (let x = neckCenterX - 1; x <= neckCenterX + 1; x++) setPixel(grid, x, neckTopY + 1, colorOf(TIE_RED));
    for (let y = neckTopY + 2; y <= bodyCenterY + 2; y++) for (let x = neckCenterX - (y > neckTopY + 4 ? 1 : 0); x <= neckCenterX; x++) setPixel(grid, x, y, colorOf(TIE_RED));
  } else if (neckwear === "polo") {
    for (const [offsetX, offsetY] of [[-6, 0], [-5, 0], [-4, 0], [-3, 1], [-5, 1], [-4, 1], [-4, 2], [3, 0], [2, 0], [1, 0], [1, 1], [2, 1], [0, 1], [1, 2], [-1, 0], [-2, 0], [0, 0]])
      setPixel(grid, neckCenterX + offsetX, neckTopY + offsetY, colorOf(offsetY === 2 ? "#c9ccd6" : SHIRT_WHITE));
  } else if (neckwear === "ermine") {
    for (let y = neckTopY - 1; y <= neckTopY + 3; y++) for (let x = neckCenterX - 16; x <= neckCenterX + 5; x++) if (pixelAt(grid, x, y)) setPixel(grid, x, y, colorOf((x * 3 + y * 5) % 11 === 0 ? "#16141f" : ERMINE_WHITE));
  }
}
function drawCareerProps(grid, outfit, { headCenterX, headCenterY, headRadius, bodyCenterX, bodyCenterY, bodyHalfWidth, bodyHalfHeight, neckCenterX, neckTopY, beakStartX, beakY }, frameNumber) {
  const headTopY = headCenterY - headRadius;
  if (outfit.hasCompanyLogo) {
    for (const [offsetX, offsetY] of [[0, 0], [1, 0], [-1, 1], [2, 1], [-1, 2], [2, 2], [0, 3], [1, 3]]) setPixel(grid, neckCenterX - 9 + offsetX, neckTopY + 5 + offsetY, SHIRT_WHITE);
  }
  if (outfit.hasPropellerBeanie) {
    const beanieCenterX = Math.round(headCenterX - 1);
    for (let y = Math.round(headTopY - 2); y <= headTopY + 2; y++) {
      const halfWidth = Math.round(7 - Math.max(0, headTopY - y + 1) * 2);
      for (let x = beanieCenterX - halfWidth; x <= beanieCenterX + halfWidth; x++) setPixel(grid, x, y, x < beanieCenterX ? y < headTopY ? "#e84a4a" : "#3d6fd6" : y < headTopY ? "#ffd43b" : "#4caf50");
    }
    const propellerY = Math.round(headTopY - 4);
    setPixel(grid, beanieCenterX, propellerY + 1, "#2a2c36");
    const propellerHalfWidth = [4, 2, 0, 2][frameNumber % 4];
    for (let x = beanieCenterX - propellerHalfWidth; x <= beanieCenterX + propellerHalfWidth; x++) setPixel(grid, x, propellerY, x < beanieCenterX ? "#e84a4a" : "#3d6fd6");
    if (propellerHalfWidth === 0) setPixel(grid, beanieCenterX, propellerY - 1, "#e84a4a");
  }
  if (outfit.hasCoffeeTray) {
    const trayLeftX = Math.round(bodyCenterX + bodyHalfWidth - 9);
    const trayY = Math.round(bodyCenterY - 1);
    for (let x = trayLeftX; x <= trayLeftX + 14; x++) for (let y = trayY; y <= trayY + 1; y++) setPixel(grid, x, y, y === trayY ? "#c8a46e" : "#8a6a3e");
    for (let cupIndex = 0; cupIndex < 3; cupIndex++) {
      const cupLeftX = trayLeftX + 1 + cupIndex * 5;
      const cupTopY = trayY - 7 + (frameNumber % 2 && cupIndex === 1 ? -1 : 0);
      for (let y = cupTopY; y < trayY; y++) for (let x = cupLeftX - (y === cupTopY ? 1 : 0); x <= cupLeftX + 3 + (y === cupTopY ? 1 : 0); x++) setPixel(grid, x, y, y === cupTopY ? "#3a3f4c" : y >= cupTopY + 3 && y <= cupTopY + 4 ? "#c8a46e" : SHIRT_WHITE);
      if ((frameNumber + cupIndex) % 3 === 0) setPixel(grid, cupLeftX + 1 + frameNumber % 2, cupTopY - 2, "#c9d2e8");
    }
  }
  if (outfit.hasHeadsetMic) {
    const earX = Math.round(headCenterX - 3);
    const earY = Math.round(headCenterY + 1);
    for (let y = earY - 1; y <= earY + 1; y++) for (let x = earX - 1; x <= earX; x++) setPixel(grid, x, y, PHONE_BLACK);
    const micX = Math.round(beakStartX - 1);
    const micY = Math.round(beakY + 4);
    for (let step = 0; step <= 8; step++) setPixel(grid, earX + (micX - earX) * step / 8, earY + (micY - earY) * step / 8 + Math.sin(step / 8 * Math.PI) * 1.5, PHONE_BLACK);
    setPixel(grid, micX, micY, "#3a3f4c");
    setPixel(grid, micX + 1, micY, "#3a3f4c");
  }
  if (outfit.hasSlide) {
    const slideLeftX = 1;
    const slideTopY = 3 + (frameNumber % 8 < 4 ? 0 : 1);
    for (let y = slideTopY; y <= slideTopY + 11; y++) for (let x = slideLeftX; x <= slideLeftX + 16; x++) setPixel(grid, x, y, y === slideTopY || y === slideTopY + 11 || x === slideLeftX || x === slideLeftX + 16 ? "#9aa0b4" : SHIRT_WHITE);
    for (let barIndex = 0; barIndex < 4; barIndex++) for (let y = slideTopY + 9 - barIndex * 2; y <= slideTopY + 9; y++) setPixel(grid, slideLeftX + 3 + barIndex * 3, y, "#9fb4e0");
    for (let step = 0; step <= 10; step++) setPixel(grid, slideLeftX + 3 + step, slideTopY + 8 - Math.round(step * 0.55), MONEY_GREEN);
    for (const [offsetX, offsetY] of [[0, 0], [-1, 0], [0, 1]]) setPixel(grid, slideLeftX + 13 + offsetX, slideTopY + 2 + offsetY, MONEY_GREEN);
  }
  if (outfit.hasNeckPillow) {
    for (let x = neckCenterX - 9; x <= neckCenterX + 4; x++) for (let y = neckTopY - 6; y <= neckTopY - 1; y++) {
      const isPillowEdge = x === neckCenterX - 9 || x === neckCenterX + 4 || y === neckTopY - 1;
      setPixel(grid, x, y, isPillowEdge ? "#4f7fb8" : y === neckTopY - 6 ? "#cfe3f8" : (x * 2 + y) % 5 === 0 ? "#6f9fd6" : PILLOW_BLUE);
    }
  }
  if (outfit.hasCarryOn) {
    const caseLeftX = Math.round(bodyCenterX + bodyHalfWidth + 1);
    const caseTopY = WATERLINE_ROW - 12;
    for (let y = caseTopY; y < WATERLINE_ROW; y++) for (let x = caseLeftX; x <= caseLeftX + 8; x++) setPixel(grid, x, y, x === caseLeftX || x === caseLeftX + 8 || y === caseTopY ? darkOf(SUITCASE_GREY, 0.3) : (x - caseLeftX) % 3 === 0 ? mixOf(SUITCASE_GREY, "#ffffff", 0.2) : SUITCASE_GREY);
    for (let y = caseTopY - 5; y < caseTopY; y++) for (const x of [caseLeftX + 2, caseLeftX + 6]) setPixel(grid, x, y, "#9aa0b4");
    for (let x = caseLeftX + 2; x <= caseLeftX + 6; x++) setPixel(grid, x, caseTopY - 5, "#9aa0b4");
    setPixel(grid, caseLeftX + 1, caseTopY + 2, "#ffd43b");
    setPixel(grid, caseLeftX + 1, caseTopY + 3, "#ffd43b");
  }
  if (outfit.hasArgyle) {
    const sweaterColors = /* @__PURE__ */ new Set([...Object.values(paletteOf(outfit.suitColor)), mixOf(outfit.suitColor, "#ffffff", 0.18)]);
    for (let y = 0; y < WATERLINE_ROW; y++) for (let x = 0; x < SPRITE_SIZE; x++) {
      if (!sweaterColors.has(pixelAt(grid, x, y))) continue;
      const diamondX = (x % 8 + 8) % 8;
      const diamondY = (y % 8 + 8) % 8;
      const distance = Math.abs(diamondX - 3.5) + Math.abs(diamondY - 3.5);
      if (distance < 2.5) setPixel(grid, x, y, (Math.floor(x / 8) + Math.floor(y / 8)) % 2 ? ARGYLE_PINK : ARGYLE_NAVY);
      else if ((x + y) % 8 === 0 && distance > 3) setPixel(grid, x, y, "#b89a6a");
    }
  }
  if (outfit.hasFlatCap) {
    const capLeftX = Math.round(headCenterX - 8);
    const capTopY = Math.round(headTopY - 2);
    for (let y = capTopY; y <= capTopY + 3; y++) for (let x = capLeftX + (y === capTopY ? 2 : 0); x <= capLeftX + 14 - (y === capTopY ? 2 : 0); x++) setPixel(grid, x, y, (x + y * 2) % 5 === 0 ? darkOf(TWEED_BROWN, 0.25) : y === capTopY ? mixOf(TWEED_BROWN, "#ffffff", 0.2) : TWEED_BROWN);
    for (let x = capLeftX + 12; x <= capLeftX + 18; x++) setPixel(grid, x, capTopY + 4, darkOf(TWEED_BROWN, 0.35));
    setPixel(grid, capLeftX + 7, capTopY - 1, darkOf(TWEED_BROWN, 0.35));
  }
  if (outfit.hasGolfClub) {
    const gripX = Math.round(bodyCenterX - bodyHalfWidth + 6);
    const gripY = Math.round(bodyCenterY - 1);
    for (let step = 0; step <= 20; step++) setPixel(grid, gripX - step * 0.45, gripY - step, step < 4 ? "#2a2c36" : "#c9ccd6");
    const clubHeadX = Math.round(gripX - 9);
    const clubHeadY = gripY - 21;
    for (const [offsetX, offsetY] of [[0, 0], [-1, 0], [-2, 0], [-3, 0], [-3, 1], [-2, 1], [-1, 1]]) setPixel(grid, clubHeadX + offsetX, clubHeadY + offsetY, "#9aa0b4");
  }
  if (outfit.hasGolfFlag) {
    const poleX = 59;
    for (let y = WATERLINE_ROW - 22; y < WATERLINE_ROW; y++) setPixel(grid, poleX, y, SHIRT_WHITE);
    const flutter = frameNumber % 4 < 2 ? 0 : 1;
    for (let y = 0; y < 5; y++) for (let x = 1; x <= 5 - Math.abs(y - 2) - flutter * (y % 2); x++) setPixel(grid, poleX - x, WATERLINE_ROW - 22 + y, y === 2 && x === 1 ? "#a8202e" : TIE_RED);
  }
  if (outfit.hasScepter) {
    const staffBottomX = Math.round(bodyCenterX + bodyHalfWidth - 2);
    const staffBottomY = Math.round(bodyCenterY + 2);
    for (let step = 0; step <= 16; step++) setPixel(grid, staffBottomX + step * 0.35, staffBottomY - step, GOLD);
    const orbX = Math.round(staffBottomX + 6);
    const orbY = staffBottomY - 18;
    for (const [offsetX, offsetY] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]]) setPixel(grid, orbX + offsetX, orbY + offsetY, frameNumber % 4 < 2 ? LASER_RED : "#ff8a94");
    if (frameNumber % 8 < 3) for (let step = 2; step < 12; step += 2) setPixel(grid, orbX + step, orbY - step * 0.6, LASER_RED);
  }
  if (outfit.hasCrown) {
    const crownLeftX = Math.round(headCenterX - 6);
    const crownBaseY = Math.round(headTopY - 1);
    for (let x = crownLeftX; x <= crownLeftX + 11; x++) for (let y = crownBaseY - 1; y <= crownBaseY; y++) setPixel(grid, x, y, y === crownBaseY - 1 ? GOLD_SHINE : GOLD);
    for (const pointX of [crownLeftX, crownLeftX + 5, crownLeftX + 11]) for (let y = crownBaseY - 4; y < crownBaseY - 1; y++) setPixel(grid, pointX + (pointX === crownLeftX + 5 ? Math.min(1, y - crownBaseY + 4) : 0), y, GOLD);
    for (const jewelX of [crownLeftX + 3, crownLeftX + 8]) setPixel(grid, jewelX, crownBaseY, JEWEL_RED);
    for (let sparkleIndex = 0; sparkleIndex < 3; sparkleIndex++) {
      const sparklePhase = (frameNumber + sparkleIndex * 3) % 9;
      if (sparklePhase < 3) setPixel(grid, [6, 20, 14][sparkleIndex], [12, 4, 30][sparkleIndex] - sparklePhase, GOLD_SHINE);
    }
  }
}
function paintGrid(drawingContext, grid, pixelSize, opacity) {
  drawingContext.globalAlpha = opacity;
  grid.colors.forEach((gridRow, y) => gridRow.forEach((pixelColor, x) => pixelColor && (drawingContext.fillStyle = pixelColor, drawingContext.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize))));
  drawingContext.globalAlpha = 1;
}
function drawSleepingZ(drawingContext, frameNumber, pixelSize) {
  drawingContext.fillStyle = "#9aa3c0";
  drawingContext.font = `bold ${pixelSize * 9}px ui-monospace, monospace`;
  drawingContext.fillText("z", (48 + frameNumber % 3) * pixelSize, (16 - frameNumber % 3 * 3) * pixelSize);
  drawingContext.font = `bold ${pixelSize * 6}px ui-monospace, monospace`;
  drawingContext.fillText("z", (55 - frameNumber % 2) * pixelSize, (8 - frameNumber % 3 * 2) * pixelSize);
}

// src/pet-stats.js
var STATS_CSS = `
.ducky-stats{display:flex;flex-direction:column;gap:16px;padding:20px;max-width:520px;color:var(--color-ink,#ececf1);font:13px/1.5 -apple-system,BlinkMacSystemFont,sans-serif}
.ducky-stats-header{display:flex;align-items:center;gap:16px}
.ducky-stats-header canvas{image-rendering:pixelated;width:128px;height:128px}
.ducky-stats h2{margin:0;font-size:18px}
.ducky-name-field{font:inherit;color:inherit;background:transparent;border:0;border-bottom:1px dashed var(--color-line-strong,#3a3a42);padding:0;width:12em}
.ducky-name-field:focus{outline:none;border-bottom-color:var(--color-focus-blue,#6a9cf0)}
.ducky-stats-subtitle{color:var(--color-ink-muted,#8a8a96)}
.ducky-meter{display:grid;grid-template-columns:90px 1fr 48px;align-items:center;gap:8px}
.ducky-meter-track{height:8px;border-radius:4px;background:var(--color-field,#1a1a20);overflow:hidden}
.ducky-meter-fill{height:100%;border-radius:4px}
.ducky-meals{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;list-style:none}
.ducky-meal{display:flex;gap:8px;color:var(--color-ink-soft,#c4c4cc)}
.ducky-meal-score{width:40px;text-align:right;font-variant-numeric:tabular-nums}
.ducky-stats h3{margin:0;font-size:13px;color:var(--color-ink-muted,#8a8a96);font-weight:500}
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
  const meterRow = element("div", "ducky-meter");
  const meterTrack = element("div", "ducky-meter-track");
  const meterFill = element("div", "ducky-meter-fill");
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
    element("div", "ducky-stats-subtitle", `${stageTitle} \xB7 ${MOOD_TEXTS[moodOf(petState)]} \xB7 ${ageInDaysOf(petState, nowMilliseconds)} days old`),
    element("div", "ducky-stats-subtitle", nextStage ? `${nextStage.minimumExperience - petState.experience} XP to ${nextStage.stageTitle}` : "Fully grown")
  );
  header.append(canvas, titles);
  stats.append(
    header,
    meter("Health", petState.health, MAXIMUM_HEALTH, "--color-go-green"),
    meter("Happiness", petState.happiness, MAXIMUM_HAPPINESS, "--color-here-amber"),
    element("div", "ducky-stats-subtitle", `${petState.experience} XP \xB7 ${petState.goodMealStreak} clean meals in a row${petState.isGhost ? ` \xB7 ${3 - petState.goodMealStreak} more to come back` : ""}`)
  );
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
function renderGraveyard(containerElement, tombstones) {
  containerElement.replaceChildren();
  const stats = element("div", "ducky-stats");
  stats.append(element("h2", "", "Graveyard"));
  if (!tombstones.length) stats.append(element("div", "ducky-stats-subtitle", "Nobody here yet. Keep it that way."));
  for (const tombstone of tombstones) {
    const tombstoneRow = element("div");
    tombstoneRow.append(
      element("div", "", `\u{1FAA6} ${tombstone.petName}, ${tombstone.stageName}`),
      element("div", "ducky-stats-subtitle", `${tombstone.ageInDays} days, ${tombstone.experience} XP. Died of ${tombstone.causeOfDeath} on ${new Date(tombstone.diedAtMilliseconds).toLocaleDateString()}.`)
    );
    stats.append(tombstoneRow);
  }
  containerElement.append(element("style", "", STATS_CSS), stats);
}

// src/pet-shared.js
var PET_STATE_SETTING_KEY = "petState";
var GRAVEYARD_SETTING_KEY = "graveyard";
var PET_CANVAS_PIXELS = 128;

// src/mobile.js
var POLL_MILLISECONDS = 15e3;
var FRAME_MILLISECONDS = 250;
var EATING_MILLISECONDS = 1500;
var HAPTIC_STYLES_BY_MEAL_KIND = { good: "light", meh: "soft", slop: "heavy" };
function activate(hlde) {
  let petStateOrNull = null;
  let graveyard = [];
  let lastSeenMealAtMilliseconds = null;
  let eatingUntilMilliseconds = 0;
  const repaintListeners = /* @__PURE__ */ new Set();
  const loadPet = async () => {
    const [savedPetState, savedGraveyard] = await Promise.all([hlde.settings.get(PET_STATE_SETTING_KEY), hlde.settings.get(GRAVEYARD_SETTING_KEY)]);
    if (!savedPetState) return;
    const newestMeal = savedPetState.meals?.[0];
    if (newestMeal && lastSeenMealAtMilliseconds !== null && newestMeal.atMilliseconds > lastSeenMealAtMilliseconds) {
      void hlde.mobile.hapticImpact(HAPTIC_STYLES_BY_MEAL_KIND[newestMeal.mealKind] ?? "light");
      eatingUntilMilliseconds = Date.now() + EATING_MILLISECONDS;
    }
    lastSeenMealAtMilliseconds = newestMeal?.atMilliseconds ?? 0;
    petStateOrNull = savedPetState;
    graveyard = savedGraveyard ?? [];
    repaintListeners.forEach((listener) => listener());
  };
  const pollTimer = setInterval(() => void loadPet().catch((error) => hlde.log("Could not read Ducky:", error)), POLL_MILLISECONDS);
  void loadPet().catch((error) => hlde.log("Could not read Ducky:", error));
  hlde.mobile.register({
    id: "floating",
    render: (containerElement) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = PET_CANVAS_PIXELS;
      Object.assign(canvas.style, { width: "100%", height: "100%", imageRendering: "pixelated", cursor: "pointer", display: "block" });
      canvas.setAttribute("role", "button");
      canvas.setAttribute("aria-label", "Ducky. Tap for its stats.");
      canvas.addEventListener("click", () => void hlde.mobile.openPage());
      containerElement.replaceChildren(canvas);
      let frameNumber = 0;
      const animationTimer = setInterval(() => {
        if (!petStateOrNull) return;
        frameNumber += 1;
        const isEating = Date.now() < eatingUntilMilliseconds && moodOf(petStateOrNull) !== "ghost";
        drawPet(canvas, petStateOrNull, frameNumber, isEating ? "eating" : null);
      }, FRAME_MILLISECONDS);
      return () => clearInterval(animationTimer);
    }
  });
  hlde.mobile.register({
    id: "page",
    render: (containerElement) => {
      const statsElement = document.createElement("div");
      const graveyardElement = document.createElement("div");
      containerElement.replaceChildren(statsElement, graveyardElement);
      const renderPage = () => {
        if (!petStateOrNull) return void (statsElement.textContent = "Loading Ducky from your computer\u2026");
        renderPetStats(statsElement, petStateOrNull, Date.now());
        renderGraveyard(graveyardElement, graveyard);
      };
      renderPage();
      repaintListeners.add(renderPage);
      return () => repaintListeners.delete(renderPage);
    }
  });
  return () => clearInterval(pollTimer);
}
export {
  activate as default
};
