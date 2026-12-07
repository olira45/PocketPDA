import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type AppLang = 'en' | 'es' | 'fr';

export const APP_LANG_LABELS: Record<AppLang, { code: string; name: string; bcp47: string }> = {
  en: { code: 'EN', name: 'English', bcp47: 'en-US' },
  es: { code: 'ES', name: 'Español', bcp47: 'es-ES' },
  fr: { code: 'FR', name: 'Français', bcp47: 'fr-FR' },
};

const EN_STRINGS = {
  appName: 'Pocket PDA',
  backup: 'Backup',
  onThisDevice: 'On this device',
  apps: 'Apps',
  home: 'Home',
  library: 'Library',
  pocketLibrary: 'Pocket Library',
  readingNook: 'Reading nook',
  tasks: 'Tasks',
  calendar: 'Calendar',
  notes: 'Notes',
  notesAndJournal: 'Notes & Journal',
  reminders: 'Reminders',
  contacts: 'Contacts',
  quickAddTask: 'Quick add a task for today…',
  add: 'Add',
  continueReading: 'Continue Reading',
  openBook: 'Open Book',
  studyCompanion: 'Study Companion',
  studyTrackerTitle: 'Study Helper & Reading Tracker',
  dictionary: 'Dictionary',
  studyHelper: 'Study Helper',
  startTimer: 'Start Timer',
  logSession: 'Log Session',
  wordOfTheDay: 'Word of the Day',
  thesaurus: 'Thesaurus',
  synonyms: 'Synonyms',
  antonyms: 'Antonyms',
  listen: 'Listen',
  practice: 'Practice',
  addToNote: 'Add to Note / Journal',
  createStudyTask: 'Create Study Task',
  todaysTasks: "Today's Tasks",
  todaysSchedule: "Today's Schedule",
  manage: 'Manage',
  allCaughtUp: 'All caught up for today.',
  noEventsToday: 'No events scheduled for today.',
  newTask: 'New Task',
  newEvent: 'Add Event',
  dailyJournal: 'Daily Journal',
  quickNote: 'Quick Note',
  newReminder: 'New Reminder',
  importFromPhone: 'Import from Phone',
  addContact: 'Add Contact',
  save: 'Save',
  cancel: 'Cancel',
  searchNotes: 'Search notes & journal…',
  searchContacts: 'Search contacts…',
  dictTitle: 'Dictionary & Thesaurus',
  dictSubtitle: 'Offline cache + FreeDictionaryAPI & Gemini',
  dictPlaceholder: 'Look up any word or synonym…',
  lookUp: 'Look Up',
  defAndSyn: 'Definition & Synonyms',
  recent: 'Recent',
  saveToStudyNotes: 'Save to Study Notes',
  insertIntoNote: 'Insert into Note',
  addStudyTask: 'Add Study Task',
  geminiNuance: 'Gemini Nuance',
  localOnlyMode: 'Local-Only Mode',
  localOnlyActive: 'Local-Only Mode (Zero network calls)',
  geminiSharedContext: 'Gemini AI + Shared PDA Context',
  controls: 'Controls',
  todaysStudyPlan: "Today's Study Plan",
  crossAppSummary: 'Cross-App Summary',
  quizMe: 'Quiz Me',
  ask: 'Ask',
  saveToNotes: 'Save to Notes',
  backToPda: 'PDA',
  addPdfs: 'Add PDFs',
  importFolder: 'Import Folder',
  yourShelf: 'Your shelf',
  insideBooks: 'Inside Books',
} as const;

export type I18nKey = keyof typeof EN_STRINGS;

const ES_STRINGS: Partial<Record<I18nKey, string>> = {
  appName: 'Pocket PDA',
  backup: 'Respaldo',
  onThisDevice: 'En este dispositivo',
  apps: 'Aplicaciones',
  home: 'Inicio',
  library: 'Biblioteca',
  pocketLibrary: 'Pocket Library',
  readingNook: 'Rincón de lectura',
  tasks: 'Tareas',
  calendar: 'Calendario',
  notes: 'Notas',
  notesAndJournal: 'Notas y Diario',
  reminders: 'Recordatorios',
  contacts: 'Contactos',
  quickAddTask: 'Agregar tarea rápida para hoy…',
  add: 'Agregar',
  continueReading: 'Seguir leyendo',
  openBook: 'Abrir libro',
  studyCompanion: 'Compañero de estudio',
  studyTrackerTitle: 'Asistente y Registro de Estudio',
  dictionary: 'Diccionario',
  studyHelper: 'Asistente IA',
  startTimer: 'Iniciar reloj',
  logSession: 'Registrar sesión',
  wordOfTheDay: 'Palabra del día',
  thesaurus: 'Sinónimos',
  synonyms: 'Sinónimos',
  antonyms: 'Antónimos',
  listen: 'Escuchar',
  practice: 'Practicar',
  addToNote: 'Agregar a Nota / Diario',
  createStudyTask: 'Crear tarea de estudio',
  todaysTasks: 'Tareas de hoy',
  todaysSchedule: 'Agenda de hoy',
  manage: 'Gestionar',
  allCaughtUp: 'Todo al día por hoy.',
  noEventsToday: 'Sin eventos programados para hoy.',
  newTask: 'Nueva tarea',
  newEvent: 'Agregar evento',
  dailyJournal: 'Diario',
  quickNote: 'Nota rápida',
  newReminder: 'Nuevo recordatorio',
  importFromPhone: 'Importar del teléfono',
  addContact: 'Agregar contacto',
  save: 'Guardar',
  cancel: 'Cancelar',
  searchNotes: 'Buscar notas y diario…',
  searchContacts: 'Buscar contactos…',
  dictTitle: 'Diccionario y Sinónimos',
  dictSubtitle: 'Caché sin conexión + FreeDictionaryAPI y Gemini',
  dictPlaceholder: 'Busca cualquier palabra o sinónimo…',
  lookUp: 'Buscar',
  defAndSyn: 'Definición y Sinónimos',
  recent: 'Recientes',
  saveToStudyNotes: 'Guardar en Notas',
  insertIntoNote: 'Insertar en la nota',
  addStudyTask: 'Crear tarea',
  geminiNuance: 'Matices con Gemini',
  localOnlyMode: 'Modo solo local',
  localOnlyActive: 'Modo solo local (Sin llamadas de red)',
  geminiSharedContext: 'Gemini IA + Contexto PDA',
  controls: 'Controles',
  todaysStudyPlan: 'Plan de estudio de hoy',
  crossAppSummary: 'Resumen general',
  quizMe: 'Evaluarme',
  ask: 'Preguntar',
  saveToNotes: 'Guardar en Notas',
  backToPda: 'PDA',
  addPdfs: 'Agregar PDFs',
  importFolder: 'Importar carpeta',
  yourShelf: 'Tu estante',
  insideBooks: 'En los libros',
};

const FR_STRINGS: Partial<Record<I18nKey, string>> = {
  appName: 'Pocket PDA',
  backup: 'Sauvegarde',
  onThisDevice: 'Sur cet appareil',
  apps: 'Applications',
  home: 'Accueil',
  library: 'Bibliothèque',
  pocketLibrary: 'Pocket Library',
  readingNook: 'Coin lecture',
  tasks: 'Tâches',
  calendar: 'Calendrier',
  notes: 'Notes',
  notesAndJournal: 'Notes et Journal',
  reminders: 'Rappels',
  contacts: 'Contacts',
  quickAddTask: 'Ajouter une tâche rapide pour aujourd’hui…',
  add: 'Ajouter',
  continueReading: 'Continuer la lecture',
  openBook: 'Ouvrir le livre',
  studyCompanion: "Compagnon d'étude",
  studyTrackerTitle: "Assistant et Suivi d'étude",
  dictionary: 'Dictionnaire',
  studyHelper: 'Assistant IA',
  startTimer: 'Démarrer',
  logSession: 'Enregistrer',
  wordOfTheDay: 'Mot du jour',
  thesaurus: 'Synonymes',
  synonyms: 'Synonymes',
  antonyms: 'Antonymes',
  listen: 'Écouter',
  practice: 'Pratiquer',
  addToNote: 'Ajouter au Journal / Note',
  createStudyTask: "Créer une tâche d'étude",
  todaysTasks: "Tâches d'aujourd'hui",
  todaysSchedule: "Programme d'aujourd'hui",
  manage: 'Gérer',
  allCaughtUp: "Tout est à jour pour aujourd'hui.",
  noEventsToday: "Aucun événement prévu aujourd'hui.",
  newTask: 'Nouvelle tâche',
  newEvent: 'Ajouter un événement',
  dailyJournal: 'Journal',
  quickNote: 'Note rapide',
  newReminder: 'Nouveau rappel',
  importFromPhone: 'Importer du téléphone',
  addContact: 'Ajouter un contact',
  save: 'Enregistrer',
  cancel: 'Annuler',
  searchNotes: 'Rechercher notes et journal…',
  searchContacts: 'Rechercher contacts…',
  dictTitle: 'Dictionnaire & Synonymes',
  dictSubtitle: 'Cache hors ligne + FreeDictionaryAPI & Gemini',
  dictPlaceholder: 'Chercher un mot ou synonyme…',
  lookUp: 'Chercher',
  defAndSyn: 'Définition & Synonymes',
  recent: 'Récents',
  saveToStudyNotes: 'Enregistrer dans Notes',
  insertIntoNote: 'Insérer dans la note',
  addStudyTask: 'Créer une tâche',
  geminiNuance: 'Nuances Gemini',
  localOnlyMode: 'Mode local uniquement',
  localOnlyActive: 'Mode local uniquement (Zéro réseau)',
  geminiSharedContext: 'Gemini IA + Contexte PDA',
  controls: 'Contrôles',
  todaysStudyPlan: "Plan d'étude du jour",
  crossAppSummary: 'Résumé global',
  quizMe: 'Quiz',
  ask: 'Demander',
  saveToNotes: 'Enregistrer dans Notes',
  backToPda: 'PDA',
  addPdfs: 'Ajouter PDF',
  importFolder: 'Importer dossier',
  yourShelf: 'Votre étagère',
  insideBooks: 'Dans les livres',
};

const DICTIONARIES: Record<AppLang, Partial<Record<I18nKey, string>>> = {
  en: EN_STRINGS,
  es: ES_STRINGS,
  fr: FR_STRINGS,
};

const LANG_KEY = 'pocket-library-lang';

interface I18nValue {
  lang: AppLang;
  setLang: (next: AppLang) => void;
  t: (key: I18nKey) => string;
}

const I18nContext = createContext<I18nValue>({
  lang: 'en',
  setLang: () => {},
  t: key => EN_STRINGS[key],
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLang>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'en' || saved === 'es' || saved === 'fr') return saved;
    } catch {}
    return 'en';
  });

  useEffect(() => {
    try {
      localStorage.setItem(LANG_KEY, lang);
      document.documentElement.lang = lang;
    } catch {}
  }, [lang]);

  const setLang = (next: AppLang) => setLangState(next);

  const t = (key: I18nKey): string => DICTIONARIES[lang]?.[key] ?? EN_STRINGS[key];

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
