(async()=>{
 const invoke=window.__TAURI_INTERNALS__.invoke;
 const report=message=>invoke('plugin:event|emit',{event:'native-smoke',payload:message});
 const wait=async (check,step='')=>{for(let i=0;i<300;i++){if(check())return;await new Promise(r=>setTimeout(r,50));}throw Error('Tab test timeout '+step+': '+document.querySelector('#status')?.textContent);};
 const assert=(value,message)=>{if(!value)throw Error(message);};
 const button=id=>document.querySelector(`[data-document-id="${id}"] .tab-close`);
 const label=id=>document.getElementById(`tab-${id}`);
 try{
  await wait(()=>globalThis.__BRIX_TEST__);
  const api=__BRIX_TEST__;
  await invoke('configure_telemetry',{usage:false,errors:false});
  document.querySelector('#settings-button').click();
  await wait(()=>!document.querySelector('#usage-consent').disabled&&!document.querySelector('#error-consent').disabled,'telemetry settings');
  assert(!document.querySelector('#usage-consent').checked&&!document.querySelector('#error-consent').checked,'Telemetry is not off initially');
  for(const id of ['usage-consent','error-consent']){document.getElementById(id).click();await wait(()=>!document.getElementById(id).disabled,'telemetry opt in');}
  const consent=await invoke('telemetry_settings');assert(consent.usage&&consent.errors,'Separate telemetry switches did not persist');
  await invoke('report_error_code',{code:'print_failed'});
  await invoke('configure_telemetry',{usage:false,errors:false});
  const disabled=await invoke('telemetry_settings');assert(!disabled.usage&&!disabled.errors,'Telemetry opt out did not persist');
  document.querySelector('#settings-close').click();await report('TABS TELEMETRY CONSENT AND IPC PASS');
  document.querySelector('#language').value='tr';document.querySelector('#language').dispatchEvent(new Event('change'));
  for(const kind of ['calc','writer','text','text'])await api.create(kind);
  assert(api.documents.size===4,'Could not create four tabs');
  const [sheet,word,note,last]=[...api.documents.values()];
  const testToolbar=async doc=>{
   api.select(doc.id);if(doc.office.kind==='document'){doc.office.view.selectAll();assert(doc.office.view.insertText('Araç çubuğu testi'),'Word fixture refused text');doc.office.view.selectAll();}
   const bar=doc.element.querySelector('.office-toolbar');
   const row=bar.querySelector('.office-tools-row'),list=bar.querySelector('.office-tools-list'),more=bar.querySelector('.office-tools-more');
   await wait(()=>!more.hidden&&row.children.length>0,'toolbar ready '+doc.office.kind);
   assert(bar.scrollWidth<=bar.clientWidth+1,'Toolbar overflows without a visible arrow');
   const b=more.getBoundingClientRect();assert(b.right<=innerWidth&&b.left>=0,'Overflow arrow is offscreen');
   for(const node of row.querySelectorAll('button,select'))if(!node.hidden){const r=node.getBoundingClientRect();assert(r.right<=row.getBoundingClientRect().right+1,'A visible tool is clipped');}
   more.focus();more.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
   await new Promise(r=>setTimeout(r,350));
   assert(!list.hidden&&list.contains(document.activeElement),'Keyboard did not open/focus tool list');
   for(const node of list.querySelectorAll('button,select'))assert(node.getAttribute('aria-label')||node.title,'Overflow tool has no accessible label');
   const enabled=[...list.querySelectorAll('button,select')].filter(node=>!node.disabled);enabled[0].dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));assert(document.activeElement===enabled.at(-1),'End did not reach the last tool');assert(enabled.at(-1).getBoundingClientRect().bottom<=list.getBoundingClientRect().bottom+1,'Last tool is clipped instead of scrolling into view: '+enabled.at(-1).getBoundingClientRect().bottom+' / '+list.getBoundingClientRect().bottom);
   list.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert(list.hidden&&document.activeElement===more,'Escape did not close/focus the arrow');
   doc.office.view.focus();more.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));more.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}));more.click();
   await new Promise(r=>setTimeout(r,350));assert(!list.hidden,'Pointer-opened tool list closed on the next frame');
   list.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
   const initialCount=bar.querySelectorAll('[data-command]').length;
   // Simulate both layout extremes in the native WebView, then restore actual window width.
   const editor=bar.parentElement,originalWidth=editor.style.width;editor.style.width='520px';await wait(()=>Math.round(bar.getBoundingClientRect().width)===520&&list.querySelector('[data-command="alignRight"]'),'narrow toolbar');
   more.click();const align=list.querySelector('[data-command="alignRight"]');assert(align&&!align.disabled,'Expected alignment tool in overflow');
   align.click();await wait(()=>align.getAttribute('aria-pressed')==='true','alignment '+doc.office.kind);assert(list.hidden,'Tool command did not close list');assert(doc.dirty,'Overflow command did not reach the real document');
   more.click();const popup=list.querySelector('[data-command="textColor"]');
   assert(popup,'Color tool missing from overflow');popup.click();await wait(()=>doc.element.querySelector('.bym-popover'),'color menu '+doc.office.kind);
   const palette=doc.element.querySelector('.bym-popover');assert(palette.getBoundingClientRect().right<=innerWidth+1,'Color submenu is offscreen');
   palette.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
   list.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
   editor.style.width='280px';await wait(()=>Math.round(bar.getBoundingClientRect().width)===280&&list.querySelector('.bym-tb-size'),'small toolbar');more.click();
   const size=list.querySelector('.bym-tb-size');assert(size,'Font size list is not accessible in overflow');const revision=doc.revision;size.value='18';size.dispatchEvent(new Event('change',{bubbles:true}));await wait(()=>doc.revision>revision,'size change '+doc.office.kind);assert(list.hidden,'Changing a select did not close the list');
   editor.style.width='2500px';await wait(()=>more.hidden&&list.children.length===0,'wide toolbar');assert(more.hidden&&list.children.length===0,'Tools did not return to the row after widening');
   editor.style.width=originalWidth;await wait(()=>!more.hidden,'restored toolbar');assert(!more.hidden,'Arrow did not return after narrowing');
   assert(bar.querySelectorAll('[data-command]').length===initialCount,'Resize duplicated or lost engine controls');
   more.click();document.querySelector('#status').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));assert(list.hidden,'Outside click did not close tools');
   await report('TOOLBAR OVERFLOW, COMMAND, SUBMENU, RESIZE AND KEYBOARD PASS '+doc.office.kind+' '+innerWidth);
  };
  await testToolbar(sheet);await testToolbar(word);
  sheet.dirty=false;word.dirty=false;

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
  preview.element.querySelector('.office-tools-more').click();await new Promise(r=>setTimeout(r,350));assert(!preview.element.querySelector('.office-tools-list').hidden,'Snapshot menu closed before the user could act');await invoke('plugin:event|emit',{event:'native-snapshot',payload:null});await new Promise(r=>setTimeout(r,1100));
  await report('TABS GEOMETRY, FOCUS, CLOSE, CANCEL AND KEYBOARD PASS '+innerWidth);
  for(let i=0;i<14;i++)await api.create('text');
  const selected=api.active;const r=button(selected).getBoundingClientRect();
  assert(document.querySelector('#tabs').scrollWidth>document.querySelector('#tabs').clientWidth,'Overflow fixture did not overflow');
  assert(r.left>=0&&r.right<=innerWidth+1,'Active close button is offscreen after overflow');
  assert(document.querySelectorAll('#tabs [role="tab"][aria-selected="true"]').length===1,'Multiple active tabs');
  document.querySelector('#language').value='en';document.querySelector('#language').dispatchEvent(new Event('change'));
  assert(button(selected).ariaLabel.startsWith('Close tab:'),'Close label did not localize');assert(preview.element.querySelector('.office-tools-more').ariaLabel==='More tools','Tool menu did not localize');
  for(const doc of api.documents.values())doc.dirty=false;
  for(const id of [...api.documents.keys()])await api.closeDocument(id);
  assert(document.querySelector('#tabs').children.length===0&&!document.querySelector('#welcome').hidden,'Final close left stale tabs or a hidden welcome');
  await report('TABS ALL PASS '+innerWidth);
 }catch(error){await report('TABS FAIL '+String(error));}
 finally{await invoke('quit_application');}
})();
