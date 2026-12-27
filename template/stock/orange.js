Object.assign(STOCK,{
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
  hint:['点一下，听听橘子皮','按住别松，越用力裂得越多','拖着揉一揉，慢慢拉出橘子酱']}
});
