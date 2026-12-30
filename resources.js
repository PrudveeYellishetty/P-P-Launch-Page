import {state,update,uid,safeUrl} from './store.js';
import {$,el,button,field,input,modal,close,commit,toast} from './ui.js';

function openPin(pin){if(pin.url){window.open(pin.url,'_blank','noopener,noreferrer');return;}if(pin.kind==='image'){showPreview(pin,el('img',{class:'image-preview',src:pin.sample?'assets/inspiration.svg':pin.data,alt:pin.title}));return;}if(pin.data){const [prefix,encoded]=pin.data.split(',');const mime=prefix.slice(5,prefix.indexOf(';'));const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:mime}));const a=el('a',{href:url,download:pin.filename||pin.title});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}showPreview(pin,el('p',{class:'help'},pin.body||'Your saved files and links will appear here. Use “Pin anything” to add your own.'));}
export function addPin(){const title=input('',{required:true,maxlength:200,placeholder:'Give it a name'});const url=input('',{type:'url',placeholder:'https://…'});const kind=el('select',{},el('option',{value:'link'},'Link / written note'),el('option',{value:'video'},'Video'),el('option',{value:'image'},'Image'),el('option',{value:'file'},'File'));const file=input('',{type:'file',accept:'image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain'});const caption=el('textarea',{maxlength:4000,placeholder:'Why are you saving this?'});const form=el('form',{},field('Title',title),field('Type',kind),field('Link (optional)',url),field('Or upload an image, PDF or text file',file),el('p',{class:'help'},'Up to 1 MB per file. Shared storage uploads files privately when connected.'),field('Caption / note',caption),el('div',{class:'form-actions'},button('Cancel',close),el('button',{type:'submit',class:'primary'},'Pin it')));
 form.onsubmit=async e=>{e.preventDefault();if(!title.value.trim())return title.focus();if(url.value&&!safeUrl(url.value))return toast('Use an https:// or http:// link.');const upload=file.files[0];if(!url.value&&!upload&&!caption.value.trim())return toast('Add a link, a file, or a written note.');if(kind.value==='video'&&!url.value)return toast('Add a video link.');if(kind.value==='image'&&!upload&&!url.value)return toast('Add an image file or link.');let data='',filename='',resolved=kind.value;
 if(upload){if(upload.size>1000000)return toast('Choose a file smaller than 1 MB.');if(!['image/png','image/jpeg','image/webp','image/gif','application/pdf','text/plain'].includes(upload.type))return toast('Use PNG, JPEG, WebP, GIF, PDF or a text file.');try{data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(upload);});}catch{return toast('The file could not be read. Please try again.');}filename=upload.name;resolved=upload.type.startsWith('image/')?'image':'file';}
 if(commit(()=>update(s=>s.pins.unshift({id:uid(),title:title.value.trim(),kind:resolved,url:url.value.trim(),data,filename,body:caption.value,owner:s.person,sample:false})))){close();toast('Pinned for later.');}};modal('Save something for us',form);}

const categories={all:'All',video:'Videos',image:'Images',link:'Links & files'};
let filter='all';
function showPreview(pin,content){
  modal(pin.title,el('div',{},content,button('← Back to saved items',showSaved,'saved-back')));
}
function removePin(pin){
  modal('Remove this pin?',el('div',{},
    el('p',{class:'help'},'Remove “'+pin.title+'” from your workspace? This also syncs to your friend when connected.'),
    el('div',{class:'form-actions'},button('Cancel',showSaved),button('Delete',()=>{
      if(commit(()=>update(s=>s.pins=s.pins.filter(p=>p.id!==pin.id))))showSaved();
    },'danger'))));
}
function savedRow(pin){
  const type={video:'Video',image:'Image',file:'File',link:pin.url?'Link':'Note'}[pin.kind];
  const open=button('',()=>openPin(pin),'saved-open');
  open.append(el('span',{},pin.title),el('small',{},type+' · '+pin.owner));
  const remove=button('×',()=>removePin(pin),'saved-remove');
  remove.setAttribute('aria-label','Remove '+pin.title);
  return el('li',{},open,remove);
}
export function renderPins(){
  const count=state.pins.length;
  $('#view-saved').textContent='View '+count+' saved '+(count===1?'item':'items')+'  →';
  const list=$('#pins');
  if(!list||!$('#modal').open)return;
  const items=state.pins.filter(p=>filter==='all'||p.kind===filter||(filter==='link'&&p.kind==='file'));
  list.replaceChildren(...items.map(savedRow));
  if(!items.length)list.append(el('li',{class:'empty'},count?'No items in this category.':'No saved items yet. Use “Pin anything” to add one.'));
}
function showSaved(){
  const filters=el('div',{id:'filters',role:'group','aria-label':'Filter resources'});
  for(const [key,label] of Object.entries(categories)){
    const tab=button(label,()=>{
      filter=key;
      for(const item of filters.children)item.setAttribute('aria-pressed',String(item===tab));
      renderPins();
      $('#pins').scrollTop=0;
    });
    tab.setAttribute('aria-pressed',String(filter===key));
    filters.append(tab);
  }
  modal('Saved for us',el('div',{},filters,el('ul',{id:'pins','aria-label':'Saved items'})));
  renderPins();
}
$('#open-saved').onclick=$('#view-saved').onclick=()=>{filter='all';showSaved();};
