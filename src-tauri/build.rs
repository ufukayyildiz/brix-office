fn main() {
    println!("cargo:rustc-check-cfg=cfg(brix_app_store)");
    println!("cargo:rerun-if-env-changed=BRIX_DISTRIBUTION");
    let app_store = std::env::var("BRIX_DISTRIBUTION").as_deref() == Ok("appstore");
    if app_store {
        assert!(std::env::var_os("CARGO_FEATURE_DIRECT_UPDATES").is_none(), "App Store builds must use --no-default-features to exclude the direct updater and its TLS client");
        println!("cargo:rustc-cfg=brix_app_store");
    }
    if !app_store && std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("macos") {
        use std::{path::PathBuf, process::Command};
        let vendor = PathBuf::from("../vendor/sparkle")
            .canonicalize()
            .expect("Run node scripts/prepare-macos-updater.mjs before building for macOS");
        let out = PathBuf::from(std::env::var_os("OUT_DIR").unwrap());
        let architecture = if std::env::var("CARGO_CFG_TARGET_ARCH").unwrap() == "aarch64" {
            "arm64"
        } else {
            "x86_64"
        };
        let object = out.join("brix_updater.o");
        assert!(
            Command::new("xcrun")
                .args([
                    "clang",
                    "-fobjc-arc",
                    "-fmodules",
                    "-fno-autolink",
                    "-arch",
                    architecture,
                    "-mmacosx-version-min=12.0",
                    "-F"
                ])
                .arg(&vendor)
                .args(if std::env::var("PROFILE").as_deref()==Ok("debug"){vec!["-DBRIX_NATIVE_TEST=1"]}else{vec![]})
                .arg(format!(
                    "-fmodules-cache-path={}",
                    out.join("clang-modules").display()
                ))
                .args(["-c", "native/updater.m", "-o"])
                .arg(&object)
                .status()
                .unwrap()
                .success(),
            "Updater bridge compilation failed"
        );
        assert!(Command::new("ar")
            .arg("rcs")
            .arg(out.join("libbrix_updater.a"))
            .arg(&object)
            .status()
            .unwrap()
            .success());
        println!("cargo:rustc-link-search=native={}", out.display());
        println!("cargo:rustc-link-lib=static=brix_updater");
        println!("cargo:rustc-link-search=framework={}", vendor.display());
        println!("cargo:rustc-link-lib=framework=Security");
        println!("cargo:rustc-link-lib=framework=Cocoa");
        println!("cargo:rustc-link-lib=framework=PDFKit");
        println!("cargo:rerun-if-changed=native/updater.m");
    }
    let manifest = tauri_build::AppManifest::new().commands(&[
        "open_document",
        "new_document",
        "read_document",
        "choose_save",
        "save_document",
        "close_document",
        "confirm_discard",
        "take_opened_documents",
        "quit_application",
        "check_updates",
        "app_version",
        "set_update_idle",
        "update_status",
        "print_document",
        "save_pdf",
        "telemetry_settings",
        "configure_telemetry",
        "report_error_code",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("Tauri build failed");
}
