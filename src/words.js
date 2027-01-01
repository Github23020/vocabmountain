import vocabData from "./data/GregMat_Vocab_3_Updated.json";
import similarWords from "./data/similar-words.json";
import urduMeanings from "./data/urdu-meanings.json";
import pictures from "./data/word-pictures.json";

const COLUMN_SIZE = 30;

// "1. strict and stern 2. lacking luxury" -> two meanings
const splitMeanings = (text) => text.split(/(?:^|\s)\d+\.\s+/).map((part) => part.trim()).filter(Boolean);

const firstGroup = (word) => Object.values(vocabData).find((group) => group.words.some((entry) => entry.word === word)).Group;

// Words that mean the same thing share one numbered tag. The file lists them in the order they meet on the mountain.
export const similarSets = similarWords.map(({ meaning, urdu, words }, index) => ({
  number: index + 1,
  meaning,
  urdu,
  words: words.map((word) => ({ word, group: firstGroup(word) })),
}));

// A word can appear in two groups, so the group number is part of its id.
export const groups = Object.values(vocabData).map((group) => ({
  number: group.Group,
  words: group.words.map((word) => ({
    ...word,
    ...pictures[word.word], // picture: a small emoji scene, line: what it shows
    id: `${group.Group}:${word.word}`,
    group: group.Group,
    meanings: splitMeanings(word.definition),
    urdu: urduMeanings[word.word], // one for each of the meanings
    similar: similarSets.filter((set) => set.words.some((entry) => entry.word === word.word)),
    // Most synonym lists in the data are only pieces of the definition, and some of those are wrong.
    synonyms: word.synonyms.filter((synonym) => !word.definition.toLowerCase().includes(synonym.toLowerCase())),
  })),
}));

export const allWords = groups.flatMap((group) => group.words);
export const wordNamed = new Map(allWords.map((word) => [word.word, word]));

// Every day is graded from scratch, so what someone knows now is each word's grade on the last day it has one.
export function latestGrades(allGrades) {
  const latest = {};
  for (const [day, grades] of Object.entries(allGrades)) {
    for (const [id, value] of Object.entries(grades)) latest[id] = { day: Number(day), value };
  }
  return latest;
}

// A tag only helps once a second word from its set is on the mountain. Set words are in group order.
export const tagsOn = (word, day) => word.similar.filter((set) => set.words[1].group <= day);

export const cellId = (id) => `word-${id}`;
export const entryId = ({ set, word }) => `set-${set}-${word}`; // a word in the similar words table

export const ORDERS = {
  default: "Default order",
  shuffleAll: "Shuffle everything",
  shuffleGroups: "Shuffle within groups",
  color: "Sort groups by color",
  alphabetical: "Sort everything A–Z",
};

export const FILTERS = {
  all: "Show all",
  red: "Show red only",
  green: "Show green only",
  notes: "Show words with notes",
  bookmarks: "Show bookmarked only",
};

export function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function chunk(words) {
  const columns = [];
  for (let start = 0; start < words.length; start += COLUMN_SIZE) {
    const part = words.slice(start, start + COLUMN_SIZE);
    columns.push({ title: `Words ${start + 1}–${start + part.length}`, words: part });
  }
  return columns;
}

// Day N of the mountain is groups 1 to N. Returns the columns to show, in the chosen order.
export function buildColumns(day, order, grades) {
  const climbed = groups.slice(0, day);
  const everything = climbed.flatMap((group) => group.words);
  if (order === "shuffleAll") return chunk(shuffle(everything));
  if (order === "alphabetical") return chunk([...everything].sort((a, b) => a.word.localeCompare(b.word)));

  const rank = (word) => ({ r: 0, g: 2 })[grades[word.id]] ?? 1;
  return climbed.map((group) => {
    let words = group.words;
    if (order === "shuffleGroups") words = shuffle(words);
    if (order === "color") words = [...words].sort((a, b) => rank(a) - rank(b));
    return { title: `Group ${group.number}`, words };
  });
}
