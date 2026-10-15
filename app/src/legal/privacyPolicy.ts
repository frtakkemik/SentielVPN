/**
 * Privacy policy text, in-app and source for the website copy (scripts/gen-legal-md.js writes
 * docs/legal/privacy-policy.<lang>.md). Every statement must stay true for the shipped build:
 * check docs/PRIVACY_MODEL.md and docs/THREAT_MODEL.md when changing behaviour.
 */
export const PRIVACY_POLICY_DATE = '2026-10-15';

export interface PolicySection {
  title: string;
  body: string[];
}

export const privacyPolicy: Record<'tr' | 'en', PolicySection[]> = {
  tr: [
    {
      title: 'Özet',
      body: [
        'Sentinel VPN kişisel veri toplamaz. Hesap yoktur. Uygulamada reklam, analitik veya hata raporlama SDK’sı yoktur ve hiçbir kullanım verisi bize gönderilmez.',
        'Bu sürümde VPN sunucusunu siz kurar ve işletirsiniz; biz (uygulamanın geliştiricisi) sizin sunucunuza veya trafiğinize erişemeyiz.',
      ],
    },
    {
      title: 'Cihazınızda saklananlar',
      body: [
        'Sunucu profilleri: sunucu adresi, sunucunun ve cihazınızın açık anahtarları, tünel adresleri ve bağlantı tercihleri.',
        'Cihazınızın özel anahtarı cihazda üretilir; Android’de Keystore, iOS’ta Keychain ile şifrelenerek saklanır ve cihazdan hiç çıkmaz. Bu veriler sistem yedeklerine dahil edilmez.',
        'Koruma geçmişi: tünelin ne zaman açılıp kapandığı, nedeni ve kullanılan bağlantı yöntemi. Ziyaret ettiğiniz adresleri içermez, 7 gün sonra silinir, ayarlardan kapatılabilir ve silinebilir.',
        'Bir profili sildiğinizde veya uygulamayı kaldırdığınızda bu veriler cihazdan silinir.',
      ],
    },
    {
      title: 'Kamera',
      body: [
        'Kamera yalnızca siz "QR kodu okut"a dokunduğunuzda, sunucu bilgisini içeren QR kodu okumak için açılır. Görüntüler cihazda işlenir; kaydedilmez ve hiçbir yere gönderilmez.',
      ],
    },
    {
      title: 'Bildirimler ve ağ bilgisi',
      body: [
        '"Güvenilmeyen Wi-Fi uyarısı"nı açarsanız uygulama, bağlandığınız Wi-Fi ağının yalnızca şifreleme türünü okur (ağ adını ve konumunuzu okumaz) ve gerekirse cihazınızda bir bildirim gösterir. Güvenlik denetimi de yalnızca cihazın kendi ayarlarını okur. Bu bilgiler cihazdan çıkmaz.',
      ],
    },
    {
      title: 'İnternet trafiğiniz',
      body: [
        'Bağlıyken trafiğiniz şifreli bir WireGuard (veya erişim engeli modunda AmneziaWG) tüneliyle sizin yapılandırdığınız sunucuya gider.',
        'O sunucuyu işleten taraf, trafiğinizin hangi adreslere gittiğini teknik olarak görebilir (HTTPS içeriğini göremez). Sentinel’in sunucu kurulum betikleri trafik ve DNS sorgusu kaydı tutmayacak, sistem günlüklerini yalnızca bellekte tutacak şekilde yapılandırır; WireGuard, bağlı cihazın son IP adresini bellekte tutar.',
        'Uygulama, bağlantının gerçekten tünelden geçtiğini doğrulamak için tünel içinden sizin sunucunuzdaki doğrulama noktasına bağlanır. Bu istek bize ulaşmaz.',
        'Bir sunucuyu davet QR koduyla eklediğinizde uygulama, şifreli bir bağlantıyla yalnızca o sunucuya cihazınızın açık anahtarını ve tek kullanımlık davet kodunu gönderir. Özel anahtar gönderilmez.',
      ],
    },
    {
      title: 'Üçüncü taraflar',
      body: [
        'Uygulama verilerinizi hiçbir üçüncü tarafla paylaşmaz ve satmaz. Uygulamayı indirdiğiniz mağaza (Google Play, App Store) ve işletim sisteminiz kendi politikalarına göre veri işleyebilir.',
      ],
    },
    {
      title: 'Çocuklar',
      body: ['Uygulama 13 yaşın altındaki çocuklara yönelik değildir.'],
    },
    {
      title: 'Değişiklikler ve iletişim',
      body: [
        'Bu politika değişirse yeni sürümü tarihiyle birlikte uygulamada ve web sitemizde yayımlarız.',
      ],
    },
  ],
  en: [
    {
      title: 'Summary',
      body: [
        'Sentinel VPN does not collect personal data. There are no accounts. The app contains no advertising, analytics or crash-reporting SDK, and no usage data is sent to us.',
        'In this version you set up and run the VPN server yourself; we (the app developer) have no access to your server or your traffic.',
      ],
    },
    {
      title: 'What is stored on your device',
      body: [
        'Server profiles: server address, the server’s and your device’s public keys, tunnel addresses and connection preferences.',
        'Your device’s private key is generated on the device, stored encrypted with the Android Keystore or the iOS Keychain, and never leaves the device. This data is excluded from system backups.',
        'Protection history: when the tunnel opened and closed, why, and which connection method was used. It never contains addresses you visit, is deleted after 7 days, and can be turned off or deleted in Settings.',
        'Deleting a profile or uninstalling the app removes this data from the device.',
      ],
    },
    {
      title: 'Camera',
      body: [
        'The camera opens only when you tap "Scan QR code", to read the QR code with your server details. Images are processed on the device; they are not stored or sent anywhere.',
      ],
    },
    {
      title: 'Notifications and network information',
      body: [
        'If you turn on the "Untrusted Wi-Fi alert", the app reads only the encryption type of the Wi-Fi network you join (not its name, not your location) and, when needed, shows a notification on your device. The security audit likewise reads only the device’s own settings. None of this leaves the device.',
      ],
    },
    {
      title: 'Your internet traffic',
      body: [
        'While connected, your traffic travels through an encrypted WireGuard tunnel (or AmneziaWG in blocking-resistant mode) to the server you configured.',
        'Whoever runs that server can technically see which addresses your traffic goes to (not the content of HTTPS). Sentinel’s server setup scripts configure it to keep no traffic or DNS query logs and to keep system logs in memory only; WireGuard keeps the connected device’s last IP address in memory.',
        'To verify that the connection really goes through the tunnel, the app connects from inside the tunnel to the check point on your own server. This request never reaches us.',
        'When you add a server with an invite QR code, the app sends only your device’s public key and the one-time invite code, over an encrypted connection, to that server. The private key is never sent.',
      ],
    },
    {
      title: 'Third parties',
      body: [
        'The app does not share or sell your data to anyone. The store you downloaded it from (Google Play, App Store) and your operating system may process data under their own policies.',
      ],
    },
    {
      title: 'Children',
      body: ['The app is not directed at children under 13.'],
    },
    {
      title: 'Changes and contact',
      body: ['If this policy changes, we publish the new version with its date in the app and on our website.'],
    },
  ],
};
