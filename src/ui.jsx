import { useLayoutEffect, useRef } from "react";

const ICONS = {
  arrowLeft: <path d="m15 18-6-6 6-6" />,
  arrowRight: <path d="m9 18 6-6-6-6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
  sound: <><path d="M4 10v4h3l4 3V7l-4 3H4Z" /><path d="M15 9.5a4 4 0 0 1 0 5M17.5 7a7.5 7.5 0 0 1 0 10" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  shuffle: <path d="M4 7h3l9 10h4m0 0-3-3m3 3-3 3M4 17h3l2.5-2.8M13.500 9.800 16 7h4m0 0-3-3m3 3-3 3" />,
  mountain: <><path d="m2.500 19 5.900-10 3.200 4.800 2.100-3.400 7.700 8.600H2.500Z" /><path d="m8.400 9 1.800-3 3.500 4.100" /></>,
  note: <><path d="M5 3h10l4 4v14H5V3Z" /><path d="M8 13h8M8 17h5" /></>,
  bookmark: <path d="M6 4h12v16l-6-4.500L6 20V4Z" />,
  book: <path d="M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2Zm0 0v14" />,
  download: <path d="M12 4v11m0 0-4.500-4.500M12 15l4.500-4.500M5 20h14" />,
  list: <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4" /><path d="M12 12h.01" /></>,
  pen: <><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13 7 4 4" /></>,
  cards: <><rect x="3" y="7" width="13" height="13" rx="2" /><path d="M8 4h11a2 2 0 0 1 2 2v11" /></>,
};

export function Icon({ name, size = 18, filled = false }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>;
}

export function Toggle({ label, checked, onChange }) {
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

// Shown or hidden by the Urdu switch, through a mark on the whole app.
export const Urdu = ({ children }) => <span className="urdu" lang="ur" dir="rtl">{children}</span>;

// After a mouse choice the menu gives up focus, so the arrow keys go back to moving between words.
export function Select({ label, value, options, onChange }) {
  const usedPointer = useRef(false);
  return (
    <select
      aria-label={label}
      value={value}
      onPointerDown={() => { usedPointer.current = true; }}
      onKeyDown={() => { usedPointer.current = false; }}
      onChange={(event) => {
        onChange(event.target.value);
        if (usedPointer.current) event.target.blur();
      }}
    >
      {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  );
}

export function Dialog({ label, modal = true, className = "", onClose, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (modal) dialog.showModal();
    else dialog.show();
    dialog.focus();
    return () => dialog.close();
  }, [modal]);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={label}
      className={`${className} ${modal ? "centered" : "docked"}`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onMouseDown={(event) => { if (modal && event.target === ref.current) onClose(); }}
    >
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}
