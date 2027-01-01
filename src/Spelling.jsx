import { Fragment, useEffect, useRef, useState } from "react";
import ResultHeading from "./ResultHeading";
import { hasVoice, speak, stopSpeaking } from "./speech";
import { addTricky, allSets, aroundWord, compareSpelling, GRE_LEVEL, greGroups, greWordCount, levelCheck, markedParts, PASS, spellingLevels, trickyEntries } from "./spellingSets";
import { pick } from "./typingLessons";
import { Icon, Urdu } from "./ui";
import { useSaved } from "./useSaved";
import { shuffle } from "./words";

function Marked({ parts }) {
  return <span className="spelled">{parts.map(([text, hard], index) => (hard ? <b key={index}>{text}</b> : <Fragment key={index}>{text}</Fragment>))}</span>;
}

function WordList({ words }) {
  return (
    <ul className="word-list">
      {words.map((entry) => (
        <li key={entry.word}>
          <button type="button" onClick={() => speak(entry.word)} aria-label={`Hear ${entry.word}`}><Icon name="sound" /></button>
          <div><Marked parts={markedParts(entry.marked)} /><small>{entry.text ?? entry.meaning}</small>{entry.urdu && <Urdu>{entry.urdu}</Urdu>}</div>
        </li>
      ))}
    </ul>
  );
}

function WithGap({ text, word }) {
  return aroundWord(text, word).map((part, index) => <Fragment key={index}>{index > 0 && <span className="gap"><span className="unseen">blank</span></span>}{part}</Fragment>);
}

// Asks each word once. A missed word is copied, then asked again at the end.
function Round({ title, words, check, onAnswer, onDone, onExit }) {
  const [state, setState] = useState(() => ({ queue: check ? words : shuffle(words), first: {}, turn: 0, step: "ask", typed: "", note: null, compare: null }));
  const box = useRef(null);
  const { queue, first, turn, step, typed, note, compare } = state;
  const entry = queue[0];
  const again = Object.hasOwn(first, entry.word) && step === "ask";
  const asked = Object.keys(first).length;

  useEffect(() => {
    box.current.focus();
    speak(entry.word);
    return stopSpeaking;
  }, [turn, entry.word]);

  function advance(nextQueue, nextFirst) {
    if (!nextQueue.length) onDone(nextFirst);
    else setState({ queue: nextQueue, first: nextFirst, turn: turn + 1, step: "ask", typed: "", note: null, compare: null });
  }
  function submit(event) {
    event.preventDefault();
    const answer = typed.trim().replace(/[‘’]/g, "'");
    const right = [entry.word, ...entry.also].some((word) => word.toLowerCase() === answer.toLowerCase());
    if (step === "right") return advance(queue.slice(1), first);
    if (!answer) return setState({ ...state, note: "Type the word first, even if you have to guess." });
    if (step === "fix") {
      if (right) return advance([...queue.slice(1), entry], first);
      return setState({ ...state, note: "Not yet. Copy it letter by letter." });
    }
    const isFirst = !Object.hasOwn(first, entry.word);
    const nextFirst = isFirst ? { ...first, [entry.word]: right } : first;
    if (isFirst) onAnswer(entry, right);
    if (right) {
      const british = answer.toLowerCase() !== entry.word.toLowerCase();
      const other = british ? ` American spelling: ${entry.word}.` : ` British spelling: ${entry.also[0]}.`;
      return setState({ ...state, first: nextFirst, step: "right", note: `Right.${entry.also.length ? other : ""}` });
    }
    if (check) return advance(queue.slice(1), nextFirst);
    return setState({ ...state, first: nextFirst, step: "fix", typed: "", note: "Look at the marked letters, then type the word again.", compare: compareSpelling(answer, entry.word) });
  }
  // The buttons give the cursor back, so typing can go on at once.
  const then = (action) => () => { action(); box.current.focus(); };

  return (
    <div className="session spelling-round">
      <div className="session-top">
        <button type="button" onClick={onExit}><Icon name="arrowLeft" size={15} /> Spelling</button>
        <span>{title}</span>
        <span>{again ? "Once more" : `${step === "ask" ? asked + 1 : asked} / ${words.length}`}</span>
      </div>
      <form className="spell-card" onSubmit={submit} autoComplete="off">
        <div className="card-buttons">
          <button type="button" onClick={then(() => speak(entry.word))}><Icon name="sound" size={16} /> Hear the word</button>
          <button type="button" onClick={then(() => speak(entry.word, 0.45))}>Slowly</button>
          {entry.text && <button type="button" onClick={then(() => speak(entry.text))}>Hear the sentence</button>}
          <button type="button" onClick={then(() => setState({ ...state, note: `It starts with ${entry.word[0]} and has ${entry.word.length} letters.` }))}>Hint</button>
        </div>
        {!hasVoice() && <p className="fine-print">If you hear nothing, use the {entry.text ? "sentence" : "meaning"} and the hint.</p>}
        <p className="passage">{!entry.text && <small>Meaning </small>}<WithGap text={entry.text ?? entry.meaning} word={entry.word} />{entry.urdu && <Urdu>{entry.urdu}</Urdu>}</p>
        <div className="spell-row">
          <input ref={box} type="text" value={typed} readOnly={step === "right"} data-right={step === "right" || undefined} onChange={(event) => setState({ ...state, typed: event.target.value })} aria-label="Type the word" placeholder="Type the word" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck="false" enterKeyHint="go" />
          <button type="submit" className="primary">{step === "right" ? "Next" : "Check"}</button>
        </div>
        <div className="spell-answer" role="status">
          {note && <p data-right={step === "right" || undefined}>{note}</p>}
          {step === "fix" && (
            <dl>
              <div><dt>You typed</dt><dd className="typed-wrong"><Marked parts={compare.typed} /></dd></div>
              <div><dt>Right spelling</dt><dd><Marked parts={compare.right} /></dd></div>
            </dl>
          )}
        </div>
      </form>
    </div>
  );
}

function Look({ set, onStart, onExit }) {
  return (
    <div className="decks-view">
      <div className="session-top"><button type="button" onClick={onExit}><Icon name="arrowLeft" size={15} /> Spelling</button></div>
      <h2>{set.title}</h2>
      <p className="tip">{set.tip}</p>
      <button type="button" className="primary" autoFocus onClick={onStart}>Start: hear and type</button>
      <h3 className="word-list-title">Look at the words first</h3>
      <WordList words={set.words} />
    </div>
  );
}

function Missed({ words }) {
  if (!words.length) return null;
  return (
    <>
      <h3 className="word-list-title">Words you missed</h3>
      <WordList words={words} />
      <p>They are now in your tricky words.</p>
    </>
  );
}

export default function Spelling({ menu }) {
  const [best, setBest] = useSaved("spelling", {});
  const [tricky, setTricky] = useSaved("tricky", {});
  const [startLevel, setStartLevel] = useSaved("spelling-start", 1);
  const [run, setRun] = useState(null); // { kind: "set" | "tricky" | "check", title, words, stage: "look" | "round" | "done", number, first }

  const isDone = (set) => best[set.id] >= PASS;
  const next = allSets.find((set) => set.level >= startLevel && !isDone(set)) ?? allSets[0];
  const trickyWords = trickyEntries(tricky);

  const openSet = (set) => setRun({ kind: "set", ...set, stage: "look", number: 0 });
  const openTricky = () => setRun({ kind: "tricky", title: "My tricky words", words: pick(trickyWords, Math.min(10, trickyWords.length)), stage: "round", number: 0 });
  const openCheck = () => setRun({ kind: "check", title: "Find my level", words: levelCheck(pick), stage: "round", number: 0 });
  const exit = () => setRun(null);

  function answered(entry, right) {
    if (!right) return setTricky(addTricky(tricky, entry.word, entry.text));
    if (!Object.hasOwn(tricky, entry.word)) return undefined;
    const { [entry.word]: saved, ...others } = tricky;
    return setTricky(saved.left > 1 ? { ...others, [entry.word]: { ...saved, left: saved.left - 1 } } : others);
  }
  function finished(first) {
    const right = run.words.filter((entry) => first[entry.word]).length;
    if (run.kind === "set" && !(best[run.id] >= right)) setBest({ ...best, [run.id]: right });
    if (run.kind === "check") setStartLevel(run.words.find((entry) => !first[entry.word])?.level ?? GRE_LEVEL);
    setRun({ ...run, stage: "done", first });
  }

  if (run?.stage === "look") return <Look set={run} onStart={() => setRun({ ...run, stage: "round" })} onExit={exit} />;
  if (run?.stage === "round") return <Round key={run.number} title={run.title} words={run.words} check={run.kind === "check"} onAnswer={answered} onDone={finished} onExit={exit} />;
  if (run) {
    const missed = run.words.filter((entry) => !run.first[entry.word]);
    const right = run.words.length - missed.length;
    const passed = right >= PASS;
    const after = allSets[allSets.findIndex((set) => set.id === run.id) + 1];
    return (
      <div className="decks-view writing-result">
        {run.kind === "check" && <>
          <ResultHeading>Start at Level {startLevel}</ResultHeading>
          <p>{right} of {run.words.length} right. {missed.length ? `The first word you missed was in Level ${startLevel}, so start there.` : "You missed nothing, so go straight to the GRE words."}</p>
        </>}
        {run.kind === "tricky" && <>
          <ResultHeading>{right} of {run.words.length} right the first time</ResultHeading>
          <p>{trickyWords.length ? `${trickyWords.length} left. A word leaves this list after you spell it right two times.` : "No tricky words left."}</p>
        </>}
        {run.kind === "set" && <>
          <ResultHeading>{right} of {run.words.length} right the first time</ResultHeading>
          <p>{passed ? "This set is done." : `Get ${PASS} of 10 right the first time to finish this set.`}</p>
        </>}
        <Missed words={missed} />
        <div className="row">
          {run.kind === "set" && passed && after && <button type="button" className="primary" onClick={() => openSet(after)}>Next: {after.title}</button>}
          {run.kind === "set" && <button type="button" className={passed ? "" : "primary"} onClick={() => setRun({ ...run, stage: "round", number: run.number + 1 })}>Do this set again</button>}
          {run.kind !== "set" && <button type="button" className="primary" onClick={() => openSet(next)}>Next: {next.title}</button>}
          <button type="button" onClick={exit}>All spelling sets</button>
        </div>
      </div>
    );
  }

  return (
    <div className="decks-view">
      {menu}
      <p>Hear a word, type it, and see at once which letters were wrong. Words you miss come back until you know them.</p>
      <div className="row">
        <button type="button" className="primary" onClick={() => openSet(next)}>{Object.keys(best).length ? "Continue" : "Start"}: {next.title}</button>
        <button type="button" onClick={openCheck}>Find my level (12 words)</button>
        {trickyWords.length > 0 && <button type="button" onClick={openTricky}>Practice my {trickyWords.length} tricky {trickyWords.length === 1 ? "word" : "words"}</button>}
      </div>
      {spellingLevels.map((level) => (
        <section key={level.number} className="level">
          <h2>Level {level.number}, {level.step}: {level.name}</h2>
          <p>{level.about}</p>
          <div className="lessons wide">
            {level.sets.map((set) => (
              <button key={set.id} type="button" className="lesson" data-done={isDone(set) || undefined} onClick={() => openSet(set)}>
                <strong>{set.title}</strong>
                <small>{best[set.id] === undefined ? `${set.words.length} words` : `${isDone(set) ? "Done, best" : "Best"} ${best[set.id]} of 10`}</small>
              </button>
            ))}
          </div>
        </section>
      ))}
      <section className="level">
        <h2>Level {GRE_LEVEL}, Expert: GRE words</h2>
        <p>All {greWordCount} words of the mountain, ten at a time. You see the meaning and type the word.</p>
        <div className="lessons">
          {greGroups.map((group) => (
            <div key={group.number} className="lesson">
              <strong>Group {group.number}</strong>
              <span className="ranges">{group.sets.map((set) => <button key={set.id} type="button" data-done={isDone(set) || undefined} aria-label={`${set.title}${isDone(set) ? ", done" : ""}`} onClick={() => openSet(set)}>{set.range}</button>)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
