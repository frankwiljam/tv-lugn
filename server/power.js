import { lan } from "./network.js";
import dgram from "node:dgram";
export const powerUri = "ssap://com.webos.service.tvpower/power/getPowerState";
export function normalizeMac(value) {
  if (typeof value !== "string" || !/^([\da-f]{2}:){5}[\da-f]{2}$/i.test(value)) {
    return null;
  }
  if (value === "00:00:00:00:00:00" || parseInt(value.slice(0, 2), 16) & 1) {
    return null;
  }
  return value.toLowerCase();
}
export function powerState(response) {
  if (/power off|active standby|suspend/i.test(response?.processing || "")) {
    return "standby";
  }
  return (
    {
      Active: "on",
      "Active Standby": "standby",
      Suspend: "off",
      "Power Off": "off",
      "Screen Off": "screen-off",
      "Screen Saver": "on",
    }[response?.state] || "unknown"
  );
}
export function arpMac(host, table) {
  const row = table
    .split("\n")
    .map((line) => {
      return line.trim().split(/\s+/);
    })
    .find((fields) => {
      return fields[0] === host && Number(fields[2]) & 2;
    });
  return normalizeMac(row?.[3]);
}
export function magicPacket(mac) {
  const normalized = normalizeMac(mac);
  if (!normalized) {
    throw new Error("TV:ns MAC-adress saknas eller är ogiltig.");
  }
  const address = Buffer.from(normalized.replaceAll(":", ""), "hex");
  return Buffer.concat([Buffer.alloc(6, 255), ...Array(16).fill(address)]);
}
export function wake(mac, { address = `${lan}.255`, port = 9 } = {}) {
  const packet = magicPacket(mac);
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket("udp4");
    let done = false;
    const finish = (error) => {
      if (done) {
        return;
      }
      done = true;
      clearTimeout(timer);
      socket.close();
      if (error) {
        reject(new Error("Kunde inte skicka väckningspaketet."));
      } else {
        resolve();
      }
    };
    const timer = setTimeout(() => {
      finish(new Error("timeout"));
    }, 3000);
    socket.on("error", finish);
    socket.bind(() => {
      try {
        socket.setBroadcast(true);
      } catch (error) {
        finish(error);
        return;
      }
      socket.send(packet, port, address, finish);
    });
  });
}
