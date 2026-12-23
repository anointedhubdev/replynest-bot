const BOT_TOKEN = process.env.BOT_TOKEN;
const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY;
const TG = `https://api.telegram.org/bot${BOT_TOKEN}`;

const FORCE_CHANNELS = ["@Homeofsocialexclusivetools","@homeofsocialbackup","@anointedhubbots"];
const MODELS = ["meta/llama-3.1-8b-instruct","meta/llama-3.1-70b-instruct","mistralai/mistral-7b-instruct-v0.3","google/gemma-2-9b-it"];

const userMode = global.userMode || (global.userMode = {});
const userState = global.userState || (global.userState = {});
const userMsgId = global.userMsgId || (global.userMsgId = {});

async function tg(method, body) {
  const r = await fetch(`${TG}/${method}`, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body) });
  return r.json();
}
function esc(t){ return String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

function mainKeyboard(){
  return { inline_keyboard:[
    [{text:"✍️ Generate Reply",callback_data:"reply"}],
    [{text:"✨ Improve My Message",callback_data:"improve"}],
    [{text:"💬 Generate Message To Send",callback_data:"generate"}],
    [{text:"🎭 Change Mode",callback_data:"mode"}],
    [{text:"❓ Help",callback_data:"help"}]
  ]};
}
function backKeyboard(){
  return { inline_keyboard:[
    [{text:"🎭 Change Mode",callback_data:"mode"}],
    [{text:"🔙 Back To Menu",callback_data:"back"}]
  ]};
}
function modeKeyboard(){
  return { inline_keyboard:[
    [{text:"🧑 Serious Human",callback_data:"mode_Serious Human"}],
    [{text:"❤️ Romantic",callback_data:"mode_Romantic"}],
    [{text:"😂 Funny",callback_data:"mode_Funny"}],
    [{text:"💼 Professional",callback_data:"mode_Professional"}],
    [{text:"🙏 Apology",callback_data:"mode_Apology"}],
    [{text:"🔥 Savage",callback_data:"mode_Savage"}],
    [{text:"🔙 Back To Menu",callback_data:"back"}]
  ]};
}
function resultKeyboard(){
  return { inline_keyboard:[
    [{text:"🔄 Generate Another",callback_data:"reply"}],
    [{text:"✨ Improve It",callback_data:"improve"}],
    [{text:"🎭 Change Mode",callback_data:"mode"}],
    [{text:"🏠 Main Menu",callback_data:"back"}]
  ]};
}

const TEXTS = {
  menu: (mode)=>`<b>🤖 Welcome to ReplyNest</b>\n\nI will write the perfect message for you to <b>copy and send</b>.\n\n<b>🎭 Current Mode:</b> ${esc(mode)}\n\n👇 <b>Choose what you want to do:</b>`,
  reply: `<b>✍️ Generate Reply</b>\n\nTell me the situation.\nWho are you replying to, and what happened?\n\n<i>Example: My girlfriend is angry because I didn't call her yesterday</i>`,
  improve: `<b>✨ Improve My Message</b>\n\nSend the message you want me to improve.\nI will rewrite it to sound better, mature, and clear.`,
  generate: `<b>💬 Generate Message To Send</b>\n\nWhat message do you want to send?\nExplain the situation clearly.\n\n<i>Example: I want to ask my boss for a salary increase</i>`,
  mode: `<b>🎭 Change Mode</b>\n\nChoose the style you want for your message:`,
  help: `<b>❓ How To Use ReplyNest</b>\n\n<b>1.</b> Press <b>Generate Reply</b>\n<b>2.</b> Explain what happened\n<b>3.</b> Copy the message in the quote\n<b>4.</b> Send it to the person\n\nThat is all. Simple and fast. ✅`,
  join: `<b>🔒 Join Required</b>\n\nPlease join all the channels below first, then press <b>I Have Joined</b>.`
};

async function showBox(chatId, userId, text, keyboard, messageId){
  const mid = messageId || userMsgId[userId];
  if(mid){
    const res = await tg("editMessageText",{chat_id:chatId,message_id:mid,text:text,parse_mode:"HTML",reply_markup:keyboard});
    if(res.ok){ userMsgId[userId]=mid; return; }
  }
  const res = await tg("sendMessage",{chat_id:chatId,text:text,parse_mode:"HTML",reply_markup:keyboard});
  if(res.ok) userMsgId[userId]=res.result.message_id;
}

async function checkJoin(userId){
  for(const ch of FORCE_CHANNELS){
    try{
      const res = await tg("getChatMember",{chat_id:ch,user_id:userId});
      if(!["member","administrator","creator"].includes(res?.result?.status)) return false;
    }catch(e){ return false; }
  }
  return true;
}
async function sendJoin(chatId,userId,messageId){
  await showBox(chatId,userId,TEXTS.join,{inline_keyboard:[
    [{text:"📢 Join Channel 1",url:"https://t.me/Homeofsocialexclusivetools"}],
    [{text:"📢 Join Channel 2",url:"https://t.me/homeofsocialbackup"}],
    [{text:"📢 Join Channel 3",url:"https://t.me/anointedhubbots"}],
    [{text:"✅ I Have Joined",callback_data:"joined"}]
  ]},messageId);
}

async function askOneModel(model,prompt,mode){
  const system = `You are ReplyNest, created by AnointedHub. You do NOT chat with the user. You ONLY write a message the user can copy and send to another person. Mode: ${mode}. Output ONLY the message. No explanation. No "Here is". Sound like a real mature human in good English. 2 to 5 lines. Never mention AI or any model.`;
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),8000);
  try{
    const r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions",{
      method:"POST",signal:controller.signal,
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+NVIDIA_API_KEY},
      body:JSON.stringify({model:model,messages:[{role:"system",content:system},{role:"user",content:prompt}],temperature:0.7,max_tokens:300})
    });
    clearTimeout(timer);
    if(!r.ok) throw new Error("bad");
    const data = await r.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if(!text) throw new Error("empty");
    return text.replace(/^["']|["']$/g,"");
  }catch(e){ clearTimeout(timer); throw e; }
}
async function askAI(prompt,mode){
  try{
    // Race all models at once - fastest one wins, no timeout error
    return await Promise.any(MODELS.map(m=>askOneModel(m,prompt,mode)));
  }catch(e){ return null; }
}

module.exports = async (req,res)=>{
  if(req.method!=="POST") return res.status(200).send("ReplyNest is live");
  const update = req.body || {};
  try{
    if(update.callback_query){
      const cb = update.callback_query;
      const chatId = cb.message.chat.id;
      const userId = cb.from.id;
      const messageId = cb.message.message_id;
      const data = cb.data;
      userMsgId[userId]=messageId;
      await tg("answerCallbackQuery",{callback_query_id:cb.id});

      if(data==="joined"){
        if(await checkJoin(userId)) await showBox(chatId,userId,TEXTS.menu(userMode[userId]||"Serious Human"),mainKeyboard(),messageId);
        else await sendJoin(chatId,userId,messageId);
        return res.status(200).json({ok:true});
      }
      if(!(await checkJoin(userId))){ await sendJoin(chatId,userId,messageId); return res.status(200).json({ok:true}); }

      if(data.startsWith("mode_")){
        userMode[userId]=data.replace("mode_","");
        await showBox(chatId,userId,`<b>✅ Mode Changed</b>\n\n<b>🎭 New Mode:</b> ${esc(userMode[userId])}\n\nNow tell me the situation, or go back to menu.`,backKeyboard(),messageId);
        userState[userId]="reply";
      }else if(data==="mode"){
        await showBox(chatId,userId,TEXTS.mode,modeKeyboard(),messageId);
      }else if(data==="back"){
        await showBox(chatId,userId,TEXTS.menu(userMode[userId]||"Serious Human"),mainKeyboard(),messageId);
      }else if(data==="help"){
        await showBox(chatId,userId,TEXTS.help,backKeyboard(),messageId);
      }else{
        userState[userId]=data;
        await showBox(chatId,userId,TEXTS[data]||TEXTS.reply,backKeyboard(),messageId);
      }
      return res.status(200).json({ok:true});
    }

    const msg = update.message;
    if(!msg || !msg.text) return res.status(200).json({ok:true});
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const text = msg.text.trim();

    if(text==="/testai"){
      const out = await askAI("Write an apology to my girlfriend for not calling yesterday","Serious Human");
      await showBox(chatId,userId,out?`<b>✅ AI Is Working</b>\n\n<blockquote><code>${esc(out)}</code></blockquote>`:`<b>❌ AI Failed</b>\n\nCheck <b>NVIDIA_API_KEY</b> in Vercel Environment Variables, then redeploy.`,mainKeyboard());
      return res.status(200).json({ok:true});
    }

    if(!(await checkJoin(userId))){ await sendJoin(chatId,userId); return res.status(200).json({ok:true}); }

    if(["/start","/reply","/generate","/chat"].includes(text)){
      userState[userId]="reply";
      // Delete old box if exists, send fresh one box
      if(userMsgId[userId]){ try{ await tg("deleteMessage",{chat_id:chatId,message_id:userMsgId[userId]}); }catch(e){} delete userMsgId[userId]; }
      await showBox(chatId,userId,TEXTS.menu(userMode[userId]||"Serious Human"),mainKeyboard());
      return res.status(200).json({ok:true});
    }
    if(text==="/improve"){ userState[userId]="improve"; await showBox(chatId,userId,TEXTS.improve,backKeyboard()); return res.status(200).json({ok:true}); }
    if(text==="/mode"){ await showBox(chatId,userId,TEXTS.mode,modeKeyboard()); return res.status(200).json({ok:true}); }
    if(text==="/help"){ await showBox(chatId,userId,TEXTS.help,backKeyboard()); return res.status(200).json({ok:true}); }

    // User typed situation - edit SAME box to loading, then to result
    await showBox(chatId,userId,`<b>⏳ Writing your message...</b>\n\nPlease wait a second.`,{inline_keyboard:[]});

    const state = userState[userId]||"reply";
    const mode = userMode[userId]||"Serious Human";
    const prompt = state==="improve"
      ? "Improve this message. Make it sound better, mature and clear. Output only the improved message:\n\n"+text
      : "Situation: "+text+"\n\nWrite the exact message the user should send.";

    const out = await askAI(prompt,mode);

    if(!out){
      await showBox(chatId,userId,`<b>⚠️ Please Try Again</b>\n\nSend the situation again, I will write it for you.`,resultKeyboard());
      return res.status(200).json({ok:true});
    }

    await showBox(chatId,userId,
      `<b>✅ Your Message Is Ready</b>\n\n👇 <b>Tap the quote to copy:</b>\n\n<blockquote><code>${esc(out)}</code></blockquote>\n\n<b>🎭 Mode:</b> ${esc(mode)}`,
      resultKeyboard());

  }catch(e){ console.log(e); }
  return res.status(200).json({ok:true});
};
