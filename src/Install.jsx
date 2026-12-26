import { useEffect, useState } from "react";
import { Dialog, Icon } from "./ui";

// Only the published site can be installed, not the dev server or a page opened from a file.
const canInstall = import.meta.env.PROD && location.protocol.startsWith("http") && "serviceWorker" in navigator;
const runsAsApp = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

export default function Install() {
  const [installed, setInstalled] = useState(runsAsApp);
  const [offer, setOffer] = useState(null); // the browser's own install prompt, where it has one
  const [ready, setReady] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  useEffect(() => {
    if (!canInstall) return undefined;
    navigator.serviceWorker.register("./sw.js").catch((error) => console.warn("Offline use is not available:", error));
    navigator.serviceWorker.ready.then(() => setReady(true));
    // Ask the browser not to clear an installed app's progress when space runs low.
    if (runsAsApp()) navigator.storage?.persist?.();

    const keepOffer = (event) => { event.preventDefault(); setOffer(event); };
    const finish = () => { setInstalled(true); setShowSteps(false); };
    window.addEventListener("beforeinstallprompt", keepOffer);
    window.addEventListener("appinstalled", finish);
    return () => {
      window.removeEventListener("beforeinstallprompt", keepOffer);
      window.removeEventListener("appinstalled", finish);
    };
  }, []);

  if (!canInstall || installed) return <span className="saved-note">Progress is saved on this device</span>;
  return (
    <>
      <button type="button" onClick={() => { if (offer) { offer.prompt(); setOffer(null); } else setShowSteps(true); }}><Icon name="download" size={16} /> Install app</button>
      {showSteps && (
        <Dialog label="Install WordPeak" className="confirm install" onClose={() => setShowSteps(false)}>
          <h2>Install WordPeak</h2>
          <p>You get an icon like any other app, and it works without internet.</p>
          <dl>
            <dt>iPhone or iPad</dt>
            <dd>In Safari, tap Share, then “Add to Home Screen”.</dd>
            <dt>Android</dt>
            <dd>In Chrome, open the ⋮ menu, then tap “Add to Home screen” or “Install app”.</dd>
            <dt>Computer</dt>
            <dd>In Chrome or Edge, click the install icon at the right of the address bar.</dd>
          </dl>
          <p className="install-ready" role="status">{ready ? <><Icon name="check" size={16} /> Saved. This page already opens without internet.</> : "Saving the app for offline use…"}</p>
          <div className="session-actions"><button type="button" className="primary" onClick={() => setShowSteps(false)}>Close</button></div>
        </Dialog>
      )}
    </>
  );
}
