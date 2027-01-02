import { randomUUID } from "node:crypto";

import { PutObjectCommand } from "@aws-sdk/client-s3";
import { PhotonImage, resize, SamplingFilter } from "@cf-wasm/photon/workerd";

import { makeS3 } from "../utils";
import { env } from "cloudflare:workers";

export type PostRow = {
  id: string;
  threadId: string | null;
  name: string;
  tripcode: string | null;
  content: string;
  fileName: string | null;
  createdAt: string;
  updatedAt: string | null;
  replyCount: number | null;
  imageCount: number | null;
};

export type Post = PostRow & {
  fileUrl: string | null;
  fileThumbnailUrl: string | null;
};

export default async (request: Request) => {
  try {
    await env.DB.prepare(
      `
      CREATE TABLE IF NOT EXISTS posts (
        id TEXT PRIMARY KEY,
        thread_id TEXT,
        name TEXT,
        tripcode TEXT,
        content TEXT,
        file_name TEXT,
        created_at TEXT,
        updated_at TEXT
      )
    `,
    ).run();
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "DB init error",
      },
      { status: 500 },
    );
  }

  const s3 = makeS3();

  if (request.method === "GET") {
    try {
      const threadId = new URL(request.url).searchParams.get("thread");

      const columns = `
      id, thread_id as threadId,
      name, tripcode, content,
      file_name as fileName,
      created_at as createdAt,
      CASE WHEN thread_id is NULL THEN updated_at END as updatedAt,
      CASE WHEN thread_id IS NULL THEN
      (SELECT COUNT(*) FROM posts replies
        WHERE replies.thread_id = posts.id)
      END as replyCount,
      CASE WHEN thread_id IS NULL THEN
      (SELECT COUNT(*) FROM posts replies
        WHERE replies.thread_id = posts.id
        AND replies.file_name IS NOT NULL)
      END as imageCount
    `;

      const query = threadId
        ? {
            sql: `
            SELECT ${columns} FROM posts
            WHERE id = ? OR thread_id = ?
            ORDER BY CASE WHEN id = ? THEN 0 ELSE 1 END, created_at ASC
          `,
            bindings: [threadId, threadId, threadId],
          }
        : {
            sql: `
            SELECT ${columns} FROM posts
            WHERE thread_id IS NULL
            ORDER BY updated_at DESC
          `,
            bindings: [],
          };

      const { results } = await env.DB.prepare(query.sql)
        .bind(...query.bindings)
        .all<PostRow>();

      const posts = await Promise.all(
        results.map(async (post): Promise<Post> => {
          return {
            ...post,
            fileUrl: post.fileName
              ? `/user_image/${encodeURIComponent(post.fileName)}`
              : null,
            fileThumbnailUrl: post.fileName
              ? `/user_image/${encodeURIComponent(post.fileName.replace(/\.[^.]+$/, ".thumb.webp"))}`
              : null,
          };
        }),
      );

      return Response.json(posts);
    } catch (error) {
      return Response.json(
        { error: error instanceof Error ? error.message : "GET error" },
        { status: 500 },
      );
    }
  }

  if (request.method === "POST") {
    try {
      const formData = await request.formData();

      const threadId = formData.get("thread") ?? null;

      if (threadId) {
        const parent = await env.DB.prepare(
          `
          SELECT id from posts
          WHERE id = ? AND thread_id IS NULL
        `,
        )
          .bind(threadId)
          .first();

        if (!parent) {
          return Response.json({ error: "Thread not found" }, { status: 404 });
        }
      }

      const postId = Array.from({ length: 8 }, () =>
        Math.floor(Math.random() * 16).toString(16),
      ).join("");

      const name = String(formData.get("name") || "Anonymous").trim();
      if (name.includes("!")) {
        return Response.json({ error: "Name is invalid" }, { status: 400 });
      }

      const rawTripcode = String(formData.get("tripcode") || "").trim();
      const tripcode = rawTripcode
        ? Array.from(
            new Uint8Array(
              await crypto.subtle.digest(
                "SHA-256",
                new TextEncoder().encode(rawTripcode),
              ),
            ),
            (byte) => byte.toString(16).padStart(2, "0"),
          )
            .join("")
            .slice(0, 8)
        : null;

      const content = String(formData.get("content") || "").trim();
      if (!content) {
        return Response.json({ error: "Content is required" }, { status: 400 });
      }

      if (new TextEncoder().encode(content).byteLength > 256) {
        return Response.json(
          { error: "Content must be 256 bytes or less" },
          { status: 400 },
        );
      }

      const file = formData.get("file") || null;

      let fileName = null;
      if (file && typeof file !== "string") {
        if (file.size > 16 * 1024 * 1024) {
          return Response.json(
            { error: "Image must be 16 MB or smaller" },
            { status: 400 },
          );
        }

        const ALLOWED_TYPES: Record<string, string> = {
          "image/png": "png",
          "image/jpeg": "jpg",
          "image/gif": "gif",
          "image/webp": "webp",
        };

        if (!ALLOWED_TYPES[file.type]) {
          return Response.json(
            { error: "Only PNG, JPEG, GIF, and WebP formats are allowed." },
            { status: 400 },
          );
        }

        const buffer = new Uint8Array(await file.arrayBuffer());

        let detectedType = null;

        if (
          buffer.length >= 8 &&
          buffer[0] === 0x89 &&
          buffer[1] === 0x50 &&
          buffer[2] === 0x4e &&
          buffer[3] === 0x47 &&
          buffer[4] === 0x0d &&
          buffer[5] === 0x0a &&
          buffer[6] === 0x1a &&
          buffer[7] === 0x0a
        ) {
          detectedType = "image/png";
        }

        if (
          buffer.length >= 3 &&
          buffer[0] === 0xff &&
          buffer[1] === 0xd8 &&
          buffer[2] === 0xff
        ) {
          detectedType = "image/jpeg";
        }

        if (
          buffer.length >= 6 &&
          buffer[0] === 0x47 &&
          buffer[1] === 0x49 &&
          buffer[2] === 0x46 &&
          buffer[3] === 0x38 &&
          (buffer[4] === 0x37 || buffer[4] === 0x39) &&
          buffer[5] === 0x61
        ) {
          detectedType = "image/gif";
        }

        if (
          buffer.length >= 12 &&
          buffer[0] === 0x52 &&
          buffer[1] === 0x49 &&
          buffer[2] === 0x46 &&
          buffer[3] === 0x46 &&
          buffer[8] === 0x57 &&
          buffer[9] === 0x45 &&
          buffer[10] === 0x42 &&
          buffer[11] === 0x50
        ) {
          detectedType = "image/webp";
        }

        if (!detectedType || detectedType !== file.type) {
          return Response.json(
            { error: "File content doesn't match an allowed image type" },
            { status: 400 },
          );
        }

        const id = randomUUID();
        const ext = ALLOWED_TYPES[detectedType];
        fileName = `${id}.${ext}`;

        const thumbName = `${id}.thumb.webp`;
        const inputImage = PhotonImage.new_from_byteslice(buffer);
        let thumbnailImage: PhotonImage | undefined;

        let thumbBuffer: Uint8Array;
        try {
          const width = inputImage.get_width();
          const height = inputImage.get_height();
          const scale = Math.min(1, 240 / Math.max(width, height));
          const thumbnailWidth = Math.max(1, Math.round(width * scale));
          const thumbnailHeight = Math.max(1, Math.round(height * scale));

          thumbnailImage =
            scale < 1
              ? resize(
                  inputImage,
                  thumbnailWidth,
                  thumbnailHeight,
                  SamplingFilter.Lanczos3,
                )
              : inputImage;

          thumbBuffer = thumbnailImage.get_bytes_webp();
        } finally {
          if (thumbnailImage && thumbnailImage !== inputImage) {
            thumbnailImage.free();
          }

          inputImage.free();
        }

        await Promise.all([
          s3.send(
            new PutObjectCommand({
              Bucket: "bracketfish",
              Key: fileName,
              Body: buffer,
              ContentType: detectedType,
            }),
          ),
          s3.send(
            new PutObjectCommand({
              Bucket: "bracketfish",
              Key: thumbName,
              Body: thumbBuffer,
              ContentType: "image/webp",
            }),
          ),
        ]);
      }

      const now = new Date().toISOString();

      await env.DB.prepare(
        `
        INSERT INTO posts (
          id,
          thread_id,
          name,
          tripcode,
          content,
          file_name,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      )
        .bind(
          postId,
          threadId,
          name,
          tripcode,
          content,
          fileName,
          now,
          threadId ? null : now,
        )
        .run();

      if (threadId) {
        await env.DB.prepare(
          `
          UPDATE posts
          SET updated_at = ?
          WHERE id = ?
        `,
        )
          .bind(now, threadId)
          .run();
      }

      await env.DB.prepare(
        `
        DELETE FROM posts
        WHERE thread_id IN (
          SELECT id FROM posts
          WHERE thread_id IS NULL
          ORDER BY updated_at DESC
          LIMIT -1 OFFSET 16
        )
      `,
      ).run();

      await env.DB.prepare(
        `
        DELETE FROM posts
        WHERE thread_id IS NULL
        AND id NOT IN (
          SELECT id FROM posts
          WHERE thread_id IS NULL
          ORDER BY updated_at DESC
          LIMIT 16
        )
      `,
      ).run();

      return Response.json(
        {
          id: postId,
          threadId,
          name,
          tripcode,
          content,
          createdAt: now,
          updatedAt: threadId ? null : now,
        },
        { status: 201 },
      );
    } catch (error) {
      return Response.json(
        {
          error: error instanceof Error ? error?.message : "POST error",
        },
        { status: 500 },
      );
    }
  }

  return new Response("Method Not Allowed", {
    status: 405,
    headers: { Allow: "GET, POST" },
  });
};
