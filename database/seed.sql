-- UMYFind seed data (SRS 6.2): the admin account (AUTHZ-6) and default categories (CAT-6).
-- Safe to run more than once: rows that already exist are skipped (ON CONFLICT DO NOTHING).
-- Admin login: admin@umyfind.ac.id / Admin12345  (password stored as a bcrypt hash, AUTH-4)

INSERT INTO users (full_name, email, password_hash, role)
VALUES ('UMYFind Admin', 'admin@umyfind.ac.id', '$2b$10$0CW/1GM4wTnYk4d5lkFQt.n6B/.YSGwztqSmyrKHqZDEvN.WxnjMS', 'ADMIN')
ON CONFLICT DO NOTHING;

INSERT INTO categories (name, icon, custom_fields) VALUES
('Electronics', 'electronics', '[{"key":"brand","label":"Brand","type":"text","required":false},{"key":"color","label":"Color","type":"text","required":false},{"key":"serial_number","label":"Serial number","type":"text","required":false}]'),
('Wallets and Cards', 'wallet', '[{"key":"color","label":"Color","type":"text","required":false},{"key":"brand","label":"Brand","type":"text","required":false}]'),
('Keys', 'key', '[{"key":"key_count","label":"Number of keys","type":"number","required":false},{"key":"keychain","label":"Keychain description","type":"text","required":false}]'),
('Bags', 'bag', '[{"key":"brand","label":"Brand","type":"text","required":false},{"key":"color","label":"Color","type":"text","required":false}]'),
('Books and Stationery', 'book', '[{"key":"subject","label":"Title or subject","type":"text","required":false}]'),
('Clothing and Accessories', 'clothing', '[{"key":"size","label":"Size","type":"text","required":false},{"key":"color","label":"Color","type":"text","required":false}]'),
('Documents', 'document', '[{"key":"document_type","label":"Document type","type":"text","required":true},{"key":"name_on_document","label":"Name on document","type":"text","required":false}]'),
('Others', 'other', '[]')
ON CONFLICT DO NOTHING;
