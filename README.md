# Make your URLs teensy!

so basically you can use this to shorten your URLs.

In other words, you can use this to make your URLs shorter.

In layman terms, you can use this to get mini links from long links.

---

## Special Mention

Thanks to @anujjoshi63 for creating this wonderful project, letting me expand upon it, and do all sorts of creative and technical stuff with this project.

Link to the orignal repo: [@anujjoshi63/smallurl](https://github.com/anujjoshi63/smallurl)

## Features

🚀try it out: [teensy.tech](https://teensy.tech)

### for redirection _(example)_ add `/gh` or `/lmao` to the end of the url.

##

🚀Want to text someone on WhatsApp without saving their number?

#### add `/wa/<number>` to the end of the url to text them.

try it out: [teensy.tech/wa/](https://teensy.tech/wa)

## Run it on your computer

You need [Bun](https://bun.sh). You do not need an `.env` file.

1. Install: `bun install`
2. Start a local database with sample links, and keep it running: `bun run db:dev`
3. In a second terminal, start the app: `bun run dev`
4. Open http://localhost:3000

"Sign in with Google" signs you in as a sample person, and you can create more accounts with a username and password. To use real Google sign-in, copy `.env.example` to `.env` and fill it in.
