-- ============================================================================
-- БАЗА ДАННЫХ СЕТИ ФИТНЕС-КЛУБОВ ПРЕМИУМ-КЛАССА
-- СУБД: PostgreSQL 14+
-- Описание: Полная схема БД с поддержкой мульти-филиальности,
-- ролей, тарифов, абонементов, заморозок, расписания, листа ожидания,
-- детских программ, профилей тренеров и сайта сети.
-- ============================================================================

-- Включаем расширение для генерации UUID при необходимости
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 0. ОЧИСТКА ПРИ ПОВТОРНОМ ЗАПУСКЕ (DROP IF EXISTS)
-- ============================================================================

DROP TABLE IF EXISTS site_news CASCADE;
DROP TABLE IF EXISTS site_pages CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS personal_trainings CASCADE;
DROP TABLE IF EXISTS waitlists CASCADE;
DROP TABLE IF EXISTS bookings CASCADE;
DROP TABLE IF EXISTS workout_sessions CASCADE;
DROP TABLE IF EXISTS workouts CASCADE;
DROP TABLE IF EXISTS workout_categories CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS membership_freezes CASCADE;
DROP TABLE IF EXISTS memberships CASCADE;
DROP TABLE IF EXISTS tariff_allowed_clubs CASCADE;
DROP TABLE IF EXISTS membership_tariffs CASCADE;
DROP TABLE IF EXISTS trainer_specializations CASCADE;
DROP TABLE IF EXISTS specializations CASCADE;
DROP TABLE IF EXISTS trainer_profiles CASCADE;
DROP TABLE IF EXISTS family_link_requests CASCADE;
DROP TABLE IF EXISTS family_relations CASCADE;
DROP TABLE IF EXISTS client_profiles CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS roles CASCADE;
DROP TABLE IF EXISTS rooms CASCADE;
DROP TABLE IF EXISTS club_facilities CASCADE;
DROP TABLE IF EXISTS facilities CASCADE;
DROP TABLE IF EXISTS clubs CASCADE;
DROP TABLE IF EXISTS cities CASCADE;

DROP TYPE IF EXISTS role_code CASCADE;
DROP TYPE IF EXISTS membership_status CASCADE;
DROP TYPE IF EXISTS freeze_status CASCADE;
DROP TYPE IF EXISTS payment_status CASCADE;
DROP TYPE IF EXISTS payment_method CASCADE;
DROP TYPE IF EXISTS workout_session_status CASCADE;
DROP TYPE IF EXISTS booking_status CASCADE;
DROP TYPE IF EXISTS waitlist_status CASCADE;
DROP TYPE IF EXISTS personal_session_status CASCADE;
DROP TYPE IF EXISTS notification_type CASCADE;
DROP TYPE IF EXISTS fitness_level CASCADE;
DROP TYPE IF EXISTS age_group CASCADE;

-- ============================================================================
-- 1. СИСТЕМНЫЕ ПЕРЕЧИСЛЕНИЯ (ENUMs)
-- ============================================================================

CREATE TYPE role_code AS ENUM (
    'CLIENT', 
    'TRAINER', 
    'CLUB_ADMIN', 
    'NETWORK_ADMIN', 
    'SALES_MANAGER', 
    'ACCOUNTANT'
);

CREATE TYPE membership_status AS ENUM (
    'PENDING', 
    'ACTIVE', 
    'FROZEN', 
    'EXPIRED', 
    'TERMINATED'
);

CREATE TYPE freeze_status AS ENUM (
    'REQUESTED', 
    'APPROVED', 
    'ACTIVE', 
    'COMPLETED', 
    'REJECTED', 
    'CANCELLED'
);

CREATE TYPE payment_status AS ENUM (
    'PENDING', 
    'SUCCESS', 
    'FAILED', 
    'REFUNDED'
);

CREATE TYPE payment_method AS ENUM (
    'CARD_ONLINE', 
    'CARD_POS', 
    'CASH', 
    'SBP', 
    'BANK_TRANSFER'
);

CREATE TYPE workout_session_status AS ENUM (
    'SCHEDULED', 
    'IN_PROGRESS', 
    'COMPLETED', 
    'CANCELLED'
);

CREATE TYPE booking_status AS ENUM (
    'CONFIRMED', 
    'CANCELLED', 
    'ATTENDED', 
    'NO_SHOW'
);

CREATE TYPE waitlist_status AS ENUM (
    'WAITING', 
    'OFFERED', 
    'CONVERTED', 
    'EXPIRED', 
    'CANCELLED'
);

CREATE TYPE personal_session_status AS ENUM (
    'REQUESTED', 
    'CONFIRMED', 
    'REJECTED', 
    'COMPLETED', 
    'CANCELLED'
);

CREATE TYPE notification_type AS ENUM (
    'SCHEDULE_CHANGE', 
    'BOOKING_CONFIRMED', 
    'WAITLIST_OFFER', 
    'MEMBERSHIP_EXPIRING', 
    'FREEZE_STATUS', 
    'SYSTEM'
);

CREATE TYPE fitness_level AS ENUM (
    'ALL', 
    'BEGINNER', 
    'INTERMEDIATE', 
    'ADVANCED'
);

CREATE TYPE age_group AS ENUM (
    'ALL', 
    'ADULT', 
    'TEEN', 
    'CHILD'
);

-- ============================================================================
-- 2. ГЕОГРАФИЯ, КЛУБЫ И ИНФРАСТРУКТУРА
-- ============================================================================

-- Города присутствия сети
CREATE TABLE cities (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    slug VARCHAR(100) NOT NULL UNIQUE,
    timezone VARCHAR(50) NOT NULL DEFAULT 'Europe/Moscow',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Фитнес-клубы сети
CREATE TABLE clubs (
    id SERIAL PRIMARY KEY,
    city_id INT NOT NULL REFERENCES cities(id) ON DELETE RESTRICT,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(150) NOT NULL UNIQUE,
    address TEXT NOT NULL,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(100) NOT NULL,
    opening_hours VARCHAR(100) NOT NULL DEFAULT '07:00 - 23:00',
    latitude NUMERIC(9, 6),
    longitude NUMERIC(9, 6),
    description TEXT,
    main_photo_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Элементы инфраструктуры для каталога с фильтрами (бассейн, спа, сайкл-студия и т.д.)
CREATE TABLE facilities (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    icon VARCHAR(100),
    description TEXT
);

-- Связь клубов с элементами инфраструктуры (M2M)
CREATE TABLE club_facilities (
    club_id INT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    facility_id INT NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    description_override TEXT,
    PRIMARY KEY (club_id, facility_id)
);

-- Залы / студии в клубе
CREATE TABLE rooms (
    id SERIAL PRIMARY KEY,
    club_id INT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    capacity INT NOT NULL CHECK (capacity > 0),
    room_type VARCHAR(50) NOT NULL DEFAULT 'GROUP_STUDIO', -- 'POOL', 'GYM', 'CYCLE', 'MARTIAL_ARTS', 'CHILDREN'
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_club_room_name UNIQUE (club_id, name)
);

-- ============================================================================
-- 3. ПОЛЬЗОВАТЕЛИ, РОЛИ, ПРОФИЛИ И РОДИТЕЛЬСКИЙ ДОСТУП
-- ============================================================================

-- Роли пользователей
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    code role_code NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description TEXT
);

-- Основная таблица учетных записей (пользователи платформы)
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(30) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    home_club_id INT REFERENCES clubs(id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Профиль клиента (дополнительные персональные и медицинские данные)
CREATE TABLE client_profiles (
    user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    birth_date DATE,
    gender VARCHAR(10) CHECK (gender IN ('MALE', 'FEMALE', 'OTHER')),
    avatar_url TEXT,
    emergency_contact_name VARCHAR(150),
    emergency_contact_phone VARCHAR(30),
    medical_clearance BOOLEAN NOT NULL DEFAULT FALSE,
    medical_notes TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Связь родителей и детей: "родитель может управлять детскими занятиями,
-- но не получает доступ к данным других членов семьи"
CREATE TABLE family_relations (
    id SERIAL PRIMARY KEY,
    parent_user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    child_user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    relationship_type VARCHAR(50) NOT NULL DEFAULT 'PARENT', -- 'PARENT', 'GUARDIAN'
    can_manage_bookings BOOLEAN NOT NULL DEFAULT TRUE,
    can_manage_membership BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_parent_child UNIQUE (parent_user_id, child_user_id),
    CONSTRAINT chk_parent_not_child CHECK (parent_user_id <> child_user_id)
);

-- Запрос на семейную связь: ребёнок подтверждает родителя перед появлением связи
CREATE TABLE family_link_requests (
    id SERIAL PRIMARY KEY,
    parent_user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    child_user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    relationship_type VARCHAR(50) NOT NULL DEFAULT 'PARENT',
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'REJECTED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    confirmed_at TIMESTAMPTZ,
    CONSTRAINT chk_request_parent_not_child CHECK (parent_user_id <> child_user_id)
);

-- ============================================================================
-- 4. ТРЕНЕРСКИЙ СОСТАВ И СПЕЦИАЛИЗАЦИИ
-- ============================================================================

-- Профиль тренера
CREATE TABLE trainer_profiles (
    user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    home_club_id INT NOT NULL REFERENCES clubs(id) ON DELETE RESTRICT,
    title VARCHAR(100) NOT NULL, -- например 'Мастер-тренер', 'Инструктор высшей категории'
    bio TEXT,
    experience_years INT NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
    rating NUMERIC(3, 2) NOT NULL DEFAULT 5.00 CHECK (rating >= 1.00 AND rating <= 5.00),
    avatar_url TEXT,
    is_personal BOOLEAN NOT NULL DEFAULT TRUE,
    is_group BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- Справочник спортивных специализаций
CREATE TABLE specializations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT
);

-- Специализации тренеров (M2M)
CREATE TABLE trainer_specializations (
    trainer_id INT NOT NULL REFERENCES trainer_profiles(user_id) ON DELETE CASCADE,
    specialization_id INT NOT NULL REFERENCES specializations(id) ON DELETE CASCADE,
    PRIMARY KEY (trainer_id, specialization_id)
);

-- ============================================================================
-- 5. ТАРИФЫ, АБОНЕМЕНТЫ И ЗАМОРОЗКИ
-- ============================================================================

-- Виды членства (тарифные планы)
CREATE TABLE membership_tariffs (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    duration_days INT NOT NULL CHECK (duration_days > 0),
    price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
    is_multiclub BOOLEAN NOT NULL DEFAULT FALSE, -- мультикарты (доступ во все клубы сети)
    access_start_time TIME NOT NULL DEFAULT '07:00:00', -- ограничения по времени (утренние/полный день)
    access_end_time TIME NOT NULL DEFAULT '23:00:00',
    is_freeze_allowed BOOLEAN NOT NULL DEFAULT TRUE, -- "заморозка доступна не для всех тарифов"
    max_freeze_days INT NOT NULL DEFAULT 0 CHECK (max_freeze_days >= 0), -- "только на ограниченный срок"
    min_freeze_duration INT NOT NULL DEFAULT 7 CHECK (min_freeze_duration >= 0),
    is_children_only BOOLEAN NOT NULL DEFAULT FALSE, -- для детских карт
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Ограничение тарифа конкретными клубами (если не multiclub и разрешено в нескольких)
CREATE TABLE tariff_allowed_clubs (
    tariff_id INT NOT NULL REFERENCES membership_tariffs(id) ON DELETE CASCADE,
    club_id INT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    PRIMARY KEY (tariff_id, club_id)
);

-- Купленные абонементы клиентов
CREATE TABLE memberships (
    id SERIAL PRIMARY KEY,
    contract_number VARCHAR(50) NOT NULL UNIQUE,
    client_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    tariff_id INT NOT NULL REFERENCES membership_tariffs(id) ON DELETE RESTRICT,
    home_club_id INT NOT NULL REFERENCES clubs(id) ON DELETE RESTRICT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    original_end_date DATE NOT NULL,
    status membership_status NOT NULL DEFAULT 'PENDING',
    remaining_freeze_days INT NOT NULL DEFAULT 0 CHECK (remaining_freeze_days >= 0),
    total_frozen_days INT NOT NULL DEFAULT 0 CHECK (total_frozen_days >= 0),
    purchased_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by_user_id INT REFERENCES users(id) ON DELETE SET NULL, -- администратор или онлайн
    CONSTRAINT chk_membership_dates CHECK (end_date >= start_date)
);

-- История и заявки на заморозку абонемента
CREATE TABLE membership_freezes (
    id SERIAL PRIMARY KEY,
    membership_id INT NOT NULL REFERENCES memberships(id) ON DELETE CASCADE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    duration_days INT NOT NULL CHECK (duration_days > 0),
    reason TEXT NOT NULL,
    status freeze_status NOT NULL DEFAULT 'APPROVED',
    requested_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    approved_by_user_id INT REFERENCES users(id) ON DELETE SET NULL,
    cancellation_date TIMESTAMPTZ,
    notes TEXT,
    CONSTRAINT chk_freeze_dates CHECK (end_date >= start_date)
);

-- ============================================================================
-- 6. ПЛАТЕЖИ И ФИНАНСОВЫЕ ТРАНЗАКЦИИ
-- ============================================================================

CREATE TABLE payments (
    id SERIAL PRIMARY KEY,
    order_number VARCHAR(64) NOT NULL UNIQUE,
    client_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    membership_id INT REFERENCES memberships(id) ON DELETE SET NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'RUB',
    status payment_status NOT NULL DEFAULT 'PENDING',
    payment_method payment_method NOT NULL,
    external_transaction_id VARCHAR(150),
    error_message TEXT,
    processed_by_user_id INT REFERENCES users(id) ON DELETE SET NULL, -- кассир/админ
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paid_at TIMESTAMPTZ
);

-- ============================================================================
-- 7. ПРОГРАММЫ ТРЕНИРОВОК, РАСПИСАНИЕ И ЛИСТ ОЖИДАНИЯ
-- ============================================================================

-- Категории программ (Йога, Силовые, Аква, Единоборства, Детские)
CREATE TABLE workout_categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    code VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    age_group age_group NOT NULL DEFAULT 'ALL',
    min_age INT DEFAULT 0,
    max_age INT DEFAULT 120,
    required_fitness_level fitness_level NOT NULL DEFAULT 'ALL',
    requires_medical_clearance BOOLEAN NOT NULL DEFAULT FALSE
);

-- Конкретные виды тренировок (Power Pump, Hatha Yoga, Aqua Splash, Kids Karate)
CREATE TABLE workouts (
    id SERIAL PRIMARY KEY,
    category_id INT NOT NULL REFERENCES workout_categories(id) ON DELETE RESTRICT,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    duration_minutes INT NOT NULL DEFAULT 55 CHECK (duration_minutes > 0),
    intensity_level INT NOT NULL DEFAULT 3 CHECK (intensity_level BETWEEN 1 AND 5),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- Расписание групповых занятий (Workout Sessions)
CREATE TABLE workout_sessions (
    id SERIAL PRIMARY KEY,
    club_id INT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    room_id INT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
    workout_id INT NOT NULL REFERENCES workouts(id) ON DELETE RESTRICT,
    trainer_id INT NOT NULL REFERENCES trainer_profiles(user_id) ON DELETE RESTRICT,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    capacity INT NOT NULL CHECK (capacity > 0),
    booked_count INT NOT NULL DEFAULT 0 CHECK (booked_count >= 0),
    status workout_session_status NOT NULL DEFAULT 'SCHEDULED',
    booking_open_before_hours INT NOT NULL DEFAULT 168 CHECK (booking_open_before_hours >= 0), -- за 7 дней
    booking_cancel_cutoff_hours INT NOT NULL DEFAULT 2 CHECK (booking_cancel_cutoff_hours >= 0),
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_session_times CHECK (end_time > start_time),
    CONSTRAINT chk_session_capacity CHECK (booked_count <= capacity)
);

-- Записи клиентов на тренировки
CREATE TABLE bookings (
    id SERIAL PRIMARY KEY,
    session_id INT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
    client_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    booked_by_user_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT, -- сам клиент или родитель
    status booking_status NOT NULL DEFAULT 'CONFIRMED',
    booked_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    CONSTRAINT uq_session_client_booking UNIQUE (session_id, client_id)
);

-- Лист ожидания (FIFO очередь при отсутствии свободных мест)
CREATE TABLE waitlists (
    id SERIAL PRIMARY KEY,
    session_id INT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
    client_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    requested_by_user_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    queue_position INT NOT NULL CHECK (queue_position > 0),
    status waitlist_status NOT NULL DEFAULT 'WAITING',
    offer_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_session_client_waitlist UNIQUE (session_id, client_id)
);

-- Заявки и сессии персональных тренировок
CREATE TABLE personal_trainings (
    id SERIAL PRIMARY KEY,
    client_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    trainer_id INT NOT NULL REFERENCES trainer_profiles(user_id) ON DELETE RESTRICT,
    club_id INT NOT NULL REFERENCES clubs(id) ON DELETE RESTRICT,
    room_id INT REFERENCES rooms(id) ON DELETE SET NULL,
    requested_slot_start TIMESTAMPTZ NOT NULL,
    requested_slot_end TIMESTAMPTZ NOT NULL,
    status personal_session_status NOT NULL DEFAULT 'REQUESTED',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_personal_times CHECK (requested_slot_end > requested_slot_start)
);

-- ============================================================================
-- 8. СИСТЕМА УВЕДОМЛЕНИЙ И CMS САЙТА
-- ============================================================================

-- Уведомления пользователей (изменение расписания, очередь, заморозка и т.д.)
CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notification_type notification_type NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Статические и информационные страницы сайта
CREATE TABLE site_pages (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(100) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    content_html TEXT NOT NULL,
    meta_description TEXT,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by_user_id INT REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Новости и акции сети фитнес-клубов
CREATE TABLE site_news (
    id SERIAL PRIMARY KEY,
    club_id INT REFERENCES clubs(id) ON DELETE CASCADE, -- NULL = для всей сети
    title VARCHAR(200) NOT NULL,
    slug VARCHAR(200) NOT NULL UNIQUE,
    excerpt TEXT,
    body_html TEXT NOT NULL,
    cover_image_url TEXT,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    published_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 9. ИНДЕКСЫ ДЛЯ ОПТИМИЗАЦИИ ВЫСОКОНАГРУЖЕННЫХ ЗАПРОСОВ
-- ============================================================================

-- Быстрый поиск клубов по городу
CREATE INDEX idx_clubs_city_id ON clubs(city_id);

-- Поиск расписания клуба в заданном диапазоне дат/времени
CREATE INDEX idx_workout_sessions_club_time ON workout_sessions(club_id, start_time, end_time);
CREATE INDEX idx_workout_sessions_trainer ON workout_sessions(trainer_id, start_time);
CREATE INDEX idx_workout_sessions_status ON workout_sessions(status);

-- Поиск активных абонементов клиента
CREATE INDEX idx_memberships_client_status ON memberships(client_id, status);
CREATE INDEX idx_memberships_end_date ON memberships(end_date);

-- Поиск записей клиента
CREATE INDEX idx_bookings_client_status ON bookings(client_id, status);
CREATE INDEX idx_bookings_session_id ON bookings(session_id);

-- Поиск в листе ожидания по порядку очереди
CREATE INDEX idx_waitlist_session_queue ON waitlists(session_id, queue_position) WHERE status = 'WAITING';

-- Непрочитанные уведомления пользователя
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read) WHERE is_read = FALSE;

-- ============================================================================
-- 10. ТРИГГЕРЫ И ХРАНИМЫЕ ПРОЦЕДУРЫ ДЛЯ БИЗНЕС-ЛОГИКИ
-- ============================================================================

-- Функция 1: Автоматический пересчет booked_count при бронировании/отмене
CREATE OR REPLACE FUNCTION trg_update_booked_count_func()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT' AND NEW.status = 'CONFIRMED') THEN
        UPDATE workout_sessions
        SET booked_count = booked_count + 1
        WHERE id = NEW.session_id;
    ELSIF (TG_OP = 'UPDATE') THEN
        IF (OLD.status = 'CONFIRMED' AND NEW.status <> 'CONFIRMED') THEN
            UPDATE workout_sessions
            SET booked_count = booked_count - 1
            WHERE id = NEW.session_id;
        ELSIF (OLD.status <> 'CONFIRMED' AND NEW.status = 'CONFIRMED') THEN
            UPDATE workout_sessions
            SET booked_count = booked_count + 1
            WHERE id = NEW.session_id;
        END IF;
    ELSIF (TG_OP = 'DELETE' AND OLD.status = 'CONFIRMED') THEN
        UPDATE workout_sessions
        SET booked_count = booked_count - 1
        WHERE id = OLD.session_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_bookings_update_count
AFTER INSERT OR UPDATE OR DELETE ON bookings
FOR EACH ROW EXECUTE FUNCTION trg_update_booked_count_func();

-- Функция 2: Продление срока действия абонемента при заморозке
CREATE OR REPLACE FUNCTION apply_membership_freeze(
    p_membership_id INT,
    p_start_date DATE,
    p_duration_days INT,
    p_reason TEXT,
    p_admin_user_id INT
)
RETURNS INT AS $$
DECLARE
    v_tariff_max_freeze INT;
    v_tariff_min_duration INT;
    v_is_freeze_allowed BOOLEAN;
    v_remaining_days INT;
    v_end_date DATE;
    v_freeze_id INT;
BEGIN
    -- Проверяем параметры тарифа и текущего абонемента
    SELECT t.is_freeze_allowed, t.min_freeze_duration, m.remaining_freeze_days
    INTO v_is_freeze_allowed, v_tariff_min_duration, v_remaining_days
    FROM memberships m
    JOIN membership_tariffs t ON t.id = m.tariff_id
    WHERE m.id = p_membership_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Абонемент с ID % не найден', p_membership_id;
    END IF;

    IF NOT v_is_freeze_allowed THEN
        RAISE EXCEPTION 'По условиям данного тарифа заморозка не предусмотрена';
    END IF;

    IF p_duration_days < v_tariff_min_duration THEN
        RAISE EXCEPTION 'Минимальный срок заморозки для данного тарифа: % дней', v_tariff_min_duration;
    END IF;

    IF p_duration_days > v_remaining_days THEN
        RAISE EXCEPTION 'Недостаточно дней заморозки. Доступно: % дней, запрошено: % дней', 
            v_remaining_days, p_duration_days;
    END IF;

    v_end_date := p_start_date + (p_duration_days - 1);

    -- Создаем запись о заморозке
    INSERT INTO membership_freezes (
        membership_id, start_date, end_date, duration_days, reason, status, approved_by_user_id
    ) VALUES (
        p_membership_id, p_start_date, v_end_date, p_duration_days, p_reason, 'APPROVED', p_admin_user_id
    ) RETURNING id INTO v_freeze_id;

    -- Продлеваем абонемент и списываем лимит заморозки
    UPDATE memberships
    SET end_date = end_date + p_duration_days,
        remaining_freeze_days = remaining_freeze_days - p_duration_days,
        total_frozen_days = total_frozen_days + p_duration_days,
        status = CASE 
            WHEN CURRENT_DATE BETWEEN p_start_date AND v_end_date THEN 'FROZEN'::membership_status 
            ELSE status 
        END
    WHERE id = p_membership_id;

    RETURN v_freeze_id;
END;
$$ LANGUAGE plpgsql;

-- Функция 3: Продвижение клиента из листа ожидания при отмене записи
CREATE OR REPLACE FUNCTION promote_from_waitlist(p_session_id INT)
RETURNS INT AS $$
DECLARE
    v_next_waitlist_id INT;
    v_client_id INT;
BEGIN
    -- Находим первого в очереди ожидающих
    SELECT id, client_id
    INTO v_next_waitlist_id, v_client_id
    FROM waitlists
    WHERE session_id = p_session_id AND status = 'WAITING'
    ORDER BY queue_position ASC
    LIMIT 1;

    IF FOUND THEN
        -- Переводим статус в OFFERED (предложено место) со сроком действия 2 часа
        UPDATE waitlists
        SET status = 'OFFERED',
            offer_expires_at = CURRENT_TIMESTAMP + INTERVAL '2 hours',
            updated_at = CURRENT_TIMESTAMP
        WHERE id = v_next_waitlist_id;

        -- Создаем персональное уведомление клиенту
        INSERT INTO notifications (user_id, notification_type, title, message)
        VALUES (
            v_client_id,
            'WAITLIST_OFFER',
            'Освободилось место на тренировку!',
            'Вам предложено место на групповую тренировку. Подтвердите запись в течение 2 часов в личном кабинете.'
        );

        RETURN v_client_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;
