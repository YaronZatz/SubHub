import { fr } from './copy/fr/legal';
import { ru } from './copy/ru/legal';

// Copy for the legal pages (/privacy, /data-deletion, /data-deletion-instructions)
// and the 404 page. Never mix languages: Hebrew strings use Hebrew words only.
// Only "SubHub", email addresses and URLs stay in Latin script.
// The English text is the binding version; the Hebrew pages say so via
// `translationNotice`. When changing a legal commitment, change both languages.

/** Date the legal pages were last revised (shown as month + year). */
export const LEGAL_LAST_UPDATED = new Date(Date.UTC(2026, 11, 22));

function localeFor(language: string): string {
  return ['he', 'fr', 'ru'].includes(language) ? language : 'en';
}

/** "February 2026" / "פברואר 2026". UTC so server and client render the same text. */
export function formatMonthYear(date: Date, language: string): string {
  return new Intl.DateTimeFormat(localeFor(language), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

/** "17 October 2026" / "17 באוקטובר 2026". UTC so server and client render the same text. */
export function formatFullDate(date: Date, language: string): string {
  return new Intl.DateTimeFormat(localeFor(language), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

interface PolicySection {
  /** 'cookies' marks the section that shows the "Change cookie choice" button. */
  id?: string;
  title: string;
  items: { label: string; text: string }[];
}

const en = {
  homeAriaLabel: 'SubHub home',
  /** Shown only on translated pages; empty in English. */
  translationNotice: '',

  privacy: {
    documentTitle: 'Privacy Policy · SubHub',
    title: 'Privacy Policy',
    lastUpdated: (date: string) => `Last updated: ${date}`,
    intro:
      'SubHub ("we", "us", or "our") operates a short-term rental listing platform. This Privacy Policy explains what personal information we collect, how we use it, and your rights regarding your data. By using SubHub you agree to the practices described here.',
    sections: [
      {
        title: '1. Information We Collect',
        items: [
          { label: 'Account information', text: 'When you sign in with Google or Facebook we receive your name, email address and profile photo from that provider. When you sign in with Apple we receive your name and your email address, or a private relay address if you choose to hide it. When you sign up with an email address and password, we store your name and email address; your password is handled by Firebase Authentication and we never see it.' },
          { label: 'Listing content', text: 'Text, photos, price, dates and location you submit when posting a sublet listing, stored with your account ID and your display name. Posted listings are public, including your display name and any contact details you write in them.' },
          { label: 'Saved listings', text: 'Listings you save are stored with your account ID so you can find them again.' },
          { label: 'Saved searches and alert requests', text: 'If you join the listing alerts early list, we store the search you chose (city, area, place type, price range, dates, bedrooms and any search text) with your account ID, so we can tell you when alerts launch and later send the alerts you ask for. Your email address is not copied into it; it stays with your sign-in account.' },
          { label: 'Usage data (only with your consent)', text: 'If you accept analytics cookies, Google Analytics records pages viewed and interactions such as opening a listing, opening the original post, contacting a poster, opening the alerts sheet or joining the alerts list. We never send names, email addresses or search text to Google Analytics.' },
          { label: 'Device and log data', text: 'Our hosting provider records server logs with your IP address, browser type, the page requested and the time.' },
        ],
      },
      {
        title: '2. Posts We List from Facebook Groups',
        items: [
          { label: 'Source', text: 'SubHub shows sublet offers that people post in public Facebook groups for sublets. A scraping service, Apify, collects new posts from these groups for us without logging in to Facebook, so it can only read what anyone can see without an account. We do not use the Facebook API, and we do not read private messages or profiles.' },
          { label: 'What we store', text: 'For each post: the full text, any phone numbers written in it, the photos, the link to the post, the group name and the time it was collected. From the text, Google Gemini works out the price, dates, rooms, place type and location (city, area, street and house number when given), and writes a short title and summary. If the scraping service passes on the poster\'s name, we store it with the post. We do not store Facebook profile links or Facebook user IDs. The full text, phone numbers and poster\'s name are kept in a separate part of our database that only our server can read.' },
          { label: 'Who can see it', text: 'Listing pages show the title, summary, photos, price, dates, area and a link to the original post. The full post text, phone numbers and poster\'s name are not shown on SubHub and cannot be read through its public interface; only our server can read them.' },
          { label: 'Why', text: 'To bring sublet offers from many groups into one searchable map, and to spot the same offer posted more than once (we compare the text, the poster and phone numbers).' },
          { label: 'How long', text: 'We do not yet delete posts automatically. A listing stops being shown when its end date has passed, but the stored post, its photos and internal processing records that contain its text are kept with no fixed end date, until we remove them.' },
          { label: 'Removal without an account', text: 'If a post of yours is listed on SubHub and you want it removed, email us at the address under "Contact Us" with the link to the SubHub listing or to your Facebook post. You do not need a SubHub account. We remove the listing, the stored post and its reposts, the photos and the processing records, usually within 30 days. We also keep a coded fingerprint of the post\'s link and ID (not the link itself), so later scans skip it. A new post, even with the same text, has a new link; tell us and we will remove it too.' },
        ],
      },
      {
        title: '3. How We Use Your Information',
        items: [
          { label: 'Provide the service', text: 'Display listings, including the ones you post, and let you browse, save and search them.' },
          { label: 'Authentication', text: 'Verify your identity and maintain your login session.' },
          { label: 'Replies', text: 'Answer messages you send us.' },
          { label: 'Listing alerts', text: 'Use your saved searches to tell you when listing alerts launch, and to send the alerts you ask for once they do.' },
          { label: 'Improvement', text: 'With your consent, analyse usage patterns to fix bugs and improve features.' },
          { label: 'Legal compliance', text: 'Meet obligations under applicable law and respond to lawful requests.' },
        ],
      },
      {
        title: '4. Third-Party Services',
        items: [
          { label: 'Firebase and Google Cloud (Google)', text: 'Sign-in, database, photo storage, hosting and server logs. Our database is stored in the United States. See policies.google.com/privacy.' },
          { label: 'Google Sign-In', text: 'Optional sign-in method. See policies.google.com/privacy.' },
          { label: 'Sign in with Apple', text: 'Optional sign-in method. Apple sends us your name and your email address or a private relay address. See apple.com/legal/privacy.' },
          { label: 'Facebook Login', text: 'Optional sign-in method. We receive your name, email address and profile photo. See facebook.com/policy.php.' },
          { label: 'Google Gemini (Google)', text: 'We send the text of collected Facebook posts to Google\'s Gemini API to work out listing details and write titles and summaries, and we send listing summaries to it for translation. Photos and anything about visitors or account holders are not sent.' },
          { label: 'Google Maps Platform (Google)', text: 'Maps on SubHub are Google Maps: your browser loads them from Google, which receives your IP address and the map area you view. To place collected posts on the map, our server sends the location written in the post (street, area, city) to the Google Geocoding API.' },
          { label: 'OpenStreetMap Nominatim', text: 'When you post a listing, your browser sends the address you typed to the OpenStreetMap Nominatim service to find it on the map. See osmfoundation.org/wiki/Privacy_Policy.' },
          { label: 'Google Analytics (Google)', text: 'Measures how SubHub is used, only after you accept analytics cookies. Google processes this data as our service provider; see policies.google.com/privacy. You can switch it off at any time under "Cookie settings".' },
          { label: 'Apify', text: 'Collects posts from public Facebook groups for us (see section 2), without logging in to Facebook. We tell Apify which groups to read; we send it no data about our users and no Facebook login details.' },
          { label: 'Exchange rates and flag images', text: 'Your browser loads currency exchange rates from exchangerate-api.com and flag images from flagcdn.com. These services receive your IP address.' },
        ],
      },
      {
        title: '5. Data Sharing',
        items: [
          { label: 'We do not sell your data', text: 'We never sell or rent your personal information to third parties.' },
          { label: 'Service providers', text: 'We share data only with the service providers listed above, and only what each needs to do its part.' },
          { label: 'Legal requirements', text: 'We may disclose information if required by law, court order, or to protect the rights and safety of users.' },
        ],
      },
      {
        title: '6. Data Retention',
        items: [
          { label: 'Accounts', text: 'We keep your account data until you delete your account or ask us to.' },
          { label: 'Listings you post', text: 'Kept until you delete them or your account is deleted. Deleting your account deletes them and their photos.' },
          { label: 'Saved listings, saved searches and alert requests', text: 'Kept until you remove them or your account is deleted. Deleting your account deletes them.' },
          { label: 'Posts collected from Facebook', text: 'Kept with no fixed end date at present; see section 2.' },
          { label: 'Analytics data', text: 'Kept by Google Analytics for no more than 14 months, then deleted automatically.' },
          { label: 'Server logs', text: 'Deleted automatically after 30 days.' },
        ],
      },
      {
        title: '7. Your Rights',
        items: [
          { label: 'Access', text: 'You may request a copy of the personal data we hold about you.' },
          { label: 'Correction', text: 'You can edit listings you posted on SubHub. To correct your name or email address, contact us.' },
          { label: 'Deletion', text: 'You may request deletion of your account and all associated data at any time. If you signed in with Facebook, removing SubHub in your Facebook settings also asks us to delete it.' },
          { label: 'Portability', text: 'You may request your data in a structured, machine-readable format.' },
          { label: 'Withdraw consent', text: 'You can change your analytics choice at any time under "Cookie settings". Declining switches analytics off and deletes the Google Analytics cookies and the stored last-visit time from your browser.' },
        ],
      },
      {
        id: 'cookies',
        title: '8. Cookies and Local Storage',
        items: [
          { label: 'Essential (always on)', text: 'Your sign-in session, your language, currency and cookie choices, and whether you joined the alerts early list are stored in your browser so the site works the way you set it.' },
          { label: 'Consent first', text: 'On your first visit we ask whether you accept analytics cookies. Until you accept, no analytics script is loaded, no analytics cookie is set and no usage event is sent. Your choice is remembered in your browser.' },
          { label: 'Analytics cookies (optional)', text: 'Only if you accept: Google Analytics sets first-party cookies named _ga and _ga_<ID> to tell visits apart. They expire after up to 2 years. Declining deletes them.' },
          { label: 'Last visit time (optional)', text: 'Only if you accept: we keep the time of your last visit in your browser\'s local storage to count return visits. Only a "return visit" event with the number of days since your last visit is sent. Declining deletes it.' },
          { label: 'No advertising cookies', text: 'We do not use advertising or cross-site tracking cookies.' },
        ],
      },
      {
        title: "9. Children's Privacy",
        items: [
          { label: 'Age requirement', text: 'SubHub is not directed at children under 13. We do not knowingly collect data from children. If you believe a child has provided us with personal data, contact us and we will delete it.' },
        ],
      },
      {
        title: '10. Security',
        items: [
          { label: 'Encryption', text: 'All data is transmitted over HTTPS/TLS.' },
          { label: 'Access controls', text: 'Only our server can create or change listings. Your saved listings and saved searches can be read only by you and by our server. Listing records are public; the full post text, phone numbers and poster names of collected posts are kept apart, where only our server can read them (see section 2).' },
          { label: 'Limitations', text: 'No system is perfectly secure. In the event of a breach we will notify affected users as required by law.' },
        ],
      },
      {
        title: '11. Changes to This Policy',
        items: [
          { label: 'Notification', text: 'We may update this policy from time to time. The "Last updated" date at the top of this page will reflect any changes. Continued use of SubHub after changes constitutes acceptance.' },
        ],
      },
    ] as PolicySection[],
    cookieSettingsButton: 'Change cookie choice',
    contactTitle: 'Contact Us',
    contactBody: 'For any privacy-related questions or to exercise your rights, contact us at:',
    contactMailSubject: 'Privacy Request',
    deletionLinkBefore: 'To delete your data, visit our ',
    deletionLinkText: 'Data Deletion Instructions',
    deletionLinkAfter: ' page.',
  },

  deletion: {
    documentTitle: 'Data Deletion · SubHub',
    title: 'Data Deletion',
    subtitle: 'SubHub · Facebook Data Removal',
    statusNotFound: 'Request not found',
    statusCompleted: 'Data deleted',
    statusFailed: 'Deletion failed. Please contact us.',
    statusPending: 'Deletion in progress',
    confirmationCodeLabel: 'Confirmation code:',
    requestedOn: (date: string) => `Requested: ${date}`,
    deletedTitle: 'What gets deleted',
    deletedItems: [
      'Your account and login credentials',
      'All sublet listings you posted, with their photos',
      'Your saved listings',
      'Your saved searches and alert requests',
    ],
    manualTitle: 'Request deletion manually',
    manualBodyBefore: 'To delete your SubHub data, send an email with the subject line',
    mailSubject: 'Data Deletion Request',
    manualBodyAfter: 'from the email address associated with your account:',
    manualTimeline: 'We will process your request within 30 days.',
    requiredByBefore: 'This page is required by ',
    requiredByLink: "Facebook's data deletion policy",
    requiredByAfter: '.',
  },

  instructions: {
    documentTitle: 'Data Deletion Instructions · SubHub',
    title: 'Data Deletion Instructions',
    subtitle: 'How to remove your SubHub account and all associated data from our systems.',
    stepsTitle: 'Step-by-step via Facebook',
    steps: [
      { title: 'Open Facebook Settings', body: 'On Facebook, go to Settings & Privacy → Settings → Security and Login → Apps and Websites.' },
      { title: 'Find SubHub', body: 'Locate SubHub in the list of apps connected to your Facebook account.' },
      { title: 'Remove the App', body: 'Click "Remove" next to SubHub. Facebook will automatically notify us to delete your data.' },
      { title: 'Confirmation', body: 'You will receive a confirmation code and a link to track your deletion request status.' },
    ],
    contactTitle: 'Prefer to contact us directly?',
    contactBodyBefore: 'Send an email with the subject line',
    mailSubject: 'Data Deletion Request',
    contactBodyAfter: 'from the address linked to your SubHub account. We will process it within 30 days.',
    deletedTitle: 'What gets deleted',
    deletedItems: [
      'Your SubHub account and login credentials, including the name, email address and photo received from Facebook',
      'All sublet listings you created, with their photos',
      'Your saved listings',
      'Your saved searches and alert requests',
    ],
    retainedTitle: 'What may be retained',
    retainedItems: [
      'Usage data in Google Analytics, if you accepted analytics cookies. It is tied to a browser cookie, not to your account, and Google deletes it within 14 months.',
      'Server logs, deleted automatically within 30 days.',
    ],
    processingTitle: 'Processing time',
    processingBodyBefore: 'Deletion requests triggered via Facebook are processed automatically and typically complete within minutes. Manual email requests are processed within ',
    processingBodyStrong: '30 days',
    processingBodyAfter: '.',
    trackQuestion: 'Have a confirmation code from a previous deletion request?',
    trackLink: 'Check deletion status',
    footer: (date: string) => `SubHub · Last updated ${date}`,
  },

  notFound: {
    title: 'Looks like this page moved out',
    body: 'The page you’re looking for doesn’t exist or may have been removed.',
    browse: 'Browse listings',
    home: 'Go home',
  },
};

export type LegalCopy = typeof en;

const he: LegalCopy = {
  homeAriaLabel: 'לדף הבית של SubHub',
  translationNotice: 'תרגום זה נועד לנוחיותכם. במקרה של סתירה, הנוסח האנגלי הוא הקובע.',

  privacy: {
    documentTitle: 'מדיניות פרטיות · SubHub',
    title: 'מדיניות פרטיות',
    lastUpdated: (date: string) => `עודכן לאחרונה: ${date}`,
    intro:
      'SubHub (״אנחנו״, ״אנו״ או ״שלנו״) מפעיל פלטפורמה לפרסום מודעות להשכרה לטווח קצר. מדיניות פרטיות זו מסבירה איזה מידע אישי אנו אוספים, כיצד אנו משתמשים בו ומהן הזכויות שלכם לגבי המידע שלכם. השימוש ב-SubHub מהווה הסכמה שלכם לנהלים המתוארים כאן.',
    sections: [
      {
        title: '1. המידע שאנו אוספים',
        items: [
          { label: 'פרטי חשבון', text: 'כשאתם מתחברים עם Google או פייסבוק, אנו מקבלים מאותו ספק את שמכם, את כתובת המייל שלכם ואת תמונת הפרופיל שלכם. כשאתם מתחברים עם Apple, אנו מקבלים את שמכם ואת כתובת המייל שלכם, או כתובת העברה פרטית אם בחרתם להסתיר אותה. כשאתם נרשמים עם כתובת מייל וסיסמה, אנו שומרים את שמכם ואת כתובת המייל שלכם; את הסיסמה מנהל Firebase Authentication, ואנחנו לעולם לא רואים אותה.' },
          { label: 'תוכן המודעות', text: 'טקסט, תמונות, מחיר, תאריכים ומיקום שאתם מוסרים כשאתם מפרסמים מודעת סאבלט, יחד עם מזהה החשבון ושם התצוגה שלכם. מודעות שפורסמו גלויות לכולם, כולל שם התצוגה שלכם וכל פרטי קשר שכתבתם בהן.' },
          { label: 'מודעות שמורות', text: 'מודעות שאתם שומרים נשמרות יחד עם מזהה החשבון שלכם, כדי שתוכלו למצוא אותן שוב.' },
          { label: 'חיפושים שמורים ובקשות להתראות', text: 'אם אתם מצטרפים לרשימה המוקדמת להתראות על מודעות, אנו שומרים את החיפוש שבחרתם (עיר, אזור, סוג נכס, טווח מחירים, תאריכים, חדרי שינה וטקסט חיפוש, אם יש) יחד עם מזהה החשבון שלכם, כדי לעדכן אתכם כשההתראות יושקו ובהמשך לשלוח את ההתראות שביקשתם. כתובת המייל שלכם לא מועתקת לשם, והיא נשארת בחשבון ההתחברות.' },
          { label: 'נתוני שימוש (רק בהסכמתכם)', text: 'אם אישרתם עוגיות ניתוח, Google Analytics רושם דפים שנצפו ופעולות כמו פתיחת מודעה, פתיחת הפוסט המקורי, פנייה למפרסם, פתיחת חלון ההתראות או הצטרפות לרשימת ההתראות. לעולם איננו שולחים ל-Google Analytics שמות, כתובות מייל או טקסט חיפוש.' },
          { label: 'נתוני מכשיר ויומני שרת', text: 'ספק האירוח שלנו רושם ביומני השרת את כתובת ה-IP שלכם, את סוג הדפדפן, את הדף שהתבקש ואת השעה.' },
        ],
      },
      {
        title: '2. פוסטים מקבוצות פייסבוק שאנו מציגים',
        items: [
          { label: 'המקור', text: 'SubHub מציג הצעות סאבלט שאנשים מפרסמים בקבוצות פייסבוק ציבוריות של סאבלטים. שירות איסוף בשם Apify אוסף עבורנו פוסטים חדשים מהקבוצות האלה בלי להתחבר לפייסבוק, ולכן הוא יכול לקרוא רק את מה שכל אחד רואה גם בלי חשבון. איננו משתמשים בממשק של פייסבוק, ואיננו קוראים הודעות פרטיות או פרופילים.' },
          { label: 'מה אנו שומרים', text: 'לכל פוסט: הטקסט המלא, מספרי טלפון שכתובים בו, התמונות, הקישור לפוסט, שם הקבוצה והזמן שבו נאסף. מתוך הטקסט, Google Gemini מחלץ את המחיר, התאריכים, החדרים, סוג הנכס והמיקום (עיר, אזור, רחוב ומספר בית אם צוינו), וכותב כותרת ותקציר קצרים. אם שירות האיסוף מעביר את שם המפרסם, אנו שומרים אותו עם הפוסט. איננו שומרים קישורים לפרופילים בפייסבוק או מזהי משתמש של פייסבוק. הטקסט המלא, מספרי הטלפון ושם המפרסם נשמרים בחלק נפרד של מסד הנתונים, שרק השרת שלנו יכול לקרוא.' },
          { label: 'מי יכול לראות', text: 'דפי המודעות מציגים את הכותרת, התקציר, התמונות, המחיר, התאריכים, האזור וקישור לפוסט המקורי. הטקסט המלא של הפוסט, מספרי הטלפון ושם המפרסם אינם מוצגים ב-SubHub ואי אפשר לקרוא אותם דרך הממשק הציבורי שלו; רק השרת שלנו יכול לקרוא אותם.' },
          { label: 'למה', text: 'כדי לרכז הצעות סאבלט מקבוצות רבות במפה אחת שאפשר לחפש בה, וכדי לזהות הצעה שפורסמה יותר מפעם אחת (אנו משווים את הטקסט, את המפרסם ואת מספרי הטלפון).' },
          { label: 'לכמה זמן', text: 'עדיין איננו מוחקים פוסטים באופן אוטומטי. מודעה מפסיקה להופיע כשתאריך הסיום שלה עבר, אבל הפוסט השמור, התמונות שלו ורשומות עיבוד פנימיות שמכילות את הטקסט שלו נשמרים ללא מועד סיום קבוע, עד שנסיר אותם.' },
          { label: 'הסרה בלי חשבון', text: 'אם פוסט שלכם מופיע ב-SubHub ואתם רוצים שיוסר, שלחו לנו מייל לכתובת שמופיעה תחת ״צרו קשר״, עם הקישור למודעה ב-SubHub או לפוסט שלכם בפייסבוק. לא צריך חשבון ב-SubHub. נסיר את המודעה, את הפוסט השמור ואת הפרסומים החוזרים שלו, את התמונות ואת רשומות העיבוד, בדרך כלל תוך 30 יום. בנוסף נשמור טביעת אצבע מקודדת של הקישור והמזהה של הפוסט (לא את הקישור עצמו), כדי שסריקות מאוחרות יותר ידלגו עליו. פוסט חדש, גם עם אותו טקסט, מקבל קישור חדש; עדכנו אותנו ונסיר גם אותו.' },
        ],
      },
      {
        title: '3. כיצד אנו משתמשים במידע שלכם',
        items: [
          { label: 'מתן השירות', text: 'הצגת מודעות, כולל אלה שאתם מפרסמים, ומתן האפשרות לגלוש בהן, לשמור אותן ולחפש בהן.' },
          { label: 'אימות', text: 'אימות זהותכם ושמירה על החיבור שלכם לחשבון.' },
          { label: 'מענה', text: 'מענה להודעות שאתם שולחים לנו.' },
          { label: 'התראות על מודעות', text: 'שימוש בחיפושים השמורים שלכם כדי לעדכן אתכם כשההתראות יושקו, ולשלוח את ההתראות שביקשתם לאחר מכן.' },
          { label: 'שיפור', text: 'בהסכמתכם, ניתוח דפוסי שימוש כדי לתקן תקלות ולשפר את התכונות.' },
          { label: 'עמידה בדרישות החוק', text: 'עמידה בחובות לפי הדין החל ומענה לבקשות חוקיות.' },
        ],
      },
      {
        title: '4. שירותי צד שלישי',
        items: [
          { label: 'Firebase ו-Google Cloud (Google)', text: 'התחברות, מסד נתונים, אחסון תמונות, אירוח ויומני שרת. מסד הנתונים שלנו מאוחסן בארצות הברית. ראו policies.google.com/privacy.' },
          { label: 'התחברות עם Google', text: 'אפשרות התחברות לבחירתכם. ראו policies.google.com/privacy.' },
          { label: 'התחברות עם Apple', text: 'אפשרות התחברות לבחירתכם. Apple שולחת לנו את שמכם ואת כתובת המייל שלכם, או כתובת העברה פרטית. ראו apple.com/legal/privacy.' },
          { label: 'התחברות עם פייסבוק', text: 'אפשרות התחברות לבחירתכם. אנו מקבלים את שמכם, את כתובת המייל שלכם ואת תמונת הפרופיל שלכם. ראו facebook.com/policy.php.' },
          { label: 'Google Gemini (Google)', text: 'אנו שולחים את הטקסט של פוסטים שנאספו מפייסבוק לממשק Gemini של Google, כדי לחלץ את פרטי המודעה ולכתוב כותרות ותקצירים, ושולחים אליו תקצירי מודעות לתרגום. תמונות ומידע על מבקרים או בעלי חשבון לא נשלחים.' },
          { label: 'Google Maps Platform (Google)', text: 'המפות ב-SubHub הן מפות של Google: הדפדפן שלכם טוען אותן מ-Google, שמקבלת את כתובת ה-IP שלכם ואת אזור המפה שאתם צופים בו. כדי למקם פוסטים שנאספו על המפה, השרת שלנו שולח את המיקום שכתוב בפוסט (רחוב, אזור, עיר) לשירות Google Geocoding.' },
          { label: 'OpenStreetMap Nominatim', text: 'כשאתם מפרסמים מודעה, הדפדפן שלכם שולח את הכתובת שהקלדתם לשירות Nominatim של OpenStreetMap, כדי למצוא אותה על המפה. ראו osmfoundation.org/wiki/Privacy_Policy.' },
          { label: 'Google Analytics (Google)', text: 'מודד את השימוש ב-SubHub, רק לאחר שאישרתם עוגיות ניתוח. Google מעבדת את המידע כספק שירות שלנו; ראו policies.google.com/privacy. אפשר לכבות זאת בכל עת דרך ״הגדרות עוגיות״.' },
          { label: 'Apify', text: 'אוסף עבורנו פוסטים מקבוצות פייסבוק ציבוריות (ראו סעיף 2), בלי להתחבר לפייסבוק. אנו אומרים ל-Apify אילו קבוצות לקרוא, ולא שולחים אליו שום מידע על המשתמשים שלנו ושום פרטי התחברות לפייסבוק.' },
          { label: 'שערי מטבע ותמונות דגלים', text: 'הדפדפן שלכם טוען שערי מטבע מ-exchangerate-api.com ותמונות דגלים מ-flagcdn.com. שירותים אלה מקבלים את כתובת ה-IP שלכם.' },
        ],
      },
      {
        title: '5. שיתוף מידע',
        items: [
          { label: 'איננו מוכרים את המידע שלכם', text: 'לעולם איננו מוכרים או משכירים את המידע האישי שלכם לצדדים שלישיים.' },
          { label: 'ספקי שירות', text: 'אנו משתפים מידע רק עם ספקי השירות המפורטים לעיל, ורק את מה שכל אחד מהם צריך לצורך תפקידו.' },
          { label: 'דרישות החוק', text: 'אנו עשויים למסור מידע אם הדבר נדרש על פי חוק או צו בית משפט, או כדי להגן על הזכויות והבטיחות של המשתמשים.' },
        ],
      },
      {
        title: '6. שמירת מידע',
        items: [
          { label: 'חשבונות', text: 'אנו שומרים את פרטי החשבון שלכם עד שתמחקו את החשבון או תבקשו מאיתנו למחוק אותו.' },
          { label: 'מודעות שפרסמתם', text: 'נשמרות עד שתמחקו אותן או עד שהחשבון שלכם יימחק. מחיקת החשבון מוחקת אותן ואת התמונות שלהן.' },
          { label: 'מודעות שמורות, חיפושים שמורים ובקשות להתראות', text: 'נשמרים עד שתסירו אותם או עד שהחשבון שלכם יימחק. מחיקת החשבון מוחקת גם אותם.' },
          { label: 'פוסטים שנאספו מפייסבוק', text: 'נשמרים כרגע ללא מועד סיום קבוע; ראו סעיף 2.' },
          { label: 'נתוני ניתוח', text: 'נשמרים ב-Google Analytics עד 14 חודשים לכל היותר, ואז נמחקים אוטומטית.' },
          { label: 'יומני שרת', text: 'נמחקים אוטומטית לאחר 30 יום.' },
        ],
      },
      {
        title: '7. הזכויות שלכם',
        items: [
          { label: 'עיון', text: 'באפשרותכם לבקש עותק של המידע האישי שאנו מחזיקים עליכם.' },
          { label: 'תיקון', text: 'אפשר לערוך ב-SubHub מודעות שפרסמתם. כדי לתקן את שמכם או את כתובת המייל שלכם, פנו אלינו.' },
          { label: 'מחיקה', text: 'באפשרותכם לבקש בכל עת את מחיקת החשבון שלכם ואת כל המידע הקשור אליו. אם התחברתם עם פייסבוק, הסרת SubHub בהגדרות הפייסבוק שלכם מבקשת מאיתנו גם היא למחוק אותו.' },
          { label: 'ניוד', text: 'באפשרותכם לבקש את המידע שלכם בפורמט מובנה וקריא למכונה.' },
          { label: 'ביטול הסכמה', text: 'אפשר לשנות את הבחירה לגבי ניתוח בכל עת דרך ״הגדרות עוגיות״. דחייה מכבה את הניתוח ומוחקת מהדפדפן את עוגיות Google Analytics ואת זמן הביקור האחרון השמור.' },
        ],
      },
      {
        id: 'cookies',
        title: '8. עוגיות ואחסון מקומי',
        items: [
          { label: 'חיוניים (תמיד פעילים)', text: 'פרטי ההתחברות שלכם, הבחירות שלכם לגבי שפה, מטבע ועוגיות, והאם הצטרפתם לרשימה המוקדמת להתראות נשמרים בדפדפן, כדי שהאתר יעבוד כפי שהגדרתם.' },
          { label: 'קודם הסכמה', text: 'בביקור הראשון אנו שואלים אם אתם מאשרים עוגיות ניתוח. עד שתאשרו, לא נטען סקריפט ניתוח, לא נשמרת עוגיית ניתוח ולא נשלח שום אירוע שימוש. הבחירה שלכם נשמרת בדפדפן.' },
          { label: 'עוגיות ניתוח (לבחירתכם)', text: 'רק אם אישרתם: Google Analytics שומר עוגיות מצד ראשון בשמות _ga ו-_ga_<ID> כדי להבחין בין ביקורים. תוקפן עד שנתיים. דחייה מוחקת אותן.' },
          { label: 'זמן הביקור האחרון (לבחירתכם)', text: 'רק אם אישרתם: אנו שומרים באחסון המקומי של הדפדפן את זמן הביקור האחרון שלכם, כדי לספור ביקורים חוזרים. נשלח רק אירוע ״ביקור חוזר״ עם מספר הימים מאז הביקור הקודם. דחייה מוחקת אותו.' },
          { label: 'אין עוגיות פרסום', text: 'איננו משתמשים בעוגיות פרסום או בעוגיות למעקב בין אתרים.' },
        ],
      },
      {
        title: '9. פרטיות ילדים',
        items: [
          { label: 'דרישת גיל', text: 'SubHub אינו מיועד לילדים מתחת לגיל 13. איננו אוספים ביודעין מידע מילדים. אם אתם סבורים שילד מסר לנו מידע אישי, פנו אלינו ונמחק אותו.' },
        ],
      },
      {
        title: '10. אבטחה',
        items: [
          { label: 'הצפנה', text: 'כל המידע מועבר בחיבור מוצפן (HTTPS/TLS).' },
          { label: 'בקרת גישה', text: 'רק השרת שלנו יכול ליצור או לשנות מודעות. המודעות השמורות והחיפושים השמורים שלכם גלויים רק לכם ולשרת שלנו. רשומות המודעות ציבוריות; הטקסט המלא, מספרי הטלפון ושמות המפרסמים של פוסטים שנאספו נשמרים בנפרד, במקום שרק השרת שלנו יכול לקרוא (ראו סעיף 2).' },
          { label: 'מגבלות', text: 'אף מערכת אינה מאובטחת באופן מושלם. במקרה של פרצת אבטחה, נודיע למשתמשים שנפגעו כנדרש על פי חוק.' },
        ],
      },
      {
        title: '11. שינויים במדיניות זו',
        items: [
          { label: 'הודעה על שינויים', text: 'אנו עשויים לעדכן מדיניות זו מעת לעת. תאריך ״עודכן לאחרונה״ בראש דף זה ישקף כל שינוי. המשך השימוש ב-SubHub לאחר השינויים מהווה הסכמה להם.' },
        ],
      },
    ],
    cookieSettingsButton: 'שינוי הבחירה לגבי עוגיות',
    contactTitle: 'צרו קשר',
    contactBody: 'לכל שאלה בנושא פרטיות או כדי לממש את זכויותיכם, פנו אלינו בכתובת:',
    contactMailSubject: 'בקשה בנושא פרטיות',
    deletionLinkBefore: 'כדי למחוק את המידע שלכם, בקרו בדף ',
    deletionLinkText: 'הוראות למחיקת נתונים',
    deletionLinkAfter: '.',
  },

  deletion: {
    documentTitle: 'מחיקת נתונים · SubHub',
    title: 'מחיקת נתונים',
    subtitle: 'SubHub · הסרת נתוני פייסבוק',
    statusNotFound: 'הבקשה לא נמצאה',
    statusCompleted: 'הנתונים נמחקו',
    statusFailed: 'המחיקה נכשלה. פנו אלינו.',
    statusPending: 'המחיקה בתהליך',
    confirmationCodeLabel: 'קוד אישור:',
    requestedOn: (date: string) => `תאריך הבקשה: ${date}`,
    deletedTitle: 'מה נמחק',
    deletedItems: [
      'החשבון ופרטי ההתחברות שלכם',
      'כל מודעות הסאבלט שפרסמתם, כולל התמונות שלהן',
      'המודעות ששמרתם',
      'החיפושים השמורים ובקשות ההתראות שלכם',
    ],
    manualTitle: 'בקשת מחיקה ידנית',
    manualBodyBefore: 'כדי למחוק את הנתונים שלכם ב-SubHub, שלחו מייל עם שורת הנושא',
    mailSubject: 'בקשת מחיקת נתונים',
    manualBodyAfter: 'מכתובת המייל המשויכת לחשבון שלכם:',
    manualTimeline: 'נטפל בבקשתכם תוך 30 יום.',
    requiredByBefore: 'דף זה נדרש לפי ',
    requiredByLink: 'מדיניות מחיקת הנתונים של פייסבוק',
    requiredByAfter: '.',
  },

  instructions: {
    documentTitle: 'הוראות למחיקת נתונים · SubHub',
    title: 'הוראות למחיקת נתונים',
    subtitle: 'איך להסיר את חשבון SubHub שלכם ואת כל המידע הקשור אליו מהמערכות שלנו.',
    stepsTitle: 'שלב אחר שלב דרך פייסבוק',
    steps: [
      { title: 'פתחו את ההגדרות בפייסבוק', body: 'בפייסבוק, עברו אל הגדרות ופרטיות ← הגדרות ← אבטחה והתחברות ← אפליקציות ואתרים.' },
      { title: 'אתרו את SubHub', body: 'מצאו את SubHub ברשימת האפליקציות המחוברות לחשבון הפייסבוק שלכם.' },
      { title: 'הסירו את האפליקציה', body: 'לחצו על ״הסרה״ ליד SubHub. פייסבוק יודיע לנו באופן אוטומטי למחוק את הנתונים שלכם.' },
      { title: 'אישור', body: 'תקבלו קוד אישור וקישור למעקב אחר סטטוס בקשת המחיקה שלכם.' },
    ],
    contactTitle: 'מעדיפים לפנות אלינו ישירות?',
    contactBodyBefore: 'שלחו מייל עם שורת הנושא',
    mailSubject: 'בקשת מחיקת נתונים',
    contactBodyAfter: 'מהכתובת המקושרת לחשבון SubHub שלכם. נטפל בבקשה תוך 30 יום.',
    deletedTitle: 'מה נמחק',
    deletedItems: [
      'חשבון SubHub ופרטי ההתחברות שלכם, כולל השם, כתובת המייל והתמונה שהתקבלו מפייסבוק',
      'כל מודעות הסאבלט שיצרתם, כולל התמונות שלהן',
      'המודעות ששמרתם',
      'החיפושים השמורים ובקשות ההתראות שלכם',
    ],
    retainedTitle: 'מה עשוי להישמר',
    retainedItems: [
      'נתוני שימוש ב-Google Analytics, אם אישרתם עוגיות ניתוח. הם קשורים לעוגייה בדפדפן ולא לחשבון שלכם, ו-Google מוחקת אותם תוך 14 חודשים.',
      'יומני שרת, שנמחקים אוטומטית תוך 30 יום.',
    ],
    processingTitle: 'זמן טיפול',
    processingBodyBefore: 'בקשות מחיקה שנשלחות דרך פייסבוק מטופלות באופן אוטומטי ומסתיימות בדרך כלל תוך דקות. בקשות ידניות במייל מטופלות תוך ',
    processingBodyStrong: '30 יום',
    processingBodyAfter: '.',
    trackQuestion: 'יש לכם קוד אישור מבקשת מחיקה קודמת?',
    trackLink: 'לבדיקת סטטוס המחיקה',
    footer: (date: string) => `SubHub · עודכן לאחרונה ב${date}`,
  },

  notFound: {
    title: 'נראה שהדף הזה עבר דירה',
    body: 'הדף שחיפשתם לא קיים או שאולי הוסר.',
    browse: 'לצפייה במודעות',
    home: 'לדף הבית',
  },
};

export function legalCopy(language: string): LegalCopy {
  return ({ en, he, fr, ru } as Record<string, LegalCopy>)[language] ?? en;
}

/** The one contact address shown on every legal page and used in every mailto link. */
export const CONTACT_EMAIL = 'support@thesubhub.net';

/** Fixed English start of every request subject, so the inbox can filter on it in any language. */
const MAIL_SUBJECT_PREFIX = {
  privacy: 'SubHub privacy request',
  deletion: 'SubHub data deletion request',
} as const;

/** "SubHub data deletion request: <localized words>"; English gets the prefix alone. */
export function mailSubject(kind: keyof typeof MAIL_SUBJECT_PREFIX, language: string, localized: string): string {
  const prefix = MAIL_SUBJECT_PREFIX[kind];
  return ['he', 'fr', 'ru'].includes(language) && localized ? `${prefix}: ${localized}` : prefix;
}

export function mailtoHref(subject: string): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}
