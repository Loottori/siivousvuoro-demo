-- Siivousvuoro – tietomalli relaatiotietokantana (PostgreSQL)
--
-- Sama rakenne kuin selaindemon tiedostossa src/domain/types.ts. Demossa data on selaimessa.
-- Tämä skeema on pohja backendille, joka on jatkokehitysaskel.
--
-- Tunnisteet ovat tekstiä, jotta ne vastaavat demodataa ("e1", "kallio").
-- Tuotannossa tunnisteina käytettäisiin uuid-arvoja.

-- Luettelotyypit ------------------------------------------------------------

CREATE TYPE qualification_type AS ENUM (
  'occupational_safety_card',  -- Työturvallisuuskortti
  'deep_cleaning_training',    -- Tehosiivouskoulutus
  'security_clearance',        -- Turvallisuusselvitys
  'hygiene_passport'           -- Hygieniapassi
);

CREATE TYPE visit_status AS ENUM (
  'scheduled',      -- Suunniteltu
  'reassigned',     -- Siirretty korvaajalle
  'to_reschedule',  -- Siirrettävä – ota yhteys asiakkaaseen
  'completed'       -- Tehty
);

CREATE TYPE absence_reason AS ENUM ('sick', 'child_sick', 'other');

-- Alueet ja siirtymäajat ----------------------------------------------------

CREATE TABLE area (
  id              text PRIMARY KEY,
  name            text NOT NULL UNIQUE,
  parking_minutes integer NOT NULL DEFAULT 0 CHECK (parking_minutes >= 0)
);

-- Ajoaika on symmetrinen. Jokainen alueväli tallennetaan vain kerran
-- (from_area_id < to_area_id), ja haku tehdään kumpaankin suuntaan.
-- Saman alueen sisäinen siirtymä tallennetaan rivinä, jossa from = to.
CREATE TABLE area_travel_time (
  from_area_id text    NOT NULL REFERENCES area (id),
  to_area_id   text    NOT NULL REFERENCES area (id),
  minutes      integer NOT NULL CHECK (minutes >= 0),
  PRIMARY KEY (from_area_id, to_area_id),
  CHECK (from_area_id <= to_area_id)
);

-- Työntekijät ja pätevyydet -------------------------------------------------

CREATE TABLE employee (
  id           text PRIMARY KEY,
  name         text NOT NULL,
  home_area_id text NOT NULL REFERENCES area (id),
  work_start   time NOT NULL,
  work_end     time NOT NULL,
  CHECK (work_start < work_end)
);

CREATE TABLE employee_language (
  employee_id   text    NOT NULL REFERENCES employee (id) ON DELETE CASCADE,
  language_code char(2) NOT NULL,  -- ISO 639-1, esim. 'fi', 'sv'
  PRIMARY KEY (employee_id, language_code)
);

-- Kullakin työntekijällä on kustakin pätevyystyypistä yksi voimassa oleva rivi.
-- Uusittu kortti päivittää valid_until-arvon.
CREATE TABLE qualification (
  employee_id text               NOT NULL REFERENCES employee (id) ON DELETE CASCADE,
  type        qualification_type NOT NULL,
  valid_until date               NOT NULL,  -- viimeinen voimassaolopäivä, päivä mukaan lukien
  PRIMARY KEY (employee_id, type)
);

-- Kohteet -------------------------------------------------------------------

CREATE TABLE site (
  id                 text PRIMARY KEY,
  customer_name      text    NOT NULL,
  area_id            text    NOT NULL REFERENCES area (id),
  preferred_language char(2),                          -- NULL = ei kielitoivetta
  key_holder_id      text    REFERENCES employee (id)  -- NULL = avain toimistolla
);

CREATE TABLE site_requirement (
  site_id            text               NOT NULL REFERENCES site (id) ON DELETE CASCADE,
  qualification_type qualification_type NOT NULL,
  PRIMARY KEY (site_id, qualification_type)
);

-- Käynnit -------------------------------------------------------------------

-- Sisältää myös aiemmat käynnit (status 'completed'). Niistä pisteytys laskee,
-- kuinka hyvin siivooja tuntee kohteen.
CREATE TABLE visit (
  id                   text PRIMARY KEY,
  site_id              text         NOT NULL REFERENCES site (id),
  visit_date           date         NOT NULL,
  start_time           time         NOT NULL,
  duration_minutes     integer      NOT NULL CHECK (duration_minutes > 0),
  employee_id          text         REFERENCES employee (id),
  original_employee_id text         REFERENCES employee (id),
  status               visit_status NOT NULL DEFAULT 'scheduled',
  -- Siivooja saa puuttua vain silloin, kun käynnille etsitään uutta ajankohtaa
  CHECK (employee_id IS NOT NULL OR status = 'to_reschedule')
);

-- Päivänäkymä ja päällekkäisyystarkistus hakevat käynnit päivän ja siivoojan mukaan
CREATE INDEX visit_date_employee_idx ON visit (visit_date, employee_id);
-- Pisteytys: aiemmat käynnit kohteessa
CREATE INDEX visit_site_employee_idx ON visit (site_id, employee_id) WHERE status = 'completed';

-- Poissaolot ----------------------------------------------------------------

CREATE TABLE absence (
  employee_id  text           NOT NULL REFERENCES employee (id) ON DELETE CASCADE,
  absence_date date           NOT NULL,
  reason       absence_reason NOT NULL,
  PRIMARY KEY (employee_id, absence_date)
);
