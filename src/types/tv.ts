export interface TvInput {
  id: string;
  name: string;
  appId: string;
  connected: boolean;
}
export interface TvState {
  power: "on" | "off" | "standby" | "screen-off" | "unknown";
  powerCheckedAt: string | null;
  mac: string | null;
  powerMessage: string | null;
  inputs: TvInput[];
  inputsLoaded: boolean;
  inputsError: string | null;
  activeAppId: string | null;
  connected: boolean;
  pairing: boolean;
  host: string;
  volume: number | null;
  muted: boolean | null;
  output: string | null;
  model: string;
}
export interface Device {
  host: string;
  name: string;
}
