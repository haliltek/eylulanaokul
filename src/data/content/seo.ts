/**
 * SEO varsayılanları. Her sayfanın "seo" alanı Sayfa Editörü'nün en altında düzenlenir;
 * "Genel SEO Ayarları" tüm siteye uygulanır (boş bırakılan sayfa alanları buradan tamamlanır).
 */
export interface PageSeo {
  title: string;
  description: string;
  keywords: string[];
  ogImage: string;
  noindex: boolean;
}

const seo = (title: string, description: string, keywords: string[]): PageSeo => ({ title, description, keywords, ogImage: '', noindex: false });

export const seoGlobalContent = {
  siteName: 'Eylül Çocuk Akademisi Anaokulu',
  siteUrl: 'https://eylulanaokulu.com.tr',
  titleTemplate: '%s | Eylül Çocuk Akademisi',
  defaultTitle: 'Eylül Çocuk Akademisi Anaokulu | Güvenle Bugüne, Umutla Yarına',
  defaultDescription:
    'Eylül Çocuk Akademisi; 3-6 yaş sınıfları, Bütünleştirilmiş Eğitim Modeli (BEM), All Day English tam gün İngilizce, zengin etkinlik dünyası ve doğal beslenme anlayışıyla çocukları geleceğe hazırlar.',
  keywords: ['Kars anaokulu', 'Kars kreş', 'Eylül Çocuk Akademisi', 'okul öncesi eğitim', 'özel anaokulu Kars'],
  ogImage: '/images/home-hero.png',
  /** Google arama sonuçlarındaki kurum logosu (kare, en az 112x112 piksel) */
  logoImage: '/images/logo-original.jpg',
  /** Google etiket kimlikleri: Google Ads (AW-…), Analytics (G-…), Tag Manager (GTM-…) */
  googleTagIds: ['GTM-MCWWRR88', 'AW-625845988'],
  /** Meta (Facebook/Instagram) Pixel kimlikleri */
  metaPixelIds: ['446213893986683'],
  googleVerification: '',
  bingVerification: '',
  yandexVerification: '',
  allowIndexing: true,
};

export const PAGE_SEO = {
  home: seo(
    'Eylül Çocuk Akademisi Anaokulu | Güvenle Bugüne, Umutla Yarına',
    'Kars Eylül Çocuk Akademisi: 3-6 yaş sınıfları, BEM eğitim modeli, tam gün İngilizce, zengin etkinlikler ve doğal beslenmeyle çocuklarınızı geleceğe hazırlar.',
    ['Kars anaokulu', 'Kars kreş', 'özel anaokulu Kars', 'Eylül Çocuk Akademisi'],
  ),
  about: seo(
    'Hakkımızda | Eylül Çocuk Akademisi Anaokulu',
    '12 yıllık deneyimimiz, eğitim kadromuz ve sevgi, ilgi, özen değerlerimizle çocuklarımızın özgürce keşfettiği güvenli bir eğitim yuvası sunuyoruz.',
    ['Eylül Çocuk Akademisi hakkında', 'Kars anaokulu', 'okul öncesi eğitim kadrosu'],
  ),
  campus: seo(
    'Okulumuz & Kampüsümüz | Eylül Çocuk Akademisi Anaokulu',
    'Aydınlık sınıflarımız, masal ve oyun köşemiz, sanat alanımız, doğal çim bahçemiz ve tanıtım videolarıyla Eylül Çocuk Akademisi\'ni yakından tanıyın.',
    ['Kars anaokulu kampüs', 'anaokulu sınıfları', 'anaokulu bahçesi'],
  ),
  bem: seo(
    'Bütünleştirilmiş Eğitim Modeli (BEM) | Eylül Çocuk Akademisi',
    'Sosyal-duygusal, dil, bilişsel, sanat ve yaratıcılık, fiziksel ve değerler eğitimi olmak üzere altı alanda çocuğunuzun çok yönlü gelişimini destekleyen modelimiz.',
    ['BEM eğitim modeli', 'bütünleştirilmiş eğitim', 'okul öncesi eğitim modeli'],
  ),
  english: seo(
    'All Day English - Tam Gün İngilizce | Eylül Çocuk Akademisi',
    'Gün boyu doğal akışta İngilizce: şarkılar, masallar, drama ve günlük iletişimle çocuklar yabancı dili doğal bir şekilde benimser.',
    ['anaokulu İngilizce', 'tam gün İngilizce', 'okul öncesi İngilizce Kars'],
  ),
  activities: seo(
    'Etkinlikler & Branş Dersleri | Eylül Çocuk Akademisi',
    'Piyano, resim, jimnastik, satranç, fen ve doğa, drama, müzik, kodlama ve değerler eğitimi etkinlikleriyle zengin bir okul öncesi programı.',
    ['anaokulu etkinlikleri', 'branş dersleri', 'okul öncesi etkinlik Kars'],
  ),
  nutrition: seo(
    'Doğal ve Dengeli Beslenme & Haftalık Menü | Eylül Çocuk Akademisi',
    'Okulumuzda hazır gıda kullanılmaz. Diyetisyen onaylı, her sabah taze pişirilen haftalık yemek menümüzü ve doğal beslenme ilkelerimizi inceleyin.',
    ['anaokulu yemek menüsü', 'çocuk beslenmesi', 'haftalık yemek listesi'],
  ),
  parents: seo(
    'Velilerimiz İçin | Eylül Çocuk Akademisi Anaokulu',
    'Duyurular, etkinlik takvimi, ders programı, yemek menüsü ve okul-aile iletişimi: Eylül Çocuk Akademisi velileri için bilgi rehberi.',
    ['veli rehberi', 'okul aile iletişimi', 'anaokulu duyurular'],
  ),
  enrollment: seo(
    'Kayıt ve Başvuru | Eylül Çocuk Akademisi Anaokulu',
    'Eylül Çocuk Akademisi 2026 - 2027 dönemi ön kayıtları başladı. Kayıt adımları, okul ziyareti planlama ve ön başvuru formu bu sayfada.',
    ['anaokulu kayıt', 'Kars anaokulu kayıt', 'ön kayıt 2026-2027'],
  ),
  contact: seo(
    'İletişim & Randevu | Eylül Çocuk Akademisi Anaokulu',
    'Eylül Çocuk Akademisi Kars adresi, telefon numarası, yol tarifi ve okul yönetimine doğrudan ulaşabileceğiniz iletişim ve randevu formu.',
    ['Eylül Çocuk Akademisi iletişim', 'Kars anaokulu adres', 'okul ziyareti randevu'],
  ),
  videos: seo(
    'Etkinlik Videoları | Eylül Çocuk Akademisi',
    'Eylül Çocuk Akademisi öğrencilerinin müzik, sanat, drama, jimnastik ve İngilizce etkinliklerinden okulda çekilmiş videoları izleyin.',
    ['anaokulu etkinlik videoları', 'okul öncesi etkinlik'],
  ),
  schedule: seo(
    'Ders Programı | Eylül Çocuk Akademisi',
    'Eylül Çocuk Akademisi 3, 4 ve 5 yaş gruplarının haftalık ders programı: etkinlikler, İngilizce, branş dersleri ve gelişim çalışmaları.',
    ['anaokulu ders programı', 'haftalık ders programı'],
  ),
  meals: seo(
    'Aylık Yemek Listesi | Eylül Çocuk Akademisi',
    'Eylül Çocuk Akademisi aylık yemek listesi: diyetisyen onaylı, her gün taze pişirilen, hazır gıda içermeyen kahvaltı, öğle ve ikindi menüleri.',
    ['anaokulu aylık yemek listesi', 'çocuk menüsü'],
  ),
  blogPage: seo(
    'Eğitim & Ebeveynlik Blogu | Eylül Çocuk Akademisi',
    'Okul öncesi eğitim, BEM yaklaşımı, erken yaşta İngilizce, beslenme ve çocuk gelişimi üzerine Eylül Çocuk Akademisi\'nden ailelere rehber yazılar.',
    ['okul öncesi eğitim blog', 'çocuk gelişimi', 'ebeveynlik rehberi'],
  ),
  thanks: { ...seo('Teşekkürler | Eylül Çocuk Akademisi', 'Talebiniz bize ulaştı.', []), noindex: true },
  kvkk: seo(
    'KVKK Aydınlatma Metni | Eylül Çocuk Akademisi',
    'Eylül Çocuk Akademisi web sitesi formları ve ziyaretleri kapsamında işlenen kişisel veriler, işleme amaçları, hukuki sebepler ve KVKK kapsamındaki haklarınız.',
    [],
  ),
  privacy: seo(
    'Gizlilik Politikası | Eylül Çocuk Akademisi',
    'Eylül Çocuk Akademisi web sitesinde hangi bilgilerin toplandığı, nasıl kullanıldığı, korunduğu ve üçüncü taraf ölçüm hizmetleri hakkında bilgilendirme.',
    [],
  ),
  cookies: seo(
    'Çerez Politikası | Eylül Çocuk Akademisi',
    'Eylül Çocuk Akademisi web sitesinde kullanılan zorunlu, analitik ve reklam çerezleri ile benzeri teknolojiler ve bunları nasıl yönetebileceğiniz hakkında bilgi.',
    [],
  ),
  portal: { ...seo('Veli Portalı | Eylül Çocuk Akademisi', 'Eylül Çocuk Akademisi veli portalı çalışma aşamasındadır. Portal kullanıma açıldığında velilerimize ayrıca bilgilendirme yapılacaktır.', []), noindex: true },
};
