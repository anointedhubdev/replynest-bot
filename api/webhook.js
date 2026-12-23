const BOT_TOKEN=process.env.BOT_TOKEN;
const KEY=process.env.NVIDIA_API_KEY||process.env.NVIDIA_KEY||process.env.API_KEY;
const TG=`https://api.telegram.org/bot${BOT_TOKEN}`;
const CH=["@Homeofsocialexclusivetools","@homeofsocialbackup","@anointedhubbots"];
const LINE="━━━━━━━━━━━━━━━━━━━━";
const mode={},state={},box={},refs={},by={};
let lastErr="",lastModel="",goodModel="";
async function tg(m,b){const r=await fetch(`${TG}/${m}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)});return r.json();}
const esc=t=>String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const kb=a=>({inline_keyboard:a});
const main=()=>kb([[{text:"✍️ Reply",callback_data:"reply"},{text:"✨ Improve",callback_data:"improve"}],[{text:"💬 Generate",callback_data:"generate"},{text:"🎭 Mode",callback_data:"mode"}],[{text:"👥 Refer",callback_data:"refer"},{text:"❓ Help",callback_data:"help"}]]);
const back=()=>kb([[{text:"🎭 Mode",callback_data:"mode"},{text:"👥 Refer",callback_data:"refer"}],[{text:"🔙 Menu",callback_data:"back"}]]);
const modes=()=>kb([[{text:"🧑 Serious",callback_data:"mode_Serious Human"},{text:"❤️ Romantic",callback_data:"mode_Romantic"}],[{text:"😂 Funny",callback_data:"mode_Funny"},{text:"💼 Business",callback_data:"mode_Professional"}],[{text:"🙏 Apology",callback_data:"mode_Apology"},{text:"🔥 Savage",callback_data:"mode_Savage"}],[{text:"🔙 Menu",callback_data:"back"}]]);
const result=()=>kb([[{text:"🔄 Another",callback_data:"reply"},{text:"✨ Improve",callback_data:"improve"}],[{text:"🎭 Mode",callback_data:"mode"},{text:"👥 Refer",callback_data:"refer"}],[{text:"🏠 Menu",callback_data:"back"}]]);
const joinKb=()=>kb([[{text:"📢 Channel 1",url:"https://t.me/Homeofsocialexclusivetools"},{text:"📢 Channel 2",url:"https://t.me/homeofsocialbackup"}],[{text:"📢 Channel 3",url:"https://t.me/anointedhubbots"},{text:"✅ Joined",callback_data:"joined"}]]);
const T={
menu:m=>`<b>🤖 REPLYNEST</b>\n${LINE}\n\n<b>Premium Message Writer</b> ✨\n\nI will write the perfect message\nfor you to <b>copy and send</b>.\n\n<blockquote><b>🎭 Mode:</b> ${esc(m)}\n<b>⚡ Status:</b> Ready</blockquote>\n\n👇 <b>Choose an option below:</b>`,
reply:`<b>✍️ GENERATE REPLY</b>\n${LINE}\n\nTell me the situation clearly.\nWho are you replying to,\nand what happened?\n\n<blockquote><i>Example: My girlfriend is angry because I didn't call her yesterday</i></blockquote>`,
improve:`<b>✨ IMPROVE MESSAGE</b>\n${LINE}\n\nSend the message you want\nme to improve for you.\n\n<blockquote>I will rewrite it to sound better, mature, and clear.</blockquote>`,
generate:`<b>💬 GENERATE MESSAGE</b>\n${LINE}\n\nWhat message do you want\nto send to the person?\nExplain the situation clearly.\n\n<blockquote><i>Example: I want to ask my boss for a salary increase</i></blockquote>`,
mode:`<b>🎭 CHANGE MODE</b>\n${LINE}\n\nChoose the style you want\nfor your message below:\n\n<blockquote>Serious Human is the default premium mode.</blockquote>`,
help:`<b>❓ HOW TO USE</b>\n${LINE}\n\n<b>1.</b> Press <b>✍️ Reply</b>\n<b>2.</b> Explain what happened\n<b>3.</b> Copy the quoted message\n<b>4.</b> Send it to the person\n\n<blockquote>Simple, fast, and premium. ✅</blockquote>`,
join:`<b>🔒 JOIN REQUIRED</b>\n${LINE}\n\nPlease join all the channels\nbelow first to continue.\n\n<blockquote>After joining, press ✅ Joined</blockquote>`};
const refer=id=>`<b>👥 REFER &amp; EARN</b>\n${LINE}\n\nInvite friends and earn\nmore free replies.\n\n<blockquote><b>👤 Referrals:</b> ${refs[id]||0}\n<b>🎁 Reward:</b> Refer 3 = more free chat</blockquote>\n\n<b>🔗 Your Link:</b>\n<blockquote><code>https://t.me/AnointedhubReplyNestBot?start=ref_${id}</code></blockquote>`;
async function edit(chat,id,text,keyboard,mid){mid=mid||box[id];if(mid){const r=await tg("editMessageText",{chat_id:chat,message_id:mid,text,parse_mode:"HTML",reply_markup:keyboard});if(r.ok){box[id]=mid;return mid;}}return send(chat,id,text,keyboard);}
async function send(chat,id,text,keyboard){if(box[id])try{await tg("deleteMessage",{chat_id:chat,message_id:box[id]});}catch(e){}const r=await tg("sendMessage",{chat_id:chat,text,parse_mode:"HTML",reply_markup:keyboard});if(r.ok)box[id]=r.result.message_id;return box[id];}
async function joined(id){for(const c of CH){try{const r=await tg("getChatMember",{chat_id:c,user_id:id});if(!["member","administrator","creator"].includes(r?.result?.status))return false;}catch(e){return false;}}return true;}
function typing(chat){tg("sendChatAction",{chat_id:chat,action:"typing"});const i=setInterval(()=>tg("sendChatAction",{chat_id:chat,action:"typing"}),4000);return()=>clearInterval(i);}
async function alive(){
const r=await fetch("https://integrate.api.nvidia.com/v1/models",{headers:{Authorization:"Bearer "+KEY}});
const d=await r.json().catch(()=>({}));
if(!r.ok){lastErr="models "+r.status+" "+JSON.stringify(d).slice(0,200);return[];}
let ids=(d.data||[]).map(x=>x.id).filter(id=>{const s=id.toLowerCase();return /(llama|qwen|deepseek|mistral|gemma|nemotron|phi|glm|kimi|minimax)/.test(s)&&!/(guard|safety|embed|rerank|vision|ocr|speech|audio|image|coder|code|reward|jailbreak)/.test(s);});
if(goodModel)ids=[goodModel,...ids.filter(x=>x!==goodModel)];
return ids.slice(0,15);
}
async function one(model,prompt,m){
const c=new AbortController(),t=setTimeout(()=>c.abort(),9000);
try{
const r=await fetch("https://integrate.api.nvidia.com/v1/chat/completions",{method:"POST",signal:c.signal,headers:{"Content-Type":"application/json",Authorization:"Bearer "+KEY},body:JSON.stringify({model,messages:[{role:"system",content:"You are ReplyNest by AnointedHub. Do NOT chat. ONLY write a message user can copy and send. Mode: "+m+". Output ONLY the message in good English. 2 to 5 lines. Never mention AI."},{role:"user",content:prompt}],temperature:.7,max_tokens:250})});
clearTimeout(t);const d=await r.json().catch(()=>({}));
if(!r.ok){lastErr=model+" "+r.status;throw 0;}
let x=d?.choices?.[0]?.message?.content?.trim();if(!x)throw 0;
x=x.split("</think>").pop().trim();lastModel=model;goodModel=model;
return x.replace(/^["']|["']$/g,"");
}catch(e){clearTimeout(t);throw e;}
}
async function ai(prompt,m,chat){
if(!KEY){lastErr="NVIDIA_API_KEY missing in Vercel";return null;}
const stop=typing(chat);
try{
const models=await alive();
if(!models.length)return null;
lastErr="All "+models.length+" failed. Last: "+lastErr;
return await Promise.any(models.map(x=>one(x,prompt,m)));
}catch(e){return null;}finally{stop();}
}
module.exports=async(req,res)=>{
if(req.method!=="POST")return res.send("ReplyNest is live");
const u=req.body||{};
try{
if(u.callback_query){
const cb=u.callback_query,chat=cb.message.chat.id,id=cb.from.id,mid=cb.message.message_id,d=cb.data;box[id]=mid;
await tg("answerCallbackQuery",{callback_query_id:cb.id});
if(d!=="joined"&&!(await joined(id))){await edit(chat,id,T.join,joinKb(),mid);return res.json({ok:true});}
if(d==="joined"){const j=await joined(id);await edit(chat,id,j?T.menu(mode[id]||"Serious Human"):T.join,j?main():joinKb(),mid);}
else if(d.startsWith("mode_")){mode[id]=d.slice(5);state[id]="reply";await edit(chat,id,`<b>✅ MODE CHANGED</b>\n${LINE}\n\n<blockquote><b>🎭 New Mode:</b> ${esc(mode[id])}</blockquote>\n\nNow tell me the situation.`,back(),mid);}
else if(d==="mode")await edit(chat,id,T.mode,modes(),mid);
else if(d==="refer")await edit(chat,id,refer(id),back(),mid);
else if(d==="back")await edit(chat,id,T.menu(mode[id]||"Serious Human"),main(),mid);
else if(d==="help")await edit(chat,id,T.help,back(),mid);
else{state[id]=d;await edit(chat,id,T[d]||T.reply,back(),mid);}
return res.json({ok:true});
}
const msg=u.message;if(!msg?.text)return res.json({ok:true});
const chat=msg.chat.id,id=msg.from.id,text=msg.text.trim();
if(text.startsWith("/start ref_")){const r=text.slice(11);if(r&&r!=id&&!by[id]){by[id]=r;refs[r]=(refs[r]||0)+1;}}
if(text==="/testai"){
const out=await ai("Write an apology to my girlfriend for not calling yesterday","Serious Human",chat);
await send(chat,id,out?`<b>✅ AI IS WORKING</b>\n${LINE}\n\n<blockquote><code>${esc(out)}</code></blockquote>\n\n<blockquote><b>Model:</b> ${esc(lastModel)}</blockquote>`:`<b>❌ AI FAILED</b>\n${LINE}\n\n<blockquote>${esc(lastErr)}</blockquote>`,main());
return res.json({ok:true});
}
if(!(await joined(id))){await send(chat,id,T.join,joinKb());return res.json({ok:true});}
if(text.startsWith("/start")||["/reply","/generate","/chat"].includes(text)){state[id]="reply";await send(chat,id,T.menu(mode[id]||"Serious Human"),main());return res.json({ok:true});}
if(text==="/refer"){await send(chat,id,refer(id),back());return res.json({ok:true});}
if(text==="/improve"){state[id]="improve";await send(chat,id,T.improve,back());return res.json({ok:true});}
if(text==="/mode"){await send(chat,id,T.mode,modes());return res.json({ok:true});}
if(text==="/help"){await send(chat,id,T.help,back());return res.json({ok:true});}
const m=mode[id]||"Serious Human";
const prompt=state[id]==="improve"?"Improve this message. Output only it:\n\n"+text:"Situation: "+text+"\nWrite the exact message user should send.";
const out=await ai(prompt,m,chat);
const load=await send(chat,id,out?`<b>✅ MESSAGE READY</b>\n${LINE}\n\n👇 <b>Tap quote to copy:</b>\n\n<blockquote><code>${esc(out)}</code></blockquote>\n\n<blockquote><b>🎭 Mode:</b> ${esc(m)}</blockquote>`:`<b>⚠️ PLEASE TRY AGAIN</b>\n${LINE}\n\n<blockquote>${esc(lastErr)}</blockquote>`,result());
}catch(e){console.log(e);}
return res.json({ok:true});
};
