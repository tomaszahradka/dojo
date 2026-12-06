// =====================================================================
//  Lumírovo dojo – učební obsah
//  DŮLEŽITÉ: ID položek (znaky, id slov, id vět, id karet) se NESMÍ měnit
//  ani mazat – je na nich uložený pokrok. Nové věci jen přidávej.
// =====================================================================

// Hiragana: romaji + česká pomůcka
const KANA = {
  'あ': { r: 'a',  m: 'Anténa s kličkou – „Á, signál!“' },
  'い': { r: 'i',  m: 'Dva klacíky vedle sebe – jako dvě malá písmena i.' },
  'う': { r: 'u',  m: 'Někdo se ohnul a říká „Uf!“ – čárka nahoře je jeho hlava.' },
  'え': { r: 'e',  m: 'Elegantní tanečník, který vykopl nohu do strany. „Eee!“' },
  'お': { r: 'o',  m: 'Golfista a míček (tečka vpravo). „Ó, jamka!“' },
  'か': { r: 'ka', m: 'Karatista kope a čárka vedle je jeho výkřik „KA!“' },
  'き': { r: 'ki', m: 'Klíč – dva zuby nahoře, kroužek dole. (key = ki)' },
  'く': { r: 'ku', m: 'Otevřený zobák kukačky: < „Ku-kú!“' },
  'け': { r: 'ke', m: 'Sud s kohoutkem na stojanu – „keg“.' },
  'こ': { r: 'ko', m: 'Dvě koleje vedle sebe – ko-ko vláček.' },
  'さ': { r: 'sa', m: 'Samuraj s mečem křížem, dole oblouk jako ocásek „s“.' },
  'し': { r: 'shi', m: 'Rybářský háček – „ši-ši-ši“, ryba se chytila.' },
  'す': { r: 'su', m: 'Smyčka na laně – Superman se na něm houpe.' },
  'せ': { r: 'se', m: 'Velká židle s opěradlem – „sedni si“.' },
  'そ': { r: 'so', m: 'Klikatá cesta jako sobí paroh – „so“.' },
  'た': { r: 'ta', m: 'Vypadá jako písmena „t“ a „a“ vedle sebe: ta.' },
  'ち': { r: 'chi', m: 'Zrcadlová číslice 5 – „či-slo“.' },
  'つ': { r: 'tsu', m: 'Velká vlna – „cunami“ (tsunami).' },
  'て': { r: 'te', m: 'Tělo, které dělá písmeno T s ohnutou nohou.' },
  'と': { r: 'to', m: 'Trn v noze – „TO bolí!“' },
  'な': { r: 'na', m: 'Křížek a uzlík – „NAvázat“ uzel.' },
  'に': { r: 'ni', m: 'Svislá čára a dvě nitě – „ni-ť“.' },
  'ぬ': { r: 'nu', m: 'Nudle namotané na hůlkách (smyčka dole).' },
  'ね': { r: 'ne', m: 'Kočka (neko) s kudrnatým ocáskem.' },
  'の': { r: 'no', m: 'Značka „zákaz“ – NO! Jeden tah dokola.' },
  'は': { r: 'ha', m: 'Čára a smějící se pusa – „Hahaha!“' },
  'ひ': { r: 'hi', m: 'Úsměv od ucha k uchu – „Hihi!“' },
  'ふ': { r: 'fu', m: 'Hora Fudži a kolem ní foukají mráčky – „fú“.' },
  'へ': { r: 'he', m: 'Střecha nebo kopec – „Hej, kopec!“' },
  'ほ': { r: 'ho', m: 'Santa (ho-ho-ho) stojí vedle stromku.' },
  'ま': { r: 'ma', m: 'Máma s copánkem dole – „ma“.' },
  'み': { r: 'mi', m: 'Vypadá jako číslo 21 – „mi“.' },
  'む': { r: 'mu', m: 'Kráva s rohem vpravo: „MÚ!“' },
  'め': { r: 'me', m: 'Oko (me = oko) – kříž a kulatá kulička. Pozor, bez smyčky!' },
  'も': { r: 'mo', m: 'Rybářský háček se dvěma čárkami – „moře“.' },
  'や': { r: 'ya', m: 'Jak s rohy – „ja(k)“.' },
  'ゆ': { r: 'yu', m: 'Ryba v síti – „Jů, chytil jsem ji!“' },
  'よ': { r: 'yo', m: 'Jojo visí na provázku – „jo-jo“.' },
  'ら': { r: 'ra', m: 'Raper s kšiltovkou (čárka nahoře).' },
  'り': { r: 'ri', m: 'Dva břehy řeky – „ři(-eka)“.' },
  'る': { r: 'ru', m: 'Ruka s kudrlinkou dole – „ru“ má smyčku.' },
  'れ': { r: 're', m: 'Tanečník s nohou nahoru – „ré!“' },
  'ろ': { r: 'ro', m: 'Jako る, ale bez smyčky – cesta (road).' },
  'わ': { r: 'wa', m: 'Pes s ocáskem – „Wau!“' },
  'を': { r: 'wo', m: 'Někdo něco odhazuje – čte se „o“ a je to částice.' },
  'ん': { r: 'n',  m: 'Psané „n“ – „ňňň“.' },
};

// Znělé znaky (dakuten ゛ a handakuten ゜)
const DAKUTEN = {
  'が':'ga','ぎ':'gi','ぐ':'gu','げ':'ge','ご':'go',
  'ざ':'za','じ':'ji','ず':'zu','ぜ':'ze','ぞ':'zo',
  'だ':'da','で':'de','ど':'do',
  'ば':'ba','び':'bi','ぶ':'bu','べ':'be','ぼ':'bo',
  'ぱ':'pa','ぴ':'pi','ぷ':'pu','ぺ':'pe','ぽ':'po',
};
const DAKU_BASE = { 'が':'か','ぎ':'き','ぐ':'く','げ':'け','ご':'こ','ざ':'さ','じ':'し','ず':'す','ぜ':'せ','ぞ':'そ','だ':'た','で':'て','ど':'と','ば':'は','び':'ひ','ぶ':'ふ','べ':'へ','ぼ':'ほ','ぱ':'は','ぴ':'ひ','ぷ':'ふ','ぺ':'へ','ぽ':'ほ' };
for (const [k, r] of Object.entries(DAKUTEN)) {
  const b = DAKU_BASE[k];
  const ring = 'ぱぴぷぺぽ'.includes(k);
  KANA[k] = { r, m: `${b} (${KANA[b].r}) + ${ring ? 'kroužek ゜' : 'dvě čárky ゛'} = ${r}`, base: b };
}

// Podobné znaky – použijí se jako záludné možnosti
const CONFUSE = [
  'さき', 'さち', 'ぬめ', 'ねれわ', 'るろ', 'はほ', 'いり', 'こに', 'あお', 'しつ', 'くへ',
  'たな', 'まも', 'ゆよ', 'うら', 'そろ', 'けは', 'ちら', 'きさ', 'すむ',
];

// Částice – smí se objevit ve větách kdykoli (romaji se ukáže)
const PARTICLES = {
  'は': { r: 'wa', cz: 'téma věty („co se týče…“)' },
  'が': { r: 'ga', cz: 'kdo / co (podmět)' },
  'を': { r: 'o',  cz: 'co (předmět)' },
  'に': { r: 'ni', cz: 'kam / kdy' },
  'と': { r: 'to', cz: 's / a' },
  'だ': { r: 'da', cz: 'je' },
};

// Slovíčka. c = kategorie, u = lekce (jednotka), ak = 4. pád (pro Dílnu), kam = „kam“ (pro Dílnu)
const WORDS = [
  // 1 – あいうえお
  { id: 'ai', jp: 'あい', cz: 'láska', e: 'heart', c: 'thing', u: 1, ak: 'lásku' },
  { id: 'ie', jp: 'いえ', cz: 'dům', e: 'house', c: 'place', u: 1, ak: 'dům', kam: 'domů' },
  { id: 'ue', jp: 'うえ', cz: 'nahoře', e: 'arrow-up', c: 'word', u: 1 },
  { id: 'aoi', jp: 'あおい', cz: 'modrý', e: 'circle:#2F6FD6', c: 'adj', u: 1 },
  { id: 'iie', jp: 'いいえ', cz: 'ne', e: 'x', c: 'phrase', u: 1 },
  { id: 'oi', jp: 'おい', cz: 'hej! (volání)', e: 'megaphone', c: 'phrase', u: 1 },
  // 2 – かきくけこ
  { id: 'iki', jp: 'いき', cz: 'dech', e: 'wind', c: 'thing', u: 2, ak: 'dech' },
  { id: 'kao', jp: 'かお', cz: 'obličej', e: 'scan-face', c: 'body', u: 2, ak: 'obličej' },
  { id: 'koe', jp: 'こえ', cz: 'hlas', e: 'mic', c: 'thing', u: 2, ak: 'hlas' },
  { id: 'akai', jp: 'あかい', cz: 'červený', e: 'circle:#D9412B', c: 'adj', u: 2 },
  { id: 'koko', jp: 'ここ', cz: 'tady', e: 'map-pin', c: 'word', u: 2 },
  { id: 'iku', jp: 'いく', cz: 'jít', e: 'navigation', c: 'verb', u: 2 },
  { id: 'kiku', jp: 'きく', cz: 'poslouchat', e: 'headphones', c: 'verb', u: 2 },
  { id: 'kaku', jp: 'かく', cz: 'psát / kreslit', e: 'pen-line', c: 'verb', u: 2 },
  { id: 'eki', jp: 'えき', cz: 'nádraží', e: 'train-front', c: 'place', u: 2, ak: 'nádraží', kam: 'na nádraží' },
  { id: 'ike', jp: 'いけ', cz: 'rybník', e: 'droplets', c: 'place', u: 2, ak: 'rybník', kam: 'k rybníku' },
  // 3 – さしすせそ
  { id: 'sushi', jp: 'すし', cz: 'sushi', e: 'fish-symbol', c: 'food', u: 3, ak: 'sushi' },
  { id: 'suki', jp: 'すき', cz: 'mít rád', e: 'thumbs-up', c: 'adj', u: 3 },
  { id: 'asa', jp: 'あさ', cz: 'ráno', e: 'alarm-clock', c: 'time', u: 3 },
  { id: 'kasa', jp: 'かさ', cz: 'deštník', e: 'umbrella', c: 'thing', u: 3, ak: 'deštník' },
  { id: 'okashi', jp: 'おかし', cz: 'sladkosti', e: 'candy', c: 'food', u: 3, ak: 'sladkosti' },
  { id: 'sekai', jp: 'せかい', cz: 'svět', e: 'globe', c: 'place', u: 3, ak: 'svět' },
  { id: 'uso', jp: 'うそ', cz: 'lež! / to snad ne!', e: 'drama', c: 'phrase', u: 3 },
  { id: 'isu', jp: 'いす', cz: 'židle', e: 'armchair', c: 'thing', u: 3, ak: 'židli' },
  // 4 – たちつてと
  { id: 'katana', jp: 'かたな', cz: 'meč (katana)', e: 'sword', c: 'thing', u: 5, ak: 'meče' },
  { id: 'tsuki', jp: 'つき', cz: 'měsíc', e: 'moon', c: 'nature', u: 4, ak: 'měsíc' },
  { id: 'te', jp: 'て', cz: 'ruka', e: 'hand', c: 'body', u: 4, ak: 'ruku' },
  { id: 'kutsu', jp: 'くつ', cz: 'boty', e: 'footprints', c: 'thing', u: 4, ak: 'boty' },
  { id: 'takai', jp: 'たかい', cz: 'vysoký', e: 'chevrons-up', c: 'adj', u: 4 },
  { id: 'chiisai', jp: 'ちいさい', cz: 'malý', e: 'minimize-2', c: 'adj', u: 4 },
  { id: 'ashita', jp: 'あした', cz: 'zítra', e: 'calendar-days', c: 'time', u: 4 },
  { id: 'soto', jp: 'そと', cz: 'venku / ven', e: 'trees', c: 'place', u: 4, ak: 'venek', kam: 'ven' },
  { id: 'tatakau', jp: 'たたかう', cz: 'bojovat', e: 'swords', c: 'verb', u: 4 },
  { id: 'otouto', jp: 'おとうと', cz: 'mladší bratr', e: 'baby', c: 'person', u: 4, ak: 'mladšího bratra' },
  // 5 – なにぬねの
  { id: 'oni', jp: 'おに', cz: 'démon', e: 'ghost', c: 'person', u: 5, ak: 'démony' },
  { id: 'nani', jp: 'なに', cz: 'co?', e: 'circle-question-mark', c: 'word', u: 5 },
  { id: 'neko', jp: 'ねこ', cz: 'kočka', e: 'cat', c: 'animal', u: 5, ak: 'kočky' },
  { id: 'inu', jp: 'いぬ', cz: 'pes', e: 'dog', c: 'animal', u: 5, ak: 'psy' },
  { id: 'ani', jp: 'あに', cz: 'starší bratr', e: 'user-round', c: 'person', u: 5, ak: 'staršího bratra' },
  { id: 'natsu', jp: 'なつ', cz: 'léto', e: 'sun', c: 'time', u: 5, ak: 'léto' },
  { id: 'kinoko', jp: 'きのこ', cz: 'houba', e: 'sprout', c: 'food', u: 5, ak: 'houby' },
  { id: 'sakana', jp: 'さかな', cz: 'ryba', e: 'fish', c: 'food', u: 5, ak: 'rybu' },
  { id: 'naku', jp: 'なく', cz: 'plakat', e: 'frown', c: 'verb', u: 5 },
  // 6 – はひふへほ
  { id: 'hi', jp: 'ひ', cz: 'oheň', e: 'flame', c: 'nature', u: 6, ak: 'oheň' },
  { id: 'hana', jp: 'はな', cz: 'květina', e: 'flower', c: 'nature', u: 6, ak: 'květiny' },
  { id: 'hoshi', jp: 'ほし', cz: 'hvězda', e: 'star', c: 'nature', u: 6, ak: 'hvězdy' },
  { id: 'fune', jp: 'ふね', cz: 'loď', e: 'sailboat', c: 'thing', u: 6, ak: 'lodě' },
  { id: 'hito', jp: 'ひと', cz: 'člověk', e: 'person-standing', c: 'person', u: 6, ak: 'lidi' },
  { id: 'hashi', jp: 'はし', cz: 'hůlky', e: 'utensils-crossed', c: 'thing', u: 6, ak: 'hůlky' },
  { id: 'fuku', jp: 'ふく', cz: 'oblečení', e: 'shirt', c: 'thing', u: 6, ak: 'oblečení' },
  { id: 'hikui', jp: 'ひくい', cz: 'nízký', e: 'chevrons-down', c: 'adj', u: 6 },
  // 7 – znělé znaky
  { id: 'kaze', jp: 'かぜ', cz: 'vítr', e: 'tornado', c: 'nature', u: 7, ak: 'vítr' },
  { id: 'boku', jp: 'ぼく', cz: 'já (kluk)', e: 'user', c: 'person', u: 7 },
  { id: 'sugoi', jp: 'すごい', cz: 'super! / úžasný', e: 'sparkles', c: 'adj', u: 7 },
  { id: 'kazoku', jp: 'かぞく', cz: 'rodina', e: 'users', c: 'person', u: 7, ak: 'rodinu' },
  { id: 'daisuki', jp: 'だいすき', cz: 'mít moc rád', e: 'heart-plus', c: 'adj', u: 7 },
  { id: 'kagi', jp: 'かぎ', cz: 'klíč', e: 'key-round', c: 'thing', u: 7, ak: 'klíč' },
  { id: 'chigau', jp: 'ちがう', cz: 'to není ono / špatně', e: 'ban', c: 'verb', u: 7 },
  { id: 'isogu', jp: 'いそぐ', cz: 'spěchat', e: 'timer', c: 'verb', u: 7 },
  // 8 – まみむめも
  { id: 'mizu', jp: 'みず', cz: 'voda', e: 'droplet', c: 'drink', u: 8, ak: 'vodu' },
  { id: 'nomu', jp: 'のむ', cz: 'pít', e: 'cup-soda', c: 'verb', u: 8 },
  { id: 'me', jp: 'め', cz: 'oko', e: 'eye', c: 'body', u: 8, ak: 'oči' },
  { id: 'mushi', jp: 'むし', cz: 'brouk', e: 'bug', c: 'animal', u: 8, ak: 'brouky' },
  { id: 'momo', jp: 'もも', cz: 'broskev', e: 'apple', c: 'food', u: 8, ak: 'broskve' },
  { id: 'umi', jp: 'うみ', cz: 'moře', e: 'waves', c: 'place', u: 8, ak: 'moře', kam: 'k moři' },
  { id: 'namae', jp: 'なまえ', cz: 'jméno', e: 'tag', c: 'thing', u: 8, ak: 'jméno' },
  { id: 'makenai', jp: 'まけない', cz: 'neprohraju!', e: 'biceps-flexed', c: 'phrase', u: 8 },
  { id: 'ima', jp: 'いま', cz: 'teď', e: 'clock', c: 'time', u: 8 },
  { id: 'ame', jp: 'あめ', cz: 'déšť', e: 'cloud-rain', c: 'nature', u: 8, ak: 'déšť' },
  { id: 'mimi', jp: 'みみ', cz: 'ucho', e: 'ear', c: 'body', u: 8, ak: 'uši' },
  // 9 – やゆよ
  { id: 'yama', jp: 'やま', cz: 'hora', e: 'mountain-snow', c: 'place', u: 9, ak: 'hory', kam: 'na horu' },
  { id: 'yuki', jp: 'ゆき', cz: 'sníh', e: 'snowflake', c: 'nature', u: 9, ak: 'sníh' },
  { id: 'tsuyoi', jp: 'つよい', cz: 'silný', e: 'dumbbell', c: 'adj', u: 9 },
  { id: 'yume', jp: 'ゆめ', cz: 'sen', e: 'cloud', c: 'thing', u: 9, ak: 'sny' },
  { id: 'yomu', jp: 'よむ', cz: 'číst', e: 'book-open', c: 'verb', u: 9 },
  { id: 'yasai', jp: 'やさい', cz: 'zelenina', e: 'carrot', c: 'food', u: 9, ak: 'zeleninu' },
  { id: 'heya', jp: 'へや', cz: 'pokoj', e: 'bed', c: 'place', u: 9, ak: 'pokoj', kam: 'do pokoje' },
  { id: 'ohayou', jp: 'おはよう', cz: 'dobré ráno', e: 'sunrise', c: 'phrase', u: 9 },
  { id: 'yasumi', jp: 'やすみ', cz: 'volno / prázdniny', e: 'tree-palm', c: 'time', u: 9 },
  { id: 'yuuki', jp: 'ゆうき', cz: 'odvaha', e: 'medal', c: 'thing', u: 9, ak: 'odvahu' },
  // 10 – らりるれろ
  { id: 'yoru', jp: 'よる', cz: 'noc', e: 'moon-star', c: 'time', u: 10 },
  { id: 'taberu', jp: 'たべる', cz: 'jíst', e: 'utensils', c: 'verb', u: 10 },
  { id: 'miru', jp: 'みる', cz: 'dívat se', e: 'binoculars', c: 'verb', u: 10 },
  { id: 'mamoru', jp: 'まもる', cz: 'chránit', e: 'shield', c: 'verb', u: 10 },
  { id: 'hashiru', jp: 'はしる', cz: 'běžet', e: 'fast-forward', c: 'verb', u: 10 },
  { id: 'kuru', jp: 'くる', cz: 'přijít', e: 'log-in', c: 'verb', u: 10 },
  { id: 'sakura', jp: 'さくら', cz: 'sakura (třešeň)', e: 'flower-2', c: 'nature', u: 10, ak: 'sakury' },
  { id: 'kaminari', jp: 'かみなり', cz: 'hrom / blesk', e: 'cloud-lightning', c: 'nature', u: 10, ak: 'blesky' },
  { id: 'mori', jp: 'もり', cz: 'les', e: 'tree-pine', c: 'place', u: 10, ak: 'les', kam: 'do lesa' },
  { id: 'kuruma', jp: 'くるま', cz: 'auto', e: 'car', c: 'thing', u: 10, ak: 'auta' },
  { id: 'kore', jp: 'これ', cz: 'tohle', e: 'pointer', c: 'word', u: 10 },
  { id: 'shiro', jp: 'しろ', cz: 'hrad', e: 'castle', c: 'place', u: 10, ak: 'hrad', kam: 'na hrad' },
  { id: 'kirei', jp: 'きれい', cz: 'krásný', e: 'gem', c: 'adj', u: 10 },
  { id: 'neru', jp: 'ねる', cz: 'spát', e: 'bed-double', c: 'verb', u: 10 },
  // 11 – わをん
  { id: 'watashi', jp: 'わたし', cz: 'já', e: 'circle-user-round', c: 'person', u: 11 },
  { id: 'nihon', jp: 'にほん', cz: 'Japonsko', e: 'map', c: 'place', u: 11, ak: 'Japonsko', kam: 'do Japonska' },
  { id: 'hon', jp: 'ほん', cz: 'kniha', e: 'book', c: 'thing', u: 11, ak: 'knihy' },
  { id: 'sensei', jp: 'せんせい', cz: 'učitel / mistr', e: 'graduation-cap', c: 'person', u: 11, ak: 'učitele' },
  { id: 'minna', jp: 'みんな', cz: 'všichni', e: 'users-round', c: 'person', u: 11, ak: 'všechny' },
  { id: 'gohan', jp: 'ごはん', cz: 'rýže / jídlo', e: 'soup', c: 'food', u: 11, ak: 'rýži' },
  { id: 'ganbaru', jp: 'がんばる', cz: 'snažit se / dát do toho všechno', e: 'rocket', c: 'verb', u: 11 },
  { id: 'wakaru', jp: 'わかる', cz: 'rozumět', e: 'lightbulb', c: 'verb', u: 11 },
  { id: 'kawaii', jp: 'かわいい', cz: 'roztomilý', e: 'smile-plus', c: 'adj', u: 11 },
  { id: 'yowai', jp: 'よわい', cz: 'slabý', e: 'feather', c: 'adj', u: 11 },
  { id: 'arigatou', jp: 'ありがとう', cz: 'děkuju', e: 'hand-heart', c: 'phrase', u: 11 },
  { id: 'konnichiwa', jp: 'こんにちは', cz: 'ahoj / dobrý den', e: 'smile', c: 'phrase', u: 11, r: 'konnichiwa' },
];

// Gramatické tipy – ukážou se před první větou daného typu
const TIPS = {
  suki: { t: '〜 が すき = mám rád', x: 'Když chceš říct, co máš rád, řekneš VĚC + が + すき.\nすし が すき = Mám rád sushi.\n„Já“ Japonci často vůbec neříkají – je jasné, že mluvíš o sobě.' },
  time: { t: 'Kdy? Na začátek!', x: 'Slova jako あした (zítra) nebo いま (teď) dáš na začátek věty a nepotřebují nic dalšího.\nあした いく = Zítra jdu.' },
  ni: { t: '〜 に いく = jdu někam', x: 'に (ni) ukazuje KAM.\nそと に いく = Jdu ven.\nVšimni si: sloveso いく (jít) je na KONCI. V japonštině je sloveso skoro vždycky až na konci věty!' },
  nani: { t: 'なに = co?', x: 'Otázku poznáš podle hlasu, který na konci stoupne.\nなに が すき? = Co máš rád?\nOdpověď: ねこ が すき! = Kočky!' },
  da: { t: 'だ = je', x: 'だ (da) znamená „je“.\nおに だ! = Je to démon!\nV anime to uslyšíš pořád.' },
  to: { t: 'と = s / a', x: 'と (to) spojuje lidi nebo věci.\nあに と いく = Jdu s (starším) bratrem.' },
  wa: { t: 'は se čte WA!', x: 'Jako částice se は nečte „ha“, ale „WA“.\nUkazuje, O ČEM mluvíš:\nねこ は ちいさい = Kočka je malá.' },
  dakuten: { t: 'Dvě čárky ゛ a kroužek ゜', x: 'Dvě malé čárky udělají zvuk „tvrdší“:\nか ka → が ga,  さ sa → ざ za,\nた ta → だ da,  は ha → ば ba.\nKroužek ゜ udělá z は → ぱ pa.\nNemusíš se učit nové tvary – jen přidáš čárky!' },
  boku: { t: 'Jak se říká „já“', x: 'ぼく = já (říkají kluci)\nわたし = já (pro všechny)\nおれ = já (drsné, často v anime – hlavní hrdinové)' },
  verbend: { t: 'Sloveso jako v anime', x: 'Učíme se slovesa v tom tvaru, jak mluví kamarádi a postavy v anime:\nぼく は たたかう = Budu bojovat.' },
  o: { t: 'を = CO dělám', x: 'を se čte „O“ a ukazuje, CO děláš.\nみず を のむ = Piju vodu.\nPořadí: VĚC + を + SLOVESO.' },
  nai: { t: 'Zápor: 〜ない', x: 'Když na konec slovesa dáš ない, je to zápor.\nまける = prohrát → まけない = neprohraju!\nTohle říkají hrdinové v anime před bojem.' },
  ga: { t: 'が = KDO to dělá', x: 'が ukazuje, kdo něco dělá:\nおに が くる = Démon přichází.\nよる に = v noci (に může znamenat i KDY).' },
};

// Věty. p = části (slova nebo částice), tip = gramatický tip
const SENTENCES = [
  { id: 's3a', u: 3, p: ['すし', 'が', 'すき'], cz: 'Mám rád sushi.', tip: 'suki' },
  { id: 's3b', u: 3, p: ['おかし', 'が', 'すき'], cz: 'Mám rád sladkosti.' },
  { id: 's4a', u: 5, p: ['かたな', 'が', 'すき'], cz: 'Mám rád meče.' },
  { id: 's4b', u: 4, p: ['あした', 'いく'], cz: 'Zítra jdu.', tip: 'time' },
  { id: 's4c', u: 4, p: ['そと', 'に', 'いく'], cz: 'Jdu ven.', tip: 'ni' },
  { id: 's5a', u: 5, p: ['なに', 'が', 'すき'], cz: 'Co máš rád?', tip: 'nani' },
  { id: 's5b', u: 5, p: ['ねこ', 'が', 'すき'], cz: 'Mám rád kočky.' },
  { id: 's5c', u: 5, p: ['おに', 'だ'], cz: 'Je to démon!', tip: 'da' },
  { id: 's5d', u: 5, p: ['あに', 'と', 'いく'], cz: 'Jdu se starším bratrem.', tip: 'to' },
  { id: 's6a', u: 6, p: ['ねこ', 'は', 'ちいさい'], cz: 'Kočka je malá.', tip: 'wa' },
  { id: 's6b', u: 6, p: ['ほし', 'が', 'すき'], cz: 'Mám rád hvězdy.' },
  { id: 's7a', u: 7, p: ['ぼく', 'は', 'ねこ', 'が', 'すき'], cz: 'Já mám rád kočky.', tip: 'boku' },
  { id: 's7b', u: 7, p: ['かぞく', 'が', 'だいすき'], cz: 'Mám moc rád svou rodinu.' },
  { id: 's7c', u: 7, p: ['ぼく', 'は', 'たたかう'], cz: 'Budu bojovat.', tip: 'verbend' },
  { id: 's8a', u: 8, p: ['みず', 'を', 'のむ'], cz: 'Piju vodu.', tip: 'o' },
  { id: 's8b', u: 8, p: ['うみ', 'に', 'いく'], cz: 'Jdu k moři.' },
  { id: 's8c', u: 8, p: ['ぼく', 'は', 'まけない'], cz: 'Já neprohraju!', tip: 'nai' },
  { id: 's8d', u: 8, p: ['なまえ', 'は', 'なに'], cz: 'Jak se jmenuješ?' },
  { id: 's8e', u: 8, p: ['いま', 'いく'], cz: 'Už jdu!' },
  { id: 's9a', u: 9, p: ['ぼく', 'は', 'つよい'], cz: 'Jsem silný.' },
  { id: 's9b', u: 9, p: ['かぜ', 'が', 'つよい'], cz: 'Fouká silný vítr.' },
  { id: 's9c', u: 9, p: ['やま', 'に', 'いく'], cz: 'Jdu na horu.' },
  { id: 's9d', u: 9, p: ['おに', 'は', 'つよい'], cz: 'Démon je silný.' },
  { id: 's10a', u: 10, p: ['すし', 'を', 'たべる'], cz: 'Jím sushi.' },
  { id: 's10b', u: 10, p: ['かぞく', 'を', 'まもる'], cz: 'Ochráním rodinu.' },
  { id: 's10c', u: 10, p: ['よる', 'に', 'おに', 'が', 'くる'], cz: 'V noci přichází démon.', tip: 'ga' },
  { id: 's10d', u: 10, p: ['これ', 'は', 'なに'], cz: 'Co je tohle?' },
  { id: 's10e', u: 10, p: ['これ', 'は', 'かたな', 'だ'], cz: 'Tohle je meč.' },
  { id: 's10f', u: 10, p: ['さくら', 'は', 'きれい'], cz: 'Sakura je krásná.' },
  { id: 's11a', u: 11, p: ['わたし', 'は', 'にほん', 'が', 'すき'], cz: 'Mám rád Japonsko.' },
  { id: 's11b', u: 11, p: ['ほん', 'を', 'よむ'], cz: 'Čtu knihu.' },
  { id: 's11c', u: 11, p: ['ごはん', 'を', 'たべる'], cz: 'Jím rýži.' },
  { id: 's11d', u: 11, p: ['みんな', 'を', 'まもる'], cz: 'Ochráním všechny!' },
  { id: 's11e', u: 11, p: ['ねこ', 'は', 'かわいい'], cz: 'Kočka je roztomilá.' },
  { id: 's11f', u: 11, p: ['にほん', 'に', 'いく'], cz: 'Pojedu do Japonska.' },
];

// Lekce na cestě (svět 1 = hiragana)
const UNITS = [
  { n: 1, title: 'Samohlásky', kana: 'あいうえお', card: 'torii' },
  { n: 2, title: 'Řada K', kana: 'かきくけこ', card: 'kitsune' },
  { n: 3, title: 'Řada S', kana: 'さしすせそ', card: 'sushi' },
  { n: 4, title: 'Řada T', kana: 'たちつてと', card: 'katana' },
  { n: 5, title: 'Řada N', kana: 'なにぬねの', card: 'oni' },
  { n: 6, title: 'Řada H', kana: 'はひふへほ', card: 'hi' },
  { n: 7, title: 'Znělé znaky', kana: 'がぎぐげござじずぜぞだでどばびぶべぼぱぴぷぺぽ', card: 'samurai', tip: 'dakuten' },
  { n: 8, title: 'Řada M', kana: 'まみむめも', card: 'mizu' },
  { n: 9, title: 'Řada Y', kana: 'やゆよ', card: 'yama' },
  { n: 10, title: 'Řada R', kana: 'らりるれろ', card: 'kaminari' },
  { n: 11, title: 'W, O a N', kana: 'わをん', card: 'nihon' },
];
const WORLD = { title: 'Svět 1: Hiraganová stezka', boss: 'ryuu' };

// Sbírka karet
const CARDS = [
  { id: 'torii', k: '鳥居', j: 'とりい', cz: 'Brána torii', f: 'Červené brány torii stojí u šintoistických svatyní. Když jimi projdeš, vstupuješ na posvátné místo.' },
  { id: 'kitsune', k: '狐', j: 'きつね', cz: 'Liška kitsune', f: 'Kitsune je kouzelná liška z pověstí. Čím víc má ocasů, tím je moudřejší – ty nejmocnější jich mají devět. Jako náš Kiko!' },
  { id: 'sushi', k: '寿司', j: 'すし', cz: 'Sushi', f: 'Sushi vzniklo jako způsob, jak uchovat rybu v rýži. Dnes v Japonsku jezdí sushi na pásu kolem stolů.' },
  { id: 'katana', k: '刀', j: 'かたな', cz: 'Katana', f: 'Katana je zahnutý meč samurajů. Kovář ocel skládal a překovával znovu a znovu, aby byla pevná a pružná zároveň.' },
  { id: 'oni', k: '鬼', j: 'おに', cz: 'Démon oni', f: 'Oni jsou démoni z japonských pověstí. Každý rok 3. února lidé házejí pražené fazole a volají „Oni wa soto!“ – Démoni ven!' },
  { id: 'hi', k: '火', j: 'ひ', cz: 'Oheň', f: 'Kandži 火 vypadá jako plamínek s jiskrami. V létě se v Japonsku pořádají obří ohňostroje – hanabi, „ohnivé květy“.' },
  { id: 'samurai', k: '侍', j: 'さむらい', cz: 'Samuraj', f: 'Samurajové byli japonští válečníci. Řídili se kodexem bušidó: odvaha, čest a ochrana slabších.' },
  { id: 'mizu', k: '水', j: 'みず', cz: 'Voda', f: 'Kandži 水 připomíná tekoucí potok. Japonsko je ostrovní země – moře je všude kolem.' },
  { id: 'yama', k: '山', j: 'やま', cz: 'Hora', f: 'Kandži 山 vypadá jako tři vrcholky hor. Nejvyšší hora Japonska je Fudži – 3 776 metrů.' },
  { id: 'kaminari', k: '雷', j: 'かみなり', cz: 'Hrom', f: 'Podle pověstí bůh hromu Raidžin bubnuje na nebeské bubny, a tak vzniká bouřka.' },
  { id: 'nihon', k: '日本', j: 'にほん', cz: 'Japonsko', f: 'Nihon doslova znamená „původ slunce“. Proto se Japonsku říká Země vycházejícího slunce.' },
  { id: 'ryuu', k: '龍', j: 'りゅう', cz: 'Drak rjú', f: 'Japonský drak žije ve vodě a přináší déšť. Je symbolem síly a moudrosti. Porazil jsi celou Hiraganovou stezku!' },
  { id: 'bento', k: '弁当', j: 'べんとう', cz: 'Bentó', f: 'Bentó je krabička s obědem. Z jídla se někdy skládají obrázky – pandy, medvídci nebo postavičky z anime.', how: '3 dny v řadě' },
  { id: 'ninja', k: '忍者', j: 'にんじゃ', cz: 'Nindža', f: 'Nindžové byli tajní zvědové. Uměli se plížit, převlékat a ztratit se ve tmě.', how: '10 lekcí' },
  { id: 'chouchin', k: '提灯', j: 'ちょうちん', cz: 'Lampion', f: 'Papírové lampiony visí před obchody, chrámy a na slavnostech. Večer celé ulice svítí.', how: '7 dní v řadě' },
  { id: 'kendo', k: '剣道', j: 'けんどう', cz: 'Kendó', f: 'Kendó je „cesta meče“ – japonský šerm s bambusovým mečem šinai a ochrannou zbrojí.', how: '300 správných odpovědí' },
  { id: 'tsuki', k: '月', j: 'つき', cz: 'Měsíc', f: 'V Japonsku lidé nevidí na Měsíci muže, ale králíka, který tluče rýžové koláčky moči.', how: '5 lekcí bez chyby' },
  { id: 'obi', k: '帯', j: 'おび', cz: 'Pásek obi', how: 'získej bílý pásek', f: 'Obi je pásek, který drží kimono. V bojových uměních barva pásku ukazuje, jak daleko jsi došel. Každý mistr začínal s bílým.' },
  { id: 'daruma', k: '達磨', j: 'だるま', cz: 'Daruma', how: 'získej žlutý pásek', f: 'Daruma je kulatá červená panenka. Když ji shodíš, vždycky se zase postaví – „Spadni sedmkrát, vstaň osmkrát.“ Kupuje se bez očí: jedno domaluješ, když si něco přeješ, druhé, až se to splní.' },
  { id: 'koi', k: '鯉', j: 'こい', cz: 'Kapr koi', how: 'získej oranžový pásek', f: 'Koi plave proti proudu. Podle pověsti se kapr, který vyplave vodopád, promění v draka. Na Den dětí proto nad domy vlají látkoví kapři koinobori.' },
  { id: 'tanuki', k: '狸', j: 'たぬき', cz: 'Tanuki', how: 'získej zelený pásek', f: 'Tanuki je japonský psík mývalovitý. V pohádkách je to šibal, který se umí proměnit v cokoli – stejně jako liška kitsune. Ti dva spolu v příbězích často soutěží.' },
  { id: 'tengu', k: '天狗', j: 'てんぐ', cz: 'Tengu', how: 'získej modrý pásek', f: 'Tengu jsou horští duchové s dlouhým nosem. Podle legendy naučili mladého samuraje Jošicuneho šermovat. Jsou přísní, ale skvělí učitelé.' },
  { id: 'fuji', k: '富士山', j: 'ふじさん', cz: 'Fudži', f: 'Fudži je sopka a posvátná hora. Každé léto na ni vylezou tisíce lidí, aby z vrcholu viděli východ slunce.', how: '14 dní tréninku' },
];

// Odznaky hodnosti podle zkušeností (XP)
const RANKS = [
  { xp: 0, k: '新人', cz: 'Nováček' },
  { xp: 150, k: '見習い', cz: 'Učeň' },
  { xp: 400, k: '剣士', cz: 'Šermíř' },
  { xp: 900, k: '戦士', cz: 'Bojovník' },
  { xp: 1800, k: '達人', cz: 'Mistr' },
  { xp: 3500, k: '守護者', cz: 'Strážce' },
];

// Obchod – jen kosmetika, mince se nikdy neztrácejí za chyby
const THEMES = [
  { id: 'washi', cz: 'Papír washi', price: 0 },
  { id: 'sakura', cz: 'Sakury', price: 80 },
  { id: 'night', cz: 'Noc s měsícem', price: 150 },
  { id: 'bamboo', cz: 'Bambusový les', price: 250 },
  { id: 'snow', cz: 'Zasněžený chrám', price: 400 },
  { id: 'fire', cz: 'Ohnivý dech', price: 600 },
  { id: 'autumn', cz: 'Podzimní javory', price: 900 },
  { id: 'lantern', cz: 'Noční lampiony', price: 1300 },
];

// Barvy štětce (obtahování a kreslení). grad = přechod dvou barev.
const INKS = [
  { id: 'ink_tush', cz: 'Tuš', c: '#1F2A44', price: 0 },
  { id: 'ink_red', cz: 'Rumělka', c: '#C8341F', price: 150 },
  { id: 'ink_jade', cz: 'Nefrit', c: '#22805F', price: 200 },
  { id: 'ink_sakura', cz: 'Sakura', c: '#E0638E', price: 250 },
  { id: 'ink_bolt', cz: 'Blesk', grad: ['#2F6FD6', '#5EC8F2'], price: 450 },
  { id: 'ink_fire', cz: 'Oheň', grad: ['#F2A93B', '#D9412B'], price: 600 },
  { id: 'ink_gold', cz: 'Zlato', grad: ['#A97A12', '#F2CF5B'], price: 1000 },
  { id: 'ink_plum', cz: 'Švestka', c: '#7A3E9D', price: 300 },
  { id: 'ink_night', cz: 'Noční nebe', grad: ['#1F2A44', '#7A3E9D'], price: 800 },
  { id: 'ink_rainbow', cz: 'Duha', grad: ['#E0638E', '#2F6FD6'], price: 1400 },
];

// Doplňky pro lišku Kiko (dají se nosit i několik najednou)
const KIKO_ITEMS = [
  { id: 'k_band', cz: 'Čelenka hačimaki', price: 300 },
  { id: 'k_shades', cz: 'Sluneční brýle', price: 400 },
  { id: 'k_scarf', cz: 'Modrý šátek', price: 500 },
  { id: 'k_bokken', cz: 'Dřevěný meč bokken', price: 700 },
  { id: 'k_mask', cz: 'Maska oni', price: 900 },
  { id: 'k_crown', cz: 'Zlatá koruna', price: 1600 },
  { id: 'k_fan', cz: 'Vějíř', price: 600 },
  { id: 'k_lantern', cz: 'Lampion', price: 800 },
  { id: 'k_cape', cz: 'Plášť poutníka', price: 1100 },
  { id: 'k_katana', cz: 'Meč v pochvě', price: 2000 },
];

// Odznaky – za každý jednou mince. t = co se počítá, n = kolik je potřeba.
const BADGES = [
  { id: 'b_first', t: 'lessons', n: 1, cz: 'První krok', how: 'Dokonči první lekci.', ic: 'footprints', coins: 10 },
  { id: 'b_lessons25', t: 'lessons', n: 25, cz: 'Pilný žák', how: 'Dokonči 25 lekcí.', ic: 'notebook-pen', coins: 60 },
  { id: 'b_lessons100', t: 'lessons', n: 100, cz: 'Neúnavný', how: 'Dokonči 100 lekcí.', ic: 'mountain', coins: 200 },
  { id: 'b_streak3', t: 'streak', n: 3, cz: 'Tři dny v řadě', how: 'Trénuj 3 dny za sebou.', ic: 'flame', coins: 20 },
  { id: 'b_streak7', t: 'streak', n: 7, cz: 'Celý týden', how: 'Trénuj 7 dní za sebou.', ic: 'flame-kindling', coins: 60 },
  { id: 'b_streak30', t: 'streak', n: 30, cz: 'Měsíc ohně', how: 'Trénuj 30 dní za sebou.', ic: 'sun', coins: 300 },
  { id: 'b_days30', t: 'days', n: 30, cz: 'Třicet tréninků', how: 'Trénuj 30 různých dní (nemusí být za sebou).', ic: 'calendar-check', coins: 100 },
  { id: 'b_correct100', t: 'correct', n: 100, cz: 'Sto zásahů', how: 'Odpověz správně 100krát.', ic: 'target', coins: 30 },
  { id: 'b_correct1000', t: 'correct', n: 1000, cz: 'Tisíc zásahů', how: 'Odpověz správně 1000krát.', ic: 'crosshair', coins: 200 },
  { id: 'b_perfect3', t: 'perfect', n: 3, cz: 'Čistý meč', how: 'Dokonči 3 lekce bez jediné chyby.', ic: 'sparkles', coins: 40 },
  { id: 'b_traces30', t: 'traces', n: 30, cz: 'Klidná ruka', how: 'Obtáhni 30 znaků.', ic: 'brush', coins: 40 },
  { id: 'b_kana20', t: 'kana', n: 20, cz: 'Dvacet znaků', how: 'Pevně umíš 20 znaků hiragany.', ic: 'languages', coins: 60 },
  { id: 'b_kana46', t: 'kana', n: 46, cz: 'Pán hiragany', how: 'Pevně umíš 46 znaků hiragany.', ic: 'crown', coins: 400 },
  { id: 'b_words30', t: 'words', n: 30, cz: 'Třicet slov', how: 'Pevně umíš 30 slov.', ic: 'book-a', coins: 80 },
  { id: 'b_story1', t: 'stories', n: 1, cz: 'Čtenář', how: 'Přečti první příběh.', ic: 'book-open', coins: 20 },
  { id: 'b_story5', t: 'stories', n: 5, cz: 'Knihomol', how: 'Přečti všech 5 příběhů.', ic: 'library', coins: 150 },
  { id: 'b_belt1', t: 'belts', n: 1, cz: 'První pásek', how: 'Slož první zkoušku na pásek.', ic: 'award', coins: 30 },
  { id: 'b_stars3', t: 'stars3', n: 3, cz: 'Hvězdný bojovník', how: 'Získej 3 hvězdy u tří zkoušek.', ic: 'star', coins: 120 },
  { id: 'b_seals3', t: 'seals', n: 3, cz: 'Strážce pečetí', how: 'Získej 3 pečetě mistra.', ic: 'stamp', coins: 60 },
  { id: 'b_workshop5', t: 'workshop', n: 5, cz: 'Spisovatel', how: 'Slož 5 vlastních vět v Dílně.', ic: 'pen-line', coins: 40 },
];

// Zkoušky pásků – po lekci n. Nedá se propadnout: hvězdy 1–3, opakovat jde kdykoli.
const BELTS = [
  { n: 2, id: 'white', cz: 'Bílý pásek', color: '#F4F1EA', edge: '#CFC6B3', card: 'obi', story: 'p1' },
  { n: 4, id: 'yellow', cz: 'Žlutý pásek', color: '#F2C94C', edge: '#C9A02B', card: 'daruma', story: 'p2' },
  { n: 7, id: 'orange', cz: 'Oranžový pásek', color: '#F08A3C', edge: '#C66A22', card: 'koi', story: 'p3' },
  { n: 9, id: 'green', cz: 'Zelený pásek', color: '#5C9E5A', edge: '#3F7A3E', card: 'tanuki', story: 'p4' },
  { n: 11, id: 'blue', cz: 'Modrý pásek', color: '#2F6FD6', edge: '#1F4F9E', card: 'tengu', story: 'p5' },
];

// Kikovy příběhy – smí obsahovat jen slova z lekcí <= u (kontroluje tools/validate.mjs).
// who: kiko | narr (vypravěč) | oni | sensei | ani | otouto | hito
const STORIES = [
  { id: 'p1', u: 2, title: 'Hlas u rybníka', panels: [
    { who: 'kiko', p: ['おい'], cz: 'Hej!' },
    { who: 'kiko', p: ['ここ', 'だ'], cz: 'Tady to je!' },
    { who: 'narr', p: ['いけ', 'は', 'あおい'], cz: 'Rybník je modrý.' },
    { who: 'kiko', p: ['こえ', 'を', 'きく'], cz: 'Slyším nějaký hlas…' },
    { who: 'hito', p: ['おい'], cz: 'Hej!' },
    { who: 'narr', p: ['かお', 'が', 'あかい'], cz: 'Kiko zčervenal v obličeji.' },
    { who: 'kiko', p: ['いえ', 'に', 'いく'], cz: 'Jdu domů!' },
  ], q: [
    { q: 'Jakou barvu má rybník?', o: ['modrou', 'červenou', 'žádnou'] },
    { q: 'Kam jde Kiko na konci?', o: ['domů', 'na nádraží', 'do rybníka'] },
  ] },
  { id: 'p2', u: 4, title: 'Ráno s bráškou', panels: [
    { who: 'narr', p: ['あさ', 'だ'], cz: 'Je ráno.' },
    { who: 'kiko', p: ['おとうと', 'と', 'そと', 'に', 'いく'], cz: 'Jdu s mladším bráškou ven.' },
    { who: 'otouto', p: ['おかし', 'が', 'すき'], cz: 'Mám rád sladkosti!' },
    { who: 'kiko', p: ['うそ'], cz: 'To snad ne!' },
    { who: 'kiko', p: ['すし', 'が', 'すき'], cz: 'Já mám rád sushi!' },
    { who: 'narr', p: ['つき', 'は', 'たかい'], cz: 'Večer je měsíc vysoko.' },
    { who: 'kiko', p: ['あした', 'たたかう'], cz: 'Zítra budu bojovat! (na tréninku)' },
  ], q: [
    { q: 'Co má rád mladší brácha?', o: ['sladkosti', 'sushi', 'deštníky'] },
    { q: 'S kým jde Kiko ven?', o: ['s mladším bráškou', 'se starším bratrem', 'sám'] },
  ] },
  { id: 'p3', u: 7, title: 'Démon u ohně', panels: [
    { who: 'narr', p: ['なつ', 'だ'], cz: 'Je léto.' },
    { who: 'kiko', p: ['あに', 'と', 'いく'], cz: 'Jdu se starším bratrem.' },
    { who: 'narr', p: ['ひ', 'だ'], cz: 'Oheň!' },
    { who: 'ani', p: ['おに', 'だ'], cz: 'Je to démon!' },
    { who: 'kiko', p: ['ぼく', 'は', 'たたかう'], cz: 'Budu bojovat!' },
    { who: 'oni', p: ['ちがう'], cz: 'Ne, ne, to není tak!' },
    { who: 'oni', p: ['ぼく', 'は', 'ねこ', 'が', 'すき'], cz: 'Já mám rád kočky…' },
    { who: 'narr', p: ['おに', 'は', 'なく'], cz: 'Démon pláče.' },
    { who: 'kiko', p: ['すごい'], cz: 'Super!' },
    { who: 'kiko', p: ['おに', 'と', 'いく'], cz: 'Pojď s námi, démone!' },
  ], q: [
    { q: 'Co má démon rád?', o: ['kočky', 'oheň', 'ryby'] },
    { q: 'Co dělá démon, když Kiko chce bojovat?', o: ['pláče', 'běží pryč', 'spí'] },
  ] },
  { id: 'p4', u: 9, title: 'Výprava na horu', panels: [
    { who: 'kiko', p: ['おはよう'], cz: 'Dobré ráno!' },
    { who: 'narr', p: ['やすみ', 'だ'], cz: 'Jsou prázdniny.' },
    { who: 'kiko', p: ['やま', 'に', 'いく'], cz: 'Jdu na horu.' },
    { who: 'narr', p: ['ゆき', 'だ'], cz: 'Sněží.' },
    { who: 'narr', p: ['かぜ', 'が', 'つよい'], cz: 'Fouká silný vítr.' },
    { who: 'kiko', p: ['まけない'], cz: 'Neprohraju!' },
    { who: 'hito', p: ['なまえ', 'は', 'なに'], cz: 'Jak se jmenuješ?' },
    { who: 'hito', p: ['みず', 'を', 'のむ'], cz: 'Napij se vody.' },
    { who: 'narr', p: ['ゆめ', 'だ'], cz: 'Byl to jen sen!' },
  ], q: [
    { q: 'Kam šel Kiko?', o: ['na horu', 'k moři', 'do pokoje'] },
    { q: 'Co se ukázalo na konci?', o: ['že to byl sen', 'že to byl démon', 'že pršelo'] },
  ] },
  { id: 'p5', u: 11, title: 'Mistr a hrad', panels: [
    { who: 'kiko', p: ['こんにちは'], cz: 'Dobrý den!' },
    { who: 'sensei', p: ['これ', 'は', 'かたな', 'だ'], cz: 'Tohle je meč.' },
    { who: 'sensei', p: ['よる', 'に', 'おに', 'が', 'くる'], cz: 'V noci přijde démon.' },
    { who: 'kiko', p: ['わかる'], cz: 'Rozumím!' },
    { who: 'kiko', p: ['しろ', 'を', 'まもる'], cz: 'Ochráním hrad!' },
    { who: 'narr', p: ['かみなり', 'だ'], cz: 'Hrom!' },
    { who: 'oni', p: ['ぼく', 'は', 'つよい'], cz: 'Jsem silný!' },
    { who: 'kiko', p: ['みんな', 'を', 'まもる'], cz: 'Ochráním všechny!' },
    { who: 'narr', p: ['あさ', 'だ'], cz: 'Je ráno.' },
    { who: 'narr', p: ['さくら', 'は', 'きれい'], cz: 'Sakura je krásná.' },
    { who: 'sensei', p: ['すごい'], cz: 'Úžasné!' },
    { who: 'sensei', p: ['ありがとう'], cz: 'Děkuju.' },
  ], q: [
    { q: 'Kdo přijde v noci?', o: ['démon', 'učitel', 'kočka'] },
    { q: 'Co chce Kiko ochránit?', o: ['hrad', 'loď', 'rybník'] },
  ] },
];

// Rady pro „dvojčata“ – znaky, které se pletou. Klíč = dva znaky v libovolném pořadí.
const TWIN_TIPS = {
  'きさ': 'き má nahoře DVĚ vodorovné čárky, さ jen JEDNU.',
  'さち': 'Obě mají nahoře čárku. Oblouček さ je otevřený doprava (jako c), bříško ち je otočené na druhou stranu.',
  'くそ': 'く je jen jeden zobáček <. そ má nahoře klikatou čárku a dole se vlní jako had.',
  'かく': 'か má vedle sebe malou čárku – jako výkřik karatisty. く je jen zobáček <.',
  'るろ': 'る má na konci kličku (jako ocásek), ろ žádnou kličku nemá.',
  'ぬめ': 'ぬ má na konci kličku, め ji nemá.',
  'はほ': 'ほ má vpravo nahoře DVĚ vodorovné čárky, は jen jednu.',
  'いり': 'い má dvě čárky skoro stejně dlouhé, u り je pravá čára mnohem delší.',
  'こに': 'に má navíc svislou čáru vlevo, こ jsou jen dvě vodorovné.',
  'あお': 'お má vpravo nahoře tečku (golfový míček), あ má svislou čáru křížem.',
  'ねれ': 'ね má na konci kličku, れ končí kopnutím ven.',
  'れわ': 'わ se na konci stáčí dovnitř do oblouku, れ kopne ven.',
  'ねわ': 'ね má na konci kličku, わ jen oblouk bez kličky.',
};

// Dílna – stavění vlastních vět
const WORKSHOP = [
  { id: 'suki', p: ['[X]', 'が', 'すき'], cats: ['food', 'drink', 'animal', 'thing', 'nature', 'place', 'person'], cz: 'Mám rád {ak}.', need: 'suki' },
  { id: 'daisuki', p: ['[X]', 'が', 'だいすき'], cats: ['food', 'drink', 'animal', 'thing', 'nature', 'place', 'person'], cz: 'Strašně moc mám rád {ak}.', need: 'daisuki' },
  { id: 'iku', p: ['[X]', 'に', 'いく'], cats: ['place'], needKam: true, cz: 'Jdu {kam}.', need: 'iku' },
  { id: 'nomu', p: ['[X]', 'を', 'のむ'], cats: ['drink'], cz: 'Piju {ak}.', need: 'nomu' },
  { id: 'taberu', p: ['[X]', 'を', 'たべる'], cats: ['food'], cz: 'Jím {ak}.', need: 'taberu' },
  { id: 'miru', p: ['[X]', 'を', 'みる'], cats: ['animal', 'thing', 'nature', 'person', 'place', 'food'], cz: 'Dívám se na {ak}.', need: 'miru' },
  { id: 'mamoru', p: ['[X]', 'を', 'まもる'], cats: ['person', 'animal', 'place', 'thing', 'nature'], cz: 'Ochráním {ak}.', need: 'mamoru' },
];
