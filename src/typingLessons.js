import levels from "./data/typing.json";
import { spellingLevels } from "./spellingSets";
import { shuffle } from "./words";

export function pick(list, count) {
  const result = [];
  while (result.length < count) result.push(...shuffle(list));
  return result.slice(0, count);
}

export const typingLevels = levels.map((level, index) => ({
  ...level,
  number: index + 1,
  lessons: level.lessons.map((lesson, at) => ({ ...lesson, id: `${index + 1}-${at + 1}`, level: index + 1, speed: level.speed, exact: level.exact })),
}));
export const allLessons = typingLevels.flatMap((level) => level.lessons);

export function lessonText({ text, kind, words, lines, count, keys }) {
  if (text) return text;
  if (kind === "lines") return pick(lines, count).join(" ");
  if (kind === "words") return pick(words.split(" "), 50).join(" ");
  // New keys: "fff jjj fjf jfj fd jk", then words.
  const signs = [...keys];
  const pairs = signs.flatMap((a) => signs.filter((b) => b !== a).map((b) => a + b));
  return [...signs.map((sign) => sign.repeat(3)), ...signs.map((sign, at) => sign + signs[(at + 1) % signs.length] + sign), ...pick(pairs, 6), ...pick(words.split(" "), 30)].join(" ");
}

export function testText(level) {
  const { lessons } = typingLevels[level - 1];
  if (lessons[0].text) return shuffle(lessons).map(({ text }) => text).join(" ");
  return pick(lessons.flatMap(({ words }) => words.split(" ")), 700).join(" ");
}

// keys: { letter: [typed, missed] }
export const weakLetters = (keys) => Object.entries(keys)
  .filter(([, [typed, missed]]) => typed >= 15 && missed / typed > 0.04)
  .sort(([, a], [, b]) => b[1] / b[0] - a[1] / a[0])
  .slice(0, 5)
  .map(([letter]) => letter);
export function weakText(letters) {
  const common = allLessons.filter(({ kind }) => kind === "words").flatMap(({ words }) => words.split(" "));
  const spelling = spellingLevels.flatMap((level) => level.sets.flatMap((set) => set.words.map(({ word }) => word.toLowerCase())));
  return pick([...new Set([...common, ...spelling])].filter((word) => letters.some((letter) => word.includes(letter))), 45).join(" ");
}
export function addKeys(saved, typed) {
  const next = { ...saved };
  for (const [letter, [count, missed]] of Object.entries(typed)) {
    const [oldCount, oldMissed] = next[letter] ?? [0, 0];
    const fade = oldCount > 300 ? 0.5 : 1; // newer typing counts for more
    next[letter] = [Math.round(oldCount * fade) + count, Math.round(oldMissed * fade) + missed];
  }
  return next;
}

// Speed counts five letters or spaces as a word. Only words without mistakes count.
function lettersRight(parts, words) {
  return parts.reduce((sum, got, at) => {
    if (at < parts.length - 1) return sum + (got === words[at] ? got.length + 1 : 0);
    let size = 0;
    while (size < got.length && got[size] === words[at]?.[size]) size += 1;
    return sum + size;
  }, 0);
}
export const speedOf = (parts, words, seconds) => (seconds > 0 ? Math.round((lettersRight(parts, words) * 12) / seconds) : 0);

// Phones add curly quotes and long dashes. Turn them back into what is on a keyboard.
export const plainTyping = (text) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/\s/g, " ").replace(/^ +/, "").replace(/ {2,}/g, " ");

// Scores the newly typed signs. Returns the new counts.
export function scoreSigns({ typed, signs, right, keys }, value, words) {
  if (!value.startsWith(typed)) return { signs, right, keys };
  const counts = { signs, right, keys: { ...keys } };
  let sofar = typed;
  for (const sign of value.slice(typed.length)) {
    const parts = sofar.split(" ");
    const got = parts.at(-1);
    const word = words[parts.length - 1] ?? "";
    const wanted = word[got.length] ?? " ";
    const ok = sign === wanted;
    counts.signs += 1;
    counts.right += ok ? 1 : 0;
    // After a slip the letters no longer line up, so they say nothing about a key.
    if (wanted !== " " && word.startsWith(got)) {
      const letter = wanted.toLowerCase();
      const [count, missed] = counts.keys[letter] ?? [0, 0];
      counts.keys[letter] = [count + 1, missed + (ok ? 0 : 1)];
    }
    sofar += sign;
  }
  return counts;
}

// The keyboard picture: each key with its normal and Shift sign.
export const KEY_ROWS = [
  ["`~", "1!", "2@", "3#", "4$", "5%", "6^", "7&", "8*", "9(", "0)", "-_", "=+"],
  ["qQ", "wW", "eE", "rR", "tT", "yY", "uU", "iI", "oO", "pP", "[{", "]}"],
  ["aA", "sS", "dD", "fF", "gG", "hH", "jJ", "kK", "lL", ";:", "'\""],
  ["zZ", "xX", "cC", "vV", "bB", "nN", "mM", ",<", ".>", "/?"],
];
const FINGERS = ["left little finger", "left ring finger", "left middle finger", "left first finger", "right first finger", "right middle finger", "right ring finger", "right little finger"];
export function fingerOf(row, at) {
  const column = row === 0 ? Math.max(0, at - 1) : at;
  if (column < 5) return Math.min(column, 3);
  return column < 7 ? 4 : Math.min(7, column - 2);
}
const keys = new Map(KEY_ROWS.flatMap((row, index) => row.flatMap((pair, at) => [...pair].map((sign, shift) => [sign, { key: pair[0], finger: fingerOf(index, at), shift: shift === 1 }]))));

// What to press next: { keys: names to light up, sign, how } or { mistake: true }.
export function nextKey(got, word = "") {
  if (got === word) return { keys: [" "], sign: "Space", how: "with a thumb" };
  if (!word.startsWith(got)) return { keys: [], mistake: true };
  const sign = word[got.length];
  const { key, finger, shift } = keys.get(sign);
  return { keys: shift ? [key, finger < 4 ? "right shift" : "left shift"] : [key], sign, how: `${shift ? "Shift and " : ""}${FINGERS[finger]}` };
}
