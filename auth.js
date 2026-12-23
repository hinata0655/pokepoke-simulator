(() => {
 "use strict";
 const CONFIG=window.POKEPOKE_SUPABASE_CONFIG||{};
 const $=id=>document.getElementById(id);
 const status=message=>{if($("auth-status"))$("auth-status").textContent=message};
 const syncStatus=message=>{if($("sync-status"))$("sync-status").textContent=message};
 const KEYS=["pokesim.cards.v1","pokesim.decks.v1","pokesim.history.v1","pokesim.autoHistory.v1"];
 let client=null,currentUser=null,syncTimer=null,lastSnapshot="",syncing=false;
 const readLocal=()=>Object.fromEntries(KEYS.map(k=>{try{return [k,JSON.parse(localStorage.getItem(k)||"[]")]}catch{return [k,[]]}}));
 const writeLocal=data=>KEYS.forEach(k=>{if(data&&Object.prototype.hasOwnProperty.call(data,k))localStorage.setItem(k,JSON.stringify(data[k]))});
 const mergeArrays=(local,remote)=>{
  const out={};
  for(const key of KEYS){
   const a=Array.isArray(local?.[key])?local[key]:[],b=Array.isArray(remote?.[key])?remote[key]:[],map=new Map();
   for(const item of [...b,...a]){const id=item?.id??(item?.number&&item?.name?item.number+"|"+item.name:JSON.stringify(item));map.set(String(id),item)}
   out[key]=[...map.values()];
  }return out;
 };
 const showApp=()=>{document.body.classList.remove("auth-locked");$("auth-shell").style.display="none";$("auth-account").style.display="flex";$("auth-user-email").textContent=currentUser?.email||"ログイン中"};
 const showLogin=()=>{document.body.classList.add("auth-locked");$("auth-shell").style.display="block";$("auth-account").style.display="none";if(syncTimer){clearInterval(syncTimer);syncTimer=null}};
 const saveCloud=async()=>{
  if(!client||!currentUser||syncing)return;syncing=true;
  try{const data=readLocal(),snapshot=JSON.stringify(data);if(snapshot===lastSnapshot)return;
   const {error}=await client.from("user_data").upsert({user_id:currentUser.id,data,updated_at:new Date().toISOString()},{onConflict:"user_id"});
   if(error)throw error;lastSnapshot=snapshot;syncStatus("クラウドに同期済み");
  }catch(e){syncStatus("同期エラー："+(e.message||"不明なエラー"))}finally{syncing=false}
 };
 const startSync=async()=>{
  syncStatus("クラウドデータを読み込み中…");
  const {data,error}=await client.from("user_data").select("data").eq("user_id",currentUser.id).maybeSingle();
  if(error){syncStatus("読み込みエラー："+error.message);return}
  const merged=mergeArrays(readLocal(),data?.data||{});writeLocal(merged);lastSnapshot=JSON.stringify(readLocal());await saveCloud();
  syncStatus("クラウドに同期済み");if(syncTimer)clearInterval(syncTimer);
  syncTimer=setInterval(()=>{if(JSON.stringify(readLocal())!==lastSnapshot)saveCloud()},3000);
 };
 const setBusy=busy=>["auth-submit","auth-signup","auth-reset","auth-logout"].forEach(id=>{if($(id))$(id).disabled=busy});
 async function init(){
  document.body.classList.add("auth-locked");
  if(!window.supabase?.createClient){status("認証ライブラリを読み込めません。ページを再読み込みしてください。");return}
  if(!CONFIG.url||!CONFIG.anonKey||CONFIG.url.includes("YOUR_PROJECT")||CONFIG.anonKey.includes("YOUR_SUPABASE")){status("Supabaseの接続設定がまだありません。READMEの手順でプロジェクトURLと公開用キーを設定してください。");return}
  try{
   client=window.supabase.createClient(CONFIG.url,CONFIG.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
   const {data,error}=await client.auth.getSession();if(error)throw error;
   if(data.session){currentUser=data.session.user;showApp();await startSync()}else showLogin();
   client.auth.onAuthStateChange(async(event,session)=>{
    if(session?.user){const changed=currentUser?.id!==session.user.id;currentUser=session.user;showApp();if(changed)await startSync()}
    else{currentUser=null;lastSnapshot="";showLogin()}
   });
  }catch(e){status("Supabaseへの接続に失敗しました："+(e.message||"設定を確認してください"))}
 }
 $("auth-form").addEventListener("submit",async e=>{
  e.preventDefault();if(!client){status("Supabaseの設定が完了していません。");return}
  setBusy(true);status("ログインしています…");
  try{const {data,error}=await client.auth.signInWithPassword({email:$("auth-email").value.trim(),password:$("auth-password").value});if(error)throw error;currentUser=data.user;showApp();await startSync();status("ログインしました")}
  catch(err){status("ログインできませんでした："+err.message)}finally{setBusy(false)}
 });
 $("auth-signup").addEventListener("click",async()=>{
  if(!client){status("Supabaseの設定が完了していません。");return}
  const email=$("auth-email").value.trim(),password=$("auth-password").value;
  if(!email||password.length<8){status("メールアドレスと8文字以上のパスワードを入力してください。");return}
  setBusy(true);status("アカウントを作成しています…");
  try{const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:location.origin}});if(error)throw error;status(data.session?"登録しました。ログイン状態です。":"確認メールを送信しました。メール内のリンクから登録を完了してください。")}
  catch(err){status("登録できませんでした："+err.message)}finally{setBusy(false)}
 });
 $("auth-reset").addEventListener("click",async()=>{
  if(!client){status("Supabaseの設定が完了していません。");return}
  const email=$("auth-email").value.trim();if(!email){status("先にメールアドレスを入力してください。");return}
  setBusy(true);try{const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:location.origin});if(error)throw error;status("パスワード再設定メールを送信しました。")}
  catch(err){status("再設定メールを送信できませんでした："+err.message)}finally{setBusy(false)}
 });
 $("auth-logout").addEventListener("click",async()=>{
  if(!client)return;setBusy(true);try{await saveCloud();const {error}=await client.auth.signOut();if(error)throw error;currentUser=null;showLogin();status("ログアウトしました。")}
  catch(err){syncStatus("ログアウト時のエラー："+err.message)}finally{setBusy(false)}
 });
 init();
})();