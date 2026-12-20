export function adaptPrinting(doc,{invoke,t,status,onError=()=>{},onBusy=()=>{}}){
 const view=doc.office.view,originalPrint=view.print.bind(view),originalStart=view.startPrint;
 if(!/Mac/.test(navigator.platform))return {originalPrint,print:originalPrint,destroy(){}};
 let pending;
 const print=options=>{
  if(pending)return pending;
  doc.printing=true;onBusy();status(t('printPreparing'));
  pending=(async()=>{
   const started=performance.now();
   await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
   let bytes;
   try{
    bytes=await view.exportPdf({...options,dpi:200,image:'lossless',onProgress:(done,total)=>status(t('printPages').replace('{done}',done).replace('{total}',total))});
   }catch(error){
    // Some legacy features cannot be exported as PDF. Preserve the original
    // engine's printing path instead of silently losing those features.
    onError('print_fallback');return originalPrint(options);
   }
   if(bytes.byteLength>64*1024*1024){onError('print_fallback');return originalPrint(options);}
   if(performance.now()-started>5000)onError('print_slow');
   status(t('printDialog'));
   const pages=await invoke('print_document',{data:Array.from(bytes)});
   status(t('printClosed'));
   return {pages,dpi:200};
  })().catch(error=>{onError('print_failed');status(String(error));throw error;}).finally(()=>{pending=undefined;doc.printing=false;onBusy();});
  return pending;
 };
 view.print=print;
 // The pinned engine's spreadsheet preview calls this entry point directly.
 if(typeof originalStart==='function')view.startPrint=print;
 return {originalPrint,print,destroy(){view.print=originalPrint;if(originalStart)view.startPrint=originalStart;}};
}
