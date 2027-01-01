import SimilarWords from "./SimilarWords";
import { Dialog, Icon, Urdu } from "./ui";

export function Meaning({ word, day, onPickSimilar }) {
  return (
    <>
      <p className="part-of-speech">{word.partOfSpeech}</p>
      <ul className="meanings">{word.meanings.map((meaning, index) => <li key={meaning}>{meaning} <Urdu>{word.urdu[index]}</Urdu></li>)}</ul>
      {word.example && <p className="example">{word.example}</p>}
      <SimilarWords word={word} day={day} onPick={onPickSimilar} />
      {word.synonyms.length > 0 && (
        <>
          <p className="synonyms-title">Synonyms</p>
          <ul className="synonyms">{word.synonyms.map((synonym) => <li key={synonym}>{synonym}</li>)}</ul>
        </>
      )}
    </>
  );
}

export default function Definition({ word, day, onPickSimilar, grade, note, bookmarked, center, urdu, actions, onClose }) {
  return (
    <Dialog label={`Definition of ${word.word}`} modal={center} className="definition" onClose={onClose}>
      <header>
        <h2>{word.word}</h2>
        <button type="button" className="key-button" onClick={actions.speak} aria-label="Speak"><kbd>S</kbd><Icon name="sound" /></button>
        <button type="button" className="key-button" onClick={actions.bookmark} aria-label="Bookmark" aria-pressed={bookmarked}><kbd>B</kbd><Icon name="bookmark" filled={bookmarked} /></button>
        <button type="button" className="key-button" onClick={actions.urdu} aria-label="Urdu meanings" aria-pressed={urdu}><kbd>U</kbd><span lang="ur">اردو</span></button>
        <button type="button" className="key-button close" onClick={onClose} aria-label="Close definition"><kbd>D</kbd><Icon name="close" /></button>
      </header>
      <div className="definition-actions">
        <button type="button" className="grade-known" aria-pressed={grade === "g"} onClick={() => actions.grade("g")}><kbd>G</kbd> I knew</button>
        <button type="button" className="grade-forgot" aria-pressed={grade === "r"} onClick={() => actions.grade("r")}><kbd>R</kbd> I forgot</button>
        <button type="button" onClick={() => actions.grade(null)} disabled={!grade}><kbd>W</kbd> Reset</button>
        <button type="button" onClick={actions.previous}><Icon name="arrowLeft" size={15} /> Previous</button>
        <button type="button" onClick={actions.next}>Next <Icon name="arrowRight" size={15} /></button>
      </div>
      <div className="definition-text" key={word.id}><Meaning word={word} day={day} onPickSimilar={onPickSimilar} /></div>
      <label className="note">
        <span>Your note <kbd>N</kbd></span>
        <textarea id="note" value={note} onChange={(event) => actions.saveNote(event.target.value)} placeholder="A mnemonic, a sentence, anything that helps it stick" />
      </label>
      <p className="fine-print">Notes are stored only in this browser.</p>
    </Dialog>
  );
}
