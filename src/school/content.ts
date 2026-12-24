// Back to School question banks. Everything here is original wording.
// To grow a bank just add lines; the engine picks from whatever is present.

export const STATES: Record<string, string> = {
  al: 'Alabama', ak: 'Alaska', az: 'Arizona', ar: 'Arkansas', ca: 'California', co: 'Colorado', ct: 'Connecticut', de: 'Delaware', fl: 'Florida', ga: 'Georgia',
  hi: 'Hawaii', id: 'Idaho', il: 'Illinois', in: 'Indiana', ia: 'Iowa', ks: 'Kansas', ky: 'Kentucky', la: 'Louisiana', me: 'Maine', md: 'Maryland',
  ma: 'Massachusetts', mi: 'Michigan', mn: 'Minnesota', ms: 'Mississippi', mo: 'Missouri', mt: 'Montana', ne: 'Nebraska', nv: 'Nevada', nh: 'New Hampshire', nj: 'New Jersey',
  nm: 'New Mexico', ny: 'New York', nc: 'North Carolina', nd: 'North Dakota', oh: 'Ohio', ok: 'Oklahoma', or: 'Oregon', pa: 'Pennsylvania', ri: 'Rhode Island', sc: 'South Carolina',
  sd: 'South Dakota', tn: 'Tennessee', tx: 'Texas', ut: 'Utah', vt: 'Vermont', va: 'Virginia', wa: 'Washington', wv: 'West Virginia', wi: 'Wisconsin', wy: 'Wyoming',
};
/** Everyday abbreviations accepted on top of the two-letter postal code. */
export const STATE_ALIASES: Record<string, string[]> = {
  al: ['Ala'], az: ['Ariz'], ar: ['Ark'], ca: ['Cali', 'Calif'], co: ['Colo'], ct: ['Conn'], de: ['Del'], fl: ['Fla'], il: ['Ill'], in: ['Ind'], ks: ['Kan', 'Kans'],
  ma: ['Mass'], mi: ['Mich'], mn: ['Minn'], ms: ['Miss'], mo: ['Mizzou'], mt: ['Mont'], ne: ['Neb', 'Nebr'], nv: ['Nev'], nh: ['N Hampshire'], nj: ['Jersey', 'N Jersey'],
  nm: ['N Mexico'], ny: ['NY State'], nc: ['N Carolina'], nd: ['N Dakota'], ok: ['Okla'], or: ['Ore'], pa: ['Penn', 'Penna'], sc: ['S Carolina'], sd: ['S Dakota'],
  tn: ['Tenn'], tx: ['Tex'], vt: ['Verm'], wa: ['Wash', 'Washington State'], wv: ['W Virginia', 'W Va'], wi: ['Wis', 'Wisc'], wy: ['Wyo'],
};

export type Level = 'easy' | 'medium' | 'hard';
export interface SpellWord { word: string; definition: string; sentence: string }
// word | definition | sentence (the word itself is written as ~ so it can be blanked or spoken)
const words = (raw: string): SpellWord[] => raw.trim().split('\n').map(line => {
  const [word, definition, sentence] = line.split('|').map(s => s.trim());
  return { word, definition, sentence };
});
export const SPELLING: Record<Level, SpellWord[]> = {
  easy: words(`
because|For the reason that|I ate the last slice ~ nobody stopped me.
friend|A person you like and trust|My best ~ still owes me twenty dollars.
believe|To accept that something is true|I cannot ~ you ate the whole pie.
different|Not the same|We have very ~ ideas about being on time.
beautiful|Very pleasing to look at|Grandma said the table looked ~.
favorite|Liked more than all the others|That is my ~ chair, so get up.
surprise|Something you did not expect|The party was supposed to be a ~.
tomorrow|The day after today|The diet starts ~.
library|A place that lends books|She returned the ~ book nine years late.
February|The second month of the year|It is always cold in ~.
Wednesday|The day after Tuesday|Trash pickup is every ~.
calendar|A chart of days and months|Put it on the ~ or it will not happen.
neighbor|Someone who lives near you|Our ~ mows the lawn at six in the morning.
kitchen|The room where food is cooked|Too many cooks are in the ~.
enough|As much as is needed|There is never ~ macaroni.
separate|Set apart, or to set apart|Please ~ the lights from the darks.
`),
  medium: words(`
necessary|Needed; required|It was not ~ to bring three potato salads.
definitely|Without any doubt|I am ~ not doing the dishes.
restaurant|A place where meals are served|The ~ added gratuity for our whole table.
embarrass|To make someone feel awkward|Please do not ~ me in front of my coworkers.
receive|To be given something|Did you ~ my text or are you ignoring me?
rhythm|A regular pattern of beats|He claps with absolutely no ~.
occasion|A special event or time|She dresses up for every ~.
tomatoes|Red fruits used in salads and sauce|We grew ~ in the backyard this summer.
exercise|Physical activity for health|Walking to the fridge is not ~.
maintenance|The work of keeping something in good condition|The car is overdue for ~.
privilege|A special right or advantage|It is a ~ to sit at the grown-ups' table.
schedule|A plan of times and events|Nobody in this family follows the ~.
vacuum|A machine that cleans floors by suction|Who turned on the ~ during the movie?
license|Official permission to do something|She passed the test and got her ~.
recommend|To suggest as a good choice|I ~ getting to the buffet early.
argument|A disagreement|The board game ended in an ~.
grateful|Feeling thankful|I am ~ for leftovers.
cemetery|A place where people are buried|The old ~ is behind the church.
eighth|Coming after the seventh|This is his ~ cup of coffee.
broccoli|A green vegetable shaped like little trees|Cheese is the only way I eat ~.
weird|Strange|That casserole has a ~ smell.
mischievous|Playfully causing trouble|The ~ twins hid all the remotes.
government|The group that runs a country|The ~ office closes at five.
independent|Not relying on others|She has been ~ since she was sixteen.
beginning|The start|I fell asleep at the ~ of the movie.
address|The details of where someone lives|Text me the ~ again, please.
`),
  hard: words(`
entrepreneur|A person who starts a business|My cousin became an ~ and sells candles.
conscientious|Careful to do what is right|A ~ guest always brings dessert.
bureaucracy|A complicated system of officials and rules|The ~ lost my paperwork twice.
questionnaire|A printed set of questions|Please fill out the ~ in the waiting room.
hors d'oeuvres|Small bites served before a meal|I filled up on ~ before dinner.
Worcestershire|A thin, savory brown sauce|Add a splash of ~ to the burgers.
accommodate|To provide room or adjust for|We can ~ twelve people if two sit on the floor.
silhouette|A dark outline against a light background|I saw his ~ standing at the open fridge.
lieutenant|A military or police officer rank|The ~ asked everyone to step back.
connoisseur|An expert judge in matters of taste|Uncle Ray is a ~ of gas station snacks.
chauffeur|A person paid to drive a car|I am your father, not your ~.
pneumonia|A serious lung infection|The doctor said it was a cold, not ~.
handkerchief|A square of cloth for wiping the nose|Grandpa always keeps a ~ in his pocket.
surveillance|Close watching of a person or place|The ~ camera saw who took the package.
acquaintance|Someone you know slightly|He is an ~, not a friend.
maneuver|A skillful movement|Parking that truck took quite a ~.
fluorescent|Glowing with bright light|The ~ lights in here do nobody any favors.
exaggerate|To make something seem bigger than it is|I do not ~; it was the size of a car.
perseverance|Continuing despite difficulty|Assembling that bookcase took ~.
liaison|A person who links two groups|She is the ~ between the family and the caterer.
camouflage|Coloring that hides something|His ~ jacket did not help him hide from chores.
colonel|An army officer ranked just below a brigadier general|The ~ saluted the troops.
sacrilegious|Disrespectful to something sacred|Putting ketchup on that steak is ~.
diarrhea|An upset stomach's most urgent symptom|He blamed his ~ on the shrimp.
onomatopoeia|A word that sounds like what it means|Buzz and sizzle are examples of ~.
guarantee|A firm promise|I ~ someone will be late.
`),
};

// Slot keys and picture ids are deliberately opaque: they reach the phones.
export interface FillTask { id: string; prompt: string; art: 'machines' | 'cell' | 'planets'; slots: { key: string; label: string }[]; answers: Record<string, string>; decoys: string[] }
export const MACHINES = ['Lever', 'Wheel and axle', 'Pulley', 'Inclined plane', 'Wedge', 'Screw'];
export const PLANETS = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
export const CELL_PARTS = ['Cell membrane', 'Mitochondrion', 'Golgi apparatus', 'Vacuole', 'Ribosome', 'Endoplasmic reticulum', 'Nucleus', 'Lysosome', 'Cytoplasm'];
const fill = (id: string, art: FillTask['art'], prompt: string, labels: string[], answers: string[], decoys: string[] = []): FillTask => ({
  id, art, prompt, decoys, slots: labels.map((label, i) => ({ key: `${i + 1}`, label })), answers: Object.fromEntries(answers.map((a, i) => [`${i + 1}`, a])),
});
export const FILL_TASKS: FillTask[] = [
  fill('machines', 'machines', 'Name all six simple machines', ['Seesaw', 'Doorknob', 'Flagpole rope', 'Wheelchair ramp', 'Axe head', 'Jar lid'], MACHINES),
  fill('planets', 'planets', 'Put the planets in order, starting closest to the Sun', ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'], PLANETS),
  fill('cell', 'cell', 'Label the parts of the animal cell. Two of these words do not belong!', CELL_PARTS.map((_, i) => `Part ${i + 1}`), CELL_PARTS, ['Cell wall', 'Chloroplast']),
];
export interface TextTask { id: string; prompt: string; answer: string; accept: string[]; art?: string; fact?: string }
const cloudNames: Record<string, string[]> = { Cumulus: ['cumulus humilis', 'cumulous'], Stratus: ['nimbostratus', 'stratus nebulosus'], Cirrus: ['cirus', 'cirrous'], Cumulonimbus: ['nimbus', 'thunderhead', 'cumulonimbus incus', 'nimbus cumulus'] };
export const CLOUDS: TextTask[] = [
  { id: 'c1', art: 'cloud-1', answer: 'Cumulus', prompt: 'What type of cloud is this? Puffy, cotton-like, with a flat base.', fact: 'Cumulus is Latin for “heap.”' },
  { id: 'c2', art: 'cloud-2', answer: 'Stratus', prompt: 'What type of cloud is this? A low, flat gray layer that covers the sky.', fact: 'Stratus means “layer.” At ground level, we call it fog.' },
  { id: 'c3', art: 'cloud-3', answer: 'Cirrus', prompt: 'What type of cloud is this? High, thin and wispy, made of ice crystals.', fact: 'Cirrus is Latin for “curl of hair.”' },
  { id: 'c4', art: 'cloud-4', answer: 'Cumulonimbus', prompt: 'What type of cloud is this? A towering storm cloud that brings thunder.', fact: 'Cumulonimbus is the thunderstorm cloud. Nimbus means “rain.”' },
].map(c => ({ ...c, accept: cloudNames[c.answer] }));
export const SCIENCE_BANK: TextTask[] = ([
  ['s1', 'Which planet is the largest in our solar system?', 'Jupiter', []],
  ['s2', 'Which planet is known as the Red Planet?', 'Mars', []],
  ['s3', 'What part of the cell is called the powerhouse of the cell?', 'Mitochondria', ['mitochondrion', 'the mitochondria']],
  ['s4', 'What gas do plants take in to make their food?', 'Carbon dioxide', ['co2']],
  ['s5', 'What do we call water in its gas form?', 'Water vapor', ['steam', 'vapor', 'water vapour', 'vapour']],
  ['s6', 'What force pulls objects toward the ground?', 'Gravity', ['gravitational force', 'gravitation', 'gravitational pull']],
  ['s7', 'What is the largest organ of the human body?', 'Skin', ['the skin', 'your skin']],
  ['s8', 'A knife is an example of which simple machine?', 'Wedge', []],
  ['s9', 'A crowbar is an example of which simple machine?', 'Lever', []],
  ['s10', 'What do you call a scientist who studies weather?', 'Meteorologist', ['a meteorologist']],
  ['s11', 'What is the center of an atom called?', 'Nucleus', ['the nucleus']],
  ['s12', 'Which planet spins on its side?', 'Uranus', []],
  ['s13', 'What is the chemical formula for table salt?', 'NaCl', ['sodium chloride']],
  ['s14', 'What star is closest to Earth?', 'The Sun', ['sun', 'sol', 'our sun']],
  ['s15', 'What is the hardest natural substance?', 'Diamond', ['diamonds']],
  ['s16', 'What type of animal is a frog?', 'Amphibian', ['an amphibian', 'amphibians']],
] as [string, string, string, string[]][]).map(([id, prompt, answer, accept]) => ({ id, prompt, answer, accept }));

export const COMMENTS: { min: number; lines: string[] }[] = [
  { min: 93, lines: ['Outstanding. We checked for hidden cameras and found none.', 'A joy to have in class. The other students disagree.', 'Clearly peaked in elementary school. Good for you.'] },
  { min: 80, lines: ['Very bright. Would go far with less talking.', 'Strong work. Loses points for bragging about it.', 'Smart enough to know better, and yet.'] },
  { min: 70, lines: ['Perfectly average, and we mean that in the kindest possible way.', 'Shows up, does the work, asks when lunch is.', 'Passed. Nobody is more surprised than the teacher.'] },
  { min: 55, lines: ['Has potential. We have been saying that for decades.', 'Spent most of class looking at someone else’s phone.', 'Tries hard. That is the nicest thing on this card.'] },
  { min: 0, lines: ['We need to schedule a parent-teacher conference. Bring snacks.', 'How did you get a driver’s license?', 'Please stop telling people you attended this school.', 'Recess was their strongest subject.'] },
];
export const WEAK_LINES: Record<string, string[]> = {
  math: ['Take the calculator off your phone’s home screen. You need it.', 'Multiplication happened TO this student.'],
  geography: ['Should not be allowed to navigate on road trips.', 'Believes the Midwest is one state.'],
  spelling: ['Autocorrect has been carrying this student for years.', 'Spells with confidence, not accuracy.'],
  science: ['Somebody needs to study those simple machines.', 'Thinks the mitochondria is a rash.'],
};
