// What the desktop and phone entries agree on.
export const PET_STATE_SETTING_KEY = "petState";
export const GRAVEYARD_SETTING_KEY = "graveyard";
// The 64 × 64 sprite drawn at 2 × on a 128-pixel canvas.
export const PET_CANVAS_PIXELS = 128;
// How long growing into the next stage plays.
export const EVOLUTION_MILLISECONDS = 4200;
// On-demand reviews ("Review branch", review_changes) are not meals, or the pet could be fed by re-reviewing.
const ON_DEMAND_REVIEW_RUN_ID_PREFIX = "review-";

export function isRealAgentRunVerdict(verdict) {
  return typeof verdict?.runId === "string" && !verdict.runId.startsWith(ON_DEMAND_REVIEW_RUN_ID_PREFIX) && typeof verdict.score === "number";
}
