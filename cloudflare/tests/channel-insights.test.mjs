import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const result=await build({entryPoints:['lib/channel-insights.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {evidenceFor,summarizeChannels}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
const source=(patch={})=>({network:'Instagram',status:'available',source:'Fixture',checkedAt:'2026-11-16T00:00:00Z',sourceAsOf:null,message:'',followers:null,gained:null,lost:null,posts:[],...patch});
test('missing evidence is unknown, not a fabricated zero',()=>{assert.equal(summarizeChannels([]).followers,null);assert.equal(summarizeChannels([source()]).views,null)});
test('confirmed zeros are preserved',()=>{const d=summarizeChannels([source({followers:0,posts:[{url:'https://instagram.com/p/a',views:0}]})]);assert.equal(d.followers,0);assert.equal(d.views,0);assert.equal(d.measuredPosts,1)});
test('repeated publications do not inflate views',()=>{const p={url:'https://instagram.com/p/a',views:42};assert.equal(summarizeChannels([source({posts:[p,p]})]).views,42)});
test('failed latest attempt uses historical evidence explicitly',()=>{const good=source({followers:12}),failed=source({status:'error'}),d=evidenceFor('Instagram',[failed],[good]);assert.equal(d.evidence,good);assert.equal(d.attempt,failed);assert.equal(d.historical,true)});
test('latest successful source takes precedence over historical values',()=>{const current=source({followers:0}),d=evidenceFor('Instagram',[current],[source({followers:12})]);assert.equal(d.evidence.followers,0);assert.equal(d.historical,false)});
test('partial follower coverage can be identified without filling missing channels',()=>{const d=summarizeChannels([source({followers:12}),source({network:'TikTok'})]);assert.equal(d.followers,12);assert.equal(d.followerSources,1)});

test('tracking parameters and a missing duplicate do not erase a measured post',()=>{const posts=[{url:'https://www.instagram.com/reel/a/',views:42},{url:'https://instagram.com/reel/a?utm_source=test',views:null}];const d=summarizeChannels([source({posts})]);assert.equal(d.views,42);assert.equal(d.posts,1)});
