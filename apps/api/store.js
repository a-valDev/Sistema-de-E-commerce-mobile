import { DatabaseSync } from 'node:sqlite';
import { randomBytes,scryptSync } from 'node:crypto';
import { readFileSync,mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const categories=['Tecnología','Accesorios','Hogar','Moda','Deportes','Otros'];
export const conditions=['Nuevo','Como nuevo','Buen estado'];
export const locations=['San José','Heredia','Alajuela','Cartago','Guanacaste','Puntarenas','Limón'];
export const demoPassword='Demo1234!';
export const hashPassword=(password,salt)=>scryptSync(password,salt,32).toString('hex');
export const productSelect=`SELECT p.*,u.name AS seller_name,COALESCE(ROUND(AVG(r.rating),1),0) AS rating,COUNT(r.id) AS review_count
 FROM products p JOIN users u ON u.id=p.seller_id LEFT JOIN reviews r ON r.product_id=p.id`;
export function transaction(db,fn){
 db.exec('BEGIN IMMEDIATE');
 try{const result=fn();db.exec('COMMIT');return result;}catch(error){db.exec('ROLLBACK');throw error;}
}
function seed(db){
 if(db.prepare('SELECT 1 FROM users LIMIT 1').get())return;
 transaction(db,()=>{
  const add=db.prepare('INSERT INTO users(name,email,password_hash,salt) VALUES(?,?,?,?)');
  for(const [name,email] of [['Alex Demo','demo@example.test'],['Tienda Vuelta','tienda@example.test']]){
   const salt=randomBytes(16).toString('hex');add.run(name,email,hashPassword(demoPassword,salt),salt);
  }
  const products=[
   ['Audífonos inalámbricos','Audio inalámbrico, almohadillas suaves y diadema ajustable. Incluye cable de carga de ejemplo.','Tecnología','sale',28000,5,0,'Como nuevo','San José'],
   ['Mochila de lona','Mochila de lona color arena con correas ajustables y compartimento interior amplio.','Accesorios','sale',18500,8,1,'Buen estado','Heredia'],
   ['Lámpara de escritorio','Lámpara de estilo minimalista con pantalla orientable en acabado crema.','Hogar','sale',12500,4,2,'Como nuevo','Cartago'],
   ['Cámara digital compacta','Cámara compacta de apariencia retro. Disponible para sesiones y viajes de demostración.','Tecnología','rent',9500,2,3,'Buen estado','San José'],
   ['Tenis blancos','Tenis de estilo casual en blanco natural. Tamaño ilustrativo.','Moda','sale',24000,6,4,'Nuevo','Alajuela'],
   ['Silla plegable de camping','Silla portátil con estructura plegable y respaldo de lona verde.','Deportes','rent',4500,3,5,'Buen estado','Heredia'],
   ['Tocadiscos de madera','Tocadiscos compacto de acabado nogal con cubierta protectora.','Tecnología','sale',72000,2,6,'Como nuevo','San José'],
   ['Bicicleta urbana','Bicicleta verde salvia para recorridos cortos de demostración. Alquiler por día.','Deportes','rent',6500,3,7,'Buen estado','Cartago'],
   ['Parlante portátil','Parlante inalámbrico compacto de color negro.','Tecnología','sale',16500,6,8,'Nuevo','Heredia'],
   ['Cafetera espresso','Cafetera compacta en tono marfil, ideal para una barra de café pequeña.','Hogar','sale',48000,2,9,'Como nuevo','Alajuela'],
   ['Maleta de cabina','Maleta rígida color ocre con ruedas y asa telescópica.','Accesorios','rent',3500,4,10,'Buen estado','Puntarenas'],
   ['Trípode de fotografía','Trípode negro plegable para cámaras y proyectos audiovisuales de demostración.','Accesorios','rent',3000,5,11,'Como nuevo','San José']
  ];
  const insert=db.prepare('INSERT INTO products(seller_id,name,description,category,operation,price,stock,image,condition,location) VALUES(2,?,?,?,?,?,?,?,?,?)');
  for(const item of products)insert.run(...item);
  const review=db.prepare('INSERT INTO reviews(product_id,user_id,rating,message) VALUES(?,1,?,?)');
  review.run(1,5,'Cómodos y en excelente estado.');review.run(2,4,'Buen tamaño y material resistente.');review.run(7,5,'Se aprecia el acabado de madera.');
  const c=db.prepare('INSERT INTO conversations(product_id,buyer_id,seller_id) VALUES(1,1,2)').run();
  db.prepare('INSERT INTO messages(conversation_id,user_id,message) VALUES(?,?,?)').run(c.lastInsertRowid,2,'¡Hola! Si tienes preguntas sobre los audífonos, con gusto te ayudo.');
 });
}
export function openStore(path){
 if(path!==':memory:')mkdirSync(dirname(path),{recursive:true});
 const db=new DatabaseSync(path);
 db.exec('PRAGMA busy_timeout=5000;');
 db.exec(readFileSync(fileURLToPath(new URL('../../database/schema.sql',import.meta.url)),'utf8'));
 seed(db);return db;
}
