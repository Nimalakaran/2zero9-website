import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..','dist');
async function files(dir){
 const entries=await readdir(dir,{withFileTypes:true}); const results=[];
 for(const entry of entries){const p=resolve(dir,entry.name);if(entry.isDirectory())results.push(...await files(p));else if(p.endsWith('.html'))results.push(p);}
 return results;
}
const htmlFiles=await files(root);assert(htmlFiles.length>=11,'Expected homepage and all major subpages');
let checked=0;
for(const filename of htmlFiles){
 const html=await readFile(filename,'utf8');
 assert.match(html,/<title>[^<]+<\/title>/);
 assert.equal((html.match(/<h1[ >]/g)||[]).length,1,filename+' must have one h1');
 assert.match(html,/<html lang="en-AU">/);
 for(const match of html.matchAll(/(?:href|src)="(\/[^"]+)"/g)){
  const url=new URL(match[1],'https://example.test');
  const path=resolve(root,'.'+url.pathname);
  const target=(await stat(path)).isDirectory()?resolve(path,'index.html'):path;
  await stat(target);
  if(url.hash && target.endsWith('.html')){
   const document=await readFile(target,'utf8');
   assert(document.includes('id="'+url.hash.slice(1)+'"'),'Missing anchor '+match[1]);
  }
  checked++;
 }
}
console.log('PASS: '+htmlFiles.length+' HTML pages, '+checked+' local links and assets checked.');
