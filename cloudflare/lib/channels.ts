import {z} from 'zod';
const number=z.number().finite().nonnegative().max(1e10).nullable();
export const channelSnapshot=z.object({
 network:z.enum(['Instagram','TikTok','Kick','Twitch','YouTube']),
 status:z.enum(['available','empty','error','not_connected']),
 source:z.string().min(1).max(80),checkedAt:z.string().datetime(),sourceAsOf:z.string().datetime().nullable(),
 message:z.string().max(500),followers:number,gained:number,lost:number,
 posts:z.array(z.object({url:z.string().url().max(1200),title:z.string().max(180),views:number,likes:number,comments:number,shares:number})).max(100),
}).strict().superRefine((s,ctx)=>{for(const p of s.posts){const u=new URL(p.url),host=u.hostname.replace(/^www\./,'');const expected={Instagram:'instagram.com',TikTok:'tiktok.com',Kick:'kick.com',Twitch:'twitch.tv',YouTube:'youtube.com'}[s.network];if(u.protocol!=='https:'||host!==expected||u.username||u.password)ctx.addIssue({code:z.ZodIssueCode.custom,message:'Link de publicação incompatível.'});}if(s.status!=='available'&&(s.posts.length||s.followers!==null||s.gained!==null||s.lost!==null))ctx.addIssue({code:z.ZodIssueCode.custom,message:'Fonte indisponível não pode confirmar números.'});});
export type ChannelSnapshot=z.infer<typeof channelSnapshot>;
export function ageLabel(value:string|null,now=Date.now()){if(!value)return 'Sem atualização confirmada';const minutes=Math.max(0,Math.floor((now-Date.parse(value))/60000));return minutes<1?'Agora':minutes<60?`Há ${minutes} min`:minutes<1440?`Há ${Math.floor(minutes/60)} h`:`Há ${Math.floor(minutes/1440)} dias`;}
export function postKey(value:string){try{const u=new URL(value);return u.hostname.replace(/^www\./,'')+u.pathname.replace(/\/$/,'');}catch{return '';}}
