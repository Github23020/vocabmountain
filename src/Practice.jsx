import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Meaning } from "./Definition";
import GreRound from "./GreRound";
import { greIn, makeGreRound, makeRound, signals, withPartners } from "./quiz";
import { loadSolved, saveSolved } from "./storage";
import { Icon, Select, Urdu } from "./ui";
import { groups } from "./words";

const RANGES = [5, 10, 15, 20, 25, groups.length].map((last) => [last, last === groups.length ? `All ${last} groups` : `Groups 1–${last}`]);
const GRE_KINDS = [
  ["tc", "Text completion", "Fill one, two or three blanks in a short passage."],
  ["se", "Sentence equivalence", "Pick the two words that give a sentence the same meaning."],
  ["signal", "Support or contrast", "Learn the signal words that tell you where a sentence is going."],
];

const PROMPTS = { meaning: "What does it mean?", similar: "Which word means the same?" };

function Question({ mode, question, picked, onPick, onNext, last }) {
  const heading = useRef(null);
  useEffect(() => heading.current.focus(), []);
  const { word, answer, choices } = question;

  const onKeyDown = useEffectEvent((event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.matches?.("select, input")) return;
    const choice = choices[Number(event.key) - 1];
    if (choice && !picked) onPick(choice);
  });
  useEffect(() => {
    const listener = (event) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return (
    <>
      <p className="question-prompt">{PROMPTS[mode]}</p>
      <h2 ref={heading} tabIndex={-1}>{word.word}</h2>
      <ol className="choices">
        {choices.map((choice, index) => {
          const right = picked && choice === answer;
          const wrong = picked && choice === picked && choice !== answer;
          return (
            <li key={choice.id}>
              <button type="button" className="choice" data-result={right ? "right" : wrong ? "wrong" : undefined} disabled={Boolean(picked)} onClick={() => onPick(choice)}>
                <kbd>{index + 1}</kbd>
                <span>{mode === "similar" ? choice.word : choice.meanings[0]}</span>
                {right && <Icon name="check" size={16} />}
                {wrong && <Icon name="close" size={16} />}
              </button>
            </li>
          );
        })}
      </ol>
      <div aria-live="polite">
        {picked && (
          <div className="answer">
            <p><strong>{picked === answer ? "Correct." : "Not quite."}</strong> {mode === "similar" && `${word.word} and ${answer.word} mean the same.`}</p>
            <Meaning word={word} day={0} />
          </div>
        )}
      </div>
      {picked && <div className="session-actions"><button type="button" className="primary" autoFocus onClick={onNext}>{last ? "See the result" : "Next"} <Icon name="arrowRight" size={15} /></button></div>}
    </>
  );
}

function Result({ total, missed, onRetry, onForgot, onExit }) {
  const [moved, setMoved] = useState(false);
  return (
    <div className="session-done">
      <h2>You got {total - missed.length} of {total}</h2>
      {missed.length > 0 && (
        <ul className="missed">
          {missed.map((word) => <li key={word.id}><strong>{word.word}</strong> {word.meanings.join("; ")} <Urdu>{word.urdu.join("؛ ")}</Urdu></li>)}
        </ul>
      )}
      <div className="session-actions">
        {missed.length > 0 && <button type="button" className="primary" onClick={onRetry}>Practice the missed ones</button>}
        {missed.length > 0 && <button type="button" disabled={moved} onClick={() => { onForgot(missed); setMoved(true); }}>{moved ? "Marked red" : "Mark missed words red"}</button>}
        <button type="button" className={missed.length ? "" : "primary"} onClick={onExit}>Back to practice</button>
      </div>
    </div>
  );
}

export default function Practice({ memorized, day, onForgot, onOpenMountain }) {
  const [round, setRound] = useState(null);
  const reach = Math.max(day, ...memorized.map((word) => word.group));
  const paired = withPartners(memorized, reach);
  const [greRound, setGreRound] = useState(null);
  const [solved, setSolved] = useState(loadSolved);
  const [range, setRange] = useState(() => RANGES.find(([last]) => last >= day)[0]);

  const start = (mode, words) => setRound({ mode, questions: makeRound(mode, words, reach), at: 0, picked: null, missed: [] });

  const startGre = (kind, questions = makeGreRound(kind, range, solved)) => setGreRound({ kind, questions, number: (greRound?.number ?? 0) + 1 });
  function addSolved(ids) {
    const next = [...new Set([...solved, ...ids])];
    saveSolved(next);
    setSolved(next);
  }

  if (greRound) {
    return <GreRound key={greRound.number} kind={greRound.kind} questions={greRound.questions} onSolved={addSolved} onRetry={(missed) => startGre(greRound.kind, missed)} onExit={() => setGreRound(null)} />;
  }

  if (round) {
    const question = round.questions[round.at];
    const exit = () => setRound(null);
    return (
      <div className="session practice">
        {question && (
          <div className="session-top">
            <button type="button" onClick={exit}><Icon name="arrowLeft" size={15} /> Practice</button>
            <span>{round.at + 1} / {round.questions.length}</span>
          </div>
        )}
        {question ? (
          <Question
            key={round.at}
            mode={round.mode}
            question={question}
            picked={round.picked}
            last={round.at === round.questions.length - 1}
            onPick={(choice) => setRound({ ...round, picked: choice, missed: choice === question.answer ? round.missed : [...round.missed, question.word] })}
            onNext={() => setRound({ ...round, at: round.at + 1, picked: null })}
          />
        ) : (
          <Result total={round.questions.length} missed={round.missed} onRetry={() => start(round.mode, round.missed)} onForgot={onForgot} onExit={exit} />
        )}
      </div>
    );
  }

  const testLength = Math.min(greIn("tc", range).length, 6) + Math.min(greIn("se", range).length, 6);
  return (
    <div className="decks-view">
      <div className="practice-head">
        <h2>GRE questions</h2>
        <Select label="Words from" value={range} options={RANGES} onChange={(value) => setRange(Number(value))} />
      </div>
      <p>Original questions in the style of the real test. The answers come from the groups you choose.</p>
      <div className="decks practice-modes">
        {GRE_KINDS.map(([kind, title, text]) => {
          const questions = greIn(kind, range);
          const done = questions.filter(({ id }) => solved.includes(id)).length;
          return (
            <article className="deck" key={kind} data-done={done === questions.length || undefined}>
              <h3>{title}</h3>
              <p className="deck-status">{text} <span className="solved">{done} of {questions.length} solved</span></p>
              <button type="button" onClick={() => startGre(kind)}>Start {title.toLowerCase()}</button>
            </article>
          );
        })}
        <article className="deck">
          <h3>Mini test</h3>
          <p className="deck-status">{testLength} mixed questions in {testLength} minutes. You see the answers at the end.</p>
          <button type="button" onClick={() => startGre("test")}>Start mini test</button>
        </article>
      </div>
      <details className="memorized">
        <summary>Show the support and contrast words</summary>
        <div className="signals">
          {["support", "contrast"].map((use) => (
            <section key={use}>
              <h3>{use === "support" ? "Support: same direction" : "Contrast: opposite direction"}</h3>
              <p>{signals.filter((entry) => entry.use === use).map((entry) => entry.signal).join(", ")}</p>
            </section>
          ))}
        </div>
      </details>

      <h2 className="practice-section">{memorized.length} memorized {memorized.length === 1 ? "word" : "words"}</h2>
      {memorized.length === 0 ? (
        <>
          <p>Mark a word green with “I knew this” and it shows up here to practice.</p>
          <button type="button" onClick={onOpenMountain}>Go to the mountain</button>
        </>
      ) : (
        <>
          <p>These are the words you last marked green. Each round asks up to 20 of them.</p>
          <div className="decks practice-modes">
            <article className="deck">
              <h3>Similar words</h3>
              <p className="deck-status">Pick the word that means the same. {paired.length} of your words have a match.</p>
              <button type="button" disabled={!paired.length} onClick={() => start("similar", paired)}>Start similar words</button>
            </article>
            <article className="deck">
              <h3>Meanings</h3>
              <p className="deck-status">Pick the right definition for each word.</p>
              <button type="button" onClick={() => start("meaning", memorized)}>Start meanings</button>
            </article>
          </div>
          <details className="memorized">
            <summary>Show my memorized words</summary>
            <p>{memorized.map((word) => word.word).join(", ")}</p>
          </details>
        </>
      )}
    </div>
  );
}
