// src/lib/new-hope-pedagogy.ts — Mark VII.2: Child Development, Biblical Timeline, Pre-Teaching & New Hope Mentor Kit
// 100% deterministic offline data & localStorage engines. Zero AI/LLM calls.

export type RetentionDomain = 'symmetry' | 'bible-timeline' | 'pre-teach';

export interface RetentionQuestion {
  readonly prompt: string;
  readonly choices: readonly string[];
  readonly correctIndex: number;
  readonly whyItSticks: string;
}

export interface BiblicalTimelineEra {
  readonly id: string;
  readonly order: number;
  readonly title: string;
  readonly spanLabel: string;
  readonly accentHex: string;
  readonly kjvRef: string;
  readonly kjvText: string;
  readonly summaryEarly: string;
  readonly summaryElem: string;
  readonly summaryMiddlePlus: string;
  readonly handsMotionCue: string;
  readonly retentionQuestions: readonly [RetentionQuestion, RetentionQuestion];
}

export const BIBLICAL_TIMELINE_ERAS: ReadonlyArray<BiblicalTimelineEra> = [
  {
    id: 'creation-beginning',
    order: 1,
    title: 'Creation & Beginning',
    spanLabel: 'Genesis 1–2',
    accentHex: '#10b981',
    kjvRef: 'Genesis 1:1',
    kjvText: 'In the beginning God created the heaven and the earth.',
    summaryEarly: 'God spoke and made the sun, stars, animals, and people—and He called it very good!',
    summaryElem: 'God created an orderly world out of nothing, shaped six days of care, and set apart the Sabbath to rest and rejoice.',
    summaryMiddlePlus: 'Scripture opens with Creation ex nihilo: God orders cosmos from void, crowns humanity as stewards in His image (Gen 1:26–28), and institutes Sabbath rest.',
    handsMotionCue: 'Spread both arms wide like the sky, then cup hands like holding the earth.',
    retentionQuestions: [
      {
        prompt: 'Who spoke the heaven and the earth into being in Genesis 1:1?',
        choices: ['God alone', 'Human builders', 'An ancient king'],
        correctIndex: 0,
        whyItSticks: 'Genesis 1:1 anchors the whole timeline: God is the Creator of all things.',
      },
      {
        prompt: 'What special day did God bless for rest after six days of creation?',
        choices: ['The seventh day (Sabbath)', 'The second day', 'The ninth day'],
        correctIndex: 0,
        whyItSticks: 'Six days of good work are crowned by the seventh-day Sabbath rest.',
      },
    ],
  },
  {
    id: 'fall-flood-promise',
    order: 2,
    title: 'Fall, Flood & Promise',
    spanLabel: 'Genesis 3–11',
    accentHex: '#f59e0b',
    kjvRef: 'Genesis 9:13',
    kjvText: 'I do set my bow in the cloud, and it shall be for a token of a covenant between me and the earth.',
    summaryEarly: 'When people disobeyed, sadness entered—yet God saved Noah and put a bright rainbow promise in the sky.',
    summaryElem: 'Sin broke trust in Eden, yet God gave an early promise of rescue (Gen 3:15), preserved Noah’s family in the ark, and sealed peace with a rainbow.',
    summaryMiddlePlus: 'Genesis 3–11 traces humanity’s rebellion from Eden to Babel alongside God’s covenant mercy—from the protoevangelium (Gen 3:15) to the Noahic covenant.',
    handsMotionCue: 'Trace a big rainbow arc overhead from left hand to right hand!',
    retentionQuestions: [
      {
        prompt: 'What sign did God place in the cloud to seal His covenant with Noah and the earth?',
        choices: ['A rainbow', 'A bronze crown', 'A trumpet'],
        correctIndex: 0,
        whyItSticks: 'Genesis 9:13 names the bow in the cloud as God’s covenant token.',
      },
      {
        prompt: 'In Genesis 3–11, what did God promise even after humanity fell into sin?',
        choices: ['Mercy and future rescue', 'To forget the earth forever', 'To erase every covenant'],
        correctIndex: 0,
        whyItSticks: 'God answers human failure with covenant mercy and promise.',
      },
    ],
  },
  {
    id: 'patriarchs',
    order: 3,
    title: 'The Patriarchs',
    spanLabel: 'Genesis 12–50',
    accentHex: '#d97706',
    kjvRef: 'Genesis 12:2',
    kjvText: 'And I will make of thee a great nation, and I will bless thee, and make thy name great; and thou shalt be a blessing.',
    summaryEarly: 'God called Abraham, Isaac, Jacob, and Joseph and promised their family would bless the whole world.',
    summaryElem: 'Abraham trusted God to travel to a new land; through Isaac, Jacob, and forgiving Joseph, God kept His promise to bless all families.',
    summaryMiddlePlus: 'The Abrahamic covenant (Gen 12:1–3) sets redemptive history in motion across four generations, culminating in Joseph’s providence over evil in Egypt (Gen 50:20).',
    handsMotionCue: 'Point upward like counting stars in the night sky with Abraham.',
    retentionQuestions: [
      {
        prompt: 'Why did God say He would bless Abraham in Genesis 12:2?',
        choices: ['So that he would be a blessing to all families', 'So he could stay hidden forever', 'To build a wall around Babel'],
        correctIndex: 0,
        whyItSticks: 'Blessing in God’s covenant is always meant to flow outward to others.',
      },
      {
        prompt: 'Which patriarch forgave his brothers in Egypt, saying God meant it for good?',
        choices: ['Joseph', 'Cain', 'Goliath'],
        correctIndex: 0,
        whyItSticks: 'Joseph (Gen 50:20) demonstrates mercy and trust in God’s providence.',
      },
    ],
  },
  {
    id: 'exodus-law',
    order: 4,
    title: 'Exodus & Law',
    spanLabel: 'Exodus–Deuteronomy',
    accentHex: '#ef4444',
    kjvRef: 'Deuteronomy 6:5',
    kjvText: 'And thou shalt love the LORD thy God with all thine heart, and with all thy soul, and with all thy might.',
    summaryEarly: 'God led Moses and the people safely through the Red Sea and gave kind rules to love God and neighbors.',
    summaryElem: 'God rescued Israel from slavery in Egypt through the Passover and Red Sea, and gave the Ten Commandments at Mount Sinai to teach fairness and love.',
    summaryMiddlePlus: 'Deliverance precedes law: after the Passover and Red Sea rescue, God forms Israel at Sinai through the Torah—summarized in loving God wholly (Deut 6:5) and neighbor (Lev 19:18).',
    handsMotionCue: 'Part both hands outward like the Red Sea opening, then hold up 10 fingers for the Commandments.',
    retentionQuestions: [
      {
        prompt: 'Which came first in the book of Exodus: rescue from Egypt or the Ten Commandments at Sinai?',
        choices: ['Rescue from Egypt came first', 'The Ten Commandments came before Egypt', 'They happened in the New Testament'],
        correctIndex: 0,
        whyItSticks: 'Grace and deliverance come first; the law guides a rescued people.',
      },
      {
        prompt: 'What does Deuteronomy 6:5 call us to do toward the LORD our God?',
        choices: ['Love Him with all heart, soul, and might', 'Fear the desert and turn back', 'Ignore our neighbors'],
        correctIndex: 0,
        whyItSticks: 'Jesus later names Deuteronomy 6:5 as the first and greatest commandment.',
      },
    ],
  },
  {
    id: 'judges-kingdom',
    order: 5,
    title: 'Judges & United Kingdom',
    spanLabel: 'Joshua–1 Kings',
    accentHex: '#8b5cf6',
    kjvRef: 'Joshua 1:9',
    kjvText: 'Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.',
    summaryEarly: 'God helped Joshua be brave, Ruth be loyal, and young shepherd David become a faithful king.',
    summaryElem: 'Joshua entered the promised land, judges like Deborah and Gideon rescued Israel, and King David and King Solomon built Jerusalem and the Temple.',
    summaryMiddlePlus: 'From Joshua’s conquest and the cyclical Judges period to the Davidic covenant (2 Sam 7) and Solomon’s Temple, Israel learns that lasting leadership depends on covenant faithfulness.',
    handsMotionCue: 'Stand tall with hands on hips for Joshua’s courage, then place an invisible crown for King David.',
    retentionQuestions: [
      {
        prompt: 'Why was Joshua told to be strong and courageous in Joshua 1:9?',
        choices: ['Because the LORD God was with him wherever he went', 'Because he had the tallest castle', 'Because he never faced hard days'],
        correctIndex: 0,
        whyItSticks: 'Courage in Scripture rests on God’s presence, not on human size.',
      },
      {
        prompt: 'Which shepherd boy played the harp, trusted God against Goliath, and became king?',
        choices: ['David', 'Pharaoh', 'Jonah'],
        correctIndex: 0,
        whyItSticks: 'David bridges the Psalms, the united kingdom, and the promise of the Messiah.',
      },
    ],
  },
  {
    id: 'prophets-wisdom',
    order: 6,
    title: 'Prophets & Wisdom',
    spanLabel: 'Psalms, Proverbs, Isaiah–Malachi',
    accentHex: '#0ea5e9',
    kjvRef: 'Micah 6:8',
    kjvText: 'He hath shewed thee, O man, what is good; and what doth the LORD require of thee, but to do justly, and to love mercy, and to walk humbly with thy God?',
    summaryEarly: 'Songs and wise sayings teach us to tell the truth, be gentle, and look forward to Jesus coming.',
    summaryElem: 'Psalms gave Israel songs of praise, Proverbs taught everyday wisdom, and prophets like Isaiah and Micah called people to do justice, love mercy, and watch for the Savior.',
    summaryMiddlePlus: 'Wisdom literature (Job, Psalms, Proverbs, Ecclesiastes) wrestles with daily virtue and suffering, while the Prophets confront injustice and foretell a Suffering Servant and new covenant.',
    handsMotionCue: 'Hold one hand like an open songbook (Psalms) and cup the other gently for mercy.',
    retentionQuestions: [
      {
        prompt: 'What three things does Micah 6:8 say the LORD requires of us?',
        choices: ['Do justly, love mercy, and walk humbly with God', 'Buy gold, build towers, and boast', 'Hide away from neighbors'],
        correctIndex: 0,
        whyItSticks: 'Justice, mercy, and humility sum up prophetic ethics in one memorable verse.',
      },
      {
        prompt: 'Which Old Testament book is a collection of songs and prayers sung to God?',
        choices: ['Psalms', 'Leviticus', 'Esther'],
        correctIndex: 0,
        whyItSticks: 'Psalms is Israel’s prayer and praise hymnal across joy and sorrow.',
      },
    ],
  },
  {
    id: 'exile-return',
    order: 7,
    title: 'Exile & Return',
    spanLabel: 'Daniel, Ezra, Nehemiah',
    accentHex: '#6366f1',
    kjvRef: 'Jeremiah 29:11',
    kjvText: 'For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end.',
    summaryEarly: 'Even far from home, God stayed with Daniel in the lions’ den and helped Nehemiah rebuild the city walls.',
    summaryElem: 'During exile in Babylon, Daniel and Esther stood firm in faith; seventy years later, Ezra taught God’s Word and Nehemiah rebuilt Jerusalem’s walls.',
    summaryMiddlePlus: 'Following the Babylonian captivity (586 BC), Daniel and Esther model diaspora faithfulness, while Cyrus’s decree enables Zerubbabel, Ezra, and Nehemiah to restore worship and civic walls.',
    handsMotionCue: 'Stack one fist gently on top of the other like rebuilding brick walls with Nehemiah.',
    retentionQuestions: [
      {
        prompt: 'Who helped rebuild the walls of Jerusalem after returning from exile?',
        choices: ['Nehemiah', 'Goliath', 'Esau'],
        correctIndex: 0,
        whyItSticks: 'Nehemiah led steady, prayerful rebuilding after the Babylonian exile.',
      },
      {
        prompt: 'Who kept praying directly to God faithfully even when thrown into a lions’ den?',
        choices: ['Daniel', 'Herod', 'Balaam'],
        correctIndex: 0,
        whyItSticks: 'Daniel stayed faithful to God’s direct prayer even in exile.',
      },
    ],
  },
  {
    id: 'incarnation-john-1-14',
    order: 8,
    title: 'The Incarnation — "The Word Became Flesh"',
    spanLabel: 'John 1:14 · Luke 2',
    accentHex: '#f97316',
    kjvRef: 'John 1:14',
    kjvText: 'And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.',
    summaryEarly: 'God kept His big promise! Jesus came as a real baby in Bethlehem to live right beside us—full of grace and truth!',
    summaryElem: 'In John 1:14, "the Word was made flesh, and dwelt among us"—meaning God Himself stepped into our neighborhood in Jesus, full of kindness (grace) and honesty (truth).',
    summaryMiddlePlus: 'The Incarnation is the hinge of history: the eternal Logos (John 1:1) pitches His tent ("dwelt among us") in human flesh in Bethlehem, uniting full grace and unyielding truth.',
    handsMotionCue: 'JOHN 1:14 HANDS MOTION: Make a "Bible book" with open palms ("The Word"), touch your arm ("was made flesh"), bring hands together like a roof/tent ("and dwelt among us"), then open both palms wide ("full of grace and truth")!',
    retentionQuestions: [
      {
        prompt: 'In John 1:14, what did "the Word" do for us?',
        choices: ['Was made flesh and dwelt among us, full of grace and truth', 'Stayed far above the clouds', 'Sent only a written letter'],
        correctIndex: 0,
        whyItSticks: 'John 1:14 captures the entire Christmas miracle in one unforgettable sentence.',
      },
      {
        prompt: 'What two qualities does John 1:14 say Jesus is completely full of?',
        choices: ['Grace and truth', 'Pride and noise', 'Silver and stone'],
        correctIndex: 0,
        whyItSticks: 'Jesus never sacrifices truth for kindness or kindness for truth—He holds both in full.',
      },
    ],
  },
  {
    id: 'ministry-cross-resurrection',
    order: 9,
    title: 'Ministry, Cross & Resurrection',
    spanLabel: 'Matthew–John',
    accentHex: '#e11d48',
    kjvRef: 'Matthew 28:6',
    kjvText: 'He is not here: for he is risen, as he said. Come, see the place where the Lord lay.',
    summaryEarly: 'Jesus healed sick people, welcomed children, died on the cross out of love, and rose alive on Easter morning!',
    summaryElem: 'Jesus taught parables like the Good Samaritan, loved the forgotten, gave His life on the cross to rescue us from sin, and rose bodily from the tomb on the third day.',
    summaryMiddlePlus: 'The Gospels trace Jesus’s kingdom ministry, atoning crucifixion, and historical bodily Resurrection—securing forgiveness, reconciliation, and victory over death.',
    handsMotionCue: 'Stretch arms wide for the cross, then raise both hands up in celebration for "He is risen!"',
    retentionQuestions: [
      {
        prompt: 'What did the empty tomb message declare in Matthew 28:6?',
        choices: ['He is not here: for he is risen, as he said', 'Wait another thousand years', 'The story has ended'],
        correctIndex: 0,
        whyItSticks: 'The Resurrection proves Jesus’s love and power over death.',
      },
      {
        prompt: 'Which parable did Jesus tell to show who our neighbor is?',
        choices: ['The Good Samaritan', 'The Golden Goose', 'The Wooden Horse'],
        correctIndex: 0,
        whyItSticks: 'The Good Samaritan turns neighbor-love into concrete care for someone in need.',
      },
    ],
  },
  {
    id: 'early-church-new-creation',
    order: 10,
    title: 'Early Church & New Creation',
    spanLabel: 'Acts–Revelation 21',
    accentHex: '#14b8a6',
    kjvRef: 'Revelation 21:4',
    kjvText: 'And God shall wipe away all tears from their eyes; and there shall be no more death, neither sorrow, nor crying.',
    summaryEarly: 'Jesus sent the Holy Spirit so friends everywhere could share His love until God makes everything brand new!',
    summaryElem: 'In Acts, the Holy Spirit filled the disciples to share the Gospel across nations; Revelation promises a healed New Creation with zero tears or sadness.',
    summaryMiddlePlus: 'Acts through Revelation bridges the Spirit-empowered mission of the early church (Peter, Paul, Priscilla, Timothy) to the promised New Heaven and New Earth (Rev 21–22).',
    handsMotionCue: 'Join hands together in a circle for the Church family, then wipe away an imaginary tear for Rev 21:4.',
    retentionQuestions: [
      {
        prompt: 'What does God promise to do in Revelation 21:4 in the New Creation?',
        choices: ['Wipe away all tears, with no more death or sorrow', 'Build a desert with no water', 'Lock the gates forever'],
        correctIndex: 0,
        whyItSticks: 'The Bible ends not in ruin, but in joyful renewal and healing.',
      },
      {
        prompt: 'Which New Testament book tells how the Holy Spirit launched the early church?',
        choices: ['The Book of Acts', 'The Book of Judges', 'The Book of Ruth'],
        correctIndex: 0,
        whyItSticks: 'Acts bridges the Gospels and Epistles as the Gospel spreads to every nation.',
      },
    ],
  },
];

export interface PlainWordGloss {
  readonly term: string;
  readonly plainMeaning: string;
  readonly everydayExample: string;
}

export interface PreTeachingWarmup {
  readonly id: string;
  readonly stage: 'elementary' | 'middle';
  readonly subjectLabel: string;
  readonly title: string;
  readonly threePlainWords: readonly [PlainWordGloss, PlainWordGloss, PlainWordGloss];
  readonly visualPatternRule: string;
  readonly guidedWarmup: {
    readonly question: string;
    readonly hint: string;
    readonly choices: readonly string[];
    readonly correctIndex: number;
    readonly encouragement: string;
  };
  readonly retentionRecallPrompt: string;
}

export const PRE_TEACHING_WARMUPS: ReadonlyArray<PreTeachingWarmup> = [
  {
    id: 'pre-fractions-equiv',
    stage: 'elementary',
    subjectLabel: 'Math · Grades 3–5',
    title: 'Fractions & Equivalent Parts',
    threePlainWords: [
      {
        term: 'Denominator',
        plainMeaning: 'Bottom number — how many EQUAL slices make one whole pie.',
        everydayExample: 'Cut a sandwich into 4 equal triangles -> denominator is 4.',
      },
      {
        term: 'Numerator',
        plainMeaning: 'Top number — how many slices are on your plate right now.',
        everydayExample: 'Pick up 2 of those 4 triangles -> numerator is 2 (2/4).',
      },
      {
        term: 'Equivalent',
        plainMeaning: 'Same amount of food, just cut into different-sized pieces.',
        everydayExample: '1/2 of a pizza covers the exact same plate space as 2/4!',
      },
    ],
    visualPatternRule: 'Multiply BOTH top and bottom by the same fair number (×2, ×3) — the pizza amount stays identical!',
    guidedWarmup: {
      question: 'You have 1/2 of a granola bar. If you cut that same bar into 4 equal pieces, how many pieces equal 1/2?',
      hint: 'Multiply top and bottom of 1/2 by 2.',
      choices: ['2/4', '1/4', '3/4'],
      correctIndex: 0,
      encouragement: 'Nailed it! 1/2 and 2/4 are the exact same amount—just sliced finer.',
    },
    retentionRecallPrompt: 'Before class starts: say out loud what the bottom number (denominator) always tells you.',
  },
  {
    id: 'pre-symmetry-reflections',
    stage: 'elementary',
    subjectLabel: 'STEM Geometry · Grades 3–5',
    title: 'Lines of Symmetry & Coordinate Reflections',
    threePlainWords: [
      {
        term: 'Line of Symmetry',
        plainMeaning: 'A mirror fold line where both sides match spot-for-spot.',
        everydayExample: 'Fold a paper heart down the middle and both halves line up.',
      },
      {
        term: 'Reflection',
        plainMeaning: 'A flip across the mirror line—same distance, opposite side.',
        everydayExample: 'If a dot is 3 squares left of the mirror, its twin is 3 squares right.',
      },
      {
        term: 'Axis',
        plainMeaning: 'A straight ruler line (vertical up-down or horizontal left-right) used to measure.',
        everydayExample: 'The center fold line on graph paper.',
      },
    ],
    visualPatternRule: 'Count steps to the mirror line on side A, then walk the EXACT SAME number of steps straight out on side B.',
    guidedWarmup: {
      question: 'A green star sits 4 squares to the LEFT of a vertical mirror line. Where does its reflection land?',
      hint: 'Mirror flips left <-> right while keeping distance equal.',
      choices: ['4 squares to the RIGHT of the mirror line', '4 squares ABOVE the mirror line', '2 squares to the RIGHT'],
      correctIndex: 0,
      encouragement: 'Spot on! Equal distance on the opposite side of the mirror line.',
    },
    retentionRecallPrompt: 'Picture a butterfly wing: why does its reflection stay the exact same distance from its body?',
  },
  {
    id: 'pre-strong-paragraph',
    stage: 'elementary',
    subjectLabel: 'Writing · Grades 3–5',
    title: 'Building a Strong Paragraph',
    threePlainWords: [
      {
        term: 'Topic Sentence',
        plainMeaning: 'The front-door sentence telling the reader your one main point.',
        everydayExample: '"Bees help gardens grow in three busy ways."',
      },
      {
        term: 'Evidence Detail',
        plainMeaning: 'A real fact or story example that proves your main point.',
        everydayExample: '"First, fuzzy bee legs carry yellow pollen from flower to flower."',
      },
      {
        term: 'Closing Link',
        plainMeaning: 'The wrap-up sentence tying your details back to the big idea.',
        everydayExample: '"Without tiny bees, many fruit trees could not grow apples."',
      },
    ],
    visualPatternRule: 'Think of a sturdy 3-part sandwich: Top Bun (Claim) + Middle Filling (2 Real Details) + Bottom Bun (Wrap-Up).',
    guidedWarmup: {
      question: 'Which sentence works best as a strong Topic Sentence for a paragraph about reading daily?',
      hint: 'Pick the sentence that introduces ONE clear big idea instead of just one small detail.',
      choices: [
        'Reading fifteen minutes every night grows vocabulary and calm focus.',
        'My library book had a green cover on Tuesday.',
        'Books are made of paper.',
      ],
      correctIndex: 0,
      encouragement: 'Yes! A strong topic sentence gives your whole paragraph a clear steering wheel.',
    },
    retentionRecallPrompt: 'Name the 3 parts of a strong paragraph in plain words before opening your notebook.',
  },
  {
    id: 'pre-ratios-proportions',
    stage: 'middle',
    subjectLabel: 'Pre-Algebra · Grades 6–8 (Tutoring Ready)',
    title: 'Ratios & Proportions',
    threePlainWords: [
      {
        term: 'Ratio',
        plainMeaning: 'A side-by-side comparison of two counts (like 2 scoops to 3 cups).',
        everydayExample: '2 red marbles for every 3 blue marbles -> 2:3.',
      },
      {
        term: 'Unit Rate',
        plainMeaning: 'How much for JUST ONE item, mile, or hour.',
        everydayExample: '120 miles in 2 hours = 60 miles per 1 hour.',
      },
      {
        term: 'Proportion',
        plainMeaning: 'Two equal ratios scaled up or down together fairly.',
        everydayExample: '2/3 = 4/6 = 6/9 (multiply or divide both parts equally).',
      },
    ],
    visualPatternRule: 'Build a 2-row ratio table! Whatever multiplier scales the top row MUST scale the bottom row equally.',
    guidedWarmup: {
      question: 'A smoothie recipe uses 2 bananas for 3 cups of milk. If Cameron makes a double batch with 6 cups of milk, how many bananas are needed?',
      hint: '3 cups doubled to 6 cups (×2), so do the exact same ×2 to 2 bananas.',
      choices: ['4 bananas', '5 bananas', '3 bananas'],
      correctIndex: 0,
      encouragement: 'Clean scaling! Doubling both sides keeps the flavor ratio identical.',
    },
    retentionRecallPrompt: 'How do you turn "180 miles in 3 hours" into a Unit Rate?',
  },
  {
    id: 'pre-equations-balance',
    stage: 'middle',
    subjectLabel: 'Algebra Foundations · Grades 6–8 (Tutoring Ready)',
    title: 'Solving 1- & 2-Step Equations',
    threePlainWords: [
      {
        term: 'Variable (x)',
        plainMeaning: 'A mystery box holding one hidden number we want to uncover.',
        everydayExample: 'x + 5 = 12 means "mystery box + 5 weighs 12".',
      },
      {
        term: 'Inverse Operation',
        plainMeaning: 'The exact "undo" button (+ undoes -, × undoes ÷).',
        everydayExample: 'To undo "+ 5", subtract 5.',
      },
      {
        term: 'Balance Scale',
        plainMeaning: 'Whatever you do to the left side of =, do the exact same to the right.',
        everydayExample: 'Take 5 off BOTH sides so the scale never tips.',
      },
    ],
    visualPatternRule: 'PEEL THE ONION IN REVERSE (SADMEP): undo loose + / - outside first, then undo × / ÷ touching x!',
    guidedWarmup: {
      question: 'In 2x + 3 = 11, what is the FIRST calm step to peel away toward x?',
      hint: 'Undo the loose "+ 3" on both sides before dividing by 2.',
      choices: ['Subtract 3 from both sides -> 2x = 8', 'Divide 11 by 3 first', 'Add 2 to 11'],
      correctIndex: 0,
      encouragement: 'Calm and exact! 2x = 8, then dividing both sides by 2 gives x = 4 (check: 2(4)+3 = 11).',
    },
    retentionRecallPrompt: 'Explain why you always check your answer by plugging x back into the original equation.',
  },
  {
    id: 'pre-parables-primary-sources',
    stage: 'middle',
    subjectLabel: 'Humanities · Grades 6–8',
    title: 'Understanding Parables & Primary Sources',
    threePlainWords: [
      {
        term: 'Primary Source',
        plainMeaning: 'An eyewitness record written during the actual time it happened.',
        everydayExample: 'A letter, diary, or ancient scroll from the era itself.',
      },
      {
        term: 'Context',
        plainMeaning: 'Who was speaking, who was listening, and what problem was in the room.',
        everydayExample: 'Jesus told the Good Samaritan in answer to "Who is my neighbor?"',
      },
      {
        term: 'Parable',
        plainMeaning: 'An ordinary everyday picture story carrying one sharp spiritual truth.',
        everydayExample: 'A lost sheep story showing how earnestly God seeks one person.',
      },
    ],
    visualPatternRule: 'ASK THREE QUESTIONS FIRST: (1) Who wrote/spoke this? (2) To whom? (3) What single surprise turns the story?',
    guidedWarmup: {
      question: 'Why does reading the question right BEFORE a parable in the Gospels prevent misunderstandings?',
      hint: 'Context shows what real problem the speaker was answering.',
      choices: [
        'It reveals the exact real-life question the parable was spoken to answer',
        'It lets you skip reading the parable itself',
        'It replaces primary sources with modern guesses',
      ],
      correctIndex: 0,
      encouragement: 'Sharp historical reading! Context locks the main point before we guess.',
    },
    retentionRecallPrompt: 'Name the difference between a primary source and a modern summary.',
  },
];

// ============================================================================
// C. RETENTION SPACED-RECALL LEDGER (SM-2-STYLE DETERMINISTIC)
// ============================================================================

export const RETENTION_LEDGER_KEY = 'pocket-pda-retention-ledger-v1';

export interface RetentionRecord {
  id: string;
  topicId: string;
  topicTitle: string;
  domain: RetentionDomain;
  scorePct: number;
  answeredCount: number;
  masteredAt: number;
  nextReviewAt: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function loadRetentionLedger(): RetentionRecord[] {
  try {
    const raw = localStorage.getItem(RETENTION_LEDGER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RetentionRecord[]) : [];
  } catch {
    return [];
  }
}

export function recordRetentionCheck(input: {
  topicId: string;
  topicTitle: string;
  domain: RetentionDomain;
  scorePct: number;
  answeredCount: number;
}): RetentionRecord {
  const now = Date.now();
  const ledger = loadRetentionLedger();
  const existing = ledger.find(r => r.topicId === input.topicId && r.domain === input.domain);
  const clampedPct = Math.max(0, Math.min(100, Math.round(input.scorePct)));

  // SM-2-style deterministic interval:
  // < 80% -> +1 day; first >= 80% -> +3 days; repeat mastery >= 80% -> +7 days
  let intervalDays = 1;
  if (clampedPct >= 80) {
    intervalDays = existing && existing.scorePct >= 80 ? 7 : 3;
  }

  const nextRecord: RetentionRecord = {
    id: existing?.id ?? `${input.domain}:${input.topicId}`,
    topicId: input.topicId,
    topicTitle: input.topicTitle,
    domain: input.domain,
    scorePct: clampedPct,
    answeredCount: input.answeredCount,
    masteredAt: now,
    nextReviewAt: now + intervalDays * DAY_MS,
  };

  const updated = [nextRecord, ...ledger.filter(r => r.id !== nextRecord.id)].slice(0, 120);
  try {
    localStorage.setItem(RETENTION_LEDGER_KEY, JSON.stringify(updated));
  } catch {}
  return nextRecord;
}

export function getDueRetentionReviews(nowMs: number = Date.now()): RetentionRecord[] {
  return loadRetentionLedger()
    .filter(r => r.nextReviewAt <= nowMs)
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
}

// ============================================================================
// D. NEW HOPE MENTOR & CLASSROOM STORE
// ============================================================================

export const NEW_HOPE_MENTOR_KEY = 'pocket-pda-new-hope-mentor-v1';

export type CheckInTiming = 'Pre-Weekend' | 'Pre-Break' | 'Weekly' | 'Ad-Hoc';

export interface StudentCheckInEntry {
  id: string;
  studentFirstName: string;
  createdAt: number;
  timing: CheckInTiming;
  opening: string;
  investigatingProbingInsight: string;
  recap: string;
  conclusion: string;
  futurePlan: string;
  questionsCommentsConcerns: string;
}

export type UnderlyingNeedKind = 'hungry' | 'tired' | 'frustrated' | 'hurt' | 'confused' | 'outside-event' | 'other';

export interface RestorativePlanEntry {
  id: string;
  studentFirstName: string;
  createdAt: number;
  whatHappened: string;
  underlyingNeed: UnderlyingNeedKind;
  selfCorrectionPlan: string;
  backInLessonConfirmed: boolean;
}

export interface FairCallState {
  roster: string[];
  calledInRound: string[];
  lastCalled?: string;
}

export interface NewHopeMentorStore {
  checkIns: StudentCheckInEntry[];
  restorativePlans: RestorativePlanEntry[];
  fairCall: FairCallState;
}

export interface BibleClassFlowStep {
  readonly stepNumber: number;
  readonly title: string;
  readonly guidance: string;
}

export const INTERACTIVE_BIBLE_CLASS_FLOW: ReadonlyArray<BibleClassFlowStep> = [
  {
    stepNumber: 1,
    title: 'Line Up, Announcements & Instruction',
    guidance: 'Calm eye contact, warm welcome at the door, and one clear expectation before entering.',
  },
  {
    stepNumber: 2,
    title: 'Reminders, Tasks & Questions / Comments / Concerns',
    guidance: 'Check readiness, give brief pre-weekend/pre-break care reminders, and open space for student questions.',
  },
  {
    stepNumber: 3,
    title: 'Direct Prayer + John 1:14 Interactive Hands & Movement',
    guidance: 'Pray directly to God in plain words, then act out "The Word was made flesh and dwelt among us" together.',
  },
  {
    stepNumber: 4,
    title: 'Joyful Song & Movement Break',
    guidance: 'Release wiggly energy with a rhythmic praise song or clap-echo break so minds return refreshed.',
  },
  {
    stepNumber: 5,
    title: 'Flashcard Quiz — Calling On ALL Children',
    guidance: 'Use the Fair-Call Roster so every single child gets a turn to shine before a round repeats.',
  },
];

const DEFAULT_MENTOR_STORE: NewHopeMentorStore = {
  checkIns: [],
  restorativePlans: [],
  fairCall: {
    roster: ['Amara', 'Caleb', 'Cameron', 'Elijah', 'Maya', 'Noah', 'Zoe'],
    calledInRound: [],
  },
};

export function loadNewHopeMentorStore(): NewHopeMentorStore {
  try {
    const raw = localStorage.getItem(NEW_HOPE_MENTOR_KEY);
    if (!raw) return DEFAULT_MENTOR_STORE;
    const parsed = JSON.parse(raw) as Partial<NewHopeMentorStore>;
    return {
      checkIns: Array.isArray(parsed.checkIns) ? parsed.checkIns : [],
      restorativePlans: Array.isArray(parsed.restorativePlans) ? parsed.restorativePlans : [],
      fairCall: {
        roster: Array.isArray(parsed.fairCall?.roster) && parsed.fairCall.roster.length > 0
          ? parsed.fairCall.roster
          : DEFAULT_MENTOR_STORE.fairCall.roster,
        calledInRound: Array.isArray(parsed.fairCall?.calledInRound) ? parsed.fairCall.calledInRound : [],
        lastCalled: parsed.fairCall?.lastCalled,
      },
    };
  } catch {
    return DEFAULT_MENTOR_STORE;
  }
}

export function saveNewHopeMentorStore(store: NewHopeMentorStore): void {
  try {
    localStorage.setItem(NEW_HOPE_MENTOR_KEY, JSON.stringify(store));
  } catch {}
}

/**
 * Pure deterministic fair-call picker ("Call On All Children"):
 * Calls every student in roster order once before resetting calledInRound.
 */
export function pickNextFairChild(state: FairCallState): { nextChild: string | null; nextState: FairCallState; roundReset: boolean } {
  const cleanRoster = state.roster.map(s => s.trim()).filter(Boolean);
  if (cleanRoster.length === 0) {
    return {
      nextChild: null,
      nextState: { roster: [], calledInRound: [], lastCalled: undefined },
      roundReset: false,
    };
  }

  let alreadyCalled = state.calledInRound.filter(name => cleanRoster.includes(name));
  let uncalled = cleanRoster.filter(name => !alreadyCalled.includes(name));
  let roundReset = false;

  if (uncalled.length === 0) {
    alreadyCalled = [];
    uncalled = cleanRoster;
    roundReset = true;
  }

  // Pick deterministically based on round progress so every child in the roster is reached evenly
  const pickIndex = alreadyCalled.length % uncalled.length;
  const nextChild = uncalled[pickIndex];

  return {
    nextChild,
    nextState: {
      roster: cleanRoster,
      calledInRound: [...alreadyCalled, nextChild],
      lastCalled: nextChild,
    },
    roundReset,
  };
}
