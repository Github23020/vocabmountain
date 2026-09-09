import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import vocabData from "./data/GregMat_Vocab_3_Updated.json";
import "./App.css";

function Icon({ name, size = 20, stroke = 1.9 }) {
  const paths = {
    arrowLeft: <path d="m15 18-6-6 6-6" />,
    arrowRight: <path d="m9 18 6-6-6-6" />,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
    sound: <><path d="M4 10v4h3l4 3V7l-4 3H4Z" /><path d="M15 9.5a4 4 0 0 1 0 5M17.5 7a7.5 7.5 0 0 1 0 10" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    rotate: <><path d="M20 11a8 8 0 1 0 1.2 5.8" /><path d="M20 4v7h-7" /></>,
    spark: <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />,
    mountain: <><path d="m2.5 19 5.9-10 3.2 4.8 2.1-3.4 7.7 8.6H2.5Z" /><path d="m8.4 9 1.8-3 3.5 4.1" /></>,
    note: <><path d="M5 3h10l4 4v14H5V3Z" /><path d="M15 3v5h5M8 13h8M8 17h5" /></>,
    grid: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>,
    keyboard: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 9h.01M10 9h.01M13 9h.01M16 9h.01M7 13h.01M10 13h.01M13 13h4" /></>,
  };
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const statusKey = (word) => `wordpeak:status:${word.toLowerCase()}`;
const noteKey = (word) => `wordpeak:note:${word.toLowerCase()}`;
const getSavedDay = () => {
  const day = Number(localStorage.getItem("wordpeak:active-day"));
  return Number.isFinite(day) && day >= 0 ? day : 0;
};

export default function App() {
  const groups = useMemo(() => Object.entries(vocabData).map(([day, group]) => ({ day, ...group })), []);
  const [activeDay, setActiveDay] = useState(getSavedDay);
  const [focusedGroup, setFocusedGroup] = useState(getSavedDay);
  const [search, setSearch] = useState("");
  const [studyQueue, setStudyQueue] = useState([]);
  const [queueName, setQueueName] = useState("");
  const [queueIndex, setQueueIndex] = useState(0);
  const [note, setNote] = useState("");
  const [revision, setRevision] = useState(0);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const searchRef = useRef(null);

  const safeDay = Math.min(activeDay, groups.length - 1);
  const safeFocus = Math.min(focusedGroup, groups.length - 1);
  const focused = groups[safeFocus];
  const unlockedGroups = groups.slice(0, safeDay + 1);
  const unlockedEntries = unlockedGroups.flatMap((group, groupIndex) => group.words.map((word, wordIndex) => ({ word, groupIndex, wordIndex })));
  const selected = studyQueue[queueIndex];
  const wordStatus = (word) => localStorage.getItem(statusKey(word.word)) || "unreviewed";
  const groupStats = (group) => {
    const known = group.words.filter((word) => wordStatus(word) === "known").length;
    const forgot = group.words.filter((word) => wordStatus(word) === "forgot").length;
    return { known, forgot, complete: known + forgot, total: group.words.length };
  };
  const progress = (() => {
    const known = unlockedEntries.filter((entry) => wordStatus(entry.word) === "known").length;
    const forgot = unlockedEntries.filter((entry) => wordStatus(entry.word) === "forgot").length;
    return { known, forgot, reviewed: known + forgot, total: unlockedEntries.length };
  })();
  const reviewEntries = unlockedEntries.filter((entry) => entry.groupIndex < safeDay);
  const needsAttention = reviewEntries.filter((entry) => wordStatus(entry.word) === "forgot");
  const filteredWords = (() => {
    const query = search.trim().toLowerCase();
    if (!query) return focused.words;
    return focused.words.filter((word) => [word.word, word.definition, word.partOfSpeech, ...(word.synonyms || [])].filter(Boolean).join(" ").toLowerCase().includes(query));
  })();
  const newWords = focused.words.filter((word) => wordStatus(word) === "unreviewed").length;
  const focusStats = groupStats(focused);
  const progressPercent = progress.total ? Math.round((progress.known / progress.total) * 100) : 0;

  useEffect(() => localStorage.setItem("wordpeak:active-day", String(safeDay)), [safeDay]);
  function startStudy(entries, label, startingWord) {
    if (!entries.length) return;
    const index = startingWord ? Math.max(0, entries.findIndex((entry) => entry.word.word === startingWord.word)) : 0;
    setQueueName(label); setStudyQueue(entries); setQueueIndex(index);
    setNote(localStorage.getItem(noteKey(entries[index].word.word)) || "");
  }
  function startGroup(index = safeFocus, word) {
    const group = groups[index];
    startStudy(group.words.map((item, wordIndex) => ({ word: item, groupIndex: index, wordIndex })), `Group ${group.Group}`, word);
  }
  const startReview = () => startStudy(reviewEntries, "Cumulative review");
  const closeStudy = useCallback(() => { setStudyQueue([]); setQueueIndex(0); }, []);
  const moveInQueue = useCallback((direction) => {
    const nextIndex = Math.min(Math.max(queueIndex + direction, 0), studyQueue.length - 1);
    if (studyQueue[nextIndex]) setNote(localStorage.getItem(noteKey(studyQueue[nextIndex].word.word)) || "");
    setQueueIndex(nextIndex);
  }, [queueIndex, studyQueue]);
  const updateStatus = useCallback((status) => { if (selected) { localStorage.setItem(statusKey(selected.word.word), status); setRevision((value) => value + 1); } }, [selected]);
  function resetWord() { if (selected) { localStorage.removeItem(statusKey(selected.word.word)); localStorage.removeItem(noteKey(selected.word.word)); setNote(""); setRevision((value) => value + 1); } }
  function saveNote(value) { setNote(value); if (selected) localStorage.setItem(noteKey(selected.word.word), value); }
  const speakWord = useCallback(() => { if (!selected || !("speechSynthesis" in window)) return; window.speechSynthesis.cancel(); const voice = new SpeechSynthesisUtterance(selected.word.word); voice.lang = "en-US"; voice.rate = .82; window.speechSynthesis.speak(voice); }, [selected]);
  function chooseDay(value) { const index = Number(value); setActiveDay(index); setFocusedGroup(index); setSearch(""); }
  useEffect(() => {
    const onKeyDown = (event) => {
      const tag = event.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (event.key === "/") { event.preventDefault(); searchRef.current?.focus(); return; }
      if (!selected) { if (event.key === "?") setShowShortcuts((visible) => !visible); return; }
      if (event.key === "Escape") closeStudy();
      if (event.key === "ArrowLeft") moveInQueue(-1);
      if (event.key === "ArrowRight") moveInQueue(1);
      if (event.key.toLowerCase() === "k") updateStatus("known");
      if (event.key.toLowerCase() === "r") updateStatus("forgot");
      if (event.key.toLowerCase() === "p") speakWord();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, queueIndex, studyQueue, revision, closeStudy, moveInQueue, updateStatus, speakWord]);
  const selectedStatus = selected ? wordStatus(selected.word) : "unreviewed";

  return <div className="app-shell">
    <header className="site-header">
      <a className="brand" href="#top" aria-label="WordPeak home"><span className="brand-mark"><Icon name="mountain" size={22} stroke={2.25} /></span><span>word<span>peak</span></span></a>
      <div className="header-actions"><span className="save-status"><span className="save-dot" /> Progress saved on this device</span><button className="icon-button" onClick={() => setShowShortcuts(true)} aria-label="Show keyboard shortcuts"><Icon name="keyboard" size={19} /></button></div>
    </header>
    <main id="top" className="dashboard">
      <section className="hero" aria-labelledby="page-title">
        <div className="eyebrow"><Icon name="spark" size={15} /> GRE vocabulary system</div>
        <div className="hero-copy"><div><h1 id="page-title">Build a vocabulary that sticks.</h1><p>Learn one focused group at a time, then keep every previous group in active rotation.</p></div><button className="primary-button" onClick={() => startGroup(safeDay)}>Study today&apos;s group <Icon name="arrowRight" size={18} /></button></div>
        <div className="hero-metrics"><div><strong>{safeDay + 1}</strong><span>of {groups.length} groups unlocked</span></div><div><strong>{progress.known}</strong><span>words confidently known</span></div><div><strong>{progressPercent}%</strong><span>mastery of your climb</span></div></div>
      </section>
      <section className="workspace" aria-label="Vocabulary study workspace">
        <div className="mountain-panel panel">
          <div className="panel-heading"><div><span className="section-label">Your mountain</span><h2>Choose your study day</h2></div><div className="select-wrap"><select value={safeDay} onChange={(event) => chooseDay(event.target.value)} aria-label="Choose active study day">{groups.map((group, index) => <option key={group.day} value={index}>{group.day}</option>)}</select></div></div>
          <div className="mountain-progress" aria-label={`${progressPercent}% of unlocked words marked known`}><span style={{ width: `${progressPercent}%` }} /></div><p className="progress-copy"><strong>{progress.known}</strong> of {progress.total} unlocked words are marked known</p>
          <div className="peak-grid" role="list" aria-label="Vocabulary groups">{groups.map((group, index) => { const stats = groupStats(group); const isUnlocked = index <= safeDay; const isActive = index === safeDay; const isFocused = index === safeFocus; return <button key={group.day} className={`peak ${isUnlocked ? "unlocked" : "locked"} ${isActive ? "today" : ""} ${isFocused ? "selected-peak" : ""}`} onClick={() => isUnlocked && (setFocusedGroup(index), setSearch(""))} disabled={!isUnlocked} aria-label={`${group.day}, ${isUnlocked ? `${stats.known} of ${stats.total} known` : "locked"}`}><span className="peak-top">{isUnlocked && stats.known === stats.total ? <Icon name="check" size={15} stroke={2.5} /> : group.Group}</span><span>G{group.Group}</span></button>; })}</div>
          <div className="legend"><span><i className="legend-dot mastered" /> Mastered</span><span><i className="legend-dot current" /> Current</span><span><i className="legend-dot future" /> Future</span></div>
        </div>
        <aside className="today-panel panel">
          <div className="panel-heading compact-heading"><div><span className="section-label">Today&apos;s climb</span><h2>{groups[safeDay].day}</h2></div><span className="day-badge">Group {groups[safeDay].Group}</span></div>
          <div className="task-list"><button className="task-card task-new" onClick={() => startGroup(safeDay)}><span className="task-icon"><Icon name="spark" size={18} /></span><span className="task-content"><strong>Learn new words</strong><small>{newWords || groups[safeDay].words.length} words ready</small></span><Icon name="arrowRight" size={18} /></button><button className="task-card task-review" onClick={startReview} disabled={!reviewEntries.length}><span className="task-icon"><Icon name="rotate" size={18} /></span><span className="task-content"><strong>Revisit earlier groups</strong><small>{reviewEntries.length ? `${reviewEntries.length} words in rotation` : "Available tomorrow"}</small></span><Icon name="arrowRight" size={18} /></button></div>
          {needsAttention.length > 0 && <div className="attention"><Icon name="rotate" size={16} /><span><strong>{needsAttention.length} words</strong> were marked for another pass.</span></div>}<p className="routine-note">A mountain works through repetition: each new group joins every group below it.</p>
        </aside>
      </section>
      <section className="word-section">
        <div className="word-section-top"><div><span className="section-label">Browse group</span><h2>{focused.day} <span>· {focused.words.length} words</span></h2></div><div className="word-section-actions"><label className="search-box"><Icon name="search" size={18} /><input ref={searchRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search this group" aria-label="Search vocabulary group" /><kbd>/</kbd></label><button className="secondary-button" onClick={() => startGroup(safeFocus)}><Icon name="grid" size={17} /> Study group</button></div></div>
        <div className="group-status"><span className="status-chip known"><i /> {focusStats.known} known</span><span className="status-chip forgot"><i /> {focusStats.forgot} revisit</span><span className="status-chip neutral">{focusStats.total - focusStats.complete} untouched</span></div>
        {filteredWords.length ? <div className="word-grid">{filteredWords.map((word) => { const status = wordStatus(word); return <button className={`word-card ${status}`} key={word.word} onClick={() => startGroup(safeFocus, word)}><span className="word-card-top"><strong>{word.word}</strong><span className={`status-symbol ${status}`}>{status === "known" ? <Icon name="check" size={15} stroke={2.5} /> : status === "forgot" ? <Icon name="rotate" size={15} /> : ""}</span></span><span>{word.definition}</span></button>; })}</div> : <div className="empty-state"><Icon name="search" size={24} /><p>No matches in this group.</p><button onClick={() => setSearch("")}>Clear search</button></div>}
      </section>
    </main>
    {selected && <div className="study-overlay" role="dialog" aria-modal="true" aria-label={`Study ${selected.word.word}`} onMouseDown={(event) => event.target === event.currentTarget && closeStudy()}><article className="study-card"><header className="study-header"><div className="study-route"><span>{queueName}</span><b>{queueIndex + 1} / {studyQueue.length}</b></div><button className="icon-button close-study" onClick={closeStudy} aria-label="Close study card"><Icon name="close" size={20} /></button></header><div className="study-progress"><span style={{ width: `${((queueIndex + 1) / studyQueue.length) * 100}%` }} /></div><div className="study-content"><div className="word-title-row"><div><span className="word-location">{groups[selected.groupIndex].day} · Word {selected.wordIndex + 1}</span><h2>{selected.word.word}</h2></div><button className="sound-button" onClick={speakWord} aria-label={`Pronounce ${selected.word.word}`}><Icon name="sound" size={21} /><span>Listen</span></button></div><div className="definition-block"><span>{selected.word.partOfSpeech || "word"}</span><p>{selected.word.definition}</p></div>{selected.word.example && <blockquote>{selected.word.example}</blockquote>}{selected.word.synonyms?.length > 0 && <div className="synonyms"><span>Related words</span><div>{selected.word.synonyms.map((synonym) => <em key={synonym}>{synonym}</em>)}</div></div>}<div className="note-field"><label htmlFor="note"><Icon name="note" size={17} /> Personal note</label><textarea id="note" value={note} onChange={(event) => saveNote(event.target.value)} placeholder="Add a memory hook, synonym, or example..." /></div><p className="local-note">Notes and progress stay in this browser on this device.</p></div><footer className="study-footer"><button className="nav-button" onClick={() => moveInQueue(-1)} disabled={queueIndex === 0}><Icon name="arrowLeft" size={19} /> Previous</button><div className="recall-buttons"><button className={`recall-button again ${selectedStatus === "forgot" ? "selected" : ""}`} onClick={() => updateStatus("forgot")}><span>R</span> Review again</button><button className={`recall-button knew ${selectedStatus === "known" ? "selected" : ""}`} onClick={() => updateStatus("known")}><span>K</span> I knew it <Icon name="check" size={17} stroke={2.4} /></button></div><button className="nav-button" onClick={() => moveInQueue(1)} disabled={queueIndex === studyQueue.length - 1}>Next <Icon name="arrowRight" size={19} /></button></footer><button className="reset-link" onClick={resetWord}>Reset this word</button></article></div>}
    {showShortcuts && <div className="shortcut-popover" role="dialog" aria-label="Keyboard shortcuts"><button className="popover-close" onClick={() => setShowShortcuts(false)} aria-label="Close"><Icon name="close" size={17} /></button><h2>Keyboard shortcuts</h2><p><kbd>/</kbd> Search the open group</p><p><kbd>←</kbd><kbd>→</kbd> Previous / next word</p><p><kbd>K</kbd> Mark known</p><p><kbd>R</kbd> Mark for review</p><p><kbd>P</kbd> Pronounce word</p><p><kbd>Esc</kbd> Close card</p></div>}
  </div>;
}
