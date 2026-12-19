-- הומינט · סכמת Postgres (+PostGIS) לפרודקשן
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email        text UNIQUE NOT NULL,
  full_name    text,
  phone        text,
  role         text NOT NULL DEFAULT 'buyer',   -- buyer | investor | broker | appraiser
  brand_logo   text,                            -- לדו"חות ממותגים (מנוי מקצוענים)
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reports (
  id            uuid PRIMARY KEY,
  user_id       uuid REFERENCES users(id),
  address       text NOT NULL,
  city          text,
  gush          text,
  helka         text,
  location      geography(Point, 4326) NOT NULL,
  overall_score int NOT NULL,
  payload       jsonb NOT NULL,                 -- התדריך המלא (types.ts → Report)
  demo          boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reports_location_gix ON reports USING gist (location);

CREATE TABLE purchases (
  id            uuid PRIMARY KEY,
  user_id       uuid REFERENCES users(id),
  email         text NOT NULL,
  report_id     uuid REFERENCES reports(id),
  plan          text NOT NULL CHECK (plan IN ('report','docs','investor','pro')),
  provider      text NOT NULL CHECK (provider IN ('paddle','grow')),
  provider_ref  text,
  status        text NOT NULL DEFAULT 'pending',
  amount_ils    numeric(10,2),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE subscriptions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES users(id),
  plan            text NOT NULL,
  provider        text NOT NULL,
  provider_sub_id text,
  card_token      text,                         -- Grow: טוקן לחיוב חוזר (לא מספר כרטיס!)
  status          text NOT NULL DEFAULT 'active',
  current_period_end timestamptz,
  reports_quota   int NOT NULL DEFAULT 10,
  reports_used    int NOT NULL DEFAULT 0
);

-- "מעקב כתובת": התראה כשמשהו משתנה סביב נכס
CREATE TABLE watches (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id),
  report_id   uuid NOT NULL REFERENCES reports(id),
  radius_m    int NOT NULL DEFAULT 500,
  expires_at  timestamptz NOT NULL,
  last_run_at timestamptz
);

-- שכבות GIS מיובאות (רעש, מקלטים, אנטנות, מוסדות חינוך, אשכולות למ"ס...)
CREATE TABLE geo_layers (
  id          bigserial PRIMARY KEY,
  layer       text NOT NULL,                    -- 'noise' | 'shelter' | 'antenna' | 'school' | 'socio' ...
  source_id   text NOT NULL,                    -- מפתח ל-registry.ts
  data_date   date,
  props       jsonb NOT NULL DEFAULT '{}',
  geom        geography NOT NULL
);
CREATE INDEX geo_layers_gix ON geo_layers USING gist (geom);
CREATE INDEX geo_layers_layer ON geo_layers (layer);

-- עסקאות נדל"ן מיובאות
CREATE TABLE deals (
  id          bigserial PRIMARY KEY,
  address     text NOT NULL,
  city        text NOT NULL,
  gush        text, helka text,
  deal_date   date NOT NULL,
  price_ils   bigint NOT NULL,
  area_sqm    numeric(7,2),
  rooms       numeric(3,1),
  floor       int,
  build_year  int,
  location    geography(Point, 4326),
  source_id   text NOT NULL DEFAULT 'tax-authority-deals'
);
CREATE INDEX deals_gix ON deals USING gist (location);
CREATE INDEX deals_date ON deals (deal_date);
