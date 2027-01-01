// The songbook. `yt` is an official upload whose length matches the studio version, `lrc` an entry of lrclib.net with
// the same length, `cue` the second at which a one-minute room round starts (shortly before the singing does).
const row = (slug, title, artist, credits, lang, genre, duration, yt, lrc, cue, scene, apple) =>
  ({ slug, title, artist, credits, lang, genre, duration, yt, lrc, cue, scene, apple: 'https://music.apple.com/in/album/' + apple, lines: [] })

export const songs = [
  row('lucid-dreams', 'Lucid Dreams', 'Juice WRLD', 'Juice WRLD', 'English', 'Hip-hop', 240, 'hHtv2XMZlKs', 3917254, 0, 'drive', 'lucid-dreams/1447177477?i=1447177630'),
  row('no-role-modelz', 'No Role Modelz', 'J. Cole', 'J. Cole', 'English', 'Hip-hop', 293, '8HBcV0MtAQg', 972413, 14, 'dust', 'no-role-modelz/1600772499?i=1600773036'),
  row('tum-hi-ho', 'Tum Hi Ho', 'Arijit Singh', 'Mithoon & Arijit Singh', 'Hindi', 'Bollywood', 262, 'fsiPzT50ZiM', 30373668, 7, 'petals', 'tum-hi-ho/1073359412?i=1073359419'),
  row('diamonds', 'Diamonds', 'Rihanna', 'Rihanna', 'English', 'Pop', 226, '4mVo93E9wpU', 3919092, 0, 'mirrors', 'diamonds/1443232426?i=1443232440'),
  row('cruel-summer', 'Cruel Summer', 'Taylor Swift', 'Taylor Swift', 'English', 'Pop', 179, 'D_3nlLlPMxA', 4961062, 0, 'fireflies', 'cruel-summer/1468058165?i=1468058171'),
  row('lose-yourself', 'Lose Yourself', 'Eminem', 'Eminem', 'English', 'Hip-hop', 322, 'Wj7lL6eDOqc', 30425946, 29, 'embers', 'lose-yourself/1440903339?i=1440903439'),
  row('kesariya', 'Kesariya', 'Arijit Singh', 'Pritam, Arijit Singh & Amitabh Bhattacharya', 'Hindi', 'Bollywood', 268, 'g6fnFALEseI', 12381470, 5, 'marigolds', 'kesariya-from-brahmastra/1635013814?i=1635014240'),
  row('channa-mereya', 'Channa Mereya', 'Arijit Singh', 'Pritam & Arijit Singh', 'Hindi', 'Bollywood', 290, 'r0A6MGcsPtc', 19433576, 0, 'petals', 'channa-mereya/1169015635?i=1169015785'),
  row('apna-bana-le', 'Apna Bana Le', 'Arijit Singh', 'Arijit Singh, Sachin-Jigar & Amitabh Bhattacharya', 'Hindi', 'Bollywood', 262, 'YALvuUpY_b0', 17261273, 17, 'dust', 'apna-bana-le-from-bhediya/1653219847?i=1653219849'),
  row('agar-tum-saath-ho', 'Agar Tum Saath Ho', 'Arijit Singh', 'Alka Yagnik & Arijit Singh', 'Hindi', 'Bollywood', 342, 'sK7riqg2mr4', 1027710, 20, 'fireflies', 'agar-tum-saath-ho/1071074537?i=1071074558'),
  row('raabta', 'Raabta', 'Arijit Singh', 'Arijit Singh', 'Hindi', 'Bollywood', 244, 'piUHBTXsoiY', 7444115, 36, 'stars', 'raabta-from-agent-vinod/1193069171?i=1193069213'),
  row('phir-le-aya-dil', 'Phir Le Aya Dil (Reprise)', 'Arijit Singh', 'Arijit Singh & Pritam', 'Hindi', 'Bollywood', 305, 's9q_82OQsJE', 26726463, 19, 'rain', 'phir-le-aya-dil-reprise/554640982?i=554641151'),
  row('all-girls-are-the-same', 'All Girls Are The Same', 'Juice WRLD', 'Juice WRLD', 'English', 'Hip-hop', 166, 'AYk-yuxDZiE', 3675822, 0, 'petals', 'all-girls-are-the-same/1618089374?i=1618089379'),
  row('love-yourz', 'Love Yourz', 'J. Cole', 'J. Cole', 'English', 'Hip-hop', 212, '6tjlU4w4fSo', 972366, 15, 'embers', 'love-yourz/1600772499?i=1600773052'),
  row('mockingbird', 'Mockingbird', 'Eminem', 'Eminem', 'English', 'Hip-hop', 251, 'FjVjHkezTIM', 972381, 0, 'rain', 'mockingbird/1425129724?i=1425131554'),
  row('stay', 'Stay', 'Rihanna', 'Rihanna & Mikky Ekko', 'English', 'Pop', 241, '2aLO6Ecof4s', 3002378, 13, 'dust', 'stay-feat-mikky-ekko/1443232426?i=1443232529'),
  row('blank-space', 'Blank Space', 'Taylor Swift', 'Taylor Swift', 'English', 'Pop', 232, '-MtKC5wXqdQ', 27732313, 0, 'stars', 'blank-space/1445888258?i=1445888385'),
  row('wishing-well', 'Wishing Well', 'Juice WRLD', 'Juice WRLD', 'English', 'Hip-hop', 195, 'Q3zpwgQK8Yg', 11603204, 0, 'mirrors', 'wishing-well/1526575291?i=1526575743'),
]
songs.forEach((s, id) => { s.id = id })

/** Songs that belong to the site. Anything after them was added from this device and lives in this tab only. */
export const CATALOGUE = songs.length
