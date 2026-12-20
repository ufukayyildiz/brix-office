use serde::Serialize;
use std::{
    collections::HashMap,
    fs,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    time::SystemTime,
};
use tauri::{Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use uuid::Uuid;
mod telemetry;

#[cfg(target_os = "macos")]
unsafe extern "C" {
    #[cfg(debug_assertions)]
    fn brix_debug_snapshot(view:*mut std::ffi::c_void);
    fn brix_updater_start() -> i32;
    fn brix_updater_check() -> i32;
    fn brix_updater_set_idle(idle:i32);
    fn brix_updater_status() -> i32;
    fn brix_print_document(bytes:*const u8,length:usize)->i32;
    fn brix_write_document(
        path: *const std::ffi::c_char,
        data: *const u8,
        length: usize,
        message: *mut std::ffi::c_char,
        capacity: usize,
    ) -> i32;
}

#[derive(Clone)]
struct FileStamp {
    length: u64,
    modified: SystemTime,
}
impl FileStamp {
    fn read(path: &PathBuf) -> Result<Self, String> {
        let m = fs::metadata(path).map_err(|e| e.to_string())?;
        Ok(Self {
            length: m.len(),
            modified: m.modified().map_err(|e| e.to_string())?,
        })
    }
    fn matches(&self, other: &Self) -> bool {
        self.length == other.length && self.modified == other.modified
    }
}
struct Document {
    path: Option<PathBuf>,
    name: String,
    stamp: Option<FileStamp>,
    pending: Option<PathBuf>,
}
#[derive(Default)]
struct Documents(Mutex<HashMap<String, Document>>);
#[derive(Default)]
struct PendingDocuments(Mutex<Vec<DocumentInfo>>);
#[derive(Default)]
struct QuitApproved(AtomicBool);
#[derive(Clone, Serialize)]
struct DocumentInfo {
    id: String,
    name: String,
}

fn insert_document(doc: Document, state: &Documents) -> Result<DocumentInfo, String> {
    let id = Uuid::new_v4().to_string();
    let info = DocumentInfo {
        id: id.clone(),
        name: doc.name.clone(),
    };
    state
        .0
        .lock()
        .map_err(|_| "Belge kilidi açılamadı")?
        .insert(id, doc);
    Ok(info)
}
fn selected_document(path: PathBuf, state: &Documents) -> Result<DocumentInfo, String> {
    let stamp = FileStamp::read(&path)?;
    if stamp.length > 128 * 1024 * 1024 {
        return Err("Bu sürümde dosya sınırı 128 MB.".into());
    }
    let name = path
        .file_name()
        .ok_or("Dosya adı okunamadı")?
        .to_string_lossy()
        .into_owned();
    insert_document(
        Document {
            path: Some(path),
            name,
            stamp: Some(stamp),
            pending: None,
        },
        state,
    )
}
#[tauri::command]
fn open_document(language: Option<String>, state: tauri::State<Documents>) -> Result<Option<DocumentInfo>, String> {
    rfd::FileDialog::new()
        .add_filter(
            if language.as_deref()==Some("en"){"Documents"}else{"Belgeler"},
            &[
                "doc", "docx", "docm", "dot", "dotx", "dotm", "rtf", "xls", "xlsx", "xlsm",
                "xlt", "xltx", "xltm",  "txt", "md",
            ],
        )
        .pick_file()
        .map(|p| selected_document(p, &state))
        .transpose()
}
#[tauri::command]
fn new_document(kind: String, language: Option<String>, state: tauri::State<Documents>) -> Result<DocumentInfo, String> {
    let extension = match kind.as_str() {
        "writer" => "docx",
        "calc" => "xlsx",
        "text" => "txt",
        _ => return Err("Geçersiz belge türü".into()),
    };
    insert_document(
        Document {
            path: None,
            name: format!("{}.{extension}",if language.as_deref()==Some("en"){"Untitled"}else{"Adsız"}),
            stamp: None,
            pending: None,
        },
        &state,
    )
}
#[tauri::command]
fn read_document(
    id: String,
    state: tauri::State<Documents>,
) -> Result<tauri::ipc::Response, String> {
    let docs = state.0.lock().map_err(|_| "Belge kilidi açılamadı")?;
    let doc = docs.get(&id).ok_or("Belge bulunamadı")?;
    let bytes = match &doc.path {
        Some(path) => fs::read(path).map_err(|e| e.to_string())?,
        None => vec![],
    };
    if bytes.len() > 128 * 1024 * 1024 {
        return Err("Bu sürümde dosya sınırı 128 MB.".into());
    }
    Ok(tauri::ipc::Response::new(bytes))
}
#[tauri::command]
fn choose_save(
    id: String,
    save_as: bool,
    output_extension: Option<String>,
    language: Option<String>,
    state: tauri::State<Documents>,
) -> Result<Option<DocumentInfo>, String> {
    let mut docs = state.0.lock().map_err(|_| "Belge kilidi açılamadı")?;
    let doc = docs.get_mut(&id).ok_or("Belge bulunamadı")?;
    let extension=doc.name.rsplit('.').next().unwrap_or("").to_ascii_lowercase();
    let output=match output_extension.as_deref(){Some("docx")=>Some("docx"),Some("xlsx")=>Some("xlsx"),Some(_)=>return Err("Invalid output format".into()),None=>match extension.as_str(){"doc"|"dot"|"rtf"=>Some("docx"),"xls"|"xlt"=>Some("xlsx"),_=>None}};
    let suggested=output.map(|ext|format!("{}.{}",doc.name.rsplit_once('.').map(|v|v.0).unwrap_or(&doc.name),ext)).unwrap_or_else(||doc.name.clone());
    #[cfg(debug_assertions)]
    if let Some(target)=std::env::var_os("BRIX_OFFICE_NATIVE_OUTPUT") {
        let path=PathBuf::from(target);
        if std::env::var_os("BRIX_OFFICE_NATIVE_SMOKE").is_some() {
            let name=path.file_name().ok_or("Test output missing")?.to_string_lossy().into_owned();
            doc.pending=Some(path);return Ok(Some(DocumentInfo{id,name}));
        }
    }
    let path = if save_as || doc.path.is_none() || output.is_some() {
        match rfd::FileDialog::new().set_title(if language.as_deref()==Some("en"){"Save document"}else{"Belgeyi kaydet"}).set_file_name(&suggested).save_file() {
            Some(path) => path,
            None => return Ok(None),
        }
    } else {
        doc.path.clone().unwrap()
    };
    let name = path
        .file_name()
        .ok_or("Dosya adı okunamadı")?
        .to_string_lossy()
        .into_owned();
    doc.pending = Some(path);
    Ok(Some(DocumentInfo { id, name }))
}
#[tauri::command]
fn save_document(
    id: String,
    data: Vec<u8>,
    state: tauri::State<Documents>,
) -> Result<DocumentInfo, String> {
    if data.len() > 128 * 1024 * 1024 {
        return Err("Bu sürümde dosya sınırı 128 MB.".into());
    }
    let mut docs = state.0.lock().map_err(|_| "Belge kilidi açılamadı")?;
    let doc = docs.get_mut(&id).ok_or("Belge bulunamadı")?;
    let path = doc.pending.take().ok_or("Önce bir kayıt dosyası seçin")?;
    if doc.path.as_ref() == Some(&path) {
        if let Some(stamp) = &doc.stamp {
            let current = FileStamp::read(&path)?;
            if !stamp.matches(&current) {
                return Err(
                    "Dosya başka bir uygulamada değiştirildi. Farklı kaydet kullanın.".into(),
                );
            }
        }
    }
    write_document_bytes(&path, &data)?;
    doc.name = path
        .file_name()
        .ok_or("Dosya adı okunamadı")?
        .to_string_lossy()
        .into_owned();
    doc.path = Some(path.clone());
    doc.stamp = Some(FileStamp::read(&path)?);
    Ok(DocumentInfo {
        id,
        name: doc.name.clone(),
    })
}

fn write_document_bytes(path: &PathBuf, data: &[u8]) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        use std::{
            ffi::{CStr, CString},
            os::unix::ffi::OsStrExt,
        };
        let file = CString::new(path.as_os_str().as_bytes()).map_err(|_| "Geçersiz dosya yolu")?;
        let mut message = [0 as std::ffi::c_char; 2048];
        if unsafe {
            brix_write_document(
                file.as_ptr(),
                data.as_ptr(),
                data.len(),
                message.as_mut_ptr(),
                message.len(),
            )
        } != 1
        {
            return Err(unsafe { CStr::from_ptr(message.as_ptr()) }
                .to_string_lossy()
                .into_owned());
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        let parent = path.parent().ok_or("Kayıt klasörü bulunamadı")?;
        use std::io::Write;
        let mut temporary = tempfile::NamedTempFile::new_in(parent).map_err(|e| e.to_string())?;
        temporary.write_all(data).map_err(|e| e.to_string())?;
        temporary.as_file().sync_all().map_err(|e| e.to_string())?;
        temporary.persist(&path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[derive(Serialize)]
struct SavedPdf { file_name: String, path: String, size: usize }

// Raw PDF bytes never grant filesystem access. The native panel is the only
// authority for the destination; exporting never changes the source document.
#[tauri::command]
async fn save_pdf(request: tauri::ipc::Request<'_>, state: tauri::State<'_, Documents>) -> Result<Option<SavedPdf>, String> {
    let tauri::ipc::InvokeBody::Raw(data) = request.body() else { return Err("Binary PDF required".into()); };
    validate_pdf(data)?;
    let id = request.headers().get("x-document-id").and_then(|value| value.to_str().ok()).ok_or("Document required")?;
    let name = {
        let docs = state.0.lock().map_err(|_| "Document lock failed")?;
        docs.get(id).ok_or("Document not found")?.name.clone()
    };
    let english = request.headers().get("x-language").and_then(|value| value.to_str().ok()) == Some("en");
    let suggested = PathBuf::from(&name).with_extension("pdf");
    let data = data.clone();
    let selected = rfd::AsyncFileDialog::new()
        .set_title(if english { "Save PDF" } else { "PDF kaydet" })
        .add_filter("PDF", &["pdf"])
        .set_file_name(suggested.to_string_lossy())
        .save_file().await;
    let Some(selected) = selected else { return Ok(None); };
    let path = selected.path().to_path_buf();
    write_document_bytes(&path, &data)?;
    Ok(Some(SavedPdf {
        file_name: path.file_name().ok_or("File name missing")?.to_string_lossy().into_owned(),
        path: path.to_string_lossy().into_owned(), size: data.len(),
    }))
}

fn validate_pdf(data: &[u8]) -> Result<(), String> {
    if data.len() > 64*1024*1024 || !data.starts_with(b"%PDF-") {
        return Err("Invalid PDF document".into());
    }
    Ok(())
}
#[tauri::command]
fn close_document(id: String, state: tauri::State<Documents>) -> Result<(), String> {
    state
        .0
        .lock()
        .map_err(|_| "Belge kilidi açılamadı")?
        .remove(&id);
    Ok(())
}
#[tauri::command]
fn confirm_discard(name: Option<String>, language: Option<String>) -> bool {
    #[cfg(debug_assertions)]
    if std::env::var_os("BRIX_OFFICE_NATIVE_SMOKE").is_some()
      && std::env::var_os("BRIX_OFFICE_TABS_SMOKE").is_some()
      && std::env::var("BRIX_OFFICE_NATIVE_DISCARD").as_deref()==Ok("deny") {return false;}

    let english=language.as_deref()==Some("en");
    let message = match name {
        Some(name) if english=>format!("Discard unsaved changes in {name}?"),
        None if english=>"There are unsaved changes. Quit the application?".into(),
        Some(name) => format!("{name} dosyasındaki kaydedilmemiş değişiklikler kapatılsın mı?"),
        None => "Kaydedilmemiş değişiklikler var. Uygulamadan çıkılsın mı?".into(),
    };
    rfd::MessageDialog::new()
        .set_title("Brix Office")
        .set_description(message)
        .set_level(rfd::MessageLevel::Warning)
        .set_buttons(rfd::MessageButtons::YesNo)
        .show()
        == rfd::MessageDialogResult::Yes
}
#[tauri::command]
fn take_opened_documents(
    state: tauri::State<PendingDocuments>,
) -> Result<Vec<DocumentInfo>, String> {
    Ok(state
        .0
        .lock()
        .map_err(|_| "Belge kuyruğu açılamadı")?
        .drain(..)
        .collect())
}
#[tauri::command]
fn quit_application(app: tauri::AppHandle, approved: tauri::State<QuitApproved>) {
    approved.0.store(true, Ordering::SeqCst);
    app.exit(0);
}
#[tauri::command]
fn check_updates() -> Result<String, String> {
    #[cfg(target_os = "macos")]
    unsafe {
        if brix_updater_check() == 1 {
            return Ok("Güncelleme denetimi uygulama içinde açıldı.".into());
        }
    }
    Err("Güncelleyici henüz hazır değil veya başka bir işlem sürüyor.".into())
}
#[tauri::command]
fn set_update_idle(idle:bool, app:tauri::AppHandle, state:tauri::State<Documents>) -> Result<(),String> {
    let allowed=idle && state.0.lock().map_err(|_| "Belge kilidi açılamadı")?.is_empty();
    #[cfg(target_os="macos")]
    app.run_on_main_thread(move ||unsafe{brix_updater_set_idle(i32::from(allowed))}).map_err(|e|e.to_string())?;
    #[cfg(not(target_os="macos"))]
    let _=(allowed,app);
    Ok(())
}
#[tauri::command]
fn update_status() -> &'static str {
    #[cfg(target_os="macos")]
    unsafe {return match brix_updater_status(){1=>"autoChecking",2=>"autoDownloading",3=>"autoStaged",4=>"autoCurrent",5=>"autoError",6=>"autoInstalling",_=>"autoUnavailable"};}
    #[cfg(not(target_os="macos"))]
    "autoUnavailable"
}
#[tauri::command]
async fn print_document(app:tauri::AppHandle,request:tauri::ipc::Request<'_>)->Result<u32,String>{
    let tauri::ipc::InvokeBody::Raw(data)=request.body() else{return Err("Binary print document required".into());};
    validate_pdf(data)?;
    let data=data.clone();
    #[cfg(target_os="macos")]
    {
        let (send,receive)=tokio::sync::oneshot::channel();
        app.run_on_main_thread(move || {
            let pages=unsafe{brix_print_document(data.as_ptr(),data.len())};
            let _=send.send(if pages>0{Ok(pages as u32)}else{Err("Print dialog could not be opened".to_string())});
        }).map_err(|e|e.to_string())?;
        receive.await.map_err(|_|"Print operation interrupted".to_string())?
    }
    #[cfg(not(target_os="macos"))]
    {let _=app;Err("Native printing is only available on macOS".into())}
}
#[tauri::command]
fn app_version(app: tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

fn main() {
    tauri::Builder::default().manage(Documents::default()).manage(PendingDocuments::default()).manage(QuitApproved::default())
      .invoke_handler(tauri::generate_handler![open_document,new_document,read_document,choose_save,save_document,save_pdf,close_document,confirm_discard,take_opened_documents,quit_application,check_updates,set_update_idle,update_status,print_document,telemetry::telemetry_settings,telemetry::configure_telemetry,telemetry::report_error_code,app_version])
      .setup(|app| {
        telemetry::init(app.handle());
        #[cfg(debug_assertions)]
        { use tauri::Listener; app.listen("native-smoke",|event| eprintln!("OFFICE_NATIVE_TEST {}",event.payload()));
          #[cfg(target_os="macos")]
          { let handle=app.handle().clone(); app.listen("native-snapshot",move |_| { if let Some(window)=handle.get_webview_window("main") { let _=window.with_webview(|view|unsafe{brix_debug_snapshot(view.inner() as *mut std::ffi::c_void)}); } }); } }

        let width=1180.0;
        #[cfg(debug_assertions)]
        let width=if std::env::var_os("BRIX_OFFICE_TABS_SMOKE").is_some() && std::env::var("BRIX_OFFICE_TAB_TEST_WIDTH").as_deref()==Ok("720"){720.0}else{width};
        let window = WebviewWindowBuilder::new(app,"main",WebviewUrl::App("index.html".into()))
          .title("Brix Office").inner_size(width,800.0).min_inner_size(720.0,480.0)
          .on_page_load(|webview,payload| {
            #[cfg(debug_assertions)]
            if std::env::var_os("BRIX_OFFICE_NATIVE_SMOKE").is_some() && matches!(payload.event(),tauri::webview::PageLoadEvent::Finished) {
                eprintln!("OFFICE_NATIVE_TEST page finished");
                let script=if std::env::var_os("BRIX_OFFICE_PRINT_DIALOGS").is_some(){include_str!("../../tests/native-print-dialogs.js")}else if std::env::var_os("BRIX_OFFICE_PRINT_BENCH").is_some(){include_str!("../../tests/native-print.js")}else if std::env::var_os("BRIX_OFFICE_UPDATE_PROBE").is_some(){include_str!("../../tests/native-updates.js")}else if std::env::var_os("BRIX_OFFICE_TABS_SMOKE").is_some(){include_str!("../../tests/native-tabs.js")}else{include_str!("../../tests/native-smoke.js")};
                let _=webview.eval(script);
            }
            #[cfg(not(debug_assertions))]
            let _=(webview,payload);
          })
          .on_navigation(|target| (target.scheme()=="tauri" && target.host_str()==Some("localhost")) || (matches!(target.scheme(),"http"|"https") && target.host_str()==Some("tauri.localhost")))
          .build()?;
        let handle = app.handle().clone();
        window.on_window_event(move |event| {
            if let tauri::WindowEvent::CloseRequested {api,..} = event {
                api.prevent_close(); let _ = handle.emit("request-close", ());
            }
        });
        #[cfg(target_os = "macos")]
        unsafe { brix_updater_start(); }
        telemetry::start(app.handle().clone());
        Ok(())
      })
      .build(tauri::generate_context!()).expect("Brix Office başlatılamadı")
      .run(|app,event| match event {
        tauri::RunEvent::ExitRequested {api,..} => {
            if !app.state::<QuitApproved>().0.load(Ordering::SeqCst) {
                api.prevent_exit(); let _=app.emit("request-close",());
            }
        }
        #[cfg(target_os = "macos")]
        tauri::RunEvent::Opened {urls} => {
            for url in urls {
                if let Ok(path)=url.to_file_path() {
                    if let Ok(info)=selected_document(path,&app.state::<Documents>()) {
                        if let Ok(mut queue)=app.state::<PendingDocuments>().0.lock() { queue.push(info); }
                    }
                }
            }
            let _=app.emit("documents-opened",());
            if let Some(window)=app.get_webview_window("main") {let _=window.set_focus();}
        }
        _=>{}
      });
}
