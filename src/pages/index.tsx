import postsRoute from "../api/posts";
import type { Post } from "../api/posts";
import { escapeHtml, render } from "../utils";

import hljs from "highlight.js";
import { env } from "cloudflare:workers";

const pad = (n: number) => String(n).padStart(2, "0");

const CODEBLOCK_CONTROL = "\uE000";

const formatPostContent = (rawContent: string) => {
  const codeblocks: Array<string> = [];

  const codeblocksStashed = rawContent.replaceAll(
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

  return escapeHtml(codeblocksStashed)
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
      '<img class="emoji" src="/img/emoji/$1.webp" alt="[$1]" />',
    )
    .replaceAll("\n", "<br />")
    .replaceAll(
      new RegExp(`${CODEBLOCK_CONTROL}(\\d+)${CODEBLOCK_CONTROL}`, "g"),
      (_, i: string) => codeblocks[Number(i)],
    );
};

const ThreadNotice = () => (
  <p>
    You are in a thread. Clicking &quot;post&quot; will make a reply to the
    original poster. <a href="/">Return</a>
  </p>
);

const AutoReload = () => (
  <>
    <span>
      <input id="autoReloadInput" type="checkbox" checked readOnly />{" "}
      <label htmlFor="autoReloadInput">Auto</label>
    </span>
    <br />
    <span id="autoReloadSpan">Auto reloading disabled</span>
  </>
);

const PostCard = ({
  post,
  isReply,
  threadId,
}: {
  post: Post;
  isReply: boolean;
  threadId: string | null;
}) => {
  const d = new Date(post.createdAt);
  const createdAt =
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

  const replyHref =
    isReply || threadId === post.id ? "#" : `/thread/${post.id}`;

  return (
    <div id={`p${post.id}`} className={isReply ? "post reply" : "post"}>
      <div>
        <span className="post-name">{post.name}</span>
        {post.tripcode && (
          <span className="post-tripcode">!{post.tripcode}</span>
        )}{" "}
        {createdAt} ID: {post.id} <a href={replyHref}>Reply</a>{" "}
        {post.fileUrl && (
          <a target="_blank" href={post.fileUrl}>
            View image
          </a>
        )}
      </div>
      {post.fileThumbnailUrl && (
        <button
          type="button"
          className="post-image-button"
          data-pressed="false"
        >
          <img
            src={post.fileThumbnailUrl}
            data-thumbnail-src={post.fileThumbnailUrl}
            data-source-src={post.fileUrl ?? ""}
            alt=""
          />
        </button>
      )}
      <div
        dangerouslySetInnerHTML={{ __html: formatPostContent(post.content) }}
      />
      {!isReply && (
        <div>
          R: {post.replyCount} / I: {post.imageCount}{" "}
          <a href={`/thread/${post.id}`}>View</a>
        </div>
      )}
    </div>
  );
};

export const Index = ({
  visits,
  threadId,
  posts,
}: {
  visits: string;
  threadId: string | null;
  posts: Array<Post>;
}) => (
  <>
    <a className="title" href="/">
      <img
        className="title"
        src="/img/title.webp"
        alt="title"
        width={720}
        height={240}
      />
    </a>

    <p>This website has been visited {visits} times</p>

    <hr />

    {threadId && <ThreadNotice />}

    <form id="postForm">
      <div className="post-grid">
        <div className="row">
          <label htmlFor="name">Name</label>
          <span>
            <input id="name" name="name" type="text" placeholder="Anonymous" />
          </span>
        </div>

        <div className="row">
          <label htmlFor="tripcode">Tripcode</label>
          <span>
            <input id="tripcode" name="tripcode" type="text" />
          </span>
        </div>

        <div className="row">
          <label htmlFor="postFormContent">Content</label>
          <span>
            <textarea id="postFormContent" name="content"></textarea>
            <p>Basic markdown is supported</p>

            <details>
              <summary>Emoji</summary>
              <div id="emojiPicker">
                <button type="button" data-emoji="despair">
                  <img src="/img/emoji/despair.webp" alt="despair" />
                </button>
                <button type="button" data-emoji="fun">
                  <img src="/img/emoji/fun.webp" alt="fun" />
                </button>
                <button type="button" data-emoji="nuko">
                  <img src="/img/emoji/nuko.webp" alt="nuko" />
                </button>
              </div>
            </details>
          </span>
        </div>

        <div className="row">
          <label htmlFor="file">File</label>
          <span>
            <input
              id="file"
              name="file"
              type="file"
              accept="image/png, image/jpeg, image/gif, image/webp"
            />
          </span>
        </div>
      </div>

      <input type="submit" value="Post" id="postFormSubmit" />
    </form>

    <hr />

    <div>
      <span>
        <a id="reloadAnchor" href="#">
          Reload
        </a>
      </span>{" "}
      {threadId && <AutoReload />}
    </div>

    <hr />

    <div id="posts">
      {posts.map((post, index) => (
        <>
          {index > 0 && (threadId ? <br /> : <hr />)}
          <PostCard
            post={post}
            isReply={threadId !== null && index > 0}
            threadId={threadId}
          />
        </>
      ))}
    </div>

    <script
      src={import.meta.env.DEV ? "/src/client.ts" : "/static/client.js"}
      type={import.meta.env.DEV ? "module" : undefined}
    ></script>
  </>
);

export const indexRoute = async (request: Request): Promise<Response> => {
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

    return await render(
      <Index visits={String(visits)} threadId={threadId} posts={postsData} />,
      200,
      <link rel="stylesheet" href="/css/vs-dark.min.css" type="text/css" />,
    );
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Visit count error",
      },
      { status: 500 },
    );
  }
};

export default indexRoute;
