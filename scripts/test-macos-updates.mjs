import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,writeFile,readFile,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url)),dir=await mkdtemp(join(tmpdir(),'office-auto-update-'));
const run=async(cmd,args,options={})=>{const child=spawn(cmd,args,{cwd:root,stdio:'inherit',...options});const code=await new Promise(resolve=>child.on('exit',resolve));if(code!==0)throw Error(cmd+' failed: '+code);};
const config=join(dir,'config.json');await writeFile(config,JSON.stringify({productName:'Brix Office',identifier:'com.brix.office'}));
const env={...process.env,VITE_NATIVE_SMOKE:'1',CARGO_TARGET_DIR:join(root,'.build-target-tabs')};delete env.BRIX_NOTARY_PROFILE;
await run('npm',['run','app:build','--','--debug','--bundles','app','--config',config,'--','--locked'],{env});
const app=join(dir,'Brix Office.app');await run('ditto',[join(root,'.build-target-tabs/debug/bundle/macos/Brix Office.app'),app]);
for(const key of ['CFBundleVersion','CFBundleShortVersionString'])await run('/usr/libexec/PlistBuddy',['-c',`Set ${key} 0.0.0`,join(app,'Contents/Info.plist')]);
await run('sh',['scripts/finalize-macos-app.sh',app]);
const metadata=await fetch('https://brix-office-updates.devfox.workers.dev/v1/releases/latest?platform=macos&arch=aarch64').then(r=>r.json());
const fixture=join(dir,'update-fixture.txt');await writeFile(fixture,'Disposable update fixture');
const log=join(dir,'update.log');await writeFile(log,'');
console.log('Automatic update test evidence: '+dir);
await run('/usr/bin/open',['-n','-F','-W','-a',app,'--stdout',log+'.stdout','--stderr',log,'--env','BRIX_OFFICE_NATIVE_SMOKE=1','--env','BRIX_OFFICE_UPDATE_PROBE=1',fixture,'--args','-ApplePersistenceIgnoreState','YES','-NSQuitAlwaysKeepsWindows','NO']);
const text=await readFile(log,'utf8');
for(const expected of ['OFFICE_UPDATE_AUTOMATIC checks=1 downloads=1 interval=43200','OFFICE_UPDATE_FOUND '+metadata.version,'OFFICE_UPDATE_DOWNLOADED '+metadata.version,'OFFICE_UPDATE_VERIFIED_AND_STAGED '+metadata.version+' idle=0','AUTOMATIC UPDATE DEFERRED WITH UNSAVED DOCUMENT PASS','OFFICE_UPDATE_AUTOMATIC_INSTALL'])assert(text.includes(expected),expected+' missing: '+text);
let installed;for(let i=0;i<300;i++){try{installed=execFileSync('/usr/libexec/PlistBuddy',['-c','Print CFBundleShortVersionString',join(app,'Contents/Info.plist')],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{}if(installed===metadata.version)break;await new Promise(r=>setTimeout(r,200));}assert.equal(installed,metadata.version);
execFileSync('codesign',['--verify','--deep','--strict',app]);
execFileSync('codesign',['--display','--verbose=4',app],{encoding:'utf8',stdio:['ignore','pipe','pipe']});
// The newly installed app can relaunch. Stop only a process whose exact executable belongs to this disposable test copy.
await new Promise(r=>setTimeout(r,1500));
const processList=execFileSync('/bin/ps',['-axo','pid=,comm='],{encoding:'utf8'});
const executable=await realpath(join(app,'Contents/MacOS/brix-office'));
for(const line of processList.split('\n')){const match=line.trim().match(/^(\d+) (.*)$/);if(match&&match[2]===executable)process.kill(Number(match[1]),'SIGTERM');}
console.log('AUTOMATIC LAUNCH CHECK + DOWNLOAD + DEFER UNSAVED + SILENT INSTALL PASS: 0.0.0 -> '+installed);
console.log('Evidence: '+dir);
