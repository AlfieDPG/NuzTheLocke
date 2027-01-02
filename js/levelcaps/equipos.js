// ---------- Los equipos de los líderes (js/levelcaps/index.js, «Próximo combate») ----------
//
// Lo que lleva cada uno en los juegos sin randomizar: { idJuego: { claveCombate: equipo } }. Un equipo es "74@12 95@14"
// (especie@nivel; las formas, con su id de PokeAPI, del 10001 en adelante). Los que cambian según tu inicial o tu
// versión: { inicial: [[especie, equipo], ...] } o { version: [["Negro", equipo], ...] }.
//
// De dónde salen: Rojo Fuego, HeartGold, Diamante y Platino, de los juegos descompilados por pret; Negro 2 y Boundless
// Black 2, de sus ROM; Añil, de su guía (guianil.pages.dev, dificultad Clásico); los demás, de Serebii. Comprobado que
// el nivel más alto de cada uno es el de ./datos.js.
//
// Sin equipo: los dominantes de Alola (el combate ya es ese Pokémon) y GS Vitro (sus rivales se ajustan al tuyo).

const EQUIPOS = {
  frlg: {
    "Gimnasio 1|Brock|Ciudad Plateada": "74@12 95@14",
    "Gimnasio 2|Misty|Ciudad Celeste": "120@18 121@21",
    "Gimnasio 3|Teniente Surge|Ciudad Carmín": "100@21 25@18 26@24",
    "Gimnasio 4|Erika|Ciudad Azulona": "71@29 114@24 45@29",
    "Gimnasio 5|Koga|Ciudad Fucsia": "109@37 89@39 109@37 110@43",
    "Gimnasio 6|Sabrina|Ciudad Azafrán": "64@38 122@37 49@38 65@43",
    "Gimnasio 7|Blaine|Isla Canela": "58@42 77@40 78@42 59@47",
    "Gimnasio 8|Giovanni|Ciudad Verde": "111@45 51@42 31@44 34@45 111@50",
    "Alto Mando|Lorelei|": "87@52 91@51 80@52 124@54 131@54",
    "Alto Mando|Bruno|": "95@51 107@53 106@53 95@54 68@56",
    "Alto Mando|Agatha|": "94@54 42@54 93@53 24@56 94@58",
    "Alto Mando|Lance|": "130@56 148@54 148@54 142@58 149@60",
    "Campeón|Azul|": {
      inicial: [
        [1, "18@59 65@57 112@59 103@59 130@61 6@63"],
        [4, "18@59 65@57 112@59 59@59 103@61 9@63"],
        [7, "18@59 65@57 112@59 130@59 59@61 3@63"]
      ]
    }
  },
  hgss: {
    "Gimnasio 1|Pegaso|Ciudad Malva": "16@9 17@13",
    "Gimnasio 2|Antón|Pueblo Azalea": "123@17 14@15 11@15",
    "Gimnasio 3|Blanca|Ciudad Trigal": "35@17 241@19",
    "Gimnasio 4|Morti|Ciudad Iris": "92@21 93@21 94@25 93@23",
    "Gimnasio 5|Aníbal|Ciudad Orquídea": "57@29 62@31",
    "Gimnasio 6|Yasmina|Ciudad Olivo": "81@30 81@30 208@35",
    "Gimnasio 7|Fredo|Pueblo Caoba": "86@30 87@32 221@34",
    "Gimnasio 8|Débora|Ciudad Endrino": "130@38 148@38 148@38 230@41",
    "Alto Mando|Mento|": "178@40 124@41 103@41 80@41 178@42",
    "Alto Mando|Koga|": "168@40 49@41 205@43 89@42 169@44",
    "Alto Mando|Bruno|": "237@42 106@42 107@42 95@43 68@46",
    "Alto Mando|Karen|": "197@42 45@42 94@45 198@44 229@47",
    "Campeón|Lance|": "130@46 149@49 149@49 142@48 6@48 149@50",
    "Gimnasio 9|Teniente Surge|Ciudad Carmín": "26@51 101@47 82@47 101@47 125@53",
    "Gimnasio 10|Sabrina|Ciudad Azafrán": "196@53 122@53 65@55",
    "Gimnasio 11|Misty|Ciudad Celeste": "55@49 195@49 131@52 121@54",
    "Gimnasio 12|Erika|Ciudad Azulona": "189@51 114@52 71@56 182@56",
    "Gimnasio 13|Sachiko|Ciudad Fucsia": "169@47 110@44 168@47 168@47 49@50",
    "Gimnasio 14|Brock|Ciudad Plateada": "75@51 111@51 139@53 95@54 141@52",
    "Gimnasio 15|Blaine|Islas Espuma": "219@54 126@54 78@59",
    "Gimnasio 16|Azul|Ciudad Verde": "103@55 59@58 112@58 130@52 68@56 18@60",
    "Monte Plateado|Rojo|Monte Plateado": "25@88 131@80 143@82 3@84 6@84 9@84"
  },
  dp: {
    "Gimnasio 1|Roco|Ciudad Pirita": "74@12 95@12 408@14",
    "Gimnasio 2|Gardenia|Ciudad Vetusta": "420@19 387@19 407@22",
    "Gimnasio 3|Brega|Ciudad Rocavelo": "307@27 67@27 448@30",
    "Gimnasio 4|Mananti|Ciudad Pradera": "130@27 195@27 419@30",
    "Gimnasio 5|Fantina|Ciudad Corazón": "426@32 94@34 429@36",
    "Gimnasio 6|Acerón|Ciudad Canal": "436@36 208@36 411@39",
    "Gimnasio 7|Inverna|Ciudad Puntaneva": "459@38 215@38 308@40 460@42",
    "Gimnasio 8|Lectro|Ciudad Marina": "26@46 424@47 224@47 405@49",
    "Alto Mando|Alecrán|": "269@53 267@53 416@54 214@54 452@57",
    "Alto Mando|Gaia|": "195@55 185@56 76@56 340@55 450@59",
    "Alto Mando|Fausto|": "78@58 208@57 426@58 428@57 392@61",
    "Alto Mando|Delos|": "122@59 203@59 308@60 65@60 437@63",
    "Campeón|Cintia|": "442@61 407@60 423@60 448@63 350@63 445@66"
  },
  platino: {
    "Gimnasio 1|Roco|Ciudad Pirita": "74@12 95@12 408@14",
    "Gimnasio 2|Gardenia|Ciudad Vetusta": "387@20 421@20 407@22",
    "Gimnasio 3|Fantina|Ciudad Corazón": "355@24 93@24 429@26",
    "Gimnasio 4|Brega|Ciudad Rocavelo": "307@28 67@29 448@32",
    "Gimnasio 5|Mananti|Ciudad Pradera": "130@33 195@34 419@37",
    "Gimnasio 6|Acerón|Ciudad Canal": "82@37 208@38 411@41",
    "Gimnasio 7|Inverna|Ciudad Puntaneva": "215@40 221@40 460@42 478@44",
    "Gimnasio 8|Lectro|Ciudad Marina": "135@46 26@46 405@48 466@50",
    "Alto Mando|Alecrán|": "469@49 212@49 416@50 214@51 452@53",
    "Alto Mando|Gaia|": "340@50 472@53 450@52 76@52 464@55",
    "Alto Mando|Fausto|": "229@52 136@55 78@53 392@55 467@57",
    "Alto Mando|Delos|": "122@53 196@55 437@54 65@56 475@59",
    "Campeón|Cintia|": "442@58 407@58 468@60 448@60 350@58 445@62"
  },
  oras: {
    "Gimnasio 1|Petra|Ciudad Férrica": "74@12 299@14",
    "Gimnasio 2|Marcial|Pueblo Azuliza": "66@14 296@16",
    "Gimnasio 3|Erico|Ciudad Malvalona": "81@19 100@19 82@21",
    "Gimnasio 4|Candela|Pueblo Lavacalda": "218@26 322@26 324@28",
    "Gimnasio 5|Norman|Ciudad Petalia": "289@28 288@28 289@30",
    "Gimnasio 6|Alana|Ciudad Arborada": "277@33 279@33 227@33 334@35",
    "Gimnasio 7|Vito y Leti|Ciudad Algaria": "337@45 338@45",
    "Gimnasio 8|Plubio|Arrecípolis": "370@44 340@44 364@44 119@44 350@46",
    "Alto Mando|Sixto|": "262@50 275@50 332@50 319@50 359@52",
    "Alto Mando|Fátima|": "356@51 354@51 302@51 354@51 477@53",
    "Alto Mando|Nívea|": "362@52 478@52 362@52 478@52 365@54",
    "Alto Mando|Dracón|": "334@53 330@53 230@53 330@53 373@55",
    "Campeón|Máximo|": "227@57 344@57 306@57 346@57 348@57 376@59"
  },
  xy: {
    "Gimnasio 1|Violeta|Ciudad Novarte": "283@10 666@12",
    "Gimnasio 2|Lino|Ciudad Relieve": "696@25 698@25",
    "Gimnasio 3|Corelia|Ciudad Yantra": "619@29 701@32 67@28",
    "Gimnasio 4|Amaro|Ciudad Témpera": "189@30 673@34 70@31",
    "Gimnasio 5|Lem|Ciudad Luminalia": "587@35 82@35 695@37",
    "Gimnasio 6|Valeria|Ciudad Romantis": "303@38 122@39 700@42",
    "Gimnasio 7|Ástrid|Ciudad Fluxus": "561@44 199@45 678@48",
    "Gimnasio 8|Édel|Ciudad Fractal": "460@56 615@55 713@59",
    "Alto Mando|Malva|": "668@63 324@63 609@63 663@65",
    "Alto Mando|Tileo|": "693@63 121@63 130@63 689@65",
    "Alto Mando|Narciso|": "707@63 476@63 212@63 681@65",
    "Alto Mando|Drácena|": "691@63 334@63 621@63 715@65",
    "Campeón|Dianta|": "701@64 697@65 699@65 711@65 706@66 282@68"
  },
  bw: {
    "Gimnasio 1|Millo / Maíz / Zeo|Ciudad Gres": {
      inicial: [
        [495, "506@12 513@14"],
        [498, "506@12 515@14"],
        [501, "506@12 511@14"]
      ]
    },
    "Gimnasio 2|Aloe|Ciudad Esmalte": "507@18 505@20",
    "Gimnasio 3|Camus|Ciudad Porcelana": "544@21 557@21 542@23",
    "Gimnasio 4|Camila|Ciudad Mayólica": "587@25 587@25 523@27",
    "Gimnasio 5|Yakón|Ciudad Fayenza": "552@29 536@29 530@31",
    "Gimnasio 6|Gerania|Ciudad Loza": "528@33 521@33 581@35",
    "Gimnasio 7|Junco|Ciudad Teja": "583@37 615@37 614@39",
    "Gimnasio 8|Lirio / Iris|Ciudad Caolín": "611@41 621@41 612@43",
    "Alto Mando|Anís|": "563@48 593@48 623@48 609@50",
    "Alto Mando|Lotto|": "560@48 510@48 553@48 625@50",
    "Alto Mando|Catleya|": "579@48 518@48 561@48 576@50",
    "Alto Mando|Marshal|": "538@48 539@48 534@48 620@50",
    "Castillo de N|N|": {
      version: [
        ["Negro", "644@52 565@50 584@50 567@50 571@50 601@50"],
        ["Blanco", "643@52 565@50 584@50 567@50 571@50 601@50"]
      ]
    },
    "Castillo de N|Ghechis|": "563@52 626@52 537@52 625@52 604@52 635@54",
    "Después de la Liga|Mirto (Campeón)|Liga Pokémon": "617@75 626@75 621@75 584@75 589@75 637@77"
  },
  b2w2: {
    "Gimnasio 1|Cheren|Ciudad Engobe": "504@11 506@13",
    "Gimnasio 2|Hiedra|Ciudad Hormigón": "109@16 544@18",
    "Gimnasio 3|Camus|Ciudad Porcelana": "541@22 557@22 542@24",
    "Gimnasio 4|Camila|Ciudad Mayólica": "587@28 180@28 523@30",
    "Gimnasio 5|Yakón|Ciudad Fayenza": "552@31 28@31 530@33",
    "Gimnasio 6|Gerania|Ciudad Loza": "528@37 227@37 581@39",
    "Gimnasio 7|Lirio|Ciudad Caolín": "621@46 330@46 612@48",
    "Gimnasio 8|Ciprián|Ciudad Marga": "565@49 321@49 593@51",
    "Alto Mando|Anís|": "563@56 426@56 623@56 609@58",
    "Alto Mando|Lotto|": "510@56 560@56 553@56 625@58",
    "Alto Mando|Catleya|": "518@56 579@56 561@56 576@58",
    "Alto Mando|Marshal|": "538@56 539@56 620@56 534@58",
    "Campeón|Iris|": "635@57 621@57 567@57 306@57 131@57 612@59"
  },
  boundless: {
    "Gimnasio 1|Cheren|Ciudad Engobe": "504@12 190@12 759@13 506@14",
    "Gimnasio 2|Hiedra|Ciudad Hormigón": "969@18 848@18 10235@19 757@19 544@20",
    "Gimnasio 3|Camus|Ciudad Porcelana": "557@25 666@25 850@26 743@26 542@27 212@27",
    "Gimnasio 4|Camila|Ciudad Mayólica": "871@31 587@31 523@31 10100@32 849@32 604@33",
    "Gimnasio 5|Yakón|Ciudad Fayenza": "450@35 552@35 750@35 472@36 537@36 530@37",
    "Gimnasio 6|Gerania|Ciudad Loza": "227@42 663@42 628@42 941@43 581@43 334@44",
    "Gimnasio 7|Lirio|Ciudad Caolín": "621@51 330@51 706@51 784@52 780@52 612@53",
    "Gimnasio 8|Ciprián|Ciudad Marga": "279@55 565@55 847@55 321@56 121@56 593@57",
    "Alto Mando|Anís|": "563@70 623@70 426@70 887@71 94@71 609@72",
    "Alto Mando|Lotto|": "510@70 553@70 560@70 461@71 983@71 359@72",
    "Alto Mando|Catleya|": "576@70 561@70 579@70 518@71 376@71 282@72",
    "Alto Mando|Marshal|": "538@70 539@70 620@70 701@71 534@71 448@72",
    "Campeón|Iris|": "621@71 635@71 706@72 784@72 149@73 612@74",
    "Gimnasio 9|Aníbal|Ciudad Orquídea": "237@80 979@80 914@81 68@81 308@82 62@82",
    "Gimnasio 10|Yasmina|Ciudad Olivo": "462@81 227@81 959@82 983@82 1000@82 208@83",
    "Gimnasio 11|Morti|Ciudad Iris": "426@82 477@82 442@82 623@83 429@83 94@84",
    "Gimnasio 12|Pegaso|Ciudad Malva": "823@82 472@82 468@82 430@83 398@83 18@84",
    "Gimnasio 13|Antón|Pueblo Azalea": "752@88 469@88 900@88 768@88 214@88 212@89",
    "Gimnasio 14|Blanca|Ciudad Trigal": "981@89 463@89 36@89 760@89 241@92 428@90",
    "Gimnasio 15|Fredo|Pueblo Caoba": "87@92 713@92 131@92 461@92 473@93 460@93",
    "Gimnasio 16|Débora|Ciudad Endrino": "621@92 130@92 445@92 784@92 230@93 691@93",
    "Alto Mando|Mento|": "437@94 178@94 981@94 956@94 381@95 80@95",
    "Alto Mando|Koga|": "970@95 545@95 49@95 169@95 1025@96 15@96",
    "Alto Mando|Bruno|": "237@96 106@96 979@96 992@96 794@97 68@97",
    "Alto Mando|Karen|": "861@97 461@97 430@97 491@98 229@98 197@98",
    "Campeón|Lance|": "445@98 130@98 998@98 1005@98 718@99 149@99",
    "Monte Plateado|Rojo|Monte Plateado": "25@101 150@103 3@102 9@102 143@101 6@103"
  },
  sm: {
    "Gran prueba (Melemele)|Kahuna Hala|": "56@14 296@14 739@15",
    "Gran prueba (Akala)|Kahuna Mayla|": "299@26 525@26 10126@27",
    "Gran prueba (Ula-Ula)|Kahuna Denio|": "302@38 552@38 10108@39",
    "Gran prueba (Poni)|Kahuna Hela|": "10106@47 423@47 330@47 750@48",
    "Alto Mando|Hala|": "297@54 57@54 760@54 62@54 740@55",
    "Alto Mando|Mayla|": "369@54 703@54 10111@54 476@54 10126@55",
    "Alto Mando|Zarala|": "302@54 426@54 781@54 478@54 770@55",
    "Alto Mando|Kahili|": "227@54 169@54 741@54 630@54 733@55",
    "Campeón|Kukui|": {
      inicial: [
        [722, "745@57 10104@56 628@56 462@56 143@56 727@58"],
        [725, "745@57 10104@56 628@56 462@56 143@56 730@58"],
        [728, "745@57 10104@56 628@56 462@56 143@56 724@58"]
      ]
    }
  },
  usum: {
    "Gran prueba (Melemele)|Kahuna Hala|": "66@15 296@15 739@16",
    "Gran prueba (Akala)|Kahuna Mayla|": "347@27 345@27 10126@28",
    "Gran prueba (Ula-Ula)|Kahuna Denio|": "302@43 552@43 10108@44",
    "Gran prueba (Poni)|Kahuna Hela|": "623@53 423@53 330@53 750@54",
    "Alto Mando|Hala|": "707@56 625@56 462@56 376@56 10106@57",
    "Alto Mando|Mayla|": "348@56 346@56 526@56 476@56 10126@57",
    "Alto Mando|Zarala|": "354@56 426@56 781@56 478@56 770@57",
    "Alto Mando|Kahili|": "628@56 701@56 741@56 630@56 733@57",
    "Campeón|Tilo|": {
      inicial: [
        [722, "10100@59 136@58 128@58 715@58 740@59 730@60"],
        [725, "10100@59 134@58 128@58 715@58 740@59 724@60"],
        [728, "10100@59 470@58 128@58 715@58 740@59 727@60"]
      ]
    }
  },
  swsh: {
    "Gimnasio 1|Percy|Pueblo Hoyuelo": "829@19 830@20",
    "Gimnasio 2|Cathy|Pueblo Amura": "118@22 846@23 834@24",
    "Gimnasio 3|Naboru|Ciudad Pistón": "38@25 59@25 851@27",
    "Gimnasio 4|Judith / Alistair|Pueblo Ladera": {
      version: [
        ["Espada", "237@34 675@34 865@35 68@36"],
        ["Escudo", "10179@34 778@34 864@35 94@36"]
      ]
    },
    "Gimnasio 5|Sally|Pueblo Plié": "10167@36 303@36 468@37 869@38",
    "Gimnasio 6|Morris / Mel|Pueblo Auriga": {
      version: [
        ["Espada", "689@40 213@40 874@41 839@42"],
        ["Escudo", "873@40 10177@40 875@41 131@42"]
      ]
    },
    "Gimnasio 7|Nerio|Pueblo Crampón": "560@44 687@45 435@45 862@46",
    "Gimnasio 8|Roy|Ciudad Artejo": "526@46 330@47 844@46 884@48",
    "Copa de Campeones|Roxy|": "510@47 454@47 560@47 877@48 861@49",
    "Copa de Campeones|Paul|": {
      inicial: [
        [810, "832@48 823@48 871@47 143@47 818@49"],
        [813, "832@48 823@48 871@47 143@47 812@49"],
        [816, "832@48 823@48 871@47 143@47 815@49"]
      ]
    },
    "Copa de Campeones|Berto|": "303@51 282@51 10162@52 858@53",
    "Copa de Campeones|Cathy|": "768@51 279@51 847@52 119@52 834@53",
    "Copa de Campeones|Judith / Alistair|": {
      version: [
        ["Espada", "701@52 853@52 865@53 870@53 68@54"],
        ["Escudo", "477@52 609@52 864@53 855@53 94@54"]
      ]
    },
    "Copa de Campeones|Roy|": "324@53 706@54 776@54 330@54 884@55",
    "Campeón|Lionel|": {
      inicial: [
        [810, "681@62 887@62 612@63 537@64 815@64 6@65"],
        [813, "681@62 887@62 612@63 866@64 818@64 6@65"],
        [816, "681@62 887@62 612@63 464@64 812@64 6@65"]
      ]
    }
  },
  anil: {
    "Gimnasio 1|Brock|Ciudad Plateada": "557@12 438@12 95@14",
    "Gimnasio 2|Misty|Ciudad Celeste": "118@22 419@22 121@23",
    "Gimnasio 3|Teniente Surge|Ciudad Carmín": "101@28 82@29 596@29 26@30",
    "Gimnasio 4|Erika|Ciudad Azulona": "465@37 185@38 549@38 45@39",
    "Gimnasio 5|Koga y Sachiko|Ciudad Fucsia": "691@48 452@48 169@49 15@49",
    "Gimnasio 6|Sabrina|Ciudad Azafrán": "981@53 576@53 10172@53 561@53 65@54",
    "Gimnasio 7|Blaine|Isla Canela": "324@56 776@57 192@58 157@58 229@59",
    "Gimnasio 8|Urano|Ciudad Verde": "123@64 214@64 141@64 469@65 127@66",
    "Alto Mando|Lorelei|": "699@68 124@69 461@69 473@69 131@70",
    "Alto Mando|Bruno|": "208@69 107@70 106@70 448@70 68@71",
    "Alto Mando|Agatha|": "169@70 429@71 623@71 609@71 94@72",
    "Alto Mando|Lance|": "612@71 230@72 635@72 10114@72 149@73",
    "Campeón|Azul|": {
      inicial: [
        [1, "18@73 214@74 73@73 65@74 464@73 6@75"],
        [4, "18@73 214@74 103@73 65@74 464@73 9@75"],
        [7, "18@73 214@74 59@73 65@74 464@73 3@75"]
      ]
    },
    "Hoenn|Norman|Museo de Ciudad Plateada": "287@11 300@11 294@12",
    "Hoenn|Candela|Ruta 21": "126@21 219@21 324@22",
    "Hoenn|Alana|Ruta 15": "357@26 279@26 227@26 334@27",
    "Hoenn|Erico|Ciudad Azulona": "587@36 125@36 604@36 310@37",
    "Hoenn|Petra|Ciudad Fucsia": "348@46 346@46 476@47 142@46",
    "Hoenn|Marcial|Ciudad Azafrán": "620@50 448@50 68@51 297@52 308@51",
    "Hoenn|Plubio|Isla Canela": "272@55 130@55 230@56 350@57 319@54",
    "Hoenn|Vito y Leti|Ruta 25 Sur": "338@67 337@67 344@67 475@68 282@68"
  }
};
// Diamante Brillante / Perla Reluciente, los de Diamante / Perla
EQUIPOS.bdsp = EQUIPOS.dp;

const leerEquipo = (texto) => texto.split(" ").map((cada) => {
  const [especie, nivel] = cada.split("@").map(Number);
  return { especie, nivel };
});

// null si no se sabe. Si no: { segun: "inicial" | "version" | "", opciones: [{ id, equipo: [{ especie, nivel }] }] }
export function equipoDe(idJuego, clave) {
  const suyo = (EQUIPOS[idJuego] || {})[clave];
  if (!suyo) return null;
  if (typeof suyo === "string") return { segun: "", opciones: [{ id: "", equipo: leerEquipo(suyo) }] };
  const [segun, opciones] = Object.entries(suyo)[0];
  return { segun, opciones: opciones.map(([id, texto]) => ({ id, equipo: leerEquipo(texto) })) };
}
