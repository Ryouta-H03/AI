// 部品。does は「何をするものか」。まちがえたときの説明にも使う。
export const PARTS = {
  cdn: { aws: 'Amazon CloudFront', azure: 'Azure Front Door', does: '世界中の拠点から、近くの利用者に配る' },
  object: { aws: 'Amazon S3', azure: 'Azure Blob Storage', does: 'ファイルを、容量を気にせずまるごと保存する' },
  vm: { aws: 'Amazon EC2', azure: 'Azure Virtual Machines', does: '仮想サーバーを1台ずつ自分で管理して使う' },
  scale: { aws: 'EC2 Auto Scaling', azure: 'VM Scale Sets', does: '混み具合に合わせて、サーバーの台数を増減する' },
  l7: { aws: 'Application Load Balancer', azure: 'Application Gateway', does: 'アクセスを複数のサーバーに振り分ける' },
  rdb: { aws: 'Amazon RDS', azure: 'Azure SQL Database', does: '表の形のデータを、正確に記録する' },
  nosql: { aws: 'Amazon DynamoDB', azure: 'Azure Cosmos DB', does: '形の決まらないデータを、大量に速く読み書きする' },
  cache: { aws: 'Amazon ElastiCache', azure: 'Azure Managed Redis', does: 'よく使うデータをメモリに置いて、速く返す' },
  functions: { aws: 'AWS Lambda', azure: 'Azure Functions', does: '出来事をきっかけに、短い処理を動かす' },
  queue: { aws: 'Amazon SQS', azure: 'Azure Queue Storage', does: '依頼を列に並べ、順に取り出せるようにする' },
  pubsub: { aws: 'Amazon SNS', azure: 'Service Bus トピック', does: '1つの知らせを、複数の相手に同時に配る' },
  api: { aws: 'Amazon API Gateway', azure: 'API Management', does: 'APIの入り口をまとめ、認証や回数制限をかける' },
  vpn: { aws: 'Site-to-Site VPN', azure: 'VPN Gateway', does: '会社とクラウドを、インターネット上の暗号化した道で結ぶ' },
  dedicated: { aws: 'AWS Direct Connect', azure: 'Azure ExpressRoute', does: '会社とクラウドを、専用線で結ぶ' },
  bastion: { aws: 'Session Manager', azure: 'Azure Bastion', does: '公開IPなしで、サーバーに安全にログインする' },
  customer: { aws: 'Amazon Cognito', azure: 'Entra External ID', does: 'アプリの利用者が、登録やログインをする' },
  sso: { aws: 'IAM Identity Center', azure: 'Microsoft Entra ID', does: '社員が、1つのIDでログインする' },
  secrets: { aws: 'AWS Secrets Manager', azure: 'Azure Key Vault', does: 'パスワードなどの秘密情報を、安全に預かる' },
  stream: { aws: 'Kinesis Data Streams', azure: 'Azure Event Hubs', does: '流れ続ける大量のデータを受け止める' },
  warehouse: { aws: 'Amazon Redshift', azure: 'Fabric Data Warehouse', does: '大量のデータをためて、SQLで集計する' },
  bi: { aws: 'AWS Quick Sight', azure: 'Power BI', does: 'データをグラフにして、みんなで見る' },
};

// お題。nodes の at は [列, 行]。label だけのものは最初から置いてある。answer があるものが空欄で、
// need は空欄のヒント、why は正解の理由、wrong は「まちがえやすい部品」ごとの理由。
// cols と rows は図の大きさ。id は記録と結びつくので、あとから変えない。
export const PUZZLES = [
  {
    id: 'gallery', title: '写真を見せるだけのサイト', level: 1, cols: 1, rows: 3, extra: ['vm', 'rdb', 'queue'],
    story: '旅行の写真とHTMLだけのサイトを公開します。海外の友人にも、すぐに表示されるようにしたいです。サーバーの管理はしたくありません。',
    nodes: {
      user: { at: [0, 0], label: '見る人' },
      a: { at: [0, 1], answer: 'cdn', need: '近くから配る', why: '写真の控えを世界中の拠点に置くので、遠くの人にも速く届きます。', wrong: { vm: 'サーバーを1か所に置くと、遠い国からは遅くなります。管理の手間も増えます。' } },
      b: { at: [0, 2], answer: 'object', need: 'ファイルの置き場', why: '置くだけで、台数や空き容量を気にせず保存できます。HTMLも写真も同じ場所に入ります。', wrong: { rdb: 'データベースは、表の形のデータ向け。写真を入れると高くて重くなります。' } },
    },
    edges: [['user', 'a'], ['a', 'b']],
    pitfall: '置き場を直接公開せず、配信の窓口だけから読めるようにしておくと安全です。',
  },
  {
    id: 'thumbnail', title: '写真を自動で小さくする', level: 1, cols: 1, rows: 4, extra: ['vm', 'cdn', 'vpn'],
    story: '写真が投稿されたら、小さい画像を自動で作り、撮影日などの情報を記録します。投稿は1日に数回なので、待っている間のお金はかけたくありません。',
    nodes: {
      user: { at: [0, 0], label: '投稿する人' },
      a: { at: [0, 1], answer: 'object', need: '写真の置き場', why: '写真が置かれたことを「出来事」として、次の処理に知らせられます。' },
      b: { at: [0, 2], answer: 'functions', need: '置かれたら動く処理', why: '写真が届いたときだけ動き、動いた分だけの支払いで済みます。', wrong: { vm: '仮想サーバーは、投稿がない時間も動いていて、その間もお金がかかります。' } },
      c: { at: [0, 3], answer: 'nosql', need: '写真の情報の記録', why: '写真ごとに項目がちがっても、そのまま記録できます。' },
    },
    edges: [['user', 'a'], ['a', 'b'], ['b', 'c']],
    pitfall: '小さい画像を元の写真と同じ場所に置くと、それがまた処理を呼び、終わらなくなることがあります。置き場を分けましょう。',
  },
  {
    id: 'rush', title: '急に人が増えるお店のサイト', level: 2, cols: 2, rows: 4, extra: ['vm', 'object', 'bastion'],
    story: 'セールの日だけ、アクセスが10倍になる通販サイトです。注文と在庫は正確に記録します。商品ページは何度も見られるので、データベースの負担を減らしたいです。',
    nodes: {
      user: { at: [0.5, 0], label: '買う人' },
      a: { at: [0.5, 1], answer: 'l7', need: '入り口で振り分け', why: '台数が変わっても、利用者は同じ入り口を使えます。調子の悪いサーバーには送りません。' },
      b: { at: [0.5, 2], answer: 'scale', need: '増減するサーバー', why: '混んだら増え、空いたら減るので、ふだんの費用を抑えられます。', wrong: { vm: '1台ずつの管理では、セールのたびに手で増やすことになります。' } },
      c: { at: [0, 3], answer: 'cache', need: 'よく見る商品', why: '同じ商品の情報をメモリから返し、データベースへの問い合わせを減らします。', wrong: { rdb: '注文の記録には向きますが、同じ読み取りが集中すると負担が大きくなります。' } },
      d: { at: [1, 3], answer: 'rdb', need: '注文と在庫', why: '「在庫を減らす」と「注文を記録する」を、まとめて正確に行えます。', wrong: { cache: 'メモリの中身は消えることがあります。注文の記録には使えません。', object: 'ファイルの置き場では、同時に来た注文の在庫を正確に減らせません。' } },
    },
    edges: [['user', 'a'], ['a', 'b'], ['b', 'c'], ['b', 'd']],
    pitfall: 'ログインの状態をサーバーの中に置くと、台数が減ったときに消えます。サーバーの外に置きましょう。',
  },
  {
    id: 'order', title: '注文を取りこぼさない', level: 2, cols: 1, rows: 5, extra: ['cache', 'cdn', 'vm'],
    story: 'スマホアプリから注文を受けます。注文が一気に来ても、後ろの処理が追いつかないだけで失うことがないようにします。使いすぎの利用者には回数制限をかけます。',
    nodes: {
      user: { at: [0, 0], label: 'スマホアプリ' },
      a: { at: [0, 1], answer: 'api', need: 'APIの入り口', why: '認証や回数制限を入り口で済ませるので、後ろの処理は注文だけに集中できます。', wrong: { cdn: '配信の窓口は、画像などを速く配るのが役目。利用者ごとの回数制限には向きません。' } },
      b: { at: [0, 2], answer: 'queue', need: '注文をためる列', why: '受け取った注文をいったんためるので、処理が遅れても失いません。', wrong: { cache: 'メモリの中身は消えることがあります。大事な注文を待たせる場所には向きません。' } },
      c: { at: [0, 3], answer: 'functions', need: '列から取り出す処理', why: '注文がたまると自動で同時に動く数が増え、なくなれば止まります。', wrong: { vm: '動かせますが、注文がない時間も費用がかかり、台数の調整も自分の仕事になります。' } },
      d: { at: [0, 4], answer: 'nosql', need: '注文の記録', why: '一気に書き込まれても、速さが落ちにくい保存先です。' },
    },
    edges: [['user', 'a'], ['a', 'b'], ['b', 'c'], ['c', 'd']],
    pitfall: '同じ注文が2回届くことがあります。注文番号を見て、2回目は何もしないように作ります。',
  },
  {
    id: 'notify', title: '1つの注文を、みんなに知らせる', level: 2, cols: 2, rows: 4, extra: ['vm', 'cdn', 'rdb'],
    story: '注文が決まったら、発送の係と、お礼のメールの係に同時に知らせます。発送の処理は時間がかかるので、混んだら順番待ちにします。係は、これから増えるかもしれません。',
    nodes: {
      app: { at: [0.5, 0], label: '注文アプリ' },
      a: { at: [0.5, 1], answer: 'pubsub', need: '同時に配る', why: '注文アプリは1回知らせるだけ。係が増えても、注文アプリは直さずに済みます。', wrong: { queue: '列に入れた依頼は、だれか1人が取り出すと終わり。2つの係の両方には届きません。' } },
      b: { at: [0, 2], answer: 'queue', need: '発送の順番待ち', why: '発送の処理が混んでも、知らせを失わずにためておけます。', wrong: { functions: '届いたらすぐ動くので、時間のかかる処理が集まると追いつけません。先に列でためます。' } },
      c: { at: [1, 2], answer: 'functions', need: 'お礼メールを作る', why: '知らせが届いたときだけ動く、短い処理にぴったりです。', wrong: { queue: '列はためるだけで、メールは作れません。', vm: 'メール1通のために、サーバーを動かし続けることになります。' } },
      ship: { at: [0, 3], label: '発送の処理' },
      mail: { at: [1, 3], label: 'お客さん' },
    },
    edges: [['app', 'a'], ['a', 'b'], ['a', 'c'], ['b', 'ship'], ['c', 'mail']],
    pitfall: 'メールの係が失敗しても、発送の係は止まりません。係ごとに失敗したときのやり直しを決めておきます。',
  },
  {
    id: 'office', title: '会社から社内システムにつなぐ', level: 3, cols: 2, rows: 3, extra: ['dedicated', 'cdn', 'functions'],
    story: '社内システムをクラウドに移しました。会社からは、来週には使い始めたいので、工事を待てません。管理者は、サーバーに公開IPを付けずにログインします。古いソフトなので、OSから自分で管理します。',
    nodes: {
      office: { at: [0, 0], label: '会社' },
      admin: { at: [1, 0], label: '管理者' },
      a: { at: [0, 1], answer: 'vpn', need: '会社との道', why: '今あるインターネットを使い、暗号化した道を作れます。工事を待たずに始められます。', wrong: { dedicated: '専用線は安定していますが、引く工事に時間がかかり、来週には間に合いません。' } },
      b: { at: [1, 1], answer: 'bastion', need: '管理者の入り口', why: 'サーバーをインターネットに見せずに、決まった人だけがログインできます。', wrong: { vpn: '会社のネットワークごとつなぐ道です。管理者のログインの入り口は別に用意します。' } },
      c: { at: [0.5, 2], answer: 'vm', need: '社内システム', why: 'OSから自由にできるので、古いソフトもそのまま動かせます。', wrong: { functions: '短い処理を動かす場所なので、古いソフトを入れて動かし続けることはできません。' } },
    },
    edges: [['office', 'a'], ['admin', 'b'], ['a', 'c'], ['b', 'c']],
    pitfall: '会社とクラウドでIPアドレスの範囲が重なっていると、つながりません。先に確かめておきます。',
  },
  {
    id: 'login', title: 'ログインできるアプリ', level: 3, cols: 2, rows: 4, extra: ['sso', 'object', 'cdn'],
    story: '一般のお客さんが登録して使うアプリです。処理の中で外部サービスのパスワードを使いますが、プログラムには書きません。',
    nodes: {
      app: { at: [0.5, 0], label: 'スマホアプリ' },
      a: { at: [0, 1], answer: 'customer', need: '登録とログイン', why: 'お客さん用の登録、ログイン、パスワードの再設定を、自分で作らずに用意できます。', wrong: { sso: '社員のID用です。一般のお客さんの登録には、専用のものを使います。' } },
      b: { at: [1, 1], answer: 'api', need: 'APIの入り口', why: 'ログイン済みかどうかを入り口で確かめ、通ってよい人だけを後ろへ送ります。' },
      c: { at: [1, 2], answer: 'functions', need: 'アプリの処理', why: '呼ばれたときだけ動きます。お客さんが少ないうちは、費用も小さく済みます。' },
      d: { at: [1, 3], answer: 'secrets', need: 'パスワードの保管', why: 'プログラムの外で預かるので、コードを見られてももれません。取り出せる相手も絞れます。', wrong: { object: 'ファイルに書いて置くと、設定を1つ間違えただけで、だれでも読めてしまうことがあります。' } },
    },
    edges: [['app', 'a'], ['app', 'b'], ['b', 'c'], ['c', 'd']],
    pitfall: '預けたパスワードも、定期的に変えられるようにしておきます。処理を動かす役割には、必要な権限だけを付けます。',
  },
  {
    id: 'sensor', title: '工場のセンサーを見える化', level: 3, cols: 1, rows: 5, extra: ['queue', 'cache', 'bastion'],
    story: '工場の千台のセンサーから、毎秒データが届きます。同じデータを、異常の検知と集計の両方で読みます。1年分をためて集計し、グラフで見ます。',
    nodes: {
      sensor: { at: [0, 0], label: '千台のセンサー' },
      a: { at: [0, 1], answer: 'stream', need: '流れ続けるデータ', why: '毎秒届くデータを受け止め、同じデータを複数の処理が別々に読めます。', wrong: { queue: '列から取り出して処理したデータは消えます。同じデータを2つの処理で読むのには向きません。' } },
      load: { at: [0, 2], label: '取り込みの処理' },
      b: { at: [0, 3], answer: 'warehouse', need: '1年分をためて集計', why: '何億行もの集計を、SQLで短い時間に行えます。', wrong: { cache: 'メモリは高く、1年分をためる場所には向きません。' } },
      c: { at: [0, 4], answer: 'bi', need: 'グラフで見る', why: '集計の結果をグラフにして、現場の人とも共有できます。' },
    },
    edges: [['sensor', 'a'], ['a', 'load'], ['load', 'b'], ['b', 'c']],
    pitfall: '生のデータは、安いファイルの置き場にも残しておくと、あとで集計をやり直せます。',
  },
];

export const slotsOf = (p) => Object.entries(p.nodes).filter(([, n]) => n.answer).map(([id]) => id);

/** 選べる部品。正解とまぎらわしい部品を、名前の順に並べる(位置から答えがわからないように) */
export const trayOf = (p, cloud) => [...new Set([...slotsOf(p).map((s) => p.nodes[s].answer), ...p.extra])]
  .sort((a, b) => PARTS[a][cloud].localeCompare(PARTS[b][cloud], 'en'));

/** 答え合わせ。空欄ごとに、合っているかと説明を返す */
export function check(p, placed) {
  return slotsOf(p).map((slot) => {
    const n = p.nodes[slot], part = placed[slot], ok = part === n.answer;
    const why = ok ? n.why : n.wrong?.[part] ?? (PARTS[part] ? `これは「${PARTS[part].does}」ための部品です。ここには「${n.need}」のための部品が入ります。` : 'まだ部品が入っていません。');
    return { slot, part, ok, why };
  });
}
