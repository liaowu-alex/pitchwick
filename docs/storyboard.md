# Offline storyboards / 离线分镜交换

[English](#english) · [简体中文](#中文)

## English

1. Arrange the images in your project. Even a single image works with the [one-cut example](storyboard.example.json).
2. Open **Local projects → Apply board** and select a UTF-8 JSON file. One direction updates the active cut. Three directions map to the three cuts in order. The optional `selected_direction_index` is zero-based. Omit it to retain the active cut.
3. Preview the edits, then use **Export → Shot list** to save all three cuts. This offline exchange transfers text and edit decisions without calling a service. Images are referenced by position. Load them in the same order in the receiving project. Save the full project separately to keep images, aspect ratio, styling and locks.

Each direction contains exactly four shots. Every shot needs a time range, motion, visual description and subtitle. Ranges start at zero and must connect without gaps or overlaps. Each shot lasts 1 to 8 seconds in half-second increments. Locked shots retain their original content and duration, shifting subsequent start times if necessary.

| Field | Rule |
| --- | --- |
| `time_range` | Examples include `0–2.5s` and `2.5-5s`. |
| `camera_movement` | Use `push`, `pull`, `left`, `right` or `still`. |
| `visual_description` | An optional one-based reference such as `@product1`, `@图1` or `@商品1` selects an image. Without one, the shot index cycles through the images from the beginning. |
| `shot_type` | Headline, up to 44 UTF-16 code units. If omitted, the description without the image reference becomes the headline. |
| `dialogue` | Subtitle, up to 80 UTF-16 code units. Either text field may be empty. |

Optional `direction_number` and `shot_number` start at 1 and must match array order. Direction names are labels only. Export stores just the image reference in the description and keeps both lines of copy separately. Invalid references, discontinuous ranges, unknown fields and files above 64 KiB cause the entire import to fail without changing the project.

## 中文

1. 在项目中按顺序放好图片。试用[单方向示例](storyboard.example.zh-CN.json)时，一张图也够用。
2. 进入「本地项目 → 套用分镜」，选择 UTF-8 JSON 文件。单方向只更新当前版本。三方向按项目中的版本顺序套用，选填的 `selected_direction_index` 从 0 开始。未指定时保留当前版本。
3. 预览后，在「导出 → 分镜清单」保存三版分镜。文件只交换镜头安排和文字，按位置引用当前素材，不调用服务。跨项目时先按相同顺序放好图片。要保留图片、画幅、样式和锁定状态，请另外保存完整项目。

每个方向必须正好有四个镜头。每个镜头都要填写时间、运镜、画面描述和副标题。时间从零开始，前后相接。每镜 1 至 8 秒，按 0.5 秒递增。已锁定镜头保留原有内容和时长，后续镜头的起点随之移动。

| 字段 | 规则 |
| --- | --- |
| `time_range` | 如 `0–2.5s`、`2.5-5s` 或 `5至8秒` |
| `camera_movement` | `push`、`pull`、`left`、`right`、`still`，也可写推近、拉远、左移、右移、固定 |
| `visual_description` | 可用一个编号指定图片，如 `@商品1`、`@图1` 或 `@product1`。从 1 开始。省略编号则从第一张开始按镜头序号循环取图。 |
| `shot_type` | 主标题，最多 44 个 UTF-16 码元。省略时采用去掉图片编号的画面描述。 |
| `dialogue` | 副标题，最多 80 个 UTF-16 码元。两行文案均可留空。 |

可选的 `direction_number` 和 `shot_number` 从 1 开始，必须与数组顺序一致。方向的 `name` 仅作说明。导出时，画面描述只存图片编号，标题和副标题分开保存。图片编号越界、时间断开、未知字段或文件超过 64 KiB 等情况会使整个文件无法套用，原项目保持不变。
