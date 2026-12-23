const BOT_TOKEN = process.env.BOT_TOKEN;
const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY || process.env.NVIDIA_KEY || process.env.API_KEY;
const TG = `https://api.telegram.org/bot${BOT_TOKEN}`;
const BOT_USERNAME = "AnointedhubReplyNestBot";
const FORCE_CHANNELS = ["@Homeofsocialexclusivetools","@homeofsocialbackup","@anointedhubbots"];
const MODELS = ["meta/llama-3.1-8b-instruct","meta/llama-3.1-70b-instruct","mistralai/mistral-7b-instruct-v0.3"];

const userMode = global.userMode || (global.userMode={});
const userState = global.userState || (global.userState={});
const userMsgId = global.userMsgId || (global.userMsgId={});
const referrals = global.referrals || (global.referrals={});
const referredBy = global.referredBy || (global.referredBy={});

async function tg(m,b){ const r=await fetch(`${TG}/${m}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}); return r.json(); }
function esc(t){ return String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

function mainKeyboard(){
  return {inline_keyboard:[
    [{text:"✍️ Generate Reply",callback_data:"reply"},{text:"✨ Improve Message",callback_data:"improve"}],
    [{text:"💬 Generate Message",callback_data:"generate"},{text:"🎭 Change Mode",callback_data:"mode"}],
    [{text:"👥 Refer & Earn",callback_data:"refer"},{text:"❓ Help",callback_data:"help"}]
  ]};
}
function backKeyboard(){
  return {inline_keyboard:[
    [{text:"🎭 Change Mode",callback_data:"mode"},{text:"👥 Refer & Earn",callback_data:"refer"}],
    [{text:"🔙 Back To Menu",callback_data:"back"}]
  ]};
}
function modeKeyboard(){
  return {inline_keyboard:[
    [{text:"🧑 Serious Human",callback_data:"mode_Serious Human"},{text:"❤️ Romantic",callback_data:"mode_Romantic"}],
    [{text:"😂 Funny",callback_data:"mode_Funny"},{text:"💼 Professional",callback_data:"mode_Professional"}],
    [{text:"🙏 Apology",callback_data:"mode_Apology"},{text:"🔥 Savage",callback_data:"mode_Savage"}],
    [{text:"🔙 Back To Menu",callback_data:"back"}]
  ]};
}
function resultKeyboard(){
  return {inline_keyboard:[
    [{text:"🔄 Generate Another",callback_data:"reply"},{text:"✨ Improve It",callback_data:"improve"}],
    [{text:"🎭 Change Mode",callback_data:"mode"},{text:"👥 Refer & Earn",callback_data:"refer"}],
    [{text:"🏠 Main Menu",callback_data:"back"}]
  ]};
}

const TEXTS={
  menu:(mode)=>`<b>🤖 Welcome to ReplyNest</b>\n\nI will write the perfect message for you to <b>copy and send</b>.\n\n<b>🎭 Current Mode:</b> ${esc(mode)}\n\n👇 <b>Choose what you want to do:</b>`,
  reply:`<b>✍️ Generate Reply</b>\n\nTell me the situation.\nWho are you replying to, and what happened?\n\n<i>Example: My girlfriend is angry because I didn't call her yesterday</i>`,
  improve:`<b>✨ Improve My Message</b>\n\nSend the message you want me to improve.\nI will rewrite it to sound better, mature, and clear.`,
  generate:`<b>💬 Generate Message To Send</b>\n\nWhat message do you want to send?\nExplain the situation clearly.\n\n<i>Example: I want to ask my boss for a salary increase</i>`,
  mode:`<b>🎭 Change Mode</b>\n\nChoose the style you want for your message:`,
  help:`<b>❓ How To Use ReplyNest</b>\n\n<b>1.</b> Press <b>Generate Reply</b>\n<b>2.</b> Explain what happened\n<b>3.</b> Copy the message in the quote\n<b>4.</b> Send it to the person\n\nSimple and fast. ✅`,
  join:`<b>🔒 Join Required</b>\n\nPlease join all the channels below first, then press <b>I Have Joined</b>.`
};
function referText(userId){
  const count = referrals[userId]||0;
  const link = `https://t.me/${BOT_USERNAME}?start=ref_${userId}`;
  return `<b>👥 Refer & Earn</b>\n\nInvite your friends to ReplyNest and earn more free replies.\n\n<b>👤 Your Referrals:</b> ${count}\n<b>🎁 Reward:</b> Refer 3 friends = more free chatting\n\n<b>🔗 Your Referral Link:</b>\n<blockquote><code>${link}</code></blockquote>\n\nTap the link to copy and share it.`;
}

// Edit same box - for button clicks only
async function editBox(chatId,userId,text,keyboard,messageId){
  const mid = messageId||userMsgId[userId];
  if(mid){
    const res = await tg("editMessageText",{chat_id:chatId,message_id:mid,text,parse_mode:"HTML",reply_markup:keyboard});
    if(res.ok){ userMsgId[userId]=mid; return mid; }
  }
  return sendNewBox(chatId,userId,text,keyboard);
}
// Send NEW box under user chat - for replies
async function sendNewBox(chatId,userId,text,keyboard){
  if(userMsgId[userId]){ try{ await tg("deleteMessage",{chat_id:chatId,message_id:userMsgId[userId]}); }catch(e){} }
  const res = await tg("sendMessage",{chat_id:chatId,text,parse_mode:"HTML",reply_markup:keyboard});
  if(res.ok) userMsgId[userId]=res.result.message_id;
  return userMsgId[userId];
}

async function checkJoin(userId){
  for(const ch of FORCE_CHANNELS){
    try{ const r=await tg("getChatMember",{chat_id:ch,user_id:userId}); if(!["member","administrator","creator"].includes(r?.result?.status)) return false; }
    catch(e){ return false; }
  } return true;
}
async function sendJoin(chatId,userId,messageId){
  await editBox(chatId,userId,TEXTS.join,{inline_keyboard:[
    [{text:"📢 Join Channel 1",url:"https://t.me/Homeofsocialexclusivetools"}],
    [{text:"📢 Join Channel 2",url:"https://t.me/homeofsocialbackup"}],
    [{text:"📢 Join Channel 3",url:"https://t.me/anointedhubbots"}],
    [{text:"✅ I Have Joined",callback_data:"joined"}]
  ]},messageId);
}

let lastError="";
async function askOne(model,prompt,mode){
  const system=`You are ReplyNest, created by AnointedHub. You do NOT chat. You ONLY write a message the user can copy and send. Mode: ${mode}. Output ONLY the message in good English. No explanation. 2 to 5 lines. Never mention AI.`;
  const c=new AbortController(); const t=setTimeout(()=>c.abort(),8000);
  try{
    const r=await fetch("https://integrate.api.nvidia.com/v1/chat/completions",{method:"POST",signal:c.signal,headers:{"Content-Type":"application/json","Authorization":"Bearer "+NVIDIA_API_KEY},body:JSON.stringify({model,messages:[{role:"system",content:system},{role:"user",content:prompt}],temperature:0.7,max_tokens:300})});
    clearTimeout(t);
    const data=await r.json().catch(()=>({}));
    if(!r.ok){ lastError=model+" "+r.status+" "+JSON.stringify(data).slice(0,200); throw new Error(lastError); }
    const text=data?.choices?.[0]?.message?.content?.trim();
    if(!text) throw new Error("empty");
    return text.replace(/^["']|["']$/g,"");
  }catch(e){ clearTimeout(t); lastError=String(e.message||e); throw e; }
}
async function askAI(prompt,mode){
  if(!NVIDIA_API_KEY){ lastError="NVIDIA_API_KEY is missing in Vercel"; return null; }
  try{ return await Promise.any(MODELS.map(m=>askOne(m,prompt,mode))); }catch(e){ return null; }
}

module.exports=async(req,res)=>{
  if(req.method!=="POST") return res.status(200).send("ReplyNest is live");
  const update=req.body||{};
  try{
    if(update.callback_query){
      const cb=update.callback_query, chatId=cb.message.chat.id, userId=cb.from.id, messageId=cb.message.message_id, data=cb.data;
      userMsgId[userId]=messageId;
      await tg("answerCallbackQuery",{callback_query_id:cb.id});
      if(data==="joined"){
        if(await checkJoin(userId)) await editBox(chatId,userId,TEXTS.menu(userMode[userId]||"Serious Human"),mainKeyboard(),messageId);
        else await sendJoin(chatId,userId,messageId);
        return res.status(200).json({ok:true});
      }
      if(!(await checkJoin(userId))){ await sendJoin(chatId,userId,messageId); return res.status(200).json({ok:true}); }
      if(data.startsWith("mode_")){
        userMode[userId]=data.replace("mode_",""); userState[userId]="reply";
        await editBox(chatId,userId,`<b>✅ Mode Changed</b>\n\n<b>🎭 New Mode:</b> ${esc(userMode[userId])}\n\nNow tell me the situation.`,backKeyboard(),messageId);
      }else if(data==="mode") await editBox(chatId,userId,TEXTS.mode,modeKeyboard(),messageId);
      else if(data==="refer") await editBox(chatId,userId,referText(userId),backKeyboard(),messageId);
      else if(data==="back") await editBox(chatId,userId,TEXTS.menu(userMode[userId]||"Serious Human"),mainKeyboard(),messageId);
      else if(data==="help") await editBox(chatId,userId,TEXTS.help,backKeyboard(),messageId);
      else{ userState[userId]=data; await editBox(chatId,userId,TEXTS[data]||TEXTS.reply,backKeyboard(),messageId); }
      return res.status(200).json({ok:true});
    }

    const msg=update.message;
    if(!msg||!msg.text) return res.status(200).json({ok:true});
    const chatId=msg.chat.id, userId=msg.from.id, text=msg.text.trim();

    if(text.startsWith("/start ref_")){
      const refId=text.replace("/start ref_","").trim();
      if(refId && refId!=String(userId) && !referredBy[userId]){ referredBy[userId]=refId; referrals[refId]=(referrals[refId]||0)+1; }
    }

    if(text==="/testai"){
      const out=await askAI("Write an apology to my girlfriend for not calling yesterday","Serious Human");
      await sendNewBox(chatId,userId,out?`<b>✅ AI Is Working</b>\n\n<blockquote><code>${esc(out)}</code></blockquote>`:`<b>❌ AI Failed</b>\n\n<b>Error:</b>\n<blockquote>${esc(lastError||"Unknown")}</blockquote>`,mainKeyboard());
      return res.status(200).json({ok:true});
    }

    if(!(await checkJoin(userId))){ await sendNewBox(chatId,userId,TEXTS.join,{inline_keyboard:[[{text:"📢 Join Channel 1",url:"https://t.me/Homeofsocialexclusivetools"}],[{text:"📢 Join Channel 2",url:"https://t.me/homeofsocialbackup"}],[{text:"📢 Join Channel 3",url:"https://t.me/anointedhubbots"}],[{text:"✅ I Have Joined",callback_data:"joined"}]]}); return res.status(200).json({ok:true}); }

    if(text.startsWith("/start")||["/reply","/generate","/chat"].includes(text)){
      userState[userId]="reply";
      await sendNewBox(chatId,userId,TEXTS.menu(userMode[userId]||"Serious Human"),mainKeyboard());
      return res.status(200).json({ok:true});
    }
    if(text==="/refer"){ await sendNewBox(chatId,userId,referText(userId),backKeyboard()); return res.status(200).json({ok:true}); }
    if(text==="/improve"){ userState[userId]="improve"; await sendNewBox(chatId,userId,TEXTS.improve,backKeyboard()); return res.status(200).json({ok:true}); }
    if(text==="/mode"){ await sendNewBox(chatId,userId,TEXTS.mode,modeKeyboard()); return res.status(200).json({ok:true}); }
    if(text==="/help"){ await sendNewBox(chatId,userId,TEXTS.help,backKeyboard()); return res.status(200).json({ok:true}); }

    // REPLY UNDER USER CHAT: delete old box, send new loading box below, then edit THAT box to result
    const loadingId = await sendNewBox(chatId,userId,`<b>⏳ Writing your message...</b>\n\nPlease wait a second.`,{inline_keyboard:[]});
    const state=userState[userId]||"reply", mode=userMode[userId]||"Serious Human";
    const prompt=state==="improve"?"Improve this message. Output only the improved message:\n\n"+text:"Situation: "+text+"\n\nWrite the exact message the user should send.";
    const out=await askAI(prompt,mode);

    if(!out){
      await editBox(chatId,userId,`<b>⚠️ Please Try Again</b>\n\nSend the situation again, I will write it for you.`,resultKeyboard(),loadingId);
      return res.status(200).json({ok:true});
    }
    await editBox(chatId,userId,`<b>✅ Your Message Is Ready</b>\n\n👇 <b>Tap the quote to copy:</b>\n\n<blockquote><code>${esc(out)}</code></blockquote>\n\n<b>🎭 Mode:</b> ${esc(mode)}`,resultKeyboard(),loadingId);

  }catch(e){ console.log(e); }
  return res.status(200).json({ok:true});
};
