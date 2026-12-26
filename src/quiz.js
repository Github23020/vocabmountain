import practice from "./data/gre-practice.json";
import { groups, shuffle, wordNamed } from "./words";

const ROUND_LENGTH = 20;
const GRE_ROUND_LENGTH = 10;
const TEST_PER_KIND = 6;

const uses = (word) => word.partOfSpeech.split(", ");
const sameUse = (a, b) => uses(a).some((use) => uses(b).includes(use));

// A wrong choice must be clearly wrong, so near-synonyms are never offered against each other.
const tooClose = (a, b) => a.word === b.word
  || a.similar.some((set) => b.similar.includes(set))
  || a.synonyms.includes(b.word)
  || b.synonyms.includes(a.word)
  || a.synonyms.some((synonym) => b.synonyms.includes(synonym));

const partners = (word, reach) => word.similar
  .flatMap((set) => set.words)
  .filter((entry) => entry.word !== word.word && entry.group <= reach)
  .map((entry) => wordNamed.get(entry.word));

export const withPartners = (words, reach) => words.filter((word) => partners(word, reach).length);

// mode "meaning": pick the word's definition. mode "similar": pick the word that means the same.
export function makeRound(mode, words, reach) {
  const pool = shuffle(groups.slice(0, reach).flatMap((group) => group.words));
  return shuffle(words).slice(0, ROUND_LENGTH).map((word) => {
    const answer = mode === "similar" ? shuffle(partners(word, reach))[0] : word;
    const wrong = shuffle(pool).filter((other) => !tooClose(other, word) && !tooClose(other, answer));
    const best = [...wrong.filter((other) => sameUse(other, answer)), ...wrong.filter((other) => !sameUse(other, answer))];
    return { word, answer, choices: shuffle([answer, ...best.slice(0, 3)]) };
  });
}

export const signals = practice.signals;

// GRE-style questions. Each belongs to the group of its latest answer, so a range never asks for a word beyond it.
// kind "tc": one answer per blank. kind "se": two answers for one blank. kind "signal": support or contrast.
const greQuestions = [
  ...practice.questions.map((question) => ({
    ...question,
    id: question.text,
    group: Math.max(...question.answers.map((word) => wordNamed.get(word).group)),
  })),
  ...signals.map(({ signal, use, example }) => ({
    kind: "signal",
    id: signal,
    group: 1,
    signal,
    text: example,
    choices: [["support", "contrast"]],
    answers: [use],
    why: use === "support" ? "It carries the idea on in the same direction." : "It turns the idea in the opposite direction.",
  })),
];

export const greIn = (kind, reach) => greQuestions.filter((question) => question.kind === kind && question.group <= reach);

// Questions not solved yet come first.
function pickGre(kind, reach, solved, count) {
  const pool = shuffle(greIn(kind, reach));
  return [...pool.filter(({ id }) => !solved.includes(id)), ...pool.filter(({ id }) => solved.includes(id))]
    .slice(0, count)
    .map((question) => (kind === "signal" ? question : { ...question, choices: question.choices.map(shuffle) }));
}

export const makeGreRound = (kind, reach, solved) => (kind === "test"
  ? [...pickGre("tc", reach, solved, TEST_PER_KIND), ...pickGre("se", reach, solved, TEST_PER_KIND)]
  : pickGre(kind, reach, solved, GRE_ROUND_LENGTH));

// The words that belong in one list of choices.
export const answersIn = ({ kind, answers }, list) => (kind === "se" ? answers : [answers[list]]);
export const isComplete = (question, picks) => question.choices.every((_, list) => picks[list].length === answersIn(question, list).length);
// As on the real test, there is no credit for getting only part of a question.
export const isRight = (question, picks) => question.choices.every((_, list) => answersIn(question, list).every((word) => picks[list].includes(word)));
