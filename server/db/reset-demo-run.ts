/** `npm run demo:reset -- <handle>`: wipe a demo account's games (see reset-demo.ts). */

import "dotenv/config";
import { client } from "./index";
import { resetDemoPlayer } from "./reset-demo";

const handle = process.argv[2]?.replace(/^@/, "");
if (!handle) {
  console.error("Usage: npm run demo:reset -- <demo handle>");
  process.exit(1);
}

resetDemoPlayer(handle)
  .then(async ({ plays, guesses }) => {
    console.log(
      `Reset @${handle}: removed ${plays} plays and ${guesses} guesses. Ready for the next visitor.`,
    );
    await client.end();
  })
  .catch(async (err) => {
    console.error(err instanceof Error ? err.message : err);
    await client.end();
    process.exit(1);
  });
