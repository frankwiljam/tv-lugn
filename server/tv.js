import LGTV from "lgtv2";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { validHost } from "./discovery.js";
import { normalizeInputs, liveTvAppId, foregroundUri } from "./inputs.js";
import { arpMac, normalizeMac, powerState, powerUri, wake } from "./power.js";
const outputUri = "ssap://com.webos.service.apiadapter/audio/";
export class TvController {
  constructor(directory) {
    this.directory = directory;
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    this.state = {
      power: "unknown",
      powerCheckedAt: null,
      mac: null,
      powerMessage: null,
      connected: false,
      pairing: false,
      host: "",
      volume: null,
      muted: null,
      output: null,
      inputs: [],
      inputsError: null,
      inputsLoaded: false,
      activeAppId: null,
      model: "LG webOS TV",
    };
    this.config = {};
    try {
      this.config = JSON.parse(readFileSync(`${directory}/config.json`, "utf8"));
      const { host } = this.config;
      if (validHost(host)) {
        this.connect(host);
      }
    } catch {
      /* First run has no saved TV. */
    }
  }
  connect(host) {
    if (!validHost(host)) {
      throw new Error("Ange TV:ns IP-adress på hemnätverket.");
    }
    clearInterval(this.powerTimer);
    const old = this.client;
    this.client = null;
    if (old) {
      old.disconnect();
    }
    this.state = {
      ...this.state,
      power: "unknown",
      powerCheckedAt: null,
      mac: null,
      powerMessage: null,
      connected: false,
      pairing: false,
      host,
      volume: null,
      muted: null,
      output: null,
      inputs: [],
      inputsError: null,
      inputsLoaded: false,
      activeAppId: null,
    };
    this.state.mac = this.config.host === host ? normalizeMac(this.config.mac) : null;
    this.config = { ...this.config, host, mac: this.state.mac };
    this.saveConfig();
    const client = new LGTV({
      host,
      keyFile: `${this.directory}/key-${host}`,
      timeout: 8000,
      reconnect: 5000,
    });
    this.client = client;
    client.on("error", () => {
      if (this.client === client) {
        this.markUnavailable();
        this.state.pairing = false;
      }
    });
    client.on("close", () => {
      if (this.client === client) {
        this.markUnavailable();
        this.state.volume = null;
      }
    });
    client.on("prompt", () => {
      if (this.client === client) {
        this.state.pairing = true;
      }
    });
    client.on("connect", () => {
      if (this.client !== client) {
        return;
      }
      this.state.connected = true;
      this.state.pairing = false;
      void this.learnMac(client);
      void this.refreshPower();
      this.powerTimer = setInterval(() => {
        void this.refreshPower();
      }, 10000);
      this.powerTimer.unref();
      client.subscribe(powerUri, (error, response) => {
        if (this.client === client && !error) {
          this.recordPower(response);
        }
      });
      client.subscribe("ssap://audio/getVolume", (error, response) => {
        if (error || this.client !== client) {
          return;
        }
        const info = response.volumeStatus || response;
        this.state.volume = info.volume ?? null;
        this.state.muted = info.muteStatus ?? info.muted ?? null;
      });
      client.subscribe(`${outputUri}getSoundOutput`, (error, response) => {
        if (!error && this.client === client) {
          this.state.output = response.soundOutput;
        }
      });
      client.subscribe("ssap://tv/getExternalInputList", (error, response) => {
        if (this.client !== client) {
          return;
        }
        this.state.inputsLoaded = true;
        this.state.inputsError =
          error || !Array.isArray(response?.devices)
            ? "Kunde inte läsa TV:ns källor. Försök ansluta igen under inställningar."
            : null;
        this.state.inputs = normalizeInputs(error ? null : response?.devices);
      });
      client.subscribe(foregroundUri, (error, response) => {
        if (this.client === client) {
          this.state.activeAppId = error ? null : (response?.appId ?? null);
        }
      });
      client.request("ssap://system/getSystemInfo", (error, response) => {
        if (!error && this.client === client) {
          this.state.model = response.modelName || "LG webOS TV";
        }
      });
    });
  }
  saveConfig() {
    writeFileSync(`${this.directory}/config.json`, JSON.stringify(this.config), {
      mode: 0o600,
    });
  }
  markUnavailable() {
    clearInterval(this.powerTimer);
    this.state.connected = false;
    this.state.power = "unknown";
    this.state.powerCheckedAt = null;
    this.state.volume = null;
    this.state.muted = null;
    this.state.output = null;
    this.state.activeAppId = null;
  }
  recordPower(response) {
    this.state.power = powerState(response);
    this.state.powerCheckedAt = new Date().toISOString();
  }
  async refreshPower() {
    const client = this.client;
    try {
      const response = await this.request(powerUri);
      if (this.client === client) {
        this.recordPower(response);
      }
    } catch {
      if (this.client === client) {
        this.state.power = "unknown";
        this.state.powerCheckedAt = null;
      }
    }
  }
  async learnMac(client) {
    let mac;
    try {
      mac = arpMac(this.state.host, readFileSync("/proc/net/arp", "utf8"));
    } catch {
      /* No neighbor table on this platform. */
    }
    if (!mac) {
      try {
        const info = await this.request(
          "ssap://com.webos.service.connectionmanager/getinfo",
        );
        mac =
          normalizeMac(info.wifiInfo?.macAddress) ||
          normalizeMac(info.wiredInfo?.macAddress);
      } catch {
        /* Keep the previously discovered MAC while offline. */
      }
    }
    if (mac && this.client === client) {
      this.state.mac = mac;
      this.config.mac = mac;
      this.saveConfig();
    }
  }
  wake() {
    return wake(this.state.mac);
  }
  request(uri, payload = {}) {
    if (!this.state.connected) {
      return Promise.reject(
        new Error("TV:n är inte ansluten. Kontrollera att den är påslagen."),
      );
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(
          new Error(
            "TV:n svarade inte i tid. Kontrollera status innan du försöker igen.",
          ),
        );
      }, 8000);
      this.client.request(uri, payload, (error, response) => {
        clearTimeout(timer);
        if (error || response?.returnValue === false) {
          reject(new Error("TV:n kunde inte utföra kommandot i det aktuella läget."));
        } else {
          resolve(response);
        }
      });
    });
  }
  async refreshActiveInput() {
    const client = this.client;
    try {
      const response = await this.request(foregroundUri);
      if (client === this.client) {
        this.state.activeAppId = response.appId ?? null;
      }
    } catch {
      if (client === this.client) {
        this.state.activeAppId = null;
      }
    }
  }
  async command(action, value) {
    switch (action) {
      case "power-off":
        await this.request("ssap://system/turnOff");
        this.state.powerMessage = "Avstängning begärd. Status uppdateras från TV:n.";
        return this.state;
      case "power-on":
        await this.wake();
        this.state.powerMessage = "Väckningspaket skickat. Väntar på kontakt med TV:n.";
        return this.state;
      case "down":
        await this.request("ssap://audio/volumeDown");
        break;
      case "up":
        await this.request("ssap://audio/volumeUp");
        break;
      case "channel-up":
      case "channel-down":
        try {
          await this.request(
            action === "channel-up" ? "ssap://tv/channelUp" : "ssap://tv/channelDown",
          );
        } catch {
          throw new Error(
            "Kunde inte byta kanal. Välj vanlig TV på TV:n och försök igen. Appar och externa TV-boxar styrs separat.",
          );
        }
        return this.state;
      case "input":
        if (
          typeof value !== "string" ||
          !this.state.inputs.some((input) => {
            return input.id === value;
          })
        ) {
          throw new Error("Källan finns inte i TV:ns lista.");
        }
        await this.request("ssap://tv/switchInput", { inputId: value });
        await this.refreshActiveInput();
        return this.state;
      case "live-tv":
        await this.request("ssap://system.launcher/launch", { id: liveTvAppId });
        await this.refreshActiveInput();
        return this.state;
      case "mute":
        if (typeof value !== "boolean") {
          throw new Error("Ogiltigt ljudläge.");
        }
        await this.request("ssap://audio/setMute", { mute: value });
        break;
      case "volume":
        if (!Number.isInteger(value) || value < 0 || value > 100) {
          throw new Error("Volymen ska vara 0–100.");
        }
        await this.request("ssap://audio/setVolume", { volume: value });
        break;
      case "output":
        if (!["tv_speaker", "external_arc", "external_optical"].includes(value)) {
          throw new Error("Ogiltig ljudutgång.");
        }
        await this.request(`${outputUri}changeSoundOutput`, { output: value });
        break;
      default:
        throw new Error("Okänt kommando.");
    }
    // Read back actual state; never report an optimistic device state.
    const results = await Promise.allSettled([
      this.request("ssap://audio/getVolume"),
      this.request(`${outputUri}getSoundOutput`),
    ]);
    if (results[0].status === "fulfilled") {
      const v = results[0].value.volumeStatus || results[0].value;
      this.state.volume = v.volume ?? null;
      this.state.muted = v.muteStatus ?? v.muted ?? null;
    }
    if (results[1].status === "fulfilled") {
      this.state.output = results[1].value.soundOutput;
    }
    return this.state;
  }
}
