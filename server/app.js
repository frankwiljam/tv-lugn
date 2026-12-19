import { bindAddress } from "./network.js";
import express from "express";
import { discover } from "./discovery.js";
export function createApp(tv) {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const host = req.headers.host?.split(":")[0];
    if (![bindAddress, "127.0.0.1", "localhost"].includes(host)) {
      res.status(403).json({ error: "Okänd adress." });
      return;
    }
    let originMismatch = false;
    if (req.headers.origin) {
      try {
        originMismatch = new URL(req.headers.origin).host !== req.headers.host;
      } catch {
        originMismatch = true;
      }
    }
    if (req.method !== "GET" && (originMismatch || req.headers["x-tv-control"] !== "1")) {
      res.status(403).json({ error: "Begäran måste komma från TV-sidan." });
      return;
    }
    next();
  });
  app.use(express.json({ limit: "2kb" }));
  app.get("/api/status", (_req, res) => {
    res.set("Cache-Control", "no-store").json(tv.state);
  });
  app.get("/api/discover", async (_req, res) => {
    res.json(await discover());
  });
  app.post("/api/connect", (req, res) => {
    try {
      tv.connect(req.body.host);
      res.json(tv.state);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });
  let busy = false;
  app.post("/api/command", async (req, res) => {
    if (busy) {
      res.status(409).json({ error: "Vänta tills TV:n har svarat." });
      return;
    }
    busy = true;
    try {
      res.json(await tv.command(req.body.action, req.body.value));
    } catch (error) {
      res.status(400).json({ error: error.message });
    } finally {
      busy = false;
    }
  });
  app.use(express.static("dist"));
  return app;
}
