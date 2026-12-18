# Slideshow uit een Drive-map als achtergrond voor big slides

## Waarom

Big slides tonen nu één vaste foto. Staff willen een reeks foto's (een uitstap,
het toneel, het schoolleven) laten wisselen achter een melding, zonder telkens
zelf één foto te moeten kiezen. Nieuwe foto's in de map moeten vanzelf op het
bord komen.

## Wat staff doen

- In **Mededelingen → Afbeelding** plakken ze de deellink van een Google
  Drive-**map** in plaats van een fotolink. Dat is alles.
- De map delen ze met het e-mailadres van de service account (Lezer), net als
  de Sheet. De map hoeft **niet** "iedereen met de link" te zijn.
- Optioneel: een nieuwe kolom **Slideshow Time** (seconden per foto) in
  **Settings**, per scherm. Leeg = 6 seconden.

## Hoe het eruitziet

- Met **Volledig beeld** aangevinkt: de foto's vullen het hele scherm en vloeien
  in elkaar over; titel en tekst blijven erover op de donkere verloop-laag,
  zoals nu.
- Zonder dat vinkje: de foto's wisselen in het vak naast de tekst (posterweergave).
- Volgorde: elke dag anders geschud, maar vast binnen de dag. Bij een
  periodieke big slide gaat de slideshow bij de volgende burst verder waar hij
  stopte, in plaats van steeds met dezelfde foto te beginnen.
- Gsm-weergave: enkel de eerste foto.
- Map leeg, niet gedeeld of onbereikbaar: de slide valt terug op de gewone
  tekst op de schoolkleur. Het scherm is nooit leeg of kapot.

## Regels

- Alleen afbeeldingen uit de map zelf (geen submappen), maximaal 100.
- De lijst wordt een kwartier bewaard; nieuwe foto's verschijnen dus binnen ±15
  minuten.
- Privacy: foto's van leerlingen gaan ook naar het cloudbord, tenzij **Enkel op
  bord** aangevinkt is. Dat werkt al zo voor elke melding; de README zegt het
  er expliciet bij.

## Aanpakken

- **Gedeeld Google Foto's-album** (afgevallen): Google laat sinds maart 2025
  geen gedeelde albums meer uitlezen via de API. Kan enkel door de publieke
  pagina te scrapen, wat stilletjes kan breken.
- **Drive-map, foto's publiek gedeeld** (afgevallen): elke foto moet dan
  "iedereen met de link" zijn, en wie de map vult vergeet dat.
- **Drive-map gedeeld met de service account, foto's via het bord geserveerd**
  (gekozen door Tanguy: Drive-map; serveerwijze is mijn keuze): officiële API, dezelfde
  toegang als de Sheet, de map blijft privé.

## Technisch (aan de bouwer)

- Drive API v3 `files.list` met scope `drive.readonly`, gefilterd op
  `'<map-id>' in parents and mimeType contains 'image/' and trashed = false`.
  Herken een maplink aan `/drive/folders/<id>` in `directImageUrl`.
- Een route op het bord (bv. `/api/photo/<id>`) haalt de foto met de service
  account op in schermformaat (~1920 px breed, niet het origineel van 5 MB) en
  geeft hem door met lange cache-headers. Enkel afbeeldingen worden
  geserveerd; de service account ziet sowieso alleen wat met hem gedeeld is.
- `BoardMessage` krijgt een lijst foto-URL's naast `imageUrl`.
- De **Drive API** moet aangezet worden in het Google Cloud-project
  (`infoborden`) — een stap voor Tanguy, in de README te vermelden.
