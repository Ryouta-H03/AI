// 本棚に並ぶ本。1冊が「AWSとAzureの似たサービス」1組。
// does: 何をするものか(クイズの問題文にもなるので、サービス名を書かない)
// diff: 覚えておきたいちがい  short: 背表紙の文字  near: 答えが紛らわしいため、選択肢に一緒に出さない本
// idは覚えた記録と結びつくので、あとから変えない。
export const SHELVES = [
  { id: 'compute', name: '動かす' },
  { id: 'storage', name: 'しまう' },
  { id: 'database', name: 'データベース' },
  { id: 'network', name: 'つなぐ' },
  { id: 'security', name: '守る' },
  { id: 'message', name: '受け渡す' },
  { id: 'data', name: '分析・AI' },
  { id: 'ops', name: '見張る・管理する' },
];

const book = (shelf, id, aws, azure, does, diff, extra = {}) => ({ shelf, id, aws, azure, does, diff, short: aws.replace(/^(Amazon|AWS) /, ''), near: [], ...extra });

export const BOOKS = [
  book('compute', 'vm', 'Amazon EC2', 'Azure Virtual Machines', '仮想サーバーを借りて、OSから自由に使う', '考え方はほぼ同じ。Azureの一時ディスクの中身は、VMの割り当てを解除すると消えます。'),
  book('compute', 'functions', 'AWS Lambda', 'Azure Functions', 'サーバーを用意せず、出来事をきっかけに短いプログラムを動かす', 'どちらも動いた分だけの支払いが基本。Azureには、状態を持つ長い処理をコードで書けるDurable Functionsもあります。'),
  book('compute', 'webapp', 'AWS Elastic Beanstalk', 'Azure App Service', 'コードを渡すだけで、WebアプリやAPIを公開する', 'Beanstalkは自分のアカウントにEC2などを組み立てる仕組み。App Serviceは、サーバーが見えない形で使います。', { near: ['static', 'containers'], short: 'Beanstalk' }),
  book('compute', 'k8s', 'Amazon EKS', 'Azure Kubernetes Service', '管理されたKubernetesで、多くのコンテナを動かす', 'Azureでは略してAKS。管理をさらに任せるAutomaticという形も選べます。'),
  book('compute', 'containers', 'Amazon ECS', 'Azure Container Apps', 'Kubernetesを自分で扱わずに、コンテナを動かす', 'ECSは動かす場所にEC2かFargateを選びます。Container Appsは最初からサーバーなしで、増減や通信の振り分けも込みです。', { near: ['webapp', 'k8s'] }),
  book('compute', 'registry', 'Amazon ECR', 'Azure Container Registry', 'コンテナのイメージを保管し、配る', '役割は同じ。Azureでは略してACRと呼びます。'),
  book('compute', 'autoscale', 'Amazon EC2 Auto Scaling', 'Virtual Machine Scale Sets', '混み具合に合わせて、仮想サーバーの台数を自動で増減する', 'Azureでは、仮想サーバーはScale Sets、WebアプリはApp Serviceの機能、と分かれています。', { near: ['vm'], short: 'Auto Scaling' }),
  book('compute', 'static', 'AWS Amplify Hosting', 'Azure Static Web Apps', 'Gitとつないで、画面だけのWebサイトを自動で公開する', 'Static Web Appsには、サーバーなしのAPIを一緒に載せる仕組みがあります。', { near: ['webapp'], short: 'Amplify' }),

  book('storage', 'object', 'Amazon S3', 'Azure Blob Storage', '画像やバックアップなどのファイルを、容量を気にせずまるごと保存する', 'S3はバケットに直接入れます。Azureは「ストレージアカウント」の中にコンテナを作って入れます。', { near: ['archive'] }),
  book('storage', 'disk', 'Amazon EBS', 'Azure Managed Disks', '仮想サーバーにつなぐディスク', 'Azureでは、OSを入れるディスクに使える種類が決まっています。Ultra DiskとPremium SSD v2は使えません。'),
  book('storage', 'files', 'Amazon EFS', 'Azure Files', '複数のサーバーから同時に開ける、共有フォルダー', 'EFSはNFSだけ。Azure FilesはNFSに加え、Windowsでおなじみの共有方式SMBも使えます。', { near: ['netapp'] }),
  book('storage', 'archive', 'Amazon S3 Glacier Deep Archive', 'Blob Storage アーカイブ層', 'めったに取り出さないデータを、とても安く長く保管する', 'どちらも取り出しに時間がかかり、最低180日の保管が前提です。すぐ読みたいなら、もう1段上の層を選びます。', { near: ['object'], short: 'Glacier' }),
  book('storage', 'netapp', 'Amazon FSx for NetApp ONTAP', 'Azure NetApp Files', 'NetAppの技術を使った、高性能な共有ストレージ', 'AWSのFSxには、NetApp以外にWindows用やLustre用もあります。', { near: ['files'], short: 'FSx ONTAP' }),

  book('database', 'rdb', 'Amazon RDS', 'Azure SQL Database', '表の形でデータを扱うデータベースを、管理を任せて使う', 'RDSは1つのサービスで複数の製品を選べます。Azureは製品ごとに別サービスで、MySQLやPostgreSQLには専用のものがあります。'),
  book('database', 'nosql', 'Amazon DynamoDB', 'Azure Cosmos DB', '決まった表の形にしばられず、大量の読み書きを速くさばく', 'どちらもパーティションキーで分散します。Cosmos DBは、MongoDBやCassandraなど複数の方式の窓口を選べます。'),
  book('database', 'cache', 'Amazon ElastiCache', 'Azure Managed Redis', 'よく使うデータをメモリに置いて、表示を速くする', '以前のAzure Cache for Redisは終了が決まっていて、Azure Managed Redisが後継です。'),

  book('network', 'vnet', 'Amazon VPC', 'Azure Virtual Network', 'クラウドの中に、自分専用のネットワークを作る', 'AWSのサブネットは1つのアベイラビリティーゾーンの中だけ。Azureのサブネットは、リージョン内の全ゾーンにまたがります。'),
  book('network', 'l7', 'Application Load Balancer', 'Azure Application Gateway', 'URLなどHTTPの中身を見て、アクセスを振り分ける', 'どちらもレイヤー7。Azureは名前に「Load Balancer」が付かないので注意。', { short: 'ALB' }),
  book('network', 'l4', 'Network Load Balancer', 'Azure Load Balancer', '通信の中身は見ずに、TCPやUDPを高速に振り分ける', 'どちらもレイヤー4。Azureで単に「Load Balancer」と言えばこちらです。', { short: 'NLB' }),
  book('network', 'cdn', 'Amazon CloudFront', 'Azure Front Door', '世界中の拠点から、利用者の近くでコンテンツを配る', 'Front Doorは配信に加え、複数リージョンへの振り分けも1つで担います。'),
  book('network', 'dns', 'Amazon Route 53', 'Azure DNS', 'ドメイン名をIPアドレスに変換する', 'Route 53は状況に応じた振り分けもできます。Azureでは、それは別サービスのTraffic Managerの役目です。'),
  book('network', 'sg', 'セキュリティグループ', 'ネットワーク セキュリティ グループ', '仮想サーバーに出入りする通信を、ルールで許可する', 'Azureではサブネットにも付けられ、許可だけでなく拒否も書けます。AWSで拒否を書くのはネットワークACLです。', { short: 'SG' }),
  book('network', 'dedicated', 'AWS Direct Connect', 'Azure ExpressRoute', '会社とクラウドを、インターネットを通らない専用線で結ぶ', '役割は同じ。どちらも、専用線というだけでは暗号化されるとは限りません。', { near: ['vpn', 'hub'] }),
  book('network', 'vpn', 'AWS Site-to-Site VPN', 'Azure VPN Gateway', '会社とクラウドを、インターネット上の暗号化した通り道で結ぶ', '専用線より早く安く始められます。Azureは選ぶゲートウェイの大きさで、速さの上限が変わります。', { near: ['dedicated', 'hub'], short: 'VPN' }),
  book('network', 'hub', 'AWS Transit Gateway', 'Azure Virtual WAN', '多くのネットワークを、1つの中継点に集めてつなぐ', 'ネットワーク同士を直接つなぐ「ピアリング」は、どちらも先の先までは届きません。数が増えたら中継点の出番です。', { near: ['vpn', 'dedicated'] }),
  book('network', 'bastion', 'Session Manager', 'Azure Bastion', '仮想サーバーに公開IPを付けずに、安全にログインする', 'Session ManagerはSystems Managerの機能の1つ。Bastionは、仮想ネットワークに置いて使うサービスです。'),

  book('security', 'access', 'AWS IAM', 'Azure RBAC', '誰が何をしてよいか、権限を決める', 'AWSはIAMだけで人と権限の両方を扱えます。Azureは、人の管理がEntra ID、リソースの権限がRBACと分かれています。', { near: ['sso'] }),
  book('security', 'sso', 'AWS IAM Identity Center', 'Microsoft Entra ID', '社員のIDをまとめ、1回のログインで使えるようにする', 'Entra IDの以前の名前はAzure Active Directory。Microsoft 365のログインにも使われています。', { near: ['access', 'customer'], short: 'Identity Center' }),
  book('security', 'customer', 'Amazon Cognito', 'Microsoft Entra External ID', '自分のアプリに、お客さん用の登録とログインを付ける', '社員用ではなく「アプリの利用者用」と覚えると区別できます。', { near: ['sso'] }),
  book('security', 'keys', 'AWS KMS', 'Azure Key Vault', '暗号化に使う鍵を、安全に作って管理する', 'Key Vaultは、パスワードなどの秘密情報や証明書も一緒に預かります。AWSでは、秘密情報はSecrets Managerの役目です。'),
  book('security', 'firewall', 'AWS Network Firewall', 'Azure Firewall', 'ネットワーク全体の出入り口に、管理されたファイアウォールを置く', 'Azure FirewallはBasic、Standard、Premiumの3段階から選びます。', { short: 'NW Firewall' }),
  book('security', 'ddos', 'AWS Shield', 'Azure DDoS Protection', '大量の通信を送りつけて止めようとする攻撃から守る', 'どちらも基本の守りは無料で付き、手厚い守りは有料です。'),
  book('security', 'posture', 'Amazon Inspector', 'Microsoft Defender for Cloud', 'サーバーなどに弱点がないか、自動で調べる', 'Inspectorは弱点探しが専門。Defender for Cloudは、設定の点検や攻撃の検知まで広く受け持ちます。'),

  book('message', 'queue', 'Amazon SQS', 'Azure Queue Storage', '処理の依頼を列に並べ、手が空いた側が順に受け取る', '順番の保証や重複の検出が必要なら、AzureではService Busのキューを選びます。', { near: ['pubsub'] }),
  book('message', 'pubsub', 'Amazon SNS', 'Azure Service Bus トピック', '1つのメッセージを、複数の受け取り手に同時に配る', 'SNSはメールやSMSも送れます。Service Busはアプリ同士の受け渡し用で、人への通知には別のサービスを使います。', { near: ['queue', 'event'] }),
  book('message', 'event', 'Amazon EventBridge', 'Azure Event Grid', '「ファイルが置かれた」などの出来事を、決めた相手に知らせる', '名前が似たEvent Hubsは、大量データを流し込むための別サービスです。', { near: ['pubsub'] }),
  book('message', 'stream', 'Amazon Kinesis Data Streams', 'Azure Event Hubs', 'センサーやログなど、流れ続ける大量のデータを受け止める', 'Event Hubsは、Kafka用のアプリからもつなげます。', { short: 'Kinesis' }),
  book('message', 'workflow', 'AWS Step Functions', 'Azure Logic Apps', '複数の処理を、順番や条件を決めて自動で進める', 'Logic Appsは画面で組み立て、外部サービスとの接続が豊富。コードで書きたいなら、AzureではDurable Functionsです。'),
  book('message', 'api', 'Amazon API Gateway', 'Azure API Management', 'APIの入り口を1つにまとめ、認証や回数制限をかける', 'API Managementには、APIを使う開発者向けの案内サイトを作る機能もあります。'),

  book('data', 'warehouse', 'Amazon Redshift', 'Fabric Data Warehouse', '大量のデータをためて、SQLで集計・分析する', 'FabricはMicrosoftの分析用サービスをまとめた製品。この倉庫機能はその一部です。'),
  book('data', 'etl', 'AWS Glue', 'Azure Data Factory', 'あちこちのデータを集め、使いやすい形に整えて運ぶ', 'Data Factoryは画面で流れを組み立てるのが中心。新しい世代として、Fabric版のData Factoryもあります。'),
  book('data', 'spark', 'Amazon EMR', 'Azure Databricks', 'Apache Sparkで、とても大きなデータを分散して処理する', 'Azure Databricksは、Databricks社の製品をAzure上で使えるようにしたものです。'),
  book('data', 'bi', 'AWS Quick Sight', 'Power BI', 'データをグラフやダッシュボードにして、みんなで見る', '以前の名前はAmazon QuickSight。Power BIはAzureの外でも広く使われています。', { short: 'Quick Sight' }),
  book('data', 'genai', 'Amazon Bedrock', 'Microsoft Foundry', '用意された生成AIモデルを選び、自分のアプリに組み込む', 'Foundryの以前の名前はAzure AI Foundry。どちらも、複数の会社のモデルから選べます。'),
  book('data', 'ml', 'Amazon SageMaker AI', 'Azure Machine Learning', '自分のデータで機械学習モデルを作り、育てて、公開する', '出来合いのモデルを使うならBedrockやFoundry、自分で作るならこちら、と分けると覚えやすいです。', { short: 'SageMaker AI' }),
  book('data', 'search', 'Amazon OpenSearch Service', 'Azure AI Search', 'たくさんの文書から、全文検索や意味の近さで探す', 'OpenSearchはログの分析にも使われます。AI Searchは文書検索向けで、ログ分析には別のサービスを使います。', { short: 'OpenSearch' }),
  book('data', 'ocr', 'Amazon Textract', 'Azure Document Intelligence', '書類の画像から、文字や表を読み取る', 'Document Intelligenceには、請求書やレシート用の準備済みモデルがあります。'),

  book('ops', 'monitor', 'Amazon CloudWatch', 'Azure Monitor', 'サーバーやアプリの数値とログを集め、異常を知らせる', 'アプリの動きを細かく追うのは、AWSではX-Ray、AzureではApplication Insightsです。'),
  book('ops', 'audit', 'AWS CloudTrail', 'Azure アクティビティ ログ', '誰がいつ、どのリソースを操作したかを記録する', '「調子を見る」のはCloudWatchやMonitor、「操作の証拠を残す」のはこちら、と区別します。'),
  book('ops', 'iac', 'AWS CloudFormation', 'Bicep', 'サーバーやネットワークの構成を、ファイルに書いて自動で作る', 'BicepはAzure Resource Managerのための書き方。JSONのテンプレートより短く書けます。', { short: 'CloudFormation' }),
  book('ops', 'policy', 'AWS Config', 'Azure Policy', 'リソースの設定が、会社のルールどおりか点検する', 'Configは設定の変化を記録して点検するもの。Azure Policyは、ルール違反の作成をその場で止めることもできます。'),
  book('ops', 'org', 'AWS Organizations', 'Azure 管理グループ', 'たくさんの契約をまとめ、共通のルールをかける', 'まとめる単位は、AWSでは「アカウント」、Azureでは「サブスクリプション」です。'),
  book('ops', 'advisor', 'AWS Trusted Advisor', 'Azure Advisor', '今の使い方を見て、節約や安全のための改善点を教えてくれる', 'Trusted Advisorの全項目を使うには、有料のサポート契約が必要。Azure Advisorは無料です。'),
  book('ops', 'cost', 'AWS Cost Explorer', 'Microsoft Cost Management', 'クラウドの利用料金を、グラフで見て分析する', 'AWSで予算を超えそうなときの通知は、AWS Budgetsの役目。Azureでは同じCost Managementの中にあります。'),
  book('ops', 'cicd', 'AWS CodePipeline', 'Azure Pipelines', 'コードの変更を、テストから公開まで自動で流す', 'Azure PipelinesはAzure DevOpsの一部。Azureでは、GitHub Actionsを使うことも多いです。'),
];
