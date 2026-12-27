Object.assign(STOCK,{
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
  hint:['按一颗，只碎这一颗','手指划过去，听一串脆响','两根手指把它们拢到中间挤']}
});
