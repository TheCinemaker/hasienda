# Itiner: élő szobafoglaltság az oldalon (átadás, 2026-12-09)

Projekt: `/Volumes/Céges_SSD/Vállalkozás/Projektek/hasienda` (Astro, Netlify a GitHub `main` ágáról épít).
Előbb olvasd el: `CLAUDE.md` (állandó szabályok), `BRIEF.md`, `TODO.md`.

## Cél
A vendég már az oldalon lássa, van-e szabad szoba:
- a naptárban a teljesen foglalt éjszakák nem választhatók,
- a foglalási ablakban a dátumok kiválasztása után azonnal megjelenik, hogy van-e szabad szoba; ha nincs, a „Foglalási kérés elküldése” gomb nem küld (WhatsApp / e-mail marad).
Csak a **megerősített** (`confirmed`) foglalások számítanak foglaltnak. A recepció továbbra is minden kérést kézzel bírál el.

## Állapot
| Ág / commit | Mi | Kint van? |
|---|---|---|
| `main` @ `c2224c3` | „Fizetés a szálláson” szöveg + a küldés utáni szöveg már nem ígér megerősítést | **Nincs pusholva** (a user még nem hagyta jóvá) |
| `availability` @ `6011b73` | Élő foglaltság (lásd lent) | Csak helyben, **nincs tesztelve böngészőben, az adatbázisban nincs telepítve** |

Változott fájlok az `availability` ágon:
- `supabase/migrations/20261209b_availability.sql` – két új, csak olvasó függvény: `room_availability(p_arrival, p_departure) → int` és `full_nights(p_from, p_to) → setof date`. `security definer`, `anon` futtathatja, vendégadatot nem ad vissza.
- `src/scripts/dates.ts` – lekéri a telt éjszakákat (14 hónap), letiltja őket a naptárban; a távozás nem nyúlhat át telt éjszakán; foglalási ablakban `#avail` szöveg + `bookForm.dataset.full`.
- `src/pages/[lang]/index.astro` – `#avail` elem a dátumok alatt; a küldés blokkolva, ha `data-full="1"`.
- `src/i18n/*.ts` – `availOk`, `availNone` (8 nyelv; hu/de/it/es tegező, fr/ru/ar udvarias).
- `src/styles/global.css` – `.avail` stílus.

## Lépések
1. **Migráció a hotel Supabase-projektjébe** (`gzduwmudefsxzbwqsfez`, lásd `src/i18n/site.ts` → `backend`). ⚠️ Éles adatbázis, külső művelet: csak a user kifejezett jóváhagyásával. A `20261209b_availability.sql` tartalmát kell lefuttatni (SQL editor vagy `supabase db push`). Más ügyfél projektjébe soha.
   **A claude.ai-hoz bekötött Supabase connector NEM a hotel fiókja** (ott csak a `tasashazkezelo` szervezet / `kezelotarsashaz` projekt van, ami másik ügyfélé) – azzal semmit ne futtass. A hotel projektje külön fiókban van; a belépési e-mail nincs feljegyezve (valószínűleg a hotel címe, nem megerősített) → a migrációt a user futtatja a hotel fiókjából, vagy ad hozzáférést.
2. **Ellenőrzés curl-lel** (anon kulccsal, a kulcs nyilvános, a `site.ts`-ben van):
   - `POST {url}/rest/v1/rpc/full_nights` `{"p_from":"<ma>","p_to":"<ma+425>"}` → JSON dátumtömb (lehet üres).
   - `POST {url}/rest/v1/rpc/room_availability` `{"p_arrival":"…","p_departure":"…"}` → szám 0–4.
   - Ellenőrizd, hogy `anon` kulccsal a `bookings` tábla továbbra sem olvasható (`GET {url}/rest/v1/bookings` → üres vagy 401/permission).
3. **Böngészőteszt** (Node ≥ 22 kell a buildhez; a gépen alapból Node 20 van, a sandbox-tmp-ben volt egy ideiglenes Node 22). `npm run build`, `dist` kiszolgálása, majd:
   - telt nap kipróbálása: a recepciós felületen (`/admin/`) vagy tesztadattal hozz létre megerősített foglalást mind a 4 szobára ugyanarra a napra → a naptárban az a nap szürke; a foglalási ablakban az „nincs szabad szoba” szöveg jelenik meg, a nagy gomb nem küld. **A tesztfoglalásokat utána töröld**, és ehhez is kérj jóváhagyást, mert éles adat.
   - szabad időszak → „Jó hír…” szöveg, a küldés működik.
   - háttér nélkül / hálózati hiba esetén: nincs szöveg, minden a régi módon működik.
   - képernyőképek: mobil 390 px + desktop, és az arab (RTL) változat is (`CLAUDE.md` szabály).
4. **Retina / villogás**: görgetés közben is nézd meg a teljes oldalt nagy felbontáson (ma volt egy villogásos hiba a GPU-rétegek miatt, javítva a `425b8a6`-ban).
5. **Összefésülés**: `availability` → `main`. **Push csak a user kifejezett kérésére** (a push élesít a Netlify-on).
6. `TODO.md` frissítése: „tényleges szabad-szoba ellenőrzés a foglalósávban” kész; a `supabase/README.md`-be a migráció sorrendje.

## Nyitott, nem ennek a feladatnak a része
- Elutasításkor a vendég nem kap automatikus e-mailt (admin „Elutasítás” csak állapotot vált) → később kész „telt ház” válaszsablon.
- A vendégnek küldött visszaigazoló e-mailbe (Supabase `send-confirmation` függvény) a user kérésére **nem** került be a fizetési mondat.
- Mobil Lighthouse: teljesítmény 77 (LCP 6,6 s – a hero szöveg beúszó animációja késlelteti), akadálymentesség 90 (menügomb neve, kontraszt).
- Lábléc „Designed & built by SA Software” → jelenleg a user privát gmail-címére mutat; kérdés, hogy cégesre cseréljük-e.
