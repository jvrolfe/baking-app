// Make a link that copies everything on this device (recipes + bake day) to another device.
import { useState } from "react";
import { useNavigate } from "react-router";
import { listRecipes } from "../../storage/recipeStore";
import { loadBakeDay } from "../bakeday/bakeDayStore";
import { encodeSnapshot, transferLink } from "./transfer";

// Not every browser has a share sheet (many desktop ones don't), whatever TypeScript thinks.
const canShare = "share" in navigator;

export function SyncPage() {
  const [link, setLink] = useState<string | null>(null);
  const [summary, setSummary] = useState("");
  const [copied, setCopied] = useState(false);
  const [pasted, setPasted] = useState("");
  const navigate = useNavigate();
  // The data part of a pasted link: everything after "#/import/"
  const pastedData = pasted.match(/#\/import\/([A-Za-z0-9_-]+)/)?.[1];

  async function makeLink() {
    const recipes = await listRecipes();
    const bakeDay = loadBakeDay();
    const encoded = await encodeSnapshot({ version: 1, exportedAt: new Date().toISOString(), recipes, bakeDay });
    setLink(transferLink(encoded));
    setSummary(`${recipes.length} recipes and ${bakeDay.choices.length} bakes picked`);
    setCopied(false);
  }

  async function share() {
    if (!link) return;
    // The phone/PC share sheet (WhatsApp, email, AirDrop…) where there is one; otherwise copy.
    if (canShare) {
      try {
        await navigator.share({ title: "Baking App", text: "My recipes and bake day", url: link });
        return;
      } catch {
        // Cancelled, or not allowed: fall back to copying
      }
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    }
  }

  return (
    <>
      <header className="hero">
        <h1>Sync 📱</h1>
      </header>

      <section className="card">
        <h2>Send everything to another device</h2>
        <p>
          Makes a link with all your recipes and your bake day (what you picked, how many, planner
          settings and ticks). Open it on your phone and the phone becomes an exact copy of this device.
        </p>
        <button type="button" className="primary" onClick={makeLink}>
          📤 Make a link
        </button>

        {link && (
          <div className="sync-result">
            <p>✅ Ready: {summary}.</p>
            <div className="row">
              <button type="button" className="primary" onClick={share}>
                {canShare ? "📨 Share link" : "📋 Copy link"}
              </button>
              {canShare && (
                <button type="button" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}>
                  📋 Copy instead
                </button>
              )}
            </div>
            {copied && <p className="muted">Copied! Paste it into a message to yourself, then open it on your phone.</p>}
            {/* Fallback: the link itself, to select and copy by hand (copy buttons need https). */}
            <textarea
              className="link-box"
              readOnly
              rows={3}
              value={link}
              onFocus={(e) => e.target.select()}
              aria-label="Transfer link"
            />
          </div>
        )}
      </section>

      <section className="card">
        <h2>Got a link from another device?</h2>
        <p className="muted">
          Paste it here. Handy on iPhone, where the home-screen app keeps its own data separate from Safari.
        </p>
        <div className="row">
          <input
            className="grow"
            placeholder="Paste the link"
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
          />
          <button type="button" className="primary" disabled={!pastedData} onClick={() => navigate(`/import/${pastedData}`)}>
            📥 Open
          </button>
        </div>
        {pasted && !pastedData && <p className="muted">That doesn't look like a Baking App link.</p>}
      </section>

      <section className="card">
        <h2>Good to know</h2>
        <ul className="tips">
          <li>It's a copy, not live sync: after this, changes on one device don't appear on the other. Send a fresh link from whichever device has your latest changes.</li>
          <li>Opening the link replaces what's on the other device, so send from the one you've been editing.</li>
          <li>Use the online app (jvrolfe.github.io/baking-app) on your computer too, not the local test version. Each address keeps its own data.</li>
        </ul>
      </section>
    </>
  );
}
