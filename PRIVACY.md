# Privacy / Gizlilik

## English

Word, Excel and text documents are processed locally. Brix Office does not send document contents, formulas, document passwords, file names/paths, printer names or raw error messages to Brix servers. Printing passes a PDF in memory to the macOS print system; your selected printer is your chosen output destination.

Two independent settings are **off by default**:

- **Usage statistics:** while the app is in the foreground, at most one successful report per UTC day and app version contains a random installation ID, app version, platform, architecture and distribution channel. The ID is pseudonymous, not a hardware fingerprint. Turning the setting off deletes the local ID; re-enabling creates a new one. Reports are retained for 90 days.
- **Technical errors:** a predefined error code, source component, app version, platform, architecture, channel, minute-rounded time, repeat count and random per-report ID. No installation ID, document data, error message or stack trace accompanies an error report. Reports are retained for 30 days. A private local retry queue holds at most 100 reports for at most seven days; turning the setting off clears it. This does not cover every operating-system crash.

The fixed HTTPS update service supplies release metadata and signed packages. It also counts package-download starts and automatic-update download starts by day, version, platform, architecture and channel. These aggregates are retained for 365 days. A download start is neither a person nor proof of a completed install; historical counts before measurement started are unavailable.

Usage/error requests do not send cookies, authentication credentials or browser history. IP addresses are used transiently for ingest rate limiting and are not written to the statistics database. Cloudflare, the service provider, may process connection metadata such as IP address and request time for delivery and security. Aggregated statistics and error codes are accessible only through the owner's authenticated Brix Console session and its private service binding.

Contact: info@brixyazilim.com

## Türkçe

Word, Excel ve metin dosyaları cihazda işlenir. Brix Office; belge içeriğini, formülleri, belge parolalarını, dosya adını/yolunu, yazıcı adını veya ham hata mesajını Brix sunucularına göndermez. Yazdırma sırasında bellek içindeki PDF, macOS yazdırma sistemine aktarılır; çıktı hedefi seçtiğin yazıcıdır.

Birbirinden bağımsız iki ayar **başlangıçta kapalıdır**:

- **Kullanım istatistikleri:** uygulama ön plandayken UTC gününde ve uygulama sürümünde en çok bir başarılı bildirimle rastgele kurulum kodu, sürüm, platform, mimari ve dağıtım kanalı gönderilir. Kod takma adlıdır; donanım parmak izi değildir. Ayarı kapatınca yerel kod silinir; yeniden açınca yeni kod oluşturulur. Bildirimler 90 gün tutulur.
- **Teknik hatalar:** önceden tanımlı hata kodu, kaynak bileşen, sürüm, platform, mimari, kanal, dakika hassasiyetindeki zaman, tekrar sayısı ve tek rapora ait rastgele kod gönderilir. Hata raporuna kurulum kodu, belge verisi, hata metni veya çağrı yığını eklenmez. Raporlar 30 gün tutulur. Özel yerel tekrar kuyruğu en fazla 100 rapor ve yedi günle sınırlıdır; ayarı kapatınca silinir. Tüm işletim sistemi çökmelerini kapsamaz.

Sabit HTTPS güncelleme servisi sürüm bilgisini ve imzalı paketleri sunar. Paket ve otomatik güncelleme indirme başlangıçları gün, sürüm, platform, mimari ve kanal bazında sayılır; bu toplamlar 365 gün tutulur. İndirme başlangıcı kişi sayısı veya kurulumun tamamlandığının kanıtı değildir. Ölçüm başlamadan önceki sayılar mevcut değildir.

Kullanım ve hata isteklerinde çerez, kimlik doğrulama bilgisi veya tarayıcı geçmişi gönderilmez. IP adresleri hız sınırlamasında geçici kullanılır; istatistik veritabanına yazılmaz. Hizmet sağlayıcı Cloudflare, iletim ve güvenlik için IP adresi ve istek zamanı gibi bağlantı verilerini işleyebilir. Toplu istatistikler ve hata kodları yalnızca hesap sahibinin kimlik doğrulanmış Brix Console oturumu ve özel servis bağlantısı üzerinden okunabilir.

İletişim: info@brixyazilim.com
