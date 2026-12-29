// 記事の配信元。hint は「この配信元の記事は必ずこのジャンル」という指定。
const qiita = (tag, hint, name = tag) => ({ name: `Qiita(${name})`, url: `https://qiita.com/tags/${encodeURIComponent(tag)}/feed`, hint });
const zenn = (topic, hint) => ({ name: `Zenn(${topic})`, url: `https://zenn.dev/topics/${topic}/feed`, hint });
const google = (q) => ({
  name: `Googleニュース(${q})`,
  url: `https://news.google.com/rss/search?${new URLSearchParams({ q: `${q} when:14d`, hl: 'ja', gl: 'JP', ceid: 'JP:ja' })}`,
  aggregator: true,
});

export const SOURCES = [
  { name: 'AWS 最新情報', url: 'https://aws.amazon.com/about-aws/whats-new/recent/feed/', hint: 'aws' },
  { name: 'AWS ブログ(日本語)', url: 'https://aws.amazon.com/jp/blogs/news/feed/', hint: 'aws' },
  { name: 'Azure ブログ', url: 'https://azure.microsoft.com/en-us/blog/feed/', hint: 'azure' },
  google('AWS'), google('Azure'), google('Google Cloud'),
  google('生成AI'), google('Claude Anthropic'), google('脆弱性'), google('サイバー攻撃'),
  google('Kubernetes'), google('iPhone'), google('Windows 11'), google('半導体'),
  google('OpenAI'), google('Android スマートフォン'), google('Linux'), google('GitHub'),
  qiita('AWS', 'aws'), qiita('Azure', 'azure'), qiita('GoogleCloud', 'gcp'),
  qiita('Python', 'python'), qiita('TypeScript', 'jsts'), qiita('Terraform', 'iac'),
  qiita('Security', 'sec-general'), qiita('Linux', 'linux'), qiita('Java', 'java'),
  zenn('aws', 'aws'), zenn('azure', 'azure'), zenn('googlecloud', 'gcp'),
  zenn('claude', 'claude'), zenn('typescript', 'jsts'), zenn('python', 'python'),
  zenn('react', 'frontend'), zenn('docker', 'k8s'),
];

// ここにないサーバーへは、転送されても接続しない。
export const ALLOWED_HOSTS = new Set(['aws.amazon.com', 'azure.microsoft.com', 'news.google.com', 'qiita.com', 'zenn.dev']);
