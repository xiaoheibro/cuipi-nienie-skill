// 只在抬指后确认独立单击。任一移动超阈值、取消、长按和多指均放弃。
export function feed(input){
 const pending=new Map();let multi=false;
 return {
  down(id,x,y){if(pending.size)multi=true;pending.set(id,{x,y,t:performance.now(),moved:false})},
  move(id,x,y){const p=pending.get(id);if(p&&Math.hypot(x-p.x,y-p.y)>9)p.moved=true},
  up(id,x,y,cancel){
   const p=pending.get(id);pending.delete(id);
   if(!multi&&p&&!cancel&&!p.moved&&Math.hypot(x-p.x,y-p.y)<=9&&performance.now()-p.t<265)input.tap(x,y);
   if(!pending.size)multi=false;
  },
  cancel(){pending.clear();multi=false}
 };
}
