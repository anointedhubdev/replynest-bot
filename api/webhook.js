const TOKEN = process.env.BOT_TOKEN;
const AI_KEY = process.env.NVIDIA_API_KEY;
const API = "https://api.telegram.org/bot" + TOKEN;
const MODEL = "thinkingmachines/inkling-2-mini";
export const maxDuration = 60;

const scriptMemory = new Map();
const lastRequest = new Map();
const userMode = new Map();
const userState = new Map();
const verified = new Set();

const CHANNELS = [
  ["@Homeofsocialexclusivetools","https://t.me/Homeofsocialexclusivetools"],
  ["@homeofsocialbackup","https://t.me/homeofsocialbackup"],
  ["@anointedhubbots","https://t.me/anointedhubbots"]
];

const MODES = {
  serious:"Serious Human, mature, calm, natural, English, max one emoji.",
  funny:"Funny and playful, English.",
  pidgin:"Nigerian Pidgin, natural and respectful.",
  business:"Business minded, English, clear next step.",
  motivational:"Motivational, English, strong.",
  romantic:"Romantic, English, sweet and soft.",
  savage:"Savage, English, sharp humour, no hate.",
  professional:"Professional, formal clean English."
};

async function tg(method, body) {
  try {
    const r = await fetch(API + "/" + method, {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(body)
    });
    return await r.json();
  } catch(e) { return {ok:false}; }
}

async function isJoined(userId) {
  if (verified.has(userId)) return true;
  for (const ch of CHANNELS) {
    const r = await tg("getChatMember", {chat_id:ch[0], user_id:userId});
    const s = r.result && r.result.status;
    if (s !== "member" && s !== "administrator" && s !== "creator") return false;
  }
  verified.add(userId);
  return true;
}

const HOME = {inline_keyboard:[
  [{text:"💬 Reply Their Message", callback_data:"state:reply"}],
  [{text:"🎬 Generate Script", callback_data:"state:script"}],
  [{text:"✍️ Improve My Message", callback_data:"state:improve"}],
  [{text:"🎭 Mode", callback_data:"modes"}, {text:"ℹ️ Help", callback_data:"help"}]
]};

async function show(chatId, msgId, text, buttons) {
  const body = {chat_id:chatId, text:text, reply_markup:buttons};
  if (msgId) return tg("editMessageText", {...body, message_id:msgId});
  return tg("sendMessage", body);
}

function homeText(chatId, name) {
  const mode = userMode.get(chatId) || "serious";
  return "𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\nHello " + name + ", welcome.\n\nI generate messages you\ncan copy and send to anyone.\n\nPaste their message, I generate\nreplies to send back.\n\nTell me your situation, I generate\na script to send the person.\n\nMode: " + (mode === "serious" ? "SERIOUS HUMAN" : mode.toUpperCase()) + "\n\nChoose what you want to do:";
}

async function forceJoin(chatId, msgId) {
  return show(chatId, msgId,
    "𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\nBefore we continue, please join\nmy channels first, then press\nVerify to unlock ReplyNest.",
    {inline_keyboard:[
      [{text:"Channel 1", url:CHANNELS[0][1]}, {text:"Channel 2", url:CHANNELS[1][1]}],
      [{text:"Channel 3", url:CHANNELS[2][1]}, {text:"✅ Verify", callback_data:"verify"}]
    ]});
}

async function modesMenu(chatId, msgId) {
  return show(chatId, msgId,
    "🎭 Choose mode\n\nSerious Human is the default.\nMode affects every generated message.",
    {inline_keyboard:[
      [{text:"🧠 Serious", callback_data:"mode:serious"}, {text:"😂 Funny", callback_data:"mode:funny"}],
      [{text:"🇳🇬 Pidgin", callback_data:"mode:pidgin"}, {text:"💼 Business", callback_data:"mode:business"}],
      [{text:"🔥 Motivate", callback_data:"mode:motivational"}, {text:"❤️ Romantic", callback_data:"mode:romantic"}],
      [{text:"😈 Savage", callback_data:"mode:savage"}, {text:"👔 Pro", callback_data:"mode:professional"}],
      [{text:"🏠 Home", callback_data:"home"}]
    ]});
}

async function setState(chatId, msgId, state) {
  userState.set(chatId, state);
  if (state === "script") scriptMemory.set(chatId, []);
  const prompts = {
    reply:"💬 Reply Their Message\n\nPaste the message someone\nsent you, exactly as it is.\n\nI will generate 3 replies\nyou can copy and send back.",
    script:"🎬 Generate Script\n\nTell me the situation:\nwho you want to message,\nwhat happened, and what\nyou want to achieve.\n\nExample: Generate message to\nmy client who owes me 50k\nsince last week.",
    improve:"✍️ Improve My Message\n\nWrite your rough message here.\n\nI will rewrite it better\nfor you to copy and send."
  };
  return show(chatId, msgId, prompts[state],
    {inline_keyboard:[[{text:"🏠 Home", callback_data:"home"}]]});
}

function esc(s) {
  return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

function formatParts(reply, labels) {
  let parts = reply.split(/\n---\n/).map(p => p.trim()).filter(Boolean);
  if (parts.length < 2) return "<pre>" + esc(reply.trim()) + "</pre>";
  return parts.slice(0, labels.length)
    .map((p,i) => "<b>" + labels[i] + " — tap to copy</b>\n<pre>" + esc(p) + "</pre>")
    .join("\n");
}

async function tryAI(messages) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method:"POST",
      signal:controller.signal,
      headers:{"Content-Type":"application/json", "Authorization":"Bearer " + AI_KEY},
      body:JSON.stringify({
        model:MODEL, messages:messages, temperature:0.7,
        max_tokens:400, stream:false, reasoning_effort:"low",
        chat_template_kwargs:{enable_thinking:false}
      })
    });
    const data = await r.json().catch(() => ({}));
    const reply = data.choices && data.choices[0] && data.choices[0].message
      ? (data.choices[0].message.content || "").trim() : "";
    if (!reply) throw new Error("AI no content, status " + r.status);
    return reply;
  } finally { clearTimeout(timer); }
}

async function ai(messages) {
  let err;
  for (let i = 0; i < 2; i++) {
    try { return await tryAI(messages); } catch(e) { err = e; }
  }
  throw err;
}

function animate(chatId, msgId) {
  const frames = [
    "👀 Reading your message","👀 Reading your message.","👀 Reading your message..","👀 Reading your message...",
    "🧠 Understanding the situation","🧠 Understanding the situation.","🧠 Understanding the situation..",
    "💭 Generating message","💭 Generating message.","💭 Generating message..",
    "✍️ Writing for you...","✨ Polishing...","✅ Almost ready..."
  ];
  const bars = ["▰▱▱▱▱","▰▰▱▱▱","▰▰▰▱▱","▰▰▰▰▱","▰▰▰▰▰"];
  let i = 0;
  const timer = setInterval(() => {
    tg("editMessageText", {chat_id:chatId, message_id:msgId,
      text:frames[i % frames.length] + "\n\n" + bars[Math.min(Math.floor(i/3), 4)]});
    tg("sendChatAction", {chat_id:chatId, action:"typing"});
    i++;
  }, 700);
  return () => clearInterval(timer);
}

async function runAI(chatId, messages, onDone) {
  const sent = await tg("sendMessage", {chat_id:chatId, text:"👀 Reading your message\n\n▰▱▱▱▱"});
  if (!sent.result) return;
  const msgId = sent.result.message_id;
  const stop = animate(chatId, msgId);
  try {
    const reply = await ai(messages);
    stop();
    await onDone(msgId, reply);
  } catch(e) {
    stop();
    await tg("editMessageText", {chat_id:chatId, message_id:msgId,
      text:"⚠️ AI is busy right now. Please send it again.\n\nError: " + e.message,
      reply_markup:{inline_keyboard:[[{text:"🏠 Home", callback_data:"home"}]]}});
  }
}

async function handleReply(chatId, text, mode, state) {
  lastRequest.set(chatId, {text:text, state:state});
  await runAI(chatId, [
    {role:"system", content:"ReplyNest by AnointedHub. You do NOT chat with the user. You only generate messages the user can copy and send to another person. Give exactly 3 " +
      (state === "reply" ? "replies the user can send back to the person who sent this message" : "improved versions of the user's message to send") +
      ", separated by a line with only ---. Style: " + MODES[mode] + " No numbering, no labels, no explanation."},
    {role:"user", content:text}
  ], async (msgId, reply) => {
    await tg("editMessageText", {chat_id:chatId, message_id:msgId, parse_mode:"HTML",
      text:"<b>" + (state === "reply" ? "💬 Send One Of These" : "✍️ Improved Message") + "</b>\nMode: " +
        (mode === "serious" ? "Serious Human" : mode) + "\n\n" +
        formatParts(reply, ["Reply 1","Reply 2","Reply 3"]) + "\nTap any message to copy it.",
      reply_markup:{inline_keyboard:[
        [{text:"🔄 Another 3", callback_data:"another"}, {text:"😂 Funny Version", callback_data:"funny"}],
        [{text:"💬 Reply", callback_data:"state:reply"}, {text:"🎬 Script", callback_data:"state:script"}],
        [{text:"🏠 Home", callback_data:"home"}]
      ]}});
  });
}

function scriptSystem(mode, tone) {
  const toneText = tone === "softer" ? "Make it softer and more polite."
    : tone === "stronger" ? "Make it stronger and firmer, still respectful." : "";
  return "ReplyNest by AnointedHub. You do NOT chat with the user and you do NOT reply to the user. Your only job is to generate a message/script the user can copy and send to another person, based on the situation they described. " +
    "If who to message or what they want to achieve is missing, output exactly: ASK: followed by ONE short question. " +
    "If you have enough information, output main script, then short version, separated by a line with only ---. " +
    "Style: " + MODES[mode] + " " + toneText + " No labels, no explanation, never write as if you are talking to the user.";
}

async function showScript(chatId, msgId, reply, mode) {
  if (reply.startsWith("ASK:")) {
    await tg("editMessageText", {chat_id:chatId, message_id:msgId,
      text:"🎬 " + reply.replace("ASK:","").trim(),
      reply_markup:{inline_keyboard:[[{text:"🏠 Home", callback_data:"home"}]]}});
    return;
  }
  await tg("editMessageText", {chat_id:chatId, message_id:msgId, parse_mode:"HTML",
    text:"<b>🎬 Send This Script</b>\nMode: " + (mode === "serious" ? "Serious Human" : mode) + "\n\n" +
      formatParts(reply, ["Main Script","Short Version"]) + "\nTap script to copy it.",
    reply_markup:{inline_keyboard:[
      [{text:"🔄 Another Version", callback_data:"script_now"}],
      [{text:"✍️ Softer", callback_data:"script_softer"}, {text:"🔥 Stronger", callback_data:"script_stronger"}],
      [{text:"🎬 New Script", callback_data:"state:script"}, {text:"🏠 Home", callback_data:"home"}]
    ]}});
}

async function handleScript(chatId, text, mode) {
  const history = scriptMemory.get(chatId) || [];
  history.push({role:"user", content:text});
  scriptMemory.set(chatId, history.slice(-12));
  await runAI(chatId, [
    {role:"system", content:scriptSystem(mode, "normal")},
    ...history
  ], async (msgId, reply) => {
    history.push({role:"assistant", content:reply});
    scriptMemory.set(chatId, history.slice(-12));
    await showScript(chatId, msgId, reply, mode);
  });
}

async function regenerateScript(chatId, msgId, tone) {
  const mode = userMode.get(chatId) || "serious";
  const history = scriptMemory.get(chatId) || [];
  const stop = animate(chatId, msgId);
  try {
    const reply = await ai([
      {role:"system", content:scriptSystem(mode, tone)},
      ...history,
      {role:"user", content:"Generate another version of the script to send."}
    ]);
    stop();
    await showScript(chatId, msgId, reply, mode);
  } catch(e) {
    stop();
    await tg("editMessageText", {chat_id:chatId, message_id:msgId,
      text:"⚠️ AI is busy. Press Another Version again.\n\nError: " + e.message,
      reply_markup:{inline_keyboard:[
        [{text:"🔄 Another Version", callback_data:"script_now"}],
        [{text:"🏠 Home", callback_data:"home"}]
      ]}});
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(200).send("ReplyNest Bot running");
  const u = req.body || {};
  try {
    if (u.message) {
      const m = u.message;
      const chatId = m.chat.id;
      const userId = m.from.id;
      const name = (m.from && m.from.first_name) || "friend";
      const raw = (m.text || "").trim();

      if (raw.startsWith("/ping")) {
        await tg("sendMessage", {chat_id:chatId, text:"🟢 ReplyNest active. I am here."});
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
        await show(chatId, null,
          "ℹ️ How to use ReplyNest\n\n💬 Reply: paste their message, copy a reply to send back.\n\n🎬 Script: tell me the situation, copy the script to send the person.\n\n✍️ Improve: write your rough message, copy the better version.",
          HOME);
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

        if (state === "script") await handleScript(chatId, text, mode);
        else await handleReply(chatId, text, mode, state);
      }
    }

    if (u.callback_query) {
      const q = u.callback_query;
      const chatId = q.message.chat.id;
      const msgId = q.message.message_id;
      const userId = q.from.id;
      const name = (q.from && q.from.first_name) || "friend";
      const data = q.data;
      await tg("answerCallbackQuery", {callback_query_id:q.id});

      if (data === "verify") {
        verified.delete(userId);
        if (await isJoined(userId)) {
          userState.set(chatId, "reply");
          await show(chatId, msgId, homeText(chatId, name), HOME);
        } else {
          await tg("answerCallbackQuery", {callback_query_id:q.id,
            text:"You have not joined all 3 channels yet.", show_alert:true});
          await forceJoin(chatId, msgId);
        }
      } else if (data === "home") {
        await show(chatId, msgId, homeText(chatId, name), HOME);
      } else if (data === "modes") {
        await modesMenu(chatId, msgId);
      } else if (data === "help") {
        await show(chatId, msgId,
          "ℹ️ How to use ReplyNest\n\n💬 Reply: paste their message, copy a reply to send back.\n\n🎬 Script: tell me the situation, copy the script to send the person.\n\n✍️ Improve: write your rough message, copy the better version.",
          HOME);
      } else if (data.startsWith("mode:")) {
        userMode.set(chatId, data.split(":")[1]);
        await show(chatId, msgId, homeText(chatId, name), HOME);
      } else if (data.startsWith("state:")) {
        await setState(chatId, msgId, data.split(":")[1]);
      } else if (data === "another" || data === "funny") {
        const last = lastRequest.get(chatId);
        if (last) await handleReply(chatId, last.text,
          data === "funny" ? "funny" : (userMode.get(chatId) || "serious"), last.state);
      } else if (data === "script_now") {
        await regenerateScript(chatId, msgId, "normal");
      } else if (data === "script_softer") {
        await regenerateScript(chatId, msgId, "softer");
      } else if (data === "script_stronger") {
        await regenerateScript(chatId, msgId, "stronger");
      }
    }
  } catch(e) { console.error(e); }
  return res.status(200).json({ok:true});
}
