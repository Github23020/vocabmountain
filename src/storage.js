import { groups } from "./words";

const DAY_KEY = "wordpeak:active-day"; // zero-based, as the first version of the app saved it
const BOOKMARKS_KEY = "wordpeak:bookmarks";
const SETTINGS_KEY = "wordpeak:settings";
const SOLVED_KEY = "wordpeak:gre-solved";
const MIGRATED_KEY = "wordpeak:day-grades";
const gradesKey = (day) => `wordpeak:grades:${day}`;
const noteKey = (word) => `wordpeak:note:${word.toLowerCase()}`;
const oldStatusKey = (word) => `wordpeak:status:${word.toLowerCase()}`;

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function loadDay() {
  const saved = Number(localStorage.getItem(DAY_KEY));
  return Number.isInteger(saved) && saved >= 0 ? Math.min(saved + 1, groups.length) : 1;
}
export const saveDay = (day) => localStorage.setItem(DAY_KEY, String(day - 1));

// The first version kept one status per word. Carry those over as grades for the day the user is on.
function migrateOldStatuses() {
  if (localStorage.getItem(MIGRATED_KEY)) return;
  const day = loadDay();
  const grades = {};
  for (const word of groups.slice(0, day).flatMap((group) => group.words)) {
    const status = localStorage.getItem(oldStatusKey(word.word));
    if (status === "known") grades[word.id] = "g";
    if (status === "forgot") grades[word.id] = "r";
  }
  if (Object.keys(grades).length) saveGrades(day, grades);
  localStorage.setItem(MIGRATED_KEY, "1");
}

// { [day]: { [wordId]: "g" | "r" } } - every day is graded from scratch.
export function loadGrades() {
  migrateOldStatuses();
  return Object.fromEntries(groups.map((_, index) => [index + 1, readJson(gradesKey(index + 1), {})]));
}
export const saveGrades = (day, grades) => localStorage.setItem(gradesKey(day), JSON.stringify(grades));
export const clearGrades = (day) => localStorage.removeItem(gradesKey(day));

export function loadNotes() {
  const notes = {};
  for (const { word } of groups.flatMap((group) => group.words)) {
    const note = localStorage.getItem(noteKey(word));
    if (note) notes[word] = note;
  }
  return notes;
}
export function saveNote(word, text) {
  if (text) localStorage.setItem(noteKey(word), text);
  else localStorage.removeItem(noteKey(word));
}

export const loadBookmarks = () => readJson(BOOKMARKS_KEY, []);
export const saveBookmarks = (words) => localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(words));

export const loadSolved = () => readJson(SOLVED_KEY, []);
export const saveSolved = (ids) => localStorage.setItem(SOLVED_KEY, JSON.stringify(ids));

export const loadSettings = () => ({ closeOnMove: false, center: true, showPrevious: false, urdu: true, ...readJson(SETTINGS_KEY, {}) });
export const saveSettings = (settings) => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));

// Spelling, typing and writing results, each under its own name.
export const loadSaved = (name, fallback) => readJson(`wordpeak:${name}`, fallback);
export const saveSaved = (name, value) => localStorage.setItem(`wordpeak:${name}`, JSON.stringify(value));
