-- ============================================================================
-- УПРОЩЁННАЯ (ОСНОВНАЯ) СХЕМА БД ДЛЯ КУРСОВОЙ И СКРИНШОТА В PGADMIN
-- Содержит 13 ключевых таблиц ядра информационной системы «Prime Fitness»
-- СУБД: PostgreSQL 14+
-- ============================================================================

DROP TABLE IF EXISTS waitlists CASCADE;
DROP TABLE IF EXISTS bookings CASCADE;
DROP TABLE IF EXISTS workout_sessions CASCADE;
DROP TABLE IF EXISTS workouts CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS membership_freezes CASCADE;
DROP TABLE IF EXISTS memberships CASCADE;
DROP TABLE IF EXISTS membership_tariffs CASCADE;
DROP TABLE IF EXISTS trainer_profiles CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS roles CASCADE;
DROP TABLE IF EXISTS rooms CASCADE;
DROP TABLE IF EXISTS clubs CASCADE;

DROP TYPE IF EXISTS role_code CASCADE;
DROP TYPE IF EXISTS membership_status CASCADE;
DROP TYPE IF EXISTS freeze_status CASCADE;
DROP TYPE IF EXISTS payment_status CASCADE;
DROP TYPE IF EXISTS payment_method CASCADE;
DROP TYPE IF EXISTS workout_session_status CASCADE;
DROP TYPE IF EXISTS booking_status CASCADE;
DROP TYPE IF EXISTS waitlist_status CASCADE;

-- ============================================================================
-- 1. ПЕРЕЧИСЛЕНИЯ (ENUMs)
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

-- ============================================================================
-- 2. КЛУБЫ И ЗАЛЫ
-- ============================================================================

CREATE TABLE clubs (
    id SERIAL PRIMARY KEY,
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

CREATE TABLE rooms (
    id SERIAL PRIMARY KEY,
    club_id INT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    capacity INT NOT NULL CHECK (capacity > 0),
    room_type VARCHAR(50) NOT NULL DEFAULT 'GROUP_STUDIO',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_club_room_name UNIQUE (club_id, name)
);

-- ============================================================================
-- 3. РОЛИ, ПОЛЬЗОВАТЕЛИ И ТРЕНЕРЫ
-- ============================================================================

CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    code role_code NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description TEXT
);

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

CREATE TABLE trainer_profiles (
    user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    home_club_id INT NOT NULL REFERENCES clubs(id) ON DELETE RESTRICT,
    title VARCHAR(100) NOT NULL,
    bio TEXT,
    experience_years INT NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
    rating NUMERIC(3, 2) NOT NULL DEFAULT 5.00 CHECK (rating >= 1.00 AND rating <= 5.00),
    avatar_url TEXT,
    is_personal BOOLEAN NOT NULL DEFAULT TRUE,
    is_group BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- ============================================================================
-- 4. ТАРИФЫ, АБОНЕМЕНТЫ, ЗАМОРОЗКИ И ПЛАТЕЖИ
-- ============================================================================

CREATE TABLE membership_tariffs (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    duration_days INT NOT NULL CHECK (duration_days > 0),
    price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
    is_multiclub BOOLEAN NOT NULL DEFAULT FALSE,
    access_start_time TIME NOT NULL DEFAULT '07:00:00',
    access_end_time TIME NOT NULL DEFAULT '23:00:00',
    is_freeze_allowed BOOLEAN NOT NULL DEFAULT TRUE,
    max_freeze_days INT NOT NULL DEFAULT 0 CHECK (max_freeze_days >= 0),
    min_freeze_duration INT NOT NULL DEFAULT 7 CHECK (min_freeze_duration >= 0),
    is_children_only BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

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
    created_by_user_id INT REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_membership_dates CHECK (end_date >= start_date)
);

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
    processed_by_user_id INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paid_at TIMESTAMPTZ
);

-- ============================================================================
-- 5. РАСПИСАНИЕ, ЗАПИСИ И ЛИСТ ОЖИДАНИЯ (FIFO)
-- ============================================================================

CREATE TABLE workouts (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    duration_minutes INT NOT NULL DEFAULT 55 CHECK (duration_minutes > 0),
    intensity_level INT NOT NULL DEFAULT 3 CHECK (intensity_level BETWEEN 1 AND 5),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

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
    booking_open_before_hours INT NOT NULL DEFAULT 168 CHECK (booking_open_before_hours >= 0),
    booking_cancel_cutoff_hours INT NOT NULL DEFAULT 2 CHECK (booking_cancel_cutoff_hours >= 0),
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_session_times CHECK (end_time > start_time),
    CONSTRAINT chk_session_capacity CHECK (booked_count <= capacity)
);

CREATE TABLE bookings (
    id SERIAL PRIMARY KEY,
    session_id INT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
    client_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    booked_by_user_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status booking_status NOT NULL DEFAULT 'CONFIRMED',
    booked_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    CONSTRAINT uq_session_client_booking UNIQUE (session_id, client_id)
);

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
