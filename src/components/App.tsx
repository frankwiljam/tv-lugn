import { useState } from "react";
import { PowerControls, powerLabel } from "./PowerControls";
import { SourceControls } from "./SourceControls";
import { useTv } from "../hooks/useTv";
const outputNames: Record<string, string> = {
  tv_speaker: "TV-högtalare",
  external_arc: "Förstärkare · HDMI ARC",
  external_optical: "Förstärkare · optisk",
  external_speaker: "Extern högtalare",
};
export function App() {
  const { tv, error, busy, devices, command, connect, discover } = useTv();
  const [host, setHost] = useState("");
  const [settings, setSettings] = useState(false);
  const ready = Boolean(tv?.connected) && !busy;
  return (
    <main>
      <header>
        <a className="brand" href="/" aria-label="Lugn startsida">
          <span className="brand-icon">≋</span> lugn<span className="brand-dot">.</span>
        </a>
        <span className={`connection ${tv?.connected ? "online" : ""}`}>
          {powerLabel(tv)}
        </span>
      </header>
      <section className="intro">
        <p className="eyebrow">LITE MER HEMFRID</p>
        <h1>
          Du bestämmer
          <br />
          ljudnivån.
        </h1>
        <p>En lugnare stund är ett tryck bort.</p>
      </section>
      <div className="dashboard">
        <section className="volume-card" aria-label="Volymkontroll">
          <div className="card-top">
            <span>Vardagsrummets TV</span>
            <span className="tag">LG webOS</span>
          </div>
          <div className="volume-readout">
            <span className="volume-number">
              {tv?.connected && tv.volume !== null ? tv.volume : "—"}
            </span>
            <span className="volume-label">
              {tv?.muted ? "LJUDET ÄR AV" : "VOLYM JUST NU"}
            </span>
          </div>
          <div className="level-track">
            <div style={{ width: `${tv?.connected ? (tv.volume ?? 0) : 0}%` }} />
          </div>
          <button
            className="primary"
            disabled={!ready}
            onClick={() => {
              void command("down");
            }}
          >
            <span className="minus">−</span>
            <span>
              Sänk ljudet<small>Ett steg lugnare</small>
            </span>
          </button>
          <button
            className="volume-up"
            disabled={!ready}
            onClick={() => {
              void command("up");
            }}
          >
            <span>Höj ljudet</span>
            <span aria-hidden="true">+</span>
          </button>
          <button
            className="mute"
            disabled={!ready || tv?.muted === null}
            onClick={() => {
              void command("mute", !tv?.muted);
            }}
          >
            {tv?.muted ? "Slå på ljudet" : "Stäng av ljudet"}
            <span>{tv?.muted ? "♪" : "⊘"}</span>
          </button>
          <p className="card-note">
            {busy ? "Väntar på TV:ns svar…" : "Ändringar visas när TV:n bekräftar dem."}
          </p>
        </section>
        <section className="side">
          <article className="output-card">
            <p className="eyebrow">VAR SKA LJUDET HÖRAS?</p>
            <h2>Välj högtalare</h2>
            <p className="output-status">
              Nu:{" "}
              {tv?.connected && tv.output
                ? outputNames[tv.output] || tv.output
                : "inte tillgängligt"}
            </p>
            {[
              ["tv_speaker", "TV:ns egna", "Ljudet stannar vid TV:n", "▣"],
              ["external_arc", "Förstärkare", "HDMI ARC / eARC", "▥"],
            ].map(([value, name, detail, icon]) => {
              return (
                <button
                  key={value}
                  className={`output-option ${tv?.connected && tv.output === value ? "selected" : ""}`}
                  disabled={!ready}
                  onClick={() => {
                    void command("output", value);
                  }}
                >
                  <span className="output-icon">{icon}</span>
                  <span>
                    {name}
                    <small>{detail}</small>
                  </span>
                  <span className="radio" />
                </button>
              );
            })}
            <details>
              <summary>Optisk anslutning?</summary>
              <button
                className="text-button"
                disabled={!ready}
                onClick={() => {
                  void command("output", "external_optical");
                }}
              >
                Välj optisk ljudutgång
              </button>
            </details>
          </article>
          <article className="channel-card" aria-label="Kanalkontroll">
            <p className="eyebrow">VAD VILL DU TITTA PÅ?</p>
            <h2>Byt kanal</h2>
            <div className="channel-buttons">
              <button
                className="secondary"
                disabled={!ready}
                onClick={() => {
                  void command("channel-down");
                }}
              >
                <span aria-hidden="true">−</span> Kanal bakåt
              </button>
              <button
                className="secondary"
                disabled={!ready}
                onClick={() => {
                  void command("channel-up");
                }}
              >
                <span aria-hidden="true">+</span> Kanal framåt
              </button>
            </div>
            <p className="channel-note">
              För TV:ns vanliga kanaler. Appar och externa TV-boxar styrs separat.
            </p>
          </article>
        </section>
      </div>
      <PowerControls tv={tv} busy={busy} onCommand={command} />
      <SourceControls tv={tv} busy={busy} onCommand={command} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <section className="setup">
        <button
          className="settings-toggle"
          onClick={() => {
            setSettings(!settings);
          }}
        >
          Anslutning & inställningar <span>{settings || !tv?.connected ? "−" : "+"}</span>
        </button>
        {(settings || !tv?.connected) && (
          <div className="setup-body">
            <h2>
              {tv?.pairing ? "Godkänn anslutningen på TV:n" : "Koppla ihop med din LG-TV"}
            </h2>
            <p>
              TV:n ska vara på och ansluten till hemnätverket. Godkänn frågan på
              TV-skärmen första gången.
            </p>
            <button
              disabled={busy}
              className="secondary"
              onClick={() => {
                void discover();
              }}
            >
              {busy ? "Arbetar…" : "Sök efter TV"}
            </button>
            {devices?.length === 0 && (
              <p>
                Ingen LG-TV hittades. Ange IP-adressen från TV:ns nätverksinställningar
                nedan. Kontrollera även att mobilstyrning/LG Connect Apps är aktiverat.
              </p>
            )}
            {devices?.map((device) => {
              return (
                <button
                  className="secondary"
                  key={device.host}
                  disabled={busy}
                  onClick={() => {
                    setHost(device.host);
                    void connect(device.host);
                  }}
                >
                  {device.name} · {device.host}
                </button>
              );
            })}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void connect(host);
              }}
            >
              <label htmlFor="host">TV:ns IP-adress</label>
              <div className="address-row">
                <input
                  id="host"
                  inputMode="decimal"
                  placeholder={tv?.host || "TV:ns IP-adress"}
                  value={host}
                  onChange={(event) => {
                    setHost(event.target.value);
                  }}
                  required
                />
                <button className="secondary" disabled={busy}>
                  Anslut
                </button>
              </div>
            </form>
            {tv?.host && (
              <p className="saved-host">
                Sparad TV: {tv.host} · {tv.model}
              </p>
            )}
          </div>
        )}
      </section>
      <footer>
        <span>En liten fjärrkontroll. Ett lugnare hem.</span>
        <span>{window.location.host}</span>
      </footer>
    </main>
  );
}
