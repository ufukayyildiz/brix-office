//! Optional fixed-schema metrics. This module has no document/file-content API.
use serde::{Deserialize,Serialize};
use std::{fs,io::Write,path::PathBuf,sync::{Mutex,atomic::{AtomicU64,Ordering}},time::{Duration,Instant,SystemTime,UNIX_EPOCH}};
use tauri::{AppHandle,Manager};
const ORIGIN:&str="https://brix-office-updates.devfox.workers.dev";
#[derive(Clone,Copy,PartialEq,Eq,Serialize,Deserialize)]
#[serde(rename_all="snake_case")]
pub enum Code{DocumentOpenFailed,DocumentSaveFailed,PrintFailed,PrintFallback,PrintSlow,UpdateFailed,StorageFailed,InterfaceFailed,Unexpected}
#[derive(Clone,Copy,PartialEq,Eq,Serialize,Deserialize)]
#[serde(rename_all="snake_case")]
pub enum Source{Native,Interface}
#[derive(Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct Event{event_id:String,code:Code,source:Source,version:String,count:u32,occurred_at:u64,#[serde(default)]sealed:bool}
#[derive(Clone,Default,Serialize,Deserialize)]
#[serde(rename_all="camelCase",default,deny_unknown_fields)]
struct Local{usage:bool,errors:bool,installation_id:Option<String>,last_day:Option<u64>,last_version:String,queue:Vec<Event>,#[serde(skip)]last_attempt:Option<Instant>}
#[derive(Serialize)]
pub struct Settings{usage:bool,errors:bool}
pub struct Telemetry{path:Option<PathBuf>,local:Mutex<Local>,transport:tokio::sync::Mutex<()>,cancel:tokio::sync::Notify,revision:AtomicU64}
#[derive(Serialize)]
#[serde(rename_all="camelCase")]
struct UsagePayload<'a>{installation_id:&'a str,version:&'a str,platform:&'static str,arch:&'static str,channel:&'static str}
#[derive(Serialize)]
#[serde(rename_all="camelCase")]
struct ErrorPayload<'a>{event_id:&'a str,code:Code,source:Source,version:&'a str,count:u32,occurred_at:u64,platform:&'static str,arch:&'static str,channel:&'static str}
fn channel()->&'static str{if cfg!(brix_app_store){"appstore"}else{"direct"}}
fn now()->u64{SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs()}
fn valid_id(value:&str)->bool{uuid::Uuid::parse_str(value).is_ok_and(|id|id.get_version_num()==4)}
fn valid_version(value:&str)->bool{value.split('.').count()==3&&value.split('.').all(|part|!part.is_empty()&&part.len()<=5&&part.bytes().all(|b|b.is_ascii_digit()))}
fn save(state:&Telemetry,local:&Local)->Result<(),String>{
 let path=state.path.as_ref().ok_or("Telemetry settings unavailable")?;let parent=path.parent().ok_or("Telemetry settings unavailable")?;
 fs::create_dir_all(parent).map_err(|_|"Telemetry settings could not be saved")?;
 let temporary=parent.join(format!(".telemetry-{}.tmp",uuid::Uuid::new_v4()));
 let result=(||{
  let mut options=fs::OpenOptions::new();options.write(true).create_new(true);
  #[cfg(unix)]{use std::os::unix::fs::OpenOptionsExt;options.mode(0o600);}
  let mut file=options.open(&temporary).map_err(|_|"Telemetry settings could not be saved")?;
  file.write_all(&serde_json::to_vec(local).map_err(|_|"Telemetry settings could not be saved")?).and_then(|_|file.sync_all()).map_err(|_|"Telemetry settings could not be saved")?;drop(file);
  #[cfg(target_os="windows")]if path.exists(){fs::remove_file(path).map_err(|_|"Telemetry settings could not be saved")?;}
  fs::rename(&temporary,path).map_err(|_|"Telemetry settings could not be saved")
 })();if result.is_err(){let _=fs::remove_file(temporary);}result.map_err(String::from)
}
impl Local{
 fn configure(&mut self,usage:bool,errors:bool){
  if self.usage!=usage{self.installation_id=usage.then(||uuid::Uuid::new_v4().to_string());self.last_day=None;self.last_version.clear();self.last_attempt=None;}
  self.usage=usage;self.errors=errors;if !errors{self.queue.clear();}
 }
 fn due(&self,day:u64,version:&str)->bool{self.usage&&self.installation_id.is_some()&&(self.last_day!=Some(day)||self.last_version!=version)&&self.last_attempt.is_none_or(|i|i.elapsed()>=Duration::from_secs(3600))}
 fn enqueue(&mut self,code:Code,source:Source,version:&str,time:u64){
  if !self.errors{return;}self.queue.retain(|event|time.saturating_sub(event.occurred_at)<7*86400);
  let minute=time/60*60;
  if let Some(event)=self.queue.iter_mut().find(|e|!e.sealed&&e.code==code&&e.source==source&&e.version==version&&e.occurred_at==minute){event.count=event.count.saturating_add(1).min(10000);return;}
  if self.queue.len()>=100{self.queue.remove(0);}self.queue.push(Event{event_id:uuid::Uuid::new_v4().to_string(),code,source,version:version.into(),count:1,occurred_at:minute,sealed:false});
 }
}
pub fn init(app:&AppHandle){
 let path=app.path().app_data_dir().ok().map(|root|root.join("telemetry.json"));
 let mut local=path.as_ref().and_then(|p|fs::read(p).ok()).and_then(|b|serde_json::from_slice::<Local>(&b).ok()).unwrap_or_default();
 if local.usage&&!local.installation_id.as_deref().is_some_and(valid_id){local.usage=false;local.installation_id=None;}
 if !local.usage{local.installation_id=None;}if !local.errors{local.queue.clear();}
 local.queue.retain(|e|valid_id(&e.event_id)&&valid_version(&e.version)&&e.count>0&&e.count<=10000&&e.occurred_at%60==0&&now().saturating_sub(e.occurred_at)<7*86400);local.queue.truncate(100);
 app.manage(Telemetry{path,local:Mutex::new(local),transport:tokio::sync::Mutex::new(()),cancel:tokio::sync::Notify::new(),revision:AtomicU64::new(0)});
}
pub fn capture(app:&AppHandle,code:Code,source:Source){
 let state=app.state::<Telemetry>();let Ok(mut local)=state.local.lock()else{return;};if !local.errors{return;}
 local.enqueue(code,source,&app.package_info().version.to_string(),now());if save(&state,&local).is_err(){eprintln!("Office diagnostic queue could not be saved");}
}
#[tauri::command]
pub fn telemetry_settings(app:AppHandle)->Result<Settings,String>{let state=app.state::<Telemetry>();let local=state.local.lock().map_err(|_|"Telemetry settings unavailable")?;Ok(Settings{usage:local.usage,errors:local.errors})}
#[tauri::command]
pub async fn configure_telemetry(app:AppHandle,usage:bool,errors:bool)->Result<Settings,String>{
 let state=app.state::<Telemetry>();state.revision.fetch_add(1,Ordering::AcqRel);state.cancel.notify_waiters();let _transport=state.transport.lock().await;
 let mut local=state.local.lock().map_err(|_|"Telemetry settings unavailable")?;let mut next=local.clone();next.configure(usage,errors);save(&state,&next)?;*local=next;Ok(Settings{usage,errors})
}
#[tauri::command]
pub fn report_error_code(app:AppHandle,code:Code){capture(&app,code,Source::Interface);}
async fn post<T:Serialize>(client:&reqwest::Client,path:&str,payload:&T,state:&Telemetry,revision:u64)->bool{
 let canceled=state.cancel.notified();tokio::pin!(canceled);canceled.as_mut().enable();
 if state.revision.load(Ordering::Acquire)!=revision{return false;}
 tokio::select!{_ = canceled=>false,result=client.post(format!("{ORIGIN}{path}")).json(payload).send()=>result.is_ok_and(|r|r.status()==reqwest::StatusCode::NO_CONTENT)}
}
pub fn start(app:AppHandle){
 if cfg!(debug_assertions){return;}
 tauri::async_runtime::spawn(async move{
  let Ok(client)=reqwest::Client::builder().https_only(true).redirect(reqwest::redirect::Policy::none()).timeout(Duration::from_secs(8)).user_agent("Brix-Office-Statistics/1").build()else{eprintln!("Office statistics client unavailable");return;};
  tokio::time::sleep(Duration::from_secs(30)).await;let mut update_failed=false;
  loop{
   #[cfg(target_os="macos")]{let failed=unsafe{crate::brix_updater_status()==5};if failed&&!update_failed{capture(&app,Code::UpdateFailed,Source::Native);}update_failed=failed;}
   #[cfg(not(target_os="macos"))]let _=&mut update_failed;
   let state=app.state::<Telemetry>();let _transport=state.transport.lock().await;let revision=state.revision.load(Ordering::Acquire);let day=now()/86400;let version=app.package_info().version.to_string();
   let focused=app.get_webview_window("main").is_some_and(|w|w.is_focused().unwrap_or(false));
   let snapshot={
    let Ok(mut local)=state.local.lock()else{break;};
    let identity=if focused&&local.due(day,&version){local.last_attempt=Some(Instant::now());local.installation_id.clone()}else{None};
    local.queue.retain(|e|now().saturating_sub(e.occurred_at)<7*86400);
    // Once a request can have reached D1, later errors get a new event ID.
    // Retrying an event can therefore never lose increments behind deduplication.
    let events=if local.errors{for e in local.queue.iter_mut().take(10){e.sealed=true;}local.queue.iter().take(10).cloned().collect::<Vec<_>>()}else{vec![]};
    if !events.is_empty()&&save(&state,&local).is_err(){None}else{Some((identity,events))}
   };
   let Some((identity,events))=snapshot else{drop(_transport);tokio::time::sleep(Duration::from_secs(60)).await;continue;};
   if let Some(id)=identity{
    let payload=UsagePayload{installation_id:&id,version:&version,platform:std::env::consts::OS,arch:std::env::consts::ARCH,channel:channel()};
    if post(&client,"/v1/usage",&payload,&state,revision).await{if let Ok(mut local)=state.local.lock(){local.last_day=Some(day);local.last_version=version.clone();let _=save(&state,&local);}}
   }
   for event in events{
    let payload=ErrorPayload{event_id:&event.event_id,code:event.code,source:event.source,version:&event.version,count:event.count,occurred_at:event.occurred_at,platform:std::env::consts::OS,arch:std::env::consts::ARCH,channel:channel()};
    if !post(&client,"/v1/errors",&payload,&state,revision).await{break;}
    if let Ok(mut local)=state.local.lock(){local.queue.retain(|e|e.event_id!=event.event_id);let _=save(&state,&local);}
   }
   drop(_transport);tokio::time::sleep(Duration::from_secs(60)).await;
  }
 });
}
#[cfg(test)]mod tests{
 use super::*;
 #[test]fn consent_off_and_identity_reset(){let mut p=Local::default();assert!(!p.due(10,"0.1.6"));p.configure(true,true);let id=p.installation_id.clone();assert!(p.due(10,"0.1.6"));p.last_day=Some(10);p.last_version="0.1.6".into();assert!(!p.due(10,"0.1.6"));p.enqueue(Code::PrintFailed,Source::Interface,"0.1.6",600);p.configure(false,false);assert!(p.installation_id.is_none()&&p.queue.is_empty());p.configure(true,false);assert_ne!(id,p.installation_id);}
 #[test]fn immutable_attempts_and_bounded_queue(){let mut p=Local::default();p.configure(false,true);p.enqueue(Code::PrintFailed,Source::Interface,"0.1.6",600);p.enqueue(Code::PrintFailed,Source::Interface,"0.1.6",601);assert_eq!(p.queue[0].count,2);p.queue[0].sealed=true;p.enqueue(Code::PrintFailed,Source::Interface,"0.1.6",602);assert_eq!(p.queue.len(),2);assert_ne!(p.queue[0].event_id,p.queue[1].event_id);for i in 0..200{p.enqueue(Code::Unexpected,Source::Native,"0.1.6",1000+i*60);}assert_eq!(p.queue.len(),100);p.enqueue(Code::Unexpected,Source::Native,"0.1.6",8*86400);assert_eq!(p.queue.len(),1);}
 #[test]fn network_schemas_have_no_document_or_message_fields(){let usage=serde_json::to_value(UsagePayload{installation_id:"id",version:"0.1.6",platform:"macos",arch:"aarch64",channel:"direct"}).unwrap();assert_eq!(usage.as_object().unwrap().keys().map(String::as_str).collect::<Vec<_>>(),["arch","channel","installationId","platform","version"]);let error=serde_json::to_value(ErrorPayload{event_id:"id",code:Code::PrintFailed,source:Source::Interface,version:"0.1.6",count:1,occurred_at:600,platform:"macos",arch:"aarch64",channel:"direct"}).unwrap();assert_eq!(error.as_object().unwrap().keys().map(String::as_str).collect::<Vec<_>>(),["arch","channel","code","count","eventId","occurredAt","platform","source","version"]);assert!(serde_json::from_str::<Code>("\"/Users/private/password\"").is_err());}
}
