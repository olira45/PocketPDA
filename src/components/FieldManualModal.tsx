// FieldManualModal.tsx
// Complete Plain-English Owner's Field Manual (EN / ES / FR)

import { useMemo, useState } from 'react';
import { BookOpen, Search, ShieldCheck } from 'lucide-react';
import { SpatialRoomShell } from './SpatialRoomShell';
import { useI18n, type AppLang } from '../lib/i18n';
import { APP_VERSION } from '../lib/pda-db';
import { useTheme } from '../lib/theme';

interface FieldManualModalProps {
  onClose: () => void;
}

interface ManualChapter {
  id: string;
  title: Record<AppLang, string>;
  summary: Record<AppLang, string>;
  bullets: Record<AppLang, string[]>;
}

const CHAPTERS: ManualChapter[] = [
  {
    id: 'overview',
    title: {
      en: '1. What Pocket PDA Is & Core Privacy Promise',
      es: '1. Qué es Pocket PDA y Promesa de Privacidad',
      fr: '1. Qu’est-ce que Pocket PDA & Promesse de Confidentialité',
    },
    summary: {
      en: `Pocket PDA Mark VII — Nostalgia (v${APP_VERSION}) is a private, offline-first study, life, and faith organizer for your Pixel phone, Pixelbook, and desktop browsers.`,
      es: `Pocket PDA Mark VII — Nostalgia (v${APP_VERSION}) es tu organizador privado y sin conexión para estudio, vida diaria y fe en Pixel, Pixelbook y navegador.`,
      fr: `Pocket PDA Mark VII — Nostalgia (v${APP_VERSION}) est votre compagnon privé et hors-ligne d’étude, d’organisation et de foi sur Pixel, Pixelbook et ordinateur.`,
    },
    bullets: {
      en: [
        'Zero ads, zero subscriptions, zero developer tracking.',
        'All notes, tasks, calendars, PDFs, Bible progress, and flashcards live directly on your device first.',
        'Top Bar Controls: Language (EN/ES/FR), Grade Level (K–5 to Post-Grad), Sabbath toggle, Global Search (Ctrl+K), Tester Feedback, System Check, Backup, Settings, Theme (Auto/Light/Dark), and Live Sync Status badge (● Live Synced or On this device).',
      ],
      es: [
        'Cero anuncios, cero suscripciones y cero rastreo.',
        'Tus notas, tareas, calendario, PDFs y tarjetas viven primero en tu dispositivo.',
        'Barra Superior: Idioma (EN/ES/FR), Nivel Escolar, Sábado, Búsqueda Global (Ctrl+K), Comentarios, Diagnóstico, Respaldo, Ajustes, Tema y estado de Sincronización en Vivo.',
      ],
      fr: [
        'Zéro publicité, zéro abonnement, zéro pistage.',
        'Toutes vos notes, tâches, calendriers, PDF et cartes restent d’abord sur votre appareil.',
        'Barre supérieure : Langue (EN/ES/FR), Niveau d’étude, Sabbat, Recherche (Ctrl+K), Avis testeur, Diagnostic, Sauvegarde, Paramètres, Thème et badge de synchronisation.',
      ],
    },
  },
  {
    id: 'quick-note',
    title: {
      en: '2. Quick Note, Snap & Scan Notes, Audio & Ink',
      es: '2. Nota Rápida, Cámara Escáner, Audio y Tinta',
      fr: '2. Note Rapide, Scan Photo, Audio et Encre',
    },
    summary: {
      en: 'Opening Quick Note goes straight to your Note Title, the 4-button Capture Bar, and the clean typing box.',
      es: 'Al abrir Nota Rápida verás directo el Título, la barra de 4 botones y el cuadro para escribir.',
      fr: 'À l’ouverture de Note Rapide, vous accédez directement au titre, à la barre 4 boutons et à la zone de texte.',
    },
    bullets: {
      en: [
        'Type: Focuses the main text box right away; the giant Ink Pad stays collapsed until you ask for it.',
        'Snap & Scan Notes: Opens the camera/gallery scanner, shrinks photos cleanly (max 960px JPEG) so syncing stays fast, keeps the photo attached, and puts editable extracted text into your note.',
        'Record Lecture: Records class audio and automatically links timestamps to any handwriting strokes you draw during the lecture.',
        'Draw / Ink: Expands the stylus/finger Ink Pad and Ink+Text / Ink Only / Text Only modes.',
        'More Tools (Collapsed at Bottom): Holds rare extras like Location, GPS, Dictionary, Export .HTML, Subject Room Tags, and Book linking. Optional Major / Minor Scanner sits under formatting.',
      ],
      es: [
        'Escribir: Enfoca el cuadro de texto de inmediato; el bloc de dibujo queda oculto hasta que lo necesites.',
        'Foto y Escáner: Toma o elige foto, la reduce (960px JPEG) para sincronizar rápido, la adjunta y extrae texto editable.',
        'Grabar Clase: Graba audio y sincroniza marcas de tiempo con tus trazos de tinta.',
        'Dibujar / Tinta: Abre el bloc de escritura a mano.',
        'Más Herramientas (abajo, colapsado): Ubicación, GPS, Diccionario, Exportar .HTML, Etiquetas de Materia y Libros.',
      ],
      fr: [
        'Écrire : Place le curseur directement dans la zone de texte ; le bloc d’encre reste replié par défaut.',
        'Photo & Scan : Compresse la photo (960px JPEG) pour une synchro rapide, la joint et extrait le texte modifiable.',
        'Enregistrer Cours : Enregistre l’audio et lie chaque coup de stylet à un horodatage.',
        'Dessiner / Encre : Ouvre le bloc manuscrit.',
        'Plus d’outils (replié en bas) : Position, GPS, Dictionnaire, Export .HTML, Matières et Livres.',
      ],
    },
  },
  {
    id: 'bible-sabbath',
    title: {
      en: '3. Holy Bible, Direct Prayers & Sunday Sabbath Hours',
      es: '3. Santa Biblia, Oraciones y Horario Sabático Dominical',
      fr: '3. Sainte Bible, Prières et Heures du Sabbat',
    },
    summary: {
      en: 'Scripture, prayer, stillness, and rest stay protected at the center of your week.',
      es: 'La Escritura, la oración, la quietud y el descanso dominical quedan protegidos en el centro de tu semana.',
      fr: 'Les Écritures, la prière, le calme et le repos du dimanche restent protégés au cœur de la semaine.',
    },
    bullets: {
      en: [
        'Holy Bible: Tracks your Sequential Canon Bookmark across 31,102 verses (66 books) alongside the Daily Devotional Verse, Direct-to-God Prayers, and 4-hour Liturgy of the Hours.',
        '5 Daily Solar Prayers: Schedules 5-minute-prior reminders (Fajr–Isha) with Christ-centered prayer text.',
        'Real Sunday Sabbath Hours: Choose 8:00 AM–8:00 PM, 9:00 AM–9:00 PM, 10:00 AM–10:00 PM, or Manual Only. During active Sabbath hours, heavy cramming tools (Academic Studio & Learning Hub) show a calm rest curtain while Bible, Prayers, Stillness Studio, Notes, and Read-Only Monday Calendar stay wide open.',
        'Emergency Deadline Override: Weekend-shift or urgent deadline students can unlock study tools for today in 1 tap.',
      ],
      es: [
        'Santa Biblia: Sigue tu marcador secuencial de 31,102 versículos (66 libros), verso diario, Oraciones Directas a Dios y Liturgia de las Horas.',
        '5 Recordatorios Solares: Avisos 5 minutos antes con oración centrada en Cristo.',
        'Horario Sabático Real: Elige 8–8, 9–9, 10–10 o Manual. En descanso dominical, Estudio Académico y Centro de Aprendizaje muestran cortina de calma, mientras Biblia, Oraciones, Quietud, Notas y Calendario del Lunes quedan abiertos.',
        'Excepción de Emergencia: Desbloquea hoy con un toque si trabajas fines de semana o tienes entrega urgente.',
      ],
      fr: [
        'Sainte Bible : Suivi séquentiel des 31 102 versets (66 livres), verset du jour, prières directes à Dieu et Liturgie des Heures.',
        '5 Rappels Solaires : Alertes 5 min avant avec prière centrée sur le Christ.',
        'Heures de Sabbat : Choisissez 8h–20h, 9h–21h, 10h–22h ou Manuel. Pendant le repos, le Studio Académique se met en pause calme ; Bible, Prières, Calme, Notes et Calendrier du Lundi restent ouverts.',
        'Dérogation d’Urgence : Un bouton déverrouille la journée si nécessaire.',
      ],
    },
  },
  {
    id: 'academic-learning',
    title: {
      en: '4. Academic Studio, 6-Day Syllabus & Learning Hub',
      es: '4. Estudio Académico, Sílabo Lun–Sáb y Centro de Aprendizaje',
      fr: '4. Studio Académique, Planning Lun–Sam & Pôle d’Étude',
    },
    summary: {
      en: 'Plan coursework Monday through Saturday so Sunday stays free, and turn notes or PDFs into flashcards, slides, and docs.',
      es: 'Planifica tareas de lunes a sábado para proteger el domingo y convierte apuntes o PDFs en tarjetas y documentos.',
      fr: 'Planifiez vos cours du lundi au samedi pour préserver le dimanche et transformez vos notes en fiches ou documents.',
    },
    bullets: {
      en: [
        '6-Day Syllabus Pacing (Mon–Sat): Parsing a syllabus protects Sunday by default—due deadlines shift to Saturday and readings shift to Monday. Tap "Plan Mon–Sat Study Blocks" to schedule prep sessions without ever booking Sunday.',
        'SM-2 Spaced Repetition & Exam Pace: Schedules review intervals automatically and tracks pages/day toward exam dates.',
        'Learning Hub (6 Subjects × 5 Grade Levels): Tailored from Elementary (K–5) through Post-Grad with offline primers and Scoped Source Notebook citations.',
        '2-Tap Study File Export: Available in Notes, Academic Studio, and Settings to export clean .md, .txt, or .csv files straight to your Share / Google Drive menu.',
      ],
      es: [
        'Ritmo de 6 Días (Lun–Sáb): El planificador protege los domingos por defecto y crea bloques de estudio solo de lunes a sábado.',
        'Tarjetas SM-2 y Ritmo de Examen: Calcula intervalos de repaso y páginas por día.',
        'Centro de Aprendizaje: 6 materias adaptadas en 5 etapas escolares.',
        'Exportar archivos de estudio en 2 toques: Disponible en Notas, Estudio Académico y Ajustes en formato .md, .txt o .csv.',
      ],
      fr: [
        'Planning 6 Jours (Lun–Sam) : Protège le dimanche par défaut et génère des séances d’étude du lundi au samedi.',
        'Cartes SM-2 & Suivi d’Examen : Répétition espacée et rythme de lecture.',
        'Pôle d’Étude : 6 matières sur 5 niveaux scolaires.',
        'Export de fichiers d’étude en 2 clics (.md, .txt, .csv) depuis Notes, Studio Académique et Paramètres.',
      ],
    },
  },
  {
    id: 'library-wednesday',
    title: {
      en: '5. Pocket Library, PDF Reader & W.E.D.N.E.S.D.A.Y.',
      es: '5. Biblioteca PDF, Lector y W.E.D.N.E.S.D.A.Y.',
      fr: '5. Bibliothèque PDF, Lecteur & W.E.D.N.E.S.D.A.Y.',
    },
    summary: {
      en: 'Read multi-hundred-page PDFs smoothly offline with Wednesday (he/him) docked calmly at your side.',
      es: 'Lee PDFs largos sin conexión con Wednesday (él) disponible desde la barra superior.',
      fr: 'Lisez de longs PDF hors-ligne avec Wednesday (il) toujours accessible sans gêner vos boutons.',
    },
    bullets: {
      en: [
        'PDF Reader: Warm Cream, Parchment, Sepia, Newsprint, and Night surfaces; OpenDyslexic font; Focus Reading Ruler; sentence highlighting; read-along TTS; on-device ML Kit OCR; and bilingual side-by-side translation.',
        'W.E.D.N.E.S.D.A.Y. (Work-based Engine, Data Networking, Execution System, Disciplined, and Analysis Yielding): Strictly male study partner (he/him). Inside any full-screen room or game, his floating bubble docks to the top "Ask Wednesday" pill so Save/Unseal buttons stay clear.',
        '100% Offline Personal Assistant: Structured local search, Memory Bank, schedule, and reference books—zero cloud or external calls.',
      ],
      es: [
        'Lector PDF: Fondos de papel, fuente OpenDyslexic, regla de enfoque, resaltado, lectura en voz alta y OCR local.',
        'W.E.D.N.E.S.D.A.Y.: Compañero masculino de estudio (él). Dentro de salas o juegos se acopla arriba ("Preguntar a Wednesday") para no tapar botones.',
        'Asistente Personal 100% sin conexión: búsqueda local, Banco de Memoria y biblioteca sin nube ni IA.',
      ],
      fr: [
        'Lecteur PDF : Surfaces papier, police OpenDyslexic, règle de lecture, surlignage, synthèse vocale et OCR hors-ligne.',
        'W.E.D.N.E.S.D.A.Y. : Compagnon d’étude masculin (il). Dans les salles, il s’ancre en haut (« Demander à Wednesday ») pour libérer les boutons.',
        'Assistant Personnel 100 % hors-ligne : recherche locale, Mémoire et bibliothèque sans cloud ni IA.',
      ],
    },
  },
  {
    id: 'parlor-palm-folio',
    title: {
      en: '6. Thinking Parlor & The Palm Folio Trilogy',
      es: '6. Sala de Pensamiento y Trilogía El Folio de Palma',
      fr: '6. Salon de Réflexion & La Trilogie du Folio de Paume',
    },
    summary: {
      en: 'Four calm offline logic games—anchored by the 3-Book, 9-Trial Palm Folio mystery.',
      es: 'Cuatro juegos mentales sin conexión, encabezados por el misterio de 3 Libros y 9 Pruebas del Folio de Palma.',
      fr: 'Quatre jeux de réflexion hors-ligne, dont le mystère en 3 Livres et 9 Épreuves du Folio de Paume.',
    },
    bullets: {
      en: [
        'Chess vs. Wednesday, 7-Letter Word Rack, and Poetry Parlor (24 classics).',
        'The Palm Folio Trilogy: 3 Books, 9 Tactile Instruments (Progressive Ratchet Cipher Wheel, Dual-Filter UV/Red Lens, Shutter Lamp & Morse Key, 5×5 Polybius Knock-Grid, Balance Scale, Field Radio, 5-Ring Cryptex, Cardan Stencil Grille, and 3-Book Triptych Finale).',
        'Includes the playable 26-letter Morse Compendium, Free-Practice Brass Telegraph Key, bilingual English watchword slot anchors, automatic audio teardown, and non-regressing Live Sync.',
      ],
      es: [
        'Ajedrez contra Wednesday, Banco de 7 Letras y Sala de Poesía (24 clásicos).',
        'Trilogía El Folio de Palma: 3 Libros, 9 herramientas táctiles, Compendio Morse completo de 26 letras, Llave de Telégrafo libre y sincronización en vivo.',
      ],
      fr: [
        'Échecs contre Wednesday, Chevalet 7 Lettres et Salon de Poésie (24 classiques).',
        'Trilogie Folio de Paume : 3 Livres, 9 instruments tactiles, Compendium Morse à 26 lettres, Clé Télégraphique libre et synchro en direct.',
      ],
    },
  },
  {
    id: 'stillness-calendar-tools',
    title: {
      en: '7. Stillness Studio, Calendar, Calculator & Weather',
      es: '7. Estudio de Quietud, Calendario, Calculadora y Clima',
      fr: '7. Studio Calme, Calendrier, Calculatrice & Météo',
    },
    summary: {
      en: 'Practical everyday instruments for focus, scheduling, math, measurement, and weather.',
      es: 'Herramientas prácticas para calma mental, agenda, matemáticas, medición y clima.',
      fr: 'Outils quotidiens pour la sérénité, l’agenda, les calculs, les mesures et la météo.',
    },
    bullets: {
      en: [
        'Stillness Studio: 11-branch Psychology Core, Imago-Dei-safe R.A.I.N., Parked Thoughts, Atomic Habits identity votes, and Mountain Climb elevation tracker.',
        'Unified Schedule Room: Schedule, Day, 3-Day, Week, and Month views plus Tasks & Reminders side doors.',
        '6-Mode Graphing Calculator + Camera Measure + Monte Carlo Sim Lab (1,000+ trials).',
        'Weather Room: 10-day forecast, AQI, pollen, and live NEXRAD radar.',
      ],
      es: [
        'Estudio de Quietud: 11 ramas de psicología, R.A.I.N. respetuoso, Pensamientos Estacionados y Hábitos.',
        'Calendario Unificado: Vistas Día, 3 Días, Semana, Mes, Tareas y Recordatorios.',
        'Calculadora Gráfica de 6 modos, Medición por Cámara y Simulador Monte Carlo.',
        'Clima: Pronóstico 10 días, calidad del aire y radar NEXRAD.',
      ],
      fr: [
        'Studio Calme : 11 branches de psychologie, R.A.I.N., Pensées Garées et Habitudes.',
        'Agenda Unifié : Vues Jour, 3 Jours, Semaine, Mois, Tâches et Rappels.',
        'Calculatrice graphique 6 modes, Mesure Caméra et Simulateur Monte-Carlo.',
        'Météo : Prévisions 10 jours, qualité de l’air et radar NEXRAD.',
      ],
    },
  },
  {
    id: 'widgets-shortcuts',
    title: {
      en: '8. Outer Widgets & App-Icon Shortcuts (Pixel & Pixelbook)',
      es: '8. Widgets Externos y Atajos de Ícono (Pixel y Pixelbook)',
      fr: '8. Widgets Externes & Raccourcis d’Icône (Pixel & Pixelbook)',
    },
    summary: {
      en: 'Keep your desk frame synced across devices, float a corner mini-widget on Pixelbook, or pin the real widget onto your Pixel wallpaper.',
      es: 'Mantén tu marco sincronizado, saca un mini-widget flotante en Pixelbook o fija el widget real en la pantalla de tu Pixel.',
      fr: 'Synchronisez votre cadre modulaire, détachez un mini-widget sur Pixelbook ou épinglez le vrai widget Android sur votre Pixel.',
    },
    bullets: {
      en: [
        'Synced Modular Desk Frame: Pick Blank Frame, Palm Folio, Daily Wisdom, Next Focus Task, Countdown, or Scratchpad—synced via Live Sync.',
        'Pixelbook Floating Mini-Widget: Tap "Pop Out" on the Desk Frame for a floating corner panel with 1-tap Snap & Scan, Quick Note, Wednesday, Bible, and a desktop popup window button.',
        'Pixel Android Wallpaper Widget: Long-press your Pixel home wallpaper → Widgets → Pocket PDA Desk Frame.',
        'App-Icon Long-Press Shortcuts: Long-press the Pocket PDA app icon for Snap & Scan Note, Quick Note, Ask W.E.D.N.E.S.D.A.Y., and Daily Verse.',
      ],
      es: [
        'Marco Modular Sincronizado: Elige Marco Vacío, Folio, Proverbio, Siguiente Tarea, Cuenta Regresiva o Bloc.',
        'Mini-Widget Flotante en Pixelbook: Pulsa «Flotar» para verlo en la esquina o abrir ventana aparte.',
        'Widget Real en Pixel: Mantén pulsado el fondo de tu Pixel → Widgets → Pocket PDA Desk Frame.',
        'Atajos al Mantener Pulsado el Ícono: Escáner de Nota, Nota Rápida, Wednesday y Verso Diario.',
      ],
      fr: [
        'Cadre Modulaire Synchronisé : Cadre Vide, Folio, Proverbe, Prochaine Tâche, Compte à Rebours ou Bloc.',
        'Mini-Widget Flottant Pixelbook : Touchez « Détacher » pour garder un panneau d’accès rapide.',
        'Widget Android sur Pixel : Appui long sur le fond d’écran → Widgets → Pocket PDA Desk Frame.',
        'Raccourcis sur l’icône : Scan Note, Note Rapide, Wednesday et Verset du Jour.',
      ],
    },
  },
  {
    id: 'sync-security-ark',
    title: {
      en: '9. Live Sync, Cyber Judo Traps, Demo Mode & USB-C Ark',
      es: '9. Sincronización, Trampas Cyber Judo, Modo Demo y Arca USB-C',
      fr: '9. Synchro, Pièges Cyber Judo, Mode Démo & Arche USB-C',
    },
    summary: {
      en: 'Zero-knowledge sync, server perimeter traps, projector-safe presenting, and offline code preservation.',
      es: 'Sincronización cifrada de extremo a extremo, trampas en el servidor, modo seguro para proyector y respaldo físico total.',
      fr: 'Synchro chiffrée de bout en bout, pièges périmétriques, mode démo sécurisé et sauvegarde physique complète.',
    },
    bullets: {
      en: [
        'Zero-Knowledge AES-256-GCM Live Sync: Link your Pixel & Pixelbook once with a PPDA-... key. Everything encrypts on-device across 14 synced slots before touching Cloudflare Durable Objects.',
        'Edge Decoy Tarpit: Automated scanners probing unexpected server routes are deflected into a client-side decoy tarpit using <1ms of server CPU while your real sync vault stays deadbolted.',
        'Projector Demo-Safe Switch: In Settings, toggle Demo Mode ON before presenting to hide personal data behind clean Christian Brothers University sample entries without altering your real data.',
        'Full-Code USB-C Ark (npm run ark): Copies all app source code, full Git history, offline Bible/lexicon vaults, and live build onto a USB-C drive with a SHA-256 tamper seal (npm run ark:verify).',
      ],
      es: [
        'Sincronización AES-256-GCM: Enlaza Pixel y Pixelbook con tu clave PPDA-...; todo se cifra antes de salir del dispositivo.',
        'Trampa Perimetral en Cloudflare: Rutas falsas desvían a los escáneres automáticos hacia un laberinto matemático local sin usar CPU del servidor.',
        'Modo Demo Seguro para Proyector: Oculta datos personales tras ejemplos universitarios de CBU sin borrar nada.',
        'Arca USB-C Completa (npm run ark): Copia código fuente, historial Git, bóvedas bíblicas y compilación con sello SHA-256.',
      ],
      fr: [
        'Synchro AES-256-GCM : Associez Pixel et Pixelbook via votre clé PPDA-... ; tout est chiffré localement.',
        'Piège Périmétrique Cloudflare : Les sondes automatisées sur des routes inattendues sont redirigées vers un labyrinthe mathématique côté client.',
        'Mode Démo Projecteur : Masque vos données privées derrière des exemples CBU propres.',
        'Arche USB-C Complète (npm run ark) : Sauvegarde code source, historique Git, Bible hors-ligne et build avec sceau SHA-256.',
      ],
    },
  },
  {
    id: 'feedback-updates',
    title: {
      en: '10. Tester Feedback & Refresh App Update',
      es: '10. Comentarios de Prueba y Actualizar Sin Perder Datos',
      fr: '10. Retours Testeurs & Mise à Jour Sans Perte',
    },
    summary: {
      en: 'Simple 1-tap feedback for testers and safe updates that keep all your data intact.',
      es: 'Comentarios en 1 toque para probadores y actualizaciones seguras que conservan tus datos.',
      fr: 'Retours en 1 geste pour les testeurs et mises à jour préservant toutes vos données.',
    },
    bullets: {
      en: [
        'Tester Feedback Button (Header & Settings): Sends reports straight to Founder Dropbox (/api/feedback), Email (olira@cbu.edu), or Copy. Auto-attaches ONLY current room, version, theme, and language—never private notes or keys.',
        'Refresh App Update (Keep My Data): In Settings → App Version, tap "Refresh App Update (Keep My Data)" to pull the newest build cleanly while keeping every note, task, book, and key safe.',
      ],
      es: [
        'Botón de Comentarios: Envía al buzón del fundador (/api/feedback), correo (olira@cbu.edu) o portapapeles usando solo sala, versión, tema e idioma.',
        'Actualizar App (Conservar Datos): En Ajustes, actualiza a la versión más reciente sin perder notas, tareas ni libros.',
      ],
      fr: [
        'Bouton Retours Testeurs : Envoie vers la boîte fondateur (/api/feedback), e-mail (olira@cbu.edu) ou presse-papiers avec seulement salle, version, thème et langue.',
        'Actualiser l’App (Garder Mes Données) : Dans Paramètres, met à jour proprement sans rien effacer.',
      ],
    },
  },
];

export default function FieldManualModal({ onClose }: FieldManualModalProps) {
  const { lang, t } = useI18n();
  const { isDark } = useTheme();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CHAPTERS;
    return CHAPTERS.filter(
      ch =>
        ch.title[lang].toLowerCase().includes(q) ||
        ch.summary[lang].toLowerCase().includes(q) ||
        ch.bullets[lang].some(b => b.toLowerCase().includes(q))
    );
  }, [query, lang]);

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';

  return (
    <SpatialRoomShell
      zIndexClass="z-[65]"
      breadcrumbs={[t('home'), lang === 'es' ? 'Manual de Campo' : lang === 'fr' ? 'Manuel de Terrain' : "Owner's Field Manual"]}
      title={lang === 'es' ? 'Manual de Campo del Propietario' : lang === 'fr' ? 'Manuel de Terrain du Propriétaire' : "Owner's Field Manual"}
      subtitle={`Pocket PDA — Mark VII — Nostalgia (v${APP_VERSION}) · EN / ES / FR`}
      onBack={onClose}
      contentClassName="mx-auto flex w-full max-w-3xl flex-col gap-3 px-3.5 py-4 sm:px-6 sm:py-5"
    >
      <div className={`flex items-center gap-2 rounded-2xl border px-3 py-2 ${cardCls}`}>
        <Search size={15} className="shrink-0 opacity-60" />
        <input
          type="text"
          data-testid="input-field-manual-search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={
            lang === 'es'
              ? 'Buscar cualquier sala, botón o regla…'
              : lang === 'fr'
                ? 'Rechercher une salle, un bouton ou une règle…'
                : 'Search any room, button, shortcut, or privacy rule…'
          }
          className={`w-full bg-transparent text-xs outline-none ${inputCls} border-0 p-0`}
        />
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-[#45695a]/30 bg-[#45695a]/10 px-3 py-2 text-[11px] font-semibold">
        <ShieldCheck size={14} className="shrink-0 text-[#45695a]" />
        <span>
          {lang === 'es'
            ? '100% sin conexión · Tus notas, libros y claves permanecen bajo tu control.'
            : lang === 'fr'
              ? '100 % hors-ligne · Vos notes, livres et clés restent sous votre contrôle.'
              : 'Offline-first & zero-knowledge · Every room works offline and stays under your control.'}
        </span>
      </div>

      <div className="space-y-3">
        {filtered.map(ch => (
          <section key={ch.id} className={`space-y-2 rounded-2xl border p-4 shadow-sm ${cardCls}`}>
            <div className="flex items-center gap-2">
              <BookOpen size={15} className="shrink-0 text-[#45695a]" />
              <h2 className="font-display text-base font-bold">{ch.title[lang]}</h2>
            </div>
            <p className="text-xs font-semibold opacity-90">{ch.summary[lang]}</p>
            <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed opacity-85">
              {ch.bullets[lang].map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </SpatialRoomShell>
  );
}
