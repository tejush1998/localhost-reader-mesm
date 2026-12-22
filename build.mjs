// Bundles src/ into dist/ (the folder to load as an unpacked extension in Brave/Chrome).
import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/mesm/v3/engine", { recursive: true });
mkdirSync("dist/mesm/v3/frontend", { recursive: true });
mkdirSync("dist/mesm/pv/engine", { recursive: true });

cpSync("static", "dist", { recursive: true });

for (const wasmFile of ["pdn.wasm", "pdn_r.wasm"]) {
  cpSync(`vendor/mesm/v3/engine/${wasmFile}`, `dist/mesm/v3/engine/${wasmFile}`);
  cpSync(`vendor/mesm/pv/engine/${wasmFile}`, `dist/mesm/pv/engine/${wasmFile}`);
}
for (const frontendAsset of ["us.plx2", "plx2_nn.wasm", "tokenizer.json"]) {
  cpSync(`vendor/mesm/v3/frontend/${frontendAsset}`, `dist/mesm/v3/frontend/${frontendAsset}`);
}

await build({
  entryPoints: {
    background: "src/background.js",
    offscreen: "src/offscreen.js",
    engine: "src/engine/worker.js",
  },
  bundle: true,
  format: "esm",
  platform: "browser",
  outdir: "dist",
  minify: true,
  legalComments: "linked",
  external: ["node:fs"],
  loader: { ".json": "json" },
  logLevel: "warning",
});

// Content scripts cannot be ES modules: build content.js as an IIFE.
await build({
  entryPoints: ["src/content.js"],
  bundle: true,
  format: "iife",
  outfile: "dist/content.js",
  minify: true,
  logLevel: "warning",
});

console.log("built dist/");
