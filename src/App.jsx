import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Definition from "./Definition";
import { Decks, Session } from "./Flashcards";
import Install from "./Install";
import Mountain from "./Mountain";
import Practice from "./Practice";
import SimilarTable from "./SimilarTable";
import { speak } from "./speech";
import * as storage from "./storage";
import { Dialog, Icon, Select, Toggle } from "./ui";
import Writing from "./Writing";
import { allWords, buildColumns, cellId, entryId, FILTERS, groups, latestGrades, ORDERS, similarSets, tagsOn, wordNamed } from "./words";
import "./App.css";

const LAST_DAY = groups.length;
const DAY_OPTIONS = groups.map((_, index) => [index + 1, index + 1]);
const TOP = { id: null, position: 0 };

// Another page can open this one at a place: #day=3&tab=cards&groups=2-3. Adding "inside" leaves out the header.
const place = new URLSearchParams(location.hash.slice(1));
const inside = place.has("inside");
const placeDay = Math.min(Number(place.get("day")), LAST_DAY);

function placeSession() {
  const [first, last] = (place.get("groups") ?? "").split("-").map(Number);
  const words = groups.filter(({ number }) => number >= first && number <= last).flatMap((group) => group.words);
  return words.length ? { title: first === last ? `Group ${first}` : `Groups ${first}–${last}`, words, at: 0, flipped: false } : null;
}

export default function App() {
  const [day, setDay] = useState(() => (placeDay >= 1 ? placeDay : storage.loadDay()));
  const [allGrades, setAllGrades] = useState(storage.loadGrades);
  const [notes, setNotes] = useState(storage.loadNotes);
  const [bookmarks, setBookmarks] = useState(storage.loadBookmarks);
  const [settings, setSettings] = useState(storage.loadSettings);
  const [order, setOrder] = useState("default");
  // Kept in state so a shuffle or color sort holds still while words are being graded.
  const [columns, setColumns] = useState(() => buildColumns(day, "default", {}));
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [focus, setFocus] = useState(TOP);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(["cards", "similar", "practice", "writing"].find((name) => name === place.get("tab")) ?? "mountain");
  const [session, setSession] = useState(placeSession);
  const [picked, setPicked] = useState(null); // the word chosen in the similar words table
  const [resetting, setResetting] = useState(null);
  const searchRef = useRef(null);

  const grades = allGrades[day];
  const latest = latestGrades(allGrades);
  const previousGrades = settings.showPrevious ? allGrades[day - 1] : undefined;
  const dayWords = columns.flatMap((column) => column.words);
  const known = dayWords.filter((word) => grades[word.id] === "g").length;
  const forgotten = dayWords.filter((word) => grades[word.id] === "r");
  const graded = known + forgotten.length;
  const total = dayWords.length;

  const query = search.trim().toLowerCase();
  function isVisible(word) {
    // The word being read stays put even if grading it takes it out of the filter.
    if (open && word.id === focus.id) return true;
    if (filter === "red" && grades[word.id] !== "r") return false;
    if (filter === "green" && grades[word.id] !== "g") return false;
    if (filter === "notes" && !notes[word.word]) return false;
    if (filter === "bookmarks" && !bookmarks.includes(word.word)) return false;
    return !query || [word.word, word.definition, ...word.synonyms].some((text) => text.toLowerCase().includes(query));
  }
  const visibleColumns = columns
    .map((column) => ({ ...column, words: column.words.filter(isVisible) }))
    .filter((column) => column.words.length);
  const visibleWords = visibleColumns.flatMap((column) => column.words);
  const foundAt = visibleWords.findIndex((word) => word.id === focus.id);
  const focusAt = foundAt >= 0 ? foundAt : Math.max(0, Math.min(focus.position, visibleWords.length - 1));

  const tableSets = similarSets.filter((set) => !query || set.meaning.includes(query) || set.words.some((entry) => entry.word.includes(query)));
  const tableEntries = tableSets.flatMap((set) => set.words.map((entry) => ({ set: set.number, word: entry.word })));

  const current = {
    mountain: visibleWords[focusAt],
    cards: session?.words[session.at],
    similar: picked && wordNamed.get(picked.word),
  }[tab];

  useEffect(() => {
    if (focus.moved) document.getElementById(cellId(focus.id))?.focus();
  }, [focus]);
  useEffect(() => {
    if (inside && place.has("tab")) document.querySelector(".tabs").scrollIntoView();
  }, []);
  useEffect(() => {
    if (picked?.moved) document.getElementById(entryId(picked))?.focus();
  }, [picked]);

  function focusWord(word) {
    setFocus({ id: word.id, position: visibleWords.indexOf(word), moved: true });
    if (settings.closeOnMove) setOpen(false);
  }
  function pickSimilar(name) {
    if (tab === "similar") {
      setSearch("");
      setPicked({ set: current.similar.find((set) => set.words.some((entry) => entry.word === name)).number, word: name, moved: true });
      return;
    }
    const word = dayWords.find((entry) => entry.word === name);
    setFilter("all");
    setSearch("");
    setFocus({ id: word.id, position: dayWords.indexOf(word), moved: true });
  }
  function step(direction) {
    if (tab === "cards") {
      const at = Math.max(0, session.at + direction);
      setSession({ ...session, at, flipped: false, hint: false });
      if (settings.closeOnMove || at >= session.words.length) setOpen(false);
      return;
    }
    if (tab === "similar") {
      const at = tableEntries.findIndex((entry) => entry.set === picked.set && entry.word === picked.word);
      const entry = tableEntries[at + direction];
      if (entry) setPicked({ ...entry, moved: true });
      if (settings.closeOnMove) setOpen(false);
      return;
    }
    const next = visibleWords[focusAt + direction];
    if (next) focusWord(next);
  }
  function sideStep(direction) {
    if (tab !== "mountain") return step(direction);
    const from = visibleColumns.findIndex((column) => column.words.includes(current));
    const words = visibleColumns[from + direction]?.words;
    if (words) focusWord(words[Math.min(visibleColumns[from].words.indexOf(current), words.length - 1)]);
  }

  function changeDay(value) {
    const next = Math.max(1, Math.min(LAST_DAY, Number(value)));
    storage.saveDay(next);
    setDay(next);
    setColumns(buildColumns(next, order, allGrades[next]));
    setFocus(TOP);
    setOpen(false);
    setSession(null);
  }
  function changeOrder(value) {
    setOrder(value);
    setColumns(buildColumns(day, value, grades));
    setFocus(TOP);
    setSession(null);
  }
  function changeSetting(name, value) {
    const next = { ...settings, [name]: value };
    storage.saveSettings(next);
    setSettings(next);
  }
  const toggleUrdu = () => changeSetting("urdu", !settings.urdu);
  function changeTab(value) {
    setTab(value);
    setOpen(false);
    setPicked(null);
  }

  // Remember where the word sits, so focus lands on its neighbor if a filter drops it.
  const holdPlace = () => { if (tab === "mountain") setFocus({ id: current.id, position: focusAt }); };

  // Outside a day's mountain, a grade replaces the word's most recent one.
  function gradeLatest(words, value) {
    const next = { ...allGrades };
    for (const { id } of words) {
      const last = latest[id]?.day ?? day;
      const on = value ? Math.max(day, last) : last;
      next[on] = { ...next[on] };
      if (value) next[on][id] = value;
      else delete next[on][id];
      storage.saveGrades(on, next[on]);
    }
    setAllGrades(next);
  }
  function grade(value) {
    if (tab === "similar") return gradeLatest([current], value);
    const next = { ...grades };
    if (value) next[current.id] = value;
    else delete next[current.id];
    storage.saveGrades(day, next);
    setAllGrades({ ...allGrades, [day]: next });
    holdPlace();
    if (tab === "cards" && value) step(1);
  }
  function toggleBookmark() {
    const next = bookmarks.includes(current.word) ? bookmarks.filter((word) => word !== current.word) : [...bookmarks, current.word];
    storage.saveBookmarks(next);
    setBookmarks(next);
    holdPlace();
  }
  function saveNote(text) {
    storage.saveNote(current.word, text);
    setNotes({ ...notes, [current.word]: text });
  }
  function openDefinition() {
    holdPlace();
    setOpen(true);
  }
  function writeNote() {
    flushSync(openDefinition);
    document.getElementById("note")?.focus();
  }
  function toggleDefinition() {
    if (open) setOpen(false);
    else if (tab === "cards") flipCard();
    else openDefinition();
  }
  const flipCard = () => setSession({ ...session, flipped: !session.flipped });
  const showHint = () => setSession({ ...session, hint: true });

  function startSession(title, words) {
    const ungraded = words.filter((word) => !grades[word.id]);
    setSession({ title, words: ungraded.length ? ungraded : words, at: 0, flipped: false });
  }
  function reset() {
    const days = resetting === "day" ? [day] : Object.keys(allGrades);
    days.forEach(storage.clearGrades);
    setAllGrades({ ...allGrades, ...Object.fromEntries(days.map((number) => [number, {}])) });
    setSession(null);
    setResetting(null);
  }

  const pickWord = useCallback((id, alreadyFocused) => {
    setFocus({ id, position: 0 });
    if (alreadyFocused) setOpen(true);
    else if (settings.closeOnMove) setOpen(false);
  }, [settings.closeOnMove]);

  const actions = {
    grade,
    saveNote,
    speak: () => speak(current.word),
    bookmark: toggleBookmark,
    urdu: toggleUrdu,
    previous: () => step(-1),
    next: () => step(1),
  };

  const onKeyDown = useEffectEvent((event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || resetting) return;
    const { target } = event;
    if (target.closest?.(".confirm")) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (target.matches?.("textarea, select, input[type=search], input[type=text]")) {
      if (key === "Escape" && target.id === "note") setOpen(false);
      return;
    }
    if (target.type === "range" && key.startsWith("Arrow")) return;
    if (key === "/" && (tab === "mountain" || tab === "similar") && !open) {
      event.preventDefault();
      searchRef.current?.focus();
      return;
    }
    if (key === "u") return toggleUrdu();
    if (!current) return;
    const shortcuts = {
      ArrowUp: () => step(-1),
      ArrowDown: () => step(1),
      ArrowLeft: () => sideStep(-1),
      ArrowRight: () => sideStep(1),
      d: toggleDefinition,
      g: () => grade("g"),
      r: () => grade("r"),
      w: () => grade(null),
      s: actions.speak,
      b: toggleBookmark,
      n: writeNote,
    };
    if (open) shortcuts.Escape = () => setOpen(false);
    if (tab === "cards") shortcuts.p = showHint;
    if (tab === "cards" && target === document.body) shortcuts[" "] = flipCard;
    if (!shortcuts[key]) return;
    event.preventDefault();
    shortcuts[key]();
  });
  useEffect(() => {
    const listener = (event) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const keys = [
    ["D", "Definition", toggleDefinition],
    ["G", "I knew this", () => grade("g")],
    ["R", "I forgot this", () => grade("r")],
    ["W", "Reset", () => grade(null)],
    ["S", "Speak", actions.speak],
    ["B", "Bookmark", toggleBookmark],
    ["N", "Note", writeNote],
  ];
  const everGraded = Object.values(allGrades).some((entry) => Object.keys(entry).length);
  const canRearrange = order === "shuffleAll" || order === "shuffleGroups" || order === "color";

  return (
    <div className="app" data-urdu={settings.urdu || undefined}>
      {!inside && (
        <header className="site-header">
          <span className="brand"><Icon name="mountain" size={22} /> WordPeak</span>
          <Install />
        </header>
      )}

      <main>
        <h1 className={inside ? "unseen" : undefined}>Vocab Mountain</h1>
        <p className={inside ? "unseen" : "intro"}>Each day adds one new group and brings back every group before it. Grade each word green or red until the whole day is done.</p>

        <div className="card">
          {tab !== "writing" && <>
            <div className="options">
              <Select label="Filter words" value={filter} options={Object.entries(FILTERS)} onChange={(value) => { setFilter(value); setFocus(TOP); }} />
              <Select label="Word order" value={order} options={Object.entries(ORDERS)} onChange={changeOrder} />
              {canRearrange && <button type="button" onClick={() => changeOrder(order)}><Icon name="shuffle" size={15} /> {order === "color" ? "Sort again" : "Shuffle again"}</button>}
              <Toggle label="Close definition when moving" checked={settings.closeOnMove} onChange={(value) => changeSetting("closeOnMove", value)} />
              <Toggle label="Center definition" checked={settings.center} onChange={(value) => changeSetting("center", value)} />
              <Toggle label="Show previous day's color" checked={settings.showPrevious} onChange={(value) => changeSetting("showPrevious", value)} />
              <span className="resets">
                <button type="button" disabled={!graded} onClick={() => setResetting("day")}>Reset day {day}</button>
                <button type="button" disabled={!everGraded} onClick={() => setResetting("all")}>Reset everything</button>
              </span>
            </div>

            <div className="day-picker">
              <button type="button" onClick={() => changeDay(day - 1)} disabled={day === 1} aria-label="Previous day"><Icon name="arrowLeft" /></button>
              <span>Day</span>
              <Select label="Day" value={day} options={DAY_OPTIONS} onChange={changeDay} />
              <span>of {LAST_DAY}</span>
              <button type="button" onClick={() => changeDay(day + 1)} disabled={day === LAST_DAY} aria-label="Next day"><Icon name="arrowRight" /></button>
            </div>
            <input className="day-slider" type="range" min="1" max={LAST_DAY} value={day} onChange={(event) => changeDay(event.target.value)} aria-label="Day" />

            <div className="sticky">
              {tab !== "practice" && <div className="keys">
                <span className="arrows" aria-hidden="true"><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> Move</span>
                {keys.map(([key, label, action]) => (
                  <button key={key} type="button" data-key={key} disabled={!current} onClick={action}><kbd>{key}</kbd> {label}</button>
                ))}
              </div>}
              <div className="progress">
                <span className="known">{known} known</span>
                <span className="forgot">{forgotten.length} to review</span>
                <span>{total - graded} left</span>
                <div className="bar" aria-hidden="true">
                  <i className="known" style={{ width: `${(known / total) * 100}%` }} />
                  <i className="forgot" style={{ width: `${(forgotten.length / total) * 100}%` }} />
                </div>
                <span>{graded}/{total} graded</span>
              </div>
            </div>

            {graded === total && (
              <div className="day-done">
                <strong>Day {day} is fully graded.</strong>
                {forgotten.length > 0 && <button type="button" onClick={() => { changeTab("cards"); setSession({ title: "To review", words: forgotten, at: 0, flipped: false }); }}>Go over the {forgotten.length} red</button>}
                {day < LAST_DAY && <button type="button" className="primary" onClick={() => changeDay(day + 1)}>Climb to day {day + 1}</button>}
              </div>
            )}

          </>}
          <div className="tabs">
            <button type="button" aria-pressed={tab === "mountain"} onClick={() => changeTab("mountain")}><Icon name="mountain" size={16} /> Mountain</button>
            <button type="button" aria-pressed={tab === "cards"} onClick={() => changeTab("cards")}><Icon name="cards" size={16} /> Flashcards</button>
            <button type="button" aria-pressed={tab === "similar"} onClick={() => changeTab("similar")}><Icon name="list" size={16} /> Similar words</button>
            <button type="button" aria-pressed={tab === "practice"} onClick={() => changeTab("practice")}><Icon name="target" size={16} /> Practice</button>
            {!inside && <button type="button" aria-pressed={tab === "writing"} onClick={() => changeTab("writing")}><Icon name="pen" size={16} /> Writing</button>}
            <Toggle label={<>Urdu meanings <kbd>U</kbd></>} checked={settings.urdu} onChange={toggleUrdu} />
            {(tab === "mountain" || tab === "similar") && (
              <label className="search">
                <Icon name="search" size={15} />
                <input
                  ref={searchRef}
                  type="search"
                  value={search}
                  onChange={(event) => { setSearch(event.target.value); setFocus(TOP); }}
                  onKeyDown={(event) => { if (event.key === "Enter") event.target.blur(); }}
                  placeholder="Find a word"
                  aria-label="Find a word"
                />
                <kbd>/</kbd>
              </label>
            )}
          </div>

          {tab === "mountain" && visibleWords.some((word) => tagsOn(word, day).length) && (
            <p className="tag-help">Words with the same <span className="tag">≈ number</span> mean the same thing. Pick one and its matches get a dashed outline.</p>
          )}
          {tab === "mountain" && visibleWords.length > 0 && (
            <Mountain day={day} columns={visibleColumns} grades={grades} previousGrades={previousGrades} focusedId={current.id} bookmarks={bookmarks} notes={notes} onPick={pickWord} />
          )}
          {tab === "mountain" && !visibleWords.length && (
            <div className="empty">
              <p>No words match on day {day}.</p>
              <button type="button" onClick={() => { setFilter("all"); setSearch(""); }}>Show all words</button>
            </div>
          )}
          {tab === "similar" && (
            <>
              <p className="tag-help">{tableSets.length} {tableSets.length === 1 ? "set" : "sets"} of words that mean the same thing. Click a word for its definition; green ones are memorized.</p>
              <SimilarTable sets={tableSets} latest={latest} picked={picked} onPick={(entry) => { setPicked(entry); setOpen(true); }} />
            </>
          )}
          {tab === "practice" && (
            <Practice memorized={allWords.filter((word) => latest[word.id]?.value === "g")} day={day} onForgot={(words) => gradeLatest(words, "r")} onOpenMountain={() => changeTab("mountain")} />
          )}
          {tab === "writing" && <Writing />}
          {tab === "cards" && !session && (
            <Decks day={day} columns={columns} toReview={forgotten} bookmarked={dayWords.filter((word) => bookmarks.includes(word.word))} grades={grades} onStart={startSession} />
          )}
          {tab === "cards" && session && (
            <Session
              day={day}
              session={session}
              word={current}
              grade={current && grades[current.id]}
              actions={actions}
              forgotten={session.words.filter((word) => grades[word.id] === "r")}
              onFlip={flipCard}
              onHint={showHint}
              onExit={() => { setSession(null); setOpen(false); }}
              onRepeat={(words) => setSession({ ...session, words, at: 0, flipped: false, hint: false })}
            />
          )}
        </div>
      </main>

      {open && current && (
        <Definition word={current} day={tab === "similar" ? LAST_DAY : day} onPickSimilar={tab === "cards" ? undefined : pickSimilar} grade={tab === "similar" ? latest[current.id]?.value : grades[current.id]} note={notes[current.word] ?? ""} bookmarked={bookmarks.includes(current.word)} center={settings.center} urdu={settings.urdu} actions={actions} onClose={() => setOpen(false)} />
      )}
      {resetting && (
        <Dialog label="Reset grades" className="confirm" onClose={() => setResetting(null)}>
          <h2>{resetting === "day" ? `Reset day ${day}?` : "Reset every day?"}</h2>
          <p>{resetting === "day" ? `This clears all ${graded} grades for day ${day}.` : "This clears the green and red grades on all days."} Notes and bookmarks stay. It can&apos;t be undone.</p>
          <div className="session-actions">
            <button type="button" onClick={() => setResetting(null)}>Cancel</button>
            <button type="button" className="danger" onClick={reset}>Clear grades</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
