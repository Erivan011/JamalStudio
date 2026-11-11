import test from 'node:test';
import assert from 'node:assert/strict';
import {chromeCandidates,deviceUrl} from '../login-chrome.mjs';
test('Chrome mantém caminho Windows com espaços e acentos',()=>{assert.deepEqual(chromeCandidates({LOCALAPPDATA:'C:\\Users\\Dogma Serviços\\AppData\\Local'}),['C:\\Users\\Dogma Serviços\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe']);});
test('abre somente URL oficial de autorização de dispositivo',()=>{assert.equal(deviceUrl('visite https://dash.cloudflare.com/oauth2/device\n'), 'https://dash.cloudflare.com/oauth2/device');for(const value of ['https://evil.example/oauth2/device','https://dash.cloudflare.com/oauth2/device.evil','http://dash.cloudflare.com/oauth2/device'])assert.equal(deviceUrl(value),null);});

test("reconhece também endereço /device/verify retornado pela Cloudflare",()=>{assert.equal(deviceUrl("https://dash.cloudflare.com/oauth2/device/verify\n"),"https://dash.cloudflare.com/oauth2/device/verify");});
