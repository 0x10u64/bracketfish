import { S3Client } from "@aws-sdk/client-s3";
import { env } from "cloudflare:workers";

import headerComponent from "../components/header.html?raw";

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

export const serveHtml = (content: string) => {
  return new Response(content.replaceAll("{header}", headerComponent), {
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

export default { escapeHtml, serveHtml, makeS3 };
