import {createElement,FileText,FileSpreadsheet,X} from 'lucide';

export function createDocumentTabs(host,{onSelect,onClose}){
 const records=new Map();
 let order=[];
 function render(documents,active,{saving,closing,t}){
  order=[...documents.keys()];
  for(const [id,record]of records)if(!documents.has(id)){record.root.remove();records.delete(id);}
  let index=0;
  for(const doc of documents.values()){
   let record=records.get(doc.id);
   if(!record){
    const root=document.createElement('div');root.className='tab';root.setAttribute('role','presentation');root.dataset.documentId=doc.id;
    const label=document.createElement('button');label.type='button';label.className='tab-label';label.id=`tab-${doc.id}`;label.setAttribute('role','tab');label.setAttribute('aria-controls',`document-${doc.id}`);
    const symbol=document.createElement('span');symbol.className='tab-symbol';symbol.ariaHidden='true';
    const name=document.createElement('span');name.className='tab-name';
    const dirty=document.createElement('span');dirty.className='tab-dirty';dirty.ariaHidden='true';
    label.append(symbol,name,dirty);label.onclick=()=>onSelect(doc.id);
    label.onkeydown=event=>{
     const position=order.indexOf(doc.id);
     const next=event.key==='ArrowRight'?order[(position+1)%order.length]:event.key==='ArrowLeft'?order[(position-1+order.length)%order.length]:event.key==='Home'?order[0]:event.key==='End'?order.at(-1):null;
     if(!next)return;event.preventDefault();onSelect(next);records.get(next)?.label.focus({preventScroll:true});
    };
    const close=document.createElement('button');close.type='button';close.className='tab-close';
    close.append(createElement(X,{'aria-hidden':'true',focusable:'false','stroke-width':1.8,width:14,height:14}));
    // Keep the editor's caret when the pointer closes a background tab.
    close.onpointerdown=event=>event.preventDefault();close.onclick=()=>onClose(doc.id);
    root.append(label,close);record={root,label,symbol,name,dirty,close};records.set(doc.id,record);
   }
   const kind=doc.text?'text':doc.office?.kind==='spreadsheet'||/\.(xls[xmb]?|xlt[xm]?)$/i.test(doc.name)?'sheet':'word';
   if(record.kind!==kind){record.symbol.replaceChildren(createElement(kind==='sheet'?FileSpreadsheet:FileText,{'aria-hidden':'true',focusable:'false','stroke-width':1.6,width:16,height:16}));record.kind=kind;}
   const selected=doc.id===active;
   record.root.dataset.active=String(selected);record.root.dataset.dirty=String(doc.dirty);record.root.dataset.kind=kind;
   record.label.tabIndex=selected?0:-1;record.label.setAttribute('aria-selected',String(selected));
   record.label.ariaLabel=doc.name+(doc.dirty?`, ${t('unsaved')}`:'');record.label.title=record.label.ariaLabel;
   if(record.name.textContent!==doc.name)record.name.textContent=doc.name;
   record.close.ariaLabel=`${t('closeTab')}: ${doc.name}`;record.close.title=record.close.ariaLabel;
   record.close.tabIndex=selected?0:-1;record.close.disabled=saving||!doc.ready||closing.has(doc.id);
   // Moving an existing focused node also loses focus in WebKit. Insert only
   // when the document order really changed, never on a keystroke or selection.
   if(host.children[index]!==record.root)host.insertBefore(record.root,host.children[index]||null);
   index++;
  }
 }
 return {render,reveal(id){records.get(id)?.root.scrollIntoView({block:'nearest',inline:'nearest'});},focus(id){records.get(id)?.label.focus({preventScroll:true});},focusedWithin(id){return records.get(id)?.root.contains(document.activeElement)||false;},focusClose(id){records.get(id)?.close.focus({preventScroll:true});}};
}
