-- ============================================================================
-- ТЕСТОВЫЕ ДАННЫЕ (SEED DATA) ДЛЯ СЕТИ ФИТНЕС-КЛУБОВ
-- Совместимо с PostgreSQL и SQLite
-- ============================================================================

-- 1. ГОРОДА
INSERT INTO cities (id, name, slug, timezone, is_active) VALUES
(1, 'Москва', 'moscow', 'Europe/Moscow', 1),
(2, 'Санкт-Петербург', 'spb', 'Europe/Moscow', 1),
(3, 'Сочи', 'sochi', 'Europe/Moscow', 1);

-- 2. КЛУБЫ
INSERT INTO clubs (id, city_id, name, slug, address, phone, email, opening_hours, latitude, longitude, description, main_photo_url, is_active) VALUES
(1, 1, 'Prime Fitness Сити', 'prime-city', 'Москва, Пресненская наб., 12, Башня Федерация', '+7 (495) 100-20-01', 'city@primefitness.ru', '06:30 - 23:30', 55.7494, 37.5370, 'Флагманский клуб с панорамным 25-метровым бассейном на 60 этаже', 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48', 1),
(2, 1, 'Prime Fitness Пресненский', 'prime-presnya', 'Москва, Рочдельская ул., 15, стр. 8', '+7 (495) 100-20-02', 'presnya@primefitness.ru', '07:00 - 23:00', 55.7569, 37.5684, 'Премиальный лофт-клуб с зоной кроссфита и авторскими спа-программами', 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f', 1),
(3, 2, 'Prime Fitness Невский', 'prime-nevsky', 'Санкт-Петербург, Невский пр-т, 114', '+7 (812) 200-30-01', 'nevsky@primefitness.ru', '07:00 - 23:00', 59.9320, 30.3600, 'Исторический особняк, термальный комплекс и бассейн с морской водой', 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f', 1);

-- 3. ИНФРАСТРУКТУРА (ФИЛЬТРЫ КАТАЛОГА)
INSERT INTO facilities (id, code, name, icon, description) VALUES
(1, 'POOL', 'Бассейн 25 метров', 'waves', 'Бассейн с современной системой озоновой очистки воды'),
(2, 'SPA', 'Термальный SPA-комплекс', 'spa', 'Финская сауна, турецкий хаммам, русская парная'),
(3, 'KIDS_CLUB', 'Детский клуб и секции', 'child_friendly', 'Детские спортивные секции, развивающие занятия и игровая комната'),
(4, 'CYCLE_STUDIO', 'Сайкл-студия с экранами', 'directions_bike', 'Студия высокоинтенсивных велотренировок'),
(5, 'MARTIAL_ARTS', 'Зона единоборств и ринг', 'sports_mma', 'Боксерский ринг, татами и снаряды для единоборств'),
(6, 'CROSSFIT', 'Кроссфит-арена', 'fitness_center', 'Функциональная рама, тяжелоатлетические помосты'),
(7, 'PARKING', 'Охраняемый паркинг', 'local_parking', 'Бесплатный подземный паркинг для членов клуба');

-- Привязка инфраструктуры к клубам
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
(3, 3, 'Детский клуб плавания');

-- 4. ЗАЛЫ И СТУДИИ КЛУБОВ
INSERT INTO rooms (id, club_id, name, capacity, room_type, is_active) VALUES
(1, 1, 'Зал групповых программ #1', 20, 'GROUP_STUDIO', 1),
(2, 1, 'Студия Йоги и Mind&Body', 15, 'MIND_BODY', 1),
(3, 1, 'Сайкл Студия IMAX', 18, 'CYCLE', 1),
(4, 1, 'Бассейн (Аква-зона)', 12, 'POOL', 1),
(5, 1, 'Детская студия "Юниор"', 12, 'CHILDREN', 1),
(6, 2, 'Кроссфит Бокс', 16, 'CROSSFIT', 1),
(7, 2, 'Зал боевых искусств', 14, 'MARTIAL_ARTS', 1),
(8, 3, 'Аква-комплекс Невский', 15, 'POOL', 1),
(9, 3, 'Зал группового фитнеса', 22, 'GROUP_STUDIO', 1);

-- 5. РОЛИ ПОЛЬЗОВАТЕЛЕЙ
INSERT INTO roles (id, code, name, description) VALUES
(1, 'CLIENT', 'Клиент', 'Член фитнес-клуба или потенциальный клиент'),
(2, 'TRAINER', 'Тренер', 'Инструктор групповых или персональных программ'),
(3, 'CLUB_ADMIN', 'Администратор клуба', 'Администратор на рецепции/кассе конкретного клуба'),
(4, 'NETWORK_ADMIN', 'Администратор сети', 'Управляющий всей федеральной сетью и сайтом'),
(5, 'SALES_MANAGER', 'Менеджер отдела продаж', 'Консультации, звонки и оформление договоров'),
(6, 'ACCOUNTANT', 'Бухгалтер', 'Финансовые операции и отчетность');

-- 6. ПОЛЬЗОВАТЕЛИ
INSERT INTO users (id, role_id, email, phone, password_hash, first_name, last_name, middle_name, is_active) VALUES
(1, 4, 'admin@primefitness.ru', '+79990000001', 'pbkdf2_sha256$hash_admin', 'Константин', 'Громов', 'Сергеевич', 1),
(2, 3, 'reception.city@primefitness.ru', '+79990000002', 'pbkdf2_sha256$hash_reception', 'Ольга', 'Белова', 'Игоревна', 1),
(3, 5, 'sales.city@primefitness.ru', '+79990000003', 'pbkdf2_sha256$hash_sales', 'Марина', 'Жукова', 'Павловна', 1),
-- Тренеры
(4, 2, 'a.smirnov@primefitness.ru', '+79991110001', 'pbkdf2_sha256$hash_tr1', 'Алексей', 'Смирнов', 'Викторович', 1),
(5, 2, 'e.volkova@primefitness.ru', '+79991110002', 'pbkdf2_sha256$hash_tr2', 'Елена', 'Волкова', 'Андреевна', 1),
(6, 2, 'd.sokolov@primefitness.ru', '+79991110003', 'pbkdf2_sha256$hash_tr3', 'Дмитрий', 'Соколов', 'Олегович', 1),
(7, 2, 'm.kuznetsova@primefitness.ru', '+79991110004', 'pbkdf2_sha256$hash_tr4', 'Мария', 'Кузнецова', 'Николаевна', 1),
-- Клиенты
(8, 1, 'i.petrov@gmail.com', '+79992220001', 'pbkdf2_sha256$hash_cl1', 'Иван', 'Петров', 'Владимирович', 1),
(9, 1, 'a.sidorova@yandex.ru', '+79992220002', 'pbkdf2_sha256$hash_cl2', 'Анна', 'Сидорова', 'Михайловна', 1),
(10, 1, 'm.sidorov.child@yandex.ru', '+79992220003', 'pbkdf2_sha256$hash_cl3', 'Михаил', 'Сидоров', 'Алексеевич', 1),
(11, 1, 's.morozov@mail.ru', '+79992220004', 'pbkdf2_sha256$hash_cl4', 'Сергей', 'Морозов', 'Артемович', 1);

-- Профили клиентов
INSERT INTO client_profiles (user_id, birth_date, gender, avatar_url, emergency_contact_name, emergency_contact_phone, medical_clearance, medical_notes) VALUES
(8, '1988-04-12', 'MALE', 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde', 'Ольга Петрова (жена)', '+79992229901', 1, 'Травма колена в 2021 году, восстановился'),
(9, '1990-09-25', 'FEMALE', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330', 'Алексей Сидоров (муж)', '+79992229902', 1, 'Без ограничений'),
(10, '2016-06-15', 'MALE', 'https://images.unsplash.com/photo-1543610892-0b1f7e6d8ac1', 'Анна Сидорова (мама)', '+79992220002', 1, 'Детская медицинская справка для бассейна действует до 2027-01-01'),
(11, '1995-11-03', 'MALE', 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61', 'Екатерина Морозова', '+79992229904', 1, 'Без ограничений');

-- Связь родителя и ребенка (Анна Сидорова -> Михаил Сидоров)
INSERT INTO family_relations (parent_user_id, child_user_id, relationship_type, can_manage_bookings, can_manage_membership) VALUES
(9, 10, 'PARENT', 1, 1);

-- 7. ПРОФИЛИ ТРЕНЕРОВ
INSERT INTO trainer_profiles (user_id, home_club_id, title, bio, experience_years, rating, avatar_url, is_personal, is_group, is_active) VALUES
(4, 1, 'Мастер-тренер', 'Мастер спорта по пауэрлифтингу. Специализация: набор мышечной массы, функциональный тренинг', 8, 4.95, 'https://images.unsplash.com/photo-1567013127542-490d757e51fc', 1, 1, 1),
(5, 1, 'Элит-инструктор', 'Сертифицированный преподаватель хатха-йоги (RYT 500) и пилатеса на реформере', 6, 4.98, 'https://images.unsplash.com/photo-1518611012118-696072aa579a', 1, 1, 1),
(6, 1, 'Старший тренер водных программ', 'Мастер спорта международного класса по плаванию, подготовка к триатлону', 10, 4.92, 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d', 1, 1, 1),
(7, 1, 'Инструктор детского фитнеса', 'Педагогическое образование, мастер спорта по художественной гимнастике', 5, 5.00, 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2', 1, 1, 1);

-- Специализации
INSERT INTO specializations (id, name, description) VALUES
(1, 'Силовой тренинг', 'Увеличение силы и гипертрофия мышц'),
(2, 'Кроссфит', 'Высокоинтенсивный функциональный тренинг'),
(3, 'Хатха-йога', 'Практика асан, дыхательных техник и гибкости'),
(4, 'Пилатес', 'Укрепление глубоких мышц кора и осанки'),
(5, 'Плавание', 'Обучение технике плавания кролем, брассом, баттерфляем'),
(6, 'Детская гимнастика', 'Развитие координации, гибкости и правильной осанки у детей');

INSERT INTO trainer_specializations (trainer_id, specialization_id) VALUES
(4, 1), (4, 2),
(5, 3), (5, 4),
(6, 5),
(7, 6);

-- 8. ТАРИФЫ
INSERT INTO membership_tariffs (id, name, code, description, duration_days, price, is_multiclub, access_start_time, access_end_time, is_freeze_allowed, max_freeze_days, min_freeze_duration, is_children_only, is_active) VALUES
(1, 'Prime Gold Multiclub (12 мес)', 'GOLD_MULTI_12M', 'Безлимитный доступ во все клубы сети, бассейн, спа, 45 дней заморозки', 365, 120000.00, 1, '06:30:00', '23:30:00', 1, 45, 7, 0, 1),
(2, 'Prime Silver Club (12 мес)', 'SILVER_SINGLE_12M', 'Полный день в одном выбранном клубе сети, 30 дней заморозки', 365, 85000.00, 0, '07:00:00', '23:00:00', 1, 30, 7, 0, 1),
(3, 'Morning Club (6 мес)', 'MORNING_6M', 'Утреннее посещение до 16:00 в выбранном клубе, 14 дней заморозки', 180, 45000.00, 0, '07:00:00', '16:00:00', 1, 14, 7, 0, 1),
(4, 'Prime Junior Kids (6 мес)', 'KIDS_6M', 'Детская карта: доступ в детские студии, детский бассейн и секции', 180, 36000.00, 0, '09:00:00', '20:00:00', 1, 20, 5, 1, 1),
(5, 'Test Drive (1 мес)', 'PROMO_1M', 'Пробный абонемент на 30 дней без возможности заморозки', 30, 12000.00, 0, '07:00:00', '23:00:00', 0, 0, 0, 0, 1);

-- Разрешенные клубы для моно-клубных тарифов
INSERT INTO tariff_allowed_clubs (tariff_id, club_id) VALUES
(2, 1), (2, 2), (2, 3),
(3, 1), (3, 2),
(4, 1), (4, 3);

-- 9. АБОНЕМЕНТЫ КЛИЕНТОВ
INSERT INTO memberships (id, contract_number, client_id, tariff_id, home_club_id, start_date, end_date, original_end_date, status, remaining_freeze_days, total_frozen_days, purchased_at, created_by_user_id) VALUES
(1, 'PF-2026-000101', 8, 1, 1, '2026-01-01', '2026-12-31', '2026-12-31', 'ACTIVE', 45, 0, '2026-01-01 10:00:00', 3),
(2, 'PF-2026-000102', 9, 2, 1, '2026-02-01', '2027-02-08', '2027-02-01', 'ACTIVE', 23, 7, '2026-02-01 11:30:00', 2),
(3, 'PF-2026-000103', 10, 4, 1, '2026-03-01', '2026-08-31', '2026-08-31', 'ACTIVE', 20, 0, '2026-03-01 15:00:00', 2),
(4, 'PF-2026-000104', 11, 5, 1, '2026-04-01', '2026-05-01', '2026-05-01', 'ACTIVE', 0, 0, '2026-04-01 12:00:00', 1);

-- История заморозки абонемента #2 (Анна Сидорова брала 7 дней заморозки)
INSERT INTO membership_freezes (id, membership_id, start_date, end_date, duration_days, reason, status, requested_at, approved_by_user_id, notes) VALUES
(1, 2, '2026-04-10', '2026-04-16', 7, 'Командировка в другой город', 'COMPLETED', '2026-04-05 09:30:00', 2, 'Одобрено администратором клуба');

-- 10. ПЛАТЕЖИ
INSERT INTO payments (id, order_number, client_id, membership_id, amount, currency, status, payment_method, external_transaction_id, created_at, paid_at, processed_by_user_id) VALUES
(1, 'ORD-20260101-001', 8, 1, 120000.00, 'RUB', 'SUCCESS', 'CARD_ONLINE', 'tx_cloudpayments_991823', '2026-01-01 10:00:00', '2026-01-01 10:02:15', NULL),
(2, 'ORD-20260201-002', 9, 2, 85000.00, 'RUB', 'SUCCESS', 'CARD_POS', 'pos_sber_449102', '2026-02-01 11:30:00', '2026-02-01 11:32:00', 2),
(3, 'ORD-20260301-003', 9, 3, 36000.00, 'RUB', 'SUCCESS', 'SBP', 'sbp_fastpay_772183', '2026-03-01 15:00:00', '2026-03-01 15:01:20', 2),
(4, 'ORD-20260401-004', 11, 4, 12000.00, 'RUB', 'SUCCESS', 'CARD_ONLINE', 'tx_cloudpayments_994411', '2026-04-01 12:00:00', '2026-04-01 12:01:45', NULL);

-- 11. КАТЕГОРИИ И ВИДЫ ТРЕНИРОВОК
INSERT INTO workout_categories (id, name, code, description, age_group, min_age, max_age, required_fitness_level, requires_medical_clearance) VALUES
(1, 'Силовой и функциональный тренинг', 'STRENGTH', 'Интенсивные тренировки для развития силы и выносливости', 'ADULT', 16, 80, 'ALL', 0),
(2, 'Mind & Body (Разум и тело)', 'MIND_BODY', 'Йога, пилатес, стретчинг для гармонии и осанки', 'ADULT', 14, 85, 'ALL', 0),
(3, 'Водные программы', 'AQUA', 'Тренировки в воде и уроки спортивного плавания', 'ALL', 7, 80, 'ALL', 1),
(4, 'Детские программы (Kids)', 'KIDS', 'Спортивная подготовка и развитие координации для детей', 'CHILD', 6, 12, 'ALL', 0);

INSERT INTO workouts (id, category_id, name, description, duration_minutes, intensity_level, is_active) VALUES
(1, 1, 'Силовая тренировка Body Pump', 'Силовая тренировка со штангой под зажигательную музыку', 55, 4, 1),
(2, 2, 'Хатха-йога и пранаяма', 'Классическая йога: асаны, дыхание и глубокое расслабление', 60, 2, 1),
(3, 3, 'Аква-аэробика и пресс', 'Аэробно-силовой комплекс в воде с аква-гантелями', 45, 3, 1),
(4, 4, 'Академия детского плавания', 'Обучение технике спортивного плавания для детей 6-12 лет', 45, 3, 1);

-- 12. СЕАНСЫ ТРЕНИРОВОК В РАСПИСАНИИ (Специально делаем одну с лимитом 2 для демонстрации листа ожидания)
INSERT INTO workout_sessions (id, club_id, room_id, workout_id, trainer_id, start_time, end_time, capacity, booked_count, status, booking_open_before_hours, booking_cancel_cutoff_hours) VALUES
(1, 1, 1, 1, 4, '2026-11-10 19:00:00', '2026-11-10 19:55:00', 2, 0, 'SCHEDULED', 168, 2), -- Лимит 2 места!
(2, 1, 2, 2, 5, '2026-11-11 10:00:00', '2026-11-11 11:00:00', 15, 0, 'SCHEDULED', 168, 2),
(3, 1, 4, 3, 6, '2026-11-11 12:00:00', '2026-11-11 12:45:00', 10, 0, 'SCHEDULED', 168, 2),
(4, 1, 5, 4, 7, '2026-11-12 16:00:00', '2026-11-12 16:45:00', 12, 0, 'SCHEDULED', 168, 2);

-- 13. БРОНИРОВАНИЯ И ЛИСТ ОЖИДАНИЯ
-- Записываем клиента 8 и клиента 9 на сессию #1 (заполняем оба доступных места)
INSERT INTO bookings (id, session_id, client_id, booked_by_user_id, status, booked_at) VALUES
(1, 1, 8, 8, 'CONFIRMED', '2026-11-08 10:00:00'),
(2, 1, 9, 9, 'CONFIRMED', '2026-11-08 11:00:00');

-- Запись ребенка (клиент 10) на детское плавание (сессия #4), оформленная мамой (клиент 9)
INSERT INTO bookings (id, session_id, client_id, booked_by_user_id, status, booked_at) VALUES
(3, 4, 10, 9, 'CONFIRMED', '2026-11-08 12:00:00');

-- Клиент 11 пытается записаться на сессию #1, но мест нет -> попадает в Лист ожидания на позицию 1!
INSERT INTO waitlists (id, session_id, client_id, requested_by_user_id, queue_position, status, created_at) VALUES
(1, 1, 11, 11, 1, 'WAITING', '2026-11-08 14:00:00');

-- 14. ЗАЯВКИ НА ПЕРСОНАЛЬНЫЕ ТРЕНИРОВКИ
INSERT INTO personal_trainings (id, client_id, trainer_id, club_id, room_id, requested_slot_start, requested_slot_end, status, notes) VALUES
(1, 8, 4, 1, 1, '2026-11-13 18:00:00', '2026-11-13 19:00:00', 'CONFIRMED', 'Индивидуальная тренировка: техника приседа и становой тяги');

-- 15. УВЕДОМЛЕНИЯ
INSERT INTO notifications (id, user_id, notification_type, title, message, is_read) VALUES
(1, 8, 'BOOKING_CONFIRMED', 'Запись подтверждена', 'Вы успешно записаны на занятие Body Pump Extreme на 10 ноября в 19:00 (Зал #1).', 1),
(2, 9, 'BOOKING_CONFIRMED', 'Детская секция: запись оформлена', 'Михаил Сидоров записан на занятие Junior Swim Academy на 12 ноября в 16:00.', 0),
(3, 11, 'SYSTEM', 'Лист ожидания', 'Вы добавлены в лист ожидания на Body Pump Extreme (позиция в очереди: 1). Мы пришлем уведомление, если освободится место.', 0);

-- 16. САЙТ: СТАТИЧЕСКИЕ СТРАНИЦЫ И НОВОСТИ
INSERT INTO site_pages (id, slug, title, content_html, meta_description, is_published, updated_by_user_id) VALUES
(1, 'about', 'О сети Prime Fitness', '<section><h2>Федеральная сеть премиум-фитнеса</h2><p>Prime Fitness — это синергия инноваций, авторских методик и пятизвездочного сервиса.</p></section>', 'Премиальные фитнес-клубы в Москве и Санкт-Петербурге', 1, 1),
(2, 'rules', 'Правила клуба', '<section><h2>Клубные правила и этикет</h2><ul><li>Обязательное наличие сменной спортивной обуви</li><li>Соблюдение расписания и отмена за 2 часа</li></ul></section>', 'Правила посещения и клубный договор', 1, 1);

INSERT INTO site_news (id, club_id, title, slug, excerpt, body_html, is_published, published_at) VALUES
(1, 1, 'Открытие нового термального бассейна в Сити', 'new-infinity-pool-city', 'В башне Федерация завершена модернизация панорамной аква-зоны с панорамным остеклением', '<article><p>Мы рады представить обновленный 25-метровый бассейн с минерализованной водой и системой противотока...</p></article>', 1, '2026-11-01 10:00:00'),
(2, NULL, 'Новая программа лояльности для семей с детьми', 'family-fitness-rewards', 'Специальные условия при покупке детской карты вместе со взрослым абонементом', '<article><p>Занимайтесь всей семьей! Родители могут комфортно бронировать тренировки для детей в едином приложении...</p></article>', 1, '2026-11-05 12:00:00');
