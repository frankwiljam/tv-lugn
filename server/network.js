import { isIPv4 } from "node:net";

export const lan = process.env.TV_NETWORK || "192.168.1";
export const bindAddress = process.env.BIND_ADDRESS || "127.0.0.1";

function isPrivate(address) {
  return (
    isIPv4(address) && /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(address)
  );
}

if (!isPrivate(lan + ".1")) {
  throw new Error("TV_NETWORK must be a private IPv4 /24 prefix, e.g. 192.168.1");
}
if (bindAddress !== "127.0.0.1" && !isPrivate(bindAddress)) {
  throw new Error("BIND_ADDRESS must be loopback or a private IPv4 address");
}
