# 出成品

在安装目录外运行，路径加引号。任选电脑上已有的一个入口。Windows 的 PowerShell 脚本和 macOS、Linux 的 sh 入口做网页时都能独立工作。

```sh
python "<skill>/scripts/build.py" --project "我的作品" --out "捏捏乐.html"
node "<skill>/scripts/build.mjs" --project "我的作品" --out "捏捏乐.html"
powershell -NoProfile -File "<skill>/scripts/build.ps1" -Project "我的作品" -Out "捏捏乐.html"
sh "<skill>/scripts/build.sh" --project "我的作品" --out "捏捏乐.html"
```

仅一张图也能用 `--image "正面.png" --name "毛绒水豚" --feel plush` 替代 `--project`。PowerShell 对应 `-Image`、`-Name`、`-Feel`。想反复修改或做多款优先保留配方。

加 `--with "yangmei,orange,egg,croissant,bear,slush"` 可任选现成的杨梅、橘子、咸鸭蛋、可颂、小熊软糖、蓝莓冰沙。PowerShell 用 `-With`。可单独用库存，也可以和项目一起用，项目同名款优先。

Python 入口优先，已有 FFmpeg 时会尝试压小不透明大图，原图保留。可选 `--bake` 用已有 Playwright 和无界面 Chromium 预计算轮廓，不具备时走网页内自动抠图。其余入口直接使用用户的图片，注意文件体积。平台包另见[平台说明](../docs/platforms.md)。
