# bracketfish

![GitHub Last Commit](https://img.shields.io/github/last-commit/0x10u64/bracketfish)
![GitHub License](https://img.shields.io/github/license/0x10u64/bracketfish)
![GitHub Repo Stars](https://img.shields.io/github/stars/0x10u64/bracketfish)

![Homepage](assets/readme/index.png)

Fish imageboard

## About

bracketfish is a custom imageboard(-ish) engine written in Typescript.\
Unlike a traditional imageboard, it has only one global board (feed)

See dependencies in [package.json](package.json)

## Setup

Requires Node 18+, Cloudflare CLI, and an account on an S3-compatible service.

```bash
npm install
```

Create a `.env` file with your S3 info and credentials:

```env
S3_REGION="somethingsomething_1"
S3_ENDPOINT="somethingsomething_2"
S3_ACCESS_KEY_ID="somethingsomething_3"
S3_SECRET_ACCESS_KEY="somethingsomething_4"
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
