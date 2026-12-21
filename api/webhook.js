const TOKEN = process.env.BOT_TOKEN;
const AI_KEY = process.env.NVIDIA_API_KEY;
const API = `https://api.telegram.org/bot${TOKEN}`;

const memory = new Map();
const userMode = new Map();
const userState = new Map();
const verified = new Set();
const MODEL = "thinkingmachines/inkling-2-mini";

const CHANNELS = [
  { username:"@Homeofsocialexclusivetools", url:"https://t.me/Homeofsocialexclusivetools" },
  { username:"@homeofsocialbackup", url:"https://t.me/homeofsocialbackup" },
  { username:"@anointedhubbots", url:"https://t.me/anointedhubbots" }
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
  return `𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\nHello ${name}, welcome.\n\nPaste any message someone\nsent you, I will generate the\nperfect reply you can copy\nand send.\n\nYou can also improve your reply,\ngenerate a fresh message, or\nchat with me about any situation.\n\nMode: ${mode==="serious"?"SERIOUS HUMAN":mode.toUpperCase()}\n\nChoose what you want to do:`;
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
    text:"🎭 Choose reply mode\n\nSerious Human is the default mode.\nChoose another mode if you want\nto change how ReplyNest replies.",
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
    reply:"💬 Reply To Their Message\n\nPaste the message someone\nsent you, exactly as it is.\n\nI will give you 3 perfect replies\nyou can copy and send.",
    improve:"✍️ Improve My Reply\n\nWrite your rough reply here.\n\nI will polish it to sound\nmature, clear and natural.",
    generate:"✨ Generate Message\n\nTell me the situation clearly.\n\nExample: Message my client\nwho has not paid me since last week.",
    chat:"🧠 Chat With Bot\n\nSend any message, any situation.\n\nI will reply like a serious\nhuman, no dull moment."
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

function esc(s){ return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

function formatReply(reply,state){
  if(state==="reply"||state==="improve"){
    let parts=reply.split(/\n---\n|\n-{3,}\n/).map(p=>p.trim()).filter(Boolean);
    if(parts.length<2){
      parts=reply.split(/\n(?=\d+[\.\)]\s)/).map(p=>p.replace(/^\d+[\.\)]\s*/,"").trim()).filter(Boolean);
    }
    if(parts.length>=2){
      return parts.slice(0,3).map((p,i)=>`<b>Reply ${i+1} — tap to copy</b>\n<pre>${esc(p)}</pre>`).join("\n");
    }
  }
  return `<pre>${esc(reply.trim())}</pre>`;
}

async function tryAI(messages){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),9000);
  try{
    const r=await fetch("https://integrate.api.nvidia.com/v1/chat/completions",{
      method:"POST",
      signal:controller.signal,
      headers:{"Content-Type":"application/json","Authorization":`Bearer ${AI_KEY}`,"Accept":"application/json"},
      body:JSON.stringify({model:MODEL,messages,temperature:0.7,max_tokens:300,stream:false,reasoning_effort:"low",chat_template_kwargs:{enable_thinking:false}})
    });
    const data=await r.json().catch(()=>({}));
    const reply=(data.choices?.[0]?.message?.content||"").trim();
    if(!reply) throw new Error("AI no content, status "+r.status);
    return reply;
  }finally{ clearTimeout(timer); }
}

async function askAI(userId,name,text,mode,state){
  let system="";
  if(state==="reply"||state==="improve"){
    system=`ReplyNest by AnointedHub. Give exactly 3 ${state==="reply"?"replies to the message":"improved versions"}, separated by a line with only ---. Style: ${MODES[mode]} No numbering, no labels.`;
  }else if(state==="generate"){
    system=`ReplyNest by AnointedHub. Write ONE ready-to-send message. Style: ${MODES[mode]} Output only the message.`;
  }else{
    system=`ReplyNest by AnointedHub. Chat like a serious human, 2-4 sentences. Style: ${MODES[mode]} User name is ${name}.`;
  }
  const history=state==="chat"?(memory.get(userId)||[]):[];
  const messages=[{role:"system",content:system},...history,{role:"user",content:text}];
  let lastError;
  for(let attempt=0;attempt<2;attempt++){
    try{
      const reply=await tryAI(messages);
      if(state==="chat"){
        history.push({role:"user",content:text},{role:"assistant",content:reply});
        memory.set(userId,history.slice(-10));
      }
      return reply;
    }catch(e){ lastError=e; }
  }
  throw lastError;
}

function animateReading(chatId,msgId){
  const frames=[
    "👀 Reading your message",
    "👀 Reading your message.",
    "👀 Reading your message..",
    "👀 Reading your message...",
    "🧠 Understanding the vibe",
    "🧠 Understanding the vibe.",
    "🧠 Understanding the vibe..",
    "💭 Thinking of best reply",
    "💭 Thinking of best reply.",
    "💭 Thinking of best reply..",
    "✍️ Writing Reply 1...",
    "✍️ Writing Reply 2...",
    "✍️ Writing Reply 3...",
    "✨ Polishing your replies...",
    "✅ Almost ready..."
  ];
  const bars=["▰▱▱▱▱","▰▰▱▱▱","▰▰▰▱▱","▰▰▰▰▱","▰▰▰▰▰"];
  let i=0;
  const timer=setInterval(()=>{
    const frame=frames[i%frames.length];
    const bar=bars[Math.min(Math.floor(i/3),bars.length-1)];
    tg("editMessageText",{chat_id:chatId,message_id:msgId,text:frame+"\n\n"+bar});
    tg("sendChatAction",{chat_id:chatId,action:"typing"});
    i++;
  },700);
  return ()=>clearInterval(timer);
}

export default async function handler(req,res){
  if(req.method!=="POST") return res.status(200).send("ReplyNest Bot running");
  const u=req.body||{};
  try{
    if(u.message){
      const m=u.message, chatId=m.chat.id, userId=m.from.id, name=m.from?.first_name||"friend";
      const raw=(m.text||"").trim();

      if(raw.startsWith("/ping")){
        await tg("sendMessage",{chat_id:chatId,text:"🟢 ReplyNest active. I am here."});
        return res.status(200).json({ok:true});
      }
      if(raw.startsWith("/start") && m.chat.type==="private" && !(await isJoined(userId))){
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
        await tg("sendMessage",{chat_id:chatId,text:"ℹ️ How to use ReplyNest\n\n1. Press 💬 Reply\n2. Paste their message\n3. Tap a reply to copy it, then send",reply_markup:HOME_BUTTONS});
        return res.status(200).json({ok:true});
      }

      const mode=userMode.get(chatId)||"serious";
      const state=userState.get(chatId)||"reply";
      let text=raw;
      if(m.photo) text=m.caption||"Someone sent a photo. Generate a reply to this photo.";
      else if(m.sticker) text="Someone sent a sticker. Generate a reply.";
      else if(m.voice||m.audio) text="Someone sent a voice note. Generate a reply.";
      else if(m.document) text="Someone sent a document. Generate a reply.";
      else if(m.video) text=m.caption||"Someone sent a video. Generate a reply.";
      else if(!text) text="Someone sent a message. Generate a reply.";

      await tg("sendChatAction",{chat_id:chatId,action:"typing"});
      const sent=await tg("sendMessage",{chat_id:chatId,text:"👀 Reading your message\n\n▰▱▱▱▱"});
      const stop=animateReading(chatId,sent.result.message_id);
      try{
        const reply=await askAI(userId,name,text,mode,state);
        stop();
        const title=state==="reply"?"💬 Reply Options":state==="improve"?"✍️ Improved Reply":state==="generate"?"✨ Generated Message":"🧠 ReplyNest";
        await tg("editMessageText",{
          chat_id:chatId,message_id:sent.result.message_id,parse_mode:"HTML",
          text:"<b>"+title+"</b>\nMode: "+(mode==="serious"?"Serious Human":mode)+"\n\n"+formatReply(reply,state)+"\nTap any reply to copy it.",
          reply_markup:{inline_keyboard:[
            [{text:"💬 Reply",callback_data:"state:reply"},{text:"✨ Generate",callback_data:"state:generate"}],
            [{text:"🏠 Home",callback_data:"home"},{text:"🎭 Mode",callback_data:"modes"}]
          ]}
        });
      }catch(e){
        stop();
        await tg("editMessageText",{
          chat_id:chatId,message_id:sent.result.message_id,
          text:"⚠️ AI is busy right now. Please send the message again.\n\nError: "+e.message,
          reply_markup:{inline_keyboard:[
            [{text:"💬 Reply",callback_data:"state:reply"},{text:"🏠 Home",callback_data:"home"}]
          ]}
        });
      }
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
        await tg("editMessageText",{chat_id:chatId,message_id:msgId,text:"ℹ️ How to use ReplyNest\n\n1. Press 💬 Reply\n2. Paste their message\n3. Tap a reply to copy it, then send",reply_markup:{inline_keyboard:[[{text:"💬 Reply",callback_data:"state:reply"},{text:"🏠 Home",callback_data:"home"}]]}});
      }
      else if(data.startsWith("mode:")){ userMode.set(chatId,data.split(":")[1]); await home(chatId,msgId,name); }
      else if(data.startsWith("state:")){ await setState(chatId,msgId,data.split(":")[1]); }
    }
  }catch(e){ console.error(e); }
  res.status(200).json({ok:true});
}
