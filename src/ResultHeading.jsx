import { useEffect, useRef } from "react";

// A heading that takes the focus when a result appears, so the next key press or screen reader starts there.
export default function ResultHeading({ children }) {
  const heading = useRef(null);
  useEffect(() => heading.current.focus(), []);
  return <h2 ref={heading} tabIndex={-1}>{children}</h2>;
}
