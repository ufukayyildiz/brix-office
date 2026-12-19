(async()=>{
 const report=message=>window.__TAURI_INTERNALS__.invoke('plugin:event|emit',{event:'native-smoke',payload:message});
 const wait=async check=>{for(let i=0;i<450;i++){if(check())return;await new Promise(r=>setTimeout(r,100));}throw Error('Native smoke timeout: '+document.querySelector('#status')?.textContent);};
 try{
  await wait(()=>globalThis.__BRIX_TEST__&&[...__BRIX_TEST__.documents.values()].some(doc=>doc.ready));
  const api=__BRIX_TEST__,doc=api.documents.get(api.active);
  document.querySelector('#language').value='en';document.querySelector('#language').dispatchEvent(new Event('change'));
  if(document.documentElement.lang!=='en'||document.querySelector('#open').textContent.trim()!=='Open file⌘O')throw Error('English interface failed');
  if(doc.text){doc.element.value+='\nBrix native Türkçe edit ğüşİ';doc.element.dispatchEvent(new Event('input',{bubbles:true}));}
  else if(doc.office.kind==='document'){doc.office.view.selectAll();if(!doc.office.view.insertText('Brix Office modern Word Türkçe testi ğüşİ'))throw Error('Word edit refused');}
  else {doc.office.view.setCellInput(0,0,'21');doc.office.view.setCellInput(0,1,'=A1*2');}
  if(!doc.dirty)throw Error('Change tracking failed');
  await api.save(false,doc.id);
  if(doc.dirty||document.querySelector('#status').textContent!=='Saved.')throw Error('Save failed: '+document.querySelector('#status').textContent);
  await report('SAVE PASS '+doc.name);
  await window.__TAURI_INTERNALS__.invoke('plugin:event|emit',{event:'native-snapshot',payload:null});
  await new Promise(r=>setTimeout(r,1500));
  await api.closeDocument(doc.id);if(api.documents.size)throw Error('Close failed');
  for(const kind of ['writer','calc','text']){await api.create(kind);const created=api.documents.get(api.active);if(!created?.ready)throw Error('New '+kind+' failed');await api.closeDocument(created.id);}
  await report('ALL PASS');
 }catch(error){await report('FAIL '+String(error));}
 finally{await window.__TAURI_INTERNALS__.invoke('quit_application');}
})();
