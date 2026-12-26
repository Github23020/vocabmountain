import { useEffect, useState } from "react";
import { Dialog, Icon } from "./ui";

// Always the newest release. apps/build.mjs makes both files.
const DOWNLOADS = "https://github.com/Github23020/vocabmountain/releases/latest/download/";

// The website offers the app. The Android app and the one-file version already are it.
const onWebsite = location.protocol.startsWith("http") && !window.WordPeakApp;
const canSave = import.meta.env.PROD && onWebsite && "serviceWorker" in navigator;
const runsAsApp = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

export default function Install() {
  const [installed, setInstalled] = useState(runsAsApp);
  const [offer, setOffer] = useState(null); // the browser's own install prompt, where it has one
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!canSave) return undefined;
    navigator.serviceWorker.register("./sw.js").catch((error) => console.warn("Offline use is not available:", error));
    // Ask the browser not to clear an installed app's progress when space runs low.
    if (runsAsApp()) navigator.storage?.persist?.();

    const keepOffer = (event) => { event.preventDefault(); setOffer(event); };
    const finish = () => { setInstalled(true); setOpen(false); };
    window.addEventListener("beforeinstallprompt", keepOffer);
    window.addEventListener("appinstalled", finish);
    return () => {
      window.removeEventListener("beforeinstallprompt", keepOffer);
      window.removeEventListener("appinstalled", finish);
    };
  }, []);

  if (!onWebsite || installed) return <span className="saved-note">Progress is saved on this device</span>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}><Icon name="download" size={16} /> Get the app</button>
      {open && (
        <Dialog label="Get the WordPeak app" className="confirm install" onClose={() => setOpen(false)}>
          <h2>Get the WordPeak app</h2>
          <p>It’s free and works without internet. Each device keeps its own progress.</p>

          <h3>Android</h3>
          <a className="download" href={`${DOWNLOADS}WordPeak.apk`}><Icon name="download" size={16} /> Download for Android</a>
          <p>Open the downloaded file and tap Install. Android may first ask you to allow installs from your browser.</p>

          <h3>Computer</h3>
          {offer
            ? <button type="button" className="download" onClick={() => { offer.prompt(); setOffer(null); }}><Icon name="download" size={16} /> Install on this device</button>
            : <p>In Chrome or Edge, click the install icon at the right of the address bar.</p>}
          <p>For any browser, <a href={`${DOWNLOADS}WordPeak.html`}>download WordPeak as one file</a> and double-click it.</p>

          <h3>iPhone or iPad</h3>
          <p>In Safari, tap Share, then “Add to Home Screen”.</p>

          <div className="session-actions"><button type="button" onClick={() => setOpen(false)}>Close</button></div>
        </Dialog>
      )}
    </>
  );
}
