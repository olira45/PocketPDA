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

export function buildPrayerOfTheDay(seed: Pick<VerseSeed, 'reference' | 'theme'>): string {
  return `Lord God and Savior Jesus Christ, thank You for ${seed.reference} (${seed.theme}). Write this truth upon my heart today—give me wisdom, courage, and love to live faithfully before You. Amen.`;
}

export function getSequentialCanonBookmark(progress = loadBibleProgress()): {
  verseNumber: number;
  completedVerses: number;
  totalVerses: number;
  book: BibleBookMeta;
  verseInBook: number;
  label: string;
} {
  const totalVerses = getCanonTotalVerses(progress);
  const bookInfo = getBookForVerseNumber(((progress.currentVerse - 1) % 31102) + 1);
  return {
    verseNumber: progress.currentVerse,
    completedVerses: progress.completedVerses,
    totalVerses,
    book: bookInfo.book,
    verseInBook: bookInfo.verseInBook,
    label: `Canon Bookmark: ${progress.completedVerses.toLocaleString()} / ${totalVerses.toLocaleString()} · ${bookInfo.book.name} v. ${bookInfo.verseInBook}/${bookInfo.book.verses}`,
  };
}

export function getVerseForArcPosition(verseNumInput: number, totalVerses = 31102): DailyVerse {
  const verseNumber = Math.max(1, Math.min(totalVerses, Math.round(verseNumInput)));
  const scaledPos = Math.max(
    1,
    Math.min(365, Math.ceil((verseNumber / Math.max(1, totalVerses)) * 365))
  );
  const arcIdx = REDEMPTIVE_ARCS.findIndex(a => scaledPos >= a.range[0] && scaledPos <= a.range[1]);
  const safeArcIdx = arcIdx >= 0 ? arcIdx : 0;
  const arc = REDEMPTIVE_ARCS[safeArcIdx];
  const arcSeeds = VERSE_SEEDS.filter(v => v.arcIndex === safeArcIdx);
  const seedPos = (verseNumber - 1) % arcSeeds.length;
  const seed = arcSeeds[seedPos] ?? VERSE_SEEDS[0];
  const prevSeed = arcSeeds[(seedPos - 1 + arcSeeds.length) % arcSeeds.length];
  const nextSeed = arcSeeds[(seedPos + 1) % arcSeeds.length];
  const refMeta = parseBibleReferenceMeta(seed.reference);

  return {
    verseNumber,
    arcName: arc.name,
    arcStep: `Day ${verseNumber.toLocaleString()} · ${arc.name}`,
    bookLocation: refMeta.bookLocation,
    reference: seed.reference,
    text: seed.text,
    reflection: seed.reflection,
    arcConnection: `${refMeta.book.name} context: ${prevSeed.reference} (${prevSeed.theme}) → ${seed.reference} (${seed.theme}) → ${nextSeed.reference} (${nextSeed.theme}).`,
    theme: seed.theme,
    prayerOfTheDay: buildPrayerOfTheDay(seed),
  };
}

export function getDailyDevotionalVerse(dateIso = toLocalDateIso()): DailyVerse {
  const dayNum = getDayOfYear(dateIso);
  const progress = loadBibleProgress();
  const bookmark = getSequentialCanonBookmark(progress);
  const verse = getVerseForArcPosition(dayNum, 365);
  return {
    ...verse,
    canonBookmarkLabel: bookmark.label,
  };
}

export function getDailyVerse(dateIso = toLocalDateIso()): DailyVerse {
  const progress = loadBibleProgress();
  const bookmark = getSequentialCanonBookmark(progress);
  if (progress.mode === 'sequential') {
    const seqVerse = getVerseForArcPosition(progress.currentVerse, bookmark.totalVerses);
    return {
      ...seqVerse,
      arcStep: `Verse ${progress.currentVerse.toLocaleString()} / ${bookmark.totalVerses.toLocaleString()} · ${seqVerse.arcName}`,
      canonBookmarkLabel: bookmark.label,
    };
  }
  return getDailyDevotionalVerse(dateIso);
}

export function getRecentDailyVerses(count = 5, dateIso = toLocalDateIso()): Array<{ date: string; verse: DailyVerse }> {
  const progress = loadBibleProgress();
  const total = getCanonTotalVerses(progress);
  if (progress.mode === 'sequential') {
    const out: Array<{ date: string; verse: DailyVerse }> = [];
    for (let i = 0; i < count; i++) {
      const v = progress.currentVerse - i;
      if (v < 1) break;
      out.push({ date: `Verse ${v.toLocaleString()}`, verse: getVerseForArcPosition(v, total) });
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
    out.push({ date: iso, verse: getDailyDevotionalVerse(iso) });
  }
  return out;
}

export async function lookupBiblePassage(reference: string): Promise<{ reference: string; text: string; translation: string }> {
  const clean = reference.trim();
  if (!clean) throw new Error('Enter a Bible passage (e.g. John 3:16 or Psalm 23).');

  let cache: Record<string, { reference: string; text: string; translation: string }> = {};
  try {
    const raw = localStorage.getItem(VERSE_CACHE_KEY);
    if (raw) cache = JSON.parse(raw) as typeof cache;
  } catch {}

  const key = clean.toLowerCase();
  if (cache[key]) return cache[key];

  // Check unpacked 66-book KJV Offline Vault in IndexedDB first (works 100% in airplane mode)
  const offlineVaultHit = await lookupOfflineBiblePassage(clean);
  if (offlineVaultHit) {
    return offlineVaultHit;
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
    const res = await fetch(`https://bible-api.com/${encodeURIComponent(clean)}`, { signal: ctrl.signal });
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
