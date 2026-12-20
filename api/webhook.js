const TOKEN = process.env.BOT_TOKEN;
const AI_KEY = process.env.NVIDIA_API_KEY;
const API = `https://api.telegram.org/bot${TOKEN}`;

const memory = new Map();
const userMode = new Map();
const userState = new Map();

const CHANNELS = [
  { username:"@Homeofsocialexclusivetools", url:"https://t.me/Homeofsocialexclusivetools" },
  { username:"@homeofsocialbackup", url:"https://t.me/homeofsocialbackup" },
  { username:"@anointedhubbots", url:"https://t.me/anointedhubbots" }
];

const MODES = {
  serious:"Serious Human. Mature, calm, thoughtful and natural like a real person. No jokes anyhow, no robot talk. Maximum one emoji.",
  funny:"Funny and playful, make person laugh but still reply well.",
  pidgin:"Nigerian Pidgin, natural and respectful.",
  business:"Business minded, money, client, sales, clear next step.",
  motivational:"Motivational, strong, encourage person, no give up.",
  romantic:"Romantic, sweet, caring and soft.",
  savage:"Savage, sharp, blunt humour. No hate speech.",
  professional:"Professional, formal, clean English."
};

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function tg(method, body){
  const r = await fetch(`${API}/${method}`,{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify(body)
  });
  return r.json();
}

async function isJoined(userId){
  for(const ch of CHANNELS){
    try{
      const r = await tg("getChatMember",{chat_id:ch.username,user_id:userId});
      if(!["member","administrator","creator"].includes(r.result?.status)) return false;
    }catch{ return false; }
  }
  return true;
}

async function forceJoin(chatId,msgId){
  const body = {
    chat_id:chatId,
    text:"𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\nBefore we continue, please join my channels first.\n\nAfter joining all 3 channels, press Verify.",
    reply_markup:{inline_keyboard:[
      [{text:"Channel 1",url:CHANNELS[0].url}],
      [{text:"Channel 2",url:CHANNELS[1].url}],
      [{text:"Channel 3",url:CHANNELS[2].url}],
      [{text:"✅ Verify",callback_data:"verify"}]
    ]}
  };
  if(msgId) await tg("editMessageText",{...body,message_id:msgId});
  else await tg("sendMessage",body);
}

async function home(chatId,msgId,name){
  const mode = userMode.get(chatId) || "serious";
  const body = {
    chat_id:chatId,
    text:`𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\nHello ${name}.\n\nPaste any message, I go generate perfect reply for you.\n\nMode: ${mode==="serious" ? "SERIOUS HUMAN" : mode.toUpperCase()}`,
    reply_markup:{inline_keyboard:[
      [{text:"💬 Reply To Their Message",callback_data:"state:reply"}],
      [{text:"✍️ Improve My Reply",callback_data:"state:improve"},{text:"✨ Generate Message",callback_data:"state:generate"}],
      [{text:"🧠 Chat With Bot",callback_data:"state:chat"}],
      [{text:"🎭 Change Mode",callback_data:"modes"}]
    ]}
  };
  if(msgId) await tg("editMessageText",{...body,message_id:msgId});
  else await tg("sendMessage",body);
}

async function modesMenu(chatId,msgId){
  await tg("editMessageText",{
    chat_id:chatId,
    message_id:msgId,
    text:"🎭 Choose reply mode:",
    reply_markup:{inline_keyboard:[
      [{text:"🧠 Serious Human",callback_data:"mode:serious"},{text:"😂 Funny",callback_data:"mode:funny"}],
      [{text:"🇳🇬 Pidgin",callback_data:"mode:pidgin"},{text:"💼 Business",callback_data:"mode:business"}],
      [{text:"🔥 Motivational",callback_data:"mode:motivational"},{text:"❤️ Romantic",callback_data:"mode:romantic"}],
      [{text:"😈 Savage",callback_data:"mode:savage"},{text:"👔 Professional",callback_data:"mode:professional"}],
      [{text:"⬅️ Back",callback_data:"home"}]
    ]}
  });
}

async function askAI(userId,name,text,mode,state){
  let system = "";

  if(state === "reply"){
    system = `You are ReplyNest Bot, created by AnointedHub.
User will paste a message someone sent them.
Generate exactly 3 different perfect replies they can copy and send.
Style: ${MODES[mode]}
Format exactly:
1. reply one
2. reply two
3. reply three
No explanation. No introduction. Fit any situation.`;
  }
  else if(state === "improve"){
    system = `You are ReplyNest Bot, created by AnointedHub.
User will write a rough reply. Rewrite it better.
Give exactly 3 improved versions.
Style: ${MODES[mode]}
Format:
1. version one
2. version two
3. version three
No explanation.`;
  }
  else if(state === "generate"){
    system = `You are ReplyNest Bot, created by AnointedHub.
User describes a situation. Write ONE ready-to-send message they can copy.
Style: ${MODES[mode]}
Output only the message. No explanation.`;
  }
  else{
    system = `You are ReplyNest Bot, created by AnointedHub.
Chat like a serious human. Reply to any message, any situation, always know what to say.
Style: ${MODES[mode]}
Reply 1 to 4 sentences. Ask follow-up when needed.
Never mention any AI provider, API, or model name.
User name is ${name}.`;
  }

  const history = state === "chat" ? (memory.get(userId) || []) : [];
  const messages = [
    {role:"system",content:system},
    ...history,
    {role:"user",content:text}
  ];

  const r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions",{
    method:"POST",
    headers:{
      "Content-Type":"application/json",
      "Authorization":`Bearer ${AI_KEY}`
    },
    body:JSON.stringify({
      model:"meta/llama-3.1-8b-instruct",
      messages,
      temperature:0.8,
      top_p:0.9,
      max_tokens:450
    })
  });

  const data = await r.json();
  const reply = data.choices?.[0]?.message?.content?.trim();
  if(!reply) throw new Error("No reply generated");

  if(state === "chat"){
    history.push({role:"user",content:text},{role:"assistant",content:reply});
    memory.set(userId,history.slice(-12));
  }

  return reply;
}

async function transitionReply(chatId,finalText,keyboard){
  const sent = await tg("sendMessage",{chat_id:chatId,text:"⏳ Reading message..."});
  const msgId = sent.result.message_id;

  await sleep(600);
  await tg("editMessageText",{chat_id:chatId,message_id:msgId,text:"🧠 Thinking of best reply..."});

  await tg("sendChatAction",{chat_id:chatId,action:"typing"});
  await sleep(800);

  await tg("editMessageText",{chat_id:chatId,message_id:msgId,text:"✍️ Writing reply..."});
  await sleep(600);

  await tg("editMessageText",{
    chat_id:chatId,
    message_id:msgId,
    text:finalText,
    parse_mode:"HTML",
    reply_markup:keyboard
  });
}

export default async function handler(req,res){
  if(req.method !== "POST") return res.status(200).send("ReplyNest Bot running");
  const u = req.body || {};

  try{
    if(u.message){
      const m = u.message;
      const chatId = m.chat.id;
      const userId = m.from.id;
      const name = m.from?.first_name || "friend";

      if(m.chat.type === "private" && !(await isJoined(userId))){
        await forceJoin(chatId,null);
        return res.status(200).json({ok:true});
      }

      if(m.text?.startsWith("/start")){
        userState.set(chatId,"reply");
        await home(chatId,null,name);
        return res.status(200).json({ok:true});
      }

      const mode = userMode.get(chatId) || "serious";
      const state = userState.get(chatId) || "reply";

      let text = m.text || "";
      if(m.photo) text = m.caption || "User sent a photo. Generate a reply to this photo.";
      else if(m.sticker) text = `User sent a sticker ${m.sticker.emoji || ""}. Generate a reply.`;
      else if(m.voice || m.audio) text = "User sent a voice note. Generate a reply and ask for the main point in text.";
      else if(m.document) text = `User sent a document named ${m.document.file_name || "file"}. Generate a reply.`;
      else if(m.video) text = m.caption || "User sent a video. Generate a reply.";
      else if(m.location) text = "User sent their location. Generate a reply.";
      else if(!text) text = "User sent a message. Generate a reply.";

      let reply;
      try{
        reply = await askAI(userId,name,text,mode,state);
      }catch(e){
        console.error(e);
        reply = "I understand. Please tell me more, I am listening.";
      }

      const title =
        state === "reply" ? "💬 Reply Options" :
        state === "improve" ? "✍️ Improved Reply" :
        state === "generate" ? "✨ Generated Message" :
        "🧠 ReplyNest";

      await transitionReply(
        chatId,
        `<b>${title}</b> (${mode==="serious" ? "Serious Human" : mode})\n\n<code>${reply.replace(/</g,"&lt;")}</code>\n\nTap to copy.`,
        {inline_keyboard:[
          [{text:"💬 Reply Again",callback_data:"state:reply"},{text:"✨ Generate",callback_data:"state:generate"}],
          [{text:"🏠 Home",callback_data:"home"},{text:"🎭 Mode",callback_data:"modes"}]
        ]}
      );
    }

    if(u.callback_query){
      const q = u.callback_query;
      const chatId = q.message.chat.id;
      const msgId = q.message.message_id;
      const userId = q.from.id;
      const name = q.from?.first_name || "friend";
      const data = q.data;

      await tg("answerCallbackQuery",{callback_query_id:q.id});

      if(data === "verify"){
        await tg("editMessageText",{chat_id:chatId,message_id:msgId,text:"⏳ Checking channels..."});
        await sleep(700);

        if(await isJoined(userId)){
          userState.set(chatId,"reply");
          await home(chatId,msgId,name);
        }else{
          await tg("answerCallbackQuery",{
            callback_query_id:q.id,
            text:"You have not joined all 3 channels yet.",
            show_alert:true
          });
          await forceJoin(chatId,msgId);
        }
      }
      else if(data === "home"){
        await home(chatId,msgId,name);
      }
      else if(data === "modes"){
        await modesMenu(chatId,msgId);
      }
      else if(data.startsWith("mode:")){
        userMode.set(chatId,data.split(":")[1]);
        await home(chatId,msgId,name);
      }
      else if(data.startsWith("state:")){
        const state = data.split(":")[1];
        userState.set(chatId,state);

        const prompts = {
          reply:"💬 <b>Reply To Their Message</b>\n\nPaste the message person send you.\nI go give you 3 perfect replies.",
          improve:"✍️ <b>Improve My Reply</b>\n\nWrite your rough reply.\nI go polish am give you 3 versions.",
          generate:"✨ <b>Generate Message</b>\n\nTell me situation.\nExample: <code>Message client wey never pay me</code>",
          chat:"🧠 <b>Chat With Bot</b>\n\nSend any message, any situation. I go reply serious like human."
        };

        await tg("editMessageText",{
          chat_id:chatId,
          message_id:msgId,
          text:prompts[state],
          parse_mode:"HTML",
          reply_markup:{inline_keyboard:[
            [{text:"⬅️ Back",callback_data:"home"}]
          ]}
        });
      }
    }
  }catch(e){
    console.error(e);
  }

  res.status(200).json({ok:true});
}
