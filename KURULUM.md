# Mesajlaşmayı açma (yaklaşık 5 dakika, ücretsiz)

Hesaplar ve mesajlar Google Firebase'de tutulur. Böylece herkes kendi cihazından giriş yapıp genel sohbete ve özel mesajlara katılabilir.

Şu an sitede **giriş/kayıt, zikir ve notlar cihazında çalışır**. Mesajların açılması için aşağıdaki Firebase adımlarını tamamla. Siteye giriş yaptıktan sonra üstteki **⚙ (Bağlantı ayarları)** düğmesinden bilgileri girebilir, **Bağlantıyı test et** ile doğrulayabilirsin.

## 1. Firebase projesi

1. https://console.firebase.google.com adresinde **Proje ekle** (Analytics'i kapatabilirsin).
2. **Build → Authentication → Başlayın → E-posta/Şifre** yöntemini etkinleştir.
3. **Build → Realtime Database → Veritabanı oluştur**. Konum olarak Avrupa'yı seç, **kilitli modda** başlat.
4. **Kurallar** sekmesine `database.rules.json` dosyasının içeriğini yapıştır ve **Yayınla**.
   - Bu kurallar sayesinde özel mesajları yalnızca iki taraf okuyabilir, kimse başkası adına mesaj yazamaz.
   - Ayrıca üyelerin son görülme bilgisi (`lastSeen`) ve mesaj listeleri için gerekli okuma izinleri de burada tanımlıdır.

## 2. Bilgileri siteye gir

1. Proje ayarları (dişli) → **Genel → Web API Anahtarı** değerini kopyala.
2. Realtime Database sayfasının üstündeki `https://...firebasedatabase.app` adresini kopyala.
3. Sitede **⚙ Bağlantı ayarları** penceresine bu iki değeri yapıştır, **Bağlantıyı test et** de:
   - `✓ Web API anahtarı geçerli` ve `✓ Veritabanı bağlı ve kurallar kilitli` görmelisin.
   - `✕ Veritabanı bulunamadı` görürsen adresi veya veritabanının oluşturulup oluşturulmadığını kontrol et.
4. **Kaydet** düğmesine bas. Çıkış yapıp tekrar giriş yaparsan mesajlar açılır.

> İpucu: Web API anahtarı ve veritabanı adresi dosyada hazır gelir (`menzilwepsitesimesaj` projesi). Başka bir Firebase projesi kullanacaksan değerleri değiştirmen gerekir. Ayarlar yalnızca bu tarayıcıda saklanır.

## 3. Yayınlama

- Siteyi yayınla (örneğin Firebase Hosting, Netlify veya GitHub Pages).
- Firebase **Authentication → Settings → Authorized domains** listesine site alan adını ekle; aksi halde giriş yapılamaz.

## Notlar

- Web API Key gizli değildir, sitede görünmesi normaldir. Güvenliği veritabanı kuralları sağlar.
- Şifre sıfırlama için **Authentication → Users** listesinden kullanıcıya sıfırlama e-postası gönderebilirsin.
- Eski (yalnızca tarayıcıda kayıtlı) üyeler bir kez giriş yapınca otomatik sunucuya taşınır.
- Dosyalar: `index.html` + `styles.css` + `app.js` + `database.rules.json` + `background.jpg`. Beşini birlikte aynı klasöre yükle.


## Güncelleme (v6) — kuralları yeniden yayınla

Bu sürümle gelen özellikler: profil fotoğrafı, bildirim sesi, kendi mesajını silme, 1'e 1 sesli arama ve özel mesaj bildirimleri.
Hepsinin çalışması için güncel `database.rules.json` içeriğini Firebase **Realtime Database → Kurallar** sekmesine yapıştırıp **Yayınla** demelisin.
Yeni kural alanları: `photos`, `inbox`, `ring`, `voice/calls` ve mesaj/dosya silme izinleri.
Altı dosya birlikte yüklenmeli: `index.html`, `styles.css`, `app.js`, `admin.js`, `voice.js`, `database.rules.json` (+ `background.jpg`).


## E-posta doğrulaması (v7)

Yeni hesap açan kişiye Firebase bir doğrulama maili gönderir; bağlantıya tıklayıp sitede **Doğruladım** (veya birkaç saniye beklemek) yeterli. Doğrulanmadan hesap açılmaz.
Veritabanı kuralları da `auth.token.email_verified === true` şartı aradığı için doğrulanmamış hiçbir hesap mesajlaşamaz, okuyamaz, yazamaz.

1. `database.rules.json` içeriğini **Kurallar** sekmesine yapıştırıp **Yayınla** de.
2. İsteğe bağlı: **Authentication → Templates → Email address verification** bölümünden dili Türkçe yap, gönderen adını ve konuyu düzenle.
3. **Authentication → Settings → Authorized domains** listesinde site alan adın ekli olmalı.
4. Daha önce kayıtlı üyeler (yönetici dahil) bir sonraki girişte doğrulama maili alır; doğrulayana kadar mesajlaşamazlar.
5. Mail gelmezse gereksiz (spam) klasörüne bakmasını söyle; "Maili tekrar gönder" düğmesi 60 saniyede bir kullanılabilir.


## v8 — odalar, "yazıyor…", ezan bildirimi, zorunlu şehir, kıble

1. **Kuralları yeniden yayınla:** yeni `database.rules.json` içeriğini Realtime Database → **Kurallar** sekmesine yapıştırıp **Yayınla** de. Eklenenler: `rooms`, `roomMsgs`, `typing`.
2. **Yedi dosyayı birlikte yükle:** `index.html`, `styles.css`, `app.js`, `admin.js`, `voice.js`, `sw.js`, `database.rules.json` (+ `background.jpg`). `sw.js` mobilde ezan bildirimi için gerekli.
3. **Site https üzerinden açılmalı.** Bildirim, service worker ve telefon pusulası düz http'de çalışmaz (Firebase Hosting, Netlify, GitHub Pages hepsi https verir).
4. **Odalar:** sohbet listesindeki **＋** ile oda açılır; herkes görür ve yazar. Her üye en fazla 3 oda açar (bu sınır sitede uygulanır, kurallarda değil). Odayı açan veya yönetici siler; yönetim panelinde "Odalar" kutusu vardır.
5. **Şehir:** kayıtta zorunludur. Şehir adı Open-Meteo ile koordinata çevrilir (anahtar gerekmez). Yurt dışı için ülke yazılır: `Frankfurt, Almanya`. Şehri olmayan eski üyelere giriş yapınca şehir sorulur.
6. **Ezan vakitleri** koordinata göre Aladhan'dan (Diyanet yöntemi) alınır. **Ezan sesi:** sitenin klasörüne kendi `ezan.mp3` dosyanı koyarsan vaktinde o çalar; yoksa çan sesi çalar.
7. **Ezan bildirimi sınırı:** bildirim, siteyi açık tutan sekme/uygulama olduğu sürece (arka planda da) gelir. Tarayıcı tamamen kapalıyken bildirim için sunucudan push (Firebase Cloud Messaging + Cloud Functions) gerekir; bu sürümde yok.
