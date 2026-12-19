import { lan, bindAddress } from "./network.js";
import dgram from "node:dgram";
export function validHost(host) {
  return (
    typeof host === "string" &&
    host.startsWith(lan + ".") &&
    /^[1-9][0-9]{0,2}$/.test(host.slice(lan.length + 1)) &&
    Number(host.split(".")[3]) > 1 &&
    Number(host.split(".")[3]) < 255 &&
    host !== bindAddress
  );
}
export function discover() {
  return new Promise((resolve) => {
    const socket = dgram.createSocket("udp4");
    const devices = new Map();
    const timer = setTimeout(() => {
      socket.close();
      resolve([...devices.values()]);
    }, 4000);
    socket.on("error", () => {
      clearTimeout(timer);
      socket.close();
      resolve([]);
    });
    socket.on("message", (buffer, remote) => {
      const message = buffer.toString();
      if (validHost(remote.address) && /webos|lge|lgtv|lg electronics/i.test(message)) {
        devices.set(remote.address, { host: remote.address, name: "LG webOS TV" });
      }
    });
    socket.bind(() => {
      socket.send(
        'M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: ssdp:all\r\n\r\n',
        1900,
        "239.255.255.250",
      );
    });
  });
}
