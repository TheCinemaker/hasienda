// Aurora Hacienda Zanzibar — 5-Star Front Desk PMS (IHG / Opera Cloud inspired).
// Security: Supabase RLS + public.is_staff() protect all production rows.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type Status = 'new' | 'confirmed' | 'declined' | 'cancelled';
type ViewId = 'desk' | 'tape' | 'ledger' | 'messages' | 'ops';
type CalMode = 'tape' | 'month';
type LedgerFilter = 'all' | 'new' | 'confirmed' | 'inhouse' | 'off';

interface Booking {
  id: string;
  created_at: string;
  source: 'web' | 'manual';
  status: Status;
  guest_name: string;
  email: string | null;
  phone: string | null;
  arrival: string;
  departure: string;
  guests: number;
  transfer: boolean;
  flight: string | null;
  message: string | null;
  language: string;
  room_id: number | null;
  visa_ok: boolean;
  insurance_ok: boolean;
  note: string | null;
}

interface BookingMessage {
  id: string;
  booking_id: string | null;
  created_at: string;
  direction: 'inbound' | 'outbound';
  from_email: string;
  to_email: string;
  subject: string;
  body_text: string;
  resend_email_id: string | null;
  message_id_header: string | null;
  read_at: string | null;
}

interface Room {
  id: number;
  name: string;
  sort: number;
}

type Lang = 'hu' | 'en';

const TEXT = {
  hu: {
    title: 'Aurora Hacienda – Front Desk PMS',
    subtitle: 'Front Desk PMS',
    loginEyebrow: 'Nungwi · Zanzibár · Tanzánia',
    loginHeadline: 'Ötcsillagos recepciós irányítópult',
    loginDesc: 'Élő szobatükör, vendég-foliók, reptéri transzferek és vízum-előkészítés egyetlen letisztult felületen.',
    loginTitle: 'Recepciós belépés',
    loginHelp: 'Csak jogosult személyzet számára',
    email: 'E-mail cím',
    password: 'Jelszó',
    login: 'Belépés a recepcióra',
    badLogin: 'Hibás e-mail cím vagy jelszó.',
    noAccess: 'Ehhez a fiókhoz nincs recepciós jogosultság.',
    notConfigured: 'A foglalási adatbázis még nincs csatlakoztatva.',
    backToSite: 'Publikus weboldal',
    zanzibarTime: 'Zanzibár (EAT)',

    navDesk: 'Recepció',
    navTape: 'Szobatükör',
    navLedger: 'Foglalások',
    navMessages: 'Üzenetek',
    navOps: 'Transzfer & Előkészítés',
    suitesTonight: 'Lakosztályok ma',
    logout: 'Kilépés',

    live: 'Élő',
    connecting: 'Kapcsolódás…',
    offline: 'Kapcsolat megszakadt',
    demoMode: 'Bemutató mód',

    searchPlaceholder: 'Keresés név, e-mail, járat, #kód…',
    add: 'Új foglalás',

    alertOne: '1 új foglalási kérés érkezett',
    alertMany: (n: number) => `${n} új foglalási kérés érkezett`,
    alertSub: 'Kattints a kérések megtekintéséhez és szobakiosztáshoz.',
    show: 'Megnyitás',

    kpiPending: 'Függő kérések',
    kpiPendingSub: (n: number) => (n ? 'Jóváhagyásra vár' : 'Minden kérés feldolgozva'),
    kpiArr: 'Ma érkezik',
    kpiArrSub: (t: number) => (t ? `Ebből ${t} reptéri transzfer` : 'Nincs transzfer ma'),
    kpiDep: 'Ma távozik',
    kpiDepSub: (n: number) => (n ? 'Check-out folyamatban' : 'Nincs távozó vendég'),
    kpiOcc: 'Ma éjjel telítettség',
    kpiOccSub: (free: number) => `${free} szabad lakosztály`,

    rackTitle: 'Lakosztályok állapota ma éjjel',
    stInHouse: 'Bentlakó',
    stArriving: 'Ma érkezik',
    stDeparting: 'Ma távozik',
    stTurnaround: 'Váltás ma',
    stVacant: 'Szabad ma éjjel',
    stVacantSub: 'Érkezésre előkészítve · Azonnal kiadható',
    quickBook: '+ Foglalás',

    newRequests: 'Új foglalási kérések',
    noNew: 'Nincs feldolgozatlan foglalási kérés.',
    openFolio: 'Folió',
    quickConfirm: 'Megerősítés',
    confirmAsk: 'Ezzel az érdeklődésből FOGLALÁS lesz: a szoba lefoglalódik, és a vendég megkapja a visszaigazoló levelet (PDF). Ha csak válaszolni szeretnél neki, használd lent az üzenetmezőt. Folytatod?',

    todayMoves: 'Mai forgalom',
    arrivals: 'Érkezők ma',
    inHouse: 'Jelenleg itt tartózkodók',
    departures: 'Távozók ma',
    none: 'Nincs tétel.',

    tapeTitle: 'Szobatükör és havi naptár',
    modeTape: 'Szobatükör',
    modeMonth: 'Havi nézet',
    daysLabel: (n: number) => `${n} nap`,
    today: 'Ma',
    showOff: 'Lemondottak és elutasítottak is',
    unassigned: 'Szoba nélkül',
    unassignedSub: 'Kiosztásra vár',
    suiteSub: 'Lakosztály',
    legNew: 'Érdeklődés',
    legOff: 'Lemondva / elutasítva',
    clickToBook: 'Kattints egy üres napra új foglaláshoz',

    ledgerTitle: 'Összes foglalás',
    fAll: 'Összes',
    fNew: 'Érdeklődés',
    fConfirmed: 'Megerősítve',
    fInHouse: 'Bentlakó',
    fOff: 'Lezárt',
    allRooms: 'Minden lakosztály',
    colRef: 'Kód / Dátum',
    colGuest: 'Vendég',
    colStay: 'Tartózkodás',
    colSuite: 'Lakosztály',
    colPrep: 'Előkészítés',
    colStatus: 'Állapot',
    noMatches: 'Nincs a szűrésnek megfelelő foglalás.',

    opsTitle: 'Reptéri transzferek és érkezés előtti teendők',
    pickupsTitle: 'Közelgő tulajdonosi reptéri transzferek',
    noPickups: 'Nincs közelgő reptéri transzfer.',
    flightMissing: 'Járatszám még hiányzik',
    prepTitle: 'Érkezés előtti ellenőrzés (Vízum & QR biztosítás)',
    noPrep: 'Nincs közelgő megerősített érkezés.',
    inDays: (d: number) => (d === 0 ? 'Ma' : d === 1 ? 'Holnap' : `${d} nap múlva`),

    folioTitle: 'Vendég-folió',
    secRoom: 'Lakosztály hozzárendelése',
    secStay: 'Tartózkodás és vendégadatok',
    secTransfer: 'Érkezés és reptéri transzfer',
    secPrep: 'Tanzániai belépési ellenőrzés',
    secMessage: 'Vendég üzenete',
    secNote: 'Recepciós belső jegyzet',
    roomFree: 'Szabad',
    roomBusy: 'Foglalt ebben az időben',
    noRoomYet: 'Még nincs szoba',
    waAction: 'WhatsApp',
    emailAction: 'E-mail',
    printAction: 'Nyomtatás',
    saveChanges: 'Módosítások mentése',
    autoSaveHint: 'A szoba, a pipák és a transzfer azonnal mentődik.',

    status: { new: 'Érdeklődés', confirmed: 'Megerősítve', declined: 'Elutasítva', cancelled: 'Lemondva' },
    nights: (n: number) => `${n} éjszaka`,
    persons: (n: number) => `${n} fő`,
    guestName: 'Vendég neve',
    arrival: 'Érkezés',
    departure: 'Távozás',
    guests: 'Vendégek száma',
    phone: 'Telefon / WhatsApp',
    mail: 'E-mail',
    language: 'Vendég nyelve',
    received: 'Beérkezett',
    source: 'Forrás',
    web: 'Weboldalról',
    manual: 'Recepciós felvétel',
    transfer: 'Tulajdonosi reptéri transzfer',
    yes: 'IGEN',
    no: 'NEM',
    flight: 'Járat és érkezési idő',
    visa: 'Tanzániai vízum rendben',
    insurance: 'Zanzibári biztosítás (QR) megvan',
    visaShort: 'Vízum',
    insShort: 'QR bizt.',
    note: 'Belső megjegyzés',
    confirm: 'Megerősítés',
    decline: 'Elutasítás',
    cancel: 'Lemondva',
    reopen: 'Újranyitás',
    close: 'Bezárás',

    saved: 'Változások elmentve.',
    mailSent: (to: string) => `Visszaigazoló levél elküldve: ${to}`,
    mailFailed: 'A visszaigazoló levél nem ment ki. Írj a vendégnek WhatsAppon vagy e-mailben.',
    conflict: 'Ebben az időszakban ez a lakosztály már foglalt.',
    noFree: 'Nincs szabad lakosztály erre az időszakra.',
    failed: 'A művelet nem sikerült. Próbáld újra.',
    demoNotice: 'Bemutató mód: a módosítások csak a képernyőn élnek.',

    addTitle: 'Új foglalás felvétele',
    roomLabel: 'Lakosztály',
    noRoom: '– Még nincs kiválasztva –',
    busy: '(foglalt)',
    create: 'Foglalás létrehozása',
    badDates: 'A távozás az érkezés után kell legyen.',
    needName: 'Add meg a vendég nevét.',
    needDates: 'Add meg az érkezési és távozási dátumot.',

    rights: 'Minden jog fenntartva.',
    credit: 'Designed & built by SA Software',
    langName: { hu: 'Magyar', en: 'Angol', de: 'Német', fr: 'Francia', it: 'Olasz', es: 'Spanyol', ru: 'Orosz', ar: 'Arab' } as Record<string, string>,

    msgTitle: 'Vendég-levelezés',
    msgNoThreads: 'Még nincs rögzített levélváltás.',
    msgEmpty: 'Még nincs levélváltás ehhez a foglaláshoz.',
    msgSelect: 'Válassz egy beszélgetést a bal oldali listából.',
    msgPlaceholder: 'Írd be a választ a vendégnek…',
    msgSend: 'Válasz küldése',
    msgSending: 'Küldés…',
    msgSent: 'Válasz elküldve.',
    msgFailed: 'A válasz elküldése nem sikerült.',
    msgNeedBody: 'Írj üzenetet a küldéshez.',
    msgNoEmail: 'Nincs megadott e-mail cím a vendégnél.',
    msgUnreadBadge: (n: number) => `${n} új levél`,
    msgDirIn: 'Vendég',
    msgDirOut: 'Recepció',
    msgUnmatched: 'Foglalás nélküli levél',
    msgToastNew: (from: string) => `Új vendéglevél érkezett: ${from}`,
    secMessages: 'Levelezés a vendéggel',
  },
  en: {
    title: 'Aurora Hacienda – Front Desk PMS',
    subtitle: 'Front Desk PMS',
    loginEyebrow: 'Nungwi · Zanzibar · Tanzania',
    loginHeadline: 'Five-Star Reception Workstation',
    loginDesc: 'Live suite tape chart, guest folios, owner airport transfers, and pre-arrival compliance in one refined workspace.',
    loginTitle: 'Reception Sign In',
    loginHelp: 'Authorized hotel staff only',
    email: 'Email address',
    password: 'Password',
    login: 'Enter Front Desk',
    badLogin: 'Incorrect email address or password.',
    noAccess: 'This account does not have reception access.',
    notConfigured: 'The booking backend is not connected yet.',
    backToSite: 'Public website',
    zanzibarTime: 'Zanzibar (EAT)',

    navDesk: 'Front Desk',
    navTape: 'Tape Chart',
    navLedger: 'Reservations',
    navMessages: 'Messages',
    navOps: 'Transfers & Prep',
    suitesTonight: 'Suites Tonight',
    logout: 'Sign out',

    live: 'Live',
    connecting: 'Connecting…',
    offline: 'Offline, retrying',
    demoMode: 'Demo Preview',

    searchPlaceholder: 'Search guest, email, flight, #ref…',
    add: 'New booking',

    alertOne: '1 new booking request received',
    alertMany: (n: number) => `${n} new booking requests received`,
    alertSub: 'Click to review pending requests and assign a suite.',
    show: 'Review',

    kpiPending: 'Pending Requests',
    kpiPendingSub: (n: number) => (n ? 'Awaiting confirmation' : 'All requests handled'),
    kpiArr: 'Arriving Today',
    kpiArrSub: (t: number) => (t ? `Includes ${t} airport pickup${t === 1 ? '' : 's'}` : 'No pickups today'),
    kpiDep: 'Departing Today',
    kpiDepSub: (n: number) => (n ? 'Scheduled check-outs' : 'No departures today'),
    kpiOcc: 'Occupancy Tonight',
    kpiOccSub: (free: number) => `${free} vacant suite${free === 1 ? '' : 's'}`,

    rackTitle: 'Suite Status Tonight',
    stInHouse: 'In-House',
    stArriving: 'Arriving Today',
    stDeparting: 'Departing Today',
    stTurnaround: 'Turnaround Today',
    stVacant: 'Vacant Tonight',
    stVacantSub: 'Ready for immediate arrival',
    quickBook: '+ Reserve',

    newRequests: 'Pending Booking Requests',
    noNew: 'No pending booking requests.',
    openFolio: 'Open Folio',
    quickConfirm: 'Confirm',
    confirmAsk: 'This turns the inquiry into a BOOKING: the room is reserved and the guest receives the confirmation e-mail (PDF). To just reply, use the message box below. Continue?',

    todayMoves: "Today's Movements",
    arrivals: 'Arrivals Today',
    inHouse: 'Currently In-House',
    departures: 'Departures Today',
    none: 'None.',

    tapeTitle: 'Room Tape Chart & Calendar',
    modeTape: 'Tape Chart',
    modeMonth: 'Month Grid',
    daysLabel: (n: number) => `${n} days`,
    today: 'Today',
    showOff: 'Show cancelled & declined',
    unassigned: 'Unassigned',
    unassignedSub: 'Needs suite',
    suiteSub: 'Luxury Suite',
    legNew: 'Inquiry',
    legOff: 'Cancelled / declined',
    clickToBook: 'Click any empty cell to create a reservation',

    ledgerTitle: 'All Reservations',
    fAll: 'All',
    fNew: 'Inquiries',
    fConfirmed: 'Confirmed',
    fInHouse: 'In-House',
    fOff: 'Closed',
    allRooms: 'All suites',
    colRef: 'Ref / Created',
    colGuest: 'Guest',
    colStay: 'Stay',
    colSuite: 'Suite',
    colPrep: 'Pre-Arrival',
    colStatus: 'Status',
    noMatches: 'No reservations match your filter.',

    opsTitle: 'Airport Transfers & Pre-Arrival Readiness',
    pickupsTitle: 'Upcoming Owner Airport Pickups',
    noPickups: 'No upcoming airport pickups.',
    flightMissing: 'Flight details missing',
    prepTitle: 'Pre-Arrival Compliance (Visa & QR Insurance)',
    noPrep: 'No upcoming confirmed arrivals.',
    inDays: (d: number) => (d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : `In ${d} days`),

    folioTitle: 'Guest Folio',
    secRoom: 'Suite Assignment',
    secStay: 'Stay & Guest Details',
    secTransfer: 'Arrival & Airport Transfer',
    secPrep: 'Tanzania Entry Compliance',
    secMessage: 'Guest Message',
    secNote: 'Internal Concierge Note',
    roomFree: 'Available',
    roomBusy: 'Occupied on these dates',
    noRoomYet: 'Unassigned',
    waAction: 'WhatsApp',
    emailAction: 'Email',
    printAction: 'Print',
    saveChanges: 'Save changes',
    autoSaveHint: 'Suite, transfer & compliance toggles save automatically.',

    status: { new: 'Inquiry', confirmed: 'Confirmed', declined: 'Declined', cancelled: 'Cancelled' },
    nights: (n: number) => `${n} night${n === 1 ? '' : 's'}`,
    persons: (n: number) => `${n} guest${n === 1 ? '' : 's'}`,
    guestName: 'Guest name',
    arrival: 'Arrival',
    departure: 'Departure',
    guests: 'Guests',
    phone: 'Phone / WhatsApp',
    mail: 'Email',
    language: 'Guest language',
    received: 'Received',
    source: 'Source',
    web: 'Website',
    manual: 'Manual entry',
    transfer: 'Personal owner airport pickup',
    yes: 'YES',
    no: 'NO',
    flight: 'Flight & arrival time',
    visa: 'Tanzania visa arranged',
    insurance: 'Zanzibar QR insurance received',
    visaShort: 'Visa',
    insShort: 'QR Ins.',
    note: 'Internal note',
    confirm: 'Confirm',
    decline: 'Decline',
    cancel: 'Cancel stay',
    reopen: 'Reopen',
    close: 'Close',

    saved: 'Changes saved.',
    mailSent: (to: string) => `Confirmation e-mail sent to ${to}`,
    mailFailed: 'The confirmation e-mail was not sent. Please contact the guest by WhatsApp or e-mail.',
    conflict: 'This suite is already booked for overlapping nights.',
    noFree: 'No suite is available for those dates.',
    failed: 'Action failed. Please try again.',
    demoNotice: 'Demo preview: changes are in-memory only.',

    addTitle: 'New Reservation',
    roomLabel: 'Suite',
    noRoom: '– Assign later –',
    busy: '(booked)',
    create: 'Create Reservation',
    badDates: 'Departure must be after arrival.',
    needName: 'Please enter the guest name.',
    needDates: 'Please enter arrival and departure dates.',

    rights: 'All rights reserved.',
    credit: 'Designed & built by SA Software',
    langName: { hu: 'Hungarian', en: 'English', de: 'German', fr: 'French', it: 'Italian', es: 'Spanish', ru: 'Russian', ar: 'Arabic' } as Record<string, string>,

    msgTitle: 'Guest Messaging',
    msgNoThreads: 'No guest email conversations yet.',
    msgEmpty: 'No messages exchanged for this booking yet.',
    msgSelect: 'Select a conversation from the left.',
    msgPlaceholder: 'Write a reply to the guest…',
    msgSend: 'Send Reply',
    msgSending: 'Sending…',
    msgSent: 'Reply sent to guest.',
    msgFailed: 'Failed to send reply. Try again or use WhatsApp.',
    msgNeedBody: 'Please write a message first.',
    msgNoEmail: 'No email address on file for this guest.',
    msgUnreadBadge: (n: number) => `${n} unread`,
    msgDirIn: 'Guest',
    msgDirOut: 'Reception',
    msgUnmatched: 'Unlinked inquiry',
    msgToastNew: (from: string) => `New guest reply from ${from}`,
    secMessages: 'Guest Messages',
  },
} as const;

/* ---------- crisp thin-stroke SVG icons (zero emojis) ---------- */
const ICONS = {
  desk: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  tape: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/></svg>',
  ledger: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  ops: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  menu: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  bell: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
  arr: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/></svg>',
  dep: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
  bed: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18V7M3 14h18v4M21 14v-2.5A2.5 2.5 0 0 0 18.5 9H11v5"/></svg>',
  wa: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
  print: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  eye: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/></svg>',
  ext: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/></svg>',
};

const body = document.body;
const app = document.getElementById('app') as HTMLElement;
const legalName = body.dataset.legal || 'Aurora Hacienda';
const isLocalPreview =
  (location.hostname === 'localhost' || location.hostname === '127.0.0.1') &&
  new URLSearchParams(location.search).get('preview') === 'demo';

let lang: Lang = (() => {
  try {
    return localStorage.getItem('adminLang') === 'en' ? 'en' : 'hu';
  } catch {
    return 'hu';
  }
})();
const tx = () => TEXT[lang];

const getHotelToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Dar_es_Salaam' }).format(new Date());
const getHotelTime = () =>
  new Intl.DateTimeFormat(lang === 'hu' ? 'hu-HU' : 'en-GB', {
    timeZone: 'Africa/Dar_es_Salaam',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

let sb: SupabaseClient | null = null;
let staffEmail = '';
let rooms: Room[] = [];
let bookings: Booking[] = [];
let messages: BookingMessage[] = [];
const unseen = new Set<string>();
const replyDrafts = new Map<string, string>();
let activeThreadKey: string | null = null;

let activeView: ViewId = 'desk';
let calMode: CalMode = 'tape';
let tapeDays = 14;
let tapeStart = '';
let monthView = { y: Number(getHotelToday().slice(0, 4)), m: Number(getHotelToday().slice(5, 7)) - 1 };
let showOff = false;

let searchQ = '';
let ledgerFilter: LedgerFilter = 'all';
let ledgerRoomFilter = 'all';

let live: 'on' | 'off' | 'connecting' | 'demo' = isLocalPreview ? 'demo' : 'connecting';
let realtimeStarted = false;
let realtimeChannel: ReturnType<SupabaseClient['channel']> | null = null;
let clockTimer = 0;
let pollTimer = 0;
let openId: string | null = null;
let mobileRailOpen = false;

/* ---------- date & formatting helpers ---------- */
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const utc = (iso: string) => new Date(iso + 'T00:00:00Z');
const toIso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
};
const diffDays = (from: string, to: string) => Math.round((utc(to).getTime() - utc(from).getTime()) / 86400000);
const nightsOf = (b: { arrival: string; departure: string }) => diffDays(b.arrival, b.departure);
const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(utc(iso));
const fmtDateFull = (iso: string) =>
  new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(utc(iso));
const fmtStamp = (s: string) =>
  new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(s));
const refCode = (id: string) => `#AH-${id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
const overlaps = (a: { arrival: string; departure: string }, from: string, to: string) => a.arrival < to && from < a.departure;
const roomIndex = (id: number | null) => rooms.findIndex((r) => r.id === id);
const roomClass = (id: number | null) => {
  const idx = roomIndex(id);
  return idx >= 0 ? `r${idx % 6}` : '';
};
const roomName = (id: number | null) => rooms.find((r) => r.id === id)?.name ?? '';
const byId = (id: string | null) => bookings.find((b) => b.id === id);
const cleanPhone = (p: string | null) => (p ? p.replace(/[^\d]/g, '') : '');

function toast(msg: string, error = false) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast' + (error ? ' err' : '');
  el.textContent = msg;
  el.setAttribute('popover', 'manual');
  document.body.appendChild(el);
  try {
    (el as HTMLElement & { showPopover?: () => void }).showPopover?.();
  } catch {
    /* ignore */
  }
  setTimeout(() => el.remove(), 3200);
}

let audio: AudioContext | null = null;
function beep() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.type = 'sine';
    o.frequency.value = 880;
    g.gain.value = 0.14;
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    setTimeout(() => (o.frequency.value = 660), 180);
    o.stop(audio.currentTime + 0.45);
  } catch {
    /* optional sound */
  }
}

function footerHtml() {
  const x = tx();
  const year = new Date().getFullYear();
  return `<footer class="admin-footer">
    <span>© ${year} ${esc(legalName)}. ${esc(x.rights)}</span>
    <a href="mailto:avar.szilveszter@gmail.com">${esc(x.credit)}</a>
  </footer>`;
}

/* ---------- localhost demo dataset ---------- */
function seedDemoData() {
  const t = getHotelToday();
  rooms = [
    { id: 1, name: 'Kleopátra', sort: 1 },
    { id: 2, name: 'Diana', sort: 2 },
    { id: 3, name: 'II. Erzsébet', sort: 3 },
    { id: 4, name: 'Hatsepszut', sort: 4 },
  ];
  staffEmail = 'concierge@aurorahaciendazanzibar.com';
  bookings = [
    {
      id: '11111111-aaaa-4111-8111-111111111111',
      created_at: new Date(Date.now() - 86400000 * 6).toISOString(),
      source: 'web',
      status: 'confirmed',
      guest_name: 'Elena Rostova',
      email: 'elena.rostova@example.com',
      phone: '+49 171 482 9910',
      arrival: addDays(t, -3),
      departure: t, // departing today -> turnaround on Kleopátra
      guests: 2,
      transfer: false,
      flight: 'QR 1487',
      message: 'Early morning breakfast appreciated before airport departure.',
      language: 'de',
      room_id: 1,
      visa_ok: true,
      insurance_ok: true,
      note: 'Late check-out not requested; housekeeping scheduled at 11:00.',
    },
    {
      id: '22222222-bbbb-4222-8222-222222222222',
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      source: 'web',
      status: 'confirmed',
      guest_name: 'Marcus & Claire Vance',
      email: 'mvance@example.co.uk',
      phone: '+44 7700 900412',
      arrival: t, // arriving today on Kleopátra
      departure: addDays(t, 5),
      guests: 2,
      transfer: true,
      flight: 'KQ 492 · 14:35 EAT',
      message: 'Honeymoon trip — looking forward to the mainland safari recommendation.',
      language: 'en',
      room_id: 1,
      visa_ok: true,
      insurance_ok: true,
      note: 'Owner personally meeting at ZNZ Terminal 3.',
    },
    {
      id: '33333333-cccc-4333-8333-333333333333',
      created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
      source: 'manual',
      status: 'confirmed',
      guest_name: 'Kovács Tamás',
      email: 'tamas.kovacs@example.hu',
      phone: '+36 30 555 0194',
      arrival: addDays(t, -2),
      departure: addDays(t, 3),
      guests: 2,
      transfer: true,
      flight: 'TK 567',
      message: null,
      language: 'hu',
      room_id: 2,
      visa_ok: true,
      insurance_ok: true,
      note: 'Spice farm excursion booked for Thursday.',
    },
    {
      id: '44444444-dddd-4444-8444-444444444444',
      created_at: new Date(Date.now() - 3600000 * 3).toISOString(),
      source: 'web',
      status: 'new',
      guest_name: 'Sophie Laurent',
      email: 's.laurent@example.fr',
      phone: '+33 6 12 34 56 78',
      arrival: addDays(t, 2),
      departure: addDays(t, 7),
      guests: 2,
      transfer: true,
      flight: null,
      message: 'Bonjour! Would love Hatsepszut or II. Erzsébet suite if available, plus airport pickup.',
      language: 'fr',
      room_id: null,
      visa_ok: false,
      insurance_ok: false,
      note: null,
    },
    {
      id: '55555555-eeee-4555-8555-555555555555',
      created_at: new Date(Date.now() - 86400000).toISOString(),
      source: 'web',
      status: 'confirmed',
      guest_name: 'Matteo Bellini',
      email: 'matteo.b@example.it',
      phone: '+39 347 891 2201',
      arrival: addDays(t, 1),
      departure: addDays(t, 6),
      guests: 3,
      transfer: true,
      flight: 'ET 813 · 16:10 EAT',
      message: 'Gluten-free breakfast option for one guest please.',
      language: 'it',
      room_id: 3,
      visa_ok: true,
      insurance_ok: false,
      note: 'Remind guest via WhatsApp for Zanzibar QR insurance before flight.',
    },
    {
      id: '66666666-ffff-4666-8666-666666666666',
      created_at: new Date(Date.now() - 86400000 * 8).toISOString(),
      source: 'web',
      status: 'cancelled',
      guest_name: 'Lucas Meyer',
      email: 'meyer.l@example.ch',
      phone: null,
      arrival: addDays(t, 4),
      departure: addDays(t, 8),
      guests: 2,
      transfer: false,
      flight: null,
      message: 'Flight rescheduled to next month.',
      language: 'de',
      room_id: 4,
      visa_ok: false,
      insurance_ok: false,
      note: 'Cancelled politely via email.',
    },
  ];
  unseen.add('44444444-dddd-4444-8444-444444444444');
  messages = [
    {
      id: 'm-1111',
      booking_id: '22222222-bbbb-4222-8222-222222222222',
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      direction: 'outbound',
      from_email: 'Aurora Hacienda Zanzibar <reception@aurorahaciendazanzibar.com>',
      to_email: 'marcus.vance@example.com',
      subject: 'Your booking is confirmed – Aurora Hacienda Zanzibar',
      body_text: 'Dear Marcus & Claire Vance,\n\nWe are delighted to confirm your stay at Aurora Hacienda Zanzibar in Nungwi (Suite Kleopátra).\n\nArrival: KQ 492 · 14:35 EAT — owner airport pickup confirmed.',
      resend_email_id: null,
      message_id_header: null,
      read_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: 'm-1112',
      booking_id: '22222222-bbbb-4222-8222-222222222222',
      created_at: new Date(Date.now() - 3600000 * 6).toISOString(),
      direction: 'inbound',
      from_email: 'marcus.vance@example.com',
      to_email: 'booking-22222222@reply.aurorahaciendazanzibar.com',
      subject: 'Re: Your booking is confirmed – Aurora Hacienda Zanzibar',
      body_text: 'Thank you so much! Quick question: will we have time for dinner in your restaurant around 19:30 after landing at KQ 492?',
      resend_email_id: null,
      message_id_header: null,
      read_at: null,
    },
    {
      id: 'm-2221',
      booking_id: '55555555-eeee-4555-8555-555555555555',
      created_at: new Date(Date.now() - 3600000 * 14).toISOString(),
      direction: 'outbound',
      from_email: 'Aurora Hacienda Zanzibar <reception@aurorahaciendazanzibar.com>',
      to_email: 'matteo.b@example.it',
      subject: 'La tua prenotazione è confermata – Aurora Hacienda Zanzibar',
      body_text: 'Gentile Matteo Bellini,\n\nsiamo lieti di confermare il tuo soggiorno all’Aurora Hacienda Zanzibar (II. Erzsébet).',
      resend_email_id: null,
      message_id_header: null,
      read_at: new Date(Date.now() - 3600000 * 14).toISOString(),
    },
  ];
}

/* ---------- data & realtime ---------- */
async function loadAll() {
  if (isLocalPreview || !sb) {
    renderWorkspace();
    return;
  }
  const [r, b, m] = await Promise.all([
    sb.from('rooms').select('*').order('sort'),
    sb.from('bookings').select('*').order('arrival').limit(3000),
    sb.from('booking_messages').select('*').order('created_at', { ascending: true }).limit(2000),
  ]);
  if (r.data) rooms = r.data as Room[];
  if (b.data) bookings = b.data as Booking[];
  if (m.data) messages = m.data as BookingMessage[];
  renderWorkspace();
  if (openId && byId(openId) && !document.getElementById('folio-drawer')?.contains(document.activeElement)) {
    renderDrawer();
  }
}

function upsertLocal(row: Booking) {
  const i = bookings.findIndex((x) => x.id === row.id);
  if (i >= 0) bookings[i] = row;
  else bookings.push(row);
}

function upsertMessage(row: BookingMessage) {
  const i = messages.findIndex((x) => x.id === row.id);
  if (i >= 0) messages[i] = row;
  else messages.push(row);
  messages.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

const bareEmail = (raw: string) => {
  const m = /<([^>]+)>/.exec(raw);
  return (m ? m[1] : raw).trim().toLowerCase();
};

const unreadForBooking = (bookingId: string) =>
  messages.filter((m) => m.booking_id === bookingId && m.direction === 'inbound' && !m.read_at).length;

const totalUnreadMessages = () => messages.filter((m) => m.direction === 'inbound' && !m.read_at).length;

async function markThreadRead(bookingId: string | null, emailAddr?: string) {
  const nowIso = new Date().toISOString();
  const targetEmail = emailAddr ? bareEmail(emailAddr) : '';
  const unread = messages.filter(
    (m) =>
      m.direction === 'inbound' &&
      !m.read_at &&
      (bookingId ? m.booking_id === bookingId : !m.booking_id && bareEmail(m.from_email) === targetEmail)
  );
  if (!unread.length) return;
  unread.forEach((m) => {
    m.read_at = nowIso;
  });
  if (!isLocalPreview && sb) {
    const ids = unread.map((m) => m.id);
    await sb.from('booking_messages').update({ read_at: nowIso }).in('id', ids);
  }
  syncTopBadges();
}

function startRealtime() {
  if (isLocalPreview || !sb || realtimeStarted) return;
  realtimeStarted = true;
  const client = sb;
  realtimeChannel = client
    .channel('bookings-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, (p) => {
      if (p.eventType === 'DELETE') {
        bookings = bookings.filter((x) => x.id !== (p.old as { id: string }).id);
      } else {
        const row = p.new as Booking;
        const isNew = p.eventType === 'INSERT' && !byId(row.id);
        upsertLocal(row);
        if (isNew && row.source === 'web') {
          unseen.add(row.id);
          beep();
        }
      }
      renderWorkspace();
      if (openId && byId(openId) && !document.getElementById('folio-drawer')?.contains(document.activeElement)) {
        renderDrawer();
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_messages' }, (p) => {
      if (p.eventType === 'DELETE') {
        messages = messages.filter((x) => x.id !== (p.old as { id: string }).id);
      } else {
        const row = p.new as BookingMessage;
        const isNew = p.eventType === 'INSERT' && !messages.some((x) => x.id === row.id);
        upsertMessage(row);
        if (isNew && row.direction === 'inbound' && !row.read_at) {
          beep();
          toast(tx().msgToastNew(bareEmail(row.from_email) || row.from_email));
        }
      }
      if (activeView === 'messages' && document.activeElement?.id === 'msg-reply-body') {
        const inp = document.activeElement as HTMLTextAreaElement;
        if (activeThreadKey) replyDrafts.set(activeThreadKey, inp.value);
      }
      renderWorkspace();
      if (openId && byId(openId) && !document.getElementById('folio-drawer')?.contains(document.activeElement)) {
        renderDrawer();
      }
    })
    .subscribe((status) => {
      live =
        status === 'SUBSCRIBED'
          ? 'on'
          : status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED'
            ? 'off'
            : 'connecting';
      if (status === 'SUBSCRIBED') void loadAll();
      renderLive();
    });

  pollTimer = window.setInterval(() => {
    if (!document.hidden) void loadAll();
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void loadAll();
  });
}

function setLang(l: Lang) {
  lang = l;
  try {
    localStorage.setItem('adminLang', l);
  } catch {
    /* private mode */
  }
  document.documentElement.lang = l;
  document.title = tx().title;
}

/* ---------- login screen ---------- */
function renderLogin(message = '') {
  const x = tx();
  clearInterval(clockTimer);
  app.innerHTML = `
    <div class="login-page">
      <aside class="login-visual">
        <div class="login-brand-bar">
          <img class="login-seal" src="/images/opt/logo-192.png" alt="" width="52" height="52" />
          <div><b>Aurora Hacienda</b><span>${esc(x.subtitle)}</span></div>
        </div>
        <div class="login-hero-copy">
          <p class="eyebrow">${esc(x.loginEyebrow)}</p>
          <h2>${esc(x.loginHeadline)}</h2>
          <p>${esc(x.loginDesc)}</p>
        </div>
        <div class="login-meta-bar">
          <span>${esc(x.zanzibarTime)}: <strong id="login-clock">${esc(getHotelTime())}</strong></span>
          <span>4 Luxury Suites</span>
        </div>
      </aside>
      <div class="login-pane">
        <div class="login-pane-top">
          <a href="/en/">${ICONS.ext}<span>${esc(x.backToSite)}</span></a>
          <button class="btn sm" id="lang-btn" type="button">${lang === 'hu' ? 'English' : 'Magyar'}</button>
        </div>
        <div class="login-card">
          <img class="mobile-seal" src="/images/opt/logo-192.png" alt="" width="56" height="56" />
          <h1>${esc(x.loginTitle)}</h1>
          <p class="help">${esc(x.loginHelp)}</p>
          <form id="login-form">
            <label class="field">${esc(x.email)}<input id="li-email" type="email" autocomplete="username" required /></label>
            <label class="field">${esc(x.password)}
              <div class="pw-wrap">
                <input id="li-pass" type="password" autocomplete="current-password" required />
                <button class="pw-toggle" id="pw-toggle" type="button" aria-label="${esc(x.password)}">${ICONS.eye}</button>
              </div>
            </label>
            <button class="btn gold" type="submit">${esc(x.login)}</button>
            <p class="error" id="li-error" role="alert">${esc(message)}</p>
          </form>
        </div>
        ${footerHtml()}
      </div>
    </div>`;

  clockTimer = window.setInterval(() => {
    const el = document.getElementById('login-clock');
    if (el) el.textContent = getHotelTime();
  }, 15000);

  document.getElementById('lang-btn')!.onclick = () => {
    setLang(lang === 'hu' ? 'en' : 'hu');
    renderLogin(message);
  };
  document.getElementById('pw-toggle')!.onclick = () => {
    const inp = document.getElementById('li-pass') as HTMLInputElement;
    inp.type = inp.type === 'password' ? 'text' : 'password';
  };
  (document.getElementById('login-form') as HTMLFormElement).onsubmit = async (e) => {
    e.preventDefault();
    if (!sb) return;
    audio ??= new AudioContext();
    const err = document.getElementById('li-error')!;
    err.textContent = '';
    const { error } = await sb.auth.signInWithPassword({
      email: (document.getElementById('li-email') as HTMLInputElement).value.trim(),
      password: (document.getElementById('li-pass') as HTMLInputElement).value,
    });
    if (error) {
      err.textContent = x.badLogin;
      return;
    }
    await enter();
  };
}

/* ---------- application shell (persistent rail + topbar + dynamic workspace) ---------- */
function renderShell() {
  const x = tx();
  clearInterval(clockTimer);
  if (!tapeStart) tapeStart = addDays(getHotelToday(), -2);

  app.innerHTML = `
    <div class="pms">
      <div class="rail-backdrop" id="rail-bg"></div>
      <aside class="rail" id="rail">
        <div class="rail-brand">
          <img class="rail-seal" src="/images/opt/logo-192.png" alt="" width="42" height="42" />
          <div><b>Aurora Hacienda</b><span>${esc(x.subtitle)}</span></div>
        </div>
        <nav class="rail-nav" aria-label="PMS Navigation">
          <button class="rail-btn" data-view="desk" type="button">${ICONS.desk}<span>${esc(x.navDesk)}</span><span class="rail-pill warn" id="nav-pill-new" hidden>0</span></button>
          <button class="rail-btn" data-view="tape" type="button">${ICONS.tape}<span>${esc(x.navTape)}</span></button>
          <button class="rail-btn" data-view="ledger" type="button">${ICONS.ledger}<span>${esc(x.navLedger)}</span><span class="rail-pill" id="nav-pill-all">0</span></button>
          <button class="rail-btn" data-view="messages" type="button">${ICONS.mail}<span>${esc(x.navMessages)}</span><span class="rail-pill warn" id="nav-pill-msg" hidden>0</span></button>
          <button class="rail-btn" data-view="ops" type="button">${ICONS.ops}<span>${esc(x.navOps)}</span><span class="rail-pill" id="nav-pill-ops" hidden>0</span></button>
        </nav>
        <div class="rail-section">
          <p class="rail-label">${esc(x.suitesTonight)}</p>
          <div class="rail-suites" id="rail-suites"></div>
        </div>
        <div class="rail-foot">
          ${staffEmail ? `<div class="rail-user" title="${esc(staffEmail)}">${esc(staffEmail)}</div>` : ''}
          <div class="rail-actions">
            <button class="btn sm" id="lang-btn" type="button">${lang === 'hu' ? 'English' : 'Magyar'}</button>
            <button class="btn sm" id="logout" type="button">${esc(x.logout)}</button>
          </div>
          <a class="rail-site" href="/en/" target="_blank" rel="noopener">${ICONS.ext}<span>${esc(x.backToSite)}</span></a>
        </div>
      </aside>

      <div class="stage">
        <header class="topbar">
          <button class="btn icon-only mobile-menu-btn" id="mobile-menu-btn" type="button" aria-label="Menu">${ICONS.menu}</button>
          <div class="topbar-title">
            <h1 id="view-title">${esc(x.navDesk)}</h1>
            <div class="topbar-sub">
              <span id="topbar-date">${esc(fmtDateFull(getHotelToday()))}</span>
              <span aria-hidden="true">·</span>
              <span class="topbar-clock">${ICONS.clock}<time id="zanz-clock">${esc(getHotelTime())}</time> EAT</span>
            </div>
          </div>
          <label class="search-box">
            ${ICONS.search}
            <input id="global-search" type="search" value="${esc(searchQ)}" placeholder="${esc(x.searchPlaceholder)}" />
          </label>
          <span class="live ${live}" id="live"></span>
          <button class="btn gold" id="add-btn" type="button" aria-label="${esc(x.add)}">${ICONS.plus}<span>${esc(x.add)}</span></button>
        </header>

        <main class="work" id="work"></main>
        ${footerHtml()}
      </div>
    </div>
    <div class="drawer-wrap" id="folio-wrap" aria-hidden="true" inert>
      <div class="drawer-bg" id="folio-bg"></div>
      <aside class="drawer" id="folio-drawer" role="dialog" aria-modal="true" aria-labelledby="folio-guest-name"></aside>
    </div>`;

  clockTimer = window.setInterval(() => {
    const el = document.getElementById('zanz-clock');
    if (el) el.textContent = getHotelTime();
  }, 15000);

  const toggleRail = (open: boolean) => {
    mobileRailOpen = open;
    document.getElementById('rail')?.classList.toggle('open', open);
    document.getElementById('rail-bg')?.classList.toggle('open', open);
  };
  document.getElementById('mobile-menu-btn')!.onclick = () => toggleRail(!mobileRailOpen);
  document.getElementById('rail-bg')!.onclick = () => toggleRail(false);

  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((btn) => {
    btn.onclick = () => {
      activeView = btn.dataset.view as ViewId;
      toggleRail(false);
      renderWorkspace();
    };
  });

  const searchInp = document.getElementById('global-search') as HTMLInputElement;
  searchInp.oninput = () => {
    searchQ = searchInp.value;
    if (searchQ.trim() && activeView !== 'ledger') activeView = 'ledger';
    renderWorkspace();
  };

  document.getElementById('add-btn')!.onclick = () => openAdd();
  document.getElementById('lang-btn')!.onclick = () => {
    setLang(lang === 'hu' ? 'en' : 'hu');
    renderShell();
    renderWorkspace();
    if (openId) renderDrawer();
  };
  document.getElementById('logout')!.onclick = async () => {
    if (isLocalPreview) {
      location.href = '/admin/';
      return;
    }
    if (realtimeChannel && sb) await sb.removeChannel(realtimeChannel);
    realtimeStarted = false;
    clearInterval(pollTimer);
    await sb?.auth.signOut();
    location.reload();
  };
  document.getElementById('folio-bg')!.onclick = closeDrawer;

  renderLive();
}

function renderLive() {
  const el = document.getElementById('live');
  if (!el) return;
  const x = tx();
  el.className = 'live ' + live;
  const label = live === 'demo' ? x.demoMode : live === 'on' ? x.live : live === 'off' ? x.offline : x.connecting;
  el.innerHTML = `<i></i><span>${esc(label)}</span>`;
}

function syncTopBadges() {
  const x = tx();
  const n = unseen.size;
  const uMsg = totalUnreadMessages();
  const totalAlert = n + uMsg;
  document.title = (totalAlert ? `(${totalAlert}) ` : '') + x.title;
  const pMsg = document.getElementById('nav-pill-msg');
  if (pMsg) {
    pMsg.textContent = String(uMsg);
    pMsg.hidden = uMsg === 0;
  }
}

/* ---------- workspace views ---------- */
function renderWorkspace() {
  const work = document.getElementById('work');
  if (!work) return;
  const x = tx();
  const today = getHotelToday();

  const fresh = bookings.filter((b) => b.status === 'new').sort((a, b) => b.created_at.localeCompare(a.created_at));
  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  const arriving = confirmed.filter((b) => b.arrival === today);
  const leaving = confirmed.filter((b) => b.departure === today);
  const inHouse = confirmed.filter((b) => b.arrival < today && today < b.departure);
  const stayingTonight = confirmed.filter((b) => b.arrival <= today && today < b.departure);
  const upcomingPickups = bookings.filter((b) => (b.status === 'new' || b.status === 'confirmed') && b.transfer && b.arrival >= today);

  // Sync page title & left rail badges
  const n = unseen.size;
  syncTopBadges();
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === activeView);
  });

  const viewTitles: Record<ViewId, string> = {
    desk: x.navDesk,
    tape: x.navTape,
    ledger: x.navLedger,
    messages: x.navMessages,
    ops: x.navOps,
  };
  const vt = document.getElementById('view-title');
  if (vt) vt.textContent = viewTitles[activeView];

  const pNew = document.getElementById('nav-pill-new');
  if (pNew) {
    pNew.textContent = String(fresh.length);
    pNew.hidden = fresh.length === 0;
  }
  const pAll = document.getElementById('nav-pill-all');
  if (pAll) pAll.textContent = String(bookings.length);
  const pOps = document.getElementById('nav-pill-ops');
  if (pOps) {
    pOps.textContent = String(upcomingPickups.length);
    pOps.hidden = upcomingPickups.length === 0;
  }

  // Update tonight's 4-suite sidebar mini-rack
  const rsEl = document.getElementById('rail-suites');
  if (rsEl) {
    rsEl.innerHTML = rooms
      .map((r) => {
        const occ = stayingTonight.find((b) => b.room_id === r.id);
        return `<div class="rail-suite ${roomClass(r.id)}"><i></i><span>${esc(r.name)}</span><small class="${occ ? 'occ' : ''}">${occ ? esc(occ.guest_name.split(' ')[0]) : esc(x.roomFree)}</small></div>`;
      })
      .join('');
  }

  const alertHtml = `
    <div class="alert${n ? ' show flash' : ''}" id="alert">
      ${ICONS.bell}
      <div class="alert-body">
        <b>${esc(n === 1 ? x.alertOne : x.alertMany(n))}</b>
        <span>${esc(x.alertSub)}</span>
      </div>
      <button class="btn gold sm" id="alert-ok" type="button">${esc(x.show)}</button>
    </div>`;

  if (activeView === 'desk') {
    const tonightCount = stayingTonight.length;
    const freeCount = Math.max(rooms.length - tonightCount, 0);
    const occPct = rooms.length ? Math.round((tonightCount / rooms.length) * 100) : 0;
    const arrTransfers = arriving.filter((b) => b.transfer).length;

    const suiteRackHtml = rooms
      .map((r) => {
        const outB = leaving.find((b) => b.room_id === r.id);
        const inB = arriving.find((b) => b.room_id === r.id);
        const stayB = inHouse.find((b) => b.room_id === r.id);
        const primary = inB || stayB || outB;
        let stateBadge = `<span class="badge b-free">${esc(x.stVacant)}</span>`;
        if (outB && inB) stateBadge = `<span class="badge b-turn">${esc(x.stTurnaround)}</span>`;
        else if (inB) stateBadge = `<span class="badge b-arr">${esc(x.stArriving)}</span>`;
        else if (stayB) stateBadge = `<span class="badge b-in">${esc(x.stInHouse)}</span>`;
        else if (outB) stateBadge = `<span class="badge b-dep">${esc(x.stDeparting)}</span>`;

        if (!primary) {
          return `<div class="suite-tile ${roomClass(r.id)}">
            <div class="suite-tile-top"><span class="suite-name"><i class="suite-dot"></i>${esc(r.name)}</span>${stateBadge}</div>
            <p class="suite-vacant">${esc(x.stVacantSub)}</p>
            <div class="suite-badges"><button class="btn sm" data-quick-room="${r.id}" type="button">${esc(x.quickBook)}</button></div>
          </div>`;
        }

        const prepOk = primary.visa_ok && primary.insurance_ok;
        return `<button class="suite-tile clickable ${roomClass(r.id)}" data-open="${primary.id}" type="button">
          <div class="suite-tile-top"><span class="suite-name"><i class="suite-dot"></i>${esc(r.name)}</span>${stateBadge}</div>
          <div class="suite-guest">${esc(primary.guest_name)}</div>
          <div class="suite-dates">${esc(fmtDate(primary.arrival))} → ${esc(fmtDate(primary.departure))} · ${esc(x.persons(primary.guests))}</div>
          <div class="suite-badges">
            ${primary.transfer ? `<span class="badge b-transfer">${esc(x.transfer)}</span>` : ''}
            <span class="badge ${prepOk ? 'b-prep-ok' : 'b-prep-miss'}">${esc(x.visaShort)} + ${esc(x.insShort)}${prepOk ? ' OK' : ''}</span>
          </div>
        </button>`;
      })
      .join('');

    const reqCardsHtml = fresh.length
      ? `<div class="req-list">${fresh
          .map((b) => {
            const free = freeRooms(b);
            return `<div class="req-card" data-open="${b.id}" role="button" tabindex="0">
              <div class="req-top">
                <b>${esc(b.guest_name)}</b>
                <span class="req-time">${esc(refCode(b.id))} · ${esc(fmtStamp(b.created_at))}</span>
              </div>
              <div class="req-meta">
                <span>${esc(fmtDate(b.arrival))} → ${esc(fmtDate(b.departure))}</span>
                <span>· ${esc(x.nights(nightsOf(b)))}</span>
                <span>· ${esc(x.persons(b.guests))}</span>
                ${b.transfer ? `<span class="badge b-transfer">${esc(x.transfer)}</span>` : ''}
              </div>
              ${b.message ? `<p class="req-msg">${esc(b.message)}</p>` : ''}
              <div class="req-foot">
                <span class="badge ${b.room_id ? 's-confirmed' : 's-new'}">${b.room_id ? esc(roomName(b.room_id)) : esc(x.noRoomYet)}</span>
                <div style="display:flex;gap:8px">
                  ${free.length ? `<button class="btn ok xs" data-qconfirm="${b.id}" type="button">${esc(x.quickConfirm)}</button>` : ''}
                  <button class="btn sm" data-open="${b.id}" type="button">${esc(x.openFolio)}</button>
                </div>
              </div>
            </div>`;
          })
          .join('')}</div>`
      : `<div class="empty-state">${esc(x.noNew)}</div>`;

    const moveRow = (b: Booking, kind: 'arr' | 'in' | 'dep') => {
      const rName = roomName(b.room_id);
      return `<button class="move-row ${roomClass(b.room_id)}" data-open="${b.id}" type="button">
        <span class="suite-dot"></span>
        <div class="move-row-main">
          <b>${esc(b.guest_name)}</b>
          <small>${rName ? esc(rName) + ' · ' : ''}${esc(x.persons(b.guests))}${b.flight && kind === 'arr' ? ' · ' + esc(b.flight) : ''}</small>
        </div>
        ${b.transfer && kind === 'arr' ? `<span class="badge b-transfer">${esc(x.transfer)}</span>` : ''}
      </button>`;
    };

    work.innerHTML = `
      ${alertHtml}
      <section class="kpis">
        <button class="kpi k-warn${fresh.length ? ' has' : ''}" id="kpi-pending" type="button">
          <div class="kpi-top"><span>${esc(x.kpiPending)}</span><span class="kpi-ico">${ICONS.bell}</span></div>
          <div class="kpi-val">${fresh.length}</div>
          <div class="kpi-meta">${esc(x.kpiPendingSub(fresh.length))}</div>
        </button>
        <div class="kpi k-ok">
          <div class="kpi-top"><span>${esc(x.kpiArr)}</span><span class="kpi-ico">${ICONS.arr}</span></div>
          <div class="kpi-val">${arriving.length}</div>
          <div class="kpi-meta">${esc(x.kpiArrSub(arrTransfers))}</div>
        </div>
        <div class="kpi k-info">
          <div class="kpi-top"><span>${esc(x.kpiDep)}</span><span class="kpi-ico">${ICONS.dep}</span></div>
          <div class="kpi-val">${leaving.length}</div>
          <div class="kpi-meta">${esc(x.kpiDepSub(leaving.length))}</div>
        </div>
        <div class="kpi k-gold">
          <div class="kpi-top"><span>${esc(x.kpiOcc)}</span><span class="kpi-ico">${ICONS.bed}</span></div>
          <div class="kpi-val">${tonightCount}/${rooms.length}</div>
          <div class="occ-bar"><span style="width:${occPct}%"></span></div>
          <div class="kpi-meta">${occPct}% · ${esc(x.kpiOccSub(freeCount))}</div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div class="panel-title"><h2>${esc(x.rackTitle)}</h2></div>
          <button class="btn sm" id="go-tape-btn" type="button">${ICONS.tape}<span>${esc(x.navTape)}</span></button>
        </div>
        <div class="suite-rack">${suiteRackHtml}</div>
      </section>

      <div class="deck">
        <section class="panel" id="pending-panel">
          <div class="panel-head">
            <div class="panel-title">
              <h2>${esc(x.newRequests)}</h2>
              <span class="pill-count${fresh.length ? '' : ' zero'}">${fresh.length}</span>
            </div>
          </div>
          ${reqCardsHtml}
        </section>

        <section class="panel">
          <div class="panel-head">
            <div class="panel-title"><h2>${esc(x.todayMoves)}</h2></div>
          </div>
          <div class="move-group">
            <div class="move-label"><span>${esc(x.arrivals)}</span><span>${arriving.length}</span></div>
            ${arriving.length ? `<div class="move-list">${arriving.map((b) => moveRow(b, 'arr')).join('')}</div>` : `<p class="empty-state">${esc(x.none)}</p>`}
          </div>
          <div class="move-group">
            <div class="move-label"><span>${esc(x.inHouse)}</span><span>${inHouse.length}</span></div>
            ${inHouse.length ? `<div class="move-list">${inHouse.map((b) => moveRow(b, 'in')).join('')}</div>` : `<p class="empty-state">${esc(x.none)}</p>`}
          </div>
          <div class="move-group">
            <div class="move-label"><span>${esc(x.departures)}</span><span>${leaving.length}</span></div>
            ${leaving.length ? `<div class="move-list">${leaving.map((b) => moveRow(b, 'dep')).join('')}</div>` : `<p class="empty-state">${esc(x.none)}</p>`}
          </div>
        </section>
      </div>`;
  } else if (activeView === 'tape') {
    work.innerHTML = `${alertHtml}<section class="panel"><div class="panel-head"><div class="panel-title"><h2>${esc(x.tapeTitle)}</h2></div></div>${renderCalendarSection()}</section>`;
  } else if (activeView === 'ledger') {
    work.innerHTML = `${alertHtml}${renderLedgerSection()}`;
  } else if (activeView === 'messages') {
    work.innerHTML = `${alertHtml}${renderMessagesSection()}`;
  } else if (activeView === 'ops') {
    work.innerHTML = `${alertHtml}${renderOpsSection()}`;
  }

  wireWorkspaceEvents(work);
}

/* ---------- Tape Chart & Month Calendar ---------- */
function renderCalendarSection() {
  const x = tx();
  const today = getHotelToday();
  const shown = bookings.filter((b) => showOff || b.status === 'new' || b.status === 'confirmed');

  const controlsHead = `
    <div class="cal-controls">
      <div class="seg" role="tablist">
        <button type="button" class="${calMode === 'tape' ? 'active' : ''}" data-calmode="tape">${esc(x.modeTape)}</button>
        <button type="button" class="${calMode === 'month' ? 'active' : ''}" data-calmode="month">${esc(x.modeMonth)}</button>
      </div>
      ${
        calMode === 'tape'
          ? `<div class="seg">
              <button type="button" class="${tapeDays === 14 ? 'active' : ''}" data-days="14">${esc(x.daysLabel(14))}</button>
              <button type="button" class="${tapeDays === 21 ? 'active' : ''}" data-days="21">${esc(x.daysLabel(21))}</button>
              <button type="button" class="${tapeDays === 30 ? 'active' : ''}" data-days="30">${esc(x.daysLabel(30))}</button>
            </div>`
          : ''
      }
      <button class="btn sm" id="cal-prev" type="button" aria-label="Previous">‹</button>
      <span class="cal-range-title" id="cal-title"></span>
      <button class="btn sm" id="cal-next" type="button" aria-label="Next">›</button>
      <button class="btn sm" id="cal-today" type="button">${esc(x.today)}</button>
      <label class="cal-toggle-off"><input type="checkbox" id="show-off" ${showOff ? 'checked' : ''} /> ${esc(x.showOff)}</label>
    </div>`;

  if (calMode === 'tape') {
    const start = tapeStart;
    const end = addDays(start, tapeDays);
    const days = [...Array(tapeDays)].map((_, i) => addDays(start, i));
    const rangeLabel = `${fmtDate(start)} – ${fmtDate(addDays(end, -1))}`;

    const dayHeaders = days
      .map((d) => {
        const dt = utc(d);
        const dow = new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' }).format(dt);
        const wd = dt.getUTCDay();
        const occCount = bookings.filter((b) => b.status === 'confirmed' && b.arrival <= d && d < b.departure).length;
        return `<div class="tape-day${wd === 0 || wd === 6 ? ' weekend' : ''}${d === today ? ' today' : ''}">
          <small>${esc(dow)}</small>
          <b>${Number(d.slice(8, 10))}</b>
          <em>${occCount}/${rooms.length}</em>
        </div>`;
      })
      .join('');

    const buildBars = (list: Booking[]) =>
      list
        .filter((b) => overlaps(b, start, end))
        .map((b) => {
          const contL = b.arrival < start;
          const contR = b.departure > end;
          const sIdx = contL ? 0 : diffDays(start, b.arrival);
          const eIdx = contR ? tapeDays : diffDays(start, b.departure);
          // Half-day afternoon check-in / morning check-out visual offset prevents same-day turnaround overlaps
          const leftUnits = contL ? 0 : sIdx + 0.24;
          const rightUnits = contR ? tapeDays : eIdx - 0.24;
          const widthUnits = Math.max(rightUnits - leftUnits, 0.48);
          const leftPct = ((leftUnits / tapeDays) * 100).toFixed(4);
          const widthPct = ((widthUnits / tapeDays) * 100).toFixed(4);
          const cls = `tape-bar s-${b.status} ${roomClass(b.room_id)}${contL ? ' cont-l' : ''}${contR ? ' cont-r' : ''}`;
          return `<button class="${cls}" style="left:${leftPct}%;width:${widthPct}%" data-open="${b.id}" type="button" title="${esc(b.guest_name)} · ${esc(fmtDate(b.arrival))} → ${esc(fmtDate(b.departure))}">
            ${b.status === 'new' ? '<i class="tb-dot"></i>' : ''}
            <span class="tb-name">${esc(b.guest_name)}</span>
            <span class="tb-meta">${esc(String(b.guests))}p</span>
          </button>`;
        })
        .join('');

    const roomRows = rooms
      .map((r) => {
        const list = shown.filter((b) => b.room_id === r.id);
        const cells = days
          .map((d) => {
            const wd = utc(d).getUTCDay();
            return `<button class="tape-cell${wd === 0 || wd === 6 ? ' weekend' : ''}${d === today ? ' today' : ''}" data-cell-room="${r.id}" data-cell-day="${d}" type="button" title="${esc(r.name)} · ${esc(d)}"></button>`;
          })
          .join('');
        return `<div class="tape-row ${roomClass(r.id)}">
          <div class="tape-room"><span class="tape-room-swatch"></span><div><b>${esc(r.name)}</b><small>${esc(x.suiteSub)}</small></div></div>
          <div class="tape-track"><div class="tape-cells">${cells}</div><div class="tape-bars">${buildBars(list)}</div></div>
        </div>`;
      })
      .join('');

    const unassignedList = shown.filter((b) => !b.room_id);
    const unassignedRow = unassignedList.length
      ? `<div class="tape-row unassigned">
          <div class="tape-room"><span class="tape-room-swatch" style="background:var(--warn-line)"></span><div><b>${esc(x.unassigned)}</b><small>${esc(x.unassignedSub)}</small></div></div>
          <div class="tape-track"><div class="tape-cells">${days.map(() => `<div class="tape-cell" style="cursor:default"></div>`).join('')}</div><div class="tape-bars">${buildBars(unassignedList)}</div></div>
        </div>`
      : '';

    return `
      ${controlsHead.replace('<span class="cal-range-title" id="cal-title"></span>', `<span class="cal-range-title" id="cal-title">${esc(rangeLabel)}</span>`)}
      <div class="tape-wrap">
        <div class="tape" style="--days:${tapeDays}">
          <div class="tape-head">
            <div class="tape-corner">${esc(x.roomLabel)}</div>
            <div class="tape-days">${dayHeaders}</div>
          </div>
          ${roomRows}
          ${unassignedRow}
        </div>
      </div>
      <div class="tape-legend">
        <span><i style="background:var(--warn-soft);border:1px solid var(--warn-line)"></i>${esc(x.legNew)}</span>
        ${rooms.map((r) => `<span class="${roomClass(r.id)}"><i style="background:var(--r-col)"></i>${esc(r.name)}</span>`).join('')}
        <span><i style="background:#ede9e2;border:1px solid #cfc7ba"></i>${esc(x.legOff)}</span>
        <span style="margin-left:auto">${esc(x.clickToBook)}</span>
      </div>`;
  }

  // Month Grid mode
  const first = new Date(Date.UTC(monthView.y, monthView.m, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(monthView.y, monthView.m + 1, 0)).getUTCDate();
  const rows = Math.ceil((lead + daysInMonth) / 7);
  const start = addDays(toIso(first), -lead);
  const monthName = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first);
  const dows = [...Array(7)].map((_, i) =>
    new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' }).format(utc(addDays('2026-01-05', i)))
  );

  let cells = '';
  for (let i = 0; i < rows * 7; i++) {
    const day = addDays(start, i);
    const inMonth = Number(day.slice(5, 7)) - 1 === monthView.m;
    const here = shown
      .filter((b) => b.arrival <= day && day < b.departure)
      .sort((a, b) => (a.status === b.status ? a.guest_name.localeCompare(b.guest_name) : a.status === 'confirmed' ? -1 : 1));
    const takenRooms = new Set(bookings.filter((b) => b.status === 'confirmed' && b.arrival <= day && day < b.departure).map((b) => b.room_id));
    const chips = here
      .map((b) => {
        const rName = b.status === 'confirmed' ? roomName(b.room_id) : '';
        return `<button class="chip s-${b.status} ${b.status === 'confirmed' ? roomClass(b.room_id) : ''}" data-open="${b.id}" type="button" title="${esc(b.guest_name)}${rName ? ' · ' + esc(rName) : ''}">
          <span class="nm">${esc(b.guest_name)}</span><small>${rName ? esc(rName.split(' ')[0]) : esc(x.persons(b.guests))}</small>
        </button>`;
      })
      .join('');
    const dots = rooms.length && takenRooms.size ? `<span class="occ">${rooms.map((r) => `<i class="${takenRooms.has(r.id) ? 'on ' + roomClass(r.id) : ''}"></i>`).join('')}</span>` : '';
    cells += `<div class="day${inMonth ? '' : ' other'}${i % 7 >= 5 ? ' weekend' : ''}${day === today ? ' today' : ''}">
      <div class="day-top"><span class="num">${Number(day.slice(8, 10))}</span>${dots}</div>${chips}
    </div>`;
  }

  return `
    ${controlsHead.replace('<span class="cal-range-title" id="cal-title"></span>', `<span class="cal-range-title" id="cal-title">${esc(monthName)}</span>`)}
    <div class="mgrid">${dows.map((d) => `<div class="dow">${esc(d)}</div>`).join('')}${cells}</div>`;
}

/* ---------- Reservations Ledger ---------- */
function renderLedgerSection() {
  const x = tx();
  const today = getHotelToday();
  const q = searchQ.trim().toLowerCase();

  const filtered = bookings
    .filter((b) => {
      if (ledgerFilter === 'new' && b.status !== 'new') return false;
      if (ledgerFilter === 'confirmed' && b.status !== 'confirmed') return false;
      if (ledgerFilter === 'inhouse' && !(b.status === 'confirmed' && b.arrival <= today && today < b.departure)) return false;
      if (ledgerFilter === 'off' && b.status !== 'cancelled' && b.status !== 'declined') return false;
      if (ledgerRoomFilter !== 'all' && String(b.room_id ?? '') !== ledgerRoomFilter) return false;
      if (q) {
        const hay = `${refCode(b.id)} ${b.guest_name} ${b.email ?? ''} ${b.phone ?? ''} ${b.flight ?? ''} ${b.note ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.arrival.localeCompare(a.arrival));

  const pill = (id: LedgerFilter, label: string) =>
    `<button type="button" class="fpill${ledgerFilter === id ? ' active' : ''}" data-lfilter="${id}">${esc(label)}</button>`;

  return `<section class="panel">
    <div class="panel-head">
      <div class="panel-title"><h2>${esc(x.ledgerTitle)}</h2><span class="pill-count zero">${filtered.length}</span></div>
    </div>
    <div class="filter-bar">
      <div class="filter-pills">
        ${pill('all', x.fAll)}
        ${pill('new', x.fNew)}
        ${pill('confirmed', x.fConfirmed)}
        ${pill('inhouse', x.fInHouse)}
        ${pill('off', x.fOff)}
      </div>
      <select class="filter-select" id="ledger-room-filter" aria-label="${esc(x.roomLabel)}">
        <option value="all">${esc(x.allRooms)}</option>
        ${rooms.map((r) => `<option value="${r.id}" ${ledgerRoomFilter === String(r.id) ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}
      </select>
    </div>
    ${
      filtered.length
        ? `<div class="tbl-wrap"><table class="tbl">
            <thead><tr>
              <th>${esc(x.colRef)}</th>
              <th>${esc(x.colGuest)}</th>
              <th>${esc(x.colStay)}</th>
              <th>${esc(x.colSuite)}</th>
              <th>${esc(x.colPrep)}</th>
              <th>${esc(x.colStatus)}</th>
            </tr></thead>
            <tbody>
              ${filtered
                .map((b) => {
                  const rName = roomName(b.room_id);
                  const unread = unreadForBooking(b.id);
                  return `<tr data-open="${b.id}">
                    <td><b>${esc(refCode(b.id))}</b><span class="ref-code">${esc(fmtStamp(b.created_at))}</span></td>
                    <td class="guest-cell"><b>${esc(b.guest_name)}</b><span class="ref-code">${esc(x.langName[b.language] ?? b.language.toUpperCase())}${b.transfer ? ' · ' + esc(x.transfer) : ''}${unread ? ' · <strong style="color:var(--warn)">' + esc(x.msgUnreadBadge(unread)) + '</strong>' : ''}</span></td>
                    <td>${esc(fmtDate(b.arrival))} → ${esc(fmtDate(b.departure))}<span class="ref-code">${esc(x.nights(nightsOf(b)))} · ${esc(x.persons(b.guests))}</span></td>
                    <td><span class="suite-tag ${roomClass(b.room_id)}"><i></i>${rName ? esc(rName) : esc(x.noRoomYet)}</span></td>
                    <td><div class="prep-dots"><span class="badge ${b.visa_ok ? 'b-prep-ok' : 'b-prep-miss'}">${esc(x.visaShort)}</span><span class="badge ${b.insurance_ok ? 'b-prep-ok' : 'b-prep-miss'}">${esc(x.insShort)}</span></div></td>
                    <td><span class="badge s-${b.status}">${esc(x.status[b.status])}</span></td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table></div>`
        : `<div class="empty-state">${esc(x.noMatches)}</div>`
    }
  </section>`;
}

/* ---------- Guest Messaging Inbox & Shared Thread Renderer ---------- */
interface MsgThread {
  key: string;
  booking: Booking | null;
  email: string;
  title: string;
  sub: string;
  items: BookingMessage[];
  unread: number;
  lastAt: string;
}

function buildThreads(): MsgThread[] {
  const x = tx();
  const map = new Map<string, MsgThread>();
  for (const m of messages) {
    const b = m.booking_id ? byId(m.booking_id) ?? null : null;
    const rawSender = m.direction === 'inbound' ? m.from_email : m.to_email;
    const addr = b?.email || bareEmail(rawSender) || rawSender;
    const key = b ? `b:${b.id}` : `e:${bareEmail(addr)}`;
    let g = map.get(key);
    if (!g) {
      g = {
        key,
        booking: b,
        email: addr,
        title: b ? b.guest_name : bareEmail(addr) || addr,
        sub: b ? `${refCode(b.id)}${b.room_id ? ' · ' + roomName(b.room_id) : ''}` : x.msgUnmatched,
        items: [],
        unread: 0,
        lastAt: m.created_at,
      };
      map.set(key, g);
    }
    g.items.push(m);
    if (m.direction === 'inbound' && !m.read_at) g.unread += 1;
    if (m.created_at > g.lastAt) g.lastAt = m.created_at;
  }
  return [...map.values()].sort((a, b) => {
    if (a.unread !== b.unread) return a.unread > 0 ? -1 : 1;
    return b.lastAt.localeCompare(a.lastAt);
  });
}

function renderThreadBubbles(list: BookingMessage[]): string {
  const x = tx();
  if (!list.length) return `<div class="empty-state">${esc(x.msgEmpty)}</div>`;
  return `<div class="thread-list">${list
    .map((m) => {
      const isOut = m.direction === 'outbound';
      const who = isOut ? x.msgDirOut : x.msgDirIn;
      return `<article class="msg-bubble ${isOut ? 'out' : 'in'}${!isOut && !m.read_at ? ' unread' : ''}">
        <div class="msg-meta">
          <span class="msg-who">${esc(who)}${!isOut ? ' · ' + esc(bareEmail(m.from_email)) : ''}</span>
          <time>${esc(fmtStamp(m.created_at))}</time>
        </div>
        ${m.subject ? `<div class="msg-subj">${esc(m.subject)}</div>` : ''}
        <div class="msg-text">${esc(m.body_text)}</div>
      </article>`;
    })
    .join('')}</div>`;
}

function renderMessagesSection(): string {
  const x = tx();
  const threads = buildThreads();
  if (!threads.length) {
    return `<section class="panel"><div class="panel-head"><div class="panel-title"><h2>${esc(x.msgTitle)}</h2><span class="pill-count zero">0</span></div></div><div class="empty-state">${esc(x.msgNoThreads)}</div></section>`;
  }
  if (!activeThreadKey || !threads.some((t) => t.key === activeThreadKey)) {
    activeThreadKey = threads[0].key;
  }
  const active = threads.find((t) => t.key === activeThreadKey)!;
  const totalUnread = totalUnreadMessages();
  const draft = replyDrafts.get(active.key) ?? '';

  return `<section class="panel">
    <div class="panel-head">
      <div class="panel-title">
        <h2>${esc(x.msgTitle)}</h2>
        <span class="pill-count${totalUnread ? '' : ' zero'}">${totalUnread}</span>
      </div>
    </div>
    <div class="msg-shell">
      <div class="msg-threads" role="listbox" aria-label="${esc(x.msgTitle)}">
        ${threads
          .map((t) => {
            const last = t.items[t.items.length - 1];
            const snippet = (last?.body_text || last?.subject || '').replace(/\s+/g, ' ').slice(0, 74);
            return `<button type="button" class="msg-thread${t.key === active.key ? ' active' : ''}${t.unread ? ' unread' : ''}" data-thread="${esc(t.key)}">
              <div class="msg-thread-top">
                <b>${esc(t.title)}</b>
                ${t.unread ? `<span class="badge s-new">${t.unread}</span>` : `<time>${esc(fmtStamp(t.lastAt))}</time>`}
              </div>
              <div class="msg-thread-sub">${esc(t.sub)}</div>
              <div class="msg-thread-snip">${esc(snippet)}</div>
            </button>`;
          })
          .join('')}
      </div>
      <div class="msg-pane">
        <div class="msg-pane-head">
          <div>
            <h3>${esc(active.title)}</h3>
            <p>${esc(active.email)}${active.booking ? ' · ' + esc(fmtDate(active.booking.arrival)) + ' → ' + esc(fmtDate(active.booking.departure)) : ''}</p>
          </div>
          ${active.booking ? `<button class="btn sm" data-open="${active.booking.id}" type="button">${esc(x.openFolio)}</button>` : ''}
        </div>
        ${renderThreadBubbles(active.items)}
        <form class="reply-box" id="msg-reply-form">
          <textarea id="msg-reply-body" rows="3" placeholder="${esc(x.msgPlaceholder)}" ${active.email ? '' : 'disabled'}>${esc(draft)}</textarea>
          <div class="reply-actions">
            <span class="reply-hint">${active.email ? esc(active.email) : esc(x.msgNoEmail)}</span>
            <button class="btn gold sm" id="msg-reply-send" type="submit" ${active.email ? '' : 'disabled'}>${ICONS.mail}<span>${esc(x.msgSend)}</span></button>
          </div>
        </form>
      </div>
    </div>
  </section>`;
}

/* ---------- Airport Transfers & Pre-Arrival Readiness ---------- */
function renderOpsSection() {
  const x = tx();
  const today = getHotelToday();
  const pickups = bookings
    .filter((b) => (b.status === 'new' || b.status === 'confirmed') && b.transfer && b.arrival >= today)
    .sort((a, b) => a.arrival.localeCompare(b.arrival));

  const preps = bookings
    .filter((b) => b.status === 'confirmed' && b.departure > today)
    .sort((a, b) => a.arrival.localeCompare(b.arrival));

  return `<div class="ops-grid">
    <section class="panel">
      <div class="panel-head">
        <div class="panel-title"><h2>${esc(x.pickupsTitle)}</h2><span class="pill-count${pickups.length ? '' : ' zero'}">${pickups.length}</span></div>
      </div>
      ${
        pickups.length
          ? `<div class="req-list">${pickups
              .map((b) => {
                const days = diffDays(today, b.arrival);
                const rName = roomName(b.room_id);
                return `<button class="xfer-card${days <= 1 ? ' soon' : ''}" data-open="${b.id}" type="button">
                  <div class="xfer-top">
                    <b>${esc(b.guest_name)}</b>
                    <span class="badge ${days === 0 ? 'b-arr' : 'b-transfer'}">${esc(x.inDays(days))}</span>
                  </div>
                  <div class="req-meta">
                    <span>${esc(fmtDateFull(b.arrival))}</span>
                    <span>· ${esc(x.persons(b.guests))}</span>
                    ${rName ? `<span>· ${esc(rName)}</span>` : ''}
                  </div>
                  <div class="xfer-flight${b.flight ? '' : ' missing'}">
                    ${ICONS.ops}<span>${b.flight ? esc(b.flight) : esc(x.flightMissing)}</span>
                  </div>
                </button>`;
              })
              .join('')}</div>`
          : `<div class="empty-state">${esc(x.noPickups)}</div>`
      }
    </section>

    <section class="panel">
      <div class="panel-head">
        <div class="panel-title"><h2>${esc(x.prepTitle)}</h2><span class="pill-count zero">${preps.length}</span></div>
      </div>
      ${
        preps.length
          ? `<div class="req-list">${preps
              .map(
                (b) => `<div class="prep-row">
                  <div class="prep-row-info" data-open="${b.id}">
                    <b>${esc(b.guest_name)}</b>
                    <small>${esc(fmtDate(b.arrival))} · ${esc(roomName(b.room_id) || x.noRoomYet)}</small>
                  </div>
                  <div class="prep-checks">
                    <label class="mini-check${b.visa_ok ? ' done' : ''}"><input type="checkbox" data-inline-check="${b.id}" data-field="visa_ok" ${b.visa_ok ? 'checked' : ''} /> ${esc(x.visaShort)}</label>
                    <label class="mini-check${b.insurance_ok ? ' done' : ''}"><input type="checkbox" data-inline-check="${b.id}" data-field="insurance_ok" ${b.insurance_ok ? 'checked' : ''} /> ${esc(x.insShort)}</label>
                  </div>
                </div>`
              )
              .join('')}</div>`
          : `<div class="empty-state">${esc(x.noPrep)}</div>`
      }
    </section>
  </div>`;
}

function wireWorkspaceEvents(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('[data-open]').forEach((el) => {
    el.onclick = (e) => {
      if ((e.target as HTMLElement).closest('[data-qconfirm]')) return;
      openDrawer(el.dataset.open!);
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-qconfirm]').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      void quickConfirm(btn.dataset.qconfirm!);
    };
  });

  root.querySelectorAll<HTMLButtonElement>('[data-quick-room]').forEach((btn) => {
    btn.onclick = () => openAdd(Number(btn.dataset.quickRoom), getHotelToday());
  });

  const kpiPend = document.getElementById('kpi-pending');
  if (kpiPend) {
    kpiPend.onclick = () => {
      unseen.clear();
      renderWorkspace();
      document.getElementById('pending-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
  }
  const alertOk = document.getElementById('alert-ok');
  if (alertOk) {
    alertOk.onclick = () => {
      unseen.clear();
      activeView = 'desk';
      renderWorkspace();
      document.getElementById('pending-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
  }
  const goTape = document.getElementById('go-tape-btn');
  if (goTape) {
    goTape.onclick = () => {
      activeView = 'tape';
      renderWorkspace();
    };
  }

  // Tape chart & calendar controls
  root.querySelectorAll<HTMLButtonElement>('[data-calmode]').forEach((b) => {
    b.onclick = () => {
      calMode = b.dataset.calmode as CalMode;
      renderWorkspace();
    };
  });
  root.querySelectorAll<HTMLButtonElement>('[data-days]').forEach((b) => {
    b.onclick = () => {
      tapeDays = Number(b.dataset.days);
      renderWorkspace();
    };
  });
  const cPrev = document.getElementById('cal-prev');
  if (cPrev) {
    cPrev.onclick = () => {
      if (calMode === 'tape') tapeStart = addDays(tapeStart, -Math.max(7, Math.floor(tapeDays / 2)));
      else {
        const d = new Date(Date.UTC(monthView.y, monthView.m - 1, 1));
        monthView = { y: d.getUTCFullYear(), m: d.getUTCMonth() };
      }
      renderWorkspace();
    };
  }
  const cNext = document.getElementById('cal-next');
  if (cNext) {
    cNext.onclick = () => {
      if (calMode === 'tape') tapeStart = addDays(tapeStart, Math.max(7, Math.floor(tapeDays / 2)));
      else {
        const d = new Date(Date.UTC(monthView.y, monthView.m + 1, 1));
        monthView = { y: d.getUTCFullYear(), m: d.getUTCMonth() };
      }
      renderWorkspace();
    };
  }
  const cToday = document.getElementById('cal-today');
  if (cToday) {
    cToday.onclick = () => {
      const t = getHotelToday();
      tapeStart = addDays(t, -2);
      monthView = { y: Number(t.slice(0, 4)), m: Number(t.slice(5, 7)) - 1 };
      renderWorkspace();
    };
  }
  const sOff = document.getElementById('show-off') as HTMLInputElement | null;
  if (sOff) {
    sOff.onchange = () => {
      showOff = sOff.checked;
      renderWorkspace();
    };
  }
  root.querySelectorAll<HTMLButtonElement>('[data-cell-room]').forEach((cell) => {
    cell.onclick = () => openAdd(Number(cell.dataset.cellRoom), cell.dataset.cellDay!);
  });

  // Ledger filters
  root.querySelectorAll<HTMLButtonElement>('[data-lfilter]').forEach((b) => {
    b.onclick = () => {
      ledgerFilter = b.dataset.lfilter as LedgerFilter;
      renderWorkspace();
    };
  });
  const lRoom = document.getElementById('ledger-room-filter') as HTMLSelectElement | null;
  if (lRoom) {
    lRoom.onchange = () => {
      ledgerRoomFilter = lRoom.value;
      renderWorkspace();
    };
  }

  // Inline pre-arrival checkboxes
  root.querySelectorAll<HTMLInputElement>('[data-inline-check]').forEach((cb) => {
    cb.onchange = () => {
      const id = cb.dataset.inlineCheck!;
      const field = cb.dataset.field as 'visa_ok' | 'insurance_ok';
      void patchBooking(id, { [field]: cb.checked });
    };
  });

  // Messages view thread switcher & reply composer
  root.querySelectorAll<HTMLButtonElement>('[data-thread]').forEach((btn) => {
    btn.onclick = () => {
      activeThreadKey = btn.dataset.thread!;
      const t = buildThreads().find((x) => x.key === activeThreadKey);
      if (t) void markThreadRead(t.booking?.id ?? null, t.email);
      renderWorkspace();
    };
  });
  const msgBody = document.getElementById('msg-reply-body') as HTMLTextAreaElement | null;
  if (msgBody) {
    msgBody.oninput = () => {
      if (activeThreadKey) replyDrafts.set(activeThreadKey, msgBody.value);
    };
  }
  const msgForm = document.getElementById('msg-reply-form') as HTMLFormElement | null;
  if (msgForm && msgBody) {
    msgForm.onsubmit = async (e) => {
      e.preventDefault();
      const t = buildThreads().find((item) => item.key === activeThreadKey);
      if (!t) return;
      const sendBtn = document.getElementById('msg-reply-send') as HTMLButtonElement | null;
      await sendGuestReply(t.booking?.id ?? null, t.email, msgBody.value, t.key, sendBtn);
    };
  }
}

/* ---------- booking helpers & persistence ---------- */
function freeRooms(b: { id?: string; arrival: string; departure: string }) {
  return rooms.filter(
    (r) => !bookings.some((o) => o.id !== b.id && o.status === 'confirmed' && o.room_id === r.id && overlaps(o, b.arrival, b.departure))
  );
}

async function patchBooking(id: string, patch: Partial<Booking>, closeAfter = false): Promise<boolean> {
  const x = tx();
  const current = byId(id);
  if (!current) return false;

  const merged = { ...current, ...patch };
  if (merged.departure <= merged.arrival) {
    toast(x.badDates, true);
    return false;
  }

  if (isLocalPreview) {
    if (merged.status === 'confirmed' && merged.room_id) {
      const clash = bookings.some(
        (o) => o.id !== id && o.status === 'confirmed' && o.room_id === merged.room_id && overlaps(o, merged.arrival, merged.departure)
      );
      if (clash) {
        toast(x.conflict, true);
        return false;
      }
    }
    upsertLocal(merged);
    toast(x.demoNotice);
    renderWorkspace();
    if (closeAfter) closeDrawer();
    else if (openId === id) renderDrawer();
    return true;
  }

  if (!sb) return false;
  const { data, error } = await sb.from('bookings').update(patch).eq('id', id).select().single();
  if (error) {
    toast(error.code === '23P01' ? x.conflict : x.failed, true);
    return false;
  }
  upsertLocal(data as Booking);
  toast(x.saved);
  renderWorkspace();
  if (closeAfter) closeDrawer();
  else if (openId === id) renderDrawer();
  // the guest gets the booking confirmation by e-mail, in their own language
  if (patch.status === 'confirmed' && current.status !== 'confirmed') void sendConfirmation(id);
  return true;
}

async function sendConfirmation(id: string, force = false) {
  const x = tx();
  const b = byId(id);
  if (!sb || !b?.email) {
    toast(x.mailFailed, true);
    return;
  }
  const { data, error } = await sb.functions.invoke('send-confirmation', { body: { booking_id: id, force } });
  if (error || !data?.ok) {
    toast(x.mailFailed, true);
    return;
  }
  if (!data.skipped) toast(x.mailSent(b.email));
  void loadAll();
}

async function sendGuestReply(
  bookingId: string | null,
  toEmail: string,
  rawBody: string,
  draftKey: string,
  btn?: HTMLButtonElement | null,
) {
  const x = tx();
  const text = rawBody.trim();
  if (!text) {
    toast(x.msgNeedBody, true);
    return;
  }
  if (!toEmail) {
    toast(x.msgNoEmail, true);
    return;
  }
  if (btn) btn.disabled = true;

  if (isLocalPreview) {
    upsertMessage({
      id: 'm-' + Date.now(),
      booking_id: bookingId,
      created_at: new Date().toISOString(),
      direction: 'outbound',
      from_email: 'Aurora Hacienda Zanzibar <reception@aurorahaciendazanzibar.com>',
      to_email: toEmail,
      subject: bookingId ? `Re: ${refCode(bookingId)}` : 'Re: Aurora Hacienda Zanzibar',
      body_text: text,
      resend_email_id: null,
      message_id_header: null,
      read_at: new Date().toISOString(),
    });
    replyDrafts.delete(draftKey);
    toast(x.demoNotice);
    renderWorkspace();
    if (openId) renderDrawer();
    return;
  }

  if (!sb) {
    if (btn) btn.disabled = false;
    toast(x.msgFailed, true);
    return;
  }

  const { data, error } = await sb.functions.invoke('send-reply', {
    body: { booking_id: bookingId, to_email: toEmail, body: text },
  });
  if (btn) btn.disabled = false;
  if (error || !data?.ok) {
    toast(x.msgFailed, true);
    return;
  }
  if (data.message) upsertMessage(data.message as BookingMessage);
  replyDrafts.delete(draftKey);
  await markThreadRead(bookingId, toEmail);
  toast(x.msgSent);
  renderWorkspace();
  if (openId) renderDrawer();
}

async function quickConfirm(id: string) {
  const b = byId(id);
  if (!b) return;
  const free = freeRooms(b);
  const chosen = b.room_id && free.some((r) => r.id === b.room_id) ? b.room_id : free[0]?.id;
  if (!chosen) {
    toast(tx().noFree, true);
    return;
  }
  if (!window.confirm(tx().confirmAsk)) return;
  unseen.delete(id);
  await patchBooking(id, { room_id: chosen, status: 'confirmed' });
}

/* ---------- Slide-Over Guest Folio Drawer ---------- */
function openDrawer(id: string) {
  openId = id;
  unseen.delete(id);
  void markThreadRead(id);
  renderDrawer();
  const wrap = document.getElementById('folio-wrap') as HTMLElement & { inert: boolean };
  wrap.classList.add('open');
  wrap.setAttribute('aria-hidden', 'false');
  wrap.inert = false;
  body.classList.add('drawer-open');
  renderWorkspace();
  (document.getElementById('folio-close') as HTMLButtonElement | null)?.focus({ preventScroll: true });
}

function closeDrawer() {
  const wrap = document.getElementById('folio-wrap') as (HTMLElement & { inert: boolean }) | null;
  if (!wrap || !wrap.classList.contains('open')) return;
  if (wrap.contains(document.activeElement)) {
    (document.querySelector('[data-view].active') as HTMLElement | null)?.focus({ preventScroll: true });
  }
  wrap.classList.remove('open');
  wrap.setAttribute('aria-hidden', 'true');
  wrap.inert = true;
  body.classList.remove('drawer-open');
  openId = null;
}

function renderDrawer() {
  const b = byId(openId);
  const drawer = document.getElementById('folio-drawer');
  if (!b || !drawer) {
    closeDrawer();
    return;
  }
  const x = tx();
  const freeIds = freeRooms(b).map((r) => r.id);

  const workflowBtns =
    b.status === 'new'
      ? `<button class="btn ok sm" data-act="confirm" type="button">${esc(x.confirm)}</button><button class="btn danger sm" data-act="declined" type="button">${esc(x.decline)}</button>`
      : b.status === 'confirmed'
        ? `<button class="btn danger sm" data-act="cancelled" type="button">${esc(x.cancel)}</button>`
        : `<button class="btn sm" data-act="new" type="button">${esc(x.reopen)}</button>`;

  const phoneDigits = cleanPhone(b.phone);
  const waHref = phoneDigits
    ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hello ${b.guest_name}, greetings from Aurora Hacienda Zanzibar (${fmtDate(b.arrival)} - ${fmtDate(b.departure)}).`)}`
    : '';
  const mailHref = b.email
    ? `mailto:${encodeURIComponent(b.email)}?subject=${encodeURIComponent(`Aurora Hacienda Zanzibar — ${refCode(b.id)}`)}`
    : '';

  drawer.innerHTML = `
    <div class="drawer-head">
      <div>
        <p class="drawer-ref">${esc(x.folioTitle)} · ${esc(refCode(b.id))}</p>
        <h2 id="folio-guest-name">${esc(b.guest_name)}</h2>
        <p class="sub">${esc(fmtDate(b.arrival))} → ${esc(fmtDate(b.departure))} · ${esc(x.nights(nightsOf(b)))} · ${esc(x.persons(b.guests))}</p>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <span class="badge s-${b.status}">${esc(x.status[b.status])}</span>
        <button class="drawer-close" id="folio-close" type="button" aria-label="${esc(x.close)}">${ICONS.close}</button>
      </div>
    </div>

    <div class="drawer-bar">
      ${workflowBtns}
      <span class="spacer"></span>
      ${waHref ? `<a class="btn sm" href="${waHref}" target="_blank" rel="noopener">${ICONS.wa}<span>${esc(x.waAction)}</span></a>` : ''}
      ${mailHref ? `<a class="btn sm" href="${mailHref}">${ICONS.mail}<span>${esc(x.emailAction)}</span></a>` : ''}
      <button class="btn sm" id="folio-print" type="button">${ICONS.print}<span>${esc(x.printAction)}</span></button>
    </div>

    <div class="drawer-body">
      <section class="folio-sec">
        <h3><span>${esc(x.secRoom)}</span><span>${esc(roomName(b.room_id) || x.noRoomYet)}</span></h3>
        <div class="room-picker">
          ${rooms
            .map((r) => {
              const sel = b.room_id === r.id;
              const avail = freeIds.includes(r.id) || sel;
              return `<button type="button" class="room-opt ${roomClass(r.id)}${sel ? ' selected' : ''}" data-pick-room="${r.id}" ${avail ? '' : 'disabled'}>
                <i></i>
                <div><b>${esc(r.name)}</b><small>${avail ? esc(x.roomFree) : esc(x.roomBusy)}</small></div>
              </button>`;
            })
            .join('')}
        </div>
      </section>

      <section class="folio-sec">
        <h3><span>${esc(x.secStay)}</span><span>${esc(b.source === 'web' ? x.web : x.manual)} · ${esc(fmtStamp(b.created_at))}</span></h3>
        <div class="folio-grid">
          <label class="field">${esc(x.arrival)}<input id="f-arrival" type="date" value="${esc(b.arrival)}" /></label>
          <label class="field">${esc(x.departure)}<input id="f-departure" type="date" value="${esc(b.departure)}" /></label>
          <label class="field">${esc(x.guests)}<input id="f-guests" type="number" min="1" max="12" value="${b.guests}" /></label>
          <label class="field">${esc(x.language)}
            <select id="f-lang">
              ${['en', 'hu', 'de', 'fr', 'it', 'es', 'ru', 'ar'].map((l) => `<option value="${l}" ${b.language === l ? 'selected' : ''}>${esc(x.langName[l] ?? l)}</option>`).join('')}
            </select>
          </label>
          <label class="field">${esc(x.phone)}<input id="f-phone" value="${esc(b.phone ?? '')}" /></label>
          <label class="field">${esc(x.mail)}<input id="f-email" type="email" value="${esc(b.email ?? '')}" /></label>
        </div>
      </section>

      <section class="folio-sec">
        <h3><span>${esc(x.secTransfer)}</span></h3>
        <div class="check-cards" style="margin-bottom:10px">
          <label class="check-card${b.transfer ? ' checked' : ''}"><input type="checkbox" id="f-transfer" ${b.transfer ? 'checked' : ''} /> ${esc(x.transfer)}</label>
        </div>
        <label class="field" style="margin-bottom:0">${esc(x.flight)}<input id="f-flight" value="${esc(b.flight ?? '')}" /></label>
      </section>

      <section class="folio-sec">
        <h3><span>${esc(x.secPrep)}</span></h3>
        <div class="check-cards">
          <label class="check-card${b.visa_ok ? ' checked' : ''}"><input type="checkbox" id="f-visa" ${b.visa_ok ? 'checked' : ''} /> ${esc(x.visa)}</label>
          <label class="check-card${b.insurance_ok ? ' checked' : ''}"><input type="checkbox" id="f-ins" ${b.insurance_ok ? 'checked' : ''} /> ${esc(x.insurance)}</label>
        </div>
      </section>

      ${b.message ? `<section class="folio-sec"><h3><span>${esc(x.secMessage)}</span></h3><div class="guest-msg-box">${esc(b.message)}</div></section>` : ''}

      <section class="folio-sec">
        <h3><span>${esc(x.secMessages)}</span><span>${messages.filter((m) => m.booking_id === b.id).length}</span></h3>
        ${renderThreadBubbles(messages.filter((m) => m.booking_id === b.id))}
        <div class="reply-box" style="margin-top:10px">
          <textarea id="folio-reply-body" rows="3" placeholder="${esc(x.msgPlaceholder)}" ${b.email ? '' : 'disabled'}>${esc(replyDrafts.get('b:' + b.id) ?? '')}</textarea>
          <div class="reply-actions">
            <span class="reply-hint">${b.email ? esc(b.email) : esc(x.msgNoEmail)}</span>
            <button class="btn gold sm" id="folio-reply-send" type="button" ${b.email ? '' : 'disabled'}>${ICONS.mail}<span>${esc(x.msgSend)}</span></button>
          </div>
        </div>
      </section>

      <section class="folio-sec">
        <h3><span>${esc(x.secNote)}</span></h3>
        <label class="field" style="margin-bottom:0"><textarea id="f-note">${esc(b.note ?? '')}</textarea></label>
      </section>
    </div>

    <div class="drawer-foot">
      <span class="save-hint">${esc(x.autoSaveHint)}</span>
      <div style="display:flex;gap:8px">
        <button class="btn sm" id="f-close-btn" type="button">${esc(x.close)}</button>
        <button class="btn gold sm" id="f-save" type="button">${esc(x.saveChanges)}</button>
      </div>
    </div>`;

  document.getElementById('folio-close')!.onclick = closeDrawer;
  document.getElementById('f-close-btn')!.onclick = closeDrawer;
  document.getElementById('folio-print')!.onclick = () => window.print();

  const collectFields = (): Partial<Booking> => ({
    arrival: (document.getElementById('f-arrival') as HTMLInputElement).value,
    departure: (document.getElementById('f-departure') as HTMLInputElement).value,
    guests: Number((document.getElementById('f-guests') as HTMLInputElement).value) || 2,
    language: (document.getElementById('f-lang') as HTMLSelectElement).value,
    phone: (document.getElementById('f-phone') as HTMLInputElement).value.trim() || null,
    email: (document.getElementById('f-email') as HTMLInputElement).value.trim() || null,
    transfer: (document.getElementById('f-transfer') as HTMLInputElement).checked,
    flight: (document.getElementById('f-flight') as HTMLInputElement).value.trim() || null,
    visa_ok: (document.getElementById('f-visa') as HTMLInputElement).checked,
    insurance_ok: (document.getElementById('f-ins') as HTMLInputElement).checked,
    note: (document.getElementById('f-note') as HTMLTextAreaElement).value.trim() || null,
  });

  document.getElementById('f-save')!.onclick = () => void patchBooking(b.id, collectFields());

  const folioReplyInp = document.getElementById('folio-reply-body') as HTMLTextAreaElement | null;
  if (folioReplyInp) {
    folioReplyInp.oninput = () => replyDrafts.set('b:' + b.id, folioReplyInp.value);
  }
  const folioReplyBtn = document.getElementById('folio-reply-send') as HTMLButtonElement | null;
  if (folioReplyBtn && folioReplyInp) {
    folioReplyBtn.onclick = () =>
      void sendGuestReply(b.id, b.email ?? '', folioReplyInp.value, 'b:' + b.id, folioReplyBtn);
  }

  drawer.querySelectorAll<HTMLButtonElement>('[data-pick-room]').forEach((btn) => {
    btn.onclick = () => {
      const rId = Number(btn.dataset.pickRoom);
      const nextRoom = b.room_id === rId && b.status !== 'confirmed' ? null : rId;
      void patchBooking(b.id, { room_id: nextRoom });
    };
  });

  ['f-transfer', 'f-visa', 'f-ins'].forEach((elId) => {
    const inp = document.getElementById(elId) as HTMLInputElement;
    inp.onchange = () => {
      const key = elId === 'f-transfer' ? 'transfer' : elId === 'f-visa' ? 'visa_ok' : 'insurance_ok';
      void patchBooking(b.id, { [key]: inp.checked });
    };
  });

  drawer.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
    btn.onclick = async () => {
      const act = btn.dataset.act!;
      const patch = collectFields();
      if (act === 'confirm') {
        const free = freeRooms({ id: b.id, arrival: patch.arrival || b.arrival, departure: patch.departure || b.departure });
        const chosen = b.room_id && free.some((r) => r.id === b.room_id) ? b.room_id : free[0]?.id;
        if (!chosen) {
          toast(x.noFree, true);
          return;
        }
        if (!window.confirm(x.confirmAsk)) return;
        patch.room_id = chosen;
        patch.status = 'confirmed';
      } else {
        patch.status = act as Status;
      }
      await patchBooking(b.id, patch, true);
    };
  });
}

/* ---------- New Reservation Modal ---------- */
function openAdd(prefillRoomId?: number, prefillArrival?: string) {
  const x = tx();
  let dlg = document.getElementById('dlg-add') as HTMLDialogElement | null;
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'dlg-add';
    dlg.className = 'modal';
    document.body.appendChild(dlg);
  }

  const arr = prefillArrival || getHotelToday();
  const dep = addDays(arr, 3);

  dlg.innerHTML = `<form class="modal-form" id="add-form">
    <div class="modal-head">
      <h2>${esc(x.addTitle)}</h2>
      <button class="drawer-close" id="add-x" type="button" aria-label="${esc(x.close)}">${ICONS.close}</button>
    </div>
    <div class="modal-body">
      <label class="field">${esc(x.guestName)}<input name="name" required /></label>
      <div class="row2">
        <label class="field">${esc(x.arrival)}<input name="arrival" type="date" value="${esc(arr)}" required /></label>
        <label class="field">${esc(x.departure)}<input name="departure" type="date" value="${esc(dep)}" required /></label>
      </div>
      <div class="nights-pill" id="add-nights">${esc(x.nights(diffDays(arr, dep)))}</div>
      <div class="row2">
        <label class="field">${esc(x.guests)}<input name="guests" type="number" min="1" max="12" value="2" required /></label>
        <label class="field">${esc(x.roomLabel)}<select name="room" id="add-room"></select></label>
      </div>
      <div class="row2">
        <label class="field">${esc(x.phone)}<input name="phone" /></label>
        <label class="field">${esc(x.mail)}<input name="email" type="email" /></label>
      </div>
      <label class="check-card"><input type="checkbox" name="transfer" /> ${esc(x.transfer)}</label>
      <label class="field">${esc(x.flight)}<input name="flight" /></label>
      <label class="field">${esc(x.note)}<textarea name="note"></textarea></label>
      <p class="error" id="add-error" role="alert"></p>
    </div>
    <div class="modal-foot">
      <button class="btn sm" id="add-cancel" type="button">${esc(x.close)}</button>
      <button class="btn gold sm" type="submit">${esc(x.create)}</button>
    </div>
  </form>`;

  const form = dlg.querySelector('#add-form') as HTMLFormElement;
  const arrEl = form.elements.namedItem('arrival') as HTMLInputElement;
  const depEl = form.elements.namedItem('departure') as HTMLInputElement;
  const roomEl = form.elements.namedItem('room') as HTMLSelectElement;
  const nightsEl = document.getElementById('add-nights')!;

  const syncAvailability = (keepId?: number) => {
    const a = arrEl.value;
    const d = depEl.value;
    const valid = Boolean(a && d && d > a);
    nightsEl.textContent = valid ? x.nights(diffDays(a, d)) : x.badDates;
    const freeIds = valid ? freeRooms({ arrival: a, departure: d }).map((r) => r.id) : rooms.map((r) => r.id);
    const cur = keepId ?? (roomEl.value ? Number(roomEl.value) : 0);
    roomEl.innerHTML =
      `<option value="">${esc(x.noRoom)}</option>` +
      rooms
        .map((r) => {
          const ok = freeIds.includes(r.id);
          return `<option value="${r.id}" ${cur === r.id ? 'selected' : ''} ${ok ? '' : 'disabled'}>${esc(r.name)}${ok ? '' : ' ' + esc(x.busy)}</option>`;
        })
        .join('');
  };

  syncAvailability(prefillRoomId);
  arrEl.onchange = () => syncAvailability();
  depEl.onchange = () => syncAvailability();

  const closeAdd = () => dlg!.close();
  document.getElementById('add-x')!.onclick = closeAdd;
  document.getElementById('add-cancel')!.onclick = closeAdd;

  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const val = (k: string) => String(f.get(k) ?? '').trim();
    const err = document.getElementById('add-error')!;
    if (!val('name')) {
      err.textContent = x.needName;
      return;
    }
    if (!val('arrival') || !val('departure')) {
      err.textContent = x.needDates;
      return;
    }
    if (val('departure') <= val('arrival')) {
      err.textContent = x.badDates;
      return;
    }
    const room = val('room') ? Number(val('room')) : null;
    const draft: Booking = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      created_at: new Date().toISOString(),
      source: 'manual',
      status: room ? 'confirmed' : 'new',
      guest_name: val('name'),
      email: val('email') || null,
      phone: val('phone') || null,
      arrival: val('arrival'),
      departure: val('departure'),
      guests: Number(val('guests')) || 2,
      transfer: f.get('transfer') === 'on',
      flight: val('flight') || null,
      message: null,
      language: lang,
      room_id: room,
      visa_ok: false,
      insurance_ok: false,
      note: val('note') || null,
    };

    if (isLocalPreview) {
      if (room && !freeRooms({ arrival: draft.arrival, departure: draft.departure }).some((r) => r.id === room)) {
        err.textContent = x.conflict;
        return;
      }
      upsertLocal(draft);
      dlg!.close();
      toast(x.demoNotice);
      renderWorkspace();
      return;
    }

    if (!sb) return;
    const { data, error } = await sb
      .from('bookings')
      .insert({
        source: 'manual',
        status: draft.status,
        guest_name: draft.guest_name,
        email: draft.email,
        phone: draft.phone,
        arrival: draft.arrival,
        departure: draft.departure,
        guests: draft.guests,
        transfer: draft.transfer,
        flight: draft.flight,
        note: draft.note,
        room_id: draft.room_id,
        language: draft.language,
      })
      .select()
      .single();

    if (error) {
      err.textContent = error.code === '23P01' ? x.conflict : x.failed;
      return;
    }
    upsertLocal(data as Booking);
    dlg!.close();
    tapeStart = addDays(draft.arrival, -1);
    toast(x.saved);
    renderWorkspace();
  };

  dlg.showModal();
}

/* ---------- global Esc key & startup ---------- */
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && openId) closeDrawer();
});

async function enter() {
  if (!sb) return;
  const { data: ok } = await sb.rpc('is_staff');
  if (ok !== true) {
    await sb.auth.signOut();
    renderLogin(tx().noAccess);
    return;
  }
  const { data: userRes } = await sb.auth.getUser();
  staffEmail = userRes.user?.email ?? '';
  renderShell();
  await loadAll();
  startRealtime();
}

(async function init() {
  setLang(lang);
  if (isLocalPreview) {
    seedDemoData();
    renderShell();
    renderWorkspace();
    return;
  }
  const url = body.dataset.url,
    key = body.dataset.key;
  if (!url || !key) {
    renderLogin(tx().notConfigured);
    return;
  }
  sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
  const { data } = await sb.auth.getSession();
  if (data.session) await enter();
  else renderLogin();
  document.addEventListener('click', () => void audio?.resume(), { once: true });
})();
