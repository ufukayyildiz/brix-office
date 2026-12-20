import {spawn} from 'node:child_process';import {mkdtemp,writeFile,readFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));const dir=await mkdtemp(join(tmpdir(),'office-tabs-'));
let info=await readFile(join(root,'src-tauri/Info.plist'),'utf8');for(const key of ['SUEnableAutomaticChecks','SUAutomaticallyUpdate'])info=info.replace(new RegExp(`(<key>${key}</key>\\s*)<true/>`),'$1<false/>');
await writeFile(join(dir,'Info.plist'),info);const config=join(dir,'config.json');await writeFile(config,JSON.stringify({productName:'Brix Office Tab Tests',identifier:'com.brix.office.tab-tests',bundle:{macOS:{infoPlist:join(dir,'Info.plist')}}}));
const run=async(cmd,args,options={})=>{const child=spawn(cmd,args,{cwd:root,stdio:'inherit',...options});const code=await new Promise(resolve=>child.on('exit',resolve));if(code!==0)throw Error(cmd+' failed: '+code);};
const env={...process.env,VITE_NATIVE_SMOKE:'1',CARGO_TARGET_DIR:join(root,'.build-target-tabs')};delete env.BRIX_NOTARY_PROFILE;
await run('npm',['run','app:build','--','--debug','--bundles','app','--config',config,'--','--locked'],{env});
const app=join(root,'.build-target-tabs/debug/bundle/macos/Brix Office Tab Tests.app');
console.log('Tab UI evidence: '+dir);
if(process.env.BRIX_OFFICE_PRINT_DIALOGS==='1'){
 await run('/usr/bin/open',['-n','-F','-a',app,'--stdout',join(dir,'dialogs.stdout'),'--stderr',join(dir,'dialogs.log'),'--env','BRIX_OFFICE_NATIVE_SMOKE=1','--env','BRIX_OFFICE_PRINT_DIALOGS=1','--args','-ApplePersistenceIgnoreState','YES','-NSQuitAlwaysKeepsWindows','NO']);
 console.log('Interactive PDF and print dialogs ready for verification: '+dir);
 process.exit(0);
}
const printing=process.env.BRIX_OFFICE_PRINT_BENCH==='1';
for(const width of printing?[1180]:[1180,720]){
 const log=join(dir,`tabs-${width}.log`),stdout=join(dir,`tabs-${width}.stdout`);await writeFile(log,'');
 await run('/usr/bin/open',['-n','-F','-W','-a',app,'--stdout',stdout,'--stderr',log,'--env','BRIX_OFFICE_NATIVE_SMOKE=1','--env','BRIX_OFFICE_TABS_SMOKE=1',...(printing?['--env','BRIX_OFFICE_PRINT_BENCH=1','--env','BRIX_OFFICE_PRINT_PROBE=1']:[]),'--env','BRIX_OFFICE_NATIVE_DISCARD=deny','--env',`BRIX_OFFICE_TAB_TEST_WIDTH=${width}`,'--args','-ApplePersistenceIgnoreState','YES','-NSQuitAlwaysKeepsWindows','NO']);
 const report=await readFile(log,'utf8');
 if(!report.includes(printing?'PRINT ALL PASS':'TABS ALL PASS'))throw Error(report);
 const match=(await readFile(stdout,'utf8')).match(/OFFICE_NATIVE_IMAGE ([A-Za-z0-9+/=]+)/);if(!match)throw Error('Native snapshot missing');await writeFile(join(dir,`tabs-${width}.png`),Buffer.from(match[1],'base64'));
 console.log(report.split('\n').filter(l=>l.includes('TABS ')||l.includes('PRINT ')).join('\n'));
}
console.log('Tab UI evidence: '+dir);
