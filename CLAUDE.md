# medtact-site

Site-ul medtact.ro al lui Dan Țugui (MEDTACT, Țugui Dan PFA, CUI 53999242): cursuri de prim ajutor pentru
persoane fizice și firme, Iași. HTML static, fără build. GitHub Pages publică ramura `main` pe medtact.ro (CNAME),
de obicei în 1-2 minute. Dan nu e programator: explică în română, simplu, fără jargon.

## Reguli de lucru

- Lucrează pe o ramură, testează local (python3 -m http.server + Playwright), apoi pune pe `main` doar după
  acordul lui Dan în conversație. Ce ajunge pe `main` e public imediat.
- Textele de pe site respectă skill-ul de scriere naturală al lui Dan: propoziții directe, sentence case,
  fără ghilimele (bold în loc), fără emoji, fără umflarea importanței.
- Nu inventa recenzii, clienți, logo-uri de firme sau cifre. Cifrele de pe prima pagină vin din registrul real.
- Nu schimba prețuri, comisioane sau texte legale fără decizia explicită a lui Dan.
- La schimbarea unui fișier CSS sau JS, crește versiunea din linkuri (`style.css?v=N`, `conversie.js?v=N`)
  pe toate paginile, ca telefoanele să nu păstreze versiunea veche.

## Pagini

| Fișier | Ce face |
|---|---|
| `index.html` | Prima pagină: metronom RCP, cifre reale din registru, bandă spre calculator, galerie |
| `cursuri.html` | Cele 3 cursuri cu prețuri, calendar de grupe (`data/calendar.json`), rezervare, date structurate Course |
| `firme.html` | Calculator de preț cu ofertă PDF, reînnoirea certificatelor, material PDF Iașisting |
| `parteneri.html` | Program pentru consultanți SSM, comision 5%, formular de înscriere |
| `parinti.html` | Curs pentru părinți (sugar și copil), 3 ore, 149 lei; calendar `data-calendar="parinti"`, rezervare |
| `control-itm.html` | Test de 8 întrebări pentru angajatori (Legea 319/2006, art. 10), scor, lipsuri, raport pe email (FormSubmit `_autoresponse`) |
| `recomanda.html` | Absolvenții recomandă o firmă; recompensa: reîmprospătare gratuită dacă firma face cursul |
| `contact.html` | Formular de contact; acceptă `?tip=reinnoire&serie=...`, `?tip=firma&n=...` |
| `oferta.html` | Oferta A4 generată din parametri (noindex). `src=dan` = ofertă trimisă de Dan, cu eveniment de deschidere |
| `unelte.html` | Doar pentru Dan (noindex, fără link): ofertă personalizată pentru o firmă, linkuri de partener |

## Fișiere importante

- `assets/conversie.js`: tot ce aduce clienți. Aici sunt:
  - `CURSURI`: prețurile pe trepte (1-9, 10-19, 20+) pentru `angajati`, `mobile`, `bls`.
  - `pretGrupa()`: tariful minim de grupă. Totalul nu scade când crește grupul (10-11 angajați plătesc ca 9,
    20-28 ca 19). Calculatorul, oferta și uneltele folosesc toate această funcție.
  - trimiterea formularelor prin FormSubmit (activat 29.11.2026; codul din `CFG.form` ascunde adresa de email),
    cu WhatsApp și email ca rezervă la eroare.
  - partenerii: `?ref=COD` se ține minte 90 de zile și apare în cereri și pe ofertă.
  - statistici GoatCounter (medtact.goatcounter.com) cu evenimente pentru apeluri, WhatsApp, oferte, rezervări.
- `assets/main.js`: meniu, metronom, galerie cu mărire, animații.
- `data/calendar.json`: grupele deschise (format în README.md). Câmpul `curs` decide pagina: `bls` pe cursuri.html, `parinti` pe parinti.html. Lista goală = formular de așteptare.
- `data/parteneri.json`: `"COD": {"nume", "firma"}`, ca numele partenerului să apară pe oferte.
- `README.md`: instrucțiuni pentru Dan (grupe noi, prețuri, statistici).

Dacă se schimbă un preț: `CURSURI` din `conversie.js`, tabelele și notele din `cursuri.html`, textul din
`firme.html`, exemplul de comision din `parteneri.html` și datele structurate din `cursuri.html`.

## Legături externe

- Verificarea certificatelor: https://tuguidaniasi-wq.github.io/medtact-verify/ (repo separat `medtact-verify`,
  registru cu nume criptate; vezi CLAUDE.md de acolo). Site-ul citește `certificates.json` pentru cifre.
- Recenzii Google: https://g.page/r/CRb8FK2TGa2PEBM/review (în subsol, pe prima pagină și la verificare).
- Profil Google Business: MEDTACT, categoria Centru de formare, zone Iași, Pașcani, Roman, Târgu Frumos.
- Telefon și WhatsApp: 0790 383 235 (wa.me/40790383235).
- Cererile din formulare ajung în Gmail; un filtru le ține departe de Spam.
