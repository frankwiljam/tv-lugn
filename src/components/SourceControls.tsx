import type { TvState } from "../types/tv";
interface Props {
  tv: TvState | null;
  busy: boolean;
  onCommand: (action: string, value?: unknown) => Promise<void>;
}
export function SourceControls({ tv, busy, onCommand }: Props) {
  const ready = Boolean(tv?.connected) && !busy;
  const inputs = tv?.inputs ?? [];
  const liveTv = tv?.activeAppId === "com.webos.app.livetv";
  const activeInput = inputs.find((input) => {
    return input.appId === tv?.activeAppId;
  });
  return (
    <section className="source-card" aria-label="Källor">
      <p className="eyebrow">DIREKT TILL DET DU VILL SE</p>
      <h2>Välj källa</h2>
      <p className="output-status">
        Nu:{" "}
        {tv?.connected
          ? liveTv
            ? "Vanlig TV"
            : (activeInput?.name ?? "Annan app eller okänd källa")
          : "inte tillgängligt"}
      </p>
      <div className="source-buttons">
        <button
          className="source-button"
          aria-pressed={Boolean(tv?.connected && liveTv)}
          disabled={!ready}
          onClick={() => {
            void onCommand("live-tv");
          }}
        >
          <span>Vanlig TV</span>
          <small>TV-kanaler</small>
        </button>
        {inputs.map((input) => {
          return (
            <button
              key={input.id}
              className="source-button"
              aria-pressed={Boolean(tv?.connected && tv.activeAppId === input.appId)}
              disabled={!ready}
              onClick={() => {
                void onCommand("input", input.id);
              }}
            >
              <span>{input.name}</span>
              <small>
                {input.id.replaceAll("_", " ")}
                {!input.connected ? " · Ingen anslutning" : ""}
              </small>
            </button>
          );
        })}
      </div>
      {tv?.connected && !tv.inputsLoaded && (
        <p className="channel-note" role="status">
          Hämtar källor från TV:n…
        </p>
      )}
      {tv?.connected && tv.inputsError && (
        <p className="channel-note" role="status">
          {tv.inputsError}
        </p>
      )}
      {tv?.connected && tv.inputsLoaded && !tv.inputsError && inputs.length === 0 && (
        <p className="channel-note">TV:n rapporterar inga externa källor.</p>
      )}
    </section>
  );
}
