import workersLint from "@cloudflare/oxlint-config/vite-plus";
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [cloudflare()],
  environments: {
    client: {
      build: {
        rollupOptions: {
          input: ["src/css/style.css", "src/client.ts"],
          output: {
            entryFileNames: "static/[name].js",
            assetFileNames: "static/[name][extname]",
          },
        },
      },
    },
    ssr: {
      resolve: { mainFields: ["browser", "module", "main"] },
      optimizeDeps: {
        rolldownOptions: { resolve: { aliasFields: [["browser"]] } },
      },
    },
  },
  resolve: {
    alias: {
      "@aws-sdk/xml-builder": "@aws-sdk/xml-builder/dist-cjs/index.js",
    },
  },
  build: {
    minify: "oxc",
    cssMinify: "lightningcss",
  },
  lint: {
    extends: [workersLint],
    env: workersLint.env,
    ignorePatterns: workersLint.ignorePatterns,
    options: { typeAware: true, typeCheck: true },
    overrides: [
      {
        files: ["cloudflare.config.ts"],
        rules: { "import/no-namespace": "off" },
      },
      {
        files: ["src/**"],
        rules: {
          "no-console": ["error", { allow: ["log", "warn", "error"] }],
        },
      },
    ],
  },
});
