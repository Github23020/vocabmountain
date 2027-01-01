import wordList from "./data/known-words.txt?raw";

// A spelling check that works without internet. It knows about 28,000 words and looks for the closest one.
const OFTEN = new Map(Object.entries({
  alot: "a lot", aswell: "as well", atleast: "at least", eachother: "each other", infact: "in fact", incase: "in case", noone: "no one", thankyou: "thank you",
  teh: "the", thier: "their", wich: "which", becuase: "because", untill: "until", truely: "truly", arguement: "argument", definately: "definitely", beleive: "believe", recieve: "receive", freind: "friend", wierd: "weird", sence: "sense", develope: "develop",
  dont: "don't", doesnt: "doesn't", didnt: "didn't", isnt: "isn't", arent: "aren't", wasnt: "wasn't", werent: "weren't", hasnt: "hasn't", havent: "haven't", hadnt: "hadn't", wouldnt: "wouldn't", couldnt: "couldn't", shouldnt: "shouldn't",
  thats: "that's", whats: "what's", theres: "there's", theyre: "they're", youre: "you're", ive: "I've", im: "I'm",
}));
const BRITISH = "grey cheque cheques programme programmes judgement judgements ageing whilst learnt spelt dreamt burnt towards afterwards sceptic sceptics sceptical scepticism jewellery practise practised practising licence licences defence offence offences pretence pretences storey storeys tyre tyres kerb pyjamas mould plough draught enrol enrolment fulfil fulfilment skilful wilful instalment cosy aluminium aeroplane mum maths";
// British spellings are right too: colour, realise, analyse, centre, travelled, catalogue.
const american = (word) => word
  .replace(/our(?=$|s$|ed$|ing$|er$|ers$|ful$|able$|ite$|ites$|hood$|less$|al$|ally$)/, "or")
  .replace(/is(?=(e|es|ed|er|ers|ing|ation|ations)$)/, "iz")
  .replace(/ys(?=(e|es|ed|ing)$)/, "yz")
  .replace(/tre(?=s?$)/, "ter")
  .replace(/ll(?=(ed|ing|er|ers)$)/, "l")
  .replace(/ogue(?=s?$)/, "og")
  .replace(/oeu/, "eu");

const lettersIn = (word) => [...word].reduce((set, sign) => set | (1 << (sign.charCodeAt(0) & 31)), 0);
function countBits(set) {
  let count = 0;
  for (let rest = set; rest; rest &= rest - 1) count += 1;
  return count;
}

let known = null; // made on first use: word -> { rarity, letters }
function loadWords() {
  known = new Map();
  for (const [rarity, line] of [...wordList.trim().split("\n"), BRITISH].entries()) {
    for (const word of line.trim().split(" ")) if (!known.has(word)) known.set(word, { rarity, letters: lettersIn(word) });
  }
}

function joined(word, end) {
  if (/[^aeiou]y$/.test(word) && end !== "ing") return `${word.slice(0, -1)}i${end === "s" ? "es" : end}`;
  if (end === "s") return word + (/(s|x|z|ch|sh|o)$/.test(word) ? "es" : "s");
  if (!/^(ed|ing|ers?)$/.test(end)) return word + end;
  if (word.endsWith("e")) return word.slice(0, -1) + end;
  const twice = word + word.at(-1) + end;
  return /[^aeiou][aeiou][^aeiouwxy]$/.test(word) && known.has(twice) ? twice : word + end;
}

// True if the word is right; a better spelling if its ending is joined in the wrong way; false if it is not known.
function lookUp(word) {
  if (known.has(word) || known.has(american(word))) return true;
  const stem = word.replace(/'s$|s'$/, "");
  if (stem !== word && (known.has(stem) || known.has(`${stem}s`) || known.has(american(stem)))) return true;
  // A known word with a common ending is most likely right ("blogs"), unless it is joined in the wrong way ("begining", "citys").
  for (const end of ["s", "ed", "ing", "er", "ers", "ly", "ness"]) {
    const rest = word.slice(0, -end.length);
    if (!word.endsWith(end) || rest.length < 4) continue;
    if (known.has(rest)) {
      const proper = joined(rest, end);
      return proper !== word && known.has(proper) ? proper : true;
    }
    if (/^(ed|ing|ers?)$/.test(end) && known.has(`${rest}e`)) return true;
  }
  const rest = word.replace(/^(un|re|non|over|under|out)/, "");
  return rest !== word && rest.length > 3 && known.has(rest);
}

// How many slips turn one word into the other: a letter missing, added or changed, or two letters swapped.
function slipsBetween(a, b, most) {
  let older = [];
  let old = Array.from({ length: b.length + 1 }, (_, at) => at);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(old[j] + 1, row[j - 1] + 1, old[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], older[j - 2] + 1);
    }
    if (Math.min(...row) > most) return most + 1;
    older = old;
    old = row;
  }
  return old[b.length];
}

function closest(word) {
  const most = word.length > 7 ? 2 : 1;
  const letters = lettersIn(word);
  let best;
  let score = Infinity;
  for (const [entry, { rarity, letters: others }] of known) {
    if (entry.length < 3 || Math.abs(entry.length - word.length) > most || countBits(letters ^ others) > most * 2) continue;
    const sameFirst = entry[0] === word[0];
    const sameLast = entry.at(-1) === word.at(-1);
    const slips = slipsBetween(word, entry, most);
    if (slips > most || (slips > 1 && !(sameFirst && sameLast))) continue;
    const value = slips * 20 + (sameFirst ? 0 : 6) + (sameLast ? 0 : 4) + rarity;
    if (value < score) {
      score = value;
      best = entry;
    }
  }
  return best;
}

// Returns [{ wrote, right, text }], where text is the sentence with the word put right.
export function checkSpelling(text) {
  if (!known) loadWords();
  const plain = text.replace(/[‘’]/g, "'");
  const found = new Map();
  for (const match of plain.matchAll(/(?<![\w@./-])[A-Za-z]+(?:'[A-Za-z]+)*(?![\w@/-])/g)) {
    const word = match[0];
    const low = word.toLowerCase();
    if (found.has(low) || /^[A-Z]{2}/.test(word)) continue;
    let right = OFTEN.get(low);
    if (!right) {
      if (word.length < 4) continue;
      const state = lookUp(low);
      if (state === true) continue;
      const before = plain.slice(Math.max(0, match.index - 8), match.index);
      const opens = !before.trim() || /[.!?:\n]["')\]]*\s*["'(]*$/.test(before);
      if (/^[A-Z]/.test(word) && (!opens || word.length < 6)) continue; // most likely a name
      right = state || closest(low);
      if (!right) continue;
    }
    const from = Math.max(...[".", "!", "?", "\n"].map((sign) => plain.lastIndexOf(sign, match.index - 1))) + 1;
    const length = plain.slice(match.index).search(/[.!?\n]/);
    const to = length < 0 ? plain.length : match.index + length + 1;
    found.set(low, { wrote: word, right, text: `${plain.slice(from, match.index)}${right}${plain.slice(match.index + word.length, to)}`.trim() });
  }
  for (const match of plain.matchAll(/\b(could|should|would|must|might) of\b/gi)) found.set(match[0].toLowerCase(), { wrote: match[0], right: `${match[1].toLowerCase()} have` });
  return [...found.values()];
}
