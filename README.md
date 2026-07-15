# Shit Chat

Anonymous realtime chat built as a Lakebed capsule. It includes five public rooms, persistent browser aliases, reactions, temporary messages, image links, and embedded video links.

## Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. To test separate guest identities, use:

```text
http://localhost:3000?lakebed_guest=alice
http://localhost:3000?lakebed_guest=bob
```

## Commands

```bash
npm run deploy
npm run db:dump
npm run logs
```

## Structure

```text
client/index.tsx  Preact interface
server/index.ts   Lakebed schema, queries, and mutations
shared/chat.ts    Shared rooms, types, and validation
```

No login or external image-upload service is required. Media attachments use HTTPS URLs; supported Imgur and ImgBB page links are resolved when a message is sent, while YouTube, Vimeo, and Dailymotion links render as embedded players.

ImgBB viewer-link resolution performs a server-side request. Lakebed therefore requires the hosted deployment to be claimed before deploying this capsule. Local development works normally.
