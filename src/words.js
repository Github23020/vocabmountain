import vocabData from "./data/GregMat_Vocab_3_Updated.json";

const COLUMN_SIZE = 30;

// "1. strict and stern 2. lacking luxury" -> two meanings
const splitMeanings = (text) => text.split(/(?:^|\s)\d+\.\s+/).map((part) => part.trim()).filter(Boolean);

// A word can appear in two groups, so the group number is part of its id.
export const groups = Object.values(vocabData).map((group) => ({
  number: group.Group,
  words: group.words.map((word) => ({
    ...word,
    id: `${group.Group}:${word.word}`,
    meanings: splitMeanings(word.definition),
    // Most synonym lists in the data are only pieces of the definition, and some of those are wrong.
    synonyms: word.synonyms.filter((synonym) => !word.definition.toLowerCase().includes(synonym.toLowerCase())),
  })),
}));

export const cellId = (id) => `word-${id}`;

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

function shuffle(list) {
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
