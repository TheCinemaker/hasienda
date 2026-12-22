# TODO

## Kérdések a tulajnak (2026-12-22, kiküldve a fejlesztőn keresztül)
- [ ] 3. fő ára (éjszakánként, reggelivel?); gyerekár; 1 fős ár
- [ ] Mind a 4 szoba ára ugyanaz? Az árak tartalmazzák az adókat, illetékeket?
- [ ] Booking.com: van „Naptárak szinkronizálása” (iCal)? 1 szobatípus 4 szobával vagy 4 külön szoba?
- [ ] Mely felületeken él már a hotel (Booking, Airbnb, Agoda, Expedia, TripAdvisor)?
- [ ] A „csak érdeklődött” vendég: a Megerősítés gombot nyomta meg? (a két képernyőkép)
- [ ] Melyik fotó melyik szobáé (képek: `inbox/uj-kepek/szoba-1…4`)
- [ ] A 2028-as árak, ha megvannak

## Nyitva a céges gépről (2026-12-09, nem került gitbe; visszaírva 2026-12-22)
- [ ] **Admin nyomtatás:** az első oldal üres, a foglalási lap a 2. oldalon kezdődik (minta: céges mentés, „Aurora Hacienda – Front Desk PMS.pdf”).
- [ ] **PDF aláírás:** a foglalási lap aljára kell „Vendég aláírása / dátum” és „Recepció” vonal (a vendég aláírja).
- [ ] **Admin foglalás oldalsáv:** a felső „E-mail” gomb törlése; a levelezés alul marad, a Nyomtatás is.
- [ ] **Check-in / Check-out:** egy-egy gomb (`checked_in_at`, `checked_out_at`); a „Megerősítve” állapot marad.
- [ ] **receive-email / send-reply:** az `ilike` keresésben a `_` és `%` jelek escape-elése (különben más foglaláshoz kerülhet a levél).
- [ ] **send-reply:** ha a levél kiment, de a mentés elhasal, sikert adjon figyelmeztetéssel (különben újraküldéskor a vendég kétszer kapja meg).
- [ ] Később: értesítő levél a tulajnak új kérésnél és vendégválasznál; 8 nyelvű gyorssablonok; szobaállapot; járatkövetés (AirLabs).
- [ ] Később, csak ha kell: spamszűrés a bejövő leveleken.

## Design-referenciák
- Atlantis The Palm: teljes képernyős képes szekciók, középre igazított felirat, körvonalas gomb, oldalsó pöttyök
- The Mora Zanzibar: foglalósáv a hero alján, vonalas SVG ikonos gyorsgombok, helyi idő
- Hátra: hőmérséklet (időjárás API)

## Fázisok
1. **Bemutatkozó oldal** (statikus, 7 nyelv, RTL az arabhoz) – Cloudflare Pages
2. **Foglalási kérés + rendelkezésre állás** (Supabase)
3. **Online fizetés** (szolgáltató nyitott kérdés)
4. **PMS + recepciós QR-beolvasás**
5. **Apple Wallet / Google Wallet jegy**

## Nyitott kérdések
- [ ] Hotel neve, szobaszám, szobatípusok, árak (csak valós adat!)
- [x] Nincs Booking.com / Insta, és nem is lesz, csak ha muszáj → nincs channel manager, csak közvetlen foglalás (ha később mégis: Beds24 kapcsolat)
- [ ] Fizetés: előleg vagy érkezéskor? Melyik cég/ország nevén fut a kereskedői fiók (Stripe TZ-ben nem elérhető → Pesapal / Flutterwave / DPO?)
- [x] Saját, egyszerű PMS (4 szoba, csak közvetlen foglalás)
- [ ] Domain név (.com), ki a regisztráló
- [ ] Fotók, logó, szövegek (fordítások: gépi + anyanyelvi ellenőrzés?)

## Fiókok / költségek, amit ügyfélnek kell intézni
- [ ] Apple Developer Program (Wallet pass tanúsítvány)
- [ ] Google Wallet Issuer fiók
- [ ] Cloudflare, Supabase fiók (ügyfél tulajdonában)

## Képek állapota (cserélendő ideiglenesek azonos fájlnévvel)
- **VALÓDI hotel fotók (színkorrigálva az oldal arany-obszidián-türkiz palettájához, `inbox/`-ból):** `hero.jpg`, `welcome.jpg`, `dining.jpg`, `house.jpg` (2400×1350 JPEG).
- **Még ideiglenes MI-generált fotók (`public/images/`, azonos fájlnévvel cserélhetők):** `nungwi.jpg`, `transfer.jpg`, `excursions.jpg`, `book.jpg` (2400×1350 JPEG). A hotel saját fotói: `hero`, `welcome`, `house`, `dining`, `room-1..4` (a szobáknál bejárat/terasz – belső fotók még kellenek).
- **Hivatalos logó:** `logo-seal.png` (arany-obszidián hivatalos pecsét, 512×512 PNG).
- A szövegekben "To be confirmed" jelölésű részek (egyedi szobaleírások, pontos szobaárak/kirándulás-árak, pontos távolságok, fizetés) valós adatra cserélendők, a jelölő (.tbc) ezután törölhető
- Jogi cégnév a lábléc copyright sorába (most: Aurora Hacienda Zanzibar)
- Foglalási űrlap: előtöltött WhatsApp (`+36303852459`) és e-mail (`aurorahaciendazanzibar@gmail.com`) küldés aktív; Supabase / saját PMS a 2. fázisban
- Fordítások (DE, RU, FR, ES, IT, AR): az EN szöveg véglegesítése után; addig az oldal csak EN, a nyelvválasztó rejtve

## Kivett helyőrző szövegek (2026-11-26) – ha megjön az adat, visszakerülhet
- Szobák egyedi leírása (4 db)
- Épület, kert, közös terek bővebb leírása
- Távolság: tengerpart, reptér, Stone Town
- Reptéri transzfer részletei és díja
- Kirándulások listája és ára

## Nyelvek és foglalás (2026-11-26)
- [x] 8 nyelv, nyelvválasztó, böngésző szerinti átirányítás, saját naptár az oldal nyelvén
- [x] Foglalás modalban; hosszú ugrásoknál átúsztatás
- [ ] Anyanyelvi átolvasás, elsősorban arab és orosz; a magyart a tulaj nézze át
- [ ] A tulaj hagyja jóvá a Welcome / Nungwi szöveg fordításait (az eredetit ő küldte HU + EN nyelven)

## Szobák (2026-11-27)
- [x] A 4 szoba egyforma: egy szoba-szekció + galéria modal
- [ ] Szobabelső fotók (egész szoba 2 sarokból, fürdő, részletek, terasz; fekvő, eredeti fájl) → public/images/room/ mappába, fájlnév szerinti sorrend, a 01 a borítókép

## Tulaj, 2026-11-27 (2. kör) – felülírja a "Szobák" bejegyzést
- [x] Vissza a 4 külön szobára, nevekkel: 1 Kleopátra, 2 Diana, 3 II. Erzsébet, 4 Hatsepszut
- [ ] Tulaj erősítse meg, melyik fotó / ajtó melyik szobanévhez tartozik; szobánkénti saját fotók
- [x] Eredeti reggeli- és itallap képként is (angol)
- [x] Reptéri transzfer csak igény esetén; nagy teljesítményű generátor
- Alkoholos italoknak szándékosan nincs ára (beszerzés miatt) – nem hiba, ne pótoljuk

## Utazási tudnivalók (2026-11-27)
- [x] "Before you travel" modal 8 nyelven, hivatalos forráslinkekkel (gov.uk, ZIC közlemény, CDC)
- [ ] Időnként (legalább szezononként) újraellenőrizni; a dátum a nyelvi fájlokban: info.checked
- Szándékosan kimaradt (nem volt hivatalos forrásból igazolva): biztosítás ára, vízumdíj, drón-szabály, konnektor/feszültség
- [ ] Tulaj / könyvelő: a 2025-ös tanzániai devizaszabály (árak shillingben) – az itallap USD árai rendben vannak-e

## Affiliate (2026-11-27)
- Travelpayouts Drive script eltávolítva (user kérése); sütit az oldal nem használ, sütisáv nem kell
- [ ] Kiwi.com követőlink → src/i18n/site.ts partners.flights, majd affiliate: true (megjelenik a partnerlink-tájékoztató)
- [ ] Ha később mérő- vagy affiliate script kerül be, előtte sütihozzájárulás kell
- [x] Ingyenes Wi-Fi az egész házban

## Megrendelő, 2026-11-27 (3. kör)
- [x] Vízum- és biztosítási adatok a tulaj levele alapján (50 USD, 90 nap; biztosítás 44 / 22 USD, 92 nap, QR)
- [x] Két foglalási WhatsApp-szám: +20 111 275 0404 és +255 773 350 418 (a WhatsApp küldésnél választható)
- [ ] Megerősítendő: a +36-os szám maradjon-e telefonként; a +20 (egyiptomi) szám jó-e
- A levélben a biztosítás kezdete "2024. január 01." - a hivatalos források szerint 2024. október 1., ezért dátum nincs az oldalon
- [x] transfer.jpg: a megrendelő/user által adott MI-generált hangulatkép (2026-11-27). Márkázott autó és reptéri felirat látható rajta - ha a hotelnek nincs ilyen autója, valódi fotóra cserélendő

## SEO (2026-11-27)
- [x] Canonical, hreflang, Open Graph, Twitter, JSON-LD (Hotel), sitemap.xml, robots.txt, képleírások 8 nyelven, WebP képek, 404
- [x] ÉLESÍTÉS: saját domain él, seo.indexable = true (2026-12-09)
- [x] Megosztási kép: tervezett public/og.jpg (hero fotó + pecsét + név), újrarajzolás: node scripts/make-og.mjs (helyi Chrome kell); Facebook Sharing Debuggerben újra beolvastatni
- [ ] Google Search Console: tulajdon igazolása (seo.googleSiteVerification), sitemap beküldése; Bing Webmaster
- [ ] Google Business Profile link a tulajtól (seo.googleBusinessUrl); a profilban ugyanaz a név, cím, telefon, weboldal
- Figyelem: Nungwiban működik egy másik "Aurora Hotel Nungwi" - mindenhol a teljes név: Aurora Hacienda Zanzibar
- [ ] Később: Instagram/Facebook/TripAdvisor → seo.profiles; ár, bejelentkezési idő a strukturált adatokba

## Egyeztetve 2026-11-27 (felülírja a korábbi nyitott kérdéseket)
- [x] Hotelnév marad: Aurora Hacienda Zanzibar
- [x] Telefon +36 marad; foglalási WhatsApp: +20 és +255
- [x] Nincs minimum tartózkodás; lemondás WhatsAppon (kint a foglaló ablakban)
- [x] Árakat a vendég egyénileg kapja meg (nincs kiírva)
- [x] Arab szöveg átolvasva; orosz így mehet (a 11-27 délutáni új mondatok még nincsenek átolvasva)
- [ ] Google Business link (még nincs kész) → seo.googleBusinessUrl
- [ ] Saját domain (folyamatban) → utána seo.indexable = true, Search Console
- [ ] Domaines e-mail (később)
- [ ] Szobafotók (a tulajtól)
- [ ] Messenger: a szöveg említi, link még nincs

## Hivatalos adatok, SEO, admin (2026-12-09)
- [x] Hivatalos adatok minden láblécben; jogi + adatvédelmi oldal és utazási tudnivalók oldal (8 nyelv); SEO bővítés; +36 WhatsApp
- [x] Képhatárok puhítása (szekciók teteje/alja sötétbe oldódik)
- [x] Admin oldal megépítve és szimulált háttérrel tesztelve: /admin/ (egyszerű, fehér, HU/EN; naptár, új kérések, részletek, vízum/biztosítás pipák, transzfer, kézi foglalás, valós idejű frissítés, ütközésvédelem)
- [x] Űrlap bekötve (elmenti a kérést; járat mező transzferhez; spamvédelem; hozzájárulási szöveg)
- [ ] **A hotel saját Supabase projektje** (külön fiók): supabase/README.md lépései, utána url + kulcs a src/i18n/site.ts `backend` részébe -> valós teszt (realtime, belépés)
- [ ] Az adatvédelmi szöveg és a hozzájárulási mondat csak a háttér bekötésekor kapcsol be (automatikus)
- [ ] Recepciós belépés létrehozása + staff lista (README 3. lépés), regisztráció kikapcsolása
- [ ] Domain él -> seo.indexable = true; Search Console; Lighthouse
- [ ] Jogi oldal: tulajdonos neve, utcai cím (megerősítés); a "Bejegyezve" dátum kivehető
- [x] Szabad napok / élő szobafoglaltság a weboldalon (2026-12-09)
- [ ] Később: e-mail értesítés a vendégnek, QR + recepciós beolvasás

## Később (2026-12-09)
- [ ] **Szoba-galéria:** minden szobához saját fotógaléria (szobánként több kép). Előfeltétel: a tulaj belső fotói szobánként, és hogy melyik fotó melyik szobanévhez (Kleopátra, Diana, II. Erzsébet, Hatsepszut) tartozik. A galéria a mostani szoba-modalra épüljön.
