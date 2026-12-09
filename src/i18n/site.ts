// Confirmed facts shared by all languages.
export const site = {
  name: 'Aurora Hacienda Zanzibar',
  geo: { lat: -5.736968776973334, lng: 39.296170872725 },
};
// Official registration data (certificate of the Registrar of Firms, Zanzibar; numbers given by the owner 2026-12-09)
export const business = {
  legalName: 'Aurora Hacienda',
  tradeName: 'Aurora Hacienda Zanzibar',
  registrationNumber: 'Z0000324302',
  registeredOn: '2026-12-03',
  tin: '100-638-212',
  ztn: '225644729',
  domain: 'https://aurorahaciendazanzibar.com',
};

export const mapUrl = `https://www.google.com/maps?q=${site.geo.lat},${site.geo.lng}`;
export const coordsDisplay = `5°44'13"S · 39°17'46"E`;

export const contact = {
  phoneDisplay: '+36 30 385 2459',
  phoneHref: 'tel:+36303852459',
  // all three numbers are on WhatsApp and take booking requests (owner, 2026-11-27 and 2026-12-09)
  whatsapp: [
    { display: '+20 111 275 0404', url: 'https://wa.me/201112750404' },
    { display: '+255 773 350 418', url: 'https://wa.me/255773350418' },
    { display: '+36 30 385 2459', url: 'https://wa.me/36303852459' },
  ],
  email: 'aurorahaciendazanzibar@gmail.com',
  emailHref: 'mailto:aurorahaciendazanzibar@gmail.com',
};

// Partner (affiliate) links shown in the travel information sheet. Paste the tracking links from the
// Travelpayouts dashboard here. An empty value hides that button.
// Official pages and where each partner button goes (shared by the info sheet and the travel page)
export const travelLinks = {
  official: {
    visa: 'https://visa.immigration.go.tz/',
    insurance: 'https://inbound.visitzanzibar.go.tz/',
    entry: 'https://www.gov.uk/foreign-travel-advice/tanzania/entry-requirements',
    health: 'https://wwwnc.cdc.gov/travel/destinations/traveler/none/tanzania',
  },
};

export const partners = {
  flights: 'https://www.kiwi.com/', // plain link; paste the Kiwi.com tracking link here later
  esim: 'https://www.airalo.com/',
  travelInsurance: '',
  // set to true once the links above are real affiliate links: it shows the disclosure text
  affiliate: false,
};

// Search engines. At launch (own domain connected) set indexable to true: that one switch
// removes noindex and opens robots.txt with the sitemap.
export const seo: { indexable: boolean; googleBusinessUrl: string; googleSiteVerification: string; bingSiteVerification: string; profiles: string[] } = {
  indexable: false,
  googleBusinessUrl: '', // the hotel's Google Business Profile / Maps link
  googleSiteVerification: '', // code from Google Search Console (HTML tag method)
  bingSiteVerification: '', // code from Bing Webmaster Tools (meta tag method)
  profiles: [], // Instagram, Facebook, TripAdvisor ... when they exist
};

// Booking backend = the hotel's own Supabase project. Both values are PUBLIC by design (the publishable key);
// the data itself is protected by database rules. While empty, the form works as before (WhatsApp / email only),
// the admin shows "not set up" and the privacy text does not mention stored requests.
export const backend = {
  url: 'https://gzduwmudefsxzbwqsfez.supabase.co', // the hotel's own Supabase project
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd6ZHV3bXVkZWZzeHpid3FzZmV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4MDA3NzEsImV4cCI6MjExMjM3Njc3MX0.xfV4q0GuzVWRYH7IxcnaVUcRCMIgB-OopSjwF60UxkQ', // public "anon" key (role anon, safe to publish; the data is protected by database rules)
};
