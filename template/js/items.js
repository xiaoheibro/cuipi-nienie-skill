/* 三款现成的。做新款不要改这个文件：在自己的作品文件夹里新建 items.js，照抄一段再改数字。
   每个数字什么意思见 references/params.md */
window.ITEMS={
 yangmei:{
  name:'一袋杨梅',
  // 有 bag 这一段就是“一袋多颗”。换蓝莓、葡萄、汤圆：改这里的数字 + 换三张图
  bag:{count:10,size:[.198,.246],                               // 几颗(最多 12)、最小和最大半径（袋子半宽约 .77）
       firm:.42,soft:.17,yield:[.10,.050],                      // 没碎时多硬、碎了多软、捏过多少开始留形（没碎/碎了）
       squash:1.60,burst:.16,                                   // 最多摊到原来几倍大、碎的瞬间摊开多少
       rubTime:[.012,.075],squeeze:[.05,.13],chainGap:.055,      // 拖过去压多久会碎(秒)、挤到多大力会碎、连碎最短间隔
       slip:3.0,roll:.85,                                       // 袋里滑不滑（越小越滑）、滚动幅度
       variants:4,cells:32,candy:[.50,.10,.12]},                // 外皮图里有几颗(4=2x2)、每颗壳裂成几片、碎壳透出的糖色
  shape:{ax:.21,ay:.21,taper:0,rot:0,height:.185},              // 平均半径、鼓多高
  shell:{thick:.012,cells:32,strength:.85,clusters:7,snapAt:.56,inner:[.74,.34,.37],rim:.034,uv:[1,1,0,0],bright:1.0,bump:.020,rough:.24,gloss:.50},
  flesh:{hold:.15,mul:[.80,.62,.66],add:[0,0,0],bump:.030},
  goo:{thick:.8,amount:560,tint:[1.35,.9,1.0],tint2:[1.4,1.2,1.25],wet:[.80,.30,.36],thin:[.92,.20,.27],strand:[.12,.01,.03]}, // thin 薄处透出的颜色、strand 拉丝颜色
  grain:'any',
  sound:{set:'e',pitch:.94},
  again:'再来一袋',
  hint:['按一颗，只碎这一颗','手指划过去，听一串脆响','两根手指把它们拢到中间挤']},
 orange:{
  name:'橘子',
  shape:{ax:.60,ay:.585,taper:0,rot:0,height:.40},             // 半宽、半高、一头大一头小(-.2~.2)、倾斜弧度、鼓多高
  shell:{thick:.026,cells:215,strength:1.0,clusters:26,         // 壳厚、碎片数、多难裂、先裂成几大块
         snapAt:.60,inner:[.80,.66,.42],rim:.027,               // 按到多大力突然塌(.5~.7)、断面颜色、断面宽
         uv:[.482,.482,.499,.502],bright:1,bump:.030,rough:.40,gloss:.40}, // 外皮图对位、亮度、凹凸、粗糙、光泽
  flesh:{hold:.155,mul:[1.08,1.42,1.7],add:[.05,.035,.01],bump:.028},       // hold 越大松手弹回越多；果肉调色、凹凸
  goo:{thick:.8,amount:270,tint:[.88,.50,.42],tint2:[1.05,1.25,1.5],wet:[1,.72,.42]}, // 稠度、总量、颜色、花纹色、沾湿色
  grain:'any',                                                  // 压扁时往哪边摊得远：any 随机 / wide 横向
  sound:{set:'o',pitch:1},                                      // o 厚一点的脆、e 薄脆；pitch 调高低
  hint:['点一下，听听橘子皮','按住别松，越用力裂得越多','拖着揉一揉，慢慢拉出橘子酱']},
 egg:{
  name:'咸鸭蛋',
  shape:{ax:.505,ay:.66,taper:-.13,rot:-.30,height:.38},
  shell:{thick:.022,cells:235,strength:.9,clusters:26,snapAt:.56,inner:[.70,.72,.65],rim:.013,
         uv:[.44,.44,.5,.5],bright:.8,bump:.010,rough:.52,gloss:.20},
  flesh:{hold:.25,mul:[1,1,1],add:[0,0,0],bump:.022},
  goo:{thick:1.0,amount:300,tint:[1,1,1],tint2:[1.05,1.35,1.4],wet:[1,.66,.36]},
  grain:'wide',
  sound:{set:'e',pitch:1},
  hint:['点一下，先敲开青壳','两根手指往中间挤，挤出蛋黄','拖着揉一揉，慢慢拉出流油蛋黄']}
};
