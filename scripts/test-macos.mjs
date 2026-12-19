// End-to-end tests use disposable copies passed to macOS as user-selected files.
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile,readFile,copyFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';import {Document,Packer,Paragraph} from 'docx';import * as XLSX from 'xlsx';import mammoth from 'mammoth';
const root=fileURLToPath(new URL('../',import.meta.url));
const app=resolve(process.argv[2]||join(root,'.build-target/debug/bundle/macos/Brix Office.app'));
const dir=await mkdtemp(join(tmpdir(),'brix-office-native-'));
await writeFile(join(dir,'word.docx'),await Packer.toBuffer(new Document({sections:[{children:[new Paragraph('Başlangıç Word')]}]})));
await copyFile(join(root,'tests/fixtures/word97.doc'),join(dir,'word.doc'));
await writeFile(join(dir,'word.rtf'),String.raw`{\rtf1\ansi Test document}`);
for(const ext of ['xls','xlsx']){const b=XLSX.utils.book_new();XLSX.utils.book_append_sheet(b,XLSX.utils.aoa_to_sheet([[7,14]]),'Veri');await writeFile(join(dir,'sheet.'+ext),XLSX.write(b,{type:'buffer',bookType:ext}));}
await writeFile(join(dir,'note.txt'),'Başlangıç metin');await writeFile(join(dir,'utf16.txt'),Buffer.concat([Buffer.from([255,254]),Buffer.from('Türkçe UTF16','utf16le')]));
const cases=[['word.docx','word.docx','word'],['word.doc','legacy.docx','word'],['word.rtf','legacy-rtf.docx','word'],['sheet.xls','legacy.xlsx','sheet'],['sheet.xlsx','sheet.xlsx','sheet'],['note.txt','note.txt','text'],['utf16.txt','utf16.txt','utf16']];
for(const [source,target,kind]of cases){
 if(source!==target)await copyFile(join(dir,source),join(dir,target));
 const before=await readFile(join(dir,source)),log=join(dir,target+'.log');await writeFile(log,'');
 const cp=spawn('/usr/bin/open',['-n','-F','-W','-a',app,'--stdout',log+'.stdout','--stderr',log,'--env','BRIX_OFFICE_NATIVE_SMOKE=1','--env','BRIX_OFFICE_NATIVE_OUTPUT='+join(dir,target),join(dir,target),'--args','-ApplePersistenceIgnoreState','YES','-NSQuitAlwaysKeepsWindows','NO']);
 const code=await new Promise(resolve=>cp.on('exit',resolve));const report=await readFile(log,'utf8');
 if(code!==0||!report.includes('ALL PASS'))throw Error(target+' failed: '+report);
 const bytes=await readFile(join(dir,target));
 if(kind==='word')assert.ok((await mammoth.extractRawText({buffer:bytes})).value.includes('Brix Office modern Word Türkçe testi ğüşİ'));
 else if(kind==='sheet'){const b=XLSX.read(bytes,{type:'buffer'}),s=b.Sheets[b.SheetNames[0]];assert.equal(s.A1.v,21);assert.equal(s.B1.v,42);assert.equal(s.B1.f,'A1*2');}
 else if(kind==='utf16'){assert.equal(bytes.readUInt16LE(0),0xfeff);assert.ok(bytes.subarray(2).toString('utf16le').includes('ğüşİ'));}
 else assert.ok(bytes.toString().includes('ğüşİ'));
 if(source!==target)assert.deepEqual(await readFile(join(dir,source)),before);
 const match=(await readFile(log+'.stdout','utf8')).match(/OFFICE_NATIVE_IMAGE ([A-Za-z0-9+/=]+)/);if(match)await writeFile(join(dir,target+'.png'),Buffer.from(match[1],'base64'));
 console.log('NATIVE + INDEPENDENT REOPEN PASS: '+source+' -> '+target);
}
console.log('Evidence: '+dir);
