import { useState } from "react";
import { loadSaved, saveSaved } from "./storage";

// State that is also kept in the browser.
export function useSaved(name, fallback) {
  const [value, setValue] = useState(() => loadSaved(name, fallback));
  function update(next) {
    saveSaved(name, next);
    setValue(next);
  }
  return [value, update];
}
