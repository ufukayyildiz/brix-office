import {createElement,ChevronDown} from 'lucide';
let sequence=0;

// Keep the engine's original controls and event delegation. Only their layout changes.
export function adaptToolbar(toolbar,{t}){
 if(!toolbar)return;
 const row=document.createElement('div');row.className='office-tools-row';
 const more=document.createElement('button');more.type='button';more.className='office-tools-more';more.hidden=true;
 more.append(createElement(ChevronDown,{'aria-hidden':'true',width:18,height:18,'stroke-width':1.8}));
 const list=document.createElement('div');list.className='office-tools-list';list.hidden=true;list.id=`office-tools-${++sequence}`;
 more.setAttribute('aria-controls',list.id);more.setAttribute('aria-expanded','false');more.setAttribute('aria-haspopup','dialog');list.setAttribute('role','dialog');
 const entries=[...toolbar.children].filter(node=>node.matches('button,select,.bym-tb-sep')).map(control=>{
  let node=control,caption;
  if(control.matches('button,select')){
   caption=document.createElement('span');caption.className='office-tool-caption';
   if(control.matches('select')){node=document.createElement('label');node.className='office-tool-select';node.append(caption,control);}
   else control.append(caption);
  }
  row.append(node);return {node,control,caption};
 });
 toolbar.classList.add('office-toolbar');toolbar.append(row,more,list);
 let frame=0,destroyed=false;
 const controls=host=>[...host.querySelectorAll('button,select')].filter(node=>!node.disabled&&!node.hidden&&node.getClientRects().length);
 function sync(){
  if(destroyed)return;
  observer.disconnect();
  more.ariaLabel=more.title=t('moreTools');list.ariaLabel=t('moreTools');
  for(const {control,caption}of entries)if(caption){const text=control.getAttribute('aria-label')||control.title||'';if(caption.textContent!==text)caption.textContent=text;}
  if(!controls(row).some(node=>node.tabIndex===0)){const first=controls(row)[0];if(first)first.tabIndex=0;}
  observer.observe(toolbar,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-label','title','disabled','aria-pressed','tabindex','hidden']});
 }
 function close(focus=false){if(destroyed||list.hidden)return;list.hidden=true;more.setAttribute('aria-expanded','false');if(focus)more.focus({preventScroll:true});sync();}
 function open(keyboard=false){if(more.hidden)return;sync();list.hidden=false;more.setAttribute('aria-expanded','true');if(keyboard)controls(list)[0]?.focus({preventScroll:true});}
 function layout(){
  frame=0;if(destroyed||!toolbar.getBoundingClientRect().width)return;
  const wasOpen=!list.hidden,hadFocus=toolbar.contains(document.activeElement),focused=document.activeElement;
  close();
  for(const {node,control}of entries){if(control.matches('.bym-tb-sep'))node.style.display='';row.append(node);}
  more.hidden=true;
  const widths=entries.map(({node})=>{const style=getComputedStyle(node);return node.getBoundingClientRect().width+(parseFloat(style.marginLeft)||0)+(parseFloat(style.marginRight)||0);});
  if(widths.reduce((sum,value)=>sum+value,0)>row.clientWidth+.5){
   more.hidden=false;let used=0,cut=0;
   for(;cut<entries.length;cut++){if(used+widths[cut]>row.clientWidth)break;used+=widths[cut];}
   while(cut>0&&entries[cut-1].control.matches('.bym-tb-sep'))cut--;
   for(const entry of entries.slice(cut))list.append(entry.node);
   for(const host of [row,list]){const visible=[...host.children].filter(node=>node.getBoundingClientRect().width||host===list);for(const node of [visible[0],visible.at(-1)])if(node?.matches('.bym-tb-sep'))node.style.display='none';}
  }
  list.style.maxHeight=`${Math.max(48,Math.min(460,toolbar.closest('.document-panel').getBoundingClientRect().bottom-toolbar.getBoundingClientRect().bottom-12))}px`;
  toolbar.scrollLeft=0;sync();
  if(wasOpen&&!more.hidden){open();if(list.contains(focused))focused.focus({preventScroll:true});}
  if(hadFocus&&!list.contains(document.activeElement)){if(row.contains(focused))focused.focus({preventScroll:true});else if(!more.hidden)more.focus({preventScroll:true});else controls(row)[0]?.focus({preventScroll:true});}
 }
 function schedule(){if(!frame&&!destroyed)frame=requestAnimationFrame(layout);}
 const engineControls=new Set(entries.map(entry=>entry.control));
 // Opening our own list changes `hidden` too. Only engine control visibility
 // can invalidate the row; reacting to the list itself closes it next frame.
 const observer=new MutationObserver(records=>{sync();if(records.some(record=>record.attributeName==='hidden'&&engineControls.has(record.target)))schedule();});
 const resize=new ResizeObserver(schedule);resize.observe(toolbar);
 more.addEventListener('click',()=>list.hidden?open(true):close(true));
 const onKey=event=>{
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  const target=event.target,inList=list.contains(target);
  if(inList&&event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);return;}
  if(target===more&&['ArrowDown','Enter',' '].includes(event.key)){event.preventDefault();event.stopPropagation();open(true);return;}
  if(target.matches('select'))return;
  const items=inList?controls(list):[...controls(row),...(!more.hidden?[more]:[])];const at=items.indexOf(target);if(at<0)return;
  const next=event.key==='Home'?0:event.key==='End'?items.length-1:['ArrowDown','ArrowRight'].includes(event.key)?(at+1)%items.length:['ArrowUp','ArrowLeft'].includes(event.key)?(at-1+items.length)%items.length:null;
  if(next!==null){event.preventDefault();event.stopPropagation();items[next]?.focus({preventScroll:true});if(inList)items[next]?.scrollIntoView({block:'nearest',inline:'nearest'});}
 };
 const onClick=event=>{const control=event.target.closest('button');if(list.contains(control)&&!control.disabled&&!control.hasAttribute('aria-haspopup'))close();};
 const onChange=event=>{if(list.contains(event.target)&&event.target.matches('select'))close();};
 const onFocusOut=()=>queueMicrotask(()=>{if(!toolbar.contains(document.activeElement)&&!document.activeElement?.closest('.bym-popover'))close();});
 const onPress=event=>{if(!toolbar.contains(event.target)&&!event.target.closest('.bym-popover'))close();};
 toolbar.addEventListener('keydown',onKey,true);toolbar.addEventListener('click',onClick);toolbar.addEventListener('change',onChange);toolbar.addEventListener('focusout',onFocusOut);document.addEventListener('pointerdown',onPress,true);
 sync();schedule();
 return {close,refresh(){sync();schedule();},destroy(){destroyed=true;cancelAnimationFrame(frame);resize.disconnect();observer.disconnect();document.removeEventListener('pointerdown',onPress,true);toolbar.removeEventListener('keydown',onKey,true);toolbar.removeEventListener('click',onClick);toolbar.removeEventListener('change',onChange);toolbar.removeEventListener('focusout',onFocusOut);}};
}
