import { Fragment, useEffect, useEffectEvent, useRef, useState } from "react";
import { answersIn, isComplete, isRight } from "./quiz";
import { Icon, Urdu } from "./ui";
import { wordNamed } from "./words";

const ROMAN = ["i", "ii", "iii"];
const SIGNAL_LABELS = { support: "Support: it continues the idea", contrast: "Contrast: it turns the idea around" };
const PROMPTS = {
  se: "Pick the two words that fit the blank and give the sentence the same meaning.",
  tc: "Pick the word that fits the blank.",
  signal: "What does this signal do in the sentence?",
};
const promptFor = ({ kind, choices }) => (choices.length > 1 ? "Pick one word for each blank." : PROMPTS[kind]);

function Passage({ question, filled }) {
  const parts = question.text.split("___");
  return parts.map((part, index) => (
    <Fragment key={index}>
      {part}
      {index < parts.length - 1 && (
        <span className="blank">
          {parts.length > 2 && <small>({ROMAN[index]})</small>} {filled[index].join(" / ") || <span aria-label="blank">______</span>}
        </span>
      )}
    </Fragment>
  ));
}

const WordMeanings = ({ words }) => (
  <ul className="word-meanings">{words.map((word) => <li key={word}><strong>{word}</strong> {wordNamed.get(word).meanings.join("; ")} <Urdu>{wordNamed.get(word).urdu.join("؛ ")}</Urdu></li>)}</ul>
);

function Question({ question, picks, checked, onPick }) {
  const passage = useRef(null);
  useEffect(() => passage.current.focus(), []);
  const { kind, choices } = question;
  const answers = choices.map((_, list) => answersIn(question, list));
  const others = choices.flat().filter((word) => !question.answers.includes(word));

  return (
    <>
      <p className="question-prompt">{promptFor(question)}</p>
      {kind === "signal" && <h2>{question.signal}</h2>}
      <p className="passage" ref={passage} tabIndex={-1}><Passage question={question} filled={checked ? answers : picks} /></p>
      <div className="blanks" data-count={choices.length}>
        {choices.map((words, list) => (
          <div key={list} role="group" aria-label={choices.length > 1 ? `Blank ${list + 1}` : "Choices"}>
            {choices.length > 1 && <p className="blank-title">Blank ({ROMAN[list]})</p>}
            {words.map((word, index) => {
              const chosen = picks[list].includes(word);
              const right = checked && answers[list].includes(word);
              const wrong = checked && chosen && !right;
              return (
                <button key={word} type="button" className="choice" aria-pressed={chosen} data-result={right ? "right" : wrong ? "wrong" : undefined} disabled={checked} onClick={() => onPick(list, word)}>
                  <kbd>{list * words.length + index + 1}</kbd>
                  <span>{SIGNAL_LABELS[word] ?? word}</span>
                  {right && <Icon name="check" size={16} />}
                  {wrong && <Icon name="close" size={16} />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div aria-live="polite">
        {checked && (
          <div className="answer">
            <p><strong>{isRight(question, picks) ? "Correct." : "Not quite."}</strong> {question.why}</p>
            {kind !== "signal" && (
              <>
                <WordMeanings words={question.answers} />
                <details>
                  <summary>What the other choices mean</summary>
                  <WordMeanings words={others} />
                </details>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function Timer({ minutes, onEnd }) {
  const [left, setLeft] = useState(minutes * 60);
  const onTick = useEffectEvent((seconds) => {
    setLeft(seconds);
    if (!seconds) onEnd();
  });
  useEffect(() => {
    const endsAt = Date.now() + minutes * 60_000;
    const timer = setInterval(() => onTick(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))), 500);
    return () => clearInterval(timer);
  }, [minutes]);
  return <span role="timer" data-low={left <= 60 || undefined}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>;
}

function Result({ questions, picks, onRetry, onExit }) {
  const missed = questions.map((question, index) => ({ question, picks: picks[index] })).filter((entry) => !isRight(entry.question, entry.picks));
  return (
    <div className="session-done gre-done">
      <h2>You got {questions.length - missed.length} of {questions.length}</h2>
      {missed.length > 0 && (
        <ol className="review">
          {missed.map(({ question, picks: chosen }) => (
            <li key={question.id}>
              <p>{question.kind === "signal" && <strong>{question.signal}: </strong>}<Passage question={question} filled={question.choices.map((_, list) => answersIn(question, list))} /></p>
              <p className="review-pick">{chosen.flat().length ? `You picked: ${chosen.flat().join(", ")}` : "You left it blank."}</p>
              <p>{question.why}</p>
            </li>
          ))}
        </ol>
      )}
      <div className="session-actions">
        {missed.length > 0 && <button type="button" className="primary" onClick={() => onRetry(missed.map((entry) => entry.question))}>Try the missed ones again</button>}
        <button type="button" className={missed.length ? "" : "primary"} onClick={onExit}>Back to practice</button>
      </div>
    </div>
  );
}

// A practice round shows each answer right away. A mini test is timed and shows them all at the end.
export default function GreRound({ kind, questions, onSolved, onRetry, onExit }) {
  const isTest = kind === "test";
  const [at, setAt] = useState(0);
  const [picks, setPicks] = useState(() => questions.map((question) => question.choices.map(() => [])));
  const [checked, setChecked] = useState(false);
  const [done, setDone] = useState(false);
  const question = questions[at];
  const complete = isComplete(question, picks[at]);
  const last = at === questions.length - 1;

  function check(chosen = picks[at]) {
    setChecked(true);
    if (isRight(question, chosen)) onSolved([question.id]);
  }
  function finish() {
    setDone(true);
    if (isTest) onSolved(questions.filter((entry, index) => isRight(entry, picks[index])).map((entry) => entry.id));
  }
  function next() {
    if (last) return finish();
    setAt(at + 1);
    setChecked(false);
  }
  function pick(list, word) {
    if (checked) return;
    const chosen = picks[at][list];
    const limit = answersIn(question, list).length;
    const nextPicks = picks[at].with(list, chosen.includes(word) ? chosen.filter((entry) => entry !== word) : [...chosen, word].slice(-limit));
    setPicks(picks.with(at, nextPicks));
    if (question.kind === "signal") check(nextPicks);
  }

  const onKeyDown = useEffectEvent((event) => {
    if (done || checked || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const button = event.target.closest?.("button, summary, select, input");
    if (event.key === "Enter" && complete && (!button || button.matches(".choice"))) {
      event.preventDefault();
      if (isTest) next();
      else check();
      return;
    }
    const size = question.choices[0].length;
    const index = Number(event.key) - 1;
    const word = question.choices[Math.floor(index / size)]?.[index % size];
    if (word) pick(Math.floor(index / size), word);
  });
  useEffect(() => {
    const listener = (event) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  if (done) return <div className="session practice"><Result questions={questions} picks={picks} onRetry={onRetry} onExit={onExit} /></div>;
  return (
    <div className="session practice">
      <div className="session-top">
        <button type="button" onClick={onExit}><Icon name="arrowLeft" size={15} /> Practice</button>
        {isTest && <Timer minutes={questions.length} onEnd={finish} />}
        <span>{at + 1} / {questions.length}</span>
      </div>
      <Question key={at} question={question} picks={picks[at]} checked={checked} onPick={pick} />
      <div className="session-actions">
        {isTest && <button type="button" disabled={!at} onClick={() => setAt(at - 1)}><Icon name="arrowLeft" size={15} /> Back</button>}
        {isTest && <button type="button" className="primary" onClick={next}>{last ? "Finish the test" : complete ? "Next" : "Skip for now"} <Icon name="arrowRight" size={15} /></button>}
        {!isTest && !checked && question.kind !== "signal" && <button type="button" className="primary" disabled={!complete} onClick={() => check()}>Check answer</button>}
        {!isTest && checked && <button type="button" className="primary" autoFocus onClick={next}>{last ? "See the result" : "Next"} <Icon name="arrowRight" size={15} /></button>}
      </div>
    </div>
  );
}
