[![English](https://img.shields.io/badge/English-353E46?style=flat-square)](README.md) [![简体中文](https://img.shields.io/badge/简体中文-15594D?style=flat-square)](README.zh-CN.md)

# Pitchwick

![Node.js](https://img.shields.io/badge/Node.js-22.13%2B-275848?style=flat-square) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white) ![React](https://img.shields.io/badge/React-20292F?style=flat-square&logo=react) ![SQLite](https://img.shields.io/badge/SQLite-1B546E?style=flat-square&logo=sqlite) ![WebCodecs](https://img.shields.io/badge/WebCodecs-H.264-575D96?style=flat-square)

**为同一款商品，找到适合不同市场的卖点。** Pitchwick 是给跨境卖家用的内容工作台。从一条商品链接或几张图片开始，你可以对照各市场的开场文案，编排四个镜头，再按渠道剪出商品短片。

[快速开始](#快速开始) · [操作指南](docs/guide.zh-CN.md) · [界面设计](DESIGN.md) · [工具接口](docs/tools-api.md) · [导出实测](docs/verification.md)

![Pitchwick 跨境首页，展示四个市场的商品示例和四种发布渠道](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/home-zh.png)

## 同一副红色耳机，四种开场

视频的头两秒让用户看什么？可以让一副红耳机从全黑穿搭里跳出来，也可以把镜头放在阴天的双层巴士上，让红色给通勤添点亮色。

打开 **首页**，选择 **Riff 红色无线耳机**，点击 **查看当地方案**。下面是内置示例。切换市场时，商品规格保持一致，开场、场景和发布文案各有侧重。各站点独立填写售价，不自动换汇。

| 市场 | 当地开场文案 | 第一镜怎么拍 |
| --- | --- | --- |
| 美国 · USD | All black outfit? Add red. | 一身黑的穿搭，戴上红耳机的瞬间形成反差 |
| 日本 · JPY | 今日の差し色は、耳もとに。 | 通勤电车里，耳边一点红成为穿搭亮点 |
| 英国 · GBP | A bit of red for a grey morning. | 双层巴士靠窗座位，阴天街景衬出耳机的红 |
| 墨西哥 · MXN | ¿Qué rola va primero? | 上学路上按下播放键，引出今天的第一首歌 |

![多市场对照，四种开场、独立币种和各站点的渠道文案](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/markets-zh.png)

| 目标市场与币种 | 发布渠道与画幅 |
| --- | --- |
| ![选择目标市场和币种](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/market-picker-zh.png) | ![选择发布渠道和画幅](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/channel-picker-zh.png) |

## 快速开始

需要 Node.js 22.13 或更高版本。导出 MP4 建议使用支持 WebCodecs H.264 编码的桌面浏览器。体验内置示例无需配置模型密钥。

```sh
git clone https://github.com/liaowu-alex/pitchwick.git
cd pitchwick
npm ci
npm run build
npm start
```

打开 [Pitchwick 中文界面](http://127.0.0.1:4173/?lang=zh)，点击 **继续以访客身份使用**。想先拿一版初稿就用 **自动对话**，想边看边改就用 **四步卡片**。使用自己的商品时，可以粘贴亚马逊美国、日本、英国或墨西哥站的公开商品链接。遇到页面验证时，可手动填写商品资料并上传图片。

## 从商品图到四个镜头

打开 **四步卡片**，中间查看提取结果，右侧继续对话。以 FIZZ 血橙气泡水为例，点击 **使用这个示例**，发送「请突出第二个卖点」，就能把主推卖点从血橙风味切换为细腻气泡。

![商品概览卡片，左侧展示商品图和卖点，右侧保留对话](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/cards-zh.png)

| 在对话中调整主卖点 | 查看创作策略和镜头顺序 |
| --- | --- |
| ![通过对话选中第二个卖点](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/conversation-zh.png) | ![技能和镜头安排](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/skills-zh.png) |

1. **商品概览**　核对图片、商品名和卖点，确认每个描述都有商品资料支持。
2. **创作策略**　选择创作技能、发布渠道和视频预设，检查每一镜准备讲什么。
3. **分镜脚本**　直接编辑台词，或在右侧对话里指定只改某一镜。
4. **核对方案**　核对四镜内容、时长和参数，确认测试前可先查看工具请求 JSON。

![四镜分镜与右侧对话，只修改了第二镜的文案](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/storyboard-zh.png)

点击输入框里的 **自动**，商品、草稿和对话记录都会保留。下图展示同一条指令在改稿前后的区别，其余三镜保持不变。界面使用中文，面向美国市场的文案仍然是英文。

> 把第2个镜头改成 Tiny bubbles. Big citrus flavor.

![自动对话中可直接对照两版分镜](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/auto-chat-zh.png)

| 新建自动对话 | 复核四镜和交接参数 |
| --- | --- |
| ![新建对话与输入框内的模式切换](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/studio-zh.png) | ![核对分镜和交接参数](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/review-zh.png) |

## 能导出什么

**本地剪辑**　在 **多市场对照** 里点 **生成分镜，进入剪辑**。你可以同步对比三种开场，调整取景，锁定已确认的镜头。**交付中心** 可以用商品静态图、运镜和画面文字导出无声 H.264 MP4，也能导出 SRT 字幕、渠道文案、分镜和完整的 `.pitchwick.json` 项目备份。

![剪辑台里同步对比同一款耳机的三种开场](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/compare-zh.png)

| 调整单个镜头 | 导出成片与渠道文案 |
| --- | --- |
| ![剪辑台、时间线和镜头设置](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/editor-zh.png) | ![交付中心的成片与渠道文案](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/delivery-zh.png) |

**视频工具接口**　在卡片或自动对话里点击 **查看交接报价** 可以预览工具请求。确认后扣除 20 个测试积分，返回本地任务回执。这里列出的模型是请求参数预设，当前不会调用外部视频服务，也不产生真实视频生成费用。需要本地化或改写时，可另行配置兼容 OpenAI 接口的文字模型。

| 选择对话模型和视频预设 | 查看工具请求和测试报价 |
| --- | --- |
| ![视频模型预设和对话规划方式](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/models-zh.png) | ![视频任务交接与测试确认](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/handoff-zh.png) |

| 工具箱与测试费用 | 测试积分与流水 |
| --- | --- |
| ![工具箱和测试积分](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/tools-zh.png) | ![积分余额与流水](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/credits-zh.png) |

## 管理商品和版本

从商品素材库里挑选商品，套用适合渠道的灵感模板。进入剪辑后会保存独立的项目版本，方便以后按站点或渠道找回。

| 商品素材库 | 灵感模板 |
| --- | --- |
| ![商品素材库](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/library-zh.png) | ![灵感模板](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/templates-zh.png) |

![我的项目](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/projects-zh.png)

## 账号与数据

点右上角 **登录 → 创建账号**，即可使用独立的本机工作区。点 **用户名 → 退出登录** 可返回访客草稿。项目和对话保存在当前浏览器的当前站点下，换浏览器或端口前请先导出备份。Google 登录需要配置 Web 客户端 ID。单文件离线版仅支持访客。

| 登录 | 创建本机账号 |
| --- | --- |
| ![登录](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/sign-in-zh.png) | ![创建本机账号](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/register-zh.png) |

| 我的账号与退出入口 | 移动端四步卡片 |
| --- | --- |
| ![查看账号和退出登录](https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/my-account-zh.png) | <img src="https://cdn.jsdelivr.net/gh/liaowu-alex/pitchwick@3e852c87ea29b106100f7ebe95111e309a0d5edf/docs/images/cards-mobile-zh.png" width="220" alt="移动端卡片与对话框"> |

## 开发与配置

运行 `npm test` 检查分镜规划、商品导入、存储、登录会话、工具和界面设计规则。运行 `npm run portable` 可生成离线剪辑版 `dist/Pitchwick.html`。模型密钥只填在本机 `.env` 中。详见[配置指南](docs/guide.zh-CN.md)、[环境变量示例](.env.example)、[分镜格式](docs/storyboard.md#中文)和[第三方许可](public/licenses/)。
