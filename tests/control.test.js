import test from "node:test";
import http from "node:http";
import assert from "node:assert/strict";
import { createApp } from "../server/app.js";
import { TvController } from "../server/tv.js";
import { validHost } from "../server/discovery.js";
test("only local TV addresses are accepted", () => {
  for (const host of [
    "example.com",
    "127.0.0.1",
    "192.168.1.0",
    "192.168.1.999",
    "192.168.1.1",
    "192.168.1.2/path",
  ]) {
    assert.equal(validHost(host), false);
  }
  assert.equal(validHost("192.168.1.60"), true);
});
test("reject invalid commands before contacting TV", async () => {
  const tv = Object.create(TvController.prototype);
  tv.request = () => {
    throw new Error("must not contact TV");
  };
  for (const [action, value] of [
    ["output", "unknown"],
    ["volume", 101],
    ["volume", -1],
    ["volume", "10"],
    ["mute", "false"],
    ["power", true],
  ]) {
    await assert.rejects(tv.command(action, value), (error) => {
      return !error.message.includes("must not");
    });
  }
});
test("output command uses adapter endpoint and reads actual TV state", async () => {
  const tv = Object.create(TvController.prototype);
  tv.state = {};
  const calls = [];
  tv.request = async (uri, payload) => {
    calls.push({ uri, payload });
    if (uri.endsWith("getVolume")) {
      return { volumeStatus: { volume: 8, muteStatus: false } };
    }
    if (uri.endsWith("getSoundOutput")) {
      return { soundOutput: "tv_speaker" };
    }
    return { returnValue: true };
  };
  await tv.command("output", "tv_speaker");
  assert.deepEqual(calls[0], {
    uri: "ssap://com.webos.service.apiadapter/audio/changeSoundOutput",
    payload: { output: "tv_speaker" },
  });
  assert.equal(tv.state.volume, 8);
  assert.equal(tv.state.output, "tv_speaker");
});
test("HTTP rejects cross-origin commands and unrecognized hosts", async () => {
  let count = 0;
  const app = createApp({
    state: { connected: false },
    command: async () => {
      count++;
      return {};
    },
  });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => {
    server.once("listening", resolve);
  });
  const url = `http://127.0.0.1:${server.address().port}/api/command`;
  try {
    assert.equal((await fetch(url, { method: "POST" })).status, 403);
    assert.equal(
      (
        await fetch(url, {
          method: "POST",
          headers: { "X-TV-Control": "1", Origin: "http://attacker.example" },
        })
      ).status,
      403,
    );
    assert.equal(
      await new Promise((resolve) => {
        http.get(url, { headers: { Host: "attacker.example" } }, (response) => {
          response.resume();
          resolve(response.statusCode);
        });
      }),
      403,
    );
    assert.equal(
      (
        await fetch(url, {
          method: "POST",
          headers: { "X-TV-Control": "1", "Content-Type": "application/json" },
          body: JSON.stringify({ action: "down" }),
        })
      ).status,
      200,
    );
    assert.equal(count, 1);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => {
      server.close(resolve);
    });
  }
});

test("volume-up reads back the TV's volume", async () => {
  const tv = Object.create(TvController.prototype);
  tv.state = { volume: 8 };
  const calls = [];
  tv.request = async (uri) => {
    calls.push(uri);
    if (uri.endsWith("getVolume")) {
      return { volume: 9, muted: false };
    }
    if (uri.endsWith("getSoundOutput")) {
      return { soundOutput: "tv_speaker" };
    }
    return { returnValue: true };
  };
  await tv.command("up");
  assert.equal(calls[0], "ssap://audio/volumeUp");
  assert.equal(tv.state.volume, 9);
});
test("channel controls send once and surface unavailable tuner errors", async () => {
  const tv = Object.create(TvController.prototype);
  tv.state = { connected: true };
  const calls = [];
  tv.request = async (uri) => {
    calls.push(uri);
    return { returnValue: true };
  };
  await tv.command("channel-up");
  await tv.command("channel-down");
  assert.deepEqual(calls, ["ssap://tv/channelUp", "ssap://tv/channelDown"]);
  tv.request = async () => {
    throw new Error("not available");
  };
  await assert.rejects(tv.command("channel-up"), /Välj vanlig TV/);
});

test("source selection validates discovered IDs and highlights only reported state", async () => {
  const tv = Object.create(TvController.prototype);
  tv.state = {
    inputs: [{ id: "HDMI_1", appId: "com.webos.app.hdmi1" }],
    activeAppId: "com.webos.app.livetv",
  };
  const calls = [];
  tv.request = async (uri, payload) => {
    calls.push({ uri, payload });
    if (uri.includes("getForegroundAppInfo")) {
      return { appId: "com.webos.app.livetv" };
    }
    return { returnValue: true };
  };
  await assert.rejects(tv.command("input", "HDMI_99"), /Källan finns inte/);
  assert.equal(calls.length, 0);
  await tv.command("input", "HDMI_1");
  assert.deepEqual(calls[0], {
    uri: "ssap://tv/switchInput",
    payload: { inputId: "HDMI_1" },
  });
  assert.equal(tv.state.activeAppId, "com.webos.app.livetv");
  calls.length = 0;
  await tv.command("live-tv");
  assert.deepEqual(calls[0], {
    uri: "ssap://system.launcher/launch",
    payload: { id: "com.webos.app.livetv" },
  });
  tv.request = async () => {
    throw new Error("TV rejected input");
  };
  await assert.rejects(tv.command("input", "HDMI_1"), /TV rejected input/);
});
test("source list keeps TV labels and discards malformed records", async () => {
  const { normalizeInputs } = await import("../server/inputs.js");
  assert.deepEqual(normalizeInputs(null), []);
  assert.deepEqual(
    normalizeInputs([
      null,
      {},
      {
        id: "HDMI_1",
        appId: "hdmi1",
        label: "PS4 Spelkonsol",
        connected: true,
        icon: "private-url",
      },
    ]),
    [{ id: "HDMI_1", appId: "hdmi1", name: "PS4 Spelkonsol", connected: true }],
  );
});
