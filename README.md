# medtact-site

Site-ul medtact.ro, publicat prin GitHub Pages de pe ramura `main`.

## Cum anunți o grupă nouă pentru persoane fizice

Deschide `data/calendar.json` pe GitHub, apasă creionul și adaugă grupa în lista `grupe`:

```json
{
  "grupe": [
    { "data": "2027-01-17", "ora": "09:00", "loc": "Iași", "curs": "bls", "locuri": 12, "ocupate": 0, "pret": 199 }
  ]
}
```

- `data` se scrie an-lună-zi.
- `curs` poate fi `bls`, `angajati` sau `mobile`.
- Când cineva rezervă, crești `ocupate`. La `ocupate` egal cu `locuri`, site-ul scrie **Grupă completă**.
- Grupele trecute dispar singure. Când lista e goală, site-ul arată formularul **Următoarea grupă se formează acum**.

## Unde ajung cererile

Formularele (contact, rezervare grupă, ofertă din calculator) trimit prin FormSubmit la tuguidaniasi@gmail.com.
Prima cerere trimisă după publicare declanșează un email de activare de la FormSubmit. Se apasă o singură dată pe linkul de activare.

## Prețuri

Prețurile din calculator și din ofertă sunt în `assets/conversie.js`, la `CURSURI`. Dacă schimbi un preț, schimbă-l și în `cursuri.html` și `firme.html`.

## Statistici de vizite

Contorul e GoatCounter, fără cookie-uri. Contul se face pe goatcounter.com cu codul `medtact`. Clicurile pe Sună, WhatsApp, ofertă și rezervare apar ca evenimente separate.
