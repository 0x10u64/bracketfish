import indexRoute from "./index";
import postsRoute from "./api/posts";
import userImageRoute from "./user_image";

import { serveHtml } from "./utils";

import infoPage from "../pages/info.html?raw";
import rulesPage from "../pages/rules.html?raw";
import notFoundPage from "../pages/404.html?raw";

import { env } from "cloudflare:workers";

const routes: Record<string, (request: Request) => Promise<Response>> = {
  "/": indexRoute,
  "/info": async () => serveHtml(infoPage),
  "/rules": async () => serveHtml(rulesPage),
  "/api/posts": postsRoute,
  "/user_image": userImageRoute,
};

export default {
  async fetch(request): Promise<Response> {
    const clientIp = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const { success: rlSuccess } = await env.RL.limit({ key: clientIp });
    if (!rlSuccess) {
      return new Response(null, { status: 429 });
    }

    const url = new URL(request.url);

    const route =
      routes[url.pathname] ||
      (url.pathname.startsWith("/thread/") ? routes["/"] : null) ||
      (url.pathname.startsWith("/user_image/") ? routes["/user_image"] : null);

    if (route) {
      return route(request);
    }

    /** @type {Response} */
    const assetResponse = await env.ASSETS.fetch(request);

    if (assetResponse.status === 404) {
      return serveHtml(notFoundPage);
    }

    return assetResponse;
  },
} satisfies ExportedHandler;
