import { useRef } from "react";
import { Meaning } from "./Definition";
import { Icon } from "./ui";

function Deck({ title, words, grades, onStart, empty }) {
  const graded = words.filter((word) => grades[word.id]).length;
  const done = words.length > 0 && graded === words.length;
  let status = "Not started";
  if (graded) status = `${graded} of ${words.length} graded`;
  if (done) status = "Done for today";
  if (!words.length) status = empty;
  let action = graded ? "Continue" : "Start";
  if (done) action = "Go again";
  return (
    <article className="deck" data-done={done || undefined}>
      <h3>{title}</h3>
      <p>{words.length} {words.length === 1 ? "word" : "words"}</p>
      <p className="deck-status">{status}</p>
      <button type="button" disabled={!words.length} onClick={() => onStart(title, words)} aria-label={`${action} ${title}`}>{action}</button>
    </article>
  );
}

export function Decks({ day, columns, bookmarked, toReview, grades, onStart }) {
  return (
    <div className="decks-view">
      <h2>Day {day}</h2>
      <p>{day === 1 ? "To finish this day, grade every word in Group 1." : `To finish this day, grade every word in Groups 1 to ${day}.`}</p>
      <div className="decks">
        <Deck title="To review" words={toReview} grades={{}} onStart={onStart} empty="Words you mark red land here" />
        <Deck title="Bookmarked" words={bookmarked} grades={grades} onStart={onStart} empty="Press B on a word to save it" />
        {columns.map((column) => <Deck key={column.title} {...column} grades={grades} onStart={onStart} />)}
      </div>
    </div>
  );
}

export function Session({ day, session, word, grade, actions, onFlip, onHint, onExit, forgotten, onRepeat }) {
  const flipButton = useRef(null);
  const total = session.words.length;
  if (!word) {
    return (
      <div className="session session-done">
        <h2>{session.title} finished</h2>
        <p>You knew {total - forgotten.length} of {total}.</p>
        <div className="session-actions">
          {forgotten.length > 0 && <button type="button" className="primary" onClick={() => onRepeat(forgotten)}>Go over the {forgotten.length} you missed</button>}
          <button type="button" className={forgotten.length ? "" : "primary"} onClick={onExit}>Back to decks</button>
        </div>
      </div>
    );
  }
  return (
    <div className="session">
      <div className="session-top">
        <button type="button" onClick={onExit}><Icon name="arrowLeft" size={15} /> Decks</button>
        <span>{session.title}</span>
        <span>{session.at + 1} / {total}</span>
      </div>
      {/* A new key per word moves focus back to the card, so Space flips it instead of repeating the last grade. */}
      <div key={word.id} className="flashcard" data-grade={grade} onClick={onFlip}>
        <strong>{word.word}</strong>
        {(session.flipped || session.hint) && (
          <figure className="picture">
            <span aria-hidden={session.flipped}>{word.picture}</span>
            {session.flipped && <figcaption>{word.line}</figcaption>}
          </figure>
        )}
        <div aria-live="polite">{session.flipped && <Meaning word={word} day={day} />}</div>
        <div className="card-buttons">
          {!session.flipped && !session.hint && (
            // Focus goes to the flip button, so Space still turns the card.
            <button type="button" onClick={(event) => { event.stopPropagation(); flipButton.current.focus(); onHint(); }}>Picture hint <kbd>P</kbd></button>
          )}
          <button type="button" autoFocus ref={flipButton}>{session.flipped ? "Hide" : "Show"} meaning <kbd>Space</kbd></button>
        </div>
      </div>
      <div className="session-actions">
        <button type="button" onClick={actions.previous} disabled={session.at === 0} aria-label="Previous card"><Icon name="arrowLeft" /></button>
        <button type="button" className="grade-forgot" onClick={() => actions.grade("r")}><kbd>R</kbd> I forgot</button>
        <button type="button" className="grade-known" onClick={() => actions.grade("g")}><kbd>G</kbd> I knew</button>
        <button type="button" onClick={actions.next} aria-label="Next card"><Icon name="arrowRight" /></button>
      </div>
    </div>
  );
}
