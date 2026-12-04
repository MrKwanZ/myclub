import "reflect-metadata";
import "./env";
import { ensureAdministrator } from "./adminSeed";
import { createApp } from "./create-app";

const port = Number(process.env.PORT ?? 4000);

async function main() {
  await ensureAdministrator();
  const app = await createApp();
  await app.listen(port, "0.0.0.0");
  console.log(`MyClub API listening on http://localhost:${port}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
