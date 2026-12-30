import { S3Client } from "@aws-sdk/client-s3";
import { env } from "cloudflare:workers";
import type { Child } from "hono/jsx";

import { Layout } from "./pages/layout";

export const escapeHtml = (value: string) =>
  String(value).replaceAll(
    /[&<>"']/g,
    (character) =>
      (
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }) as Record<string, string>
      )[character],
  );

export const render = async (page: Child, status = 200, head?: Child) => {
  const html = await Promise.resolve(
    Layout({ children: page, head }).toString(),
  );
  return new Response(`<!doctype html>${html}`, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
};

export const makeS3 = () =>
  new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });

export default { escapeHtml, render, makeS3 };
