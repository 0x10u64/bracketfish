# bracketfish

Fish imageboard

## About

bracketfish is a custom imageboard(-ish) engine written in JS

## Stack

- Cloudflare Workers (via Cloudflare CLI)
- JavaScript with some type validation
- SQLite database (D1)
- S3 storage (via Backblaze B2)
- Plain HTML/CSS on frontend
- Custom server-side rendering (frameworks are bloat)

See dependencies in [package.json](package.json)

## Setup

Requires Node 18+, Wrangler CLI, and a Backblaze B2 account.

```bash
npm install
```

Create a `.env` file with your B2 credentials:

```env
B2_KEY_ID=somethingsomething_1
B2_APPLICATION_KEY=somethingsomething_2
```

Run locally:

```bash
npm run dev
```

Deploy:

```bash
npm run deploy
```

## Endpoints

- `GET /api/posts` - list posts, optionally filtered by thread
- `POST /api/posts` - create a post
- `GET /user_image/{filename}` - fetch an uploaded image

## Layout

- `src/main.js` - entry point, router
- `src/index.js` - homepage rendering
- `src/api/posts.js` - post API
- `src/user_image.js` - image serving
- `src/utils.js` - helpers
- `pages/` - HTML templates
- `components/` - reusable components
- `public/` - static stuff

## License

MIT, see [LICENSE.txt](LICENSE.txt)
