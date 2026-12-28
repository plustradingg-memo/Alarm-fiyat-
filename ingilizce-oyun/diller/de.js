// Nini ile Almanca — dil paketi (DENEME: 4–6 yaş konuları). Uygulamayı "index.html?dil=de" ile açınca yüklenir.
// Anahtar her yerde uygulamadaki İngilizce metindir; karşısında Almanca söylenişi yazar. Oyun koduna dokunulmaz.
// Yeni cümle eklenince: node test/dil.mjs de   (çevrilmemiş cümle kalırsa listeler)
// YAYINDAN ÖNCE: metinleri Almancayı iyi bilen biri okumalı.
window.NINI_DIL = (() => {
  // İsimler artikeliyle öğretilir ("die Katze"). Artikelden: der/das → ein, die → eine; pl: çoğul; sz: sayılmaz (Brot, Milch).
  const COGUL = ['fruits:grapes', 'fruits:cherries'];
  const SAYILMAZ = ['food:bread', 'food:cheese', 'food:milk', 'food:water', 'food:honey', 'food:soup', 'food:rice', 'food:juice', 'food:chocolate',
    'vegetables:corn', 'vegetables:broccoli', 'vegetables:garlic', 'vegetables:lettuce'];
  const cins = v => /^(der|die|das) /.test(v), yalin = v => v.replace(/^(der|die|das) /, '');
  const buyuk = v => v[0].toUpperCase() + v.slice(1);
  const kelime = {
    'greetings:hello': 'hallo', 'greetings:goodbye': 'tschüss', 'greetings:good morning': 'guten Morgen', 'greetings:good night': 'gute Nacht',
    'greetings:please': 'bitte', 'greetings:thank you': 'danke', 'greetings:sorry': 'Entschuldigung', "greetings:you're welcome": 'gern geschehen',

    'animals:cat': 'die Katze', 'animals:dog': 'der Hund', 'animals:cow': 'die Kuh', 'animals:horse': 'das Pferd', 'animals:sheep': 'das Schaf',
    'animals:chicken': 'das Huhn', 'animals:duck': 'die Ente', 'animals:rabbit': 'der Hase', 'animals:frog': 'der Frosch', 'animals:monkey': 'der Affe',
    'animals:lion': 'der Löwe', 'animals:elephant': 'der Elefant', 'animals:giraffe': 'die Giraffe', 'animals:bear': 'der Bär', 'animals:fish': 'der Fisch',
    'animals:bird': 'der Vogel', 'animals:turtle': 'die Schildkröte', 'animals:butterfly': 'der Schmetterling', 'animals:tiger': 'der Tiger',

    'colors:red': 'rot', 'colors:blue': 'blau', 'colors:yellow': 'gelb', 'colors:green': 'grün', 'colors:orange': 'orange', 'colors:purple': 'lila',
    'colors:pink': 'rosa', 'colors:brown': 'braun', 'colors:black': 'schwarz', 'colors:white': 'weiß', 'colors:gray': 'grau',
    'shapes:circle': 'der Kreis', 'shapes:square': 'das Quadrat', 'shapes:triangle': 'das Dreieck', 'shapes:rectangle': 'das Rechteck',
    'shapes:star': 'der Stern', 'shapes:heart': 'das Herz', 'shapes:oval': 'das Oval', 'shapes:diamond': 'die Raute',

    'fruits:apple': 'der Apfel', 'fruits:banana': 'die Banane', 'fruits:grapes': 'die Trauben', 'fruits:strawberry': 'die Erdbeere', 'fruits:orange': 'die Orange',
    'fruits:watermelon': 'die Wassermelone', 'fruits:cherries': 'die Kirschen', 'fruits:pear': 'die Birne', 'fruits:pineapple': 'die Ananas', 'fruits:lemon': 'die Zitrone',
    'fruits:peach': 'der Pfirsich', 'fruits:kiwi': 'die Kiwi',
    'food:bread': 'das Brot', 'food:cheese': 'der Käse', 'food:milk': 'die Milch', 'food:egg': 'das Ei', 'food:water': 'das Wasser', 'food:honey': 'der Honig',
    'food:soup': 'die Suppe', 'food:rice': 'der Reis', 'food:pizza': 'die Pizza', 'food:sandwich': 'das Sandwich', 'food:cake': 'der Kuchen',
    'food:ice cream': 'das Eis', 'food:cookie': 'der Keks', 'food:chocolate': 'die Schokolade', 'food:juice': 'der Saft',
    'vegetables:carrot': 'die Karotte', 'vegetables:tomato': 'die Tomate', 'vegetables:cucumber': 'die Gurke', 'vegetables:corn': 'der Mais',
    'vegetables:potato': 'die Kartoffel', 'vegetables:onion': 'die Zwiebel', 'vegetables:broccoli': 'der Brokkoli', 'vegetables:eggplant': 'die Aubergine',
    'vegetables:garlic': 'der Knoblauch', 'vegetables:pepper': 'die Paprika', 'vegetables:mushroom': 'der Pilz', 'vegetables:lettuce': 'der Salat',
    'toys:ball': 'der Ball'
  };
  /* ================= ikinci bölüm: kalan konular =================
     Sayılar, vücut ve aile, taşıtlar, ev ve kıyafetler, doğa ve hava, oyun ve duygular, zıtlıklar, günüm, mevsimler,
     meslekler, deniz canlıları, böcekler, uzay. Düzenli kalıplar (sayı dizileri, "It's a …", "Find the …") aşağıda üretilir;
     geri kalan cümleler EK tablosunda tek tek yazılıdır. */
  const SAYI = { one: 'eins', two: 'zwei', three: 'drei', four: 'vier', five: 'fünf', six: 'sechs', seven: 'sieben', eight: 'acht', nine: 'neun', ten: 'zehn',
    eleven: 'elf', twelve: 'zwölf', thirteen: 'dreizehn', fourteen: 'vierzehn', fifteen: 'fünfzehn', sixteen: 'sechzehn', seventeen: 'siebzehn', eighteen: 'achtzehn', nineteen: 'neunzehn', twenty: 'zwanzig',
    'twenty-one': 'einundzwanzig', 'twenty-two': 'zweiundzwanzig', 'twenty-three': 'dreiundzwanzig', 'twenty-four': 'vierundzwanzig', 'twenty-five': 'fünfundzwanzig',
    'twenty-six': 'sechsundzwanzig', 'twenty-seven': 'siebenundzwanzig', 'twenty-eight': 'achtundzwanzig', 'twenty-nine': 'neunundzwanzig', thirty: 'dreißig' };
  Object.keys(SAYI).forEach(en => { kelime['numbers:' + en] = SAYI[en]; });
  Object.assign(kelime, {
    'animals:camel': 'das Kamel',
    'vehicles:car': 'das Auto', 'vehicles:bus': 'der Bus', 'vehicles:bicycle': 'das Fahrrad', 'vehicles:train': 'der Zug', 'vehicles:airplane': 'das Flugzeug', 'vehicles:rocket': 'die Rakete',
    'vehicles:helicopter': 'der Hubschrauber', 'vehicles:boat': 'das Boot', 'vehicles:ship': 'das Schiff', 'vehicles:ambulance': 'der Krankenwagen', 'vehicles:fire truck': 'das Feuerwehrauto',
    'vehicles:police car': 'das Polizeiauto', 'vehicles:tractor': 'der Traktor', 'vehicles:taxi': 'das Taxi', 'vehicles:truck': 'der Lastwagen', 'vehicles:motorcycle': 'das Motorrad',
    'body:face': 'das Gesicht', 'body:eye': 'das Auge', 'body:ear': 'das Ohr', 'body:nose': 'die Nase', 'body:mouth': 'der Mund', 'body:tooth': 'der Zahn', 'body:tongue': 'die Zunge',
    'body:hand': 'die Hand', 'body:arm': 'der Arm', 'body:leg': 'das Bein', 'body:foot': 'der Fuß', 'body:brain': 'das Gehirn',
    'clothes:T-shirt': 'das T-Shirt', 'clothes:pants': 'die Hose', 'clothes:dress': 'das Kleid', 'clothes:hat': 'der Hut', 'clothes:cap': 'die Kappe', 'clothes:shoes': 'die Schuhe',
    'clothes:boots': 'die Stiefel', 'clothes:socks': 'die Socken', 'clothes:gloves': 'die Handschuhe', 'clothes:scarf': 'der Schal', 'clothes:coat': 'die Jacke', 'clothes:glasses': 'die Brille',
    'clothes:backpack': 'der Rucksack',
    'toys:teddy bear': 'der Teddy', 'toys:kite': 'der Drachen', 'toys:balloon': 'der Luftballon', 'toys:drum': 'die Trommel', 'toys:guitar': 'die Gitarre', 'toys:piano': 'das Klavier',
    'toys:trumpet': 'die Trompete', 'toys:puzzle': 'das Puzzle', 'toys:gift': 'das Geschenk', 'toys:robot': 'der Roboter', 'toys:dice': 'der Würfel', 'toys:crayon': 'der Buntstift', 'toys:yo-yo': 'das Jo-Jo',
    'nature:sun': 'die Sonne', 'nature:moon': 'der Mond', 'nature:star': 'der Stern', 'nature:cloud': 'die Wolke', 'nature:rain': 'der Regen', 'nature:snow': 'der Schnee',
    'nature:rainbow': 'der Regenbogen', 'nature:lightning': 'der Blitz', 'nature:tree': 'der Baum', 'nature:flower': 'die Blume', 'nature:leaf': 'das Blatt', 'nature:sea': 'das Meer',
    'nature:mountain': 'der Berg', 'nature:fire': 'das Feuer', 'nature:cactus': 'der Kaktus',
    'home:house': 'das Haus', 'home:door': 'die Tür', 'home:window': 'das Fenster', 'home:bed': 'das Bett', 'home:chair': 'der Stuhl', 'home:sofa': 'das Sofa', 'home:television': 'der Fernseher',
    'home:clock': 'die Uhr', 'home:key': 'der Schlüssel', 'home:book': 'das Buch', 'home:phone': 'das Telefon', 'home:cup': 'die Tasse', 'home:spoon': 'der Löffel', 'home:bathtub': 'die Badewanne',
    'people:mother': 'die Mama', 'people:father': 'der Papa', 'people:baby': 'das Baby', 'people:girl': 'das Mädchen', 'people:boy': 'der Junge', 'people:grandmother': 'die Oma',
    'people:grandfather': 'der Opa', 'people:family': 'die Familie', 'people:friends': 'die Freunde', 'people:teacher': 'die Lehrerin', 'people:doctor': 'der Arzt', 'people:police officer': 'der Polizist',
    'feelings:happy': 'fröhlich', 'feelings:sad': 'traurig', 'feelings:angry': 'wütend', 'feelings:scared': 'ängstlich', 'feelings:surprised': 'überrascht', 'feelings:sleepy': 'müde',
    'feelings:sick': 'krank', 'feelings:cold': 'kalt', 'feelings:hot': 'heiß', 'feelings:silly': 'albern', 'feelings:shy': 'schüchtern',
    'actions:run': 'rennen', 'actions:swim': 'schwimmen', 'actions:dance': 'tanzen', 'actions:sing': 'singen', 'actions:read': 'lesen', 'actions:sleep': 'schlafen', 'actions:eat': 'essen',
    'actions:drink': 'trinken', 'actions:jump': 'hüpfen', 'actions:clap': 'klatschen', 'actions:walk': 'gehen', 'actions:climb': 'klettern',
    'opposites:big': 'groß', 'opposites:small': 'klein', 'opposites:long': 'lang', 'opposites:short': 'kurz', 'opposites:fast': 'schnell', 'opposites:slow': 'langsam',
    'opposites:up': 'oben', 'opposites:down': 'unten', 'opposites:in': 'in', 'opposites:on': 'auf', 'opposites:under': 'unter', 'opposites:next to': 'neben',
    'routine:wake up': 'aufwachen', 'routine:wash my hands': 'Hände waschen', 'routine:brush my teeth': 'Zähne putzen', 'routine:eat breakfast': 'frühstücken',
    'routine:get dressed': 'anziehen', 'routine:go to school': 'zur Schule gehen', 'routine:take a shower': 'duschen', 'routine:read a story': 'eine Geschichte lesen',
    'seasons:spring': 'der Frühling', 'seasons:summer': 'der Sommer', 'seasons:fall': 'der Herbst', 'seasons:winter': 'der Winter', 'seasons:birthday': 'der Geburtstag',
    'seasons:party': 'die Party', 'seasons:candle': 'die Kerze', 'seasons:umbrella': 'der Regenschirm',
    'jobs:firefighter': 'der Feuerwehrmann', 'jobs:chef': 'der Koch', 'jobs:farmer': 'der Bauer', 'jobs:pilot': 'der Pilot', 'jobs:builder': 'der Bauarbeiter', 'jobs:astronaut': 'der Astronaut',
    'jobs:artist': 'der Maler', 'jobs:singer': 'der Sänger', 'jobs:mechanic': 'der Mechaniker', 'jobs:scientist': 'der Forscher',
    'sea:whale': 'der Wal', 'sea:dolphin': 'der Delfin', 'sea:octopus': 'der Oktopus', 'sea:crab': 'die Krabbe', 'sea:shark': 'der Hai', 'sea:jellyfish': 'die Qualle', 'sea:seal': 'die Robbe',
    'sea:penguin': 'der Pinguin', 'sea:shell': 'die Muschel', 'sea:lobster': 'der Hummer',
    'bugs:bee': 'die Biene', 'bugs:ant': 'die Ameise', 'bugs:ladybug': 'der Marienkäfer', 'bugs:snail': 'die Schnecke', 'bugs:spider': 'die Spinne', 'bugs:caterpillar': 'die Raupe',
    'bugs:worm': 'der Wurm', 'bugs:grasshopper': 'der Grashüpfer', 'bugs:plant': 'die Pflanze', 'bugs:sunflower': 'die Sonnenblume',
    'weather:sunglasses': 'die Sonnenbrille', 'weather:shorts': 'die Shorts', 'weather:sandals': 'die Sandalen',
    'space:planet': 'der Planet', 'space:Earth': 'die Erde', 'space:comet': 'der Komet', 'space:alien': 'das Alien', 'space:spaceship': 'das Raumschiff', 'space:telescope': 'das Teleskop',
    'space:satellite': 'der Satellit'
  });
  COGUL.push('clothes:shoes', 'clothes:boots', 'clothes:socks', 'clothes:gloves', 'people:friends', 'weather:shorts', 'weather:sandals');
  SAYILMAZ.push('nature:rain', 'nature:snow', 'nature:fire');
  // Tek olan şeyler: "Das ist die Sonne."
  const BELIRLI = ['nature:sun', 'nature:moon', 'nature:sea', 'space:Earth'];
  // -n alan eril isimler (belirtme hâli): den Affen, den Jungen
  const ZAYIF = { Junge: 'Jungen', Affe: 'Affen', Löwe: 'Löwen', Hase: 'Hasen', Bär: 'Bären', Elefant: 'Elefanten', Astronaut: 'Astronauten', Pilot: 'Piloten', Polizist: 'Polizisten',
    Bauer: 'Bauern', Planet: 'Planeten', Komet: 'Kometen', Satellit: 'Satelliten' };
  // Kalıba uymayan sorular
  const SOR = {
    'feelings:scared': 'Wer hat Angst?', 'feelings:cold': 'Wem ist kalt?', 'feelings:hot': 'Wem ist heiß?',
    'opposites:in': 'Die Katze ist in der Kiste. Such mal!', 'opposites:on': 'Die Katze ist auf der Kiste. Such mal!', 'opposites:under': 'Die Katze ist unter der Kiste. Such mal!',
    'opposites:next to': 'Die Katze ist neben der Kiste. Such mal!',
    'routine:wake up': 'Ich wache auf. Such mal!', 'routine:wash my hands': 'Ich wasche meine Hände. Such mal!', 'routine:brush my teeth': 'Ich putze meine Zähne. Such mal!',
    'routine:eat breakfast': 'Ich frühstücke. Such mal!', 'routine:get dressed': 'Ich ziehe mich an. Such mal!', 'routine:go to school': 'Ich gehe zur Schule. Such mal!',
    'routine:take a shower': 'Ich dusche. Such mal!', 'routine:read a story': 'Ich lese eine Geschichte. Such mal!',
    'seasons:spring': 'Finde den Frühling!', 'seasons:summer': 'Finde den Sommer!', 'seasons:fall': 'Finde den Herbst!', 'seasons:winter': 'Finde den Winter!',
    'seasons:birthday': 'Finde den Geburtstag!', 'seasons:party': 'Finde die Party!', 'seasons:candle': 'Finde die Kerze!', 'seasons:umbrella': 'Finde den Regenschirm!'
  };
  const EK = {};
  // Sayı dizileri ve sayılı kalıplar: İngilizce sayı adları tek tek Almancaya çevrilir, cümle başları büyük yazılır.
  const sy = t => t.replace(/[A-Za-z]+(-[a-z]+)?/g, m => SAYI[m.toLowerCase()] || m).replace(/(^|[!?.] )([a-zäöü])/g, (m, a, b) => a + b.toUpperCase());
  // Dört beş uzun sayı (dreiundzwanzig, vierundzwanzig…) balona sığmaz: o diziler rakamla yazılır, ses yine sayıyı okur.
  const rakamla = t => t.replace(/[A-Za-z]+(-[a-z]+)?/g, m => Object.keys(SAYI).indexOf(m.toLowerCase()) + 1);
  ['One, two, three, four, five!', 'Six, seven, eight, nine, ten!', 'One, two, three, four!', 'Two, three, four, five!', 'Four, five, six, seven!', 'Five, six, seven, eight!', 'Seven, eight, nine, ten!',
    'Eight, nine, ten, eleven!', 'Eleven, twelve, thirteen, fourteen!', 'Thirteen, fourteen, fifteen, sixteen!', 'Fifteen, sixteen, seventeen, eighteen!', 'Seventeen, eighteen, nineteen, twenty!',
    'Four, fourteen! Four, fourteen!', 'Six, sixteen! Six, sixteen!', 'Seven, seventeen! Seven, seventeen!',
    'Eleven, twelve, thirteen, fourteen, fifteen!', 'Sixteen, seventeen, eighteen, nineteen, twenty!',
    'Eighteen, nineteen, twenty, twenty-one!', 'Twenty-one, twenty-two, twenty-three, twenty-four!', 'Twenty-three, twenty-four, twenty-five, twenty-six!',
    'Twenty-five, twenty-six, twenty-seven, twenty-eight!', 'Twenty-seven, twenty-eight, twenty-nine, thirty!',
    'Twenty-one, twenty-two, twenty-three, twenty-four, twenty-five!', 'Twenty-six, twenty-seven, twenty-eight, twenty-nine, thirty!', 'Three, two, one!'
  ].forEach(t => { EK[t] = sy(t).length > 55 ? rakamla(t) : sy(t); });
  Object.keys(SAYI).forEach(en => {
    const E = buyuk(en), D = buyuk(SAYI[en]);
    EK[`It's number ${en}.`] = `Das ist die Zahl ${D}.`; EK[`Hop to ${en}!`] = `Hüpf zur ${D}!`; EK[`Which one is ${en}?`] = `Wo ist die ${D}?`; EK[`I am ${en}!`] = `Ich bin ${SAYI[en]}!`;
  });
  [['Ten', 'one', 'eleven'], ['Ten', 'two', 'twelve'], ['Ten', 'three', 'thirteen'], ['Ten', 'four', 'fourteen'], ['Ten', 'five', 'fifteen'], ['Ten', 'seven', 'seventeen'], ['Ten', 'nine', 'nineteen'],
    ['Twenty', 'one', 'twenty-one'], ['Twenty', 'two', 'twenty-two'], ['Twenty', 'three', 'twenty-three'], ['Twenty', 'four', 'twenty-four'], ['Twenty', 'five', 'twenty-five'],
    ['Twenty', 'seven', 'twenty-seven'], ['Twenty', 'nine', 'twenty-nine']
  ].forEach(([a, b, c]) => { EK[`${a} and ${b} make ${c}!`] = `${buyuk(SAYI[a.toLowerCase()])} und ${SAYI[b]} sind ${SAYI[c]}!`; });
  // İsimlerin düzenli kalıpları
  Object.keys(kelime).forEach(k => {
    const v = kelime[k]; if (!cins(v)) return;
    const en = k.split(':')[1], an = /^[aeiou]/i.test(en) ? 'an' : 'a', art = v.split(' ')[0], n = yalin(v), cog = COGUL.indexOf(k) > -1;
    const ein = art === 'die' ? 'eine' : 'ein', akk = (art === 'der' ? 'den' : art) + ' ' + (art === 'der' && ZAYIF[n] || n);
    EK[`Find the ${en}!`] = `Finde ${akk}!`; EK[`Give Nini the ${en}!`] = `Gib Nini ${akk}!`;
    if (cog) return;
    EK[`It's ${an} ${en}.`] = `Das ist ${ein} ${n}.`; EK[`You are ${an} ${en}!`] = `Du bist ${ein} ${n}!`;
    EK[`Here it is! ${buyuk(an)} ${en}!`] = `Da ist ${{ der: 'er', die: 'sie', das: 'es' }[art]}! ${buyuk(ein)} ${n}!`;
  });
  // Eylemler: "I can run." / "Nini says: run!"
  const EMIR = { run: 'Renn', swim: 'Schwimm', dance: 'Tanz', sing: 'Sing', read: 'Lies', sleep: 'Schlaf', eat: 'Iss', drink: 'Trink', jump: 'Hüpf', clap: 'Klatsch', walk: 'Geh', climb: 'Kletter' };
  Object.keys(EMIR).forEach(en => { EK[`I can ${en}.`] = `Ich kann ${kelime['actions:' + en]}.`; EK[`Nini says: ${en}!`] = `Nini sagt: ${EMIR[en]}!`; });
  Object.assign(EK, {
    // ---- yeni düğmeler ve başlıklar ----
    'Try at home': 'Zu Hause üben', 'Home': 'Start', 'Next': 'Weiter', 'You finished everything!': 'Alles geschafft!', 'Play': 'Spielen', 'Worksheet': 'Arbeitsblatt',
    'Great job! Press the green button.': 'Toll gemacht! Drück den grünen Knopf.', 'Colors and shapes': 'Farben und Formen', 'Color chant': 'Farben-Reim', 'Color chant 2': 'Farben-Reim 2',
    'What color is it?': 'Welche Farbe ist das?', 'Draw and color.': 'Zeichne und male aus.',
    'Color the apple red!': 'Mal den Apfel rot an!', 'Color the sun yellow!': 'Mal die Sonne gelb an!', 'Color the leaf green!': 'Mal das Blatt grün an!', 'Color the fish blue!': 'Mal den Fisch blau an!',
    'Color the heart pink!': 'Mal das Herz rosa an!', 'Color the carrot orange!': 'Mal die Karotte orange an!', 'Color the balloon purple!': 'Mal den Luftballon lila an!',
    'Color the star yellow!': 'Mal den Stern gelb an!', 'Color the flower pink!': 'Mal die Blume rosa an!', 'Color the car red!': 'Mal das Auto rot an!',
    'Numbers 1–10': 'Zahlen 1–10', 'My body and family': 'Körper und Familie', 'Vehicles': 'Fahrzeuge', 'My home and clothes': 'Zuhause und Kleidung',
    'Nature and weather': 'Natur und Wetter', 'Play and feelings': 'Spielen und Gefühle', 'Opposites and places': 'Gegenteile und Orte', 'My day': 'Mein Tag', 'Seasons': 'Jahreszeiten',
    'Numbers 11–20': 'Zahlen 11–20', 'Numbers 21–30': 'Zahlen 21–30', 'Jobs': 'Berufe', 'Sea animals': 'Meerestiere', 'Bugs and garden': 'Käfer und Garten', 'Space': 'Weltall',

    // ---- Sayılar ----
    'Three ducks!': 'Drei Enten!', 'Two cats!': 'Zwei Katzen!', 'Four balls!': 'Vier Bälle!', 'One sun!': 'Eine Sonne!', 'How many ducks?': 'Wie viele Enten?', 'How many cats?': 'Wie viele Katzen?',
    'How many balls?': 'Wie viele Bälle?', 'How many suns?': 'Wie viele Sonnen?', 'Three bananas!': 'Drei Bananen!', 'One cat!': 'Eine Katze!', 'Five eggs!': 'Fünf Eier!', 'Two dogs!': 'Zwei Hunde!',
    'Six ducks!': 'Sechs Enten!', 'Four cars!': 'Vier Autos!', 'How many apples?': 'Wie viele Äpfel?', 'Two apples!': 'Zwei Äpfel!', 'How many bananas?': 'Wie viele Bananen?',
    'How many eggs?': 'Wie viele Eier?', 'How many dogs?': 'Wie viele Hunde?', 'How many cars?': 'Wie viele Autos?',
    'Three apples!': 'Drei Äpfel!', 'Two bananas!': 'Zwei Bananen!', 'Four eggs!': 'Vier Eier!', 'One carrot!': 'Eine Karotte!', 'Five cookies!': 'Fünf Kekse!',
    'Three apples, please!': 'Drei Äpfel, bitte!', 'Two bananas, please!': 'Zwei Bananen, bitte!', 'Four eggs, please!': 'Vier Eier, bitte!', 'One carrot, please!': 'Eine Karotte, bitte!',
    'Five cookies, please!': 'Fünf Kekse, bitte!',
    'Six eggs!': 'Sechs Eier!', 'Eight flowers!': 'Acht Blumen!', 'Seven cars!': 'Sieben Autos!', 'Ten stars!': 'Zehn Sterne!', 'Nine balloons!': 'Neun Luftballons!',
    'How many flowers?': 'Wie viele Blumen?', 'How many stars?': 'Wie viele Sterne?', 'How many balloons?': 'Wie viele Luftballons?',
    'Counting chant': 'Zähl-Reim', 'I can count from one to ten!': 'Ich kann von eins bis zehn zählen!', 'The Number Song': 'Das Zahlenlied',
    'Nini Counts to Ten': 'Nini zählt bis zehn', 'One little owl.': 'Eine kleine Eule.', 'Hello, Nini!': 'Hallo, Nini!', 'Two happy dogs.': 'Zwei fröhliche Hunde.', 'Woof, woof!': 'Wau, wau!',
    'Three red apples.': 'Drei rote Äpfel.', 'Yum, yum!': 'Mmm, lecker!', 'Four little ducks.': 'Vier kleine Enten.', 'Five green frogs.': 'Fünf grüne Frösche.', 'Jump, jump, jump!': 'Hüpf, hüpf, hüpf!',
    'Six pretty flowers.': 'Sechs schöne Blumen.', 'Nini likes flowers.': 'Nini mag Blumen.', 'Seven busy bees.': 'Sieben fleißige Bienen.', 'Buzz, buzz, buzz!': 'Summ, summ, summ!',
    'Eight little birds.': 'Acht kleine Vögel.', 'Tweet, tweet!': 'Piep, piep!', 'Nine big balloons.': 'Neun große Luftballons.', 'Up, up, up!': 'Hoch, hoch, hoch!',
    'Ten bright stars.': 'Zehn helle Sterne.', 'Nini can count to ten!': 'Nini kann bis zehn zählen!',
    'Three red balloons!': 'Drei rote Luftballons!', 'Two blue balloons!': 'Zwei blaue Luftballons!', 'Four yellow balloons!': 'Vier gelbe Luftballons!', 'Five green balloons!': 'Fünf grüne Luftballons!',
    'Six pink balloons!': 'Sechs rosa Luftballons!',
    'Eight balloons!': 'Acht Luftballons!', 'Ten fish!': 'Zehn Fische!', 'Three balls!': 'Drei Bälle!', 'Nine strawberries!': 'Neun Erdbeeren!', 'Seven birds!': 'Sieben Vögel!', 'One bus!': 'Ein Bus!',
    'Seven stars!': 'Sieben Sterne!', 'How many fish?': 'Wie viele Fische?', 'How many strawberries?': 'Wie viele Erdbeeren?', 'How many birds?': 'Wie viele Vögel?', 'How many buses?': 'Wie viele Busse?',
    'Blast off!': 'Abflug!',
    'Two tens make twenty!': 'Zwei Zehner sind zwanzig!', 'Teen chant': 'Zehner-Reim', 'Thirteen apples!': 'Dreizehn Äpfel!', 'Fifteen balloons!': 'Fünfzehn Luftballons!', 'Eleven ducks!': 'Elf Enten!',
    'Eighteen cars!': 'Achtzehn Autos!', 'Sixteen flowers!': 'Sechzehn Blumen!', 'Twelve stars!': 'Zwölf Sterne!', 'I can count to twenty!': 'Ich kann bis zwanzig zählen!', 'Count to Twenty': 'Zähl bis zwanzig',
    'Twenty-one, twenty-two, twenty-three, clap!': 'Einundzwanzig, zweiundzwanzig, dreiundzwanzig, klatsch!', 'Twenty-four, twenty-five, twenty-six, jump!': 'Vierundzwanzig, fünfundzwanzig, sechsundzwanzig, hüpf!',
    'Clap and jump': 'Klatschen und hüpfen', 'Three tens make thirty!': 'Drei Zehner sind dreißig!', 'I can count to thirty!': 'Ich kann bis dreißig zählen!', 'Count to Thirty': 'Zähl bis dreißig',

    // ---- Vücudum ve ailem ----
    'This is my eye.': 'Das ist mein Auge.', 'This is my ear.': 'Das ist mein Ohr.', 'This is my nose.': 'Das ist meine Nase.', 'This is my mouth.': 'Das ist mein Mund.',
    'This is my hand.': 'Das ist meine Hand.', 'This is my foot.': 'Das ist mein Fuß.', 'This is my arm.': 'Das ist mein Arm.', 'This is my leg.': 'Das ist mein Bein.',
    'Hand, hand, clap, clap, clap!': 'Hand, Hand, klatsch, klatsch, klatsch!', 'Foot, foot, stomp, stomp, stomp!': 'Fuß, Fuß, stampf, stampf, stampf!',
    'Arm, arm, wave, wave, wave!': 'Arm, Arm, wink, wink, wink!', 'Leg, leg, jump, jump, jump!': 'Bein, Bein, hüpf, hüpf, hüpf!', 'Body chant': 'Körper-Reim',
    'Here is my eye!': 'Hier ist mein Auge!', 'Here is my hand!': 'Hier ist meine Hand!', 'Here is my ear!': 'Hier ist mein Ohr!', 'Here is my foot!': 'Hier ist mein Fuß!',
    'Here is my mouth!': 'Hier ist mein Mund!', 'Here is my leg!': 'Hier ist mein Bein!', 'Here is my nose!': 'Hier ist meine Nase!',
    'Where is your nose?': 'Wo ist deine Nase?', 'Where is your eye?': 'Wo ist dein Auge?', 'Where is your hand?': 'Wo ist deine Hand?', 'Where is your ear?': 'Wo ist dein Ohr?',
    'Where is your foot?': 'Wo ist dein Fuß?', 'Where is your mouth?': 'Wo ist dein Mund?', 'Where is your leg?': 'Wo ist dein Bein?',
    'Nini says: touch your nose!': 'Nini sagt: Fass deine Nase an!', 'Nini says: touch your ear!': 'Nini sagt: Fass dein Ohr an!', 'Nini says: clap your hands!': 'Nini sagt: Klatsch in die Hände!',
    'Nini says: stomp your feet!': 'Nini sagt: Stampf mit den Füßen!', 'Nini says: close your eyes!': 'Nini sagt: Mach die Augen zu!', 'Nini says: open your mouth!': 'Nini sagt: Mach den Mund auf!',
    'This is my mother.': 'Das ist meine Mama.', 'This is my father.': 'Das ist mein Papa.', 'This is the baby.': 'Das ist das Baby.', 'This is my grandmother.': 'Das ist meine Oma.',
    'Mother, mother, I love you!': 'Mama, Mama, ich hab dich lieb!', 'Father, father, I love you!': 'Papa, Papa, ich hab dich lieb!', 'Baby, baby, peekaboo!': 'Baby, Baby, kuckuck!',
    'Grandmother, grandmother, hug, hug, hug!': 'Oma, Oma, drück, drück, drück!', 'Family chant': 'Familien-Reim',
    'This is a girl.': 'Das ist ein Mädchen.', 'This is a boy.': 'Das ist ein Junge.', 'This is my grandfather.': 'Das ist mein Opa.', 'This is my teacher.': 'Das ist meine Lehrerin.',
    'Here is my father!': 'Hier ist mein Papa!', 'Here is the baby!': 'Hier ist das Baby!', 'Here is the teacher!': 'Hier ist die Lehrerin!', 'Here is my grandmother!': 'Hier ist meine Oma!',
    'Here is the girl!': 'Hier ist das Mädchen!', 'Here is the boy!': 'Hier ist der Junge!', 'Who is it?': 'Wer ist das?', "It's my mother.": 'Das ist meine Mama.',
    'Where is my father?': 'Wo ist mein Papa?', 'Where is my grandmother?': 'Wo ist meine Oma?',

    // ---- Taşıtlar ----
    'Car, car, beep, beep, beep!': 'Auto, Auto, tut, tut, tut!', 'Bus, bus, vroom, vroom, vroom!': 'Bus, Bus, brumm, brumm, brumm!', 'Train, train, choo, choo, choo!': 'Zug, Zug, tsch, tsch, tsch!',
    'Bicycle, bicycle, ring, ring, ring!': 'Fahrrad, Fahrrad, kling, kling, kling!', 'Wheels chant': 'Räder-Reim',
    'The Bus Trip': 'Die Busfahrt', "Let's go to the park!": 'Wir fahren in den Park!', 'How do we go?': 'Womit fahren wir?', 'All aboard!': 'Alle einsteigen!',
    'Look! Something long is coming.': 'Schau! Da kommt etwas Langes.', 'Choo, choo!': 'Tsch, tsch!', 'Nini wants to ride.': 'Nini will fahren.', 'It has two wheels.': 'Es hat zwei Räder.',
    'Ring, ring!': 'Kling, kling!', 'What a fun ride!': 'Was für eine tolle Fahrt!', 'Bye-bye!': 'Tschüss!',
    'Rocket, rocket, zoom, zoom, zoom!': 'Rakete, Rakete, zisch, zisch, zisch!', 'Boat, boat, row, row, row!': 'Boot, Boot, ruder, ruder, ruder!',
    'Helicopter, helicopter, round and round!': 'Hubschrauber, Hubschrauber, rundherum!', 'Ship, ship, toot, toot, toot!': 'Schiff, Schiff, tuut, tuut, tuut!', 'Sky and sea chant': 'Himmel-und-Meer-Reim',
    'It says choo, choo. What is it?': 'Es macht tsch, tsch. Was ist das?', 'It says beep, beep. What is it?': 'Es macht tut, tut. Was ist das?', 'It says ring, ring. What is it?': 'Es macht kling, kling. Was ist das?',
    'A car goes on the road.': 'Ein Auto fährt auf der Straße.', 'A rocket goes in the sky.': 'Eine Rakete fliegt am Himmel.', 'A bus goes on the road.': 'Ein Bus fährt auf der Straße.',
    'A helicopter goes in the sky.': 'Ein Hubschrauber fliegt am Himmel.', 'A bicycle goes on the road.': 'Ein Fahrrad fährt auf der Straße.', 'An airplane goes in the sky.': 'Ein Flugzeug fliegt am Himmel.',
    'Road or sky?': 'Straße oder Himmel?',
    'Nini in Space': 'Nini im Weltall', 'Nini is going to space!': 'Nini fliegt ins Weltall!', 'Three, two, one, go!': 'Drei, zwei, eins, los!', 'The rocket flies up, up, up.': 'Die Rakete fliegt hoch, hoch, hoch.',
    'The sky is dark.': 'Der Himmel ist dunkel.', 'A shiny star!': 'Ein heller Stern!', 'Nini sees something big and round.': 'Nini sieht etwas Großes, Rundes.', 'Find the moon!': 'Finde den Mond!',
    'Hello, moon!': 'Hallo, Mond!', 'Nini is on the moon!': 'Nini ist auf dem Mond!', 'Hooray!': 'Hurra!',

    // ---- Evim ve kıyafetler ----
    'Time for Bed': 'Ab ins Bett', 'Nini is sleepy!': 'Nini ist müde!', "It's time for bed!": 'Zeit fürs Bett!', 'A cozy bed!': 'Ein kuscheliges Bett!', 'Nini wants the teddy bear.': 'Nini will den Teddy.',
    'Look out of the window.': 'Schau aus dem Fenster.', 'Something is in the sky.': 'Da ist etwas am Himmel.', 'Sweet dreams!': 'Träum süß!',
    'Put on your hat.': 'Setz deinen Hut auf.', 'Put on your shoes.': 'Zieh deine Schuhe an.', 'Put on your socks.': 'Zieh deine Socken an.', 'Put on your coat.': 'Zieh deine Jacke an.',
    'Hat, hat, on my head!': 'Hut, Hut, auf den Kopf!', 'Shoes, shoes, on my feet!': 'Schuhe, Schuhe, an die Füße!', 'Gloves, gloves, on my hands!': 'Handschuhe, Handschuhe, an die Hände!',
    'Coat, coat, zip, zip, zip!': 'Jacke, Jacke, zipp, zipp, zipp!', 'Getting dressed chant': 'Anzieh-Reim',
    "I'm wearing a dress.": 'Ich trage ein Kleid.', "I'm wearing a scarf.": 'Ich trage einen Schal.', "I'm wearing gloves.": 'Ich trage Handschuhe.', "I'm wearing boots.": 'Ich trage Stiefel.',
    'Getting Dressed': 'Nini zieht sich an', "It's cold today!": 'Heute ist es kalt!', "Let's help Nini get dressed!": 'Wir helfen Nini beim Anziehen!', 'Put on your hat!': 'Setz deinen Hut auf!',
    'Brr! Nini is cold.': 'Brr! Nini friert.', 'Nini needs a coat.': 'Nini braucht eine Jacke.', 'Warm and cozy!': 'Schön warm!', 'One more thing!': 'Noch etwas!',
    'What goes on your feet?': 'Was kommt an die Füße?', 'Shoes on!': 'Schuhe an!', 'Nini is ready!': 'Nini ist fertig!', "Let's go outside!": 'Wir gehen raus!',

    // ---- Doğa ve hava ----
    'I see the sun.': 'Ich sehe die Sonne.', 'I see the moon.': 'Ich sehe den Mond.', 'I see a star.': 'Ich sehe einen Stern.', 'I see a tree.': 'Ich sehe einen Baum.',
    'I see a flower.': 'Ich sehe eine Blume.', 'I see a leaf.': 'Ich sehe ein Blatt.', 'I see the sea.': 'Ich sehe das Meer.', 'I see a mountain.': 'Ich sehe einen Berg.',
    "It's rainy.": 'Es regnet.', "It's snowy.": 'Es schneit.', "It's cloudy.": 'Es ist bewölkt.', 'I see a rainbow.': 'Ich sehe einen Regenbogen.', "It's sunny.": 'Die Sonne scheint.',
    'Rain, rain, drip, drip, drip!': 'Regen, Regen, tropf, tropf, tropf!', 'Snow, snow, cold, cold, cold!': 'Schnee, Schnee, kalt, kalt, kalt!', 'Sun, sun, hot, hot, hot!': 'Sonne, Sonne, heiß, heiß, heiß!',
    'Rainbow, rainbow, wow, wow, wow!': 'Regenbogen, Regenbogen, wow, wow, wow!', 'Weather chant': 'Wetter-Reim',
    'Here it is! The moon!': 'Da ist er! Der Mond!', "What's the weather like?": 'Wie ist das Wetter?', "It's rainy. Find it!": 'Es regnet. Such mal!', "It's snowy. Find it!": 'Es schneit. Such mal!',
    "It's cloudy. Find it!": 'Es ist bewölkt. Such mal!', "It's sunny. Find it!": 'Die Sonne scheint. Such mal!',
    'A Rainy Day': 'Ein Regentag', "It's rainy today!": 'Heute regnet es!', "Let's get ready!": 'Wir machen uns fertig!', 'Boots on!': 'Stiefel an!', 'Drip, drop! Nini is wet.': 'Tropf, tropf! Nini ist nass.',
    'Nice and dry!': 'Schön trocken!', 'The rain stops.': 'Der Regen hört auf.', 'The sun comes out.': 'Die Sonne kommt heraus.', 'Wow! A rainbow!': 'Wow! Ein Regenbogen!',
    'The rain is gone!': 'Der Regen ist weg!', 'What a pretty day!': 'Was für ein schöner Tag!',
    'Put on the sunglasses!': 'Setz die Sonnenbrille auf!', 'Put on the shorts!': 'Zieh die Shorts an!', 'Put on the boots!': 'Zieh die Stiefel an!', 'Take the umbrella!': 'Nimm den Regenschirm!',
    'Put on the scarf!': 'Zieh den Schal an!', 'Put on the gloves!': 'Zieh die Handschuhe an!',

    // ---- Oyun ve duygular ----
    'I have a ball.': 'Ich habe einen Ball.', 'I have a teddy bear.': 'Ich habe einen Teddy.', 'I have a kite.': 'Ich habe einen Drachen.', 'I have a balloon.': 'Ich habe einen Luftballon.',
    'Nini’s Birthday': 'Ninis Geburtstag', "It's Nini's birthday!": 'Nini hat Geburtstag!', "Let's have a party!": 'Wir feiern eine Party!', 'Yummy cake!': 'Leckerer Kuchen!',
    'A party needs balloons.': 'Zur Party gehören Luftballons.', 'Give Nini a balloon!': 'Gib Nini einen Luftballon!', 'Look! Something for Nini.': 'Schau! Etwas für Nini.',
    'What is in the box?': 'Was ist in der Kiste?', 'A gift for Nini!': 'Ein Geschenk für Nini!', 'Happy birthday, Nini!': 'Alles Gute zum Geburtstag, Nini!',
    'Run, run, run with me!': 'Renn, renn, renn mit mir!', 'Dance, dance, dance with me!': 'Tanz, tanz, tanz mit mir!', 'Sing, sing, sing with me!': 'Sing, sing, sing mit mir!',
    'Swim, swim, swim with me!': 'Schwimm, schwimm, schwimm mit mir!', 'Action chant': 'Bewegungs-Reim',
    'The horse can run!': 'Das Pferd kann rennen!', 'The bird can sing!': 'Der Vogel kann singen!', 'The frog can jump!': 'Der Frosch kann hüpfen!', 'The monkey can climb!': 'Der Affe kann klettern!',
    'The duck can swim!': 'Die Ente kann schwimmen!', 'The teacher can read!': 'Die Lehrerin kann lesen!', 'The fish can swim!': 'Der Fisch kann schwimmen!',
    "I'm happy.": 'Ich bin fröhlich.', "I'm sad.": 'Ich bin traurig.', "I'm angry.": 'Ich bin wütend.', "I'm sleepy.": 'Ich bin müde.', "I'm scared.": 'Ich habe Angst.',
    "I'm surprised.": 'Ich bin überrascht.', "I'm hot.": 'Mir ist heiß.', "I'm cold.": 'Mir ist kalt.',
    'Happy, happy, ha, ha, ha!': 'Fröhlich, fröhlich, ha, ha, ha!', 'Sad, sad, boo, hoo, hoo!': 'Traurig, traurig, buhu, buhu!', 'Sleepy, sleepy, yawn, yawn, yawn!': 'Müde, müde, gähn, gähn, gähn!',
    'Angry, angry, grr, grr, grr!': 'Wütend, wütend, grr, grr, grr!', 'Feelings chant': 'Gefühle-Reim', 'How are you?': 'Wie geht es dir?',

    // ---- Zıtlıklar ve yerler ----
    "It's big.": 'Das ist groß.', "It's small.": 'Das ist klein.', "It's long.": 'Das ist lang.', "It's short.": 'Das ist kurz.', "It's fast.": 'Das ist schnell.', "It's slow.": 'Das ist langsam.',
    'Go up!': 'Nach oben!', 'Go down!': 'Nach unten!', "It's up.": 'Das ist oben.',
    'Big and small, big and small!': 'Groß und klein, groß und klein!', 'Long and short, long and short!': 'Lang und kurz, lang und kurz!',
    'Fast and slow, fast and slow!': 'Schnell und langsam, schnell und langsam!', 'Up and down, up and down!': 'Oben und unten, oben und unten!', 'Opposites chant': 'Gegenteil-Reim',
    'The cat is in the box.': 'Die Katze ist in der Kiste.', 'The cat is on the box.': 'Die Katze ist auf der Kiste.', 'The cat is under the box.': 'Die Katze ist unter der Kiste.',
    'The cat is next to the box.': 'Die Katze ist neben der Kiste.', "It's in the box.": 'Sie ist in der Kiste.',
    'Where is the cat? On the box!': 'Wo ist die Katze? Auf der Kiste!', 'Where is the cat? In the box!': 'Wo ist die Katze? In der Kiste!',
    'Where is the cat? Next to the box!': 'Wo ist die Katze? Neben der Kiste!', 'Where is the cat? Under the box!': 'Wo ist die Katze? Unter der Kiste!',
    'No!': 'Nein!', 'I love my teddy bear!': 'Ich hab meinen Teddy lieb!', 'Where is my teddy bear?': 'Wo ist mein Teddy?', 'Is it on the bed?': 'Ist er auf dem Bett?',
    'Is it under the chair?': 'Ist er unter dem Stuhl?', 'Is it in the box?': 'Ist er in der Kiste?', 'Yes! Here it is!': 'Ja! Da ist er!',
    'The dog is under the table.': 'Der Hund ist unter dem Tisch.', 'The rabbit is on the table.': 'Der Hase ist auf dem Tisch.', 'The ball is next to the box.': 'Der Ball ist neben der Kiste.',
    'The duck is under the table.': 'Die Ente ist unter dem Tisch.', 'The teddy bear is on the table.': 'Der Teddy ist auf dem Tisch.',

    // ---- Günüm ----
    'I wake up.': 'Ich wache auf.', 'I wash my hands.': 'Ich wasche meine Hände.', 'I brush my teeth.': 'Ich putze meine Zähne.', 'I eat breakfast.': 'Ich frühstücke.',
    'I get dressed.': 'Ich ziehe mich an.', 'I go to school.': 'Ich gehe zur Schule.', 'I take a shower.': 'Ich dusche.', 'I read a story.': 'Ich lese eine Geschichte.',
    'Wake up, wake up, good morning!': 'Wach auf, wach auf, guten Morgen!', 'Wash, wash, wash my hands!': 'Wasch, wasch, wasch die Hände!', 'Brush, brush, brush my teeth!': 'Putz, putz, putz die Zähne!',
    'Eat, eat, eat my breakfast!': 'Iss, iss, iss dein Frühstück!', 'Morning chant': 'Morgen-Reim',
    'It is morning. What do I do?': 'Es ist Morgen. Was mache ich?', 'My hands are dirty. What do I do?': 'Die Hände sind schmutzig. Was mache ich?', 'I am hungry. What do I do?': 'Ich habe Hunger. Was mache ich?',
    'I am dirty. What do I do?': 'Ich bin schmutzig. Was mache ich?', 'I am cold. What do I do?': 'Mir ist kalt. Was mache ich?', 'It is night. What do I do?': 'Es ist Nacht. Was mache ich?',
    'After breakfast, what do I do?': 'Was mache ich nach dem Frühstück?',
    'In the morning, I wake up.': 'Am Morgen wache ich auf.', 'Then I wash my hands.': 'Dann wasche ich meine Hände.', 'Then I eat breakfast.': 'Dann frühstücke ich.',
    'Then I brush my teeth.': 'Dann putze ich meine Zähne.', 'Then I go to school.': 'Dann gehe ich zur Schule.', 'At night, I read a story.': 'Am Abend lese ich eine Geschichte.',

    // ---- Mevsimler ----
    "It's spring.": 'Es ist Frühling.', "It's summer.": 'Es ist Sommer.', 'The leaves are falling.': 'Die Blätter fallen.', "It's winter.": 'Es ist Winter.',
    'Spring, spring, flowers grow!': 'Frühling, Frühling, Blumen blühen!', 'Summer, summer, the sun is hot!': 'Sommer, Sommer, die Sonne ist heiß!',
    'Leaves are falling, red and brown!': 'Blätter fallen, rot und braun!', 'Winter, winter, let it snow!': 'Winter, Winter, lass es schneien!', 'Seasons chant': 'Jahreszeiten-Reim',
    'What season is it?': 'Welche Jahreszeit ist es?', 'It is snowy. What season is it?': 'Es schneit. Welche Jahreszeit ist es?', 'It is hot. What season is it?': 'Es ist heiß. Welche Jahreszeit ist es?',
    'Flowers grow. What season is it?': 'Blumen blühen. Welche Jahreszeit ist es?', 'Leaves are falling. What season is it?': 'Blätter fallen. Welche Jahreszeit ist es?',
    'I wear a scarf. What season is it?': 'Ich trage einen Schal. Welche Jahreszeit?', 'I eat ice cream. What season is it?': 'Ich esse Eis. Welche Jahreszeit ist es?',
    "It's my birthday!": 'Ich habe Geburtstag!', 'Blow out the candle!': 'Puste die Kerze aus!', 'Take your umbrella!': 'Nimm deinen Regenschirm!',
    'A Snowy Day': 'Ein Schneetag', "It's winter!": 'Es ist Winter!', "Let's play in the snow!": 'Wir spielen im Schnee!', 'Warm hands!': 'Warme Hände!', 'Nini makes a snowman.': 'Nini baut einen Schneemann.',
    'The snowman needs a nose!': 'Der Schneemann braucht eine Nase!', 'Give the snowman a carrot!': 'Gib dem Schneemann eine Karotte!', 'A carrot nose!': 'Eine Karottennase!',
    'Look up at the sky.': 'Schau zum Himmel.', 'Something white is falling.': 'Etwas Weißes fällt herunter.', "It's snowing!": 'Es schneit!', 'What a fun snow day!': 'Was für ein toller Schneetag!',
    "Brr! Let's go home!": 'Brr! Wir gehen heim!',

    // ---- Meslekler ----
    'I am a firefighter.': 'Ich bin Feuerwehrmann.', 'I am a chef.': 'Ich bin Koch.', 'I am a farmer.': 'Ich bin Bauer.', 'I am a pilot.': 'Ich bin Pilot.', 'I am a builder.': 'Ich bin Bauarbeiter.',
    'I am an astronaut.': 'Ich bin Astronaut.', 'I am an artist.': 'Ich bin Maler.', 'I am a singer.': 'Ich bin Sänger.', 'I am a mechanic.': 'Ich bin Mechaniker.', 'I am a scientist.': 'Ich bin Forscher.',
    'I am a doctor.': 'Ich bin Arzt.', 'I am a police officer.': 'Ich bin Polizist.',
    'Firefighter, firefighter, splash, splash, splash!': 'Feuerwehrmann, Feuerwehrmann, spritz, spritz, spritz!', 'Chef, chef, stir, stir, stir!': 'Koch, Koch, rühr, rühr, rühr!',
    'Farmer, farmer, dig, dig, dig!': 'Bauer, Bauer, grab, grab, grab!', 'Pilot, pilot, zoom, zoom, zoom!': 'Pilot, Pilot, zisch, zisch, zisch!', 'Jobs chant': 'Berufe-Reim',
    'You are a chef!': 'Du bist Koch!', 'You are a pilot!': 'Du bist Pilot!', 'You are a firefighter!': 'Du bist Feuerwehrmann!', 'You are a farmer!': 'Du bist Bauer!',
    'You are an astronaut!': 'Du bist Astronaut!', 'You are a mechanic!': 'Du bist Mechaniker!',
    'I cook food. Who am I?': 'Ich koche Essen. Wer bin ich?', 'I fly a plane. Who am I?': 'Ich fliege ein Flugzeug. Wer bin ich?', 'I put out fires. Who am I?': 'Ich lösche Feuer. Wer bin ich?',
    'I grow food. Who am I?': 'Ich baue Gemüse an. Wer bin ich?', 'I go to space. Who am I?': 'Ich fliege ins Weltall. Wer bin ich?', 'I fix cars. Who am I?': 'Ich repariere Autos. Wer bin ich?',
    'The firefighter needs a fire truck.': 'Der Feuerwehrmann braucht ein Feuerwehrauto.', 'The farmer needs a tractor.': 'Der Bauer braucht einen Traktor.',
    'The astronaut needs a rocket.': 'Der Astronaut braucht eine Rakete.', 'The chef makes soup.': 'Der Koch kocht Suppe.', 'The artist draws with a crayon.': 'Der Maler malt mit einem Buntstift.',
    'The singer plays the guitar.': 'Der Sänger spielt Gitarre.', 'The mechanic fixes the car.': 'Der Mechaniker repariert das Auto.',
    'The police officer needs a police car.': 'Der Polizist braucht ein Polizeiauto.', 'The teacher reads a book.': 'Die Lehrerin liest ein Buch.',
    'Builder, builder, bang, bang, bang!': 'Bauarbeiter, Bauarbeiter, bumm, bumm, bumm!', 'Artist, artist, paint, paint, paint!': 'Maler, Maler, mal, mal, mal!',
    'Singer, singer, la, la, la!': 'Sänger, Sänger, la, la, la!', 'Astronaut, astronaut, up, up, up!': 'Astronaut, Astronaut, hoch, hoch, hoch!', 'Busy hands': 'Fleißige Hände',
    'I can be a chef!': 'Ich kann Koch werden!', 'I can be an artist!': 'Ich kann Maler werden!', 'I can be a singer!': 'Ich kann Sänger werden!', 'I can be a farmer!': 'Ich kann Bauer werden!',
    'I can be an astronaut!': 'Ich kann Astronaut werden!', 'What can I be?': 'Was kann ich werden?', 'I like to cook.': 'Ich koche gern.', 'I like to paint.': 'Ich male gern.',
    'I like to sing.': 'Ich singe gern.', 'I like plants and animals.': 'Ich mag Pflanzen und Tiere.', 'I like the stars.': 'Ich mag die Sterne.', 'And you?': 'Und du?',
    'What can you be?': 'Was kannst du werden?',

    // ---- Deniz canlıları ----
    'The whale is very big.': 'Der Wal ist sehr groß.', 'The dolphin can jump.': 'Der Delfin kann springen.', 'The octopus has eight arms.': 'Der Oktopus hat acht Arme.', 'The crab is red.': 'Die Krabbe ist rot.',
    'Whale, whale, splash, splash, splash!': 'Wal, Wal, platsch, platsch, platsch!', 'Dolphin, dolphin, jump, jump, jump!': 'Delfin, Delfin, spring, spring, spring!',
    'Crab, crab, snip, snip, snip!': 'Krabbe, Krabbe, schnipp, schnipp, schnipp!', 'Octopus, octopus, wiggle, wiggle, wiggle!': 'Oktopus, Oktopus, wackel, wackel, wackel!', 'Under the sea': 'Unter dem Meer',
    'The shark has big teeth.': 'Der Hai hat große Zähne.', 'The jellyfish goes up and down.': 'Die Qualle schwebt auf und ab.', 'The seal can clap.': 'Die Robbe kann klatschen.',
    'The penguin can swim.': 'Der Pinguin kann schwimmen.', 'The lobster has big claws.': 'Der Hummer hat große Scheren.',
    'I have eight arms. Who am I?': 'Ich habe acht Arme. Wer bin ich?', 'I am very, very big. Who am I?': 'Ich bin sehr, sehr groß. Wer bin ich?', 'I can jump. Who am I?': 'Ich kann springen. Wer bin ich?',
    'I like ice and snow. Who am I?': 'Ich mag Eis und Schnee. Wer bin ich?', 'I have big teeth. Who am I?': 'Ich habe große Zähne. Wer bin ich?',
    'I find a shell.': 'Ich finde eine Muschel.', 'The turtle swims in the sea.': 'Die Schildkröte schwimmt im Meer.', 'The little fish swims.': 'Der kleine Fisch schwimmt.',
    'A whale lives in the sea.': 'Ein Wal lebt im Meer.', 'A lion lives on land.': 'Ein Löwe lebt an Land.', 'An octopus lives in the sea.': 'Ein Oktopus lebt im Meer.', 'A cow lives on land.': 'Eine Kuh lebt an Land.',
    'A shark lives in the sea.': 'Ein Hai lebt im Meer.', 'A rabbit lives on land.': 'Ein Hase lebt an Land.', 'Sea or land?': 'Meer oder Land?',
    'A little crab!': 'Eine kleine Krabbe!', 'An octopus with eight arms!': 'Ein Oktopus mit acht Armen!', 'A dolphin! Jump, jump!': 'Ein Delfin! Spring, spring!', 'A shark with big teeth!': 'Ein Hai mit großen Zähnen!',
    'A big, big whale!': 'Ein großer, großer Wal!', 'Who lives in the sea?': 'Wer lebt im Meer?', 'And who is in the boat?': 'Und wer ist im Boot?', 'Nini! Hello, sea!': 'Nini! Hallo, Meer!',

    // ---- Böcekler ve bahçe ----
    'The bee says buzz.': 'Die Biene macht summ.', 'The ant is very small.': 'Die Ameise ist sehr klein.', "It's red with black spots.": 'Er ist rot mit schwarzen Punkten.', 'The snail is slow.': 'Die Schnecke ist langsam.',
    'Bee, bee, buzz, buzz, buzz!': 'Biene, Biene, summ, summ, summ!', 'Ant, ant, march, march, march!': 'Ameise, Ameise, marsch, marsch, marsch!', 'Snail, snail, slow, slow, slow!': 'Schnecke, Schnecke, langsam, langsam!',
    'Grasshopper, grasshopper, hop, hop, hop!': 'Grashüpfer, Grashüpfer, hüpf, hüpf, hüpf!', 'Garden chant': 'Garten-Reim',
    'The spider has eight legs.': 'Die Spinne hat acht Beine.', 'The caterpillar eats a leaf.': 'Die Raupe frisst ein Blatt.', 'The worm is long.': 'Der Wurm ist lang.', 'The grasshopper can jump.': 'Der Grashüpfer kann hüpfen.',
    'The bee says buzz!': 'Die Biene macht summ!', 'The grasshopper can jump!': 'Der Grashüpfer kann hüpfen!', 'Who says buzz, buzz?': 'Wer macht summ, summ?', 'Who is very slow?': 'Wer ist sehr langsam?',
    'Who has eight legs?': 'Wer hat acht Beine?', 'Who eats a leaf?': 'Wer frisst ein Blatt?',
    'The snail is under the bench.': 'Die Schnecke ist unter der Bank.', 'The bee is on the bench.': 'Die Biene ist auf der Bank.', 'The ant is in the bucket.': 'Die Ameise ist im Eimer.',
    'The caterpillar is in the bucket.': 'Die Raupe ist im Eimer.', 'The grasshopper is next to the bucket.': 'Der Grashüpfer ist neben dem Eimer.', 'The spider is under the bench.': 'Die Spinne ist unter der Bank.',
    'The little plant grows.': 'Die kleine Pflanze wächst.', 'The sunflower is tall.': 'Die Sonnenblume ist groß.', 'The butterfly can fly.': 'Der Schmetterling kann fliegen.', 'The flower smells nice.': 'Die Blume duftet gut.',
    'Grow, little plant!': 'Wachse, kleine Pflanze!', 'The rain helps it grow.': 'Der Regen hilft ihr beim Wachsen.', 'The plant grows and grows.': 'Die Pflanze wächst und wächst.', 'It is very tall.': 'Sie ist sehr groß.',
    'A bee says hello!': 'Eine Biene sagt Hallo!', 'The Little Plant': 'Die kleine Pflanze', 'Look! A little plant.': 'Schau! Eine kleine Pflanze.', 'Drip, drip, drip!': 'Tropf, tropf, tropf!',
    'The sun is warm.': 'Die Sonne ist warm.', 'Wow! A big sunflower!': 'Wow! Eine große Sonnenblume!', 'Buzz, buzz!': 'Summ, summ!', 'Nini loves the sunflower.': 'Nini liebt die Sonnenblume.',
    'Thank you, sun and rain!': 'Danke, Sonne und Regen!',

    // ---- Uzay ----
    'We live on Earth.': 'Wir leben auf der Erde.', 'The planet has a ring.': 'Der Planet hat einen Ring.', 'The moon is in the sky.': 'Der Mond ist am Himmel.', 'The sun is very hot.': 'Die Sonne ist sehr heiß.',
    'Alien, alien, beep, beep, beep!': 'Alien, Alien, piep, piep, piep!', 'Comet, comet, whoosh, whoosh, whoosh!': 'Komet, Komet, wusch, wusch, wusch!',
    'Star, star, twinkle, twinkle, twinkle!': 'Stern, Stern, funkel, funkel, funkel!', 'Space chant': 'Weltall-Reim',
    'The alien is green.': 'Das Alien ist grün.', 'The spaceship can fly.': 'Das Raumschiff kann fliegen.', 'The comet has a long tail.': 'Der Komet hat einen langen Schweif.',
    'The satellite goes around the Earth.': 'Der Satellit kreist um die Erde.',
    'You are the sun!': 'Du bist die Sonne!', 'You are the Earth!': 'Du bist die Erde!',
    'I am hot and bright. What am I?': 'Ich bin heiß und hell. Was bin ich?', 'I have a long tail. What am I?': 'Ich habe einen langen Schweif. Was bin ich?',
    'People live on me. What am I?': 'Auf mir leben Menschen. Was bin ich?', 'I help you see the stars. What am I?': 'Mit mir siehst du die Sterne. Was bin ich?',
    'I fly to the moon. What am I?': 'Ich fliege zum Mond. Was bin ich?',
    'The rocket goes up, up, up!': 'Die Rakete fliegt hoch, hoch, hoch!', 'I look through the telescope.': 'Ich schaue durch das Teleskop.', 'The astronaut goes to the moon.': 'Der Astronaut fliegt zum Mond.',
    'I can see the stars.': 'Ich kann die Sterne sehen.',
    'Five stars!': 'Fünf Sterne!', 'Three planets!': 'Drei Planeten!', 'Four aliens!': 'Vier Aliens!', 'Two rockets!': 'Zwei Raketen!', 'How many planets?': 'Wie viele Planeten?',
    'How many aliens?': 'Wie viele Aliens?', 'How many rockets?': 'Wie viele Raketen?',
    'Bye-bye, Earth!': 'Tschüss, Erde!', 'It has a long tail.': 'Er hat einen langen Schweif.', 'A friendly alien! Hello!': 'Ein nettes Alien! Hallo!', "Let's fly to the moon!": 'Wir fliegen zum Mond!',
    'Nini has a rocket.': 'Nini hat eine Rakete.', 'Look down!': 'Schau nach unten!', 'Whoosh! A comet!': 'Wusch! Ein Komet!', 'Who is that?': 'Wer ist das?', 'We are on the moon!': 'Wir sind auf dem Mond!',
    'Hop, hop, hop!': 'Hüpf, hüpf, hüpf!'
  });
  // ---- oyunların kendi kurduğu cümleler ----
  // Sayı + isim: "Three ducks!", "Twelve eggs, please!", "How many ducks?"
  [['owl', 'owls', 'Eine Eule', 'Eulen'], ['duck', 'ducks', 'Eine Ente', 'Enten'], ['frog', 'frogs', 'Ein Frosch', 'Frösche'], ['bee', 'bees', 'Eine Biene', 'Bienen'], ['bird', 'birds', 'Ein Vogel', 'Vögel'],
    ['cookie', 'cookies', 'Ein Keks', 'Kekse'], ['flower', 'flowers', 'Eine Blume', 'Blumen'], ['apple', 'apples', 'Ein Apfel', 'Äpfel'], ['dog', 'dogs', 'Ein Hund', 'Hunde'],
    ['balloon', 'balloons', 'Ein Luftballon', 'Luftballons'], ['star', 'stars', 'Ein Stern', 'Sterne'], ['egg', 'eggs', 'Ein Ei', 'Eier'], ['car', 'cars', 'Ein Auto', 'Autos'], ['cat', 'cats', 'Eine Katze', 'Katzen'],
    ['ball', 'balls', 'Ein Ball', 'Bälle'], ['banana', 'bananas', 'Eine Banane', 'Bananen'], ['fish', 'fish', 'Ein Fisch', 'Fische'], ['strawberry', 'strawberries', 'Eine Erdbeere', 'Erdbeeren'],
    ['carrot', 'carrots', 'Eine Karotte', 'Karotten'], ['candle', 'candles', 'Eine Kerze', 'Kerzen'], ['planet', 'planets', 'Ein Planet', 'Planeten'], ['alien', 'aliens', 'Ein Alien', 'Aliens'],
    ['rocket', 'rockets', 'Eine Rakete', 'Raketen'], ['sun', 'suns', 'Eine Sonne', 'Sonnen'], ['bus', 'buses', 'Ein Bus', 'Busse']
  ].forEach(([tek, cok, bir, hepsi]) => {
    EK[`How many ${cok}?`] = `Wie viele ${hepsi}?`;
    Object.keys(SAYI).forEach(en => { const de = en === 'one' ? bir : `${buyuk(SAYI[en])} ${hepsi}`, ing = `${buyuk(en)} ${en === 'one' ? tek : cok}`; EK[ing + '!'] = de + '!'; EK[ing + ', please!'] = de + ', bitte!'; });
  });
  Object.keys(SAYI).forEach(en => { EK[`Draw number ${en}!`] = `Schreib die ${buyuk(SAYI[en])}!`; });
  ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'].forEach(b => {
    EK[`Ten and ${b} make ${Object.keys(SAYI)[9 + Object.keys(SAYI).indexOf(b) + 1]}!`] = `Zehn und ${SAYI[b]} sind ${Object.values(SAYI)[9 + Object.keys(SAYI).indexOf(b) + 1]}!`;
    EK[`Twenty and ${b} make twenty-${b}!`] = `Zwanzig und ${SAYI[b]} sind ${SAYI['twenty-' + b]}!`;
  });
  // Giyinme oyunu: "Put on the hat!"
  ['clothes', 'weather'].forEach(c => Object.keys(kelime).filter(k => k.indexOf(c + ':') === 0).forEach(k => {
    const en = k.split(':')[1], v = kelime[k], art = v.split(' ')[0], akk = (art === 'der' ? 'den' : art) + ' ' + yalin(v);
    EK[`Put on the ${en}!`] = ['hat', 'cap', 'glasses', 'sunglasses', 'backpack'].indexOf(en) > -1 ? `Setz ${akk} auf!` : `Zieh ${akk} an!`;
  }));
  Object.assign(EK, {
    'Again': 'Nochmal', 'Numbers 1\u2060–\u206010': 'Zahlen 1\u2060–\u206010', 'Numbers 11\u2060–\u206020': 'Zahlen 11\u2060–\u206020', 'Numbers 21\u2060–\u206030': 'Zahlen 21\u2060–\u206030',
    'Tap and count!': 'Tippe und zähle!', "Let's draw!": 'Lass uns schreiben!', 'What is missing?': 'Was fehlt?', 'What comes next?': 'Was kommt danach?', 'Now you! Tap the numbers!': 'Jetzt du! Tippe auf die Zahlen!',
    'Look! A number train!': 'Schau! Ein Zahlenzug!', 'Bye-bye, train!': 'Tschüss, Zug!', "Let's sing!": 'Lass uns singen!', "Let's hop!": 'Lass uns hüpfen!', "Let's count down!": 'Wir zählen rückwärts!',
    "Let's pop balloons!": 'Wir lassen Luftballons platzen!', 'Pop three red balloons!': 'Lass drei rote Luftballons platzen!', 'Pop two blue balloons!': 'Lass zwei blaue Luftballons platzen!',
    'Pop four yellow balloons!': 'Lass vier gelbe Luftballons platzen!', 'Pop five green balloons!': 'Lass fünf grüne Luftballons platzen!', 'Pop six pink balloons!': 'Lass sechs rosa Luftballons platzen!',
    'red balloon': 'roter Luftballon', 'blue balloon': 'blauer Luftballon', 'yellow balloon': 'gelber Luftballon', 'green balloon': 'grüner Luftballon', 'pink balloon': 'rosa Luftballon',
    'purple balloon': 'lila Luftballon', 'orange balloon': 'oranger Luftballon',
    "It's a birthday party!": 'Eine Geburtstagsparty!', 'How old are you?': 'Wie alt bist du?', 'Make a wish!': 'Wünsch dir was!', 'Blow out the candles!': 'Puste die Kerzen aus!', 'Happy birthday!': 'Alles Gute zum Geburtstag!',
    'Tap the chicken!': 'Tippe auf das Huhn!', 'Tap the tree!': 'Tippe auf den Baum!', 'Look! A little chick!': 'Schau! Ein kleines Küken!', 'The frog is home!': 'Der Frosch ist zu Hause!', 'The rabbit is home!': 'Der Hase ist zu Hause!',
    "Let's play Nini says!": 'Wir spielen „Nini sagt“!', 'Nini says: jump! Then you jump!': 'Nini sagt: Hüpf! Dann hüpfst du!', 'Nini says': 'Nini sagt', 'No Nini says? Tap the hand!': 'Kein „Nini sagt“? Tippe auf die Hand!',
    "Nini didn't say!": 'Nini hat es nicht gesagt!', 'Tap the hand!': 'Tippe auf die Hand!',
    'Touch your nose!': 'Fass deine Nase an!', 'Touch your ear!': 'Fass dein Ohr an!', 'Clap your hands!': 'Klatsch in die Hände!', 'Stomp your feet!': 'Stampf mit den Füßen!', 'Close your eyes!': 'Mach die Augen zu!',
    'Open your mouth!': 'Mach den Mund auf!',
    'Find the shadow!': 'Finde den Schatten!', 'Who needs it?': 'Wer braucht das?', "Let's play hide and seek!": 'Wir spielen Verstecken!', "Let's dress up!": 'Wir ziehen uns an!',
    'What else does Nini need?': 'Was braucht Nini noch?', 'Hmm! Not today!': 'Hm! Heute nicht!', "It's sunny!": 'Die Sonne scheint!', "It's rainy!": 'Es regnet!', "It's snowy!": 'Es schneit!',
    'Put the cat in the box!': 'Setz die Katze in die Kiste!', 'Put the dog under the table!': 'Setz den Hund unter den Tisch!', 'Put the ball next to the box!': 'Leg den Ball neben die Kiste!',
    'Put the teddy bear on the table!': 'Setz den Teddy auf den Tisch!', 'Put the snail under the bench!': 'Setz die Schnecke unter die Bank!', 'Put the bee on the bench!': 'Setz die Biene auf die Bank!',
    'Put the caterpillar in the bucket!': 'Setz die Raupe in den Eimer!',
    // masal sonu sözleri
    'Counting is fun!': 'Zählen macht Spaß!', 'Wear a helmet on your bike.': 'Trag auf dem Fahrrad einen Helm.', 'Dream big!': 'Träum groß!', 'Sleep helps us grow.': 'Schlaf lässt uns wachsen.',
    'Dress warm when it is cold.': 'Zieh dich warm an, wenn es kalt ist.', 'After the rain, the sun comes out.': 'Nach dem Regen kommt die Sonne.', 'Say thank you for a gift.': 'Sag Danke für ein Geschenk.',
    'Play outside, then get warm.': 'Spiel draußen, dann wärm dich auf.'
  });
  // Masal resimlerinde dokunulan şeyler
  const NESNE2 = { box: 'die Kiste', bench: 'die Bank', bucket: 'der Eimer', snowman: 'der Schneemann', snowflake: 'die Schneeflocke', 'palm tree': 'die Palme', tulip: 'die Tulpe', island: 'die Insel', mouse: 'die Maus',
    chick: 'das Küken', squirrel: 'das Eichhörnchen', sled: 'der Schlitten', hedgehog: 'der Igel', parrot: 'der Papagei', ladder: 'die Leiter', rock: 'der Stein', 'treasure chest': 'die Schatzkiste', hay: 'das Heu',
    blanket: 'die Decke', bottle: 'die Flasche' };
  const EVDE2 = {
    numbers: ['Sofra kurarken sayıyla isteyin: “Drei Löffel, bitte!”', 'Merdiven çıkarken basamakları Almanca sayın.', 'Oyuncakları toplarken “eins, zwei, drei…” diye sayın.', '“Wie viele Löffel?” diye sorun; birlikte sayıp cevaplayın.'],
    numbers20: ['Yumurta kolisindeki ilk on yumurtayı birlikte “Zehn!” diye sayın, sonra “elf, zwölf…” diye devam edin.', 'Merdiveni 11’den 20’ye kadar Almanca sayarak çıkın; 19’dan sonra “zwanzig!” deyin.',
      'On üçten on dokuza kadar sayılar “-zehn” ile biter: dreizehn = drei + zehn.'],
    numbers30: ['30’luk yumurta kolisini onar onar sayın: “Zehn, zwanzig, dreißig!”', 'Takvimde bugünün tarihini gösterip Almanca söyleyin: “Dreiundzwanzig!”',
      'Almancada önce birler söylenir: 21 = “einundzwanzig” (bir ve yirmi). Birlikte yavaşça söyleyin.'],
    body: ['“Wo ist deine Nase?” diye sorun, çocuk göstersin; sonra sırayı ona verin.', 'Aile fotoğrafına bakıp “Das ist meine Mama.” gibi cümleler kurun.', '“Nini sagt: Fass dein Ohr an!” oyununu evde oynayın.'],
    vehicles: ['Yolda gördüğünüz araçları Almanca söyleyin: das Auto, der Bus, das Fahrrad.', 'Oyuncak arabalarla “Das ist ein rotes Auto.” gibi cümleler kurun.'],
    home: ['Giyinirken her giysiyi söyleyin: “Zieh deine Socken an.”', 'Odadaki eşyaları gösterip “Das ist eine Tür.”, “Das ist ein Bett.” deyin.', 'Bir eşyayı saklayıp “Wo ist der Schlüssel?” diye sorun.'],
    nature: ['Sabah pencereden bakıp havayı söyleyin: “Die Sonne scheint.” ya da “Es regnet.”', 'Yürüyüşte ağaç, çiçek ve kuş arayın; görünce “Ich sehe einen Vogel!” deyin.'],
    play: ['“Nini sagt: Hüpf!” oyununu oynayın; sırayla komut verin.', 'Gün içinde “Wie geht es dir?” diye sorun: “Ich bin fröhlich.”, “Ich bin müde.”', 'Yapabildiği bir şey için “Ich kann rennen!” demesini isteyin.'],
    opposites: ['Evde büyük ve küçük iki şey bulun: “groß” ve “klein”.', 'Bir oyuncağı kutunun içine, üstüne ve altına koyup “in, auf, unter” deyin.', 'Hızlı ve yavaş yürüyün: “schnell” — “langsam”.'],
    routine: ['Diş fırçalarken “Ich putze meine Zähne.” deyin.', 'Yatmadan önce günü sıralayın: “Ich wache auf, ich frühstücke, ich gehe zur Schule…”', 'Ellerini yıkarken “Ich wasche meine Hände.” deyin.'],
    seasons: ['Pencereden bakıp mevsimi söyleyin: “Es ist Winter.”', 'Doğum günü pastası hayal edin; birlikte “Puste die Kerze aus!” deyin.', 'Yağmurlu günde çıkarken “Nimm deinen Regenschirm!” deyin.'],
    space: ['Akşam pencereden gökyüzüne bakın: “Schau! Der Mond!”, “Ich kann die Sterne sehen.”', 'Kalkış sayımı yapın: “Drei, zwei, eins, Abflug!” deyip birlikte zıplayın.',
      'Bir karton kutudan roket yapın; oyuncak astronotu içine koyup “Die Rakete fliegt hoch, hoch, hoch!” deyin.']
  };
  const HECE2 = { 'der Hubschrauber': 'der Hub\u00ADschrauber', 'der Krankenwagen': 'der Kranken\u00ADwagen', 'das Feuerwehrauto': 'das Feuerwehr\u00ADauto', 'das Polizeiauto': 'das Polizei\u00ADauto',
    'der Lastwagen': 'der Last\u00ADwagen', 'das Flugzeug': 'das Flug\u00ADzeug', 'der Feuerwehrmann': 'der Feuerwehr\u00ADmann', 'der Bauarbeiter': 'der Bau\u00ADarbeiter', 'der Mechaniker': 'der Mecha\u00ADniker',
    'der Astronaut': 'der Astro\u00ADnaut', 'der Regenbogen': 'der Regen\u00ADbogen', 'der Regenschirm': 'der Regen\u00ADschirm', 'die Sonnenblume': 'die Sonnen\u00ADblume', 'der Marienkäfer': 'der Marien\u00ADkäfer',
    'der Grashüpfer': 'der Gras\u00ADhüpfer', 'die Handschuhe': 'die Hand\u00ADschuhe', 'die Sonnenbrille': 'die Sonnen\u00ADbrille', 'der Luftballon': 'der Luft\u00ADballon', 'der Geburtstag': 'der Geburts\u00ADtag',
    'die Badewanne': 'die Bade\u00ADwanne', 'der Fernseher': 'der Fern\u00ADseher', 'der Schlüssel': 'der Schlüs\u00ADsel', 'das Raumschiff': 'das Raum\u00ADschiff', 'das Teleskop': 'das Tele\u00ADskop',
    'der Buntstift': 'der Bunt\u00ADstift', 'der Rucksack': 'der Ruck\u00ADsack', 'der Polizist': 'der Poli\u00ADzist', 'die Lehrerin': 'die Lehre\u00ADrin', 'überrascht': 'über\u00ADrascht', 'schüchtern': 'schüch\u00ADtern',
    'frühstücken': 'früh\u00ADstücken', 'schwimmen': 'schwim\u00ADmen', 'klatschen': 'klat\u00ADschen', 'Hände waschen': 'Hände wa\u00ADschen', 'zur Schule gehen': 'zur Schule gehen', 'eine Geschichte lesen': 'eine Ge\u00ADschichte lesen',
    'einundzwanzig': 'einund\u00ADzwanzig', 'zweiundzwanzig': 'zweiund\u00ADzwanzig', 'dreiundzwanzig': 'dreiund\u00ADzwanzig', 'vierundzwanzig': 'vierund\u00ADzwanzig', 'fünfundzwanzig': 'fünfund\u00ADzwanzig',
    'sechsundzwanzig': 'sechsund\u00ADzwanzig', 'siebenundzwanzig': 'siebenund\u00ADzwanzig', 'achtundzwanzig': 'achtund\u00ADzwanzig', 'neunundzwanzig': 'neunund\u00ADzwanzig' };

  return {
    kod: 'de', ad: 'Almanca', ses: 'de-DE',
    depo: 'nini-almanca-v1',      // ilerleme İngilizceninkinden ayrı tutulur
    kayit: false,                 // audio/de.json ve audio/de-*.mp3 hazır olunca true
    sesler: ['Anna', 'Petra', 'Helena', 'Google Deutsch', 'Microsoft Katja', 'Microsoft Hedda'],
    konular: ['greetings', 'animals', 'colors', 'food', 'numbers', 'body', 'vehicles', 'home', 'nature', 'play', 'opposites', 'routine', 'seasons', 'numbers20', 'numbers30', 'jobs', 'sea', 'bugs', 'space'],
    durakYok: ['picnic', 'market'],      // cümleleri kodun içinde kurulan iki etkinlik: bu denemede yok
    ayir: { 'fruits:orange': 'orange (fruit)' },
    kelime,
    // Bitiş ekranındaki dar kutularda uzun kelimenin bölünebileceği yer (\u00AD: yalnızca sığmazsa görünen tire)
    hece: Object.assign({}, HECE2, { 'Entschuldigung': 'Entschul\u00ADdigung', 'gern geschehen': 'gern ge\u00ADschehen', 'die Schildkröte': 'die Schild\u00ADkröte', 'der Schmetterling': 'der Schmetter\u00ADling', 'die Wassermelone': 'die Wasser\u00ADmelone',
      'die Erdbeere': 'die Erd\u00ADbeere', 'die Kartoffel': 'die Kar\u00ADtoffel', 'das Rechteck': 'das Recht\u00ADeck', 'das Quadrat': 'das Qua\u00ADdrat', 'die Schokolade': 'die Schoko\u00ADlade', 'die Aubergine': 'die Auber\u00ADgine',
      'der Knoblauch': 'der Knob\u00ADlauch', 'das Sandwich': 'das Sand\u00ADwich', 'der Pfirsich': 'der Pfir\u00ADsich', 'der Elefant': 'der Ele\u00ADfant', 'die Karotte': 'die Karot\u00ADte' }),
    // Resimde dokunulan, ders kelimesi olmayan şeyler
    nesne: Object.assign({ table: 'der Tisch', fence: 'der Zaun', Nini: 'Nini' }, NESNE2),
    // "Where is the cat?" / "Find the color red!" / "Who says hello?"
    sor(w, v){
      const c = w.key.split(':')[0];
      if (SOR[w.key]) return SOR[w.key];
      if (c === 'numbers') return `Finde die Zahl ${buyuk(v)}!`;
      if (c === 'feelings') return `Wer ist ${v}?`;
      if (c === 'actions') return `Wer kann ${v}?`;
      if (c === 'opposites') return `Was ist ${v}?`;
      if (c === 'colors') return `Finde die Farbe ${buyuk(v)}!`;
      if (c === 'greetings') return `Wer sagt „${buyuk(v)}“?`;
      return `Wo ${COGUL.indexOf(w.key) > -1 ? 'sind' : 'ist'} ${v}?`;
    },
    // "That's a cat." / "Those are grapes." / "That's milk."
    budur(w, v){
      if (w.key.indexOf('numbers:') === 0) return `Das ist die ${buyuk(v)}.`;
      if (BELIRLI.indexOf(w.key) > -1) return `Das ist ${v}.`;
      if (!cins(v)) return w.key.indexOf('colors:') === 0 ? `Das ist ${v}.` : buyuk(v) + '!';
      if (COGUL.indexOf(w.key) > -1) return `Das sind ${yalin(v)}.`;
      if (SAYILMAZ.indexOf(w.key) > -1) return `Das ist ${yalin(v)}.`;
      return `Das ist ${/^die /.test(v) ? 'eine' : 'ein'} ${yalin(v)}.`;
    },
    // Uygulama Amerikan yazımına geçti (color); eski yazımla (colour) girilmiş karşılıklar ikisi için de geçerlidir.
    cumle: (c => { Object.keys(c).forEach(k => { const y = k.replace(/olour/g, 'olor'); if (y !== k && !(y in c)) c[y] = c[k]; }); return Object.assign({}, EK, c); })({
      // ---- ortak yönergeler ----
      'New words!': 'Neue Wörter!', "Let's play!": 'Lass uns spielen!', 'Look!': 'Schau mal!', 'Wow!': 'Wow!', "What's this?": 'Was ist das?', 'What is it?': 'Was ist das?',
      'What do you see?': 'Was siehst du?', 'Say it!': 'Sprich nach!', 'Your turn!': 'Du bist dran!', 'Now you!': 'Jetzt du!', 'Find it!': 'Such mal!', 'Listen!': 'Hör zu!',
      'Listen and tap!': 'Hör zu und tippe!', 'Tap the green button!': 'Tippe auf den grünen Knopf!', 'Tap a picture first!': 'Tippe zuerst auf ein Bild!',
      'Put it in the box!': 'Ab in die Kiste!', 'Now tap the box!': 'Jetzt tippe auf die Kiste!', 'Find the pairs!': 'Finde die Paare!', 'Not here!': 'Nicht hier!',
      "Let's remember!": 'Weißt du es noch?', "Let's chant!": 'Sprich mit!', 'Now you! Tap the pictures!': 'Jetzt du! Tippe auf die Bilder!', "Let's read!": 'Lass uns lesen!',
      "Let's sort!": 'Lass uns sortieren!', "Let's count!": 'Lass uns zählen!', "Let's colour!": 'Lass uns malen!', 'The end!': 'Ende!', 'The end.': 'Ende.',
      'You did it!': 'Geschafft!', 'Thank you!': 'Danke!', 'Great job!': 'Toll gemacht!', 'Super!': 'Super!', 'Well done!': 'Gut gemacht!', 'Amazing!': 'Wahnsinn!',
      'Fantastic!': 'Fantastisch!', 'Excellent!': 'Ausgezeichnet!', 'Brilliant!': 'Klasse!', 'Yes!': 'Ja!',
      'One!': 'Eins!', 'Two!': 'Zwei!', 'Three!': 'Drei!', 'Four!': 'Vier!', 'Five!': 'Fünf!', 'Six!': 'Sechs!',
      'Hello! I am Nini.': 'Hallo! Ich bin Nini.', 'Hi, friend!': 'Hallo, du!', "Let's learn English!": 'Wir lernen Deutsch!', "Hello! Let's learn English.": 'Hallo! Wir lernen Deutsch.',
      'Hoot hoot! Hello!': 'Schuhu! Hallo!', 'Who is playing?': 'Wer spielt?', 'Trace the words.': 'Schreib die Wörter nach.', 'Match.': 'Verbinde.', 'Draw and colour.': 'Zeichne und male aus.',
      // ---- konu adları ----
      'Animals': 'Tiere', 'Colours and shapes': 'Farben und Formen', 'Food': 'Essen',

      // ---- Selamlaşma ----
      'Hello! How are you?': 'Hallo! Wie geht es dir?', 'Goodbye! See you soon!': 'Tschüss! Bis bald!', 'Good morning, Nini!': 'Guten Morgen, Nini!', 'Good night, Nini!': 'Gute Nacht, Nini!',
      'Hello chant': 'Hallo-Reim', 'Hello, hello, how are you?': 'Hallo, hallo, wie geht es dir?', 'Good morning, good morning, wake up!': 'Guten Morgen, guten Morgen, wach auf!',
      'Good night, good night, sleep tight!': 'Gute Nacht, gute Nacht, schlaf schön!', 'Goodbye, goodbye, see you soon!': 'Tschüss, tschüss, bis bald!',
      'Milk, please!': 'Milch, bitte!', 'Thank you very much!': 'Vielen Dank!', "I'm sorry!": 'Entschuldigung! Tut mir leid!',
      'It is morning. What do you say?': 'Es ist Morgen. Was sagst du?', 'It is night. What do you say?': 'Es ist Nacht. Was sagst du?',
      'You get a gift. What do you say?': 'Ein Geschenk für dich! Was sagst du?', 'Your friend is here. What do you say?': 'Dein Freund ist da. Was sagst du?',
      'You want milk. What do you say?': 'Du möchtest Milch. Was sagst du?', 'Your friend is going home. What do you say?': 'Dein Freund geht heim. Was sagst du?',
      'Oops! What do you say?': 'Hoppla! Was sagst du?',
      'Hello, friends!': 'Hallo, Freunde!', 'Hello, cat!': 'Hallo, Katze!', 'Hello, dog!': 'Hallo, Hund!', 'Hello, duck!': 'Hallo, Ente!', 'Hello, cow!': 'Hallo, Kuh!',
      'Meow! Hello, Nini!': 'Miau! Hallo, Nini!', 'Woof! Hello, Nini!': 'Wau! Hallo, Nini!', 'Quack! Hello, Nini!': 'Quak! Hallo, Nini!', 'Moo! Hello, Nini!': 'Muh! Hallo, Nini!',
      'Goodbye, friends!': 'Tschüss, Freunde!', 'See you soon!': 'Bis bald!',

      // ---- Hayvanlar ----
      "It's a cat.": 'Das ist eine Katze.', "It's a dog.": 'Das ist ein Hund.', "It's a bird.": 'Das ist ein Vogel.', "It's a fish.": 'Das ist ein Fisch.',
      "It's a cow.": 'Das ist eine Kuh.', "It's a horse.": 'Das ist ein Pferd.', "It's a sheep.": 'Das ist ein Schaf.', "It's a duck.": 'Das ist eine Ente.',
      "It's a lion.": 'Das ist ein Löwe.', "It's an elephant.": 'Das ist ein Elefant.', "It's a monkey.": 'Das ist ein Affe.', "It's a giraffe.": 'Das ist eine Giraffe.',
      "It's a rabbit.": 'Das ist ein Hase.', "It's a frog.": 'Das ist ein Frosch.', "It's a bear.": 'Das ist ein Bär.', "It's a turtle.": 'Das ist eine Schildkröte.',
      'Animal chant': 'Tier-Reim', 'Cat, cat, meow, meow, meow!': 'Katze, Katze, miau, miau, miau!', 'Dog, dog, woof, woof, woof!': 'Hund, Hund, wau, wau, wau!',
      'Bird, bird, tweet, tweet, tweet!': 'Vogel, Vogel, piep, piep, piep!', 'Fish, fish, swim, swim, swim!': 'Fisch, Fisch, schwimm, schwimm, schwimm!',
      'Farm chant': 'Bauernhof-Reim', 'Cow, cow, moo, moo, moo!': 'Kuh, Kuh, muh, muh, muh!', 'Horse, horse, neigh, neigh, neigh!': 'Pferd, Pferd, wieher, wieher, wieher!',
      'Sheep, sheep, baa, baa, baa!': 'Schaf, Schaf, mäh, mäh, mäh!', 'Duck, duck, quack, quack, quack!': 'Ente, Ente, quak, quak, quak!',
      'It says woof. What is it?': 'Es macht „wau“. Was ist das?', 'It can swim. What is it?': 'Es kann schwimmen. Was ist das?', 'It says moo. What is it?': 'Es macht „muh“. Was ist das?',
      'It says baa. What is it?': 'Es macht „mäh“. Was ist das?', 'Here it is! A horse!': 'Hier! Ein Pferd!', 'Here it is! A duck!': 'Hier! Eine Ente!',
      'Nini on the Farm': 'Nini auf dem Bauernhof', 'Nini is on the farm.': 'Nini ist auf dem Bauernhof.', 'Hello, animals!': 'Hallo, Tiere!', 'Moo! Hello, cow!': 'Muh! Hallo, Kuh!',
      'The horse is hungry.': 'Das Pferd hat Hunger.', 'Horses like apples.': 'Pferde mögen Äpfel.', 'Give the horse an apple!': 'Gib dem Pferd einen Apfel!', 'Yum! Thank you!': 'Mmh! Danke!',
      'Quack, quack!': 'Quak, quak!', 'Who says quack?': 'Wer macht „quak“?', 'Find the duck!': 'Finde die Ente!', 'Bye-bye, farm!': 'Tschüss, Bauernhof!',
      'Be kind to animals.': 'Sei lieb zu Tieren.',
      'Wild animal chant': 'Wilde-Tiere-Reim', 'Lion, lion, roar, roar, roar!': 'Löwe, Löwe, brüll, brüll, brüll!', 'Monkey, monkey, ooh, ooh, ah!': 'Affe, Affe, uh, uh, ah!',
      'Elephant, elephant, stomp, stomp, stomp!': 'Elefant, Elefant, stampf, stampf, stampf!', 'Giraffe, giraffe, tall, tall, tall!': 'Giraffe, Giraffe, groß, groß, groß!',
      'Nini at the Zoo': 'Nini im Zoo', 'Nini is at the zoo.': 'Nini ist im Zoo.', 'So many animals!': 'So viele Tiere!', 'Roar! You found the lion!': 'Du hast den Löwen gefunden!',
      'The monkey is hungry.': 'Der Affe hat Hunger.', 'Monkeys like bananas.': 'Affen mögen Bananen.', 'Give the monkey a banana!': 'Gib dem Affen eine Banane!',
      'Look at the animals.': 'Schau dir die Tiere an.', 'Who is big?': 'Wer ist groß?', 'Find the elephant!': 'Finde den Elefanten!', 'Yes! The elephant is big!': 'Ja! Der Elefant ist groß!',
      'Bye-bye, animals!': 'Tschüss, Tiere!', 'What a fun day!': 'Was für ein schöner Tag!', 'Animals need food and care.': 'Tiere brauchen Futter und Pflege.',
      'Who says tweet?': 'Wer macht „piep“?', 'The bird says tweet!': 'Der Vogel macht „piep“!', 'Who says moo?': 'Wer macht „muh“?', 'The cow says moo!': 'Die Kuh macht „muh“!',
      'Who says woof?': 'Wer macht „wau“?', 'The dog says woof!': 'Der Hund macht „wau“!', 'Who says meow?': 'Wer macht „miau“?', 'The cat says meow!': 'Die Katze macht „miau“!',
      'The duck says quack!': 'Die Ente macht „quak“!', 'Who says roar?': 'Wer brüllt?', 'The lion says roar!': 'Der Löwe brüllt!', 'Who says baa?': 'Wer macht „mäh“?',
      'The sheep says baa!': 'Das Schaf macht „mäh“!',
      'Farm or jungle?': 'Bauernhof oder Dschungel?', 'The cow lives on the farm.': 'Die Kuh lebt auf dem Bauernhof.', 'The tiger lives in the jungle.': 'Der Tiger lebt im Dschungel.',
      'The horse lives on the farm.': 'Das Pferd lebt auf dem Bauernhof.', 'The monkey lives in the jungle.': 'Der Affe lebt im Dschungel.', 'The sheep lives on the farm.': 'Das Schaf lebt auf dem Bauernhof.',
      'The elephant lives in the jungle.': 'Der Elefant lebt im Dschungel.',
      'Forest chant': 'Wald-Reim', 'Rabbit, rabbit, hop, hop, hop!': 'Hase, Hase, hopp, hopp, hopp!', 'Frog, frog, jump, jump, jump!': 'Frosch, Frosch, spring, spring, spring!',
      'Bear, bear, growl, growl, growl!': 'Bär, Bär, brumm, brumm, brumm!', 'Turtle, turtle, slow, slow, slow!': 'Schildkröte, langsam, langsam, langsam!',
      'Nini, Nini, what do you see?': 'Nini, Nini, was siehst du?', 'Cat, cat, what do you see?': 'Katze, Katze, was siehst du?', 'Dog, dog, what do you see?': 'Hund, Hund, was siehst du?',
      'Duck, duck, what do you see?': 'Ente, Ente, was siehst du?', 'Frog, frog, what do you see?': 'Frosch, Frosch, was siehst du?', 'Rabbit, rabbit, what do you see?': 'Hase, Hase, was siehst du?',
      'I see a cat looking at me.': 'Ich sehe eine Katze, sie schaut mich an.', 'I see a dog looking at me.': 'Ich sehe einen Hund, er schaut mich an.',
      'I see a duck looking at me.': 'Ich sehe eine Ente, sie schaut mich an.', 'I see a frog looking at me.': 'Ich sehe einen Frosch, er schaut mich an.',
      'I see a rabbit looking at me.': 'Ich sehe einen Hasen, er schaut mich an.', 'I see Nini looking at me!': 'Ich sehe Nini, sie schaut mich an!',
      // Almancada ördek de kurbağa da "quak" der; aynı sayfada ikisi birden olduğundan kurbağa burada sesiyle değil zıplamasıyla sorulur.
      'Nini at the Pond': 'Nini am Teich', 'Nini is at the pond.': 'Nini ist am Teich.', 'Ribbit, ribbit! Who is it?': 'Hüpf, hüpf! Wer ist das?', 'Hello, frog!': 'Hallo, Frosch!',
      'The rabbit is hungry.': 'Der Hase hat Hunger.', 'Rabbits like carrots.': 'Hasen mögen Karotten.', 'Give the rabbit a carrot!': 'Gib dem Hasen eine Karotte!',
      'The rabbit is fast.': 'Der Hase ist schnell.', 'Who is slow?': 'Wer ist langsam?', 'Find the turtle!': 'Finde die Schildkröte!', 'Yes! The turtle is slow!': 'Ja! Die Schildkröte ist langsam!',
      'Bye-bye, friends!': 'Tschüss, Freunde!', 'Slow or fast, we are all friends.': 'Langsam oder schnell, wir sind alle Freunde.',

      // ---- Renkler ve şekiller ----
      "It's red.": 'Das ist rot.', "It's blue.": 'Das ist blau.', "It's yellow.": 'Das ist gelb.', "It's green.": 'Das ist grün.', "It's orange.": 'Das ist orange.',
      "It's purple.": 'Das ist lila.', "It's pink.": 'Das ist rosa.', "It's black.": 'Das ist schwarz.', 'What colour is it?': 'Welche Farbe ist das?',
      'Colour chant': 'Farben-Reim', 'Red, red, the apple is red!': 'Rot, rot, der Apfel ist rot!', 'Yellow, yellow, the banana is yellow!': 'Gelb, gelb, die Banane ist gelb!',
      'Blue, blue, the sea is blue!': 'Blau, blau, das Meer ist blau!', 'Green, green, the frog is green!': 'Grün, grün, der Frosch ist grün!',
      'Colour chant 2': 'Farben-Reim 2', 'Orange, orange, the carrot is orange!': 'Orange, orange, die Karotte ist orange!', 'Purple, purple, the grapes are purple!': 'Lila, lila, die Trauben sind lila!',
      'Pink, pink, the flower is pink!': 'Rosa, rosa, die Blume ist rosa!', 'Black, black, the night is black!': 'Schwarz, schwarz, die Nacht ist schwarz!',
      'Colour the apple red!': 'Mal den Apfel rot an!', 'A red apple!': 'Ein roter Apfel!', 'Colour the sun yellow!': 'Mal die Sonne gelb an!', 'A yellow sun!': 'Eine gelbe Sonne!',
      'Colour the leaf green!': 'Mal das Blatt grün an!', 'A green leaf!': 'Ein grünes Blatt!', 'Colour the fish blue!': 'Mal den Fisch blau an!', 'A blue fish!': 'Ein blauer Fisch!',
      'Colour the heart pink!': 'Mal das Herz rosa an!', 'A pink heart!': 'Ein rosa Herz!', 'Colour the carrot orange!': 'Mal die Karotte orange an!', 'An orange carrot!': 'Eine orange Karotte!',
      'Colour the balloon purple!': 'Mal den Luftballon lila an!', 'A purple balloon!': 'Ein lila Luftballon!', 'Colour the star yellow!': 'Mal den Stern gelb an!', 'A yellow star!': 'Ein gelber Stern!',
      'Colour the flower pink!': 'Mal die Blume rosa an!', 'A pink flower!': 'Eine rosa Blume!', 'Colour the car red!': 'Mal das Auto rot an!', 'A red car!': 'Ein rotes Auto!',
      "It's a circle.": 'Das ist ein Kreis.', "It's a square.": 'Das ist ein Quadrat.', "It's a triangle.": 'Das ist ein Dreieck.', "It's a heart.": 'Das ist ein Herz.',
      'Shape chant': 'Formen-Reim', 'Circle, circle, round and round!': 'Kreis, Kreis, rund, rund, rund!', 'Square, square, one, two, three, four!': 'Quadrat, Quadrat, eins, zwei, drei, vier!',
      'Triangle, triangle, one, two, three!': 'Dreieck, Dreieck, eins, zwei, drei!', 'Heart, heart, I love you!': 'Herz, Herz, ich hab dich lieb!',
      'What shape is it?': 'Welche Form ist das?', 'Here it is! A heart!': 'Hier! Ein Herz!', 'Here it is! A square!': 'Hier! Ein Quadrat!',

      // ---- Yiyecekler ----
      'I like apples!': 'Ich mag Äpfel!', 'I like bananas!': 'Ich mag Bananen!', 'I like oranges!': 'Ich mag Orangen!', 'I like strawberries!': 'Ich mag Erdbeeren!',
      'I like grapes!': 'Ich mag Trauben!', 'I like watermelon!': 'Ich mag Wassermelone!', 'I like pears!': 'Ich mag Birnen!', 'I like lemons!': 'Ich mag Zitronen!',
      'Bread, please!': 'Brot, bitte!', 'An egg, please!': 'Ein Ei, bitte!', 'Water, please!': 'Wasser, bitte!',
      'I eat carrots.': 'Ich esse Karotten.', 'I eat tomatoes.': 'Ich esse Tomaten.', 'I eat potatoes.': 'Ich esse Kartoffeln.', 'I eat corn.': 'Ich esse Mais.',
      'I want cheese.': 'Ich möchte Käse.', 'I want soup.': 'Ich möchte Suppe.', 'I want cake.': 'Ich möchte Kuchen.', 'I want ice cream.': 'Ich möchte Eis.',
      'Yummy chant': 'Lecker-Reim', 'Apple, apple, crunch, crunch, crunch!': 'Apfel, Apfel, knack, knack, knack!', 'Milk, milk, drink, drink, drink!': 'Milch, Milch, trink, trink, trink!',
      'Soup, soup, hot, hot, hot!': 'Suppe, Suppe, heiß, heiß, heiß!', 'Ice cream, ice cream, cold, cold, cold!': 'Eis, Eis, kalt, kalt, kalt!',
      "It's an apple.": 'Das ist ein Apfel.', "It's a banana.": 'Das ist eine Banane.', "It's a carrot.": 'Das ist eine Karotte.', "It's a strawberry.": 'Das ist eine Erdbeere.',
      'It is yellow. What is it?': 'Es ist gelb. Was ist das?', 'It is orange. What is it?': 'Es ist orange. Was ist das?', 'It is red. What is it?': 'Es ist rot. Was ist das?',
      'Here it is! Milk!': 'Hier! Milch!', 'Here it is! A tomato!': 'Hier! Eine Tomate!', 'Here it is! A cake!': 'Hier! Ein Kuchen!',
      'Fruit or vegetable?': 'Obst oder Gemüse?', 'An apple is a fruit.': 'Ein Apfel ist Obst.', 'A carrot is a vegetable.': 'Eine Karotte ist Gemüse.', 'A banana is a fruit.': 'Eine Banane ist Obst.',
      'A potato is a vegetable.': 'Eine Kartoffel ist Gemüse.', 'A strawberry is a fruit.': 'Eine Erdbeere ist Obst.', 'Corn is a vegetable.': 'Mais ist Gemüse.',
      'Nini is hungry': 'Nini hat Hunger', 'Nini is hungry.': 'Nini hat Hunger.', 'Nini is hungry!': 'Nini hat Hunger!', 'Nini is still hungry!': 'Nini hat immer noch Hunger!',
      'Nini eats one apple.': 'Nini isst einen Apfel.', 'Nini eats two bananas.': 'Nini isst zwei Bananen.', 'Nini eats three strawberries.': 'Nini isst drei Erdbeeren.',
      'Nini eats four cookies.': 'Nini isst vier Kekse.', 'Now Nini is full!': 'Jetzt ist Nini satt!', 'Yummy!': 'Lecker!',
      'Two tomatoes, please!': 'Zwei Tomaten, bitte!', 'Two tomatoes!': 'Zwei Tomaten!', 'Four strawberries, please!': 'Vier Erdbeeren, bitte!', 'Four strawberries!': 'Vier Erdbeeren!',
      'Three pears, please!': 'Drei Birnen, bitte!', 'Three pears!': 'Drei Birnen!', 'Five potatoes, please!': 'Fünf Kartoffeln, bitte!', 'Five potatoes!': 'Fünf Kartoffeln!',
      'One lemon, please!': 'Eine Zitrone, bitte!', 'One lemon!': 'Eine Zitrone!',
      'Lunch Time': 'Mittagessen', "It's time for lunch!": 'Zeit fürs Mittagessen!', 'Find the soup!': 'Finde die Suppe!', 'Hot soup!': 'Heiße Suppe!', 'Nini wants cheese.': 'Nini möchte Käse.',
      'Where is it?': 'Wo ist er?', 'Give Nini the cheese!': 'Gib Nini den Käse!', 'Now something sweet and cold!': 'Jetzt etwas Süßes und Kaltes!', 'Ice cream for Nini!': 'Eis für Nini!',
      'What a yummy lunch!': 'Das war lecker!', 'Say thank you after a meal.': 'Sag nach dem Essen Danke.'
    }),
    // Ebeveyne "Evde deneyin" önerileri
    evde: Object.assign({}, EVDE2, {
      greetings: ['Sabah kalkınca birbirinize “Guten Morgen!”, yatarken “Gute Nacht!” deyin.', 'Bugün bir şey isterken “bitte”, alınca “danke” demeyi deneyin.', 'Evden çıkarken el sallayıp “Tschüss! Bis bald!” deyin.'],
      animals: ['Oyuncak hayvanları sıralayın; her birini gösterip “Das ist eine Katze.” gibi söyleyin.', 'Biri hayvan sesi çıkarsın, diğeri Almanca adını söylesin: “Muh!” — “Die Kuh!”',
        'Hayvanın adını her zaman artikeliyle söyleyin: der Hund, die Katze, das Pferd.'],
      colors: ['Evde kırmızı üç şey bulun ve her biri için “rot” deyin.', 'Çamaşır katlarken her parçanın rengini Almanca söyleyin.', 'Evde daire, kare ve üçgen şeklinde birer eşya bulun: der Kreis, das Quadrat, das Dreieck.'],
      food: ['Sofrada bir yiyeceği “Milch, bitte!” diye isteyin; verince “Danke!” deyin.', 'Markette meyveleri Almanca söyleyin: der Apfel, die Banane, die Orange.', 'Sevdiği bir yiyecek için “Ich mag Äpfel!” demeyi deneyin.']
    }),
    // Türkçe arayüzde geçen "İngilizce" sözleri (önce özel cümleler, sonra ekleriyle genel kural)
    arayuz: [
      [/İngilizce konuşmalar/g, 'Almanca konuşmalar'], [/ \(ör\. “Ava \(Premium\)”, “Zoe \(Premium\)”\)/g, ' (ör. “Anna (Premium)”)'], [/İngilizce \(ABD\)/g, 'Almanca (Almanya)'],
      [/İngilizcesi/g, 'Almancası'], [/İngilizcenin/g, 'Almancanın'], [/İngilizceyi/g, 'Almancayı'], [/İngilizceye/g, 'Almancaya'], [/İngilizceyle/g, 'Almancayla'], [/İngilizcede/g, 'Almancada'],
      [/İngilizce/g, 'Almanca'], [/İngiliz aksanlı/g, 'Almanya aksanlı']
    ]
  };
})();
