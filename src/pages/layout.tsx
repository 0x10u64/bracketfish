import type { Child, PropsWithChildren } from "hono/jsx";

export const Layout = ({
  children,
  head,
}: PropsWithChildren<{
  head?: Child;
}>) => (
  <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>bracketfish</title>
      <link rel="icon" href="/img/favicon.webp" type="image/webp" />
      {head}
      <link
        rel="stylesheet"
        href={import.meta.env.DEV ? "/src/css/style.css" : "/static/style.css"}
        type="text/css"
      />
    </head>
    <body>
      <header>
        <span>
          [ <a href="/info">info</a> / <a href="/rules">rules</a> ] [{" "}
          <a href="/">index</a> ] [{" "}
          <a
            target="_blank"
            rel="noreferrer"
            href="https://github.com/0x10u64/bracketfish"
          >
            {" "}
            src
          </a>{" "}
          ]
        </span>
      </header>

      <main>{children}</main>
    </body>
  </html>
);
