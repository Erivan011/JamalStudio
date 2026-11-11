import { z } from 'zod';
export const platforms = ['TikTok','Instagram','Kick'] as const;
export const origins = ['Não separado','Orgânico','Pago','Misto'] as const;
export const statuses = ['Ideia','Em edição','Pronto','Agendado','Publicado'] as const;
const nullableNumber = z.number().finite().min(0).max(1e10).nullable();
export const clipSchema = z.object({
 assetId:z.string().uuid().optional(),
 id:z.string().min(1).max(100), title:z.string().min(1).max(180), platform:z.enum(platforms),
 status:z.enum(statuses), origin:z.enum(origins), date:z.string().date(), time:z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$|^$/),
 url:z.string().max(1200).refine(v=>!v || /^https:\/\/(www\.)?(tiktok\.com|instagram\.com|kick\.com)\//.test(v),'Use um link HTTPS do TikTok, Instagram ou Kick.'),
 duration:nullableNumber, views:nullableNumber, likes:nullableNumber, comments:nullableNumber, shares:nullableNumber,
 followers:nullableNumber, avgWatch:nullableNumber, completion:nullableNumber.refine(v=>v===null || v<=100,'Conclusão deve estar entre 0 e 100%.'),
 spend:nullableNumber, notes:z.string().max(3000), hook:z.string().max(500), metricsAt:z.string().max(50),
}).strict();
export type Clip = z.infer<typeof clipSchema>;
export const stateSchema = z.object({clips:z.array(clipSchema).max(500), weeklyGoal:z.number().int().min(1).max(30)}).strict().superRefine((s,c)=>{
 if(new Set(s.clips.map(x=>x.id)).size!==s.clips.length)c.addIssue({code:z.ZodIssueCode.custom,message:'Há identificadores repetidos no arquivo.'});
});
export type State = z.infer<typeof stateSchema>;
export function engagement(c:Clip){return c.views && c.likes!==null && c.comments!==null && c.shares!==null ? (c.likes+c.comments+c.shares)/c.views*100 : null;}
export function conversion(c:Clip){return c.views && c.followers!==null? c.followers/c.views*100 : null;}
export function totals(clips:Clip[]){const measured=clips.filter(c=>c.status==='Publicado'&&c.views!==null);return {
 organic:measured.filter(c=>c.origin==='Orgânico').reduce((s,c)=>s+c.views!,0),
 paid:measured.filter(c=>c.origin==='Pago').reduce((s,c)=>s+c.views!,0),
 unseparated:measured.filter(c=>c.origin==='Misto'||c.origin==='Não separado').reduce((s,c)=>s+c.views!,0),
 followers:measured.reduce((s,c)=>s+(c.followers??0),0),
 organicCount:measured.filter(c=>c.origin==='Orgânico').length,
};}
