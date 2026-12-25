# Finance + Notes Agent – chat page

C389 CA2 · Team 3 · Scenario S5. A static page (HTML, CSS, vanilla JS) that embeds the official n8n chat widget, `@n8n/chat@2.5.6` from jsDelivr, and adds Demo tools for timing and failure tests. No build step, no server code.

| File | Purpose |
|---|---|
| `index.html` | The page and chat panel |
| `styles.css` | All styling; the widget is themed only through its `--chat--*` variables |
| `app.js` | Chat set-up, example chips, Demo tools |
| `animations.js` | Decorative animation only; the page works without it |
| `scroll-story.js` | Shows one section at a time while scrolling. Delete its script tag in `index.html` for an ordinary scrolling page |
| `scenery.js` | The drawn background (inline SVG, no image files). Delete its script tag in `index.html` for a plain background |
| `morphs.js` | Turns each section from an object (speech bubble, card deck, monitor…) into its content. Delete its script tag in `index.html` for simple fades |
| `config.js` | The only settings file: webhook URL, timeout, cold/warm threshold |
| `origin-test.html` | The "wrong origin" failure test |

## 1. Configure

1. In n8n, open the **Hub** workflow → **When a Message Arrives** node.
2. Copy the **Production** chat URL (not the Test URL).
3. Paste it into `config.js` as `WEBHOOK_URL`.

While `WEBHOOK_URL` still contains `PASTE_`, the page shows a yellow "Setup needed" banner and sends nothing.

## 2. Allowed origin (CORS)

1. In the same node, open **Options → Allowed Origins (CORS)**.
2. Enter this page's exact origin: scheme, host and port. No trailing slash, no path, and never `*`.
   - Local: `http://localhost:8080`
   - Hosted, for example: `https://<name>.netlify.app` or `https://<user>.github.io`
   - Several origins are comma-separated: `http://localhost:8080,https://<name>.netlify.app`
3. Save the workflow and make sure it is **published (active)**. The Production URL only answers when it is.

GitHub Pages note: the origin is `https://<user>.github.io` even when the page lives at `https://<user>.github.io/<repo>/site/`. The path is never part of the origin.

## 3. Run locally

1. `cd site`
2. `python -m http.server 8080`
3. Open `http://localhost:8080`

Use `localhost`, not `127.0.0.1`: they are different origins. Double-clicking `index.html` opens it as `file://`, which sends `Origin: null` and is always refused.

## 4. Deploy

### GitHub Pages

1. Put the `site/` folder in a GitHub repository and push.
2. Repository → **Settings → Pages**.
3. Source: **Deploy from a branch**. Branch: `main`, folder `/ (root)`. (Pages can only serve `/` or `/docs`; if `site/` is not at one of those, either move its files there or open the page at `https://<user>.github.io/<repo>/site/`.)
4. Wait for the green tick, then open the URL Pages shows.
5. Add `https://<user>.github.io` to the Hub's Allowed Origins, save, publish.

### Netlify (drag and drop)

1. Go to app.netlify.com → **Add new site → Deploy manually**.
2. Drag the `site/` folder onto the drop area.
3. Open the `https://<name>.netlify.app` address it gives you (rename it under Site configuration if you like).
4. Add that exact address to the Hub's Allowed Origins, save, publish.

Every time the hosted address changes, update Allowed Origins.

## 5. Demo checklist

1. Open the page before presenting, on the machine and network you will demo from.
2. Send one message a few minutes early to warm the agent up.
3. Tell the audience the first reply after a pause is slow.
4. Go to **Demo tools** and run the five failure cases:
   1. Normal question → a reply with a tool used.
   2. Switch the Hub off → send again → the page shows "The agent didn't answer…". Switch it back on.
   3. Open `origin-test.html` by double-clicking it → click "Send “hello”" → it reports REFUSED.
   4. Ask for something no tool does (for example "Book me a flight to Tokyo") → it says it can't.
   5. **Send empty message** and **Send spaces only** → it asks for something to work with.
5. Click **Check connection** once and read the result beside it. It is never sent automatically.
6. Record one **cold** and one **warm** time from the log, then **Copy log** into the report.
7. Keep a backup screen recording ready.

## 6. Tools used

The row under the chat, and each entry in the Demo tools log, name the tools the Hub called for that reply. The page reads them from `intermediateSteps` in the reply and sends nothing extra. This needs **Return Intermediate Steps** switched on in the Hub's AI Agent node (Options). If it is off, the row says "Not reported by the Hub for this reply". The next run of the "How it works" animation follows the same tools.

## 7. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Error mentions CORS, or "Failed to fetch" / "TypeError" in Details | This page's origin is not in Allowed Origins (or the Hub is off) | Add the exact origin, no trailing slash, save and publish. Check the console (F12) for the exact origin the browser sent |
| HTTP 404 in the log or chat | Hub not published/active, or the Test URL was pasted instead of the Production URL | Publish the Hub; copy the Production URL again |
| Reply never arrives, or "No reply after 60 s" | Cold start, a slow model, or the workflow is stuck or off | Wait and try once more; check the Hub's Executions list in n8n |
| Widget loads but shows nothing, or no input box | Wrong `webhookUrl`, the CDN is blocked, or a widget version change | Check `config.js`; check the console; keep the pinned version `@n8n/chat@2.5.6` in both `index.html` and `app.js` |
| Yellow "Setup needed" banner | `config.js` still has the placeholder | Paste the Production chat URL |
| Agent seems to forget earlier messages after a reload | Each page load starts a new `sessionId` (`loadPreviousSession: false`) | Expected. Keep one tab open for a conversation, including delete confirmations |

## Notes

- The widget itself stores its session id in `localStorage` under `n8n-chat/sessionId`. That is the widget's own behaviour; the page's own code stores nothing. The page is always dark; for the light colours, change `data-theme` to `light` on the `<html>` line of `index.html`.
- The only external hosts are jsDelivr (the widget, `@paper-design/shaders@0.0.84` for the moving gradient behind the chat, and `motion@15.0.3`, `animejs@5.1.0` and `lottie-web@5.13.0` for animation) and the webhook in `config.js`. No analytics, cookies, fonts or images.
- The gradient is decorative: it pauses off-screen and in hidden tabs, stays still under "reduce motion", and falls back to a static CSS gradient without WebGL. To remove it, delete `setupBackdrop();` at the end of `app.js`.
- `animations.js` uses Motion (scroll reveals, press feedback), Anime.js (the message moving through the diagram) and Lottie (the "Copied" tick). The beam around the chat, shown while a reply is pending, and the light that follows the pointer on cards are rewritten from Magic UI's Border Beam and Magic Card. None of it runs under "reduce motion". To remove it all, delete the `animations.js` script tag in `index.html`.
