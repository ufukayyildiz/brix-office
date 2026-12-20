(async()=>{
 const invoke=window.__TAURI_INTERNALS__.invoke,report=payload=>invoke('plugin:event|emit',{event:'native-smoke',payload});
 const wait=async check=>{for(let i=0;i<600;i++){if(check())return;await new Promise(r=>setTimeout(r,50));}throw Error('Printing test timeout');};
 try{
  await wait(()=>globalThis.__BRIX_TEST__);const api=__BRIX_TEST__,measurements=[];
  window.print=()=>setTimeout(()=>window.dispatchEvent(new Event('afterprint')),0);
  for(const kind of ['calc','writer']){
   const docs=[];
   for(let copy=0;copy<2;copy++){
    await api.create(kind);const doc=api.documents.get(api.active);docs.push(doc);
    if(kind==='calc')for(let row=0;row<90;row++)for(let col=0;col<6;col++)doc.office.view.setCellInput(row,col,col===0?'Item '+row:String((row+1)*(col+1)));
    else{doc.office.view.selectAll();doc.office.view.insertText(Array.from({length:80},(_,i)=>'Printing sample paragraph '+i+' — local Word document.').join('\n'));}
   }
   for(const [index,mode]of [[0,'legacy'],[1,'native']]){
    const doc=docs[index];api.select(doc.id);const started=performance.now();
    const result=await (mode==='legacy'?doc.printer.originalPrint():doc.printer.print());
    measurements.push({kind,mode,ms:Math.round(performance.now()-started),pages:result.pages});
   }
   const own=measurements.filter(x=>x.kind===kind);if(own[0].pages!==own[1].pages)throw Error('Native print changed page count: '+JSON.stringify(own));
  }
  await report('PRINT TIMING '+JSON.stringify(measurements));
  let refused=false;try{await invoke('print_document',new Uint8Array([110,111,116,112,100,102]));}catch{refused=true;}if(!refused)throw Error('Invalid print document accepted');
  await invoke('plugin:event|emit',{event:'native-snapshot',payload:null});await new Promise(r=>setTimeout(r,1000));
  await report('PRINT ALL PASS');
 }catch(error){await report('PRINT FAIL '+String(error));}
 finally{for(const doc of __BRIX_TEST__.documents.values())doc.dirty=false;await invoke('quit_application');}
})();
