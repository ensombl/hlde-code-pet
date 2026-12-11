// What the desktop and phone entries agree on.
export const PET_STATE_SETTING_KEY = "petState";
// The 16 × 16 sprite drawn at 6 × on a 96-pixel canvas.
export const PET_CANVAS_PIXELS = 96;
// On-demand reviews ("Review branch", review_changes) are not meals, or the pet could be fed by re-reviewing.
const ON_DEMAND_REVIEW_RUN_ID_PREFIX = "review-";

export function isRealAgentRunVerdict(verdict) {
  return typeof verdict?.runId === "string" && !verdict.runId.startsWith(ON_DEMAND_REVIEW_RUN_ID_PREFIX) && typeof verdict.score === "number";
}
