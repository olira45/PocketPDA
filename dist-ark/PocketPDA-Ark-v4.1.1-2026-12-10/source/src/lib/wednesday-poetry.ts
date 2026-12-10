// Poetry Parlor & Literature Round: 24 offline public-domain classics anchored by
// John Donne's "Death, be not proud" (Holy Sonnet X), with stanza breakdown & Spot-the-Turn rounds.

export interface PoemEntry {
  id: string;
  title: string;
  author: string;
  year: string;
  stanzas: string[];
  turnQuestion: string;
  choices: [string, string, string];
  correctIndex: 0 | 1 | 2;
  wednesdayCommentary: string;
}

export const POETRY_ANTHOLOGY: PoemEntry[] = [
  {
    id: 'donne-holy-sonnet-x',
    title: 'Death, be not proud (Holy Sonnet X)',
    author: 'John Donne',
    year: 'c. 1609',
    stanzas: [
      'Death, be not proud, though some have called thee\nMighty and dreadful, for thou art not so;\nFor those whom thou think’st thou dost overthrow\nDie not, poor Death, nor yet canst thou kill me.',
      'From rest and sleep, which but thy pictures be,\nMuch pleasure; then from thee much more must flow,\nAnd soonest our best men with thee do go,\nRest of their bones, and soul’s delivery.',
      'Thou art slave to fate, chance, kings, and desperate men,\nAnd dost with poison, war, and sickness dwell,\nAnd poppy or charms can make us sleep as well\nAnd better than thy stroke; why swell’st thou then?',
      'One short sleep past, we wake eternally\nAnd death shall be no more; Death, thou shalt die.',
    ],
    turnQuestion: 'Where does Donne invert the feared tyrant into a defeated servant?',
    choices: [
      'By calling Death "poor" and a mere "slave to fate, chance, kings, and desperate men"',
      'By arguing human bodies never experience rest or aging',
      'By praising war and sickness as stronger than sleep',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Donne refuses to flatter fear. By showing that ordinary sleep outdoes Death’s stroke and that eternal waking dissolves it ("Death, thou shalt die"), Christian hope strips away terror without denying grief.',
  },
  {
    id: 'herbert-the-pulley',
    title: 'The Pulley',
    author: 'George Herbert',
    year: '1633',
    stanzas: [
      'When God at first made man,\nHaving a glass of blessings standing by,\n“Let us,” said He, “pour on him all we can;\nLet the world’s riches, which dispersed lie,\nContract into a span.”',
      'So strength first made a way;\nThen beauty flowed, then wisdom, honour, pleasure.\nWhen almost all was out, God made a stay,\nPerceiving that, alone of all His treasure,\nRest in the bottom lay.',
      '“For if I should,” said He,\n“Bestow this jewel also on My creature,\nHe would adore My gifts instead of Me,\nAnd rest in Nature, not the God of Nature;\nSo both should losers be.',
    ],
    turnQuestion: 'Why does the poem hold back the final gift of "rest" from creation’s blessings?',
    choices: [
      'So human weariness may eventually draw the heart back to God Himself',
      'Because human labor is meant to be joyful only in solitude',
      'So wisdom and beauty could compete against each other',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Herbert captures a quiet Lasallian and Augustinian truth: our restless longing acts like a gentle pulley lifting tired minds out of mere gadgets and gifts back toward the Giver.',
  },
  {
    id: 'dickinson-hope',
    title: '“Hope” is the thing with feathers',
    author: 'Emily Dickinson',
    year: 'c. 1861',
    stanzas: [
      '“Hope” is the thing with feathers -\nThat perches in the soul -\nAnd sings the tune without the words -\nAnd never stops - at all -',
      'And sweetest - in the Gale - is heard -\nAnd sore must be the storm -\nThat could abash the little Bird\nThat kept so many warm -',
      'I’ve heard it in the chillest land -\nAnd on the strangest Sea -\nYet - never - in Extremity,\nIt asked a crumb - of me.',
    ],
    turnQuestion: 'What makes the closing line ("Yet - never - in Extremity, / It asked a crumb - of me") strike so hard?',
    choices: [
      'Hope sustains the soul through storms without demanding payment or proof first',
      'The bird leaves every sea and chill land whenever storms arrive',
      'The speaker teaches the bird words before it can sing',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Dickinson contrasts heavy human worry with a fragile songbird that outlasts gales while asking zero fee in return—an image of quiet endurance that refuses cynicism.',
  },
  {
    id: 'shelley-ozymandias',
    title: 'Ozymandias',
    author: 'Percy Bysshe Shelley',
    year: '1818',
    stanzas: [
      'I met a traveller from an antique land,\nWho said—“Two vast and trunkless legs of stone\nStand in the desert. . . . Near them, on the sand,\nHalf sunk a shattered visage lies, whose frown,\nAnd wrinkled lip, and sneer of cold command,\nTell that its sculptor well those passions read\nWhich yet survive, stamped on these lifeless things,\nThe hand that mocked them, and the heart that fed;',
      'And on the pedestal, these words appear:\nMy name is Ozymandias, King of Kings;\nLook on my Works, ye Mighty, and despair!\nNothing beside remains. Round the decay\nOf that colossal Wreck, boundless and bare\nThe lone and level sands stretch far away.”',
    ],
    turnQuestion: 'What bitter irony turns Ozymandias’s boast ("Look on my Works, ye Mighty, and despair") inside out?',
    choices: [
      'The colossal statue and empire vanished into empty sand around the pedestal',
      'The sculptor secretly refused to carve any facial expression',
      'The desert became a crowded harbor city within a century',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Measured through Peace Studies and humility, pride built on domination outlives itself in ruins, while ordinary compassion and faithful art keep shaping real neighbors.',
  },
  {
    id: 'shakespeare-sonnet-116',
    title: 'Sonnet 116 (Let me not to the marriage of true minds)',
    author: 'William Shakespeare',
    year: '1609',
    stanzas: [
      'Let me not to the marriage of true minds\nAdmit impediments. Love is not love\nWhich alters when it alteration finds,\nOr bends with the remover to remove.',
      'O no! it is an ever-fixed mark\nThat looks on tempests and is never shaken;\nIt is the star to every wand’ring bark,\nWhose worth’s unknown, although his height be taken.',
      'Love’s not Time’s fool, though rosy lips and cheeks\nWithin his bending sickle’s compass come:\nLove alters not with his brief hours and weeks,\nBut bears it out even to the edge of doom.\nIf this be error and upon me proved,\nI never writ, nor no man ever loved.',
    ],
    turnQuestion: 'Which everyday picture does Shakespeare choose in stanza two to define steadfast love?',
    choices: [
      'A fixed lighthouse/North Star guiding wandering ships through tempests',
      'A silver coin kept safe beneath a locked oak chest',
      'Spring flowers opening briefly after morning rain',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Real faithfulness refuses to mirror changing moods; like a fixed mark above stormy water, steady neighbor-love keeps bearings clear when feelings rise and fall.',
  },
  {
    id: 'hopkins-pied-beauty',
    title: 'Pied Beauty',
    author: 'Gerard Manley Hopkins',
    year: '1877',
    stanzas: [
      'Glory be to God for dappled things –\nFor skies of couple-colour as a brinded cow;\nFor rose-moles all in stipple upon trout that swim;\nFresh-firecoal chestnut-falls; finches’ wings;\nLandscape plotted and pieced – fold, fallow, and plough;\nAnd áll trádes, their gear and tackle and trim.',
      'All things counter, original, spare, strange;\nWhatever is fickle, freckled (who knows how?)\nWith swift, slow; sweet, sour; adazzle, dim;\nHe fathers-forth whose beauty is past change:\nPraise him.',
    ],
    turnQuestion: 'What contrast anchors the closing two lines after all those "fickle, freckled" details?',
    choices: [
      'Changing, patterned creation flows from the unchanging God ("whose beauty is past change")',
      'Only symmetrical marble statues deserve artistic gratitude',
      'Everyday trades and tools sit outside spiritual gratitude',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Hopkins even folds "all trades, their gear and tackle and trim" straight into praise—reminding students and workers alike that ordinary craft glorifies God when tended faithfully.',
  },
  {
    id: 'blake-the-tyger',
    title: 'The Tyger',
    author: 'William Blake',
    year: '1794',
    stanzas: [
      'Tyger Tyger, burning bright,\nIn the forests of the night;\nWhat immortal hand or eye,\nCould frame thy fearful symmetry?',
      'In what distant deeps or skies,\nBurnt the fire of thine eyes?\nOn what wings dare he aspire?\nWhat the hand, dare seize the fire?',
      'Did he who made the Lamb make thee?\nTyger Tyger burning bright,\nIn the forests of the night:\nWhat immortal hand or eye,\nDare frame thy fearful symmetry?',
    ],
    turnQuestion: 'What central paradox does Blake place at the heart of the poem?',
    choices: [
      'How the same Creator frames both gentle innocence ("the Lamb") and fierce majesty ("The Tyger")',
      'Why forests always burn completely in winter darkness',
      'How blacksmith hammers lose heat in high mountain air',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Blake resists easy flattening: awe before strength and tenderness before the gentle Lamb belong together inside wonder rather than canceling each other out.',
  },
  {
    id: 'rossetti-remember',
    title: 'Remember',
    author: 'Christina Rossetti',
    year: '1862',
    stanzas: [
      'Remember me when I am gone away,\nGone far away into the silent land;\nWhen you can no more hold me by the hand,\nNor I half turn to go yet turning stay.',
      'Yet if you should forget me for a while\nAnd afterwards remember, do not grieve:\nFor if the darkness and corruption leave\nA vestige of the thoughts that once I had,\nBetter by far you should forget and smile\nThan that you should remember and be sad.',
    ],
    turnQuestion: 'Where does Rossetti’s sonnet pivot from longing to selfless grace?',
    choices: [
      'At the volta ("Yet if you should forget me"), valuing the beloved’s joy over anxious grief',
      'When she insists on keeping daily letters sealed forever',
      'When she rejects all memories of past friendship',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Genuine love loosens its own ego—hoping the friend steps forward into daylight and peace rather than staying bound to sorrow.',
  },
  {
    id: 'frost-snowy-evening',
    title: 'Stopping by Woods on a Snowy Evening',
    author: 'Robert Frost',
    year: '1923',
    stanzas: [
      'Whose woods these are I think I know.\nHis house is in the village though;\nHe will not see me stopping here\nTo watch his woods fill up with snow.',
      'The woods are lovely, dark and deep,\nBut I have promises to keep,\nAnd miles to go before I sleep,\nAnd miles to go before I sleep.',
    ],
    turnQuestion: 'What creates the quiet tension in the final stanza?',
    choices: [
      'The pull between resting amid serene beauty and honoring daily promises left ahead',
      'Fear that the horse has forgotten the road back to town',
      'Anger at the village landowner’s property fence',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Frost balances stillness with responsibility cleanly—pausing long enough to notice snowy beauty before taking up ordinary promises again.',
  },
  {
    id: 'frost-road-not-taken',
    title: 'The Road Not Taken',
    author: 'Robert Frost',
    year: '1916',
    stanzas: [
      'Two roads diverged in a yellow wood,\nAnd sorry I could not travel both\nAnd be one traveler, long I stood\nAnd looked down one as far as I could\nTo where it bent in the undergrowth;',
      'Two roads diverged in a wood, and I—\nI took the one less traveled by,\nAnd that has made all the difference.',
    ],
    turnQuestion: 'What subtle detail inside the poem complicates the famous "less traveled" claim?',
    choices: [
      'Earlier lines note both paths "had worn them really about the same"',
      'A cobblestone bridge crossed back between both trails a mile ahead',
      'The traveler tossed a silver coin before choosing',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Close reading reveals how human beings often retell ordinary forks as heroic destiny—teaching humility when looking back at our own decisions.',
  },
  {
    id: 'wheatley-imagination',
    title: 'On Imagination',
    author: 'Phillis Wheatley',
    year: '1773',
    stanzas: [
      'Imagination! who can sing thy force?\nOr who describe the swiftness of thy course?\nSoaring through air to find the bright abode,\nTh’ empyreal palace of the thund’ring God,',
      'We on thy pinions can surpass the wind,\nAnd leave the rolling universe behind:\nFrom star to star the mental optics rove,\nMeasure the skies, and range the realms above.',
    ],
    turnQuestion: 'How does Wheatley frame creative imagination in relation to knowledge?',
    choices: [
      'As "mental optics" capable of soaring across skies to trace divine order',
      'As an idle daydream that pulls students away from science',
      'As a cold mechanical ruler unable to sense beauty',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Wheatley treats imagination not as escapism, but as an illuminating lens expanding curiosity across cosmos and conscience alike.',
  },
  {
    id: 'henley-invictus',
    title: 'Invictus',
    author: 'William Ernest Henley',
    year: '1875',
    stanzas: [
      'Out of the night that covers me,\nBlack as the pit from pole to pole,\nI thank whatever gods may be\nFor my unconquerable soul.',
      'It matters not how strait the gate,\nHow charged with punishments the scroll,\nI am the master of my fate,\nI am the captain of my soul.',
    ],
    turnQuestion: 'What inner stance does Henley’s refrain express under severe adversity?',
    choices: [
      'Refusing to surrender inner moral agency even amid painful circumstance',
      'Claiming human beings need no humility or friends',
      'Waiting passively for fortune to change without effort',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Written from a hospital bed, Henley prizes inner courage; read through Christian humility, stewardship honors agency best when paired cleanly with grace rather than pride.',
  },
  {
    id: 'kipling-if',
    title: 'If—',
    author: 'Rudyard Kipling',
    year: '1910',
    stanzas: [
      'If you can keep your head when all about you\nAre losing theirs and blaming it on you,\nIf you can trust yourself when all men doubt you,\nBut make allowance for their doubting too;',
      'If you can meet with Triumph and Disaster\nAnd treat those two impostors just the same;\nYours is the Earth and everything that’s in it,\nAnd—which is more—you’ll be a Man, my son!',
    ],
    turnQuestion: 'Why does Kipling call both "Triumph" and "Disaster" "two impostors"?',
    choices: [
      'Because applause and setbacks both tempt us to lose steady character if treated as ultimate truth',
      'Because neither effort nor preparation alters any outcome',
      'Because silence always hides failure in public',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Notice the paired-extremes wisdom: holding steady whether praised or blamed—and making fair allowance for critics’ honest doubts—anchors calm leadership.',
  },
  {
    id: 'tennyson-ulysses',
    title: 'Ulysses (Closing Stanza)',
    author: 'Alfred, Lord Tennyson',
    year: '1842',
    stanzas: [
      'Come, my friends,\n’Tis not too late to seek a newer world.\nPush off, and sitting well in order smite\nThe sounding furrows; for my purpose holds\nTo sail beyond the sunset, and the baths\nOf all the western stars, until I die.',
      'Though much is taken, much abides; and though\nWe are not now that strength which in old days\nMoved earth and heaven, that which we are, we are;\nOne equal temper of heroic hearts,\nMade weak by time and fate, but strong in will\nTo strive, to seek, to find, and not to yield.',
    ],
    turnQuestion: 'What balances the realistic admission "Made weak by time and fate" at the close?',
    choices: [
      'Shared courage ("One equal temper") committed to keep learning and striving together',
      'Regret that younger mariners ever left home port',
      'Insisting physical youth returns once ships reach western seas',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Even late chapters hold real curiosity and brotherhood—"sitting well in order" reminds us that endurance works best shoulder to shoulder.',
  },
  {
    id: 'hughes-dreams',
    title: 'Dreams',
    author: 'Langston Hughes',
    year: '1922',
    stanzas: [
      'Hold fast to dreams\nFor if dreams die\nLife is a broken-winged bird\nThat cannot fly.',
      'Hold fast to dreams\nFor when dreams go\nLife is a barren field\nFrozen with snow.',
    ],
    turnQuestion: 'How do the two short metaphors complement each other across the two stanzas?',
    choices: [
      'Grounded flightlessness ("broken-winged bird") meets lifeless winter ("barren field") when hope is abandoned',
      'Spring rain melts frost while birds migrate north',
      'Heavy iron anchors protect small nests from wind',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Eight short lines show plain everyday imagery at its sharpest—naming why purposeful hope keeps work alive rather than brittle.',
  },
  {
    id: 'hughes-rivers',
    title: 'The Negro Speaks of Rivers',
    author: 'Langston Hughes',
    year: '1921',
    stanzas: [
      'I’ve known rivers:\nI’ve known rivers ancient as the world and older than the\nflow of human blood in human veins.',
      'My soul has grown deep like the rivers.',
      'I bathed in the Euphrates when dawns were young.\nI built my hut near the Congo and it lulled me to sleep.\nI looked upon the Nile and raised the pyramids above it.\nI heard the singing of the Mississippi when Abe Lincoln\nwent down to New Orleans, and I’ve seen its muddy\nbosom turn all golden in the sunset.',
    ],
    turnQuestion: 'What does the refrain "My soul has grown deep like the rivers" signify across those four rivers?',
    choices: [
      'Historical memory, dignity, and endurance woven deep into ancestral experience',
      'Trade disputes over timber barges along river ports',
      'Why desert caravans avoid deep canyons at dusk',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Hughes anchors dignity in deep historical continuity—from ancient cradles of civilization to modern longing for justice.',
  },
  {
    id: 'wordsworth-daffodils',
    title: 'I Wandered Lonely as a Cloud',
    author: 'William Wordsworth',
    year: '1807',
    stanzas: [
      'I wandered lonely as a cloud\nThat floats on high o’er vales and hills,\nWhen all at once I saw a crowd,\nA host, of golden daffodils;\nBeside the lake, beneath the trees,\nFluttering and dancing in the breeze.',
      'For oft, when on my couch I lie\nIn vacant or in pensive mood,\nThey flash upon that inward eye\nWhich is the bliss of solitude;\nAnd then my heart with pleasure fills,\nAnd dances with the daffodils.',
    ],
    turnQuestion: 'What happens in the final stanza long after the walk by the lake ended?',
    choices: [
      'Attentive memory replays simple beauty in quiet solitude, restoring joy',
      'Wind scatters every blossom before evening falls',
      'The speaker resolves never to walk outdoors alone again',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'What we notice gently today becomes inner furniture for tomorrow—one quiet scene of beauty can steady a tired evening weeks later.',
  },
  {
    id: 'keats-chapmans-homer',
    title: 'On First Looking into Chapman’s Homer',
    author: 'John Keats',
    year: '1816',
    stanzas: [
      'Much have I travell’d in the realms of gold,\nAnd many goodly states and kingdoms seen;\nRound many western islands have I been\nWhich bards in fealty to Apollo hold.',
      'Then felt I like some watcher of the skies\nWhen a new planet swims into his ken;\nOr like stout Cortez when with eagle eyes\nHe star’d at the Pacific—and all his men\nLook’d at each other with a wild surmise—\nSilent, upon a peak in Darien.',
    ],
    turnQuestion: 'What experience does Keats liken to discovering a brand-new ocean or planet?',
    choices: [
      'Hearing a classic book suddenly come alive in clear, accessible translation',
      'Sailing through winter fog without a compass chart',
      'Memorizing grammar tables without understanding a sentence',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Notice the Lasallian echo: the right plain translation unlocks whole worlds for a curious reader, turning old ink into fresh daylight.',
  },
  {
    id: 'dickinson-carriage',
    title: 'Because I could not stop for Death',
    author: 'Emily Dickinson',
    year: 'c. 1863',
    stanzas: [
      'Because I could not stop for Death –\nHe kindly stopped for me –\nThe Carriage held but just Ourselves –\nAnd Immortality.',
      'Since then – ’tis Centuries – and yet\nFeels shorter than the Day\nI first surmised the Horses’ Heads\nWere toward Eternity –',
    ],
    turnQuestion: 'Why does Dickinson depict Death as a polite carriage driver rather than a monster?',
    choices: [
      'To strip sensational panic away and face mortality and eternity calmly',
      'To pretend earthly tasks never begin or end',
      'Because horse carriages traveled faster than trains in 1863',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Facing finite days calmly alongside Eternity puts rush in proportion: ordinary work matters precisely when our horizon reaches beyond today.',
  },
  {
    id: 'herbert-love-iii',
    title: 'Love (III)',
    author: 'George Herbert',
    year: '1633',
    stanzas: [
      'Love bade me welcome. Yet my soul drew back\nGuilty of dust and sin.\nBut quick-eyed Love, observing me grow slack\nFrom my first entrance in,\nDrew nearer to me, sweetly questioning,\nIf I lacked any thing.',
      '“Truth Lord, but I have marred them: let my shame\nGo where it doth deserve.”\n“And know you not,” says Love, “who bore the blame?”\n“My dear, then I will serve.”\n“You must sit down,” says Love, “and taste my meat:”\nSo I did sit and eat.',
    ],
    turnQuestion: 'How does "Love" answer the guest’s shame and offer to pay by serving?',
    choices: [
      'By pointing to grace already borne ("who bore the blame") and inviting the weary guest to sit and eat',
      'By assigning seven years of solitary fasting before supper',
      'By closing the dining door until evening chores finish',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'A cornerstone of Christian hospitality: we do not earn a seat at Christ’s table through frantic exhaustion; received grace turns duty into grateful fellowship.',
  },
  {
    id: 'blake-auguries',
    title: 'Auguries of Innocence (Opening & Close)',
    author: 'William Blake',
    year: 'c. 1803',
    stanzas: [
      'To see a World in a Grain of Sand\nAnd a Heaven in a Wild Flower\nHold Infinity in the palm of your hand\nAnd Eternity in an hour',
      'Every Night and every Morn\nSome to Misery are Born\nEvery Morn and every Night\nSome are Born to sweet delight\nSome are Born to sweet delight\nSome are Born to Endless Night.',
    ],
    turnQuestion: 'What habit of attention does Blake’s famous opening quatrain commend?',
    choices: [
      'Noticing vast meaning and reverence tucked inside small ordinary things',
      'Ignoring quiet flowers unless painted on large canvases',
      'Counting grains of desert dust purely for profit',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Wonder begins in small rooms: a grain of sand, one clean notebook page, or an unhurried hour can reflect deeper order when viewed attentively.',
  },
  {
    id: 'browning-sonnet-43',
    title: 'Sonnet 43 (How do I love thee?)',
    author: 'Elizabeth Barrett Browning',
    year: '1850',
    stanzas: [
      'How do I love thee? Let me count the ways.\nI love thee to the depth and breadth and height\nMy soul can reach, when feeling out of sight\nFor the ends of being and ideal grace.',
      'I love thee to the level of every day’s\nMost quiet need, by sun and candle-light.\nI love thee freely, as men strive for right.\nI love thee purely, as they turn from praise.',
    ],
    turnQuestion: 'Which pairing unites lofty devotion with grounded daily life in lines 5–6?',
    choices: [
      '"Every day’s most quiet need, by sun and candle-light" beside soaring "depth and breadth and height"',
      'Only formal banquets held once each summer season',
      'Leaving quiet household duties to strangers',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'True love stretches both upward toward high ideals and downward into "every day’s most quiet need"—practical care by daylight and candlelight alike.',
  },
  {
    id: 'milton-blindness',
    title: 'On His Blindness (When I consider how my light is spent)',
    author: 'John Milton',
    year: 'c. 1655',
    stanzas: [
      'When I consider how my light is spent,\nEre half my days, in this dark world and wide,\nAnd that one Talent which is death to hide,\nLodg’d with me useless, though my Soul more bent\nTo serve therewith my Maker, and present\nMy true account, lest he returning chide;',
      '“Doth God exact day-labour, light deny’d?”\nI fondly ask. But patience to prevent\nThat murmur, soon replies, “God doth not need\nEither man’s work or his own gifts; who best\nBear his mild yoke, they serve him best. His State\nIs Kingly. Thousands at his bidding speed\nAnd post o’er Land and Ocean without rest:\nThey also serve who only stand and wait.”',
    ],
    turnQuestion: 'How does "patience" answer Milton’s fear that lost eyesight made him useless to God?',
    choices: [
      'By reassuring him that faithful, patient endurance itself serves God ("They also serve who only stand and wait")',
      'By claiming poets must double their work hours after dusk',
      'By dismissing every human talent as harmful',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'When illness, fatigue, or setbacks limit pace, Milton’s patience speaks older-brother mercy: worth before God never hangs on frantic productivity.',
  },
  {
    id: 'tennyson-crossing-bar',
    title: 'Crossing the Bar',
    author: 'Alfred, Lord Tennyson',
    year: '1889',
    stanzas: [
      'Sunset and evening star,\nAnd one clear call for me!\nAnd may there be no moaning of the bar,\nWhen I put out to sea,',
      'Twilight and evening bell,\nAnd after that the dark!\nAnd may there be no sadness of farewell,\nWhen I embark;\nFor tho’ from out our bourne of Time and Place\nThe flood may bear me far,\nI hope to see my Pilot face to face\nWhen I have crost the bar.',
    ],
    turnQuestion: 'What quiet confidence anchors the closing stanza as the ship crosses the harbor sandbar?',
    choices: [
      'Trust to meet "my Pilot face to face" beyond Time and Place',
      'Returning before high tide reaches the pier',
      'Replacing the ship’s lantern before fog settles',
    ],
    correctIndex: 0,
    wednesdayCommentary:
      'Tennyson closes with calm ocean peace: stepping across the bar is not drifting into nothingness, but sailing home to meet the Pilot face to face.',
  },
].map(p => ({
  id: p.id,
  title: p.title,
  author: p.author,
  year: p.year,
  stanzas: p.stanzas,
  turnQuestion: p.turnQuestion,
  choices: p.choices as [string, string, string],
  correctIndex: p.correctIndex as 0 | 1 | 2,
  wednesdayCommentary: p.wednesdayCommentary,
}));

export function pickNextPoem(currentId?: string): PoemEntry {
  const pool = POETRY_ANTHOLOGY.filter(p => p.id !== currentId);
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] || POETRY_ANTHOLOGY[0];
}
