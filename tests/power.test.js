import test from "node:test";
import assert from "node:assert/strict";
import dgram from "node:dgram";
import { once } from "node:events";
import { TvController } from "../server/tv.js";
import { arpMac, magicPacket, normalizeMac, powerState, wake } from "../server/power.js";
test("power-off sends exactly one mocked LG command without audio reads or optimistic state", async () => {
  const tv = Object.create(TvController.prototype);
  tv.state = { connected: true, power: "on" };
  const calls = [];
  tv.request = async (uri) => {
    calls.push(uri);
    return { returnValue: true };
  };
  await tv.command("power-off");
  assert.deepEqual(calls, ["ssap://system/turnOff"]);
  assert.equal(tv.state.power, "on");
  tv.request = async () => {
    throw new Error("rejected");
  };
  await assert.rejects(tv.command("power-off"), /rejected/);
});
test("wake works offline and never invents an on state", async () => {
  const tv = Object.create(TvController.prototype);
  tv.state = { connected: false, power: "unknown" };
  let count = 0;
  tv.wake = async () => {
    count++;
  };
  await tv.command("power-on");
  assert.equal(count, 1);
  assert.equal(tv.state.connected, false);
  assert.equal(tv.state.power, "unknown");
  tv.wake = async () => {
    throw new Error("send failed");
  };
  await assert.rejects(tv.command("power-on"), /send failed/);
});
test("power state follows reports, invalidates on disconnect and on failed reads", async () => {
  assert.equal(powerState({ state: "Active" }), "on");
  assert.equal(powerState({ state: "Active", processing: "Power Off" }), "standby");
  assert.equal(powerState({ state: "Screen Off" }), "screen-off");
  assert.equal(powerState({ state: "Suspend" }), "off");
  assert.equal(powerState({ state: "unexpected" }), "unknown");
  const tv = Object.create(TvController.prototype);
  tv.state = { connected: true, power: "on", volume: 10 };
  tv.request = async () => {
    throw new Error("timeout");
  };
  await tv.refreshPower();
  assert.equal(tv.state.power, "unknown");
  tv.recordPower({ state: "Active" });
  assert.ok(tv.state.powerCheckedAt);
  tv.markUnavailable();
  assert.equal(tv.state.connected, false);
  assert.equal(tv.state.power, "unknown");
  assert.equal(tv.state.volume, null);
});
test("MAC discovery matches only the configured host and completed ARP entries", () => {
  const table =
    "192.168.1.20 0x1 0x2 02:00:00:00:00:06 * eth0\n192.168.1.21 0x1 0x0 02:00:00:00:00:07 * eth0";
  assert.equal(arpMac("192.168.1.20", table), "02:00:00:00:00:06");
  assert.equal(arpMac("192.168.1.21", table), null);
  for (const mac of [null, "invalid", "ff:ff:ff:ff:ff:ff", "00:00:00:00:00:00"]) {
    assert.equal(normalizeMac(mac), null);
    assert.throws(() => {
      magicPacket(mac);
    });
  }
});
test("Wake-on-LAN sends exact 102-byte magic packet to a local test receiver", async () => {
  const receiver = dgram.createSocket("udp4");
  receiver.bind(0, "127.0.0.1");
  await once(receiver, "listening");
  try {
    const received = once(receiver, "message", { signal: AbortSignal.timeout(2000) });
    await wake("02:11:22:33:44:55", {
      address: "127.0.0.1",
      port: receiver.address().port,
    });
    const [packet] = await received;
    assert.equal(packet.length, 102);
    assert.equal(packet.subarray(0, 6).toString("hex"), "ffffffffffff");
    assert.equal(packet.subarray(6).toString("hex"), "021122334455".repeat(16));
  } finally {
    receiver.close();
  }
});
