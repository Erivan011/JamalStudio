import {z} from 'zod';
import {postKey,type ChannelSnapshot} from './channels';
const metric=z.number().finite().nonnegative().nullable();
export const dailyObservation=z.object({network:z.enum(['Instagram','TikTok','Kick','Twitch','YouTube']),day:z.string().date(),checkedAt:z.string().datetime(),sourceAsOf:z.string().datetime().nullable(),followers:metric,views:metric,measuredPosts:z.number().int().nonnegative(),posts:z.number().int().nonnegative()});
export type DailyObservation=z.infer<typeof dailyObservation>;
export function evidenceFor(network:string,current:ChannelSnapshot[],lastGood:ChannelSnapshot[]){
 const attempt=current.find(s=>s.network===network);
 const evidence=attempt?.status==='available'?attempt:lastGood.find(s=>s.network===network&&s.status==='available');
 return {attempt,evidence,historical:Boolean(evidence&&evidence!==attempt)};
}
export function summarizeChannels(evidence:ChannelSnapshot[]){
 const totals=evidence.filter(s=>s.followers!==null);
 const posts=evidence.flatMap(s=>s.posts.map(p=>({...p,network:s.network})));
 // A publication is counted once, even if the source repeats a URL.
 const indexed=new Map<string,typeof posts[number]>();
 for(const post of posts){const key=post.network+' '+postKey(post.url),previous=indexed.get(key);if(!previous||post.views!==null||previous.views===null)indexed.set(key,post)}
 const unique=[...indexed.values()];
 const measured=unique.filter(p=>p.views!==null);
 return {followers:totals.length?totals.reduce((n,s)=>n+s.followers!,0):null,followerSources:totals.length,
  views:measured.length?measured.reduce((n,p)=>n+p.views!,0):null,measuredPosts:measured.length,
  posts:unique.length,ranking:measured.sort((a,b)=>b.views!-a.views!).slice(0,5)};
}
