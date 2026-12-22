import { createServer } from 'node:http';
import { randomBytes,timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';
import { openStore,transaction,productSelect,categories,conditions,locations,hashPassword,demoPassword } from './store.js';

const root=fileURLToPath(new URL('../../',import.meta.url));
const cookieName='vuelta_session';
const files=new Map([
 ['/',['index.html','text/html; charset=utf-8']],['/styles.css',['styles.css','text/css; charset=utf-8']],
 ['/app.js',['app.js','text/javascript; charset=utf-8']],['/icons.js',['icons.js','text/javascript; charset=utf-8']],
 ['/assets/catalog.png',['assets/catalog.png','image/png']],['/assets/catalog-extra.png',['assets/catalog-extra.png','image/png']]
]);
class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new HttpError(status,message);};
function send(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
function text(value,label,min,max){if(typeof value!=='string'||value.trim().length<min||value.trim().length>max||/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(value))fail(400,'Revisa '+label+'.');return value.trim();}
function int(value,label,min,max){if(typeof value!=='number'||!Number.isInteger(value)||value<min||value>max)fail(400,'Revisa '+label+'.');return value;}
function choice(value,items,label){if(!items.includes(value))fail(400,'Selecciona '+label+' válido.');return value;}
function emailOf(value){const email=typeof value==='string'?value.trim().toLowerCase():'';if(!/^[^\s@]+@(?:[a-z0-9-]+\.)+test$/i.test(email)||email.length>254)fail(400,'Usa un correo ficticio terminado en .test.');return email;}
function passwordOf(value){if(typeof value!=='string'||value.length<8||value.length>100||/[\x00-\x1F]/.test(value))fail(400,'La contraseña debe contener de 8 a 100 caracteres.');return value;}
async function body(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))fail(415,'Se requiere JSON.');
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>24576)fail(413,'Solicitud demasiado grande.');chunks.push(chunk);}
 try{const v=JSON.parse(Buffer.concat(chunks).toString());if(!v||Array.isArray(v)||typeof v!=='object')throw new Error();return v;}catch{fail(400,'JSON inválido.');}
}
const tokenOf=req=>new RegExp('(?:^|;\\s*)'+cookieName+'=([A-Za-z0-9_-]+)').exec(req.headers.cookie??'')?.[1];
function listingData(data){
 return {
  name:text(data.name,'el nombre',3,100),description:text(data.description,'la descripción',10,800),
  category:choice(data.category,categories,'una categoría'),operation:choice(data.operation,['sale','rent'],'una operación'),
  price:int(data.price,'el precio en colones',1,100000000),stock:int(data.stock,'las unidades disponibles',0,10000),
  image:data.image==null?null:int(data.image,'la imagen del catálogo',0,11),
  condition:choice(data.condition,conditions,'un estado'),location:choice(data.location,locations,'una provincia')
 };
}
function nQuery(url,key,min,max,fallback){const raw=url.searchParams.get(key);if(raw===null||raw==='')return fallback;return int(Number(raw),key,min,max);}
export function createApp({dbPath=resolve(root,'data/vuelta.sqlite')}={}){
 const db=openStore(dbPath),sessions=new Map(),attempts=new Map();
 const publicUser=id=>db.prepare('SELECT id,name,email,created_at FROM users WHERE id=?').get(id);
 const singleProduct=id=>db.prepare(productSelect+' WHERE p.id=? GROUP BY p.id').get(id);
 function session(req,required=false){const token=tokenOf(req),entry=sessions.get(token);if(entry&&entry.until>Date.now())return publicUser(entry.id);if(token)sessions.delete(token);if(required)fail(401,'Inicia sesión para continuar.');return null;}
 function issue(req,res,id){sessions.delete(tokenOf(req));for(const [token,entry] of sessions)if(entry.until<=Date.now())sessions.delete(token);const token=randomBytes(32).toString('base64url');sessions.set(token,{id,until:Date.now()+28800000});res.setHeader('Set-Cookie',cookieName+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800');}
 function productFor(id,user,active=true){const item=singleProduct(id);if(!item||(active&&!item.active&&item.seller_id!==user?.id))fail(404,'Publicación no encontrada.');return item;}
 function owner(id,user){const p=productFor(id,user,false);if(p.seller_id!==user.id)fail(403,'Esta publicación no te pertenece.');return p;}
 function conversation(id,user){const c=db.prepare('SELECT * FROM conversations WHERE id=?').get(id);if(!c||![c.buyer_id,c.seller_id].includes(user.id))fail(404,'Conversación no encontrada.');return c;}
 const requestQuery=`SELECT r.*,p.name AS product_name,p.image,p.location,u.name AS buyer_name,s.name AS seller_name,
 r.quantity*r.unit_price*r.days AS total FROM requests r JOIN products p ON p.id=r.product_id JOIN users u ON u.id=r.buyer_id JOIN users s ON s.id=r.seller_id`;
 const getRequest=id=>db.prepare(requestQuery+' WHERE r.id=?').get(id);
 function ensureRequest(id,user){const request=getRequest(id);if(!request||![request.seller_id,request.buyer_id].includes(user.id))fail(404,'Solicitud no encontrada.');return request;}
 const server=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try{
   const url=new URL(req.url,'http://localhost'),path=url.pathname,method=req.method;
   if(!/^(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(req.headers.host??''))fail(403,'Solo se permite acceso local.');
   if(method!=='GET'&&req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)fail(403,'Origen no autorizado.');
   if(method==='GET'&&files.has(path)){const [name,type]=files.get(path);res.writeHead(200,{'Content-Type':type,'Cache-Control':name.endsWith('.png')?'public, max-age=86400':'no-cache'});return res.end(readFileSync(resolve(root,'apps/web',name)));}
   if(method==='GET'&&path==='/api/health')return send(res,200,{status:'ok',mode:'local-demo'});
   if(method==='GET'&&path==='/api/options')return send(res,200,{categories,conditions,locations});
   if(method==='GET'&&path==='/api/session')return send(res,200,{user:session(req)});
   if(method==='POST'&&path==='/api/auth/register'){
    const d=await body(req),name=text(d.name,'el nombre',2,60),email=emailOf(d.email),password=passwordOf(d.password);
    if(db.prepare('SELECT 1 FROM users WHERE email=?').get(email))fail(409,'Este correo ya está registrado.');
    const salt=randomBytes(16).toString('hex'),id=Number(db.prepare('INSERT INTO users(name,email,password_hash,salt) VALUES(?,?,?,?)').run(name,email,hashPassword(password,salt),salt).lastInsertRowid);
    issue(req,res,id);return send(res,201,{user:publicUser(id)});
   }
   if(method==='POST'&&path==='/api/auth/login'){
    const now=Date.now(),key=req.socket.remoteAddress,previous=attempts.get(key);if(previous?.expires>now&&previous.count>=10)fail(429,'Demasiados intentos. Espera un minuto.');
    const d=await body(req),email=emailOf(d.email),password=typeof d.password==='string'?d.password:'';
    const user=db.prepare('SELECT * FROM users WHERE email=?').get(email);
    const hash=password.length<=100?hashPassword(password,user?.salt??'invalid-login-salt'):'';
    if(!user||hash.length!==64||!timingSafeEqual(Buffer.from(hash,'hex'),Buffer.from(user.password_hash,'hex'))){attempts.set(key,previous?.expires>now?{count:previous.count+1,expires:previous.expires}:{count:1,expires:now+60000});fail(401,'Correo o contraseña incorrectos.');}
    attempts.delete(key);issue(req,res,user.id);return send(res,200,{user:publicUser(user.id)});
   }
   if(method==='POST'&&path==='/api/auth/logout'){sessions.delete(tokenOf(req));res.setHeader('Set-Cookie',cookieName+'=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');return send(res,200,{ok:true});}
   if(method==='PATCH'&&path==='/api/profile'){
    const user=session(req,true),d=await body(req),name=text(d.name,'el nombre',2,60);db.prepare('UPDATE users SET name=? WHERE id=?').run(name,user.id);return send(res,200,{user:publicUser(user.id)});
   }
   if(method==='GET'&&path==='/api/products'){
    const clauses=['p.active=1'],args=[],q=(url.searchParams.get('q')??'').trim().slice(0,100);
    if(q){clauses.push("lower(p.name || ' ' || p.description) LIKE lower(?)");args.push('%'+q+'%');}
    for(const [key,values] of [['category',categories],['operation',['sale','rent']],['condition',conditions],['location',locations]]){
     const v=url.searchParams.get(key);if(v){choice(v,values,key);clauses.push('p.'+key+'=?');args.push(v);}
    }
    const min=nQuery(url,'min',0,100000000,null),max=nQuery(url,'max',0,100000000,null);
    if(min!==null&&max!==null&&min>max)fail(400,'El precio mínimo supera al máximo.');
    if(min!==null){clauses.push('p.price>=?');args.push(min);}if(max!==null){clauses.push('p.price<=?');args.push(max);}
    if(url.searchParams.get('available')==='1')clauses.push('p.stock>0');
    const sorts={recent:'p.id DESC',price:'p.price ASC,p.id',price_desc:'p.price DESC,p.id',rating:'rating DESC,p.id'};
    const order=Object.hasOwn(sorts,url.searchParams.get('sort'))?sorts[url.searchParams.get('sort')]:sorts.recent;
    const page=nQuery(url,'page',1,10000,1),limit=nQuery(url,'limit',1,60,12),where=' WHERE '+clauses.join(' AND ');
    const total=db.prepare('SELECT COUNT(*) AS n FROM products p'+where).get(...args).n;
    const products=db.prepare(productSelect+where+' GROUP BY p.id ORDER BY '+order+' LIMIT ? OFFSET ?').all(...args,limit,(page-1)*limit);
    return send(res,200,{products,total,page,limit,pages:Math.ceil(total/limit)});
   }
   if(method==='POST'&&path==='/api/products'){
    const user=session(req,true),d=listingData(await body(req));if(d.stock<1)fail(400,'La publicación inicial requiere una unidad disponible.');
    const id=Number(db.prepare('INSERT INTO products(seller_id,name,description,category,operation,price,stock,image,condition,location) VALUES(?,?,?,?,?,?,?,?,?,?)').run(user.id,d.name,d.description,d.category,d.operation,d.price,d.stock,d.image,d.condition,d.location).lastInsertRowid);
    return send(res,201,{product:singleProduct(id)});
   }
   if(method==='GET'&&path==='/api/my-products'){const u=session(req,true);return send(res,200,{products:db.prepare(productSelect+' WHERE p.seller_id=? GROUP BY p.id ORDER BY p.id DESC').all(u.id)});}
   const pMatch=/^\/api\/products\/(\d+)$/.exec(path),pAction=/^\/api\/products\/(\d+)\/(reviews|favorite|archive|conversation|request)$/.exec(path);
   if(pMatch){
    const id=Number(pMatch[1]);
    if(method==='GET'){
     const u=session(req),p=productFor(id,u);
     if(u)db.prepare('INSERT INTO visits(user_id,product_id) VALUES(?,?) ON CONFLICT(user_id,product_id) DO UPDATE SET visited_at=CURRENT_TIMESTAMP').run(u.id,id);
     const reviews=db.prepare('SELECT r.id,r.rating,r.message,r.created_at,u.name FROM reviews r JOIN users u ON u.id=r.user_id WHERE r.product_id=? ORDER BY r.id DESC').all(id);
     const related=db.prepare(productSelect+' WHERE p.active=1 AND p.category=? AND p.id<>? GROUP BY p.id ORDER BY p.id DESC LIMIT 4').all(p.category,id);
     return send(res,200,{product:p,reviews,related});
    }
    if(method==='PATCH'){
     const u=session(req,true),d=listingData(await body(req)),p=owner(id,u);
     if(p.operation!==d.operation&&db.prepare("SELECT 1 FROM requests WHERE product_id=? AND status IN ('pending','accepted')").get(id))fail(409,'No puedes cambiar la operación con solicitudes activas.');
     db.prepare('UPDATE products SET name=?,description=?,category=?,operation=?,price=?,stock=?,image=?,condition=?,location=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(d.name,d.description,d.category,d.operation,d.price,d.stock,d.image,d.condition,d.location,id);
     return send(res,200,{product:singleProduct(id)});
    }
   }
   if(pAction&&method==='POST'){
    const id=Number(pAction[1]),action=pAction[2],u=session(req,true),p=productFor(id,u,false);
    if(action==='archive'){
     owner(id,u);if(p.active&&db.prepare("SELECT 1 FROM requests WHERE product_id=? AND status IN ('pending','accepted')").get(id))fail(409,'Resuelve las solicitudes activas antes de archivar.');
     db.prepare('UPDATE products SET active=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(p.active?0:1,id);return send(res,200,{product:singleProduct(id)});
    }
    if(!p.active)fail(404,'Publicación no disponible.');
    if(action==='reviews'){
     if(p.seller_id===u.id)fail(403,'No puedes reseñar tu propia publicación.');
     const d=await body(req),rating=int(d.rating,'la calificación',1,5),message=text(d.message,'el comentario',2,500);
     db.prepare('INSERT INTO reviews(product_id,user_id,rating,message) VALUES(?,?,?,?) ON CONFLICT(product_id,user_id) DO UPDATE SET rating=excluded.rating,message=excluded.message,created_at=CURRENT_TIMESTAMP').run(id,u.id,rating,message);return send(res,201,{ok:true});
    }
    if(action==='favorite'){
     const found=db.prepare('SELECT 1 FROM favorites WHERE user_id=? AND product_id=?').get(u.id,id);
     if(found)db.prepare('DELETE FROM favorites WHERE user_id=? AND product_id=?').run(u.id,id);else db.prepare('INSERT INTO favorites(user_id,product_id) VALUES(?,?)').run(u.id,id);
     return send(res,200,{favorite:!found});
    }
    if(p.seller_id===u.id)fail(403,'Esta es tu publicación.');
    if(action==='conversation'){
     db.prepare('INSERT OR IGNORE INTO conversations(product_id,buyer_id,seller_id) VALUES(?,?,?)').run(id,u.id,p.seller_id);
     return send(res,200,{id:db.prepare('SELECT id FROM conversations WHERE product_id=? AND buyer_id=?').get(id,u.id).id});
    }
    if(action==='request'){
     const d=await body(req),quantity=int(d.quantity,'la cantidad',1,20);
     const result=transaction(db,()=>{
      const fresh=productFor(id,u);const days=fresh.operation==='rent'?int(d.days,'los días de alquiler',1,30):1;if(fresh.stock<quantity)fail(409,'No hay suficientes unidades disponibles.');
      if(db.prepare("SELECT 1 FROM requests WHERE product_id=? AND buyer_id=? AND status='pending'").get(id,u.id))fail(409,'Ya tienes una solicitud pendiente para este producto.');
      return Number(db.prepare('INSERT INTO requests(product_id,buyer_id,seller_id,quantity,unit_price,operation,days) VALUES(?,?,?,?,?,?,?)').run(id,u.id,fresh.seller_id,quantity,fresh.price,fresh.operation,days).lastInsertRowid);
     });return send(res,201,{request:getRequest(result)});
    }
   }
   if(method==='GET'&&['/api/favorites','/api/history'].includes(path)){
    const u=session(req,true),favorite=path.endsWith('favorites');
    const join=favorite?'JOIN favorites a ON a.product_id=p.id':'JOIN visits a ON a.product_id=p.id';
    return send(res,200,{products:db.prepare(productSelect+' '+join+' WHERE a.user_id=? AND p.active=1 GROUP BY p.id ORDER BY '+(favorite?'p.id DESC':'a.visited_at DESC,p.id DESC')+' LIMIT 120').all(u.id)});
   }
   if(method==='GET'&&path==='/api/conversations'){
    const u=session(req,true),conversations=db.prepare(`SELECT c.*,p.name AS product_name,p.image,b.name AS buyer_name,s.name AS seller_name,
      COALESCE((SELECT message FROM messages WHERE conversation_id=c.id ORDER BY id DESC LIMIT 1),'Conversación nueva') AS last_message,
      COALESCE((SELECT MAX(id) FROM messages WHERE conversation_id=c.id),0) AS last_id,
      (SELECT COUNT(*) FROM messages m WHERE m.conversation_id=c.id AND m.user_id<>? AND m.id>COALESCE((SELECT last_message_id FROM conversation_reads WHERE conversation_id=c.id AND user_id=?),0)) AS unread
      FROM conversations c JOIN products p ON p.id=c.product_id JOIN users b ON b.id=c.buyer_id JOIN users s ON s.id=c.seller_id
      WHERE c.buyer_id=? OR c.seller_id=? ORDER BY last_id DESC,c.id DESC`).all(u.id,u.id,u.id,u.id);
    return send(res,200,{conversations});
   }
   const messageMatch=/^\/api\/conversations\/(\d+)\/messages$/.exec(path);
   if(messageMatch){
    const u=session(req,true),id=Number(messageMatch[1]);conversation(id,u);
    if(method==='GET'){
     const messages=db.prepare('SELECT * FROM (SELECT m.id,m.user_id,m.message,m.created_at,u.name FROM messages m JOIN users u ON u.id=m.user_id WHERE conversation_id=? ORDER BY m.id DESC LIMIT 100) ORDER BY id').all(id);
     db.prepare('INSERT INTO conversation_reads(conversation_id,user_id,last_message_id) VALUES(?,?,?) ON CONFLICT(conversation_id,user_id) DO UPDATE SET last_message_id=excluded.last_message_id').run(id,u.id,messages.at(-1)?.id??0);
     return send(res,200,{messages});
    }
    if(method==='POST'){
     const d=await body(req),message=text(d.message,'el mensaje',1,500);
     const result=db.prepare('INSERT INTO messages(conversation_id,user_id,message) VALUES(?,?,?)').run(id,u.id,message);return send(res,201,{id:Number(result.lastInsertRowid)});
    }
   }
   if(method==='GET'&&path==='/api/requests'){
    const u=session(req,true);return send(res,200,{requests:db.prepare(requestQuery+' WHERE r.buyer_id=? OR r.seller_id=? ORDER BY r.id DESC').all(u.id,u.id)});
   }
   const transition=/^\/api\/requests\/(\d+)\/status$/.exec(path);
   if(transition&&method==='PATCH'){
    const u=session(req,true),id=Number(transition[1]),d=await body(req);
    const result=transaction(db,()=>{
     const r=ensureRequest(id,u),seller=r.seller_id===u.id;
     if(r.status==='pending'&&d.status==='cancelled'&&!seller){}
     else if(r.status==='pending'&&seller&&d.status==='rejected'){}
     else if(r.status==='pending'&&seller&&d.status==='accepted'){
      const changes=db.prepare('UPDATE products SET stock=stock-? WHERE id=? AND active=1 AND stock>=?').run(r.quantity,r.product_id,r.quantity).changes;if(!changes)fail(409,'Stock insuficiente o publicación archivada.');
     }else if(r.status==='accepted'&&seller&&r.operation==='sale'&&d.status==='completed'){}
     else if(r.status==='accepted'&&seller&&r.operation==='rent'&&d.status==='returned')db.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(r.quantity,r.product_id);
     else fail(409,'Transición no permitida para esta solicitud.');
     db.prepare('UPDATE requests SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(d.status,id);return getRequest(id);
    });return send(res,200,{request:result});
   }
   if(method==='GET'&&path==='/api/summary'){
    const u=session(req,true);
    const unread=db.prepare(`SELECT COUNT(*) AS n FROM messages m JOIN conversations c ON c.id=m.conversation_id WHERE (c.buyer_id=? OR c.seller_id=?) AND m.user_id<>? AND m.id>COALESCE((SELECT last_message_id FROM conversation_reads WHERE conversation_id=c.id AND user_id=?),0)`).get(u.id,u.id,u.id,u.id).n;
    const pending=db.prepare("SELECT COUNT(*) AS n FROM requests WHERE seller_id=? AND status='pending'").get(u.id).n;
    return send(res,200,{unread,pending});
   }
   fail(404,'Recurso no encontrado.');
  }catch(error){if(res.headersSent)return res.end();if(!error.status)console.error('Error interno:',error.message);return send(res,error.status??500,{error:error.status?error.message:'No se pudo completar la operación.'});}
 });
 server.on('close',()=>db.close());return {server};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const {server}=createApp();server.listen(Number(process.env.PORT||3003),'127.0.0.1',()=>console.log('Vuelta · http://127.0.0.1:'+server.address().port+'\nDemo: demo@example.test o tienda@example.test / '+demoPassword));}
