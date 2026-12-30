import {state,update,replace,uid,safeUrl,validate,getStartupError} from './store.js';
import {$,el,button,field,input,modal,close,commit,toast,download,confirmAction} from './ui.js';
import {renderNotes,editNote} from './notes.js';
import {renderTasks,editTask} from './tasks.js';
import {renderPins,addPin} from './resources.js';
function resize(){renderNotes();}
window.addEventListener('resize',resize);
function renderCountdown(){const date=state.examDate||'2027-02-01';const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const days=Math.ceil((Date.parse(date+'T00:00:00+05:30')-Date.parse(today+'T00:00:00+05:30'))/86400000);$('#days').textContent=Math.max(0,days);$('#edit-date').textContent=(days<0?'Target passed · ':days===0?'Today · ':'')+new Date(date+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})+' · Edit ↗';}
function editDate(){const date=input(state.examDate,{type:'date',required:true});const form=el('form',{},el('p',{class:'help'},'Your preparation deadline is 1 February 2027. The countdown uses India time; this is your study target, not the official exam date.'),field('GATE target date',date),el('button',{type:'submit',class:'primary'},'Save date'));form.onsubmit=e=>{e.preventDefault();if(commit(()=>update(s=>s.examDate=date.value)))close();};modal('Your GATE countdown',form);}
function shortcutIcon(shortcut){
  const host=new URL(shortcut.url).hostname;
  const fallback=shortcut.symbol && shortcut.symbol!=='↗' ? shortcut.symbol : Array.from(shortcut.title.trim())[0]?.toUpperCase() || '?';
  const icon=el('span',{class:'app-icon',style:'background:'+shortcut.color,'aria-hidden':'true'},fallback);
  const oneDrive=host==='1drv.ms'||host==='onedrive.live.com'||host==='onedrive.com'||host.endsWith('.onedrive.com')||host.endsWith('-my.sharepoint.com');
  const img=el('img',{alt:'',width:26,height:26,referrerpolicy:'no-referrer'});
  img.onload=()=>icon.replaceChildren(img);
  // Keep the fallback visible while loading and if the site has no favicon.
  img.src=oneDrive?'assets/onedrive.svg':'https://'+host+'/favicon.ico';
  return icon;
}
function renderDock(){
  $('#dock').replaceChildren(...state.shortcuts.map(a=>{
    const link=el('a',{href:a.url,target:'_blank',rel:'noopener noreferrer'},shortcutIcon(a),el('span',{},a.title));
    const del=button('×',()=>confirmAction('Remove shortcut?','Remove '+a.title+' from your toolbox?',()=>update(s=>s.shortcuts=s.shortcuts.filter(x=>x.id!==a.id))),'remove-shortcut');
    del.setAttribute('aria-label','Remove shortcut '+a.title);
    return el('div',{class:'shortcut'},link,del);
  }));
}
function addShortcut(){
  const title=input('',{required:true,maxlength:30});
  const url=input('',{type:'url',required:true,placeholder:'https://…'});
  const form=el('form',{},field('App name',title),field('URL',url),el('button',{class:'primary',type:'submit'},'Add shortcut'));
  form.onsubmit=e=>{
    e.preventDefault();
    const name=title.value.trim();
    if(!name)return title.focus();
    const href=safeUrl(url.value);
    if(!href)return toast('Use an https:// or http:// link.');
    if(commit(()=>update(s=>s.shortcuts.push({id:uid(),title:name,url:href,symbol:'',color:'#dde7d3'}))))close();
  };
  modal('Your toolbox',form);
}
const timeLabel=m=>m.sample?'11:02':new Date(m.time).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'});
function renderMessage(){const m=state.messages.at(-1);$('#latest-message').replaceChildren(...(m?[el('small',{},m.owner+' · '+timeLabel(m)),el('p',{},m.text)]:[el('small',{},'A space for both of you'),el('p',{},'Leave the first message.')]));$('#message-input').setAttribute('aria-label','Message as '+messageAuthor());}
function history(){modal('Between us',el('div',{},el('p',{class:'help'},'Message history. Export a copy whenever you want to keep a file.'),el('div',{class:'modal-buttons'},button('Export messages',()=>download('p-and-p-messages.json',JSON.stringify({version:1,messages:state.messages},null,2))),button('Import messages',importMessages)),...state.messages.slice().reverse().map(m=>el('article',{class:'message-item'},el('small',{},m.owner+' · '+timeLabel(m)+(m.sample?' · sample':'')),el('p',{},m.text)))));}
function chooseJson(onRead){const picker=input('',{type:'file',accept:'.json,application/json'});picker.onchange=async()=>{const f=picker.files[0];if(!f)return;if(f.size>20000000)return toast('This file is too large. Use a backup under 20 MB.');try{await onRead(JSON.parse(await f.text()));}catch(e){toast(e.message||'That file could not be imported.');}};picker.click();}
function importMessages(){chooseJson(data=>{if(data.version!==1||!Array.isArray(data.messages))throw Error('Choose an exported messages file.');const candidate=structuredClone(state);candidate.messages=data.messages;validate(candidate);const existing=new Set(state.messages.map(m=>m.id));const added=data.messages.filter(m=>!existing.has(m.id));if(commit(()=>update(s=>s.messages.push(...added)))){history();toast(added.length+' messages imported.');}});}
function customize(){const calm=el('input',{type:'checkbox',checked:state.calm,onchange:e=>commit(()=>update(s=>s.calm=e.target.checked))});const motion=el('input',{type:'checkbox',checked:state.motion,onchange:e=>commit(()=>update(s=>s.motion=e.target.checked))});const content=el('div',{},el('p',{class:'help'},'Sign in with Google to use the same workspace on every browser. Appearance preferences stay on this browser.'),el('label',{style:'display:flex;gap:10px;margin:20px 0'},calm,'Softer background'),el('label',{style:'display:flex;gap:10px;margin:20px 0'},motion,'Gentle animations'),el('div',{class:'modal-buttons'},button('Shared storage',cloudSettings),button('Export everything',()=>download('p-and-p-backup.json',JSON.stringify(cloudBackup(),null,2))),button('Import backup',()=>chooseJson(data=>{validate(data);modal('Replace this workspace?',el('div',{},el('p',{class:'help'},'Importing replaces your current notes, tasks, pins, messages and shortcuts. Export your current workspace first if you want to keep it.'),el('div',{class:'form-actions'},button('Cancel',close),button('Import and replace',()=>{if(commit(()=>replace(data))){close();toast('Workspace imported.');}},'primary'))));})),button('Messages file',history)),el('p',{class:'help',style:'margin-top:20px'},'Set this page’s URL as your browser startup page. Keep using the same address: browser storage belongs to that address. Export a backup before changing browsers or clearing browsing data.'));modal('Make it yours',content);}
$('#message-form').onsubmit=e=>{e.preventDefault();const text=$('#message-input').value.trim();if(!text)return;if(commit(()=>update(s=>s.messages.push({id:uid(),owner:messageAuthor(),text,time:new Date().toISOString(),sample:false})))){$('#message-input').value='';toast(state._cloud?'Message saved · syncing shortly.':'Message saved on this browser.');}};
$('#search-form').onsubmit=e=>{e.preventDefault();const q=$('#search-input').value.trim();if(!q)return;const direct=safeUrl(q)||(/^[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(q)?safeUrl('https://'+q):'');location.assign(direct||'https://www.google.com/search?q='+encodeURIComponent(q));};
$('#add-note').onclick=()=>editNote();$('#add-task').onclick=()=>editTask();$('#add-pin').onclick=addPin;$('#edit-date').onclick=editDate;$('#add-shortcut').onclick=addShortcut;$('#customize').onclick=customize;$('#message-history').onclick=history;$('#latest-message').onclick=history;
function render(){document.body.classList.toggle('workspace-locked',Boolean(state._cloud&&!signedInUser));document.body.classList.toggle('calm',state.calm);document.body.classList.toggle('no-motion',!state.motion);renderCountdown();renderNotes();renderTasks();renderPins();renderDock();renderMessage();}
window.addEventListener('pp:change',render);render();resize();setInterval(renderCountdown,60000);if(getStartupError())toast(getStartupError());

$('#account').onclick=cloudSettings;$('#unlock-workspace').onclick=cloudSettings;
connectGoogleAccount();
