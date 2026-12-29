import boardPage from "../pages/index.html?raw";
import postComponent from "../components/post.html?raw";
import threadNoticeComponent from "../components/thread_notice.html?raw";
import autoReloadComponent from "../components/auto_reload.html?raw";

import postsRoute from "./api/posts";
import type { Post } from "./api/posts";
import { escapeHtml, serveHtml } from "./utils";

import hljs from "highlight.js";

import { env } from "cloudflare:workers";

const pad = (n: number) => String(n).padStart(2, "0");

const renderPost = (post: Post, isReply: boolean, threadId: string | null) => {
  const codeblocks: Array<string> = [];

  const codeblocksStashed = post.content.replaceAll(
    /```([\s\S]+?)```/g,
    (_: string, code: string) => {
      code = code.trim();
      const result = hljs.highlightAuto(code);

      codeblocks.push(
        `<pre><code class="hljs language-${result.language ?? "plaintext"}">${result.value}</code></pre>`,
      );

      return `\u0000${codeblocks.length - 1}\u0000`;
    },
  );

  const CODEBLOCK_CONTROL = "\uE000";

  const content = escapeHtml(codeblocksStashed)
    .replaceAll(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replaceAll(/([*_])(.+?)\1/g, "<i>$2</i>")
    .replaceAll(/~~(.+?)~~/g, "<s>$1</s>")
    .replaceAll(/`(.+?)`/g, "<code>$1</code>")
    .replaceAll(/(https?:\/\/\S+)/g, '<a target="_blank" href="$1">$1</a>')
    .replaceAll(/&gt;&gt;([0-9a-f]{8})/g, '<a href="#p$1">&gt;&gt;$1</a>')
    .replaceAll(
      /(&lt;&gt;&lt;)|(&gt;&lt;&gt;)/g,
      '<span class="post-fish-container"><span class="post-fish">&gt;&lt;&gt;</span></span>',
    )
    .replaceAll(/^&gt;(.*)$/gm, '<span class="post-quote">&gt;$1</span>')
    .replaceAll(
      /\[([a-z]+)\]/g,
      '<img class="emoji" src="/img/emoji/$1.gif" alt="[$1]" />',
    )
    .replaceAll("\n", "<br />")
    .replaceAll(
      new RegExp(`${CODEBLOCK_CONTROL}(\\d+)${CODEBLOCK_CONTROL}`, "g"),
      (_, i: string) => codeblocks[Number(i)],
    );

  const tripcode = post.tripcode
    ? `<span class="post-tripcode">!${post.tripcode}</span>`
    : "";

  const d = new Date(post.createdAt);
  const createdAt =
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

  const replyHref =
    isReply || threadId === post.id ? "#" : `/thread/${post.id}`;

  const viewImageAnchor = post.fileUrl
    ? `<a target="_blank" href="${post.fileUrl}">View image</a>`
    : "";

  const image = post.fileUrl
    ? `<button type="button" class="post-image-button" data-pressed="false"><img src="${post.fileUrl}" /></button>`
    : "";

  const footer = isReply
    ? ""
    : `<div>R: ${post.replyCount} / I: ${post.imageCount} <a href="/thread/${post.id}">View</a></div>`;

  const values: Record<string, string> = {
    id: post.id,
    classes: isReply ? "reply" : "",
    name: escapeHtml(post.name),
    tripcode,
    createdAt,
    replyHref,
    viewImageAnchor,
    image,
    content,
    footer,
  };

  return postComponent.replaceAll(
    /\{(id|classes|name|tripcode|createdAt|replyHref|viewImageAnchor|image|content|footer)\}/g,
    (_, key: string) => values[key],
  );
};

export default async (request: Request) => {
  const url = new URL(request.url);
  const threadId = url.pathname.startsWith("/thread/")
    ? url.pathname.split("/")[2] || null
    : null;

  try {
    await env.DB.prepare(
      `
      CREATE TABLE IF NOT EXISTS kv_store (
        key TEXT PRIMARY KEY,
        value TEXT
      )
    `,
    ).run();

    await env.DB.prepare(
      `
      INSERT INTO kv_store (key, value)
      VALUES ('visits', '1')
      ON CONFLICT(key) DO UPDATE
      SET value = CAST(kv_store.value AS INTEGER) + 1
    `,
    ).run();

    const visits = await env.DB.prepare(
      "SELECT value FROM kv_store WHERE key = ?",
    )
      .bind("visits")
      .first("value");

    if (visits === null) {
      throw new Error("Unable to retrieve visit count");
    }

    const postsUrl = new URL("/api/posts", request.url);
    if (threadId) {
      postsUrl.searchParams.set("thread", threadId);
    }

    const postsResponse = await postsRoute(new Request(postsUrl));
    const postsData: { error?: string } | Array<Post> =
      await postsResponse.json();
    if (!postsResponse.ok) {
      let error = null;
      if (!Array.isArray(postsData) && typeof postsData.error === "string") {
        error = postsData.error;
      }

      throw new Error(error || "Unable to load posts");
    }

    if (!Array.isArray(postsData)) {
      throw new Error("Type error");
    }

    const renderedPosts = postsData
      .map((post, index) => {
          const separator = index > 0 ? (!threadId ? "<hr />" : "<br />") : "";
          const renderedPost = renderPost(
            post,
            threadId !== null && index > 0,
            threadId,
          );
          return separator + renderedPost;
        },
      )
      .join("");

    const content = boardPage
      .replaceAll("{visits}", String(visits))
      .replaceAll("{threadNotice}", threadId ? threadNoticeComponent : "")
      .replaceAll("{autoReload}", threadId ? autoReloadComponent : "")
      .replaceAll("{posts}", renderedPosts);

    return serveHtml(content);
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Visit count error",
      },
      { status: 500 },
    );
  }
};
