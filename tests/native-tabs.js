(async()=>{
 const invoke=window.__TAURI_INTERNALS__.invoke;
 const report=message=>invoke('plugin:event|emit',{event:'native-smoke',payload:message});
 const wait=async check=>{for(let i=0;i<300;i++){if(check())return;await new Promise(r=>setTimeout(r,50));}throw Error('Tab test timeout: '+document.querySelector('#status')?.textContent);};
 const assert=(value,message)=>{if(!value)throw Error(message);};
 const button=id=>document.querySelector(`[data-document-id="${id}"] .tab-close`);
 const label=id=>document.getElementById(`tab-${id}`);
 try{
  await wait(()=>globalThis.__BRIX_TEST__);
  const api=__BRIX_TEST__;
  document.querySelector('#language').value='tr';document.querySelector('#language').dispatchEvent(new Event('change'));
  for(const kind of ['calc','writer','text','text'])await api.create(kind);
  assert(api.documents.size===4,'Could not create four tabs');
  const [sheet,word,note,last]=[...api.documents.values()];
  sheet.name='Bütçe 2026.xlsx';word.name='Satın alma ve üretim planı — çok uzun bir belge başlığı.docx';note.name='Görüşme notları.txt';last.name='Yapılacaklar.txt';api.render();
  const original=button(note.id);api.select(note.id);original.focus();api.render();
  assert(button(note.id)===original&&document.activeElement===original,'Rerender replaced the close button or lost focus');
  api.select(sheet.id);assert(document.activeElement===label(sheet.id),'Focus remained on an inactive close button');
  label(sheet.id).focus();label(sheet.id).dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
  assert(api.active===word.id&&document.activeElement===label(word.id),'Arrow navigation failed');
  label(word.id).dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));assert(api.active===last.id,'End navigation failed');
  label(last.id).dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true,cancelable:true}));assert(api.active===sheet.id,'Home navigation failed');
  api.select(note.id);note.element.focus();note.element.value='Test notu';note.element.dispatchEvent(new Event('input',{bubbles:true}));
  const pointer=button(word.id).dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));assert(!pointer,'Pointer close must preserve editor focus');
  button(word.id).click();await wait(()=>!api.documents.has(word.id));assert(api.active===note.id&&document.activeElement===note.element,'Closing a background tab changed the active editor');
  api.select(sheet.id);button(sheet.id).focus();button(sheet.id).click();await wait(()=>!api.documents.has(sheet.id));
  assert(api.active===note.id&&document.activeElement===label(note.id),'Closing active tab did not choose/focus its right neighbor');
  button(note.id).focus();button(note.id).click();assert(note.panel.inert,'Closing editor still accepts input');await wait(()=>!button(note.id).disabled);assert(!note.panel.inert,'Cancel left the editor disabled');
  assert(api.documents.has(note.id)&&note.dirty&&api.active===note.id,'Cancel lost unsaved contents');assert(document.activeElement===button(note.id),'Cancel lost close-button focus');
  await api.create('calc');const preview=api.documents.get(api.active);preview.name='Bütçe 2026.xlsx';preview.office.view.setCellInput(0,0,'Bütçe 2026');preview.office.view.setCellInput(1,0,'Gelir');preview.office.view.setCellInput(1,1,'125000');preview.office.view.setCellInput(2,0,'Gider');preview.office.view.setCellInput(2,1,'84000');preview.office.view.setCellInput(3,0,'Fark');preview.office.view.setCellInput(3,1,'=B2-B3');
  await api.create('writer');api.documents.get(api.active).name='Satın alma ve üretim planı — uzun başlık.docx';api.select(preview.id);api.render();
  for(const doc of api.documents.values()){
   const r=button(doc.id).getBoundingClientRect(),text=label(doc.id).getBoundingClientRect();assert(r.width>=27.5&&r.height>=27.5,'Close hit area smaller than 28px');assert(text.right<=r.left+1,'Title overlaps close button');
   assert(label(doc.id).getAttribute('aria-controls')===doc.panel.id&&doc.panel.getAttribute('role')==='tabpanel','Tab panel association missing');
  }
  button(preview.id).focus();await invoke('plugin:event|emit',{event:'native-snapshot',payload:null});await new Promise(r=>setTimeout(r,1100));
  await report('TABS GEOMETRY, FOCUS, CLOSE, CANCEL AND KEYBOARD PASS '+innerWidth);
  for(let i=0;i<14;i++)await api.create('text');
  const selected=api.active;const r=button(selected).getBoundingClientRect();
  assert(document.querySelector('#tabs').scrollWidth>document.querySelector('#tabs').clientWidth,'Overflow fixture did not overflow');
  assert(r.left>=0&&r.right<=innerWidth+1,'Active close button is offscreen after overflow');
  assert(document.querySelectorAll('#tabs [role="tab"][aria-selected="true"]').length===1,'Multiple active tabs');
  document.querySelector('#language').value='en';document.querySelector('#language').dispatchEvent(new Event('change'));
  assert(button(selected).ariaLabel.startsWith('Close tab:'),'Close label did not localize');
  for(const doc of api.documents.values())doc.dirty=false;
  for(const id of [...api.documents.keys()])await api.closeDocument(id);
  assert(document.querySelector('#tabs').children.length===0&&!document.querySelector('#welcome').hidden,'Final close left stale tabs or a hidden welcome');
  await report('TABS ALL PASS '+innerWidth);
 }catch(error){await report('TABS FAIL '+String(error));}
 finally{await invoke('quit_application');}
})();
