const { spawnSync } = require("node:child_process");
const path = require("node:path");

if (process.platform === "win32" && !process.env.NEXT_TEST_WASM_DIR) {
  process.env.NEXT_TEST_WASM_DIR = path.dirname(require.resolve("@next/swc-wasm-nodejs"));
}

const nextCli = require.resolve("next/dist/bin/next");
const result = spawnSync(process.execPath, [nextCli, ...process.argv.slice(2)], {
  env: process.env,
  stdio: "inherit",
});

if (result.error) {
  console.error("Could not start Next.js:", result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);
