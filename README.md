# Demo - Siivousvuorojen suunnittelu

---

Selaimessa toimiva vuorosuunnittelujärjestelmä, joka suunnittelee siivousvuorot automaattisesti. Toimisto voi generoida uuden tai muokata generoitua vuorolistaa. Järjestelmä vastaanottaa sairaslomat sekä ylimääräiset tilaukset ja auttaa toimistoa järjestämään ylityön porrastusjärjestelmän avulla.

---

**Demo:** [Siivousvuorojen suunnittelu](https://cleaning-shift-planner.eemi-mantyla.workers.dev)

Jos jotain vikaa julkaisussa, niin paikallisesti:

Node.js 22.12+.

```bash
npm install
npm run dev
```

## Demon tarkoitus ja ratkaistava ongelma

Tarkoitus helpottaa työvuorosuunnittelua automatisoimalla työvuorolistojen luominen sekä hoitamalla poikkeustilanteet, kuten sairaslomat tai lisätilaukset, jotka saattavat aiheuttaa lisätyötä vuorosuunnitteluussa.

**Poikkeustilanteet**

- Ylimääräinen työtilaus jo julkaistulle työvuorolistalle
- Ylimääräinen työtilaus julkaisemattomalle työvuorolistalle
- Sairasloma julkaistulle työvuorolistalle

## Yksinkertainen läpikulku

Demossa voit katsoa `Tapahtumalokia`, selata vuorolistoja ja vierailla `Saldot` tai `Tilaukset` välilehdillä milloin haluat. Voit myös muokata generoituja listoja niiden ollessa *Luonnos-vaiheessa*. Demon saa käynnistettyä uudelleen `Palauta demo`-painikkeella yläpalkista. Parhaan kokemuksen saamiseksi voit noudattaa näitä steppejä:

- Avaa linkki ja luo ensimmäinen kolmen viikon työvuorolista oikealla sijaitsevasta `Tehtävät`-palkista
- Voit hyväksyä generoidun työvuorolistan samasta `Tehtävät`-palkista tarkastamisen jälkeen
- Etene **yksi** päivä ylhäältä löytyvästä `+1 päivä`-painikkeesta
- `Tehtävät`-palkkiin ilmestyy tilattu kertasiivous **jo julkaistulle listalle**. Tarjoa tämä lisätyönä samasta palkista.
- Porrastusjärjestelmä (ks. [tästä](#porrastusjärjestelmä)) lähettää automaattiset viestit työntekijöille, jotka voisivat tehdä vuoron. Palkissa simuloidaan työntekijöiden vastausta tarjottuun työhön (`Hyväksyy/Kieltäytyy`). Tämän jälkeen järjestelmä varoittaa, mikäli vuoroissa on huomautettavaa (ks. [tästä](#järjestelmän-säännöt-generointivaroitukset)). Toimisto hyväksyy vielä työntekijöiden vastaukset, ja vuorot kirjautuvat järjestelmään. Pääset takaisinpäin tarjousjärjestelmässä `Peru viimeisin tarjousvaihe`-painikkeella
- Kun olet simuloidusti vastannut työntekijöiden puolesta ja saanut vuoron täytettyä, etene kaksi päivää eteenpäin (-> to 8.10.) `+1 päivä`-painikkeella.
- Järjestelmään ilmestyy uusi kertatilaus **tulevalle listalle**. Generaattori hoitaa tämän.
- Etene viikko eteenpäin (-> to 15.10.) joko `+1 päivä`- tai `+1 viikko`-painikkeella
- Uudet vuorolistat täytyy julkaista, generoi uusi lista (menee hetki, koittakaa kestää)
- Tarkasta ja hyväksy uusi vuorolista, jossa mukana edeltävänä viikkona saapunut kertatilaus.
- Etene yksi päivä perjantaihin 16.10., jolloin Tommi ilmoittautuu sairaaksi.
- Porrastusjärjestelmä lähettää viestit. Simuloi vastaukset ja hyväksy.

> **Note** demoon ei ole rakennettu manuaalista vuorojen järjestelyä, mikäli kaikki ehdotetut työntekijät kieltäytyvät. `Tehtävät`-palkin `päättyneet tarjoukset`-pudotusvalikossa sekä yläpalkin `Tapahtumalokissa` kehotetaan toimistoa järjestelemään vuoro itse. Voit demossa tarjota vuoroa uudestaan ja hyväksyä simuloituna työntekijänä tai jättää vuoron roikkumaan. Jatkotoimenpiteiden koettiin putoavan demon raamien ulkopuolelle.


### Porrastusjärjestelmä

- **prioriteettiryhmät:** saman päivän työntekijät (vain lisätyö) -> tunneissa joustovaraa -> osa-aikaiset vapaapäivällä -> kokoaikaiset tasausvapaalla
- koko ryhmälle tarjotaan yhtä aikaa, ja nopein hyväksyjä saa vuoron
- toimisto hyväksyy tai hylkää; jos kukaan ei hyväksy, toimisto saa tiedon ja hoitaa asian itse

### Järjestelmän säännöt (generointi/varoitukset)

- Pyritään noudattamaan aina:
  - jokaisella siivouksella on pari, ja pari pysyy yhdessä koko päivän
  - työntekijä kuuluu enintään yhteen pariin päivässä, eikä hänellä ole päällekkäisiä
    vuoroja
  - sopimuskohtainen viikoittainen työpäiväkatto (100 % -> 5, 80 % -> 4, 60 % -> 3)
  - sairaat työntekijät eivät saa töitä

- Mahdollisuuksien mukaan:
  - pidä jokaisen työntekijän tunnit tavoitteessa 6 viikon tasoittumisjakson aikana
  - älä jätä ketään yksittäistä työntekijää kauas jälkeen
  - vältä yhden siivouksen päiviä
  - vältä yksittäisiä vapaapäiviä (työ–vapaa–työ)

## Rajaukset ja yksinkertaistukset

- Yksi 6 viikon tasoittumisjakso (kaksi 3 viikon jaksoa); arkipyhiä ei huomioida.
- Jokainen siivous kestää 4 h kahdessa kiinteässä vuorossa (AP 8–12, IP 13–17).
- Matkoja, reititystä ja asiakkaan pysyviä siivoojia ei mallinneta.
- Kaikki tila on selainkohtaista; yhteistä tietokantaa tai tunnistautumista ei ole.
- Lähtödata on keksittyä: 10 työntekijää, 50 asiakasta keksityillä nimillä ja osoitteilla.
