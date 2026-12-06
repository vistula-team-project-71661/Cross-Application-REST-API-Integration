CREATE TABLE products (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category TEXT,
 price_cents INTEGER NOT NULL CHECK(price_cents >= 0),
 stock INTEGER NOT NULL CHECK(stock >= 0), description TEXT
);
CREATE TABLE partner_cache (base TEXT PRIMARY KEY, payload TEXT NOT NULL, saved_at TEXT NOT NULL);
INSERT INTO products(name,category,price_cents,stock,description) VALUES
('Clutch kit CK-210','Transmission',18240,6,'Includes release bearing.'),
('Air filter AF-19','Filters',1490,24,'Standard replacement filter.'),
('Wiper set WS-26','Accessories',2450,18,'Two front wipers.');
