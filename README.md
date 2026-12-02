# Siivousvuoro – työnjohdon demo

Selaimessa toimiva minidemo siivousyrityksen päivittäiseen työnjohtoon.

**Ongelma:** siivooja sairastuu aamulla, ja hänen päivän käyntinsä on siirrettävä korvaajille nopeasti ja oikein perustein.

**Demo:** https://KÄYTTÄJÄ.github.io/siivousvuoro-demo/ <!-- päivitetään julkaisun jälkeen -->

Kaikki henkilöt, asiakkaat ja tiedot ovat kuvitteellisia.

## Kokeile näin

1. Paina Aino Virtasen rivillä **Merkitse sairaaksi**.
2. **Kalliontorni 7.30:** kaksi ehdokasta. Kati Mäkelä on paras, koska hän tuntee kohteen. Pisteet näkyvät eriteltyinä. Kohteen avain on Ainolla, joten korvaajan valinnan yhteydessä näkyy varoitus.
3. Avaa **Karsitut – näytä syyt**: esimerkiksi Sanna Heikkilän työturvallisuuskortti on vanhentunut 3/2026.
4. **Remonttikohde 9.30:** vain Jonas Lindqvistillä on vaadittu tehosiivouskoulutus.
5. **Hammaslääkäriasema 13.00:** sopivaa korvaajaa ei ole, joten käynti siirtyy suoraan listalle **Siirrettävä – ota yhteys asiakkaaseen**. Lähin ehdokas Tiina Saar ehtisi Herttoniemestä vasta 13.15, kun Kallion pysäköinti lasketaan mukaan.
6. Vahvista korvaajat. Ne näkyvät aikajanalla vihreinä.
7. Kokeile myös, mitä tapahtuu, kun Jonas sairastuu: remonttikohteelta loppuvat ehdokkaat, ja karsintasyyt avautuvat automaattisesti.
8. **Palauta demodata** aloittaa alusta.

Demo käyttää kiinteää päivää, maanantaita 7.12.2026. Se toimii siis samoin katselupäivästä riippumatta.

## Käynnistys

Vaatimus: Node.js 20.19+ tai 22.12+ (kehitetty Node 26:lla).

```bash
npm install
npm run dev        # kehityspalvelin: http://localhost:5173/
npm test           # yksikkötestit (Vitest)
npm run build      # tuotantoversio kansioon dist/
npm run lint       # oxlint
```

Data tallentuu selaimen localStorageen. Jos tallennus on estetty (esim. yksityinen ikkuna), demo toimii silti, mutta muutokset eivät säily uudelleenlatauksen yli.

## Tekniikka ja rakenne

React + TypeScript + Vite. Korvaajalogiikka on puhdas TypeScript-moduuli erillään käyttöliittymästä.

```
src/
├── domain/                   Logiikka – ei Reactia eikä selainta
│   ├── types.ts              Tietomalli
│   ├── time.ts               Aika-apurit
│   ├── substitutes.ts        Korvaajalogiikka: ehdot, pisteytys, tilamuutokset
│   └── substitutes.test.ts   Yksikkötestit
├── data/
│   ├── demoData.ts           Kuvitteellinen esimerkkidata ja demopäivä
│   └── storage.ts            localStorage (try/catch, versioitu avain)
└── components/               Käyttöliittymä
    ├── DayView.tsx           Päivänäkymä: käynnit siivoojittain aikajanalla
    ├── CandidateList.tsx     Korvaajaehdokkaat, karsitut ja vahvistus
    ├── ToRescheduleList.tsx  Siirrettävät käynnit
    └── labels.ts             Suomenkieliset tekstit
schema.sql                    Sama tietomalli PostgreSQL-skeemana
.github/workflows/deploy.yml  Lint, testit, build ja julkaisu GitHub Pagesiin
```

**Miksi logiikka on erillään:** `substitutes.ts` saa datan parametrina ja palauttaa tuloksen uutena arvona. Siksi sen voi testata ilman selainta, ja se voidaan siirtää sellaisenaan backendiin. Logiikka palauttaa karsintasyyt rakenteisina tietoina, esim. `{ kind: 'expired_qualification', validUntil: '2026-03-31' }`. Käyttöliittymä muodostaa niistä tekstin. Näin testit tarkistavat päättelyä eivätkä sanamuotoja.

## Korvaajalogiikka

### Pakolliset ehdot

Ehdokas karsitaan, jos jokin ehdoista ei täyty. Kaikki syyt kerätään, jotta työnjohtaja näkee koko kuvan.

- Ei poissaoloa samana päivänä.
- Käynti mahtuu työaikaan.
- Kohteen vaatimat pätevyydet ovat voimassa **käyntipäivänä**. Puuttuva ja vanhentunut pätevyys erotellaan.
- Ei päällekkäisiä käyntejä.
- Siirtymä ehtii: edellisen käynnin loppu + ajoaika + kohdealueen pysäköinti ≤ käynnin alku. Sama tarkistus tehdään seuraavalle käynnille. Siirtymät lasketaan vain käyntien välillä, joten aamun matkaa kotoa ei lasketa.

### Pisteytys

| Peruste | Pisteet |
|---|---|
| Sama kotialue kuin kohteella | +30 |
| Puhuu asiakkaan toivomaa kieltä | +20 |
| Aiemmat käynnit kohteessa | +10 / käynti, enintään +30 |
| Tasainen kuormitus | −5 / jo varattu tunti |

Sama alue painaa eniten, koska siirtymät ovat siivousyrityksen suurin piilokustannus. Kuormitus vain tasaa: saman alueen etu vastaa kuuden tunnin kuormituseroa. Tasapisteissä ehdokkaat järjestetään nimen mukaan, jotta järjestys on aina sama. Painot ovat nimettyjä vakioita `substitutes.ts`:n alussa.

### Työnkulku

- Kun siivooja merkitään sairaaksi, käynnit, joille ei löydy yhtään ehdokasta, siirtyvät heti tilaan **Siirrettävä – ota yhteys asiakkaaseen**. Muut jäävät odottamaan työnjohtajan valintaa.
- Ehdokkaat lasketaan aina nykyisestä tilasta. Vahvistettu korvaaja näkyy heti varauksena muiden käyntien ehdokkaissa, joten samaa henkilöä ei voi varata kahteen paikkaan.
- Jos käynniltä loppuvat ehdokkaat vahvistusten jälkeen, näkyviin tulee huomautus ja painike, jolla käynnin voi siirtää siirrettäväksi.
- Jos kohteen avain on sairastuneella, näkyviin tulee varoitus. Se ei vaikuta pisteisiin.
- Käynti säilyttää tiedon alkuperäisestä siivoojasta, vaikka se siirtyisi useamman kerran.

### Testit

`npm test` ajaa 24 yksikkötestiä:

- vanhentunut pätevyys karsii (ja pätevyys kelpaa vielä viimeisenä voimassaolopäivänään)
- päällekkäisyys karsii
- liian lyhyt siirtymä karsii, kun pysäköinti lasketaan mukaan (pelkkä ajoaika olisi riittänyt)
- pisteytys järjestää ehdokkaat oikein, ja sama alue voittaa usean tunnin kuormituseron
- jos ehdokkaita ei ole, käynti siirtyy siirrettäväksi
- avainvaroitus
- vahvistus varaa korvaajan, ja toiselta käynniltä loppuvat ehdokkaat
- demodatan Aino-skenaario päästä päähän

## Tietomalli

| Entiteetti | Kentät |
|---|---|
| Työntekijä | nimi, kotialue, kielet, työaika, pätevyydet |
| Pätevyys | tyyppi (työturvallisuuskortti, tehosiivouskoulutus, turvallisuusselvitys, hygieniapassi), voimassa asti |
| Kohde | asiakas, alue, vaaditut pätevyydet, toivottu kieli, avaimen haltija |
| Käynti | kohde, päivä, alku, kesto, siivooja, alkuperäinen siivooja, tila |
| Poissaolo | työntekijä, päivä, syy |
| Alue | nimi, pysäköintiaika; alueiden väliset ajoajat |

[`schema.sql`](schema.sql) kuvaa saman mallin PostgreSQL-tietokantana. Siinä ovat enum-tyypit, viite-eheys, CHECK-ehdot ja indeksit päivänäkymän ja pisteytyksen kyselyille. Aiemmat käynnit ovat samassa `visit`-taulussa tilassa `completed`.

## Rajaukset ja jatkokehitys

Demossa on tarkoituksella yksi päivä ja selaimessa oleva data. Seuraavat askeleet:

- **Backend:** `schema.sql`:n mukainen kanta ja rajapinta. `substitutes.ts` siirtyy sellaisenaan palvelimelle.
- **Monen käyttäjän tila:** samanaikaiset vahvistukset tarvitsevat lukituksen tai versioinnin, ettei kahta työnjohtajaa varata samaa korvaajaa.
- **Ilmoitukset:** viesti korvaajalle ja tarvittaessa asiakkaalle.
- **Ajoajat** reittipalvelusta kiinteän taulukon sijaan, ja tarvittaessa myös aamun ensimmäinen matka kotoa.
- **Kumoaminen:** sairausmerkinnän ja vahvistuksen peruminen. Demossa tilalla on "Palauta demodata".
- **Useampi päivä:** poissaolo voi jatkua useita päiviä. Malli tukee tätä jo, koska poissaolo on päiväkohtainen.
