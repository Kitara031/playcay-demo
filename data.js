// Seed data for the prototype. Every host, experience and number here is example data; the shapes match docs/BACKEND.md.
window.SEED = {
  sports: {
    pickleball: { name: 'Pickleball', img: 'img/sport-pickle.jpg', scale: ['New', '2.5', '3.0', '3.5', '4.0', '4.5+'], scaleNote: 'DUPR or your best guess' },
    hiking: { name: 'Hiking', img: 'img/hikers-peak.jpg', scale: ['H1 · up to 10 km', 'H2 · 10–18 km, 800 m up', 'H3 · 18 km+, 1,200 m up'], scaleNote: 'Distance and climb you enjoy in one day' },
    running: { name: 'Running', img: 'img/sport-run.jpg', scale: ['R1 · 5K 35 min+', 'R2 · 5K 28–35', 'R3 · 5K 23–28', 'R4 · 5K 19–23', 'R5 · under 19'], scaleNote: 'From your recent 5K time' },
    cycling: { name: 'Cycling', img: 'img/ride-mountain.jpg', scale: ['C1 · 30 km easy', 'C2 · 60 km, 600 m up', 'C3 · 100 km, 1,500 m up'], scaleNote: 'A ride you could do tomorrow' },
  },
  hosts: [
    { id: 'minh', recs: 34, name: 'Minh', photo: 'img/p-minh.jpg', city: 'Sa Pa', country: 'VN', sports: ['hiking', 'cycling'], langs: 'Vietnamese, English, Hmong', since: 'Mar 2026', sessions: 41, rating: 4.97, track: { repeat: 41, reply: '1 h', cancels: 0 }, levels: { hiking: 'H3 · 18 km+, 1,200 m up', cycling: 'C3 · 100 km, 1,500 m up' }, strava: { verified: true, demo: true }, reviews: [['Emma', 'US', 'He walked us through his aunt’s village like we were cousins. The pace was exactly H2.'], ['Jonas', 'DE', 'Not one other group on the path all day. His gear list was spot on for the mud.']], bio: 'Grew up in Tả Van. Walks the terrace paths to his aunt’s house every weekend and rides the Hà Giang passes twice a year with friends.' },
    { id: 'mai', recs: 51, name: 'Mai', photo: 'img/p-mai.jpg', city: 'Hà Nội', country: 'VN', sports: ['running'], langs: 'Vietnamese, English', since: 'Jan 2026', sessions: 63, rating: 4.92, track: { repeat: 52, reply: '30 min', cancels: 0 }, levels: { running: 'R4 · 5K 19–23 · half 1:38' }, strava: { verified: true, demo: true }, reviews: [['Sofia', 'MX', 'Five of us, same pace, and the bún chả table after felt like a club I had joined.'], ['Ken', 'JP', 'Mai knew every crossing. I ran my easiest 7 km in Hà Nội traffic.']], bio: 'Runs Hoàn Kiếm at 5:30 with the same crew since 2019. Half-marathon 1:38. Knows which bún chả opens first.' },
    { id: 'an', recs: 66, name: 'An', photo: 'img/p-an.jpg', city: 'Ho Chi Minh City', country: 'VN', sports: ['pickleball'], langs: 'Vietnamese, English', since: 'Feb 2026', sessions: 88, rating: 4.95, track: { repeat: 47, reply: '2 h', cancels: 1 }, levels: { pickleball: '4.0 · DUPR 4.1' }, strava: null, reviews: [['Leah', 'AU', 'Rotated in with regulars rated 3.5 to 4. Competitive but friendly.'], ['Marco', 'IT', 'Court booked, paddles ready, coffee after. Exactly what I hoped for.']], bio: 'DUPR 4.1. Plays Thảo Điền courts before work and books the 6 am slots the regulars use.' },
    { id: 'lucia', recs: 24, name: 'Lucía', photo: 'img/p-lucia.jpg', city: 'Oaxaca', country: 'MX', sports: ['hiking', 'cycling'], langs: 'Spanish, English, some Zapotec', since: 'Apr 2026', sessions: 29, rating: 4.98, track: { repeat: 36, reply: '3 h', cancels: 0 }, levels: { hiking: 'H3 · 18 km+, 1,200 m up', cycling: 'C2 · 60 km, 600 m up' }, strava: { verified: true, demo: true }, reviews: [['Hannah', 'US', 'Village to village with someone whose family lives there. Nothing like a tour.'], ['Tom', 'UK', 'Lucía paced the climb for the slowest of us and nobody felt slow.']], bio: 'From Benito Juárez in the Sierra Norte. Walks the old paths between the Pueblos Mancomunados and rides Oaxaca’s Sunday car-free route.' },
    { id: 'diego', recs: 13, name: 'Diego', photo: 'img/p-diego.jpg', city: 'Creel', country: 'MX', sports: ['running'], langs: 'Spanish, English', since: 'May 2026', sessions: 17, rating: 4.9, track: { repeat: 29, reply: '4 h', cancels: 0 }, levels: { running: 'R5 · under 19 · trail 50 km' }, strava: { verified: true, demo: true }, reviews: [['Ana', 'ES', 'Canyon trails with runners who grew up on them. Hard, honest, unforgettable.'], ['Luis', 'MX', 'Diego read the group in ten minutes and picked the right loop.']], bio: 'Grew up in the Barrancas del Cobre. Trains on the canyon paths with friends from the Rarámuri running club in Urique.' },
    { id: 'jordan', recs: 9, name: 'Jordan', photo: 'img/p-jordan.jpg', city: 'Boulder', country: 'US', sports: ['running', 'hiking'], langs: 'English, Spanish', since: 'Sep 2026', sessions: 12, rating: 4.93, track: { repeat: 33, reply: '1 h', cancels: 0 }, levels: { running: 'R4 · 5K 20–23 · trail half 2:05', hiking: 'H3 · 18 km+, 1,200 m up' }, strava: { verified: true, demo: true }, reviews: [['Mai', 'VN', 'Ran the Mesa Trail with locals before work and felt like part of the club by the second climb.'], ['Carlos', 'MX', 'Jordan set the pace for the altitude, not for himself. Best morning of my trip.']], bio: 'Moved to Boulder for the trails ten years ago. Runs the Mesa Trail before work with the same four friends, and walks the Flatirons on Sundays.' },
  ],
  experiences: [
    { id: 'sapa-ridge', saves: 64, hostId: 'minh', sport: 'hiking', country: 'VN', city: 'Sa Pa', img: 'img/sapa.jpg', title: 'The terrace path to Tả Van', local: 'The path Minh’s family walks to market, not the tour trail.', level: 'H2', km: 11.2, up: 159, hours: 6, max: 6, price: 38,
      slots: [['2027-01-09', '07:00', 6, 2], ['2027-01-16', '07:00', 6, 5], ['2027-01-23', '07:00', 6, 0], ['2027-02-06', '07:00', 6, 6]],
      prep: { pack: ['Shoes with grip', 'Rain jacket', '2 L of water', 'Snacks for the climb', 'Cash for the market'], train: 'Two walks of 2 to 3 hours in the month before. It is 11 km and mostly downhill on clay: knees and grip matter more than lungs.', fuel: 'A real breakfast before 7. We stop for phở in Tả Van; bring a snack for the last hour.', travel: 'Night bus or train to Lào Cai, then 1 hour to Sa Pa. Sleep in Sa Pa the night before.' },
      addons: [] },
    { id: 'hanoi-dawn', saves: 57, hostId: 'mai', sport: 'running', country: 'VN', city: 'Hà Nội', img: 'img/run-road.jpg', title: 'Hoàn Kiếm at 5:30', local: 'Join Mai’s crew for the lake loop, then their bún chả table.', level: 'R2–R4', km: 6, up: 3, hours: 2, max: 8, price: 18,
      slots: [['2027-01-05', '05:30', 8, 3], ['2027-01-07', '05:30', 8, 6], ['2027-01-12', '05:30', 8, 1]],
      prep: { pack: ['Running shoes', 'Light layer for 5 am', 'Water bottle', 'Change of shirt for breakfast'], train: 'Comfortable at 7 km in your pace group. No hills: it is the lake loop.', fuel: 'Water before you leave; bún chả with the crew after (you pay the stall).', travel: 'Meet at the Turtle Tower side of the lake. Grab or a 10-minute walk from the Old Quarter.' },
      addons: [] },
    { id: 'thaodien-6am', hostId: 'an', sport: 'pickleball', country: 'VN', city: 'Ho Chi Minh City', img: 'img/pb-group.jpg', title: 'Thảo Điền 6 am doubles', local: 'Rotate in with the regulars before the heat. Court booked in An’s name.', level: '3.0–4.0', km: null, up: null, hours: 2, max: 4, price: 22,
      slots: [['2027-01-08', '06:00', 4, 2], ['2027-01-10', '06:00', 4, 3], ['2027-01-15', '06:00', 4, 4]],
      prep: { pack: ['Court shoes (no running shoes on this surface)', 'Paddle, or hire one from An', 'Water', 'Towel'], train: 'Comfortable rallying at 3.0 or above. Warm up your shoulder before 6.', fuel: 'Light breakfast and lots of water: by 8 it is 30 °C.', travel: 'Court in Thảo Điền, District 2. Grab from District 1 takes 20 minutes at that hour.' },
      addons: [{ id: 'paddle', label: 'Paddle and balls', price: 5 }] },
    { id: 'sierra-norte', hostId: 'lucia', sport: 'hiking', country: 'MX', city: 'Sierra Norte, Oaxaca', img: 'img/sierranorte.jpg', title: 'Village to village in the Sierra Norte', local: 'The paths between the Pueblos Mancomunados, walked the way Lucía’s family still does.', level: 'H2', km: 15.8, up: 346, hours: 7, max: 6, price: 45,
      slots: [['2027-01-30', '07:30', 6, 3], ['2027-02-20', '07:30', 6, 6]],
      prep: { pack: ['Hiking shoes', 'Layers: 5 °C at dawn, 22 °C at noon', '2 L of water', 'Sun hat', 'Cash for the comedor'], train: 'Two hikes of 4 hours or more. The trail starts above 3,000 m and drops 1,000 m to Latuvi: arrive a day early for the altitude.', fuel: 'Breakfast in the village, lunch at the community comedor on the way (you pay there).', travel: 'Bus from Oaxaca to Cuajimoloyas (2.5 h). Sleep there the night before to adjust to the altitude.' },
      addons: [] },
    { id: 'barrancas', hostId: 'diego', sport: 'running', country: 'MX', city: 'Barrancas del Cobre', img: 'img/copper.jpg', title: 'Canyon paths, canyon pace', local: 'The trails Diego trains on with friends from the Urique running club. Sandals optional.', level: 'R3–R5', km: 10.4, up: 230, hours: 4, max: 5, price: 52,
      slots: [['2027-02-27', '06:30', 5, 2], ['2027-03-13', '06:30', 5, 5]],
      prep: { pack: ['Trail shoes or running sandals', 'Hydration vest, 1.5 L', 'Salt tabs', 'Cap and sunscreen'], train: 'A trail run of 12 km or more in the last month. The rim is at 2,250 m and hot by 10.', fuel: 'Gels or pinole every 40 minutes. Water refill at km 12.', travel: 'El Chepe train to Divisadero or a bus from Creel. Diego picks you up in Creel at 5:45.' },
      addons: [] },
    { id: 'boulder-mesa', saves: 22, hostId: 'jordan', sport: 'running', country: 'US', city: 'Boulder, Colorado', img: 'img/flatirons.jpg', title: 'Mesa Trail at first light', local: 'The run Boulder locals do before work, under the Flatirons, with Jordan’s crew.', level: 'R2–R4', km: 9.9, up: 490, hours: 2.5, max: 6, price: 35,
      slots: [['2027-01-16', '06:45', 6, 3], ['2027-02-13', '06:45', 6, 6]],
      prep: { pack: ['Trail shoes', 'A light layer: it is below freezing at 6:45 in winter', 'Water, 750 ml', 'Microspikes if it snowed (Jordan lends them)'], train: 'Two runs of an hour in the last month. Boulder sits at 1,650 m: everyone runs slower the first day, so the pace is set for that.', fuel: 'A small breakfast before. Coffee with the crew on Baseline after.', travel: 'Denver airport, then the AB bus to Boulder (1 hour). Meet at the Chautauqua trailhead; parking is free before 7.' },
      addons: [] },
    { id: 'hagiang-pass', saves: 41, hostId: 'minh', sport: 'cycling', country: 'VN', city: 'Hà Giang', img: 'img/hagiang.jpg', title: 'Mã Pí Lèng at riding pace', local: 'The pass the local club climbs on Sunday mornings, café stop included.', level: 'C3', km: 24, up: 1442, hours: 7, max: 5, price: 65,
      slots: [['2027-02-13', '06:00', 5, 1], ['2027-03-06', '06:00', 5, 4]],
      prep: { pack: ['Helmet', 'Two bottles', 'Spare tube and levers', 'Lights', 'Windproof layer for the descent'], train: 'Three rides of 40 km with 1,000 m of climbing in the last month. 24 km with 1,400 m up: long and steady, not steep.', fuel: 'Eat every 45 minutes: rice cakes, bananas. Café stop at the top, lunch in Đồng Văn.', travel: 'Sleeper bus from Hà Nội to Hà Giang, then to Đồng Văn the day before. Your bike can ride under the bus.' },
      addons: [{ id: 'bike', label: 'Road bike rental, fitted the night before', price: 18 }] },
    { id: 'oaxaca-sunday', saves: 38, hostId: 'lucia', sport: 'cycling', country: 'MX', city: 'Oaxaca', img: 'img/oaxaca.jpg', title: 'Oaxaca’s Sunday car-free ride', local: 'Ride the Vía Recreativa with Lucía’s friends, then tlayudas at their usual spot.', level: 'C1', km: 6.4, up: 35, hours: 3, max: 8, price: 20,
      slots: [['2027-01-17', '08:00', 8, 5], ['2027-01-24', '08:00', 8, 8]],
      prep: { pack: ['Helmet (or hire one from Lucía)', 'Water bottle', 'Sunscreen', 'Small cash for tlayudas'], train: 'None: it is flat and slow. Ride a bike for an hour before if you have not in a while.', fuel: 'Coffee and pan dulce before; tlayudas with the group after (you pay there).', travel: 'Start at the Llano park in the centre. Any taxi knows it.' },
      addons: [{ id: 'bike', label: 'City bike and helmet', price: 8 }] },
  ],
  // Waitlists that open a destination once enough players sign up (the "unlock" loop).
  unlocks: [
    { id: 'cdmx-pickle', sport: 'pickleball', country: 'MX', city: 'Mexico City', img: 'img/paddles.jpg', need: 40, have: 27 },
    { id: 'dalat-trail', sport: 'running', country: 'VN', city: 'Đà Lạt', img: 'img/dalat.jpg', need: 30, have: 22 },
    { id: 'toluca', sport: 'hiking', country: 'MX', city: 'Nevado de Toluca', img: 'img/toluca.jpg', need: 30, have: 12 },
    { id: 'austin-pickle', sport: 'pickleball', country: 'US', city: 'Austin', img: 'img/court-austin.jpg', need: 40, have: 31 },
  ],
  users: [
    { id: 'emma', follows: ['mai', 'linh', 'sofia'], name: 'Emma Carter', email: 'emma@example.com', home: 'San Diego, US', photo: null, role: 'player', joined: '2026-12-02',
      sports: { running: 'R3 · 5K 23–28', hiking: 'H2 · 10–18 km, 800 m up' }, strava: null,
      trips: [{ country: 'VN', month: '2027-01' }, { country: 'MX', month: '2027-03' }], stamps: [['running', 'Hà Nội']],
      history: [{ exp: 'hanoi-dawn', date: '2026-11-12', host: 'mai', note: 'Held a steady R3 pace and waited for the group at every light. Welcome back any time.' }], checked: { running: true } },
    { id: 'sofia', follows: ['emma'], name: 'Sofia Reyes', email: 'sofia@example.com', home: 'Austin, US', photo: null, role: 'player', joined: '2026-11-02',
      sports: { pickleball: '3.5', cycling: 'C2 · 60 km, 600 m up' }, strava: null, dupr: { rating: 3.62, singles: 3.41, id: '7Q4K' },
      trips: [{ country: 'MX', month: '2027-01' }], stamps: [], checked: {}, history: [] },
    { id: 'linh', follows: ['emma'], name: 'Linh Tran', email: 'linh@example.com', home: 'Melbourne, AU', photo: null, role: 'player', joined: '2026-10-20',
      sports: { running: 'R3 · 5K 23–28', cycling: 'C2 · 60 km, 600 m up' }, strava: null,
      trips: [{ country: 'MX', month: '2027-03' }], stamps: [['running', 'Hà Nội']], checked: { running: true },
      history: [{ exp: 'sapa-ridge', date: '2026-10-30', host: 'minh', note: 'First time on clay this steep and never once asked to stop. Bring her back in the dry season.' }, { exp: 'sapa-ridge', date: '2026-11-21', host: 'minh', note: 'Came back with a friend and led the last climb herself.' }, { exp: 'hanoi-dawn', date: '2026-11-12', host: 'mai', note: 'Strong finish and great company at the bún chả table.' }] },
  ],
  // Chats: one per booked session (host + booked players), crews, and 1:1 only between people who played together.
  threads: [
    { id: 't-sapa', kind: 'booking', expId: 'sapa-ridge', slot: 0, hostId: 'minh', members: ['emma'], msgs: [
      { from: 'h:minh', text: 'Welcome Emma! We meet at the Sa Pa stone church at 6:50. Bring a rain jacket, the terraces get misty in January.', at: '2026-12-11T09:12' },
      { from: 'emma', text: 'Perfect, see you there. Are my trail shoes OK, or do I need boots?', at: '2026-12-11T10:03' },
      { from: 'h:minh', text: 'Trail shoes with grip are perfect. Road shoes slide on the clay after rain.', at: '2026-12-11T10:20' }] },
    { id: 't-linh', kind: 'dm', members: ['emma', 'linh'], msgs: [
      { from: 'linh', text: 'Hey Emma! Still going to Mexico in March? Lucía has a Sunday ride in Oaxaca, want to book it together?', at: '2026-12-14T19:40' }] },
  ],
  // Two-way reviews of played sessions. A side shows once both sides are in, or 14 days after the date.
  // Player side: host stars, experience stars, tags, text, photo. Host side: level check, on time, play again, note.
  reviews: [
    { id: 'rv1', side: 'player', exp: 'hanoi-dawn', date: '2026-11-12', user: 'linh', host: 'mai', hostStars: 5, expStars: 5, tags: ['As described', 'Pace fit my level', 'Felt part of the crew'], text: 'Mai’s crew ran with us like we were regulars. The bún chả after was the best meal of my trip.', at: '2026-11-13' },
    { id: 'rv2', side: 'host', exp: 'hanoi-dawn', date: '2026-11-12', user: 'linh', host: 'mai', level: 'R3 · 5K 23–28', onTime: true, again: true, note: 'Strong finish and great company at the bún chả table.', at: '2026-11-12' },
    { id: 'rv3', side: 'host', exp: 'hanoi-dawn', date: '2026-11-12', user: 'emma', host: 'mai', level: 'R3 · 5K 23–28', onTime: true, again: true, note: 'Held a steady R3 pace and waited for the group at every light. Welcome back any time.', at: '2026-11-12' },
    { id: 'rv4', side: 'player', exp: 'sapa-ridge', date: '2026-11-21', name: 'Sophie', country: 'France', host: 'minh', hostStars: 5, expStars: 5, tags: ['As described', 'Felt part of the crew'], text: 'No tour groups for six hours. Minh knew every shortcut and every view.', photo: 'img/gal-terraces.jpg', at: '2026-11-22' },
    { id: 'rv5', side: 'player', exp: 'sapa-ridge', date: '2026-10-30', name: 'Daniel', country: 'Canada', host: 'minh', hostStars: 5, expStars: 4, tags: ['Pace fit my level'], text: 'Steeper than H2 in the last hour, but Minh waited at every turn. Bring proper shoes.', at: '2026-10-31' },
    { id: 'rv6', side: 'player', exp: 'oaxaca-sunday', date: '2026-11-29', name: 'Priya', country: 'UK', host: 'lucia', hostStars: 5, expStars: 5, tags: ['As described', 'Felt part of the crew'], text: 'Lucía’s friends adopted me for the day. Mezcal stop included, no pressure to drink.', at: '2026-11-30' },
  ],
  // Photos a host adds after a session; players see them on their profile and on the experience.
  // Host posts: trail news, photos and short videos (videos are the clips above). Players see them on the host's page.
  posts: [
    // Players' own posts build their page and passport: each checks in a place, and a session day when it was one.
    { id: 'p20', by: 'emma', at: '2026-11-12', place: 'Hà Nội', exp: 'hanoi-dawn', day: '2026-11-12', imgs: ['img/mem-lake.jpg'], text: 'Five laps of Hoàn Kiếm before the city woke up. Mai kept us at an easy pace and still found time to point out the turtle tower.' },
    { id: 'p22', by: 'linh', at: '2026-11-21', place: 'Sa Pa', exp: 'sapa-ridge', day: '2026-11-21', imgs: ['img/gal-terraces.jpg'], text: 'Second time on Minh’s path, and the rice was cut this time. Same lunch stop, better legs.' },
    { id: 'p23', by: 'linh', at: '2026-10-31', place: 'Sa Pa', imgs: ['img/gal-village.jpg'], text: 'Rest day in Tả Van after the terraces. Tea, mud on everything, zero regrets.' },
    { id: 'p21', by: 'emma', at: '2026-11-13', place: 'Hà Nội', imgs: ['img/mem-streetfood.jpg'], text: 'Blue stools, bún chả and the whole run crew. Same table next time.' },
    { id: 'p1', by: 'minh', at: '2026-12-14', exp: 'sapa-ridge', img: 'img/post-sapa.jpg', text: 'Walked the terrace path yesterday: the clay is dry, the rice is cut and the views go all the way to Fansipan. Good month to come.' },
    { id: 'p2', by: 'minh', at: '2026-12-02', exp: 'hagiang-pass', img: 'img/post-hagiang.jpg', text: 'Mã Pí Lèng in the cold. Bring gloves for the descent, the climb keeps you warm.' },
    { id: 'p3', by: 'mai', at: '2026-12-10', exp: 'hanoi-dawn', text: 'The lake loop is closed to traffic on weekend mornings until March. Saturday runs feel like a race course.' },
    { id: 'p4', by: 'mai', at: '2026-11-28', exp: 'hanoi-dawn', img: 'img/post-hoankiem.jpg', text: 'Five nationalities, one pace. Thank you for this crew.' },
    { id: 'p5', by: 'an', at: '2026-12-12', exp: 'thaodien-6am', img: 'img/post-pickle.jpg', text: 'New balls in the bag, and the 6 am court is ours through February.' },
    { id: 'p6', by: 'lucia', at: '2026-12-09', exp: 'sierra-norte', img: 'img/post-cloudforest.jpg', text: 'Cloud forest season. The path from Cuajimoloyas to Latuvi is soft and quiet; we had it to ourselves.' },
    { id: 'p7', by: 'diego', at: '2026-12-06', exp: 'barrancas', img: 'img/post-canyon.jpg', text: 'Ran the rim at sunrise with the Urique club. The lower loop is open again after the rains.' },
    { id: 'p8', by: 'jordan', at: '2026-12-15', exp: 'boulder-mesa', img: 'img/post-snow.jpg', text: 'First snow on the Flatirons. The Mesa Trail is runnable with spikes; I have six pairs to lend.' },
  ],
  // Short clips on experience and host pages. Sample clips are photo sequences; an uploaded clip is real video.
  clips: [
    { id: 'c1', exp: 'sapa-ridge', by: 'minh', kind: 'host', src: 'clips/mk-114.mp4', caption: 'Terraces at 7 am, before the tour buses', secs: 19, props: 48, at: '2026-11-21' },
    { id: 'c6', exp: 'sapa-ridge', by: 'minh', kind: 'host', src: 'clips/mk-43157.mp4', caption: 'The lunch stop. Worth the climb.', secs: 7, props: 22, at: '2026-11-02' },
    { id: 'c7', exp: 'hagiang-pass', by: 'minh', kind: 'host', src: 'clips/mk-44340.mp4', caption: 'Hà Giang loop, day two', secs: 10, props: 35, at: '2026-10-19' },
    { id: 'c2', exp: 'hanoi-dawn', by: 'mai', kind: 'host', src: 'clips/mk-40881.mp4', caption: 'Hoàn Kiếm loop at 5:30', secs: 13, props: 31, at: '2026-11-12' },
    { id: 'c3', exp: 'hanoi-dawn', by: 'linh', kind: 'player', src: 'clips/mk-721.mp4', caption: 'My first 5 am run in Hà Nội', secs: 10, props: 12, at: '2026-11-13' },
    { id: 'c4', exp: 'oaxaca-sunday', by: 'lucia', kind: 'host', src: 'clips/mk-44322.mp4', caption: 'Sunday car-free ride, mezcal stop optional', secs: 27, props: 27, at: '2026-11-29' },
    { id: 'c8', exp: 'thaodien-6am', by: 'an', kind: 'host', src: 'clips/px-37318760.mp4', caption: 'Doubles with the regulars', secs: 8, props: 26, at: '2026-11-26' },
    { id: 'c5', exp: 'sierra-norte', by: 'lucia', kind: 'host', src: 'clips/mk-43155.mp4', caption: 'Village to village in the cloud forest', secs: 7, props: 19, at: '2026-11-08' },
  ],
  // Comments on clips. A host's reply is marked; contact details are masked like in chats.
  // Reactions per post or clip: player id → epic | high5 | been | respect.
  reacts: { 'post:p20': { sofia: 'high5', linh: 'been' }, 'post:p21': { sofia: 'epic' } },
  comments: [
    { id: 'm20', post: 'p20', by: 'sofia', text: 'Best morning of that trip. Same pace in March?', at: '2026-11-13' },
    { id: 'm21', post: 'p20', by: 'mai', text: 'You two were the steadiest pair of the week. Come back for the Long Biên loop.', at: '2026-11-13' },
    { id: 'm1', clip: 'c1', by: 'linh', text: 'Is the descent slippery in March?', at: '2026-11-22' },
    { id: 'm2', clip: 'c1', by: 'minh', text: 'Dry in March. Shoes with grip and you’re fine.', at: '2026-11-22' },
    { id: 'm3', clip: 'c2', by: 'emma', text: 'This was the best start to any trip I’ve had.', at: '2026-11-13' },
  ],
  // Players with a trip in that place and month (sport-country → month → players): the host's planner shows it.
  demand: {
    'hiking-VN': { '2027-01': 34, '2027-02': 51, '2027-03': 62, '2027-04': 40 }, 'cycling-VN': { '2027-01': 18, '2027-02': 22, '2027-03': 29, '2027-04': 21 },
    'running-VN': { '2027-01': 27, '2027-02': 31, '2027-03': 24, '2027-04': 19 }, 'hiking-MX': { '2027-01': 41, '2027-02': 38, '2027-03': 55, '2027-04': 33 },
    'pickleball-VN': { '2027-01': 46, '2027-02': 58, '2027-03': 44, '2027-04': 37 }, 'pickleball-MX': { '2027-01': 29, '2027-02': 33, '2027-03': 41, '2027-04': 30 },
    'running-MX': { '2027-01': 15, '2027-02': 19, '2027-03': 23, '2027-04': 12 }, 'cycling-MX': { '2027-01': 20, '2027-02': 26, '2027-03': 31, '2027-04': 17 },
  },
  photos: [
    { exp: 'hanoi-dawn', date: '2026-11-12', src: 'img/gal-westlake.jpg', by: 'mai' },
    { exp: 'sapa-ridge', date: '2026-11-21', src: 'img/gal-village.jpg', by: 'minh' },
    { exp: 'sapa-ridge', date: '2026-11-21', src: 'img/gal-taxua.jpg', by: 'minh' },
    { exp: 'oaxaca-sunday', date: '2026-11-29', src: 'img/gal-ride.jpg', by: 'lucia' },
  ],
  // What brings players back between trips: a host opens a date on their trip, a place they want gets closer.
  invites: [{ from: 'linh', to: 'emma', exp: 'oaxaca-sunday', slot: 0, at: '2026-12-16' }],
  alerts: [
    { id: 'a0', user: 'emma', text: 'Linh invited you to Oaxaca’s Sunday car-free ride with Lucía, Sun, Jan 17 · 08:00. Request your own seat.', href: '#exp-oaxaca-sunday', slot: 0, at: '2026-12-16', read: false },
    { id: 'a1', user: 'emma', text: 'Minh opened Sat, Jan 23 on The terrace path to Tả Van. It matches your January trip to Vietnam.', href: '#exp-sapa-ridge', at: '2026-12-15', read: false },
    { id: 'a2', user: 'emma', text: 'Đà Lạt trail runs are at 22 of 30 players. Eight more and a Playpal opens dates.', href: '#unlock', at: '2026-12-13', read: true },
  ],
  hostApps: [
    { id: 'ha1', name: 'Tuấn', city: 'Đà Nẵng', country: 'VN', sport: 'running', photo: 'img/p-an.jpg', submitted: '2026-12-12', status: 'in_review',
      story: 'I lead a 5 am Sơn Trà run club of 30 people. Marathon 3:21.', exp: { title: 'Sơn Trà sunrise climb', km: 12, up: 420, max: 6, price: 24 },
      checks: { id: true, refs: true, call: false, trial: false, firstaid: true } },
    { id: 'ha2', name: 'Valeria', city: 'Puerto Vallarta', country: 'MX', sport: 'pickleball', photo: 'img/p-lucia.jpg', submitted: '2026-12-14', status: 'submitted',
      story: 'DUPR 4.3, I run beginner clinics at a club in Versalles.', exp: { title: 'Sunset doubles in Versalles', km: null, up: null, max: 4, price: 25 },
      checks: { id: false, refs: false, call: false, trial: false, firstaid: false } },
    { id: 'ha3', name: 'Hùng', city: 'Hà Giang', country: 'VN', sport: 'hiking', photo: 'img/p-minh.jpg', submitted: '2026-12-09', status: 'needs_info',
      story: 'Born in Đồng Văn, I walk the Lũng Cú paths with visiting friends. Friends from Hà Nội come up twice a year to walk it with me.', exp: { title: 'Lũng Cú ridge walk', km: 16, up: 900, max: 6, price: 35 },
      checks: { id: true, refs: true, call: true, trial: false, firstaid: false, }, note: 'Asked for the first-aid course and a trial date.' },
  ],
  requests: [
    { id: 'rq1', expId: 'sapa-ridge', slot: 0, userId: 'emma', addons: [], status: 'confirmed', created: '2026-12-10' },
    { id: 'rq2', expId: 'oaxaca-sunday', slot: 0, userId: 'linh', addons: [], status: 'confirmed', created: '2026-12-14' },
  ],
  interests: { pickleball: { US: 264, VN: 182, MX: 141 }, hiking: { US: 171, VN: 236, MX: 198 }, running: { US: 203, VN: 154, MX: 120 }, cycling: { US: 112, VN: 97, MX: 88 } },
};

// How a session runs, step by step: [time, km from the start or null, what happens, why it matters].
window.JOURNEY = {
  'sapa-ridge': [['06:50', null, 'Meet at the Sa Pa stone church', 'Minh checks shoes and water, and introduces the group.'], ['07:00', 0, 'Down through the town', 'Easy pace to warm up, past the morning market.'], ['08:30', 4, 'First terraces', 'Photo stop where his family’s fields start.'], ['10:00', 7.5, 'Phở in Tả Van', 'Breakfast break at the place his aunt uses.'], ['11:30', 11.2, 'Finish at Tả Van bridge', 'Minh books your ride back to Sa Pa.']],
  'hagiang-pass': [['06:30', null, 'Bikes checked in Đồng Văn', 'Saddle height, brakes, a spare tube for each rider.'], ['07:00', 0, 'Roll out with the club', 'Ten minutes flat to warm the legs.'], ['08:15', 9, 'Mã Pí Lèng climb', 'Ride your own pace; the group waits at the top.'], ['09:30', 15, 'Café at the viewpoint', 'The club’s Sunday stop above the Nho Quế river.'], ['11:00', 24, 'Back in Đồng Văn', 'Bikes returned, rides home arranged.']],
  'hanoi-dawn': [['05:20', null, 'Meet at the Đinh Tiên Hoàng corner', 'Mai pairs you with runners at your pace.'], ['05:30', 0, 'Lake loop, easy', 'First lap together to settle the pace.'], ['06:00', 3, 'Second and third laps', 'Pace groups split; nobody runs alone.'], ['06:30', 6, 'Cool down by the Huc bridge', 'Stretch with the crew while the city wakes up.']],
  'thaodien-6am': [['05:50', null, 'Meet at the court gate', 'An lends paddles if you need one.'], ['06:00', null, 'Warm-up drills', 'Dinks and resets to read your level.'], ['06:20', null, 'Rotating doubles', 'Games to 11, partners change each game.'], ['07:45', null, 'Last game, then coffee', 'The regulars’ café on the corner.']],
  'sierra-norte': [['07:30', null, 'Meet in Cuajimoloyas', 'Lucía checks shoes and layers; it is cold at 3,100 m.'], ['08:00', 0, 'Into the pine forest', 'Wide paths, steady pace.'], ['10:30', 7, 'Lookout over the valley', 'Rest and snacks above the clouds.'], ['12:30', 12, 'Down to the cloud forest', 'Mossy and steep: poles help.'], ['14:30', 15.8, 'Arrive in Latuvi', 'The village van takes you back.']],
  'barrancas': [['06:30', null, 'Meet at the Creel plaza', 'Diego reads the group and picks the loop.'], ['07:00', 0, 'Out along the canyon rim', 'Rolling trail, runnable.'], ['07:40', 5.2, 'Turn at the overlook', 'Water and photos over the barranca.'], ['08:30', 10.4, 'Back at the start', 'Stretch with the Urique runners.']],
  'oaxaca-sunday': [['07:45', null, 'Meet at Santo Domingo', 'Bikes and helmets checked.'], ['08:00', 0, 'Vía Recreativa opens', 'Car-free streets, slow and social.'], ['09:00', 3.2, 'Stop at El Llano park', 'Water and a look at the Sunday market.'], ['10:30', 6.4, 'Back at Santo Domingo', 'Lucía points you to her friends’ usual spot.']],
  'boulder-mesa': [['06:40', null, 'Meet at the Chautauqua trailhead', 'Jordan checks shoes and layers, and pairs you by pace.'], ['06:45', 0, 'Easy up the meadow', 'Ten minutes to warm up at altitude.'], ['07:15', 2.5, 'Bluebell junction', 'Regroup under the First Flatiron.'], ['07:45', 4.9, 'Turn at NCAR', 'Water, photos of the plains, then back.'], ['08:30', 9.9, 'Back at Chautauqua', 'Stretch, then coffee with the crew.']],
};
