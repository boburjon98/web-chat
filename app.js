const KEYS = ["baseUrl", "apiKey", "model", "system"];
const MAX_TURNS = 24;
const messagesEl = document.getElementById("messages");
const form = document.getElementById("form");
const input = document.getElementById("input");
const sendBtn = document.getElementById("send");
const settingsStatus = document.getElementById("settingsStatus");

let history = [];
let abortController = null;

function loadSettings() {
  for (const k of KEYS) {
    const v = localStorage.getItem(`webchat.${k}`);
    if (v != null) document.getElementById(k).value = v;
  }
}

function saveSettings() {
  for (const k of KEYS) {
    localStorage.setItem(`webchat.${k}`, document.getElementById(k).value.trim());
  }
  settingsStatus.textContent = "Saved locally.";
}

function trimHistory() {
  if (history.length > MAX_TURNS) {
    history = history.slice(history.length - MAX_TURNS);
  }
}

function addBubble(role, text) {
  const el = document.createElement("div");
  el.className = `msg ${role}`;
  el.innerHTML = `<span class="role">${role}</span>`;
  const body = document.createElement("div");
  body.textContent = text;
  el.appendChild(body);
  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return body;
}

function setBusy(busy) {
  sendBtn.disabled = busy;
  sendBtn.textContent = busy ? "Stop" : "Send";
}

document.getElementById("save").addEventListener("click", saveSettings);
document.getElementById("clear").addEventListener("click", () => {
  if (abortController) abortController.abort();
  history = [];
  messagesEl.innerHTML = "";
  addBubble("system", "Chat cleared.");
  setBusy(false);
});

sendBtn.addEventListener("click", (e) => {
  if (sendBtn.textContent === "Stop" && abortController) {
    e.preventDefault();
    abortController.abort();
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (abortController) {
    abortController.abort();
    return;
  }

  const text = input.value.trim();
  if (!text) return;

  const baseUrl = document.getElementById("baseUrl").value.trim().replace(/\/$/, "");
  const apiKey = document.getElementById("apiKey").value.trim();
  const model = document.getElementById("model").value.trim();
  const system = document.getElementById("system").value.trim();

  if (!baseUrl || !model) {
    addBubble("system", "Base URL and model are required.");
    return;
  }
  if (!apiKey) {
    addBubble("system", "Add an API key in the sidebar first.");
    return;
  }

  saveSettings();
  input.value = "";
  addBubble("user", text);
  history.push({ role: "user", content: text });
  trimHistory();

  const assistantBody = addBubble("assistant", "");
  abortController = new AbortController();
  setBusy(true);

  const payload = {
    model,
    stream: true,
    messages: [
      ...(system ? [{ role: "system", content: system }] : []),
      ...history,
    ],
  };

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: abortController.signal,
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`${res.status}: ${errText.slice(0, 280)}`);
    }
    if (!res.body) throw new Error("Response has no body (streaming unsupported)");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let full = "";
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n");
      buffer = parts.pop() || "";
      for (const line of parts) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (data === "[DONE]") continue;
        try {
          const json = JSON.parse(data);
          const delta = json.choices?.[0]?.delta?.content || "";
          if (delta) {
            full += delta;
            assistantBody.textContent = full;
            messagesEl.scrollTop = messagesEl.scrollHeight;
          }
        } catch {
          /* ignore partial JSON */
        }
      }
    }

    if (!full) assistantBody.textContent = "(empty response)";
    history.push({ role: "assistant", content: full || "(empty response)" });
    trimHistory();
  } catch (err) {
    if (err.name === "AbortError") {
      assistantBody.textContent = (assistantBody.textContent || "") + "\n[stopped]";
    } else {
      assistantBody.textContent = `Error: ${err.message}`;
      history.pop();
    }
  } finally {
    abortController = null;
    setBusy(false);
    input.focus();
  }
});

input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    form.requestSubmit();
  }
});

loadSettings();
addBubble("system", "Configure provider settings, then send a message.");
