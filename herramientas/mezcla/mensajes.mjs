// Los textos de «Más generaciones» que no salen de los datos oficiales, en los cinco idiomas de Negro 2 / Blanco 2. Los usa
// ../generar-textos-mezcla.mjs. Las descripciones de las habilidades, en habilidades.txt.
//
// Dentro de los textos:  {P} el Pokémon, {A} el ataque, {O} el objeto, {H} la habilidad y {E} la estadística de los que habla
// el juego en ese momento; {ataque:N}, {objeto:nombre}, {habilidad:N}: el nombre oficial de uno en concreto

export const IDIOMAS = ["es", "en", "fr", "it", "de"];

// El tipo hada en su icono (js/randomizer/mezcla-iconos.js)
export const ICONO_HADA = { es: "HADA", en: "FAIRY", fr: "FÉE", it: "FOLLET.", de: "FEE" };

// ---------- En combate ----------

// Los de una sola forma, por orden
export const COMBATE = [
  ["¡El Ataque de {P} ha subido!", "{P}’s Attack rose!", "L’Attaque de {P} augmente !", "L’Attacco di {P} aumenta!", "Angriff von {P} steigt!"],
  ["¡La Defensa de {P} ha subido!", "{P}’s Defense rose!", "La Défense de {P} augmente !", "La Difesa di {P} aumenta!", "Verteidigung von {P} steigt!"],
  ["¡El Ataque Especial de {P} ha subido!", "{P}’s Sp. Atk rose!", "L’Attaque Spéciale de {P} augmente !", "L’Attacco Speciale di {P} aumenta!", "Spezial-Angriff von {P} steigt!"],
  ["¡La Defensa Especial de {P} ha subido!", "{P}’s Sp. Def rose!", "La Défense Spéciale de {P} augmente !", "La Difesa Speciale di {P} aumenta!", "Spezial-Verteidigung von {P} steigt!"],
  ["¡La Velocidad de {P} ha subido!", "{P}’s Speed rose!", "La Vitesse de {P} augmente !", "La Velocità di {P} aumenta!", "Initiative von {P} steigt!"],
  ["¡El suelo se ha llenado de electricidad!", "Electricity is running across the ground!", "Le sol se charge d’électricité !", "Il terreno si riempie di elettricità!", "Der Boden steht unter Strom!"],
  ["La electricidad del suelo ha desaparecido.", "The electricity on the ground faded.", "L’électricité du sol a disparu.", "L’elettricità del terreno è svanita.", "Der Strom am Boden ist verschwunden."],
  ["¡El suelo se ha cubierto de hierba!", "Grass has grown all over the ground!", "Le sol se couvre d’herbe !", "Il terreno si ricopre d’erba!", "Der Boden ist mit Gras bedeckt!"],
  ["La hierba del suelo ha desaparecido.", "The grass on the ground disappeared.", "L’herbe du sol a disparu.", "L’erba del terreno è scomparsa.", "Das Gras am Boden ist verschwunden."],
  ["¡Una niebla ha cubierto el suelo!", "Mist now covers the ground!", "Une brume recouvre le sol !", "La nebbia ricopre il terreno!", "Nebel bedeckt den Boden!"],
  ["La niebla del suelo se ha disipado.", "The mist on the ground lifted.", "La brume du sol s’est dissipée.", "La nebbia si è diradata.", "Der Nebel am Boden hat sich verzogen."],
  ["¡El suelo se nota extraño!", "The ground feels strange!", "Le sol devient étrange !", "Il terreno sembra strano!", "Der Boden fühlt sich seltsam an!"],
  ["¡El suelo ha vuelto a la normalidad!", "The ground is back to normal!", "Le sol est redevenu normal !", "Il terreno è tornato normale!", "Der Boden ist wieder normal!"],
  ["¡Hace un sol abrasador!", "The sunlight is scorching!", "Le soleil est brûlant !", "Il sole è rovente!", "Die Sonne brennt glühend heiß!"],
  ["El sol abrasador se ha calmado.", "The scorching sunlight has faded.", "Le soleil brûlant s’est calmé.", "Il sole rovente si è attenuato.", "Die glühende Sonne lässt nach."],
  ["¡Ha empezado a diluviar!", "It’s pouring down!", "Des trombes d’eau s’abattent !", "Inizia a diluviare!", "Es gießt in Strömen!"],
  ["¡Ha dejado de diluviar!", "The downpour has stopped!", "Les trombes d’eau ont cessé !", "Il diluvio è cessato!", "Der strömende Regen hört auf!"],
  ["¡El ataque de Agua se ha evaporado con este sol!", "The Water-type attack dried up in the scorching sun!", "L’attaque Eau s’est évaporée au soleil !", "L’attacco Acqua è evaporato al sole!", "Die Wasser-Attacke ist in der Sonne verdampft!"],
  ["¡El diluvio ha apagado el ataque de Fuego!", "The downpour put out the Fire-type attack!", "Les trombes d’eau ont éteint l’attaque Feu !", "Il diluvio ha spento l’attacco Fuoco!", "Der Regen hat die Feuer-Attacke gelöscht!"],
  ["¡Un viento misterioso protege a los Pokémon de tipo Volador!", "A strange wind is shielding Flying-type Pokémon!", "Un vent étrange protège les Pokémon de type Vol !", "Un vento strano protegge i Pokémon di tipo Volante!", "Ein seltsamer Wind schützt Pokémon vom Typ Flug!"],
  ["¡El viento misterioso ha amainado!", "The strange wind has died down!", "Le vent étrange est tombé !", "Il vento strano si è placato!", "Der seltsame Wind hat sich gelegt!"],
  ["¡Se nota un aura oscura en el combate!", "A dark aura fills the battlefield!", "Une aura ténébreuse envahit le terrain !", "Un’aura oscura riempie il campo!", "Eine dunkle Aura erfüllt das Kampffeld!"],
  ["¡Se nota un aura de hada en el combate!", "A fairy aura fills the battlefield!", "Une aura féerique envahit le terrain !", "Un’aura fatata riempie il campo!", "Eine Feen-Aura erfüllt das Kampffeld!"],
  ["¡Las auras hacen ahora el efecto contrario!", "All auras now have the opposite effect!", "Les auras ont maintenant l’effet inverse !", "Le aure ora hanno l’effetto opposto!", "Alle Auren wirken nun umgekehrt!"],
  ["¡El resto del equipo gana Exp. gracias a {objeto:Exp. Share}!", "The rest of your team gained Exp. Points thanks to the {objeto:Exp. Share}!", "Le reste de l’équipe gagne des Points Exp. grâce au {objeto:Exp. Share} !", "Il resto della squadra guadagna Punti Esp. con {objeto:Exp. Share}!", "Der Rest des Teams erhält E.-Punkte durch {objeto:Exp. Share}!"],
  ["¡Los Pokémon de alrededor tienen menos Ataque!", "Nearby Pokémon’s Attack got weaker!", "Les Pokémon alentour ont moins d’Attaque !", "I Pokémon vicini hanno meno Attacco!", "Der Angriff aller anderen wird schwächer!"],
  ["¡Los Pokémon de alrededor tienen menos Defensa!", "Nearby Pokémon’s Defense got weaker!", "Les Pokémon alentour ont moins de Défense !", "I Pokémon vicini hanno meno Difesa!", "Die Verteidigung aller anderen wird schwächer!"],
  ["¡Los Pokémon de alrededor tienen menos Ataque Especial!", "Nearby Pokémon’s Sp. Atk got weaker!", "Les Pokémon alentour ont moins d’Attaque Spéciale !", "I Pokémon vicini hanno meno Attacco Speciale!", "Der Spezial-Angriff aller anderen wird schwächer!"],
  ["¡Los Pokémon de alrededor tienen menos Defensa Especial!", "Nearby Pokémon’s Sp. Def got weaker!", "Les Pokémon alentour ont moins de Défense Spéciale !", "I Pokémon vicini hanno meno Difesa Speciale!", "Die Spezial-Verteidigung aller anderen wird schwächer!"],
  ["¡Los que han caído le dan fuerzas!", "It draws strength from the fallen!", "Il tire sa force des Pokémon K.O. !", "Trae forza dai compagni caduti!", "Besiegte Mitstreiter geben ihm Kraft!"],
  ["¡Va a moverse antes de lo normal!", "It can act faster than normal!", "Il peut agir plus vite que d’habitude !", "Può agire più in fretta del solito!", "Es kann schneller handeln als sonst!"],
  ["¡{P} caerá dentro de tres turnos!", "{P} will faint in three turns!", "{P} sera K.O. dans trois tours !", "{P} andrà KO fra tre turni!", "{P} wird in drei Runden besiegt!"],
  ["¡El {habilidad:256} lo ha llenado todo!", "{habilidad:256} filled the area!", "Le {habilidad:256} envahit le terrain !", "Il {habilidad:256} ha invaso il campo!", "{habilidad:256} breitet sich aus!"],
  ["¡El {habilidad:256} se ha disipado!", "The {habilidad:256} wore off!", "Le {habilidad:256} s’est dissipé !", "Il {habilidad:256} è svanito!", "{habilidad:256} hat sich verflüchtigt!"],
  ["¡Una lluvia de iones cae sobre el combate!", "A shower of ions rains down on the battle!", "Une pluie d’ions s’abat sur le terrain !", "Una pioggia di ioni cade sul campo!", "Ein Ionenregen geht über dem Kampffeld nieder!"],
  ["¡{ataque:694} protege a tu equipo!", "{ataque:694} is protecting your team!", "{ataque:694} protège votre équipe !", "{ataque:694} protegge la tua squadra!", "{ataque:694} schützt dein Team!"],
  ["¡{ataque:694} protege al equipo rival!", "{ataque:694} is protecting the opposing team!", "{ataque:694} protège l’équipe ennemie !", "{ataque:694} protegge la squadra nemica!", "{ataque:694} schützt das gegnerische Team!"],
  ["¡{ataque:694} ya no protege a tu equipo!", "Your team’s {ataque:694} wore off!", "{ataque:694} ne protège plus votre équipe !", "{ataque:694} non protegge più la tua squadra!", "{ataque:694} schützt dein Team nicht mehr!"],
  ["¡{ataque:694} ya no protege al equipo rival!", "The opposing team’s {ataque:694} wore off!", "{ataque:694} ne protège plus l’équipe ennemie !", "{ataque:694} non protegge più la squadra nemica!", "{ataque:694} schützt das gegnerische Team nicht mehr!"],
  ["¡Una red pegajosa rodea a tu equipo!", "A sticky web surrounds your team!", "Une toile gluante entoure votre équipe !", "Una rete vischiosa circonda la tua squadra!", "Ein klebriges Netz umgibt dein Team!"],
  ["¡Una red pegajosa rodea al equipo rival!", "A sticky web surrounds the opposing team!", "Une toile gluante entoure l’équipe ennemie !", "Una rete vischiosa circonda la squadra nemica!", "Ein klebriges Netz umgibt das gegnerische Team!"],
  ["¡La red pegajosa de tu equipo ha desaparecido!", "The sticky web around your team is gone!", "La toile gluante de votre équipe a disparu !", "La rete intorno alla tua squadra è sparita!", "Das Netz um dein Team ist verschwunden!"],
  ["¡La red pegajosa del equipo rival ha desaparecido!", "The sticky web around the opposing team is gone!", "La toile gluante de l’équipe ennemie a disparu !", "La rete intorno alla squadra nemica è sparita!", "Das Netz um das gegnerische Team ist verschwunden!"],
  ["¡{objeto:Assault Vest} no deja usar movimientos de estado!", "The {objeto:Assault Vest} prevents the use of status moves!", "{objeto:Assault Vest} : capacités de statut impossibles !", "{objeto:Assault Vest} impedisce di usare mosse di stato!", "{objeto:Assault Vest} lässt keine Status-Attacken zu!"]
];

// Cómo se nombra a cada uno: el propio, uno salvaje y el del rival
export const QUIEN = {
  es: ["{P}", "el {P} salvaje", "el {P} enemigo"],
  en: ["{P}", "the wild {P}", "the foe’s {P}"],
  fr: ["{P}", "le {P} sauvage", "le {P} ennemi"],
  it: ["{P}", "{P} selvatico", "{P} nemico"],
  de: ["{P}", "das wilde {P}", "das gegnerische {P}"]
};
// (lo que se junta: de el → del)
export const JUNTAR = { es: [["de el ", "del "], ["a el ", "al "]], fr: [["de le ", "du "], ["à le ", "au "]] };

// Los que cambian según de quién sea ({S}, uno de los de arriba), por orden
export const DE_CADA_UNO = [
  ["¡{S} está absorbiendo energía!", "{S} is absorbing power!", "{S} absorbe de l’énergie !", "{S} assorbe energia!", "{S} nimmt Energie auf!"],
  ["¡{S} no puede usar {A} por {ataque:675}!", "{S} can’t use {A} because of {ataque:675}!", "{ataque:675} empêche {S} d’utiliser {A} !", "{S} non può usare {A} per {ataque:675}!", "{ataque:675} hindert {S} an {A}!"],
  ["¡{S} se ha quedado con las mejoras del objetivo!", "{S} stole the target’s boosted stats!", "{S} a volé les hausses de stats de la cible !", "{S} ha rubato gli aumenti del bersaglio!", "{S} hat die erhöhten Werte des Ziels gestohlen!"],
  ["¡{S} ya no puede huir por {ataque:748}!", "{S} can no longer escape because of {ataque:748}!", "{ataque:748} empêche {S} de fuir !", "{S} non può più fuggire per via di {ataque:748}!", "{S} kann wegen {ataque:748} nicht mehr fliehen!"],
  ["¡{S} rebosa energía del espacio!", "{S} is overflowing with space power!", "{S} déborde d’énergie cosmique !", "{S} trabocca di energia cosmica!", "{S} strotzt vor kosmischer Energie!"],
  ["¡{S} no puede usar {A} dos veces seguidas!", "{S} can’t use {A} twice in a row!", "{S} ne peut pas utiliser {A} deux fois de suite !", "{S} non può usare {A} due volte di fila!", "{S} kann {A} nicht wiederholen!"],
  ["¡{S} no puede usar {A} dos veces seguidas!", "{S} can’t use {A} twice in a row!", "{S} ne peut pas utiliser {A} deux fois de suite !", "{S} non può usare {A} due volte di fila!", "{S} kann {A} nicht wiederholen!"],
  ["¡{S} ha absorbido electricidad!", "{S} absorbed electricity!", "{S} a absorbé de l’électricité !", "{S} ha assorbito elettricità!", "{S} hat Elektrizität aufgenommen!"],
  ["¡{S} lo está dando todo!", "{S} is going all out!", "{S} se donne à fond !", "{S} ce la sta mettendo tutta!", "{S} gibt alles!"],
  ["¡Un campo eléctrico rodea a {S}!", "{S} surrounded itself with electricity!", "{S} s’entoure d’électricité !", "{S} si circonda di elettricità!", "{S} umgibt sich mit Elektrizität!"],
  ["¡Una niebla protege a {S}!", "{S} surrounded itself with a protective mist!", "{S} s’entoure d’une brume protectrice !", "{S} si circonda di una nebbia protettiva!", "{S} umgibt sich mit schützendem Nebel!"],
  ["¡{ataque:678} protege a {S}!", "{S} is protected by the {ataque:678}!", "{S} est protégé par {ataque:678} !", "{S} è protetto da {ataque:678}!", "{S} wird durch {ataque:678} geschützt!"],
  ["¡{S} ha caído en una red pegajosa!", "{S} got caught in a sticky web!", "{S} est pris dans une toile gluante !", "{S} è finito in una rete vischiosa!", "{S} hängt in einem klebrigen Netz fest!"],
  ["¡{S} no puede usar {A} sin comer una baya!", "{S} hasn’t eaten a Berry, so it can’t use {A}!", "{S} ne peut pas utiliser {A} sans Baie !", "{S} non ha mangiato bacche e non può usare {A}!", "{S} braucht für {A} erst eine Beere!"],
  ["¡{ataque:864} está haciendo efecto en {S}!", "{S} is being salt cured!", "{S} subit {ataque:864} !", "{S} subisce {ataque:864}!", "{S} leidet unter {ataque:864}!"],
  ["¡{ataque:864} le quita PS a {S}!", "{S} is hurt by {ataque:864}!", "{S} est blessé par {ataque:864} !", "{S} perde PS per via di {ataque:864}!", "{S} verliert KP durch {ataque:864}!"],
  ["¡{S} está cubierto de caramelo pegajoso!", "{S} got covered in sticky candy syrup!", "{S} est couvert de sirop collant !", "{S} è coperto di sciroppo appiccicoso!", "{S} ist mit klebrigem Sirup bedeckt!"],
  ["¡La {O} de {S} está reaccionando!", "{S}’s {O} is reacting to the {objeto:Key Stone}!", "La {O} de {S} réagit à la {objeto:Key Stone} !", "La {O} di {S} reagisce alla {objeto:Key Stone}!", "{objeto:Key Stone} reagiert! {S} trägt {O}!"],
  ["¡{S} ha megaevolucionado!", "{S} has Mega Evolved!", "{S} a méga-évolué !", "{S} si è megaevoluto!", "{S} hat eine Mega-Entwicklung durchgeführt!"]
];

// ---------- Los objetos de naturaleza, habilidad y esfuerzo ----------

export const NATURALEZA = ["La naturaleza de {P} ha cambiado. Ahora es {N}.", "{P}’s nature changed! It’s now {N}.", "La nature de {P} a changé : {N}.", "La natura di {P} è cambiata: ora è {N}.", "Das Wesen von {P} ist nun {N}."];
export const NATURALEZAS = [6, 11, 17, 21, 2, 12, 18, 22, 3, 8, 15, 23, 4, 9, 14, 24, 5, 10, 16, 20, 25]; // el orden del hack (números de PokéAPI)
export const DE_OBJETOS = [
  ["¡{P} ya no tiene puntos de esfuerzo!", "{P}’s base points were reset to zero!", "Les points de base de {P} sont revenus à zéro !", "I punti base di {P} sono tornati a zero!", "Die Basispunkte von {P} sind wieder bei null!"],
  ["¡La habilidad de {P} es ahora {H}!", "{P}’s Ability is now {H}!", "Le talent de {P} est maintenant {H} !", "Ora {P} ha l’abilità {H}!", "{P} hat jetzt die Fähigkeit {H}!"],
  ["¡La habilidad de {P} es ahora {H}!", "{P}’s Ability is now {H}!", "Le talent de {P} est maintenant {H} !", "Ora {P} ha l’abilità {H}!", "{P} hat jetzt die Fähigkeit {H}!"],
  ["¿Qué quieres subir al máximo?", "Which stat do you want to max out?", "Quelle stat voulez-vous mettre au maximum ?", "Quale statistica vuoi portare al massimo?", "Welchen Wert willst du auf das Maximum bringen?"],
  ["PS", "HP", "PV", "PS", "KP"],
  ["{P}: ¡{E} al máximo!", "{P}: {E} is now at its best!", "{P} : {E} au maximum !", "{P}: {E} al massimo!", "{P}: {E} ist nun maximal!"],
  ["{P}: {E} ya estaba al máximo.", "{P}: {E} is already at its best.", "{P} : {E} est déjà au maximum.", "{P}: {E} è già al massimo.", "{P}: {E} ist schon maximal."],
  ["¡Todo lo de {P} está ahora al máximo!", "All of {P}’s stats are now at their best!", "Toutes les stats de {P} sont au maximum !", "Tutte le statistiche di {P} sono al massimo!", "Alle Werte von {P} sind nun maximal!"],
  ["RECORDAR", "Relearn", "Réapprendre", "Ricorda", "Erinnern"],
  ["{P} no tiene ataques que recordar.", "{P} has no moves to remember.", "{P} n’a aucune capacité à réapprendre.", "{P} non ha mosse da ricordare.", "{P} hat keine Attacken zum Erinnern."]
];

// Lo que cambia de lo de siempre: el objeto que en el hack es el DexNav
export const DEXNAV = ["Muestra los Pokémon salvajes que hay en la zona.", "Shows which wild Pokémon live in the area.", "Indique quels Pokémon sauvages vivent dans la zone.", "Mostra i Pokémon selvatici della zona.", "Zeigt, welche wilden Pokémon im Gebiet leben."];

// ---------- El que dice qué debilidades tiene cada tipo ----------

export const DEBILIDADES = {
  es: { uno: "Un Pokémon de tipo {X}...", dos: "Un Pokémon de tipo {X} y {Y}...", debil: "Es débil a los ataques de tipo {L}.", nada: "¡No tiene ningún punto débil!", y: " y " },
  en: { uno: "A {X}-type Pokémon...", dos: "A {X}- and {Y}-type Pokémon...", debil: "It’s weak to these types of moves: {L}.", nada: "It has no weaknesses at all!", y: " and " },
  fr: { uno: "Un Pokémon de type {X}...", dos: "Un Pokémon de types {X} et {Y}...", debil: "Il craint les attaques de type {L}.", nada: "Il n’a aucune faiblesse !", y: " et " },
  it: { uno: "Un Pokémon di tipo {X}...", dos: "Un Pokémon di tipo {X} e {Y}...", debil: "È debole alle mosse di tipo {L}.", nada: "Non ha nessun punto debole!", y: " e " },
  de: { uno: "Ein Pokémon vom Typ {X}...", dos: "Ein Pokémon mit den Typen {X} und {Y}...", debil: "Es ist anfällig für Attacken der Typen {L}.", nada: "Es hat überhaupt keine Schwäche!", y: " und " }
};

// ---------- El que dice cómo evoluciona cada uno ----------
//
// Por orden, lo que dice de cada uno: una manera (o varias, con a quién lleva cada una). Cada manera: [cuál, con qué, cuándo]
const PIEDRA = (nombre, cuando) => ["objeto", nombre, cuando];
const NIVEL = (n, cuando) => ["nivel", n, cuando];
export const EVOLUCIONES = [
  NIVEL(20, "noche"), PIEDRA("Ice Stone"), ["amistad"], NIVEL(26), NIVEL(28), NIVEL(35), PIEDRA("Fire Stone"), NIVEL(25), ["intercambio"], NIVEL(40),
  [[80, PIEDRA("Galarica Cuff")], [199, PIEDRA("Galarica Wreath")]], PIEDRA("Thunder Stone"), NIVEL(30), NIVEL(38), PIEDRA("Leaf Stone"), NIVEL(42),
  [[900, PIEDRA("Black Augurite")], [212, ["intercambio con", "Metal Coat"]]],
  [[700, ["amistad y hada"]], [196, ["amistad", null, "dia"]], [197, ["amistad", null, "noche"]], [136, PIEDRA("Fire Stone")], [471, ["hielo"]],
    [470, ["musgo"]], [135, PIEDRA("Thunder Stone")], [134, PIEDRA("Water Stone")]],
  [[157, NIVEL(36)], ["h157", PIEDRA("Dusk Stone")]], NIVEL(20), NIVEL(32), ["con", "Razor Claw", "dia"], PIEDRA("Peat Block", "noche"), NIVEL(31), NIVEL(35, "noche"),
  ["intercambio con", "Prism Scale"], ["amistad", null, "dia"], [[503, NIVEL(36)], ["h503", PIEDRA("Dusk Stone")]],
  [[549, PIEDRA("Sun Stone")], ["h549", PIEDRA("Leaf Stone")]], NIVEL(36), NIVEL(34), NIVEL(64), [[628, NIVEL(54)], ["h628", PIEDRA("Dawn Stone")]],
  NIVEL(16), NIVEL(17), NIVEL(19), PIEDRA("Shiny Stone"), NIVEL(32, "siniestro"),
  [[745, NIVEL(25, "tarde")], [745, NIVEL(25, "dia")], [745, NIVEL(25, "noche")]], [[745, NIVEL(25, "dia")], [745, NIVEL(25, "noche")]],
  NIVEL(24), NIVEL(18), ["pasos"], NIVEL(48), NIVEL(22), NIVEL(15), ["intercambio con", "Sachet"], NIVEL(20, "dia"), ["intercambio con", "Whipped Dream"],
  NIVEL(14), ["amistad", null, "noche"], PIEDRA("Sun Stone"), NIVEL(27), NIVEL(33, "hembra"), ["ataque", 269], NIVEL(30, "naturaleza"),
  [[936, PIEDRA("Auspicious Armor")], [937, PIEDRA("Malicious Armor")]], NIVEL(34, "dia"), NIVEL(37),
  [[705, NIVEL(40)], ["h705", PIEDRA("Metal Alloy")]], NIVEL(50, "lluvia"),
  [[841, PIEDRA("Tart Apple")], [842, PIEDRA("Sweet Apple")], [1011, PIEDRA("Syrupy Apple")]], NIVEL(9), NIVEL(12), NIVEL(10), NIVEL(39, "dia"),
  PIEDRA("Cracked Pot"), ["ataque", 23], PIEDRA("Dusk Stone"), PIEDRA("Gimmighoul Coin"), PIEDRA("Strawberry Sweet"), NIVEL(30, "noche"), PIEDRA("Metal Alloy"),
  NIVEL(50), NIVEL(60), NIVEL(45), NIVEL(39), [[713, NIVEL(37)], ["h713", PIEDRA("Ice Stone")]], NIVEL(39, "noche"),
  [[724, NIVEL(34)], ["h724", PIEDRA("Shiny Stone")]], NIVEL(54), ["ataque", 406], PIEDRA("Unremarkable Teacup"), NIVEL(43),
  [[791, NIVEL(53, "dia")], [792, NIVEL(53, "noche")]], [[892, PIEDRA("Scroll of Darkness")], [892, PIEDRA("Scroll of Waters")]]
];
export const COMO_EVOLUCIONA = {
  es: {
    una: "Este Pokémon evoluciona {C}.", varias: "Este Pokémon tiene {N} evoluciones.", cada: "{X}: {C}.", hisui: "{X} de Hisui",
    numeros: ["", "", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho"],
    nivel: "al llegar al nivel {Q}", objeto: "con {Q}", amistad: "si es muy amigo tuyo y sube de nivel", "amistad y hada": "si es muy amigo tuyo y sabe un ataque de tipo Hada",
    intercambio: "al intercambiarlo", "intercambio con": "al intercambiarlo con {Q}", con: "si lleva {Q} y sube de nivel", ataque: "si sabe {Q} y sube de nivel",
    musgo: "si sube de nivel cerca de la Roca Musgo", hielo: "si sube de nivel cerca de la Roca Hielo",
    pasos: "si das 1000 pasos con él y luego sube de nivel", dia: " de día", noche: " de noche", tarde: " al atardecer", lluvia: " con lluvia",
    siniestro: " si llevas a otro de tipo Siniestro", hembra: " si es hembra", naturaleza: ", y su forma depende de su naturaleza"
  },
  en: {
    una: "This Pokémon evolves {C}.", varias: "This Pokémon has {N} different Evolutions.", cada: "{X}: {C}.", hisui: "Hisuian {X}",
    numeros: ["", "", "two", "three", "four", "five", "six", "seven", "eight"],
    nivel: "at level {Q}", objeto: "with: {Q}", amistad: "when it levels up with high friendship", "amistad y hada": "with high friendship and a Fairy-type move",
    intercambio: "when traded", "intercambio con": "when traded holding: {Q}", con: "when it levels up holding: {Q}", ataque: "when it levels up knowing {Q}",
    musgo: "when it levels up near a Moss Rock", hielo: "when it levels up near an Ice Rock",
    pasos: "when it levels up after walking 1,000 steps with you", dia: " during the day", noche: " at night", tarde: " at dusk", lluvia: " in the rain",
    siniestro: " with a Dark type in your party", hembra: " if it’s female", naturaleza: ", and its form depends on its nature"
  },
  fr: {
    una: "Ce Pokémon évolue {C}.", varias: "Ce Pokémon a {N} évolutions possibles.", cada: "{X} : {C}.", hisui: "{X} de Hisui",
    numeros: ["", "", "deux", "trois", "quatre", "cinq", "six", "sept", "huit"],
    nivel: "au niveau {Q}", objeto: "avec : {Q}", amistad: "en montant de niveau s’il vous aime beaucoup", "amistad y hada": "s’il vous aime beaucoup et connaît une capacité Fée",
    intercambio: "par échange", "intercambio con": "par échange avec : {Q}", con: "en montant de niveau s’il tient : {Q}", ataque: "en montant de niveau s’il connaît {Q}",
    musgo: "en montant de niveau près d’une Pierre Mousse", hielo: "en montant de niveau près d’une Pierre Gel",
    pasos: "en montant de niveau après 1000 pas avec vous", dia: " le jour", noche: " la nuit", tarde: " au crépuscule", lluvia: " sous la pluie",
    siniestro: " avec un type Ténèbres dans l’équipe", hembra: " si c’est une femelle", naturaleza: ", et sa forme dépend de sa nature"
  },
  it: {
    una: "Questo Pokémon si evolve {C}.", varias: "Questo Pokémon ha {N} evoluzioni possibili.", cada: "{X}: {C}.", hisui: "{X} di Hisui",
    numeros: ["", "", "due", "tre", "quattro", "cinque", "sei", "sette", "otto"],
    nivel: "al livello {Q}", objeto: "con: {Q}", amistad: "salendo di livello se ti è molto affezionato", "amistad y hada": "se ti è molto affezionato e conosce una mossa Folletto",
    intercambio: "con uno scambio", "intercambio con": "con uno scambio se ha: {Q}", con: "salendo di livello se ha: {Q}", ataque: "salendo di livello se conosce {Q}",
    musgo: "salendo di livello vicino a una Roccia Muschio", hielo: "salendo di livello vicino a una Roccia Ghiaccio",
    pasos: "salendo di livello dopo 1000 passi con te", dia: " di giorno", noche: " di notte", tarde: " al crepuscolo", lluvia: " sotto la pioggia",
    siniestro: " con un tipo Buio in squadra", hembra: " se è femmina", naturaleza: ", e la forma dipende dalla sua natura"
  },
  de: {
    una: "Dieses Pokémon entwickelt sich {C}.", varias: "Dieses Pokémon hat {N} mögliche Entwicklungen.", cada: "{X}: {C}.", hisui: "Hisui-{X}",
    numeros: ["", "", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht"],
    nivel: "ab Level {Q}", objeto: "mit: {Q}", amistad: "bei einem Level-Up, wenn es dich sehr mag", "amistad y hada": "wenn es dich sehr mag und eine Feen-Attacke kann",
    intercambio: "durch Tausch", "intercambio con": "durch Tausch mit: {Q}", con: "bei einem Level-Up mit: {Q}", ataque: "bei einem Level-Up, wenn es {Q} kann",
    musgo: "bei einem Level-Up nahe dem Moosbrocken", hielo: "bei einem Level-Up nahe dem Eisbrocken",
    pasos: "bei einem Level-Up nach 1000 Schritten mit dir", dia: " am Tag", noche: " in der Nacht", tarde: " in der Dämmerung", lluvia: " bei Regen",
    siniestro: " mit einem Unlicht-Pokémon im Team", hembra: ", wenn es weiblich ist", naturaleza: ", und seine Form hängt vom Wesen ab"
  }
};

// ---------- Nombres ----------

// Las habilidades y los objetos que solo tiene el hack
export const HABILIDADES_PROPIAS = {
  400: ["Dosel", "Canopy", "Canopée", "Fogliame", "Blätterdach"], 401: ["Ojo Certero", "Sharpshooter", "Œil Précis", "Cecchino Abile", "Scharfschuss"],
  402: ["Caldera", "Boiler", "Chaudière", "Caldaia", "Dampfkessel"], 403: ["Arenas Movedizas", "Quicksand", "Sables Mouvants", "Sabbie Mobili", "Treibsand"],
  404: ["Choque Tóxico", "Toxic Shock", "Choc Toxique", "Shock Tossico", "Giftschock"], 405: ["Golpe Único", "Single Strike", "Poing Final", "Colpo Singolo", "Einzelhieb"],
  406: ["Flujo Rápido", "Rapid Strike", "Mille Poings", "Pluricolpo", "Fließender Hieb"], 407: ["Motor del Alma", "Soul Engine", "Moteur d’Âme", "Motore d’Anima", "Seelenmotor"],
  408: ["Desventaja", "Underdog", "Outsider", "Sfavorito", "Außenseiter"], 409: ["Núcleo Fundido", "Molten Core", "Cœur en Fusion", "Nucleo Fuso", "Glutkern"],
  410: ["Puño del Trueno", "Thunder Fist", "Poing Tonnerre", "Pugno di Tuono", "Donnerfaust"], 411: ["Señor Tormenta", "Storm Lord", "Maître Tempête", "Signore Tempesta", "Sturmherr"],
  412: ["Núcleo Nulo", "Null Core", "Noyau Nul", "Nucleo Nullo", "Nullkern"], 413: ["Pesadilla Eterna", "Endless Terror", "Cauchemar Infini", "Incubo Eterno", "Ewiger Albtraum"]
};
// (las piedras G; en español, como en la web: Pikachunita G...)
export const PIEDRA_G = [null, "{X} G Stone", "Pierre G {X}", "Pietra G {X}", "G-Stein {X}"];
export const DE_MEGAPIEDRA = ["Si la lleva {X}, puede megaevolucionar en combate.", "If {X} holds it, it can Mega Evolve during battle.", "Si {X} la tient, il peut méga-évoluer pendant un combat.", "Se {X} la tiene, può megaevolversi durante la lotta.", "Trägt {X} ihn, kann es im Kampf eine Mega-Entwicklung machen."];
// Las mentas (de la 749 en adelante, por el orden de NATURALEZAS)
export const PRIMERA_MENTA = 749;
export const DE_MENTA = ["Al olerla, cambia la naturaleza de un Pokémon. La nueva: {N}.", "Its scent changes a Pokémon’s nature. The new one: {N}.", "Son odeur change la nature d’un Pokémon. La nouvelle : {N}.", "Il suo profumo cambia la natura di un Pokémon. Quella nuova: {N}.", "Ihr Duft ändert das Wesen eines Pokémon. Das neue: {N}."];
export const OBJETOS_PROPIOS = {
  770: ["Cápsula Habilidad", "Ability Capsule", "Pilule Talent", "Capsula Abilità", "Fähigkeitenkapsel"],
  881: ["Traje roquera", "Rock Star Outfit", "Tenue Rockeur", "Costume Rockstar", "Rocker-Kostüm"], 882: ["Traje aristócrata", "Belle Outfit", "Tenue Lady", "Costume Damigella", "Damen-Kostüm"],
  883: ["Traje superstar", "Pop Star Outfit", "Tenue Star", "Costume Confetto", "Star-Kostüm"], 884: ["Traje erudita", "Ph.D. Outfit", "Tenue Docteur", "Costume Scienziata", "Professoren-Kostüm"],
  885: ["Traje enmascarada", "Libre Outfit", "Tenue Catcheur", "Costume Wrestler", "Wrestler-Kostüm"],
  1000: ["Galette Luminalia", "Lumiose Galette", "Galette Illumis", "Pan di Lumi", "Illumina-Galette"]
};
export const DESCRIPCIONES_PROPIAS = {
  770: ["Cambia la habilidad de un Pokémon por la otra que puede tener.", "Switches a Pokémon’s Ability for the other one it can have.", "Remplace le talent d’un Pokémon par l’autre qu’il peut avoir.", "Cambia l’abilità di un Pokémon con l’altra che può avere.", "Tauscht die Fähigkeit eines Pokémon gegen die andere mögliche."],
  881: ["Un conjunto para Pikachu. Cambia de forma al ponérselo.", "An outfit for Pikachu. It changes form when it wears it.", "Une tenue pour Pikachu, qui change de forme en la portant.", "Un costume per Pikachu, che indossandolo cambia forma.", "Ein Kostüm für Pikachu. Trägt es das, wechselt es die Form."],
  1000: ["Cura todos los problemas de estado de un Pokémon.", "Heals all the status problems of a single Pokémon.", "Soigne tous les problèmes de statut d’un Pokémon.", "Cura tutti i problemi di stato di un Pokémon.", "Heilt alle Statusprobleme eines Pokémon."]
};
DESCRIPCIONES_PROPIAS[882] = DESCRIPCIONES_PROPIAS[883] = DESCRIPCIONES_PROPIAS[884] = DESCRIPCIONES_PROPIAS[885] = DESCRIPCIONES_PROPIAS[881];
// Los oficiales que no caben en su hueco
export const ATAQUES_CORTOS = { es: { 591: "Torm. Diamantes" } };

export const CATEGORIAS_CORTAS = { es: { 982: "Pokémon Serp. Tierra" }, fr: { 999: "Pokémon Coffrotrésor" } };

// Los Pokémon, en 10 letras como mucho (las que deja escribir el juego)
const LATINOS = "662:Fletchindr 740:Crabominbl 806:Blacephaln 822:Corvisquir 823:Corviknght 847:Barraskwda 851:Centiskrch 855:Poltegeist 874:Stonjurner 902:Basculegon 908:Meowscarda 931:Squawkably 941:Kilowatrel 947:Brambghast 982:Dudunsprce 1012:Poltchgist 1016:Fezandipti";
export const POKEMON_CORTOS = Object.fromEntries(Object.entries({
  es: `${LATINOS} 772:CódigoCero 987:Melenaleto 992:Ferropalma 993:Ferrcuello 994:Ferropolil 1006:Ferropalad 1010:Ferrverdor 1021:Electfuria`,
  en: `${LATINOS} 985:ScreamTail 986:BrutBonnet 987:FluttrMane 988:SlithrWing 989:SandyShock 990:IronTreads 991:IronBundle 993:IronJuglis 995:IronThorns 1005:RoarinMoon 1006:IronValint 1009:WalkngWake 1010:IronLeaves 1020:GougngFire 1021:RagingBolt 1022:IronBouldr`,
  fr: "652:Blindépiqu 660:Excavarene 664:Lépidonile 672:Cabriolane 674:Pandespieg 685:Cupcanaile 709:Desséliand 711:Banshitrou 714:Sonistrele 740:Crabominbl 746:Froussardn 748:Prédastéri 754:Floramants 770:Trépasable 771:Concombafe 779:Denticrise 797:Bamboisele 799:Engloutyrn 806:Pierrotekn 819:Rongourman 829:Tournicotn 839:Monthracit 850:Grillepate 851:Scolocendr 855:Polthégeis 866:M.Glaquete 872:Frissonile 879:Pachyradja 886:Dispareptl 900:Hachécateu 917:Tissenboul 918:Filentrape 919:Lilliterel 923:Pohmarmote 944:Gribouraig 947:Virevoreur 962:Lestombail 973:Flamenroul 979:Courousing 982:Deusolourd 984:Fort-Ivoir 985:HurleQueue 986:FongusFuri 987:FlotteMèch 988:RampeAiles 989:PelagSablé 990:RoueDeFer 991:HotteDeFer 992:PaumeDeFer 993:TêtesDeFer 994:MiteDeFer 995:ÉpineDeFer 1006:GardeDeFer 1009:SerpentEau 1010:VertDeFer 1012:Poltchgist 1013:Théfroyabl 1018:Pondralugn 1020:FeuPerçant 1023:ChefDeFer",
  it: `${LATINOS} 984:Grandizane 985:Codurlante 986:Fungofurio 989:Peldisabia 990:Solcoferro 991:Saccoferro 993:Colloferro 994:Falenferro 995:Spineferro 1005:Lunaruggen 1009:Acquecresp 1010:Fogliferro 1020:Vampeaguzz 1021:Furiatonan 1022:Massoferro`,
  de: "651:Igastarnis 684:Flauschlng 735:Manguspekt 748:Agrostella 765:Komandutan 799:Schlingkng 820:Schlarafel 959:Granforgit 983:Gladimprio 985:Brüllschwf 987:Flatterhar 988:Kriechflgl 991:Eisenbündl 994:Eisenfaltr 1005:Donnersich 1006:Eisenkrieg 1021:Furienbltz"
}).map(([idioma, lista]) => [idioma, Object.fromEntries(lista.split(" ").map((x) => x.split(":")))]));

// Las formas que no tienen nombre oficial en los cinco idiomas, por cómo acaba el de PokéAPI (habilidad:N, el de una habilidad)
export const NORMAL = ["Forma Normal", "Normal Form", "Forme Normale", "Forma Normale", "Normalform"];
export const NOMBRES_FORMAS = {
  "-cosplay": ["Pikachu coqueta", "Cosplay Pikachu", "Pikachu Cosplayeur", "Pikachu Cosplay", "Cosplay-Pikachu"],
  "-rock-star": ["Pikachu roquera", "Pikachu Rock Star", "Pikachu Rockeur", "Pikachu Rockstar", "Rocker-Pikachu"],
  "-belle": ["Pikachu aristócrata", "Pikachu Belle", "Pikachu Lady", "Pikachu Damigella", "Damen-Pikachu"],
  "-pop-star": ["Pikachu superstar", "Pikachu Pop Star", "Pikachu Star", "Pikachu Confetto", "Star-Pikachu"],
  "-phd": ["Pikachu erudita", "Pikachu, Ph.D.", "Pikachu Docteur", "Pikachu Scienziata", "Prof.-Pikachu"],
  "-libre": ["Pikachu enmascarada", "Pikachu Libre", "Pikachu Catcheur", "Pikachu Wrestler", "Wrestler-Pikachu"],
  "-world-cap": ["Gorra Trotamundos", "World Cap", "Casquette Monde", "Berretto Giramondo", "Welt-Kappe"],
  "-hisui": ["Forma de Hisui", "Hisuian Form", "Forme de Hisui", "Forma di Hisui", "Hisui-Form"],
  "-paldea": ["Forma de Paldea", "Paldean Form", "Forme de Paldea", "Forma di Paldea", "Paldea-Form"],
  "-combat-breed": ["Variedad Combatiente", "Combat Breed", "Race Combative", "Varietà combattiva", "Gefechtsvariante"],
  "-blaze-breed": ["Variedad Ardiente", "Blaze Breed", "Race Flamboyante", "Varietà infuocata", "Flammenvariante"],
  "-aqua-breed": ["Variedad Acuática", "Aqua Breed", "Race Aquatique", "Varietà acquatica", "Flutenvariante"],
  "-origin": ["Forma Origen", "Origin Forme", "Forme Originelle", "Forma Originale", "Urform"],
  "-white-striped": ["Forma Raya Blanca", "White-Striped Form", "Motif Blanc", "Forma Lineabianca", "Weißlinige Form"],
  "-female": ["Hembra", "Female", "Femelle", "Femmina", "Weiblich"],
  "-blue-plumage": ["Plumaje Azul", "Blue Plumage", "Plumage Bleu", "Piume Azzurre", "Blaugefiedert"],
  "-yellow-plumage": ["Plumaje Amarillo", "Yellow Plumage", "Plumage Jaune", "Piume Gialle", "Gelbgefiedert"],
  "-white-plumage": ["Plumaje Blanco", "White Plumage", "Plumage Blanc", "Piume Bianche", "Weißgefiedert"],
  "-droopy": ["Forma Lánguida", "Droopy Form", "Forme Affalée", "Forma Adagiata", "Hängende Form"],
  "-stretchy": ["Forma Recta", "Stretchy Form", "Forme Raide", "Forma Tesa", "Gestreckte Form"],
  "-therian": ["Forma Tótem", "Therian Forme", "Forme Totémique", "Forma Totem", "Tiergeistform"],
  "zygarde-10": ["Forma al 10 %", "10% Forme", "Forme 10 %", "Forma 10%", "10%-Form"],
  "zygarde-50": ["Forma al 50 %", "50% Forme", "Forme 50 %", "Forma 50%", "50%-Form"],
  "-battle-bond": "habilidad:210",
  "-own-tempo": "habilidad:20"
};
