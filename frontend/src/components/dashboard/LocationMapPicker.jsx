import { useEffect, useMemo, useState } from 'react'
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import { VENUE_PRICING, classifyVenuePricing } from '../../utils/venuePricing.js'

const DEFAULT_CENTER = [45.6427, 25.5887]
const BRASOV_BBOX = '45.55,25.45,45.75,25.75'

const redMarkerIcon = L.divIcon({
  className: 'dashboard-map-marker',
  html: '<span class="dashboard-map-marker__pin"></span>',
  iconSize: [28, 36],
  iconAnchor: [14, 36],
})

const blueMarkerIcon = L.divIcon({
  className: 'dashboard-map-marker',
  html: '<span class="dashboard-map-marker__pin dashboard-map-marker__pin--paid"></span>',
  iconSize: [28, 36],
  iconAnchor: [14, 36],
})

export const CURATED_BRASOV_VENUES = {
  football: [
    // Paid – baloane / baze private / închiriere DAIS
    { id: 'brasov-pro-arena', lat: 45.7080607, lon: 25.5805722, label: 'Pro Arena (balon fotbal), Calea Feldioarei 98, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-blue-arena', lat: 45.6808219, lon: 25.5550653, label: 'Blue Arena (balon fotbal), Str. Lânii 68, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-teren-rio', lat: 45.6605738, lon: 25.5581536, label: 'Teren Rio (balon fotbal), Str. Fânarului 2B, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-park-arena-football', lat: 45.6188998, lon: 25.6431092, label: 'Park Arena (teren sintetic), Str. Nucului 28, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-arena-brasov', lat: 45.6169642, lon: 25.6675601, label: 'Arena Brașov (balon fotbal), Str. Gospodarilor 2, Săcele', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-all-times', lat: 45.6104525, lon: 25.6588188, label: 'Baza Sportivă All Times (balon minifotbal), DN1 nr. 32, Timișul de Jos', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-elite-arena-football', lat: 45.6133374, lon: 25.6584598, label: 'Elite Arena (teren sintetic), Calea București 17, Săcele', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-complex-carpati', lat: 45.6493753, lon: 25.6426299, label: 'Complex Sportiv Carpați (teren sintetic), Str. Zizinului 119, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-baza-metrom-football', lat: 45.6326948, lon: 25.6271111, label: 'Baza Sportivă Metrom (teren fotbal), Str. Carpaților 66, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-stadion-municipal', lat: 45.6596303, lon: 25.5691261, label: 'Stadionul Municipal, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-stadion-tineretului', lat: 45.6647711, lon: 25.5856299, label: 'Stadionul Tineretului Silviu Ploeșteanu, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-minibaza-tractorul', lat: 45.6653892, lon: 25.6152886, label: 'Minibaza Parcul Tractorul, Str. Turnului 5, Brașov', venuePricing: VENUE_PRICING.PAID },
    // Free – parcuri publice și terenuri școlare
    { id: 'brasov-parc-sportiv', lat: 45.6631673, lon: 25.6127313, label: 'Parcul Sportiv (Tractorul), Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-teren-racadau', lat: 45.635225, lon: 25.607874, label: 'Teren sintetic Bd. Valea Cetății (Răcădău), Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-aleea-violetelor-football', lat: 45.6520381, lon: 25.6297985, label: 'Teren fotbal Aleea Violetelor, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-colegiu-remus-radulet', lat: 45.646671, lon: 25.6419066, label: 'Teren fotbal Colegiul Tehnic Remus Răduleț, Str. Zizinului 106, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-colegiu-transilvania', lat: 45.649404, lon: 25.6025043, label: 'Teren fotbal Colegiul Tehnic Transilvania, Str. Iuliu Maniu 52, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-scoala-30-football', lat: 45.6648487, lon: 25.5997792, label: 'Teren fotbal Școala Gimnazială nr. 30, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-fundatura-harmanului-football', lat: 45.667023, lon: 25.6368272, label: 'Teren fotbal Fundătura Hărmanului, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-drumul-cernatului', lat: 45.6479269, lon: 25.649988, label: 'Teren fotbal Drumul Cernatului, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-parc-centrul-civic', lat: 45.6526617, lon: 25.6111292, label: 'Teren fotbal Parcul Centrul Civic, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-parc-timis-triaj', lat: 45.6740454, lon: 25.6450065, label: 'Teren fotbal Parcul Timiș-Triaj, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-parc-soarelui-football', lat: 45.6367625, lon: 25.633063, label: 'Teren fotbal Parcul Soarelui, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-parc-stefan-cel-mare', lat: 45.6397683, lon: 25.6311303, label: 'Teren fotbal Parcul Bd. Ștefan cel Mare, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-str-popa-sapca-football', lat: 45.6500737, lon: 25.6194973, label: 'Teren fotbal Str. Popa Șapcă, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-str-agricultorilor-football', lat: 45.665013, lon: 25.5745438, label: 'Teren fotbal Str. Agricultorilor, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-scoala-2-football', lat: 45.6425562, lon: 25.6322564, label: 'Teren fotbal Școala Gimnazială nr. 2 Diaconu Coresi, Bd. Ștefan cel Mare 15, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-scoala-1-football', lat: 45.6364059, lon: 25.6121477, label: 'Teren fotbal Școala Gimnazială nr. 1, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-str-harmanului-football', lat: 45.6614629, lon: 25.6272474, label: 'Teren fotbal Str. Hărmanului 80 (lângă Autogara 3), Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-calea-bucuresti-football', lat: 45.6479007, lon: 25.6194389, label: 'Teren fotbal Calea București (lângă Dedeman 2), Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-bd-saturn-football', lat: 45.645457, lon: 25.6317042, label: 'Teren fotbal Bd. Saturn 15 (Apollo), Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-str-argintului-football', lat: 45.6747211, lon: 25.5968224, label: 'Teren fotbal Str. Argintului, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-liceul-sportiv-football', lat: 45.6383991, lon: 25.5870374, label: 'Teren fotbal Liceul Sportiv, Str. Poarta Schei 39, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-coresi-football', lat: 45.6729596, lon: 25.6166529, label: 'Teren fotbal Coresi Shopping Resort, Str. Zaharia Stancu 1, Brașov', venuePricing: VENUE_PRICING.FREE },
  ],
  basketball: [
    { id: 'brasov-sala-sporturilor', lat: 45.6602764, lon: 25.6179581, label: 'Sala Sporturilor Dumitru Popescu Colibași, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-park-arena-basketball', lat: 45.6188998, lon: 25.6431092, label: 'Park Arena (sală baschet), Str. Nucului 28, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-metrom-basketball', lat: 45.6326948, lon: 25.6271111, label: 'Baza Sportivă Metrom (sală), Str. Carpaților 66, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-carpati-basketball', lat: 45.6493753, lon: 25.6426299, label: 'Complex Sportiv Carpați (sală), Str. Zizinului 119, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-parc-sportiv-basketball', lat: 45.6631673, lon: 25.6127313, label: 'Parcul Sportiv (Tractorul), Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-parc-centrul-civic-basketball', lat: 45.6526617, lon: 25.6111292, label: 'Teren baschet Parcul Centrul Civic (module FIBA), Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-aleea-tampa-basketball', lat: 45.6412192, lon: 25.5960953, label: 'Teren baschet Aleea Tiberiu Brediceanu (sub Tâmpa), Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-str-argintului-basketball', lat: 45.6747211, lon: 25.5968224, label: 'Teren baschet Str. Argintului (module FIBA), Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-str-bronzului-basketball', lat: 45.6685081, lon: 25.5945476, label: 'Teren baschet Str. Bronzului, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-parc-timis-triaj-basketball', lat: 45.6740454, lon: 25.6450065, label: 'Teren baschet Parcul Timiș-Triaj, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-str-popa-sapca-basketball', lat: 45.6500737, lon: 25.6194973, label: 'Teren baschet Str. Popa Șapcă, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-bd-saturn-basketball', lat: 45.645457, lon: 25.6317042, label: 'Teren baschet Bd. Saturn 15 (Apollo), Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-liceul-sportiv-basketball', lat: 45.6383991, lon: 25.5870374, label: 'Teren baschet Liceul Sportiv, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-aleea-violetelor-basketball', lat: 45.6520381, lon: 25.6297985, label: 'Teren baschet Aleea Violetelor, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-liceul-silvic-basketball', lat: 45.6379275, lon: 25.6390616, label: 'Teren baschet Liceul Silvic Rucăreanu, Aleea Minerva, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-calea-bucuresti-basketball', lat: 45.6479007, lon: 25.6194389, label: 'Teren baschet Calea București (lângă Dedeman 2), Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-scoala-2-basketball', lat: 45.6425562, lon: 25.6322564, label: 'Teren baschet Școala Gimnazială nr. 2 Diaconu Coresi, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-scoala-30-basketball', lat: 45.6648487, lon: 25.5997792, label: 'Teren baschet Școala Gimnazială nr. 30, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-str-harmanului-basketball', lat: 45.6614629, lon: 25.6272474, label: 'Teren baschet Str. Hărmanului 80, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-fundatura-harmanului-basketball', lat: 45.667023, lon: 25.6368272, label: 'Teren baschet Fundătura Hărmanului, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-parc-soarelui-basketball', lat: 45.6367625, lon: 25.633063, label: 'Teren baschet Parcul Soarelui, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-parc-stefan-cel-mare-basketball', lat: 45.6397683, lon: 25.6311303, label: 'Teren baschet Parcul Bd. Ștefan cel Mare, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-scoala-1-basketball', lat: 45.6364059, lon: 25.6121477, label: 'Teren baschet Școala Gimnazială nr. 1, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-coresi-basketball', lat: 45.6729596, lon: 25.6166529, label: 'Teren baschet Coresi Shopping Resort, Str. Zaharia Stancu 1, Brașov', venuePricing: VENUE_PRICING.FREE },
  ],
  volleyball: [
    { id: 'brasov-sala-sporturilor-volleyball', lat: 45.6602764, lon: 25.6179581, label: 'Sala Sporturilor Dumitru Popescu Colibași, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-park-arena-volleyball', lat: 45.6188998, lon: 25.6431092, label: 'Park Arena (sală volei), Str. Nucului 28, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-metrom-volleyball', lat: 45.6326948, lon: 25.6271111, label: 'Baza Sportivă Metrom (sală), Str. Carpaților 66, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-carpati-volleyball', lat: 45.6493753, lon: 25.6426299, label: 'Complex Sportiv Carpați (sală), Str. Zizinului 119, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-parc-sportiv-volleyball', lat: 45.6631673, lon: 25.6127313, label: 'Parcul Sportiv (Tractorul), Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-parc-centrul-civic-volleyball', lat: 45.6526617, lon: 25.6111292, label: 'Teren volei Parcul Centrul Civic, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-aleea-violetelor-volleyball', lat: 45.6520381, lon: 25.6297985, label: 'Teren volei Aleea Violetelor, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-parc-soarelui-volleyball', lat: 45.6367625, lon: 25.633063, label: 'Teren volei Parcul Soarelui, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-parc-timis-triaj-volleyball', lat: 45.6740454, lon: 25.6450065, label: 'Teren volei Parcul Timiș-Triaj, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-colegiu-transilvania-volleyball', lat: 45.649404, lon: 25.6025043, label: 'Teren volei Colegiul Tehnic Transilvania, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-scoala-30-volleyball', lat: 45.6648487, lon: 25.5997792, label: 'Teren volei Școala Gimnazială nr. 30, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-fundatura-harmanului-volleyball', lat: 45.667023, lon: 25.6368272, label: 'Teren volei Fundătura Hărmanului, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-coresi-volleyball', lat: 45.6729596, lon: 25.6166529, label: 'Teren volei Coresi Shopping Resort, Str. Zaharia Stancu 1, Brașov', venuePricing: VENUE_PRICING.FREE },
    { id: 'brasov-teren-racadau-volleyball', lat: 45.635225, lon: 25.607874, label: 'Teren multisport Bd. Valea Cetății (Răcădău), Brașov', venuePricing: VENUE_PRICING.FREE },
  ],
  tennis: [
    { id: 'brasov-olimpia-tennis', lat: 45.6390506, lon: 25.5871214, label: 'Baza Sportivă Olimpia (5 terenuri zgură), Str. George Coșbuc 2, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-metrom-tennis', lat: 45.6326948, lon: 25.6271111, label: 'Baza Sportivă Metrom (teren zgură), Str. Carpaților 66, Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-elite-arena-tennis', lat: 45.6133374, lon: 25.6584598, label: 'Elite Arena (teren tenis), Calea București 17, Săcele', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-aleea-tampa-tennis', lat: 45.6412192, lon: 25.5960953, label: 'Teren tenis Aleea Tiberiu Brediceanu (sub Tâmpa), Brașov', venuePricing: VENUE_PRICING.FREE },
  ],
  workout: [
    {
      id: 'brasov-workout-aleea-mercur',
      lat: 45.6397177,
      lon: 25.6394111,
      label: 'Parc Calisthenics (Aleea Mercur 5), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-workout-turnului-tractorul',
      lat: 45.666298,
      lon: 25.6120403,
      label: 'Parcul Tractorul - Street Workout (Str. Turnului 3), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-workout-valea-cetatii',
      lat: 45.635225,
      lon: 25.607874,
      label: 'Parcul Răcădău - aparate fitness (Bd. Valea Cetății 13), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-workout-craiter',
      lat: 45.6510026,
      lon: 25.6340947,
      label: 'Parc Street Workout Craiter (Str. Crinului), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-workout-noua-darste',
      lat: 45.6131665,
      lon: 25.6464584,
      label: 'Parc Calisthenics Noua-Dârste (Str. Murelor), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
  ],
  gym: [
    { id: 'brasov-drfit-star', lat: 45.6436471, lon: 25.5977821, label: 'Dr.FIT (Star Shopping Center, Str. Nicolae Bălcescu 62), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-evolution-bartolomeu', lat: 45.6634892, lon: 25.5790824, label: 'Evolution Fitness (Str. Stadionului 2, Bartolomeu), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-world-class-afi', lat: 45.6507058, lon: 25.6106941, label: 'World Class AFI Brașov (Bd. 15 Noiembrie 78), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-big-gym', lat: 45.654084, lon: 25.6134231, label: 'Big Gym (Str. Mihail Kogălniceanu 15A), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-area-gym', lat: 45.6611618, lon: 25.6106459, label: 'Area Gym (Unirea Shopping Center, Bd. Gării 3A), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-18gym-unirea', lat: 45.6611618, lon: 25.6106459, label: '18GYM Unirea Mall (Bd. Gării 3A), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-18gym-astra', lat: 45.6461443, lon: 25.6285575, label: '18GYM Astra (Str. Ferenc Szemler 12-14), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-18gym-coresi', lat: 45.6653892, lon: 25.6152886, label: '18GYM Coresi (Str. Turnului 5), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-18gym-zizinului', lat: 45.6487413, lon: 25.6458266, label: '18GYM Zizinului (Str. Zizinului 128), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-stay-fit-tractorul', lat: 45.6765913, lon: 25.5995951, label: 'Stay Fit Tractorul (Str. Ioan Popasu 52), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-professional-gym', lat: 45.6540104, lon: 25.6237996, label: 'Professional Gym (Str. Brândușelor 74), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-belaqva-kronwell', lat: 45.6603808, lon: 25.61446, label: 'Belaqva Spa & Wellness (Hotel Kronwell, Bd. Gării 7), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-belaqva-coresi', lat: 45.6710402, lon: 25.6194695, label: 'Belaqva Active Wellness (Coresi, Str. Zaharia Stancu 1), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-energym-astra', lat: 45.6461443, lon: 25.6285575, label: 'Energym Fitness Club (Str. Ferenc Szemler 14), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-grand-fitness-rulmentul', lat: 45.6812734, lon: 25.6151887, label: 'Grand Fitness Rulmentul (Str. 13 Decembrie 96), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-grand-fitness-astra', lat: 45.6321439, lon: 25.6275743, label: 'Grand Fitness Astra (Str. Poienelor 5), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-we-play-fitness', lat: 45.6653892, lon: 25.6152886, label: 'We Play Fitness Club (Str. Turnului 5), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-enjoy-fitness', lat: 45.6336523, lon: 25.6244404, label: 'Enjoy Fitness (Str. Colonia Metrom 2), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-ironwill-gym', lat: 45.6655455, lon: 25.5980705, label: 'Ironwill Gym (Str. Gloriei 11), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-barre-fitness', lat: 45.6563068, lon: 25.5903104, label: 'Barre Fitness Academy (Str. Avram Iancu 52), Brașov', venuePricing: VENUE_PRICING.PAID },
    { id: 'brasov-my-private-gym', lat: 45.658512, lon: 25.6055376, label: 'My Private Gym (Str. Nicolae Teclu 11B), Brașov', venuePricing: VENUE_PRICING.PAID },
  ],
  climbing: [
    {
      id: 'brasov-natural-high-climbing',
      lat: 45.6268,
      lon: 25.628,
      label: 'Natural High (Str. Panselelor 2, Metrom), Brașov',
      venuePricing: VENUE_PRICING.PAID,
    },
    {
      id: 'brasov-pietrele-lui-solomon-climbing',
      lat: 45.6362,
      lon: 25.5618,
      label: 'Pietrele lui Solomon - cățărare outdoor, Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-canion-7-scari-climbing',
      lat: 45.5568,
      lon: 25.6709,
      label: 'Canionul 7 Scări - zonă outdoor climbing, Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-tampa-outdoor-climbing',
      lat: 45.6412,
      lon: 25.6031,
      label: 'Tâmpa - zonă stâncă pentru cățărare, Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
  ],
  swimming: [
    {
      id: 'brasov-swimming-paradisul-acvatic',
      lat: 45.6734175,
      lon: 25.5851193,
      label: 'Paradisul Acvatic (Bd. Griviței), Brașov',
      venuePricing: VENUE_PRICING.PAID,
    },
    {
      id: 'brasov-swimming-sala-sporturilor',
      lat: 45.6602764,
      lon: 25.6179581,
      label: 'Sala Sporturilor - bazin (Bd. Gării), Brașov',
      venuePricing: VENUE_PRICING.PAID,
    },
  ],
  running: [
    {
      id: 'brasov-running-titulescu',
      lat: 45.6461231,
      lon: 25.5920257,
      label: 'Parcul Nicolae Titulescu, Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-running-sportiv-tractorul',
      lat: 45.6631673,
      lon: 25.6127313,
      label: 'Parcul Sportiv (Tractorul), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-running-lacul-noua',
      lat: 45.6137296,
      lon: 25.6392855,
      label: 'Lacul Noua - alei de alergare, Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-running-brediceanu',
      lat: 45.636807,
      lon: 25.5878293,
      label: 'Aleea Tiberiu Brediceanu (Sub Tâmpa), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
  ],
}

export default function LocationMapPicker({ sport, locationQuery, onMarkerSelect, hideMeta = false }) {
  const [markers, setMarkers] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const selectedSport = (sport || '').trim()
  const sportKey = normalizeSportKey(selectedSport)

  const curatedMarkers = useMemo(() => {
    const list = CURATED_BRASOV_VENUES[sportKey] ?? []
    const query = (locationQuery || '').trim().toLowerCase()
    const enrichedList = list.map((item) => ({
      ...item,
      venuePricing: item.venuePricing ?? classifyVenuePricing({ label: item.label }),
    }))
    if (!query) {
      return enrichedList
    }
    return enrichedList.filter((item) => item.label.toLowerCase().includes(query))
  }, [sportKey, locationQuery])

  useEffect(() => {
    if (!selectedSport) {
      setMarkers([])
      setError('')
      setIsLoading(false)
      return undefined
    }

    let cancelled = false

    async function loadMarkers() {
      const curatedNow = dedupeMarkers(curatedMarkers)
      if (curatedNow.length > 0) {
        setMarkers(curatedNow)
        setIsLoading(false)
      } else {
        setIsLoading(true)
      }
      setError('')
      try {
        const fromOverpass = await fetchSportVenuesFromOverpass(sportKey)
        if (cancelled) {
          return
        }

        const merged = dedupeMarkers([...fromOverpass, ...curatedMarkers])
        setMarkers(merged)
      } catch {
        if (!cancelled) {
          setMarkers(dedupeMarkers(curatedMarkers))
          if (curatedMarkers.length === 0) {
            setError('Could not load map places right now.')
          }
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    loadMarkers()
    return () => {
      cancelled = true
    }
  }, [selectedSport, sportKey, curatedMarkers])

  return (
    <div className="dashboard-mini-map">
      <MapContainer
        center={markers[0] ? [markers[0].lat, markers[0].lon] : DEFAULT_CENTER}
        zoom={markers.length ? 13 : 12}
        scrollWheelZoom
        className="dashboard-mini-map__leaflet"
      >
        <TileLayer attribution="" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <RecenterMap markers={markers} />
        {markers.map((marker) => (
          <Marker
            key={marker.id}
            position={[marker.lat, marker.lon]}
            icon={resolveMarkerPricing(sportKey, marker.venuePricing) === VENUE_PRICING.PAID ? blueMarkerIcon : redMarkerIcon}
            eventHandlers={{
              click: () =>
                onMarkerSelect({
                  ...marker,
                  venuePricing: resolveMarkerPricing(sportKey, marker.venuePricing),
                }),
            }}
          />
        ))}
      </MapContainer>
      {!hideMeta && !selectedSport && (
        <p className="dashboard-mini-map__meta">Select a sport to see locations on the map.</p>
      )}
      {!hideMeta && selectedSport && isLoading && markers.length === 0 && (
        <p className="dashboard-mini-map__meta">Loading locations...</p>
      )}
      {!hideMeta && selectedSport && !isLoading && !error && markers.length === 0 && (
        <p className="dashboard-mini-map__meta">Nu s-au gasit locatii pentru acest sport in Brașov.</p>
      )}
      {!hideMeta && error && <p className="dashboard-mini-map__meta dashboard-mini-map__meta--error">{error}</p>}
    </div>
  )
}

function RecenterMap({ markers }) {
  const map = useMap()

  useEffect(() => {
    if (!markers.length) {
      map.setView(DEFAULT_CENTER, 12)
      return
    }
    if (markers.length === 1) {
      map.setView([markers[0].lat, markers[0].lon], 14)
      return
    }
    const bounds = L.latLngBounds(markers.map((m) => [m.lat, m.lon]))
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 14 })
  }, [map, markers])

  return null
}

async function fetchSportVenuesFromOverpass(sportKey) {
  if (sportKey === 'swimming') {
    return []
  }

  const filterBlocks = buildOverpassQueryBlocks(sportKey)
  const query = `
[out:json][timeout:25];
(
${filterBlocks}
);
out center 25;
`

  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(query)}`,
  })

  if (!response.ok) {
    throw new Error('Overpass request failed')
  }

  const payload = await response.json()
  return (payload.elements ?? [])
    .map((element) => {
      const lat = element.lat ?? element.center?.lat
      const lon = element.lon ?? element.center?.lon
      if (lat == null || lon == null) {
        return null
      }
      if (!isReliableVenue(element.tags)) {
        return null
      }
      const label = buildVenueLabel(element.tags)
      return {
        id: `osm-${element.type}-${element.id}`,
        lat: Number(lat),
        lon: Number(lon),
        label,
        venuePricing: classifyVenuePricing({ label, tags: element.tags }),
      }
    })
    .filter(Boolean)
}

function buildOverpassQueryBlocks(sportKey) {
  if (sportKey === 'workout') {
    return `
  node["leisure"="fitness_station"]["name"](${BRASOV_BBOX});
  way["leisure"="fitness_station"]["name"](${BRASOV_BBOX});
  node["sport"="fitness"]["name"](${BRASOV_BBOX});
  way["sport"="fitness"]["name"](${BRASOV_BBOX});
  node["leisure"="sports_centre"]["sport"="fitness"]["name"](${BRASOV_BBOX});
  way["leisure"="sports_centre"]["sport"="fitness"]["name"](${BRASOV_BBOX});`
  }

  if (sportKey === 'gym') {
    return `
  node["leisure"="fitness_centre"]["name"](${BRASOV_BBOX});
  way["leisure"="fitness_centre"]["name"](${BRASOV_BBOX});
  node["sport"="fitness"]["name"](${BRASOV_BBOX});
  way["sport"="fitness"]["name"](${BRASOV_BBOX});
  node["club"="sport"]["sport"="fitness"]["name"](${BRASOV_BBOX});
  way["club"="sport"]["sport"="fitness"]["name"](${BRASOV_BBOX});`
  }

  if (sportKey === 'climbing') {
    return `
  node["sport"="climbing"]["name"](${BRASOV_BBOX});
  way["sport"="climbing"]["name"](${BRASOV_BBOX});
  node["sport"="bouldering"]["name"](${BRASOV_BBOX});
  way["sport"="bouldering"]["name"](${BRASOV_BBOX});
  node["leisure"="sports_centre"]["sport"="climbing"]["name"](${BRASOV_BBOX});
  way["leisure"="sports_centre"]["sport"="climbing"]["name"](${BRASOV_BBOX});
  node["natural"="cliff"]["name"](${BRASOV_BBOX});
  way["natural"="cliff"]["name"](${BRASOV_BBOX});`
  }

  if (sportKey === 'running') {
    return `
  node["leisure"="park"]["name"](${BRASOV_BBOX});
  way["leisure"="park"]["name"](${BRASOV_BBOX});
  node["leisure"="track"]["name"](${BRASOV_BBOX});
  way["leisure"="track"]["name"](${BRASOV_BBOX});
  node["route"="running"]["name"](${BRASOV_BBOX});
  way["route"="running"]["name"](${BRASOV_BBOX});`
  }

  const filters = {
    football: ['"sport"="soccer"', '"sport"="football"'],
    basketball: ['"sport"="basketball"'],
    volleyball: ['"sport"="volleyball"', '"sport"="beachvolleyball"'],
    tennis: ['"sport"="tennis"'],
  }

  const sportFilters = filters[sportKey] ?? ['"leisure"="pitch"']
  return sportFilters
    .map(
      (filter) => `
  node["leisure"="pitch"][${filter}]["name"](${BRASOV_BBOX});
  way["leisure"="pitch"][${filter}]["name"](${BRASOV_BBOX});
  node["leisure"="sports_centre"][${filter}]["name"](${BRASOV_BBOX});
  way["leisure"="sports_centre"][${filter}]["name"](${BRASOV_BBOX});
  node["leisure"="stadium"][${filter}]["name"](${BRASOV_BBOX});
  way["leisure"="stadium"][${filter}]["name"](${BRASOV_BBOX});`,
    )
    .join('\n')
}

function dedupeMarkers(markers) {
  const seen = new Set()
  const result = []

  for (const marker of markers) {
    const key = `${marker.label.toLowerCase()}|${marker.lat.toFixed(4)}|${marker.lon.toFixed(4)}`
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    result.push(marker)
  }

  return result
}

function normalizeSportKey(rawSport) {
  const key = (rawSport || '').trim().toLowerCase()
  const aliases = {
    fotbal: 'football',
    football: 'football',
    baschet: 'basketball',
    basketball: 'basketball',
    volei: 'volleyball',
    volleyball: 'volleyball',
    workout: 'workout',
    gym: 'gym',
    inot: 'swimming',
    înot: 'swimming',
    swimming: 'swimming',
    alergare: 'running',
    running: 'running',
    climbing: 'climbing',
    catarare: 'climbing',
    cățărare: 'climbing',
    escalada: 'climbing',
    escaladă: 'climbing',
    tennis: 'tennis',
    tenis: 'tennis',
  }
  return aliases[key] ?? key
}

function resolveMarkerPricing(sportKey, markerPricing) {
  if (sportKey === 'gym') {
    return VENUE_PRICING.PAID
  }
  if (sportKey === 'swimming') {
    return VENUE_PRICING.PAID
  }
  if (sportKey === 'workout' || sportKey === 'running') {
    return VENUE_PRICING.FREE
  }
  return markerPricing
}

function buildVenueLabel(tags) {
  const name = tags?.name?.trim()
  const street = tags?.['addr:street']?.trim()
  const houseNumber = tags?.['addr:housenumber']?.trim()
  const suburb = tags?.['addr:suburb']?.trim() || tags?.suburb?.trim()

  if (name && street && houseNumber) {
    return `${name}, ${street} ${houseNumber}, Brașov`
  }
  if (name && street) {
    return `${name}, ${street}, Brașov`
  }
  if (name && suburb) {
    return `${name}, ${suburb}, Brașov`
  }
  if (name) {
    return `${name}, Brașov`
  }
  if (street && houseNumber) {
    return `${street} ${houseNumber}, Brașov`
  }
  if (street) {
    return `${street}, Brașov`
  }
  if (suburb) {
    return `${suburb}, Brașov`
  }
  return 'Locatie sportiva, Brașov'
}

function isReliableVenue(tags) {
  const name = tags?.name?.trim()
  if (!name) {
    return false
  }

  const sport = (tags?.sport || '').toLowerCase()
  const leisure = (tags?.leisure || '').toLowerCase()
  const natural = (tags?.natural || '').toLowerCase()

  if (leisure === 'pitch' || leisure === 'sports_centre' || leisure === 'stadium') {
    return true
  }
  if (leisure === 'fitness_station' || leisure === 'fitness_centre') {
    return true
  }
  if (sport === 'fitness' || sport === 'climbing' || sport === 'bouldering') {
    return true
  }
  return natural === 'cliff'
}
