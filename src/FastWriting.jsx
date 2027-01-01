import { useEffect, useEffectEvent, useRef, useState } from "react";
import data from "./data/fast-writing.json";
import ResultHeading from "./ResultHeading";
import { checkSpelling } from "./spellcheck";
import { addTricky } from "./spellingSets";
import { pick } from "./typingLessons";
import { Icon } from "./ui";
import { useSaved } from "./useSaved";

const { levels, essays, tasks } = data;
const KEEP = 60; // texts kept in the browser

const clock = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const wordsIn = (text) => text.trim().split(/\s+/).filter(Boolean).length;
const speedOf = ({ words, seconds }) => (seconds < 10 ? null : Math.round((words * 60) / seconds));
// Levels without their own topics use the essay topics.
const newTopic = (level) => {
  const prompts = levels[level].prompts?.map((text) => ({ text }));
  const [topic] = pick(prompts ?? essays, 1);
  return { level, prompt: topic.text, task: levels[level].minutes >= 30 ? tasks[topic.task] : null };
};

function Sprint({ topic, onDone, onKeep, onOther, onExit }) {
  const level = levels[topic.level];
  const [text, setText] = useState("");
  const [times, setTimes] = useState({ began: 0, last: 0, now: 0, when: 0 });
  const [note, setNote] = useState(null);
  const box = useRef(null);
  const words = wordsIn(text);
  const spent = Math.min(level.minutes * 60, times.began ? (times.now - times.began) / 1000 : 0);
  const left = level.minutes * 60 - spent;
  const idle = times.began && times.now - times.last > Math.max(6, level.minutes * 2) * 1000;

  const made = () => ({ level: topic.level, prompt: topic.prompt, text, words, seconds: Math.max(1, Math.round(spent)), when: times.when });
  function write(event) {
    const now = performance.now();
    setText(event.target.value);
    setTimes({ began: times.began || now, last: now, now, when: times.when || Date.now() });
    setNote(null);
  }
  function finish() {
    if (words) onDone(made());
    else setNote("Write something first.");
  }
  const tick = useEffectEvent(() => {
    const now = performance.now();
    if (now - times.began >= level.minutes * 60000 && words) onDone({ ...made(), seconds: level.minutes * 60 });
    else setTimes({ ...times, now });
  });
  // Phones may close a page without a word once it is out of sight, so what was written is kept at that moment.
  const keep = useEffectEvent(() => { if (words) onKeep(made()); });
  const running = times.began > 0;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => tick(), 250);
    const leave = () => { if (document.visibilityState === "hidden") keep(); };
    document.addEventListener("visibilitychange", leave);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", leave); };
  }, [running]);
  useEffect(() => box.current.focus(), []);

  return (
    <div className="sprint">
      <div className="session-top">
        <button type="button" onClick={() => onExit(words ? made() : null)}><Icon name="arrowLeft" size={15} /> Writing speed</button>
        {!running && <button type="button" onClick={onOther}>Another topic</button>}
      </div>
      <h2 className="prompt">{topic.prompt}</h2>
      {topic.task && <p>{topic.task}</p>}
      <p className="tip">{level.tip}</p>
      <div className="sprint-bar">
        <b role="timer" data-low={left < 20 || undefined}>{clock(Math.ceil(left))}</b>
        <span>{running ? `${words} of ${level.words} words` : `Goal: ${level.words} words`}</span>
        <button type="button" className="primary" onClick={finish}>Finish</button>
      </div>
      <textarea ref={box} rows={level.minutes > 5 ? 18 : 11} value={text} onChange={write} aria-label="Your text" placeholder="The clock starts when you start to type." autoComplete="off" autoCorrect="off" spellCheck="false" />
      <p role="status">{note ?? (idle ? "Keep going. If you are stuck, write “What I mean is…” and carry on." : "")}</p>
    </div>
  );
}

function CheckedText({ text, wrong }) {
  return text.split(/([A-Za-z]+(?:['’][A-Za-z]+)*(?: of\b)?)/).map((part, index) => {
    const low = part.replace("’", "'").toLowerCase();
    if (wrong.has(low)) return <mark key={index}>{part}</mark>;
    if (low.endsWith(" of") && wrong.has(low.slice(0, -3))) return <span key={index}><mark>{part.slice(0, -3)}</mark>{part.slice(-3)}</span>;
    return part;
  });
}

function Written({ entry, onLevel, onExit }) {
  const [tricky, setTricky] = useSaved("tricky", {});
  const [found] = useState(() => checkSpelling(entry.text));
  const level = levels[entry.level];
  const speed = speedOf(entry);
  const passed = entry.words >= level.words;
  return (
    <div className="decks-view writing-result">
      <ResultHeading>{speed === null ? level.name : `${speed} ${speed === 1 ? "word" : "words"} a minute`}</ResultHeading>
      <p>{entry.words} {entry.words === 1 ? "word" : "words"} in {clock(entry.seconds)}. {passed ? `You reached the goal of ${level.words} words.` : `The goal is ${level.words} words in ${level.minutes} minutes.`}</p>
      <div className="row">
        {passed && levels[entry.level + 1] && <button type="button" className="primary" onClick={() => onLevel(entry.level + 1)}>Next level</button>}
        <button type="button" className={passed && levels[entry.level + 1] ? "" : "primary"} onClick={() => onLevel(entry.level)}>Same level, new topic</button>
        <button type="button" onClick={onExit}>All levels</button>
      </div>
      <h3 className="word-list-title">Spelling to check</h3>
      {found.length > 0 ? (
        <div className="table-box"><table className="results">
          <thead><tr><th>You wrote</th><th>Did you mean</th><th><span className="unseen">Practice</span></th></tr></thead>
          <tbody>
            {found.map(({ wrote, right, text }) => {
              const listed = Object.hasOwn(tricky, right);
              return (
                <tr key={wrote}>
                  <td>{wrote}</td>
                  <td>{right}</td>
                  <td>{text && !right.includes(" ") && <button type="button" disabled={listed} onClick={() => setTricky(addTricky(tricky, right, text))}>{listed ? "In your tricky words" : "Add to my tricky words"}</button>}</td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      ) : <p>No misspelled words found.</p>}
      <p className="fine-print">This checks spelling only. It can miss a wrong word that is a real word, such as “there” for “their”, and it can question a rare word that is right.</p>
      <h3 className="word-list-title">What you wrote</h3>
      <p className="prompt">{entry.prompt}</p>
      <div className="written"><CheckedText text={entry.text} wrong={new Set(found.map(({ wrote }) => wrote.toLowerCase()))} /></div>
    </div>
  );
}

export default function FastWriting({ menu }) {
  const [texts, setTexts] = useSaved("writing", []);
  const [topic, setTopic] = useState(null);
  const [shown, setShown] = useState(null);

  // The same text can come in twice: once when the page was hidden and again when it is finished.
  const keep = (entry) => setTexts([...texts.filter(({ when }) => when !== entry.when), entry].slice(-KEEP));
  function start(level) {
    setShown(null);
    setTopic({ ...newTopic(level), number: (topic?.number ?? 0) + 1 });
  }
  function done(entry) {
    keep(entry);
    setTopic(null);
    setShown(entry);
  }

  if (shown) return <Written key={shown.when} entry={shown} onLevel={start} onExit={() => setShown(null)} />;
  if (topic) return <Sprint key={topic.number} topic={topic} onDone={done} onKeep={keep} onOther={() => start(topic.level)} onExit={(entry) => { if (entry) keep(entry); setTopic(null); }} />;

  return (
    <div className="decks-view">
      {menu}
      <p>Typing is only half of it. Here you write your own sentences against the clock, a little longer at each level, until a full 30-minute essay feels normal.</p>
      <div className="sprints">
        {levels.map((level, index) => {
          const best = Math.max(0, ...texts.filter((entry) => entry.level === index).map((entry) => entry.words));
          return (
            <article key={level.name} className="deck" data-done={best >= level.words || undefined}>
              <h3>Level {index + 1}, {level.step}: {level.name}</h3>
              <p className="deck-status">{level.tip}<span className="solved">Goal: {level.words} words{best > 0 && ` · ${best >= level.words ? "Done, best" : "Best"} ${best}`}</span></p>
              <button type="button" onClick={() => start(index)}>Write for {level.minutes} minutes</button>
            </article>
          );
        })}
      </div>
      {texts.length > 0 && <>
        <h2 className="practice-section">What you wrote</h2>
        <p>Your texts stay in this browser. Nobody else can see them.</p>
        <div className="table-box"><table className="results">
          <thead><tr><th>Topic</th><th>Words</th><th>Words a minute</th><th>Date</th></tr></thead>
          <tbody>{texts.toReversed().map((entry) => <tr key={entry.when}><td><button type="button" className="link" onClick={() => setShown(entry)}>{entry.prompt}</button></td><td>{entry.words}</td><td>{speedOf(entry) ?? "–"}</td><td>{new Date(entry.when).toLocaleDateString()}</td></tr>)}</tbody>
        </table></div>
      </>}
    </div>
  );
}
