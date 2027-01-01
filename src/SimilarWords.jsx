import { Urdu } from "./ui";

// Hues stay between teal and pink so a tag never looks like a green or red grade.
const hue = (number) => 185 + ((number * 53) % 135);

export function SimilarTag({ set }) {
  const names = set.words.map((entry) => entry.word).join(", ");
  return <span className="tag" style={{ "--hue": hue(set.number) }} title={`${set.meaning}: ${names}`}>≈{set.number}</span>;
}

// Words from groups the day has not reached yet are listed, but there is nothing on the mountain to jump to.
export default function SimilarWords({ word, day, onPick }) {
  return word.similar.map((set) => (
    <div key={set.number} className="similar">
      <p><strong>Same meaning</strong> <SimilarTag set={set} /> {set.meaning} <Urdu>{set.urdu}</Urdu></p>
      <ul>
        {set.words.filter((entry) => entry.word !== word.word).map((entry) => {
          const label = <>{entry.word} <small>Group {entry.group}</small></>;
          return (
            <li key={entry.word}>
              {onPick && entry.group <= day ? <button type="button" onClick={() => onPick(entry.word)}>{label}</button> : <span>{label}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  ));
}
