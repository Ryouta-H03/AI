// ジャンルの一覧。「大分類 > ジャンル > 話題」の3段階。
// 言葉を足したいときは、このファイルの keywords に追記するだけでよい。
// - 英数字の言葉は単語単位で一致する(Java は JavaScript に一致しない)
// - 先頭に = を付けると大文字小文字を区別する(=Go など)

const t = (id, name, keywords) => ({ id, name, keywords });

export const GROUPS = [
  {
    id: 'cloud', name: 'クラウド', genres: [
      {
        id: 'aws', name: 'AWS',
        keywords: ['AWS', 'Amazon Web Services', 'Amazon Bedrock', 'Amazon EC2', 'Amazon S3', 'Amazon RDS', 'Amazon EKS', 'Amazon ECS', 'SageMaker', 'DynamoDB', 'CloudFront', 'CloudFormation', 'CloudWatch', 're:Invent'],
        topics: [
          t('compute', 'サーバー', ['EC2', 'Auto Scaling', 'Graviton', 'Lightsail', 'Elastic Beanstalk', 'AWS Batch', 'Outposts']),
          t('container', 'サーバーレス・コンテナ', ['Lambda', 'Fargate', 'ECS', 'EKS', 'ECR', 'Step Functions', 'EventBridge', 'API Gateway', 'App Runner', 'サーバーレス', 'Serverless']),
          t('storage', 'ストレージ', ['S3', 'EBS', 'EFS', 'FSx', 'Glacier', 'AWS Backup', 'Storage Gateway']),
          t('data', 'データベース・分析', ['RDS', 'Aurora', 'DynamoDB', 'Redshift', 'ElastiCache', 'Athena', 'AWS Glue', 'OpenSearch', 'Neptune', 'DocumentDB', 'Kinesis', 'QuickSight', 'EMR', 'MSK']),
          t('ai', 'AI', ['Bedrock', 'SageMaker', 'Amazon Q', 'Amazon Nova', 'AgentCore', 'Kiro', 'Strands Agents', 'Rekognition', 'Trainium', '生成AI', 'Generative AI', 'AIエージェント', 'AI agents']),
          t('network', 'ネットワーク', ['VPC', 'CloudFront', 'Route 53', 'Transit Gateway', 'Direct Connect', 'PrivateLink', 'ELB', 'ALB', 'NLB', 'Load Balancer', 'Load Balancing']),
          t('security', 'セキュリティ', ['IAM', 'GuardDuty', 'Security Hub', 'KMS', 'WAF', 'Cognito', 'Secrets Manager', 'AWS Shield', 'Inspector', 'Macie', 'セキュリティ']),
          t('ops', '運用・構成管理', ['CloudFormation', 'CDK', 'CloudWatch', 'CloudTrail', 'Systems Manager', 'AWS Organizations', 'Control Tower', 'AWS Config', 'Terraform', 'Cost Explorer', 'コスト削減', 'コスト最適化']),
          t('cert', '認定資格', ['認定試験', '認定資格', '資格', 'SAA', 'SAP-C02', 'CLF', 'AWS Certified', '合格']),
        ],
      },
      {
        id: 'azure', name: 'Azure',
        keywords: ['Azure', 'Microsoft Entra', 'Entra ID', 'Cosmos DB', 'Microsoft Foundry', 'AKS'],
        topics: [
          t('compute', 'サーバー', ['Virtual Machines', 'Azure VM', 'Virtual Desktop', 'AVD', 'App Service', '仮想マシン', 'Scale Sets']),
          t('container', 'サーバーレス・コンテナ', ['Azure Functions', 'Logic Apps', 'Container Apps', 'AKS', 'Kubernetes', 'Event Grid', 'API Management', 'Service Bus', 'サーバーレス']),
          t('storage', 'ストレージ', ['Blob', 'Azure Files', 'Azure Storage', 'Data Lake', 'NetApp Files', 'Managed Disks', 'Azure Backup']),
          t('data', 'データベース・分析', ['Azure SQL', 'SQL Database', 'Cosmos DB', 'Synapse', 'Microsoft Fabric', 'Databricks', 'PostgreSQL', 'MySQL', 'Data Factory']),
          t('ai', 'AI', ['Azure OpenAI', 'OpenAI', 'Azure AI', 'AI Foundry', 'Microsoft Foundry', 'Foundry', 'Copilot', 'Machine Learning', 'AI Search', '生成AI', 'AIエージェント', 'AI agents']),
          t('network', 'ネットワーク', ['Virtual Network', 'VNet', 'ExpressRoute', 'Front Door', 'Application Gateway', 'Load Balancer', 'Private Link', 'Azure Firewall', 'VPN Gateway']),
          t('security', 'セキュリティ', ['Entra', 'Entra ID', 'Defender', 'Sentinel', 'Key Vault', 'セキュリティ']),
          t('ops', '運用・構成管理', ['Bicep', 'ARM テンプレート', 'Azure Monitor', 'Azure Policy', 'Azure Arc', 'Azure DevOps', 'Terraform', 'Log Analytics']),
          t('cert', '認定資格', ['AZ-900', 'AZ-104', 'AZ-305', 'AZ-500', 'AI-900', 'AI-102', '認定資格', '資格', '合格']),
        ],
      },
      {
        id: 'gcp', name: 'Google Cloud',
        keywords: ['Google Cloud', 'GCP', 'BigQuery', 'Vertex AI', 'Cloud Run', 'GKE'],
        topics: [
          t('container', 'サーバーレス・コンテナ', ['Cloud Run', 'GKE', 'Kubernetes', 'Cloud Functions', 'Pub/Sub']),
          t('data', 'データベース・分析', ['BigQuery', 'Spanner', 'AlloyDB', 'Cloud SQL', 'Firestore', 'Looker', 'Dataflow']),
          t('ai', 'AI', ['Vertex AI', 'Gemini', 'TPU', 'ADK', 'Agent Engine', '生成AI', 'AIエージェント', 'AI agents']),
          t('ops', '運用・セキュリティ', ['Cloud Build', 'Terraform', 'IAM', 'Cloud Logging', 'Security Command Center', 'セキュリティ']),
        ],
      },
      { id: 'cloud-other', name: 'その他クラウド', keywords: ['Oracle Cloud', 'OCI', 'さくらのクラウド', 'さくらインターネット', 'Cloudflare', 'Vercel', 'IBM Cloud', 'Alibaba Cloud', 'ガバメントクラウド'] },
    ],
  },
  {
    id: 'ai', name: 'AI', genres: [
      { id: 'claude', name: 'Claude', keywords: ['=Claude', 'Claude Code', 'Anthropic'] },
      { id: 'openai', name: 'ChatGPT・OpenAI', keywords: ['ChatGPT', 'OpenAI', 'GPT-5', 'GPT-4o', '=Codex', '=Sora'] },
      { id: 'gemini', name: 'Gemini', keywords: ['=Gemini', 'NotebookLM', 'Google DeepMind'] },
      { id: 'copilot', name: 'Copilot', keywords: ['=Copilot', 'GitHub Copilot', 'Microsoft 365 Copilot'] },
      { id: 'agent', name: 'AIエージェント・MCP', keywords: ['AIエージェント', 'AI Agent', 'AI Agents', 'エージェント型AI', 'MCP', 'Model Context Protocol', 'Agentic', 'LangChain', 'LangGraph', 'RAG'] },
      { id: 'genai', name: '生成AI全般', keywords: ['生成AI', 'Generative AI', 'LLM', '大規模言語モデル', '画像生成', '対話型AI'] },
      { id: 'ml', name: '機械学習', keywords: ['機械学習', '深層学習', 'ディープラーニング', 'Machine Learning', 'PyTorch', 'TensorFlow', 'データサイエンス'] },
    ],
  },
  {
    id: 'security', name: 'セキュリティ', genres: [
      { id: 'vuln', name: '脆弱性', keywords: ['脆弱性', 'ゼロデイ', 'セキュリティ更新', 'Vulnerability', 'Vulnerabilities', 'Zero-day', 'CVE', 'JVN'] },
      { id: 'incident', name: '攻撃・情報漏えい', keywords: ['情報漏えい', '情報漏洩', '個人情報流出', '不正アクセス', 'サイバー攻撃', 'ランサムウェア', 'ランサム', 'マルウェア', 'フィッシング', 'Ransomware', 'Malware', 'Phishing'] },
      { id: 'auth', name: '認証・ID管理', keywords: ['パスキー', '多要素認証', '二要素認証', 'Passkey', 'OAuth', 'OpenID Connect', 'SAML', 'MFA', 'ゼロトラスト', 'Zero Trust'] },
      { id: 'sec-general', name: 'セキュリティ全般', keywords: ['サイバーセキュリティ', '情報セキュリティ', 'セキュリティ対策', 'セキュリティ', 'Cybersecurity'] },
    ],
  },
  {
    id: 'dev', name: '開発', genres: [
      { id: 'jsts', name: 'JavaScript・TypeScript', keywords: ['JavaScript', 'TypeScript', 'Node.js', 'Deno', '=Bun'] },
      { id: 'frontend', name: '画面づくり', keywords: ['=React', 'Next.js', 'Vue.js', 'Nuxt', 'Svelte', '=Angular', 'CSS', 'フロントエンド', 'Tailwind'] },
      { id: 'python', name: 'Python', keywords: ['Python', 'Django', 'FastAPI', 'pandas'] },
      { id: 'java', name: 'Java・Kotlin', keywords: ['Java', 'Kotlin', 'Spring Boot', 'JDK'] },
      { id: 'dotnet', name: 'C#・.NET', keywords: ['C#', '.NET', 'ASP.NET', 'Visual Studio'] },
      { id: 'gorust', name: 'Go・Rust', keywords: ['Golang', 'Go言語', '=Rust'] },
      { id: 'phpruby', name: 'PHP・Ruby', keywords: ['PHP', 'Laravel', '=Ruby', 'Rails'] },
      { id: 'mobile-dev', name: 'スマホアプリ開発', keywords: ['Flutter', 'SwiftUI', '=Swift', 'React Native', 'Jetpack Compose', 'Xcode'] },
      { id: 'git', name: 'GitHub・CI/CD', keywords: ['GitHub', 'GitLab', 'CI/CD', 'GitHub Actions'] },
    ],
  },
  {
    id: 'infra', name: 'インフラ', genres: [
      { id: 'k8s', name: 'Docker・Kubernetes', keywords: ['Docker', 'Kubernetes', 'k8s', 'Podman', 'Helm', 'EKS', 'AKS', 'GKE'] },
      { id: 'iac', name: 'Terraform・構成管理', keywords: ['Terraform', 'OpenTofu', 'Ansible', 'Pulumi', 'CloudFormation', 'Bicep', 'AWS CDK', 'IaC'] },
      { id: 'linux', name: 'Linux', keywords: ['Linux', 'Ubuntu', 'RHEL', 'Red Hat', 'Debian', 'AlmaLinux'] },
      { id: 'db', name: 'データベース', keywords: ['データベース', 'PostgreSQL', 'MySQL', 'Oracle Database', 'SQL Server', 'MongoDB', 'Redis', 'Snowflake', 'DynamoDB', 'Aurora'] },
      { id: 'network', name: 'ネットワーク', keywords: ['ネットワーク機器', '通信障害', 'Cisco', 'VPN', 'Wi-Fi', 'DNS', 'BGP'] },
    ],
  },
  {
    id: 'device', name: 'スマホ・PC', genres: [
      { id: 'apple', name: 'iPhone・Apple', keywords: ['iPhone', 'iPad', 'iOS', 'macOS', '=Apple', 'Apple Watch', 'MacBook', 'アップル'] },
      { id: 'android', name: 'Android', keywords: ['Android', '=Pixel', 'Galaxy', 'Xperia'] },
      { id: 'windows', name: 'Windows', keywords: ['Windows', 'Windows 11', 'Microsoft 365', 'Surface'] },
      { id: 'chip', name: '半導体', keywords: ['半導体', 'NVIDIA', 'エヌビディア', 'GPU', 'TSMC', 'ラピダス', '=Intel', 'AMD'] },
    ],
  },
];
