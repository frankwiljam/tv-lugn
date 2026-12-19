import type { TvState } from "../types/tv";
export function powerLabel(tv: TvState | null) {
  if (!tv) {
    return "Ingen serverkontakt";
  }
  if (tv.pairing) {
    return "Väntar på parkoppling";
  }
  if (!tv.connected) {
    return "TV:n kan inte nås";
  }
  return (
    {
      on: "TV:n är på",
      off: "TV:n är av",
      standby: "TV:n är i standby",
      "screen-off": "Skärmen är av",
      unknown: "Strömläge okänt",
    }[tv.power] || "Strömläge okänt"
  );
}
export function PowerControls({
  tv,
  busy,
  onCommand,
}: {
  tv: TvState | null;
  busy: boolean;
  onCommand: (action: string) => Promise<void>;
}) {
  return (
    <section className="source-card" aria-label="TV:ns ström">
      <p className="eyebrow">PÅ ELLER AV</p>
      <h2>TV:ns ström</h2>
      <p className="output-status" role="status">
        {powerLabel(tv)}
      </p>
      <div className="channel-buttons">
        <button
          className="secondary"
          disabled={busy || !tv?.mac}
          onClick={() => {
            void onCommand("power-on");
          }}
        >
          Starta TV:n
        </button>
        <button
          className="secondary"
          disabled={busy || !tv?.connected}
          onClick={() => {
            void onCommand("power-off");
          }}
        >
          Stäng av TV:n
        </button>
      </div>
      <p className="channel-note">
        {!tv?.connected
          ? "TV:n kan vara avstängd eller sakna nätverkskontakt. Strömläget kan inte bekräftas förrän den svarar."
          : "Status hämtas direkt från TV:n."}
      </p>
      {tv?.powerMessage && (
        <p className="channel-note" role="status">
          {tv.powerMessage}
        </p>
      )}
      <details>
        <summary>Start via nätverket</summary>
        <p className="channel-note">
          {tv?.mac
            ? `Identifierad MAC-adress: ${tv.mac}.`
            : "MAC-adressen identifieras när TV:n är ansluten."}{" "}
          Aktivera TV:ns inställning för att starta via Wi-Fi eller mobil om den inte
          vaknar. TV:n behöver ha ström och nätverksanslutning.
        </p>
      </details>
    </section>
  );
}
