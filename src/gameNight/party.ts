import { TRIVIA_BANK } from './triviaBank.ts';
/** Original Game Night rules. No third-party code or content. All secrets remain in PartyState. */
export type PartyGame = 'buzzer-trivia'|'quips'|'read-my-mind'|'think-alike'|'colour-clues'|'spymaster'|'cover-blown';
export type PartyAction = {type: 'text'|'answer'|'buzz'|'vote'|'guess'|'clue'|'next'|'merge'; value?: string|number; count?: number; target?:string};
export interface PartyContent {
 trivia?:{prompt:string;choices:[string,string,string,string];correct:number}[];
 quips?:string[];scales?:string[];thinkAlike?:string[];teamWords?:string[];secretWords?:string[];
}
export interface PartyState {
 content?:PartyContent;
  game: PartyGame; players: string[]; scores: Record<string,number>; round: number;
  phase: 'write'|'clue'|'guess'|'vote'|'reveal'|'ended'; startedAt: number; deadline: number|null;
  usedPrompts:string[]; giver: string; target: number; prompt: string; choices: string[]; correct: number;
  answers: Record<string,string|number>; votes: Record<string,string>; clues: string[];
  results: Record<string,number>; buzzer: boolean; buzzed: string|null; excluded: string[];
  quips: {prompt:string; authors:string[]; responses:Record<string,string>; votes:Record<string,string>}[]; promptIndex:number;
  words: string[]; key: string[]; revealed: number[]; team: number; remaining: number;
  undercover: string; secret: string; runoff: boolean; candidates: string[]; caught: boolean;
}
export interface PartyView {
  game:PartyGame; buzzer:boolean; buzzed:string|null; excluded:string[]; players:string[]; scores:Record<string,number>; round:number; phase:PartyState['phase'];
  giver:string; prompt:string; choices:string[]; deadline:number|null; clues:string[];
  answered:string[]; results:Record<string,number>; reveal:Record<string,unknown>|null;
  team:number; words:string[]; revealed:number[]; colours:(string|null)[]; remaining:number;
  responses:{author:string; text:string}[]; candidates:string[];
  you:{id:string; team:number; canVote:boolean; target:number|null; secret:string|null; role:string|null; key:string[]|null; prompts:{index:number;prompt:string;submitted:boolean}[]}|null;
}
const LIMITS:Record<PartyGame,[number,number,number]> = {
 'buzzer-trivia':[1,16,10], quips:[3,12,3], 'read-my-mind':[2,12,6], 'think-alike':[3,16,10], 'colour-clues':[3,10,6], spymaster:[4,12,1], 'cover-blown':[4,12,5]
};
const trivia=TRIVIA_BANK.map(q=>[q.prompt,q.choices,q.correct] as const);
const prompts = ['A terrible name for a pet cloud','The most surprising thing in a picnic basket','A new holiday everyone would enjoy','A strange superpower for a squirrel','The best thing to find behind the sofa','A surprising rule at a robot school','The title of a movie about a lost sock','A new flavour of imaginary ice cream','What a talking tree would say first','The worst place to take a nap','A great gift for a friendly dragon','An unusual sport for penguins','A very silly museum exhibit','Something an astronaut forgot to pack','A funny name for a tiny boat','The slogan for a flying bakery'].concat(['The first law passed by a hamster mayor', 'A complaint from a snowman on holiday', 'The surprise ingredient in alien soup', 'What your shoes discuss at night', 'The password to a secret squirrel club', 'A bad slogan for a waterproof umbrella', 'The worst souvenir from the moon', 'A warning label on a magic carpet', 'An unlikely Olympic event', 'A polite way to tell a giant to move', "A robot's excuse for unfinished homework", 'The mystery prize in a cereal box', "A dinosaur's favourite modern invention", 'A new job for a retired tooth fairy', 'A strange talent for a superhero', 'The first message from a talking fridge', "A pirate's most embarrassing treasure", 'A name for a very nervous spaceship', 'What a mountain would put in its diary', 'An award nobody wants to win', 'A funny reason a knight missed breakfast', 'The secret hobby of a garden gnome', 'An unlikely thing to keep in your hat', "The opening line of a worm's autobiography", 'What clouds do on their day off', 'A new rule for a backwards school', 'The worst topping for a birthday cake', 'An announcement at a mermaid airport', "A strange item on a dragon's shopping list", 'What a penguin would order at a cafe', 'A slogan for a snail taxi company', "The name of a clumsy wizard's spell", 'A funny reason for a tree to sneeze', 'The prize at a robot talent show', 'What a balloon worries about', 'A castle feature the king forgot to order', 'An unexpected use for a giant spoon', "A monster's favourite bedtime story", 'An unusual flavour of toothpaste', 'The name of a musical about broccoli', 'A terrible disguise for an elephant', 'What a goldfish would put on a postcard', 'An invention that makes breakfast harder', 'A silly reason to ring the town bell', 'What a cat would put on its business card', 'The most surprising thing a vacuum found', "A dinosaur's online username", 'The title of a book written by a sandwich', 'A complaint from a professional cloud painter', 'A new name for a very small ocean', "An unlikely item in a detective's toolkit", 'What the moon says to the sun at breakfast', 'A rule at a school for dragons', 'The worst place to hold a whispering contest', 'A very strange national holiday', "A squirrel's excuse for arriving late", 'An unusual thing to rent for the weekend', "The slogan on a superhero's lunchbox", 'What a clock dreams about', "The secret ingredient in a wizard's tea", 'A bad name for a friendly sea monster', 'The biggest problem with invisible socks', 'An announcement from a talking lift', 'A funny reason a ghost needs a holiday', 'An unlikely use for a trampoline', 'The name of a restaurant run by bees', 'A compliment from a very polite ogre', 'What a pizza would say in a job interview', 'A rare item at a dinosaur car boot sale', 'The worst alarm clock sound', 'A rule at a library for giants', 'An unusual sign at a butterfly crossing', 'The name of a rocket powered bicycle', 'A terrible subject for a lullaby', 'What a cloud packs for a beach holiday', 'A title for a very dramatic weather forecast', 'An imaginary sport played with pillows', "A pirate's favourite bath toy", "A robot's idea of a perfect birthday gift", 'A name for a hotel inside a pumpkin', 'The secret talent of a school bus', 'What a fork would say to a spoon', 'A warning on a box of enchanted biscuits', 'A strange way to win a staring contest', 'An improbable reason a bridge is closed', 'A new badge for an adventurous scout', 'A funny thing to write on a treasure map', "An astronaut's strangest missing sock theory", 'What an octopus puts on a shopping list', 'A new dance move named after a vegetable', 'The title of a cookbook for giants', "A tiny problem that ruins a wizard's day", 'A new feature for a flying skateboard', 'What a talking doorbell would complain about', 'A peculiar gift from a time traveller', 'An unlikely place to find a trophy', 'A fairy tale that needs a better title', 'A strange hobby for a lighthouse keeper', 'A terrible name for a shampoo', 'What a sleepy volcano says in the morning', 'A secret handshake for jellyfish', 'An unusual subject for a museum tour', 'The name of a submarine for mice', 'A good excuse for wearing a crown to school', 'The first thing a kangaroo buys online', 'A silly reason for a sandwich to be famous', 'A warning sign at a marshmallow factory', 'The best gift for a lonely planet', 'What a talking pencil writes about itself', 'A name for a band of musical frogs', 'An awkward question to ask a robot chef', "A giant's most difficult household chore", 'The name of a mysterious button nobody presses', "A strange souvenir from a wizard's garden", 'A very bad place to park a spaceship', 'The secret ambition of a traffic cone', 'A motto for a club of sleepy dragons', 'What a teapot says before a race', 'An unusual category in a pet show', 'A ridiculous rule in a biscuit competition', 'The name of a shop selling imaginary pets', 'A funny reason a king needs a ladder', 'An unexpected ingredient in rainbow paint', "A superhero's least impressive sidekick", 'What a sock would ask a fortune teller', 'A strange tune for an ice cream van', 'The title of a film about a heroic carrot', 'A complaint from a very small dragon', "An alien's misunderstanding of human breakfast", 'An unexpected lesson at pirate school', 'The name of a zoo for invisible animals', "A funny message on a wizard's voicemail", 'A new sport played in zero gravity', 'What a hedgehog would collect', 'A very strange prize for a science fair', 'A travel review written by a migrating duck', 'An unusual feature on a robot hoover', 'The name of a gym for snails', 'A bad excuse for missing a royal parade', 'What a giant keeps in a tiny drawer', 'The first rule of a cloud surfing club', 'A warning label on a bag of moon dust', 'An unusual dream for a chess knight', 'A replacement name for the weekend', 'What a coconut says when it meets a pineapple', 'A magical item with a very annoying flaw', 'The best costume for a shy dinosaur', 'An unlikely place to hide a birthday present', 'A name for a newspaper read by squirrels', 'A very strange use for leftover spaghetti', 'What an alien thinks a washing machine does', 'A slogan for a bakery on Mars', 'A new event at a garden gnome festival', 'An embarrassing problem for an invisible superhero', 'The title of a book about a lost teaspoon', 'A question you should never ask a grumpy cactus', 'What a river would name its boat', "The secret behind a famous wizard's hair", 'A silly way to greet a talking horse', 'A new name for a sandwich with no bread', 'What an owl says after a sleepless night', 'An unusual reward for saving a village', 'The name of a school for brave mice', 'A strangely specific superpower', "A surprise inside a giant's birthday card", 'A bad place to practise the trumpet', 'What a cloud would call its pet', 'A new rule for playing football on the moon', 'An improbable item on a camping checklist', 'The title of a song about a confused compass', "A surprising use for a magician's hat", 'What a windmill would ask for at Christmas', 'A terrible hiding place for a sneezing dragon', 'A silly reason a mermaid wants shoes', 'An announcement at a robot sports day', 'The slogan for a shop selling spare rainbows', 'An unlikely first word from a baby dinosaur', 'A new job title at a chocolate castle', 'What an astronaut calls a messy bedroom', 'A complaint from a talking garden hose', 'A surprising thing to put in a time capsule', 'The secret mission of a very ordinary potato', 'A funny reason a pirate bought a calculator', 'The name of a race for slow bicycles', 'An unexpected feature in a fairy cottage', 'What a penguin writes in a holiday diary', 'A name for a mountain that keeps moving', 'A very strange theme for a birthday party', 'The motto of a club for lost umbrellas', 'A ridiculous new feature on a toothbrush']).slice(0,200);
const scales = `Quiet|Loud
Tiny|Huge
Cold|Hot
Ordinary|Magical
Slow|Fast
Soft|Hard
Light|Heavy
Smooth|Rough
Bright|Dark
Simple|Complicated
Cheap|Expensive
Old|New
Dry|Wet
Sweet|Sour
Boring|Exciting
Common|Rare
Empty|Full
Weak|Strong
Near|Far
Narrow|Wide
Short|Tall
Young|Ancient
Indoor|Outdoor
Natural|Artificial
Serious|Silly
Calm|Chaotic
Bland|Spicy
Fragile|Sturdy
Flexible|Rigid
Familiar|Mysterious
Easy|Difficult
Safe|Adventurous
Messy|Tidy
Plain|Fancy
Faint|Vivid
Loose|Tight
Dull|Shiny
Round|Pointy
Straight|Curvy
Shallow|Deep
Still|Moving
Brief|Lasting
Casual|Formal
Sleepy|Energetic
Grumpy|Cheerful
Timid|Bold
Predictable|Surprising
Private|Public
Local|Global
Small snack|Full feast
Whisper|Shout
Walk|Sprint
Puddle|Ocean
Candle|Sun
Pebble|Mountain
Raindrop|Waterfall
Hut|Palace
Button|Boulder
Feather|Anchor
Trickle|Torrent
Speck|Galaxy
Beginner|Expert
Novice|Champion
Unprepared|Ready
Uncertain|Confident
Gentle|Intense
Peaceful|Bustling
Sparse|Crowded
Minimal|Elaborate
Practical|Decorative
Portable|Immovable
Useful|Useless
Accidental|Planned
Traditional|Futuristic
Handmade|Factory-made
Literal|Imaginative
Realistic|Fantastic
Routine|Extraordinary
Hidden|Obvious
Blurry|Sharp
Fuzzy|Clear
Dusty|Spotless
Soggy|Crispy
Tender|Crunchy
Sticky|Slippery
Bouncy|Squashy
Flat|Hilly
Hollow|Solid
Transparent|Opaque
Colourless|Colourful
Fragrant|Odourless
Noisy|Silent
Crowded|Deserted
Speedboat|Snail
Toy car|Space station
Garden|Wilderness
Village|Metropolis
Pocket|Warehouse
One note|Orchestra
Doodle|Masterpiece`.split('\n').map(pair=>pair.replace('|',' — '));
const think = `fruit|vegetable|colour|household pet|farm animal|zoo animal|sea creature|insect|bird|flower|tree|herb|spice|breakfast food|picnic food|sandwich filling|pizza topping|ice cream flavour|cake flavour|soup ingredient|salad ingredient|pasta shape|kind of bread|drink|hot drink|cold snack|warm dessert|salty snack|sweet snack|food eaten with a spoon|musical instrument|sport|board game|card game|outdoor game|playground activity|rainy day activity|beach activity|winter activity|summer activity|hobby|dance|circus act|magic trick prop|art supply|school subject|school supply|book genre|movie genre|fairy tale character|superhero power|fantasy creature|space object|planet|constellation|weather condition|season|month|day of the week|time of day|holiday decoration|party decoration|birthday gift|wrapping paper pattern|costume|hat|shoe|item of winter clothing|item of summer clothing|fabric|piece of jewellery|bag|thing in a pocket|thing in a backpack|thing in a suitcase|bathroom item|kitchen tool|piece of furniture|bedroom item|living room item|garden tool|workshop tool|cleaning tool|electrical appliance|thing with wheels|thing with wings|thing that floats|thing that rolls|thing that bounces|thing that shines|thing that rings|thing that beeps|thing that squeaks|thing that whistles|thing that clicks|thing that rustles|thing that melts|thing that freezes|thing that stretches|thing that breaks easily|thing made of wood|thing made of metal|thing made of glass|thing made of paper|thing made of wool|thing made of rubber|thing made of stone|thing made of clay|thing found in a forest|thing found at the beach|thing found on a mountain|thing found in a desert|thing found in a cave|thing found in a river|thing found in a pond|thing found on a farm|thing found at a campsite|thing found at a park|thing found in a museum|thing found in a library|thing found at a station|thing found at an airport|thing found at a bakery|thing found in a toy shop|thing found in a castle|thing found in a spaceship|thing found in a pirate ship|thing found in a treehouse|thing found in a school|thing found at a swimming pool|job|vehicle|boat|train|building|bridge material|road sign|map symbol|unit of distance|shape|number from one to ten|number from ten to twenty|letter of the alphabet|word that rhymes with cat|word that rhymes with light|word that rhymes with blue|animal sound|happy sound|pleasant smell|rough texture|smooth texture|soft thing|heavy thing|tiny thing|huge thing|round thing|square thing|striped thing|spotted thing|golden thing|silver thing|purple thing|green thing|orange thing|transparent thing|something you share|something you collect|something you build|something you plant|something you bake|something you draw|something you fold|something you repair|something you recycle|something you pack|something you measure|something you count`.split('|').slice(0,150).map(topic=>'Name '+(/^[aeiou]/.test(topic)?'an ':'a ')+topic);
export const PARTY_WORDS = [...new Set(`apple bridge cloud drum eagle forest garden harbour island jacket kite lemon moon nest ocean piano queen river star tower umbrella violin window yarn zebra castle dolphin engine flower globe honey igloo jungle kettle lantern meadow notebook orange puzzle rocket acorn airplane anchor ant apron arrow astronaut autumn avocado backpack balloon banana barn basket beach bear beaver bed bee bell bicycle bird blanket boat book bottle bowl box branch bread breeze brick broom bubble bucket butterfly button cabbage cabin cactus cake camel camera candle canoe carrot cat cave chair cherry chest chicken chimney circle clock coat coconut coin comet compass cookie coral corn cow crab crane crown cucumber cup curtain daisy deer desert diamond dinosaur dog door dragon duck earth egg elephant envelope feather fence fern ferry fire fish flag flamingo floor flute fog fork fountain fox frog galaxy gate gem giraffe glass goat grape grass guitar hammer hammock hat hawk hay hedgehog helmet hill horse hospital house iceberg ink insect iron ivy jaguar jar jelly jewel kangaroo kayak key king kiwi koala ladder lake lamb lamp leaf leopard library lightning lily lime lion lizard lobster lock log magnet mango map marble mask melon mirror monkey mountain mouse mushroom nail needle net night nose nut oak octopus onion orchid otter owl oyster panda paper parrot peach peanut pear pebble pelican pencil penguin pepper pillow pineapple planet plate playground plum pocket pond pony popcorn potato pumpkin rabbit raccoon radio rainbow rake raspberry reef rhino ribbon rice ring road robin rock roof rope rose sail salad salmon sand sandwich scarf school scissors sea seal seed shadow shark sheep shell shield ship shoe shovel shrimp sink skate ski skull sled snail snake snow soap sock sofa soup sparrow spider spoon spring squirrel stairs stamp stone strawberry stream submarine sugar summer sunflower swan sweater swing sword table taco tambourine tent thread tiger toast tomato toothbrush torch tractor train tree triangle truck trumpet turtle valley vase village volcano wagon wall walnut waterfall wave whale wheat wheel whistle wind wolf wood worm yacht yogurt zipper accordion almond alphabet ambulance anvil aquarium arch armadillo atlas attic avenue badger bagel bakery bamboo bandana barrel baseball basement bathtub beetle biscuit blazer boomerang boot bracelet broccoli buffalo bulldozer bun bus cable calculator calendar camp canyon carpet cart caterpillar cauliflower ceiling cello cereal chalk cheese chess chestnut chipmunk chocolate clay cliff clover cockpit colander costume cotton couch courtyard crayon cricket crocodile cupcake dandelion dishwasher domino donut doorway dragonfly drawbridge dress duckling dune earmuff easel elevator emerald eraser falcon farmhouse faucet fennel fiddle fig finch fingerprint firefly fireworks flamingo fleece footprint fossil frisbee frost garage garlic gazebo goose gorilla grapefruit gravel greenhouse hamster handkerchief harmonica hazelnut heron highway hive hoop horizon horseshoe hourglass hummingbird hyacinth iceberg icicle iris jellyfish jigsaw joystick kingfisher knapsack ladybird lasagna lavender lighthouse lilac locomotive lotus macaroni mailbox mandarin mandolin mantis marshmallow matchbox microscope mitten mole mosaic motorbike muffin narwhal nectarine newspaper noodle observatory orchard origami ostrich pancake pansy parachute parsley passport peacock peppermint pickle pinwheel platypus plumage porcupine postcard pretzel prism propeller racetrack radish raincoat recorder reindeer rhinoceros rollercoaster rosemary rowboat sailboat saxophone scarecrow seahorse sequoia shamrock shoelace skateboard snowflake snowman spaceship spatula sponge squash stadium stapler steamboat suitcase sundial surfboard tangerine telescope teapot thimble thunder timber toad tortoise trampoline treetop trolley tulip tunnel turnip typewriter ukulele unicycle walrus watermelon windmill windshield wombat woodpecker xylophone zucchini`.split(' '))].slice(0,400);
const wordBank=PARTY_WORDS;
export const PARTY_CONTENT_COUNTS={trivia:trivia.length,quips:prompts.length,scales:scales.length,thinkAlike:think.length,teamWords:wordBank.length,secretWords:200};
const fail = (message:string):never => { throw new Error(message); };
export const sanitizePartyText = (value:unknown) => {
 if(typeof value!=='string'||value.trim().length===0||value.length>160)fail('Enter 1–160 characters');
 if(/\b(?:fuck|shit|bitch|cunt|asshole)\b/i.test(value as string))fail('Please use family-friendly words');
 return (value as string).trim();
};
const text = sanitizePartyText;
const integer = (value:unknown,min:number,max:number) => typeof value==='number' && Number.isInteger(value) && value>=min && value<=max ? value : fail('Invalid choice');
/** Validate host imports before persisting them. Imports replace only their named pack. */
export function validatePartyContent(value:unknown):PartyContent {
 if(!value||typeof value!=='object'||Array.isArray(value))fail('Content must be a JSON object');
 const object=value as Record<string,unknown>,out:PartyContent={};
 const bounds={quips:[12,200],scales:[6,100],thinkAlike:[10,150],teamWords:[25,400],secretWords:[5,200]} as const;
 const allowed=new Set(['trivia',...Object.keys(bounds)]);
 for(const key of Object.keys(object))if(!allowed.has(key))fail('Unknown content pack: '+key);
 for(const key of Object.keys(bounds) as (keyof typeof bounds)[]){
  if(object[key]===undefined)continue;
  const items=object[key];const [min,max]=bounds[key];
  if(!Array.isArray(items)||items.length<min||items.length>max)fail(`${key} requires ${min}–${max} entries`);
  const values=(items as unknown[]).map(item=>text(item));
  if(new Set(values.map(v=>v.toLocaleLowerCase('en'))).size!==values.length)fail('Duplicate '+key+' entries');
  if((key==='teamWords'||key==='secretWords')&&values.some(v=>! /^[a-z]{2,24}$/.test(v)))fail('Use lowercase single words, 2–24 letters');
  out[key]=values;
 }
 if(object.trivia!==undefined){
  if(!Array.isArray(object.trivia)||object.trivia.length<10||object.trivia.length>500)fail('Trivia requires 10–500 questions');
  out.trivia=(object.trivia as unknown[]).map(item=>{
   if(!item||typeof item!=='object'||Array.isArray(item))fail('Invalid trivia question');
   const q=item as Record<string,unknown>,prompt=text(q.prompt);
   if(!Array.isArray(q.choices)||q.choices.length!==4)fail('Trivia requires four choices');
   const choices=(q.choices as unknown[]).map(value=>text(value));
   if(new Set(choices.map(v=>v.toLocaleLowerCase('en'))).size!==4)fail('Trivia choices must differ');
   return {prompt,choices:choices as [string,string,string,string],correct:integer(q.correct,0,3)};
  });
  if(new Set(out.trivia.map(q=>q.prompt.toLocaleLowerCase('en'))).size!==out.trivia.length)fail('Duplicate trivia questions');
 }
 return out;
}
export const normalizePartyText = (value:string) => value.normalize('NFKC').toLocaleLowerCase('en').trim().replace(/[^\p{L}\p{N}\s]/gu,'').replace(/\s+/g,' ');
function shuffled<T>(input:T[], random:()=>number):T[] { const out=[...input]; for(let i=out.length-1;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1))); [out[i],out[j]]=[out[j],out[i]];} return out; }
function begin(s:PartyState,now:number,random=Math.random) {
 const questions=s.content?.trivia?.map(q=>[q.prompt,q.choices,q.correct] as const)??trivia;
 const quipPack=s.content?.quips??prompts,scalePack=s.content?.scales??scales,thinkPack=s.content?.thinkAlike??think;
 const pick=(pack:readonly string[])=>{const available=pack.filter(p=>!s.usedPrompts.includes(p));const pool=available.length?available:pack;const chosen=pool[Math.floor(random()*pool.length)];s.usedPrompts.push(chosen);return chosen;};
 s.giver=s.players[(s.round-1)%s.players.length]; s.answers={};s.votes={};s.clues=[];s.results={}; s.startedAt=now; s.deadline=now+90000;s.buzzed=null;s.excluded=[];s.runoff=false;s.caught=false;s.candidates=[...s.players];
 if(s.game==='buzzer-trivia'){const question=pick(questions.map(q=>q[0]));const q=questions.find(q=>q[0]===question)!;s.prompt=q[0];s.choices=shuffled([...q[1]],random);s.correct=s.choices.indexOf(q[1][q[2]]);s.phase='guess';s.deadline=now+30000;}
 if(s.game==='quips'){s.phase='write';s.prompt='Write your funniest family-friendly answers';s.promptIndex=0;s.quips=s.players.map((p,i)=>({prompt:pick(quipPack),authors:[p,s.players[(i+1)%s.players.length]],responses:{},votes:{}}));}
 if(s.game==='read-my-mind'){s.prompt=pick(scalePack);s.phase='clue';}
 if(s.game==='think-alike'){s.prompt=pick(thinkPack);s.phase='write';}
 if(s.game==='colour-clues'){s.prompt='Find the hidden colour on the 16 × 16 grid';s.phase='clue';}
 if(s.game==='cover-blown'){s.prompt='Give one clue without saying the secret word';s.phase='write';}
}
export function createParty(game:PartyGame,players:string[],now=Date.now(),random=Math.random,options?:{buzzer?:boolean;content?:PartyContent}):PartyState {
 const limits=LIMITS[game];if(!limits || players.length<limits[0] || players.length>limits[1] || new Set(players).size!==players.length) fail('Invalid player count');
 const content=options?.content===undefined?undefined:validatePartyContent(options.content);
 const secretPack=content?.secretWords??wordBank.slice(0,200);
 const s:PartyState={content,game,players:[...players],scores:Object.fromEntries(players.map(p=>[p,0])),round:1,phase:'write',startedAt:now,deadline:null,usedPrompts:[],giver:players[0],target:Math.floor(random()*(game==='colour-clues'?256:101)),prompt:'',choices:[],correct:0,answers:{},votes:{},clues:[],results:{},buzzer:options?.buzzer??false,buzzed:null,excluded:[],quips:[],promptIndex:0,words:[],key:[],revealed:[],team:0,remaining:0,undercover:players[Math.floor(random()*players.length)],secret:secretPack[Math.floor(random()*secretPack.length)],runoff:false,candidates:[],caught:false};
 begin(s,now,random);
 if(game==='spymaster'){s.phase='clue';s.prompt='Captain: give one word and a number';s.words=shuffled(content?.teamWords??wordBank,random).slice(0,25);s.key=shuffled([...Array(9).fill('0'),...Array(8).fill('1'),...Array(7).fill('neutral'),'trap'],random);}
 return s;
}
function points(s:PartyState,id:string,value:number){s.scores[id]+=value;s.results[id]=(s.results[id]??0)+value;}
function reveal(s:PartyState){s.phase='reveal';s.deadline=null;}
function closeGuess(s:PartyState){
 for(const p of s.players.filter(p=>p!==s.giver)) {
   const v=s.answers[p]; if(typeof v!=='number')continue;
   if(s.game==='read-my-mind'){const d=Math.abs(v-s.target);points(s,p,d<=5?4:d<=10?3:d<=20?2:d<=30?1:0);}
   else {const d=Math.max(Math.abs((v%16)-(s.target%16)),Math.abs(Math.floor(v/16)-Math.floor(s.target/16)));points(s,p,d<=2?3-d:0);if(d<=1)points(s,s.giver,1);}
 }
 if(s.game==='read-my-mind') points(s,s.giver,Math.floor(Object.values(s.results).reduce((a,b)=>a+b,0)/(s.players.length-1)));
 reveal(s);
}
function resolveVotes(s:PartyState){
 const counts:Record<string,number>={};Object.values(s.votes).forEach(v=>counts[v]=(counts[v]??0)+1);
 const high=Math.max(0,...Object.values(counts));const tied=s.candidates.filter(p=>counts[p]===high);
 if(tied.length!==1){if(!s.runoff){s.runoff=true;s.candidates=tied.length?tied:[...s.players];s.votes={};return;}points(s,s.undercover,3);reveal(s);return;}
 s.caught=tied[0]===s.undercover;
 if(s.caught){for(const [p,v]of Object.entries(s.votes))if(v===s.undercover)points(s,p,2);s.phase='guess';s.prompt='Undercover: guess the secret word';}
 else {points(s,s.undercover,3);reveal(s);}
}
function actPartyStep(input:PartyState,id:string,action:PartyAction,now=Date.now(),random=Math.random):PartyState {
 if(input.deadline!==null&&now>=input.deadline)fail('Action window closed');if(!input.players.includes(id))fail('Player required');if(input.phase==='ended')fail('Game ended');
 const s:PartyState=structuredClone(input);
 if(action.type==='merge'){
  if(s.game!=='think-alike'||s.phase!=='reveal'||id!==s.players[0])fail('Host may merge revealed Think Alike answers');
  const from=String(action.value),to=String(action.target);if(!(from in s.answers)||!(to in s.answers))fail('Unknown answer');
  const old=normalizePartyText(String(s.answers[from]));const replacement=String(s.answers[to]);
  for(const player of s.players){s.scores[player]-=s.results[player]??0;if(normalizePartyText(String(s.answers[player]))===old)s.answers[player]=replacement;}
  s.results={};scoreThink(s);return s;
 }
 if(action.type==='next'){
   if(s.phase!=='reveal')fail('Round is not over');
   if(s.round>=LIMITS[s.game][2] || (s.game==='think-alike'&&Math.max(...Object.values(s.scores))>=8)){s.phase='ended';return s;}
   s.round++; // Derive future secrets on the server, never from client payloads.
   s.target=Math.floor(random()*(s.game==='colour-clues'?256:101));s.undercover=s.players[Math.floor(random()*s.players.length)];const secrets=s.content?.secretWords??wordBank.slice(0,200);s.secret=secrets[Math.floor(random()*secrets.length)];begin(s,now,random);return s;
 }
 if(s.game==='buzzer-trivia'){
  if(s.phase!=='guess'||(s.deadline!==null&&now>=s.deadline))fail('Answer window closed');
  if(action.type==='buzz'){if(!s.buzzer||s.buzzed||s.excluded.includes(id))fail('Cannot buzz');s.buzzed=id;return s;}
  if(action.type!=='answer'||id in s.answers||s.excluded.includes(id)||(s.buzzer&&s.buzzed!==id))fail('Cannot answer');
  const choice=integer(action.value,0,3);s.answers[id]=choice;
  if(choice===s.correct){points(s,id,100+(s.buzzer?0:Math.max(0,Math.min(50,Math.floor(50*(1-(now-s.startedAt)/30000))))));if(s.buzzer)reveal(s);}
  else if(s.buzzer){points(s,id,-25);s.excluded.push(id);s.buzzed=null;}
  if(Object.keys(s.answers).length===s.players.length)reveal(s);return s;
 }
 if(s.game==='quips'){
  if(s.phase==='write'&&action.type==='text'){
   const index=integer(action.count,0,s.quips.length-1);const q=s.quips[index];if(!q.authors.includes(id)||id in q.responses)fail('Cannot write this prompt');q.responses[id]=text(action.value);
   if(s.quips.every(q=>Object.keys(q.responses).length===2))s.phase='vote';return s;
  }
  if(s.phase==='vote'&&action.type==='vote'){
   const q=s.quips[s.promptIndex];const chosen=q.authors[integer(Number(action.value),0,1)];if(q.authors.includes(id)||!q.authors.includes(chosen)||id in q.votes)fail('Invalid vote');q.votes[id]=chosen;
   if(Object.keys(q.votes).length===s.players.length-2){for(const author of q.authors){const n=Object.values(q.votes).filter(v=>v===author).length;points(s,author,n*100+(n>=2&&n===s.players.length-2?200:0));}s.promptIndex++;if(s.promptIndex===s.quips.length)reveal(s);}return s;
  }fail('Invalid quips action');
 }
 if(s.game==='read-my-mind'||s.game==='colour-clues'){
  if(s.phase==='clue'&&action.type==='clue'&&id===s.giver){s.clues.push(text(action.value));s.phase='guess';return s;}
  if(s.phase==='guess'&&action.type==='guess'&&id!==s.giver&&!(id in s.answers)){
    s.answers[id]=integer(action.value,0,s.game==='colour-clues'?255:100);
    if(Object.keys(s.answers).length===s.players.length-1){if(s.game==='colour-clues'&&s.clues.length===1){s.phase='clue';s.answers={};}else closeGuess(s);}return s;
  }fail('Cannot give this clue or guess');
 }
 if(s.game==='think-alike'){
  if(s.phase!=='write'||action.type!=='text'||id in s.answers)fail('Cannot answer');s.answers[id]=text(action.value);if(!normalizePartyText(String(s.answers[id])))fail('Enter letters or numbers');
  if(Object.keys(s.answers).length===s.players.length){scoreThink(s);reveal(s);}return s;
 }
 if(s.game==='spymaster'){
   const team=s.players.indexOf(id)%2;const captain=s.players[team];
   if(s.phase==='clue'&&action.type==='clue'&&id===s.players[s.team]){const clue=text(action.value);if(clue.split(/\s+/).length!==1||s.words.some(w=>normalizePartyText(w)===normalizePartyText(clue)))fail('One word, absent from board');s.clues.push(clue);s.remaining=integer(action.count,1,9)+1;s.phase='guess';return s;}
   if(s.phase==='guess'&&action.type==='guess'&&team===s.team&&id!==captain){
    const cell=integer(action.value,0,24);if(s.revealed.includes(cell))fail('Already revealed');s.revealed.push(cell);s.remaining--;const colour=s.key[cell];
    if(colour==='trap'){for(const player of s.players)if(s.players.indexOf(player)%2===1-s.team)points(s,player,1);reveal(s);return s;}
    for(const t of [0,1])if(s.key.every((k,i)=>k!==String(t)||s.revealed.includes(i))){for(const player of s.players)if(s.players.indexOf(player)%2===t)points(s,player,1);reveal(s);return s;}
    if(colour!==String(s.team)||s.remaining===0){s.team=1-s.team;s.phase='clue';}return s;
   }
   if(s.phase==='guess'&&action.type==='answer'&&team===s.team&&id!==captain){s.team=1-s.team;s.phase='clue';return s;}
   fail('Wrong team or role');
 }
 if(s.game==='cover-blown'){
  if(s.phase==='write'&&action.type==='text'&&!(id in s.answers)){const clue=text(action.value);if(normalizePartyText(clue).includes(normalizePartyText(s.secret)))fail('Do not say the secret');s.answers[id]=clue;if(Object.keys(s.answers).length===s.players.length){s.clues=s.players.map(p=>String(s.answers[p]));s.phase='vote';}return s;}
  if(s.phase==='vote'&&action.type==='vote'&&!(id in s.votes)){const target=String(action.value);if(target===id||!s.candidates.includes(target))fail('Invalid vote');s.votes[id]=target;if(Object.keys(s.votes).length===s.players.length)resolveVotes(s);return s;}
  if(s.phase==='guess'&&action.type==='guess'&&id===s.undercover){if(normalizePartyText(text(action.value))===normalizePartyText(s.secret))points(s,id,2);reveal(s);return s;}
  fail('Invalid clue or vote');
 }
 return fail('Unknown action');
}

function scoreThink(s:PartyState){
 const groups:Record<string,string[]>={};
 for(const p of s.players){const v=normalizePartyText(String(s.answers[p]??''));if(v)(groups[v]??=[]).push(p);}
 const max=Math.max(0,...Object.values(groups).map(g=>g.length));
 if(max>=2)for(const group of Object.values(groups))if(group.length===max)for(const p of group)points(s,p,1);
}
export function actParty(input:PartyState,id:string,action:PartyAction,now=Date.now(),random=Math.random):PartyState {
 const s=actPartyStep(input,id,action,now,random);
 if(s.phase==='ended'||s.phase==='reveal')s.deadline=null;
 else if(s.phase!==input.phase||s.round!==input.round||s.promptIndex!==input.promptIndex||s.team!==input.team)s.deadline=now+90000;
 return s;
}
/** Called by the authoritative room alarm; clients cannot trigger premature timeout. */
export function expireParty(input:PartyState,now=Date.now()):PartyState {
 if(input.deadline===null||now<input.deadline)return input;
 const s=structuredClone(input);
 if(s.game==='buzzer-trivia'){reveal(s);return s;}
 if(s.game==='think-alike'){scoreThink(s);reveal(s);return s;}
 if(s.game==='quips'){
  if(s.phase==='write'){for(const q of s.quips)for(const author of q.authors)q.responses[author]??='(No answer)';s.phase='vote';}
  else if(s.phase==='vote'){const q=s.quips[s.promptIndex];for(const author of q.authors){const n=Object.values(q.votes).filter(v=>v===author).length;points(s,author,n*100+(n>=2&&n===s.players.length-2?200:0));}s.promptIndex++;if(s.promptIndex===s.quips.length)reveal(s);}
 } else if(s.game==='read-my-mind'||s.game==='colour-clues'){
   if(s.phase==='clue')reveal(s);else closeGuess(s);
 } else if(s.game==='cover-blown'){
   if(s.phase==='write'){s.clues=s.players.map(p=>String(s.answers[p]??'(No clue)'));s.phase='vote';}
   else if(s.phase==='vote')resolveVotes(s);else reveal(s);
 } else if(s.game==='spymaster'){s.team=1-s.team;s.phase='clue';}
 s.deadline=s.phase==='reveal'||s.phase==='ended'?null:now+90000;return s;
}
export function projectParty(s:PartyState,id:string|null):PartyView {
 const member=id!==null&&s.players.includes(id);const show=s.phase==='reveal'||s.phase==='ended';const q=s.quips[s.promptIndex];
 return {game:s.game,buzzer:s.buzzer,buzzed:s.buzzed,excluded:[...s.excluded],players:[...s.players],scores:{...s.scores},round:s.round,phase:s.phase,giver:s.giver,prompt:s.game==='quips'&&s.phase==='vote'&&q?q.prompt:s.prompt,choices:[...s.choices],deadline:s.deadline,clues:[...s.clues],answered:Object.keys(s.answers),results:{...s.results},
 reveal:show?{target:s.game==='colour-clues'||s.game==='read-my-mind'?s.target:null,correct:s.game==='buzzer-trivia'?s.correct:null,answers:{...s.answers},secret:s.game==='cover-blown'?s.secret:null,undercover:s.game==='cover-blown'?s.undercover:null}:null,
 team:s.team,words:[...s.words],revealed:[...s.revealed],colours:s.key.map((v,i)=>s.revealed.includes(i)||show?v:null),remaining:s.remaining,
 responses:s.game==='quips'&&s.phase==='vote'&&q?q.authors.map((author,index)=>({author:String(index),text:q.responses[author]})):[],candidates:s.game==='cover-blown'&&s.phase==='vote'?[...s.candidates]:[],
 you:member?{id:id!,team:s.players.indexOf(id!)%2,canVote:s.phase==='vote'&&(s.game==='quips'?!!q&&!q.authors.includes(id!)&&!(id! in q.votes):!(id! in s.votes)),target:id===s.giver&&(s.game==='read-my-mind'||s.game==='colour-clues')?s.target:null,secret:s.game==='cover-blown'&&id!==s.undercover?s.secret:null,role:s.game==='cover-blown'?(id===s.undercover?'undercover':'informed'):s.game==='spymaster'?(s.players.indexOf(id!)<2?'captain':'operative'):null,key:s.game==='spymaster'&&s.players.indexOf(id!)<2?[...s.key]:null,prompts:s.game==='quips'?s.quips.flatMap((p,index)=>p.authors.includes(id!)?[{index,prompt:p.prompt,submitted:id! in p.responses}]:[]):[]}:null};
}
