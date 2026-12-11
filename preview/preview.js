// A stand-in for HLDE, to see and play with the pet in a browser: npm run preview, then open preview/index.html.
import React from "react";
import { createRoot } from "react-dom/client";
import activate from "../src/index.js";
import activateOnPhone from "../src/mobile.js";
import { drawEvolution, drawPet } from "../src/pet-renderer.js";
import { EVOLUTION_MILLISECONDS } from "../src/pet-shared.js";
import { STAGES, hatchNewEgg, nextStageOf } from "../src/pet-life.js";
import { PET_STATE_SETTING_KEY } from "../src/pet-shared.js";

const SETTINGS_STORAGE_KEY = "ducky-preview-settings";
const readSettings = () => JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? "{}");
const eventHandlersByName = new Map();
const panesById = new Map();
const agentToolsByName = new Map();
const byId = (elementId) => document.getElementById(elementId);

const mountInto = (containerElement, render) => {
  const mountElement = document.createElement("div");
  containerElement.append(mountElement);
  const cleanup = render(mountElement);
  return () => (typeof cleanup === "function" && cleanup(), mountElement.remove());
};
const hlde = {
  mode: "full",
  log: (...logParts) => console.log("[ducky]", ...logParts),
  react: { React, createRoot },
  widgets: { StatusBarItem: ({ title, onClick, children }) => React.createElement("button", { className: "status-item", title, onClick }, children) },
  slots: { add: (slotId, { render }) => mountInto(byId(slotId === "window.overlay" ? "overlay" : "status-bar"), render) },
  panes: {
    register: (pane) => panesById.set(pane.id, pane),
    open: (paneId) => {
      const paneElement = byId("pane");
      paneElement.replaceChildren();
      paneElement.cleanup?.();
      paneElement.cleanup = panesById.get(paneId).render(paneElement);
    },
  },
  commands: {
    register: (command) => {
      const commandButton = document.createElement("button");
      commandButton.textContent = command.title;
      commandButton.onclick = command.run;
      byId("commands").append(commandButton);
    },
  },
  settings: {
    get: async (settingKey) => readSettings()[settingKey],
    set: async (settingKey, settingValue) => localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...readSettings(), [settingKey]: settingValue })),
  },
  agentTools: { register: (agentTool) => agentToolsByName.set(agentTool.name, agentTool) },
  events: { on: (eventName, handler) => eventHandlersByName.set(eventName, handler) },
  codeHealth: { recent: async () => [] },
};

const feed = (score, judgeName, reason) =>
  eventHandlersByName.get("codeHealthVerdict")?.({ runId: `preview-${Date.now()}`, score, judgedAtMilliseconds: Date.now(), judgeResultsByJudgeName: { [judgeName]: { score, reasons: [reason], weight: 1 } } });
const MEAL_BUTTONS = [
  ["Clean run (+70)", 70, "validator", "Does what was asked, nothing more."],
  ["Meh run (0)", 0, "size", "Touches more files than it needs to."],
  ["Duplicated code (−60)", -60, "duplication", "Copies parseConfig instead of calling it."],
  ["Bloated PR (−60)", -60, "pr-slop", "Adds an unrelated helper and a debug file."],
  ["Reinvented feature (−80)", -80, "reinvention", "Builds a second settings store instead of extending the existing one."],
  ["Fails validator (−70)", -70, "validator", "The change does not compile."],
];
for (const [buttonText, score, judgeName, reason] of MEAL_BUTTONS) {
  const mealButton = document.createElement("button");
  mealButton.textContent = buttonText;
  mealButton.onclick = () => feed(score, judgeName, reason);
  byId("meals").append(mealButton);
}
byId("status-tool").onclick = async () => (byId("pane").innerHTML = `<pre>${await agentToolsByName.get("status").run({})}</pre>`);
byId("reset").onclick = () => (localStorage.removeItem(SETTINGS_STORAGE_KEY), location.reload());

// Jumps to just short of the next stage, reloads, and feeds one clean run, so the evolution plays.
const FEED_ON_LOAD_SESSION_KEY = "ducky-preview-feed-on-load";
byId("next-level").onclick = () => {
  const savedPetState = readSettings()[PET_STATE_SETTING_KEY] ?? hatchNewEgg(Date.now());
  const nextStage = nextStageOf(savedPetState);
  if (!nextStage) return void (byId("next-level").textContent = "Already at the top");
  const isHatching = nextStage === STAGES[1];
  const almostNextPetState = { ...savedPetState, experience: isHatching ? 0 : nextStage.minimumExperience - 1, health: Math.max(savedPetState.health, 80), isGhost: false, hasHatched: !isHatching };
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...readSettings(), [PET_STATE_SETTING_KEY]: almostNextPetState }));
  sessionStorage.setItem(FEED_ON_LOAD_SESSION_KEY, "yes");
  location.reload();
};

// Every stage in every mood, animated.
const GALLERY_MOODS = ["calm", "happy", "eating", "sleeping", "sick", "ghost"];
const galleryCanvases = [];
const galleryTable = byId("gallery");
galleryTable.append(Object.assign(document.createElement("tr"), { innerHTML: `<th></th>${GALLERY_MOODS.map((mood) => `<th>${mood}</th>`).join("")}` }));
for (const stage of STAGES) {
  const galleryRow = Object.assign(document.createElement("tr"), { innerHTML: `<th>${stage.stageTitle}</th>` });
  // An egg looks the same in every mood, so it gets one cell.
  for (const mood of stage.stageName === "egg" ? [GALLERY_MOODS[0]] : GALLERY_MOODS) {
    const galleryPet = { ...hatchNewEgg(0), hasHatched: stage.stageName !== "egg", experience: stage.minimumExperience, health: mood === "sick" ? 20 : mood === "ghost" ? 0 : 90, happiness: mood === "happy" ? 90 : 50, isGhost: mood === "ghost" };
    const canvas = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
    galleryCanvases.push({ canvas, galleryPet, momentaryMood: ["eating", "sleeping", "happy"].includes(mood) ? mood : null });
    const galleryCell = document.createElement("td");
    galleryCell.append(canvas);
    galleryRow.append(galleryCell);
  }
  galleryTable.append(galleryRow);
}
// Every evolution, looping, with a pause on the new stage.
const EVOLUTION_LOOP_MILLISECONDS = EVOLUTION_MILLISECONDS + 1500;
const evolutionCanvases = [];
const evolutionGallery = Object.assign(document.createElement("div"), { id: "evolutions" });
galleryTable.before(Object.assign(document.createElement("h2"), { textContent: "Every evolution" }), evolutionGallery);
STAGES.slice(1).forEach((stage, stageIndex) => {
  const previousStage = STAGES[stageIndex];
  const petAt = (anyStage) => ({ ...hatchNewEgg(0), hasHatched: anyStage.stageName !== "egg", experience: anyStage.minimumExperience, health: 90, happiness: 60 });
  const canvas = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
  const figure = document.createElement("figure");
  figure.append(canvas, Object.assign(document.createElement("figcaption"), { textContent: `${previousStage.stageTitle} → ${stage.stageTitle}` }));
  evolutionGallery.append(figure);
  evolutionCanvases.push({ canvas, fromPetState: petAt(previousStage), toPetState: petAt(stage) });
});
const drawEvolutionGallery = (nowMilliseconds) => {
  const progress = Math.min(1, (nowMilliseconds % EVOLUTION_LOOP_MILLISECONDS) / EVOLUTION_MILLISECONDS);
  for (const { canvas, fromPetState, toPetState } of evolutionCanvases) drawEvolution(canvas, fromPetState, toPetState, progress, Math.floor(nowMilliseconds / 60));
  requestAnimationFrame(drawEvolutionGallery);
};
requestAnimationFrame(drawEvolutionGallery);

let galleryFrame = 0;
setInterval(() => {
  galleryFrame += 1;
  for (const { canvas, galleryPet, momentaryMood } of galleryCanvases) drawPet(canvas, galleryPet, galleryFrame, momentaryMood);
}, 250);

activate(hlde);
<<<<<<< HEAD

// The phone app's stand-in: a read-only API on the same saved settings, a floating widget and a page.
const phoneWidgetsById = new Map();
activateOnPhone({
  mode: "sandboxed",
  log: (...logParts) => console.log("[ducky phone]", ...logParts),
  settings: { get: async (settingKey) => readSettings()[settingKey] },
  codeHealth: { recent: async () => [] },
  mobile: {
    register: (widget) => phoneWidgetsById.set(widget.id, widget),
    hapticImpact: async (impactStyle) => {
      const phoneElement = byId("phone");
      phoneElement.dataset.buzz = impactStyle;
      setTimeout(() => delete phoneElement.dataset.buzz, 400);
    },
    openPage: async () => {
      const phonePageElement = byId("phone-page");
      phonePageElement.cleanup?.();
      phonePageElement.cleanup = phoneWidgetsById.get("page").render(byId("phone-page-content"));
      phonePageElement.hidden = false;
    },
  },
});
phoneWidgetsById.get("floating").render(byId("phone-floating"));
byId("phone-page-close").onclick = () => (byId("phone-page").cleanup?.(), (byId("phone-page").hidden = true));
=======
if (sessionStorage.getItem(FEED_ON_LOAD_SESSION_KEY)) {
  sessionStorage.removeItem(FEED_ON_LOAD_SESSION_KEY);
  feed(70, "validator", "Clean run, just enough to level up.");
}
>>>>>>> desktop-pet
