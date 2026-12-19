import { bindAddress } from "./network.js";
import { createApp } from "./app.js";
import { TvController } from "./tv.js";
process.umask(0o077);
createApp(new TvController(process.env.DATA_DIR || "data")).listen(
  3090,
  bindAddress,
  () => {
    console.log("TV control listening on port 3090");
  },
);
