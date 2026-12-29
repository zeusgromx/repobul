# RepoBul

**GitHub'da aradığın açık kaynak projeyi Türkçe bul.**

**[Canlı demoyu aç →](https://zeusgromx.github.io/repobul/)**

Bir konu yaz; RepoBul GitHub'daki güncel açık kaynak projeleri Türkçe kısa açıklamalarıyla listelesin. Üyelik yok, kurulacak paket yok, derleme adımı yok.

![RepoBul ana sayfası: arama kutusu, popüler aramalar ve trend repolar](docs/ana-sayfa.png)

## Ne işe yarar?

"Bunu yapan hazır bir açık kaynak proje var mı?" sorusuna hızlı cevap verir. Fatura programı, PDF aracı, yedekleme çözümü, yönetim paneli... GitHub'da hepsinden binlerce var; zor olan hangisinin işine yaradığını, hâlâ bakım gördüğünü ve kullanmana izin verdiğini anlamak.

![Arama sonuçları: Türkçe açıklamalar, hızlı özet ve filtreler](docs/arama-sonuclari.png)

## Neden kullanmalısın?

| Sorun | RepoBul'da |
|---|---|
| Açıklamalar İngilizce | Açıklamalar ve tanıtım yazısının baş kısmı Türkçeye çevrilir |
| Terk edilmiş projeler öne çıkıyor | Varsayılan arama son 6 ayda güncellenen projeleri gösterir; ön izlemede **Aktif / Yavaşlamış / Bırakılmış olabilir** etiketi var |
| Lisansı sonradan fark ediyorsun | Varsayılan arama yalnızca açık kaynak lisanslı projeleri getirir; lisans her satırda yazar |
| Arama sözdizimini hatırlamak zor | Dil, yıldız, tarih, lisans ve konu filtreleri tıklayarak seçilir |
| Her repoyu yeni sekmede açmak gerekiyor | Yandan açılan ön izlemede tanıtımı okursun |
| Beğendiklerini kaybediyorsun | Repoyu kaydedip yanına not yazarsın |

Ayrıca:

- **Trendler:** son 90 günde açılan, en çok yıldız alan repolar.
- **Koleksiyonlar:** web geliştirme, iş ve ticaret, yapay zekâ, araçlar.
- **Hızlı özet:** sayfadaki en popüler ve daha yeni projeyi söyler. Yapay zekâ tahmini değil, listelenen repoların verisinden hesaplanır.
- **Kullanıcı, organizasyon ve konu araması.**
- Az sonuç çıkan ya da Türkçe karakterli aramalarda İngilizce karşılığı önerilir.

### Repoyu açmadan tanı

![Yandan açılan ön izleme: Türkçe tanıtım yazısı, lisans ve bakım durumu](docs/onizleme.png)

### Karanlık mod ve mobil

| Karanlık mod | Mobil |
|---|---|
| <img src="docs/karanlik-mod.png" alt="Karanlık modda arama sonuçları" width="600"> | <img src="docs/mobil.png" alt="Telefon ekranında fatura araması" width="220"> |

## Çalıştırma

Gereken tek şey [Node.js](https://nodejs.org).

```bash
git clone https://github.com/zeusgromx/repobul.git
cd repobul
node server.js
```

Sonra <http://localhost:4870> adresini aç. Windows'ta `baslat.bat` dosyasına çift tıklaman da yeterli.

Kendi sitende yayınlamak için `index.html`, `style.css` ve `app.js` dosyalarını herhangi bir statik barındırmaya yüklemen yeterli.

## Nasıl çalışır?

```mermaid
flowchart LR
    U[Sen] --> R[RepoBul<br/>tarayıcında çalışır]
    R -->|arama| G[GitHub API]
    G -->|repolar ve README| R
    R -->|destek varsa| C[Cihaz içi çevirmen<br/>Chrome / Edge]
    R -->|yoksa| M[MyMemory<br/>çeviri servisi]
```

Arada RepoBul'a ait bir sunucu yoktur; `server.js` yalnızca dosyaları kendi bilgisayarında sunmak içindir.

## Gizlilik

- Çerez, reklam ve ziyaretçi takibi yok.
- Kayıtlar, notlar, son aramalar ve ayarlar yalnızca tarayıcında saklanır.
- Aradığın kelimeler GitHub'a gider. Cihaz içi çeviri yoksa açıklamalar (Türkçe aramalarda aranan kelimeler de) MyMemory'ye gönderilir.

## Bilmen gerekenler

- En iyi deneyim güncel **Chrome**'da: çeviri cihazında yapılır. İlk kullanımda dil paketi bir kez iner. Diğer durumlarda yedek servisin günlük sınırı dolarsa açıklamalar İngilizce kalır.
- Çeviriler otomatiktir, hatalı olabilir. Esas olan GitHub'daki özgün metindir.
- GitHub'ın oturumsuz kullanım sınırı vardır; arka arkaya çok arama yaparsan kısa süre beklemen gerekir.
- RepoBul'un GitHub ile bağlantısı yoktur.

## Lisans

[MIT](LICENSE). Kullanabilir, değiştirebilir ve dağıtabilirsin.

Geliştiren: [Mustafa Işık](https://www.mustafaisik.com.tr)
