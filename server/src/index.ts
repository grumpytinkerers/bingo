import { createApp } from "./app.js";
import { initDb } from "./lib/db.js";

const port = Number(process.env.PORT || 3000);
const dbPath = process.env.DB_PATH || "/data/bingo.db";

if (!process.env.SESSION_SECRET) {
  console.error("SESSION_SECRET is required");
  process.exit(1);
}

initDb(dbPath);
const app = createApp();

app.listen(port, "0.0.0.0", () => {
  console.log(`bingo listening on ${port}`);
});
