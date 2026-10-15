import type { ProvisioningIssue } from '../vpn/provisioning';
import type { DoctorCheckId, DoctorFix } from '../vpn/doctor';
import type { VpnErrorCode, VpnPhase } from '../vpn/types';

/**
 * Turkish UI strings. All user-facing text lives here; `en.ts` implements the same
 * `Strings` shape and the type checker keeps the two complete.
 */
export const tr = {
  appName: 'Sentinel VPN',
  tabs: {
    home: 'Ana Sayfa',
    servers: 'Sunucular',
    protection: 'Koruma',
    settings: 'Ayarlar',
  },
  phase: {
    notConfigured: 'Sunucu yapılandırılmadı',
    disconnected: 'Bağlı değil',
    permissionRequired: 'VPN izni gerekli',
    connecting: 'Bağlanıyor…',
    connected: 'Tünel aktif',
    verified: 'Bağlı ve doğrulandı',
    reconnecting: 'Bağlantı doğrulanamıyor',
    disconnecting: 'Bağlantı kesiliyor…',
    failed: 'Bağlantı başarısız',
  } satisfies Record<VpnPhase, string>,
  phaseDetail: {
    notConfigured:
      'Henüz bir sunucu profili yok. Sunucular sekmesinden kendi WireGuard sunucunu ekle.',
    disconnected:
      'Trafiğin şu an VPN üzerinden geçmiyor. Sistemde "VPN olmadan bağlantıları engelle" açıksa, bağlanana kadar internetin kapalı kalır.',
    permissionRequired:
      'Sistem VPN iznini vermeden tünel kurulamaz. Bağlan’a dokunup izni onayla.',
    connecting: 'Sunucuyla el sıkışma bekleniyor. Bu aşamada trafik henüz korunmuyor olabilir.',
    connected:
      'Tünel kuruldu ve sunucuyla güncel bir el sıkışma var. Tünel içi doğrulama henüz tamamlanmadı.',
    verified:
      'Tünel kuruldu, el sıkışma güncel ve sunucu, trafiğinin tünelden geldiğini doğruladı.',
    reconnecting:
      'Tünel açık ama sunucuya ulaşıldığı şu an doğrulanamıyor (el sıkışma eskidi ya da doğrulama yanıt vermedi). Ağ değişmiş veya sunucu yanıt vermiyor olabilir.',
    disconnecting: 'Tünel kapatılıyor.',
    failed: 'Tünel kurulamadı. Ayrıntılar aşağıda.',
  } satisfies Record<VpnPhase, string>,
  actions: {
    connect: 'Bağlan',
    disconnect: 'Bağlantıyı Kes',
    cancel: 'Vazgeç',
    close: 'Kapat',
    retry: 'Tekrar dene',
    copy: 'Kopyala',
    copied: 'Kopyalandı',
    delete: 'Sil',
    save: 'Kaydet',
    continue: 'Devam',
    accept: 'Anladım, devam et',
    runCheck: 'Şimdi doğrula',
    openVpnSettings: 'Sistem VPN ayarlarını aç',
    addServer: 'Sunucu ekle',
    importProvisioning: 'Sunucu bilgisini içe aktar',
    scanQr: 'QR kodu okut',
  },
  errors: {
    PERMISSION_DENIED: 'VPN izni verilmedi. Bağlanmak için sistem iznini onaylaman gerekiyor.',
    NOT_AUTHORIZED:
      'Bu uygulamanın VPN izni yok veya başka bir VPN uygulaması izni devraldı. Tekrar bağlanmayı dene.',
    PROFILE_NOT_FOUND: 'Seçili sunucu profili bulunamadı. Sunucular sekmesini kontrol et.',
    PROFILE_INCOMPLETE: 'Bu profil tamamlanmamış. Önce sunucu bilgisini içe aktar.',
    INVALID_CONFIG: 'Sunucu yapılandırması geçersiz. Sunucudan yeni bilgi alıp tekrar içe aktar.',
    KEY_STORE_ERROR:
      'Cihazdaki şifreli anahtar okunamadı. Profili silip yeniden oluşturman gerekebilir.',
    DNS_RESOLUTION_FAILURE:
      'Sunucu adresi çözümlenemedi. İnternet bağlantını ve sunucu adını kontrol et.',
    TUNNEL_START_FAILED: 'Tünel başlatılamadı. Tekrar dene; sorun sürerse cihazı yeniden başlat.',
    TUNNEL_STOPPED_EXTERNALLY:
      'Tünel uygulama dışından kapatıldı (sistem, başka bir VPN uygulaması veya izin iptali).',
    NETWORK_UNAVAILABLE: 'İnternet bağlantısı yok.',
    PROBE_UNREACHABLE:
      'Tünel içi doğrulama noktasına ulaşılamadı. Sunucu çalışmıyor veya trafik tünelden geçmiyor olabilir.',
    PROBE_MISMATCH:
      'Doğrulama yanıtı beklenen tünel adresiyle eşleşmedi. Bağlantıyı güvenilir sayma.',
    PROBE_NOT_CONFIGURED: 'Bu sunucu tünel içi doğrulama noktası sunmuyor.',
    NATIVE_UNAVAILABLE: 'Bu platformda VPN bileşeni bulunamadı (desteklenmeyen platform veya hatalı derleme).',
    SCAN_CANCELLED: 'QR taraması iptal edildi.',
    CAMERA_PERMISSION_DENIED:
      'Kamera izni verilmedi. QR okutmak için izin ver veya bilgiyi elle yapıştır.',
    CAMERA_UNAVAILABLE: 'Kamera açılamadı. Bilgiyi elle yapıştırabilirsin.',
    INVITE_INVALID: 'Bu bir Sentinel davet QR kodu değil ya da bozuk.',
    ENROLL_REJECTED:
      'Sunucu daveti kabul etmedi: davet kullanılmış, süresi dolmuş ya da iptal edilmiş. Sunucuda yeni bir davet oluştur.',
    ENROLL_UNREACHABLE:
      'Sunucunun kayıt servisine ulaşılamadı. İnternet bağlantını kontrol et; "VPN olmadan bağlantıları engelle" açıksa ve tünel kapalıysa önce bağlan veya bu ayarı geçici olarak kapat.',
    ENROLL_PIN_MISMATCH:
      'Bağlanılan sunucu davetteki sunucu değil (kimlik eşleşmedi). Bu ağda biri bağlantıya müdahale ediyor olabilir; işlem durduruldu.',
    ENROLL_MISMATCH: 'Sunucunun gönderdiği bilgi davetteki sunucuya ait değil; işlem durduruldu.',
    UNKNOWN: 'Beklenmeyen bir hata oluştu.',
  } satisfies Record<VpnErrorCode, string>,
  provisioningIssues: {
    TOO_LARGE: 'Metin çok uzun; bu bir Sentinel sunucu bilgisi gibi görünmüyor.',
    NOT_JSON: 'Metin geçerli bir sunucu bilgisi (JSON) değil.',
    UNSUPPORTED_VERSION: 'Desteklenmeyen sunucu bilgisi sürümü.',
    BAD_ENDPOINT: 'Sunucu adresi (endpoint) geçersiz.',
    BAD_SERVER_KEY: 'Sunucu açık anahtarı geçersiz.',
    BAD_CLIENT_KEY: 'İstemci açık anahtarı geçersiz.',
    CLIENT_KEY_MISMATCH:
      'Bu bilgi başka bir cihaz/profil için üretilmiş. Bu profilin açık anahtarıyla yeniden oluştur.',
    BAD_ADDRESSES: 'Tünel adresleri geçersiz (bir IPv4 /32 ve bir IPv6 /128 olmalı).',
    BAD_DNS: 'DNS sunucuları geçersiz.',
    BAD_MTU: 'MTU değeri geçersiz (1280–1420).',
    BAD_KEEPALIVE: 'Keepalive değeri geçersiz (0–120).',
    BAD_PROBE: 'Doğrulama noktası yalnızca özel (tünel içi) bir IPv4 adresi olabilir.',
    BAD_AWG: 'Erişim engeli modu (AmneziaWG) parametreleri geçersiz.',
    BAD_ALT_PORTS: 'Alternatif portlar geçersiz (en fazla 3, tekrarsız, ana porttan farklı).',
  } satisfies Record<ProvisioningIssue, string>,
  home: {
    selectedServer: 'Sunucu',
    noServer: 'Sunucu yok',
    unavailable: 'VPN bileşeni yüklenemedi',
    protectionLink: 'Koruma ayrıntıları',
    tapToConnect: 'Korumayı başlatmak için dokun',
    tapToDisconnect: 'Bağlantıyı kesmek için dokun',
    tapToCancel: 'Vazgeçmek için dokun',
    proofTitle: 'Canlı kanıt',
    proofHint: 'Her değer şu an ölçülüyor; tahmin yok.',
    proofTunnel: 'Tünel',
    proofHandshake: 'El sıkışma',
    proofProbe: 'Doğrulama',
    on: 'Açık',
    off: 'Kapalı',
    waiting: 'Bekleniyor',
    passed: 'Geçti',
    failed: 'Başarısız',
    notOffered: 'Yok',
    session: 'Oturum süresi',
    latency: 'Ölçülen gecikme',
    ownServer: 'Kendi sunucun',
    manageServers: 'Sunucuları yönet',
    addServerHint: 'Sentinel sahte sunucu listesi göstermez. Kendi WireGuard sunucunu ekleyerek başla.',
  },
  servers: {
    title: 'Sunucular',
    subtitle: 'Yalnızca senin eklediğin gerçek sunucular',
    empty:
      'Henüz sunucu yok. Sentinel, sahte sunucu listesi göstermez; kendi WireGuard sunucunu ekleyerek başla.',
    draft: 'Kurulum bekliyor',
    ready: 'Hazır',
    active: 'Aktif',
    nameLabel: 'Profil adı',
    namePlaceholder: 'ör. Frankfurt test',
    defaultName: 'Sunucu',
    step1Title: '1. Cihaz anahtarı oluşturuldu',
    step1Body:
      'Özel anahtar bu cihazda üretildi ve cihazdan hiç çıkmaz. Aşağıdaki AÇIK anahtarı sunucu yöneticisine ver:',
    step2Title: '2. Sunucuda komutu çalıştır',
    step3Title: '3. Sunucunun gösterdiği QR kodu okut',
    step3Body: 'Sunucudaki komut bir QR kod gösterir. Okutamazsan alttaki metni yapıştırabilirsin.',
    orPaste: 'veya metni yapıştır',
    pastePlaceholder: '{"v":1,"endpoint":"…"}',
    ipv6Yes: 'IPv6 tünelden internete çıkıyor',
    ipv6No: 'IPv6 tünele alınıp engelleniyor (sunucuda IPv6 çıkışı yok)',
    deleteConfirm: 'Bu profil ve cihazdaki anahtarı silinsin mi? Bu işlem geri alınamaz.',
    cannotDeleteActive: 'Aktif tünelin profili silinemez. Önce bağlantıyı kes.',
    update: 'Güncelle',
    cannotUpdateActive: 'Aktif tünelin profili güncellenemez. Önce bağlantıyı kes.',
    updateHint:
      'Sunucuda aynı komutu tekrar çalıştır; çıkan yeni QR kodunu okut. Anahtarın değişmez, yalnızca sunucu bilgisi yenilenir.',
    stealthTitle: 'Erişim engeli modu',
    stealthBody:
      'VPN engellenen ağlarda trafiğini olağan UDP trafiğine benzeterek bağlanmayı dener (AmneziaWG). Engellemeyi zorlaştırır; garanti değildir.',
    stealthAuto: 'Otomatik',
    stealthAlways: 'Her zaman',
    stealthAutoHint: 'Önce normal WireGuard denenir; yanıt gelmezse otomatik geçer.',
    stealthAlwaysHint: 'Doğrudan gizlenmiş bağlantı kullanılır. Değişiklik bir sonraki bağlantıda geçerli olur.',
    guideLink: 'Kendi sunucumu nasıl kurarım?',
    inviteTitle: 'Davetle ekle (önerilen)',
    inviteBody:
      'Sunucuda "sentinel-peer invite" komutunu çalıştır ve çıkan QR kodu okut. Cihaz anahtarı bu telefonda üretilir; sunucuya yalnızca açık anahtar gider.',
    scanInvite: 'Davet QR kodunu okut',
    enrolling: 'Sunucuya kaydediliyor…',
    manualTitle: 'Elle kur (SSH ile)',
    notAnInvite:
      'Bu QR bir davet değil, bir profilin sunucu bilgisi. Onu ilgili profilin 3. adımında okut ya da sunucuda "sentinel-peer invite" ile davet oluştur.',
  },
  guide: {
    title: 'Kendi sunucunu kur',
    subtitle: 'Yaklaşık 10 dakika, bir kez',
    intro:
      'Sentinel senin kontrol ettiğin bir sunucuya bağlanır. Herkese açık IP adresi olan küçük bir Linux sunucu (VPS) yeterli. Sentinel’in kurulum betiği onu sertleştirilmiş bir WireGuard sunucusuna çevirir.',
    steps: [
      {
        title: 'Küçük bir sunucu kirala',
        body: 'Herhangi bir sağlayıcı olur. Ubuntu 24.04 LTS seç; 1 vCPU ve 1 GB RAM yeterli. Hız için sana yakın bir konum seç.',
      },
      {
        title: 'Kurulum betiğini çalıştır',
        body: 'Sunucuya SSH ile bağlanıp aşağıdaki komutları çalıştır. Betik WireGuard’ı, güvenlik duvarını ve özel bir DNS çözümleyiciyi kurar; trafik ve DNS kaydı tutmaz.',
      },
      {
        title: 'Bu telefonu ekle',
        body: 'Sunucular sekmesinde bir profil oluştur. Uygulama yalnızca açık anahtarını içeren bir komut gösterir; onu sunucuda çalıştır.',
      },
      {
        title: 'QR kodu okut',
        body: 'Sunucu bir QR kod gösterir. Uygulamada okut ve Bağlan’a dokun. Uygulama yalnızca doğrulayabildiğini söyler.',
      },
    ],
    commandsTitle: 'Sunucu komutları',
    commandsNote:
      'vpn.example.com yerine sunucunun alan adını veya herkese açık IP’sini yaz. Bir betiği root olarak çalıştırmadan önce incele: paket düz metindir ve açılmadan önce SHA-256 özeti doğrulanır.',
    safetyTitle: 'Başlamadan önce',
    safety:
      'Sunucuyu işleten taraf trafiğinin hangi adreslere gittiğini görebilir (HTTPS içeriğini göremez). Bu yüzden bu uygulama en iyi senin işlettiğin bir sunucuyla çalışır.',
  },
  protection: {
    title: 'Koruma ve Doğrulama',
    subtitle: 'Ölçülen her şey, olduğu gibi',
    sectionProof: 'Bağlantı kanıtı',
    sectionNetwork: 'Ağ ve DNS',
    sectionTech: 'Teknik bilgiler',
    intro:
      'Burada yalnızca ölçülen değerler gösterilir. Doğrulanamayan her şey açıkça “doğrulanmadı” olarak işaretlenir.',
    tunnel: 'Sistem tüneli',
    handshake: 'Son el sıkışma',
    probe: 'Tünel içi doğrulama',
    serverEgress: 'Sunucunun bildirdiği çıkış IP’si',
    rtt: 'Tünel gecikmesi (ölçülen)',
    traffic: 'Tünel trafiği (bu oturum)',
    ipv6: 'IPv6 davranışı',
    dns: 'DNS sunucuları',
    alwaysOn: 'Her zaman açık VPN (sistem)',
    lockdown: 'VPN olmadan bağlantıları engelle (sistem)',
    backend: 'WireGuard sürümü',
    transport: 'Bağlantı yöntemi',
    notVerified: 'Doğrulanmadı',
    pass: 'Geçti',
    fail: 'Başarısız',
    unknown: 'Bilinmiyor',
    on: 'Açık',
    off: 'Kapalı',
    never: 'Henüz yok',
    secondsAgo: (s: number) => `${s} sn önce`,
    minutesAgo: (m: number) => `${m} dk önce`,
    killSwitchTitle: 'Kill switch hakkında dürüst not',
    killSwitchAndroid:
      'Android’de tünel düştüğünde trafiği engellemenin tek güvenilir yolu sistemdeki “Her zaman açık VPN” ve “VPN olmadan bağlantıları engelle” seçenekleridir. Uygulama bunları kendisi açamaz; aşağıdaki düğmeyle ayarlara gidebilirsin.',
    killSwitchIos:
      'iOS’ta tünel düştüğünde koruma davranışı sistem tarafından yönetilir ve henüz bu uygulamada gerçek cihazda doğrulanmamıştır.',
    egressNote:
      'Not: Çıkış IP’si sunucunun kendi bildirdiği değerdir. Bağımsız bir dış ölçüm noktası sonraki sürümde eklenecek.',
    notConnected: 'Doğrulama için önce bağlan.',
  },
  settings: {
    title: 'Ayarlar',
    privacy: 'Gizlilik özeti',
    privacyReview: 'Gizlilik özetini yeniden göster',
    noTelemetryTitle: 'Takip yok',
    dataLocationTitle: 'Anahtarlar bu cihazda',
    version: 'Sürüm',
    noTelemetry:
      'Bu uygulama reklam, analitik veya hata raporlama SDK’sı içermez. Hiçbir kullanım verisi gönderilmez.',
    dataLocation:
      'Profiller ve şifreli anahtarlar yalnızca bu cihazda saklanır ve sistem yedeklerine dahil edilmez.',
    sectionAbout: 'Hakkında',
    licenses: 'Açık kaynak lisansları',
    privacyPolicy: 'Gizlilik politikası',
    serverGuide: 'Sunucu kurulum rehberi',
  },
  licenses: {
    title: 'Açık kaynak lisansları',
    subtitle: 'Sentinel bu projelerin üzerine kurulu',
    intro: 'Lisans metninin tamamını okumak için bir bileşene dokun.',
    usedFor: 'Kullanım',
  },
  privacyPolicy: {
    title: 'Gizlilik politikası',
    subtitle: 'Kısa ve doğru',
  },
  onboarding: {
    title: 'Başlamadan önce',
    subtitle: 'Bir dakikada, abartısız',
    lead: 'Sentinel sadece ölçebildiği şeyi iddia eder. Neyi koruyup neyi korumadığını en baştan söylüyoruz.',
    points: [
      {
        title: 'VPN neyi korur?',
        body: 'Bağlıyken cihazının internet trafiği şifreli bir WireGuard tüneliyle senin seçtiğin sunucuya gider. Yerel ağdaki (ör. kafe Wi-Fi’ı) kişiler ve internet sağlayıcın trafiğinin içeriğini ve hedeflerini göremez.',
      },
      {
        title: 'Sunucu operatörü neyi görebilir?',
        body: 'Sunucuyu işleten taraf, trafiğinin hangi adreslere gittiğini teknik olarak görebilir (HTTPS içeriğini göremez). Bu yüzden yalnızca güvendiğin bir sunucu kullan.',
      },
      {
        title: 'Hangi veriler tutulur?',
        body: 'Uygulama hiçbir kullanım verisi göndermez. Sunucu tarafında WireGuard, bağlı cihazın son IP adresini bellekte tutar; Sentinel sunucu betikleri trafik ve DNS kaydı tutmayacak şekilde yapılandırılır.',
      },
      {
        title: 'VPN neyi korumaz?',
        body: 'Çerezler, oturum açtığın hesaplar, kötü amaçlı yazılımlar ve ele geçirilmiş bir cihaz VPN ile korunmaz.',
      },
      {
        title: 'Nasıl kapatırım?',
        body: 'Ana sayfadaki “Bağlantıyı Kes” düğmesiyle veya sistemin VPN ayarlarından istediğin an kapatabilirsin.',
      },
    ],
  },
  wifiGuard: {
    title: 'Güvenilmeyen Wi-Fi uyarısı',
    body:
      'VPN kapalıyken şifresiz (açık) bir Wi-Fi ağına bağlanırsan bildirim gösterir; tek dokunuşla korumayı açabilirsin. Uygulama kapalıyken de çalışır. Yalnızca ağın şifreleme türüne bakılır; ağ adı ve konum okunmaz.',
    unsupported: 'Android 12 ve üstünde kullanılabilir.',
    notificationsOff: 'Bildirim izni kapalı; uyarı gösterilemez.',
    openNotificationSettings: 'Bildirim ayarlarını aç',
  },
  history: {
    title: 'Koruma geçmişi',
    subtitle: 'Yalnızca bu cihazda, 7 gün',
    entry: 'Koruma geçmişi',
    intro:
      'Ne zaman korunduğunu, bağlantının ne zaman ve neden kesildiğini gösterir. Yalnızca bu cihazda tutulur, 7 gün sonra silinir, hiçbir yere gönderilmez. Ziyaret ettiğin adresler asla kaydedilmez.',
    unsupported: 'Koruma geçmişi bu platformda henüz yok.',
    last24h: 'Son 24 saat',
    protectedTime: 'Korunma süresi',
    drops: 'Dışarıdan kesilme',
    verificationLosses: 'Doğrulama kaybı',
    transportsUsed: 'Kullanılan yöntemler',
    gaps: (n: number) =>
      `${n} oturumun bitişi görülemedi (uygulama kapatılmış ya da telefon yeniden başlamış); bu süreler korunma süresine eklenmedi.`,
    empty: 'Henüz kayıt yok.',
    deletedProfile: 'silinmiş profil',
    record: 'Geçmişi kaydet',
    recordNote: 'Kapatınca mevcut kayıtlar da silinir.',
    clear: 'Geçmişi sil',
    clearTitle: 'Geçmiş silinsin mi?',
    clearBody: 'Bu cihazdaki tüm koruma geçmişi silinir.',
    events: {
      up: 'Tünel açıldı',
      verified: 'Bağlantı doğrulandı',
      unverified: 'Doğrulama kayboldu',
      down_user: 'Bağlantıyı kestin',
      down_external: 'Tünel dışarıdan kapatıldı',
      connect_failed: 'Bağlanılamadı',
      app_start: 'Uygulama başlatıldı',
      always_on: 'Sistem korumayı başlattı (Her zaman açık)',
    },
  },
  audit: {
    title: 'Güvenlik denetimi',
    subtitle: 'VPN’i sessizce delen ayarları bulur',
    entry: 'Güvenlik denetimi',
    intro:
      'Hiçbir dış servise sorulmaz: her şey telefonun kendi yönlendirme tablosundan, VPN ağının DNS ayarlarından ve sistem ayarlarından okunur. Okunamayan şey "bilinmiyor" olarak gösterilir, geçti sayılmaz.',
    run: 'Denetle',
    rerun: 'Tekrar denetle',
    scoreNote: 'Yalnızca gerçekten ölçülen kontroller geçti sayılır.',
    verdict: {
      pass: 'Her şey yerinde',
      warn: 'İyileştirilebilir',
      fail: 'Koruma açığı var',
      unknown: 'Bazı şeyler okunamadı',
      manual: 'Kontrol etmen gereken ayar var',
    },
    status: { pass: 'Geçti', warn: 'Dikkat', fail: 'Sorun', unknown: 'Bilinmiyor', manual: 'Elle kontrol et' },
    checks: {
      tunnel: 'Tünel ve doğrulama',
      ipv4Route: 'IPv4 trafiği',
      ipv6Route: 'IPv6 sızıntısı',
      dns: 'DNS sızıntısı',
      privateDns: 'Özel DNS (Android)',
      killSwitch: 'Kill switch',
      battery: 'Pil optimizasyonu',
      autostart: 'Otomatik başlatma (üretici)',
      wifi: 'Bu Wi-Fi ağı',
    },
    reasons: {
      tunnel: {
        verified: 'Tünel sistemin varsayılan ağı ve sunucu trafiğin tünelden geldiğini doğruladı.',
        down: 'VPN bağlı değil; trafiğin korunmuyor.',
        notDefault: 'Tünel açık ama sistem trafiği başka bir ağdan gönderiyor.',
        notVerified: 'Tünel açık ama tünel içi doğrulama henüz geçmedi.',
      },
      ipv4Route: {
        full: 'Tüm IPv4 trafiği tünele yönlendiriliyor.',
        leak: 'Varsayılan IPv4 rotası tünelde değil: trafiğin bir kısmı VPN dışından gidebilir.',
        tunnelDown: 'Tünel kapalıyken ölçülemez.',
        unreadable: 'Rota tablosu okunamadı.',
      },
      ipv6Route: {
        full: 'IPv6 da tünele alınıyor; ağın IPv6 desteklese bile VPN dışına çıkamaz.',
        leak: 'IPv6 tünele alınmıyor: IPv6 destekleyen ağlarda trafik VPN dışından gidebilir.',
        tunnelDown: 'Tünel kapalıyken ölçülemez.',
        unreadable: 'Rota tablosu okunamadı.',
      },
      dns: {
        tunnel: 'DNS sorguları yalnızca tünel içindeki sunucu çözümleyicisine gidiyor.',
        foreign: 'VPN ağı, sunucunun dışında bir DNS sunucusu kullanıyor.',
        none: 'VPN ağında DNS sunucusu yok; sorgular başka yoldan gidebilir.',
        tunnelDown: 'Tünel kapalıyken ölçülemez.',
        unreadable: 'DNS ayarı okunamadı.',
      },
      privateDns: {
        off: 'Özel DNS kapalı; sorgular sunucunun çözümleyicisine gider.',
        opportunistic: 'Otomatik mod: sorgular yine tünel içinden sunucunun çözümleyicisine gider.',
        strict: 'Özel DNS belirli bir sağlayıcıya ayarlı: sorgular tünelden geçer ama sunucunun çözümleyicisi devre dışı kalır ve o sağlayıcı her alan adını görür. "Otomatik" veya "Kapalı" yap.',
        unreadable: 'Okunamadı.',
      },
      killSwitch: {
        on: 'Her zaman açık VPN ve "VPN olmadan bağlantıları engelle" açık: tünel düşerse trafik durur.',
        noLockdown: 'Her zaman açık VPN açık ama engelleme kapalı: tünel düşerse trafik VPN dışından akar.',
        off: 'Tünel düşerse trafik VPN olmadan devam eder. Sistem VPN ayarlarından ikisini de aç.',
        unknown: 'Sistem bunu yalnızca tünel açıkken bildirir. Ayarlardan kontrol et.',
      },
      battery: {
        unrestricted: 'Uygulama pil optimizasyonundan muaf; sistem tüneli kapatmaz.',
        optimized: 'Pil optimizasyonu, ekran kapalıyken tüneli durdurabilir. Sentinel için "Kısıtlama yok" seç.',
        unknown: 'Okunamadı.',
      },
      autostart: {
        vendor: 'Bu üreticinin pil yöneticisi, otomatik başlatma izni olmayan uygulamaları kapatabilir. Sentinel için "Otomatik başlat"ı aç (sistem bunu uygulamalara göstermez).',
      },
      wifi: {
        secure: 'Bu Wi-Fi şifreli.',
        insecure: 'Bu Wi-Fi şifresiz: aynı ağdaki herkes trafiğini görebilir. Korumayı aç.',
        insecureProtected: 'Bu Wi-Fi şifresiz, ama trafiğin doğrulanmış tünelden geçiyor.',
        unknown: 'Wi-Fi şifreleme türü okunamadı (Android 12 ve üstü gerekir).',
      },
    } as Record<string, Record<string, string>>,
    fixes: {
      connect: 'Bağlan',
      openVpnSettings: 'VPN ayarlarını aç',
      openBatterySettings: 'Pil ayarlarını aç',
      openPrivateDnsSettings: 'Ağ ayarlarını aç',
      openAutostartSettings: 'Otomatik başlatma ayarı',
    },
  },
  doctor: {
    title: 'Bağlantı Doktoru',
    subtitle: 'Sorunu adım adım bulur, ne yapman gerektiğini söyler',
    entry: 'Sorun mu var? Bağlantı Doktoru',
    run: 'Teşhisi başlat',
    rerun: 'Tekrar incele',
    intro:
      'Doktor yalnızca telefonun ve tünelin gerçekten ölçebildiği şeylere bakar. Ölçemediğini "kontrol edilmedi" olarak gösterir.',
    allGoodTitle: 'Her şey yolunda',
    allGoodBody: 'Ölçülebilen her kontrol geçti.',
    problemTitle: 'Bulunan sorun',
    checksTitle: 'Kontroller',
    notChecked: 'Kontrol edilmedi',
    checkTitles: {
      profile: 'Sunucu profili',
      network: 'İnternet bağlantısı',
      captivePortal: 'Wi-Fi giriş sayfası',
      otherVpn: 'Başka VPN uygulaması',
      permission: 'VPN izni',
      tunnel: 'Tünel',
      handshake: 'Sunucu yanıtı (el sıkışma)',
      probe: 'Tünel içi doğrulama',
    } satisfies Record<DoctorCheckId, string>,
    reasons: {
      profile: { ok: 'Bir sunucu profili hazır.', missing: 'Hazır bir sunucu profili yok. Önce sunucu ekle.' },
      network: {
        wifi: 'Wi-Fi bağlı ve internete erişiyor.',
        cellular: 'Mobil veri bağlı ve internete erişiyor.',
        ethernet: 'Ağ bağlı ve internete erişiyor.',
        other: 'Ağ bağlı ve internete erişiyor.',
        offline: 'Telefon hiçbir ağa bağlı değil. Wi-Fi veya mobil veriyi aç.',
        notValidated: 'Ağ var ama sistem internete erişildiğini doğrulayamadı. Modemi veya mobil veriyi kontrol et.',
        unknown: 'Ağ durumu okunamadı.',
      },
      captivePortal: {
        present:
          'Bu Wi-Fi bir giriş sayfası istiyor (otel, kafe, havalimanı). Bildirimdeki "Ağda oturum aç" uyarısına dokunup giriş yap, sonra tekrar bağlan.',
        none: 'Giriş sayfası (captive portal) yok.',
      },
      otherVpn: {
        active:
          'Başka bir VPN uygulaması etkin. Aynı anda yalnızca bir VPN çalışabilir: onu kapat veya sistem ayarlarında Sentinel’i seç.',
        none: 'Başka bir VPN uygulaması etkin değil.',
      },
      permission: {
        granted: 'VPN izni verilmiş.',
        missing: 'VPN izni yok. Bağlan’a dokununca sistem izin isteyecek.',
        unknown: 'İzin durumu okunamadı.',
      },
      tunnel: { up: 'Tünel açık.', connecting: 'Tünel kuruluyor.', down: 'Tünel kapalı.' },
      handshake: {
        fresh: 'Sunucuyla güncel el sıkışma var.',
        waiting: 'Sunucunun yanıtı bekleniyor.',
        never:
          'Sunucu hiç yanıt vermedi. Bu ağ VPN trafiğini (UDP) engelliyor olabilir ya da sunucu kapalı. Başka bir ağda (ör. mobil veri) dene.',
        neverStealth:
          'Sunucu hiç yanıt vermedi; bu ağ normal VPN trafiğini engelliyor olabilir. Erişim engeli modunu açıp tekrar dene.',
        stale: 'Son el sıkışma 3 dakikadan eski: ağ değişti veya sunucuya ulaşılamıyor.',
        tunnelDown: 'Tünel kapalı olduğu için kontrol edilmedi.',
      },
      probe: {
        ok: 'Sunucu, trafiğinin tünelden geldiğini doğruladı.',
        unreachable: 'Tünel içi doğrulama noktasına ulaşılamadı; sunucuya giden yol kesik olabilir.',
        mismatch: 'Doğrulama yanıtı beklenen adresle eşleşmedi. Bağlantıyı güvenilir sayma.',
        notOffered: 'Bu sunucu doğrulama noktası sunmuyor.',
        notRun: 'Doğrulama henüz çalışmadı.',
        tunnelDown: 'Tünel kapalı olduğu için kontrol edilmedi.',
      },
    } as Record<DoctorCheckId, Record<string, string>>,
    fixes: {
      addServer: 'Sunucu ekle',
      connect: 'Bağlan',
      reconnect: 'Yeniden bağlan',
      enableStealth: 'Erişim engeli modunu aç',
      openVpnSettings: 'Sistem VPN ayarlarını aç',
      loginToWifi: '',
    } satisfies Record<DoctorFix, string>,
  },
  units: {
    bytes: (n: number) => {
      if (n < 1024) {
        return `${n} B`;
      }
      if (n < 1024 * 1024) {
        return `${(n / 1024).toFixed(1)} KB`;
      }
      if (n < 1024 * 1024 * 1024) {
        return `${(n / (1024 * 1024)).toFixed(1)} MB`;
      }
      return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    },
    ms: (n: number) => `${Math.round(n)} ms`,
    hoursMinutes: (h: number, m: string) => `${h} sa ${m} dk`,
    minutesSeconds: (m: number, s: string) => `${m} dk ${s} sn`,
    seconds: (s: number) => `${s} sn`,
    ago: (d: string) => `${d} önce`,
  },
};

export type Strings = typeof tr;
