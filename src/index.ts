import indexRoute from "./pages/index";
import { Info } from "./pages/info";
import { Rules } from "./pages/rules";
import { NotFound } from "./pages/404";
import postsRoute from "./api/posts";
import userImageRoute from "./user_image";

import { render } from "./utils";

import { env } from "cloudflare:workers";

const routes: Record<string, (request: Request) => Promise<Response>> = {
  "/": indexRoute,
  "/info": async () => render(Info()),
  "/rules": async () => render(Rules()),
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
      return render(NotFound(), 404);
    }

    return assetResponse;
  },
} satisfies ExportedHandler;
