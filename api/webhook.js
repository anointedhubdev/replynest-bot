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
  serious:"Serious Human. Mature, calm, thoughtful, natural like real person. No robot talk. Maximum one emoji.",
  funny:"Funny and playful, make person laugh but reply well.",
  pidgin:"Nigerian Pidgin, natural and respectful.",
  business:"Business minded, money, client, sales, clear next step.",
  motivational:"Motivational, strong, encourage person.",
  romantic:"Romantic, sweet, caring and soft.",
  savage:"Savage, sharp, blunt humour. No hate speech.",
  professional:"Professional, formal, clean English."
};

const sleep = ms => new Promise(r=>setTimeout(r,ms));

const MENU_KEYBOARD = {
  keyboard:[
    [{text:"💬 Reply"},{text:"✍️ Improve"}],
    [{text:"✨ Generate"},{text:"🧠 Chat"}],
    [{text:"🎭 Mode"},{text:"🏠 Home"}]
  ],
  resize_keyboard:true,
  is_persistent:true
};

async function tg(method,body){
  const r=await fetch(`${API}/${method}`,{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify(body)
  });
  return r.json();
}

async function isJoined(userId){
  for(const ch of CHANNELS){
    try{
      const r=await tg("getChatMember",{chat_id:ch.username,user_id:userId});
      if(!["member","administrator","creator"].includes(r.result?.status)) return false;
    }catch{ return false; }
  }
  return true;
}

async function forceJoin(chatId,msgId){
  const body={
    chat_id:chatId,
    text:"𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\nBefore we continue, please join\nmy channels first, then press\nVerify to unlock ReplyNest.\n\nAfter joining all 3 channels,\npress the Verify button below.",
    reply_markup:{inline_keyboard:[
      [{text:"Channel 1",url:CHANNELS[0].url},{text:"Channel 2",url:CHANNELS[1].url}],
      [{text:"Channel 3",url:CHANNELS[2].url},{text:"✅ Verify",callback_data:"verify"}]
    ]}
  };
  if(msgId) await tg("editMessageText",{...body,message_id:msgId});
  else await tg("sendMessage",body);
}

async function home(chatId,msgId,name){
  const mode=userMode.get(chatId)||"serious";
  const text=
`𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\nHello ${name}, welcome.\n\nPaste any message wey person\nsend you, I go generate perfect\nreply wey you fit copy and send.\n\nYou fit also improve your reply,\ngenerate fresh message, or chat\nwith me for any situation.\n\nMode: ${mode==="serious"?"SERIOUS HUMAN":mode.toUpperCase()}\n\nChoose wetin you wan do:`;

  const keyboard={inline_keyboard:[
    [{text:"💬 Reply",callback_data:"state:reply"},{text:"✍️ Improve",callback_data:"state:improve"}],
    [{text:"✨ Generate",callback_data:"state:generate"},{text:"🧠 Chat",callback_data:"state:chat"}],
    [{text:"🎭 Mode",callback_data:"modes"},{text:"ℹ️ Help",callback_data:"help"}]
  ]};

  if(msgId){
    await tg("editMessageText",{chat_id:chatId,message_id:msgId,text,reply_markup:keyboard});
  }else{
    await tg("sendMessage",{chat_id:chatId,text,reply_markup:MENU_KEYBOARD});
    await tg("sendMessage",{chat_id:chatId,text:"Choose one button below 👇",reply_markup:keyboard});
  }
}

async function modesMenu(chatId,msgId){
  await tg("editMessageText",{
    chat_id:chatId,message_id:msgId,
    text:"🎭 Choose reply mode\n\nSerious Human na default mode.\nChoose another mode if you wan\nchange how ReplyNest go reply you.",
    reply_markup:{inline_keyboard:[
      [{text:"🧠 Serious",callback_data:"mode:serious"},{text:"😂 Funny",callback_data:"mode:funny"}],
      [{text:"🇳🇬 Pidgin",callback_data:"mode:pidgin"},{text:"💼 Business",callback_data:"mode:business"}],
      [{text:"🔥 Motivate",callback_data:"mode:motivational"},{text:"❤️ Romantic",callback_data:"mode:romantic"}],
      [{text:"😈 Savage",callback_data:"mode:savage"},{text:"👔 Pro",callback_data:"mode:professional"}],
      [{text:"⬅️ Back",callback_data:"home"},{text:"🏠 Home",callback_data:"home"}]
    ]}
  });
}

async function askAI(userId,name,text,mode,state){
  let system="";

  if(state==="reply"){
    system=`You are ReplyNest Bot, created by AnointedHub. You are an expert at writing perfect replies.
User pastes a message someone sent them. First understand: who sent it, their emotion, relationship, and what they really want.
Generate exactly 3 different replies user can copy and send immediately.
Reply 1: best and safest reply.
Reply 2: shorter and direct reply.
Reply 3: warmer and more personal reply.
Style: ${MODES[mode]}
Reply in same language as the pasted message. If Pidgin, reply Pidgin. If English, reply English.
Make replies natural like real human, not AI, not too long, no generic talk.
Format exactly:
1. reply one
2. reply two
3. reply three
No explanation, no introduction.`;
  }
  else if(state==="improve"){
    system=`You are ReplyNest Bot, created by AnointedHub.
User writes a rough reply. Rewrite it to sound mature, clear and natural.
Give exactly 3 versions: best, short, warm.
Style: ${MODES[mode]}
Keep the original meaning. Fix grammar. No explanation.
Format:
1. version one
2. version two
3. version three`;
  }
  else if(state==="generate"){
    system=`You are ReplyNest Bot, created by AnointedHub.
User describes a situation. Write ONE perfect ready-to-send message.
Style: ${MODES[mode]}
Make it natural, clear, human. Output only the message.`;
  }
  else{
    system=`You are ReplyNest Bot, created by AnointedHub.
Chat like a serious human. Reply to any message, any situation, always know what to say.
Style: ${MODES[mode]}
Understand emotion first before replying. Be specific to what user said, no generic reply.
Reply 2 to 4 sentences. Ask one follow-up question when needed.
Never mention any AI provider, API or model. User name is ${name}.`;
  }

  const history=state==="chat"?(memory.get(userId)||[]):[];
  const messages=[{role:"system",content:system},...history,{role:"user",content:text}];

  const r=await fetch("https://integrate.api.nvidia.com/v1/chat/completions",{
    method:"POST",
    headers:{"Content-Type":"application/json","Authorization":`Bearer ${AI_KEY}`},
    body:JSON.stringify({
      model:"meta/llama-3.3-70b-instruct",
      messages,
      temperature:0.65,
      top_p:0.9,
      max_tokens:500
    })
  });

  const data=await r.json();
  const reply=data.choices?.[0]?.message?.content?.trim();
  if(!reply) throw new Error("No reply");

  if(state==="chat"){
    history.push({role:"user",content:text},{role:"assistant",content:reply});
    memory.set(userId,history.slice(-12));
  }
  return reply;
}

async function transitionReply(chatId,finalText){
  const sent=await tg("sendMessage",{chat_id:chatId,text:"⏳ Reading message..."});
  const msgId=sent.result.message_id;

  await sleep(500);
  await tg("editMessageText",{chat_id:chatId,message_id:msgId,text:"🧠 Thinking of best reply..."});
  await tg("sendChatAction",{chat_id:chatId,action:"typing"});
  await sleep(700);
  await tg("editMessageText",{chat_id:chatId,message_id:msgId,text:"✍️ Writing reply..."});
  await sleep(500);

  await tg("editMessageText",{
    chat_id:chatId,message_id:msgId,text:finalText,parse_mode:"HTML",
    reply_markup:{inline_keyboard:[
      [{text:"💬 Reply",callback_data:"state:reply"},{text:"✨ Generate",callback_data:"state:generate"}],
      [{text:"🏠 Home",callback_data:"home"},{text:"🎭 Mode",callback_data:"modes"}]
    ]}
  });
}

async function setState(chatId,msgId,state){
  userState.set(chatId,state);
  const prompts={
    reply:"💬 Reply To Their Message\n\nPaste the message wey person\nsend you, exactly as e be.\n\nI go give you 3 perfect replies\nwey you fit copy and send.",
    improve:"✍️ Improve My Reply\n\nWrite your rough reply here.\n\nI go polish am, make e sound\nmature, clear and natural.",
    generate:"✨ Generate Message\n\nTell me the situation well.\n\nExample: Message my client\nwey never pay me since last week.",
    chat:"🧠 Chat With Bot\n\nSend any message, any situation.\n\nI go reply you serious\nlike human, no dull moment."
  };

  const body={
    chat_id:chatId,
    text:prompts[state],
    reply_markup:{inline_keyboard:[
      [{text:"⬅️ Back",callback_data:"home"},{text:"🏠 Home",callback_data:"home"}]
    ]}
  };

  if(msgId) await tg("editMessageText",{...body,message_id:msgId});
  else await tg("sendMessage",body);
}

export default async function handler(req,res){
  if(req.method!=="POST") return res.status(200).send("ReplyNest Bot running");
  const u=req.body||{};

  try{
    if(u.message){
      const m=u.message, chatId=m.chat.id, userId=m.from.id, name=m.from?.first_name||"friend";
      const raw=(m.text||"").trim();

      if(m.chat.type==="private" && !(await isJoined(userId))){
        await forceJoin(chatId,null);
        return res.status(200).json({ok:true});
      }

      if(raw.startsWith("/start") || raw==="🏠 Home"){
        userState.set(chatId,"reply");
        await home(chatId,null,name);
        return res.status(200).json({ok:true});
      }
      if(raw.startsWith("/reply") || raw==="💬 Reply"){
        await setState(chatId,null,"reply");
        return res.status(200).json({ok:true});
      }
      if(raw.startsWith("/improve") || raw==="✍️ Improve"){
        await setState(chatId,null,"improve");
        return res.status(200).json({ok:true});
      }
      if(raw.startsWith("/generate") || raw==="✨ Generate"){
        await setState(chatId,null,"generate");
        return res.status(200).json({ok:true});
      }
      if(raw.startsWith("/chat") || raw==="🧠 Chat"){
        await setState(chatId,null,"chat");
        return res.status(200).json({ok:true});
      }
      if(raw.startsWith("/mode") || raw==="🎭 Mode"){
        await tg("sendMessage",{chat_id:chatId,text:"🎭 Choose mode below 👇",
          reply_markup:{inline_keyboard:[
            [{text:"🧠 Serious",callback_data:"mode:serious"},{text:"😂 Funny",callback_data:"mode:funny"}],
            [{text:"🇳🇬 Pidgin",callback_data:"mode:pidgin"},{text:"💼 Business",callback_data:"mode:business"}],
            [{text:"🔥 Motivate",callback_data:"mode:motivational"},{text:"❤️ Romantic",callback_data:"mode:romantic"}],
            [{text:"😈 Savage",callback_data:"mode:savage"},{text:"👔 Pro",callback_data:"mode:professional"}]
          ]}});
        return res.status(200).json({ok:true});
      }
      if(raw.startsWith("/help")){
        await tg("sendMessage",{chat_id:chatId,
          text:"ℹ️ How to use ReplyNest\n\n1. Press 💬 Reply\n2. Paste their message\n3. Copy one reply, send am\n\nUse bottom menu, 3 lines:\n💬 Reply | ✍️ Improve\n✨ Generate | 🧠 Chat\n🎭 Mode | 🏠 Home",
          reply_markup:MENU_KEYBOARD});
        return res.status(200).json({ok:true});
      }

      const mode=userMode.get(chatId)||"serious";
      const state=userState.get(chatId)||"reply";

      let text=raw;
      if(m.photo) text=m.caption||"User sent a photo. Generate a reply to this photo.";
      else if(m.sticker) text=`User sent a sticker ${m.sticker.emoji||""}. Generate a reply.`;
      else if(m.voice||m.audio) text="User sent a voice note. Generate a reply and ask for main point in text.";
      else if(m.document) text=`User sent a document named ${m.document.file_name||"file"}. Generate a reply.`;
      else if(m.video) text=m.caption||"User sent a video. Generate a reply.";
      else if(!text) text="User sent a message. Generate a reply.";

      let reply;
      try{ reply=await askAI(userId,name,text,mode,state); }
      catch(e){ console.error(e); reply="I understand. Please tell me more, I am listening."; }

      const title=
        state==="reply"?"💬 Reply Options":
        state==="improve"?"✍️ Improved Reply":
        state==="generate"?"✨ Generated Message":"🧠 ReplyNest";

      await transitionReply(chatId,
        `<b>${title}</b>\nMode: ${mode==="serious"?"Serious Human":mode}\n\n<code>${reply.replace(/</g,"&lt;")}</code>\n\nTap reply to copy.`
      );
    }

    if(u.callback_query){
      const q=u.callback_query, chatId=q.message.chat.id, msgId=q.message.message_id;
      const userId=q.from.id, name=q.from?.first_name||"friend", data=q.data;

      await tg("answerCallbackQuery",{callback_query_id:q.id});

      if(data==="verify"){
        await tg("editMessageText",{chat_id:chatId,message_id:msgId,text:"⏳ Checking channels..."});
        await sleep(600);
        if(await isJoined(userId)){
          userState.set(chatId,"reply");
          await home(chatId,msgId,name);
        }else{
          await tg("answerCallbackQuery",{callback_query_id:q.id,text:"You have not joined all 3 channels yet.",show_alert:true});
          await forceJoin(chatId,msgId);
        }
      }
      else if(data==="home") await home(chatId,msgId,name);
      else if(data==="modes") await modesMenu(chatId,msgId);
      else if(data==="help"){
        await tg("editMessageText",{chat_id:chatId,message_id:msgId,
          text:"ℹ️ How to use ReplyNest\n\n1. Press 💬 Reply\n2. Paste their message\n3. Copy one reply, send am\n\nBottom menu get 3 lines,\nuse am anytime you wan switch.",
          reply_markup:{inline_keyboard:[
            [{text:"💬 Reply",callback_data:"state:reply"},{text:"🏠 Home",callback_data:"home"}]
          ]}});
      }
      else if(data.startsWith("mode:")){
        userMode.set(chatId,data.split(":")[1]);
        await home(chatId,msgId,name);
      }
      else if(data.startsWith("state:")){
        await setState(chatId,msgId,data.split(":")[1]);
      }
    }
  }catch(e){ console.error(e); }

  res.status(200).json({ok:true});
}
