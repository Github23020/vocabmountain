import { memo, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import ResultHeading from "./ResultHeading";
import { addKeys, allLessons, fingerOf, KEY_ROWS, lessonText, nextKey, plainTyping, scoreSigns, speedOf, testText, typingLevels, weakLetters, weakText } from "./typingLessons";
import { Icon, Select, Toggle } from "./ui";
import { useSaved } from "./useSaved";

const clock = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const clockNow = () => performance.now();
const count = (number, word) => `${number} ${word}${number === 1 ? "" : "s"}`;

// state: "past", "now" or "next". Only the words that change are drawn again.
const Word = memo(function Word({ want, got, state }) {
  const signOf = (sign, index) => {
    if (got[index] === undefined) return state === "past" ? "bad" : state === "now" && index === got.length ? "here" : undefined;
    return got[index] === sign ? "ok" : "bad";
  };
  return (
    <span className={state === "now" && got.length >= want.length ? "w end" : "w"}>
      {[...want].map((sign, index) => <i key={index} className={signOf(sign, index)}>{sign}</i>)}
      {[...got.slice(want.length)].map((sign, index) => <i key={`extra${index}`} className="bad">{sign}</i>)}
    </span>
  );
});

function Keyboard({ lit }) {
  const key = (name, label, more) => <kbd key={name} data-on={lit.includes(name) || undefined} {...more}>{label}</kbd>;
  return (
    <div className="keyboard" aria-hidden="true">
      {KEY_ROWS.map((row, index) => (
        <div key={row[0]} data-row={index}>
          {index === 3 && key("left shift", "Shift", { className: "wide" })}
          {row.map(([sign, shifted], at) => key(sign, /[a-z]/.test(sign) ? shifted : sign, { "data-finger": Math.min(fingerOf(index, at), 7 - fingerOf(index, at)), "data-bump": "fj".includes(sign) || undefined }))}
          {index === 3 && key("right shift", "Shift", { className: "wide" })}
        </div>
      ))}
      <div>{key(" ", "Space", { className: "space" })}</div>
    </div>
  );
}

const FRESH = { typed: "", signs: 0, right: 0, keys: {}, began: 0, now: 0 };

function TypingRun({ run, keyboard, onKeyboard, onDone, onAgain, onExit }) {
  const { title, tip, text, speed: goal, exact, minutes } = run;
  const [state, setState] = useState(FRESH);
  const view = useRef(null);
  const box = useRef(null);
  const words = text.split(" ");
  const parts = state.typed.split(" ");
  const at = Math.min(parts.length, words.length) - 1;
  const time = state.began ? (state.now - state.began) / 1000 : 0;
  const key = nextKey(parts.at(-1), words[parts.length - 1]);

  const finish = ({ typed, signs, right, keys }, seconds) => {
    const got = typed.split(" ").slice(0, words.length);
    onDone({
      speed: speedOf(got, words, seconds),
      right: signs ? Math.floor((right / signs) * 100) : 0,
      seconds,
      keys,
      slips: got.map((word, index) => [word, words[index]]).filter(([word, want], index) => word !== want && !(minutes && index === got.length - 1)),
    });
  };
  function type(event) {
    const typed = plainTyping(event.target.value);
    if (typed === state.typed) return;
    const now = clockNow();
    const next = { ...state, ...scoreSigns(state, typed, words), typed, began: state.began || now, now };
    const got = typed.split(" ");
    if (got.length > words.length || (got.length === words.length && got.at(-1) === words.at(-1))) finish(next, Math.max(0.5, (now - next.began) / 1000));
    else setState(next);
  }

  const tick = useEffectEvent(() => {
    const now = clockNow();
    if (minutes && now - state.began >= minutes * 60000) finish(state, minutes * 60);
    else setState({ ...state, now });
  });
  const running = state.began > 0;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => tick(), 250);
    return () => clearInterval(timer);
  }, [running]);
  useEffect(() => box.current.focus(), []);
  // Keeps the line being typed in view.
  useLayoutEffect(() => {
    const word = view.current.querySelectorAll(".w")[at];
    view.current.scrollTop = Math.max(0, word.offsetTop - word.offsetHeight * 1.6);
  }, [at]);

  const toEnd = ({ target }) => { if (target.selectionStart !== target.value.length) target.setSelectionRange(target.value.length, target.value.length); };
  return (
    <div className="typing">
      <div className="session-top">
        <button type="button" onClick={onExit}><Icon name="arrowLeft" size={15} /> Typing</button>
        <button type="button" onClick={onAgain}>Start again</button>
      </div>
      <h2>{title}</h2>
      {goal && <p>Goal: {goal} words a minute, {exact}% right</p>}
      {tip && <p className="tip">{tip}</p>}
      <p className="type-stats">
        <span><b role="timer">{clock(minutes ? Math.max(0, Math.ceil(minutes * 60 - time)) : time)}</b> {minutes ? "left" : "time"}</span>
        <span><b>{time > 2 ? speedOf(parts, words, time) : "–"}</b> words a minute</span>
        <span><b>{state.signs ? `${Math.floor((state.right / state.signs) * 100)}%` : "–"}</b> right</span>
      </p>
      <div className="type-box">
        <div className="type-text" id="type-text" ref={view}>
          {words.map((want, index) => [index > 0 && " ", <Word key={index} want={want} got={parts[index] ?? ""} state={index < at ? "past" : index === at ? "now" : "next"} />])}
        </div>
        <textarea ref={box} rows={1} value={state.typed} onChange={type} onSelect={toEnd} onPaste={(event) => event.preventDefault()} onDrop={(event) => event.preventDefault()} onKeyDown={(event) => { if (/^(Arrow|Home|End|Page)/.test(event.key)) event.preventDefault(); }} aria-label="Type the text shown" aria-describedby="type-text" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck="false" />
        <p className="type-wake" aria-hidden="true">Click here and start to type</p>
      </div>
      <div className="type-foot">
        <Toggle label="Show the keyboard" checked={keyboard} onChange={(value) => { onKeyboard(value); box.current.focus(); }} />
        <span>{key.mistake ? "Mistake: press Backspace to correct it, or go on." : <>Next: <kbd>{key.sign}</kbd> {key.how}</>}</span>
      </div>
      {keyboard && <Keyboard lit={key.keys} />}
    </div>
  );
}

// Speed in each timed test, oldest to newest. The table under it holds the same numbers.
function SpeedChart({ tests }) {
  const [shown, setShown] = useState(null);
  const list = tests.slice(-30);
  const top = Math.max(20, Math.ceil(Math.max(...list.map(({ speed }) => speed)) / 20) * 20);
  const [width, height, side, high, low] = [680, 210, 34, 16, 28];
  const x = (index) => side + (index / (list.length - 1)) * (width - side * 2);
  const y = (speed) => height - low - (speed / top) * (height - low - high);
  const day = ({ when }) => new Date(when).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const last = list.length - 1;
  function point(event) {
    const { left, width: size } = event.currentTarget.getBoundingClientRect();
    const place = ((event.clientX - left) / size) * width;
    setShown(Math.max(0, Math.min(last, Math.round(((place - side) / (width - side * 2)) * last))));
  }
  return (
    <figure className="speed-chart">
      <figcaption>Words a minute in your timed tests</figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Your speed went from ${list[0].speed} to ${list[last].speed} words a minute over ${list.length} tests.`} onPointerMove={point} onPointerLeave={() => setShown(null)}>
        {[0, top / 2, top].map((value) => <g key={value}><line x1={side} x2={width - side} y1={y(value)} y2={y(value)} /><text x={side - 8} y={y(value) + 4} textAnchor="end">{value}</text></g>)}
        {shown !== null && <line className="cross" x1={x(shown)} x2={x(shown)} y1={high} y2={height - low} />}
        <polyline points={list.map(({ speed }, index) => `${x(index)},${y(speed)}`).join(" ")} />
        {list.map(({ speed, when }, index) => <circle key={when} cx={x(index)} cy={y(speed)} r={shown === index ? 6 : 4} />)}
        <text x={x(last)} y={y(list[last].speed) - 12} textAnchor="middle" className="value">{list[last].speed}</text>
        <text x={side} y={height - 7}>{day(list[0])}</text>
        <text x={width - side} y={height - 7} textAnchor="end">{day(list[last])}</text>
      </svg>
      <p className="fine-print">{shown === null ? "Point at a dot to see the test." : `${day(list[shown])}: ${list[shown].speed} words a minute, ${list[shown].right}% right`}</p>
    </figure>
  );
}

function TypingResult({ run, result, advice, passed, next, onAgain, onNext, onExit }) {
  const { speed, right, seconds, slips } = result;
  // The time may run out in the middle of a word, so ignore the keys for a moment.
  useEffect(() => {
    const hold = (event) => { event.preventDefault(); event.stopPropagation(); };
    const release = () => window.removeEventListener("keydown", hold, true);
    window.addEventListener("keydown", hold, true);
    const timer = setTimeout(release, 900);
    return () => { clearTimeout(timer); release(); };
  }, []);
  return (
    <div className="decks-view writing-result">
      <ResultHeading>{count(speed, "word")} a minute, {right}% right</ResultHeading>
      <p>{run.title}, {clock(seconds)}. {advice}</p>
      {slips.length > 0 && <>
        <h3 className="word-list-title">Words with mistakes</h3>
        <ul className="slips">{slips.slice(0, 16).map(([got, want], index) => <li key={index}><strong>{want}</strong> <small>you typed {got || "nothing"}</small></li>)}</ul>
        {slips.length > 16 && <p>and {slips.length - 16} more</p>}
      </>}
      <div className="row">
        {passed && next && <button type="button" className="primary" onClick={onNext}>Next: {next.title}</button>}
        <button type="button" className={passed && next ? "" : "primary"} onClick={onAgain}>Do it again</button>
        <button type="button" onClick={onExit}>All typing lessons</button>
      </div>
    </div>
  );
}

export default function Typing({ menu }) {
  const [best, setBest] = useSaved("typing", {}); // { lesson: { speed, right, passed } }
  const [tests, setTests] = useSaved("typing-tests", []);
  const [keys, setKeys] = useSaved("typing-keys", {});
  const [startLevel, setStartLevel] = useSaved("typing-start", 1);
  const [testLevel, setTestLevel] = useSaved("typing-test-level", 3);
  const [keyboard, setKeyboard] = useSaved("typing-keyboard", null);
  const [run, setRun] = useState(null); // { kind: "lesson" | "test" | "weak", title, text, number, result }

  const nextLesson = (saved = best, level = startLevel) => allLessons.find((lesson) => lesson.level >= level && !saved[lesson.id]?.passed) ?? allLessons.at(-1);
  const next = nextLesson();
  const letters = weakLetters(keys);
  const number = (run?.number ?? 0) + 1;

  const openLesson = (lesson) => setRun({ ...lesson, kind: "lesson", lesson, text: lessonText(lesson), number });
  const openTest = (minutes) => setRun({ kind: "test", title: `${minutes}-minute test: ${typingLevels[testLevel - 1].name}`, minutes, level: testLevel, text: testText(testLevel), number });
  const openWeak = (list = letters) => setRun({ kind: "weak", title: `My weak letters: ${list.join(", ").toUpperCase()}`, letters: list, text: weakText(list), number });
  const again = () => ({ lesson: () => openLesson(run.lesson), test: () => openTest(run.minutes), weak: () => openWeak(run.letters) })[run.kind]();

  function done(result) {
    const { speed, right } = result;
    setKeys(addKeys(keys, result.keys));
    let advice = "Practice these letters again on another day.";
    let passed = true;
    let after = null;
    if (run.kind === "test") {
      const record = Math.max(0, ...tests.map((test) => test.speed));
      const level = typingLevels.find((entry) => entry.speed > speed) ?? typingLevels.at(-1);
      setTests([...tests, { speed, right, minutes: run.minutes, level: run.level, when: Date.now() }].slice(-200));
      setStartLevel(level.number);
      after = nextLesson(best, level.number);
      advice = `${tests.length && speed > record ? `Your best so far. It was ${record} before. ` : ""}${right < 92 ? "Slow down a little: fewer mistakes will make you faster." : `At this speed, practice Level ${level.number}, ${level.name}.`}`;
    }
    if (run.kind === "lesson") {
      passed = speed >= run.speed && right >= run.exact;
      after = allLessons[allLessons.findIndex((lesson) => lesson.id === run.id) + 1] ?? null;
      const old = best[run.id];
      if (!old || (passed && !old.passed) || (passed === old.passed && speed > old.speed)) setBest({ ...best, [run.id]: { speed, right, passed } });
      if (passed) advice = `You reached the goal of ${run.speed} words a minute with ${run.exact}% right.`;
      else if (right < run.exact) advice = `The goal is ${run.exact}% right. Type more slowly until your fingers are sure; the speed comes back.`;
      else advice = `The goal is ${run.speed} words a minute, so you need ${run.speed - speed} more.`;
    }
    setRun({ ...run, result, advice, passed, next: after });
  }

  if (run?.result) return <TypingResult run={run} result={run.result} advice={run.advice} passed={run.passed} next={run.next} onAgain={again} onNext={() => openLesson(run.next)} onExit={() => setRun(null)} />;
  if (run) return <TypingRun key={run.number} run={run} keyboard={keyboard ?? run.level === 1} onKeyboard={setKeyboard} onDone={done} onAgain={again} onExit={() => setRun(null)} />;

  return (
    <div className="decks-view">
      {menu}
      <p>The GRE essay is typed, in 30 minutes, without a spelling check. The faster your fingers, the more time you have to think.</p>
      <div className="row">
        <button type="button" className="primary" onClick={() => openLesson(next)}>{Object.keys(best).length ? "Continue" : "Start"}: {next.title}</button>
        {letters.length > 0 && <button type="button" onClick={() => openWeak()}>Practice my weak letters: {letters.join(", ").toUpperCase()}</button>}
      </div>
      <section className="timed-test">
        <h3>Timed test</h3>
        <p>Not sure where to start? Take the 1-minute test. It tells you which level fits your speed.</p>
        <div className="row">
          <Select label="Text for the test" value={testLevel} options={typingLevels.slice(1).map((level) => [level.number, level.name])} onChange={(value) => setTestLevel(Number(value))} />
          {[1, 3, 5].map((minutes) => <button key={minutes} type="button" onClick={() => openTest(minutes)}>{count(minutes, "minute")}</button>)}
        </div>
      </section>
      {tests.length > 1 && <SpeedChart tests={tests} />}
      {tests.length > 0 && (
        <details className="memorized">
          <summary>{count(tests.length, "timed test")}, best {Math.max(...tests.map((test) => test.speed))} words a minute</summary>
          <div className="table-box"><table className="results">
            <thead><tr><th>Date</th><th>Words a minute</th><th>Right</th><th>Text</th></tr></thead>
            <tbody>{tests.toReversed().slice(0, 30).map((test) => <tr key={test.when}><td>{new Date(test.when).toLocaleDateString()}</td><td>{test.speed}</td><td>{test.right}%</td><td>{typingLevels[test.level - 1].name}, {test.minutes} min</td></tr>)}</tbody>
          </table></div>
        </details>
      )}
      {typingLevels.map((level) => (
        <section key={level.number} className="level">
          <h2>Level {level.number}, {level.step}: {level.name}</h2>
          <p>{level.about} Goal: {level.speed} words a minute with {level.exact}% right.</p>
          <div className="lessons">
            {level.lessons.map((lesson) => {
              const saved = best[lesson.id];
              return (
                <button key={lesson.id} type="button" className="lesson" data-done={saved?.passed || undefined} onClick={() => openLesson(lesson)}>
                  <strong>{lesson.title}</strong>
                  <small>{saved ? `${saved.passed ? "Done, best" : "Best"} ${saved.speed} a minute, ${saved.right}%` : "Not tried yet"}</small>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
