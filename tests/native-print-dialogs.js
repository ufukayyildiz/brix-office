// Interactive native-dialog verification in an isolated, debug-only application.
// Use the real toolbar/preview buttons. Cancel printing to avoid creating a job.
(async()=>{
 const original=window.__TAURI_INTERNALS__.invoke;
 const report=payload=>original('plugin:event|emit',{event:'native-smoke',payload});
 const wait=async check=>{for(let i=0;i<600;i++){if(check())return;await new Promise(r=>setTimeout(r,50));}throw Error('Dialog fixture timeout');};
 try{
  await wait(()=>globalThis.__BRIX_TEST__);
  const api=__BRIX_TEST__;
  for(const kind of ['writer','calc']){
   await api.create(kind);const doc=api.documents.get(api.active);
   if(kind==='calc')for(let row=0;row<24;row++)for(let col=0;col<4;col++)doc.office.view.setCellInput(row,col,col===0?'PDF sample '+row:String((row+1)*(col+1)));
   else{doc.office.view.selectAll();doc.office.view.insertText('Brix Office PDF and native print verification\nTürkçe ğüşİ — English local document.');}
  }
  for(const doc of api.documents.values())for(const method of ['print','startPrint','downloadPdf']){
   const run=doc.office.view[method];if(typeof run!=='function')continue;
   doc.office.view[method]=async function(...args){
    const before={name:doc.name,dirty:doc.dirty};await report('DIALOG START '+method);
    try{
     const result=await run.apply(this,args);
     if(doc.name!==before.name||doc.dirty!==before.dirty)throw Error('Export changed source document');
     await report('DIALOG RESULT '+method+' '+JSON.stringify(result)+' STATUS '+document.getElementById('status').textContent);
     return result;
    }catch(error){await report('DIALOG FAIL '+method+' '+error);throw error;}
   };
  }
  // Malformed requests are rejected before any native panel or file write.
  for(const cmd of ['save_pdf','print_document']){
   let refused=false;try{await original(cmd,new Uint8Array([110,111,116]));}catch{refused=true;}
   if(!refused)throw Error('Invalid PDF accepted: '+cmd);
  }
  await report('DIALOG FIXTURES READY');
 }catch(error){await report('DIALOG FAIL '+error);}
})();
