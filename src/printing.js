import {adaptSheetPrintScale} from './sheet-print-scale.js';

export function adaptPrinting(doc,{invoke,t,status,onError=()=>{},onBusy=()=>{}}){
 const view=doc.office.view,originalPrint=view.print,originalStart=view.startPrint,originalPdf=view.downloadPdf;
 const scale=adaptSheetPrintScale(doc,{t});
 let pending;
 const run=(options,pdf)=>{
  if(pending)return pending;
  doc.printing=true;onBusy();status(t(pdf?'pdfPreparing':'printPreparing'));
  pending=(async()=>{
   const started=performance.now();
   await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
   const bytes=await view.exportPdf({...options,dpi:200,image:'lossless',onProgress:(done,total)=>status(t(pdf?'pdfPages':'printPages').replace('{done}',done).replace('{total}',total))});
   if(bytes.byteLength>64*1024*1024)throw Error(t('pdfTooLarge'));
   if(pdf){
    status(t('pdfSaveDialog'));
    const result=await invoke('save_pdf',bytes,{headers:{'x-document-id':doc.id,'x-language':document.documentElement.lang}});
    status(result?t('pdfSaved').replace('{path}',result.path):t('cancel'));
    return result?{fileName:result.file_name,size:result.size}:{cancelled:true};
   }
   if(performance.now()-started>5000)onError('print_slow');
   status(t('printDialog'));
   const pages=await invoke('print_document',bytes);
   status(t('printClosed'));
   return {pages,dpi:200};
  })().catch(error=>{onError(pdf?'document_save_failed':'print_failed');status(String(error));throw error;}).finally(()=>{pending=undefined;doc.printing=false;onBusy();});
  return pending;
 };
 const print=/Mac/.test(navigator.platform)?options=>run(options,false):options=>originalPrint.call(view,options);
 view.downloadPdf=options=>run(options,true);
 view.print=print;
 // The pinned engine's spreadsheet preview calls this entry point directly.
 if(/Mac/.test(navigator.platform)&&typeof originalStart==='function')view.startPrint=print;
 return {originalPrint:originalPrint.bind(view),print,refresh:scale.refresh,destroy(){scale.destroy();view.print=originalPrint;view.downloadPdf=originalPdf;if(originalStart)view.startPrint=originalStart;}};
}
