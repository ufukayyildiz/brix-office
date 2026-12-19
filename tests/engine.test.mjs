import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as Office from 'bymoffice';
import {Document,Packer,Paragraph} from 'docx';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
const text='Brix Office Türkçe düzenleme ğüşİ';
for(const legacy of [false,true])test(legacy?'DOC to edited DOCX preserves Turkish text':'DOCX edit exports readable Word content',async()=>{
 const bytes=legacy?await readFile(new URL('fixtures/word97.doc',import.meta.url)):await Packer.toBuffer(new Document({sections:[{children:[new Paragraph('Başlangıç')]}]}));
 const original=await Office.open(bytes);const file=legacy?await Office.open(await original.saveAsDocx()):original;
 const model=await file.document();Office.docOps.applyDocOps(model,Office.docOps.insertText(model,{story:'body',path:[0],offset:0},text).ops);
 const result=await file.save();assert.ok((await mammoth.extractRawText({buffer:Buffer.from(result)})).value.includes(text));file.close();if(file!==original)original.close();
});
for(const format of ['xlsx','xls'])test(`${format.toUpperCase()} editing and formula calculation export to valid XLSX`,async()=>{
 const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([[7,14]]),'Veri');
 const original=await Office.open(XLSX.write(book,{type:'array',bookType:format}));const file=format==='xls'?await Office.open(await original.saveAsXlsx()):original;
 const model=await file.workbook();for(const [column,value]of [[0,'21'],[1,'=A1*2']])for(const op of Office.setCellInput(model,0,0,column,value))Office.applyOp(model,op);new Office.CalcEngine(model).recalculate();
 const result=XLSX.read(await file.save(),{type:'array'});const sheet=result.Sheets[result.SheetNames[0]];assert.equal(sheet.A1.v,21);assert.equal(sheet.B1.v,42);assert.equal(sheet.B1.f,'A1*2');file.close();if(file!==original)original.close();
});
test('Unedited OOXML is preserved byte for byte',async()=>{const input=await Office.createBlank('docx',{locale:'tr'});const file=await Office.open(input);assert.deepEqual(await file.save(),input);file.close();});
test('A damaged input is refused',async()=>{await assert.rejects(()=>Office.open(new Uint8Array([80,75,0,0,0,0])));});
