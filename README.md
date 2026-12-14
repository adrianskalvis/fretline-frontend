# Fretline: priekšgalsistēma (React)

Ģitāras lietotne: skaņotājs, akordi, dziesmas, kursi un nošu lasīšanas nodarbības.
Šī ir VTDT moduļa "Programmas koda rakstīšana" noslēguma darba priekšgalsistēma.
Dziesmas, kursus un akordu padomus pievieno administrators Laravel aizmugursistēmā, un React tos saņem caur API.

Aizmugursistēma: https://github.com/adrianskalvis/fretline-backend

## Sadaļas

| Sadaļa | Ko dara | Dati |
|---|---|---|
| Tuner | Skaņotājs ar mikrofonu, 13 skaņojumi un savi skaņojumi | pārlūkā |
| Chords | ~2000 akordu, meklēšana, favorīti, admina padomi | lokāli + `/api/chord-tips` |
| Songs | Meklēšana, filtri, dziesma nedēļā, kolekcijas, dziesmas skats ar transpose, capo, auto scroll un metronomu, Paste chords | `/api/home`, `/api/songs` |
| Learn | Notes: nošu lasīšana 8 posmos. Courses: admina kursi ar nodarbībām | lokāli + `/api/courses`, `/api/lessons` |
| Settings | Tēma (Light, Dark, System), displejs, A4, rezerves kopija | pārlūkā |

Lietotājam nav jāpiesakās. Progress, favorīti un saglabātās dziesmas glabājas pārlūkā (localStorage).

## Prasības

- Node.js 20 vai jaunāks
- Palaista aizmugursistēma (`php artisan serve` uz `http://127.0.0.1:8000`)

## Palaišana

```bash
git clone https://github.com/adrianskalvis/fretline-frontend.git
cd fretline-frontend
npm install
cp .env.example .env
npm run dev
```

Atver `http://localhost:5173`.

`.env` satur API adresi:

```
VITE_API_URL=http://127.0.0.1:8000/api
```

Ja aizmugursistēma nav palaista, Tuner, Chords, Notes un ielīmētās dziesmas strādā, bet API sadaļās rādās paziņojums ar pogu "Try again".

## Komandas

| Komanda | Ko dara |
|---|---|
| `npm run dev` | Izstrādes serveris |
| `npm test` | Vitest testi |
| `npm run typecheck` | TypeScript pārbaude |
| `npm run build` | Gatavā versija mapē `dist/` |

## Struktūra

```
src/
├── app/          maršruti (#/songs, #/learn ...), navigācija, taustiņi
├── components/   ChordDiagram, Fretboard, Staff, NotationView, Hero, ApiState
├── features/     tuner, chords, songs, learn, settings
├── lib/
│   ├── api/      Laravel API klients (fretline.ts), tipi, useApi
│   ├── audio/    mikrofons, skaņas, metronoms
│   ├── chords/   akordu bibliotēka
│   ├── learn/    nošu nodarbību posmi
│   ├── music/    notis, frekvences
│   ├── songs/    akordu lapas parsēšana, saglabātās dziesmas
│   ├── srs/      Leitner kartītes
│   └── storage/  localStorage datubāze un rezerves kopija
├── shared/       kopīgie tipi
└── styles/       global.css ar krāsu mainīgajiem (gaišais un tumšais režīms)
```

## Dizains

Krāsas ņemtas no Gosau ezera fotogrāfijām: debesu zils pogām, meža zaļš pareizām atbildēm, mākoņbalts fons.
Tumšajā režīmā ir vakara toņi. Visas krāsas ir CSS mainīgie failā `src/styles/global.css`.

## Credits

- Foto: [Daniel J. Schwarz](https://unsplash.com/@danieljschwarz), Unsplash (Unsplash License).
- Akordu dati: [@tombatossals/chords-db](https://github.com/tombatossals/chords-db).
- Nošu zīmēšana: [VexFlow](https://www.vexflow.com). Toņa noteikšana: [pitchy](https://github.com/ianprime0509/pitchy).

## Izcelsme un MI izmantošana

Balstīts uz manu iepriekšējo projektu Fretline (Preact). Šajā versijā kods pārnests uz React, Cloudflare Worker meklēšana aizstāta ar Laravel API, pievienoti kursi, kolekcijas, mediji un tumšais režīms.

Claude un Claude Code izmantoti plānošanai, koda rakstīšanai un pārnešanai no Preact uz React (VTDT MI izmantošanas kārtība, līmenis "atļauts"). Kodu pārbaudīju, palaidu un spēju izskaidrot.
