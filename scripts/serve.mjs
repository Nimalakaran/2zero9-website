// Lightweight local preview only; use Amplify or another static host for deployment.
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {dirname,resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const base=resolve(dirname(fileURLToPath(import.meta.url)),'..','dist');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8'};
const port=Number(process.env.PORT || 4173);
createServer(async(req,res)=>{
 try {
  const url=new URL(req.url,'http://localhost');
  let path=resolve(base,'.'+decodeURIComponent(url.pathname));
  if(path!==base && !path.startsWith(base+sep)){res.writeHead(403);res.end();return;}
  if((await stat(path)).isDirectory())path=resolve(path,'index.html');
  const bytes=await readFile(path);
  res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});
  res.end(bytes);
 } catch {
  res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});
  try{res.end(await readFile(resolve(base,'404.html')));}catch{res.end('Not found');}
 }
}).listen(port,'127.0.0.1',()=>console.log('Site preview: http://127.0.0.1:'+port+'/'));
