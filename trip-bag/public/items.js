// 持ち物の一覧。when がないものは、いつも入る。many は泊数から数を決める(洗濯を考えて6つまで)。
export const PLACES = [['wear', '着るもの'], ['wash', '洗面'], ['tech', '電気のもの'], ['key', '大事なもの'], ['etc', 'そのほか']];
export const KINDS = [['work', '仕事'], ['cold', '寒い所'], ['swim', '海やプール'], ['abroad', '海外']];
const days = (n) => Math.min(6, n + 1);
export const ITEMS = [
  { id: 'under', name: '下着', place: 'wear', many: days },
  { id: 'socks', name: 'くつ下', place: 'wear', many: days },
  { id: 'tops', name: '上に着る服', place: 'wear', many: days },
  { id: 'pants', name: 'ズボンやスカート', place: 'wear', many: (n) => Math.min(3, 1 + Math.floor(n / 3)) },
  { id: 'sleep', name: '寝るときの服', place: 'wear' },
  { id: 'suit', name: '仕事の服', place: 'wear', when: 'work' },
  { id: 'coat', name: 'コート', place: 'wear', when: 'cold' },
  { id: 'glove', name: '手ぶくろとマフラー', place: 'wear', when: 'cold' },
  { id: 'swim', name: '水着', place: 'wear', when: 'swim' },
  { id: 'brush', name: '歯ブラシ', place: 'wash' },
  { id: 'face', name: '洗顔と化粧水', place: 'wash' },
  { id: 'sun', name: '日焼け止め', place: 'wash', when: 'swim' },
  { id: 'towel', name: 'タオル', place: 'wash', when: 'swim' },
  { id: 'phone', name: 'スマホの充電器', place: 'tech' },
  { id: 'battery', name: 'モバイルバッテリー', place: 'tech', note: '預ける荷物には入れず、手荷物に' },
  { id: 'ear', name: 'イヤホン', place: 'tech' },
  { id: 'pc', name: 'パソコンと充電器', place: 'tech', when: 'work' },
  { id: 'plug', name: '変換プラグ', place: 'tech', when: 'abroad' },
  { id: 'wallet', name: '財布', place: 'key' },
  { id: 'card', name: 'マイナンバーカードなどの身分証', place: 'key' },
  { id: 'med', name: 'いつもの薬', place: 'key' },
  { id: 'pass', name: 'パスポート', place: 'key', when: 'abroad', note: '残りの期間も確かめる' },
  { id: 'visa', name: '入国の手続きの控え', place: 'key', when: 'abroad' },
  { id: 'cash', name: '現地のお金やカード', place: 'key', when: 'abroad' },
  { id: 'tissue', name: 'ハンカチとティッシュ', place: 'etc' },
  { id: 'rain', name: '折りたたみのかさ', place: 'etc' },
  { id: 'bag', name: '洗たく物を入れる袋', place: 'etc' },
  { id: 'biz', name: '名刺と資料', place: 'etc', when: 'work' },
  { id: 'warm', name: 'カイロ', place: 'etc', when: 'cold' },
];
/** この旅の持ち物。自分で足したもの(own)は、次の旅にも入る */
export const listOf = (trip) => [
  ...ITEMS.filter((i) => (!i.when || trip.kinds.includes(i.when)) && !trip.skip.includes(i.id)).map((i) => ({ id: i.id, name: i.name, place: i.place, note: i.note ?? '', count: i.many?.(trip.nights) ?? 1 })),
  ...trip.own.map((o) => ({ id: o.id, name: o.name, place: 'etc', note: '', count: 1, own: true })),
];
export const newTrip = (old) => ({ id: 'trip', at: 0, nights: old?.nights ?? 2, kinds: [], skip: old?.skip ?? [], own: old?.own ?? [], packed: [], back: false });
const texts = (a, max) => Array.isArray(a) && a.length <= max && a.every((s) => typeof s === 'string' && s.length <= 40);
export const valid = (t) => !!t && t.id === 'trip' && Number.isFinite(t.at) && Number.isInteger(t.nights) && t.nights >= 1 && t.nights <= 30 && typeof t.back === 'boolean'
  && texts(t.kinds, 10) && texts(t.skip, 200) && texts(t.packed, 200) && Array.isArray(t.own) && t.own.length <= 60 && t.own.every((o) => o && typeof o.id === 'string' && typeof o.name === 'string' && !!o.name && o.name.length <= 30);
