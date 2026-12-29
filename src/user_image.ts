import { GetObjectCommand } from "@aws-sdk/client-s3";
import { makeS3 } from "./utils";

export default async (request: Request) => {
  if (request.method !== "GET") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET" },
    });
  }

  const pathname = new URL(request.url).pathname.split("/");
  if (pathname.length !== 3) {
    return new Response("Not Found", { status: 404 });
  }

  let name;
  try {
    name = decodeURIComponent(pathname[2]);
  } catch {
    return new Response("Not Found", { status: 404 });
  }

  if (!name || name.includes("/") || name.includes("..")) {
    return new Response("Not Found", { status: 404 });
  }

  try {
    const obj = await makeS3().send(
      new GetObjectCommand({ Bucket: "bracketfish", Key: `${name}` }),
    );

    if (obj.Body === undefined) {
      return new Response("Internal Server Error", { status: 500 });
    }

    return new Response(obj.Body.transformToWebStream(), {
      headers: {
        "Content-Type": obj.ContentType ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "NoSuchKey") {
      return new Response("Not Found", { status: 404 });
    }

    return new Response("Internal Server Error", { status: 500 });
  }
};
