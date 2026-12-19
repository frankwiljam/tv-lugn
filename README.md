# TV Lugn

Control an LG webOS television from a phone or laptop on the same network. The Swedish interface puts volume, mute and speaker selection up front, with channels, input switching and power controls close at hand.

The React and TypeScript client talks to a local Express service. The service handles SSDP discovery, pairing, webOS commands and Wake-on-LAN. No cloud account is required.

## Run locally

Use Node.js 22.12+ and npm. Turn on the TV and enable network control in its settings.

```sh
npm ci
npm run check
npm start
```

Open [the remote](http://127.0.0.1:3090), expand **Anslutning & inställningar**, discover the TV or enter its IPv4 address, then accept the pairing request on the TV. If multicast is blocked, enter the address manually.

## Network settings

| Variable | Default | Purpose |
| --- | --- | --- |
| `TV_NETWORK` | `192.168.1` | First three octets of the private /24 network containing the TV. Addresses ending in 2 through 254 are eligible, excluding the bind address. |
| `BIND_ADDRESS` | `127.0.0.1` | Use the server's private LAN IPv4 address to reach the remote from a phone. |
| `DATA_DIR` | `data` | Persistent directory for TV settings and pairing keys. Keep it private. |

For a Linux server on a trusted LAN, replace the example values with your own.

```sh
docker build -t tv-lugn .
docker run --rm --network host -v tv-lugn-data:/data \
  -e TV_NETWORK=192.168.1 -e BIND_ADDRESS=192.168.1.10 tv-lugn
```

On the phone, open the server address on port 3090. Anyone who can reach the service can operate the TV. There is no user login. Keep the port off the public internet and guest networks.

## Compatibility and tests

Available outputs, input switching and wake support vary by model. Wake-on-LAN requires a known MAC address, broadcast access and network standby support. Automatic address lookup relies on the Linux ARP table.

`npm run check` runs linting, formatting checks, Node tests, TypeScript checks and a Vite production build. Tests use simulated TV responses and local HTTP requests. Check pairing and power behaviour on your own hardware.
