# Studio and market export checks / 工作室与跨境版本验证

## Sign-in and workspace switching / 登录与工作区切换

On a separate local server with an in-memory account database, we wrote a guest draft, created a local account and wrote a different draft. Signing out restored the guest draft. A wrong password showed an error. Signing in again and refreshing restored the account draft. We checked the English and Chinese dialogs. Google sign-in still needs a Web client ID for a live check.

在独立测试服务上用内存数据库注册本机账号，分别写入访客草稿和账号草稿。退出后恢复了访客草稿，输错密码时出现错误提示。重新登录并刷新后仍能看到账号草稿。已检查中英文登录窗口。Google 登录还需要 Web 客户端 ID 才能实测。

## Campaign board and assistant / 创作卡片与右侧对话

We opened the FIZZ sample, changed the lead feature in chat and selected First reaction. We edited shot 1 on the board, changed shot 2 from the assistant and compared all four fields. Only shot 2 changed. Switching to Auto chat, reloading and reopening Cards retained both edits. A separate Travel Mug brief entered in chat showed two features and no photos. The sample images stayed out of that brief. The final quote showed 20 test credits. We closed it without confirming.

使用 FIZZ 示例时，我们在对话里调整了主推卖点并选择「第一反应」。手动改完第 1 镜后，从对话改写第 2 镜。逐条对照确认只有第 2 镜变化。切回自动对话、刷新、重新打开卡片，两处修改均保留。另行输入旅行杯的资料后，卡片展示了两条卖点，没有混入示例图片。交接报价为 20 测试积分，本次未确认执行。

## Guided cards and chat / 卡片与对话

In a separate local workspace, we loaded the Riff sample, chose Mini-drama and Seedance 2.5 at 1080p for 10 seconds, edited the second shot, switched to Auto chat and reloaded. Returning to the cards retained the edit and settings. The receipt confirmed four shots, two photo references and the chosen preset. Confirmation reduced the test balance from 100 to 80. No video was rendered.

A local test endpoint advertised two fictional chat model IDs. Choosing the second one and Storytelling sent that ID and the story skill to the endpoint. No external text provider was used. Automated tests cover the eight skill openings and all 18 preset combinations.

独立测试工作区使用耳机示例，选择迷你短剧和 Seedance 2.5（1080p、10 秒）。编辑第二个镜头后切换到对话并刷新，回到卡片后仍保留文案和参数。确认交接后，回执核对了四个镜头、两张图片的引用和指定参数，测试余额从 100 变为 80。未生成视频。

对话模型测试使用本机模拟接口和两个虚构的模型编号，核对第二个模型及故事策略能随请求传递。未调用外部服务。自动化测试覆盖八种创作技能和 18 组视频预设参数。

## Amazon listing import / 亚马逊商品链接

We pasted the US listing [B0F44PWZGD](https://www.amazon.com/dp/B0F44PWZGD/) into a blank form and selected **Extract → Generate video → Download MP4**. The browser imported the full Amazon Alexa Tablet 8 title, eight highlights and eight usable images. The four shots showed the product, battery life, display and casing. FFprobe decoded 480 frames of silent H.264 video at 1920 × 1080 and 24 fps over 20 seconds. The other storefronts were tested with fixtures. Live listings and their availability can change.

从空白表单粘贴 [B0F44PWZGD](https://www.amazon.com/dp/B0F44PWZGD/)，点击 **Extract → Generate video → Download MP4**。本次美国站实测读到 Amazon Alexa Tablet 8 的完整标题、8 条卖点和 8 张可解码商品图。没有手填资料。成片选用 4 张图片，依次展示商品、续航、屏幕和机身。FFprobe 实际解码 480 帧，H.264、1920 × 1080、24 fps、20 秒、无声。其他站点用合成页面检查，未做同样的在线实测。

## Manual editing / 手动剪辑

The same fictional Riff headphones were exported in two formats. FFprobe counted decoded frames in each silent H.264 file. The two illustrative prices were supplied independently.

同一款虚构的 Riff 耳机在浏览器中分别导出为两支 H.264 静音短片。用 FFprobe 解码视频流并逐帧计数。价格仅作流程测试，两个站点分别填写，不按汇率估算。

| Market / 市场 | Channel / 渠道 | Opening / 版本 | Pixels / 分辨率 | fps | Length / 时长 | Frames / 帧数 |
| --- | --- | --- | --- | ---: | ---: | ---: |
| US · en-US | TikTok Shop | A · Hook | 1080 × 1920 | 24 | 15 s | 360 |
| Japan · ja-JP | Amazon | B · Details | 1920 × 1080 | 24 | 20 s | 480 |

1. Choose the Riff headphones, US and TikTok Shop. Enter 65.90 and export cut A at 1080.
2. Return to Market versions, switch to Japan and Amazon, confirm the yen field is empty, enter 8900 and export cut B at 1080.
3. Check each version’s SRT and copy sheet in Delivery.

1. 在创作首页保留 Riff，选择美国和 TikTok Shop。在本地化方案里填入 65.90，生成分镜，选择 A 版导出 1080 档。
2. 返回多市场对照，选择日本和 Amazon。确认日元售价为空，填入 8900。进入剪辑，选择 B 版，导出 1080 档。
3. 在交付中心查看两版字幕和刊登文案，核对两种币种与各自版本匹配。

```sh
ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=codec_name,width,height,r_frame_rate,duration,nb_read_frames -of csv=p=0 sample.mp4
```

`npm test` checks project data and storyboards for 80 combinations of five products, four markets and four channels. Only the two exports above were rendered for this comparison. Provider tests use local stand-ins.

`npm test` 验证 5 款商品、4 个市场和 4 个渠道的 80 种组合。矩阵检查项目数据及分镜，实际导出的视频见上表。模型接口使用模拟响应。
