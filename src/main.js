import {invoke} from '@tauri-apps/api/core';
import {listen} from '@tauri-apps/api/event';
import {messages,normalizeLanguage} from './i18n.js';
import './style.css';
import {createDocumentTabs} from './document-tabs.js';
import {adaptToolbar} from './toolbar-overflow.js';
import {adaptPrinting} from './printing.js';
const $=id=>document.getElementById(id),documents=new Map();
const native=Boolean(window.__TAURI_INTERNALS__);
let active,saving=false,engine,lastUpdateIdle;
const closing=new Set();
const tabs=createDocumentTabs($('tabs'),{onSelect:select,onClose:id=>closeDocument(id).catch(error=>status(String(error)))});
let language=normalizeLanguage(localStorage.getItem('brix-office-language')||navigator.language.split('-')[0]);
const t=key=>messages[language][key];
function status(message){$('status').textContent=message;}
function reportCode(code){if(native)invoke('report_error_code',{code}).catch(()=>{});}
function applyLanguage(){
 document.documentElement.lang=language;
 for(const node of document.querySelectorAll('[data-i18n]'))node.textContent=t(node.dataset.i18n);
 $('settings-button').title=$('settings-button').ariaLabel=t('settings');
 $('settings-close').ariaLabel=t('close');$('tabs').ariaLabel=t('documents');$('language').value=language;
 for(const doc of documents.values())if(doc.office){(doc.office.editor||doc.office.view).setLocale(language);doc.toolbar?.refresh();doc.printer?.refresh();}
 render();
}
function render(){
 $('welcome').hidden=documents.size>0;
 tabs.render(documents,active,{saving,closing,t});
 for(const doc of documents.values()){doc.panel.hidden=doc.id!==active;if(doc.panel.hidden)doc.toolbar?.close();}
 const idle=documents.size===0&&!saving&&closing.size===0;if(native&&idle!==lastUpdateIdle){lastUpdateIdle=idle;invoke('set_update_idle',{idle}).catch(error=>status(String(error)));}
 const doc=documents.get(active);$('save').disabled=$('save-as').disabled=!doc?.ready||doc?.unsupported||saving;
}
function select(id){if(!documents.has(id))return;const tabFocus=$('tabs').contains(document.activeElement);active=id;render();tabs.reveal(id);if(tabFocus)tabs.focus(id);window.dispatchEvent(new Event('resize'));}
function changed(doc){if(!doc.ready)return;doc.revision++;doc.dirty=true;render();}
async function officeEngine(){return engine??=import('bymoffice');}
async function create(kind){
 if(!native)return status(t('desktop'));
 try{const info=await invoke('new_document',{kind,language});await attach(info,null,kind);$('new-menu').open=false;}catch(error){reportCode('document_open_failed');status(String(error));}
}
async function open(){
 if(!native)return status(t('desktop'));
 try{const info=await invoke('open_document',{language});if(info)await attach(info,await invoke('read_document',{id:info.id}));}catch(error){reportCode('document_open_failed');status(String(error));}
}
async function attach(info,data,kind){
 if(documents.has(info.id))return select(info.id);
 const extension=info.name.split('.').pop().toLowerCase(),text=['txt','md'].includes(extension);
 const doc={...info,text,ready:false,revision:0,dirty:false};
 doc.element=document.createElement(text?'textarea':'section');doc.element.className=`document ${text?'text-editor':'office-document'}`;
 doc.panel=document.createElement('section');doc.panel.className='document-panel';doc.panel.id=`document-${doc.id}`;doc.panel.setAttribute('role','tabpanel');doc.panel.setAttribute('aria-labelledby',`tab-${doc.id}`);doc.panel.append(doc.element);
 documents.set(doc.id,doc);$('workspace').append(doc.panel);select(doc.id);status(t('loading'));
 try{
  if(text){
   doc.element.ariaLabel=doc.name;doc.element.spellcheck=false;
   const bytes=data?new Uint8Array(data):new Uint8Array();
   doc.encoding=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';
   doc.bom=doc.encoding==='utf-8'&&bytes[0]===239&&bytes[1]===187&&bytes[2]===191;
   doc.element.value=new TextDecoder(doc.encoding,{fatal:true}).decode(bytes);doc.element.oninput=()=>changed(doc);
  }else{
   const loading=document.createElement('div');loading.className='loading';loading.textContent=t('loading');doc.element.append(loading);
   const api=await officeEngine();const bytes=data?new Uint8Array(data):await api.createBlank(kind==='calc'?'xlsx':'docx',{locale:language});
   const container=document.createElement('div');container.className='office-container';doc.element.append(container);
   doc.office=await api.mount(container,{file:bytes,fileName:doc.name,locale:language,fontsUrl:new URL('fonts/',location.href).href,convert:true,toolbar:true,onLinkClick:()=>false,onDocumentChange:()=>changed(doc),onChange:()=>changed(doc),onNotice:notice=>{if(notice.kind==='error')reportCode('interface_failed');if(!doc.printing||notice.kind==='error')status(notice.message);},onSave:bytes=>save(false,doc.id,bytes),onError:error=>{reportCode('interface_failed');status(String(error));}});
   doc.toolbar=adaptToolbar(container.querySelector('.bym-toolbar'),{t});
   doc.printer=adaptPrinting(doc,{invoke,t,status,onBusy:render,onError:reportCode});
   doc.converted=doc.office.conversion;
   doc.unsupported=['doc','xls','rtf'].includes(doc.office.file.format)&&!doc.converted;loading.remove();
  }
  doc.ready=true;render();status(doc.unsupported?t('readOnly'):doc.converted?t('legacy'):t('ready'));
 }catch(error){reportCode('document_open_failed');doc.printer?.destroy();doc.toolbar?.destroy();doc.office?.destroy();documents.delete(doc.id);doc.panel.remove();await invoke('close_document',{id:doc.id});if(active===doc.id)active=[...documents.keys()].at(-1);render();status(String(error));}
}
function textBytes(doc){
 const value=doc.element.value;
 if(doc.encoding==='utf-8'){const bytes=new TextEncoder().encode(value);if(!doc.bom)return bytes;const result=new Uint8Array(bytes.length+3);result.set([239,187,191]);result.set(bytes,3);return result;}
 const bytes=new Uint8Array(2+value.length*2),view=new DataView(bytes.buffer),little=doc.encoding==='utf-16le';view.setUint16(0,0xfeff,little);
 for(let i=0;i<value.length;i++)view.setUint16(2+i*2,value.charCodeAt(i),little);return bytes;
}
async function save(saveAs=false,id=active,provided){
 const doc=documents.get(id);if(!doc?.ready||doc.unsupported||saving)return;
 saving=true;render();
 try{
  const target=await invoke('choose_save',{id,saveAs,language,outputExtension:doc.converted?.to});if(!target){status(t('cancel'));return;}
  const extension=target.name.split('.').pop().toLowerCase();
  const allowed=doc.text?['txt','md']:doc.office.kind==='document'?['docx','docm','dotx','dotm']:['xlsx','xlsm','xltx','xltm'];
  if(!allowed.includes(extension))throw Error(`${t('saveFormat')}: ${allowed.join(', ')}`);
  const revision=doc.revision;
  const data=provided??(doc.text?textBytes(doc):await doc.office.save());
  const result=await invoke('save_document',{id,data:Array.from(data)});
  doc.name=result.name;doc.dirty=doc.revision!==revision;doc.converted=undefined;
  status(doc.dirty?t('newChanges'):t('saved'));
 }catch(error){reportCode('document_save_failed');status(String(error));}finally{saving=false;render();}
}
async function closeDocument(id){
 const doc=documents.get(id);if(!doc||closing.has(id))return;
 if(saving||!doc.ready||doc.printing)return status(t('busy'));
 const previousFocus=document.activeElement;
 const restoreFocus=tabs.focusedWithin(id),editorFocus=doc.panel.contains(previousFocus);
 closing.add(id);doc.panel.inert=true;render();
 let closed=false;
 try{
  if(doc.dirty&&!await invoke('confirm_discard',{name:doc.name,language}))return;
  await invoke('close_document',{id});
  const order=[...documents.keys()],index=order.indexOf(id),next=order[index+1]||order[index-1];
  doc.printer?.destroy();doc.toolbar?.destroy();doc.office?.destroy();doc.panel.remove();documents.delete(id);closed=true;
  if(active===id)active=next;
 }finally{
  closing.delete(id);doc.panel.inert=false;render();
  if(closed){tabs.reveal(active);if(restoreFocus||editorFocus)tabs.focus(active);window.dispatchEvent(new Event('resize'));}
  else if(restoreFocus)tabs.focusClose(id);
  else if(editorFocus)previousFocus?.focus({preventScroll:true});
 }
}
$('open').onclick=open;$('welcome-open').onclick=open;
for(const [id,kind]of [['new-writer','writer'],['new-calc','calc'],['new-text','text']])$(id).onclick=()=>create(kind);
for(const button of document.querySelectorAll('[data-create]'))button.onclick=()=>create(button.dataset.create);
$('save').onclick=()=>save();$('save-as').onclick=()=>save(true);
async function refreshUpdateState(){if(!native)return;try{const state=await invoke('update_status');$('update-state').textContent=t(state);}catch(error){$('update-state').textContent=String(error);}}
async function refreshTelemetrySettings(){if(!native)return;const controls=[$('usage-consent'),$('error-consent')];for(const input of controls)input.disabled=true;try{const state=await invoke('telemetry_settings');controls[0].checked=state.usage;controls[1].checked=state.errors;}catch(error){status(String(error));}finally{for(const input of controls)input.disabled=false;}}
async function configureTelemetry(){const controls=[$('usage-consent'),$('error-consent')];for(const input of controls)input.disabled=true;try{await invoke('configure_telemetry',{usage:controls[0].checked,errors:controls[1].checked});}catch(error){reportCode('storage_failed');status(String(error));await refreshTelemetrySettings();}finally{for(const input of controls)input.disabled=false;}}
$('usage-consent').onchange=configureTelemetry;$('error-consent').onchange=configureTelemetry;
$('settings-button').onclick=()=>{$('settings').showModal();refreshUpdateState();refreshTelemetrySettings();};$('settings-close').onclick=()=>$('settings').close();
$('check-updates').onclick=async()=>{try{await invoke('check_updates');$('update-state').textContent=t('checking');}catch(error){$('update-state').textContent=String(error);}};
$('license-details').ontoggle=async()=>{try{if($('license-details').open&&!$('license-text').textContent){const response=await fetch(new URL('licenses/NOTICE.txt',location.href));if(!response.ok)throw Error(t('failed'));$('license-text').textContent=await response.text();}}catch(error){$('license-text').textContent=String(error);}};
$('language').onchange=()=>{language=normalizeLanguage($('language').value);localStorage.setItem('brix-office-language',language);setInterval(()=>{if($('settings').open)refreshUpdateState();},3000);
applyLanguage();status(t('ready'));};
document.addEventListener('keydown',event=>{if(!(event.metaKey||event.ctrlKey))return;const key=event.key.toLowerCase();if(key==='s'){event.preventDefault();event.stopImmediatePropagation();save(event.shiftKey);}if(key==='o'){event.preventDefault();event.stopImmediatePropagation();open();}},true);
document.addEventListener('keydown',event=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='p'){const doc=documents.get(active);if(doc?.printer&&!doc.office.view.previewing){event.preventDefault();event.stopImmediatePropagation();doc.printer.print().catch(()=>{});}}},true);
if(native){
 window.addEventListener('error',()=>reportCode('interface_failed'));window.addEventListener('unhandledrejection',()=>reportCode('interface_failed'));
 let draining=false;
 const drain=async()=>{if(draining)return;draining=true;try{while(true){const batch=await invoke('take_opened_documents');if(!batch.length)break;for(const info of batch)await attach(info,await invoke('read_document',{id:info.id}));}}catch(error){status(String(error));}finally{draining=false;}};
 listen('documents-opened',drain).then(drain).catch(error=>status(String(error)));
 invoke('app_version').then(version=>$('version').textContent=`v${version}`).catch(error=>status(String(error)));
 listen('request-close',async()=>{if(saving||[...documents.values()].some(doc=>!doc.ready||doc.printing))return status(t('busy'));if([...documents.values()].some(doc=>doc.dirty)&&!await invoke('confirm_discard',{name:null,language}))return;for(const doc of documents.values()){doc.printer?.destroy();doc.toolbar?.destroy();doc.office?.destroy();}await invoke('quit_application');});
}
if(import.meta.env.VITE_NATIVE_SMOKE==='1')globalThis.__BRIX_TEST__={documents,create,save,select,closeDocument,applyLanguage,render,officeEngine,get language(){return language;},get active(){return active;}};
setInterval(()=>{if($('settings').open)refreshUpdateState();},3000);
applyLanguage();status(t('ready'));
