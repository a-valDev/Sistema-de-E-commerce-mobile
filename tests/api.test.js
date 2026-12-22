import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp} from '../apps/api/server.js';
let server,base,dir;
const buyer={},seller={},stranger={},guest={};
async function call(client,path,method='GET',data,expected=200,headers={}){
 const h={...headers};if(client.cookie)h.Cookie=client.cookie;if(data!==undefined)h['Content-Type']='application/json';
 const res=await fetch(base+path,{method,headers:h,...(data===undefined?{}:{body:JSON.stringify(data)})});
 const cookie=res.headers.get('set-cookie');if(cookie)client.cookie=cookie.split(';')[0];
 let content;try{content=await res.json();}catch{content=null;}
 assert.equal(res.status,expected,JSON.stringify(content));return content;
}
const get=(c,p,expected)=>call(c,'/api'+p,'GET',undefined,expected);
const post=(c,p,data,expected)=>call(c,'/api'+p,'POST',data,expected);
const patch=(c,p,data,expected)=>call(c,'/api'+p,'PATCH',data,expected);
const login=(c,email)=>post(c,'/auth/login',{email,password:'Demo1234!'});
const product=async(c,id)=>(await get(c,'/products/'+id)).product;
async function start(){const app=createApp({dbPath:join(dir,'qa.sqlite')});server=app.server;await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port;}
before(async()=>{dir=mkdtempSync(join(tmpdir(),'vuelta-qa-'));await start();});
after(async()=>{if(server?.listening)await new Promise(r=>server.close(r));rmSync(dir,{recursive:true,force:true});});
test('HTML, CSS, JS e imágenes locales con CSP',async()=>{
 for(const path of ['/','/styles.css','/app.js','/assets/catalog.png','/assets/catalog-extra.png']){const r=await fetch(base+path);assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/script-src 'self'/);assert.ok((await r.arrayBuffer()).byteLength>100);}
 assert.equal((await get(guest,'/health')).status,'ok');assert.equal((await fetch(base+'/database/schema.sql')).status,404);
});
test('Catálogo, opciones, búsqueda y paginación',async()=>{
 assert.equal((await get(guest,'/options')).categories.length,6);
 const r=await get(guest,'/products?limit=5&page=2');assert.equal(r.total,12);assert.equal(r.products.length,5);assert.equal(r.pages,3);
 const filtered=await get(guest,'/products?operation=rent&min=3000&max=6500&available=1&sort=price');
 assert.equal(filtered.total,4);assert.ok(filtered.products.every(p=>p.operation==='rent'&&p.stock>0&&p.price<=6500));
 assert.equal((await get(guest,'/products?q=bicicleta')).total,1);
 assert.equal((await get(guest,'/products?category=Tecnología&location=Heredia')).total,1);
 await get(guest,'/products?min=100&max=50',400);await get(guest,'/products?category=INVALIDA',400);
});
test('Login, registro ficticio y autorización',async()=>{
 await get(guest,'/favorites',401);await post(guest,'/auth/login',{email:'demo@example.test',password:'wrong'},401);
 await post(guest,'/auth/register',{name:'Real',email:'real@example.com',password:'password'},400);
 assert.equal((await login(buyer,'demo@example.test')).user.id,1);assert.equal((await login(seller,'tienda@example.test')).user.id,2);
 assert.equal((await post(stranger,'/auth/register',{name:'Tercera Persona',email:'tercera@example.test',password:'Segura123!'},201)).user.id,3);
 assert.equal((await get(buyer,'/session')).user.name,'Alex Demo');
 assert.equal((await patch(stranger,'/profile',{name:'Tercera Cuenta'})).user.name,'Tercera Cuenta');
});
test('Detalle, favoritos e historial aislados por usuario',async()=>{
 const detail=await get(buyer,'/products/1');assert.equal(detail.product.rating,5);assert.ok(detail.reviews.length);
 assert.equal((await post(buyer,'/products/1/favorite')).favorite,true);assert.equal((await get(buyer,'/favorites')).products[0].id,1);
 assert.equal((await get(seller,'/favorites')).products.length,0);assert.equal((await get(buyer,'/history')).products[0].id,1);
 assert.equal((await post(buyer,'/products/1/favorite')).favorite,false);
});
const listing={name:'Producto QA',description:'Producto creado durante pruebas de integración.',category:'Otros',operation:'sale',price:1250,stock:2,image:null,condition:'Nuevo',location:'Heredia'};
let listingId;
test('Publicación, validación, edición y permisos',async()=>{
 await post(guest,'/products',listing,401);await post(buyer,'/products',{...listing,stock:0},400);
 listingId=(await post(buyer,'/products',listing,201)).product.id;
 await patch(seller,'/products/'+listingId,{...listing,price:2000},403);
 assert.equal((await patch(buyer,'/products/'+listingId,{...listing,price:2000})).product.price,2000);
 assert.equal((await get(buyer,'/my-products')).products[0].id,listingId);
});
test('Archivar y reactivar una publicación',async()=>{
 await post(seller,'/products/'+listingId+'/archive',undefined,403);
 assert.equal((await post(buyer,'/products/'+listingId+'/archive')).product.active,0);
 await get(guest,'/products/'+listingId,404);assert.equal((await product(buyer,listingId)).active,0);
 await post(buyer,'/products/'+listingId+'/archive');assert.equal((await product(guest,listingId)).active,1);
});
test('Reseñas, actualización e impedir autoevaluación',async()=>{
 await post(seller,'/products/1/reviews',{rating:5,message:'Propio'},403);
 await post(buyer,'/products/1/reviews',{rating:6,message:'Inválido'},400);
 await post(buyer,'/products/1/reviews',{rating:4,message:'Actualización de reseña'},201);
 assert.equal((await product(guest,1)).rating,4);assert.equal((await product(guest,1)).review_count,1);
});
test('Mensajes privados, permisos y no leídos',async()=>{
 assert.equal((await get(buyer,'/summary')).unread,1);
 const c=(await post(buyer,'/products/1/conversation')).id;
 assert.equal((await get(buyer,'/conversations/'+c+'/messages')).messages.length,1);
 assert.equal((await get(buyer,'/summary')).unread,0);
 await get(stranger,'/conversations/'+c+'/messages',404);
 await post(stranger,'/conversations/'+c+'/messages',{message:'No autorizado'},404);
 await post(buyer,'/conversations/'+c+'/messages',{message:'Hola, ¿está disponible?'},201);
 assert.equal((await get(seller,'/summary')).unread,1);
 assert.equal((await get(seller,'/conversations/'+c+'/messages')).messages.length,2);
 assert.equal((await get(seller,'/summary')).unread,0);
});
test('Compra simulada, permisos, stock y transición de estado',async()=>{
 let req=(await post(buyer,'/products/1/request',{quantity:5},201)).request;
 assert.equal(req.total,140000);assert.equal(req.status,'pending');assert.equal((await get(seller,'/summary')).pending,1);
 await post(buyer,'/products/1/request',{quantity:1},409);
 await patch(buyer,'/requests/'+req.id+'/status',{status:'accepted'},409);
 await patch(stranger,'/requests/'+req.id+'/status',{status:'accepted'},404);
 await post(seller,'/products/1/archive',undefined,409);
 await patch(seller,'/requests/'+req.id+'/status',{status:'accepted'});
 assert.equal((await product(guest,1)).stock,0);
 await post(stranger,'/products/1/request',{quantity:1},409);
 await patch(seller,'/requests/'+req.id+'/status',{status:'completed'});
 await patch(seller,'/requests/'+req.id+'/status',{status:'completed'},409);
});
test('Alquiler y devolución recuperan exactamente el inventario',async()=>{
 const before=(await product(guest,4)).stock;
 await post(buyer,'/products/4/request',{quantity:1,days:31},400);
 const r=(await post(buyer,'/products/4/request',{quantity:1,days:3},201)).request;assert.equal(r.total,28500);
 await patch(seller,'/requests/'+r.id+'/status',{status:'accepted'});assert.equal((await product(guest,4)).stock,before-1);
 await patch(seller,'/requests/'+r.id+'/status',{status:'completed'},409);
 await patch(seller,'/requests/'+r.id+'/status',{status:'returned'});assert.equal((await product(guest,4)).stock,before);
 await patch(seller,'/requests/'+r.id+'/status',{status:'returned'},409);
});
test('Dos solicitudes compiten por el mismo inventario',async()=>{
 const a=(await post(buyer,'/products/7/request',{quantity:2},201)).request;
 const b=(await post(stranger,'/products/7/request',{quantity:2},201)).request;
 await patch(seller,'/requests/'+a.id+'/status',{status:'accepted'});
 await patch(seller,'/requests/'+b.id+'/status',{status:'accepted'},409);
 await patch(seller,'/requests/'+b.id+'/status',{status:'rejected'});
 assert.equal((await product(guest,7)).stock,0);
});
test('Cancelación y rechazo no modifican stock; actividad privada',async()=>{
 const count=(await product(guest,2)).stock;const r=(await post(buyer,'/products/2/request',{quantity:1},201)).request;
 await patch(buyer,'/requests/'+r.id+'/status',{status:'cancelled'});assert.equal((await product(guest,2)).stock,count);
 const x=(await post(buyer,'/products/2/request',{quantity:1},201)).request;
 await patch(seller,'/requests/'+x.id+'/status',{status:'rejected'});assert.equal((await product(guest,2)).stock,count);
 assert.ok((await get(stranger,'/requests')).requests.every(r=>r.buyer_id===3||r.seller_id===3));
});
test('Rechaza origen no autorizado y cierra sesión',async()=>{
 await call(buyer,'/api/profile','PATCH',{name:'Cross Origin'},403,{Origin:'https://example.com'});
 await post(buyer,'/auth/logout');assert.equal((await get(buyer,'/session')).user,null);
 await get(buyer,'/requests',401);
});
test('Persistencia de datos tras reinicio sin conservar sesiones',async()=>{
 await new Promise(r=>server.close(r));await start();assert.equal((await get(seller,'/session')).user,null);
 assert.equal((await product(guest,listingId)).price,2000);assert.equal((await product(guest,1)).stock,0);await login(seller,'tienda@example.test');
 assert.ok((await get(seller,'/requests')).requests.length>0);
});
