// The pet's life, with no DOM: one state object, changed only by eating code-health verdicts.

export const STAGES = [
  { stageName: "egg", stageTitle: "Egg", minimumExperience: 0 },
  { stageName: "duckling", stageTitle: "Duckling", minimumExperience: 30 },
  { stageName: "fledgling", stageTitle: "Fledgling", minimumExperience: 150 },
  { stageName: "teen", stageTitle: "Teen", minimumExperience: 400 },
  { stageName: "duck", stageTitle: "Duck", minimumExperience: 1000 },
  { stageName: "graduate", stageTitle: "Graduate", minimumExperience: 1800 },
  // Then a consulting career, all the way up.
  { stageName: "analyst", stageTitle: "Analyst", minimumExperience: 2800 },
  { stageName: "consultant", stageTitle: "Consultant", minimumExperience: 4000 },
  { stageName: "senior-consultant", stageTitle: "Senior Consultant", minimumExperience: 5500 },
  { stageName: "manager", stageTitle: "Manager", minimumExperience: 7500 },
  { stageName: "principal", stageTitle: "Principal", minimumExperience: 10000 },
  { stageName: "partner", stageTitle: "Partner", minimumExperience: 13500 },
  { stageName: "consultant-of-consultants", stageTitle: "Consultant of Consultants", minimumExperience: 18000 },
];
export const MAXIMUM_HEALTH = 100;
export const MAXIMUM_HAPPINESS = 100;
// Below this the pet is sick; at 0 it is a ghost.
export const SICK_HEALTH = 35;
// A verdict from this score up is a good meal; below the slop score it is slop (HLDE calls it not ready).
export const GOOD_MEAL_SCORE = 20;
export const SLOP_MEAL_SCORE = -20;
// A ghost comes back after this many good meals in a row, and passes on after this many days of coding as a ghost.
export const GOOD_MEALS_TO_REVIVE = 3;
export const GHOST_CODING_DAYS_TO_DIE = 3;
// Building a parallel copy of an existing feature is the worst slop there is.
export const REINVENTION_HEALTH_LOSS_MULTIPLIER = 1.5;
export const MAXIMUM_REMEMBERED_MEALS = 30;
const PET_NAMES = ["Quackers", "Puddles", "Waddles", "Nugget", "Bubbles", "Sunny", "Pickles", "Dumpling", "Mango", "Noodle", "Pip", "Biscuit"];
// What the pet suffers from, by the judge that disliked the meal most.
const SLOP_CAUSES_BY_JUDGE_NAME = {
  duplication: "ate the same thing twice",
  reinvention: "grew a second head",
  "pr-slop": "bloated",
  size: "bloated",
  validator: "food poisoning",
};
const UNKNOWN_SLOP_CAUSE = "indigestion";
// What it says on reaching each rank of its career.
const PROMOTION_SPEECHES_BY_STAGE_NAME = {
  graduate: (petName) => `${petName} graduated! Off to a consulting firm.`,
  analyst: (petName) => `${petName} is an Analyst. Lanyard on, spreadsheets open.`,
  consultant: (petName) => `${petName} made Consultant. Time for a framework.`,
  "senior-consultant": (petName) => `${petName} made Senior Consultant. Let's circle back on that.`,
  manager: (petName) => `${petName} made Manager. Back-to-back calls from here on.`,
  principal: (petName) => `${petName} made Principal. The briefcase is real leather.`,
  partner: (petName) => `${petName} made Partner. Sunglasses indoors now.`,
  "consultant-of-consultants": (petName) => `${petName} is the Consultant of Consultants. Every consultant answers to this duck.`,
};

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
const dayOf = (milliseconds) => new Date(milliseconds).toISOString().slice(0, 10);

export function hatchNewEgg(nowMilliseconds, takenNames = []) {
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
    meals: [],
  };
}

export function stageOf(petState) {
  if (!petState.hasHatched) return STAGES[0];
  return [...STAGES].reverse().find((stage) => petState.experience >= stage.minimumExperience && stage.stageName !== "egg") ?? STAGES[1];
}

export function nextStageOf(petState) {
  const stageIndex = STAGES.indexOf(stageOf(petState));
  return STAGES[stageIndex + 1] ?? null;
}

export function ageInDaysOf(petState, nowMilliseconds) {
  return Math.floor((nowMilliseconds - petState.bornAtMilliseconds) / 86_400_000);
}

export function moodOf(petState) {
  if (petState.isGhost) return "ghost";
  if (petState.health < SICK_HEALTH) return "sick";
  if (petState.happiness >= 70) return "happy";
  return "calm";
}

// The judge that disliked the verdict most, and its first reason.
function worstJudgeOf(verdict) {
  const judgeEntries = Object.entries(verdict.judgeResultsByJudgeName ?? {}).sort(([, firstJudge], [, secondJudge]) => firstJudge.score - secondJudge.score);
  const [judgeName, judgeResult] = judgeEntries[0] ?? [null, null];
  return { judgeName, firstReason: judgeResult?.reasons?.[0] ?? null };
}

// Eats one verdict. Returns the new state, what the pet says about it, and, when it passed on, its tombstone.
export function eatVerdict(petState, verdict, nowMilliseconds) {
  const score = verdict.score;
  const pet = { ...petState, meals: [...petState.meals], ghostCodingDays: [...petState.ghostCodingDays], lastFedAtMilliseconds: nowMilliseconds };
  const mealKind = score >= GOOD_MEAL_SCORE ? "good" : score >= SLOP_MEAL_SCORE ? "meh" : "slop";
  const { judgeName, firstReason } = worstJudgeOf(verdict);
  const slopCause = SLOP_CAUSES_BY_JUDGE_NAME[judgeName] ?? UNKNOWN_SLOP_CAUSE;
  const meal = { runId: verdict.runId, score, mealKind, cause: mealKind === "slop" ? slopCause : null, atMilliseconds: nowMilliseconds };
  // An egg cannot be hurt; only a clean enough meal hatches it.
  if (!pet.hasHatched && score < 0) return { petState: { ...pet, meals: [meal, ...pet.meals].slice(0, MAXIMUM_REMEMBERED_MEALS) }, speech: "The egg wobbles. Slop will not hatch it.", tombstoneOrNull: null };
  let speech;
  if (!pet.hasHatched) {
    pet.hasHatched = true;
    speech = `${pet.petName} hatched! Feed it clean code.`;
  }
  if (mealKind === "good") {
    // A ghost only counts its clean streak; it grows again once it is back.
    if (!pet.isGhost) {
      pet.experience += Math.round(score / 5);
      pet.health = clamp(pet.health + Math.round(score / 10), 0, MAXIMUM_HEALTH);
    }
    pet.happiness = clamp(pet.happiness + 10, 0, MAXIMUM_HAPPINESS);
    pet.goodMealStreak += 1;
    const grownStage = stageOf(pet);
    if (petState.hasHatched && grownStage !== stageOf(petState)) speech ??= PROMOTION_SPEECHES_BY_STAGE_NAME[grownStage.stageName]?.(pet.petName) ?? `${pet.petName} grew into a ${grownStage.stageTitle.toLowerCase()}!`;
    speech ??= pet.goodMealStreak >= 3 ? `Quack! ${pet.goodMealStreak} clean meals in a row.` : "Quack! Clean code.";
  } else if (mealKind === "meh") {
    pet.happiness = clamp(pet.happiness - 3, 0, MAXIMUM_HAPPINESS);
    // "In a row" means clean meals only; a meh one breaks the streak too.
    pet.goodMealStreak = 0;
    speech ??= firstReason ? `Meh. ${firstReason}` : "Meh.";
  } else {
    const healthLoss = (Math.abs(score) / 4) * (judgeName === "reinvention" ? REINVENTION_HEALTH_LOSS_MULTIPLIER : 1);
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
    stageName: stageOf(petState).stageTitle,
    ageInDays: ageInDaysOf(petState, nowMilliseconds),
    experience: petState.experience,
    causeOfDeath: petState.lastCauseOfSlop ?? UNKNOWN_SLOP_CAUSE,
    diedAtMilliseconds: nowMilliseconds,
  };
}

// What an agent sees through the pet's tool.
export function statusSummaryOf(petState, nowMilliseconds) {
  const nextStage = nextStageOf(petState);
  return {
    name: petState.petName,
    stage: stageOf(petState).stageTitle,
    mood: moodOf(petState),
    health: petState.health,
    happiness: petState.happiness,
    experience: petState.experience,
    experience_to_next_stage: nextStage ? nextStage.minimumExperience - petState.experience : null,
    clean_meal_streak: petState.goodMealStreak,
    age_in_days: ageInDaysOf(petState, nowMilliseconds),
    is_ghost: petState.isGhost,
    last_meals: petState.meals.slice(0, 5).map((meal) => ({ score: meal.score, kind: meal.mealKind, cause: meal.cause })),
  };
}
