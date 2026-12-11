// Ducky on the desktop: it owns the simulation, eats every judged agent run, and floats over HLDE.
import { drawEvolution, drawPet } from "./pet-renderer.js";
import { eatVerdict, hatchNewEgg, moodOf, stageOf, startOver, statusSummaryOf, MAXIMUM_HAPPINESS } from "./pet-life.js";
import { renderGraveyard, renderPetStats } from "./pet-stats.js";
import { EVOLUTION_MILLISECONDS, PET_CANVAS_PIXELS, PET_STATE_SETTING_KEY, isRealAgentRunVerdict } from "./pet-shared.js";

const GRAVEYARD_SETTING_KEY = "graveyard";
const POSITION_SETTING_KEY = "position";
const HIDDEN_SETTING_KEY = "isHidden";
const EATEN_RUN_IDS_SETTING_KEY = "eatenRunIds";
const MAXIMUM_EATEN_RUN_IDS = 200;
const FRAME_MILLISECONDS = 250;
const SPEECH_MILLISECONDS = 6000;
const EATING_MILLISECONDS = 1500;
// With no meal for this long, the pet naps until the next one.
const SLEEP_AFTER_MILLISECONDS = 30 * 60 * 1000;
const PETTING_HAPPINESS = 2;
const PETTING_COOLDOWN_MILLISECONDS = 2000;
const DRAG_THRESHOLD_PIXELS = 4;
const DEFAULT_MARGIN_PIXELS = 24;
// Room above the status bar so the pet never covers it.
const STATUS_BAR_CLEARANCE_PIXELS = 40;

const OVERLAY_CSS = `
.ducky{position:fixed;display:flex;flex-direction:column;align-items:center;user-select:none;-webkit-user-select:none;cursor:grab;touch-action:none}
.ducky[data-dragging]{cursor:grabbing}
.ducky canvas{width:${PET_CANVAS_PIXELS}px;height:${PET_CANVAS_PIXELS}px;image-rendering:pixelated}
.ducky-bubble{position:absolute;bottom:calc(100% - 8px);max-width:220px;width:max-content;padding:6px 10px;border-radius:10px;background:var(--color-raised,#121217);color:var(--color-ink,#ececf1);box-shadow:0 0 0 1px var(--color-line-strong,#3a3a42),0 8px 24px rgb(0 0 0 / .4);font:12px/1.4 -apple-system,BlinkMacSystemFont,sans-serif;pointer-events:none}
.ducky[data-bubble-side=left] .ducky-bubble{right:0}
.ducky[data-bubble-side=right] .ducky-bubble{left:0}
.ducky-bubble[hidden]{display:none}
`;

export default function activate(hlde) {
  let petState = null;
  let eatenRunIds = [];
  let graveyard = [];
  let isDisposed = false;
  // Meals happen one at a time, after the saved state has loaded, so a death and its new egg finish before the next.
  let mealQueue = Promise.resolve();
  const queueMeal = (mealStep) => (mealQueue = mealQueue.then(() => !isDisposed && mealStep()).catch((error) => hlde.log("Could not eat a verdict:", error)));
  let speechTimer = 0;
  let momentaryMoodOrNull = null;
  let momentaryMoodTimer = 0;
  let lastPettedAtMilliseconds = 0;
  let frameNumber = 0;
  let evolutionOrNull = null;
  // Settings writes go one at a time, since each one rewrites the plugin's whole settings object.
  let settingsWriteQueue = Promise.resolve();
  const saveSetting = (settingKey, settingValue) => (settingsWriteQueue = settingsWriteQueue.then(() => hlde.settings.set(settingKey, settingValue)).catch((error) => hlde.log("Could not save", settingKey, error)));
  const repaintListeners = new Set();
  const repaint = () => repaintListeners.forEach((listener) => listener());

  const petElement = document.createElement("div");
  petElement.className = "ducky";
  petElement.title = "Ducky. Drag it, click to pet it, double-click for stats.";
  const bubble = document.createElement("div");
  bubble.className = "ducky-bubble";
  bubble.hidden = true;
  bubble.setAttribute("role", "status");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PET_CANVAS_PIXELS;
  petElement.append(bubble, canvas);

  const say = (speech) => {
    bubble.textContent = speech;
    bubble.hidden = false;
    clearTimeout(speechTimer);
    speechTimer = setTimeout(() => (bubble.hidden = true), SPEECH_MILLISECONDS);
  };
  const showMomentaryMood = (mood) => {
    momentaryMoodOrNull = mood;
    clearTimeout(momentaryMoodTimer);
    momentaryMoodTimer = setTimeout(() => (momentaryMoodOrNull = null), EATING_MILLISECONDS);
  };
  const currentMood = () => {
    if (momentaryMoodOrNull) return momentaryMoodOrNull;
    const isNapping = petState.lastFedAtMilliseconds && Date.now() - petState.lastFedAtMilliseconds > SLEEP_AFTER_MILLISECONDS && moodOf(petState) !== "ghost";
    return isNapping ? "sleeping" : null;
  };
  const savePet = () => {
    void saveSetting(PET_STATE_SETTING_KEY, petState);
    repaint();
  };

  const eat = (verdict, isCatchingUp) => {
    if (!isRealAgentRunVerdict(verdict) || eatenRunIds.includes(verdict.runId)) return;
    eatenRunIds = [verdict.runId, ...eatenRunIds].slice(0, MAXIMUM_EATEN_RUN_IDS);
    void saveSetting(EATEN_RUN_IDS_SETTING_KEY, eatenRunIds);
    // A meal caught up on later still counts at the time the run was judged.
    const mealAtMilliseconds = isCatchingUp && Number.isFinite(verdict.judgedAtMilliseconds) ? verdict.judgedAtMilliseconds : Date.now();
    const petStateBeforeMeal = petState;
    const meal = eatVerdict(petState, verdict, mealAtMilliseconds);
    petState = meal.petState;
    const hasGrown = stageOf(petState).stageName !== stageOf(petStateBeforeMeal).stageName;
    savePet();
    if (isCatchingUp) return;
    if (hasGrown) evolve(petStateBeforeMeal, meal.speech);
    else {
      showMomentaryMood("eating");
      say(meal.speech);
    }
  };

  // Dragging moves it; a click without a drag pets it.
  let dragStartOrNull = null;
  petElement.addEventListener("pointerdown", (pointerEvent) => {
    const petBounds = petElement.getBoundingClientRect();
    dragStartOrNull = { pointerX: pointerEvent.clientX, pointerY: pointerEvent.clientY, left: petBounds.left, top: petBounds.top, hasMoved: false };
    petElement.setPointerCapture(pointerEvent.pointerId);
  });
  petElement.addEventListener("pointermove", (pointerEvent) => {
    if (!dragStartOrNull) return;
    const movedX = pointerEvent.clientX - dragStartOrNull.pointerX;
    const movedY = pointerEvent.clientY - dragStartOrNull.pointerY;
    if (!dragStartOrNull.hasMoved && Math.hypot(movedX, movedY) < DRAG_THRESHOLD_PIXELS) return;
    dragStartOrNull.hasMoved = true;
    petElement.dataset.dragging = "";
    placePet({ left: dragStartOrNull.left + movedX, top: dragStartOrNull.top + movedY });
  });
  petElement.addEventListener("pointerup", () => {
    const dragStart = dragStartOrNull;
    dragStartOrNull = null;
    delete petElement.dataset.dragging;
    if (dragStart?.hasMoved) {
      savedPositionOrNull = { left: parseFloat(petElement.style.left), top: parseFloat(petElement.style.top) };
      return void saveSetting(POSITION_SETTING_KEY, savedPositionOrNull);
    }
    if (!petState || Date.now() - lastPettedAtMilliseconds < PETTING_COOLDOWN_MILLISECONDS) return;
    lastPettedAtMilliseconds = Date.now();
    if (petState.isGhost) return say("Petting a ghost does nothing. Clean code does.");
    petState = { ...petState, happiness: Math.min(MAXIMUM_HAPPINESS, petState.happiness + PETTING_HAPPINESS) };
    showMomentaryMood("happy");
    say(petState.hasHatched ? "♥" : "The egg feels warm.");
    savePet();
  });
  petElement.addEventListener("dblclick", () => void hlde.panes.open("pet"));

  function placePet({ left, top }) {
    const maximumLeft = innerWidth - PET_CANVAS_PIXELS;
    const maximumTop = innerHeight - PET_CANVAS_PIXELS - STATUS_BAR_CLEARANCE_PIXELS;
    petElement.style.left = `${Math.max(0, Math.min(maximumLeft, left))}px`;
    petElement.style.top = `${Math.max(0, Math.min(maximumTop, top))}px`;
    // The bubble opens toward the middle of the window so it never runs off an edge.
    petElement.dataset.bubbleSide = left + PET_CANVAS_PIXELS / 2 > innerWidth / 2 ? "left" : "right";
  }
  const defaultPosition = () => ({ left: innerWidth - PET_CANVAS_PIXELS - DEFAULT_MARGIN_PIXELS, top: innerHeight - PET_CANVAS_PIXELS - STATUS_BAR_CLEARANCE_PIXELS - DEFAULT_MARGIN_PIXELS });
  let savedPositionOrNull = null;
  const keepPetInWindow = () => placePet(savedPositionOrNull ?? defaultPosition());

  // Growing into a new stage plays the evolution smoothly, then says what it grew into.
  const evolve = (fromPetState, speech) => {
    const evolution = { fromPetState, startedAtMilliseconds: performance.now() };
    evolutionOrNull = evolution;
    const drawEvolutionFrame = (nowMilliseconds) => {
      if (isDisposed || evolutionOrNull !== evolution) return;
      const progress = (nowMilliseconds - evolution.startedAtMilliseconds) / EVOLUTION_MILLISECONDS;
      if (progress >= 1) {
        evolutionOrNull = null;
        say(speech);
        showMomentaryMood("happy");
        return;
      }
      drawEvolution(canvas, evolution.fromPetState, petState, progress, Math.floor(nowMilliseconds / 60));
      requestAnimationFrame(drawEvolutionFrame);
    };
    requestAnimationFrame(drawEvolutionFrame);
  };

  const animationTimer = setInterval(() => {
    if (!petState || evolutionOrNull) return;
    frameNumber += 1;
    drawPet(canvas, petState, frameNumber, currentMood());
  }, FRAME_MILLISECONDS);

  let isHidden = false;
  let mountedOverlayOrNull = null;
  const overlayContribution = {
    id: "pet",
    render: (containerElement) => {
      const style = document.createElement("style");
      style.textContent = OVERLAY_CSS;
      containerElement.append(style, petElement);
      keepPetInWindow();
      addEventListener("resize", keepPetInWindow);
      return () => {
        removeEventListener("resize", keepPetInWindow);
        style.remove();
        petElement.remove();
      };
    },
  };
  const showOrHidePet = () => {
    if (isHidden) {
      mountedOverlayOrNull?.();
      mountedOverlayOrNull = null;
    } else if (!mountedOverlayOrNull) {
      // An HLDE without the floating overlay still gets the status-bar heart and the panes.
      try {
        mountedOverlayOrNull = hlde.slots.add("window.overlay", overlayContribution);
      } catch (error) {
        hlde.log(`Ducky cannot float here: this HLDE has no window.overlay slot yet (${error.message ?? error}). Update HLDE to see it.`);
      }
    }
  };

  hlde.slots.add("statusBar.right", {
    id: "pet-heart",
    render: (containerElement) => {
      const { React, createRoot } = hlde.react;
      const root = createRoot(containerElement);
      const StatusHeart = () => {
        const [, setRepaintCount] = React.useState(0);
        React.useEffect(() => {
          const listener = () => setRepaintCount((repaintCount) => repaintCount + 1);
          repaintListeners.add(listener);
          return () => repaintListeners.delete(listener);
        }, []);
        if (!petState) return null;
        const mood = moodOf(petState);
        const heart = mood === "ghost" ? "👻" : mood === "sick" ? "🤢" : "♥";
        return React.createElement(hlde.widgets.StatusBarItem, { title: `${petState.petName}: ${petState.health} health. Open its stats.`, onClick: () => hlde.panes.open("pet") }, `${heart} ${petState.health}`);
      };
      root.render(React.createElement(StatusHeart));
      return () => root.unmount();
    },
  });

  const registerLivePane = (id, title, renderInto) =>
    hlde.panes.register({
      id,
      title,
      render: (containerElement) => {
        const renderPane = () => void renderInto(containerElement);
        renderPane();
        repaintListeners.add(renderPane);
        return () => repaintListeners.delete(renderPane);
      },
    });
  // A dead pet stays dead until the developer buries it and starts over with a new egg.
  const startOverWithNewEgg = () => {
    const burial = petState && startOver(petState, Date.now());
    if (!burial) return say(`${petState?.petName ?? "Ducky"} is still alive.`);
    graveyard = [burial.tombstone, ...graveyard];
    void saveSetting(GRAVEYARD_SETTING_KEY, graveyard);
    petState = burial.newPetState;
    savePet();
    say(`${burial.tombstone.petName} rests in the graveyard. A new egg appeared.`);
  };
  const renamePet = (newPetName) => {
    petState = { ...petState, petName: newPetName };
    savePet();
    say(`I'm ${petState.petName} now.`);
  };
  registerLivePane("pet", "Pet", (containerElement) => petState && renderPetStats(containerElement, petState, Date.now(), renamePet, () => void queueMeal(startOverWithNewEgg)));
  registerLivePane("graveyard", "Graveyard", (containerElement) => renderGraveyard(containerElement, graveyard));

  hlde.commands.register({ id: "show-stats", title: "Ducky: Show Stats", run: () => hlde.panes.open("pet") });
  hlde.commands.register({ id: "show-graveyard", title: "Ducky: Show Graveyard", run: () => hlde.panes.open("graveyard") });
  hlde.commands.register({
    id: "toggle",
    title: "Ducky: Hide or Show",
    run: () => {
      isHidden = !isHidden;
      void saveSetting(HIDDEN_SETTING_KEY, isHidden);
      showOrHidePet();
    },
  });
  // The webview never shows window.prompt, so the name is edited in the Pet pane.
  hlde.commands.register({ id: "start-over", title: "Ducky: Start Over", run: () => void queueMeal(startOverWithNewEgg) });
  hlde.commands.register({ id: "rename", title: "Ducky: Rename", run: () => hlde.panes.open("pet") });

  hlde.agentTools.register({
    name: "status",
    description:
      "How the developer's Ducky is doing. It eats HLDE's code-health verdict on each finished agent run: clean, small changes make it grow; duplication, scope creep, reinvented features and changes that fail the validator make it sick, then kill it for good (only the developer can start over with a new egg). Returns its stage, mood, health, happiness, XP and latest meals with what made it sick.",
    inputSchema: { type: "object", properties: {} },
    // Waits for the saved pet to load, so an early call never sees an empty state.
    run: async () => {
      await mealQueue;
      return petState ? JSON.stringify(statusSummaryOf(petState, Date.now()), null, 2) : "Ducky is not loaded.";
    },
  });

  // Without HLDE's code health there is nothing to eat, but the duck still starts.
  try {
    hlde.events.on("codeHealthVerdict", (verdict) => void queueMeal(() => eat(verdict, false)));
  } catch (error) {
    hlde.log(`Ducky cannot eat here: this HLDE has no code-health verdicts yet (${error.message ?? error}). Update HLDE to feed it.`);
  }

  void queueMeal(async () => {
    const [savedPetState, savedEatenRunIds, savedPosition, savedIsHidden, savedGraveyard] = await Promise.all([PET_STATE_SETTING_KEY, EATEN_RUN_IDS_SETTING_KEY, POSITION_SETTING_KEY, HIDDEN_SETTING_KEY, GRAVEYARD_SETTING_KEY].map((settingKey) => hlde.settings.get(settingKey)));
    // Turned off or reloaded while the settings loaded: nothing may be mounted or saved any more.
    if (isDisposed) return;
    graveyard = savedGraveyard ?? [];
    const isFirstLaunch = !savedPetState;
    petState = savedPetState ?? hatchNewEgg(Date.now());
    eatenRunIds = savedEatenRunIds ?? [];
    savedPositionOrNull = savedPosition ?? null;
    isHidden = savedIsHidden === true;
    showOrHidePet();
    // Runs judged while HLDE or the plugin was off are eaten now, oldest first; on first launch they are only remembered.
    const recentVerdicts = typeof hlde.codeHealth?.recent === "function" ? (await hlde.codeHealth.recent()).filter(isRealAgentRunVerdict).reverse() : [];
    if (isDisposed) return;
    if (isFirstLaunch) {
      eatenRunIds = recentVerdicts.map((verdict) => verdict.runId).reverse().slice(0, MAXIMUM_EATEN_RUN_IDS);
      void saveSetting(EATEN_RUN_IDS_SETTING_KEY, eatenRunIds);
      savePet();
      say("An egg appeared. Finish an agent run with clean code to hatch it.");
    } else for (const verdict of recentVerdicts) eat(verdict, true);
    repaint();
    hlde.log(`Ducky is ready: ${petState.petName}, ${petState.health} health`);
  });

  return () => {
    isDisposed = true;
    clearInterval(animationTimer);
    clearTimeout(speechTimer);
    clearTimeout(momentaryMoodTimer);
    mountedOverlayOrNull?.();
  };
}
