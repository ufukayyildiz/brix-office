(async()=>{
 const invoke=window.__TAURI_INTERNALS__.invoke;
 const report=payload=>invoke('plugin:event|emit',{event:'native-smoke',payload});
 const wait=async check=>{for(let i=0;i<1200;i++){if(await check())return;await new Promise(r=>setTimeout(r,100));}throw Error('Automatic update test timeout');};
 try{
  await wait(()=>globalThis.__BRIX_TEST__?.documents.size>0);
  const api=__BRIX_TEST__,doc=[...api.documents.values()][0];
  await wait(()=>doc.ready);doc.element.value='Unsaved automatic-update fixture';doc.element.dispatchEvent(new Event('input',{bubbles:true}));
  await wait(async()=>await invoke('update_status')==='autoStaged');
  await invoke('set_update_idle',{idle:true}); // Native document ownership must veto an unsafe idle claim.
  await new Promise(r=>setTimeout(r,1500));
  if(!api.documents.has(doc.id)||!doc.dirty||await invoke('update_status')!=='autoStaged')throw Error('Updater interrupted an unsaved document');
  await report('AUTOMATIC UPDATE DEFERRED WITH UNSAVED DOCUMENT PASS');
  doc.dirty=false;await api.closeDocument(doc.id);
  await report('AUTOMATIC UPDATE EMPTY WORKSPACE HANDOFF');
  // The production idle-install block must terminate the app; no manual check or quit call.
 }catch(error){await report('AUTOMATIC UPDATE FAIL '+String(error));await invoke('quit_application');}
})();
