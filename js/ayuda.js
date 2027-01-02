// ---------- Preguntas frecuentes (el «?» del pie del menú) ----------
//
// Agrupadas por tema, con un buscador arriba. Se abren en el tema de la sección en la que estás
// (TEMA_DE_VISTA); «Todas» las enseña todas. Al buscar se miran todas, sin acentos ni mayúsculas, y
// se abren las que coinciden.
//
// Cada pregunta va en los dos idiomas aquí mismo ({ es, en }): es más fácil tenerlas al día que en el
// diccionario. Las respuestas admiten HTML (<b>...).
//
// Al añadir una sección o una función nueva, añade aquí su pregunta: es lo primero que mira quien se
// pierde.

import { icono } from "./comun/iconos.js";
import { t, segunIdioma } from "./comun/idioma.js";
import { quitarAcentos, escaparHTML } from "./comun/utilidades.js";

const TEMAS = [
  {
    id: "empezar", icono: "estrella", es: "Empezar", en: "Getting started",
    preguntas: [
      {
        es: "¿Qué es NuzTheLocke?", en: "What is NuzTheLocke?",
        res: `Una web para jugar Nuzlockes con tus amigos: lleváis el marcador de cada locke en «Lockes» (vidas, victorias, muertos y quién gana) y tienes a mano lo que hace falta mientras juegas: tus equipos, las rutas donde ya has capturado, los level caps de cada combate, las normas y la Pokédex. También puedes jugar desde la web, randomizar tu juego, combatir con tus amigos, buscar compañeros en el foro y hacer los retos del día.`,
        ren: `A site for playing Nuzlockes with your friends: you keep the scoreboard of each locke in “Lockes” (lives, wins, deaths and who wins) and have what you need at hand while you play: your teams, the routes where you've already caught, the level caps of each battle, the rules and the Pokédex. You can also play in the browser, randomize your game, battle your friends, find partners in the forum and do the daily challenges.`
      },
      {
        es: "¿Necesito una cuenta?", en: "Do I need an account?",
        res: `Para equipos, rutas, level caps, normas, Pokédex, calculadora, randomizer, ruleta, «Jugar» y practicar combates contra la máquina, no: se guarda todo en este navegador. También puedes mirar la Tienda y quién busca compañeros en el foro. Con una cuenta (usuario y contraseña, o Google) se guarda además en tu cuenta, así que lo tienes en cualquier dispositivo, y puedes usar «Lockes», «Amigos», el foro entero, el chat, los combates con amigos, los retos del día y comprar en la Tienda.`,
        ren: `For teams, routes, level caps, rules, the Pokédex, the calculator, the randomizer, the wheel, “Play” and practice battles against the computer, no: everything is saved in this browser. You can also look around the Shop and see who's looking for players in the forum. With an account (username and password, or Google) it's also saved to your account, so you have it on any device, and you can use “Lockes”, “Friends”, the whole forum, the chat, battles with friends, the daily challenges and buy in the Shop.`
      },
      {
        es: "¿Funciona en el móvil?", en: "Does it work on mobile?",
        res: `Sí. En el móvil las secciones de más uso están en la barra de abajo y el resto en «Más». Lo único que pide ordenador es vigilar el archivo de tu partida al vincularla (Chrome o Edge de ordenador); en el móvil se puede leer a mano.`,
        ren: `Yes. On mobile the most used sections are in the bottom bar and the rest under “More”. The only thing that needs a computer is watching your save file when you link it (Chrome or Edge on a computer); on mobile it can be read by hand.`
      },
      {
        es: "¿Cómo añado a un amigo?", en: "How do I add a friend?",
        res: `En «Amigos», escribe su nombre de usuario y pulsa «Agregar». Le llega una solicitud a la campana; en cuanto la acepta, os salís el uno en la lista del otro. También puedes añadir a alguien desde su perfil (pulsando su foto en el foro, por ejemplo). En los lockes de la ficha de cada amigo, los que tiene en marcha salen los primeros, con «En curso».`,
        ren: `In “Friends”, type their username and click “Add”. They get a request in the bell; as soon as they accept it, you appear in each other's list. You can also add someone from their profile (by clicking their picture in the forum, for example). Among the lockes on each friend's card, the ones they have going come first, marked “In progress”.`
      },
      {
        es: "¿Qué pasa al cerrar sesión? ¿Y con varias cuentas?", en: "What happens when I sign out? And with several accounts?",
        res: `Lo tuyo sigue guardado en tu cuenta y vuelve al entrar; de este navegador se quita mientras tanto. Para tener varias cuentas, pulsa tu nombre (abajo del menú; en el móvil, tu foto arriba) y «Añadir otra cuenta»: luego cambias de una a otra desde ahí mismo.`,
        ren: `Your stuff stays saved in your account and comes back when you sign in; it's removed from this browser in the meantime. To have several accounts, click your name (at the bottom of the menu; on mobile, your picture at the top) and “Add another account”: then you switch between them from right there.`
      },
      {
        es: "¿Cómo borro mi cuenta?", en: "How do I delete my account?",
        res: `Pulsa tu nombre (en el móvil, tu foto), «Mi perfil», «Editar perfil» y «Borrar mi cuenta». Se borra todo lo tuyo y no se puede deshacer.`,
        ren: `Click your name (on mobile, your picture), “My profile”, “Edit profile” and “Delete my account”. Everything of yours is deleted and it can't be undone.`
      }
    ]
  },
  {
    id: "lockes", icono: "espadas", es: "Lockes", en: "Lockes",
    preguntas: [
      {
        es: "¿Cómo funciona un locke?", en: "How does a locke work?",
        res: `Con «Nuevo locke» le pones nombre, tipo, juego, vidas y combates, eliges las normas, las rutas y los level caps, e invitas a tus amigos (les llega a la campana) o a quien quieras con un enlace. Cada uno lleva lo suyo: quita sus vidas (y apunta qué Pokémon ha muerto, que va a su cementerio) y marca cuándo se pasa la ROM. Cuando acaba, quien lo creó pulsa «Terminar» y se le suma al ganador a sus lockes ganados.`,
        ren: `With “New locke” you give it a name, type, game, lives and battles, choose the rules, routes and level caps, and invite your friends (it reaches their bell) or anyone you like with a link. Everyone keeps track of their own: removes their lives (and records which Pokémon died, which goes to their graveyard) and marks when they beat the ROM. When it's over, whoever created it clicks “End” and it's added to the winner's won lockes.`
      },
      {
        es: "¿Cómo invito a alguien que no es mi amigo o no tiene cuenta?", en: "How do I invite someone who isn't my friend or has no account?",
        res: `Con un enlace. Al crear el locke, en «Integrantes», marca <b>«Invitar con un enlace»</b>: al terminar te sale para copiarlo y mandarlo por WhatsApp, Discord o donde quieras. Si el locke ya está creado, está en el mismo sitio al editarlo. Quien lo abra ve a qué locke le invitas y entra; si no tiene cuenta, se la crea ahí mismo. Sirve para varias personas hasta que pulses «Apagar el enlace» o termine el locke, así que mándaselo solo a quien quieras que juegue. El de los seguidores es otro: con ese solo se mira.`,
        ren: `With a link. When creating the locke, under “Members”, tick <b>“Invite with a link”</b>: when you finish you get it, ready to copy and send on WhatsApp, Discord or wherever you like. If the locke already exists, it's in the same place when you edit it. Whoever opens it sees which locke you're inviting them to and joins; if they don't have an account, they create it right there. It works for several people until you click “Turn off the link” or the locke ends, so only send it to people you want to play. The one for followers is different: that one is only for watching.`
      },
      {
        es: "¿Cómo encuentro gente para un locke?", en: "How do I find people for a locke?",
        res: `Al crear o editar tu locke, enciende «Busca gente» y di cuántos faltan. Sale en «Buscar lockes» (al lado de «Nuevo locke»), quien quiera te pide plaza y tú decides quién entra: no hace falta que seáis amigos. Deja de salir cuando se llena, cuando lo apagas o a los 14 días. Si quieres, publica además un hilo en el foro que lo anuncie. Con apuesta no se puede. En un torneo es igual, al crearlo en «Combates».`,
        ren: `When you create or edit your locke, turn on “Look for players” and say how many you need. It shows up in “Find lockes” (next to “New locke”), anyone can ask you for a spot and you decide who joins: you don't need to be friends. It stops showing when it's full, when you turn it off or after 14 days. If you like, you can also post a forum thread to announce it. It isn't available with a bet. Tournaments work the same way, when you create one in “Battles”.`
      },
      {
        es: "¿Qué es el locke de la semana?", en: "What is the locke of the week?",
        res: `Un juego y unas normas, iguales para todo el que quiera. Cada viernes a las 18:00 (hora de España) sale uno nuevo, en Inicio y arriba de «Buscar lockes»: con «Apuntarme» lees las normas y, al apuntarte, se crea en tus lockes. Cuando entra alguien más, te avisa la campana. No hay que pedir plaza ni ser amigos, pero las plazas son limitadas. Cada uno lo juega a su ritmo, y puedes terminarlo aunque ya haya salido el siguiente. No hay combates entre vosotros: ves hasta dónde llega cada uno y hay un chat para todos. Para salir en la clasificación tienes que vincular tu partida: las medallas se apuntan solas, las que tenga el archivo. Algunas semanas es un randomlocke, y entonces hay que randomizar la ROM desde el propio locke.`,
        ren: `One game and one set of rules, the same for anyone who wants to play. A new one comes out every Friday at 18:00 (Spanish time), on Home and at the top of “Find lockes”: with “Join” you read the rules and, when you join, it's created among your lockes. When someone else joins, the bell tells you. There's no need to ask for a spot or to be friends, but spots are limited. Everyone plays at their own pace, and you can finish it even after the next one is out. There are no battles between you: you see how far each one gets, and there's a chat for everyone. To be on the leaderboard you have to link your save: badges are marked on their own, the ones in the file. Some weeks it's a randomlocke, and then you have to randomize the ROM from the locke itself.`
      },
      {
        es: "¿Cómo me llevo el premio del locke de la semana?", en: "How do I get the prize for the locke of the week?",
        res: `Pasándotelo con tu partida vinculada: se lo lleva cada uno que entra en el Salón de la Fama sin quedarse sin vidas, no solo el primero. La partida tiene que ser nueva (vincúlala antes de la primera medalla; si juegas en «Jugar», se vincula sola), y no vale una que ya esté en otro locke ni una cambiada con el editor. Guarda después de cada medalla, apunta a los que pierdas, no vuelvas a un guardado anterior y no la toques con otros programas: la web compara lo que tienes con lo que el juego dice que has jugado. Si algo no cuadra, te lo dice, y el administrador lo mira antes de darte el premio: un despiste no te deja sin él.`,
        ren: `By beating it with your save linked: everyone who enters the Hall of Fame without running out of lives gets it, not just the first one. It has to be a new game (link the save before the first badge; if you play in “Play”, it links itself), and one that's already in another locke or that was changed with the editor won't do. Save after every badge, mark the ones you lose, don't go back to an earlier save and don't touch it with other programs: the site compares what you have with what the game says you've played. If something doesn't add up, it tells you, and the administrator looks at it before giving you the prize: a slip won't cost you the prize.`
      },
      {
        es: "¿Y si pierdo, o dejo un locke a medias?", en: "What if I lose, or leave a locke halfway?",
        res: `«Otro intento» empieza el mismo locke otra vez, con el mismo juego, vidas y normas: lleva la cuenta («Intento 2», «Intento 3»...) y, en cada uno, hasta dónde llegaste. Si juegas con amigos, los vuelve a invitar. Si lo has dejado parado, «Archivar» lo saca de «En marcha» sin borrar nada: está en la pestaña «Archivados» y vuelve con «Recuperar». Solo lo archivas para ti; los demás jugadores lo siguen viendo igual.`,
        ren: `“Another attempt” starts the same locke again, with the same game, lives and rules: it keeps count (“Attempt 2”, “Attempt 3”...) and how far you got in each one. If you play with friends, it invites them again. If you've stopped playing it, “Archive” takes it out of “Ongoing” without deleting anything: it's in the “Archived” tab and comes back with “Restore”. You only archive it for yourself; the other players still see it as before.`
      },
      {
        es: "¿Quién gana un locke?", en: "Who wins a locke?",
        res: `Para ganar hay que pasarse la ROM. Si no se la pasa nadie, no gana nadie; si solo se la pasa uno, gana ese, aunque fuese perdiendo los combates; si se la pasan varios, gana el que más combates ha ganado. Al pulsar «Terminar» la web te propone el ganador según esto, y quien lo creó puede cambiarlo (por ejemplo, si empatan). Terminar un locke da Pokédólares: 500 al ganador, 300 al segundo, 150 al tercero y 50 al resto.`,
        ren: `To win you have to beat the ROM. If nobody beats it, nobody wins; if only one does, they win, even if they were losing the battles; if several do, whoever won the most battles wins. When you click “End” the site suggests the winner based on this, and whoever created it can change it (for example, if there's a tie). Finishing a locke gives Pokédollars: 500 to the winner, 300 to second, 150 to third and 50 to everyone else.`
      },
      {
        es: "¿Qué son las vidas? ¿Y la vida cero?", en: "What are lives? And life zero?",
        res: `Las vidas son las que te quedan: cada vez que pierdes un Pokémon (o lo que digan vuestras normas) se quita una. Con 0 vidas aún se juega: es la vida cero. Si pierdes una más, quedas eliminado y ya no puedes ganar el locke. También se puede jugar con vidas ilimitadas.`,
        ren: `Lives are the ones you have left: every time you lose a Pokémon (or whatever your rules say) one is removed. With 0 lives you still play: that's life zero. If you lose one more, you're eliminated and can no longer win the locke. You can also play with unlimited lives.`
      },
      {
        es: "¿Cómo funcionan los combates del locke?", en: "How do the locke's battles work?",
        res: `Al crear el locke se pone cuántos combates habrá (por ejemplo, 3: tras la 3.ª medalla, tras la 6.ª y tras la Liga) y, si quieres, el nombre de cada uno. Se pueden jugar aquí mismo (botón «Retar» del combate, ver «Combates») o fuera, en Showdown (el botón «Showdown» copia tu equipo y lo abre). Pulsando cada combate se apunta quién lo ganó, cómo (2-0, 2-1...) y con qué equipo jugó cada uno. Con 3 o más jugadores, cada combate le suma un punto al que lo gana. Sin combates, cada uno se suma sus victorias a mano.`,
        ren: `When creating the locke you set how many battles there will be (for example, 3: after the 3rd badge, after the 6th and after the League) and, if you want, the name of each. They can be played right here (the battle's “Challenge” button, see “Battles”) or elsewhere, on Showdown (the “Showdown” button copies your team and opens it). Clicking each battle records who won it, how (2-0, 2-1...) and which team each one used. With 3 or more players, each battle adds a point to whoever wins it. Without battles, everyone adds their wins by hand.`
      },
      {
        es: "¿Y el equipo final?", en: "And the final team?",
        res: `Con el locke terminado, cada uno puede poner su equipo final (de «Mis equipos») y elegir a su MVP. Sale en el locke y en el historial de tu perfil.`,
        ren: `Once the locke is over, everyone can set their final team (from “My teams”) and choose their MVP. It shows on the locke and in your profile's history.`
      },
      {
        es: "¿Ven mis rivales lo que capturo?", en: "Can my rivals see what I catch?",
        res: `No, salvo en un Soul Link. En «Rutas», al marcar un lugar puedes apuntar qué Pokémon cogiste (pulsa la «+» del lugar marcado), pero eso solo lo ves tú. En la actividad del locke solo sale que has capturado en ese lugar, nunca el Pokémon. De tu partida vinculada, los demás solo ven a tus caídos.`,
        ren: `No, except in a Soul Link. In “Routes”, when you mark a location you can note which Pokémon you caught (click the “+” of the marked location), but only you can see that. The locke's activity only shows that you caught something there, never the Pokémon. From your linked save file, the others only see your fallen.`
      },
      {
        es: "¿Qué es el árbitro de normas?", en: "What is the rules referee?",
        res: `Al crear o editar un locke, quien lo creó elige qué normas vigila la web: el level cap, una captura por zona, los motes, los repetidos y el monotipo (de un tipo para todos o del que elija cada uno). Con la partida vinculada (o jugando en «Jugar»), si alguien se salta una de ellas, sale en la actividad del locke para que lo veáis todos.`,
        ren: `When creating or editing a locke, its creator chooses which rules the site watches: the level cap, one catch per area, nicknames, duplicates and monotype (one type for everyone or whichever each player chooses). With the save file linked (or playing in “Play”), if someone breaks one of them, it shows up in the locke's activity for everyone to see.`
      },
      {
        es: "¿Tengo que escribir todas las normas? ¿Puedo pasárselas a un amigo?", en: "Do I have to write all the rules? Can I give them to a friend?",
        res: `No hace falta. En «Normas», al crear un conjunto, empiezas con uno ya hecho (Clásico, Hardcore, Soul Link, Randomlocke, Monotipo, Wedlocke...) y cambias lo que quieras. Para pasárselo a alguien, «Compartir» copia un código; quien lo pegue con «Pegar código» tendrá las mismas normas.`,
        ren: `No need. In “Rules”, when you create a set, you start from a ready-made one (Classic, Hardcore, Soul Link, Randomlocke, Monotype, Wedlocke...) and change whatever you like. To give it to someone, “Share” copies a code; whoever pastes it with “Paste code” gets the same rules.`
      },
      {
        es: "¿Cómo se juega un Soul Link?", en: "How do you play a Soul Link?",
        res: `Al crear o editar el locke, en «Reglas y extras», enciende «Soul Link». Lo que capture cada uno en la misma zona queda unido, y las parejas salen solas de lo que marcáis en «Rutas» o de la partida vinculada (así que aquí sí veis lo que captura cada uno). Con el botón «Soul Link» del locke las ves todas. Si alguien apunta un muerto que está unido a uno tuyo, te sale un aviso para que apuntes también el tuyo: la web no lo hace por ti.`,
        ren: `When creating or editing the locke, under “Rules and extras”, turn on “Soul Link”. What each player catches in the same area is linked, and the pairs come from what you mark in “Routes” or from the linked save file (so here you do see what everyone catches). The locke's “Soul Link” button shows them all. If someone records a death that's linked to one of yours, you get a notice to record yours too: the site doesn't do it for you.`
      },
      {
        es: "¿Pueden seguir mi locke sin cuenta?", en: "Can people follow my locke without an account?",
        res: `Sí: marca el locke como público (al crearlo o con el lápiz) y en su pie sale «Enlace», que copia una dirección de solo lectura. Quien la abra ve el marcador, las medallas, el cementerio y la actividad al momento, sin cuenta y sin poder tocar nada. Pensado para quien juega en directo.`,
        ren: `Yes: mark the locke as public (when creating it or with the pencil) and its footer shows “Link”, which copies a read-only address. Whoever opens it sees the scoreboard, badges, graveyard and activity live, without an account and without being able to change anything. Made for people who stream.`
      }
    ]
  },
  {
    id: "partida", icono: "consola", es: "Tu partida", en: "Your game",
    preguntas: [
      {
        es: "¿Qué es «Vincular partida»?", en: "What is “Link save file”?",
        res: `En los lockes de Rojo Fuego / Verde Hoja, Diamante / Perla, Platino, HeartGold / SoulSilver, Negro / Blanco, Negro 2 / Blanco 2, X / Y, Rubí Omega / Zafiro Alfa, Sol / Luna, Ultrasol / Ultraluna, Espada / Escudo, Diamante Brillante / Perla Reluciente y los fangames GS Vitro y Boundless Black 2 puedes elegir el archivo de guardado del emulador (en GBA, el .sav de mGBA o VBA; en DS, el .dsv de DeSmuME o el .sav; en 3DS, el archivo «main» de Citra o Lime3DS; en Switch, el «main» de Espada / Escudo o el «SaveData.bin» de Perla Reluciente, de Eden, Ryujinx o yuzu, o los que saca JKSV de la consola). La web lo vuelve a leer cada vez que guardas: en tu bloque sale tu equipo, al pulsarlo ves también las cajas, las capturas se marcan solas en «Rutas» y los que metes en las cajas que marques como de muertos te los propone para el cementerio. Pulsando un Pokémon de las cajas lo puedes editar, borrar o clonar, y en la pestaña «Bolsa» cambias los objetos. Los cambios se guardan al cerrar la ventana de las cajas: hazlo con el juego cerrado en el emulador. Con «Copias» vuelves a como estaba. Vigilar el archivo solo funciona en Chrome o Edge de ordenador; en otros navegadores se puede leer a mano. Si el navegador no te deja elegirlo porque está dentro de AppData, cambia en el emulador la carpeta de las partidas a una normal, como Documentos. Lo tienes explicado en el «?» de la partida, en tu bloque del locke.`,
        ren: `In lockes of FireRed / LeafGreen, Diamond / Pearl, Platinum, HeartGold / SoulSilver, Black / White, Black 2 / White 2, X / Y, Omega Ruby / Alpha Sapphire, Sun / Moon, Ultra Sun / Ultra Moon, Sword / Shield, Brilliant Diamond / Shining Pearl and the GS Vitro and Boundless Black 2 fan games you can choose the emulator's save file (on GBA, mGBA's or VBA's .sav; on DS, DeSmuME's .dsv or the .sav; on 3DS, the “main” file from Citra or Lime3DS; on Switch, the Sword / Shield “main” or the Shining Pearl “SaveData.bin”, from Eden, Ryujinx or yuzu, or the ones JKSV dumps from the console). The site reads it again every time you save: your team appears in your block, clicking it also shows the boxes, catches are marked automatically in “Routes” and the ones you put in boxes marked for the dead are suggested for the graveyard. Clicking a Pokémon in the boxes lets you edit, delete or clone it, and in the “Bag” tab you change the items. Changes are saved when you close the boxes window: do it with the game closed in the emulator. With “Backups” you go back to how it was. Watching the file only works in Chrome or Edge on a computer; in other browsers it can be read by hand. If the browser won't let you choose it because it's inside AppData, change the emulator's save folder to a normal one, like Documents. It's explained in the save file's “?”, in your locke block.`
      },
      {
        es: "¿Cómo hago un intercambio prodigioso?", en: "How do I do a Wonder Trade?",
        res: `Abre tu partida (el lápiz de tu bloque del locke, o «Editar» si juegas en la web) y ve a la pestaña «Intercambio». Elige a quién das, del equipo o de las cajas, y qué puede salir: cualquiera, uno en la etapa que toca a su nivel (al 20, un Ivysaur; ni Bulbasaur ni Venusaur), de primera etapa o de fuerza similar, con legendarios o sin ellos. En su sitio aparece otro al azar, del mismo nivel, con el objeto que llevaba y con IVs y naturaleza al azar. La habilidad y los ataques pueden ser los suyos o también al azar: en un randomlocke ya viene así puesto. Si el locke es monotipo o no deja repetidos, se respeta solo. Se guarda en tu partida en el momento, para que no se pueda repetir hasta que salga el que quieres: hazlo con el juego cerrado. A los demás les sale en la actividad que has hecho uno, sin decir de qué Pokémon.`,
        ren: `Open your save (the pencil in your locke block, or “Edit” if you play on the site) and go to the “Trade” tab. Choose who to give away, from your team or your boxes, and what can appear: anyone, one at the right stage for its level (at 20, an Ivysaur; not a Bulbasaur or a Venusaur), a first stage or one of similar strength, with or without legendaries. A random one takes its place, at the same level, with the item it was holding and with random IVs and nature. Its ability and moves can be its own or random too: in a randomlocke that's already turned on. If the locke is monotype or doesn't allow duplicates, that's respected automatically. It's saved to your game right away, so you can't keep trying until you get the one you want: do it with the game closed. The others see in the activity that you did one, but not which Pokémon.`
      },
      {
        es: "¿Cómo juego desde la web?", en: "How do I play in the browser?",
        res: `En «Jugar», «Nueva partida»: eliges tu ROM (.gba de Rojo Fuego / Verde Hoja o .nds de los de DS), el locke que sigue (si quieres) y si randomizarla ahí mismo. La ROM no sale de tu navegador. Con un locke, la web mira la partida mientras juegas: tu equipo, las capturas en «Rutas», las medallas en «Level caps» y, si un Pokémon se debilita, te lo propone para el cementerio. Con «Editar», debajo de la pantalla, cambias la partida (cajas, bolsa...) sin salir. Se juega con el teclado, con un mando o, en el móvil, con los botones de la pantalla.`,
        ren: `In “Play”, “New game”: choose your ROM (a FireRed / LeafGreen .gba or a DS .nds), the locke it follows (if you want) and whether to randomize it right there. The ROM never leaves your browser. With a locke, the site watches the game while you play: your team, catches in “Routes”, badges in “Level caps” and, if a Pokémon faints, it suggests it for the graveyard. With “Edit”, below the screen, you change the save (boxes, bag...) without leaving. You play with the keyboard, a controller or, on mobile, the on-screen buttons.`
      },
      {
        es: "¿Pueden mis amigos verme jugar?", en: "Can my friends watch me play?",
        res: `Sí: en «Jugar», pulsa «Emitir» mientras juegas. Tus amigos ven «En directo» en tu ficha de «Amigos» y, al entrar, ven tu pantalla con sonido y un chat. Van de tu navegador al suyo, sin pasar por ningún servidor: caben hasta 6 y algunas redes muy cerradas no llegan a conectarse.`,
        ren: `Yes: in “Play”, click “Stream” while you play. Your friends see “Live” on your card in “Friends” and, when they join, they see your screen with sound and a chat. It goes from your browser to theirs without any server in between: up to 6 can watch and some very locked-down networks can't connect.`
      },
      {
        es: "¿Puedo usar las rutas o los level caps de un fan game?", en: "Can I use the routes or level caps of a fan game?",
        res: `Sí. En «Rutas» o en «Level caps», pestaña «Personalizado», pulsa «+ Nuevo». Puedes escribirlo todo desde cero o aprovechar lo de la web: copiar los lugares de un juego, o poner a cada combate el retrato de un personaje (o subir tu propia imagen). Luego los eliges al crear un locke y los demás jugadores los abren desde los botones «Rutas» y «Level caps» del locke.`,
        ren: `Yes. In “Routes” or “Level caps”, “Custom” tab, click “+ New”. You can write it all from scratch or reuse what's on the site: copy a game's locations, or give each battle a character portrait (or upload your own image). Then you choose them when creating a locke and the other players open them from the locke's “Routes” and “Level caps” buttons.`
      },
      {
        es: "¿Puedo ver el equipo de los líderes de gimnasio?", en: "Can I see the gym leaders' teams?",
        res: `Sí: en «Level caps», el próximo combate enseña sus Pokémon con su nivel. Si cambia con tu inicial o tu versión, eliges cuál. En un randomlocke no sale, para no estropear la sorpresa. Si no tienes un locke abierto de ese juego, sale al pulsar «Ver su equipo».`,
        ren: `Yes: in “Level caps”, the next battle shows their Pokémon and levels. If it changes with your starter or your version, you choose which. In a randomlocke it doesn't show, so the surprise isn't spoiled. If you have no open locke for that game, it shows when you click “See their team”.`
      },
      {
        es: "¿Para qué sirve el multiplicador de los level caps?", en: "What is the level cap multiplier for?",
        res: `Para los randomizers que suben el nivel de los entrenadores: multiplica todos los niveles de la lista por lo que pongas.`,
        ren: `For randomizers that raise the trainers' levels: it multiplies every level in the list by whatever you set.`
      }
    ]
  },
  {
    id: "equipos", icono: "pokeball", es: "Equipos y cálculos", en: "Teams and calculations",
    preguntas: [
      {
        es: "¿Cómo paso un equipo a Showdown, o al revés?", en: "How do I move a team to Showdown, or the other way round?",
        res: `En el creador de equipos, «Exportar» (en el «⋯») copia el equipo en el formato de Showdown. Para traer uno, «Importar». En «Mis equipos», «Exportar todos» copia todos los equipos como la copia de seguridad de Showdown, e «Importar» con esa copia los añade todos. Con «Nuevo grupo» juntas equipos en carpetas; son las mismas carpetas de Showdown al exportar e importar. Pulsando el nombre de un Pokémon le pones o le cambias el mote.`,
        ren: `In the team builder, “Export” (in the “⋯”) copies the team in Showdown's format. To bring one in, “Import”. In “My teams”, “Export all” copies every team like Showdown's backup, and “Import” with that backup adds them all. With “New group” you put teams into folders; they're the same as Showdown's folders when exporting and importing. Clicking a Pokémon's name lets you give or change its nickname.`
      },
      {
        es: "¿Puedo enseñar mi equipo en una imagen?", en: "Can I show my team as a picture?",
        res: `Sí, con «Imagen para compartir»: el botón del dibujo en cada equipo de «Mis equipos», o en el «⋯» de «Crear equipo». Sale cada Pokémon con sus tipos, su habilidad, su objeto y sus ataques, y la copias o la descargas.`,
        ren: `Yes, with “Image to share”: the picture button on each team in “My teams”, or in the “⋯” in “Create team”. Each Pokémon appears with its types, ability, item and moves, and you can copy or download it.`
      },
      {
        es: "¿Qué hacen «Analizar» y «Buscar equipo»?", en: "What do “Analyze” and “Find team” do?",
        res: `«Analizar» le pone nota a tu equipo y te explica su cobertura, sus puntos débiles y qué podrías cambiar para mejorarlo. «Buscar equipo» busca el mejor equipo con los Pokémon de la caja de uno de tus lockes (con la partida vinculada). Los dos están en la barra de «Crear equipo».`,
        ren: `“Analyze” grades your team and explains its coverage, its weak spots and what you could change to improve it. “Find team” looks for the best team with the Pokémon in the box of one of your lockes (with the save file linked). Both are in the “Create team” bar.`
      },
      {
        es: "¿Cómo pongo nivel, naturaleza, EVs e IVs?", en: "How do I set level, nature, EVs and IVs?",
        res: `En «Crear equipo», con el botón «Estadísticas» de cada Pokémon. Si no los tocas, se exporta como siempre (nivel 100, naturaleza neutra). Al importar un paste de Showdown se leen también.`,
        ren: `In “Create team”, with each Pokémon's “Stats” button. If you don't touch them, it's exported as always (level 100, neutral nature). They're also read when importing a Showdown paste.`
      },
      {
        es: "¿Cómo funciona la calculadora?", en: "How does the calculator work?",
        res: `Eliges quién ataca y quién recibe: de tus equipos (con su nivel, naturaleza, EVs, IVs, objeto y ataques) o cualquier Pokémon buscándolo (para el rival de un randomlocke). Salen sus cuatro ataques con el daño de cada uno y, del elegido, el daño en % y en PS, cómo queda su vida, si lo deja KO y quién ataca antes. Tiene en cuenta STAB, tipos, crítico, quemadura, parálisis, cambios de estadísticas, clima, campos (eléctrico, de hierba...), Trampa Rocas, púas, Reflejo, Pantalla de luz, la prioridad, los PS que le quedan a cada uno, y los objetos y habilidades que cambian el daño o la velocidad. Al lado del título eliges el juego, porque no en todos se calcula igual: en Platino, Bola Sombra le hace daño normal a Metagross y ahora le hace el doble. Si eliges uno de tus lockes, usa su juego y, si has randomizado la ROM desde él o la has leído, los tipos y las estadísticas de tu ROM. Lo mismo en «Analizar» y en «Buscar equipo». Lo que cambies aquí no toca tus equipos.`,
        ren: `You choose who attacks and who takes the hit: from your teams (with their level, nature, EVs, IVs, item and moves) or any Pokémon by searching for it (for a randomlocke rival). You get its four moves with the damage of each and, for the chosen one, the damage in % and HP, how much health is left, whether it KOs and who moves first. It takes into account STAB, types, critical hits, burn, paralysis, stat changes, weather, terrains (Electric, Grassy...), Stealth Rock, Spikes, Reflect, Light Screen, priority, each one's remaining HP, and the items and abilities that change damage or speed. Next to the title you choose the game, because the maths isn't the same in all of them: in Platinum, Shadow Ball does normal damage to Metagross and nowadays it does double. If you pick one of your lockes, it uses its game and, if you randomized the ROM from it or have read it, your ROM's types and stats. The same goes for “Analyse” and “Find a team”. What you change here doesn't touch your teams.`
      },
      {
        es: "¿Cómo veo la línea evolutiva de un Pokémon?", en: "How do I see a Pokémon's evolution line?",
        res: `En la «Pokédex», pulsa su fila: a la derecha sale su ficha, con su línea evolutiva y cómo evoluciona cada uno (pulsa uno y salen sus estadísticas base), sus debilidades, habilidades y los ataques que aprende en cada juego.`,
        ren: `In the “Pokédex”, click its row: its card appears on the right, with its evolution line and how each one evolves (click one to see its base stats), its weaknesses, abilities and the moves it learns in each game.`
      }
    ]
  },
  {
    id: "herramientas", icono: "mezclar", es: "Randomizer, ruleta y overlays", en: "Randomizer, wheel and overlays",
    preguntas: [
      {
        es: "¿Cómo pongo un overlay en mi directo?", en: "How do I add an overlay to my stream?",
        res: `En «Overlays» crea uno: eliges su locke, la consola, un diseño y un tema (o lo empiezas vacío). En el editor cambias lo que quieras, como en un programa de dibujo: a la izquierda añades piezas y tocas sus opciones, y a la derecha están las capas. Con «Poner en OBS» copias el enlace: en OBS, una fuente «Navegador» con ese enlace y el tamaño del overlay. Mientras tengas la web abierta con la partida vinculada al locke, el overlay se pone al día cada vez que guardas, aunque juegues fuera de la web (3DS, Switch...). También lo puedes descargar en PNG.`,
        ren: `In “Overlays” create one: choose its locke, the console, a layout and a theme (or start blank). In the editor you change whatever you want, like in a drawing program: on the left you add pieces and adjust their options, and the layers are on the right. “Add to OBS” copies the link: in OBS, a “Browser” source with that link and the overlay's size. While you keep the site open with your save file linked to the locke, the overlay updates every time you save, even if you play outside the site (3DS, Switch...). You can also download it as a PNG.`
      },
      {
        es: "¿Puede salir un aviso en el directo cuando muere un Pokémon o gano una medalla?", en: "Can an alert show on stream when a Pokémon dies or I win a badge?",
        res: `Sí, y los diseños ya lo traen puesto. En el editor de «Overlays», abre la pestaña «Animaciones»: «Reproducir» te enseña cómo queda, y ahí mismo eliges cuándo salta (cae un Pokémon, ganas una medalla o un combate importante, capturas uno, evoluciona...), qué dice, cómo entra y cuánto se queda. Arrástralo en el lienzo para elegir dónde sale. En el directo no se ve nada hasta que pasa algo; con «Probar en OBS» lo ves saltar allí sin esperar.`,
        ren: `Yes, and the layouts already include it. In the “Overlays” editor, open the “Animations” tab: “Play” shows you how it looks, and right there you choose when it pops up (a Pokémon falls, you win a badge or a key battle, you catch one, one evolves...), what it says, how it enters and how long it stays. Drag it on the canvas to choose where it appears. On stream nothing shows until something happens; “Try it in OBS” makes it pop up there without waiting.`
      },
      {
        es: "¿Cómo coloco bien la imagen de un Pokémon en su hueco del overlay?", en: "How do I place a Pokémon's image properly inside its overlay frame?",
        res: `Se coloca sola: con la cara hacia el centro y todas de un tamaño parecido, también las de los líderes. Si la quieres de otra manera, en el editor haz doble clic en la imagen: ves la imagen entera y la mueves, la agrandas con la rueda o la giras dentro de su hueco. Cada Pokémon recuerda lo suyo aunque cambies el orden del equipo. En «Opciones» eliges también si llena la caja, sale entera, de cerca o asomando por arriba, el dibujo (arte oficial, Mundo Misterioso o sprite) y la forma del hueco: hay unas cuantas y puedes cambiarla cuando quieras. En «Detrás del texto» le quitas al nombre el sombreado para que quede flotando, o le cambias el color, la fuerza y la altura. Para mover cada Pokémon por su cuenta, «Separar».`,
        ren: `It places itself: with the face towards the centre and all of them at a similar size, leaders included. If you want it another way, double-click the image in the editor: you see the whole picture and can move it, enlarge it with the wheel or rotate it inside its frame. Each Pokémon remembers its own even if you change the team order. In “Options” you also choose whether it fills the box, shows whole, close up or peeking over the top, the artwork (official art, Mystery Dungeon or sprite) and the shape of the frame: there are quite a few and you can change it at any time. In “Behind the text” you can remove the shading behind the name so it floats, or change its colour, strength and height. To move each Pokémon on its own, use “Split”.`
      },
      {
        es: "¿Puedo mover por separado los corazones, los nombres o las letras de un overlay?", en: "Can I move the hearts, names or letters of an overlay separately?",
        res: `Sí. Haz doble clic en la pieza (o elígela y pulsa «Separar») y se convierte en un grupo con cada cosa en su capa: el corazón grande, el número y cada corazón; un equipo, en sus Pokémon; un Pokémon, en su caja, su imagen, su nombre y su nivel; un texto, en palabras o en letras. Se ve igual y sigue conectado al locke: si pierdes una vida, se apaga su corazón. Con doble clic en una cosa del grupo la eliges solo a ella. La imagen de un Pokémon la puedes arrastrar por dentro de su caja, sin que se salga, o sacarla y entonces se ve entera. Si no te convence, Ctrl+Z lo deja como estaba. Para juntar o separar un poco los corazones, o subir y bajar el número, no hace falta: está en las «Opciones» de las vidas.`,
        ren: `Yes. Double-click the piece (or select it and press “Split”) and it becomes a group with each thing on its own layer: the big heart, the number and every heart; a team, into its Pokémon; a Pokémon, into its box, image, name and level; a text, into words or letters. It looks the same and stays connected to the locke: if you lose a life, its heart goes out. Double-click something in the group to select just that. You can drag a Pokémon's image around inside its box, without it sticking out, or take it out and then it shows whole. If you don't like it, Ctrl+Z puts it back. To bring the hearts closer or further apart, or raise and lower the number, you don't need this: it's in the lives' “Options”.`
      },
      {
        es: "¿Puedo cambiar un solo Pokémon del equipo en el overlay, o ponerle efectos solo a su imagen?", en: "Can I change just one Pokémon of the team in the overlay, or add effects only to its image?",
        res: `Sí. Elige el equipo y pulsa otra vez encima del Pokémon (o su dibujo, arriba en «Opciones»): lo que cambies va solo a él, su color de fondo, su forma, su letra... Lo que tenga distinto lleva un punto amarillo; púlsalo para que vuelva a ir como los demás. En «Efectos» y «Ajustes de imagen» eliges además a qué van: a todo, a la caja, a la imagen o al texto. Vale también para los líderes, los caídos, las medallas y los jugadores. Y el botón de cuadritos al lado de un color lo pone transparente.`,
        ren: `Yes. Select the team and click the Pokémon again (or its picture, at the top of “Options”): whatever you change applies only to it, its background colour, its shape, its font... Anything different gets a yellow dot; click it to go back to matching the others. In “Effects” and “Image adjustments” you also choose what they apply to: everything, the box, the image or the text. It works for leaders, fallen Pokémon, badges and players too. And the checkered button next to a colour makes it transparent.`
      },
      {
        es: "¿Cómo randomizo mi juego?", en: "How do I randomize my game?",
        res: `En «Randomizer» eliges qué cambiar (Pokémon, ataques, entrenadores, salvajes, objetos...) y luego tu juego: el .gba de Rojo Fuego / Verde Hoja, el .nds en los de DS, el .3ds descifrado en los de 3DS y, en los de Switch, la carpeta «romfs» que sacas desde el emulador. La web lo randomiza en tu ordenador (el juego no se sube a ningún sitio) y te lo da para descargar; con GBA y DS, el botón «Jugar» lo abre directamente en la sección «Jugar». En el «?» al lado de «Elegir ROM» tienes cómo hacerlo en cada consola. En un locke con randomizer, pulsa «Randomizar mi ROM» en el locke: a cada uno le sale un juego distinto con las mismas normas.`,
        ren: `In “Randomizer” you choose what to change (Pokémon, moves, trainers, wild Pokémon, items...) and then your game: the FireRed / LeafGreen .gba, the .nds for DS games, the decrypted .3ds for 3DS games and, for Switch games, the “romfs” folder you extract from the emulator. The site randomizes it on your computer (the game isn't uploaded anywhere) and gives it back for you to download; with GBA and DS, the “Play” button opens it straight in the “Play” section. The “?” next to “Choose ROM” explains how on each console. In a locke with a randomizer, click “Randomize my ROM” on the locke: everyone gets a different game with the same rules.`
      },
      {
        es: "¿Puedo tener Pokémon de generaciones nuevas en Negro 2 o Blanco 2?", en: "Can I have newer Pokémon in Black 2 or White 2?",
        res: `Sí. En «Randomizer», enciende «Más generaciones» y elige la ROM de tu juego. Añade los Pokémon de la 6.ª a la 9.ª generación, con sus megaevoluciones, ataques, habilidades y objetos. La aventura es la de tu juego, y lo nuevo aparece en lo que randomices (salvajes, iniciales, entrenadores...).

Para megaevolucionar no hace falta megaaro, solo que el Pokémon lleve la megapiedra. Lo nuevo se compra al segundo dependiente de los Centros Pokémon: las primeras megapiedras, en Pueblo Ocre.

Con ellas encendidas, en «Varios» hay tres opciones más: que el primero de tu equipo te siga por el mapa, level caps según las medallas y recordar ataques gratis desde el menú.

Empieza una partida nueva: una que ya tengas sin esto no sirve. Lo nuevo sale de Pokémon Boundless Black 2, un hack de magickappy y muchos artistas, que la web descarga de su página (73 MB, solo la primera vez).`,
        ren: `Yes. In “Randomizer”, turn on “More generations” and choose your game's ROM. It adds the Pokémon from generations 6 to 9, with their Mega Evolutions, moves, abilities and items. The adventure is your game's, and the new things appear in whatever you randomize (wild Pokémon, starters, Trainers...).

To Mega Evolve you don't need a Mega Ring, just a Pokémon holding its Mega Stone. The new things are sold by the second clerk in Pokémon Centers: the first Mega Stones, in Floccesy Town.

With them on, “Miscellaneous” has three more options: the first Pokémon in your party follows you on the map, level caps based on your badges, and relearning moves for free from the menu.

Start a new game: a save you already have without this won't work. The new things come from Pokémon Boundless Black 2, a hack by magickappy and many artists, which the site downloads from its page (73 MB, only the first time).`
      },
      {
        es: "¿Cómo comparto mis normas del randomizer? ¿Y cómo sé qué ha cambiado?", en: "How do I share my randomizer rules? And how do I know what changed?",
        res: `En «Randomizer», «Compartir» copia un código con tus normas; quien lo pegue con «Pegar código» tendrá las mismas (el juego y la semilla no van en él). Si enciendes «Con un registro de los cambios», con la ROM se descarga un .txt con la semilla y todo lo que ha cambiado: iniciales, tipos, ataques, salvajes, entrenadores, tiendas... Lleva spoilers. Con la misma ROM, las mismas normas y la misma semilla sale otra vez el mismo juego.`,
        ren: `In “Randomizer”, “Share” copies a code with your rules; whoever pastes it with “Paste code” gets the same ones (the game and the seed aren't in it). If you turn on “With a log of the changes”, a .txt is downloaded with the ROM, with the seed and everything that changed: starters, types, moves, wild Pokémon, trainers, shops... It contains spoilers. With the same ROM, the same rules and the same seed you get the same game again.`
      },
      {
        es: "¿Para qué sirve la ruleta?", en: "What is the wheel for?",
        res: `Para echar a suertes lo que queráis, por ejemplo la recompensa del que gana un combate. Escribe las opciones (la ruleta cambia según escribes) y pulsa el centro para girarla. Puedes tener varias ruletas, cada una con su nombre. En «Apuntar lo que salga en» eliges un locke, y lo que salga queda en su actividad para que lo vean todos.`,
        ren: `To leave whatever you want to chance, for example the reward for whoever wins a battle. Write the options (the wheel changes as you type) and click the centre to spin it. You can have several wheels, each with its own name. In “Write down the result in” you choose a locke, and the result stays in its activity for everyone to see.`
      }
    ]
  },
  {
    id: "comunidad", icono: "amigos", es: "Comunidad y juegos", en: "Community and games",
    preguntas: [
      {
        es: "¿Cómo hago un torneo con mis amigos?", en: "How do I run a tournament with my friends?",
        res: `En «Combates», pulsa «Torneos» (al lado de «Luchar») y «Nuevo torneo»: ponle nombre, invita a 3 o a 7 amigos (con 4 u 8 jugadores se puede empezar) y elige las reglas. Si te falta gente, enciende «Busca gente». Cuando estén todos dentro, «Empezar» sortea el cuadro. Cada partido es un combate normal: en tu partido sale «Jugar» (también en «Combates pendientes») y, al acabar, el ganador pasa solo a la siguiente ronda. Los del torneo pueden luchar entre sí aunque no sean amigos. Si un combate acaba en empate, se vuelve a jugar.`,
        ren: `In “Battles”, click “Tournaments” (next to “Battle”) and “New tournament”: give it a name, invite 3 or 7 friends (you can start with 4 or 8 players) and choose the rules. If you are short on players, turn on “Look for players”. When everyone is in, “Start” draws the bracket. Each match is a normal battle: your match shows “Play” (also in “Pending battles”) and, when it ends, the winner moves on to the next round on their own. Tournament players can battle each other even if they aren't friends. If a battle ends in a draw, it's played again.`
      },
      {
        es: "¿Cómo funciona el foro?", en: "How does the forum work?",
        res: `Cualquiera con sesión crea hilos de tres tipos: «Busco compañeros», «Charla» y «Dudas». Puedes responder al hilo o a un mensaje concreto (a quien le respondes le llega a la campana). En «Busco compañeros», «Pedir unirme» le manda una solicitud al autor, que acepta a quien quiera hasta llenar el grupo. Con «Avisos» dejas de recibir avisos de un hilo. Lo que no deba estar se denuncia desde el «⋯» del mensaje. Sin cuenta solo se ve quién busca compañeros (el mensaje, sin el nombre ni las respuestas).`,
        ren: `Anyone signed in can create three kinds of thread: “Looking for players”, “Chat” and “Questions”. You can reply to the thread or to a specific message (whoever you reply to gets it in their bell). In “Looking for players”, “Ask to join” sends a request to the author, who accepts whoever they want until the group is full. With “Notifications” you stop getting alerts from a thread. Anything that shouldn't be there can be reported from the message's “⋯”. Without an account you only see who's looking for players (the message, without the name or the replies).`
      },
      {
        es: "¿Con quién puedo chatear?", en: "Who can I chat with?",
        res: `Con tus amigos: el botón del bocadillo, junto a la campana. Cada locke con varios jugadores tiene además su propio chat (el botón «Chat» del locke). Los mensajes caducan a los 90 días. Desde el chat puedes bloquear o denunciar a alguien.`,
        ren: `With your friends: the speech bubble button, next to the bell. Every locke with several players also has its own chat (the locke's “Chat” button). Messages expire after 90 days. From the chat you can block or report someone.`
      },
      {
        es: "¿Cómo funcionan los combates entre amigos?", en: "How do battles between friends work?",
        res: `En «Combates», «Retar a un amigo»: eliges tu equipo y él elige el suyo al aceptar. El combate lo calcula el motor de Showdown en vuestros navegadores y va por turnos: cada uno elige cuando puede, no hace falta estar a la vez. Desde un combate de un locke, «Retar» reta a tu rival en ese combate y, al terminar, la victoria se apunta sola.`,
        ren: `In “Battles”, “Challenge a friend”: you choose your team and they choose theirs when accepting. The battle is calculated by Showdown's engine in your browsers and goes turn by turn: each one picks when they can, you don't need to be there at the same time. From a locke battle, “Challenge” challenges your rival in that battle and, when it ends, the win is recorded automatically.`
      },
      {
        es: "¿Puedo combatir contra la máquina?", en: "Can I battle against the computer?",
        res: `Sí: en «Combates», «Practicar». Eliges la dificultad (fácil, normal o difícil), tu equipo y el suyo (uno al azar, de tu nivel y parecido al tuyo, o uno de tus equipos), las reglas (las de una generación o las de uno de tus lockes) y si es individual o doble. No cuenta para el marcador, ni para los lockes, ni da Pokédólares: es para probar tu equipo. No hace falta cuenta, y si lo dejas a medias puedes seguirlo luego en el mismo navegador.`,
        ren: `Yes: in “Battles”, “Practice”. You choose the difficulty (easy, normal or hard), your team and the computer's (a random one at your level and similar to yours, or one of your teams), the rules (those of a generation or of one of your lockes) and whether it's a single or double battle. It doesn't count for your record or your lockes and gives no Pokédollars: it's for trying out your team. You don't need an account, and if you leave it halfway you can resume it later in the same browser.`
      },
      {
        es: "¿Qué son los retos del día?", en: "What are the daily challenges?",
        res: `En «Juegos» hay diez retos (adivinar la silueta, por pistas, gritos, tipos, el intruso, regiones, el locke del día...). Son los mismos para todo el mundo y cambian cada día a medianoche (hora de España). Cada uno da Pokédólares según lo bien que lo hagas, y jugar días seguidos da un extra. La clasificación es solo con tus amigos: de hoy, de la semana o de siempre. «Compartir resultados», debajo de los juegos, hace una imagen con cómo te ha ido en todos (también los que te faltan), sin decir las respuestas.`,
        ren: `In “Games” there are ten challenges (guess the silhouette, by clues, cries, types, the odd one out, regions, the locke of the day...). They're the same for everyone and change every day at midnight (Spanish time). Each one gives Pokédollars depending on how well you do, and playing on consecutive days gives a bonus. The leaderboard is only with your friends: today, weekly or all-time. “Share results”, below the games, makes a picture with how you did in all of them (including the ones you haven't played), without giving away the answers.`
      },
      {
        es: "¿Para qué sirven los Pokédólares?", en: "What are Pokédollars for?",
        res: `Se ganan con los retos del día, con los logros y al terminar lockes, y se gastan en la «Tienda»: fondos para tu tarjeta, marcos para tu foto, títulos, efectos para la ruleta y huevos para tu colección de Pokémon. Lo comprado te lo pones en tu perfil: «Editar perfil» → «Personalización» (en la Tienda hay un botón que lleva allí). Todo es estético: nada cambia tus lockes.`,
        ren: `You earn them with the daily challenges, with achievements and by finishing lockes, and spend them in the “Shop”: backgrounds for your card, frames for your picture, titles, wheel effects and eggs for your Pokémon collection. You put on what you buy from your profile: “Edit profile” → “Customization” (the Shop has a button that takes you there). It's all cosmetic: nothing changes your lockes.`
      },
      {
        es: "¿Cómo se consiguen los logros?", en: "How do you get achievements?",
        res: `Solos, usando la web: ganando lockes, perdiendo Pokémon, guardando equipos, vinculando tu partida, marcando rutas, haciendo retos... En «Logros» ves todos, lo que pide cada uno y lo que te falta; arriba, en «Te falta poco», los tres que más cerca tienes. Hace falta tener sesión, porque se guardan en tu perfil. Cada logro da Pokédólares. Con 25 logros, con 75, con 150 y con todos desbloqueas el fondo, el marco y el título de bronce, plata, oro y platino, y cada logro de tipo (15 Pokémon distintos de ese tipo, en tus equipos o en la partida de tus lockes, cajas incluidas), el fondo y el marco de ese tipo. Algunos dan también un título: están en «Con premio».`,
        ren: `By themselves, using the site: winning lockes, losing Pokémon, saving teams, linking your save file, marking routes, doing challenges... In “Achievements” you see them all, what each one asks for and what you're missing; at the top, in “Almost there”, the three you're closest to. You need to be signed in, because they're saved to your profile. Each achievement gives Pokédollars. With 25 achievements, with 75, with 150 and with all of them you unlock the bronze, silver, gold and platinum background, frame and title, and each type achievement (15 different Pokémon of that type, in your teams or your lockes' save files, boxes included) unlocks that type's background and frame. Some also give a title: they're under “With a reward”.`
      }
    ]
  }
];

// La sección abierta → el tema con el que se abre
const TEMA_DE_VISTA = {
  inicio: "empezar", lockes: "lockes", normas: "lockes",
  jugar: "partida", rutas: "partida", levelcaps: "partida",
  equipos: "equipos", crear: "equipos", pokedex: "equipos", calculadora: "equipos",
  randomizer: "herramientas", ruleta: "herramientas", overlays: "herramientas",
  foro: "comunidad", amigos: "comunidad", lucha: "comunidad", juegos: "comunidad", tienda: "comunidad", logros: "comunidad"
};

let dialogo = null;
let tema = "empezar";
let guia = ""; // el tutorial de la sección abierta (js/comun/tutorial.js)

function normalizar(texto) {
  return quitarAcentos(String(texto).replace(/<[^>]+>/g, " ")).toLowerCase();
}

function plantillaPregunta(pregunta, abierta) {
  return `
    <details ${abierta ? "open" : ""}>
      <summary>${escaparHTML(segunIdioma(pregunta.es, pregunta.en))}</summary>
      <p>${segunIdioma(pregunta.res, pregunta.ren)}</p>
    </details>`;
}

function pintar() {
  const buscado = normalizar(dialogo.querySelector(".ayuda-buscar").value.trim());
  for (const boton of dialogo.querySelectorAll(".ayuda-temas button")) {
    const activa = !buscado && boton.dataset.tema === tema;
    boton.classList.toggle("activa", activa);
    boton.setAttribute("aria-pressed", String(activa));
  }

  const lista = dialogo.querySelector(".ayuda-lista");
  if (buscado) {
    const palabras = buscado.split(/\s+/);
    const halladas = TEMAS.flatMap((cada) => cada.preguntas).filter((pregunta) => {
      const texto = normalizar(`${segunIdioma(pregunta.es, pregunta.en)} ${segunIdioma(pregunta.res, pregunta.ren)}`);
      return palabras.every((palabra) => texto.includes(palabra));
    });
    lista.innerHTML = halladas.length
      ? halladas.map((pregunta) => plantillaPregunta(pregunta, halladas.length <= 2)).join("")
      : `<p class="ayuda-nada">${t("No hay ninguna pregunta con eso. Si no encuentras la respuesta, escríbeme en «¿Una idea o un fallo?», en Inicio.")}</p>`;
    return;
  }
  const temas = tema === "todas" ? TEMAS : TEMAS.filter((cada) => cada.id === tema);
  lista.innerHTML = temas
    .map((cada) => `${tema === "todas" ? `<h3 class="ayuda-tema-titulo">${icono(cada.icono)} ${segunIdioma(cada.es, cada.en)}</h3>` : ""}
      ${cada.preguntas.map((pregunta) => plantillaPregunta(pregunta, false)).join("")}`)
    .join("");
  const desliza = dialogo.querySelector(".ventana-desliza");
  if (desliza) desliza.scrollTop = 0;
}

function crear() {
  dialogo = document.querySelector("#dialogo-ayuda");
  // Ventana «Parches» (css/layout.css): todo lo de dentro se desplaza junto, cabecera incluida
  dialogo.innerHTML = `
    <div class="ventana-desliza">
      <h2>${icono("ayuda")} ${t("Preguntas frecuentes")}</h2>
      <label class="ayuda-buscar-caja">
        ${icono("lupa")}
        <input class="ayuda-buscar" type="search" placeholder="${t("Busca tu duda…")}" aria-label="${t("Busca tu duda…")}">
      </label>
      <div class="ayuda-temas" role="group" aria-label="${t("Temas")}">
        ${TEMAS.map((cada) => `<button data-tema="${cada.id}">${icono(cada.icono)} ${segunIdioma(cada.es, cada.en)}</button>`).join("")}
        <button data-tema="todas">${t("Todas")}</button>
      </div>
      <div class="ayuda-lista"></div>
    </div>
    <div class="dialogo-botones">
      <button class="ayuda-guia boton-seccion" hidden>${t("Ver la guía de esta sección")}</button>
      <button class="ayuda-cerrar boton-gris">${t("Cerrar")}</button>
    </div>`;

  dialogo.querySelector(".ayuda-buscar").addEventListener("input", pintar);
  dialogo.addEventListener("click", (e) => {
    if (e.target.closest(".ayuda-cerrar")) return dialogo.close();
    if (e.target.closest(".ayuda-guia")) {
      dialogo.close();
      import("./comun/tutorial.js").then((modulo) => modulo.verTutorial(guia)).catch((error) => console.error(error));
      return undefined;
    }
    const boton = e.target.closest(".ayuda-temas button");
    if (!boton) return;
    tema = boton.dataset.tema;
    dialogo.querySelector(".ayuda-buscar").value = "";
    pintar();
  });
}

export function abrirAyuda() {
  if (!dialogo) crear();
  const vista = decodeURIComponent(location.hash.slice(1)) || "inicio";
  tema = TEMA_DE_VISTA[vista] || "empezar";
  // La guía de la sección (en «Overlays», la del editor si está abierto)
  const editor = document.querySelector("#vista-overlays .ov-editor");
  guia = vista === "overlays" && editor && !editor.hidden ? "overlays-editor" : vista;
  import("./comun/tutorial.js").then((modulo) => (dialogo.querySelector(".ayuda-guia").hidden = !modulo.hayTutorial(guia))).catch(() => {});
  dialogo.querySelector(".ayuda-buscar").value = "";
  pintar();
  dialogo.showModal();
}
