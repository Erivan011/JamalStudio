// Compatibility shim: identity comes only from the verified private session.
// No ChatGPT identity headers are trusted in this independent deployment.
import {AsyncLocalStorage} from 'node:async_hooks';
export type PrivateUser={userId:string;displayName:string;email:string;fullName:string|null};
export const privateIdentity=new AsyncLocalStorage<PrivateUser|null>();
export async function getChatGPTUser(){return privateIdentity.getStore()??null;}
