const TOKEN = process.env.BOT_TOKEN;
const AI_KEY = process.env.NVIDIA_API_KEY;
const API = `https://api.telegram.org/bot${TOKEN}`;

const memory = new Map();
const userMode = new Map();
const userState = new Map();
const verified = new Set();

const MODELS = [
  "z-ai/glm-5.3-flash",
  "minimaxai/minimax-m3.1-flash"
];

const CHANNELS = [
  { username:"@Homeofsocialexclusivetools", url:"https://t.me/Homeofsocialexclusivetools" },
  { username:"@homeofsocialbackup", url:"https://t.me/homeofsocialbackup" },
  { username:"@anointedhubbots", url:"https://t.me/anointedhubbots" }
];

const MODES = {
  serious:"Serious Human. Mature, calm, thoughtful, natural like real person. Maximum one emoji.",
  funny:"Funny and playful, make person laugh but reply well.",
  pidgin:"Nigerian Pidgin, natural and respectful.",
  business:"Business minded, money, client, sales, clear next step.",
  motivational:"Motivational, strong, encourage person.",
  romantic:"Romantic, sweet, caring and soft.",
  savage:"Savage, sharp, blunt humour. No hate speech.",
  professional:"Professional, formal, clean English."
};

async function tg(method,body){
  try{
    const r=await fetch(`${API}/${method}`,{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(body)
    });
    return await r.json();
  }catch(e){ return {ok:false}; }
}

async function isJoined(userId){
  if(verified.has(userId)) return true;
  for(const ch of CHANNELS){
    const r=await tg("getChatMember",{chat_id:ch.username,user_id:userId});
    if(!["member","administrator","creator"].includes(r.result?.status)) return false;
  }
  verified.add(userId);
  return true;
}

const HOME_BUTTONS={inline_keyboard:[
  [{text:"💬 Reply",callback_data:"state:reply"},{text:"✍️ Improve",callback_data:"state:improve"}],
  [{text:"✨ Generate",callback_data:"state:generate"},{text:"🧠 Chat",callback_data:"state:chat"}],
  [{text:"🎭 Mode",callback_data:"modes"},{text:"ℹ️ Help",callback_data:"help"}]
]};

function homeText(chatId,name){
  const mode=userMode.get(chatId)||"serious";
  return `𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\nHello ${name}, welcome.\n\nPaste any message wey person\nsend you, I go generate perfect\nreply wey you fit copy and send.\n\nYou fit also improve your reply,\ngenerate fresh message, or chat\nwith me for any situation.\n\nMode: ${mode==="serious"?"SERIOUS HUMAN":mode.toUpperCase()}\n\nChoose wetin you wan do:`;
}

async function home(chatId,msgId,name){
  const body={chat_id:chatId,text:homeText(chatId,name),reply_markup:HOME_BUTTONS};
  if(msgId) return tg("editMessageText",{...body,message_id:msgId});
  return tg("sendMessage",body);
}

async function forceJoin(chatId,msgId){
  const body={
    chat_id:chatId,
    text:"𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\nBefore we continue, please join\nmy channels first, then press\nVerify to unlock ReplyNest.",
    reply_markup:{inline_keyboard:[
      [{text:"Channel 1",url:CHANNELS[0].url},{text:"Channel 2",url:CHANNELS[1].url}],
      [{text:"Channel 3",url:CHANNELS[2].url},{text:"✅ Verify",callback_data:"verify"}]
    ]}
  };
  if(msgId) return tg("editMessageText",{...body,message_id:msgId});
  return tg("sendMessage",body);
}

async function modesMenu(chatId,msgId){
  const body={
    chat_id:chatId,
    text:"🎭 Choose reply mode\n\nSerious Human na default mode.\nChoose another mode if you wan\nchange how ReplyNest go reply you.",
    reply_markup:{inline_keyboard:[
      [{text:"🧠 Serious",callback_data:"mode:serious"},{text:"😂 Funny",callback_data:"mode:funny"}],
      [{text:"🇳🇬 Pidgin",callback_data:"mode:pidgin"},{text:"💼 Business",callback_data:"mode:business"}],
      [{text:"🔥 Motivate",callback_data:"mode:motivational"},{text:"❤️ Romantic",callback_data:"mode:romantic"}],
      [{text:"😈 Savage",callback_data:"mode:savage"},{text:"👔 Pro",callback_data:"mode:professional"}],
      [{text:"⬅️ Back",callback_data:"home"},{text:"🏠 Home",callback_data:"home"}]
    ]}
  };
  if(msgId) return tg("editMessageText",{...body,message_id:msgId});
  return tg("sendMessage",body);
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
    chat_id:chatId,text:prompts[state],
    reply_markup:{inline_keyboard:[
      [{text:"⬅️ Back",callback_data:"home"},{text:"🏠 Home",callback_data:"home"}]
    ]}
  };
  if(msgId) return tg("editMessageText",{...body,message_id:msgId});
  return tg("sendMessage",body);
}

function fallback(text,state){
  const t=text.toLowerCase();
  if(t.includes("miss you")||t.includes("no dey reply")||t.includes("ignore"))
    return "1. I miss you too, no vex. I just dey busy small, but I dey here now.\n2. Sorry, I no ignore you.\n3. I understand how you feel, make we talk now.";
  if(t.includes("price")||t.includes("how much")||t.includes("cost"))
    return "1. Thank you for asking. Make I send you full details and price now.\n2. Na good price, I go break am down for you.\n3. Tell me exactly wetin you need, I go give you best offer.";
  if(t.includes("angry")||t.includes("vex")||t.includes("disappoint"))
    return "1. I understand, and I sorry. No be my intention to make you feel like this.\n2. Abeg no vex, make we settle am.\n3. Tell me wetin pain you pass, I wan fix am.";
  if(state==="chat")
    return "I hear you well. Tell me more, wetin exactly happen? I dey here, we go reason am together.";
  return "1. I understand you. Thank you for telling me, make we talk am well.\n2. Okay, I don hear you.\n3. I appreciate your message, tell me more make I reply you properly.";
}

async function askAI(userId,name,text,mode,state){
  if(!AI_KEY) return fallback(text,state);
  let system="";
  if(state==="reply"){
    system=`You are ReplyNest Bot, created by AnointedHub. Expert at perfect replies.
User pastes a message someone sent them. Give exactly 3 replies user can copy and send: 1 best, 2 short, 3 warm.
Style: ${MODES[mode]} Same language as pasted message. Natural human. No explanation.
Format:
1. reply one
2. reply two
3. reply three`;
  }else if(state==="improve"){
    system=`You are ReplyNest Bot, created by AnointedHub. Rewrite rough reply mature and natural. Exactly 3 versions: best, short, warm. Style: ${MODES[mode]} No explanation.
Format:
1. version one
2. version two
3. version three`;
  }else if(state==="generate"){
    system=`You are ReplyNest Bot, created by AnointedHub. Write ONE perfect ready-to-send message for user situation. Style: ${MODES[mode]} Output only message.`;
  }else{
    system=`You are ReplyNest Bot, created by AnointedHub. Chat like serious human, any situation. Style: ${MODES[mode]} 2-4 sentences. Never mention AI provider. User name is ${name}.`;
  }
  const history=state==="chat"?(memory.get(userId)||[]):[];
  const messages=[{role:"system",content:system},...history,{role:"user",content:text}];

  for(const model of MODELS){
    try{
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),9000);
      const r=await fetch("https://integrate.api.nvidia.com/v1/chat/completions",{
        method:"POST",
        signal:controller.signal,
        headers:{"Content-Type":"application/json","Authorization":`Bearer ${AI_KEY}`,"Accept":"application/json"},
        body:JSON.stringify({model,messages,temperature:0.7,max_tokens:600,stream:false})
      });
      clearTimeout(timer);
      const data=await r.json().catch(()=>({}));
      const msg=data.choices?.[0]?.message||{};
      const reply=(msg.content||msg.reasoning_content||"").trim();
      if(reply){
        if(state==="chat"){
          history.push({role:"user",content:text},{role:"assistant",content:reply});
          memory.set(userId,history.slice(-10));
        }
        return reply;
      }
    }catch(e){}
  }
  return fallback(text,state);
}

export default async function handler(req,res){
  if(req.method!=="POST") return res.status(200).send("ReplyNest Bot running");
  const u=req.body||{};
  try{
    if(u.message){
      const m=u.message, chatId=m.chat.id, userId=m.from.id, name=m.from?.first_name||"friend";
      const raw=(m.text||"").trim();

      if(raw.startsWith("/ping")){
        await tg("sendMessage",{chat_id:chatId,text:"🟢 ReplyNest active. I dey here."});
        return res.status(200).json({ok:true});
      }
      if(m.chat.type==="private" && !(await isJoined(userId))){
        await forceJoin(chatId,null);
        return res.status(200).json({ok:true});
      }
      if(raw.startsWith("/start")){ userState.set(chatId,"reply"); await home(chatId,null,name); return res.status(200).json({ok:true}); }
      if(raw.startsWith("/reply")){ await setState(chatId,null,"reply"); return res.status(200).json({ok:true}); }
      if(raw.startsWith("/improve")){ await setState(chatId,null,"improve"); return res.status(200).json({ok:true}); }
      if(raw.startsWith("/generate")){ await setState(chatId,null,"generate"); return res.status(200).json({ok:true}); }
      if(raw.startsWith("/chat")){ await setState(chatId,null,"chat"); return res.status(200).json({ok:true}); }
      if(raw.startsWith("/mode")){ await modesMenu(chatId,null); return res.status(200).json({ok:true}); }
      if(raw.startsWith("/help")){
        await tg("sendMessage",{chat_id:chatId,text:"ℹ️ How to use ReplyNest\n\n1. Press 💬 Reply\n2. Paste their message\n3. Copy one reply, send am",reply_markup:HOME_BUTTONS});
        return res.status(200).json({ok:true});
      }
      if(raw.startsWith("/testai")){
        const sent=await tg("sendMessage",{chat_id:chatId,text:"⏳ Testing..."});
        const reply=await askAI(userId,name,"I miss you, why you no dey reply me?","serious","reply");
        await tg("editMessageText",{chat_id:chatId,message_id:sent.result.message_id,text:"✅ Bot reply:\n\n"+reply});
        return res.status(200).json({ok:true});
      }

      const mode=userMode.get(chatId)||"serious";
      const state=userState.get(chatId)||"reply";
      let text=raw;
      if(m.photo) text=m.caption||"User sent a photo. Generate a reply to this photo.";
      else if(m.sticker) text="User sent a sticker. Generate a reply.";
      else if(m.voice||m.audio) text="User sent a voice note. Generate a reply.";
      else if(m.document) text="User sent a document. Generate a reply.";
      else if(m.video) text=m.caption||"User sent a video. Generate a reply.";
      else if(!text) text="User sent a message. Generate a reply.";

      await tg("sendChatAction",{chat_id:chatId,action:"typing"});
      const sent=await tg("sendMessage",{chat_id:chatId,text:"⏳ Reading message..."});
      const reply=await askAI(userId,name,text,mode,state);
      const title=state==="reply"?"💬 Reply Options":state==="improve"?"✍️ Improved Reply":state==="generate"?"✨ Generated Message":"🧠 ReplyNest";
      await tg("editMessageText",{
        chat_id:chatId,message_id:sent.result.message_id,parse_mode:"HTML",
        text:"<b>"+title+"</b>\nMode: "+(mode==="serious"?"Serious Human":mode)+"\n\n<code>"+reply.replace(/</g,"&lt;")+"</code>\n\nTap reply to copy.",
        reply_markup:{inline_keyboard:[
          [{text:"💬 Reply",callback_data:"state:reply"},{text:"✨ Generate",callback_data:"state:generate"}],
          [{text:"🏠 Home",callback_data:"home"},{text:"🎭 Mode",callback_data:"modes"}]
        ]}
      });
    }
    if(u.callback_query){
      const q=u.callback_query, chatId=q.message.chat.id, msgId=q.message.message_id;
      const userId=q.from.id, name=q.from?.first_name||"friend", data=q.data;
      await tg("answerCallbackQuery",{callback_query_id:q.id});
      if(data==="verify"){
        verified.delete(userId);
        if(await isJoined(userId)){ userState.set(chatId,"reply"); await home(chatId,msgId,name); }
        else{
          await tg("answerCallbackQuery",{callback_query_id:q.id,text:"You have not joined all 3 channels yet.",show_alert:true});
          await forceJoin(chatId,msgId);
        }
      }
      else if(data==="home") await home(chatId,msgId,name);
      else if(data==="modes") await modesMenu(chatId,msgId);
      else if(data==="help"){
        await tg("editMessageText",{chat_id:chatId,message_id:msgId,text:"ℹ️ How to use ReplyNest\n\n1. Press 💬 Reply\n2. Paste their message\n3. Copy one reply, send am",reply_markup:{inline_keyboard:[[{text:"💬 Reply",callback_data:"state:reply"},{text:"🏠 Home",callback_data:"home"}]]}});
      }
      else if(data.startsWith("mode:")){ userMode.set(chatId,data.split(":")[1]); await home(chatId,msgId,name); }
      else if(data.startsWith("state:")){ await setState(chatId,msgId,data.split(":")[1]); }
    }
  }catch(e){ console.error(e); }
  res.status(200).json({ok:true});
}
