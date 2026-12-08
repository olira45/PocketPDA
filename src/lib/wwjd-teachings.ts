import type { EducationStage } from './pda-db';

export type WwjdSituation =
  | 'Handling Anger'
  | 'Forgiveness'
  | 'Anxiety & Storms'
  | 'Humility'
  | 'Serving the Overlooked'
  | 'Direct-to-God Prayer'
  | 'Truth & Integrity';

export type WwjdCollection =
  | 'Sermon on the Mount & Beatitudes'
  | 'The Parables'
  | 'Greatest Commandments';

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
  'Handling Anger',
  'Forgiveness',
  'Anxiety & Storms',
  'Humility',
  'Serving the Overlooked',
  'Direct-to-God Prayer',
  'Truth & Integrity',
];

export const WWJD_COLLECTIONS: ReadonlyArray<WwjdCollection> = [
  'Sermon on the Mount & Beatitudes',
  'The Parables',
  'Greatest Commandments',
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

export function getWwjdStudyNote(item: WwjdTeaching, stage: EducationStage): string {
  if (stage === 'elementary') {
    return `Simple Picture: ${item.coreIdea} Try this: ${item.practicalStep}`;
  }
  if (stage === 'middle_school') {
    return `Middle School: ${item.contextNote} Main lesson: ${item.coreIdea} Step: ${item.practicalStep}`;
  }
  if (stage === 'high_school') {
    return `High School: In ${item.reference} (${item.situation}), ${item.contextNote} Takeaway: ${item.coreIdea} Practice: ${item.practicalStep}`;
  }
  if (stage === 'undergraduate') {
    return `Undergrad: ${item.gospel} (${item.reference}) — ${item.contextNote} Core teaching: ${item.coreIdea}${item.collection === 'Greatest Commandments' ? ' Notice how Jesus sums up the 613 Torah commands into love of God and neighbor.' : ''} Practice: ${item.practicalStep}`;
  }
  return `Post-Grad: Red-Letter pericope (${item.reference}, ${item.situation}) — occasion: ${item.contextNote} Ethical synthesis: ${item.coreIdea} Application: ${item.practicalStep}`;
}
