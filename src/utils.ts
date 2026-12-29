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
    },
  });
};

export const makeS3 = () =>
  new S3Client({
    region: "eu-central-003",
    endpoint: "https://s3.eu-central-003.backblazeb2.com",
    credentials: {
      accessKeyId: env.B2_KEY_ID,
      secretAccessKey: env.B2_APPLICATION_KEY,
    },
  });

export default { escapeHtml, render, makeS3 };
