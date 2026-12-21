(async()=>{
 const invoke=window.__TAURI_INTERNALS__.invoke,report=payload=>invoke('plugin:event|emit',{event:'native-smoke',payload});
 const wait=async check=>{for(let i=0;i<600;i++){if(check())return;await new Promise(r=>setTimeout(r,50));}throw Error('Printing test timeout');};
 try{
  await wait(()=>globalThis.__BRIX_TEST__);const api=__BRIX_TEST__,measurements=[];
  await api.create('calc');
  const wide=api.documents.get(api.active),view=wide.office.view;
  view.setCellInput(0,0,'LEFT EDGE');view.setCellInput(0,23,'RIGHT EDGE');
  view.setCellInput(199,0,'BOTTOM LEFT');view.setCellInput(199,23,'BOTTOM RIGHT');
  view.setPageSetup({scale:100});
  view.printPreview();
  await wait(()=>view.getPrintPreviewState()?.state==='ready');
  const normal=view.getPrintPreviewState().pages;
  const scale=wide.element.querySelector('.office-print-scale');
  if(!scale||normal<=1)throw Error('Wide fixture or preview scaling control missing');
  async function choose(mode){
   scale.value=mode;scale.dispatchEvent(new Event('change',{bubbles:true}));
   await wait(()=>view.getPrintPreviewState()?.state==='ready');
   return view.getPrintPreviewState().pages;
  }
  const width=await choose('width');
  const engine=await api.officeEngine();
  const plan=engine.planSheetPages(view.workbook,[view.activeSheet]);
  if(width<=1||width>=normal||plan.pages.some(entry=>entry.page.cols.first!==0||entry.page.cols.last!==23))throw Error('Fit width split columns or removed vertical pagination');
  if(await choose('page')!==1)throw Error('Fit sheet did not produce one preview page');
  const pdf=await view.exportPdf({sheets:'active'});
  if(await invoke('print_document',pdf)!==1)throw Error('Fit sheet did not produce one PDF page');
  const printed=await wide.printer.print();
  if(printed.pages!==1)throw Error('Native print did not retain single-page setup');
  view.closePrintPreview();view.printPreview();
  await wait(()=>view.getPrintPreviewState()?.state==='ready');
  if(wide.element.querySelector('.office-print-scale')?.value!=='page')throw Error('Scaling selection lost on reopen');
  const saved=await wide.office.save();const reopened=await engine.open(saved);
  const persisted=engine.pageSetupState(await reopened.workbook(),0);reopened.close();
  if(!persisted.fitToPage||persisted.fitToWidth!==1||persisted.fitToHeight!==1)throw Error('Page setup not persisted in XLSX');
  view.closePrintPreview();
  await report('PRINT FIT PASS '+JSON.stringify({normal,width,page:1,pdf:1,print:printed.pages}));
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
