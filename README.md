# 山海经 · 万鲲劫

**[▶ 免费在线试玩](https://kaliyahmoor728-blip.github.io/wankunjie/game/)**　·　[下载源码与原画](https://github.com/kaliyahmoor728-blip/wankunjie/archive/refs/heads/main.zip)　·　[素材署名](game/CREDITS.txt)

[![山海经 · 万鲲劫，点击进入游戏](screenshots/title.jpg)](https://kaliyahmoor728-blip.github.io/wankunjie/game/)

**开局一颗蛋，进化全靠吞。** 刚破壳时，浅滩东北的灭世尸鲲一口就能吞下你。先从虾群里攒够经验，猎杀领主，抢到一对霜翎或一枚妖丹。等你长成太虚神鲲，再回去找它。

这是一款用中文描述玩法、由 AI 辅助制作的单人网页动作 RPG。电脑和手机都能玩，无需账号。进度保存在当前浏览器，清除站点数据、切换设备或改用离线版后存档不会自动同步。

## 从灵须到太虚神鲲

| 初生灵须 | 终阶神鲲 |
| --- | --- |
| ![灵须](screenshots/stage0.jpg) | ![太虚神鲲](screenshots/stage5.jpg) |

同一片海域、同一镜头比例，六阶形态的体长从 54 增至 744。日常捕猎提升属性，真正长大的时刻留给五次手动进化。六阶形态依次为灵须、玄鳞、噬骨鲨、苍龙鲲、焚天魔鲲、太虚神鲲。

| 捕猎吞噬 | 器官构筑 |
| --- | --- |
| ![捕猎](screenshots/hunt.jpg) | ![器官预览](screenshots/build.jpg) |
| **血脉进化** | **决战尸鲲** |
| ![进化](screenshots/transform.jpg) | ![首领战](screenshots/boss.jpg) |

[手机画面](screenshots/late-phone.jpg) · 以上为浏览器实机截图，后期场景使用已成长角色，体型对比隐藏了界面。

## 第一次下海

点击「破壳入世」，靠近绿名猎物即可吞噬。小地图上的碧点是鱼群，金点是领主，红点是尸鲲。敌人锁定红圈时冲出攻击范围。死亡后保留成长，回到浅滩。

| 操作 | 键盘 | 鼠标或触屏 |
| --- | --- | --- |
| 移动 | WASD 或方向键 | 点击目的地或在空白处拖动 |
| 冲刺 | 空格 | 右下角冲刺 |
| 查看或更换器官 | B | 左下角器官 |
| 手动进化 | E | 4、9、14、20、26 级点击金色按钮 |
| 暂停与声音 | Esc | 右上角暂停 |

每件器官有品质和随机词条。选中备选器官可以预览外观与属性，点击「保存构筑」或「确认进化」生效。两种翅膀只能选一种。想追着领主打，可以试试破军角和灵眼。喜欢冲进鱼群，可以试试毒棘和焰尾。

## 器官联动

| 组合 | 实际效果 |
|---|---|
| 破军角 ＋ 灵眼 | 冲撞必暴，暴击缩短冲刺冷却 |
| 血翼 ＋ 灵眼 | 暴击时吸血翻倍，缩短下一击间隔 |
| 霜翎 ＋ 破军角 | 冲刺冻结周围普通猎物，尸鲲受减速 |
| 玄甲 ＋ 毒棘 | 受击时反伤，对周围猎物施毒 |
| 毒棘 ＋ 焰尾 | 中毒目标死亡时范围爆发 |
| 焰尾 ＋ 妖丹 | 增大直吞范围，直吞经验增加 35% |
| 霜翎 ＋ 毒棘 | 减速目标承受双倍毒伤 |
| 玄甲 ＋ 妖丹 | 吞噬溢出治疗变成最多 25% 最大生命的护盾 |

## 本地运行与打包

下载 ZIP 并解压，直接用 Edge 或 Chrome 打开 [game/index.html](game/index.html)。无需安装运行库。也可在仓库根目录运行以下命令，用浏览器访问 [本地游戏](http://localhost:8000/game/)。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

- [game/game.js](game/game.js) 包含战斗、进化、渲染与操作，[game/style.css](game/style.css) 控制界面。
- [art](art/) 保留 8 张生成原画，[game/assets](game/assets/) 包含 45 张运行贴图。仅在更换原画后才需安装 Pillow、NumPy、opencv-python 并运行 `python atlas.py`。
- [game/audio](game/audio/) 包含 13 段音频。运行 `python pack.py` 会重建 `game/sound.js`、单文件离线版 `万鲲劫.html` 和静态包 `wankunjie-toy.zip`。打包脚本只使用 Python 3 标准库。
- GitHub Pages 以 main 分支根目录为发布源，首页自动进入 `game/`。

## 开源许可与素材

程序源码、脚本与文字文档采用 [MIT 许可证](LICENSE)。游戏原画由 AI 生成，贴图、封面和截图来自本项目，可随本游戏及其修改版一同使用和分发。美术素材不纳入代码的 MIT 许可。

音乐来自 PeriTune（Sei Mutsuki）的 [Wuxia2 及古筝琵琶版](https://peritune.com/blog/2018/10/13/wuxia2/)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，已做节选、淡入淡出、声道与响度处理及转码。11 段 Freesound 音效采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。这些许可同样适用于 sound.js 和离线版内嵌的对应音频。再分发时请保留[作者、原始链接、许可及改动清单](game/CREDITS.txt)。
