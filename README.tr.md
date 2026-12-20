# Brix Office

**Word belgeleri, Excel tabloları ve metin dosyaları için hafif masaüstü düzenleyici.**

Bir dosya aç, düzenle ve cihazına kaydet. Tauri 2, Rust ve BYM Office ile geliştirilmiştir; Türkçe ve İngilizce arayüz sunar.

[Mac için indir](https://brixyazilim.com/tools/brix-office) · [Gizlilik](https://brixyazilim.com/tools/brix-office/privacy) · [Destek](https://brixyazilim.com/tools/brix-office/support) · [English](README.md)

![Mac üzerinde Brix Office Word düzenleyicisi](docs/images/word.png)

- DOCX belgelerinde düzenleme, biçimlendirme ve kayıt.
- XLSX tablolarında hücre ve formül düzenleme, hesaplama ve kayıt.
- Eski DOC, RTF ve XLS dosyalarını yeni DOCX/XLSX kopyasına dönüştürme.
- TXT ve Markdown; UTF-8, UTF-8 BOM ve BOM içeren UTF-16 kodlamasını koruma.
- Sekmeler, Kaydet/Farklı kaydet ve klavye kısayolları.
- Hesap veya belge yüklemesi gerekmeden cihazda çalışma.
- Uygulama içinden indirilen imzalı güncellemeler; açılışta ve uygulama açıkken 12 saatte bir otomatik kontrol.
- İsteğe bağlı kullanım/hata ayarları başlangıçta kapalıdır. Belge içeriği veya ham hata metni gönderilmez: [Gizlilik](PRIVACY.md).

Doğrulanan dağıtım **macOS 13 ve üzeri Apple Silicon Mac** içindir. DMG, Developer ID imzalı ve Apple noter onaylıdır. İlk kurulumda uygulamayı Uygulamalar’a taşı. Sonraki güncellemeler uygulama içinde otomatik indirilir. Belge açık değilse kurulur ve uygulama yeniden açılır. Belgeler açıksa bekler; normal kapanışta da kurulur. Kaydedilmemiş çalışmalar otomatik kapatılmaz. Intel, Windows ve Linux indirmeleri henüz açık değildir; Mac App Store sürümü yayımlanmadı.

**Özgün dosyalarını sakla.** Eski dosya dönüşümünde biçim ve gelişmiş özellikler değişebilir. Her Microsoft Office özelliği için kusursuz uyumluluk garantisi yoktur. Makrolar çalıştırılmaz. ODT, ODS ve XLSB desteklenmez. Dosya sınırı 128 MB’dir; kaydedilmemiş belgeler için otomatik kurtarma yoktur.

Modern sürüm Chromium, Node.js veya LibreOffice WebAssembly motorunu paketlemez. Diğer ofis paketlerine karşı RAM/pil karşılaştırması ölçülmemiştir.

Geliştirme ve imzalama ayrıntıları [İngilizce README](README.md) içindedir. Güvenlik bildirimlerini [SECURITY.md](SECURITY.md) üzerinden özel olarak ilet. Uygulama AGPL-3.0-only lisanslıdır; kullanılan kütüphane ve fontların lisansları ayrıca korunur.
