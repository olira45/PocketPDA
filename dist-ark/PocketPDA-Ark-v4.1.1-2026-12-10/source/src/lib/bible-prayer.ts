import type { AppLang } from './i18n';
import { lookupOfflineBiblePassage } from './offline-packs';
import { loadStudyPrefs, toLocalDateIso, type PdaReminder, type PrayerReminderMeta } from './pda-db';

export interface DailyVerse {
  verseNumber: number;
  arcName: string;
  arcStep: string;
  bookLocation: string;
  reference: string;
  text: string;
  reflection: string;
  arcConnection: string;
  theme: string;
  prayerOfTheDay: string;
  canonBookmarkLabel?: string;
}

export interface DirectPrayerItem {
  id: string;
  title: string;
  category: 'defense' | 'courage' | 'wisdom' | 'peace';
  scriptureAnchor: string;
  prayerText: string;
}

export const BIBLE_SUITE_CORNERSTONE =
  'Pocket PDA stands openly on belief in the one true God, Jesus Christ as Lord and Savior, and the Holy Spirit as guide. Every prayer in this suite is directed straight to Almighty God and Jesus Christ, while each room honors its own authentic discipline without mixing traditions.';

export interface LiturgyHourItem {
  id: 'lauds' | 'midday' | 'vespers' | 'compline';
  name: string;
  subtitle: string;
  canonicalTime: string;
  openingVersicle: string;
  appointedPsalmRef: string;
  appointedPsalmExcerpt: string;
  shortReadingRef: string;
  shortReadingText: string;
  scriptureAnchor: string;
  prayerText: string;
}

export interface LiturgyPrefs {
  preferredHourId: LiturgyHourItem['id'];
  includePrayerOfTheDayInHome: boolean;
}

export type BibleCanonId = 'protestant' | 'catholic' | 'orthodox' | 'custom';

export interface BibleCanonConfig {
  id: BibleCanonId;
  label: string;
  otVerses: number;
  ntVerses: number;
  totalVerses: number;
}

export const BIBLE_CANONS: Record<Exclude<BibleCanonId, 'custom'>, BibleCanonConfig> = {
  protestant: {
    id: 'protestant',
    label: '66 Books (31,102 verses: 23,145 OT + 7,957 NT)',
    otVerses: 23145,
    ntVerses: 7957,
    totalVerses: 31102,
  },
  catholic: {
    id: 'catholic',
    label: '73 Books (35,660 verses)',
    otVerses: 27703,
    ntVerses: 7957,
    totalVerses: 35660,
  },
  orthodox: {
    id: 'orthodox',
    label: 'Expanded Canon (39,500 verses)',
    otVerses: 31543,
    ntVerses: 7957,
    totalVerses: 39500,
  },
};

export interface BibleBookMeta {
  name: string;
  testament: 'OT' | 'NT';
  chapters: number;
  verses: number;
}

export const BIBLE_BOOKS_66: BibleBookMeta[] = [
  { name: 'Genesis', testament: 'OT', chapters: 50, verses: 1533 },
  { name: 'Exodus', testament: 'OT', chapters: 40, verses: 1213 },
  { name: 'Leviticus', testament: 'OT', chapters: 27, verses: 859 },
  { name: 'Numbers', testament: 'OT', chapters: 36, verses: 1288 },
  { name: 'Deuteronomy', testament: 'OT', chapters: 34, verses: 959 },
  { name: 'Joshua', testament: 'OT', chapters: 24, verses: 658 },
  { name: 'Judges', testament: 'OT', chapters: 21, verses: 618 },
  { name: 'Ruth', testament: 'OT', chapters: 4, verses: 85 },
  { name: '1 Samuel', testament: 'OT', chapters: 31, verses: 810 },
  { name: '2 Samuel', testament: 'OT', chapters: 24, verses: 695 },
  { name: '1 Kings', testament: 'OT', chapters: 22, verses: 816 },
  { name: '2 Kings', testament: 'OT', chapters: 25, verses: 719 },
  { name: '1 Chronicles', testament: 'OT', chapters: 29, verses: 942 },
  { name: '2 Chronicles', testament: 'OT', chapters: 36, verses: 822 },
  { name: 'Ezra', testament: 'OT', chapters: 10, verses: 280 },
  { name: 'Nehemiah', testament: 'OT', chapters: 13, verses: 406 },
  { name: 'Esther', testament: 'OT', chapters: 10, verses: 167 },
  { name: 'Job', testament: 'OT', chapters: 42, verses: 1070 },
  { name: 'Psalms', testament: 'OT', chapters: 150, verses: 2461 },
  { name: 'Proverbs', testament: 'OT', chapters: 31, verses: 915 },
  { name: 'Ecclesiastes', testament: 'OT', chapters: 12, verses: 222 },
  { name: 'Song of Solomon', testament: 'OT', chapters: 8, verses: 117 },
  { name: 'Isaiah', testament: 'OT', chapters: 66, verses: 1292 },
  { name: 'Jeremiah', testament: 'OT', chapters: 52, verses: 1364 },
  { name: 'Lamentations', testament: 'OT', chapters: 5, verses: 154 },
  { name: 'Ezekiel', testament: 'OT', chapters: 48, verses: 1273 },
  { name: 'Daniel', testament: 'OT', chapters: 12, verses: 357 },
  { name: 'Hosea', testament: 'OT', chapters: 14, verses: 197 },
  { name: 'Joel', testament: 'OT', chapters: 3, verses: 73 },
  { name: 'Amos', testament: 'OT', chapters: 9, verses: 146 },
  { name: 'Obadiah', testament: 'OT', chapters: 1, verses: 21 },
  { name: 'Jonah', testament: 'OT', chapters: 4, verses: 48 },
  { name: 'Micah', testament: 'OT', chapters: 7, verses: 105 },
  { name: 'Nahum', testament: 'OT', chapters: 3, verses: 47 },
  { name: 'Habakkuk', testament: 'OT', chapters: 3, verses: 56 },
  { name: 'Zephaniah', testament: 'OT', chapters: 3, verses: 53 },
  { name: 'Haggai', testament: 'OT', chapters: 2, verses: 38 },
  { name: 'Zechariah', testament: 'OT', chapters: 14, verses: 211 },
  { name: 'Malachi', testament: 'OT', chapters: 4, verses: 55 },
  { name: 'Matthew', testament: 'NT', chapters: 28, verses: 1071 },
  { name: 'Mark', testament: 'NT', chapters: 16, verses: 678 },
  { name: 'Luke', testament: 'NT', chapters: 24, verses: 1151 },
  { name: 'John', testament: 'NT', chapters: 21, verses: 879 },
  { name: 'Acts', testament: 'NT', chapters: 28, verses: 1007 },
  { name: 'Romans', testament: 'NT', chapters: 16, verses: 433 },
  { name: '1 Corinthians', testament: 'NT', chapters: 16, verses: 437 },
  { name: '2 Corinthians', testament: 'NT', chapters: 13, verses: 257 },
  { name: 'Galatians', testament: 'NT', chapters: 6, verses: 149 },
  { name: 'Ephesians', testament: 'NT', chapters: 6, verses: 155 },
  { name: 'Philippians', testament: 'NT', chapters: 4, verses: 104 },
  { name: 'Colossians', testament: 'NT', chapters: 4, verses: 95 },
  { name: '1 Thessalonians', testament: 'NT', chapters: 5, verses: 89 },
  { name: '2 Thessalonians', testament: 'NT', chapters: 3, verses: 47 },
  { name: '1 Timothy', testament: 'NT', chapters: 6, verses: 113 },
  { name: '2 Timothy', testament: 'NT', chapters: 4, verses: 83 },
  { name: 'Titus', testament: 'NT', chapters: 3, verses: 46 },
  { name: 'Philemon', testament: 'NT', chapters: 1, verses: 25 },
  { name: 'Hebrews', testament: 'NT', chapters: 13, verses: 303 },
  { name: 'James', testament: 'NT', chapters: 5, verses: 108 },
  { name: '1 Peter', testament: 'NT', chapters: 5, verses: 105 },
  { name: '2 Peter', testament: 'NT', chapters: 3, verses: 61 },
  { name: '1 John', testament: 'NT', chapters: 5, verses: 105 },
  { name: '2 John', testament: 'NT', chapters: 1, verses: 13 },
  { name: '3 John', testament: 'NT', chapters: 1, verses: 14 },
  { name: 'Jude', testament: 'NT', chapters: 1, verses: 25 },
  { name: 'Revelation', testament: 'NT', chapters: 22, verses: 404 },
];

export interface BibleThreadProgress {
  mode: 'calendar' | 'sequential';
  canon: BibleCanonId;
  customTotalVerses: number;
  currentVerse: number;
  completedVerses: number;
  completedMilestoneNotified?: boolean;
}

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface PrayerTemplate {
  key: PrayerKey;
  name: string;
  title: string;
  translation: string;
  windowMeaning: string;
  preparationFocus: string;
  scriptureReflection: string;
  christPrayer: string;
  defaultTime: string;
}

export const PRAYER_TEMPLATES: PrayerTemplate[] = [
  {
    key: 'fajr',
    name: 'Fajr',
    title: 'Fajr — 5 Min Before Prayer Time',
    translation: 'Dawn / Daybreak',
    windowMeaning:
      'Marks the first true light of dawn before sunrise, transitioning from night into a new day.',
    preparationFocus:
      'Begin in quiet stillness before screens or hurry; offer the first thoughts of the morning to God.',
    scriptureReflection: 'Psalm 5:3 — O LORD, in the morning You hear my voice; in the morning I prepare a sacrifice for You and watch.',
    christPrayer:
      'Lord Jesus Christ, my Savior and Redeemer, as dawn breaks I consecrate this new day to You. Wash me in Your grace, guide my steps in Your truth, and let my life honor You as Lord. Amen.',
    defaultTime: '05:30',
  },
  {
    key: 'dhuhr',
    name: 'Dhuhr',
    title: 'Dhuhr — 5 Min Before Prayer Time',
    translation: 'Noon / Midday',
    windowMeaning:
      'Marks the midday window just after the sun passes its zenith (highest point in the sky).',
    preparationFocus:
      'Step back for two calm minutes from midday busyness, breathe steadily, and re-center on integrity.',
    scriptureReflection: 'Psalm 55:17 — Evening and morning and at noon I utter my complaint and moan, and He hears my voice.',
    christPrayer:
      'Lord Jesus Christ, my Savior and Redeemer, in the middle of this day I pause before Your throne of grace. Renew my strength, guard my heart and mind, and keep me faithful to You as Lord. Amen.',
    defaultTime: '12:15',
  },
  {
    key: 'asr',
    name: 'Asr',
    title: 'Asr — 5 Min Before Prayer Time',
    translation: 'Afternoon / Late Afternoon',
    windowMeaning:
      'Marks the late-afternoon window as daylight softens toward the close of the workday.',
    preparationFocus:
      'Pause as energy dips; release impatience and ask the Holy Spirit for steady finish in remaining work.',
    scriptureReflection: 'Isaiah 40:31 — They who wait for the LORD shall renew their strength; they shall walk and not faint.',
    christPrayer:
      'Lord Jesus Christ, my Savior and Redeemer, as the afternoon wears on, sustain me by Your Spirit. Grant me patience, diligence, and peace in every task under Your lordship. Amen.',
    defaultTime: '15:30',
  },
  {
    key: 'maghrib',
    name: 'Maghrib',
    title: 'Maghrib — 5 Min Before Prayer Time',
    translation: 'Sunset / Evening',
    windowMeaning:
      'Marks the sunset window just as the sun dips below the horizon and evening begins.',
    preparationFocus:
      'Close the active workday with gratitude, name one mercy from today, and forgive any lingering friction.',
    scriptureReflection: 'Psalm 113:3 — From the rising of the sun to its setting, the name of the LORD is to be praised!',
    christPrayer:
      'Lord Jesus Christ, my Savior and Redeemer, at the setting of the sun I thank You for Your mercy throughout this day. Forgive my shortcomings, be my light at dusk, and reign in my home as Lord. Amen.',
    defaultTime: '17:45',
  },
  {
    key: 'isha',
    name: 'Isha',
    title: 'Isha — 5 Min Before Prayer Time',
    translation: 'Night / Nightfall',
    windowMeaning:
      'Marks the nightfall window after evening twilight fades and darkness settles for rest.',
    preparationFocus:
      'Lay down unfinished worries, pray for family and neighbors, and rest under God’s faithful watch.',
    scriptureReflection: 'Psalm 121:3–4 — He who keeps you will not slumber. Behold, He who keeps Israel will neither slumber nor sleep.',
    christPrayer:
      'Lord Jesus Christ, my Savior and Redeemer, as night settles I place my rest, my loved ones, and tomorrow into Your hands. Watch over me through the night and keep me safe in Your redeeming love. Amen.',
    defaultTime: '19:15',
  },
];

interface VerseSeed {
  reference: string;
  text: string;
  reflection: string;
  theme: string;
  arcIndex: number;
}

const REDEMPTIVE_ARCS = [
  { name: 'Creation, Imago Dei & Promise', range: [1, 52] as const },
  { name: 'Law, Covenant & Living Wisdom', range: [53, 104] as const },
  { name: 'Prophets Pointing to Christ', range: [105, 156] as const },
  { name: 'Jesus, the Living Translation', range: [157, 218] as const },
  { name: 'Cross, Redemption & Grace', range: [219, 268] as const },
  { name: 'Living Faith, Orthopraxy & Love', range: [269, 318] as const },
  { name: 'Steadfast Hope & New Creation', range: [319, 365] as const },
];

export const VERSE_SEEDS: VerseSeed[] = [
  // Arc 0: Creation, Imago Dei & Promise
  { arcIndex: 0, reference: 'Genesis 1:27', text: 'So God created man in his own image, in the image of God he created him; male and female he created them.', reflection: 'Every person carries the Imago Dei—sacred dignity breathed by the Creator.', theme: 'Imago Dei' },
  { arcIndex: 0, reference: 'Genesis 1:31', text: 'And God saw everything that he had made, and behold, it was very good.', reflection: 'Goodness is original and foundational; creation begins in God’s generous order.', theme: 'Original Goodness' },
  { arcIndex: 0, reference: 'Psalm 8:4–5', text: 'What is man that you are mindful of him, and the son of man that you care for him? Yet you have made him a little lower than the heavenly beings and crowned him with glory and honor.', reflection: 'Human worth rests not in pride, but in God’s attentive love.', theme: 'Divine Care' },
  { arcIndex: 0, reference: 'Psalm 19:1', text: 'The heavens declare the glory of God, and the sky above proclaims his handiwork.', reflection: 'Every sunrise and night sky silently testifies to God’s faithful craftsmanship.', theme: 'Creation’s Witness' },
  { arcIndex: 0, reference: 'Psalm 139:14', text: 'I praise you, for I am fearfully and wonderfully made. Wonderful are your works; my soul knows it very well.', reflection: 'Gratitude begins by honoring the life God intentionally entrusted to you.', theme: 'Wonder' },
  { arcIndex: 0, reference: 'Genesis 12:2–3', text: 'I will bless you and make your name great, so that you will be a blessing... and in you all the families of the earth shall be blessed.', reflection: 'God’s covenant promise always aims outward—blessed to become a blessing.', theme: 'Promise to All Nations' },

  // Arc 1: Law, Covenant & Living Wisdom
  { arcIndex: 1, reference: 'Deuteronomy 6:4–5', text: 'Hear, O Israel: The LORD our God, the LORD is one. You shall love the LORD your God with all your heart and with all your soul and with all your might.', reflection: 'Whole-hearted devotion unites mind, soul, and daily strength under one Lord.', theme: 'Whole-Hearted Love' },
  { arcIndex: 1, reference: 'Psalm 119:105', text: 'Your word is a lamp to my feet and a light to my path.', reflection: 'Scripture illumines the very next step before you open your books and tasks today.', theme: 'Guidance' },
  { arcIndex: 1, reference: 'Proverbs 3:5–6', text: 'Trust in the LORD with all your heart, and do not lean on your own understanding. In all your ways acknowledge him, and he will make straight your paths.', reflection: 'Bring today’s goals and uncertainties to God rather than carrying them alone.', theme: 'Trust' },
  { arcIndex: 1, reference: 'Psalm 23:1–3', text: 'The LORD is my shepherd; I shall not want. He makes me lie down in green pastures. He leads me beside still waters. He restores my soul.', reflection: 'The Good Shepherd restores weary learners between labor and rest.', theme: 'Shepherd' },
  { arcIndex: 1, reference: 'Proverbs 4:7', text: 'The beginning of wisdom is this: Get wisdom, and whatever you get, get insight.', reflection: 'True learning seeks understanding that shapes character, not mere noise.', theme: 'Wisdom' },
  { arcIndex: 1, reference: 'Psalm 46:1', text: 'God is our refuge and strength, a very present help in trouble.', reflection: 'Whatever presses on your schedule today, God is present right now.', theme: 'Refuge' },

  // Arc 2: Prophets Pointing to Christ
  { arcIndex: 2, reference: 'Isaiah 9:6', text: 'For to us a child is born, to us a son is given; and the government shall be upon his shoulder, and his name shall be called Wonderful Counselor, Mighty God, Everlasting Father, Prince of Peace.', reflection: 'Isaiah’s prophecy unveils the Messiah whose peace anchors history.', theme: 'Prince of Peace' },
  { arcIndex: 2, reference: 'Isaiah 40:31', text: 'But they who wait for the LORD shall renew their strength; they shall mount up with wings like eagles; they shall run and not be weary; they shall walk and not faint.', reflection: 'Patient trust in the Lord turns midday fatigue into steady endurance.', theme: 'Renewal' },
  { arcIndex: 2, reference: 'Isaiah 53:5', text: 'But he was pierced for our transgressions; he was crushed for our iniquities; upon him was the chastisement that brought us peace, and with his wounds we are healed.', reflection: 'Centuries before Calvary, Isaiah foretold the suffering Servant who heals us.', theme: 'Suffering Servant' },
  { arcIndex: 2, reference: 'Jeremiah 29:11', text: 'For I know the plans I have for you, declares the LORD, plans for welfare and not for evil, to give you a future and a hope.', reflection: 'Even in seasons of exile or pressure, Providence holds a purposeful horizon.', theme: 'Providential Hope' },
  { arcIndex: 2, reference: 'Jeremiah 31:33', text: 'I will put my law within them, and I will write it on their hearts. And I will be their God, and they shall be my people.', reflection: 'Jeremiah points forward to the New Covenant written by the Spirit within the heart.', theme: 'New Covenant' },
  { arcIndex: 2, reference: 'Micah 6:8', text: 'He has told you, O man, what is good; and what does the LORD require of you but to do justice, and to love kindness, and to walk humbly with your God?', reflection: 'Justice, mercy, and humility define faithful living in every generation.', theme: 'Justice & Mercy' },
  { arcIndex: 2, reference: 'Daniel 2:20–21', text: 'Blessed be the name of God forever and ever, to whom belong wisdom and might. He changes times and seasons; he removes kings and sets up kings; he gives wisdom to the wise.', reflection: 'Daniel reminds us that all wisdom and historical seasons rest in God’s sovereign hand.', theme: 'Providence in History' },
  { arcIndex: 2, reference: 'John 1:29', text: 'The next day he saw Jesus coming toward him, and said, "Behold, the Lamb of God, who takes away the sin of the world!"', reflection: 'John the Baptist bridges the prophets and the Gospel—pointing directly to Christ.', theme: 'Prophetic Witness' },

  // Arc 3: Jesus, the Living Translation & Gospels
  { arcIndex: 3, reference: 'John 1:14', text: 'And the Word became flesh and dwelt among us, and we have seen his glory, glory as of the only Son from the Father, full of grace and truth.', reflection: 'Christ is the Living Translation of God—drawing near in both grace and truth.', theme: 'Living Translation' },
  { arcIndex: 3, reference: 'Matthew 5:17', text: 'Do not think that I have come to abolish the Law or the Prophets; I have not come to abolish them but to fulfill them.', reflection: 'Jesus honors and fulfills the entire redemptive arc of the Law and the Prophets.', theme: 'Fulfillment' },
  { arcIndex: 3, reference: 'Matthew 11:28–29', text: 'Come to me, all who labor and are heavy laden, and I will give you rest. Take my yoke upon you, and learn from me, for I am gentle and lowly in heart, and you will find rest for your souls.', reflection: 'Jesus invites tired learners to rest and learn directly from His gentle heart.', theme: 'Rest in Christ' },
  { arcIndex: 3, reference: 'Matthew 22:37–39', text: 'You shall love the Lord your God with all your heart and with all your soul and with all your mind. This is the great and first commandment. And a second is like it: You shall love your neighbor as yourself.', reflection: 'Love of God and love of neighbor stand inseparably at the center of Christ’s way.', theme: 'Great Commandment' },
  { arcIndex: 3, reference: 'John 8:12', text: 'Again Jesus spoke to them, saying, "I am the light of the world. Whoever follows me will not walk in darkness, but will have the light of life."', reflection: 'Following Christ turns confusion into clarity and light for daily decisions.', theme: 'Light of the World' },
  { arcIndex: 3, reference: 'John 14:6', text: 'Jesus said to him, "I am the way, and the truth, and the life. No one comes to the Father except through me."', reflection: 'Anchor your study, conscience, and peace in Christ, the living Truth.', theme: 'Christ as Lord' },
  { arcIndex: 3, reference: 'Luke 10:27–37', text: 'Which of these three, do you think, proved to be a neighbor to the man who fell among the robbers? He said, "The one who showed him mercy." And Jesus said to him, "You go, and do likewise."', reflection: 'Real neighbor-love crosses boundaries with concrete mercy.', theme: 'Neighbor-Love' },

  // Arc 4: Cross, Redemption & Grace
  { arcIndex: 4, reference: 'John 3:16', text: 'For God so loved the world, that he gave his only Son, that whoever believes in him should not perish but have eternal life.', reflection: 'Redemption begins in the self-giving love of God in Christ.', theme: 'Redeeming Love' },
  { arcIndex: 4, reference: 'Romans 5:8', text: 'But God shows his love for us in that while we were still sinners, Christ died for us.', reflection: 'Grace meets us before we earn anything, calling us into grateful transformation.', theme: 'Unmerited Grace' },
  { arcIndex: 4, reference: 'Romans 8:1', text: 'There is therefore now no condemnation for those who are in Christ Jesus.', reflection: 'Walk today in the assurance and freedom of Christ our Redeemer.', theme: 'No Condemnation' },
  { arcIndex: 4, reference: 'Romans 8:28', text: 'And we know that for those who love God all things work together for good, for those who are called according to his purpose.', reflection: 'Divine Providence weaves even adversity toward redemptive good.', theme: 'Providence' },
  { arcIndex: 4, reference: 'Ephesians 2:8–9', text: 'For by grace you have been saved through faith. And this is not your own doing; it is the gift of God, not a result of works, so that no one may boast.', reflection: 'Salvation rests on Christ’s finished grace, freeing us to serve without pride.', theme: 'Saved by Grace' },
  { arcIndex: 4, reference: '2 Corinthians 12:9', text: 'But he said to me, "My grace is sufficient for you, for my power is made perfect in weakness."', reflection: 'Where our strength runs thin, Christ’s grace supplies steady sufficiency.', theme: 'Strength in Weakness' },

  // Arc 5: Living Faith, Orthopraxy & Love
  { arcIndex: 5, reference: 'James 1:5', text: 'If any of you lacks wisdom, let him ask God, who gives generously to all without reproach, and it will be given him.', reflection: 'Before complex decisions or study, ask God generously for clarity.', theme: 'Generous Wisdom' },
  { arcIndex: 5, reference: 'James 2:17', text: 'So also faith by itself, if it does not have works, is dead.', reflection: 'A living faith bears visible fruit in orthopraxy—faithful daily action.', theme: 'Living Faith' },
  { arcIndex: 5, reference: 'Colossians 3:23', text: 'Whatever you do, work heartily, as for the Lord and not for men.', reflection: 'Ordinary reading, discipline, and service become worship when offered to Christ.', theme: 'Diligence' },
  { arcIndex: 5, reference: 'Philippians 4:6–7', text: 'Do not be anxious about anything, but in everything by prayer and supplication with thanksgiving let your requests be made known to God. And the peace of God, which surpasses all understanding, will guard your hearts and your minds in Christ Jesus.', reflection: 'Trade anxious hurry for prayerful peace that guards heart and mind.', theme: 'Guarding Peace' },
  { arcIndex: 5, reference: 'Philippians 4:8', text: 'Finally, brothers, whatever is true, whatever is honorable, whatever is just, whatever is pure, whatever is lovely, whatever is commendable, if there is any excellence, if there is anything worthy of praise, think about these things.', reflection: 'Guard what fills your mind—excellence and truth shape peaceful habits.', theme: 'Guarding Thought' },
  { arcIndex: 5, reference: '2 Timothy 1:7', text: 'For God gave us a spirit not of fear but of power and love and self-control.', reflection: 'Move forward with courageous love and calm self-control.', theme: 'Self-Control' },
  { arcIndex: 5, reference: '1 Corinthians 13:13', text: 'So now faith, hope, and love abide, these three; but the greatest of these is love.', reflection: 'Every principle, discipline, and discernment is filtered through the Art of Love.', theme: 'The Ultimate Filter' },

  // Arc 6: Steadfast Hope & New Creation
  { arcIndex: 6, reference: 'Romans 12:21', text: 'Do not be overcome by evil, but overcome evil with good.', reflection: 'Goodness outlasts evil because good stands in truth while evil only distorts.', theme: 'Overcoming with Good' },
  { arcIndex: 6, reference: 'Matthew 5:9', text: 'Blessed are the peacemakers, for they shall be called sons of God.', reflection: 'Active peacemaking carries Heaven’s character into everyday life.', theme: 'Art of Peace' },
  { arcIndex: 6, reference: 'John 16:33', text: 'In the world you will have tribulation. But take heart; I have overcome the world.', reflection: 'Courage in adversity rests on Christ’s victory, not wishful thinking.', theme: 'Take Heart' },
  { arcIndex: 6, reference: 'Galatians 6:9', text: 'And let us not grow weary of doing good, for in due season we will reap, if we do not give up.', reflection: 'Small, faithful 1% steps compounded over time yield lasting harvest.', theme: 'Perseverance' },
  { arcIndex: 6, reference: 'Revelation 21:5', text: 'And he who was seated on the throne said, "Behold, I am making all things new."', reflection: 'The redemptive arc ends not in ruin, but in Christ renewing all creation.', theme: 'All Things New' },
];

export const DAILY_VERSES = VERSE_SEEDS;

const PRAYER_LOC_KEY = 'pocket-library-prayer-loc-v1';
const ALADHAN_CACHE_KEY = 'pocket-library-aladhan-cache-v1';
const VERSE_CACHE_KEY = 'pocket-library-bible-cache-v1';
const BIBLE_THREAD_KEY = 'pocket-library-bible-thread-v1';
const LITURGY_PREFS_KEY = 'pocket-library-liturgy-prefs-v1';

export const DIRECT_TO_GOD_PRAYERS: DirectPrayerItem[] = [
  {
    id: 'spiritual-defense',
    title: 'Prayer for Spiritual Defense & Protection (Direct to Almighty God)',
    category: 'defense',
    scriptureAnchor: 'Psalm 91:1–2 · Ephesians 6:10–18 · Colossians 2:15',
    prayerText:
      'Almighty God, Father of our Lord Jesus Christ, You alone are our shield, strong tower, and defender in every spiritual battle. Stand guard over our hearts, minds, and homes against every snare and evil assault. Clothe us in the full armor of Christ—truth, righteousness, peace, faith, salvation, and Your living Word—and drive back every darkness by the triumphant power of Jesus Christ, our Lord and King. Amen.',
  },
  {
    id: 'courage-steadiness',
    title: 'Prayer for Courage & Steadfastness',
    category: 'courage',
    scriptureAnchor: 'Joshua 1:9 · 2 Timothy 1:7',
    prayerText:
      'Heavenly Father, You have not given us a spirit of fear, but of power, love, and a sound mind. Where tasks feel heavy or uncertain, steady our hands, strengthen our resolve, and remind us that Christ goes before us every step of the way. Amen.',
  },
  {
    id: 'wisdom-study',
    title: 'Prayer for Wisdom, Clarity & Integrity in Study',
    category: 'wisdom',
    scriptureAnchor: 'James 1:5 · Proverbs 2:6',
    prayerText:
      'Lord Jesus Christ, Living Wisdom of God, illumine our reading, memory, and discernment today. Teach us to seek truth with humility, honor every neighbor, and use all knowledge in faithful service to You. Amen.',
  },
  {
    id: 'peace-adversity',
    title: 'Prayer for Peace in Adversity & Providence',
    category: 'peace',
    scriptureAnchor: 'Philippians 4:6–7 · John 16:33',
    prayerText:
      'Sovereign Lord, You hold every storm and season in Your wise Providence. Quiet anxious thoughts within us, guard our hearts and minds in Christ Jesus, and teach us to overcome evil with steadfast good. Amen.',
  },
  {
    id: 'neighbor-love',
    title: 'Prayer for Humility & Neighbor-Love',
    category: 'peace',
    scriptureAnchor: 'Matthew 22:37–39 · Micah 6:8',
    prayerText:
      'Gracious God, search our blind spots with mercy, soften our speech, and fill us with concrete love for the neighbor right before us today—doing justice, loving kindness, and walking humbly with You. Amen.',
  },
];

export const LITURGY_OF_THE_HOURS: LiturgyHourItem[] = [
  {
    id: 'lauds',
    name: 'Morning — Lauds',
    subtitle: 'First-light praise & consecration of the day',
    canonicalTime: 'Morning Watch · Sunrise',
    openingVersicle: 'O Lord, open my lips; and my mouth shall proclaim Your praise. (Psalm 51:15)',
    appointedPsalmRef: 'Psalm 63:1–3',
    appointedPsalmExcerpt:
      'O God, You are my God; earnestly I seek You; my soul thirsts for You. Because Your steadfast love is better than life, my lips will praise You.',
    shortReadingRef: 'Lamentations 3:22–23',
    shortReadingText:
      'The steadfast love of the LORD never ceases; His mercies never come to an end; they are new every morning; great is Your faithfulness.',
    scriptureAnchor: 'Psalm 63:1–3 · Lamentations 3:22–23',
    prayerText:
      'Almighty God, Father of our Lord Jesus Christ, Your mercies are new this morning. I praise You for breath, light, and life. Guide me by Your Holy Spirit so every thought, study, and word honors Jesus Christ as Lord today. Amen.',
  },
  {
    id: 'midday',
    name: 'Midday — Daytime Prayer',
    subtitle: 'Noon renewal, wisdom & steadiness in labor',
    canonicalTime: 'Midday · Sixth Hour',
    openingVersicle: 'O God, make speed to save me; O Lord, make haste to help me. (Psalm 70:1)',
    appointedPsalmRef: 'Psalm 119:105–106',
    appointedPsalmExcerpt:
      'Your word is a lamp to my feet and a light to my path. I have sworn an oath and confirmed it, to keep Your righteous rules.',
    shortReadingRef: 'Isaiah 40:31',
    shortReadingText:
      'They who wait for the LORD shall renew their strength; they shall mount up with wings like eagles; they shall run and not be weary; they shall walk and not faint.',
    scriptureAnchor: 'Psalm 119:105–106 · Isaiah 40:31',
    prayerText:
      'Lord Jesus Christ, in the middle of today’s labor I turn directly to You. Renew my strength by Your Holy Spirit, clear away mental fog, guard my patience with every neighbor, and keep my footsteps aligned with truth and love. Amen.',
  },
  {
    id: 'vespers',
    name: 'Evening — Vespers',
    subtitle: 'Evening thanksgiving & peaceful reflection',
    canonicalTime: 'Evening Watch · Close of Day',
    openingVersicle: 'Let my prayer be counted as incense before You, and the lifting up of my hands as the evening sacrifice. (Psalm 141:2)',
    appointedPsalmRef: 'Psalm 141:1–2',
    appointedPsalmExcerpt:
      'O LORD, I call upon You; hasten to me! Give ear to my voice when I call to You! Let my prayer be counted as incense before You.',
    shortReadingRef: '1 Thessalonians 5:16–18',
    shortReadingText:
      'Rejoice always, pray without ceasing, give thanks in all circumstances; for this is the will of God in Christ Jesus for you.',
    scriptureAnchor: 'Psalm 141:1–2 · 1 Thessalonians 5:16–18',
    prayerText:
      'Heavenly Father, as daylight fades I give You thanks for every grace, lesson, and quiet mercy of this day. Forgive where I fell short, bless the work of my hands, and let Your Spirit’s peace rest over this home through Jesus Christ our Lord. Amen.',
  },
  {
    id: 'compline',
    name: 'Night — Compline',
    subtitle: 'Nightfall surrender, examination & protective rest',
    canonicalTime: 'Night Watch · Before Rest',
    openingVersicle: 'The Lord Almighty grant us a quiet night and a peaceful end.',
    appointedPsalmRef: 'Psalm 4:8',
    appointedPsalmExcerpt:
      'In peace I will both lie down and sleep; for You alone, O LORD, make me dwell in safety.',
    shortReadingRef: 'Matthew 11:28–29',
    shortReadingText:
      'Come to Me, all who labor and are heavy laden, and I will give you rest. Take My yoke upon you, and learn from Me, for I am gentle and lowly in heart.',
    scriptureAnchor: 'Psalm 4:8 · Matthew 11:28–29',
    prayerText:
      'Lord God Almighty, into Your faithful hands I entrust tonight’s rest, my loved ones, and tomorrow’s path. Keep watch over us through the night and let us wake refreshed in the peace of Jesus Christ our Savior. Amen.',
  },
];

export function getSuggestedLiturgyHour(date = new Date()): LiturgyHourItem {
  const hr = date.getHours();
  if (hr >= 4 && hr < 11) return LITURGY_OF_THE_HOURS[0];
  if (hr >= 11 && hr < 17) return LITURGY_OF_THE_HOURS[1];
  if (hr >= 17 && hr < 21) return LITURGY_OF_THE_HOURS[2];
  return LITURGY_OF_THE_HOURS[3];
}

export function loadLiturgyPrefs(): LiturgyPrefs {
  try {
    const raw = localStorage.getItem(LITURGY_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LiturgyPrefs>;
      const validId = LITURGY_OF_THE_HOURS.some(h => h.id === parsed.preferredHourId)
        ? (parsed.preferredHourId as LiturgyHourItem['id'])
        : getSuggestedLiturgyHour().id;
      return {
        preferredHourId: validId,
        includePrayerOfTheDayInHome: parsed.includePrayerOfTheDayInHome !== false,
      };
    }
  } catch {}
  return {
    preferredHourId: getSuggestedLiturgyHour().id,
    includePrayerOfTheDayInHome: true,
  };
}

export function saveLiturgyPrefs(prefs: LiturgyPrefs): void {
  try {
    localStorage.setItem(LITURGY_PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

export interface SavedPrayerLocation {
  lat?: number;
  lng?: number;
  city?: string;
  country?: string;
  label: string;
  source?: 'aladhan-coords' | 'aladhan-city' | 'solar' | 'manual';
}

export function loadPrayerLocation(): SavedPrayerLocation | null {
  try {
    const raw = localStorage.getItem(PRAYER_LOC_KEY);
    return raw ? (JSON.parse(raw) as SavedPrayerLocation) : null;
  } catch {
    return null;
  }
}

export function savePrayerLocation(loc: SavedPrayerLocation): void {
  try {
    localStorage.setItem(PRAYER_LOC_KEY, JSON.stringify(loc));
  } catch {}
}

export function getCanonTotalVerses(progress: BibleThreadProgress): number {
  if (progress.canon === 'custom') {
    return Math.max(1, Math.round(progress.customTotalVerses || 31102));
  }
  return BIBLE_CANONS[progress.canon].totalVerses;
}

export function getBookForVerseNumber(verseNum: number): {
  book: BibleBookMeta;
  verseInBook: number;
} {
  const clamped = Math.max(1, Math.min(31102, Math.round(verseNum)));
  let acc = 0;
  for (const book of BIBLE_BOOKS_66) {
    if (clamped <= acc + book.verses) {
      return { book, verseInBook: clamped - acc };
    }
    acc += book.verses;
  }
  const last = BIBLE_BOOKS_66[BIBLE_BOOKS_66.length - 1];
  return { book: last, verseInBook: last.verses };
}

export function loadBibleProgress(): BibleThreadProgress {
  try {
    const raw = localStorage.getItem(BIBLE_THREAD_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BibleThreadProgress> & {
        sequentialDay?: number;
        completedDays?: number[];
      };
      const legacyCount = Array.isArray(parsed.completedDays) ? parsed.completedDays.length : 0;
      const canon: BibleCanonId =
        parsed.canon === 'catholic' || parsed.canon === 'orthodox' || parsed.canon === 'custom'
          ? parsed.canon
          : 'protestant';
      const customTotalVerses = Math.max(1, Number(parsed.customTotalVerses) || 31102);
      const maxTotal = canon === 'custom' ? customTotalVerses : BIBLE_CANONS[canon].totalVerses;
      const currentVerse = Math.max(
        1,
        Math.min(maxTotal, Number(parsed.currentVerse ?? parsed.sequentialDay) || 1)
      );
      const completedVerses = Math.max(
        0,
        Math.min(maxTotal, Number(parsed.completedVerses ?? legacyCount) || 0)
      );
      return {
        mode: parsed.mode === 'sequential' ? 'sequential' : 'calendar',
        canon,
        customTotalVerses,
        currentVerse,
        completedVerses,
        completedMilestoneNotified: Boolean(parsed.completedMilestoneNotified),
      };
    }
  } catch {}
  return {
    mode: 'calendar',
    canon: 'protestant',
    customTotalVerses: 31102,
    currentVerse: 1,
    completedVerses: 0,
    completedMilestoneNotified: false,
  };
}

export function saveBibleProgress(progress: BibleThreadProgress): void {
  try {
    localStorage.setItem(BIBLE_THREAD_KEY, JSON.stringify(progress));
  } catch {}
}

export function getDayOfYear(dateIso = toLocalDateIso()): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  const start = new Date(dt.getFullYear(), 0, 0);
  const diff = Math.floor((dt.getTime() - start.getTime()) / 86400000);
  return Math.max(1, diff);
}

export function parseBibleReferenceMeta(reference: string): {
  book: BibleBookMeta;
  chapter: number;
  versePart: string;
  bookLocation: string;
} {
  const m = reference.trim().match(/^([123]?\s*[A-Za-z\s]+?)\s+(\d+)(?::([\d–-]+))?$/);
  const rawBook = (m?.[1] || 'Genesis').replace(/\s+/g, ' ').trim();
  const normBook = rawBook.toLowerCase() === 'psalm' ? 'Psalms' : rawBook;
  const book =
    BIBLE_BOOKS_66.find(b => b.name.toLowerCase() === normBook.toLowerCase()) ??
    BIBLE_BOOKS_66.find(b => b.name.toLowerCase().startsWith(normBook.toLowerCase())) ??
    BIBLE_BOOKS_66[0];
  const chapter = Math.max(1, Math.min(book.chapters, Number(m?.[2]) || 1));
  const versePart = m?.[3] || '1';
  return {
    book,
    chapter,
    versePart,
    bookLocation: `${book.name} (${book.testament} · Chapter ${chapter} of ${book.chapters} · v. ${versePart})`,
  };
}

const BOOK_ALIASES_TO_EN: Record<string, string> = {
  // Spanish -> English
  'génesis':'Genesis','genesis':'Genesis','éxodo':'Exodus','exodo':'Exodus','levítico':'Leviticus','levitico':'Leviticus','números':'Numbers','numeros':'Numbers','deuteronomio':'Deuteronomy',
  'josué':'Joshua','josue':'Joshua','jueces':'Judges','rut':'Ruth','1 samuel':'1 Samuel','2 samuel':'2 Samuel','1 reyes':'1 Kings','2 reyes':'2 Kings','1 crónicas':'1 Chronicles','2 crónicas':'2 Chronicles',
  'esdras':'Ezra','nehemías':'Nehemiah','nehemias':'Nehemiah','ester':'Esther','salmo':'Psalms','salmos':'Psalms','proverbios':'Proverbs','eclesiastés':'Ecclesiastes','eclesiastes':'Ecclesiastes',
  'cantares':'Song of Solomon','isaías':'Isaiah','isaias':'Isaiah','jeremías':'Jeremiah','jeremias':'Jeremiah','lamentaciones':'Lamentations','ezequiel':'Ezekiel','oseas':'Hosea','joel':'Joel','amós':'Amos','amos':'Amos',
  'abdías':'Obadiah','jonás':'Jonah','jonas':'Jonah','miqueas':'Micah','nahúm':'Nahum','habacuc':'Habakkuk','sofonías':'Zephaniah','hageo':'Haggai','zacarías':'Zechariah','malaquías':'Malachi',
  'mateo':'Matthew','marcos':'Mark','lucas':'Luke','juan':'John','hechos':'Acts','romanos':'Romans','1 corintios':'1 Corinthians','2 corintios':'2 Corinthians','gálatas':'Galatians','galatas':'Galatians',
  'efesios':'Ephesians','filipenses':'Philippians','colosenses':'Colossians','1 tesalonicenses':'1 Thessalonians','2 tesalonicenses':'2 Thessalonians','1 timoteo':'1 Timothy','2 timoteo':'2 Timothy','tito':'Titus','filemón':'Philemon',
  'hebreos':'Hebrews','santiago':'James','1 pedro':'1 Peter','2 pedro':'2 Peter','1 juan':'1 John','2 juan':'2 John','3 juan':'3 John','judas':'Jude','apocalipsis':'Revelation',
  // French -> English
  'genèse':'Genesis','genese':'Genesis','exode':'Exodus','lévitique':'Leviticus','levitique':'Leviticus','nombres':'Numbers','deutéronome':'Deuteronomy','deuteronome':'Deuteronomy',
  'juges':'Judges','1 rois':'1 Kings','2 rois':'2 Kings','1 chroniques':'1 Chronicles','2 chroniques':'2 Chronicles','néhémie':'Nehemiah','esther':'Esther',
  'psaume':'Psalms','psaumes':'Psalms','proverbes':'Proverbs','ecclésiaste':'Ecclesiastes','cantique des cantiques':'Song of Solomon','ésaïe':'Isaiah','esaie':'Isaiah','jérémie':'Jeremiah','jeremie':'Jeremiah',
  'ézéchiel':'Ezekiel','osée':'Hosea','michée':'Micah','michee':'Micah','sophonie':'Zephaniah','aggée':'Haggai','zacharie':'Zechariah','malachie':'Malachi',
  'matthieu':'Matthew','marc':'Mark','luc':'Luke','jean':'John','actes':'Acts','romains':'Romans','1 corinthiens':'1 Corinthians','2 corinthiens':'2 Corinthians','galates':'Galatians',
  'éphésiens':'Ephesians','ephesiens':'Ephesians','philippiens':'Philippians','colossiens':'Colossians','1 thessaloniciens':'1 Thessalonians','2 thessaloniciens':'2 Thessalonians','1 timothée':'1 Timothy','2 timothée':'2 Timothy',
  'tite':'Titus','philémon':'Philemon','hébreux':'Hebrews','hebreux':'Hebrews','jacques':'James','1 pierre':'1 Peter','2 pierre':'2 Peter','1 jean':'1 John','2 jean':'2 John','3 jean':'3 John','apocalypse':'Revelation',
};

const BOOK_NAME_ES: Record<string, string> = {
  Genesis:'Génesis',Exodus:'Éxodo',Leviticus:'Levítico',Numbers:'Números',Deuteronomy:'Deuteronomio',Psalms:'Salmos',Proverbs:'Proverbios',Isaiah:'Isaías',Jeremiah:'Jeremías',Micah:'Miqueas',Daniel:'Daniel',
  Matthew:'Mateo',Mark:'Marcos',Luke:'Lucas',John:'Juan',Romans:'Romanos','2 Corinthians':'2 Corintios',Galatians:'Gálatas',Ephesians:'Efesios',Philippians:'Filipenses',Colossians:'Colosenses','2 Timothy':'2 Timoteo','1 Corinthians':'1 Corintios',James:'Santiago',Revelation:'Apocalipsis',
};
const BOOK_NAME_FR: Record<string, string> = {
  Genesis:'Genèse',Exodus:'Exode',Leviticus:'Lévitique',Numbers:'Nombres',Deuteronomy:'Deutéronome',Psalms:'Psaumes',Proverbs:'Proverbes',Isaiah:'Ésaïe',Jeremiah:'Jérémie',Micah:'Michée',Daniel:'Daniel',
  Matthew:'Matthieu',Mark:'Marc',Luke:'Luc',John:'Jean',Romans:'Romains','2 Corinthians':'2 Corinthiens',Galatians:'Galates',Ephesians:'Éphésiens',Philippians:'Philippiens',Colossians:'Colossiens','2 Timothy':'2 Timothée','1 Corinthians':'1 Corinthiens',James:'Jacques',Revelation:'Apocalypse',
};

export function normalizeMultilingualBibleRef(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  const m = trimmed.match(/^([123]?\s*[\p{L}\s]+?)\s+(\d+(?::[\d–-]+)?)$/u);
  if (!m) return trimmed;
  const bookRaw = m[1].trim().toLowerCase();
  const rest = m[2];
  const mapped = BOOK_ALIASES_TO_EN[bookRaw];
  if (!mapped) return trimmed;
  return `${mapped === 'Psalms' ? 'Psalm' : mapped} ${rest}`;
}

function localizeBookName(enName: string, lang: AppLang): string {
  if (lang === 'es') return BOOK_NAME_ES[enName] || enName;
  if (lang === 'fr') return BOOK_NAME_FR[enName] || enName;
  return enName;
}

export function localizeReference(enRef: string, lang: AppLang): string {
  if (lang === 'en') return enRef;
  const m = enRef.match(/^([123]?\s*[A-Za-z\s]+?)\s+(\d+(?::[\d–-]+)?)$/);
  if (!m) return enRef;
  const rawBook = m[1].trim() === 'Psalm' ? 'Psalms' : m[1].trim();
  const locBook = localizeBookName(rawBook, lang);
  const finalBook = locBook === 'Salmos' && !m[2].includes(':') ? 'Salmo' : locBook === 'Psaumes' && !m[2].includes(':') ? 'Psaume' : locBook;
  return `${finalBook} ${m[2]}`;
}

const ARCS_ES = [
  'Creación, Imago Dei y Promesa','Ley, Pacto y Sabiduría Viva','Profetas Señalando a Cristo',
  'Jesús, la Palabra Viva','Cruz, Redención y Gracia','Fe Viva, Ortopraxis y Amor','Esperanza Firme y Nueva Creación',
];
const ARCS_FR = [
  'Création, Imago Dei & Promesse','Loi, Alliance & Sagesse Vivante','Prophètes Annonçant Christ',
  'Jésus, la Parole Vivante','Croix, Rédemption & Grâce','Foi Vivante, Orthopraxie & Amour','Espérance Ferme & Nouvelle Création',
];

const SEEDS_ES: Record<string, { text: string; reflection: string; theme: string }> = {
  'Genesis 1:27': { text:'Y crió Dios al hombre á su imagen, á imagen de Dios lo crió; varón y hembra los crió. (RV1909)', reflection:'Cada ser humano lleva dignidad dada por Dios desde el inicio.', theme:'Imagen de Dios' },
  'Genesis 1:31': { text:'Y vió Dios todo lo que había hecho, y he aquí que era bueno en gran manera. (RV1909)', reflection:'La bondad es el diseño original de la creación de Dios.', theme:'Bondad Original' },
  'Psalm 8:4–5': { text:'Digo: ¿Qué es el hombre, para que tengas de él memoria? Pues le has hecho poco menor que los ángeles, y coronástelo de gloria y de lustre. (RV1909)', reflection:'Dios se acuerda de tu vida con propósito y cuidado.', theme:'Dignidad y Propósito' },
  'Psalm 19:1': { text:'Los cielos cuentan la gloria de Dios, y la expansión denuncia la obra de sus manos. (RV1909)', reflection:'Cada amanecer refleja el orden fiel del Creador.', theme:'Gloria del Creador' },
  'Psalm 139:14': { text:'Te alabaré; porque formidables, maravillosas son tus obras: estoy maravillado, y mi alma lo conoce mucho. (RV1909)', reflection:'Tu mente y vida han sido formadas con intención divina.', theme:'Diseño Maravilloso' },
  'Genesis 12:2–3': { text:'Y haré de ti una nación grande, y bendecirte he... y serán benditas en ti todas las familias de la tierra. (RV1909)', reflection:'Desde el principio, la promesa de Dios abraza a toda familia de la tierra.', theme:'Promesa a las Naciones' },
  'Deuteronomy 6:4–5': { text:'Oye, Israel: Jehová nuestro Dios, Jehová uno es: Y amarás á Jehová tu Dios de todo tu corazón, y de toda tu alma, y con todo tu poder. (RV1909)', reflection:'La verdadera sabiduría comienza con devoción entera a Dios.', theme:'El Shemá' },
  'Psalm 119:105': { text:'Lámpara es á mis pies tu palabra, y lumbrera á mi camino. (RV1909)', reflection:'La Escritura ilumina el próximo paso fiel delante de ti.', theme:'Luz en el Camino' },
  'Proverbs 3:5–6': { text:'Fíate de Jehová de todo tu corazón, y no estribes en tu prudencia. Reconócelo en todos tus caminos, y él enderezará tus veredas. (RV1909)', reflection:'Confía en la guía del Señor en cada decisión.', theme:'Confianza en Dios' },
  'Psalm 23:1–3': { text:'Jehová es mi pastor; nada me faltará. En lugares de delicados pastos me hará yacer: junto á aguas de reposo me pastoreará. (RV1909)', reflection:'El Buen Pastor renueva tu alma en medio de días ocupados.', theme:'El Buen Pastor' },
  'Proverbs 4:7': { text:'Sabiduría ante todo: adquiere sabiduría; y ante toda tu posesión adquiere inteligencia. (RV1909)', reflection:'El verdadero aprendizaje une claridad con rectitud.', theme:'Buscar Sabiduría' },
  'Psalm 46:1': { text:'Dios es nuestro amparo y fortaleza, nuestro pronto auxilio en las tribulaciones. (RV1909)', reflection:'Dios es tu refugio cercano hoy.', theme:'Refugio Presente' },
  'Isaiah 9:6': { text:'Porque un niño nos es nacido, hijo nos es dado; y el principado sobre su hombro: y llamaráse su nombre Admirable, Consejero, Dios fuerte, Padre eterno, Príncipe de paz. (RV1909)', reflection:'Los profetas señalaron al Príncipe de Paz prometido.', theme:'Príncipe de Paz' },
  'Isaiah 40:31': { text:'Mas los que esperan á Jehová tendrán nuevas fuerzas; levantarán las alas como águilas, correrán, y no se cansarán, caminarán, y no se fatigarán. (RV1909)', reflection:'La espera confiada en Dios renueva tus fuerzas.', theme:'Fuerza Renovada' },
  'Isaiah 53:5': { text:'Mas él herido fué por nuestras rebeliones, molido por nuestros pecados: el castigo de nuestra paz sobre él, y por su llaga fuimos nosotros curados. (RV1909)', reflection:'Cristo llevó nuestra carga para traernos paz con Dios.', theme:'Siervo Redentor' },
  'Jeremiah 29:11': { text:'Porque yo sé los pensamientos que tengo acerca de vosotros, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis. (RV1909)', reflection:'La providencia de Dios permanece firme aun en temporadas largas.', theme:'Providencia y Futuro' },
  'Jeremiah 31:33': { text:'Daré mi ley en sus entrañas, y escribiréla en sus corazones; y seré yo á ellos por Dios, y ellos me serán por pueblo. (RV1909)', reflection:'El nuevo pacto escribe la verdad de Dios en el corazón.', theme:'Nuevo Pacto' },
  'Micah 6:8': { text:'Oh hombre, él te ha declarado qué sea lo bueno, y qué pida de ti Jehová: solamente hacer juicio, y amar misericordia, y humillarte para andar con tu Dios. (RV1909)', reflection:'Justicia, misericordia y humildad resumen la vida fiel.', theme:'Justicia y Misericordia' },
  'Daniel 2:20–21': { text:'Sea bendito el nombre de Dios de siglo hasta siglo: porque suya es la sabiduría y la fortaleza: Y él es el que muda los tiempos y las oportunidades. (RV1909)', reflection:'Toda sabiduría y cada tiempo descansan en Dios.', theme:'Señor de los Tiempos' },
  'John 1:29': { text:'He aquí el Cordero de Dios, que quita el pecado del mundo. (RV1909)', reflection:'La promesa del Antiguo Testamento se cumple en Jesús.', theme:'Cordero de Dios' },
  'John 1:14': { text:'Y aquel Verbo fué hecho carne, y habitó entre nosotros, lleno de gracia y de verdad. (RV1909)', reflection:'Cristo revela la gracia y la verdad de Dios cara a cara.', theme:'Gracia y Verdad' },
  'Matthew 5:17': { text:'No penséis que he venido para abrogar la ley ó los profetas: no he venido para abrogar, sino á cumplir. (RV1909)', reflection:'Jesús cumple y honra plenamente toda la Escritura.', theme:'Ley Cumplida' },
  'Matthew 11:28–29': { text:'Venid á mí todos los que estáis trabajados y cargados, que yo os haré descansar. Llevad mi yugo sobre vosotros, y aprended de mí, que soy manso y humilde de corazón. (RV1909)', reflection:'En Cristo el alma cansada halla descanso verdadero.', theme:'Descanso en Cristo' },
  'Matthew 22:37–39': { text:'Amarás al Señor tu Dios de todo tu corazón, y de toda tu alma, y de toda tu mente... Amarás á tu prójimo como á ti mismo. (RV1909)', reflection:'Todo deber moral cuelga del amor a Dios y al prójimo.', theme:'Gran Mandamiento' },
  'John 8:12': { text:'Yo soy la luz del mundo: el que me sigue, no andará en tinieblas, mas tendrá la lumbre de la vida. (RV1909)', reflection:'Seguir a Jesús ilumina cada paso diario.', theme:'Luz del Mundo' },
  'John 14:6': { text:'Jesús le dice: Yo soy el camino, y la verdad, y la vida: nadie viene al Padre, sino por mí. (RV1909)', reflection:'Ancla tu vida y conciencia en Jesucristo.', theme:'Camino, Verdad y Vida' },
  'Luke 10:27–37': { text:'El que usó con él de misericordia. Entonces Jesús le dijo: Ve, y haz tú lo mismo. (RV1909)', reflection:'La fe auténtica cruza el camino para servir con misericordia.', theme:'Amor al Prójimo' },
  'John 3:16': { text:'Porque de tal manera amó Dios al mundo, que ha dado á su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna. (RV1909)', reflection:'La redención nace del amor fiel de Dios en Cristo.', theme:'Evangelio de Gracia' },
  'Romans 5:8': { text:'Mas Dios encarece su caridad para con nosotros, porque siendo aún pecadores, Cristo murió por nosotros. (RV1909)', reflection:'La gracia nos alcanza antes de merecer nada.', theme:'Amor Redentor' },
  'Romans 8:1': { text:'Ahora pues, ninguna condenación hay para los que están en Cristo Jesús. (RV1909)', reflection:'Camina hoy en la libertad y paz de Cristo.', theme:'Sin Condenación' },
  'Romans 8:28': { text:'Y sabemos que á los que á Dios aman, todas las cosas les ayudan á bien. (RV1909)', reflection:'La providencia de Dios obra para bien en toda temporada.', theme:'Providencia' },
  'Ephesians 2:8–9': { text:'Porque por gracia sois salvos por la fe; y esto no de vosotros, pues es don de Dios: No por obras, para que nadie se gloríe. (RV1909)', reflection:'La salvación es regalo de Dios recibido con gratitud.', theme:'Salvos por Gracia' },
  '2 Corinthians 12:9': { text:'Bástate mi gracia; porque mi potencia en la flaqueza se perfecciona. (RV1909)', reflection:'Donde faltan nuestras fuerzas, basta la gracia de Cristo.', theme:'Gracia Suficiente' },
  'James 1:5': { text:'Y si alguno de vosotros tiene falta de sabiduría, demándela á Dios, el cual da á todos abundantemente, y no zahiere; y le será dada. (RV1909)', reflection:'Pide sabiduría directamente a Dios antes de decidir.', theme:'Orar por Sabiduría' },
  'James 2:17': { text:'Así también la fe, si no tuviere obras, es muerta en sí misma. (RV1909)', reflection:'La fe viva se demuestra en obras diarias fieles.', theme:'Fe Viva' },
  'Colossians 3:23': { text:'Y todo lo que hagáis, hacedlo de ánimo, como al Señor, y no á los hombres. (RV1909)', reflection:'Tu estudio y trabajo cotidiano honran al Señor.', theme:'Fidelidad Diaria' },
  'Philippians 4:6–7': { text:'Por nada estéis afanosos; sino sean notorias vuestras peticiones delante de Dios en toda oración y ruego, con hacimiento de gracias. Y la paz de Dios guardará vuestros corazones. (RV1909)', reflection:'Entrega tus cargas en oración directa a Dios.', theme:'Paz que Guarda' },
  'Philippians 4:8': { text:'Todo lo que es verdadero, todo lo honesto, todo lo justo, todo lo puro, todo lo amable... en esto pensad. (RV1909)', reflection:'Cuida la mente enfocándola en lo verdadero y noble.', theme:'Mente Renovada' },
  '2 Timothy 1:7': { text:'Porque no nos ha dado Dios el espíritu de temor, sino el de fortaleza, y de amor, y de templanza. (RV1909)', reflection:'Avanza con valor sereno, amor y dominio propio.', theme:'Dominio Propio' },
  '1 Corinthians 13:13': { text:'Y ahora permanecen la fe, la esperanza, y la caridad, estas tres: empero la mayor de ellas es la caridad. (RV1909)', reflection:'El amor fiel corona todo principio y estudio.', theme:'El Amor Permanece' },
  'Romans 12:21': { text:'No seas vencido de lo malo; mas vence con el bien el mal. (RV1909)', reflection:'El bien vence al mal con firmeza y verdad.', theme:'Vencer con el Bien' },
  'Matthew 5:9': { text:'Bienaventurados los pacificadores: porque ellos serán llamados hijos de Dios. (RV1909)', reflection:'Construir paz refleja el carácter del Reino.', theme:'Pacificadores' },
  'John 16:33': { text:'En el mundo tendréis aflicción: mas confiad, yo he vencido al mundo. (RV1909)', reflection:'Tu valentía descansa en la victoria de Cristo.', theme:'Victoria de Cristo' },
  'Galatians 6:9': { text:'No nos cansemos, pues, de hacer bien; que á su tiempo segaremos, si no hubiéremos desmayado. (RV1909)', reflection:'Pequeños pasos fieles cada día dan fruto a su tiempo.', theme:'Perseverancia' },
  'Revelation 21:5': { text:'Y el que estaba sentado en el trono dijo: He aquí, yo hago nuevas todas las cosas. (RV1909)', reflection:'La esperanza cristiana culmina en Cristo renovándolo todo.', theme:'Nueva Creación' },
};

const SEEDS_FR: Record<string, { text: string; reflection: string; theme: string }> = {
  'Genesis 1:27': { text:'Dieu créa l’homme à son image, il le créa à l’image de Dieu, il créa l’homme et la femme. (LSG 1910)', reflection:'Chaque personne porte une dignité reçue de Dieu dès le commencement.', theme:'Image de Dieu' },
  'Genesis 1:31': { text:'Dieu vit tout ce qu’il avait fait et voici, cela était très bon. (LSG 1910)', reflection:'La bonté est au fondement même de la création.', theme:'Bonté Originelle' },
  'Psalm 8:4–5': { text:'Qu’est-ce que l’homme, pour que tu te souviennes de lui ? Tu l’as fait de peu inférieur à Dieu, et tu l’as couronné de gloire et de magnificence. (LSG 1910)', reflection:'Dieu se souvient de ta vie avec soin et dessein.', theme:'Dignité & Dessein' },
  'Psalm 19:1': { text:'Les cieux racontent la gloire de Dieu, et l’étendue manifeste l’œuvre de ses mains. (LSG 1910)', reflection:'Chaque matin révèle l’ordre fidèle du Créateur.', theme:'Gloire du Créateur' },
  'Psalm 139:14': { text:'Je te loue de ce que je suis une créature si merveilleuse. Tes œuvres sont admirables, et mon âme le reconnaît bien. (LSG 1910)', reflection:'Ton être a été façonné avec intention divine.', theme:'Œuvre Merveilleuse' },
  'Genesis 12:2–3': { text:'Je te bénirai... et toutes les familles de la terre seront bénies en toi. (LSG 1910)', reflection:'Dès l’origine, la promesse de Dieu embrasse toutes les nations.', theme:'Promesse aux Nations' },
  'Deuteronomy 6:4–5': { text:'Écoute, Israël ! l’Éternel, notre Dieu, est le seul Éternel. Tu aimeras l’Éternel, ton Dieu, de tout ton cœur, de toute ton âme et de toute ta force. (LSG 1910)', reflection:'La sagesse commence par un amour entier pour Dieu.', theme:'Le Shema' },
  'Psalm 119:105': { text:'Ta parole est une lampe à mes pieds, et une lumière sur mon sentier. (LSG 1910)', reflection:'L’Écriture éclaire le prochain pas fidèle devant toi.', theme:'Lumière sur le Sentier' },
  'Proverbs 3:5–6': { text:'Confie-toi en l’Éternel de tout ton cœur, et ne t’appuie pas sur ta sagesse ; reconnais-le dans toutes tes voies, et il aplanira tes sentiers. (LSG 1910)', reflection:'Remets chaque décision à la conduite de Dieu.', theme:'Confiance en Dieu' },
  'Psalm 23:1–3': { text:'L’Éternel est mon berger : je ne manquerai de rien. Il me fait reposer dans de verts pâturages, il me dirige près des eaux paisibles. (LSG 1910)', reflection:'Le Bon Berger restaure ton âme au cœur des journées chargées.', theme:'Le Bon Berger' },
  'Proverbs 4:7': { text:'Voici le commencement de la sagesse : acquiers la sagesse, et avec tout ce que tu possèdes acquiers l’intelligence. (LSG 1910)', reflection:'La vraie étude unit clarté d’esprit et droiture.', theme:'Chercher la Sagesse' },
  'Psalm 46:1': { text:'Dieu est pour nous un refuge et un appui, un secours qui ne manque jamais dans la détresse. (LSG 1910)', reflection:'Dieu est ton refuge proche aujourd’hui.', theme:'Refuge Présent' },
  'Isaiah 9:6': { text:'Car un enfant nous est né, un fils nous est donné... On l’appellera Admirable, Conseiller, Dieu puissant, Père éternel, Prince de la paix. (LSG 1910)', reflection:'Les prophètes annoncent le Prince de la Paix promis.', theme:'Prince de la Paix' },
  'Isaiah 40:31': { text:'Mais ceux qui se confient en l’Éternel renouvellent leur force. Ils courent, et ne se lassent point. (LSG 1910)', reflection:'Attendre Dieu avec foi renouvelle les forces.', theme:'Force Renouvelée' },
  'Isaiah 53:5': { text:'Mais il était blessé pour nos péchés, brisé pour nos iniquités ; le châtiment qui nous donne la paix est tombé sur lui. (LSG 1910)', reflection:'Christ a porté notre fardeau pour nous réconcilier avec Dieu.', theme:'Serviteur Rédempteur' },
  'Jeremiah 29:11': { text:'Car je connais les projets que j’ai formés sur vous, dit l’Éternel, projets de paix et non de malheur, afin de vous donner un avenir et de l’espérance. (LSG 1910)', reflection:'La providence de Dieu demeure ferme même dans l’épreuve.', theme:'Providence & Espoir' },
  'Jeremiah 31:33': { text:'Je mettrai ma loi au-dedans d’eux, je l’écrirai dans leur cœur ; et je serai leur Dieu, et ils seront mon peuple. (LSG 1910)', reflection:'La nouvelle alliance grave la vérité de Dieu dans le cœur.', theme:'Nouvelle Alliance' },
  'Micah 6:8': { text:'On t’a fait connaître, ô homme, ce qui est bien ; et ce que l’Éternel demande de toi, c’est que tu pratiques la justice, que tu aimes la miséricorde, et que tu marches humblement avec ton Dieu. (LSG 1910)', reflection:'Justice, miséricorde et humilité résument la vie fidèle.', theme:'Justice & Miséricorde' },
  'Daniel 2:20–21': { text:'Béni soit le nom de Dieu, d’éternité en éternité ! À lui appartiennent la sagesse et la force. C’est lui qui change les temps et les circonstances. (LSG 1910)', reflection:'Toute sagesse et chaque saison appartiennent à Dieu.', theme:'Maître des Temps' },
  'John 1:29': { text:'Voici l’Agneau de Dieu, qui ôte le péché du monde. (LSG 1910)', reflection:'La promesse ancienne s’accomplit en Jésus.', theme:'Agneau de Dieu' },
  'John 1:14': { text:'Et la parole a été faite chair, et elle a habité parmi nous, pleine de grâce et de vérité. (LSG 1910)', reflection:'Christ révèle la grâce et la vérité de Dieu.', theme:'Grâce & Vérité' },
  'Matthew 5:17': { text:'Ne croyez pas que je sois venu pour abolir la loi ou les prophètes ; je suis venu non pour abolir, mais pour accomplir. (LSG 1910)', reflection:'Jésus honore et accomplit toute l’Écriture.', theme:'Loi Accomplie' },
  'Matthew 11:28–29': { text:'Venez à moi, vous tous qui êtes fatigués et chargés, et je vous donnerai du repos. Prenez mon joug sur vous et recevez mes instructions, car je suis doux et humble de cœur. (LSG 1910)', reflection:'En Christ, l’âme fatiguée trouve le vrai repos.', theme:'Repos en Christ' },
  'Matthew 22:37–39': { text:'Tu aimeras le Seigneur, ton Dieu, de tout ton cœur... Tu aimeras ton prochain comme toi-même. (LSG 1910)', reflection:'Toute la morale repose sur l’amour de Dieu et du prochain.', theme:'Grand Commandement' },
  'John 8:12': { text:'Je suis la lumière du monde ; celui qui me suit ne marchera pas dans les ténèbres, mais il aura la lumière de la vie. (LSG 1910)', reflection:'Suivre Jésus éclaire chaque choix quotidien.', theme:'Lumière du Monde' },
  'John 14:6': { text:'Jésus lui dit : Je suis le chemin, la vérité, et la vie. Nul ne vient au Père que par moi. (LSG 1910)', reflection:'Ancre ta conscience et ta paix en Jésus-Christ.', theme:'Chemin, Vérité, Vie' },
  'Luke 10:27–37': { text:'Celui qui a exercé la miséricorde envers lui. Et Jésus lui dit : Va, et toi, fais de même. (LSG 1910)', reflection:'La foi vivante traverse la route pour secourir le prochain.', theme:'Amour du Prochain' },
  'John 3:16': { text:'Car Dieu a tant aimé le monde qu’il a donné son Fils unique, afin que quiconque croit en lui ne périsse point, mais qu’il ait la vie éternelle. (LSG 1910)', reflection:'La rédemption jaillit de l’amour de Dieu en Christ.', theme:'Évangile de Grâce' },
  'Romans 5:8': { text:'Mais Dieu prouve son amour envers nous, en ce que, lorsque nous étions encore des pécheurs, Christ est mort pour nous. (LSG 1910)', reflection:'La grâce nous rejoint avant tout mérite.', theme:'Amour Rédempteur' },
  'Romans 8:1': { text:'Il n’y a donc maintenant aucune condamnation pour ceux qui sont en Jésus-Christ. (LSG 1910)', reflection:'Marche aujourd’hui dans la paix de Christ.', theme:'Aucune Condamnation' },
  'Romans 8:28': { text:'Nous savons, du reste, que toutes choses concourent au bien de ceux qui aiment Dieu. (LSG 1910)', reflection:'La providence de Dieu œuvre pour le bien en toute saison.', theme:'Providence' },
  'Ephesians 2:8–9': { text:'Car c’est par la grâce que vous êtes sauvés, par le moyen de la foi. Et cela ne vient pas de vous, c’est le don de Dieu. (LSG 1910)', reflection:'Le salut est un don gratuit reçu avec gratitude.', theme:'Sauvés par Grâce' },
  '2 Corinthians 12:9': { text:'Ma grâce te suffit, car ma puissance s’accomplit dans la faiblesse. (LSG 1910)', reflection:'Là où nos forces manquent, la grâce de Christ suffit.', theme:'Grâce Suffisante' },
  'James 1:5': { text:'Si quelqu’un d’entre vous manque de sagesse, qu’il la demande à Dieu, qui donne à tous simplement et sans reproche, et elle lui sera donnée. (LSG 1910)', reflection:'Demande directement la sagesse à Dieu avant de décider.', theme:'Prier pour Sagesse' },
  'James 2:17': { text:'Il en est ainsi de la foi : si elle n’a pas les œuvres, elle est morte en elle-même. (LSG 1910)', reflection:'La foi vivante se voit dans nos actes fidèles.', theme:'Foi Vivante' },
  'Colossians 3:23': { text:'Tout ce que vous faites, faites-le de bon cœur, comme pour le Seigneur et non pour des hommes. (LSG 1910)', reflection:'Le travail et l’étude fidèles honorent le Seigneur.', theme:'Fidélité Quotidienne' },
  'Philippians 4:6–7': { text:'Ne vous inquiétez de rien ; mais en toute chose faites connaître vos besoins à Dieu par des prières et des supplications, avec des actions de grâces. Et la paix de Dieu gardera vos cœurs. (LSG 1910)', reflection:'Dépose tes fardeaux directement devant Dieu.', theme:'Paix qui Garde' },
  'Philippians 4:8': { text:'Que tout ce qui est vrai, tout ce qui est honorable, tout ce qui est juste, tout ce qui est pur... soit l’objet de vos pensées. (LSG 1910)', reflection:'Garde tes pensées tournées vers ce qui est vrai et noble.', theme:'Esprit Renouvelé' },
  '2 Timothy 1:7': { text:'Car ce n’est pas un esprit de timidité que Dieu nous a donné, mais un esprit de force, d’amour et de sagesse. (LSG 1910)', reflection:'Avance avec courage, amour et maîtrise de soi.', theme:'Maîtrise de Soi' },
  '1 Corinthians 13:13': { text:'Maintenant donc ces trois choses demeurent : la foi, l’espérance, la charité ; mais la plus grande de ces choses, c’est la charité. (LSG 1910)', reflection:'L’amour fidèle couronne toute connaissance.', theme:'L’Amour Demeure' },
  'Romans 12:21': { text:'Ne te laisse pas vaincre par le mal, mais surmonte le mal par le bien. (LSG 1910)', reflection:'Le bien triomphe du mal par la vérité et la bonté.', theme:'Vaincre par le Bien' },
  'Matthew 5:9': { text:'Heureux ceux qui procurent la paix, car ils seront appelés fils de Dieu ! (LSG 1910)', reflection:'Faire la paix reflète le caractère du Royaume.', theme:'Artisans de Paix' },
  'John 16:33': { text:'Vous aurez des tribulations dans le monde ; mais prenez courage, j’ai vaincu le monde. (LSG 1910)', reflection:'Notre courage repose sur la victoire de Christ.', theme:'Victoire de Christ' },
  'Galatians 6:9': { text:'Ne nous lassons pas de faire le bien ; car nous moissonnerons au temps convenable, si nous ne nous relâchons pas. (LSG 1910)', reflection:'De petits pas fidèles chaque jour portent du fruit.', theme:'Persévérance' },
  'Revelation 21:5': { text:'Et celui qui était assis sur le trône dit : Voici, je fais toutes choses nouvelles. (LSG 1910)', reflection:'L’espérance chrétienne s’achève en Christ renouvelant toute création.', theme:'Nouvelle Création' },
};

const QUICK_ES: Record<string, { ref: string; text: string; trans: string }> = {
  'john 3:16': { ref:'Juan 3:16', text:'Porque de tal manera amó Dios al mundo, que ha dado á su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna.', trans:'Reina-Valera 1909' },
  'psalm 23': { ref:'Salmo 23', text:'1 Jehová es mi pastor; nada me faltará.\n2 En lugares de delicados pastos me hará yacer: junto á aguas de reposo me pastoreará.\n3 Confortará mi alma; guiaráme por sendas de justicia por amor de su nombre.\n4 Aunque ande en valle de sombra de muerte, no temeré mal alguno; porque tú estarás conmigo: tu vara y tu cayado me infundirán aliento.\n5 Aderezas mesa delante de mí, en presencia de mis angustiadores: ungiste mi cabeza con aceite: mi copa está rebosando.\n6 Ciertamente el bien y la misericordia me seguirán todos los días de mi vida: y en la casa de Jehová moraré por largos días.', trans:'Reina-Valera 1909' },
  'romans 8:1-6': { ref:'Romanos 8:1-6', text:'1 Ahora pues, ninguna condenación hay para los que están en Cristo Jesús, los que no andan conforme á la carne, mas conforme al espíritu.\n2 Porque la ley del Espíritu de vida en Cristo Jesús me ha librado de la ley del pecado y de la muerte.', trans:'Reina-Valera 1909' },
  'proverbs 3:5-6': { ref:'Proverbios 3:5-6', text:'5 Fíate de Jehová de todo tu corazón, y no estribes en tu prudencia.\n6 Reconócelo en todos tus caminos, y él enderezará tus veredas.', trans:'Reina-Valera 1909' },
  'matthew 11:28-30': { ref:'Mateo 11:28-30', text:'28 Venid á mí todos los que estáis trabajados y cargados, que yo os haré descansar.\n29 Llevad mi yugo sobre vosotros, y aprended de mí, que soy manso y humilde de corazón; y hallaréis descanso para vuestras almas.\n30 Porque mi yugo es fácil, y ligera mi carga.', trans:'Reina-Valera 1909' },
  'philippians 4:6-7': { ref:'Filipenses 4:6-7', text:'6 Por nada estéis afanosos; sino sean notorias vuestras peticiones delante de Dios en toda oración y ruego, con hacimiento de gracias.\n7 Y la paz de Dios, que sobrepuja todo entendimiento, guardará vuestros corazones y vuestros entendimientos en Cristo Jesús.', trans:'Reina-Valera 1909' },
  'isaiah 53:4-6': { ref:'Isaías 53:4-6', text:'4 Ciertamente llevó él nuestras enfermedades, y sufrió nuestros dolores...\n5 Mas él herido fué por nuestras rebeliones, molido por nuestros pecados: el castigo de nuestra paz sobre él; y por su llaga fuimos nosotros curados.', trans:'Reina-Valera 1909' },
  'matthew 5:21-24': { ref:'Mateo 5:21-24', text:'23 Por tanto, si trajeres tu presente al altar, y allí te acordares de que tu hermano tiene algo contra ti,\n24 Deja allí tu presente delante del altar, y vete, vuelve primero en amistad con tu hermano, y entonces ven y ofrece tu presente.', trans:'Reina-Valera 1909' },
  'matthew 22:37-40': { ref:'Mateo 22:37-40', text:'37 Jesús le dijo: Amarás al Señor tu Dios de todo tu corazón, y de toda tu alma, y de toda tu mente.\n38 Este es el primero y el grande mandamiento.\n39 Y el segundo es semejante á éste: Amarás á tu prójimo como á ti mismo.\n40 De estos dos mandamientos depende toda la ley y los profetas.', trans:'Reina-Valera 1909' },
  'matthew 7:12': { ref:'Mateo 7:12', text:'Así que, todas las cosas que quisierais que los hombres hiciesen con vosotros, así también haced vosotros con ellos; porque ésta es la ley y los profetas.', trans:'Reina-Valera 1909' },
};

const QUICK_FR: Record<string, { ref: string; text: string; trans: string }> = {
  'john 3:16': { ref:'Jean 3:16', text:'Car Dieu a tant aimé le monde qu’il a donné son Fils unique, afin que quiconque croit en lui ne périsse point, mais qu’il ait la vie éternelle.', trans:'Louis Segond 1910' },
  'psalm 23': { ref:'Psaume 23', text:'1 L’Éternel est mon berger : je ne manquerai de rien.\n2 Il me fait reposer dans de verts pâturages, il me dirige près des eaux paisibles.\n3 Il restaure mon âme, il me conduit dans les sentiers de la justice, à cause de son nom.\n4 Quand je marche dans la vallée de l’ombre de la mort, je ne crains aucun mal, car tu es avec moi.', trans:'Louis Segond 1910' },
  'romans 8:1-6': { ref:'Romains 8:1-6', text:'1 Il n’y a donc maintenant aucune condamnation pour ceux qui sont en Jésus-Christ.\n2 En effet, la loi de l’Esprit de vie en Jésus-Christ m’a affranchi de la loi du péché et de la mort.', trans:'Louis Segond 1910' },
  'proverbs 3:5-6': { ref:'Proverbes 3:5-6', text:'5 Confie-toi en l’Éternel de tout ton cœur, et ne t’appuie pas sur ta sagesse ;\n6 Reconnais-le dans toutes tes voies, et il aplanira tes sentiers.', trans:'Louis Segond 1910' },
  'matthew 11:28-30': { ref:'Matthieu 11:28-30', text:'28 Venez à moi, vous tous qui êtes fatigués et chargés, et je vous donnerai du repos.\n29 Prenez mon joug sur vous et recevez mes instructions, car je suis doux et humble de cœur ; et vous trouverez du repos pour vos âmes.', trans:'Louis Segond 1910' },
  'philippians 4:6-7': { ref:'Philippiens 4:6-7', text:'6 Ne vous inquiétez de rien ; mais en toute chose faites connaître vos besoins à Dieu par des prières et des supplications, avec des actions de grâces.\n7 Et la paix de Dieu, qui surpasse toute intelligence, gardera vos cœurs et vos pensées en Jésus-Christ.', trans:'Louis Segond 1910' },
  'isaiah 53:4-6': { ref:'Ésaïe 53:4-6', text:'4 Cependant, ce sont nos souffrances qu’il a portées, c’est de nos douleurs qu’il s’est chargé...\n5 Mais il était blessé pour nos péchés, brisé pour nos iniquités ; le châtiment qui nous donne la paix est tombé sur lui, et c’est par ses meurtrissures que nous sommes guéris.', trans:'Louis Segond 1910' },
  'matthew 5:21-24': { ref:'Matthieu 5:21-24', text:'23 Si donc tu présentes ton offrande à l’autel, et que là tu te souviennes que ton frère a quelque chose contre toi,\n24 laisse là ton offrande devant l’autel, et va d’abord te réconcilier avec ton frère; puis, viens présenter ton offrande.', trans:'Louis Segond 1910' },
  'matthew 22:37-40': { ref:'Matthieu 22:37-40', text:'37 Jésus lui répondit : Tu aimeras le Seigneur, ton Dieu, de tout ton cœur, de toute ton âme, et de toute ta pensée.\n38 C’est le premier et le plus grand commandement.\n39 Et voici le second, qui lui est semblable : Tu aimeras ton prochain comme toi-même.', trans:'Louis Segond 1910' },
  'matthew 7:12': { ref:'Matthieu 7:12', text:'Tout ce que vous voulez que les hommes fassent pour vous, faites-le de même pour eux, car c’est la loi et les prophètes.', trans:'Louis Segond 1910' },
};

export function buildPrayerOfTheDay(seed: Pick<VerseSeed, 'reference' | 'theme'>, lang: AppLang = 'en'): string {
  const ref = localizeReference(seed.reference, lang);
  if (lang === 'es') {
    const locTheme = SEEDS_ES[seed.reference]?.theme || seed.theme;
    return `Señor Dios y Salvador Jesucristo, gracias por ${ref} (${locTheme}). Escribe esta verdad en mi corazón hoy; dame sabiduría, valor y amor para vivir fielmente delante de ti. Amén.`;
  }
  if (lang === 'fr') {
    const locTheme = SEEDS_FR[seed.reference]?.theme || seed.theme;
    return `Seigneur Dieu et Sauveur Jésus-Christ, merci pour ${ref} (${locTheme}). Grave cette vérité dans mon cœur aujourd’hui ; donne-moi sagesse, courage et amour pour marcher fidèlement devant toi. Amen.`;
  }
  return `Lord God and Savior Jesus Christ, thank You for ${seed.reference} (${seed.theme}). Write this truth upon my heart today—give me wisdom, courage, and love to live faithfully before You. Amen.`;
}

export function getSequentialCanonBookmark(progress = loadBibleProgress(), lang: AppLang = 'en'): {
  verseNumber: number;
  completedVerses: number;
  totalVerses: number;
  book: BibleBookMeta;
  verseInBook: number;
  label: string;
} {
  const totalVerses = getCanonTotalVerses(progress);
  const bookInfo = getBookForVerseNumber(((progress.currentVerse - 1) % 31102) + 1);
  const bName = localizeBookName(bookInfo.book.name, lang);
  const prefix = lang === 'es' ? 'Marcador del Canon' : lang === 'fr' ? 'Signet du Canon' : 'Canon Bookmark';
  return {
    verseNumber: progress.currentVerse,
    completedVerses: progress.completedVerses,
    totalVerses,
    book: bookInfo.book,
    verseInBook: bookInfo.verseInBook,
    label: `${prefix}: ${progress.completedVerses.toLocaleString()} / ${totalVerses.toLocaleString()} · ${bName} v. ${bookInfo.verseInBook}/${bookInfo.book.verses}`,
  };
}

export function getVerseForArcPosition(verseNumInput: number, totalVerses = 31102, lang: AppLang = 'en'): DailyVerse {
  const verseNumber = Math.max(1, Math.min(totalVerses, Math.round(verseNumInput)));
  const scaledPos = Math.max(1, Math.min(365, Math.ceil((verseNumber / Math.max(1, totalVerses)) * 365)));
  const arcIdx = REDEMPTIVE_ARCS.findIndex(a => scaledPos >= a.range[0] && scaledPos <= a.range[1]);
  const safeArcIdx = arcIdx >= 0 ? arcIdx : 0;
  const arc = REDEMPTIVE_ARCS[safeArcIdx];
  const arcName = lang === 'es' ? ARCS_ES[safeArcIdx] : lang === 'fr' ? ARCS_FR[safeArcIdx] : arc.name;
  const arcSeeds = VERSE_SEEDS.filter(v => v.arcIndex === safeArcIdx);
  const seedPos = (verseNumber - 1) % arcSeeds.length;
  const seed = arcSeeds[seedPos] ?? VERSE_SEEDS[0];
  const prevSeed = arcSeeds[(seedPos - 1 + arcSeeds.length) % arcSeeds.length];
  const nextSeed = arcSeeds[(seedPos + 1) % arcSeeds.length];
  const refMeta = parseBibleReferenceMeta(seed.reference);

  const locSeed = lang === 'es' ? SEEDS_ES[seed.reference] : lang === 'fr' ? SEEDS_FR[seed.reference] : undefined;
  const locPrev = lang === 'es' ? SEEDS_ES[prevSeed.reference] : lang === 'fr' ? SEEDS_FR[prevSeed.reference] : undefined;
  const locNext = lang === 'es' ? SEEDS_ES[nextSeed.reference] : lang === 'fr' ? SEEDS_FR[nextSeed.reference] : undefined;

  const ref = localizeReference(seed.reference, lang);
  const prevRef = localizeReference(prevSeed.reference, lang);
  const nextRef = localizeReference(nextSeed.reference, lang);
  const locBook = localizeBookName(refMeta.book.name, lang);
  const theme = locSeed?.theme || seed.theme;

  const dayWord = lang === 'es' ? 'Día' : lang === 'fr' ? 'Jour' : 'Day';
  const chWord = lang === 'es' ? 'Cap.' : lang === 'fr' ? 'Ch.' : 'Chapter';
  const ofWord = lang === 'es' ? 'de' : lang === 'fr' ? 'sur' : 'of';
  const ctxWord = lang === 'es' ? 'contexto' : lang === 'fr' ? 'contexte' : 'context';

  return {
    verseNumber,
    arcName,
    arcStep: `${dayWord} ${verseNumber.toLocaleString()} · ${arcName}`,
    bookLocation: `${locBook} (${refMeta.book.testament} · ${chWord} ${refMeta.chapter} ${ofWord} ${refMeta.book.chapters} · v. ${refMeta.versePart})`,
    reference: ref,
    text: locSeed?.text || seed.text,
    reflection: locSeed?.reflection || seed.reflection,
    arcConnection: `${locBook} ${ctxWord}: ${prevRef} (${locPrev?.theme || prevSeed.theme}) → ${ref} (${theme}) → ${nextRef} (${locNext?.theme || nextSeed.theme}).`,
    theme,
    prayerOfTheDay: buildPrayerOfTheDay(seed, lang),
  };
}

export function getDailyDevotionalVerse(dateIso = toLocalDateIso(), lang: AppLang = 'en'): DailyVerse {
  const dayNum = getDayOfYear(dateIso);
  const progress = loadBibleProgress();
  const bookmark = getSequentialCanonBookmark(progress, lang);
  const verse = getVerseForArcPosition(dayNum, 365, lang);
  return { ...verse, canonBookmarkLabel: bookmark.label };
}

export function getDailyVerse(dateIso = toLocalDateIso(), lang: AppLang = 'en'): DailyVerse {
  const progress = loadBibleProgress();
  const bookmark = getSequentialCanonBookmark(progress, lang);
  if (progress.mode === 'sequential') {
    const seqVerse = getVerseForArcPosition(progress.currentVerse, bookmark.totalVerses, lang);
    const vWord = lang === 'es' ? 'Versículo' : lang === 'fr' ? 'Verset' : 'Verse';
    return {
      ...seqVerse,
      arcStep: `${vWord} ${progress.currentVerse.toLocaleString()} / ${bookmark.totalVerses.toLocaleString()} · ${seqVerse.arcName}`,
      canonBookmarkLabel: bookmark.label,
    };
  }
  return getDailyDevotionalVerse(dateIso, lang);
}

export function getRecentDailyVerses(count = 5, dateIso = toLocalDateIso(), lang: AppLang = 'en'): Array<{ date: string; verse: DailyVerse }> {
  const progress = loadBibleProgress();
  const total = getCanonTotalVerses(progress);
  if (progress.mode === 'sequential') {
    const out: Array<{ date: string; verse: DailyVerse }> = [];
    const vWord = lang === 'es' ? 'Versículo' : lang === 'fr' ? 'Verset' : 'Verse';
    for (let i = 0; i < count; i++) {
      const v = progress.currentVerse - i;
      if (v < 1) break;
      out.push({ date: `${vWord} ${v.toLocaleString()}`, verse: getVerseForArcPosition(v, total, lang) });
    }
    return out;
  }

  const [y, m, d] = dateIso.split('-').map(Number);
  const base = new Date(y || 2026, (m || 1) - 1, d || 1);
  const out: Array<{ date: string; verse: DailyVerse }> = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(base);
    dt.setDate(base.getDate() - i);
    const iso = toLocalDateIso(dt);
    out.push({ date: iso, verse: getDailyDevotionalVerse(iso, lang) });
  }
  return out;
}

export async function lookupBiblePassage(reference: string, lang: AppLang = 'en'): Promise<{ reference: string; text: string; translation: string }> {
  const clean = reference.trim();
  if (!clean) throw new Error('Enter a Bible passage (e.g. John 3:16 or Psalm 23).');

  const canonical = normalizeMultilingualBibleRef(clean);
  const canonKey = canonical.toLowerCase().replace(/–/g, '-');

  if (lang === 'es' && QUICK_ES[canonKey]) {
    const hit = QUICK_ES[canonKey];
    return { reference: hit.ref, text: hit.text, translation: hit.trans };
  }
  if (lang === 'fr' && QUICK_FR[canonKey]) {
    const hit = QUICK_FR[canonKey];
    return { reference: hit.ref, text: hit.text, translation: hit.trans };
  }
  if (lang === 'es' || lang === 'fr') {
    const seedHit = VERSE_SEEDS.find(v => v.reference.toLowerCase().replace(/–/g, '-') === canonKey);
    if (seedHit) {
      const loc = lang === 'es' ? SEEDS_ES[seedHit.reference] : SEEDS_FR[seedHit.reference];
      if (loc) {
        return {
          reference: localizeReference(seedHit.reference, lang),
          text: loc.text,
          translation: lang === 'es' ? 'Reina-Valera 1909' : 'Louis Segond 1910',
        };
      }
    }
  }

  let cache: Record<string, { reference: string; text: string; translation: string }> = {};
  try {
    const raw = localStorage.getItem(VERSE_CACHE_KEY);
    if (raw) cache = JSON.parse(raw) as typeof cache;
  } catch {}

  const key = `${lang}::${canonKey}`;
  if (cache[key]) return cache[key];
  if (lang === 'en' && cache[canonKey]) return cache[canonKey];

  // Check unpacked 66-book KJV Offline Vault in IndexedDB first (works 100% in airplane mode)
  const offlineVaultHit = await lookupOfflineBiblePassage(canonical);
  if (offlineVaultHit) {
    return {
      reference: lang === 'en' ? offlineVaultHit.reference : `${localizeReference(offlineVaultHit.reference, lang)} (${offlineVaultHit.reference})`,
      text: offlineVaultHit.text,
      translation: offlineVaultHit.translation,
    };
  }

  const curated = VERSE_SEEDS.find(v => v.reference.toLowerCase() === key);
  if (loadStudyPrefs().localOnly) {
    if (curated) {
      return { reference: curated.reference, text: curated.text, translation: 'Offline Bank' };
    }
    throw new Error(`"${clean}" is still unpacking into the offline Bible vault or was not recognized.`);
  }
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`https://bible-api.com/${encodeURIComponent(canonical)}`, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = (await res.json()) as {
      reference?: string;
      text?: string;
      translation_name?: string;
    };
    if (!data.text) throw new Error('Passage not found.');
    const entry = {
      reference: data.reference || clean,
      text: data.text.trim(),
      translation: data.translation_name || 'WEB',
    };
    cache[key] = entry;
    try {
      localStorage.setItem(VERSE_CACHE_KEY, JSON.stringify(cache));
    } catch {}
    return entry;
  } catch {
    if (curated) {
      return { reference: curated.reference, text: curated.text, translation: 'Offline Bank' };
    }
    throw new Error(`Could not load "${clean}" offline. Check your connection or pick a verse below.`);
  } finally {
    window.clearTimeout(timer);
  }
}

function cleanAlAdhanHHMM(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const m = raw.match(/(\d{1,2}):(\d{2})/);
  if (!m) return fallback;
  return `${String(Number(m[1])).padStart(2, '0')}:${m[2]}`;
}

function formatAlAdhanDate(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function loadAlAdhanCache(): Record<string, { times: Record<PrayerKey, string>; label: string; fetchedAt: number }> {
  try {
    const raw = localStorage.getItem(ALADHAN_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, { times: Record<PrayerKey, string>; label: string; fetchedAt: number }>) : {};
  } catch {
    return {};
  }
}

function saveAlAdhanCache(cache: Record<string, { times: Record<PrayerKey, string>; label: string; fetchedAt: number }>): void {
  try {
    const keys = Object.keys(cache);
    if (keys.length > 30) {
      keys
        .sort((a, b) => cache[a].fetchedAt - cache[b].fetchedAt)
        .slice(0, keys.length - 30)
        .forEach(k => delete cache[k]);
    }
    localStorage.setItem(ALADHAN_CACHE_KEY, JSON.stringify(cache));
  } catch {}
}

export async function fetchAlAdhanPrayerTimes(params: {
  lat?: number;
  lng?: number;
  city?: string;
  country?: string;
  label?: string;
  date?: Date;
}): Promise<{ times: Record<PrayerKey, string>; source: 'aladhan' | 'cache' | 'solar'; label: string }> {
  const dt = params.date ?? new Date();
  const dateKey = toLocalDateIso(dt);
  const hasCoords = typeof params.lat === 'number' && typeof params.lng === 'number';
  const cleanCity = (params.city || '').trim();
  const cleanCountry = (params.country || '').trim();
  const queryKey = hasCoords
    ? `coords:${params.lat!.toFixed(2)},${params.lng!.toFixed(2)}`
    : `city:${cleanCity.toLowerCase()},${cleanCountry.toLowerCase()}`;
  const cacheKey = `${dateKey}::${queryKey}`;
  const cache = loadAlAdhanCache();
  if (cache[cacheKey]) {
    return { times: cache[cacheKey].times, source: 'cache', label: cache[cacheKey].label || params.label || cleanCity };
  }

  const dStr = formatAlAdhanDate(dt);
  const url = hasCoords
    ? `https://api.aladhan.com/v1/timings/${dStr}?latitude=${params.lat}&longitude=${params.lng}&method=2`
    : `https://api.aladhan.com/v1/timingsByCity/${dStr}?city=${encodeURIComponent(cleanCity)}&country=${encodeURIComponent(cleanCountry || 'US')}&method=2`;

  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`AlAdhan status ${res.status}`);
    const data = (await res.json()) as {
      data?: {
        timings?: Record<string, string>;
        meta?: { timezone?: string };
      };
    };
    const timings = data.data?.timings;
    if (!timings) throw new Error('Missing AlAdhan timings');
    const times: Record<PrayerKey, string> = {
      fajr: cleanAlAdhanHHMM(timings.Fajr, '05:30'),
      dhuhr: cleanAlAdhanHHMM(timings.Dhuhr, '12:15'),
      asr: cleanAlAdhanHHMM(timings.Asr, '15:30'),
      maghrib: cleanAlAdhanHHMM(timings.Maghrib, '17:45'),
      isha: cleanAlAdhanHHMM(timings.Isha, '19:15'),
    };
    const label = params.label || (cleanCity ? (cleanCountry ? `${cleanCity}, ${cleanCountry}` : cleanCity) : data.data?.meta?.timezone || 'Local');
    cache[cacheKey] = { times, label, fetchedAt: Date.now() };
    saveAlAdhanCache(cache);
    return { times, source: 'aladhan', label };
  } catch {
    if (hasCoords) {
      return {
        times: calculatePrayerTimes(dt, params.lat!, params.lng!),
        source: 'solar',
        label: params.label || `${params.lat!.toFixed(2)}, ${params.lng!.toFixed(2)}`,
      };
    }
    throw new Error('Could not reach AlAdhan prayer API offline. Check connection or adjust prayer times manually.');
  } finally {
    window.clearTimeout(timer);
  }
}

// Offline solar calculation for Fajr, Dhuhr, Asr, Maghrib, Isha
export function calculatePrayerTimes(date: Date, lat: number, lng: number): Record<PrayerKey, string> {
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86400000);
  const tzOffsetHours = -date.getTimezoneOffset() / 60;

  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1);
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const solarNoonMin = 720 - 4 * lng - eqTime + tzOffsetHours * 60;

  const hourAngleForAltitude = (altDeg: number): number | null => {
    const cosH =
      (Math.sin(altDeg * rad) - Math.sin(lat * rad) * Math.sin(decl)) /
      (Math.cos(lat * rad) * Math.cos(decl));
    if (cosH < -1 || cosH > 1) return null;
    return Math.acos(cosH) * deg;
  };

  const toHHMM = (minutes: number): string => {
    const wrapped = ((Math.round(minutes) % 1440) + 1440) % 1440;
    const hh = Math.floor(wrapped / 60);
    const mm = wrapped % 60;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  };

  const fajrHa = hourAngleForAltitude(-18);
  const maghribHa = hourAngleForAltitude(-0.833);
  const ishaHa = hourAngleForAltitude(-17);
  const asrAlt = Math.atan(1 / (1 + Math.tan(Math.abs(lat * rad - decl)))) * deg;
  const asrHa = hourAngleForAltitude(asrAlt);

  return {
    fajr: fajrHa !== null ? toHHMM(solarNoonMin - fajrHa * 4) : '05:30',
    dhuhr: toHHMM(solarNoonMin + 2),
    asr: asrHa !== null ? toHHMM(solarNoonMin + asrHa * 4) : '15:30',
    maghrib: maghribHa !== null ? toHHMM(solarNoonMin + maghribHa * 4) : '17:45',
    isha: ishaHa !== null ? toHHMM(solarNoonMin + ishaHa * 4) : '19:15',
  };
}

export function formatPrayerReminderBody(meta: PrayerReminderMeta): string {
  return [
    `1) Title: ${meta.name} — 5 Min Before Prayer Time (${meta.prayerTime})`,
    `2) English Meaning: ${meta.translation}`,
    `3) Daily Cycle Window: ${meta.windowMeaning}`,
    `4) Christian Prayer (Anchored in Jesus Christ): ${meta.christPrayer}`,
  ].join('\n');
}

export function buildPrayerReminder(
  tpl: PrayerTemplate,
  prayerTimeHHMM: string,
  now = new Date()
): PdaReminder {
  const [hh, mm] = prayerTimeHHMM.split(':').map(Number);
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh || 0, mm || 0, 0, 0);
  let triggerAt = target.getTime() - 5 * 60 * 1000;
  if (triggerAt <= now.getTime()) {
    triggerAt += 24 * 60 * 60 * 1000;
  }
  const meta: PrayerReminderMeta = {
    key: tpl.key,
    name: tpl.name,
    translation: tpl.translation,
    windowMeaning: tpl.windowMeaning,
    christPrayer: tpl.christPrayer,
    prayerTime: prayerTimeHHMM,
  };
  return {
    id: `prayer-${tpl.key}`,
    title: tpl.title,
    body: formatPrayerReminderBody(meta),
    triggerAt,
    repeat: 'daily',
    enabled: true,
    kind: 'prayer',
    prayerMeta: meta,
    createdAt: Date.now(),
  };
}

export function getBibleCornerstoneText(lang: AppLang = 'en'): string {
  if (lang === 'es') return 'Pocket PDA se afirma abiertamente en la fe en el único Dios verdadero, Jesucristo como Señor y Salvador, y el Espíritu Santo como guía. Toda oración se dirige directamente al Dios Todopoderoso y a Jesucristo, manteniendo cada sala respetuosa y sin mezclas.';
  if (lang === 'fr') return 'Pocket PDA repose ouvertement sur la foi en un seul vrai Dieu, Jésus-Christ comme Seigneur et Sauveur, et le Saint-Esprit comme guide. Chaque prière est adressée directement à Dieu Tout-Puissant et à Jésus-Christ, sans aucun mélange de traditions.';
  return BIBLE_SUITE_CORNERSTONE;
}

const LITURGY_ES: Record<LiturgyHourItem['id'], Partial<LiturgyHourItem>> = {
  lauds: { name:'Mañana — Laudes', subtitle:'Alabanza al amanecer y consagración del día', canonicalTime:'Vigilia Matutina · Amanecer', openingVersicle:'Señor, abre mis labios, y publicará mi boca tu alabanza. (Salmo 51:15)', appointedPsalmRef:'Salmo 63:1-3', appointedPsalmExcerpt:'Dios, Dios mío eres tú; de madrugada te buscaré; mi alma tiene sed de ti.', shortReadingRef:'Lamentaciones 3:22-23', shortReadingText:'Nuevas son cada mañana tus misericordias; grande es tu fidelidad.', prayerText:'Dios Todopoderoso, Padre de nuestro Señor Jesucristo, nuevas son tus misericordias esta mañana. Guíame por tu Espíritu Santo para honrar a Jesucristo. Amén.' },
  midday: { name:'Mediodía — Oración del Día', subtitle:'Renovación, sabiduría y firmeza en el trabajo', canonicalTime:'Mediodía · Hora Sexta', openingVersicle:'Oh Dios, acude a librarme; oh Señor, apresúrate a socorrerme. (Salmo 70:1)', appointedPsalmRef:'Salmo 119:105-106', appointedPsalmExcerpt:'Lámpara es a mis pies tu palabra, y lumbrera a mi camino.', shortReadingRef:'Isaías 40:31', shortReadingText:'Los que esperan a Jehová tendrán nuevas fuerzas; correrán y no se cansarán.', prayerText:'Señor Jesucristo, en medio del trabajo de hoy renueva mis fuerzas por tu Espíritu Santo y guarda mi paciencia. Amén.' },
  vespers: { name:'Tarde — Vísperas', subtitle:'Acción de gracias al atardecer', canonicalTime:'Vigilia Vespertina · Atardecer', openingVersicle:'Suba mi oración delante de ti como el incienso. (Salmo 141:2)', appointedPsalmRef:'Salmo 104:24, 33', appointedPsalmExcerpt:'¡Cuán innumerables son tus obras, oh Jehová! Todas las hiciste con sabiduría.', shortReadingRef:'Colosenses 3:17', shortReadingText:'Todo lo que hacéis, hacedlo en el nombre del Señor Jesús, dando gracias a Dios Padre.', prayerText:'Padre Celestial, al caer el día te doy gracias por cada verdad aprendida y te pido paz en Jesucristo. Amén.' },
  compline: { name:'Noche — Completas', subtitle:'Paz nocturna y descanso en el Señor', canonicalTime:'Oración Nocturna · Antes de Dormir', openingVersicle:'En tu mano encomiendo mi espíritu; tú me has redimido, oh Jehová. (Salmo 31:5)', appointedPsalmRef:'Salmo 4:8', appointedPsalmExcerpt:'En paz me acostaré, y asimismo dormiré; porque solo tú, Jehová, me haces vivir confiado.', shortReadingRef:'Mateo 11:28-29', shortReadingText:'Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.', prayerText:'Señor Jesucristo, en tus manos entrego mi descanso esta noche. Guarda nuestra casa con tu Espíritu Santo. Amén.' },
};
const LITURGY_FR: Record<LiturgyHourItem['id'], Partial<LiturgyHourItem>> = {
  lauds: { name:'Matin — Laudes', subtitle:'Louange de l’aube et consécration du jour', canonicalTime:'Veille du Matin · Lever du Soleil', openingVersicle:'Seigneur, ouvre mes lèvres, et ma bouche publiera ta louange. (Psaume 51:15)', appointedPsalmRef:'Psaume 63:1-3', appointedPsalmExcerpt:'Ô Dieu ! tu es mon Dieu, je te cherche ; mon âme a soif de toi.', shortReadingRef:'Lamentations 3:22-23', shortReadingText:'Les bontés de l’Éternel se renouvellent chaque matin. Oh ! que ta fidélité est grande !', prayerText:'Dieu Tout-Puissant, Père de notre Seigneur Jésus-Christ, conduis-moi par ton Saint-Esprit afin que ce jour honore Jésus-Christ. Amen.' },
  midday: { name:'Midi — Prière du Jour', subtitle:'Renouvellement, sagesse et persévérance', canonicalTime:'Midi · Sixième Heure', openingVersicle:'Ô Dieu, hâte-toi de me délivrer ! Éternel, hâte-toi de me secourir ! (Psaume 70:1)', appointedPsalmRef:'Psaume 119:105-106', appointedPsalmExcerpt:'Ta parole est une lampe à mes pieds, et une lumière sur mon sentier.', shortReadingRef:'Ésaïe 40:31', shortReadingText:'Ceux qui se confient en l’Éternel renouvellent leur force.', prayerText:'Seigneur Jésus-Christ, au milieu du travail d’aujourd’hui, renouvelle mes forces par ton Saint-Esprit et garde ma patience. Amen.' },
  vespers: { name:'Soir — Vêpres', subtitle:'Action de grâces du soir', canonicalTime:'Veille du Soir · Crépuscule', openingVersicle:'Que ma prière soit devant ta face comme l’encens ! (Psaume 141:2)', appointedPsalmRef:'Psaume 104:24, 33', appointedPsalmExcerpt:'Que tes œuvres sont en grand nombre, ô Éternel ! Tu les as toutes faites avec sagesse.', shortReadingRef:'Colossiens 3:17', shortReadingText:'Faites tout au nom du Seigneur Jésus, en rendant grâce à Dieu le Père.', prayerText:'Père Céleste, au déclin du jour je te remercie et te demande ta paix en Jésus-Christ. Amen.' },
  compline: { name:'Nuit — Complies', subtitle:'Paix nocturne et repos en Christ', canonicalTime:'Prière de la Nuit · Avant le Sommeil', openingVersicle:'Je remets mon esprit entre tes mains ; tu me délivreras, Éternel ! (Psaume 31:5)', appointedPsalmRef:'Psaume 4:8', appointedPsalmExcerpt:'Je me couche et je m’endors en paix, car toi seul, ô Éternel ! tu me donnes la sécurité.', shortReadingRef:'Matthieu 11:28-29', shortReadingText:'Venez à moi, vous tous qui êtes fatigués et chargés, et je vous donnerai du repos.', prayerText:'Seigneur Jésus-Christ, je remets mon repos entre tes mains cette nuit par ton Saint-Esprit. Amen.' },
};
export function getLocalizedLiturgyHour(item: LiturgyHourItem, lang: AppLang = 'en'): LiturgyHourItem {
  if (lang === 'es') return { ...item, ...(LITURGY_ES[item.id] || {}) };
  if (lang === 'fr') return { ...item, ...(LITURGY_FR[item.id] || {}) };
  return item;
}

const SOLAR_ES: Record<PrayerKey, { translation: string; windowMeaning: string; preparationFocus: string; scriptureReflection: string; christPrayer: string }> = {
  fajr: { translation:'Oración del Alba', windowMeaning:'Primer resplandor antes del amanecer.', preparationFocus:'Respira en calma y entrega el día a Dios.', scriptureReflection:'Salmo 5:3 — «Oh Jehová, de mañana oirás mi voz.»', christPrayer:'Señor Dios, en el nombre de Jesucristo, guía mis pasos por tu Espíritu Santo hoy. Amén.' },
  dhuhr: { translation:'Oración del Mediodía', windowMeaning:'Pausa tras el cenit solar.', preparationFocus:'Suelta la prisa y pide sabiduría.', scriptureReflection:'Salmo 55:17 — «Tarde y mañana y a mediodía oraré.»', christPrayer:'Señor Jesucristo, renueva mi rectitud y paz al mediodía. Amén.' },
  asr: { translation:'Oración de la Tarde', windowMeaning:'Ventana de media tarde.', preparationFocus:'Haz una pausa ante el cansancio.', scriptureReflection:'Gálatas 6:9 — «No nos cansemos de hacer bien.»', christPrayer:'Dios Todopoderoso, fortalece mis manos esta tarde en Cristo Jesús. Amén.' },
  maghrib: { translation:'Oración del Ocaso', windowMeaning:'Puesta del sol y gratitud.', preparationFocus:'Agradece el día y suelta preocupaciones.', scriptureReflection:'Salmo 141:2 — «Suba mi oración como la ofrenda de la tarde.»', christPrayer:'Padre Celestial, al caer el sol te doy gracias en el nombre de Jesús. Amén.' },
  isha: { translation:'Oración Nocturna', windowMeaning:'Cierre tranquilo de la noche.', preparationFocus:'Descansa bajo el cuidado de Dios.', scriptureReflection:'Salmo 4:8 — «En paz me acostaré, y asimismo dormiré.»', christPrayer:'Señor Jesucristo, vela sobre nuestro descanso esta noche. Amén.' },
};
const SOLAR_FR: Record<PrayerKey, { translation: string; windowMeaning: string; preparationFocus: string; scriptureReflection: string; christPrayer: string }> = {
  fajr: { translation:'Prière de l’Aube', windowMeaning:'Première lueur avant le lever du soleil.', preparationFocus:'Respire calmement et confie la journée à Dieu.', scriptureReflection:'Psaume 5:3 — « Éternel ! le matin tu entends ma voix. »', christPrayer:'Seigneur Dieu, au nom de Jésus-Christ, conduis mes pas par ton Saint-Esprit. Amen.' },
  dhuhr: { translation:'Prière de Midi', windowMeaning:'Pause après le zénith solaire.', preparationFocus:'Relâche la hâte et demande la sagesse.', scriptureReflection:'Psaume 55:17 — « Le soir, le matin, et à midi, je prie. »', christPrayer:'Seigneur Jésus-Christ, renouvelle ma droiture et ma paix à midi. Amen.' },
  asr: { translation:'Prière de l’Après-Midi', windowMeaning:'Milieu d’après-midi.', preparationFocus:'Prends une pause malgré la fatigue.', scriptureReflection:'Galates 6:9 — « Ne nous lassons pas de faire le bien. »', christPrayer:'Dieu Tout-Puissant, affermis mes mains cet après-midi en Jésus-Christ. Amen.' },
  maghrib: { translation:'Prière du Crépuscule', windowMeaning:'Coucher du soleil et gratitude.', preparationFocus:'Remercie Dieu pour la journée.', scriptureReflection:'Psaume 141:2 — « Que ma prière monte comme l’offrande du soir. »', christPrayer:'Père Céleste, au coucher du soleil je te rends grâce au nom de Jésus. Amen.' },
  isha: { translation:'Prière de la Nuit', windowMeaning:'Clôture paisible de la nuit.', preparationFocus:'Repose sous la garde du Seigneur.', scriptureReflection:'Psaume 4:8 — « Je me couche et je m’endors en paix. »', christPrayer:'Seigneur Jésus-Christ, veille sur notre sommeil cette nuit. Amen.' },
};
export function getLocalizedSolarTemplate(tpl: PrayerTemplate, lang: AppLang = 'en'): PrayerTemplate {
  if (lang === 'es') return { ...tpl, ...(SOLAR_ES[tpl.key] || {}) };
  if (lang === 'fr') return { ...tpl, ...(SOLAR_FR[tpl.key] || {}) };
  return tpl;
}
