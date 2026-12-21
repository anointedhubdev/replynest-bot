const TOKEN = process.env.BOT_TOKEN;
const AI_KEY = process.env.NVIDIA_API_KEY;
const API = `https://api.telegram.org/bot${TOKEN}`;

const memory = new Map();
const scriptMemory = new Map();
const lastRequest = new Map();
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
  [{text:"💬 Reply Their Message",callback_data:"state:reply"}],
  [{text:"🎬 Generate Script",callback_data:"state:script"}],
  [{text:"✍️ Improve My Reply",callback_data:"state:improve"}],
  [{text:"🎭 Mode",callback_data:"modes"},{text:"ℹ️ Help",callback_data:"help"}]
]};

function homeText(chatId,name){
  const mode=userMode.get(chatId)||"serious";
  return `𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\nHello ${name}, welcome.\n\nSomeone sent you a message\nyou don't know how to reply?\nPaste it, I will give you\nperfect replies to copy.\n\nOr discuss any situation with\nme, I will generate a script\nyou can send to the person.\n\nMode: ${mode==="serious"?"SERIOUS HUMAN":mode.toUpperCase()}\n\nChoose what you want to do:`;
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
    text:"🎭 Choose reply mode\n\nSerious Human is the default mode.\nMode affects replies and scripts.",
    reply_markup:{inline_keyboard:[
      [{text:"🧠 Serious",callback_data:"mode:serious"},{text:"😂 Funny",callback_data:"mode:funny"}],
      [{text:"🇳🇬 Pidgin",callback_data:"mode:pidgin"},{text:"💼 Business",callback_data:"mode:business"}],
      [{text:"🔥 Motivate",callback_data:"mode:motivational"},{text:"❤️ Romantic",callback_data:"mode:romantic"}],
      [{text:"😈 Savage",callback_data:"mode:savage"},{text:"👔 Pro",callback_data:"mode:professional"}],
      [{text:"🏠 Home",callback_data:"home"}]
    ]}
  };
  if(msgId) return tg("editMessageText",{...body,message_id:msgId});
  return tg("sendMessage",body);
}

async function setState(chatId,msgId,state){
  userState.set(chatId,state);
  if(state==="script") scriptMemory.set(chatId,[]);
  const prompts={
    reply:"💬 Reply Their Message\n\nPaste the message someone\nsent you, exactly as it is.\n\nI will give you 3 perfect replies\nyou can copy and send.",
    script:"🎬 Generate Script\n\nDiscuss the situation with me first.\n\nWho do you want to message,\nand what happened?\n\nExample: My client owes me\n50k since last week, he keeps\nsaying tomorrow.",
    improve:"✍️ Improve My Reply\n\nWrite your rough reply here.\n\nI will polish it to sound\nmature, clear and natural."
  };
  const body={
    chat_id:chatId,text:prompts[state],
    reply_markup:{inline_keyboard:[
      [{text:"🏠 Home",callback_data:"home"}]
    ]}
  };
  if(msgId) return tg("editMessageText",{...body,message_id:msgId});
  return tg("sendMessage",body);
}

function esc(s){ return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

function formatParts(reply,labels){
  let parts=reply.split(/\n---\n|\n-{3,}\n/).map(p=>p.trim()).filter(Boolean);
  if(parts.length<2){
    parts=reply.split(/\n(?=\d+[\.\)]\s)/).map(p=>p.replace(/^\d+[\.\)]\s*/,"").trim()).filter(Boolean);
  }
  if(parts.length>=2){
    return parts.slice(0,labels.length).map((p,i)=>`<b>${labels[i]} — tap to copy</b>\n<pre>${esc(p)}</pre>`).join("\n");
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
      body:JSON.stringify({model:MODEL,messages,temperature:0.7,max_tokens:400,stream:false,reasoning_effort:"low",chat_template_kwargs:{enable_thinking:false}})
    });
    const data=await r.json().catch(()=>({}));
    const reply=(data.choices?.[0]?.message?.content||"").trim();
    if(!reply) throw new Error("AI no content, status "+r.status);
    return reply;
  }finally{ clearTimeout(timer); }
}

async function ai(messages){
  let lastError;
  for(let i=0;i<2;i++){
    try{ return await tryAI(messages); }
    catch(e){ lastError=e; }
  }
  throw lastError;
}

function animateReading(chatId,msgId){
  const frames=[
    "👀 Reading your message","👀 Reading your message.","👀 Reading your message..","👀 Reading your message...",
    "🧠 Understanding the vibe","🧠 Understanding the vibe.","🧠 Understanding the vibe..",
    "💭 Thinking of best reply","💭 Thinking of best reply.","💭 Thinking of best reply..",
    "✍️ Writing for you...","✨ Polishing...","✅ Almost ready..."
  ];
  const bars=["▰▱▱▱▱","▰▰▱▱▱","▰▰▰▱▱","▰▰▰▰▱","▰▰▰▰▰"];
  let i=0;
  const timer=setInterval(()=>{
    tg("editMessageText",{chat_id:chatId,message_id:msgId,text:frames[i%frames.length]+"\n\n"+bars[Math.min(Math.floor(i/3),4)]});
    tg("sendChatAction",{chat_id:chatId,action:"typing"});
    i++;
  },700);
  return ()=>clearInterval(timer);
}

async function runAI(chatId,buildMessages,onDone){
  await tg("sendChatAction",{chat_id:chatId,action:"typing"});
  const sent=await tg("sendMessage",{chat_id:chatId,text:"👀 Reading your message\n\n▰▱▱▱▱"});
  const msgId=sent.result.message_id;
  const stop=animateReading(chatId,msgId);
  try{
    const reply=await ai(buildMessages());
    stop();
    await onDone(msgId,reply);
  }catch(e){
    stop();
    await tg("editMessageText",{
      chat_id:chatId,message_id:msgId,
      text:"⚠️ AI is busy right now. Please send it again.\n\nError: "+e.message,
      reply_markup:{inline_keyboard:[[{text:"🏠 Home",callback_data:"home"}]]}
    });
  }
}

async function handleReply(chatId,name,text,mode,state){
  lastRequest.set(chatId,{text,state});
  await runAI(chatId,()=>[
    {role:"system",content:`ReplyNest by AnointedHub. Give exactly 3 ${state==="reply"?"replies to the message":"improved versions"}, separated by a line with only ---. Style: ${MODES[mode]} No numbering, no labels.`},
    {role:"user",content:text}
  ],async(msgId,reply)=>{
    const title=state==="reply"?"💬 Reply Options":"✍️ Improved Reply";
    await tg("editMessageText",{
      chat_id:chatId,message_id:msgId,parse_mode:"HTML",
      text:"<b>"+title+"</b>\nMode: "+(mode==="serious"?"Serious Human":mode)+"\n\n"+formatParts(reply,["Reply 1","Reply 2","Reply 3"])+"\nTap any reply to copy it.",
      reply_markup:{inline_keyboard:[
        [{text:"🔄 Another 3",callback_data:"another"},{text:"😂 Funny Version",callback_data:"funny"}],
        [{text:"💬 Reply",callback_data:"state:reply"},{text:"🎬 Script",callback_data:"state:script"}],
        [{text:"🏠 Home",callback_data:"home"}]
      ]}
    });
  });
}

async function handleScriptChat(chatId,name,text,mode){
  const history=scriptMemory.get(chatId)||[];
  history.push({role:"user",content:text});
  scriptMemory.set(chatId,history.slice(-12));
  await runAI(chatId,()=>[
    {role:"system",content:`ReplyNest by AnointedHub. User wants a script to send someone. Discuss the situation like a serious human in English, 2-3 sentences. If information is missing, ask ONE important question. If you have enough, say you are ready and tell them to press Generate Script Now. Do not write the script yet. User name is ${name}.`},
    ...history
  ],async(msgId,reply)=>{
    history.push({role:"assistant",content:reply});
    scriptMemory.set(chatId,history.slice(-12));
    await tg("editMessageText",{
      chat_id:chatId,message_id:msgId,
      text:"🎬 "+reply,
      reply_markup:{inline_keyboard:[
        [{text:"🎬 Generate Script Now",callback_data:"script_now"}],
        [{text:"🏠 Home",callback_data:"home"}]
      ]}
    });
  });
}

async function generateScript(chatId,msgId,tone){
  const mode=userMode.get(chatId)||"serious";
  const history=scriptMemory.get(chatId)||[];
  const toneText=tone==="softer"?"Make it softer and more polite.":tone==="stronger"?"Make it stronger and firmer, still respectful.":"";
  const sent=msgId?{result:{message_id:msgId}}:await tg("sendMessage",{chat_id:chatId,text:"👀 Reading your message\n\n▰▱▱▱▱"});
  const id=sent.result.message_id;
  const stop=animateReading(chatId,id);
  try{
    const reply=await ai([
      {role:"system",content:`ReplyNest by AnointedHub. From the discussion, write a script user can copy and send to the person. Give main script, then short version, separated by a line with only ---. Style: ${MODES[mode]} ${toneText} No labels, no explanation.`},
      ...history,
      {role:"user",content:"Generate the script now."}
    ]);
    stop();
    await tg("editMessageText",{
      chat_id:chatId,message_id:id,parse_mode:"HTML",
      text:"<b>🎬 Your Script</b>\nMode: "+(mode==="serious"?"Serious Human":mode)+"\n\n"+formatParts(reply,["Main Script","Short Version"])+"\nTap script to copy it.",
      reply_markup:{inline_keyboard:[
        [{text:"🔄 Regenerate",callback_data:"script_now"}],
        [{text:"✍️ Softer",callback_data:"script_softer"},{text:"🔥 Stronger",callback_data:"script_stronger"}],
        [{text:"🎬 New Script",callback_data:"state:script"},{text:"🏠 Home",callback_data:"home"}]
      ]}
    });
  }catch(e){
    stop();
    await tg("editMessageText",{chat_id:chatId,message_id:id,text:"⚠️ AI is busy. Press Generate Script Now again.\n\nError: "+e.message,reply_markup:{inline_keyboard:[[{text:"🎬 Generate Script Now",callback_data:"script_now"}],[{text:"🏠 Home",callback_data:"home"}]]}});
  }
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
      if(raw.startsWith("/script")){ await setState(chatId,null,"script"); return res.status(200).json({ok:true}); }
      if(raw.startsWith("/improve")){ await setState(chatId,null,"improve"); return res.status(200).json({ok:true}); }
      if(raw.startsWith("/mode")){ await modesMenu(chatId,null); return res.status(200).json({ok:true}); }
      if(raw.startsWith("/help")){
        await tg("sendMessage",{chat_id:chatId,text:"ℹ️ How to use ReplyNest\n\n💬 Reply: paste their message, copy a reply.\n\n🎬 Script: discuss the situation, press Generate Script Now, copy the script.",reply_markup:HOME_BUTTONS});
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

      if(state==="script") await handleScriptChat(chatId,name,text,mode);
      else await handleReply(chatId,name,text,mode,state);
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
        await tg("editMessageText",{chat_id:chatId,message_id:msgId,text:"ℹ️ How to use ReplyNest\n\n💬 Reply: paste their message, copy a reply.\n\n🎬 Script: discuss the situation, press Generate Script Now, copy the script.",reply_markup:HOME_BUTTONS});
      }
      else if(data.startsWith("mode:")){ userMode.set(chatId,data.split(":")[1]); await home(chatId,msgId,name); }
      else if(data.startsWith("state:")){ await setState(chatId,msgId,data.split(":")[1]); }
      else if(data==="another"||data==="funny"){
        const last=lastRequest.get(chatId);
        if(last) await handleReply(chatId,name,last.text,data==="funny"?"funny":(userMode.get(chatId)||"serious"),last.state);
      }
      else if(data==="script_now") await generateScript(chatId,msgId,"normal");
      else if(data==="script_softer") await generateScript(chatId,msgId,"softer");
      else if(data==="script_stronger") await generateScript(chatId,msgId,"stronger");
    }
  }catch(e){ console.error(e); }
  res.status(200).json({ok:true});
}const TOKEN = process.env.BOT_TOKEN;
const AI_KEY = process.env.NVIDIA_API_KEY;
const API = `https://api.telegram.org/bot${TOKEN}`;

const memory = new Map();
const scriptMemory = new Map();
const lastRequest = new Map();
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
  [{text:"💬 Reply Their Message",callback_data:"state:reply"}],
  [{text:"🎬 Generate Script",callback_data:"state:script"}],
  [{text:"✍️ Improve My Reply",callback_data:"state:improve"}],
  [{text:"🎭 Mode",callback_data:"modes"},{text:"ℹ️ Help",callback_data:"help"}]
]};

function homeText(chatId,name){
  const mode=userMode.get(chatId)||"serious";
  return `𝗥𝗘𝗣𝗟𝗬𝗡𝗘𝗦𝗧 𝗕𝗢𝗧\n\nHello ${name}, welcome.\n\nSomeone sent you a message\nyou don't know how to reply?\nPaste it, I will give you\nperfect replies to copy.\n\nOr discuss any situation with\nme, I will generate a script\nyou can send to the person.\n\nMode: ${mode==="serious"?"SERIOUS HUMAN":mode.toUpperCase()}\n\nChoose what you want to do:`;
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
    text:"🎭 Choose reply mode\n\nSerious Human is the default mode.\nMode affects replies and scripts.",
    reply_markup:{inline_keyboard:[
      [{text:"🧠 Serious",callback_data:"mode:serious"},{text:"😂 Funny",callback_data:"mode:funny"}],
      [{text:"🇳🇬 Pidgin",callback_data:"mode:pidgin"},{text:"💼 Business",callback_data:"mode:business"}],
      [{text:"🔥 Motivate",callback_data:"mode:motivational"},{text:"❤️ Romantic",callback_data:"mode:romantic"}],
      [{text:"😈 Savage",callback_data:"mode:savage"},{text:"👔 Pro",callback_data:"mode:professional"}],
      [{text:"🏠 Home",callback_data:"home"}]
    ]}
  };
  if(msgId) return tg("editMessageText",{...body,message_id:msgId});
  return tg("sendMessage",body);
}

async function setState(chatId,msgId,state){
  userState.set(chatId,state);
  if(state==="script") scriptMemory.set(chatId,[]);
  const prompts={
    reply:"💬 Reply Their Message\n\nPaste the message someone\nsent you, exactly as it is.\n\nI will give you 3 perfect replies\nyou can copy and send.",
    script:"🎬 Generate Script\n\nDiscuss the situation with me first.\n\nWho do you want to message,\nand what happened?\n\nExample: My client owes me\n50k since last week, he keeps\nsaying tomorrow.",
    improve:"✍️ Improve My Reply\n\nWrite your rough reply here.\n\nI will polish it to sound\nmature, clear and natural."
  };
  const body={
    chat_id:chatId,text:prompts[state],
    reply_markup:{inline_keyboard:[
      [{text:"🏠 Home",callback_data:"home"}]
    ]}
  };
  if(msgId) return tg("editMessageText",{...body,message_id:msgId});
  return tg("sendMessage",body);
}

function esc(s){ return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

function formatParts(reply,labels){
  let parts=reply.split(/\n---\n|\n-{3,}\n/).map(p=>p.trim()).filter(Boolean);
  if(parts.length<2){
    parts=reply.split(/\n(?=\d+[\.\)]\s)/).map(p=>p.replace(/^\d+[\.\)]\s*/,"").trim()).filter(Boolean);
  }
  if(parts.length>=2){
    return parts.slice(0,labels.length).map((p,i)=>`<b>${labels[i]} — tap to copy</b>\n<pre>${esc(p)}</pre>`).join("\n");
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
      body:JSON.stringify({model:MODEL,messages,temperature:0.7,max_tokens:400,stream:false,reasoning_effort:"low",chat_template_kwargs:{enable_thinking:false}})
    });
    const data=await r.json().catch(()=>({}));
    const reply=(data.choices?.[0]?.message?.content||"").trim();
    if(!reply) throw new Error("AI no content, status "+r.status);
    return reply;
  }finally{ clearTimeout(timer); }
}

async function ai(messages){
  let lastError;
  for(let i=0;i<2;i++){
    try{ return await tryAI(messages); }
    catch(e){ lastError=e; }
  }
  throw lastError;
}

function animateReading(chatId,msgId){
  const frames=[
    "👀 Reading your message","👀 Reading your message.","👀 Reading your message..","👀 Reading your message...",
    "🧠 Understanding the vibe","🧠 Understanding the vibe.","🧠 Understanding the vibe..",
    "💭 Thinking of best reply","💭 Thinking of best reply.","💭 Thinking of best reply..",
    "✍️ Writing for you...","✨ Polishing...","✅ Almost ready..."
  ];
  const bars=["▰▱▱▱▱","▰▰▱▱▱","▰▰▰▱▱","▰▰▰▰▱","▰▰▰▰▰"];
  let i=0;
  const timer=setInterval(()=>{
    tg("editMessageText",{chat_id:chatId,message_id:msgId,text:frames[i%frames.length]+"\n\n"+bars[Math.min(Math.floor(i/3),4)]});
    tg("sendChatAction",{chat_id:chatId,action:"typing"});
    i++;
  },700);
  return ()=>clearInterval(timer);
}

async function runAI(chatId,buildMessages,onDone){
  await tg("sendChatAction",{chat_id:chatId,action:"typing"});
  const sent=await tg("sendMessage",{chat_id:chatId,text:"👀 Reading your message\n\n▰▱▱▱▱"});
  const msgId=sent.result.message_id;
  const stop=animateReading(chatId,msgId);
  try{
    const reply=await ai(buildMessages());
    stop();
    await onDone(msgId,reply);
  }catch(e){
    stop();
    await tg("editMessageText",{
      chat_id:chatId,message_id:msgId,
      text:"⚠️ AI is busy right now. Please send it again.\n\nError: "+e.message,
      reply_markup:{inline_keyboard:[[{text:"🏠 Home",callback_data:"home"}]]}
    });
  }
}

async function handleReply(chatId,name,text,mode,state){
  lastRequest.set(chatId,{text,state});
  await runAI(chatId,()=>[
    {role:"system",content:`ReplyNest by AnointedHub. Give exactly 3 ${state==="reply"?"replies to the message":"improved versions"}, separated by a line with only ---. Style: ${MODES[mode]} No numbering, no labels.`},
    {role:"user",content:text}
  ],async(msgId,reply)=>{
    const title=state==="reply"?"💬 Reply Options":"✍️ Improved Reply";
    await tg("editMessageText",{
      chat_id:chatId,message_id:msgId,parse_mode:"HTML",
      text:"<b>"+title+"</b>\nMode: "+(mode==="serious"?"Serious Human":mode)+"\n\n"+formatParts(reply,["Reply 1","Reply 2","Reply 3"])+"\nTap any reply to copy it.",
      reply_markup:{inline_keyboard:[
        [{text:"🔄 Another 3",callback_data:"another"},{text:"😂 Funny Version",callback_data:"funny"}],
        [{text:"💬 Reply",callback_data:"state:reply"},{text:"🎬 Script",callback_data:"state:script"}],
        [{text:"🏠 Home",callback_data:"home"}]
      ]}
    });
  });
}

async function handleScriptChat(chatId,name,text,mode){
  const history=scriptMemory.get(chatId)||[];
  history.push({role:"user",content:text});
  scriptMemory.set(chatId,history.slice(-12));
  await runAI(chatId,()=>[
    {role:"system",content:`ReplyNest by AnointedHub. User wants a script to send someone. Discuss the situation like a serious human in English, 2-3 sentences. If information is missing, ask ONE important question. If you have enough, say you are ready and tell them to press Generate Script Now. Do not write the script yet. User name is ${name}.`},
    ...history
  ],async(msgId,reply)=>{
    history.push({role:"assistant",content:reply});
    scriptMemory.set(chatId,history.slice(-12));
    await tg("editMessageText",{
      chat_id:chatId,message_id:msgId,
      text:"🎬 "+reply,
      reply_markup:{inline_keyboard:[
        [{text:"🎬 Generate Script Now",callback_data:"script_now"}],
        [{text:"🏠 Home",callback_data:"home"}]
      ]}
    });
  });
}

async function generateScript(chatId,msgId,tone){
  const mode=userMode.get(chatId)||"serious";
  const history=scriptMemory.get(chatId)||[];
  const toneText=tone==="softer"?"Make it softer and more polite.":tone==="stronger"?"Make it stronger and firmer, still respectful.":"";
  const sent=msgId?{result:{message_id:msgId}}:await tg("sendMessage",{chat_id:chatId,text:"👀 Reading your message\n\n▰▱▱▱▱"});
  const id=sent.result.message_id;
  const stop=animateReading(chatId,id);
  try{
    const reply=await ai([
      {role:"system",content:`ReplyNest by AnointedHub. From the discussion, write a script user can copy and send to the person. Give main script, then short version, separated by a line with only ---. Style: ${MODES[mode]} ${toneText} No labels, no explanation.`},
      ...history,
      {role:"user",content:"Generate the script now."}
    ]);
    stop();
    await tg("editMessageText",{
      chat_id:chatId,message_id:id,parse_mode:"HTML",
      text:"<b>🎬 Your Script</b>\nMode: "+(mode==="serious"?"Serious Human":mode)+"\n\n"+formatParts(reply,["Main Script","Short Version"])+"\nTap script to copy it.",
      reply_markup:{inline_keyboard:[
        [{text:"🔄 Regenerate",callback_data:"script_now"}],
        [{text:"✍️ Softer",callback_data:"script_softer"},{text:"🔥 Stronger",callback_data:"script_stronger"}],
        [{text:"🎬 New Script",callback_data:"state:script"},{text:"🏠 Home",callback_data:"home"}]
      ]}
    });
  }catch(e){
    stop();
    await tg("editMessageText",{chat_id:chatId,message_id:id,text:"⚠️ AI is busy. Press Generate Script Now again.\n\nError: "+e.message,reply_markup:{inline_keyboard:[[{text:"🎬 Generate Script Now",callback_data:"script_now"}],[{text:"🏠 Home",callback_data:"home"}]]}});
  }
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
      if(raw.startsWith("/script")){ await setState(chatId,null,"script"); return res.status(200).json({ok:true}); }
      if(raw.startsWith("/improve")){ await setState(chatId,null,"improve"); return res.status(200).json({ok:true}); }
      if(raw.startsWith("/mode")){ await modesMenu(chatId,null); return res.status(200).json({ok:true}); }
      if(raw.startsWith("/help")){
        await tg("sendMessage",{chat_id:chatId,text:"ℹ️ How to use ReplyNest\n\n💬 Reply: paste their message, copy a reply.\n\n🎬 Script: discuss the situation, press Generate Script Now, copy the script.",reply_markup:HOME_BUTTONS});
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

      if(state==="script") await handleScriptChat(chatId,name,text,mode);
      else await handleReply(chatId,name,text,mode,state);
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
        await tg("editMessageText",{chat_id:chatId,message_id:msgId,text:"ℹ️ How to use ReplyNest\n\n💬 Reply: paste their message, copy a reply.\n\n🎬 Script: discuss the situation, press Generate Script Now, copy the script.",reply_markup:HOME_BUTTONS});
      }
      else if(data.startsWith("mode:")){ userMode.set(chatId,data.split(":")[1]); await home(chatId,msgId,name); }
      else if(data.startsWith("state:")){ await setState(chatId,msgId,data.split(":")[1]); }
      else if(data==="another"||data==="funny"){
        const last=lastRequest.get(chatId);
        if(last) await handleReply(chatId,name,last.text,data==="funny"?"funny":(userMode.get(chatId)||"serious"),last.state);
      }
      else if(data==="script_now") await generateScript(chatId,msgId,"normal");
      else if(data==="script_softer") await generateScript(chatId,msgId,"softer");
      else if(data==="script_stronger") await generateScript(chatId,msgId,"stronger");
    }
  }catch(e){ console.error(e); }
  res.status(200).json({ok:true});
}
