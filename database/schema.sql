PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE COLLATE NOCASE NOT NULL,
 password_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS products(
 id INTEGER PRIMARY KEY, seller_id INTEGER NOT NULL REFERENCES users(id), name TEXT NOT NULL,
 description TEXT NOT NULL, category TEXT NOT NULL, operation TEXT NOT NULL CHECK(operation IN ('sale','rent')),
 price INTEGER NOT NULL CHECK(price>0), stock INTEGER NOT NULL CHECK(stock>=0),
 image INTEGER CHECK(image BETWEEN 0 AND 11), condition TEXT NOT NULL CHECK(condition IN ('Nuevo','Como nuevo','Buen estado')),
 location TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS reviews(
 id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), user_id INTEGER NOT NULL REFERENCES users(id),
 rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(product_id,user_id)
);
CREATE TABLE IF NOT EXISTS visits(
 user_id INTEGER NOT NULL REFERENCES users(id), product_id INTEGER NOT NULL REFERENCES products(id),
 visited_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,product_id)
);
CREATE TABLE IF NOT EXISTS favorites(
 user_id INTEGER NOT NULL REFERENCES users(id), product_id INTEGER NOT NULL REFERENCES products(id), PRIMARY KEY(user_id,product_id)
);
CREATE TABLE IF NOT EXISTS conversations(
 id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), buyer_id INTEGER NOT NULL REFERENCES users(id),
 seller_id INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(product_id,buyer_id),CHECK(buyer_id<>seller_id)
);
CREATE TABLE IF NOT EXISTS messages(
 id INTEGER PRIMARY KEY, conversation_id INTEGER NOT NULL REFERENCES conversations(id), user_id INTEGER NOT NULL REFERENCES users(id),
 message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS conversation_reads(
 conversation_id INTEGER NOT NULL REFERENCES conversations(id), user_id INTEGER NOT NULL REFERENCES users(id),
 last_message_id INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(conversation_id,user_id)
);
CREATE TABLE IF NOT EXISTS requests(
 id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), buyer_id INTEGER NOT NULL REFERENCES users(id),
 seller_id INTEGER NOT NULL REFERENCES users(id), quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 20),
 unit_price INTEGER NOT NULL CHECK(unit_price>0), operation TEXT NOT NULL CHECK(operation IN ('sale','rent')),
 days INTEGER NOT NULL CHECK(days BETWEEN 1 AND 30), status TEXT NOT NULL DEFAULT 'pending'
 CHECK(status IN ('pending','accepted','rejected','cancelled','completed','returned')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(buyer_id<>seller_id),CHECK(operation='rent' OR days=1)
);
CREATE UNIQUE INDEX IF NOT EXISTS one_pending_request ON requests(product_id,buyer_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS products_active_category ON products(active,category,operation,price);
CREATE INDEX IF NOT EXISTS messages_conversation ON messages(conversation_id,id);
CREATE INDEX IF NOT EXISTS requests_seller ON requests(seller_id,status);
CREATE INDEX IF NOT EXISTS requests_buyer ON requests(buyer_id,status);
