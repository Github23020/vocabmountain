import { useState } from "react";
import FastWriting from "./FastWriting";
import Spelling from "./Spelling";
import Typing from "./Typing";

const PARTS = [["spelling", "Spelling", Spelling], ["typing", "Typing speed", Typing], ["writing", "Writing speed", FastWriting]];

// Three ways to get ready for the essay, each from basic to advanced.
export default function Writing() {
  const [part, setPart] = useState("spelling");
  const Part = PARTS.find(([name]) => name === part)[2];
  return (
    <div className="writing">
      <Part menu={(
        <div className="parts">
          {PARTS.map(([name, label]) => <button key={name} type="button" aria-pressed={part === name} onClick={() => setPart(name)}>{label}</button>)}
        </div>
      )} />
    </div>
  );
}
