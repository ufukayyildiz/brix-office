import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adaptPrinting} from '../src/printing.js';
import {messages} from '../src/i18n.js';

test('PDF saving awaits native confirmation, retains sheet selection, and preserves its source',async context=>{
 const globals=new Map(['navigator','document','requestAnimationFrame'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 context.after(()=>{for(const [key,descriptor]of globals)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];});
 for(const [key,value]of Object.entries({navigator:{platform:'MacIntel'},document:{documentElement:{lang:'en'}},requestAnimationFrame:callback=>queueMicrotask(callback)}))Object.defineProperty(globalThis,key,{configurable:true,value});
 const bytes=new TextEncoder().encode('%PDF-1.7 sample'),statuses=[],errors=[],calls=[];
 let confirm,exportOptions;
 const originalPrint=()=>{},originalPdf=()=>{},originalStart=()=>{};
 const view={print:originalPrint,startPrint:originalStart,downloadPdf:originalPdf,exportPdf:async options=>{exportOptions=options;return bytes;}};
 const doc={id:'native-id',name:'Budget.xlsx',dirty:true,office:{view}};
 const adapter=adaptPrinting(doc,{invoke:(...args)=>{calls.push(args);return new Promise(resolve=>confirm=resolve);},t:key=>messages.en[key],status:value=>statuses.push(value),onError:code=>errors.push(code)});
 const first=view.downloadPdf({sheets:[1]});
 assert.equal(view.downloadPdf({sheets:[2]}),first,'A repeated click must not open another save panel');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(doc.printing,true);assert.deepEqual(exportOptions.sheets,[1]);
 assert.deepEqual(calls,[['save_pdf',bytes,{headers:{'x-document-id':'native-id','x-language':'en'}}]]);
 assert.equal(statuses.at(-1),messages.en.pdfSaveDialog);
 confirm({file_name:'Chosen.pdf',path:'/chosen/Chosen.pdf',size:bytes.length});
 assert.deepEqual(await first,{fileName:'Chosen.pdf',size:bytes.length});
 assert.equal(statuses.at(-1),'PDF saved: /chosen/Chosen.pdf');
 assert.equal(doc.name,'Budget.xlsx');assert.equal(doc.dirty,true);assert.equal(doc.printing,false);
 const cancelled=view.downloadPdf();await new Promise(resolve=>setImmediate(resolve));confirm(null);
 assert.deepEqual(await cancelled,{cancelled:true});assert.equal(statuses.at(-1),messages.en.cancel);assert.deepEqual(errors,[]);
 adapter.destroy();assert.equal(view.print,originalPrint);assert.equal(view.downloadPdf,originalPdf);assert.equal(view.startPrint,originalStart);
});

test('A failed native PDF save never reports success and releases the busy guard',async context=>{
 const globals=new Map(['navigator','document','requestAnimationFrame'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 context.after(()=>{for(const [key,descriptor]of globals)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];});
 for(const [key,value]of Object.entries({navigator:{platform:'MacIntel'},document:{documentElement:{lang:'tr'}},requestAnimationFrame:callback=>queueMicrotask(callback)}))Object.defineProperty(globalThis,key,{configurable:true,value});
 const statuses=[],errors=[],doc={id:'test',office:{view:{print(){},downloadPdf(){},exportPdf:async()=>new Uint8Array([37,80,68,70,45])}}};
 adaptPrinting(doc,{invoke:async()=>{throw Error('Selected destination unavailable');},t:key=>messages.tr[key],status:value=>statuses.push(value),onError:code=>errors.push(code)});
 await assert.rejects(doc.office.view.downloadPdf(),/Selected destination unavailable/);
 assert.equal(doc.printing,false);assert.deepEqual(errors,['document_save_failed']);
 assert.ok(!statuses.some(value=>value.startsWith('PDF kaydedildi')));
});
