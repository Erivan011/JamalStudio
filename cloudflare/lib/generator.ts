import {env} from 'cloudflare:workers';
import {z} from 'zod';
export const uuid=z.string().uuid();
export const vod=z.string().trim().transform(v=>v.split('?')[0].replace(/\/+$/,'')).pipe(z.string().regex(/^https:\/\/kick\.com\/jama1bieber\/videos\/[a-f0-9-]{36}$/i,'Use a URL de uma gravação do canal jama1bieber.'));
export const jobOptions=z.object({
 maxClips:z.number().int().min(1).max(30),
 preRoll:z.number().min(2).max(35),
 postRoll:z.number().min(1).max(10),
 format:z.enum(['vertical','horizontal']).optional(),
 quality:z.enum(['1080p','720p']).optional(),
}).strict();
export const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export function db(){if(!env.DB)throw Error('Armazenamento indisponível.');return env.DB;}
export async function body(request:Request){if(Number(request.headers.get('content-length')||0)>20000)throw Error('Solicitação muito grande.');const text=await request.text();if(text.length>20000)throw Error('Solicitação muito grande.');return JSON.parse(text);}
export function sameOrigin(request:Request){return request.headers.get('origin')===new URL(request.url).origin;}
export async function hash(token:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');}
export function secret(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');}
export type Device={id:string;owner:string;name:string;expires_at:number};
export async function worker(request:Request):Promise<Device|null>{const token=request.headers.get('x-jamal-device')||'';if(!/^[a-f0-9]{64}$/.test(token))return null;return db().prepare('SELECT id,owner,name,expires_at FROM generator_devices WHERE token_hash=? AND revoked=0 AND expires_at>?').bind(await hash(token),Date.now()).first<Device>();}
export async function claimed(device:Device,id:string,claim:string){return db().prepare("SELECT id FROM generator_jobs WHERE owner=? AND id=? AND device_id=? AND claim=? AND status='running' AND lease_until>?").bind(device.owner,id,device.id,claim,Date.now()).first();}
