import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "bracketfish",
    compatibilityDate: "2026-09-22",
    entrypoint,
    assets: {
      runWorkerFirst: true,
    },
    cache: {
      enabled: true,
    },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({
        id: "d0114b2d-b1a3-4105-bd1f-9f179b1349b7",
      }),
      RL: bindings.rateLimit({
        namespace: "1",
        simple: {
          limit: 64,
          period: 10,
        },
      }),
      S3_REGION: bindings.secret(),
      S3_ENDPOINT: bindings.secret(),
      S3_ACCESS_KEY_ID: bindings.secret(),
      S3_SECRET_ACCESS_KEY: bindings.secret(),
    },
    observability: {
      enabled: false,
      logs: {
        enabled: false,
      },
      traces: {
        enabled: false,
      },
    },
  },
});
