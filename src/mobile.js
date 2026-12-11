// Ducky on the HLDE phone app: the same duck, read-only. The desktop owns its life; the phone polls
// what the desktop saved, draws it, buzzes when it eats, and opens its stats when tapped.
import { drawEvolution, drawPet } from "./pet-renderer.js";
import { moodOf, stageOf } from "./pet-life.js";
import { renderGraveyard, renderPetStats } from "./pet-stats.js";
import { EVOLUTION_MILLISECONDS, GRAVEYARD_SETTING_KEY, PET_CANVAS_PIXELS, PET_STATE_SETTING_KEY } from "./pet-shared.js";

// Events do not reach the phone, so it checks for new meals this often.
const POLL_MILLISECONDS = 15000;
const FRAME_MILLISECONDS = 250;
const EATING_MILLISECONDS = 1500;
const HAPTIC_STYLES_BY_MEAL_KIND = { good: "light", meh: "soft", slop: "heavy" };

export default function activate(hlde) {
  let petStateOrNull = null;
  let graveyard = [];
  let lastSeenMealAtMilliseconds = null;
  let eatingUntilMilliseconds = 0;
  let evolutionOrNull = null;
  const evolutionListeners = new Set();
  const repaintListeners = new Set();

  const loadPet = async () => {
    const [savedPetState, savedGraveyard] = await Promise.all([hlde.settings.get(PET_STATE_SETTING_KEY), hlde.settings.get(GRAVEYARD_SETTING_KEY)]);
    if (!savedPetState) return;
    const newestMeal = savedPetState.meals?.[0];
    // A meal newer than the last one seen: buzz for it (not for what was eaten before the app opened).
    if (newestMeal && lastSeenMealAtMilliseconds !== null && newestMeal.atMilliseconds > lastSeenMealAtMilliseconds) {
      void hlde.mobile.hapticImpact(HAPTIC_STYLES_BY_MEAL_KIND[newestMeal.mealKind] ?? "light");
      eatingUntilMilliseconds = Date.now() + EATING_MILLISECONDS;
    }
    lastSeenMealAtMilliseconds = newestMeal?.atMilliseconds ?? 0;
    // The same duck in a new stage grew up since the last look: play its evolution.
    const hasGrown = petStateOrNull && petStateOrNull.petName === savedPetState.petName && stageOf(petStateOrNull).stageName !== stageOf(savedPetState).stageName;
    if (hasGrown) {
      evolutionOrNull = { fromPetState: petStateOrNull, startedAtMilliseconds: performance.now() };
      void hlde.mobile.hapticImpact("heavy");
      evolutionListeners.forEach((listener) => listener());
    }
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
      let isMounted = true;
      const drawEvolutionFrame = (nowMilliseconds) => {
        if (!isMounted || !evolutionOrNull) return;
        const progress = (nowMilliseconds - evolutionOrNull.startedAtMilliseconds) / EVOLUTION_MILLISECONDS;
        if (progress >= 1) return void (evolutionOrNull = null);
        drawEvolution(canvas, evolutionOrNull.fromPetState, petStateOrNull, progress, Math.floor(nowMilliseconds / 60));
        requestAnimationFrame(drawEvolutionFrame);
      };
      const startEvolution = () => requestAnimationFrame(drawEvolutionFrame);
      evolutionListeners.add(startEvolution);
      const animationTimer = setInterval(() => {
        if (!petStateOrNull || evolutionOrNull) return;
        frameNumber += 1;
        const isEating = Date.now() < eatingUntilMilliseconds && moodOf(petStateOrNull) !== "ghost";
        drawPet(canvas, petStateOrNull, frameNumber, isEating ? "eating" : null);
      }, FRAME_MILLISECONDS);
      return () => {
        isMounted = false;
        evolutionListeners.delete(startEvolution);
        clearInterval(animationTimer);
      };
    },
  });

  hlde.mobile.register({
    id: "page",
    render: (containerElement) => {
      const statsElement = document.createElement("div");
      const graveyardElement = document.createElement("div");
      containerElement.replaceChildren(statsElement, graveyardElement);
      const renderPage = () => {
        if (!petStateOrNull) return void (statsElement.textContent = "Loading Ducky from your computer…");
        renderPetStats(statsElement, petStateOrNull, Date.now());
        renderGraveyard(graveyardElement, graveyard);
      };
      renderPage();
      repaintListeners.add(renderPage);
      return () => repaintListeners.delete(renderPage);
    },
  });

  return () => clearInterval(pollTimer);
}
