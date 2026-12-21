const TOKEN = process.env.BOT_TOKEN;
const AI_KEY = process.env.NVIDIA_API_KEY;
const API = `https://api.telegram.org/bot${TOKEN}`;

const memory = new Map();
const userMode = new Map();
const userState = new Map();
const verified = new Set();

const MODELS = [
  "thinkingmachines/inkling-2-mini"
];

const CHANNELS = [
  { username:"@Homeofsocialexclusivetools", url:"https://t.me/Homeofsocialexclusivetools" },
  { username:"@homeofsocialbackup", url:"https://t.me/homeofsocialbackup" },
  { username:"@anointedhubbots", url:"https://t.me/anointedhubbots" }
];

const MODES = {
  serious:"Serious Human. Mature, calm, thoughtful, natural like a real person. Reply in English. Maximum one emoji.",
  funny:"Funny and playful, in English, make the person laugh but reply well.",
  pidgin:"Nigerian Pidgin, natural and respectful.",
  business:"Business minded, in English, money, client, sales, clear next step.",
  motivational:"Motivational, in English, strong, encourage the person.",
  romantic:"Romantic, in English, sweet, caring and soft.",
  savage:"Savage, in English, sharp, blunt humour. No hate speech.",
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

function fallback(text,state){
  const t=text.toLowerCase();
  if(t.includes("miss you")||t.includes("ignore"))
    return "I miss you too. I am sorry I went quiet, I was just busy. I am here now, talk to me.\n---\nSorry, I was not ignoring you.\n---\nI understand how you feel. Let us talk properly now.";
  if(t.includes("price")||t.includes("how much")||t.includes("cost"))
    return "Thank you for asking. Let me send you the full details and price now.\n---\nIt is a good price, I will break it down for you.\n---\nTell me exactly what you need and I will give you the best offer.";
  if(state==="chat")
    return "I hear you. Tell me more, what exactly happened? I am here, we will reason it together.";
  return "I understand you. Thank you for telling me, let us talk about it properly.\n---\nOkay, I have heard you.\n---\nI appreciate your message. Tell me more so I can reply you properly.";
}

async function tryModel(model,messages){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),9000);
  try{
    const r=await fetch("https://integrate.api.nvidia.com/v1/chat/completions",{
      method:"POST",
      signal:controller.signal,
      headers:{"Content-Type":"application/json","Authorization":`Bearer ${AI_KEY}`,"Accept":"application/json"},
      body:JSON.stringify({model,messages,temperature:0.7,max_tokens:1000,stream:false,reasoning_effort:"low",chat_template_kwargs:{enable_thinking:false}})
    });
    const data=await r.json().catch(()=>({}));
    const msg=data.choices?.[0]?.message||{};
    const reply=(msg.content||"").trim();
    if(!reply) throw new Error(model+" no content");
    return reply;
  }finally{ clearTimeout(timer); }
}

async function askAI(userId,name,text,mode,state){
  if(!AI_KEY) return fallback(text,state);
  let system="";
  if(state==="reply"){
    system=`You are ReplyNest Bot, created by AnointedHub. Expert at perfect replies.
User pastes a message someone sent them. Understand the emotion and what they want.
Give exactly 3 replies the user can copy and send: first best, second short, third warm.
Style: ${MODES[mode]}
Separate each reply with a line containing only ---
No numbering, no labels, no explanation.`;
  }else if(state==="improve"){
    system=`You are ReplyNest Bot, created by AnointedHub.
Rewrite the rough reply mature and natural. Exactly 3 versions: best, short, warm.
Style: ${MODES[mode]}
Separate each version with a line containing only ---
No numbering, no labels, no explanation.`;
  }else if(state==="generate"){
    system=`You are ReplyNest Bot, created by AnointedHub. Write ONE perfect ready-to-send message for the user situation. Style: ${MODES[mode]} Output only the message.`;
  }else{
    system=`You are ReplyNest Bot, created by AnointedHub. Chat like a serious human about any situation, always know what to say. Style: ${MODES[mode]} Specific reply, no generic talk, 2-4 sentences. Never mention AI provider or API. User name is ${name}.`;
  }
  const history=state==="chat"?(memory.get(userId)||[]):[];
  const messages=[{role:"system",content:system},...history,{role:"user",content:text}];
  try{
    const reply=await Promise.any(MODELS.map(m=>tryModel(m,messages)));
    if(state==="chat"){
      history.push({role:"user",content:text},{role:"assistant",content:reply});
      memory.set(userId,history.slice(-10));
    }
    return reply;
  }catch(e){
    return fallback(text,state);
  }
}

function animateReading(chatId,msgId){
  const frames=["⏳ Reading","⏳ Reading.","⏳ Reading..","⏳ Reading...","🧠 Thinking.","🧠 Thinking..","✍️ Writing reply..."];
  let i=0;
  const timer=setInterval(()=>{
    i=(i+1)%frames.length;
    tg("editMessageText",{chat_id:chatId,message_id:msgId,text:frames[i]});
    tg("sendChatAction",{chat_id:chatId,action:"typing"});
  },900);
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
        await tg("sendMessage",{chat_id:chatId,text:"ℹ️ How to use ReplyNest\n\n1. Press 💬 Reply\n2. Paste their message\n3. Tap a reply to copy it, then send",reply_markup:HOME_BUTTONS});
        return res.status(200).json({ok:true});
      }
      if(raw.startsWith("/debug")){
        const sent=await tg("sendMessage",{chat_id:chatId,text:"⏳ Checking models..."});
        let report="Key: "+(AI_KEY?"present, starts "+AI_KEY.slice(0,7):"MISSING")+"\n\n";
        for(const model of MODELS){
          try{
            const controller=new AbortController();
            const timer=setTimeout(()=>controller.abort(),9000);
            const r=await fetch("https://integrate.api.nvidia.com/v1/chat/completions",{
              method:"POST",
              signal:controller.signal,
              headers:{"Content-Type":"application/json","Authorization":`Bearer ${AI_KEY}`},
              body:JSON.stringify({model,messages:[{role:"user",content:"Say hello"}],max_tokens:1000,stream:false,reasoning_effort:"low",chat_template_kwargs:{enable_thinking:false}})
            });
            clearTimeout(timer);
            const text=await r.text();
            report+=model+"\nStatus: "+r.status+"\n"+text.slice(0,500)+"\n\n";
          }catch(e){
            report+=model+"\nError: "+e.message+"\n\n";
          }
        }
        await tg("editMessageText",{chat_id:chatId,message_id:sent.result.message_id,text:report.slice(0,3500)});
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
      const sent=await tg("sendMessage",{chat_id:chatId,text:"⏳ Reading"});
      const stop=animateReading(chatId,sent.result.message_id);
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
