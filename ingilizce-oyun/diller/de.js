// Nini ile Almanca — dil paketi (DENEME: 4–6 yaş, dört konu). Uygulamayı "index.html?dil=de" ile açınca yüklenir.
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
  return {
    kod: 'de', ad: 'Almanca', ses: 'de-DE',
    depo: 'nini-almanca-v1',      // ilerleme İngilizceninkinden ayrı tutulur
    kayit: false,                 // audio/de.json ve audio/de-*.mp3 hazır olunca true
    sesler: ['Anna', 'Petra', 'Helena', 'Google Deutsch', 'Microsoft Katja', 'Microsoft Hedda'],
    konular: ['greetings', 'animals', 'colors', 'food'],
    durakYok: ['picnic', 'market'],      // cümleleri kodun içinde kurulan iki etkinlik: bu denemede yok
    ayir: { 'fruits:orange': 'orange (fruit)' },
    kelime,
    // Bitiş ekranındaki dar kutularda uzun kelimenin bölünebileceği yer (\u00AD: yalnızca sığmazsa görünen tire)
    hece: { 'Entschuldigung': 'Entschul\u00ADdigung', 'gern geschehen': 'gern ge\u00ADschehen', 'die Schildkröte': 'die Schild\u00ADkröte', 'der Schmetterling': 'der Schmetter\u00ADling', 'die Wassermelone': 'die Wasser\u00ADmelone',
      'die Erdbeere': 'die Erd\u00ADbeere', 'die Kartoffel': 'die Kar\u00ADtoffel', 'das Rechteck': 'das Recht\u00ADeck', 'das Quadrat': 'das Qua\u00ADdrat', 'die Schokolade': 'die Schoko\u00ADlade', 'die Aubergine': 'die Auber\u00ADgine',
      'der Knoblauch': 'der Knob\u00ADlauch', 'das Sandwich': 'das Sand\u00ADwich', 'der Pfirsich': 'der Pfir\u00ADsich', 'der Elefant': 'der Ele\u00ADfant', 'die Karotte': 'die Karot\u00ADte' },
    // Resimde dokunulan, ders kelimesi olmayan şeyler
    nesne: { table: 'der Tisch', fence: 'der Zaun', Nini: 'Nini' },
    // "Where is the cat?" / "Find the color red!" / "Who says hello?"
    sor(w, v){
      const c = w.key.split(':')[0];
      if (c === 'colors') return `Finde die Farbe ${buyuk(v)}!`;
      if (c === 'greetings') return `Wer sagt „${buyuk(v)}“?`;
      return `Wo ${COGUL.indexOf(w.key) > -1 ? 'sind' : 'ist'} ${v}?`;
    },
    // "That's a cat." / "Those are grapes." / "That's milk."
    budur(w, v){
      if (!cins(v)) return w.key.indexOf('colors:') === 0 ? `Das ist ${v}.` : buyuk(v) + '!';
      if (COGUL.indexOf(w.key) > -1) return `Das sind ${yalin(v)}.`;
      if (SAYILMAZ.indexOf(w.key) > -1) return `Das ist ${yalin(v)}.`;
      return `Das ist ${/^die /.test(v) ? 'eine' : 'ein'} ${yalin(v)}.`;
    },
    cumle: {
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
    },
    // Ebeveyne "Evde deneyin" önerileri
    evde: {
      greetings: ['Sabah kalkınca birbirinize “Guten Morgen!”, yatarken “Gute Nacht!” deyin.', 'Bugün bir şey isterken “bitte”, alınca “danke” demeyi deneyin.', 'Evden çıkarken el sallayıp “Tschüss! Bis bald!” deyin.'],
      animals: ['Oyuncak hayvanları sıralayın; her birini gösterip “Das ist eine Katze.” gibi söyleyin.', 'Biri hayvan sesi çıkarsın, diğeri Almanca adını söylesin: “Muh!” — “Die Kuh!”',
        'Hayvanın adını her zaman artikeliyle söyleyin: der Hund, die Katze, das Pferd.'],
      colors: ['Evde kırmızı üç şey bulun ve her biri için “rot” deyin.', 'Çamaşır katlarken her parçanın rengini Almanca söyleyin.', 'Evde daire, kare ve üçgen şeklinde birer eşya bulun: der Kreis, das Quadrat, das Dreieck.'],
      food: ['Sofrada bir yiyeceği “Milch, bitte!” diye isteyin; verince “Danke!” deyin.', 'Markette meyveleri Almanca söyleyin: der Apfel, die Banane, die Orange.', 'Sevdiği bir yiyecek için “Ich mag Äpfel!” demeyi deneyin.']
    },
    // Türkçe arayüzde geçen "İngilizce" sözleri (önce özel cümleler, sonra ekleriyle genel kural)
    arayuz: [
      [/İngilizce konuşmalar/g, 'Almanca konuşmalar'], [/ \(ör\. “Ava \(Premium\)”, “Zoe \(Premium\)”\)/g, ' (ör. “Anna (Premium)”)'], [/İngilizce \(ABD\)/g, 'Almanca (Almanya)'],
      [/İngilizcesi/g, 'Almancası'], [/İngilizcenin/g, 'Almancanın'], [/İngilizceyi/g, 'Almancayı'], [/İngilizceye/g, 'Almancaya'], [/İngilizceyle/g, 'Almancayla'], [/İngilizcede/g, 'Almancada'],
      [/İngilizce/g, 'Almanca'], [/İngiliz aksanlı/g, 'Almanya aksanlı']
    ]
  };
})();
