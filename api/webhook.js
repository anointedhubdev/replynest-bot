const TOKEN = process.env.BOT_TOKEN;
const AI_KEY = process.env.NVIDIA_API_KEY;
const API = "https://api.telegram.org/bot" + TOKEN;
const MODEL = "thinkingmachines/inkling-2-mini";
export const maxDuration = 60;

const ICONS = {
  reply: "6266764202950530136",
  script: "6266794310671275367",
  improve: "6269023269848879970",
  mode: "6266936886405633043",
  refer: "6266905086467773719",
  help: "6282730730988508620",
  home: "6264777724741556322",
  verify: "6267225207560214192",
  channel: "6267129592998270736",
  another: "6267229004311303657",
  funny: "6266936886405633043",
  softer: "6282760761399841824",
  stronger: "6285289874366928559"
};

function B(text, data, style, icon) {
  const b = { text: text, callback_data: data, style: style };
  if (ICONS[icon]) b.icon_custom_emoji_id = ICONS[icon];
  return b;
}

function BU(text, url, style, icon) {
  const b = { text: text, url: url, style: style };
  if (ICONS[icon]) b.icon_custom_emoji_id = ICONS[icon];
  return b;
}

const scriptMemory = new Map();
const lastRequest = new Map();
const userMode = new Map();
const userState = new Map();
const verified = new Set();

const CHANNELS = [
  ["@Homeofsocialexclusivetools", "https://t.me/Homeofsocialexclusivetools"],
  ["@homeofsocialbackup", "https://t.me/homeofsocialbackup"],
  ["@anointedhubbots", "https://t.me/anointedhubbots"]
];

const MODES = {
  serious: "Serious Human, mature, calm, natural, English, max one emoji.",
  funny: "Funny and playful, English.",
  pidgin: "Nigerian Pidgin, natural and respectful.",
  business: "Business minded, English, clear next step.",
  motivational: "Motivational, English, strong.",
  romantic: "Romantic, English, sweet and soft.",
  savage: "Savage, English, sharp humour, no hate.",
  professional: "Professional, formal clean English."
};

async function tg(method, body) {
  try {
    const r = await fetch(API + "/" + method, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    return await r.json();
  } catch (e) {
    return { ok: false, description: e.message };
  }
}

async function isJoined(userId) {
  if (verified.has(userId)) return true;
  for (const ch of CHANNELS) {
    const r = await tg("getChatMember", { chat_id: ch[0], user_id: userId });
    const s = r.result && r.result.status;
    if (s !== "member" && s !== "administrator" && s !== "creator") return false;
  }
  verified.add(userId);
  return true;
}

const HOME = {
  inline_keyboard: [
    [B("ʀᴇᴘʟʏ ᴛʜᴇɪʀ ᴍᴇssᴀɢᴇ", "state:reply", "primary", "reply")],
    [B("ɢᴇɴᴇʀᴀᴛᴇ sᴄʀɪᴘᴛ", "state:script", "success", "script")],
    [B("ɪᴍᴘʀᴏᴠᴇ ᴍʏ ᴍᴇssᴀɢᴇ", "state:improve", "primary", "improve")],
    [B("ᴍᴏᴅᴇ", "modes", "primary", "mode"), B("ʜᴇʟᴘ", "help", "danger", "help")]
  ]
};

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function show(chatId, msgId, text, buttons) {
  const body = {
    chat_id: chatId,
    text: text,
    parse_mode: "HTML",
    reply_markup: buttons
  };
  if (msgId) {
    body.message_id = msgId;
    return tg("editMessageText", body);
  }
  return tg("sendMessage", body);
}

function homeText(chatId, name) {
  const mode = userMode.get(chatId) || "serious";
  return "𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\n" +
    "Hello <b>" + esc(name) + "</b>, welcome.\n\n" +
    "<blockquote>I generate messages you can copy and send to anyone.\n\nPaste their message, I generate replies to send back.\n\nTell me your situation, I generate a script to send the person.</blockquote>\n\n" +
    "ᴍᴏᴅᴇ: <b>" + (mode === "serious" ? "sᴇʀɪᴏᴜs ʜᴜᴍᴀɴ" : mode.toUpperCase()) + "</b>\n\n" +
    "Choose what you want to do:";
}

async function forceJoin(chatId, msgId) {
  return show(
    chatId,
    msgId,
    "𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\n<blockquote>Before we continue, please join my channels first, then press Verify to unlock ReplyNest.</blockquote>",
    {
      inline_keyboard: [
        [BU("ᴄʜᴀɴɴᴇʟ 1", CHANNELS[0][1], "primary", "channel"), BU("ᴄʜᴀɴɴᴇʟ 2", CHANNELS[1][1], "primary", "channel")],
        [BU("ᴄʜᴀɴɴᴇʟ 3", CHANNELS[2][1], "primary", "channel"), B("ᴠᴇʀɪғʏ", "verify", "success", "verify")]
      ]
    }
  );
}

async function modesMenu(chatId, msgId) {
  return show(
    chatId,
    msgId,
    "<b>ᴄʜᴏᴏsᴇ ᴍᴏᴅᴇ</b>\n\n<blockquote>Serious Human is the default. Mode affects every generated message.</blockquote>",
    {
      inline_keyboard: [
        [B("sᴇʀɪᴏᴜs", "mode:serious", "success", "mode"), B("ғᴜɴɴʏ", "mode:funny", "primary", "funny")],
        [B("ᴘɪᴅɢɪɴ", "mode:pidgin", "primary", "mode"), B("ʙᴜsɪɴᴇss", "mode:business", "primary", "mode")],
        [B("ᴍᴏᴛɪᴠᴀᴛᴇ", "mode:motivational", "success", "mode"), B("ʀᴏᴍᴀɴᴛɪᴄ", "mode:romantic", "danger", "softer")],
        [B("sᴀᴠᴀɢᴇ", "mode:savage", "danger", "stronger"), B("ᴘʀᴏ", "mode:professional", "primary", "mode")],
        [B("ʜᴏᴍᴇ", "home", "danger", "home")]
      ]
    }
  );
}

async function setState(chatId, msgId, state) {
  userState.set(chatId, state);
  if (state === "script") scriptMemory.set(chatId, []);
  const prompts = {
    reply: "<b>ʀᴇᴘʟʏ ᴛʜᴇɪʀ ᴍᴇssᴀɢᴇ</b>\n\n<blockquote>Paste the message someone sent you, exactly as it is.\n\nI will generate 3 replies you can copy and send back.</blockquote>",
    script: "<b>ɢᴇɴᴇʀᴀᴛᴇ sᴄʀɪᴘᴛ</b>\n\n<blockquote>Tell me the situation: who you want to message, what happened, and what you want to achieve.\n\nExample: Generate message to my client who owes me 50k since last week.</blockquote>",
    improve: "<b>ɪᴍᴘʀᴏᴠᴇ ᴍʏ ᴍᴇssᴀɢᴇ</b>\n\n<blockquote>Write your rough message here.\n\nI will rewrite it better for you to copy and send.</blockquote>"
  };
  return show(chatId, msgId, prompts[state], {
    inline_keyboard: [[B("ʜᴏᴍᴇ", "home", "danger", "home")]]
  });
}

function helpText() {
  return "<b>ʜᴏᴡ ᴛᴏ ᴜsᴇ ʀᴇᴘʟʏɴᴇsᴛ</b>\n\n" +
    "<blockquote><b>Reply:</b> paste their message, copy a reply to send back.\n\n<b>Script:</b> tell me the situation, copy the script to send the person.\n\n<b>Improve:</b> write your rough message, copy the better version.</blockquote>";
}

function formatParts(reply, labels) {
  const parts = reply.split(/\n---\n/).map(function (p) { return p.trim(); }).filter(Boolean);
  if (parts.length < 2) return "<pre>" + esc(reply.trim()) + "</pre>";
  return parts.slice(0, labels.length).map(function (p, i) {
    return "<b>" + labels[i] + " — tap to copy</b>\n<pre>" + esc(p) + "</pre>";
  }).join("\n");
}

async function ai(messages) {
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, 15000);
  try {
    const r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + AI_KEY
      },
      body: JSON.stringify({
        model: MODEL,
        messages: messages,
        temperature: 0.6,
        max_tokens: 220,
        stream: false,
        reasoning_effort: "low",
        chat_template_kwargs: { enable_thinking: false }
      })
    });
    const data = await r.json().catch(function () { return {}; });
    const reply = data.choices && data.choices[0] && data.choices[0].message
      ? (data.choices[0].message.content || "").trim()
      : "";
    if (!reply) throw new Error("AI no content, status " + r.status);
    return reply;
  } finally {
    clearTimeout(timer);
  }
}

function animate(chatId, msgId) {
  const frames = [
    "ʀᴇᴀᴅɪɴɢ ʏᴏᴜʀ ᴍᴇssᴀɢᴇ...",
    "ᴜɴᴅᴇʀsᴛᴀɴᴅɪɴɢ ᴛʜᴇ sɪᴛᴜᴀᴛɪᴏɴ...",
    "ɢᴇɴᴇʀᴀᴛɪɴɢ ᴍᴇssᴀɢᴇ...",
    "ᴡʀɪᴛɪɴɢ ғᴏʀ ʏᴏᴜ..."
  ];
  let i = 0;
  tg("sendChatAction", { chat_id: chatId, action: "typing" });
  const timer = setInterval(function () {
    i++;
    tg("editMessageText", {
      chat_id: chatId,
      message_id: msgId,
      text: frames[i % frames.length]
    });
  }, 1200);
  return function () { clearInterval(timer); };
}

async function runAI(chatId, messages, onDone) {
  const sent = await tg("sendMessage", {
    chat_id: chatId,
    text: "ʀᴇᴀᴅɪɴɢ ʏᴏᴜʀ ᴍᴇssᴀɢᴇ..."
  });
  if (!sent.result) return;
  const msgId = sent.result.message_id;
  const stop = animate(chatId, msgId);
  try {
    const reply = await ai(messages);
    stop();
    await onDone(msgId, reply);
  } catch (e) {
    stop();
    await tg("editMessageText", {
      chat_id: chatId,
      message_id: msgId,
      parse_mode: "HTML",
      text: "<blockquote>AI is busy right now. Please send it again.</blockquote>\nError: " + esc(e.message),
      reply_markup: { inline_keyboard: [[B("ʜᴏᴍᴇ", "home", "danger", "home")]] }
    });
  }
}

async function handleReply(chatId, text, mode, state) {
  lastRequest.set(chatId, { text: text, state: state });
  await runAI(chatId, [
    {
      role: "system",
      content: "ReplyNest. Do NOT chat. Only generate messages user can copy and send. Exactly 3 short " +
        (state === "reply" ? "replies to send back" : "improved versions to send") +
        ", separated by a line with only ---. Style: " + MODES[mode] + " No labels, no explanation."
    },
    { role: "user", content: text }
  ], async function (msgId, reply) {
    await tg("editMessageText", {
      chat_id: chatId,
      message_id: msgId,
      parse_mode: "HTML",
      text: "<b>" + (state === "reply" ? "sᴇɴᴅ ᴏɴᴇ ᴏғ ᴛʜᴇsᴇ" : "ɪᴍᴘʀᴏᴠᴇᴅ ᴍᴇssᴀɢᴇ") + "</b>\nᴍᴏᴅᴇ: " +
        (mode === "serious" ? "sᴇʀɪᴏᴜs ʜᴜᴍᴀɴ" : mode) + "\n\n" +
        formatParts(reply, ["Reply 1", "Reply 2", "Reply 3"]) +
        "\n<blockquote>Tap any message to copy it.</blockquote>",
      reply_markup: {
        inline_keyboard: [
          [B("ᴀɴᴏᴛʜᴇʀ 3", "another", "primary", "another"), B("ғᴜɴɴʏ ᴠᴇʀsɪᴏɴ", "funny", "success", "funny")],
          [B("ʀᴇᴘʟʏ", "state:reply", "primary", "reply"), B("sᴄʀɪᴘᴛ", "state:script", "success", "script")],
          [B("ʜᴏᴍᴇ", "home", "danger", "home")]
        ]
      }
    });
  });
}

function scriptSystem(mode, tone) {
  const toneText = tone === "softer"
    ? "Softer and polite."
    : tone === "stronger"
      ? "Stronger and firmer, still respectful."
      : "";
  return "ReplyNest. Do NOT chat with user. Only generate a short message/script user can copy and send to another person. " +
    "If who to message or goal is missing, output exactly: ASK: plus ONE short question. " +
    "Else output main script, then short version, separated by a line with only ---. " +
    "Style: " + MODES[mode] + " " + toneText + " No labels, no explanation.";
}

async function showScript(chatId, msgId, reply, mode) {
  if (reply.startsWith("ASK:")) {
    await tg("editMessageText", {
      chat_id: chatId,
      message_id: msgId,
      parse_mode: "HTML",
      text: "<blockquote>" + esc(reply.replace("ASK:", "").trim()) + "</blockquote>",
      reply_markup: { inline_keyboard: [[B("ʜᴏᴍᴇ", "home", "danger", "home")]] }
    });
    return;
  }
  await tg("editMessageText", {
    chat_id: chatId,
    message_id: msgId,
    parse_mode: "HTML",
    text: "<b>sᴇɴᴅ ᴛʜɪs sᴄʀɪᴘᴛ</b>\nᴍᴏᴅᴇ: " + (mode === "serious" ? "sᴇʀɪᴏᴜs ʜᴜᴍᴀɴ" : mode) + "\n\n" +
      formatParts(reply, ["Main Script", "Short Version"]) +
      "\n<blockquote>Tap script to copy it.</blockquote>",
    reply_markup: {
      inline_keyboard: [
        [B("ᴀɴᴏᴛʜᴇʀ ᴠᴇʀsɪᴏɴ", "script_now", "primary", "another")],
        [B("sᴏғᴛᴇʀ", "script_softer", "success", "softer"), B("sᴛʀᴏɴɢᴇʀ", "script_stronger", "danger", "stronger")],
        [B("ɴᴇᴡ sᴄʀɪᴘᴛ", "state:script", "success", "script"), B("ʜᴏᴍᴇ", "home", "danger", "home")]
      ]
    }
  });
}

async function handleScript(chatId, text, mode) {
  const history = scriptMemory.get(chatId) || [];
  history.push({ role: "user", content: text });
  scriptMemory.set(chatId, history.slice(-8));
  await runAI(chatId, [
    { role: "system", content: scriptSystem(mode, "normal") }
  ].concat(history), async function (msgId, reply) {
    history.push({ role: "assistant", content: reply });
    scriptMemory.set(chatId, history.slice(-8));
    await showScript(chatId, msgId, reply, mode);
  });
}

async function regenerateScript(chatId, msgId, tone) {
  const mode = userMode.get(chatId) || "serious";
  const history = scriptMemory.get(chatId) || [];
  const stop = animate(chatId, msgId);
  try {
    const reply = await ai([
      { role: "system", content: scriptSystem(mode, tone) }
    ].concat(history).concat([
      { role: "user", content: "Generate another version of the script to send." }
    ]));
    stop();
    await showScript(chatId, msgId, reply, mode);
  } catch (e) {
    stop();
    await tg("editMessageText", {
      chat_id: chatId,
      message_id: msgId,
      parse_mode: "HTML",
      text: "<blockquote>AI is busy. Press Another Version again.</blockquote>\nError: " + esc(e.message),
      reply_markup: {
        inline_keyboard: [
          [B("ᴀɴᴏᴛʜᴇʀ ᴠᴇʀsɪᴏɴ", "script_now", "primary", "another")],
          [B("ʜᴏᴍᴇ", "home", "danger", "home")]
        ]
      }
    });
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("ReplyNest Bot running");
  }
  const u = req.body || {};
  try {
    if (u.message) {
      const m = u.message;
      const chatId = m.chat.id;
      const userId = m.from.id;
      const name = (m.from && m.from.first_name) || "friend";
      const raw = (m.text || "").trim();
      const entities = m.entities || [];
      const premium = entities.filter(function (e) {
        return e.type === "custom_emoji";
      });

      if (premium.length) {
        const ids = premium.map(function (e) {
          return e.custom_emoji_id;
        }).join("\n");
        await tg("sendMessage", {
          chat_id: chatId,
          text: "Premium Icon ID:\n" + ids
        });
      } else if (raw.startsWith("/icontest")) {
        const r = await tg("sendMessage", {
          chat_id: chatId,
          text: "ɪᴄᴏɴ ᴛᴇsᴛ",
          reply_markup: {
            inline_keyboard: [[
              B("ʙʟᴜᴇ", "home", "primary", "reply"),
              B("ɢʀᴇᴇɴ", "home", "success", "script"),
              B("ʀᴇᴅ", "home", "danger", "stronger")
            ]]
          }
        });
        if (!r.ok) {
          await tg("sendMessage", {
            chat_id: chatId,
            text: "Icon error: " + r.description
          });
        }
      } else if (raw.startsWith("/ping")) {
        await tg("sendMessage", {
          chat_id: chatId,
          parse_mode: "HTML",
          text: "<blockquote>ʀᴇᴘʟʏɴᴇsᴛ ᴀᴄᴛɪᴠᴇ. I am here.</blockquote>"
        });
      } else if (raw.startsWith("/start") && m.chat.type === "private" && !(await isJoined(userId))) {
        await forceJoin(chatId, null);
      } else if (raw.startsWith("/start")) {
        userState.set(chatId, "reply");
        await show(chatId, null, homeText(chatId, name), HOME);
      } else if (raw.startsWith("/reply")) {
        await setState(chatId, null, "reply");
      } else if (raw.startsWith("/script")) {
        await setState(chatId, null, "script");
      } else if (raw.startsWith("/improve")) {
        await setState(chatId, null, "improve");
      } else if (raw.startsWith("/mode")) {
        await modesMenu(chatId, null);
      } else if (raw.startsWith("/help")) {
        await show(chatId, null, helpText(), HOME);
      } else {
        const mode = userMode.get(chatId) || "serious";
        const state = userState.get(chatId) || "reply";
        let text = raw;
        if (m.photo) text = m.caption || "Someone sent a photo. Generate a reply to send back.";
        else if (m.sticker) text = "Someone sent a sticker. Generate a reply to send back.";
        else if (m.voice || m.audio) text = "Someone sent a voice note. Generate a reply to send back.";
        else if (m.document) text = "Someone sent a document. Generate a reply to send back.";
        else if (m.video) text = m.caption || "Someone sent a video. Generate a reply to send back.";
        else if (!text) text = "Someone sent a message. Generate a reply to send back.";

        if (state === "script") {
          await handleScript(chatId, text, mode);
        } else {
          await handleReply(chatId, text, mode, state);
        }
      }
    }

    if (u.callback_query) {
      const q = u.callback_query;
      const chatId = q.message.chat.id;
      const msgId = q.message.message_id;
      const userId = q.from.id;
      const name = (q.from && q.from.first_name) || "friend";
      const data = q.data;

      await tg("answerCallbackQuery", { callback_query_id: q.id });

      if (data === "verify") {
        verified.delete(userId);
        if (await isJoined(userId)) {
          userState.set(chatId, "reply");
          await show(chatId, msgId, homeText(chatId, name), HOME);
        } else {
          await tg("answerCallbackQuery", {
            callback_query_id: q.id,
            text: "You have not joined all 3 channels yet.",
            show_alert: true
          });
          await forceJoin(chatId, msgId);
        }
      } else if (data === "home") {
        await show(chatId, msgId, homeText(chatId, name), HOME);
      } else if (data === "modes") {
        await modesMenu(chatId, msgId);
      } else if (data === "help") {
        await show(chatId, msgId, helpText(), HOME);
      } else if (data.startsWith("mode:")) {
        userMode.set(chatId, data.split(":")[1]);
        await show(chatId, msgId, homeText(chatId, name), HOME);
      } else if (data.startsWith("state:")) {
        await setState(chatId, msgId, data.split(":")[1]);
      } else if (data === "another" || data === "funny") {
        const last = lastRequest.get(chatId);
        if (last) {
          await handleReply(
            chatId,
            last.text,
            data === "funny" ? "funny" : (userMode.get(chatId) || "serious"),
            last.state
          );
        }
      } else if (data === "script_now") {
        await regenerateScript(chatId, msgId, "normal");
      } else if (data === "script_softer") {
        await regenerateScript(chatId, msgId, "softer");
      } else if (data === "script_stronger") {
        await regenerateScript(chatId, msgId, "stronger");
      }
    }
  } catch (e) {
    console.error(e);
  }
  return res.status(200).json({ ok: true });
}
