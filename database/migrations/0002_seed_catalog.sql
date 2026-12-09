-- =============================================================================
-- 0002_seed_catalog.sql — the catalog a fresh Grana database needs before
-- anyone signs up: currencies, card networks, and the system institutions,
-- categories and subcategories (the rows with no owner).
--
-- Comments in English per AGENTS.md.
--
-- WHERE IT COMES FROM. A snapshot of those rows in the Supabase project on
-- 2026-12-08 (change `move-to-neon`), taken right after the schema in
-- 0001_baseline.sql. The ten Supabase seed migrations that built them (0002,
-- 0003, 0004, 0006, 0028, 0034, 0036, 0040, 0054, 0062) rewrote one another
-- over time, so replaying them is fragile; this file is their end result.
--
-- The ids are the Supabase ones on purpose: a person's movements, accounts and
-- own subcategories point at these rows, and the copy from Supabase relies on
-- the ids matching. Rows owned by a person or a household are NOT here — they
-- are that person's data and travel with the copy.
--
-- Run it once, right after 0001_baseline.sql, on the same branch.
-- =============================================================================

BEGIN;

-- currencies (3 rows)
INSERT INTO public.currencies (code, name, symbol, is_active) VALUES
  ('ARS', 'Peso argentino', '$', 'true'),
  ('EUR', 'Euro', '€', 'true'),
  ('USD', 'Dólar estadounidense', 'US$', 'true');

-- card_networks (7 rows)
INSERT INTO public.card_networks (id, name, slug, brand_color, display_order, is_active) VALUES
  ('40412bf9-e0a9-4409-b543-9ee2f404c2db', 'Visa', 'visa', '#1A1F71', '1', 'true'),
  ('257cc0fc-a582-4412-ba09-7e093022ee27', 'Mastercard', 'mastercard', '#EB001B', '2', 'true'),
  ('1023d52d-48b3-4b89-83c2-26cb663cc28a', 'Amex', 'amex', '#006FCF', '3', 'true'),
  ('d0ac58ae-ee5a-432c-bf7d-08ceb384455a', 'Cabal', 'cabal', '#0A4D8C', '4', 'true'),
  ('32788715-8029-4a52-9d7a-a4419695f65a', 'Naranja', 'naranja', '#FF6900', '5', 'true'),
  ('ff46aadc-68f5-4e47-bbfb-ca12b4406b1b', 'Naranja X', 'naranja-x', '#000000', '6', 'true'),
  ('8890f3a0-585a-484d-92d3-c9135fccd7ca', 'Mercado Pago', 'mercado-pago', '#00B1EA', '7', 'true');

-- institutions (29 rows)
INSERT INTO public.institutions (id, name, slug, brand_color, icon_type, country, is_active, user_id) VALUES
  ('e32c7bcc-6736-4cc8-9a42-9bc0e7e00b3a', 'ARQ (ex DolarApp)', 'arq', '#152C5B', 'wallet', 'AR', 'true', NULL),
  ('5c18a1dd-8939-4237-b95a-284be2a94611', 'AstroPay', 'astropay', '#1B4DFF', 'wallet', 'AR', 'true', NULL),
  ('68ee8973-1b52-4ae9-9192-e4f335b33756', 'BBVA', 'bbva', '#004481', 'bank', 'AR', 'true', NULL),
  ('dbbe97f2-6f4f-49d5-b07d-5c45e0d58fec', 'Belo', 'belo', '#4ADE80', 'wallet', 'AR', 'true', NULL),
  ('e1dae9c7-049f-4d1e-9c16-cc9157251cf8', 'Binance', 'binance', '#F0B90B', 'wallet', 'AR', 'true', NULL),
  ('2411d196-7832-400b-8458-389b56641cf1', 'Brubank', 'brubank', '#6B27D5', 'bank', 'AR', 'true', NULL),
  ('d5eef47a-f131-46c9-a2c4-b22e595183d9', 'Ciudad', 'ciudad', '#00A0E0', 'bank', 'AR', 'true', NULL),
  ('f5ca0b54-eb6f-4413-a452-65c60bc8240d', 'Cocos Capital', 'cocos', '#00C08B', 'wallet', 'AR', 'true', NULL),
  ('487af298-3d3a-4550-87d8-e3a20c7effc3', 'Comafi', 'comafi', '#003DA5', 'bank', 'AR', 'true', NULL),
  ('7a1f2155-d2f2-41f9-9357-8087e390cc8c', 'Credicoop', 'credicoop', '#006341', 'bank', 'AR', 'true', NULL),
  ('4ac27396-3530-4826-83d6-ad1da3b03078', 'Cuenta DNI', 'cuenta-dni', '#0055A5', 'wallet', 'AR', 'true', NULL),
  ('61ec75a3-c3ab-44d2-b53e-7e0e36910d9d', 'Galicia', 'galicia', '#F37021', 'bank', 'AR', 'true', NULL),
  ('a4c80fe6-f0e2-4d2c-9b4b-1be2112bdcea', 'Hipotecario', 'hipotecario', '#0066B3', 'bank', 'AR', 'true', NULL),
  ('b75ace7b-0d82-461f-a27a-8d3bc61565f9', 'HSBC', 'hsbc', '#DB0011', 'bank', 'AR', 'true', NULL),
  ('a2f6a14f-a467-4f67-9bbf-3e1c6a0762af', 'ICBC', 'icbc', '#C8102E', 'bank', 'AR', 'true', NULL),
  ('64f80e85-68bf-4ab0-96e7-82352b631ab6', 'IOL (InvertirOnline)', 'iol', '#00B140', 'wallet', 'AR', 'true', NULL),
  ('7626f335-ff99-45af-ac43-1cc6cac73a5d', 'Lemon', 'lemon', '#B5FF00', 'wallet', 'AR', 'true', NULL),
  ('a694bdfa-ab70-461b-b851-f66ec5769b14', 'Macro', 'macro', '#003366', 'bank', 'AR', 'true', NULL),
  ('899f84fa-ff00-44d7-b3ba-33aa32c1cd82', 'Mercado Pago', 'mercado-pago', '#009EE3', 'wallet', 'AR', 'true', NULL),
  ('4be51860-a8a2-4c5d-b0be-5b2959724cec', 'Nación', 'nacion', '#0055A5', 'bank', 'AR', 'true', NULL),
  ('112af5c6-f174-4c62-9cfa-2000e7a591b1', 'Naranja X', 'naranja-x', '#FF6600', 'wallet', 'AR', 'true', NULL),
  ('4b45ff84-5aa3-4a61-ad29-8fc224975da2', 'Patagonia', 'patagonia', '#00529B', 'bank', 'AR', 'true', NULL),
  ('3581649e-86e8-427e-9385-133f0d3ecb56', 'Personal Pay', 'personal-pay', '#00B4E6', 'wallet', 'AR', 'true', NULL),
  ('fb920bee-f185-433b-b55b-829c37e7c29e', 'Prex', 'prex', '#00BFA5', 'wallet', 'AR', 'true', NULL),
  ('67f27c3a-94ea-43eb-9cc2-5e5512e25497', 'Provincia', 'provincia', '#006633', 'bank', 'AR', 'true', NULL),
  ('8d3bf2c8-ca35-497c-95fe-6f2093394143', 'Santa Fe', 'santa-fe', '#009639', 'bank', 'AR', 'true', NULL),
  ('708fa42d-2513-4916-a930-a303638f09b2', 'Santander', 'santander', '#E31937', 'bank', 'AR', 'true', NULL),
  ('7205bba7-308b-4325-8094-2aab2ccfcd0c', 'Supervielle', 'supervielle', '#0076CE', 'bank', 'AR', 'true', NULL),
  ('a384a6da-e98a-4d68-851e-8aed7714d9e0', 'Ualá', 'uala', '#7B61FF', 'wallet', 'AR', 'true', NULL);

-- categories (20 rows)
INSERT INTO public.categories (id, user_id, name, canonical_name, icon, color, type, is_active, created_at, household_id) VALUES
  ('e789a2e3-7041-4c7e-b6af-21a7c83e222d', NULL, 'Comida', 'comida', '🍔', '#F59E0B', 'expense', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('878ec444-60ff-4c67-abb0-e3d00607f16a', NULL, 'Cuidado personal', 'cuidado-personal', '🧴', '#D946EF', 'expense', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('8be5ee91-2c45-41d0-abce-f105b94499c0', NULL, 'Educación', 'educacion', '📚', '#06B6D4', 'expense', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('661ddb81-d810-4023-b4f2-1d64e1592147', NULL, 'Entretenimiento', 'entretenimiento', '🎬', '#8B5CF6', 'expense', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('b6ac9d15-76c3-41d2-b048-b14e97f74c3a', NULL, 'Financiero', 'financiero', '🏦', '#6366F1', 'expense', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('61b501a5-f70e-4788-bf99-1513db93706a', NULL, 'Hogar', 'hogar', '🏠', '#14B8A6', 'expense', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('e9ea554f-bbdf-4ee2-9d23-8d02284bd58e', NULL, 'Impuestos', 'impuestos', '🏛️', '#EF4444', 'expense', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('dfc22ef5-b3f7-4cf2-b169-414bfb89a347', NULL, 'Otros gastos', 'otros-gastos', '📦', '#6B7280', 'expense', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('95e5c2f0-7fd8-4eeb-89cc-5255572b3624', NULL, 'Ropa y calzado', 'ropa-y-calzado', '👕', '#EC4899', 'expense', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('730787e5-1a65-4f0c-a64f-e55527da1c96', NULL, 'Salud', 'salud', '🏥', '#10B981', 'expense', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('72b6efe9-968d-498d-b714-4d6829adc0b7', NULL, 'Servicios', 'servicios', '⚡', '#F97316', 'expense', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('3665fe38-67cf-42f7-8057-9f8e243ae116', NULL, 'Tecnología', 'tecnologia', '📱', '#64748B', 'expense', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('b3c9d575-f519-49f7-8895-32abaf71d850', NULL, 'Transporte', 'transporte', '🚌', '#3B82F6', 'expense', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('26ec54c0-0346-4399-ae48-9f2914baabfb', NULL, 'Viajes / Escapadas', 'viajes-escapadas', '✈️', '#0EA5E9', 'expense', 'true', '2026-08-06 23:35:22.749305+00', NULL),
  ('92ab2f0f-b7dc-40ae-9c6f-bfe39c0c449e', NULL, 'Financiero', 'financiero-ingresos', '🏦', '#6366F1', 'income', 'true', '2026-06-17 21:01:27.736974+00', NULL),
  ('aff8d850-d8d7-4f1e-878b-17a6ab61e9e0', NULL, 'Freelance', 'freelance', '💻', '#0EA5E9', 'income', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('41498641-89d3-404a-a70a-d118e672fe11', NULL, 'Inversiones', 'inversiones', '📈', '#8B5CF6', 'income', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('017034c5-283f-4141-872c-c01de74c8cd1', NULL, 'Otros ingresos', 'otros-ingresos', '💰', '#6B7280', 'income', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('2fad3670-bd65-4bba-ba2a-e457edb63e6e', NULL, 'Reintegros / Cashback', 'reintegros-cashback', '🔄', '#F59E0B', 'income', 'false', '2026-05-17 22:54:40.014989+00', NULL),
  ('ff7f56a8-1325-4829-9310-f7879ef7ba97', NULL, 'Sueldo', 'sueldo', '💼', '#10B981', 'income', 'true', '2026-05-17 22:54:40.014989+00', NULL);

-- subcategories (82 rows)
INSERT INTO public.subcategories (id, category_id, user_id, name, canonical_name, is_active, created_at, household_id) VALUES
  ('37edbc3a-26ed-42ff-b4d7-87f6362932be', '017034c5-283f-4141-872c-c01de74c8cd1', NULL, 'Regalo recibido', 'regalo-recibido', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('3f957908-f384-49c9-b22b-e923ec480506', '017034c5-283f-4141-872c-c01de74c8cd1', NULL, 'Venta', 'venta', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('ff61ee14-b15c-4250-ab46-0a8a06c22f71', '26ec54c0-0346-4399-ae48-9f2914baabfb', NULL, 'Comida', 'viaje-comida', 'true', '2026-08-06 23:35:22.749305+00', NULL),
  ('d4ec02d8-4683-4712-949d-66e39b17bc19', '26ec54c0-0346-4399-ae48-9f2914baabfb', NULL, 'Excursiones', 'viaje-excursiones', 'true', '2026-08-06 23:35:22.749305+00', NULL),
  ('964f396f-6575-41b6-b191-13e7b53df73d', '26ec54c0-0346-4399-ae48-9f2914baabfb', NULL, 'Hospedaje', 'viaje-hospedaje', 'true', '2026-08-06 23:35:22.749305+00', NULL),
  ('44bafb3b-b22b-4d86-88e5-b1eb8b975fb1', '26ec54c0-0346-4399-ae48-9f2914baabfb', NULL, 'Transporte', 'viaje-transporte', 'true', '2026-08-06 23:35:22.749305+00', NULL),
  ('de3446fc-44b9-41bc-b579-6729223d22b9', '3665fe38-67cf-42f7-8057-9f8e243ae116', NULL, 'Apps y suscripciones', 'apps-y-suscripciones', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('215ba28d-f7af-4518-aa0e-1349af59ebf1', '3665fe38-67cf-42f7-8057-9f8e243ae116', NULL, 'Dispositivos', 'dispositivos', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('7bf8670e-5835-42a7-8526-9e064a33d0ac', '3665fe38-67cf-42f7-8057-9f8e243ae116', NULL, 'Gadgets', 'gadgets', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('a838157c-ef00-42d5-8e16-5ba39fe1c45f', '41498641-89d3-404a-a70a-d118e672fe11', NULL, 'Alquileres cobrados', 'alquileres-cobrados', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('202fd125-1987-432d-9a49-f37c1f2f5aef', '41498641-89d3-404a-a70a-d118e672fe11', NULL, 'Dividendos', 'dividendos', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('fc6f10a7-67fe-40d2-aa88-328dd61af469', '41498641-89d3-404a-a70a-d118e672fe11', NULL, 'Dólar / MEP', 'dolar-mep', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('718d9089-e06f-44ab-b9da-101f9bb50d12', '41498641-89d3-404a-a70a-d118e672fe11', NULL, 'Plazo fijo', 'plazo-fijo', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('be65c813-e4ed-44d6-ad20-19df9fcb830e', '61b501a5-f70e-4788-bf99-1513db93706a', NULL, 'Alquiler', 'alquiler', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('61df6a2f-6d54-45d4-8a35-5c16fa237b76', '61b501a5-f70e-4788-bf99-1513db93706a', NULL, 'Expensas', 'expensas', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('7094d4e1-6606-4d49-90b0-b532c5b6b8c2', '61b501a5-f70e-4788-bf99-1513db93706a', NULL, 'Limpieza', 'limpieza', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('53c221b2-0fde-4e0b-ab3a-7b57cbd1c5be', '61b501a5-f70e-4788-bf99-1513db93706a', NULL, 'Muebles', 'muebles', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('d618276c-e3b4-4b7b-b0bd-4a4180c48d59', '61b501a5-f70e-4788-bf99-1513db93706a', NULL, 'Reparaciones', 'reparaciones', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('fe44388e-8be4-488f-ba95-ac15d5ed4c47', '61b501a5-f70e-4788-bf99-1513db93706a', NULL, 'Seguro Hogar', 'seguro-hogar', 'true', '2026-06-18 13:38:10.741858+00', NULL),
  ('15ef97b2-196d-49fc-a49c-d980e9242b68', '661ddb81-d810-4023-b4f2-1d64e1592147', NULL, 'Cine', 'cine', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('75154bc0-f154-4a62-8fe4-3a65c1c42437', '661ddb81-d810-4023-b4f2-1d64e1592147', NULL, 'Juegos', 'juegos', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('b8547f37-b221-42c7-b458-bba35aaee74c', '661ddb81-d810-4023-b4f2-1d64e1592147', NULL, 'Juntadas', 'juntadas', 'true', '2026-08-06 23:35:22.749305+00', NULL),
  ('8b49bc12-9d51-4c50-b6d1-9c26d775fcbc', '661ddb81-d810-4023-b4f2-1d64e1592147', NULL, 'Netflix / Streaming', 'netflix-streaming', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('91117726-d7b5-433a-95fc-6b43b0cd43ce', '661ddb81-d810-4023-b4f2-1d64e1592147', NULL, 'Salidas', 'salidas', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('9287a9ef-914d-4be2-b2b1-71e68040691f', '72b6efe9-968d-498d-b714-4d6829adc0b7', NULL, 'Agua', 'agua', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('86058dcc-885c-43a6-be94-81f12aa623fb', '72b6efe9-968d-498d-b714-4d6829adc0b7', NULL, 'Cable / TV', 'cable-tv', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('3ccd9868-d48a-4eb4-8178-a4c5674aecd5', '72b6efe9-968d-498d-b714-4d6829adc0b7', NULL, 'Celular', 'celular', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('06d8854b-3e19-4b03-994f-8cfbac3350b0', '72b6efe9-968d-498d-b714-4d6829adc0b7', NULL, 'Gas', 'gas', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('3d47f560-aefb-4d04-a5ee-1e56ee1378a6', '72b6efe9-968d-498d-b714-4d6829adc0b7', NULL, 'Internet', 'internet', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('171b87f6-ca68-4834-b491-4bf18ed043bf', '72b6efe9-968d-498d-b714-4d6829adc0b7', NULL, 'Luz', 'luz', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('db2b6dcc-3087-47c4-a143-2fbbc7354912', '730787e5-1a65-4f0c-a64f-e55527da1c96', NULL, 'Farmacia', 'farmacia', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('f9269c86-d63c-4b6c-a263-5c898bd1cd12', '730787e5-1a65-4f0c-a64f-e55527da1c96', NULL, 'Médico', 'medico', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('d653a435-5d81-4890-8016-d2d6f1ea36a2', '730787e5-1a65-4f0c-a64f-e55527da1c96', NULL, 'Obra social', 'obra-social', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('f61415a8-c3a2-4c4f-a4ba-ba8ad5edcc3c', '730787e5-1a65-4f0c-a64f-e55527da1c96', NULL, 'Prepaga', 'prepaga', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('a801fe23-920a-4ec0-b41e-a00a18d3ccbf', '878ec444-60ff-4c67-abb0-e3d00607f16a', NULL, 'Cosmética / Higiene', 'cosmetica-higiene', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('1d370342-62f2-4529-86ce-c08f320a1a15', '878ec444-60ff-4c67-abb0-e3d00607f16a', NULL, 'Gimnasio', 'gimnasio', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('99a07ea0-afec-4176-8fb7-caba5761705b', '878ec444-60ff-4c67-abb0-e3d00607f16a', NULL, 'Peluquería', 'peluqueria', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('abd76d15-be58-4627-84ff-11da547c1a16', '878ec444-60ff-4c67-abb0-e3d00607f16a', NULL, 'Skin care', 'skin-care', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('f13ff5b5-1e3f-462b-b632-71a9a52d9fcd', '8be5ee91-2c45-41d0-abce-f105b94499c0', NULL, 'Cuota colegio', 'cuota-colegio', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('930d5538-b51e-40e3-98d9-33c3eac34214', '8be5ee91-2c45-41d0-abce-f105b94499c0', NULL, 'Cursos', 'cursos', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('8e24431e-e91c-4b6b-bea5-d30404b38b87', '8be5ee91-2c45-41d0-abce-f105b94499c0', NULL, 'Universidad', 'universidad', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('b6c6ec8a-86d7-4238-a8d4-8a56fa7055c7', '8be5ee91-2c45-41d0-abce-f105b94499c0', NULL, 'Útiles / Libros', 'utiles-libros', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('9d80fec3-c0bd-4130-b332-ba50e5c37b5b', '92ab2f0f-b7dc-40ae-9c6f-bfe39c0c449e', NULL, 'Intereses ganados', 'intereses-ganados', 'true', '2026-06-17 21:01:27.736974+00', NULL),
  ('7db38e1b-073f-4499-8a45-961073d9b318', '95e5c2f0-7fd8-4eeb-89cc-5255572b3624', NULL, 'Accesorios', 'accesorios', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('4c01ba05-bb8a-4dff-9b6f-c8f4e85638bc', '95e5c2f0-7fd8-4eeb-89cc-5255572b3624', NULL, 'Calzado', 'calzado', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('958ef700-0ed3-419c-b8f8-9ea6407631da', '95e5c2f0-7fd8-4eeb-89cc-5255572b3624', NULL, 'Ropa', 'ropa', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('3f3abe4b-eade-421b-97d3-ef2e47fb3044', 'aff8d850-d8d7-4f1e-878b-17a6ab61e9e0', NULL, 'Honorarios', 'honorarios', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('60baa3a5-2537-4cba-81fa-a61580e48370', 'aff8d850-d8d7-4f1e-878b-17a6ab61e9e0', NULL, 'Proyectos', 'proyectos', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('5b77fbdf-cc96-4e9e-bc5e-cb2e584a2d1e', 'b3c9d575-f519-49f7-8895-32abaf71d850', NULL, 'Combustible', 'nafta', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('c559383b-9ab0-48ff-a7c0-e3b40ad467ef', 'b3c9d575-f519-49f7-8895-32abaf71d850', NULL, 'Estacionamiento', 'estacionamiento', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('2d527927-014a-4f18-87d0-2893f54bd8d7', 'b3c9d575-f519-49f7-8895-32abaf71d850', NULL, 'Patente', 'patente', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('0fcc3465-a277-4f05-801f-69d780a204df', 'b3c9d575-f519-49f7-8895-32abaf71d850', NULL, 'Peajes', 'peajes', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('6f4e728f-ff0c-4cd1-8914-6654e97e9abe', 'b3c9d575-f519-49f7-8895-32abaf71d850', NULL, 'Seguro auto', 'seguro-auto', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('2cb74da6-8377-4ade-ba69-a052ba40fb04', 'b3c9d575-f519-49f7-8895-32abaf71d850', NULL, 'Service / Mecánico', 'service-mecanico', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('189cb9df-645f-47c0-bb05-3f28b7581aa8', 'b3c9d575-f519-49f7-8895-32abaf71d850', NULL, 'Transporte público', 'transporte-publico', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('8db3fe42-6f30-4294-b71c-962b6d081e20', 'b3c9d575-f519-49f7-8895-32abaf71d850', NULL, 'Uber / Cabify', 'uber-cabify', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('d2eef3eb-e365-44a6-b8c2-e2cd9166af50', 'b3c9d575-f519-49f7-8895-32abaf71d850', NULL, 'VTV', 'vtv', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('b105805f-7595-4712-81a8-a19656a5020d', 'b6ac9d15-76c3-41d2-b048-b14e97f74c3a', NULL, 'Comisión compra USD', 'comision-compra-usd', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('00893082-4e47-48e6-9887-73f4b60446e2', 'b6ac9d15-76c3-41d2-b048-b14e97f74c3a', NULL, 'Comisiones bancarias', 'comisiones-bancarias', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('f9c0c809-6fde-487e-93a5-b9ce6fd33da9', 'b6ac9d15-76c3-41d2-b048-b14e97f74c3a', NULL, 'Compra dólar / MEP', 'compra-dolar-mep', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('52746fa8-0ff7-4719-91db-e65030ce5da1', 'b6ac9d15-76c3-41d2-b048-b14e97f74c3a', NULL, 'Constitución plazo fijo', 'constitucion-plazo-fijo', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('53f09f41-fcbd-4ec7-9f1f-bac19c771c6c', 'b6ac9d15-76c3-41d2-b048-b14e97f74c3a', NULL, 'Cuota Préstamo', 'cuota-prestamo', 'true', '2026-06-18 13:38:10.741858+00', NULL),
  ('e609eee6-bc36-4957-934d-99156e84c07e', 'b6ac9d15-76c3-41d2-b048-b14e97f74c3a', NULL, 'Intereses cuenta remunerada', 'intereses-cuenta-remunerada', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('3328b859-1cc1-4179-9402-4c53a80bb99f', 'dfc22ef5-b3f7-4cf2-b169-414bfb89a347', NULL, 'Donaciones', 'donaciones', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('5f9392c7-caf7-47e9-b629-957463631823', 'dfc22ef5-b3f7-4cf2-b169-414bfb89a347', NULL, 'Regalos', 'regalos', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('e428e440-5aad-4526-9433-681c163a0c4f', 'e789a2e3-7041-4c7e-b6af-21a7c83e222d', NULL, 'Cafetería', 'cafeteria', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('1b3f94d3-eddb-4509-b68e-cf0c68f873d1', 'e789a2e3-7041-4c7e-b6af-21a7c83e222d', NULL, 'Carnicería', 'carniceria', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('8da5bc48-9bda-497b-867c-4c160b5fee16', 'e789a2e3-7041-4c7e-b6af-21a7c83e222d', NULL, 'Kiosco / Almacén', 'kiosco-almacen', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('80b4e365-d313-49d7-8945-d679faad9f76', 'e789a2e3-7041-4c7e-b6af-21a7c83e222d', NULL, 'PedidosYa', 'pedidosya', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('3ebb2941-7ec6-4a6a-aa24-204e460048ef', 'e789a2e3-7041-4c7e-b6af-21a7c83e222d', NULL, 'Rappi', 'rappi', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('3ac7c0cc-da4f-46cf-a9c5-46dd7686aee1', 'e789a2e3-7041-4c7e-b6af-21a7c83e222d', NULL, 'Restaurante', 'restaurante', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('4b1475f2-cb3a-49f0-8abf-e9ac4cb4eca2', 'e789a2e3-7041-4c7e-b6af-21a7c83e222d', NULL, 'Supermercado', 'supermercado', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('e673952d-53cf-4ad7-af89-16faa242e502', 'e789a2e3-7041-4c7e-b6af-21a7c83e222d', NULL, 'Verdulería', 'verduleria', 'true', '2026-05-25 14:45:18.091569+00', NULL),
  ('48080a97-021d-4e32-9c83-4ceb1c52801f', 'e9ea554f-bbdf-4ee2-9d23-8d02284bd58e', NULL, 'Impuesto de sellos', 'impuesto-de-sellos', 'true', '2026-05-17 22:54:40.014989+00', NULL),
  ('e9e8ebd1-22df-42b2-ba9b-918b48975951', 'e9ea554f-bbdf-4ee2-9d23-8d02284bd58e', NULL, 'IVA servicios digitales', 'iva-servicios-digitales', 'true', '2026-12-04 21:56:25.264459+00', NULL),
  ('8d3ca0ac-bb72-4035-b9bb-9e8dfafa4cf3', 'e9ea554f-bbdf-4ee2-9d23-8d02284bd58e', NULL, 'Monotributo', 'monotributo', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('8d18689d-bf75-4608-9f55-f70451598fde', 'e9ea554f-bbdf-4ee2-9d23-8d02284bd58e', NULL, 'Percepción a cuenta de Ganancias', 'percepcion-ganancias', 'true', '2026-12-04 21:56:25.264459+00', NULL),
  ('6ba31775-6fae-4321-bdc1-3527ffd797c4', 'e9ea554f-bbdf-4ee2-9d23-8d02284bd58e', NULL, 'Percepción de Ingresos Brutos', 'percepcion-iibb', 'true', '2026-12-04 21:56:25.264459+00', NULL),
  ('070ea3ba-190e-4945-ad3a-65102f620d14', 'e9ea554f-bbdf-4ee2-9d23-8d02284bd58e', NULL, 'Tasas municipales', 'tasas-municipales', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('5b930463-ffb0-4a1e-aeb1-9ea7bb730645', 'ff7f56a8-1325-4829-9310-f7879ef7ba97', NULL, 'Aguinaldo', 'aguinaldo', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('94113dbd-b1a6-47a5-b2a0-168ca4ae2c25', 'ff7f56a8-1325-4829-9310-f7879ef7ba97', NULL, 'Bono', 'bono', 'true', '2026-06-04 01:01:05.201134+00', NULL),
  ('fa8722ec-f14c-48c8-a82b-140677a3386b', 'ff7f56a8-1325-4829-9310-f7879ef7ba97', NULL, 'Salario', 'salario', 'true', '2026-06-04 01:01:05.201134+00', NULL);

COMMIT;
