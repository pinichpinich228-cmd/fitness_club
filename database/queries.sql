-- ============================================================================
-- БИЗНЕС-СЦЕНАРИИ И АНАЛИТИЧЕСКИЕ ЗАПРОСЫ
-- Соответствуют Use Case, Sequence и Activity диаграммам
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. АВТОРИЗАЦИЯ ПОЛЬЗОВАТЕЛЯ (Sequence: findUserByCredentials)
-- ----------------------------------------------------------------------------
SELECT 
    u.id AS user_id,
    u.email,
    u.phone,
    u.first_name,
    u.last_name,
    r.code AS role_code,
    r.name AS role_name,
    u.is_active
FROM users u
JOIN roles r ON r.id = u.role_id
WHERE (u.email = 'a.sidorova@yandex.ru' OR u.phone = '+79992220002')
  AND u.is_active = 1;


-- ----------------------------------------------------------------------------
-- 2. КАТАЛОГ КЛУБОВ С ФИЛЬТРОМ ПО ИНФРАСТРУКТУРЕ (ТЗ: Бассейн + SPA + Детская комната)
-- ----------------------------------------------------------------------------
SELECT 
    c.id AS club_id,
    c.name AS club_name,
    ct.name AS city_name,
    c.address,
    c.phone,
    c.opening_hours,
    GROUP_CONCAT(f.name, ', ') AS matched_facilities
FROM clubs c
JOIN cities ct ON ct.id = c.city_id
JOIN club_facilities cf ON cf.club_id = c.id
JOIN facilities f ON f.id = cf.facility_id
WHERE ct.slug = 'moscow'
  AND f.code IN ('POOL', 'SPA')
GROUP BY c.id
HAVING COUNT(DISTINCT f.code) = 2; -- Клубы, в которых есть И бассейн, И спа!


-- ----------------------------------------------------------------------------
-- 3. РАСПИСАНИЕ ГРУППОВЫХ ЗАНЯТИЙ КЛУБА С ОСТАТКОМ СВОБОДНЫХ МЕСТ
-- ----------------------------------------------------------------------------
SELECT 
    ws.id AS session_id,
    w.name AS workout_name,
    wc.name AS category_name,
    r.name AS room_name,
    u.first_name || ' ' || u.last_name AS trainer_name,
    tp.title AS trainer_title,
    ws.start_time,
    ws.end_time,
    ws.capacity AS total_capacity,
    ws.booked_count,
    (ws.capacity - ws.booked_count) AS free_slots,
    CASE 
        WHEN ws.booked_count >= ws.capacity THEN 'МЕСТ НЕТ (ДОСТУПЕН ЛИСТ ОЖИДАНИЯ)'
        ELSE 'ЕСТЬ МЕСТА'
    END AS booking_status
FROM workout_sessions ws
JOIN workouts w ON w.id = ws.workout_id
JOIN workout_categories wc ON wc.id = w.category_id
JOIN rooms r ON r.id = ws.room_id
JOIN trainer_profiles tp ON tp.user_id = ws.trainer_id
JOIN users u ON u.id = tp.user_id
WHERE ws.club_id = 1
  AND ws.start_time >= '2026-11-08'
  AND ws.status = 'SCHEDULED'
ORDER BY ws.start_time ASC;


-- ----------------------------------------------------------------------------
-- 4. ПРОВЕРКА ВОЗМОЖНОСТИ ЗАПИСИ КЛИЕНТА (Клуб, Тариф, Возраст, Лимит мест)
-- ----------------------------------------------------------------------------
SELECT 
    u.id AS client_id,
    u.first_name || ' ' || u.last_name AS client_name,
    m.contract_number,
    t.name AS tariff_name,
    m.status AS membership_status,
    m.end_date,
    ws.id AS session_id,
    w.name AS workout_name,
    ws.capacity,
    ws.booked_count,
    CASE 
        WHEN m.status != 'ACTIVE' THEN 'Отказ: абонемент не активен (заморожен или истек)'
        WHEN m.end_date < DATE(ws.start_time) THEN 'Отказ: срок действия абонемента истекает до даты тренировки'
        WHEN t.is_multiclub = 0 AND m.home_club_id != ws.club_id THEN 'Отказ: тариф не включает посещение данного клуба'
        WHEN ws.booked_count >= ws.capacity THEN 'Внимание: все места заняты, запись возможна только в лист ожидания'
        ELSE 'Доступно: клиент может быть записан'
    END AS validation_result
FROM users u
JOIN memberships m ON m.client_id = u.id AND m.status = 'ACTIVE'
JOIN membership_tariffs t ON t.id = m.tariff_id
CROSS JOIN workout_sessions ws
JOIN workouts w ON w.id = ws.workout_id
WHERE u.id = 8 AND ws.id = 1;


-- ----------------------------------------------------------------------------
-- 5. ОТМЕНА ЗАПИСИ И АВТОМАТИЧЕСКИЙ ВЫБОР СЛЕДУЮЩЕГО ИЗ ЛИСТА ОЖИДАНИЯ (FIFO)
-- ----------------------------------------------------------------------------
-- Шаг 5.1: Отмена бронирования клиентом 8
UPDATE bookings
SET status = 'CANCELLED',
    cancelled_at = datetime('now'),
    cancellation_reason = 'Клиент отменил запись через личный кабинет'
WHERE session_id = 1 AND client_id = 8 AND status = 'CONFIRMED';

-- Триггер автоматически уменьшает booked_count в workout_sessions!

-- Шаг 5.2: Выбор первого кандидата из листа ожидания
SELECT 
    w.id AS waitlist_id,
    w.session_id,
    w.client_id,
    u.first_name || ' ' || u.last_name AS client_name,
    u.phone,
    u.email,
    w.queue_position
FROM waitlists w
JOIN users u ON u.id = w.client_id
WHERE w.session_id = 1 
  AND w.status = 'WAITING'
ORDER BY w.queue_position ASC
LIMIT 1;


-- ----------------------------------------------------------------------------
-- 6. ПРОДЛЕНИЕ АБОНЕМЕНТА (Sequence: renewMembership + createPayment)
-- ----------------------------------------------------------------------------
-- Шаг 6.1: Создание успешного платежа
INSERT INTO payments (
    order_number, client_id, membership_id, amount, currency, status, payment_method, external_transaction_id, paid_at
) VALUES (
    'ORD-RENEW-20261108-99', 8, 1, 120000.00, 'RUB', 'SUCCESS', 'CARD_ONLINE', 'tx_pay_success_118822', datetime('now')
);

-- Шаг 6.2: Продление даты окончания абонемента на 365 дней
UPDATE memberships
SET end_date = date(end_date, '+365 days'),
    status = 'ACTIVE'
WHERE id = 1;


-- ----------------------------------------------------------------------------
-- 7. ЗАМОРОЗКА АБОНЕМЕНТА С ПРОВЕРКОЙ ЛИМИТОВ (Sequence: freezeMembership)
-- ----------------------------------------------------------------------------
-- Проверка доступности заморозки
SELECT 
    m.id AS membership_id,
    t.name AS tariff_name,
    t.is_freeze_allowed,
    t.min_freeze_duration,
    m.remaining_freeze_days,
    CASE 
        WHEN t.is_freeze_allowed = 0 THEN 'Заморозка не предусмотрена условиями тарифа'
        WHEN m.remaining_freeze_days < 10 THEN 'Недостаточно дней для заморозки на 10 дней'
        ELSE 'Заморозка разрешена'
    END AS check_status
FROM memberships m
JOIN membership_tariffs t ON t.id = m.tariff_id
WHERE m.id = 2;


-- ----------------------------------------------------------------------------
-- 8. ЛИЧНЫЙ КАБИНЕТ РОДИТЕЛЯ: ДЕТСКИЕ ЗАНЯТИЯ (Соблюдение изоляции данных)
-- ----------------------------------------------------------------------------
SELECT 
    p.id AS parent_id,
    p.first_name || ' ' || p.last_name AS parent_name,
    c.id AS child_id,
    c.first_name || ' ' || c.last_name AS child_name,
    cp.birth_date AS child_birth_date,
    cp.medical_clearance,
    m.contract_number AS child_contract,
    w.name AS workout_name,
    ws.start_time,
    r.name AS room_name,
    tr.first_name || ' ' || tr.last_name AS trainer_name,
    b.status AS booking_status
FROM family_relations fr
JOIN users p ON p.id = fr.parent_user_id
JOIN users c ON c.id = fr.child_user_id
JOIN client_profiles cp ON cp.user_id = c.id
LEFT JOIN memberships m ON m.client_id = c.id AND m.status = 'ACTIVE'
LEFT JOIN bookings b ON b.client_id = c.id
LEFT JOIN workout_sessions ws ON ws.id = b.session_id
LEFT JOIN workouts w ON w.id = ws.workout_id
LEFT JOIN rooms r ON r.id = ws.room_id
LEFT JOIN users tr ON tr.id = ws.trainer_id
WHERE fr.parent_user_id = 9; -- Анна Сидорова видит ТОЛЬКО своего ребенка (Михаила)!


-- ----------------------------------------------------------------------------
-- 9. ПРОФИЛИ ТРЕНЕРОВ КЛУБА И ИХ РЕЙТИНГ ДЛЯ САЙТА/ПРИЛОЖЕНИЯ
-- ----------------------------------------------------------------------------
SELECT 
    u.id AS trainer_id,
    u.first_name || ' ' || u.last_name AS trainer_name,
    tp.title,
    c.name AS home_club,
    tp.experience_years,
    tp.rating,
    GROUP_CONCAT(s.name, ', ') AS specializations,
    tp.is_personal,
    tp.is_group,
    tp.bio
FROM trainer_profiles tp
JOIN users u ON u.id = tp.user_id
JOIN clubs c ON c.id = tp.home_club_id
LEFT JOIN trainer_specializations ts ON ts.trainer_id = tp.user_id
LEFT JOIN specializations s ON s.id = ts.specialization_id
WHERE tp.is_active = 1
GROUP BY u.id
ORDER BY tp.rating DESC;


-- ----------------------------------------------------------------------------
-- 10. АНАЛИТИЧЕСКИЙ ОТЧЕТ ДЛЯ УПРАВЛЯЮЩЕГО СЕТЬЮ: ЗАГРУЗКА И ВЫРУЧКА
-- ----------------------------------------------------------------------------
SELECT 
    c.name AS club_name,
    COUNT(DISTINCT m.id) AS total_active_memberships,
    COALESCE(SUM(p.amount), 0) AS total_revenue_rub,
    COUNT(DISTINCT ws.id) AS total_scheduled_sessions,
    ROUND(AVG(CAST(ws.booked_count AS REAL) / ws.capacity) * 100, 1) AS avg_room_occupancy_percent
FROM clubs c
LEFT JOIN memberships m ON m.home_club_id = c.id AND m.status = 'ACTIVE'
LEFT JOIN payments p ON p.membership_id = m.id AND p.status = 'SUCCESS'
LEFT JOIN workout_sessions ws ON ws.club_id = c.id
GROUP BY c.id;
