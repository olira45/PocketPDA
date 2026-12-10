import type { AppLang } from './i18n';
import type { EducationStage } from './pda-db';

export type WwjdSituation =
  | 'Handling Anger' | 'Forgiveness' | 'Anxiety & Storms' | 'Humility'
  | 'Serving the Overlooked' | 'Direct-to-God Prayer' | 'Truth & Integrity';

export type WwjdCollection =
  | 'Sermon on the Mount & Beatitudes' | 'The Parables' | 'Greatest Commandments';

export interface WwjdTeaching {
  id: string;
  title: string;
  gospel: 'Matthew' | 'Mark' | 'Luke' | 'John';
  reference: string;
  chapterRef: string;
  situation: WwjdSituation;
  collection: WwjdCollection | null;
  contextNote: string;
  coreIdea: string;
  practicalStep: string;
}

export const WWJD_SITUATIONS: ReadonlyArray<WwjdSituation> = [
  'Handling Anger', 'Forgiveness', 'Anxiety & Storms', 'Humility',
  'Serving the Overlooked', 'Direct-to-God Prayer', 'Truth & Integrity',
];

export const WWJD_COLLECTIONS: ReadonlyArray<WwjdCollection> = [
  'Sermon on the Mount & Beatitudes', 'The Parables', 'Greatest Commandments',
];

type Row = [string, string, WwjdTeaching['gospel'], string, string, WwjdSituation, WwjdCollection | null, string, string, string];
const ROWS: Row[] = [
  ['anger-reconcile','Reconcile Before Worship','Matthew','Matthew 5:21-24','Matthew 5','Handling Anger','Sermon on the Mount & Beatitudes','Speaking to disciples and a Galilean crowd on a hillside during the Sermon on the Mount.','Anger hurts like violence; seek peace before bringing an offering.','Pause and seek honest peace with anyone hurt before moving on.'],
  ['anger-enemies','Love Your Enemies','Matthew','Matthew 5:43-48','Matthew 5','Handling Anger','Sermon on the Mount & Beatitudes','Teaching followers on the Galilean hillside how to break cycles of hostility.','Do good and pray even for those who oppose or mistreat you.','Respond to hostility with calm prayer and constructive kindness.'],
  ['anger-plank','Check Yourself Before Judging','Matthew','Matthew 7:1-5','Matthew 7','Handling Anger','Sermon on the Mount & Beatitudes','Warning his disciples and hillside listeners against harsh fault-finding.','Remove the log from your own eye before pointing out another speck.','Examine your own motives gently before correcting anyone else.'],
  ['forgive-70x7','Forgive Seventy Times Seven','Matthew','Matthew 18:21-35','Matthew 18','Forgiveness','The Parables','Answering Peter inside a Capernaum house after Peter asked if seven times is enough.','Keep forgiving from the heart, remembering the mercy you received.','Let go of keeping score and extend genuine mercy when wronged.'],
  ['forgive-prodigal','The Waiting Father (Prodigal Son)','Luke','Luke 15:11-24','Luke 15','Forgiveness','The Parables','Responding to Pharisees and scribes who grumbled that Jesus welcomed outsiders.','God runs to welcome back anyone who turns home with a humble heart.','Welcome someone back with grace instead of holding past failures over them.'],
  ['forgive-cross','Father, Forgive Them','Luke','Luke 23:34','Luke 23','Forgiveness',null,'Spoken from the cross at Golgotha while Roman soldiers and rulers looked on.','Even in extreme injustice, mercy refuses bitterness and trusts God.','Release resentment in prayer instead of nursing a grudge.'],
  ['anxiety-lilies','Do Not Worry About Tomorrow','Matthew','Matthew 6:25-34','Matthew 6','Anxiety & Storms','Sermon on the Mount & Beatitudes','Encouraging worried disciples and villagers on the hillside to trust God.','Seek God first today; tomorrow carries its own care.','Focus on the next faithful step today instead of spiraling over tomorrow.'],
  ['anxiety-storm','Peace, Be Still in the Storm','Mark','Mark 4:35-41','Mark 4','Anxiety & Storms',null,'Speaking to panicked fishermen disciples inside a swamped boat on Galilee.','Fear fades when we remember Jesus is present in the boat with us.','Take a slow breath and anchor your mind in steady trust.'],
  ['anxiety-peace','My Peace I Give You','John','John 14:27','John 14','Anxiety & Storms',null,'Reassuring his worried disciples in the Upper Room on the night before his arrest.','Jesus gives a quiet steadiness the world cannot take away.','Trade panic for quiet trust when plans suddenly feel uncertain.'],
  ['humility-beatitudes','Blessed Are the Meek & Peacemakers','Matthew','Matthew 5:3-12','Matthew 5','Humility','Sermon on the Mount & Beatitudes','Opening the Sermon on the Mount to crowds and disciples on a Galilean hillside.','God blesses the humble, merciful, pure in heart, and peacemakers.','Measure success by quiet faithfulness rather than status.'],
  ['humility-servant','First Must Be Servant of All','Mark','Mark 10:42-45','Mark 10','Humility',null,'Correcting James, John, and the ten disciples on the Jerusalem road after a status dispute.','True greatness looks like serving others rather than pulling rank.','Look for one quiet way to serve your team or family without credit.'],
  ['humility-tax','Pharisee and the Tax Collector','Luke','Luke 18:9-14','Luke 18','Humility','The Parables','Telling a parable to listeners confident in their own righteousness who looked down on others.','Honest humility is heard by God while pride blocks real prayer.','Be honest with God about your flaws without comparing yourself.'],
  ['serve-samaritan','The Good Samaritan','Luke','Luke 10:29-37','Luke 10','Serving the Overlooked','The Parables','Answering a legal scholar who asked how to define who counts as a neighbor.','Anyone in real need along your path is your neighbor; cross barriers to help.','Notice someone overlooked today and offer concrete, practical help.'],
  ['serve-least','As You Did to the Least of These','Matthew','Matthew 25:34-40','Matthew 25','Serving the Overlooked','The Parables','Teaching his disciples on the Mount of Olives about caring for the vulnerable.','Caring for the hungry, lonely, and vulnerable is serving Christ himself.','Treat people without status with real dignity and kindness.'],
  ['serve-new-cmd','Love One Another as I Loved You','John','John 13:34-35','John 13','Serving the Overlooked','Greatest Commandments','Giving his farewell mandate to the eleven disciples in the Upper Room after washing feet.','Practical, self-giving love is the clearest mark of following Jesus.','Lead with patience and tangible care in your household or community.'],
  ['prayer-secret','Pray Directly to Your Father','Matthew','Matthew 6:5-13','Matthew 6','Direct-to-God Prayer','Sermon on the Mount & Beatitudes','Teaching his hillside disciples to avoid showy public prayer and pray simply to God.','Talk directly to God in secret with simple trust and daily dependence.','Set aside two quiet minutes to pray honestly without performance.'],
  ['prayer-ask','Ask, Seek, Knock','Matthew','Matthew 7:7-11','Matthew 7','Direct-to-God Prayer','Sermon on the Mount & Beatitudes','Assuring his hillside listeners that God listens like a caring parent.','Keep bringing real needs directly to God, who delights to give good gifts.','Bring your actual worry or decision directly to God in plain words.'],
  ['prayer-spirit','Worship in Spirit and in Truth','John','John 4:21-24','John 4','Direct-to-God Prayer',null,'Speaking one-on-one with a Samaritan woman at the well outside Sychar.','Real prayer is not tied to one building; God seeks honest hearts everywhere.','Speak to God sincerely right where you are today.'],
  ['truth-greatest','Greatest Commandments (Sum of the 613 Law)','Matthew','Matthew 22:37-40','Matthew 22','Truth & Integrity','Greatest Commandments','Answering a Torah scholar in the Jerusalem temple who asked which of the 613 commands is first.','All 613 laws and the prophets hang on two commands: love God wholly and love neighbor.','Use love of God and neighbor as your compass when weighing any choice.'],
  ['truth-shema','Love God & Neighbor Above Offerings','Mark','Mark 12:28-34','Mark 12','Serving the Overlooked','Greatest Commandments','Affirming an inquiring scribe in the temple courts that love outweighs ritual offerings.','Heartfelt devotion to God and neighbor love sit at the center of Scripture.','Put practical kindness ahead of empty religious appearance today.'],
  ['truth-golden-rule','The Golden Rule','Matthew','Matthew 7:12','Matthew 7','Truth & Integrity','Greatest Commandments','Summarizing the Sermon on the Mount ethic to his disciples and the Galilean crowd.','Treat others the way you want to be treated; this sums up Law and Prophets.','Before replying or acting, ask how it would feel on the receiving end.'],
  ['truth-free','The Truth Will Set You Free','John','John 8:31-32','John 8','Truth & Integrity',null,'Speaking in the Jerusalem temple courts to listeners beginning to trust his words.','Living inside the teaching of Jesus frees you from pretense and fear.','Choose transparent honesty even when a shortcut looks easier.'],
];

export const WWJD_TEACHINGS: ReadonlyArray<WwjdTeaching> = ROWS.map(
  ([id, title, gospel, reference, chapterRef, situation, collection, contextNote, coreIdea, practicalStep]) => ({
    id, title, gospel, reference, chapterRef, situation, collection, contextNote, coreIdea, practicalStep,
  })
);

type LocTuple = [string, string, string, string, string, string, string?]; // id, title, ref, ctx, idea, step, quote?
const ES_ROWS: LocTuple[] = [
  ['anger-reconcile','Reconcíliate Primero Antes de Ofrendar','Mateo 5:21-24','Hablando a sus discípulos y a la multitud en Galilea durante el Sermón del Monte.','La ira hiere como violencia; busca primero la reconciliación sincera con tu hermano antes de presentar tu ofrenda.','Haz una pausa y busca paz honesta con quien hayas ofendido antes de seguir.','Por tanto, si trajeres tu presente al altar, y allí te acordares de que tu hermano tiene algo contra ti, deja allí tu presente delante del altar, y vete, vuelve primero en amistad con tu hermano, y entonces ven y ofrece tu presente. (Mateo 5:23-24, RV1909)'],
  ['anger-enemies','Ama a Tus Enemigos','Mateo 5:43-48','Enseñando en la ladera de Galilea cómo romper los ciclos de hostilidad.','Haz el bien y ora aun por quienes se oponen a ti o te maltratan.','Responde a la hostilidad con oración serena y bondad firme.','Amad á vuestros enemigos, bendecid á los que os maldicen, haced bien á los que os aborrecen, y orad por los que os ultrajan y os persiguen. (Mateo 5:44, RV1909)'],
  ['anger-plank','Examínate Antes de Juzgar','Mateo 7:1-5','Advirtiendo a sus discípulos contra la crítica dura y sin misericordia.','Saca primero la viga de tu propio ojo antes de señalar la mota en el de tu hermano.','Revisa tus propias intenciones con humildad antes de corregir a otro.'],
  ['forgive-70x7','Perdona Setenta Veces Siete','Mateo 18:21-35','Respondiendo a Pedro en Capernaúm cuando preguntó si bastaba perdonar siete veces.','Perdona de todo corazón, recordando la gran misericordia que recibiste.','Suelta la cuenta de agravios y ofrece perdón genuino cuando te fallen.','No te digo hasta siete, mas aun hasta setenta veces siete. (Mateo 18:22, RV1909)'],
  ['forgive-prodigal','El Padre que Espera (El Hijo Pródigo)','Lucas 15:11-24','Respondiendo a fariseos que murmuraban porque Jesús recibía a los apartados.','Dios corre a abrazar a todo aquel que vuelve a casa con corazón humilde.','Recibe con gracia a quien regresa sin echarle en cara sus faltas pasadas.'],
  ['forgive-cross','Padre, Perdónalos','Lucas 23:34','Pronunciado desde la cruz en el Gólgota ante soldados y gobernantes.','Aun en injusticia extrema, la misericordia rechaza el rencor y confía en Dios.','Entrega el resentimiento directamente a Dios en oración.'],
  ['anxiety-lilies','No Os Afanéis Por el Mañana','Mateo 6:25-34','Animando a sus oyentes preocupados a confiar en el cuidado del Padre.','Busca primero el reino de Dios hoy; mañana traerá su propio cuidado.','Enfócate en el siguiente paso fiel de hoy sin angustiarte por el mañana.'],
  ['anxiety-storm','Calla, Enmudece en la Tormenta','Marcos 4:35-41','Hablando a pescadores atemorizados dentro de una barca azotada en Galilea.','El miedo cede al recordar que Jesús está presente con nosotros en la barca.','Respira profundo y afirma tu mente en la confianza tranquila en Cristo.'],
  ['anxiety-peace','Mi Paz Os Doy','Juan 14:27','Consolando a sus discípulos en el Aposento Alto la noche antes de su entrega.','Jesús entrega una paz firme que el mundo no puede quitar.','Cambia el pánico por confianza tranquila cuando los planes cambien.','La paz os dejo, mi paz os doy: no como el mundo la da, yo os la doy. (Juan 14:27, RV1909)'],
  ['humility-beatitudes','Bienaventurados los Mansos y Pacificadores','Mateo 5:3-12','Abriendo el Sermón del Monte ante multitudes y discípulos en Galilea.','Dios bendice a los humildes, misericordiosos, limpios de corazón y pacificadores.','Mide el éxito por la fidelidad callada y la paz, no por el estatus.'],
  ['humility-servant','El Primero Será Servidor de Todos','Marcos 10:42-45','Corrigiendo a los discípulos camino a Jerusalén tras disputar puestos.','La verdadera grandeza consiste en servir con humildad, no en imponerse.','Busca hoy una manera discreta de servir a tu familia o equipo.'],
  ['humility-tax','El Fariseo y el Publicano','Lucas 18:9-14','Contando una parábola a quienes confiaban en su justicia propia.','Dios escucha la oración humilde y sincera, mientras el orgullo cierra el corazón.','Habla con Dios con total honestidad sin compararte con otros.'],
  ['serve-samaritan','El Buen Samaritano','Lucas 10:29-37','Respondiendo a un intérprete de la ley sobre quién es nuestro prójimo.','Todo necesitado en tu camino es tu prójimo; cruza barreras para ayudar.','Nota hoy a alguien olvidado y bríndale ayuda concreta.'],
  ['serve-least','A Uno de Estos Mis Hermanos Pequeños','Mateo 25:34-40','Enseñando en el Monte de los Olivos sobre el cuidado al vulnerable.','Atender al hambriento, solitario o vulnerable es servir a Cristo mismo.','Trata con dignidad y afecto real a quien no tiene posición ni voz.'],
  ['serve-new-cmd','Amaos Unos a Otros Como Yo Os He Amado','Juan 13:34-35','Dando su mandato de despedida a los once tras lavarles los pies.','El amor práctico y servicial es la señal más clara de seguir a Jesús.','Guía con paciencia y cuidado tangible en tu hogar y comunidad.'],
  ['prayer-secret','Ora Directamente a Tu Padre en Secreto','Mateo 6:5-13','Enseñando en el monte a orar con sencillez directa a Dios, sin ostentación.','Habla directamente con tu Padre en lo secreto con confianza diaria.','Aparta dos minutos silenciosos para orar a Dios con palabras sinceras.'],
  ['prayer-ask','Pedid, Buscad, Llamad','Mateo 7:7-11','Asegurando a sus oyentes que Dios escucha como un Padre bondadoso.','Lleva tus necesidades reales directamente a Dios, quien da buenas dádivas.','Presenta hoy tu preocupación o decisión en oración sencilla a Dios.'],
  ['prayer-spirit','Adorar en Espíritu y en Verdad','Juan 4:21-24','Conversando junto al pozo fuera de Sicar con una mujer samaritana.','La oración verdadera no depende de un edificio; Dios busca corazones sinceros.','Habla con Dios con verdad allí mismo donde te encuentras hoy.'],
  ['truth-greatest','El Gran Mandamiento (Resumen de los 613)','Mateo 22:37-40','Respondiendo en el templo de Jerusalén sobre el primer mandamiento de la Ley.','Toda la Ley y los profetas dependen de amar a Dios y amar al prójimo.','Usa el amor a Dios y al prójimo como brújula en cada decisión.','Amarás al Señor tu Dios de todo tu corazón, y de toda tu alma, y de toda tu mente... Amarás á tu prójimo como á ti mismo. (Mateo 22:37-39, RV1909)'],
  ['truth-shema','Amar a Dios y al Prójimo Vale Más que Sacrificios','Marcos 12:28-34','Afirmando a un escriba en el templo que el amor supera al rito vacío.','La entrega sincera a Dios y el amor al prójimo están en el centro de la Escritura.','Pon la bondad práctica por delante de las meras apariencias.'],
  ['truth-golden-rule','La Regla de Oro','Mateo 7:12','Resumiendo la ética del Sermón del Monte ante sus discípulos.','Haz con los demás como quieres que hagan contigo; esto resume la Ley y los Profetas.','Antes de responder o actuar, piensa cómo se sentiría recibirlo.','Así que, todas las cosas que quisierais que los hombres hiciesen con vosotros, así también haced vosotros con ellos; porque ésta es la ley y los proetas. (Mateo 7:12, RV1909)'.replace('proetas','profetas')],
  ['truth-free','La Verdad Os Hará Libres','Juan 8:31-32','Hablando en el templo de Jerusalén a quienes comenzaban a creer.','Permanecer en la enseñanza de Jesús libera de la falsedad y del temor.','Elige la honestidad transparente aunque un atajo parezca más fácil.'],
];

const FR_ROWS: LocTuple[] = [
  ['anger-reconcile','Réconcilie-toi Avant d’Offrir','Matthieu 5:21-24','Parlant aux disciples et à la foule en Galilée lors du Sermon sur la montagne.','La colère blesse comme la violence ; va d’abord te réconcilier avec ton frère avant de présenter ton offrande.','Fais une pause et cherche une paix sincère avec celui que tu as blessé avant de continuer.','Si donc tu présentes ton offrande à l’autel, et que là tu te souviennes que ton frère a quelque chose contre toi, laisse là ton offrande devant l’autel, et va d’abord te réconcilier avec ton frère; puis, viens présenter ton offrande. (Matthieu 5:23-24, LSG 1910)'],
  ['anger-enemies','Aimez Vos Ennemis','Matthieu 5:43-48','Enseignant sur la colline de Galilée comment briser les cycles d’hostilité.','Faites du bien et priez même pour ceux qui vous persécutent.','Réponds à l’hostilité par une prière calme et une bonté ferme.'],
  ['anger-plank','Examine-toi Avant de Juger','Matthieu 7:1-5','Avertissant ses disciples contre la critique dure et hypocrite.','Ôte d’abord la poutre de ton œil avant de montrer la paille dans celui de ton frère.','Examine tes propres motifs avec humilité avant de corriger autrui.'],
  ['forgive-70x7','Pardonner Soixante-Dix Fois Sept Fois','Matthieu 18:21-35','Répondant à Pierre à Capernaüm qui demandait si sept fois suffisaient.','Pardonne de tout ton cœur en te souvenant de la miséricorde reçue de Dieu.','Cesse de compter les torts et accorde un pardon sincère.','Je ne te dis pas jusqu’à sept fois, mais jusqu’à septante fois sept fois. (Matthieu 18:22, LSG 1910)'],
  ['forgive-prodigal','Le Père qui Attend (Le Fils Prodigue)','Luc 15:11-24','Répondant aux pharisiens qui murmuraient contre son accueil des pécheurs.','Dieu court accueillir avec joie quiconque revient d’un cœur humble.','Accueille l’autre avec grâce sans lui rappeler ses fautes passées.'],
  ['forgive-cross','Père, Pardonne-leur','Luc 23:34','Prononcé depuis la croix à Golgotha devant les soldats et les chefs.','Même dans l’injustice extrême, la miséricorde refuse l’amertume et se confie en Dieu.','Remets ta blessure à Dieu dans la prière plutôt que de garder rancune.'],
  ['anxiety-lilies','Ne Vous Inquiétez Pas du Lendemain','Matthieu 6:25-34','Encourageant les disciples inquiets à faire confiance au Père céleste.','Cherchez premièrement le royaume de Dieu aujourd’hui ; à chaque jour suffit sa peine.','Concentre-toi sur le prochain pas fidèle aujourd’hui sans angoisse.'],
  ['anxiety-storm','Silence ! Tais-toi dans la Tempête','Marc 4:35-41','Parlant aux disciples effrayés dans une barque secouée sur la mer de Galilée.','La peur s’apaise quand nous nous souvenons que Jésus est avec nous dans la barque.','Respire calmement et ancre ton esprit dans la confiance en Christ.'],
  ['anxiety-peace','Je Vous Donne Ma Paix','Jean 14:27','Rassurant ses disciples dans la chambre haute la veille de son arrestation.','Jésus donne une paix intérieure stable que le monde ne peut ôter.','Échange la panique contre une confiance paisible dans l’incertitude.','Je vous laisse la paix, je vous donne ma paix. Je ne vous donne pas comme le monde donne. (Jean 14:27, LSG 1910)'],
  ['humility-beatitudes','Heureux les Doux et Ceux qui Procurent la Paix','Matthieu 5:3-12','Ouvrant le Sermon sur la montagne devant la foule en Galilée.','Dieu bénit les humbles, les miséricordieux, les cœurs purs et les artisans de paix.','Mesure la réussite par la fidélité discrète plutôt que par le statut.'],
  ['humility-servant','Le Premier Sera le Serviteur de Tous','Marc 10:42-45','Corrigeant les disciples sur la route de Jérusalem après une dispute de rang.','La vraie grandeur consiste à servir humblement plutôt qu’à dominer.','Cherche une façon discrète de servir ta famille ou ton équipe aujourd’hui.'],
  ['humility-tax','Le Pharisien et le Publicain','Luc 18:9-14','Adressant une parabole à ceux qui se croyaient justes et méprisaient autrui.','Dieu exauce la prière humble et sincère, tandis que l’orgueil ferme le cœur.','Parle à Dieu avec franchise sans te comparer aux autres.'],
  ['serve-samaritan','Le Bon Samaritain','Luc 10:29-37','Répondant à un docteur de la loi sur l’identité du prochain.','Toute personne dans le besoin sur ton chemin est ton prochain.','Remarque quelqu’un d’oublié aujourd’hui et apporte-lui une aide concrète.'],
  ['serve-least','À l’Un de Ces Plus Petits','Matthieu 25:34-40','Enseignant sur le mont des Oliviers à prendre soin des vulnérables.','Secourir celui qui a faim ou qui est seul, c’est servir Christ lui-même.','Traite chacun, surtout les plus modestes, avec une réelle dignité.'],
  ['serve-new-cmd','Aimez-vous les Uns les Autres Comme Je Vous Ai Aimés','Jean 13:34-35','Donnant son commandement d’adieu après avoir lavé les pieds des disciples.','L’amour concret et humble est le signe le plus clair des disciples de Jésus.','Dirige avec patience et bienveillance concrète dans ton foyer.'],
  ['prayer-secret','Prie Ton Père dans le Secret','Matthieu 6:5-13','Enseignant sur la colline à prier simplement Dieu sans ostentation.','Parle directement à Dieu ton Père dans le secret avec une confiance simple.','Prends deux minutes calmes pour prier Dieu sincèrement.'],
  ['prayer-ask','Demandez, Cherchez, Frappez','Matthieu 7:7-11','Assurant à ses auditeurs que Dieu écoute comme un Père bon.','Apporte tes besoins réels directement à Dieu, qui donne de bonnes choses.','Confie directement à Dieu ton souci ou choix en mots simples.'],
  ['prayer-spirit','Adorer en Esprit et en Vérité','Jean 4:21-24','Parlant au puits près de Sychar avec une femme samaritaine.','La vraie prière ne dépend pas d’un lieu ; Dieu cherche des cœurs sincères.','Adresse-toi à Dieu avec vérité là où tu es aujourd’hui.'],
  ['truth-greatest','Le Plus Grand Commandement (Somme des 613 Lois)','Matthieu 22:37-40','Répondant dans le temple de Jérusalem sur le premier commandement.','Toute la Loi et les prophètes reposent sur l’amour de Dieu et du prochain.','Fais de l’amour de Dieu et du prochain ta boussole pour chaque choix.','Tu aimeras le Seigneur, ton Dieu, de tout ton cœur, de toute ton âme, et de toute ta pensée... Tu aimeras ton prochain comme toi-même. (Matthieu 22:37-39, LSG 1910)'],
  ['truth-shema','Aimer Dieu et le Prochain Vaut Plus que les Sacrifices','Marc 12:28-34','Confirmant à un scribe que l’amour l’emporte sur les offrandes rituelles.','La dévotion sincère envers Dieu et l’amour du prochain sont au cœur des Écritures.','Place la bonté concrète avant les apparences religieuses.'],
  ['truth-golden-rule','La Règle d’Or','Matthieu 7:12','Résumant l’éthique du Sermon sur la montagne devant ses disciples.','Faites pour les autres ce que vous voulez qu’ils fassent pour vous.','Avant d’agir, demande-toi comment tu le recevrais à leur place.','Tout ce que vous voulez que les hommes fassent pour vous, faites-le de même pour eux, car c’est la loi et les prophètes. (Matthieu 7:12, LSG 1910)'],
  ['truth-free','La Vérité Vous Affranchira','Jean 8:31-32','Parlant dans le temple à ceux qui commençaient à croire en sa parole.','Demeurer dans l’enseignement de Jésus libère du mensonge et de la crainte.','Choisis l’honnêteté transparente même si un raccourci semble plus facile.'],
];

const ES_MAP = Object.fromEntries(ES_ROWS.map(r => [r[0], r]));
const FR_MAP = Object.fromEntries(FR_ROWS.map(r => [r[0], r]));
const EN_QUOTES: Record<string, string> = {
  'anger-reconcile': 'Leave there thy gift before the altar, and go thy way; first be reconciled to thy brother, and then come and offer thy gift. (Matthew 5:23-24, KJV)',
  'forgive-70x7': 'I say not unto thee, Until seven times: but, Until seventy times seven. (Matthew 18:22, KJV)',
  'anxiety-peace': 'Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you. (John 14:27, KJV)',
  'truth-greatest': 'Thou shalt love the Lord thy God with all thy heart... Thou shalt love thy neighbour as thyself. (Matthew 22:37-39, KJV)',
  'truth-golden-rule': 'All things whatsoever ye would that men should do to you, do ye even so to them: for this is the law and the prophets. (Matthew 7:12, KJV)',
};

const SIT_ES: Record<WwjdSituation, string> = { 'Handling Anger':'Manejo de la Ira', Forgiveness:'Perdón', 'Anxiety & Storms':'Ansiedad y Tormentas', Humility:'Humildad', 'Serving the Overlooked':'Servir al Olvidado', 'Direct-to-God Prayer':'Oración Directa a Dios', 'Truth & Integrity':'Verdad e Integridad' };
const SIT_FR: Record<WwjdSituation, string> = { 'Handling Anger':'Maîtrise de la Colère', Forgiveness:'Pardon', 'Anxiety & Storms':'Anxiété & Tempêtes', Humility:'Humilité', 'Serving the Overlooked':'Servir les Oubliés', 'Direct-to-God Prayer':'Prière Directe à Dieu', 'Truth & Integrity':'Vérité & Intégrité' };
const COL_ES: Record<WwjdCollection, string> = { 'Sermon on the Mount & Beatitudes':'Sermón del Monte y Bienaventuranzas', 'The Parables':'Las Parábolas', 'Greatest Commandments':'Grandes Mandamientos' };
const COL_FR: Record<WwjdCollection, string> = { 'Sermon on the Mount & Beatitudes':'Sermon sur la Montagne & Béatitudes', 'The Parables':'Les Paraboles', 'Greatest Commandments':'Grands Commandements' };
const GOS_ES: Record<WwjdTeaching['gospel'], string> = { Matthew:'Mateo', Mark:'Marcos', Luke:'Lucas', John:'Juan' };
const GOS_FR: Record<WwjdTeaching['gospel'], string> = { Matthew:'Matthieu', Mark:'Marc', Luke:'Luc', John:'Jean' };

export function getWwjdSituationLabel(s: WwjdSituation, lang: AppLang = 'en'): string { return lang === 'es' ? SIT_ES[s] : lang === 'fr' ? SIT_FR[s] : s; }
export function getWwjdCollectionLabel(c: WwjdCollection, lang: AppLang = 'en'): string { return lang === 'es' ? COL_ES[c] : lang === 'fr' ? COL_FR[c] : c; }
export function getGospelLabel(g: WwjdTeaching['gospel'], lang: AppLang = 'en'): string { return lang === 'es' ? GOS_ES[g] : lang === 'fr' ? GOS_FR[g] : g; }

export function getLocalizedWwjdTeaching(item: WwjdTeaching, lang: AppLang = 'en'): WwjdTeaching & { quoteText?: string; situationLabel: string; collectionLabel: string | null } {
  const situationLabel = getWwjdSituationLabel(item.situation, lang);
  const collectionLabel = item.collection ? getWwjdCollectionLabel(item.collection, lang) : null;
  const row = lang === 'es' ? ES_MAP[item.id] : lang === 'fr' ? FR_MAP[item.id] : undefined;
  if (row) {
    return { ...item, title: row[1], reference: row[2], contextNote: row[3], coreIdea: row[4], practicalStep: row[5], quoteText: row[6], situationLabel, collectionLabel };
  }
  return { ...item, quoteText: EN_QUOTES[item.id], situationLabel, collectionLabel };
}

export function getWwjdStudyNote(item: WwjdTeaching, stage: EducationStage, lang: AppLang = 'en'): string {
  const loc = getLocalizedWwjdTeaching(item, lang);
  if (lang === 'es') {
    if (stage === 'elementary') return `Idea Sencilla: ${loc.coreIdea} Practícalo: ${loc.practicalStep}`;
    if (stage === 'middle_school') return `Secundaria: ${loc.contextNote} Enseñanza: ${loc.coreIdea} Paso: ${loc.practicalStep}`;
    if (stage === 'high_school') return `Preparatoria: En ${loc.reference} (${loc.situationLabel}), ${loc.contextNote} Centro: ${loc.coreIdea} Práctica: ${loc.practicalStep}`;
    return `Estudio (${loc.reference}): ${loc.contextNote} Centro: ${loc.coreIdea} Práctica: ${loc.practicalStep}`;
  }
  if (lang === 'fr') {
    if (stage === 'elementary') return `Image Simple : ${loc.coreIdea} À faire : ${loc.practicalStep}`;
    if (stage === 'middle_school') return `Collège : ${loc.contextNote} Leçon : ${loc.coreIdea} Pas : ${loc.practicalStep}`;
    if (stage === 'high_school') return `Lycée : Dans ${loc.reference} (${loc.situationLabel}), ${loc.contextNote} Essentiel : ${loc.coreIdea} Pratique : ${loc.practicalStep}`;
    return `Étude (${loc.reference}) : ${loc.contextNote} Essentiel : ${loc.coreIdea} Pratique : ${loc.practicalStep}`;
  }
  if (stage === 'elementary') return `Simple Picture: ${item.coreIdea} Try this: ${item.practicalStep}`;
  if (stage === 'middle_school') return `Middle School: ${item.contextNote} Main lesson: ${item.coreIdea} Step: ${item.practicalStep}`;
  if (stage === 'high_school') return `High School: In ${item.reference} (${item.situation}), ${item.contextNote} Takeaway: ${item.coreIdea} Practice: ${item.practicalStep}`;
  if (stage === 'undergraduate') return `Undergrad: ${item.gospel} (${item.reference}) — ${item.contextNote} Core teaching: ${item.coreIdea}${item.collection === 'Greatest Commandments' ? ' Notice how Jesus sums up the 613 Torah commands into love of God and neighbor.' : ''} Practice: ${item.practicalStep}`;
  return `Post-Grad: Red-Letter pericope (${item.reference}, ${item.situation}) — occasion: ${item.contextNote} Ethical synthesis: ${item.coreIdea} Application: ${item.practicalStep}`;
}
