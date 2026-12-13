-- ============================================================================
-- ДЕМОНСТРАЦИОННЫЕ ДАННЫЕ ДЛЯ POSTGRESQL (pgAdmin 4)
-- ============================================================================

-- Очистка существующих данных при повторном запуске
TRUNCATE TABLE 
    site_news, site_pages, notifications, personal_trainings, waitlists, bookings,
    workout_sessions, workouts, workout_categories, payments, membership_freezes,
    memberships, tariff_allowed_clubs, membership_tariffs, trainer_specializations,
    specializations, trainer_profiles, family_link_requests, family_relations, client_profiles, users,
    roles, rooms, club_facilities, facilities, clubs, cities
RESTART IDENTITY CASCADE;

-- 1. ГОРОДА
INSERT INTO cities (id, name, slug, timezone, is_active) VALUES
(1, 'Москва', 'moscow', 'Europe/Moscow', TRUE),
(2, 'Санкт-Петербург', 'spb', 'Europe/Moscow', TRUE),
(3, 'Сочи', 'sochi', 'Europe/Moscow', TRUE);

-- 2. КЛУБЫ
INSERT INTO clubs (id, city_id, name, slug, address, phone, email, opening_hours, latitude, longitude, description, main_photo_url, is_active) VALUES
(1, 1, 'Prime Fitness Сити', 'prime-city', 'Москва, Пресненская наб., 12, Башня Федерация', '+7 (495) 100-20-01', 'city@primefitness.ru', '06:30 - 23:30', 55.7494, 37.5370, 'Флагманский клуб с панорамным 25-метровым бассейном на 60 этаже', 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48', TRUE),
(2, 1, 'Prime Fitness Пресненский', 'prime-presnya', 'Москва, Рочдельская ул., 15, стр. 8', '+7 (495) 100-20-02', 'presnya@primefitness.ru', '07:00 - 23:00', 55.7569, 37.5684, 'Премиальный лофт-клуб с зоной кроссфита и авторскими спа-программами', 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f', TRUE),
(3, 2, 'Prime Fitness Невский', 'prime-nevsky', 'Санкт-Петербург, Невский пр-т, 114', '+7 (812) 200-30-01', 'nevsky@primefitness.ru', '07:00 - 23:00', 59.9320, 30.3600, 'Исторический особняк, термальный комплекс и бассейн с морской водой', 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f', TRUE),
(4, 3, 'Prime Fitness Сочи', 'prime-sochi', 'Сочи, ул. Виноградная, 24', '+7 (862) 300-40-01', 'sochi@primefitness.ru', '07:00 - 23:00', 43.5855, 39.7231, 'Курортный клуб с панорамной аква-зоной и йога-студией с видом на море', 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f', TRUE);

-- 3. ИНФРАСТРУКТУРА
INSERT INTO facilities (id, code, name, icon, description) VALUES
(1, 'POOL', 'Бассейн 25 метров', 'waves', 'Бассейн с современной системой озоновой очистки воды'),
(2, 'SPA', 'Термальный SPA-комплекс', 'spa', 'Финская сауна, турецкий хаммам, русская парная'),
(3, 'KIDS_CLUB', 'Детский клуб и секции', 'child_friendly', 'Детские спортивные секции, развивающие занятия и игровая комната'),
(4, 'CYCLE_STUDIO', 'Сайкл-студия с экранами', 'directions_bike', 'Студия высокоинтенсивных велотренировок'),
(5, 'MARTIAL_ARTS', 'Зона единоборств и ринг', 'sports_mma', 'Боксерский ринг, татами и снаряды для единоборств'),
(6, 'CROSSFIT', 'Кроссфит-арена', 'fitness_center', 'Функциональная рама, тяжелоатлетические помосты'),
(7, 'PARKING', 'Охраняемый паркинг', 'local_parking', 'Бесплатный подземный паркинг для членов клуба');

INSERT INTO club_facilities (club_id, facility_id, description_override) VALUES
(1, 1, 'Панорамный бассейн на 60 этаже'),
(1, 2, 'Включает финскую сауну и снежную комнату'),
(1, 3, 'Детская комната с сертифицированными воспитателями'),
(1, 4, 'Студия с панорамными видео-маршрутами'),
(1, 7, '3 часа бесплатного подземного паркинга'),
(2, 2, 'Русская баня на дровах и хаммам'),
(2, 5, 'Профессиональный ринг для бокса'),
(2, 6, 'Оборудование Rogue Fitness'),
(2, 7, 'Парковка во внутреннем дворе'),
(3, 1, 'Бассейн с подогреваемой морской водой'),
(3, 2, 'Хаммам и соляная пещера'),
(3, 3, 'Детский клуб плавания'),
(4, 1, 'Панорамный бассейн с подогревом'),
(4, 2, 'SPA с морской солью'),
(4, 7, 'Парковка для членов клуба');

-- 4. ЗАЛЫ И СТУДИИ
INSERT INTO rooms (id, club_id, name, capacity, room_type, is_active) VALUES
(1, 1, 'Зал групповых программ #1', 20, 'GROUP_STUDIO', TRUE),
(2, 1, 'Студия Йоги и Mind&Body', 15, 'MIND_BODY', TRUE),
(3, 1, 'Сайкл Студия IMAX', 18, 'CYCLE', TRUE),
(4, 1, 'Бассейн (Аква-зона)', 12, 'POOL', TRUE),
(5, 1, 'Детская студия "Юниор"', 12, 'CHILDREN', TRUE),
(6, 2, 'Кроссфит Бокс', 16, 'CROSSFIT', TRUE),
(7, 2, 'Зал боевых искусств', 14, 'MARTIAL_ARTS', TRUE),
(8, 3, 'Аква-комплекс Невский', 15, 'POOL', TRUE),
(9, 3, 'Зал группового фитнеса', 22, 'GROUP_STUDIO', TRUE),
(10, 4, 'Зал групповых программ Сочи', 20, 'GROUP_STUDIO', TRUE),
(11, 4, 'Аква-студия Сочи', 15, 'POOL', TRUE),
(12, 4, 'Йога-студия с видом на море', 16, 'MIND_BODY', TRUE);

-- 5. РОЛИ
INSERT INTO roles (id, code, name, description) VALUES
(1, 'CLIENT', 'Клиент', 'Член фитнес-клуба или потенциальный клиент'),
(2, 'TRAINER', 'Тренер', 'Инструктор групповых или персональных программ'),
(3, 'CLUB_ADMIN', 'Администратор клуба', 'Администратор на рецепции/кассе конкретного клуба'),
(4, 'NETWORK_ADMIN', 'Администратор сети', 'Управляющий всей федеральной сетью и сайтом'),
(5, 'SALES_MANAGER', 'Менеджер отдела продаж', 'Консультации, звонки и оформление договоров'),
(6, 'ACCOUNTANT', 'Бухгалтер', 'Финансовые операции и отчетность');

-- 6. ПОЛЬЗОВАТЕЛИ
INSERT INTO users (id, role_id, email, phone, password_hash, first_name, last_name, middle_name, home_club_id, is_active) VALUES
(1, 4, 'admin@primefitness.ru', '+79990000001', 'pbkdf2_sha256$hash_admin', 'Константин', 'Громов', 'Сергеевич', NULL, TRUE),
(2, 3, 'reception.city@primefitness.ru', '+79990000002', 'pbkdf2_sha256$hash_reception', 'Ольга', 'Белова', 'Игоревна', 1, TRUE),
(3, 5, 'sales.city@primefitness.ru', '+79990000003', 'pbkdf2_sha256$hash_sales', 'Марина', 'Жукова', 'Павловна', 1, TRUE),
(4, 2, 'a.smirnov@primefitness.ru', '+79991110001', 'pbkdf2_sha256$hash_tr1', 'Алексей', 'Смирнов', 'Викторович', NULL, TRUE),
(5, 2, 'e.volkova@primefitness.ru', '+79991110002', 'pbkdf2_sha256$hash_tr2', 'Елена', 'Волкова', 'Андреевна', NULL, TRUE),
(6, 2, 'd.sokolov@primefitness.ru', '+79991110003', 'pbkdf2_sha256$hash_tr3', 'Дмитрий', 'Соколов', 'Олегович', NULL, TRUE),
(7, 2, 'm.kuznetsova@primefitness.ru', '+79991110004', 'pbkdf2_sha256$hash_tr4', 'Мария', 'Кузнецова', 'Николаевна', NULL, TRUE),
(8, 1, 'i.petrov@gmail.com', '+79992220001', 'pbkdf2_sha256$hash_cl1', 'Иван', 'Петров', 'Владимирович', NULL, TRUE),
(9, 1, 'a.sidorova@yandex.ru', '+79992220002', 'pbkdf2_sha256$hash_cl2', 'Анна', 'Сидорова', 'Михайловна', NULL, TRUE),
(10, 1, 'm.sidorov.child@yandex.ru', '+79992220003', 'pbkdf2_sha256$hash_cl3', 'Михаил', 'Сидоров', 'Алексеевич', NULL, TRUE),
(11, 1, 's.morozov@mail.ru', '+79992220004', 'pbkdf2_sha256$hash_cl4', 'Сергей', 'Морозов', 'Артемович', NULL, TRUE),
-- Тренеры других клубов
(15, 2, 'i.ivanova@primefitness.ru', '+79991110005', 'pbkdf2_sha256$hash_tr5', 'Ирина', 'Иванова', 'Петровна', NULL, TRUE),
(16, 2, 'p.vasilev@primefitness.ru', '+79991110006', 'pbkdf2_sha256$hash_tr6', 'Павел', 'Васильев', 'Сергеевич', NULL, TRUE),
(17, 2, 'e.orlova@primefitness.ru', '+79991110007', 'pbkdf2_sha256$hash_tr7', 'Елена', 'Орлова', 'Дмитриевна', NULL, TRUE),
-- Дети Ивана Петрова (демо-клиент)
(20, 1, 'a.petrov.child@gmail.com', '+79992220020', 'pbkdf2_sha256$hash_child1', 'Артём', 'Петров', 'Иванович', NULL, TRUE),
(21, 1, 'm.petrova.child@gmail.com', '+79992220021', 'pbkdf2_sha256$hash_child2', 'Милана', 'Петрова', 'Ивановна', NULL, TRUE);

INSERT INTO client_profiles (user_id, birth_date, gender, avatar_url, emergency_contact_name, emergency_contact_phone, medical_clearance, medical_notes) VALUES
(8, '1988-04-12', 'MALE', 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde', 'Ольга Петрова (жена)', '+79992229901', TRUE, 'Травма колена в 2021 году, восстановился'),
(9, '1990-09-25', 'FEMALE', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330', 'Алексей Сидоров (муж)', '+79992229902', TRUE, 'Без ограничений'),
(10, '2016-06-15', 'MALE', 'https://images.unsplash.com/photo-1543610892-0b1f7e6d8ac1', 'Анна Сидорова (мама)', '+79992220002', TRUE, 'Детская медицинская справка для бассейна действует до 2027-01-01'),
(11, '1995-11-03', 'MALE', 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61', 'Екатерина Морозова', '+79992229904', TRUE, 'Без ограничений'),
(20, '2017-03-08', 'MALE', NULL, 'Иван Петров (папа)', '+79992220001', FALSE, NULL),
(21, '2019-07-19', 'FEMALE', NULL, 'Иван Петров (папа)', '+79992220001', FALSE, NULL);

INSERT INTO family_relations (parent_user_id, child_user_id, relationship_type, can_manage_bookings, can_manage_membership) VALUES
(9, 10, 'PARENT', TRUE, TRUE),
(8, 20, 'PARENT', TRUE, TRUE),
(8, 21, 'PARENT', TRUE, TRUE);

-- 7. ТРЕНЕРЫ
INSERT INTO trainer_profiles (user_id, home_club_id, title, bio, experience_years, rating, avatar_url, is_personal, is_group, is_active) VALUES
(4, 1, 'Мастер-тренер', 'Мастер спорта по пауэрлифтингу. Специализация: набор мышечной массы, функциональный тренинг', 8, 4.95, 'https://images.unsplash.com/photo-1567013127542-490d757e51fc', TRUE, TRUE, TRUE),
(5, 1, 'Элит-инструктор', 'Сертифицированный преподаватель хатха-йоги (RYT 500) и пилатеса на реформере', 6, 4.98, 'https://images.unsplash.com/photo-1518611012118-696072aa579a', TRUE, TRUE, TRUE),
(6, 1, 'Старший тренер водных программ', 'Мастер спорта международного класса по плаванию, подготовка к триатлону', 10, 4.92, 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d', TRUE, TRUE, TRUE),
(7, 1, 'Инструктор детского фитнеса', 'Педагогическое образование, мастер спорта по художественной гимнастике', 5, 5.00, 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2', TRUE, TRUE, TRUE),
(15, 2, 'Тренер функционального тренинга', 'Сертифицированный тренер кроссфита и функциональной подготовки', 7, 4.88, 'https://images.unsplash.com/photo-1594381898411-846e7d193883', TRUE, TRUE, TRUE),
(16, 3, 'Инструктор водных программ', 'Преподаватель плавания и аква-аэробики, работа с разными возрастными группами', 9, 4.91, 'https://images.unsplash.com/photo-1530549387789-4c1017266635', TRUE, TRUE, TRUE),
(17, 4, 'Йога-тренер', 'Преподаватель хатха-йоги и пилатеса, индивидуальные и групповые занятия', 6, 4.96, 'https://images.unsplash.com/photo-1599901860904-17e6ed7083a0', TRUE, TRUE, TRUE);

INSERT INTO specializations (id, name, description) VALUES
(1, 'Силовой тренинг', 'Увеличение силы и гипертрофия мышц'),
(2, 'Кроссфит', 'Высокоинтенсивный функциональный тренинг'),
(3, 'Хатха-йога', 'Практика асан, дыхательных техник и гибкости'),
(4, 'Пилатес', 'Укрепление глубоких мышц кора и осанки'),
(5, 'Плавание', 'Обучение технике плавания кролем, брассом, баттерфляем'),
(6, 'Детская гимнастика', 'Развитие координации, гибкости и правильной осанки у детей');

INSERT INTO trainer_specializations (trainer_id, specialization_id) VALUES
(4, 1), (4, 2), (5, 3), (5, 4), (6, 5), (7, 6),
(15, 1), (15, 2), (16, 5), (16, 4), (17, 3), (17, 4);

-- 8. ТАРИФЫ
INSERT INTO membership_tariffs (id, name, code, description, duration_days, price, is_multiclub, access_start_time, access_end_time, is_freeze_allowed, max_freeze_days, min_freeze_duration, is_children_only, is_active) VALUES
(1, 'Золотой мультиклуб', 'GOLD_MULTI', 'Безлимитный доступ во все клубы сети, бассейн, спа, 45 дней заморозки', 365, 120000.00, TRUE, '06:30:00', '23:30:00', TRUE, 45, 7, FALSE, TRUE),
(2, 'Серебряный клубный', 'SILVER_SINGLE', 'Полный день в одном выбранном клубе сети, 30 дней заморозки', 365, 85000.00, FALSE, '07:00:00', '23:00:00', TRUE, 30, 7, FALSE, TRUE),
(3, 'Утренний клуб', 'MORNING', 'Утреннее посещение до 16:00 в выбранном клубе, 14 дней заморозки', 180, 45000.00, FALSE, '07:00:00', '16:00:00', TRUE, 14, 7, FALSE, TRUE),
(4, 'Детский Юниор', 'KIDS', 'Детская карта: доступ в детские студии, детский бассейн и секции', 180, 36000.00, FALSE, '09:00:00', '20:00:00', TRUE, 20, 5, TRUE, TRUE),
(5, 'Пробный визит', 'PROMO', 'Пробный абонемент без возможности заморозки', 30, 12000.00, FALSE, '07:00:00', '23:00:00', FALSE, 0, 0, FALSE, TRUE);

INSERT INTO tariff_allowed_clubs (tariff_id, club_id) VALUES
(2, 1), (2, 2), (2, 3), (2, 4),
(3, 1), (3, 2), (3, 4),
(4, 1), (4, 3), (4, 4);

-- 9. АБОНЕМЕНТЫ
INSERT INTO memberships (id, contract_number, client_id, tariff_id, home_club_id, start_date, end_date, original_end_date, status, remaining_freeze_days, total_frozen_days, purchased_at, created_by_user_id) VALUES
(1, 'PF-2026-000101', 8, 1, 1, '2026-01-01', '2026-12-31', '2026-12-31', 'ACTIVE', 45, 0, '2026-01-01 10:00:00+03', 3),
(2, 'PF-2026-000102', 9, 2, 1, '2026-02-01', '2027-02-08', '2027-02-01', 'ACTIVE', 23, 7, '2026-02-01 11:30:00+03', 2),
(3, 'PF-2026-000103', 10, 4, 1, '2026-03-01', '2026-08-31', '2026-08-31', 'ACTIVE', 20, 0, '2026-03-01 15:00:00+03', 2),
(4, 'PF-2026-000104', 11, 5, 1, '2026-04-01', '2026-05-01', '2026-05-01', 'ACTIVE', 0, 0, '2026-04-01 12:00:00+03', 1);

INSERT INTO membership_freezes (id, membership_id, start_date, end_date, duration_days, reason, status, requested_at, approved_by_user_id, notes) VALUES
(1, 2, '2026-04-10', '2026-04-16', 7, 'Командировка в другой город', 'COMPLETED', '2026-04-05 09:30:00+03', 2, 'Одобрено администратором клуба');

-- 10. ПЛАТЕЖИ
INSERT INTO payments (id, order_number, client_id, membership_id, amount, currency, status, payment_method, external_transaction_id, created_at, paid_at, processed_by_user_id) VALUES
(1, 'ORD-20260101-001', 8, 1, 120000.00, 'RUB', 'SUCCESS', 'CARD_ONLINE', 'tx_cloudpayments_991823', '2026-01-01 10:00:00+03', '2026-01-01 10:02:15+03', NULL),
(2, 'ORD-20260201-002', 9, 2, 85000.00, 'RUB', 'SUCCESS', 'CARD_POS', 'pos_sber_449102', '2026-02-01 11:30:00+03', '2026-02-01 11:32:00+03', 2),
(3, 'ORD-20260301-003', 9, 3, 36000.00, 'RUB', 'SUCCESS', 'SBP', 'sbp_fastpay_772183', '2026-03-01 15:00:00+03', '2026-03-01 15:01:20+03', 2),
(4, 'ORD-20260401-004', 11, 4, 12000.00, 'RUB', 'SUCCESS', 'CARD_ONLINE', 'tx_cloudpayments_994411', '2026-04-01 12:00:00+03', '2026-04-01 12:01:45+03', NULL);

-- 11. ПРОГРАММЫ ТРЕНИРОВОК
INSERT INTO workout_categories (id, name, code, description, age_group, min_age, max_age, required_fitness_level, requires_medical_clearance) VALUES
(1, 'Силовой и функциональный тренинг', 'STRENGTH', 'Интенсивные тренировки для развития силы и выносливости', 'ADULT', 16, 80, 'ALL', FALSE),
(2, 'Mind & Body (Разум и тело)', 'MIND_BODY', 'Йога, пилатес, стретчинг для гармонии и осанки', 'ADULT', 14, 85, 'ALL', FALSE),
(3, 'Водные программы', 'AQUA', 'Тренировки в воде и уроки спортивного плавания', 'ALL', 7, 80, 'ALL', TRUE),
(4, 'Детские программы (Kids)', 'KIDS', 'Спортивная подготовка и развитие координации для детей', 'CHILD', 6, 12, 'ALL', FALSE);

INSERT INTO workouts (id, category_id, name, description, duration_minutes, intensity_level, is_active) VALUES
(1, 1, 'Силовая тренировка Body Pump', 'Силовая тренировка со штангой под зажигательную музыку', 55, 4, TRUE),
(2, 2, 'Хатха-йога и пранаяма', 'Классическая йога: асаны, дыхание и глубокое расслабление', 60, 2, TRUE),
(3, 3, 'Аква-аэробика и пресс', 'Аэробно-силовой комплекс в воде с аква-гантелями', 45, 3, TRUE),
(4, 4, 'Академия детского плавания', 'Обучение технике спортивного плавания для детей 6-12 лет', 45, 3, TRUE),
(5, 4, 'Детская гимнастика и координация', 'Игровая программа для развития координации, гибкости и осанки', 45, 2, TRUE);

-- 12. СЕАНСЫ В РАСПИСАНИИ
INSERT INTO workout_sessions (id, club_id, room_id, workout_id, trainer_id, start_time, end_time, capacity, booked_count, status, booking_open_before_hours, booking_cancel_cutoff_hours) VALUES
(1, 1, 1, 1, 4, '2026-11-10 19:00:00+03', '2026-11-10 19:55:00+03', 2, 0, 'SCHEDULED', 168, 2),
(2, 1, 2, 2, 5, '2026-11-11 10:00:00+03', '2026-11-11 11:00:00+03', 15, 0, 'SCHEDULED', 168, 2),
(3, 1, 4, 3, 6, '2026-11-11 12:00:00+03', '2026-11-11 12:45:00+03', 10, 0, 'SCHEDULED', 168, 2),
(4, 1, 5, 4, 7, '2026-11-12 16:00:00+03', '2026-11-12 16:45:00+03', 12, 0, 'SCHEDULED', 168, 2),
-- Будущие занятия: декабрь 2026 и январь 2027
(5, 1, 1, 1, 4, '2026-12-05 19:00:00+03', '2026-12-05 19:55:00+03', 20, 0, 'SCHEDULED', 168, 2),
(6, 2, 6, 1, 15, '2026-12-12 18:30:00+03', '2026-12-12 19:25:00+03', 16, 0, 'SCHEDULED', 168, 2),
(7, 3, 8, 3, 16, '2027-01-15 12:00:00+03', '2027-01-15 12:45:00+03', 15, 0, 'SCHEDULED', 168, 2),
(8, 4, 12, 2, 17, '2027-01-22 10:00:00+03', '2027-01-22 11:00:00+03', 16, 0, 'SCHEDULED', 168, 2),
-- Детские занятия с кнопкой «Записать ребенка»
(9, 1, 5, 4, 7, '2026-12-06 11:00:00+03', '2026-12-06 11:45:00+03', 12, 0, 'SCHEDULED', 168, 2),
(10, 1, 5, 5, 7, '2026-12-20 11:00:00+03', '2026-12-20 11:45:00+03', 12, 0, 'SCHEDULED', 168, 2);

-- 13. БРОНИРОВАНИЯ И ОЧЕРЕДЬ
INSERT INTO bookings (id, session_id, client_id, booked_by_user_id, status, booked_at) VALUES
(1, 1, 8, 8, 'CONFIRMED', '2026-11-08 10:00:00+03'),
(2, 1, 9, 9, 'CONFIRMED', '2026-11-08 11:00:00+03'),
(3, 4, 10, 9, 'CONFIRMED', '2026-11-08 12:00:00+03');

INSERT INTO waitlists (id, session_id, client_id, requested_by_user_id, queue_position, status, created_at) VALUES
(1, 1, 11, 11, 1, 'WAITING', '2026-11-08 14:00:00+03');

-- 14. ПЕРСОНАЛЬНЫЕ ТРЕНИРОВКИ
INSERT INTO personal_trainings (id, client_id, trainer_id, club_id, room_id, requested_slot_start, requested_slot_end, status, notes) VALUES
(1, 8, 4, 1, 1, '2026-11-13 18:00:00+03', '2026-11-13 19:00:00+03', 'CONFIRMED', 'Индивидуальная тренировка: техника приседа и становой тяги');

-- 15. УВЕДОМЛЕНИЯ
INSERT INTO notifications (id, user_id, notification_type, title, message, is_read) VALUES
(1, 8, 'BOOKING_CONFIRMED', 'Запись подтверждена', 'Вы успешно записаны на занятие Body Pump Extreme на 10 ноября в 19:00 (Зал #1).', TRUE),
(2, 9, 'BOOKING_CONFIRMED', 'Детская секция: запись оформлена', 'Михаил Сидоров записан на занятие Junior Swim Academy на 12 ноября в 16:00.', FALSE),
(3, 11, 'SYSTEM', 'Лист ожидания', 'Вы добавлены в лист ожидания на Body Pump Extreme (позиция в очереди: 1). Мы пришлем уведомление, если освободится место.', FALSE);

-- 16. САЙТ СЕТИ
INSERT INTO site_pages (id, slug, title, content_html, meta_description, is_published, updated_by_user_id) VALUES
(1, 'about', 'О сети Prime Fitness', '<section><h2>Федеральная сеть премиум-фитнеса</h2><p>Prime Fitness — это синергия инноваций, авторских методик и пятизвездочного сервиса.</p></section>', 'Премиальные фитнес-клубы в Москве и Санкт-Петербурге', TRUE, 1),
(2, 'rules', 'Правила клуба', '<section><h2>Клубные правила и этикет</h2><ul><li>Обязательное наличие сменной спортивной обуви</li><li>Соблюдение расписания и отмена за 2 часа</li></ul></section>', 'Правила посещения и клубный договор', TRUE, 1);

INSERT INTO site_news (id, club_id, title, slug, excerpt, body_html, is_published, published_at) VALUES
(1, 1, 'Открытие нового термального бассейна в Сити', 'new-infinity-pool-city', 'В башне Федерация завершена модернизация панорамной аква-зоны с панорамным остеклением', '<article><p>Мы рады представить обновленный 25-метровый бассейн с минерализованной водой и системой противотока...</p></article>', TRUE, '2026-11-01 10:00:00+03'),
(2, NULL, 'Новая программа лояльности для семей с детьми', 'family-fitness-rewards', 'Специальные условия при покупке детской карты вместе со взрослым абонементом', '<article><p>Занимайтесь всей семьей! Родители могут комфортно бронировать тренировки для детей в едином приложении...</p></article>', TRUE, '2026-11-05 12:00:00+03');

-- ============================================================================
-- СИНХРОНИЗАЦИЯ SERIAL-ПОСЛЕДОВАТЕЛЬНОСТЕЙ (чтобы автоинкремент продолжился корректно)
-- ============================================================================
SELECT setval(pg_get_serial_sequence('cities', 'id'), COALESCE(MAX(id), 1)) FROM cities;
SELECT setval(pg_get_serial_sequence('clubs', 'id'), COALESCE(MAX(id), 1)) FROM clubs;
SELECT setval(pg_get_serial_sequence('facilities', 'id'), COALESCE(MAX(id), 1)) FROM facilities;
SELECT setval(pg_get_serial_sequence('rooms', 'id'), COALESCE(MAX(id), 1)) FROM rooms;
SELECT setval(pg_get_serial_sequence('roles', 'id'), COALESCE(MAX(id), 1)) FROM roles;
SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE(MAX(id), 1)) FROM users;
SELECT setval(pg_get_serial_sequence('family_relations', 'id'), COALESCE(MAX(id), 1)) FROM family_relations;
SELECT setval(pg_get_serial_sequence('specializations', 'id'), COALESCE(MAX(id), 1)) FROM specializations;
SELECT setval(pg_get_serial_sequence('membership_tariffs', 'id'), COALESCE(MAX(id), 1)) FROM membership_tariffs;
SELECT setval(pg_get_serial_sequence('memberships', 'id'), COALESCE(MAX(id), 1)) FROM memberships;
SELECT setval(pg_get_serial_sequence('membership_freezes', 'id'), COALESCE(MAX(id), 1)) FROM membership_freezes;
SELECT setval(pg_get_serial_sequence('payments', 'id'), COALESCE(MAX(id), 1)) FROM payments;
SELECT setval(pg_get_serial_sequence('workout_categories', 'id'), COALESCE(MAX(id), 1)) FROM workout_categories;
SELECT setval(pg_get_serial_sequence('workouts', 'id'), COALESCE(MAX(id), 1)) FROM workouts;
SELECT setval(pg_get_serial_sequence('workout_sessions', 'id'), COALESCE(MAX(id), 1)) FROM workout_sessions;
SELECT setval(pg_get_serial_sequence('bookings', 'id'), COALESCE(MAX(id), 1)) FROM bookings;
SELECT setval(pg_get_serial_sequence('waitlists', 'id'), COALESCE(MAX(id), 1)) FROM waitlists;
SELECT setval(pg_get_serial_sequence('personal_trainings', 'id'), COALESCE(MAX(id), 1)) FROM personal_trainings;
SELECT setval(pg_get_serial_sequence('notifications', 'id'), COALESCE(MAX(id), 1)) FROM notifications;
SELECT setval(pg_get_serial_sequence('site_pages', 'id'), COALESCE(MAX(id), 1)) FROM site_pages;
SELECT setval(pg_get_serial_sequence('site_news', 'id'), COALESCE(MAX(id), 1)) FROM site_news;
