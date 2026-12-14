# web-chat

**[Live demo](https://boburjon98.github.io/web-chat/)** · Streaming OpenAI-compatible chat

Streaming chat client for any **OpenAI-compatible** API (Groq, OpenAI, OpenRouter, Ollama, etc.).

![preview](preview.png)

## Features

- SSE / stream parsing for token-by-token replies
- Configurable base URL, model, system prompt
- Settings stored in `localStorage` only
- Abort in-flight requests · trimmed history window
- GitHub Pages workflow

## Security note

The API key lives in the browser for this demo. Do **not** ship a production product this way — put a backend proxy in front of paid keys.

## Run locally

```bash
python -m http.server 5173
```

1. Paste a Groq/OpenAI key  
2. Confirm base URL + model  
3. Send a message  

## Deploy

Settings → Pages → Source: **GitHub Actions**.

## License

MIT
