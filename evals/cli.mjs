// Loads the TypeScript of the evaluation through the Vite that Vitest brings along.
import { fileURLToPath } from "node:url";
import { createViteServer } from "vitest/node";

const root = fileURLToPath(new URL(".", import.meta.url));
const server = await createViteServer({
  root, configFile: false, appType: "custom", logLevel: "error", server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
});
try {
  const { main } = await server.ssrLoadModule("/lib/cli.ts");
  console.log(main(root, process.argv.slice(2)));
} catch (cause) {
  console.error(cause instanceof Error ? cause.message : cause);
  process.exitCode = 1;
} finally {
  await server.close();
}
