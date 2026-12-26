import { memo } from "react";
import { Icon } from "./ui";
import { SimilarTag } from "./SimilarWords";
import { cellId, tagsOn } from "./words";

const GRADE_TEXT = { g: "known", r: "to review" };

const Cell = memo(function Cell({ word, day, grade, previous, focused, matches, bookmarked, noted, onPick }) {
  const tags = tagsOn(word, day);
  const label = [
    word.word,
    GRADE_TEXT[grade] ?? "not graded",
    previous && `yesterday ${GRADE_TEXT[previous]}`,
    bookmarked && "bookmarked",
    noted && "has a note",
    ...tags.map((set) => `same-meaning tag ${set.number}`),
  ].filter(Boolean).join(", ");
  return (
    <button
      type="button"
      id={cellId(word.id)}
      className="cell"
      data-grade={grade}
      data-previous={previous}
      data-focused={focused || undefined}
      data-matches={matches || undefined}
      tabIndex={focused ? 0 : -1}
      aria-label={label}
      title={focused ? "Click again for the definition" : undefined}
      onClick={() => onPick(word.id, focused)}
    >
      <span>{word.word}{word.meanings.length > 1 && <small> ({word.meanings.length})</small>}</span>
      <span className="cell-marks">
        {tags.map((set) => <SimilarTag key={set.number} set={set} />)}
        {noted && <Icon name="note" size={13} />}
        {bookmarked && <Icon name="bookmark" size={13} filled />}
        {focused && <Icon name="book" size={14} />}
        {grade && <Icon name={grade === "g" ? "check" : "close"} size={13} />}
      </span>
    </button>
  );
});

export default function Mountain({ day, columns, grades, previousGrades, focusedId, bookmarks, notes, onPick }) {
  const focusedWord = columns.flatMap((column) => column.words).find((word) => word.id === focusedId);
  const matching = new Set(focusedWord.similar.flatMap((set) => set.words.map((entry) => entry.word)));
  return (
    <div className="mountain">
      {columns.map((column) => (
        <section key={column.title} className="column" aria-label={column.title}>
          <h2>{column.title}</h2>
          <p>{column.words.filter((word) => grades[word.id]).length} of {column.words.length} graded</p>
          {column.words.map((word) => (
            <Cell
              key={word.id}
              word={word}
              day={day}
              grade={grades[word.id]}
              previous={previousGrades?.[word.id]}
              focused={word.id === focusedId}
              matches={word.id !== focusedId && matching.has(word.word)}
              bookmarked={bookmarks.includes(word.word)}
              noted={Boolean(notes[word.word])}
              onPick={onPick}
            />
          ))}
        </section>
      ))}
    </div>
  );
}
