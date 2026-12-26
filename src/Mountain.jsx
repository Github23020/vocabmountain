import { memo } from "react";
import { Icon } from "./ui";
import { cellId } from "./words";

const GRADE_TEXT = { g: "known", r: "to review" };

const Cell = memo(function Cell({ word, grade, previous, focused, bookmarked, noted, onPick }) {
  const label = [
    word.word,
    GRADE_TEXT[grade] ?? "not graded",
    previous && `yesterday ${GRADE_TEXT[previous]}`,
    bookmarked && "bookmarked",
    noted && "has a note",
  ].filter(Boolean).join(", ");
  return (
    <button
      type="button"
      id={cellId(word.id)}
      className="cell"
      data-grade={grade}
      data-previous={previous}
      data-focused={focused || undefined}
      tabIndex={focused ? 0 : -1}
      aria-label={label}
      title={focused ? "Click again for the definition" : undefined}
      onClick={() => onPick(word.id, focused)}
    >
      <span>{word.word}{word.meanings.length > 1 && <small> ({word.meanings.length})</small>}</span>
      <span className="cell-marks">
        {noted && <Icon name="note" size={13} />}
        {bookmarked && <Icon name="bookmark" size={13} filled />}
        {focused && <Icon name="book" size={14} />}
        {grade && <Icon name={grade === "g" ? "check" : "close"} size={13} />}
      </span>
    </button>
  );
});

export default function Mountain({ columns, grades, previousGrades, focusedId, bookmarks, notes, onPick }) {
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
              grade={grades[word.id]}
              previous={previousGrades?.[word.id]}
              focused={word.id === focusedId}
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
