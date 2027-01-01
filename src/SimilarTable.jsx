import { SimilarTag } from "./SimilarWords";
import { Icon, Urdu } from "./ui";
import { entryId, wordNamed } from "./words";

const GRADE = { g: ["check", "known"], r: ["close", "to review"] };

export default function SimilarTable({ sets, latest, picked, onPick }) {
  const gradeOf = (name) => latest[wordNamed.get(name).id]?.value;
  return (
    <table className="similar-table">
      <thead>
        <tr><th scope="col">Tag</th><th scope="col">Meaning</th><th scope="col">Words</th><th scope="col">Memorized</th></tr>
      </thead>
      <tbody>
        {sets.map((set) => {
          const known = set.words.filter((entry) => gradeOf(entry.word) === "g").length;
          return (
            <tr key={set.number}>
              <td><SimilarTag set={set} /></td>
              <th scope="row">{set.meaning} <Urdu>{set.urdu}</Urdu></th>
              <td>
                <div className="chips">
                  {set.words.map(({ word, group }) => {
                    const [icon, text] = GRADE[gradeOf(word)] ?? [];
                    return (
                      <button
                        key={word}
                        type="button"
                        id={entryId({ set: set.number, word })}
                        data-grade={gradeOf(word)}
                        data-focused={(picked?.set === set.number && picked.word === word) || undefined}
                        aria-label={[word, `Group ${group}`, text].filter(Boolean).join(", ")}
                        onClick={() => onPick({ set: set.number, word })}
                      >
                        {word} <small>Group {group}</small> {icon && <Icon name={icon} size={13} />}
                      </button>
                    );
                  })}
                </div>
              </td>
              <td className="set-known">{known} of {set.words.length}{known === set.words.length && <Icon name="check" size={14} />}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
