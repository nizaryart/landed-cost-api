import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { DEV_PORT } from "./utils/constants.js";

serve({ fetch: app.fetch, port: DEV_PORT }, (info) => {
  console.log(`Landed Cost API running on http://localhost:${info.port}`);
});
