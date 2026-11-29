/* İngilizce bölüm metinleri: kimlik → { name, intro, tip }. Kaynak: js/lv-data.js (Türkçe). */
(function () {
  const RA = window.RA;
  Object.assign(RA.LV_EN, {
    // ---------- Karayolu: Köy (1–10) ----------
    1: {
      name: 'First Road',
      intro: 'The people in the orange house work at the orange factory. Draw a road from the front of the house to the front of the factory.',
      tip: 'Start your finger on the marker in front of the orange house and drag it to the marker in front of the factory, then press ▶ to start the traffic.',
    },
    21: {
      name: 'Two Houses',
      intro: 'Two colors, two houses, two workplaces. Connect each house to the building of its color; the roads don’t have to cross.',
      tip: 'Draw both roads straight up.',
    },
    2: {
      name: 'Junction',
      intro: 'Two colors, two roads. Where roads cross, an orange ? appears: tap it and pick Junction. The AI runs the traffic lights.',
      tip: 'Connect each house to the building of its color. The roads can cross in the middle.',
    },
    22: {
      name: 'Three Roads',
      intro: 'The green road will cross both other roads. An orange ? appears at each crossing: tap it and pick Junction.',
      tip: 'Draw the two vertical roads, then the horizontal green one. Tap each ? and pick Junction.',
    },
    3: {
      name: 'First Bridge',
      intro: 'Traffic is up. Instead of waiting at the lights, take one road over the other on a bridge.',
      tip: 'Draw both roads. Then press the "Bridge" button at the bottom: the spots where you can build one light up, so tap the crossing. (You can also tap the orange ? and pick Bridge.)',
    },
    4: {
      name: 'Shared Road',
      intro: 'Asphalt is short. Both orange houses go to the same factory: merge their roads, one main road is enough.',
      tip: 'Draw a main road down from the factory and connect both houses’ roads to it. The blue road will cross the main road.',
    },
    5: {
      name: 'The River',
      intro: 'A river splits the city in two. The water can only be crossed by bridge; you have two bridges.',
      tip: 'A road across the river becomes a bridge automatically. Keep the spot where the roads cross each other away from the river.',
    },
    6: {
      name: 'Level Crossing',
      intro: 'Trains run often on this railway. When the barrier drops at the level crossing, cars have to wait.',
      tip: 'Draw the road across the tracks, then press "Underpass" at the bottom and tap the glowing spot: the track is raised and cars pass under it without stopping.',
    },
    23: {
      name: 'Bridged River',
      intro: 'A river and a crossing road. Roads over the river become bridges automatically; put your third bridge on the busy crossing.',
      tip: 'Draw all three roads, then press "Bridge" and tap the crossing on the right.',
    },
    7: {
      name: 'Three Colors',
      intro: 'Three colors, three roads, and they all cross each other. Which crossing should be a junction, and which a bridge?',
      tip: 'Separate the busy crossings with a bridge or underpass; quieter ones can stay junctions.',
    },

    // ---------- Karayolu: Kasaba (11–20) ----------
    8: {
      name: 'River and Rail',
      intro: 'Railway below, river above. Use your bridges and underpass wisely.',
      tip: 'Cross the river with two bridges; at the railway, send the busiest road through the underpass.',
    },
    9: {
      name: 'The Lake',
      intro: 'There’s a lake in the middle of town. Going around is long, and you have just one bridge to cross it.',
      tip: 'Take the orange road over the lake on a bridge and send the blue road around the lake’s left side. Make their crossing an underpass.',
    },
    10: {
      name: 'Big Junction',
      intro: 'Four colors, four crossings and heavy traffic. Use everything you’ve learned so far.',
      tip: 'Draw all the roads. Press "Bridge" and tap one horizontal road’s crossings, then press "Underpass" and tap the other’s: they’ll pass over and under the vertical roads.',
    },
    24: {
      name: 'Town Roads',
      intro: 'The town grew and so did the board. Three vertical streets, one horizontal: a bridge at one crossing, an underpass at another.',
      tip: 'Draw all four streets. Make the middle crossing a bridge and the right one an underpass.',
    },
    25: {
      name: 'New Bridges',
      intro: 'A river, a railway and a horizontal street up top. Share out your bridges and underpass.',
      tip: 'Take both vertical streets over the river on bridges. Make one crossing with the top street a bridge and the busy level crossing an underpass.',
    },
    11: {
      name: 'Wide River',
      intro: 'The city grew: the board is wider now. A river and a railway together, and three colors cross in the middle.',
      tip: 'Take the two vertical roads over the river on bridges and draw the green road through the middle. Then make the busy crossing a bridge and the railway crossing an underpass. Pinch with two fingers to zoom.',
    },
    26: {
      name: 'Lakeside',
      intro: 'A lake on the left, a railway below. Should the orange street go over the lake or around it?',
      tip: 'Draw the orange street straight over the lake (it becomes a bridge). Make its crossing with the green street a junction and the level crossing on the right an underpass.',
    },
    12: {
      name: 'One Bridge',
      intro: 'You have just one bridge to cross the river, but two roads need the other side. Merge the roads before the bridge, then split them.',
      tip: 'Run the orange road over the river in the middle, then to the right. Join the blue road to it before the river; split it off to the left before the railway.',
    },
    27: {
      name: 'Mountain Pass',
      intro: 'A mountain fills the left half. The orange street can tunnel through it; going around takes a long time.',
      tip: 'Draw the orange street straight over the mountain: the inside becomes a tunnel. Make its crossing with the green street a bridge.',
    },
    13: {
      name: 'Lake Crossing',
      intro: 'There’s a lake in the middle of town. Should the green road cross it on a bridge, or go around and add more crossings?',
      tip: 'Draw the green road straight over the lake (it becomes a bridge). Run the orange and blue roads past the top and bottom of the lake; make one of the crossings an underpass.',
    },

    // ---------- Karayolu: Şehir (21–30) ----------
    28: {
      name: 'Rail City',
      intro: 'The city grew again. One railway and four streets: four crossings, two level crossings.',
      tip: 'Draw all four streets. Make two diagonally opposite crossings bridges and both level crossings underpasses.',
    },
    14: {
      name: 'Mountain Road',
      intro: 'The map grew again. There’s a mountain on the left: tunnel the road through it, or go around.',
      tip: 'Draw the orange road straight over the mountain: the inside becomes a tunnel. Route the green road through the middle; make two crossings bridges.',
    },
    29: {
      name: 'Bridged Rivers',
      intro: 'A horizontal street between two rivers. Four bridges go on the rivers, and one on a crossing in between.',
      tip: 'Draw all three streets; the river bridges build themselves. Make the right crossing a bridge.',
    },
    15: {
      name: 'Two Railways',
      intro: 'Two railways cut the city into three parts, and trains pass often. Choose which crossings get underpasses.',
      tip: 'Draw the three vertical roads and the horizontal purple road. Make the busiest level crossings underpasses and the middle crossing a bridge.',
    },
    30: {
      name: 'One Way',
      intro: 'Asphalt is short. Cars always go one way, from home to work. A road drawn with the new One-way tool has a single lane and uses less asphalt.',
      tip: 'Draw all four avenues with the One-way tool, from home towards work. Of two diagonally opposite crossings, make one a bridge and the other an underpass.',
    },
    16: {
      name: 'Two Rivers',
      intro: 'Two rivers and only two bridges. All three roads must cross both rivers: build a shared main road.',
      tip: 'Draw the green road straight up the middle (the main road). Join the orange and blue roads to it before the lower river and split them off after the upper river.',
    },
    31: {
      name: 'Mountain and Lake',
      intro: 'A mountain on the left, a lake on the right. The orange street tunnels through the mountain, the blue one bridges the lake. Asphalt is short: draw the avenues as one-way roads.',
      tip: 'Draw all four streets. Make the upper crossing on the left a bridge and the lower crossing on the right an underpass. Draw the avenues with the One-way tool, from home towards work.',
    },
    32: {
      name: 'Busy Street',
      intro: 'Three vertical streets, one horizontal street, a railway and rush hours. Asphalt is short: draw the avenues as one-way roads.',
      tip: 'Draw all four streets. Make the middle crossing a bridge, and the middle and left level crossings underpasses. Draw the avenues with the One-way tool, from home towards work.',
    },
    33: {
      name: 'River Junction',
      intro: 'A river cuts through the middle of the city; three streets cross it, and two horizontal streets cross them. Asphalt is short: draw the avenues as one-way roads.',
      tip: 'Draw all five streets. Make the two middle crossings bridges and the bottom-right one an underpass. Draw the avenues with the One-way tool, from home towards work.',
    },
    34: {
      name: 'Downtown',
      intro: 'Five colors, six crossings and rush hours. Beat this level to move on to the Metropolis. Asphalt is short: draw the avenues as one-way roads.',
      tip: 'Draw all five streets. Put a bridge and an underpass on the two middle crossings, and one more of each in the corners. Draw the avenues with the One-way tool, from home towards work.',
    },

    // ---------- Karayolu: Metropol (31–40) ----------
    35: {
      name: 'Highway',
      intro: 'Cars leave this house very often and the factory is far away. A normal road can\u2019t carry that much traffic. Cars drive much faster on a road drawn with the new Highway tool; it uses a bit more asphalt.',
      tip: 'Draw a straight road from the house to the factory with the Highway tool.',
    },

    17: {
      name: 'Metropolis',
      intro: 'A huge city: five colors, a river and a railway. Three main streets cross the river and the railway, and two horizontal streets cross them.',
      tip: 'Draw the three vertical and two horizontal streets. The river bridges build themselves; put the remaining bridges and underpasses on the busiest crossings.',
    },
    36: {
      name: 'Double Rail',
      intro: 'Two railways with a river between them. There are six level crossings; choose your underpasses carefully. Cars leave the blue house very often: make the blue avenue a highway.',
      tip: 'Draw all four streets. Make the middle crossing with the horizontal street a bridge and the three busiest level crossings underpasses. Draw the blue avenue with the Highway tool.',
    },
    18: {
      name: 'Junction Grid',
      intro: 'Six colors, six streets and nine crossings. If they’re all junctions, the city locks up; spread your bridges and underpasses wisely.',
      tip: 'Draw three vertical and three horizontal streets. Spread the bridges and underpasses diagonally so every street has at least one separated crossing.',
    },
    37: {
      name: 'Between Mountains',
      intro: 'Two mountains, five streets. The side streets tunnel through the mountains; separate the crossings well. Cars leave the blue house very often: make the blue avenue a highway.',
      tip: 'Draw all five streets: the left and right ones tunnel through the mountains. Put a bridge and an underpass on the two middle crossings, and one of each in the corners. Draw the blue avenue with the Highway tool.',
    },
    19: {
      name: 'Mountain, River, Rail',
      intro: 'A mountain, a river and a railway on one map. The blue street goes through the mountain; plan for the river and railway too.',
      tip: 'Draw the two vertical streets (blue tunnels through the mountain) and the two horizontal ones. The river bridges build themselves; put the remaining bridges and underpasses on the crossings.',
    },
    38: {
      name: 'Night Traffic',
      intro: 'Five colors, a river and frequent rush hours. Every wave puts the city to the test. Asphalt is short: draw the avenues as one-way roads.',
      tip: 'Draw all five streets. Make the two middle crossings bridges and the two corner ones underpasses. Draw the avenues with the One-way tool, from home towards work.',
    },
    39: {
      name: 'Islands',
      intro: 'Two rivers and a lake in the middle: the city is split into islands. Plenty of bridges, but long roads.',
      tip: 'Draw all five streets; the river and lake bridges build themselves. Make the upper middle crossing a bridge and the lower one an underpass.',
    },
    40: {
      name: 'The Big Test',
      intro: 'Six colors, nine crossings, a railway and rush hours. The last test before Megacity. Asphalt is short: draw the avenues as one-way roads.',
      tip: 'Draw all six streets. Spread the bridges along one diagonal, and put the underpasses on the other diagonal and the middle level crossing. Draw the avenues with the One-way tool, from home towards work.',
    },
    20: {
      name: 'Megacity',
      intro: 'The final level: six colors, a river, a railway and a mountain. Use everything you’ve learned so far.',
      tip: 'Draw all six streets: the vertical ones bridge the river, the teal one tunnels through the mountain. Spread the remaining bridges and underpasses over the busiest crossings and level crossings.',
    },

    // Demiryolu (101–140): İngilizce metinler lv-data.js içinde bölümle birlikte üretilir (rnet)

    // ---------- Havalimanı: Küçük havalimanı (1–10) ----------
    201: {
      name: 'First Flight',
      intro: 'Planes will land, taxi to the orange gate, then take off. Draw a taxiway from arrivals to the gate and from the gate to departures.',
      tip: 'Draw a taxiway from the ARRIVALS sign to the gate, then another from the gate to the DEPARTURES sign.',
    },
    207: {
      name: 'Short Loop',
      intro: 'This time arrivals are on the left, departures on the right. Planes come along the apron to the gate, then carry on to departures.',
      tip: 'Go down from arrivals, draw a horizontal apron past the front of the gate, then go up to departures. Link the gate to the apron with a short taxiway.',
    },
    202: {
      name: 'Two Gates',
      intro: 'Two airlines, two gates. Merge the taxiways into one shared main taxiway; concrete is short.',
      tip: 'Split the main taxiway coming down from arrivals to the two gates; merge the routes from the gates to departures too.',
    },
    208: {
      name: 'The Apron',
      intro: 'Two gates share the same apron. One U-shaped taxiway and two short links are enough.',
      tip: 'Draw a U-shaped taxiway from arrivals to departures and connect both gates to the apron.',
    },
    203: {
      name: 'Cross the Runway',
      intro: 'There’s a second runway between the terminal and arrivals. If a taxiway crosses it, planes stop at the hold line while the runway is busy.',
      tip: 'Draw taxiways that cross the middle runway at right angles: the crossing becomes a hold line automatically. Keep runway crossings to a minimum.',
    },
    209: {
      name: 'Middle Runway',
      intro: 'There’s a second runway between arrivals and the apron. Where a taxiway crosses it, planes stop at the hold line.',
      tip: 'Draw the U-shaped taxiway; it crosses the runway twice at right angles. Connect the gates to the apron.',
    },
    204: {
      name: 'Taxiway Bridge',
      intro: 'The routes of arriving and departing planes cross in the middle. At rush hour, take one taxiway over on a bridge.',
      tip: 'Draw diagonal taxiways from arrivals to Gate A and from Gate B to departures, and link each side with a taxiway. Then press "Bridge" and tap the middle crossing.',
    },
    210: {
      name: 'Two Rows of Gates',
      intro: 'Gates on both sides of the apron: the top gate faces down, the bottom ones face up.',
      tip: 'Draw the U-shaped taxiway and connect all three gates to the apron with short links.',
    },
    205: {
      name: 'Rush Hour',
      intro: 'Three airlines and frequent arrivals. Arrivals on the left, departures on the right; incoming and outgoing routes will cross. Separate the crossings with a bridge and an underpass.',
      tip: 'Draw taxiways from the left to the three gates and from the gates to departures on the right; a link at the top takes Gate A’s planes to departures. Make the spot where incoming and outgoing routes cross an underpass or a bridge.',
    },
    206: {
      name: 'Two Runways',
      intro: 'Planes land on the top runway and take off from the bottom one. The terminal is in the middle; try to build without crossing either runway, so there are no hold lines.',
      tip: 'Draw taxiways from the arrivals side to the gates and from the gates to the departures side. If incoming and outgoing routes cross, make it a bridge.',
    },

    // ---------- Havalimanı: Bölge havalimanı (11–20) ----------
    211: {
      name: 'Big Bridge',
      intro: 'The taxiway bridge is back, now with rush hours: incoming and outgoing routes cross in the middle.',
      tip: 'Draw diagonal taxiways from arrivals to Gate A and from Gate B to departures, link the sides, and make the middle crossing a bridge.',
    },
    212: {
      name: 'Three Gates',
      intro: 'Welcome to the Regional airport: the map is bigger and there are three airlines.',
      tip: 'Draw the U-shaped taxiway and connect the three gates to the apron.',
    },
    213: {
      name: 'Reverse Runway',
      intro: 'Arrivals on the right, departures on the left, with a second runway in between. Keep runway crossings to a minimum.',
      tip: 'Draw two taxiways that cross the middle runway at right angles: one goes down to the gate, the other up to departures.',
    },
    214: {
      name: 'Runway Traffic',
      intro: 'Arrivals on the right, departures on the left, and a busy runway in between. Planes queue to cross it.',
      tip: 'Draw the U-shaped taxiway; it crosses the runway twice at right angles. Connect the three gates to the apron.',
    },
    215: {
      name: 'Busy Apron',
      intro: 'A two-gate terminal and rush hours: from time to time, planes arrive more often.',
      tip: 'Split the main taxiway coming down from arrivals to the two gates; merge the routes from the gates to departures too.',
    },
    216: {
      name: 'Double Row',
      intro: 'Four gates face each other across the apron; at rush hour the apron fills up.',
      tip: 'Draw the U-shaped taxiway and connect facing gates to the apron at the same point.',
    },
    217: {
      name: 'Regional Rush',
      intro: 'Three airlines, crossing routes and rush hours. Separate the crossing with an underpass.',
      tip: 'Draw taxiways from the left to the three gates and from the gates to departures on the right; make the spot where incoming and outgoing routes cross an underpass.',
    },
    218: {
      name: 'Mirror Apron',
      intro: 'Arrivals on the right, a runway in the middle and two rows of gates.',
      tip: 'Draw the U-shaped taxiway and connect the four gates to the apron.',
    },
    219: {
      name: 'Mirror Bridge',
      intro: 'The taxiway bridge, mirrored: arrivals on the left, departures on the right. Separate the middle crossing with a bridge.',
      tip: 'Draw the two diagonal taxiways and the side links, then make the middle crossing a bridge.',
    },
    220: {
      name: 'Regional Runways',
      intro: 'Arrivals runway at the top, departures runway at the bottom; gates on both sides of the central apron. The Regional airport’s final test.',
      tip: 'Go down from arrivals, draw a horizontal apron across the middle, then down from its far end to departures. Connect the gates to the apron.',
    },

    // ---------- Havalimanı: Uluslararası (21–30) ----------
    221: {
      name: 'International',
      intro: 'Welcome to the International terminal: five gates in two rows.',
      tip: 'Draw the U-shaped taxiway and connect the five gates to the apron.',
    },
    222: {
      name: 'Night Flights',
      intro: 'Arrivals on the right, departures on the left; the routes of three airlines cross.',
      tip: 'Draw from the right to the three gates and on to departures on the left; make the crossing an underpass.',
    },
    223: {
      name: 'Four Gates',
      intro: 'Four gates and a busy middle runway. Planes cross the runway twice.',
      tip: 'Draw the U-shaped taxiway and connect the four gates to the apron.',
    },
    224: {
      name: 'Bridge Time',
      intro: 'Long diagonal taxiways and frequent rush hours. Without a bridge, the apron locks up.',
      tip: 'Draw the two diagonal taxiways and the side links, then make the middle crossing a bridge.',
    },
    225: {
      name: 'Six Gates',
      intro: 'Six gates in two rows; arrivals on the right.',
      tip: 'Draw the U-shaped taxiway and connect the six gates to the apron.',
    },
    226: {
      name: 'Diagonal Runways',
      intro: 'Arrivals top right, departures bottom left; five gates on both sides of the central apron.',
      tip: 'Go down from arrivals, draw a horizontal apron across the middle, then down from its far end to departures. Connect the gates to the apron.',
    },
    227: {
      name: 'Transfers',
      intro: 'Six gates, a middle runway and rush hours: transfer passengers are waiting.',
      tip: 'Draw the U-shaped taxiway and connect the six gates to the apron.',
    },
    228: {
      name: 'Runway Crossing',
      intro: 'A busy middle runway and long taxiways. Keep runway crossings to a minimum.',
      tip: 'Draw two taxiways that cross the middle runway at right angles: one goes down to the gate, the other up to departures.',
    },
    229: {
      name: 'Crowded Terminal',
      intro: 'Three airlines, long routes and frequent rush hours.',
      tip: 'Draw from the left to the three gates and on to departures on the right; make the crossing an underpass.',
    },
    230: {
      name: 'International Test',
      intro: 'Seven gates, a middle runway and rush hours. Beat this level to move on to the Mega airport.',
      tip: 'Draw the U-shaped taxiway and connect the seven gates to the apron.',
    },

    // ---------- Havalimanı: Mega havalimanı (31–40) ----------
    231: {
      name: 'Mega Apron',
      intro: 'Welcome to the Mega airport: one long apron and six gates.',
      tip: 'Draw the U-shaped taxiway and connect the six gates to the apron.',
    },
    232: {
      name: 'Mega Bridge',
      intro: 'Very long diagonal taxiways, frequent arrivals and rush hours.',
      tip: 'Draw the two diagonal taxiways and the side links, then make the middle crossing a bridge.',
    },
    233: {
      name: 'Night Runway',
      intro: 'Arrivals on the right, a busy middle runway, six gates and rush hours.',
      tip: 'Draw the U-shaped taxiway and connect the six gates to the apron.',
    },
    234: {
      name: 'Parallel Runways',
      intro: 'Two long runways with a six-gate terminal between them; at rush hour, arrivals and departures pick up.',
      tip: 'Go down from arrivals, draw a horizontal apron across the middle, then down from its far end to departures. Connect the gates to the apron.',
    },
    235: {
      name: 'Five Gates',
      intro: 'A long five-gate apron and a busy middle runway.',
      tip: 'Draw the U-shaped taxiway and connect the five gates to the apron.',
    },
    236: {
      name: 'Holiday Season',
      intro: 'Holiday season: three airlines, crossing routes and frequent rush hours.',
      tip: 'Draw from the right to the three gates and on to departures on the left; make the crossing an underpass.',
    },
    237: {
      name: 'Seven Gates',
      intro: 'Seven gates, two rows and rush hours.',
      tip: 'Draw the U-shaped taxiway and connect the seven gates to the apron.',
    },
    238: {
      name: 'Final Bridge',
      intro: 'The longest diagonal taxiways and the most frequent arrivals. Put the bridge in the right place.',
      tip: 'Draw the two diagonal taxiways and the side links, then make the middle crossing a bridge.',
    },
    239: {
      name: 'Giant Runways',
      intro: 'Two giant runways with a seven-gate terminal between them; rush hours come often.',
      tip: 'Go down from arrivals, draw a horizontal apron across the middle, then down from its far end to departures. Connect the gates to the apron.',
    },
    240: {
      name: 'Mega Airport',
      intro: 'Seven gates, a busy middle runway and rush hours. The airport’s final test.',
      tip: 'Draw the U-shaped taxiway and connect the seven gates to the apron.',
    },
  });
})();
