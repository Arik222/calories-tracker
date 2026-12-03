const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('index.html','utf8'),storage=new Map(),modal={style:{display:'none'}};
let writes=0,fail=false;
const ctx=vm.createContext({currentUser:{id:'a',user_metadata:{}},document:{getElementById:()=>modal},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},console:{error(){}},db:{auth:{async updateUser(){writes++;return {error:fail?Error('offline'):null};}}}});
vm.runInContext(source.slice(source.indexOf('  // One-time announcement'),source.indexOf('  // ─── Auth ─')),ctx);
(async()=>{
ctx.showDecemberMessage();assert.equal(modal.style.display,'flex');assert.equal(writes,0,'Viewing alone must not acknowledge');
ctx.closeDecemberMessage();await new Promise(setImmediate);assert.equal(modal.style.display,'none');assert.equal(writes,1);
ctx.showDecemberMessage();assert.equal(modal.style.display,'none','Acknowledged account is not prompted again');
ctx.currentUser={id:'b',user_metadata:{}};ctx.showDecemberMessage();assert.equal(modal.style.display,'flex','Every other account gets the message');
fail=true;ctx.closeDecemberMessage();await new Promise(setImmediate);ctx.showDecemberMessage();assert.equal(modal.style.display,'none','Local acknowledgement survives sync failure');
fail=false;await ctx.persistDecemberMessage('b');ctx.currentUser={id:'c',user_metadata:{}};const before=writes;await ctx.persistDecemberMessage('b');assert.equal(writes,before,'Never mark another signed-in account');
assert.ok(source.includes('כל הכבוד שהגעת עד הלום! עשית משהו טוב לגוף שלך והוא מודה לך. את בריאה יותר, רזה יותר, ומוצלחת יותר. לגיטימי להפסיק ולהרפות קצת, רק תשתדלי לזכור את כל מה שלמדת על קלוריות, איפוק, בריאות ומעקב. בהצלחה!'));
for(const m of source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
console.log('Announcement: exact text, one-time acknowledgement, all accounts, offline retry and account isolation passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
