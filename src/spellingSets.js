import levels from "./data/spelling.json";
import { groups } from "./words";

export const PASS = 9; // right the first time, out of 10
export const GRE_LEVEL = levels.length + 1;

const sets = levels.flatMap((level, index) => level.sets.map(({ title, tip, words }, at) => ({
  id: `${index + 1}-${at + 1}`,
  level: index + 1,
  title,
  tip,
  // "bel[ie]ve": the letters people get wrong are in brackets.
  words: words.map(([marked, text, ...also]) => ({ word: marked.replace(/[[\]]/g, ""), marked, text, also })),
})));

// The last level: the words of the mountain, ten at a time.
const greSets = groups.flatMap((group) => [0, 10, 20].map((from) => ({
  id: `gre-${group.number}-${from}`,
  level: GRE_LEVEL,
  group: group.number,
  range: `${from + 1}–${from + 10}`,
  title: `GRE words: Group ${group.number}, ${from + 1}–${from + 10}`,
  tip: "These words are on your mountain. Read the meaning as you type, so you learn both at once.",
  words: group.words.slice(from, from + 10).map(({ word, definition, urdu }) => ({ word, marked: word, meaning: definition, urdu: urdu.join("؛ "), also: [] })),
})));

export const spellingLevels = levels.map(({ name, step, about }, index) => ({ name, step, about, number: index + 1, sets: sets.filter((set) => set.level === index + 1) }));
export const greGroups = groups.map(({ number }) => ({ number, sets: greSets.filter((set) => set.group === number) }));
export const allSets = [...sets, ...greSets];
export const greWordCount = greSets.reduce((sum, set) => sum + set.words.length, 0);

const named = new Map(allSets.toReversed().flatMap((set) => set.words.map((entry) => [entry.word, entry])));
export const isListed = (word) => named.has(word);
// Tricky words are saved as { word: { left, text } }. Words from someone's own writing bring their own sentence.
export const trickyEntries = (tricky) => Object.entries(tricky).map(([word, { text }]) => named.get(word) ?? { word, marked: word, text, also: [] });
export const addTricky = (tricky, word, text) => ({ ...tricky, [word]: named.has(word) ? { left: 2 } : { left: 2, text } });

// Two words from every level, easy to hard.
export function levelCheck(pick) {
  return Array.from({ length: GRE_LEVEL }, (_, index) => pick(allSets.filter((set) => set.level === index + 1).flatMap((set) => set.words), 2).map((entry) => ({ ...entry, level: index + 1 }))).flat();
}

// "bel[ie]ve" -> [["bel", false], ["ie", true], ["ve", false]]
export const markedParts = (marked) => marked.split(/[[\]]/).map((text, index) => [text, index % 2 === 1]).filter(([text]) => text);

// The text around the word, for showing a gap.
export const aroundWord = (text, word) => text.split(new RegExp(`(?<![\\w-])${word}(?![\\w-])`, "i"));

// Lines up what was typed with the right word. Gives [letter, marked] lists: extra letters typed, and letters that were missing.
export function compareSpelling(typed, word) {
  const a = typed.toLowerCase();
  const b = word.toLowerCase();
  const shared = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) shared[i][j] = a[i] === b[j] ? shared[i + 1][j + 1] + 1 : Math.max(shared[i + 1][j], shared[i][j + 1]);
  }
  const result = { typed: [], right: [] };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      result.typed.push([typed[i], false]);
      result.right.push([word[j], false]);
      i += 1;
      j += 1;
    } else if (j >= b.length || (i < a.length && shared[i + 1][j] >= shared[i][j + 1])) {
      result.typed.push([typed[i], true]);
      i += 1;
    } else {
      result.right.push([word[j], true]);
      j += 1;
    }
  }
  return result;
}
