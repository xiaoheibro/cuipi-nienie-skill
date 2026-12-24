# 出图提示词模板

每款 3 张，都要**正方形、1024×1024、正上方往下拍、光线平**。把【】里的换成这一款的东西。英文模板给能直接生图的 AI；中文模板给豆包、即梦这类工具，用户可以直接复制。

三条都要守：

- 光线要平：不要强反光，不要影子。高光和影子由网页实时算，图里带了会显得假。
- 外皮图的背景是**一种纯色**，和东西的颜色差得远：深色东西用浅灰，白色、浅色东西用中灰或深灰。网页靠它自动找轮廓。
- 不要品牌标志、文字、水印，不要别人的卡通形象。
- 图要铺满、不透明。生成工具给了透明底或四角发黑的图，就重出，或把中间那块裁出来用。

## 单颗

**1. 外皮 `名字_skin.png`**：一整颗

> Photorealistic macro food photo, strict top-down orthographic view of ONE whole 【fresh ripe apple】, perfectly centred, filling 92% of the square frame, complete outline visible. Real surface: 【glossy red skin with yellow streaks, tiny pale dots, a few small scars, short stem in the upper left】, uneven natural colour, not plastic. Very soft flat shadowless light, no strong highlights, no cast shadow. Plain flat 【light grey】 background. No text, no logo, no hands.

> 写实微距食物照片，从正上方垂直往下拍，【一整个新鲜红苹果】，放在画面正中间，占画面九成，轮廓完整。表面真实：【红色果皮带黄色条纹，有细小斑点和一点小疤，左上方有短果柄】，颜色自然不均匀，不像塑料。光线柔和均匀，没有强反光，没有影子。背景是纯【浅灰色】。不要文字、标志、手。正方形。

**2. 果肉 `名字_flesh.png`**：里面的样子，铺满画面

> Photorealistic macro texture, strict top-down, full-bleed square: the inside of 【a crushed apple, juicy pale cream flesh with torn fibres】, wet, uneven colour, real food. Soft flat diffuse light, few small highlights, no shadows. No skin, no outline, no background visible, no text.

> 写实微距纹理，正上方拍摄，铺满整个正方形画面：【压碎的苹果内部，浅奶黄色多汁果肉，有撕开的纤维】，湿润，颜色有深浅。光线柔和均匀，反光很少，没有影子。看不到果皮、轮廓和背景，没有文字。

**3. 流心 `名字_goo.png`**：会流出来的汁、酱、馅，铺满画面

> Photorealistic macro texture, strict top-down, full-bleed square: thick 【golden apple jam with small fruit bits】, viscous swirls and folds, semi-translucent, dense paste, not watery. Even flat diffuse light, minimal highlights. No container, no background, no text.

> 写实微距纹理，正上方拍摄，铺满整个正方形画面：浓稠的【金黄色苹果酱，带小块果肉】，有黏稠的旋纹和褶皱，半透明，很稠，不像水。光线均匀，反光很少。没有容器、背景和文字。

## 弯的、带角的（外形从图里来）

果肉、流心和上面一样。外皮图就是**一整个东西的正面**，网页会照着它抠轮廓、鼓起来，所以轮廓最要紧：

> Photorealistic macro food photo, strict top-down orthographic view of ONE whole 【butter croissant】, 【clearly curved crescent, two tips well separated with a wide open gap】, perfectly centred, filling 90% of the square frame, complete outline visible. Real surface: 【crisp flaky golden crust, visible rolled ridges】, uneven natural colour. Very soft flat shadowless light, no strong highlights, no cast shadow. Plain flat uniform 【blue-grey】 background. No text, no logo, no hands, no plate, no crumbs.

> 写实微距照片，从正上方垂直往下拍，【一整个黄油可颂】，【明显的弯月形，两个尖分得很开，中间空着】，放在正中间，占画面九成，轮廓完整。表面真实：【酥脆的金黄外皮，看得出一节一节】，颜色自然不均匀。光线柔和均匀，没有强反光，没有影子。背景是一种纯【蓝灰色】。不要文字、标志、手、盘子和碎屑。正方形。

- 只画一个，四周都要留一点空，不能碰到画面边。
- 胳膊、耳朵、尖角画得胖一点，彼此分开，中间露出背景。细腿、细尾巴会按不动。
- 背景色和东西差得远：黄的、棕的用蓝灰，红的、粉的用浅灰，白的用中灰。
- 小动物自己设计，提示词里写上 original generic design, not resembling any brand or cartoon character。

## 冰沙夹心

流心图换成碎冰：

> Photorealistic macro texture, strict top-down, full-bleed square: fine crushed ice slush, white and icy translucent, densely packed small wet ice granules, evenly spread, neutral cold white. Even flat diffuse light, no shadows. No fruit, no container, no text.

> 写实微距纹理，正上方拍摄，铺满整个正方形画面：细碎的冰沙，白色半透明，湿润的小冰粒挤在一起，分布均匀。光线均匀，没有影子。没有水果、容器和文字。

## 一袋多颗

果肉和流心同上，写成单独一颗的内里和碾碎后的果泥。果肉尽量从中心往外散开。外皮不一样。每颗会在袋里滚，外皮图案会绕着球面重复用，所以**果蒂、果柄、大块疤这种只该有一个的东西不要出现**，否则一颗上会冒出两三个。

**1. 外皮 `名字_skin.png`**：一张图里 2×2 放四颗，颜色有差别

> Photorealistic macro food photo, strict top-down orthographic view, a precise 2x2 grid of FOUR separate single 【fresh blueberries】, one centred in each quadrant, each perfectly round, each filling about 85% of its quadrant, not touching each other or the frame edge. Real surface: 【matte dusty blue bloom, fine speckles, evenly spread texture】. Colours differ slightly: 【one lighter blue, one deep navy, one purple-blue, one with a reddish patch】. Very soft flat even light, no strong highlights, no cast shadows. Plain flat 【light grey】 background, the same everywhere, no dividing lines. Side facing the camera shows skin only: no crown, no calyx, no stem, no leaf. No text, no logo.

> 写实微距食物照片，从正上方垂直往下拍，画面分成 2×2 四格，每格正中间放【一颗新鲜蓝莓】，一共四颗，每颗都是正圆，占这一格的八成五，互不挨着，也不碰画面边。表面真实：【一层雾蒙蒙的白霜，细小斑点，纹理均匀】。四颗颜色略有不同：【浅蓝、深蓝、紫蓝、带一点红】。光线柔和均匀，没有强反光，没有影子。背景是同一种纯【浅灰色】，没有分割线。朝上的一面只有果皮，看不到果蒂、果柄和叶子。不要文字和标志。正方形。

## 拿到图先看

- 四颗有没有挨在一起、被切掉、少一颗：有就重出。
- 一袋的外皮有没有果蒂、果柄：有就重出。
- 背景是不是一种纯色，有没有影子：有明显影子就重出。
- 外形从图里来的：东西是不是只有一个、四周有没有留空、该分开的地方有没有分开。
- 果肉、流心有没有露出盘子、边框：有就重出。
- 只能拿到一颗的图也行：把 `bag.variants` 改成 1，整袋都用这一颗，靠大小和深浅区分。
