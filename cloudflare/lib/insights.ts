import type { Clip } from './model';
export function watchAverage(clips: Clip[]) {
 const measured=clips.filter(c=>c.status==='Publicado'&&c.avgWatch!==null&&c.views!==null&&c.views>0);
 const views=measured.reduce((sum,c)=>sum+c.views!,0);
 return views?measured.reduce((sum,c)=>sum+c.avgWatch!*c.views!,0)/views:null;
}
export function durationSummary(clips: Clip[]) {
 const values=clips.flatMap(c=>c.duration===null?[]:[c.duration]);
 return values.length?{count:values.length,min:Math.min(...values),max:Math.max(...values),average:values.reduce((a,b)=>a+b,0)/values.length}:null;
}
export function weekBounds(date: string) {
 const start=new Date(date+'T12:00:00Z');
 start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);
 const end=new Date(start);end.setUTCDate(end.getUTCDate()+6);
 return {start:start.toISOString().slice(0,10),end:end.toISOString().slice(0,10)};
}
