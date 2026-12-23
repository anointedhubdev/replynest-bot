const BOT_TOKEN = process.env.BOT_TOKEN;
const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY;
const TG = `https://api.telegram.org/bot${BOT_TOKEN}`;

const FORCE_CHANNELS = [
  "@Homeofsocialexclusivetools",
  "@homeofsocialbackup",
  "@anointedhubbots"
];

const MODELS = [
  "meta/llama-3.1-8b-instruct",
  "google/gemma-2-9b-it",
  "mistralai/mistral-7b-instruct-v0.3",
  "meta/llama-3.1-70b-instruct"
];

const userMode = global.userMode || (global.userMode = {});
const userState = global.userState || (global.userState = {});

async function tg(method, body) {
  const r = await fetch(`${TG}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  return r.json();
}

function mainKeyboard() {
  return {
    inline_keyboard: [
      [{ text: "Generate Reply", callback_data: "reply" }],
      [{ text: "Improve My Message", callback_data: "improve" }],
      [{ text: "Generate Message To Send", callback_data: "generate" }],
      [{ text: "Change Mode", callback_data: "mode" }],
      [{ text: "Help", callback_data: "help" }],
      [{ text: "Support", url: "https://t.me/anointedhubbot" }]
    ]
  };
}

function modeKeyboard() {
  return {
    inline_keyboard: [
      [{ text: "Serious Human", callback_data: "mode_serious" }],
      [{ text: "Romantic", callback_data: "mode_romantic" }],
      [{ text: "Funny", callback_data: "mode_funny" }],
      [{ text: "Professional", callback_data: "mode_professional" }],
      [{ text: "Apology", callback_data: "mode_apology" }],
      [{ text: "Back", callback_data: "back" }]
    ]
  };
}

async function checkJoin(userId) {
  for (const ch of FORCE_CHANNELS) {
    try {
      const res = await tg("getChatMember", { chat_id: ch, user_id: userId });
      const status = res?.result?.status;
      if (!["member", "administrator", "creator"].includes(status)) return false;
    } catch { return false; }
  }
  return true;
}

async function sendJoin(chatId) {
  await tg("sendMessage", {
    chat_id: chatId,
    text: "Join all channels below first, then press I Have Joined.",
    reply_markup: {
      inline_keyboard: [
        [{ text: "Join Channel 1", url: "https://t.me/Homeofsocialexclusivetools" }],
        [{ text: "Join Channel 2", url: "https://t.me/homeofsocialbackup" }],
        [{ text: "Join Channel 3", url: "https://t.me/anointedhubbots" }],
        [{ text: "I Have Joined", callback_data: "joined" }]
      ]
    }
  });
}

async function askAI(prompt, mode) {
  const system = `You are ReplyNest, created by AnointedHub. You do NOT chat with the user. You ONLY write a message/script the user can copy and send to another person.
Mode: ${mode || "Serious Human"}.
Rules:
- Output ONLY the message to send. No explanation. No "Here is...". No quotes around it.
- Sound like a real mature human. Natural English.
- Short, clear, powerful. 2 to 5 lines unless user asks long.
- Never mention AI, 【entity-Nvidia¦canonical_name=NVIDIA】, model, or that you are a bot.`;

  for (const model of MODELS) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);

      const r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${【entity-NVIDIA_API_KEY¦canonical_name=NVIDIA】}`
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt }
          ],
          temperature: 0.7,
          max_tokens: 300
        })
      });
      clearTimeout(timer);

      if (!r.ok) continue;
      const data = await r.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (text) return text.replace(/^["']|["']$/g, "");
    } catch (e) {
      continue; // try next model instantly, no error to user
    }
  }
  return null;
}

function escapeHtml(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(200).send("ReplyNest is live");

  const update = req.body;
  try {
    // BUTTONS
    if (update.callback_query) {
      const cb = update.callback_query;
      const chatId = cb.message.chat.id;
      const userId = cb.from.id;
      const data = cb.data;
      await tg("answerCallbackQuery", { callback_query_id: cb.id });

      if (data === "joined") {
        if (await checkJoin(userId)) {
          await tg("sendMessage", { chat_id: chatId, text: "Welcome to ReplyNest.\n\nTell me the situation, I will write the exact message for you to copy and send.", reply_markup: mainKeyboard() });
        } else await sendJoin(chatId);
        return res.status(200).json({ ok: true });
      }

      if (!(await checkJoin(userId))) { await sendJoin(chatId); return res.status(200).json({ ok: true }); }

      if (data.startsWith("mode_")) {
        const mode = data.replace("mode_", "");
        userMode[userId] = mode === "serious" ? "Serious Human" : mode;
        await tg("sendMessage", { chat_id: chatId, text: `Mode set to: ${userMode[userId]}\n\nNow tell me the situation.`, reply_markup: mainKeyboard() });
      } else if (data === "mode") {
        await tg("sendMessage", { chat_id: chatId, text: "Choose your reply mode:", reply_markup: modeKeyboard() });
      } else if (data === "back") {
        await tg("sendMessage", { chat_id: chatId, text: "Tell me the situation, I will write it for you.", reply_markup: mainKeyboard() });
      } else if (data === "help") {
        await tg("sendMessage", { chat_id: chatId, text: "How to use:\n\n1. Press Generate Reply\n2. Explain wetin happen\n3. Copy the message I give you\n4. Send am to the person\n\nExample: My girlfriend is angry because I didn't call her yesterday", reply_markup: mainKeyboard() });
      } else {
        userState[userId] = data;
        const txt = data === "improve" ? "Send the message you want me to improve." :
                    data === "generate" ? "What message do you want to send? Explain the situation." :
                    "Explain the situation. Who are you replying and what happened?";
        await tg("sendMessage", { chat_id: chatId, text: txt });
      }
      return res.status(200).json({ ok: true });
    }

    // MESSAGES
    const msg = update.message;
    if (!msg || !msg.text) return res.status(200).json({ ok: true });

    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const text = msg.text.trim();

    if (text === "/testai") {
      const out = await askAI("Write an apology to my girlfriend for not calling yesterday", "Serious Human");
      await tg("sendMessage", { chat_id: chatId, text: out ? `AI WORKING:\n\n${out}` : "AI FAILED - check 【entity-NVIDIA_API_KEY¦canonical_name=NVIDIA】 in Vercel" });
      return res.status(200).json({ ok: true });
    }

    if (!(await checkJoin(userId))) { await sendJoin(chatId); return res.status(200).json({ ok: true }); }

    if (["/start", "/reply", "/generate", "/chat"].includes(text)) {
      userState[userId] = "reply";
      await tg("sendMessage", {
        chat_id: chatId,
        text: "Welcome to ReplyNest.\n\nI no be chatbot. I go write the exact message wey you go copy and send to the person.\n\nJust tell me wetin happen.\n\nExample: My customer is pricing my work too low, help me reply him",
        reply_markup: mainKeyboard()
      });
      return res.status(200).json({ ok: true });
    }

    if (text === "/improve") { userState[userId] = "improve"; await tg("sendMessage", { chat_id: chatId, text: "Send the message you want me to improve." }); return res.status(200).json({ ok: true }); }
    if (text === "/mode") { await tg("sendMessage", { chat_id: chatId, text: "Choose your reply mode:", reply_markup: modeKeyboard() }); return res.status(200).json({ ok: true }); }
    if (text === "/help") { await tg("sendMessage", { chat_id: chatId, text: "Tell me the situation, I will write the message for you to copy and send.", reply_markup: mainKeyboard() }); return res.status(200).json({ ok: true }); }

    // AI GENERATION
    await tg("sendChatAction", { chat_id: chatId, action: "typing" });

    const state = userState[userId] || "reply";
    const mode = userMode[userId] || "Serious Human";
    const prompt = state === "improve"
      ? `Improve this message, make it sound better and mature. Output only the improved message:\n\n${text}`
      : `Situation from user: ${text}\n\nWrite the message the user should send.`;

    const out = await askAI(prompt, mode);

    if (!out) {
      await tg("sendMessage", { chat_id: chatId, text: "Send am again, make I write am for you.", reply_markup: mainKeyboard() });
      return res.status(200).json({ ok: true });
    }

    await tg("sendMessage", {
      chat_id: chatId,
      parse_mode: "HTML",
      text: `Copy and send this:\n\n<blockquote><code>${escapeHtml(out)}</code></blockquote>\n\nTap the message to copy.`,
      reply_markup: {
        inline_keyboard: [
          [{ text: "Generate Another", callback_data: "reply" }],
          [{ text: "Change Mode", callback_data: "mode" }]
        ]
      }
    });

  } catch (e) {
    console.log(e);
  }
  return res.status(200).json({ ok: true });
}
