/** Original family trivia. Facts are common reference knowledge; no imported question wording.
 * Each category is reviewed as question/answer pairs. Distractors come from the same category.
 * Arithmetic is generated from exact integer identities, limited to 100 of 500 questions. */
export interface TriviaQuestion {id:string;category:string;prompt:string;choices:[string,string,string,string];correct:number}
const capitals = `France|Paris
Japan|Tokyo
Canada|Ottawa
Australia|Canberra
Italy|Rome
Spain|Madrid
Portugal|Lisbon
Germany|Berlin
Greece|Athens
Ireland|Dublin
Norway|Oslo
Sweden|Stockholm
Finland|Helsinki
Denmark|Copenhagen
Iceland|Reykjavik
Poland|Warsaw
Austria|Vienna
Hungary|Budapest
Czechia|Prague
Slovakia|Bratislava
Slovenia|Ljubljana
Croatia|Zagreb
Romania|Bucharest
Bulgaria|Sofia
Albania|Tirana
Serbia|Belgrade
Estonia|Tallinn
Latvia|Riga
Lithuania|Vilnius
Ukraine|Kyiv
Egypt|Cairo
Kenya|Nairobi
Ghana|Accra
Morocco|Rabat
Senegal|Dakar
Ethiopia|Addis Ababa
Nigeria|Abuja
Argentina|Buenos Aires
Brazil|Brasilia
Chile|Santiago
Peru|Lima
Colombia|Bogota
Ecuador|Quito
Uruguay|Montevideo
Paraguay|Asuncion
Mexico|Mexico City
Cuba|Havana
Jamaica|Kingston
India|New Delhi
Thailand|Bangkok`;
const elements = `H|Hydrogen
He|Helium
Li|Lithium
Be|Beryllium
B|Boron
C|Carbon
N|Nitrogen
O|Oxygen
F|Fluorine
Ne|Neon
Na|Sodium
Mg|Magnesium
Al|Aluminium
Si|Silicon
P|Phosphorus
S|Sulfur
Cl|Chlorine
Ar|Argon
K|Potassium
Ca|Calcium
Sc|Scandium
Ti|Titanium
V|Vanadium
Cr|Chromium
Mn|Manganese
Fe|Iron
Co|Cobalt
Ni|Nickel
Cu|Copper
Zn|Zinc
Ga|Gallium
Ge|Germanium
As|Arsenic
Se|Selenium
Br|Bromine
Kr|Krypton
Rb|Rubidium
Sr|Strontium
Ag|Silver
Sn|Tin
I|Iodine
Xe|Xenon
Cs|Caesium
Ba|Barium
W|Tungsten
Pt|Platinum
Au|Gold
Hg|Mercury
Pb|Lead
U|Uranium`;
const animals = `Which living land animal is the tallest?|Giraffe
Which bird is famous for displaying a large fan of colourful tail feathers?|Peacock
Which black-and-white bear mainly eats bamboo?|Giant panda
Which mammal has a duck-like bill and lays eggs?|Platypus
Which bird is the largest living bird by height?|Ostrich
Which living animal is the largest by mass?|Blue whale
Which big cat is known for its mane?|Lion
Which striped big cat is native to Asia?|Tiger
Which bird is a symbol of Antarctica and cannot fly?|Penguin
Which reptile is famous for changing colour and having a long sticky tongue?|Chameleon
Which mammal is covered with overlapping protective scales?|Pangolin
Which eight-armed sea animal can squirt ink?|Octopus
Which animal builds dams using branches and mud?|Beaver
Which Australian animal carries its young in a pouch and hops on strong hind legs?|Kangaroo
Which Australian tree-dwelling marsupial mainly eats eucalyptus leaves?|Koala
Which mammal has spines and can roll into a ball?|Hedgehog
Which insect produces honey in a hive?|Honeybee
Which insect develops from a caterpillar into an adult with broad wings?|Butterfly
Which flying mammal uses echolocation to hunt at night?|Bat
Which long-eared animal is known for digging warrens?|Rabbit
Which African animal has black and white stripes and resembles a horse?|Zebra
Which large mammal has a trunk and tusks?|Elephant
Which bird is often associated with delivering babies in folklore?|Stork
Which pink wading bird often stands on one leg?|Flamingo
Which bird can hover in front of flowers while drinking nectar?|Hummingbird
Which bird is known for tapping tree trunks with its beak?|Woodpecker
Which seabird has a large pouch beneath its bill?|Pelican
Which seabird is famous for a colourful beak and nests on North Atlantic cliffs?|Puffin
Which large flightless bird native to Australia has three-toed feet?|Emu
Which New Zealand bird is flightless and has a long slender bill?|Kiwi
Which Arctic mammal has long tusks and large flippers?|Walrus
Which Arctic bear has white-looking fur?|Polar bear
Which animal has a long neck, a shell and is a reptile that mainly lives on land?|Tortoise
Which freshwater reptile has a broad U-shaped snout and is native to the southeastern United States?|American alligator
Which snake expands a hood when threatened?|Cobra
Which marine animal has five arms in the familiar star-shaped form?|Starfish
Which fish has a horse-shaped head and males that carry developing young?|Seahorse
Which sea animal has a bell-shaped body and stinging tentacles?|Jellyfish
Which crustacean is famous for walking sideways and having claws?|Crab
Which shellfish can produce pearls inside its shell?|Oyster
Which insect flashes light from its body to signal to other members of its species?|Firefly
Which insect is known for living in colonies with a queen and workers and making underground nests?|Ant
Which insect is often recognised by its red wing covers with black spots?|Ladybird
Which small insect is famous for jumping and chirping at night?|Cricket
Which African mammal has a very long tongue and eats ants and termites from mounds?|Aardvark
Which South American mammal has a long snout, bushy tail and mainly eats ants?|Giant anteater
Which slow-moving tree-dwelling mammal is native to Central and South America?|Sloth
Which marine mammal is famous for balancing balls in aquarium shows and has external ear flaps?|Sea lion
Which animal is bred for wool and is the source of lambs?|Sheep
Which farm bird's adult male is called a rooster?|Chicken`;
const world = `In which country are the pyramids of Giza?|Egypt
In which country is the Taj Mahal?|India
In which country is the Eiffel Tower?|France
In which country is the ancient city of Machu Picchu?|Peru
In which country is the Colosseum in Rome?|Italy
In which country is Mount Fuji?|Japan
In which country is the Great Wall?|China
In which country is the city of Rio de Janeiro?|Brazil
In which country is the city of Barcelona?|Spain
In which country is the city of Vancouver?|Canada
In which country is the city of Sydney?|Australia
In which country is the city of Auckland?|New Zealand
In which country is the city of Munich?|Germany
In which country is the city of Zurich?|Switzerland
In which country is the city of Salzburg?|Austria
In which country is the ancient site of Delphi?|Greece
In which country is the ancient city of Petra?|Jordan
In which country is the city of Istanbul?|Turkey
In which country is the city of Casablanca?|Morocco
In which country is the city of Cape Town?|South Africa
In which country is the city of Mombasa?|Kenya
In which country is the city of Lagos?|Nigeria
In which country is the city of Kumasi?|Ghana
In which country is the city of Bergen?|Norway
In which country is the city of Gothenburg?|Sweden
In which country is the city of Turku?|Finland
In which country is the city of Aarhus?|Denmark
In which country is the city of Cork?|Ireland
In which country is the city of Porto?|Portugal
In which country is the city of Krakow?|Poland
In which country is the city of Brno?|Czechia
In which country is the city of Debrecen?|Hungary
In which country is the city of Dubrovnik?|Croatia
In which country is the city of Maribor?|Slovenia
In which country is the city of Brasov?|Romania
In which country is the city of Plovdiv?|Bulgaria
In which country is the city of Tartu?|Estonia
In which country is the city of Kaunas?|Lithuania
In which country is the city of Daugavpils?|Latvia
In which country is the city of Lviv?|Ukraine
In which country is the city of Guadalajara?|Mexico
In which country is the city of Valparaiso?|Chile
In which country is the city of Medellin?|Colombia
In which country is the city of Guayaquil?|Ecuador
In which country is the city of Cordoba in South America?|Argentina
In which country is the city of Chiang Mai?|Thailand
In which country is the city of Cebu?|Philippines
In which country is the city of Bandung?|Indonesia
In which country is the city of Busan?|South Korea
In which country is the city of Ho Chi Minh City?|Vietnam`;
const books = `Who wrote the novel Matilda?|Roald Dahl
Who wrote the original Winnie-the-Pooh stories?|A. A. Milne
Who wrote The Tale of Peter Rabbit?|Beatrix Potter
Who wrote Alice's Adventures in Wonderland?|Lewis Carroll
Who wrote The Hobbit?|J. R. R. Tolkien
Who wrote The Lion, the Witch and the Wardrobe?|C. S. Lewis
Who wrote Charlotte's Web?|E. B. White
Who wrote The Very Hungry Caterpillar?|Eric Carle
Who wrote The Cat in the Hat?|Dr. Seuss
Who wrote The Gruffalo?|Julia Donaldson
Who wrote the original Paddington Bear books?|Michael Bond
Who wrote Pippi Longstocking?|Astrid Lindgren
Who wrote the Moomin books?|Tove Jansson
Who wrote The Little Prince?|Antoine de Saint-Exupery
Who wrote Anne of Green Gables?|L. M. Montgomery
Who wrote Little Women?|Louisa May Alcott
Who wrote The Wonderful Wizard of Oz?|L. Frank Baum
Who wrote The Secret Garden?|Frances Hodgson Burnett
Who wrote Black Beauty?|Anna Sewell
Who wrote Treasure Island?|Robert Louis Stevenson
Who wrote The Jungle Book?|Rudyard Kipling
Who wrote The Wind in the Willows?|Kenneth Grahame
Who wrote the original Peter Pan play?|J. M. Barrie
Who wrote The Railway Children?|E. Nesbit
Who wrote Five on a Treasure Island?|Enid Blyton
Who wrote A Wrinkle in Time?|Madeleine L'Engle
Who wrote the first Percy Jackson novel, The Lightning Thief?|Rick Riordan
Who wrote Holes?|Louis Sachar
Who wrote Wonder, the novel about Auggie Pullman?|R. J. Palacio
Who wrote The Snowy Day, the picture book about Peter?|Ezra Jack Keats
Who wrote Where the Wild Things Are?|Maurice Sendak
Who wrote The Tiger Who Came to Tea?|Judith Kerr
Who wrote We're Going on a Bear Hunt?|Michael Rosen
Who wrote the original Elmer picture book about a patchwork elephant?|David McKee
Who wrote The Paper Bag Princess?|Robert Munsch
Who wrote the original Amelia Bedelia book?|Peggy Parish
Who wrote the Ramona Quimby books?|Beverly Cleary
Who wrote the Frog and Toad books?|Arnold Lobel
Who wrote The Borrowers?|Mary Norton
Who wrote Stig of the Dump?|Clive King
Who wrote The Iron Man, the children's story about a metal giant?|Ted Hughes
Who wrote the first Diary of a Wimpy Kid book?|Jeff Kinney
Who wrote The Bad Guys children's book series?|Aaron Blabey
Who wrote The Tale of Despereaux?|Kate DiCamillo
Who wrote The Phantom Tollbooth?|Norton Juster
Who wrote Bridge to Terabithia?|Katherine Paterson
Who wrote From the Mixed-Up Files of Mrs. Basil E. Frankweiler?|E. L. Konigsburg
Who wrote The Giver?|Lois Lowry
Who wrote the original Flat Stanley book?|Jeff Brown
Who wrote the original Curious George book with her husband H. A. Rey?|Margret Rey`;
const science = `Which force pulls falling objects toward Earth's centre?|Gravity
What is the process called when liquid water becomes water vapour?|Evaporation
What is the process called when water vapour becomes liquid water?|Condensation
What is the change from a solid directly into a gas called?|Sublimation
What is the process called when plants use sunlight to make sugars?|Photosynthesis
What green pigment helps plants absorb light for photosynthesis?|Chlorophyll
What is the basic unit of living things called?|Cell
Which cell structure contains most of a human cell's DNA?|Nucleus
Which organ pumps blood around the human body?|Heart
Which organs exchange oxygen and carbon dioxide when you breathe?|Lungs
Which organ controls the body's thoughts and movement?|Brain
Which organs filter the blood to produce urine?|Kidneys
Which organ is the body's largest by surface area?|Skin
What is the name of the bones protecting the brain?|Skull
What is the strong tissue connecting muscles to bones called?|Tendon
What is the strong tissue connecting bone to bone at a joint called?|Ligament
What substance in red blood cells carries most oxygen?|Haemoglobin
What is the outer protective layer of a tooth called?|Enamel
What is the coloured part of the eye called?|Iris
What is the light-sensitive layer at the back of the eye called?|Retina
What is the black-looking opening at the centre of the eye called?|Pupil
What instrument is used to see very small objects in detail?|Microscope
What instrument is used to observe distant stars and planets?|Telescope
What instrument measures temperature?|Thermometer
What instrument measures atmospheric pressure?|Barometer
What instrument records earthquake vibrations?|Seismograph
What unit measures electrical resistance?|Ohm
What unit measures electric current?|Ampere
What unit measures electrical potential difference?|Volt
What unit measures power?|Watt
What unit measures force?|Newton
What unit measures energy in the International System?|Joule
What unit measures frequency as cycles per second?|Hertz
What is the smallest unit of a chemical element that retains its identity?|Atom
What negatively charged particle is found around an atomic nucleus?|Electron
What positively charged particle is found in an atomic nucleus?|Proton
What electrically neutral particle is found in most atomic nuclei?|Neutron
What is a substance made of two or more chemically bonded elements called?|Compound
What is a mixture in which one substance dissolves in another called?|Solution
What is a material that allows electric current to flow easily called?|Conductor
What is a material that strongly resists the flow of electric current called?|Insulator
What is the bending of light as it enters a different material called?|Refraction
What is the bouncing of light off a surface called?|Reflection
What is the splitting of white light into its different colours called?|Dispersion
What name is given to sound with a frequency above the usual human hearing range?|Ultrasound
What is the distance from one wave crest to the next called?|Wavelength
What is a push or pull that can change an object's motion called?|Force
What is the tendency of an object to resist a change in motion called?|Inertia
What is the force resisting motion between two touching surfaces called?|Friction
What is the name for energy an object has because it is moving?|Kinetic energy`;
const space = `Which planet is nearest to the Sun?|Mercury
Which planet is second from the Sun?|Venus
Which planet is our home?|Earth
Which planet is often called the Red Planet?|Mars
Which planet is the largest in our Solar System?|Jupiter
Which planet is best known for its bright, broad ring system?|Saturn
Which planet has a rotation axis tilted so far that it appears to roll along its orbit?|Uranus
Which planet is farthest from the Sun among the eight recognised planets?|Neptune
What is the name of Earth's natural satellite?|The Moon
What star is at the centre of our Solar System?|The Sun
What is the name of the galaxy containing our Solar System?|The Milky Way
Which dwarf planet was classified as the ninth planet until 2006?|Pluto
What is the name of the region of icy objects beyond Neptune?|Kuiper Belt
What is the region containing many rocky bodies between Mars and Jupiter called?|Asteroid Belt
What object has a nucleus of ice and dust and can grow a tail near the Sun?|Comet
What is the streak of light from a space rock burning in the atmosphere called?|Meteor
What is a space rock that reaches the ground called?|Meteorite
What is an enormous collection of stars, gas and dust held together by gravity called?|Galaxy
What is an object whose gravity is so strong that light cannot escape it called?|Black hole
What is a huge explosion of a star near the end of its life called?|Supernova
What is a cloud of gas and dust in space often called?|Nebula
What is the path of an object travelling around another object called?|Orbit
What name is given to one complete turn of a planet on its axis?|Rotation
What causes the ocean tides most strongly through its gravitational pull?|The Moon
What is the closest star to Earth other than the Sun?|Proxima Centauri
Which bright star is traditionally used to find north in the Northern Hemisphere?|Polaris
Which constellation contains the three stars known as Orion's Belt?|Orion
Which constellation is commonly represented as a lion?|Leo
Which constellation is commonly represented as a scorpion?|Scorpius
Which constellation's name means the Southern Cross?|Crux
What is the name of the first artificial satellite launched into Earth orbit?|Sputnik 1
What was the name of the first crewed mission to land humans on the Moon?|Apollo 11
Who was the first human to travel into space?|Yuri Gagarin
Who was the first woman to travel into space?|Valentina Tereshkova
Who was the first person to step onto the Moon?|Neil Armstrong
Who stepped onto the Moon after Neil Armstrong on Apollo 11?|Buzz Aldrin
Who remained in lunar orbit while Armstrong and Aldrin landed?|Michael Collins
What reusable NASA vehicle first flew to space in 1981?|Space Shuttle
What international orbiting laboratory began assembly in 1998?|International Space Station
Which space telescope was launched in 1990 and named after an astronomer?|Hubble Space Telescope
Which space telescope was launched in 2021 with a large gold-coloured segmented mirror?|James Webb Space Telescope
Which NASA rover landed on Mars in 2021 carrying the Ingenuity helicopter?|Perseverance
Which NASA rover landed on Mars in 2012 with the sky-crane landing system?|Curiosity
Which spacecraft made the first flyby of Pluto in 2015?|New Horizons
Which spacecraft was the first human-made object to enter interstellar space?|Voyager 1
What is the name of Saturn's largest moon?|Titan
What is the name of the largest moon in the Solar System, orbiting Jupiter?|Ganymede
Which moon of Jupiter is famous for its many active volcanoes?|Io
Which large moon of Neptune orbits in the opposite direction to the planet's rotation?|Triton
What is the name of the Sun's outer atmosphere, visible during a total solar eclipse?|Corona`;
const everyday = `Which kitchen tool drains water from cooked pasta through many holes?|Colander
Which kitchen tool is designed to remove the thin outer skin of vegetables?|Peeler
Which kitchen tool is used to flatten dough?|Rolling pin
Which kitchen tool beats eggs using loops of wire?|Whisk
Which kitchen tool measures small volumes such as a teaspoon?|Measuring spoon
Which device keeps food cold to slow spoilage?|Refrigerator
Which appliance toasts slices of bread?|Toaster
Which appliance uses microwave radiation to warm food?|Microwave oven
Which appliance heats water for hot drinks?|Kettle
Which tool is used to check whether a surface is level?|Spirit level
Which tool measures an angle on paper?|Protractor
Which tool draws circles on paper using a fixed centre point?|Drawing compass
Which tool has a toothed blade for cutting wood?|Saw
Which tool drives and removes screws?|Screwdriver
Which tool is normally used to drive nails into wood?|Hammer
Which tool grips objects tightly using two jaws and handles?|Pliers
Which tool measures length using a flexible marked strip?|Tape measure
Which sewing tool protects a finger while pushing a needle?|Thimble
Which sewing fastener has interlocking teeth and a sliding pull?|Zip
Which sewing tool cuts fabric using two pivoting blades?|Scissors
Which sport uses a shuttlecock?|Badminton
Which sport uses a bat, wickets and a ball?|Cricket
Which sport uses a puck on an ice rink?|Ice hockey
Which sport has a pommel horse and balance beam as apparatus?|Gymnastics
Which sport involves throwing a heavy metal ball called a shot?|Shot put
Which sport involves throwing a long spear-shaped object?|Javelin throw
Which sport is played with stones and brushes on ice?|Curling
Which sport uses a bow to send arrows toward a target?|Archery
Which sport uses an epee, foil or sabre?|Fencing
Which sport includes vaulting over a high bar with the help of a long flexible pole?|Pole vault
Which board game has kings, queens, bishops and knights?|Chess
Which board game is traditionally played with black and white stones on a grid of intersections?|Go
Which board game involves buying streets and building houses with play money?|Monopoly
Which word board game uses letter tiles with point values?|Scrabble
Which game involves pulling wooden blocks from a tower and stacking them on top?|Jenga
Which instrument has strings and a bow and is normally held beneath the chin?|Violin
Which large string instrument is played seated and rests on a floor spike?|Cello
Which brass instrument has a sliding tube to change pitch?|Trombone
Which keyboard instrument produces sound by striking strings with hammers?|Piano
Which instrument has rows of strings that are plucked and a tall triangular frame?|Harp
Which woodwind instrument is played across its mouthpiece rather than into a reed?|Flute
Which instrument is a round frame with small metal jingles?|Tambourine
Which percussion instrument consists of wooden bars arranged like a keyboard?|Xylophone
Which instrument has bellows between a keyboard and buttons?|Accordion
Which string instrument is commonly associated with Hawaii and usually has four strings?|Ukulele
Which unit is equal to 1000 grams?|Kilogram
Which unit is equal to 100 centimetres?|Metre
Which unit is equal to 1000 millilitres?|Litre
What is a period of ten years called?|Decade
What is a period of one hundred years called?|Century`;
const pairs=(text:string)=>text.split('\n').map(line=>{const [prompt,answer]=line.split('|');return {prompt:prompt!,answer:answer!}});
const sourceCategories:[string,{prompt:string;answer:string}[]][]= [
 ['Capitals',pairs(capitals).map(({prompt,answer})=>({prompt:`What is the capital of ${prompt}?`,answer}))],
 ['Elements',pairs(elements).map(({prompt,answer})=>({prompt:`Which chemical element has the symbol ${prompt}?`,answer}))],
 ['Animals',pairs(animals)],['World places',pairs(world)],['Books and authors',pairs(books)],['Science',pairs(science)],['Space',pairs(space)],['Everyday knowledge',pairs(everyday)]
];
const bank:TriviaQuestion[]=[];
for(const [category,rows]of sourceCategories){const pool=[...new Set(rows.map(row=>row.answer))];rows.forEach((row,i)=>{const distractors:string[]=[];for(let step=1;distractors.length<3;step++){const candidate=pool[(i+step*7)%pool.length];if(candidate!==row.answer&&!distractors.includes(candidate))distractors.push(candidate)}const correct=(bank.length*3+1)%4;const choices=[...distractors];choices.splice(correct,0,row.answer);bank.push({id:`trivia-${bank.length+1}`,category,prompt:row.prompt,choices:choices as TriviaQuestion['choices'],correct})})}
// 100 exact, unique arithmetic problems: varied operations and small whole-number operands.
for(let i=0;i<100;i++){const a=i%10+2,b=Math.floor(i/10)+2,op=i%4;let prompt:string,answer:number;
 if(op===0){prompt=`What is ${a} + ${b}?`;answer=a+b}else if(op===1){prompt=`What is ${a*b} divided by ${a}?`;answer=b}else if(op===2){prompt=`What is ${a} multiplied by ${b}?`;answer=a*b}else{prompt=`What is ${a+b} minus ${a}?`;answer=b}
 const choices=[String(answer+1),String(answer+3),String(answer+5)],correct=(i+2)%4;choices.splice(correct,0,String(answer));bank.push({id:`trivia-${bank.length+1}`,category:'Arithmetic',prompt,choices:choices as TriviaQuestion['choices'],correct});
}
export const TRIVIA_BANK:readonly TriviaQuestion[]=bank;
