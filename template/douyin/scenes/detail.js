// 详情页才把长按、拖动和双指交给软体。
export function detail(input){
 const points=new Map();
 return {
  down(id,x,y){if(points.size<2)points.set(id,{x,y,active:input.down(id,x,y)})},
  move(id,x,y){
   const a=points.get(id);if(!a)return;
   if(a.active)input.move(id,x,y);else if(!input.button(a.x,a.y))a.active=input.down(id,x,y);
  },
  up(id,x,y,cancel){
   const a=points.get(id);if(!a)return;
   points.delete(id);
   if(a.active)input.up(id,cancel);
   else if(!cancel&&input.button(x,y)&&input.button(x,y)===input.button(a.x,a.y)&&Math.hypot(a.x-x,a.y-y)<10)input.tap(x,y);
  },
  cancel(){for(const [id,p] of points)if(p.active)input.up(id,true);points.clear()}
 };
}
