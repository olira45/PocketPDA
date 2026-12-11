import type { EducationStage } from './pda-db';

export type SubjectId = 'math' | 'english' | 'history' | 'science' | 'philosophy' | 'religion' | 'music' | 'art';

export interface SubjectResource {
  title: string;
  provider: string;
  url: string;
  summary: string;
}

export interface OfflineQuickCard {
  term: string;
  summary: string;
  example: string;
}

export interface SubjectStageProfile {
  title: string;
  shortTitle: string;
  tagline: string;
  topics: string[];
  starterGuide: string;
  prompts: string[];
  resources: SubjectResource[];
  offlineCards?: OfflineQuickCard[];
  useCollegePrimer?: boolean;
}

export interface SubjectCenter {
  id: SubjectId;
  title: string;
  shortTitle: string;
  tagline: string;
  color: string;
  tagSlug: string;
  topics: string[];
  starterGuide: string;
  prompts: string[];
  resources: SubjectResource[];
}

export interface ResolvedSubjectCenter extends SubjectCenter {
  stage: EducationStage;
  offlineCards: OfflineQuickCard[];
  useCollegePrimer: boolean;
}

const SUBJECT_META: Record<SubjectId, { color: string; tagSlug: string }> = {
  math: { color: '#3d6d7a', tagSlug: 'math' },
  english: { color: '#8c6d46', tagSlug: 'english' },
  history: { color: '#6b4f70', tagSlug: 'history' },
  science: { color: '#45695a', tagSlug: 'science' },
  philosophy: { color: '#576075', tagSlug: 'philosophy' },
  religion: { color: '#a66854', tagSlug: 'religion' },
  music: { color: '#9a5b25', tagSlug: 'music' },
  art: { color: '#8b4566', tagSlug: 'art' },
};

export const SUBJECT_ORDER: ReadonlyArray<SubjectId> = [
  'math',
  'english',
  'history',
  'science',
  'philosophy',
  'religion',
  'music',
  'art',
];

export const STAGE_SUBJECT_BLUEPRINTS: Record<EducationStage, Partial<Record<SubjectId, SubjectStageProfile>>> = {
  elementary: {
    math: {
      title: 'Math Adventures',
      shortTitle: 'Math',
      tagline: 'Counting, Place Value, Addition, Multiplication Facts & Pizza-Slice Fractions',
      topics: [
        'Counting & Place Value',
        'Addition & Subtraction',
        'Multiplication & Division Facts',
        'Pizza-Slice Fractions',
        'Shapes & Measurement',
      ],
      starterGuide:
        'Draw pictures, count on fingers or blocks, and picture fractions like slices of a shared pizza. One small step at a time builds math confidence.',
      prompts: [
        'Explain fractions using pizza slices and give me 3 fun practice problems.',
        'Quiz me on multiplication facts with friendly hints if I get stuck.',
        'Help me solve a word problem about coins, time, or measuring a room.',
      ],
      resources: [
        { title: 'Khan Academy Early Math & Elementary', provider: 'Khan Academy', url: 'https://www.khanacademy.org/math/cc-third-grade-math', summary: 'Free kid-friendly math videos and step-by-step practice for K–5.' },
        { title: 'PBS LearningMedia Elementary Math', provider: 'PBS LearningMedia', url: 'https://www.pbslearningmedia.org/subjects/mathematics/', summary: 'Short visual math lessons and fun everyday number activities.' },
        { title: 'CK-12 Elementary Math', provider: 'CK-12', url: 'https://www.ck12.org/elementary-math/', summary: 'Free interactive practice for addition, fractions, and shapes.' },
        { title: 'PhET Elementary Math Explorations', provider: 'PhET', url: 'https://phet.colorado.edu/en/simulations/filter?subjects=math&levels=elementary-school', summary: 'Hands-on visual fraction builders and number line games.' },
      ],
      offlineCards: [
        { term: 'Place Value (Ones, Tens, Hundreds)', summary: 'Each digit shows how many groups of 1, 10, or 100 you have.', example: '342 = 3 hundreds + 4 tens + 2 ones' },
        { term: 'Pizza-Slice Fractions', summary: 'The bottom number tells how many equal slices make a whole; the top tells how many slices you have.', example: '3/4 means 3 slices out of 4 equal slices' },
        { term: 'Multiplication as Equal Groups', summary: 'Multiplying is a fast way to add the same group over and over.', example: '4 x 3 = 3 + 3 + 3 + 3 = 12' },
        { term: 'Perimeter vs. Area', summary: 'Perimeter is the fence around the outside; area is the squares covering the inside.', example: 'A 3 by 4 rug has perimeter 14 and area 12' },
      ],
    },
    english: {
      title: 'Reading & Writing',
      shortTitle: 'Reading',
      tagline: 'Phonics, Sight Words, Story Reading, Complete Sentences & Writing Your Own Story',
      topics: [
        'Phonics & Sight Words',
        'Reading Stories Aloud',
        'Building Complete Sentences',
        'Everyday Spelling',
        'Writing Your Own Story',
      ],
      starterGuide:
        'Read aloud slowly, sound out tricky words chunk by chunk, and ask: Who is in the story, what happened first, and how did it end?',
      prompts: [
        'Give me 5 fun sight words or spelling words and use each in a short sentence.',
        'Help me brainstorm a short story with a beginning, middle, and ending.',
        'Check if my sentence has a capital letter, a clear action word, and a period.',
      ],
      resources: [
        { title: 'Storyline Online Read-Alouds', provider: 'Storyline Online', url: 'https://storylineonline.net/', summary: 'Free illustrated children’s stories read aloud with expression.' },
        { title: 'ReadWorks K–5 Reading Passages', provider: 'ReadWorks', url: 'https://www.readworks.org/', summary: 'Free grade-level stories and comprehension questions for kids.' },
        { title: 'PBS LearningMedia Reading & Language', provider: 'PBS LearningMedia', url: 'https://www.pbslearningmedia.org/subjects/english-language-arts-and-literacy/', summary: 'Phonics, storytelling, and early writing videos.' },
        { title: 'Khan Academy Kids & Grammar Basics', provider: 'Khan Academy', url: 'https://www.khanacademy.org/humanities/grammar', summary: 'Simple, bite-sized practice with nouns, verbs, and sentences.' },
      ],
      offlineCards: [
        { term: 'Complete Sentence Checklist', summary: 'Every sentence starts with a capital letter, names who/what, tells what happened, and ends with . ! or ?', example: 'The brown puppy jumped over the log.' },
        { term: 'Nouns, Verbs & Adjectives', summary: 'Nouns name people/places/things; verbs show action; adjectives describe.', example: 'The tiny (adj) frog (noun) leaped (verb).' },
        { term: 'Story Map (Beginning, Middle, End)', summary: 'Good stories introduce characters, show a problem, and show how it gets solved.', example: 'Lost kite -> windy search -> found in the oak tree' },
        { term: 'Reading Clues', summary: 'When a word is new, look at the sentence around it to guess its meaning.', example: 'The "gigantic" elephant barely fit through the gate.' },
      ],
    },
    history: {
      title: 'Community, Maps & History',
      shortTitle: 'History & Maps',
      tagline: 'Family & Community Helpers, Maps & Continents, Fairness, Inventors & U.S. Symbols',
      topics: [
        'Family & Community Helpers',
        'Maps & Continents',
        'Fairness & Good Citizenship',
        'Inventors & Explorers',
        'U.S. Symbols',
      ],
      starterGuide:
        'History is the true story of real people helping their neighbors, exploring new places, and solving everyday problems.',
      prompts: [
        'Teach me the 7 continents and 5 oceans with an easy memory trick.',
        'Tell me a short kid-friendly story about a famous inventor or community helper.',
        'Give me 3 everyday examples of being a fair and helpful citizen.',
      ],
      resources: [
        { title: 'PBS LearningMedia Social Studies K–5', provider: 'PBS LearningMedia', url: 'https://www.pbslearningmedia.org/subjects/social-studies/', summary: 'Stories about communities, maps, civics, and American history.' },
        { title: 'National Geographic Education K–5', provider: 'NatGeo Education', url: 'https://education.nationalgeographic.org/', summary: 'Colorful maps, continents, landforms, and world cultures.' },
        { title: 'Smithsonian Learning Lab', provider: 'Smithsonian', url: 'https://learninglab.si.edu/', summary: 'Real museum pictures of U.S. symbols, inventions, and heritage.' },
        { title: 'ReadWorks Social Studies Stories', provider: 'ReadWorks', url: 'https://www.readworks.org/', summary: 'Short nonfiction passages about heroes, holidays, and geography.' },
      ],
      offlineCards: [
        { term: 'Compass Rose (N, E, S, W)', summary: 'North, East, South, West help us read any map cleanly.', example: 'Never Eat Soggy Waffles!' },
        { term: 'The 7 Continents', summary: 'Large landmasses on Earth: North America, South America, Europe, Africa, Asia, Australia, Antarctica.', example: 'Find your home continent first on a globe.' },
        { term: 'Community Helpers', summary: 'Teachers, firefighters, nurses, librarians, and sanitation workers keep neighborhoods safe and clean.', example: 'Thank a helper in your town this week.' },
        { term: 'Good Citizenship', summary: 'Taking turns, telling the truth, caring for shared spaces, and helping someone left out.', example: 'Picking up litter at the park.' },
      ],
    },
    science: {
      title: 'Science & Discovery',
      shortTitle: 'Science',
      tagline: 'Weather & Seasons, Plants & Habitats, Solids/Liquids/Gases, Solar System & Curiosity Labs',
      topics: [
        'Weather & Seasons',
        'Plants & Animal Habitats',
        'Solids, Liquids & Gases',
        'Our Solar System',
        'Curiosity Labs (Observe & Test)',
      ],
      starterGuide:
        'Be a curious observer: look closely, guess what might happen, try a safe test, and write down what you notice.',
      prompts: [
        'Explain solids, liquids, and gases using ice, water, and steam.',
        'Teach me the 8 planets in order from the Sun with a fun memory sentence.',
        'Suggest a safe kitchen or backyard science observation I can do today.',
      ],
      resources: [
        { title: 'PBS LearningMedia Elementary Science', provider: 'PBS LearningMedia', url: 'https://www.pbslearningmedia.org/subjects/science/', summary: 'Short videos on weather, animals, space, and simple experiments.' },
        { title: 'National Geographic Education Science', provider: 'NatGeo Education', url: 'https://education.nationalgeographic.org/', summary: 'Habitats, ecosystems, weather, and Earth discoveries.' },
        { title: 'Smithsonian Learning Lab Science', provider: 'Smithsonian', url: 'https://learninglab.si.edu/', summary: 'Hands-on collections of fossils, planets, and plants.' },
        { title: 'PhET Elementary Science Sims', provider: 'PhET', url: 'https://phet.colorado.edu/en/simulations/filter?levels=elementary-school', summary: 'Interactive states of matter, circuits, and balance labs.' },
      ],
      offlineCards: [
        { term: 'Solids, Liquids & Gases', summary: 'Solids keep their shape, liquids pour and fit their cup, and gases spread out in the air.', example: 'Ice cube -> melted water -> warm steam' },
        { term: 'What Plants Need', summary: 'Plants use sunlight, water, air, and soil to grow strong roots and leaves.', example: 'A sunny windowsill sprout' },
        { term: 'The Water Cycle', summary: 'Sun warms water up into clouds (evaporation), clouds cool into rain (condensation & precipitation).', example: 'Puddles drying up after rain' },
        { term: 'Our 8 Planets', summary: 'Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune orbit the Sun.', example: 'Earth is the 3rd planet from the Sun.' },
      ],
    },
    philosophy: {
      title: 'Thinking & Kindness',
      shortTitle: 'Kindness',
      tagline: 'Fair vs. Unfair, Telling the Truth, Listening First, Good Why Questions & Friendship',
      topics: [
        'Fair vs. Unfair',
        'Telling the Truth',
        'Listening First',
        'Asking Good Why Questions',
        'Being a Good Friend',
      ],
      starterGuide:
        'Wise thinking starts with slowing down, listening carefully to others, and asking: Is this true, is this fair, and is this kind?',
      prompts: [
        'Give me a kid-friendly story about fair vs. unfair and let me decide what is right.',
        'How can I be a good listener when a friend is upset?',
        'Help me practice asking thoughtful "why" questions politely.',
      ],
      resources: [
        { title: 'PBS LearningMedia Character & Thinking', provider: 'PBS LearningMedia', url: 'https://www.pbslearningmedia.org/subjects/preschool/social-and-emotional-development/', summary: 'Stories about fairness, honesty, empathy, and teamwork.' },
        { title: 'Storyline Online Kindness Stories', provider: 'Storyline Online', url: 'https://storylineonline.net/', summary: 'Classic read-aloud stories that spark talks about friendship and courage.' },
        { title: 'ReadWorks Character & Community Stories', provider: 'ReadWorks', url: 'https://www.readworks.org/', summary: 'Short tales illustrating honesty, patience, and helping others.' },
        { title: 'Smithsonian Learning Lab Citizenship', provider: 'Smithsonian', url: 'https://learninglab.si.edu/', summary: 'Visual storytelling prompts on kindness and fairness.' },
      ],
      offlineCards: [
        { term: 'Pause Before Speaking', summary: 'Take one calm breath and check: Is it true? Is it kind? Is it helpful?', example: 'Choosing encouraging words during a game.' },
        { term: 'Fair vs. Equal', summary: 'Fair means making sure everyone has what they need to join in safely and happily.', example: 'Giving a shorter friend a step stool to see over the fence.' },
        { term: 'Honesty Builds Trust', summary: 'Telling the truth—even when you made a mistake—shows real courage.', example: 'Admitting you spilled juice and helping wipe it up.' },
        { term: 'Listening First', summary: 'Look at the speaker, wait until they finish, and repeat back what you heard.', example: 'Hearing a friend’s side of the story before judging.' },
      ],
    },
    religion: {
      title: 'Bible Stories & The Golden Rule',
      shortTitle: 'Bible Stories',
      tagline: 'Creation & Thankfulness, Noah/Moses/David, Jesus’s Kindness & Simple Direct Prayer',
      topics: [
        'Creation & Thankfulness',
        'Stories of Faith (Noah, Moses, David)',
        'Jesus’s Kindness & Parables',
        'Loving Your Neighbor',
        'Simple Direct Prayer to God',
      ],
      starterGuide:
        'God loves you and listens whenever you talk to Him in your own plain words. Read one short Bible story and think of one kind thing to do today.',
      prompts: [
        'Tell me the story of the Good Samaritan in simple words and what it teaches about loving our neighbor.',
        'Share a short story about David or Noah and what it means to trust God.',
        'Help me write a short, thankful prayer directly to God for my family and school.',
      ],
      resources: [
        { title: 'BibleProject Visual Overviews', provider: 'BibleProject', url: 'https://bibleproject.com/', summary: 'Clear, colorful Bible story summaries and themes.' },
        { title: 'PBS LearningMedia World Stories & Values', provider: 'PBS LearningMedia', url: 'https://www.pbslearningmedia.org/', summary: 'Family-friendly stories of gratitude, kindness, and service.' },
        { title: 'ReadWorks Gratitude & Helping Stories', provider: 'ReadWorks', url: 'https://www.readworks.org/', summary: 'Reading passages on thankfulness and caring for neighbors.' },
        { title: 'BibleGateway Passage Reader', provider: 'BibleGateway', url: 'https://www.biblegateway.com/', summary: 'Read Psalms, Proverbs, and the Gospels aloud together.' },
      ],
      offlineCards: [
        { term: 'The Golden Rule (Luke 6:31)', summary: 'Treat other people the same kind way you want them to treat you.', example: 'Inviting someone sitting alone to join your table.' },
        { term: 'Creation & Thankfulness (Psalm 139:14)', summary: 'God made the world and made each person wonderfully; thank Him each morning.', example: 'Naming 3 things you are thankful for today.' },
        { term: 'Jesus’s Parables', summary: 'Short everyday stories Jesus told—like the Good Samaritan and the Lost Sheep—to show God’s love.', example: 'Helping someone in need even when it takes extra time.' },
        { term: 'Simple Direct Prayer to God', summary: 'Talk straight to God in your own words: Thank You, Sorry, Please Help, and Amen.', example: 'Lord God, thank You for today. Help me be kind and brave. Amen.' },
      ],
    },
  },

  middle_school: {
    math: {
      title: 'Middle School Math',
      shortTitle: 'Math',
      tagline: 'Pre-Algebra, Ratios & Proportions, Percentages, Geometry & Data Statistics',
      topics: [
        'Pre-Algebra & Solving for x',
        'Ratios, Rates & Proportions',
        'Percentages, Tax & Discounts',
        'Geometry: Angles, Area & Volume',
        'Data Plots, Mean, Median & Range',
      ],
      starterGuide:
        'Write down every step neatly line by line instead of doing everything in your head. Check your answer by plugging it back into the original problem.',
      prompts: [
        'Walk me through a 2-step pre-algebra equation and let me try the next one.',
        'Explain ratios and percentages using a real-world store discount or recipe example.',
        'Quiz me on finding area, perimeter, and volume of common 3D shapes.',
      ],
      resources: [
        { title: 'Khan Academy Grades 6–8 Math', provider: 'Khan Academy', url: 'https://www.khanacademy.org/math/pre-algebra', summary: 'Free step-by-step Pre-Algebra, ratios, and geometry lessons.' },
        { title: 'CK-12 Middle School Math', provider: 'CK-12', url: 'https://www.ck12.org/c/middle-school-math/', summary: 'Interactive FlexBooks and adaptive middle school practice.' },
        { title: 'PBS LearningMedia Middle Math', provider: 'PBS LearningMedia', url: 'https://www.pbslearningmedia.org/subjects/mathematics/', summary: 'Visual lessons connecting math to sports, design, and budgets.' },
        { title: 'PhET Middle School Math Sims', provider: 'PhET', url: 'https://phet.colorado.edu/en/simulations/filter?subjects=math&levels=middle-school', summary: 'Interactive equation balance, ratios, and graphing explorations.' },
      ],
      offlineCards: [
        { term: 'Order of Operations (PEMDAS)', summary: 'Parentheses, Exponents, Multiply/Divide (left to right), Add/Subtract (left to right).', example: '2 + 3 x 4 = 2 + 12 = 14' },
        { term: 'Ratios & Proportions', summary: 'A proportion says two ratios are equal; scale both numbers by the same factor.', example: '2 cups flour : 3 eggs = 4 cups : 6 eggs' },
        { term: 'Solving for x', summary: 'Keep both sides of the equals sign balanced by undoing operations in reverse.', example: '3x + 4 = 19 -> 3x = 15 -> x = 5' },
        { term: 'Mean, Median & Mode', summary: 'Mean is the average; median is the middle value when sorted; mode appears most often.', example: 'For [2, 4, 4, 8, 12]: mean 6, median 4, mode 4' },
      ],
    },
    english: {
      title: 'English Language Arts',
      shortTitle: 'English',
      tagline: 'Multi-Paragraph Writing, Reading Comprehension, Text Evidence & Clear Grammar',
      topics: [
        'Multi-Paragraph Essay Structure',
        'Reading Comprehension & Theme',
        'Using Text Evidence & Quotes',
        'Vocabulary & Context Clues',
        'Grammar, Punctuation & Revision',
      ],
      starterGuide:
        'Start every paragraph with one clear main point, back it up with a specific detail from the text, and read your draft aloud to catch run-on sentences.',
      prompts: [
        'Help me outline a 5-paragraph essay with a clear topic sentence for each body paragraph.',
        'Show me how to find the central theme of a short story using clues from the characters.',
        'Quiz me on fixing comma splices, run-on sentences, and commonly confused words.',
      ],
      resources: [
        { title: 'CommonLit Grades 6–8 Library', provider: 'CommonLit', url: 'https://www.commonlit.org/', summary: 'Free short stories, poems, and reading comprehension guides.' },
        { title: 'ReadWorks Middle School Passages', provider: 'ReadWorks', url: 'https://www.readworks.org/', summary: 'Grade-matched fiction and nonfiction reading sets.' },
        { title: 'Khan Academy Middle School ELA', provider: 'Khan Academy', url: 'https://www.khanacademy.org/ela', summary: 'Reading comprehension, vocabulary, and grammar practice.' },
        { title: 'PBS LearningMedia Middle ELA', provider: 'PBS LearningMedia', url: 'https://www.pbslearningmedia.org/subjects/english-language-arts-and-literacy/', summary: 'Writing workshops and literary analysis clips.' },
      ],
      offlineCards: [
        { term: 'Topic Sentence + Evidence + Explain', summary: 'State your point, give a short proof from the reading, and explain why it matters.', example: 'Claim -> Quote -> Connection' },
        { term: 'Theme vs. Plot', summary: 'Plot is what happens in the story; theme is the deeper life lesson it reveals.', example: 'Plot: two rivals team up -> Theme: teamwork overcomes pride' },
        { term: 'Active Verbs', summary: 'Swap weak verbs for sharp action words to make writing come alive.', example: '"She sprinted" instead of "She went really fast"' },
        { term: 'Transition Bridges', summary: 'Words like "However," "Because," and "For example" guide your reader smoothly.', example: 'Link ideas between paragraphs clearly.' },
      ],
    },
    history: {
      title: 'History & Civics',
      shortTitle: 'History & Civics',
      tagline: 'Ancient Worlds, U.S. Constitution Basics, Geography & Primary Clues',
      topics: [
        'Ancient Civilizations & Empires',
        'World Geography & Trade Routes',
        'U.S. Constitution & Three Branches',
        'Civic Rights & Responsibilities',
        'Reading Historical Primary Clues',
      ],
      starterGuide:
        'Connect cause and effect: whenever you learn a date or event, ask why people made that choice and what changed afterward.',
      prompts: [
        'Explain the 3 branches of U.S. government and how checks and balances work simply.',
        'Compare two ancient civilizations (like Mesopotamia, Egypt, Greece, or Rome) in plain terms.',
        'Give me 3 detective questions to ask when reading an old historical letter or map.',
      ],
      resources: [
        { title: 'PBS LearningMedia Middle Social Studies', provider: 'PBS LearningMedia', url: 'https://www.pbslearningmedia.org/subjects/social-studies/', summary: 'Ancient history, U.S. Constitution, and civic engagement lessons.' },
        { title: 'Smithsonian Learning Lab History', provider: 'Smithsonian', url: 'https://learninglab.si.edu/', summary: 'Artifacts, timelines, and primary source collections.' },
        { title: 'National Geographic Education Geography', provider: 'NatGeo Education', url: 'https://education.nationalgeographic.org/', summary: 'Interactive world geography, migrations, and civilizations.' },
        { title: 'Khan Academy U.S. Civics & World History', provider: 'Khan Academy', url: 'https://www.khanacademy.org/humanities', summary: 'Clear narrative overviews and quick review quizzes.' },
      ],
      offlineCards: [
        { term: 'Three Branches of Government', summary: 'Legislative makes laws, Executive carries them out, Judicial interprets them.', example: 'Checks and balances stop any one branch from taking over.' },
        { term: 'Primary vs. Secondary Clues', summary: 'A primary source is from someone who was there; a secondary source is written later.', example: 'A soldier’s diary vs. a modern textbook' },
        { term: 'Cause & Effect Chains', summary: 'Big historical changes usually grow from geography, trade, ideas, and leadership together.', example: 'Rivers -> farming -> cities -> written laws' },
        { term: 'Civic Responsibility', summary: 'Informed citizens listen respectfully, verify facts, serve their community, and uphold fair rules.', example: 'Learning how local town councils work.' },
      ],
    },
    science: {
      title: 'Middle School Science',
      shortTitle: 'Science',
      tagline: 'Earth, Life & Physical Science, Lab Steps, Cells, Forces & Ecosystems',
      topics: [
        'Scientific Method & Lab Steps',
        'Life Science: Cells & Ecosystems',
        'Earth Science: Plate Tectonics & Climate',
        'Physical Science: Forces, Energy & Waves',
        'Atoms, Mixtures & Physical vs. Chemical Change',
      ],
      starterGuide:
        'In every lab, change only ONE variable at a time so you know for sure what caused your result, and always label your measurement units.',
      prompts: [
        'Walk me through independent, dependent, and controlled variables using a plant growth lab.',
        'Compare plant cells and animal cells using an easy city or factory analogy.',
        'Quiz me on kinetic vs. potential energy and physical vs. chemical changes.',
      ],
      resources: [
        { title: 'CK-12 Middle School Science', provider: 'CK-12', url: 'https://www.ck12.org/science/', summary: 'Free Earth, Life, and Physical Science FlexBooks and quizzes.' },
        { title: 'PhET Interactive Science Sims', provider: 'PhET', url: 'https://phet.colorado.edu/en/simulations/filter?levels=middle-school', summary: 'Hands-on force, circuit, wave, and molecule simulations.' },
        { title: 'National Geographic Education Science', provider: 'NatGeo Education', url: 'https://education.nationalgeographic.org/', summary: 'Ecosystems, geology, weather systems, and conservation.' },
        { title: 'PBS LearningMedia Middle Science', provider: 'PBS LearningMedia', url: 'https://www.pbslearningmedia.org/subjects/science/', summary: 'Lab demos and clear visual explanations for grades 6–8.' },
      ],
      offlineCards: [
        { term: 'Fair Test (Variables)', summary: 'Independent = what you change; Dependent = what you measure; Controlled = what stays the same.', example: 'Testing ramp height on toy car distance.' },
        { term: 'Cells: Building Blocks of Life', summary: 'Nucleus directs the cell; mitochondria release energy; plant cells add a cell wall and chloroplasts.', example: 'A leaf cell turns sunlight into food.' },
        { term: 'Potential vs. Kinetic Energy', summary: 'Potential energy is stored (top of a hill); kinetic energy is motion (rolling downhill).', example: 'A stretched rubber band snapping forward.' },
        { term: 'Physical vs. Chemical Change', summary: 'Physical changes keep the same substance (melting ice); chemical changes make a new substance (rust or baking).', example: 'Tearing paper vs. burning wood.' },
      ],
    },
    philosophy: {
      title: 'Everyday Logic & Character',
      shortTitle: 'Logic & Ethics',
      tagline: 'Everyday Logic, Standing Up for What’s Right, Spotting Unfair Arguments & Habits',
      topics: [
        'Everyday Logic & Strong Reasons',
        'Standing Up for What’s Right',
        'Spotting Unfair Arguments & Peer Pressure',
        'Empathy & Seeing Another Perspective',
        'Building Good Daily Habits',
      ],
      starterGuide:
        'Before agreeing with a loud opinion, ask two calm questions: What is the real evidence, and how does this choice treat the people affected?',
      prompts: [
        'Give me 3 everyday examples of unfair arguments (like bandwagon or name-calling) and how to spot them.',
        'Walk through a tough middle-school friendship dilemma using fairness and courage.',
        'How do small 1% daily habits shape our character over a school year?',
      ],
      resources: [
        { title: 'CommonLit Ethics & Character Discussions', provider: 'CommonLit', url: 'https://www.commonlit.org/', summary: 'Thought-provoking stories about integrity, justice, and courage.' },
        { title: 'PBS LearningMedia Civics & Reasoning', provider: 'PBS LearningMedia', url: 'https://www.pbslearningmedia.org/', summary: 'Media literacy, fair debate, and decision-making lessons.' },
        { title: 'Smithsonian Learning Lab Inquiry', provider: 'Smithsonian', url: 'https://learninglab.si.edu/', summary: 'Visual thinking routines for careful questioning.' },
        { title: 'Khan Academy Critical Thinking', provider: 'Khan Academy', url: 'https://www.khanacademy.org/', summary: 'Clear foundations for analyzing claims and evidence.' },
      ],
      offlineCards: [
        { term: 'Reason vs. Feeling', summary: 'Feelings tell us something matters; calm reasoning helps us choose the wisest action.', example: 'Cooling off before replying to a rumor.' },
        { term: 'Bandwagon Trap', summary: '"Everyone is doing it" is never proof that something is true or right.', example: 'Standing firm when a group teases someone.' },
        { term: 'Four Steady Habits', summary: 'Wisdom (choosing well), Fairness, Courage, and Self-Control build strong character.', example: 'Finishing homework before games.' },
        { term: 'Fair Debate Rule', summary: 'Disagree with the idea respectfully without attacking the person.', example: 'Saying "I see it differently because..."' },
      ],
    },
    religion: {
      title: 'World Faiths & Gospel Teachings',
      shortTitle: 'Faith & Gospels',
      tagline: 'Respectful World Faiths Overview, Gospel Teachings of Jesus & Living Out Neighbor-Love',
      topics: [
        'World Faiths Overview (Respectful Study)',
        'Old Testament Covenants & Prophets',
        'Gospel Teachings & Parables of Jesus',
        'Serving Neighbors with Humility',
        'Direct-to-God Prayer & Gratitude',
      ],
      starterGuide:
        'Study the Bible in its full story context and learn about other world traditions with genuine respect, clarity, and kindness.',
      prompts: [
        'Explain Jesus’s Sermon on the Mount beatitudes in clear everyday language for grades 6–8.',
        'Give a respectful overview of the major beliefs and practices of world religions for class.',
        'How do Old Testament prophets like Micah 6:8 connect to Jesus’s teachings?',
      ],
      resources: [
        { title: 'BibleProject Study Videos & Guides', provider: 'BibleProject', url: 'https://bibleproject.com/', summary: 'Clear visual breakdowns of every Bible book and theme.' },
        { title: 'PBS LearningMedia World Religions', provider: 'PBS LearningMedia', url: 'https://www.pbslearningmedia.org/', summary: 'Respectful middle-school introductions to global traditions.' },
        { title: 'Smithsonian World Cultures Archive', provider: 'Smithsonian', url: 'https://learninglab.si.edu/', summary: 'Historical art, manuscripts, and cultural heritage.' },
        { title: 'BibleHub Study & Cross-References', provider: 'BibleHub', url: 'https://biblehub.com/', summary: 'Compare verses and check historical context cleanly.' },
      ],
      offlineCards: [
        { term: 'Micah 6:8 Core Principle', summary: 'Act justly, love mercy, and walk humbly with God.', example: 'Standing up for fairness while staying humble.' },
        { term: 'The Two Greatest Commands', summary: 'Love God wholeheartedly and love your neighbor as yourself (Matthew 22:37–39).', example: 'Putting faith into helpful daily action.' },
        { term: 'Respectful Comparative Study', summary: 'Understand what each tradition actually teaches in its own words while staying grounded in truth and kindness.', example: 'Listening carefully in world history class.' },
        { term: 'Direct-to-God Prayer Rhythm', summary: 'Short daily moments of gratitude, honesty, and asking God for wisdom before classes or decisions.', example: 'A 30-second morning prayer before school.' },
      ],
    },
  },

  high_school: {
    math: {
      title: 'High School Mathematics',
      shortTitle: 'Math',
      tagline: 'Algebra I & II, Geometry Proofs, Trigonometry, Precalculus & Statistics',
      topics: [
        'Algebra I & II: Functions & Quadratics',
        'Euclidean Geometry & Proofs',
        'Trigonometry & Unit Circle',
        'Precalculus & Limits Intro',
        'Probability & Statistical Reasoning',
      ],
      starterGuide:
        'Connect equations, graphs, and tables together—seeing a function visually catches sign errors and domain restrictions immediately.',
      prompts: [
        'Walk me through solving and graphing a quadratic equation using factoring and the quadratic formula.',
        'Explain the unit circle and sin/cos/tan relationships simply.',
        'Give me 3 practice questions on probability, normal distributions, or geometric proofs.',
      ],
      resources: [
        { title: 'Khan Academy High School Math', provider: 'Khan Academy', url: 'https://www.khanacademy.org/math', summary: 'Complete Algebra, Geometry, Trigonometry, Precalc & AP Stats.' },
        { title: 'OpenStax High School Math Textbooks', provider: 'OpenStax', url: 'https://openstax.org/subjects/high-school', summary: 'Free peer-reviewed Algebra, Precalculus, and Statistics textbooks.' },
        { title: 'CK-12 High School Math', provider: 'CK-12', url: 'https://www.ck12.org/math/', summary: 'Interactive concept reviews and worked problem sets.' },
        { title: 'PhET High School Math Sims', provider: 'PhET', url: 'https://phet.colorado.edu/en/simulations/filter?subjects=math&levels=high-school', summary: 'Interactive graphing, vectors, and probability labs.' },
      ],
      offlineCards: [
        { term: 'Slope-Intercept & Quadratic Forms', summary: 'Linear y = mx + b tracks constant rate; quadratic ax^2 + bx + c models curved parabolas.', example: 'Vertex at x = -b / (2a)' },
        { term: 'Right-Triangle Trig (SOH-CAH-TOA)', summary: 'sin = Opp/Hyp, cos = Adj/Hyp, tan = Opp/Adj; extends cleanly to the unit circle.', example: 'sin(30°) = 1/2, cos(60°) = 1/2' },
        { term: 'Geometric Proof Structure', summary: 'List Givens, state each deduction with a theorem/postulate reason, and arrive at the target claim.', example: 'SAS / ASA triangle congruence' },
        { term: 'Correlation vs. Causation', summary: 'A high r-value shows association, not automatic cause without controlled study.', example: 'Ice cream sales & sunburns share summer heat' },
      ],
    },
    english: {
      title: 'High School English & Literature',
      shortTitle: 'English',
      tagline: 'Thesis Essays, Literary Evidence, Persuasive Rhetoric & Citation Craft',
      topics: [
        'Arguable Thesis & Counterarguments',
        'Literary Evidence, Motifs & Symbolism',
        'Rhetoric: Ethos, Pathos & Logos',
        'Classic & World Literature Analysis',
        'Research Papers & MLA/APA Citations',
      ],
      starterGuide:
        'Avoid plot summary: make a debatable claim, weave in short embedded quotes, and analyze the author’s exact word choices and tone.',
      prompts: [
        'Help me sharpen my essay thesis so it is specific, debatable, and includes a counter-angle.',
        'Show me how to analyze ethos, pathos, and logos in a famous historical speech.',
        'Give me a close-reading checklist for poetry and classic novels.',
      ],
      resources: [
        { title: 'CommonLit High School Texts', provider: 'CommonLit', url: 'https://www.commonlit.org/', summary: 'Curated literature, speeches, and analytical reading guides for 9–12.' },
        { title: 'Purdue OWL High School & MLA/APA', provider: 'Purdue OWL', url: 'https://owl.purdue.edu/owl/purdue_owl.html', summary: 'Clear guides for thesis statements, essays, and citations.' },
        { title: 'Project Gutenberg Classics', provider: 'Project Gutenberg', url: 'https://www.gutenberg.org/', summary: 'Free full texts of classic plays, novels, and essays.' },
        { title: 'OpenStax Writing Guide', provider: 'OpenStax', url: 'https://openstax.org/details/books/writing-guide', summary: 'Structured composition, rhetoric, and revision frameworks.' },
      ],
      offlineCards: [
        { term: 'ICE Quote Integration', summary: 'Introduce context, Cite a short exact phrase, Explain how the language proves your thesis.', example: 'Avoid dropping standalone "floating" quotes.' },
        { term: 'Ethos, Pathos, Logos', summary: 'Ethos = speaker credibility; Pathos = shared emotion/values; Logos = logical evidence.', example: 'Strong civic speeches balance all three.' },
        { term: 'Debatable Thesis Test', summary: 'If nobody could reasonably disagree with your thesis, it is a summary fact—push deeper into "why" or "how."', example: 'Argue how setting exposes character conflict.' },
        { term: 'Active Revision Pass', summary: 'Cut filler words ("very," "really," "in order to") and read paragraphs aloud for smooth rhythm.', example: 'Clear prose beats inflated vocabulary.' },
      ],
    },
    history: {
      title: 'History & Government',
      shortTitle: 'History & Gov',
      tagline: 'World & U.S. History, Constitutional Government, Primary Sources & Civic Peace',
      topics: [
        'World History Turning Points',
        'U.S. History & Primary Source Analysis',
        'Constitutional Law & Federalism',
        'Economics & Civic Institutions',
        'Diplomacy, Human Rights & Peacemaking',
      ],
      starterGuide:
        'Test every primary document with SOAPS (Speaker, Occasion, Audience, Purpose, Significance) and cross-check multiple accounts before drawing conclusions.',
      prompts: [
        'Walk me through a DBQ / primary-source analysis step by step.',
        'Explain federalism, separation of powers, and landmark constitutional debates clearly.',
        'Quiz me on major causes and consequences in World or U.S. History.',
      ],
      resources: [
        { title: 'OpenStax U.S. History & American Government', provider: 'OpenStax', url: 'https://openstax.org/subjects/high-school', summary: 'Free full AP/High School History and Government textbooks.' },
        { title: 'Smithsonian Learning Lab Primary Sources', provider: 'Smithsonian', url: 'https://learninglab.si.edu/', summary: 'Curated historical documents, photographs, and museum artifacts.' },
        { title: 'National Geographic Education World History', provider: 'NatGeo Education', url: 'https://education.nationalgeographic.org/', summary: 'Maps, geopolitics, and cultural turning points.' },
        { title: 'Fordham Internet History Sourcebooks', provider: 'Fordham Archive', url: 'https://sourcebooks.fordham.edu/', summary: 'Original historical speeches, treaties, and letters.' },
      ],
      offlineCards: [
        { term: 'SOAPS Document Protocol', summary: 'Identify Speaker, Occasion, Audience, Purpose, and Significance before quoting a historical text.', example: 'Essential for DBQ essays.' },
        { term: 'Federalism & Checks', summary: 'Power is shared between national and state governments and divided across 3 branches.', example: 'Veto, judicial review, and Senate confirmation.' },
        { term: 'Multi-Causal History', summary: 'Major events combine long-term pressures (economic/social) with short-term triggers.', example: 'Distinguish root causes from spark events.' },
        { term: 'Durable Peace vs. Ceasefire', summary: 'Stopping fighting is only the first step; lasting peace requires fair institutions and trust.', example: 'Comparing post-WWI and post-WWII settlements.' },
      ],
    },
    science: {
      title: 'High School Sciences',
      shortTitle: 'Science',
      tagline: 'Biology & Genetics, Chemistry & Reactions, Physics & Mechanics, Earth Systems',
      topics: [
        'Biology: Cells, DNA & Genetics',
        'Chemistry: Periodic Table, Bonding & Reactions',
        'Physics: Kinematics, Forces & Energy',
        'Earth & Environmental Science',
        'Controlled Lab Reports & Error Analysis',
      ],
      starterGuide:
        'Track units at every line (dimensional analysis) and sketch the physical or biological system first before reaching for a formula.',
      prompts: [
        'Explain DNA transcription and translation or cellular respiration with an everyday analogy.',
        'Walk me through balancing a chemical equation and converting grams to moles.',
        'Help me set up a free-body diagram and solve a Newton’s Second Law (F = ma) problem.',
      ],
      resources: [
        { title: 'OpenStax High School Biology, Chemistry & Physics', provider: 'OpenStax', url: 'https://openstax.org/subjects/high-school', summary: 'Free high school & AP-aligned science textbooks.' },
        { title: 'PhET Interactive STEM Simulations', provider: 'PhET', url: 'https://phet.colorado.edu/en/simulations/filter?levels=high-school', summary: 'Virtual physics, chemistry, and biology lab simulations.' },
        { title: 'CK-12 High School Sciences', provider: 'CK-12', url: 'https://www.ck12.org/science/', summary: 'Modular lessons, study guides, and practice checks.' },
        { title: 'Khan Academy High School Science', provider: 'Khan Academy', url: 'https://www.khanacademy.org/science', summary: 'Clear video walkthroughs for Bio, Chem, and Physics.' },
      ],
      offlineCards: [
        { term: 'Dimensional Analysis', summary: 'Multiply by conversion fractions so unwanted units cancel cleanly.', example: '60 km/h x (1000 m / 1 km) x (1 h / 3600 s) = 16.7 m/s' },
        { term: 'Conservation of Mass & Energy', summary: 'Atoms in chemical reactions rearrange rather than vanish; total energy stays conserved.', example: '2H2 + O2 -> 2H2O' },
        { term: 'Newton’s 3 Laws', summary: '1) Inertia, 2) F = ma, 3) Equal & opposite action-reaction force pairs.', example: 'Always draw a free-body diagram first.' },
        { term: 'Central Dogma of Biology', summary: 'DNA stores genetic instructions -> mRNA carries the message -> ribosomes assemble proteins.', example: 'Blueprint -> copy -> built machine' },
      ],
    },
    philosophy: {
      title: 'Logic & Ethical Reasoning',
      shortTitle: 'Philosophy',
      tagline: 'Logical Fallacies, Deductive Reasoning, Virtue Ethics & Moral Clarity',
      topics: [
        'Spotting Logical Fallacies',
        'Deductive vs. Inductive Arguments',
        'Virtue Ethics & The Cardinal Virtues',
        'Justice, Rights & Social Responsibility',
        'Steelmanning Opposing Views Fairly',
      ],
      starterGuide:
        'Test an argument by summarizing the other side fairly first, then separating factual claims from hidden value assumptions.',
      prompts: [
        'Quiz me on spotting common logical fallacies (strawman, ad hominem, false dilemma, slippery slope).',
        'Compare virtue ethics, duty-based ethics, and outcome-based ethics using a real-life scenario.',
        'Explain the difference between a valid argument and a sound argument simply.',
      ],
      resources: [
        { title: 'Internet Encyclopedia of Philosophy', provider: 'IEP', url: 'https://iep.utm.edu/', summary: 'Clear, accessible peer-reviewed articles on logic and ethics.' },
        { title: 'Introduction to Philosophy Open Series', provider: 'Rebus / OER', url: 'https://press.rebus.community/intro-to-phil-ethics/', summary: 'Free introductory chapters on Logic and Ethics.' },
        { title: 'CommonLit Philosophy & Ethics Readings', provider: 'CommonLit', url: 'https://www.commonlit.org/', summary: 'Classic ethical essays and debate readings.' },
        { title: 'Khan Academy Grammar & Argumentation', provider: 'Khan Academy', url: 'https://www.khanacademy.org/', summary: 'Foundations in analyzing claims and reasoning.' },
      ],
      offlineCards: [
        { term: 'Validity vs. Soundness', summary: 'Valid = conclusion logically follows from premises; Sound = valid AND every premise is actually true.', example: 'Check both logic AND facts.' },
        { term: 'Strawman vs. Steelman', summary: 'Strawman distorts a view to attack it easily; steelman states it at its strongest before evaluating.', example: 'Steelmanning builds real understanding.' },
        { term: 'False Dichotomy', summary: 'Pretending only two extreme choices exist when a wiser third path is possible.', example: 'Look for constructive synthesis.' },
        { term: 'Four Cardinal Virtues', summary: 'Prudence (wise judgment), Justice (fairness), Fortitude (steady courage), Temperance (self-mastery).', example: 'Character grows through repeated choices.' },
      ],
    },
    religion: {
      title: 'Biblical Context & World Traditions',
      shortTitle: 'Religious Studies',
      tagline: 'Biblical Historical Context, Law & Fulfillment in Christ, Comparative Faiths & Peace',
      topics: [
        'Biblical Historical & Literary Context',
        'Law, Prophets & Fulfillment in Jesus Christ',
        'Comparative World Traditions (Respectful Study)',
        'Christian Ethics, Justice & Peacemaking',
        'Direct-to-God Prayer & Spiritual Habits',
      ],
      starterGuide:
        'Read every Scripture passage inside its chapter and covenant context—never isolate a single phrase—and connect study to humble daily love of neighbor.',
      prompts: [
        'Explain how Old Testament prophecy and covenant themes connect to the Gospels.',
        'Compare key themes across major world religions respectfully for a comparative study class.',
        'Walk through how Jesus’s teachings in the Gospels guide peacemaking and forgiveness today.',
      ],
      resources: [
        { title: 'BibleProject Study Guides', provider: 'BibleProject', url: 'https://bibleproject.com/', summary: 'Literary design, historical context, and thematic overviews of Scripture.' },
        { title: 'BibleHub Study & Concordance', provider: 'BibleHub', url: 'https://biblehub.com/', summary: 'Cross-references, verse context, and word studies.' },
        { title: 'Sefaria Open Text Library', provider: 'Sefaria', url: 'https://www.sefaria.org/', summary: 'Hebrew Scriptures and historical commentary archive.' },
        { title: 'OER Commons World Religions', provider: 'OER Commons', url: 'https://oercommons.org/', summary: 'Free comparative religion and ethics study modules.' },
      ],
      offlineCards: [
        { term: 'Context Guards Against Proof-Texting', summary: 'Always read the verses before and after, check who is speaking, and note the literary genre.', example: 'Poetry, history, parable, and epistle read differently.' },
        { term: 'Fulfillment in Christ (Matthew 5:17)', summary: 'Jesus fulfills the Law and Prophets by revealing God’s heart of mercy, truth, and sacrificial love.', example: 'Luke 24:27 road to Emmaus.' },
        { term: 'Orthodoxy + Orthopraxy', summary: 'Right belief (orthodoxy) comes alive through right daily action (orthopraxy).', example: 'James 2:17 faith expressed through service.' },
        { term: 'Direct-to-God Prayer', summary: 'Prayer is addressed directly to Almighty God in Jesus Christ—steady, honest, and grounded in Scripture.', example: 'Psalm 23 & The Lord’s Prayer.' },
      ],
    },
  },

  undergraduate: {
    math: {
      title: 'Mathematics (College & Trade)',
      shortTitle: 'Math',
      tagline: 'Calculus, Linear Algebra, Differential Equations, Probability, Statistics & Proofs',
      topics: [
        'Single & Multivariable Calculus',
        'Linear Algebra & Eigenvalues',
        'Probability & Statistical Inference',
        'Applied Trade & Engineering Math',
        'Formal Proof Techniques',
      ],
      starterGuide:
        'Active problem-solving beats passive reading: state every theorem hypothesis explicitly, work 3 representative problems by hand on InkPad, and verify edge cases.',
      prompts: [
        'Walk me through a step-by-step practice problem in calculus or linear algebra.',
        'Explain the geometric intuition behind derivatives, integrals, or eigenvalues clearly.',
        'Give me 3 conceptual self-test questions on Bayes’ Theorem and proof by induction.',
      ],
      resources: [
        { title: 'OpenStax Mathematics Textbooks', provider: 'OpenStax', url: 'https://openstax.org/subjects/math', summary: 'Peer-reviewed free college textbooks from Algebra to Calculus Vol. 3.' },
        { title: 'Mathematics LibreTexts', provider: 'LibreTexts', url: 'https://math.libretexts.org/', summary: 'Open-access modular textbooks, proofs, and worked examples.' },
        { title: 'MIT OpenCourseWare Math', provider: 'MIT OCW', url: 'https://ocw.mit.edu/search/?d=Mathematics', summary: 'Full lecture notes, problem sets, and exams.' },
        { title: 'OER Commons Mathematics', provider: 'OER Commons', url: 'https://oercommons.org/curated-collections/402', summary: 'Curated open educational math exercises and modules.' },
      ],
      useCollegePrimer: true,
    },
    english: {
      title: 'English & Literature / Composition',
      shortTitle: 'English',
      tagline: 'College Rhetoric, Analytical Composition, World Literature & Research Craft',
      topics: [
        'Rhetoric & Lucid Active Prose',
        'Close Reading & Motif Analysis',
        'Argumentative Essay Structure & Evidence',
        'Classical & Modern Literature',
        'Academic Citations (MLA, APA, Chicago)',
      ],
      starterGuide:
        'Strong writing unites clarity with rhythm: state your thesis plainly, anchor every claim in textual evidence, engage the strongest counterargument, and read drafts aloud.',
      prompts: [
        'Help me structure an analytical college essay thesis with a steelmanned counterargument.',
        'Give me a close-reading checklist for poetry and literary prose.',
        'Drill me on rhetorical devices, concise active voice, and citation integration.',
      ],
      resources: [
        { title: 'OpenStax Writing Guide with Handbook', provider: 'OpenStax', url: 'https://openstax.org/details/books/writing-guide', summary: 'College composition, rhetoric, research, and MLA/APA documentation.' },
        { title: 'Humanities LibreTexts', provider: 'LibreTexts', url: 'https://human.libretexts.org/', summary: 'Open literature, composition, and language arts texts.' },
        { title: 'Project Gutenberg Open Archive', provider: 'Project Gutenberg', url: 'https://www.gutenberg.org/', summary: 'Over 70,000 free classic books and primary literary works.' },
        { title: 'Purdue OWL Writing Lab', provider: 'Purdue OWL', url: 'https://owl.purdue.edu/owl/purdue_owl.html', summary: 'Grammar, citation, and academic writing guides.' },
      ],
      useCollegePrimer: true,
    },
    history: {
      title: 'History & Political Science',
      shortTitle: 'History & PoliSci',
      tagline: 'World Civilizations, Constitutional Governance, Diplomacy & Primary Source Criticism',
      topics: [
        'Primary Source Criticism & Historiography',
        'Constitutional & Civic Institutions',
        'Comparative Politics & Political Theory',
        'International Relations & Positive Peace',
        'Historical Chronology & Corroboration',
      ],
      starterGuide:
        'Interrogate every source with context: Who wrote it, for what audience, under what pressures, and how do corroborating records test their claims?',
      prompts: [
        'Compare realist, liberal, and peace-studies frameworks in political science.',
        'Give me a 5-point protocol to critique a historical primary source.',
        'Quiz me on constitutionalism, separation of powers, and historical turning points.',
      ],
      resources: [
        { title: 'OpenStax U.S. & World History + Government', provider: 'OpenStax', url: 'https://openstax.org/subjects/humanities', summary: 'Free peer-reviewed History and American Government textbooks.' },
        { title: 'Social Sciences LibreTexts', provider: 'LibreTexts', url: 'https://socialsci.libretexts.org/', summary: 'Political science, civics, and historical methods.' },
        { title: 'Internet History Sourcebooks', provider: 'Fordham Open Archive', url: 'https://sourcebooks.fordham.edu/', summary: 'Primary historical documents from antiquity to modern history.' },
        { title: 'Avalon Project Primary Documents', provider: 'Yale Law Open Archive', url: 'https://avalon.law.yale.edu/', summary: 'Treaties, constitutions, and diplomatic records.' },
      ],
      useCollegePrimer: true,
    },
    science: {
      title: 'Science & Applied STEM',
      shortTitle: 'Science',
      tagline: 'Physics, Chemistry & Stoichiometry, Cell Biology, Thermodynamics & Trade Engineering',
      topics: [
        'Experimental Design & Falsifiability',
        'Physics, Mechanics & Electromagnetism',
        'Chemistry, Stoichiometry & Equilibrium',
        'Cellular & Molecular Biology',
        'Thermodynamics & System Boundaries',
      ],
      starterGuide:
        'Track units, conservation laws, and falsifiable hypotheses: draw the system boundary first before plugging numbers into any equation.',
      prompts: [
        'Explain a core concept in physics, stoichiometry, or cell biology with a concrete working example.',
        'Help me design a clear lab hypothesis, controls, uncertainty bounds, and variables.',
        'Quiz me on conservation laws, thermodynamics, or cellular respiration.',
      ],
      resources: [
        { title: 'OpenStax Sciences (Bio, Chem, Physics, Astronomy)', provider: 'OpenStax', url: 'https://openstax.org/subjects/science', summary: 'Complete college-grade textbooks across all natural sciences.' },
        { title: 'Chemistry, Physics & Bio LibreTexts', provider: 'LibreTexts', url: 'https://chem.libretexts.org/', summary: 'Open-access science texts, lab guides, and interactive problems.' },
        { title: 'PhET Interactive Simulations', provider: 'CU Boulder', url: 'https://phet.colorado.edu/', summary: 'Free interactive physics, chemistry, biology, and math sims.' },
        { title: 'MIT OpenCourseWare Sciences', provider: 'MIT OCW', url: 'https://ocw.mit.edu/', summary: 'College lecture notes, labs, and worked problem sets.' },
      ],
      useCollegePrimer: true,
    },
    philosophy: {
      title: 'Philosophy',
      shortTitle: 'Philosophy',
      tagline: 'Logic, Epistemology, Ethics, Metaphysics, Virtue & Existential Inquiry',
      topics: [
        'Formal & Informal Logic',
        'Epistemology & Justification',
        'Virtue Ethics (Prudence, Justice, Fortitude, Temperance)',
        'Kierkegaard & Existential Responsibility',
        'Philosophy of Peace & Restorative Justice',
      ],
      starterGuide:
        'State the opposing argument in its strongest possible form (steelmanning) before evaluating premises, logical validity, and lived moral cost.',
      prompts: [
        'Explain Kierkegaard’s Neighbor-Love and how blind spots distort moral judgment.',
        'Break down the Four Cardinal Virtues and how they anchor daily decisions.',
        'Quiz me on logical fallacies, deductive soundness, and ethical frameworks.',
      ],
      resources: [
        { title: 'Stanford Encyclopedia of Philosophy', provider: 'SEP (Open Archive)', url: 'https://plato.stanford.edu/', summary: 'Scholarly peer-reviewed reference across every branch of philosophy.' },
        { title: 'Introduction to Philosophy Series', provider: 'Rebus / OER Commons', url: 'https://press.rebus.community/intro-to-phil-ethics/', summary: 'Open textbooks on Ethics, Logic, Epistemology, and Mind.' },
        { title: 'Internet Encyclopedia of Philosophy', provider: 'IEP', url: 'https://iep.utm.edu/', summary: 'Clear, accessible peer-reviewed articles on thinkers and arguments.' },
        { title: 'Humanities LibreTexts Philosophy', provider: 'LibreTexts', url: 'https://human.libretexts.org/Bookshelves/Philosophy', summary: 'Open philosophy textbooks and primary readings.' },
      ],
      useCollegePrimer: true,
    },
    religion: {
      title: 'Religious Studies',
      shortTitle: 'Religious Studies',
      tagline: 'Christ-Centered Scripture, Comparative Traditions, Peace Studies & A Living Faith',
      topics: [
        'Biblical Theology & Unified Redemptive Arc',
        'Law, Prophets & Fulfillment in Christ',
        'A Living Faith (v3.4) & Orthopraxy',
        'Comparative Traditions & Interfaith Respect',
        'Peacebuilding & Entry #63 (The Art of Love)',
      ],
      starterGuide:
        'Study texts faithfully in their historical-literary context while connecting doctrine to orthopraxy—love of God, love of neighbor, and the 1% daily walk.',
      prompts: [
        'Connect Isaiah and Jeremiah’s prophecies to Jesus’s fulfillment in Matthew 5:17.',
        'Review the key themes of A Living Faith: Orthopraxy, Cosmic Asymmetry, Providence, and Entry #63.',
        'Compare how Christian neighbor-love engages other traditions with respect and clarity.',
      ],
      resources: [
        { title: 'Christian Classics Ethereal Library', provider: 'CCEL Archive', url: 'https://www.ccel.org/', summary: 'Open archive of Augustine, Aquinas, Kierkegaard, and classic theology.' },
        { title: 'Sefaria Open Text Library', provider: 'Sefaria', url: 'https://www.sefaria.org/', summary: 'Bilingual Hebrew Scriptures and historical commentary archive.' },
        { title: 'Sacred Texts & Comparative Archive', provider: 'OER Commons', url: 'https://oercommons.org/', summary: 'Open-access religious studies syllabi and comparative peace studies.' },
        { title: 'BibleHub Study & Interlinear', provider: 'BibleHub', url: 'https://biblehub.com/', summary: 'Cross-references, concordances, and Greek/Hebrew word study.' },
      ],
      useCollegePrimer: true,
    },
  },

  post_graduate: {
    math: {
      title: 'Advanced Mathematics & Quantitative Methods',
      shortTitle: 'Math',
      tagline: 'Proof Verification, Real/Linear Analysis, Stochastic Modeling & Research Statistics',
      topics: [
        'Real Analysis & Rigorous Proof Audits',
        'Linear Operators, Spectral Decomposition & Optimization',
        'Bayesian Inference & Stochastic Processes',
        'Quantitative Research Design & Modeling',
        'Axiomatic Foundations & Counterexamples',
      ],
      starterGuide:
        'Audit every lemma for quantifier order, boundary assumptions, and domain regularity; construct explicit counterexamples whenever a hypothesis is relaxed.',
      prompts: [
        'Audit a proof strategy using contradiction, induction, and boundary counterexamples.',
        'Compare frequentist hypothesis testing with Bayesian posterior updating in research design.',
        'Explain spectral decomposition or optimization constraints with clear structural intuition.',
      ],
      resources: [
        { title: 'MIT OpenCourseWare Graduate Math', provider: 'MIT OCW', url: 'https://ocw.mit.edu/search/?d=Mathematics&l=Graduate', summary: 'Graduate lecture notes, exams, and seminar readings.' },
        { title: 'Mathematics LibreTexts Advanced Shelf', provider: 'LibreTexts', url: 'https://math.libretexts.org/Bookshelves/Analysis', summary: 'Open-access analysis, abstract algebra, and probability texts.' },
        { title: 'OpenStax Calculus & Statistics Reference', provider: 'OpenStax', url: 'https://openstax.org/subjects/math', summary: 'Clean foundational reference modules.' },
        { title: 'OER Commons Advanced STEM', provider: 'OER Commons', url: 'https://oercommons.org/curated-collections/402', summary: 'Peer-reviewed advanced modeling modules.' },
      ],
      useCollegePrimer: true,
    },
    english: {
      title: 'Literature, Rhetoric & Scholarly Writing',
      shortTitle: 'English',
      tagline: 'Literary Criticism, Historiographical Rhetoric, Monograph Editing & Seminar Synthesis',
      topics: [
        'Textual Criticism & Hermeneutic Method',
        'Rhetorical Theory & Public Discourse',
        'Literature Review & Historiographical Framing',
        'Monograph Structure & Precision Editing',
        'Primary Edition Comparison & Citation Rigor',
      ],
      starterGuide:
        'Anchor every theoretical lens in primary textual evidence; prune opaque academic jargon so rigorous argument reads with Lasallian clarity.',
      prompts: [
        'Stress-test my seminar thesis against the strongest primary-text counter-reading.',
        'Help me tighten a dense scholarly paragraph without losing analytical nuance.',
        'Compare hermeneutic, formalist, and historical-contextual reading frameworks.',
      ],
      resources: [
        { title: 'Purdue OWL Graduate Writing & Citations', provider: 'Purdue OWL', url: 'https://owl.purdue.edu/owl/purdue_owl.html', summary: 'Chicago, MLA, APA, and graduate manuscript standards.' },
        { title: 'Humanities LibreTexts Criticism', provider: 'LibreTexts', url: 'https://human.libretexts.org/', summary: 'Open literary theory and rhetorical handbooks.' },
        { title: 'Project Gutenberg Primary Editions', provider: 'Project Gutenberg', url: 'https://www.gutenberg.org/', summary: 'Full primary literary and philosophical texts.' },
        { title: 'MIT OpenCourseWare Literature Seminars', provider: 'MIT OCW', url: 'https://ocw.mit.edu/search/?d=Literature', summary: 'Graduate and upper-level seminar syllabi and reading lists.' },
      ],
      useCollegePrimer: true,
    },
    history: {
      title: 'Historiography, Law & Peace Studies',
      shortTitle: 'History & PoliSci',
      tagline: 'Archival Historiography, Constitutional Theory, Diplomatic Strategy & Positive Peace',
      topics: [
        'Historiographical Debates & Archival Silences',
        'Constitutionalism, Subsidiarity & Sovereignty',
        'Grand Strategy vs. Positive Peace Frameworks',
        'Restorative Justice & Post-Conflict Reconciliation',
        'Primary Treaty & Diplomatic Corpus Analysis',
      ],
      starterGuide:
        'Read archival texts both along and against the grain, weighing realist power dynamics alongside the Peace Studies question: durable justice, or delayed grievance?',
      prompts: [
        'Evaluate a geopolitical strategy through both classical realism and Positive Peace / Entry #63.',
        'Help me frame a historiographical literature review comparing competing primary-source interpretations.',
        'Analyze subsidiarity, natural law, and constitutional restraint in governance.',
      ],
      resources: [
        { title: 'Yale Avalon Project Legal & Diplomatic Archive', provider: 'Yale Avalon', url: 'https://avalon.law.yale.edu/', summary: 'Primary treaties, charters, and constitutional documents.' },
        { title: 'Fordham Internet History Sourcebooks', provider: 'Fordham Archive', url: 'https://sourcebooks.fordham.edu/', summary: 'Extensive ancient, medieval, and modern archival corpus.' },
        { title: 'Social Sciences LibreTexts Political Theory', provider: 'LibreTexts', url: 'https://socialsci.libretexts.org/', summary: 'Comparative governance and international relations texts.' },
        { title: 'MIT OpenCourseWare Political Science', provider: 'MIT OCW', url: 'https://ocw.mit.edu/search/?d=Political+Science', summary: 'Graduate seminars in international relations and political economy.' },
      ],
      useCollegePrimer: true,
    },
    science: {
      title: 'Research Sciences & Experimental Methodology',
      shortTitle: 'Science',
      tagline: 'Empirical Methodology, Thermodynamics, Systems Biology, Replication & Peer Review',
      topics: [
        'Philosophy of Science, Falsifiability & Replication',
        'Thermodynamic & Conservation Modeling',
        'Molecular Systems & Bioenergetics',
        'Error Propagation & Statistical Power',
        'Transparent Peer-Review Critique',
      ],
      starterGuide:
        'Interrogate model assumptions, boundary conditions, effect sizes, and confounding mechanisms before extrapolating experimental findings.',
      prompts: [
        'Audit an experimental design for confounding variables, sample bias, and falsifiability.',
        'Connect thermodynamic entropy and conservation principles across physical and biological systems.',
        'Help me structure a clear methods and limitations section for a research paper.',
      ],
      resources: [
        { title: 'MIT OpenCourseWare Graduate Sciences', provider: 'MIT OCW', url: 'https://ocw.mit.edu/', summary: 'Graduate physics, biology, chemistry, and Earth sciences courses.' },
        { title: 'LibreTexts Advanced Science Libraries', provider: 'LibreTexts', url: 'https://chem.libretexts.org/', summary: 'Comprehensive open-access research and reference shelves.' },
        { title: 'OpenStax Science Reference', provider: 'OpenStax', url: 'https://openstax.org/subjects/science', summary: 'Peer-reviewed foundational science manuals.' },
        { title: 'PhET Modeling Visualizations', provider: 'CU Boulder', url: 'https://phet.colorado.edu/', summary: 'Interactive visual verification of physical models.' },
      ],
      useCollegePrimer: true,
    },
    philosophy: {
      title: 'Graduate Philosophy & Ethics',
      shortTitle: 'Philosophy',
      tagline: 'Epistemology, Hermeneutics, Aquinas & Kierkegaard, Metaphysics & Moral Cost',
      topics: [
        'Epistemology, Realism & Warrant',
        'Hermeneutics & Primary-Text Exegesis',
        'Aristotelian-Thomistic Virtue & Natural Law',
        'Kierkegaardian Earnestness & Neighbor-Love',
        'Cosmic Asymmetry, Theodicy & Peace Ethics',
      ],
      starterGuide:
        'Reconstruct every interlocutor in steelman form, expose unstated ontological or normative premises, and test coherence against lived human flourishing.',
      prompts: [
        'Stress-test Aquinas’s doctrine of second causes against fatalism and the problem of evil.',
        'Engage Kierkegaard’s Works of Love on how self-deception hides inside high-minded theories.',
        'Audit a philosophical thesis for equivocation, hidden is-ought jumps, and paired opposite extremes.',
      ],
      resources: [
        { title: 'Stanford Encyclopedia of Philosophy', provider: 'SEP (Open Archive)', url: 'https://plato.stanford.edu/', summary: 'Graduate-level peer-reviewed scholarship across all subfields.' },
        { title: 'Internet Encyclopedia of Philosophy', provider: 'IEP', url: 'https://iep.utm.edu/', summary: 'Peer-reviewed conceptual overviews and bibliographies.' },
        { title: 'Christian Classics Ethereal Library', provider: 'CCEL Archive', url: 'https://www.ccel.org/', summary: 'Primary philosophical-theological works (Augustine, Aquinas, Pascal).' },
        { title: 'Humanities LibreTexts Philosophy', provider: 'LibreTexts', url: 'https://human.libretexts.org/Bookshelves/Philosophy', summary: 'Open seminar readings in ethics, logic, and metaphysics.' },
      ],
      useCollegePrimer: true,
    },
    religion: {
      title: 'Seminary, Exegesis & Applied Theology',
      shortTitle: 'Seminary & Faith',
      tagline: 'Biblical Hermeneutics, Christology, Providence, Comparative Interfaith Dialogue & Orthopraxy',
      topics: [
        'Biblical Hermeneutics & Canonical Exegesis',
        'Christology, Covenant & Redemptive Fulfillment',
        'Divine Providence, Second Causes & Theodicy',
        'Comparative Theology & Respectful Dialogue',
        'Orthopraxy, Entry #63 & Spiritual Formation',
      ],
      starterGuide:
        'Unite rigorous historical-grammatical exegesis with humble orthopraxy: anchor theology in Jesus Christ, keep prayer strictly direct to God, and translate depth into plain service.',
      prompts: [
        'Walk through a grammatical-historical exegesis connecting Old Testament covenant promises to Christ.',
        'Examine Augustine, Aquinas, and A Living Faith on Cosmic Asymmetry and Providence without fatalism.',
        'Frame a respectful comparative seminar dialogue between Christian neighbor-love and another world tradition.',
      ],
      resources: [
        { title: 'Christian Classics Ethereal Library', provider: 'CCEL Archive', url: 'https://www.ccel.org/', summary: 'Primary patristic, medieval, Reformation, and devotional classics.' },
        { title: 'Sefaria Open Text & Commentary Library', provider: 'Sefaria', url: 'https://www.sefaria.org/', summary: 'Hebrew Scripture corpus and classical historical commentary.' },
        { title: 'BibleHub Interlinear & Lexicon', provider: 'BibleHub', url: 'https://biblehub.com/', summary: 'Greek/Hebrew interlinear analysis, concordances, and parallels.' },
        { title: 'Stanford Encyclopedia: Philosophy of Religion', provider: 'SEP', url: 'https://plato.stanford.edu/entries/philosophy-religion/', summary: 'Scholarly debates on theodicy, providence, and epistemology of faith.' },
      ],
      useCollegePrimer: true,
    },
  },
};

export function getSubjectForStage(subjectId: SubjectId, stage: EducationStage): ResolvedSubjectCenter {
  const meta = SUBJECT_META[subjectId];
  const MUSIC_OER: SubjectResource[] = [
    {
      title: 'Open Music Theory (v2)',
      provider: 'Open Music Theory',
      url: 'https://viva.pressbooks.pub/openmusictheory/',
      summary: 'Open-access textbook covering fundamentals, SATB voice leading, harmony, and form.',
    },
    {
      title: 'musictheory.net Lessons & Exercises',
      provider: 'musictheory.net',
      url: 'https://www.musictheory.net/lessons',
      summary: 'Visual step-by-step lessons on clefs, intervals, scales, triads, and ear training.',
    },
    {
      title: 'IMSLP / Petrucci Public-Domain Music Library',
      provider: 'IMSLP',
      url: 'https://imslp.org/',
      summary: 'Public-domain vocal scores, choral SATB editions, and keyboard repertoire.',
    },
  ];
  const ART_OER: SubjectResource[] = [
    {
      title: 'Smarthistory — Open Art History Guide',
      provider: 'Smarthistory',
      url: 'https://smarthistory.org/',
      summary: 'Peer-reviewed visual guides across Renaissance, Baroque, Gothic, sacred manuscripts, and global craft.',
    },
    {
      title: 'The Met — Heilbrunn Timeline of Art History',
      provider: 'Metropolitan Museum of Art',
      url: 'https://www.metmuseum.org/toah',
      summary: 'Chronological essays and high-resolution masterworks across painting, sculpture, architecture, and print.',
    },
    {
      title: 'National Gallery of Art — Open Access Collection',
      provider: 'National Gallery of Art',
      url: 'https://www.nga.gov/open-access-images.html',
      summary: 'Open-access study images and educator guides across painting, decorative arts, and printmaking.',
    },
  ];
  const MUSIC_CARDS: OfflineQuickCard[] = [
    { term: 'Tessitura', summary: 'The most comfortable, resonant pitch zone of a singer’s range.', example: 'Tenor tessitura sits around F3–F4 even though full range spans C3–C5.' },
    { term: 'Solfege (Do–Re–Mi)', summary: 'Syllables assigned to scale degrees to build pitch-to-ear memory.', example: 'C–D–E–F–G–A–B–C sings as Do–Re–Mi–Fa–Sol–La–Ti–Do.' },
    { term: 'Triad (I–IV–V–I)', summary: 'Three-note chord stacked in thirds (root, third, fifth).', example: 'C Major triad = C–E–G; F Major = F–A–C; G Major = G–B–D.' },
    { term: 'Passaggio', summary: 'The transition bridge between chest resonance and upper head voice.', example: 'Rounding vowels gently near E4–F4 keeps the voice smooth without throat strain.' },
  ];
  const ART_CARDS: OfflineQuickCard[] = [
    { term: 'Chiaroscuro', summary: 'Dramatic contrast between bright directional light and deep shadow.', example: 'Rembrandt lights a face from one side while background fades dark.' },
    { term: 'Linear Perspective', summary: 'Parallel lines converging at a horizon vanishing point to create 3D depth.', example: 'Renaissance floor tiles pointing toward the central figure.' },
    { term: 'Complementary Colors', summary: 'Opposite hues on the color wheel that make shadows vibrate without black.', example: 'Impressionists pair warm orange sunlight with cool violet-blue shadows.' },
    { term: 'Rule of Thirds', summary: 'Dividing a frame into a 3x3 grid and placing key subjects along intersections.', example: 'Setting a landscape horizon on the lower third line creates natural visual balance.' },
  ];
  const ARTS_BLUEPRINTS: Partial<Record<SubjectId, Record<EducationStage, SubjectStageProfile>>> = {
    music: {
      elementary: {
        title: 'Music & Rhythm Play',
        shortTitle: 'Music & Voice',
        tagline: 'Steady Beat, High vs. Low Pitch & Do-Re-Mi Piano Keys',
        topics: ['Steady Beat & Rhythm Clapping', 'High vs. Low Pitch Matching', 'Solfege (Do–Re–Mi)', 'White Keys on the Piano', 'Singing Posture & Gentle Breath'],
        starterGuide: 'Explore high and low sounds on the offline piano and match your singing voice to middle C–G.',
        prompts: ['Clap a 4-beat rhythm and match middle C on the piano', 'How do high notes feel different from low notes?', 'Sing Do-Re-Mi-Fa-Sol slowly on one steady breath'],
        resources: MUSIC_OER,
        offlineCards: MUSIC_CARDS,
        useCollegePrimer: false,
      },
      middle_school: {
        title: 'Vocal Ranges & Scales',
        shortTitle: 'Music & Voice',
        tagline: 'Soprano, Alto, Tenor, Baritone Ranges & Major Scales',
        topics: ['Soprano, Alto, Tenor & Baritone Ranges', 'Treble & Bass Clef Reading', 'C & G Major Scales', 'Breath Support Basics', 'Interval Ear Training'],
        starterGuide: 'Discover which SATB voice range fits you best and practice 5-note warmups with the offline keyboard.',
        prompts: ['Compare Soprano, Alto, Tenor, and Baritone ranges', 'Play the C Major scale on the Practice Studio piano', 'How do treble and bass clef meet at Middle C?'],
        resources: MUSIC_OER,
        offlineCards: MUSIC_CARDS,
        useCollegePrimer: false,
      },
      high_school: {
        title: 'Vocal Technique & Harmony',
        shortTitle: 'Music & Voice',
        tagline: 'Passaggio Resonance, Triads & I–IV–V–I Progressions',
        topics: ['Vocal Passaggio & Resonance', 'Triads & I–IV–V–I Progressions', 'Key Signatures & Intervals', 'Choral Sight-Singing', 'Diaphragmatic Breath Pacing'],
        starterGuide: 'Strengthen breath control across vocal registers and hear how I–IV–V–I chords anchor melodies.',
        prompts: ['Explain how to smooth out the vocal passaggio without strain', 'Build a I–IV–V–I chord progression in C major', 'Sight-sing a pentatonic phrase using solfege'],
        resources: MUSIC_OER,
        offlineCards: MUSIC_CARDS,
        useCollegePrimer: true,
      },
      undergraduate: {
        title: 'Music Theory & Vocal Conservatory',
        shortTitle: 'Music & Voice',
        tagline: 'SATB Voice Leading, Diatonic Harmony & Vocal Acoustics',
        topics: ['Four-Part SATB Voice Leading', 'Diatonic & Secondary Harmony', 'Vocal Health & Acoustics', 'Form & Cadential Analysis', 'Aural Dictation & Modulation'],
        starterGuide: 'Analyze SATB vocal ranges, harmonic function, and resonance mechanics using the Conservatory Lab.',
        prompts: ['Analyze four-part SATB spacing and tessitura limits', 'Explain harmonic resolution in a I–IV–V–I cadence', 'How do tránh parallel fifths preserve independent choral lines?'],
        resources: MUSIC_OER,
        offlineCards: MUSIC_CARDS,
        useCollegePrimer: true,
      },
      post_graduate: {
        title: 'Advanced Vocal Pedagogy & Theory',
        shortTitle: 'Music & Voice',
        tagline: 'Formant Tuning, Counterpoint & Choral Leadership',
        topics: ['Advanced Vocal Pedagogy', 'Modal & Tonal Counterpoint', 'Choral Conducting & Score Prep', 'Acoustic Formant Analysis', 'Historical Performance Practice'],
        starterGuide: 'Synthesize vocal pedagogy, acoustic formants, and contrapuntal voice independence.',
        prompts: ['Compare vowel modification strategies across tenor and soprano passaggi', 'Analyze formant tuning above the staff', 'Design a 15-minute SATB choral rehearsal warmup'],
        resources: MUSIC_OER,
        offlineCards: MUSIC_CARDS,
        useCollegePrimer: true,
      },
    },
    art: {
      elementary: {
        title: 'Color, Shapes & Art Stories',
        shortTitle: 'Art Appreciation',
        tagline: 'Warm vs. Cool Colors, Shapes & Storytelling Pictures',
        topics: ['Primary & Secondary Colors', 'Warm vs. Cool Color Moods', 'Shapes in Nature & Buildings', 'Storytelling Pictures', 'Hands-On Folk Craft'],
        starterGuide: 'Look closely at color palettes, shapes, and stories inside paintings, buildings, and folk crafts.',
        prompts: ['Pick an artwork in Art Studio and describe the story in its colors', 'Spot three geometric shapes inside a building', 'Compare warm red/gold colors with cool blue/green colors'],
        resources: ART_OER,
        offlineCards: ART_CARDS,
        useCollegePrimer: false,
      },
      middle_school: {
        title: 'Composition, Light & Mediums',
        shortTitle: 'Art Appreciation',
        tagline: 'Depth, Chiaroscuro Shadow, Brushwork & Global Craft',
        topics: ['Foreground, Middleground & Background', 'Light, Shadow & Texture', 'Impressionist Brushwork', 'Sculpture & Relief Form', 'World Folk & Textile Art'],
        starterGuide: 'Compare how painters, architects, and photographers guide the viewer’s eye with light and space.',
        prompts: ['How do Impressionist painters paint shadows without using black?', 'Find the focal point in a painting and trace how your eye gets there', 'Compare a carved sculpture with a flat print'],
        resources: ART_OER,
        offlineCards: ART_CARDS,
        useCollegePrimer: false,
      },
      high_school: {
        title: 'Art History & Visual Analysis',
        shortTitle: 'Art Appreciation',
        tagline: 'Renaissance Perspective, Baroque Drama, Gothic Stone & Print',
        topics: ['Renaissance Linear Perspective', 'Baroque Chiaroscuro', 'Classical & Gothic Architecture', 'Photography & Printmaking', 'Sacred Illuminated Manuscripts'],
        starterGuide: 'Examine composition, lighting, and structural engineering across seven major artistic traditions.',
        prompts: ['Compare Renaissance linear perspective with Baroque chiaroscuro', 'How do Gothic pointed arches open walls for stained glass?', 'Analyze tonal contrast in monochrome photography'],
        resources: ART_OER,
        offlineCards: ART_CARDS,
        useCollegePrimer: true,
      },
      undergraduate: {
        title: 'Art Appreciation & Visual Literacy',
        shortTitle: 'Art Appreciation',
        tagline: 'Formal Critique, Sacred Manuscripts, Architecture & Craft',
        topics: ['Formal Visual Analysis', 'Sacred Iconography & Manuscripts', 'Architectural Engineering & Space', 'Modernism, Photography & Print', 'Patronage & Social Context'],
        starterGuide: 'Conduct formal visual analyses across painting, architecture, illuminated manuscripts, photography, and folk craft.',
        prompts: ['Analyze how illuminated manuscripts unite calligraphy and visual composition', 'Contrast Classical column orders with Gothic verticality', 'Write a formal visual critique of composition, palette, and light'],
        resources: ART_OER,
        offlineCards: ART_CARDS,
        useCollegePrimer: true,
      },
      post_graduate: {
        title: 'Aesthetics & Material Culture',
        shortTitle: 'Art Appreciation',
        tagline: 'Aesthetic Philosophy, Conservation & Comparative Visual Culture',
        topics: ['Aesthetic Philosophy & Reception', 'Pigment & Material Conservation', 'Comparative Global Visual Culture', 'Vernacular & Folk Design Theory', 'Curatorial Historiography'],
        starterGuide: 'Evaluate aesthetic theory, medium constraints, and cultural preservation across global traditions.',
        prompts: ['Evaluate how material constraints shape sacred architecture vs. printmaking', 'Compare fine-art canon historiography with vernacular quilt and ceramic traditions', 'Assess conservation ethics for illuminated manuscripts'],
        resources: ART_OER,
        offlineCards: ART_CARDS,
        useCollegePrimer: true,
      },
    },
  };
  const profile =
    ARTS_BLUEPRINTS[subjectId]?.[stage] ??
    (STAGE_SUBJECT_BLUEPRINTS[stage] as Partial<Record<SubjectId, SubjectStageProfile>>)?.[subjectId] ??
    (STAGE_SUBJECT_BLUEPRINTS.undergraduate as Partial<Record<SubjectId, SubjectStageProfile>>)[subjectId]!;
  return {
    id: subjectId,
    color: meta.color,
    tagSlug: meta.tagSlug,
    stage,
    title: profile.title,
    shortTitle: profile.shortTitle,
    tagline: profile.tagline,
    topics: profile.topics,
    starterGuide: profile.starterGuide,
    prompts: profile.prompts,
    resources: profile.resources,
    offlineCards: profile.offlineCards ?? [],
    useCollegePrimer: Boolean(profile.useCollegePrimer),
  };
}

export function getSubjectsForStage(stage: EducationStage): ResolvedSubjectCenter[] {
  return SUBJECT_ORDER.map(id => getSubjectForStage(id, stage));
}

export const SUBJECT_CENTERS: SubjectCenter[] = SUBJECT_ORDER.map(id => {
  const s = getSubjectForStage(id, 'undergraduate');
  return {
    id: s.id,
    title: s.title,
    shortTitle: s.shortTitle,
    tagline: s.tagline,
    color: s.color,
    tagSlug: s.tagSlug,
    topics: s.topics,
    starterGuide: s.starterGuide,
    prompts: s.prompts,
    resources: s.resources,
  };
});

const SUBJECT_BOOK_MAP_KEY = 'pocket-library-subject-books-v1';

export function loadSubjectBookMap(): Record<string, SubjectId> {
  try {
    const raw = localStorage.getItem(SUBJECT_BOOK_MAP_KEY);
    return raw ? (JSON.parse(raw) as Record<string, SubjectId>) : {};
  } catch {
    return {};
  }
}

export function saveSubjectBookMap(map: Record<string, SubjectId>): void {
  try {
    localStorage.setItem(SUBJECT_BOOK_MAP_KEY, JSON.stringify(map));
  } catch {}
}

export function assignBookToSubject(bookId: string, subject: SubjectId | null): Record<string, SubjectId> {
  const map = loadSubjectBookMap();
  if (subject) map[bookId] = subject;
  else delete map[bookId];
  saveSubjectBookMap(map);
  return { ...map };
}

const SUBJECT_TAG_SLUGS = new Set<SubjectId>(['math', 'english', 'history', 'science', 'philosophy', 'religion']);

export function extractSubjectTagsFromText(text: string): SubjectId[] {
  if (!text) return [];
  const found = new Set<SubjectId>();
  const re = /(?:^|[\s(\[])#([a-z]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const slug = m[1].toLowerCase() as SubjectId;
    if (SUBJECT_TAG_SLUGS.has(slug)) found.add(slug);
  }
  return Array.from(found);
}

export function noteMatchesSubject(
  note: { tags?: string[]; title?: string; body?: string },
  subjectId: SubjectId,
  tagSlug: string
): boolean {
  const targetSlug = tagSlug.toLowerCase();
  const targetId = subjectId.toLowerCase();
  const tags = Array.isArray(note.tags) ? note.tags : [];
  if (tags.some(t => {
    const clean = t.replace(/^#/, '').trim().toLowerCase();
    return clean === targetSlug || clean === targetId;
  })) return true;
  const titleLow = (note.title || '').toLowerCase();
  if (titleLow.includes(targetSlug)) return true;
  const extracted = extractSubjectTagsFromText(`${note.title || ''}\n${note.body || ''}`);
  return extracted.includes(subjectId) || extracted.includes(targetSlug as SubjectId);
}
