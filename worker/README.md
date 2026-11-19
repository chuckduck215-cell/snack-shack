# Blip's server (Groq)

This folder is a tiny server that lets Blip, the AI buddy, use **Groq** on the
regular website. It keeps the Groq API key secret: the key lives in Cloudflare,
**never** in the website or this repo.

(Inside the Claude artifact, Blip uses Claude instead and doesn't need this.)

**Ask a grown-up to help with these steps.** It's free, and it takes about 15 minutes.

## What you need

- A **Groq** account and API key: https://console.groq.com → **API Keys** → **Create API Key**.
  Copy it somewhere safe for a minute. Treat it like a password.
- A free **Cloudflare** account: https://dash.cloudflare.com/sign-up
- **Node.js** on your computer: https://nodejs.org

## 1. Put the server online

Open a terminal in this `worker` folder and run:

```sh
npx wrangler login
```

A browser window opens. Log in to Cloudflare and press **Allow**.

## 2. Add the Groq key as a secret

```sh
npx wrangler secret put GROQ_API_KEY
```

When it asks, paste your Groq key and press Enter. Cloudflare keeps it hidden.
(If it asks to create the Worker first, say yes.)

## 3. Say which website may use Blip

Open `wrangler.toml` and change `ALLOWED_ORIGINS` to your website's address, without a
`/` at the end. For GitHub Pages that looks like:

```toml
ALLOWED_ORIGINS = "https://your-name.github.io"
```

You can list more than one, separated by commas. Only these websites can use the
server, so strangers can't use up your Groq account from their own pages.

## 4. Deploy

```sh
npx wrangler deploy
```

At the end it prints your server's address, something like
`https://blip-server.your-name.workers.dev`.

## 5. Tell the website where the server is

Open `helper-config.js` (in the main folder) and paste the address between the quotes:

```js
const BLIP_SERVER_URL = "https://blip-server.your-name.workers.dev";
```

Save, and put the website online again (for example, push to GitHub). Open the website,
press **Blip**, and ask a question.

## If something goes wrong

- **"Blip's server doesn't allow this website yet"**: the address in `ALLOWED_ORIGINS`
  doesn't exactly match the website's address. Fix it in `wrangler.toml` and run
  `npx wrangler deploy` again.
- **"Blip's server didn't answer"**: check the address in `helper-config.js`.
- **Blip says something went wrong every time**: the model in `GROQ_MODEL` may have
  been retired. Pick a current one from https://console.groq.com/docs/models, change
  `GROQ_MODEL` in `wrangler.toml`, and deploy again.
- **"That's a lot of questions at once"**: Groq's free plan has limits per minute and
  per day. Wait a bit.
- **To see the server's logs**: `npx wrangler tail`

## Keeping the key safe

- Never paste the key into `helper-config.js`, any other website file, a chat, or GitHub.
- If a key ever leaks, delete it at https://console.groq.com → **API Keys** and make a
  new one, then run step 2 again.
