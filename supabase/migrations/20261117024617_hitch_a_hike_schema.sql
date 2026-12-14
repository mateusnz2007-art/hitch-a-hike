/*
# Hitch a Hike — core schema

## Overview
Creates the full data model for a peer-to-peer lift-sharing app for the
Rolleston–Christchurch area. Users sign up (email/password), create a profile,
optionally register as a driver with a vehicle, publish a route "offer", and
rider users request seats along that route. Drivers accept/decline, simulate
driving, and drop riders off. Every completed ride is recorded as a trip for
safety. Riders can rate drivers.

## Tables
1. `profiles` — id (uuid PK, FK auth.users), name, age, gender, id_status, is_admin
2. `drivers` — user_id PK FK profiles, vehicle, plate, seats, social, rating_sum, rating_count
3. `offers` — id PK, driver_id FK, path text[], idx, status, taken, created_at
4. `requests` — id PK, offer_id FK, rider_id FK, from_node, to_node, status, created_at
5. `trips` — id PK, driver_id FK, rider_id FK, from_node, to_node, created_at
6. `ratings` — id PK, request_id FK, rider_id, driver_id, stars, created_at

## Security (RLS + grants)
- ALL tables have RLS enabled.
- profiles: authenticated can read all; insert/update own only.
- drivers: authenticated read all; owner insert/update own.
- offers: authenticated read all; owner insert/update own.
- requests: authenticated read all; rider inserts own; rider or offer's driver updates.
- trips: readable by admin, driver, or rider of the trip; insert by driver or rider.
- ratings: readable by rider or driver; rider inserts own.
- Storage bucket "verification" created as private.

## Notes
- Node codes and coordinates are frontend-defined; path is stored as text[].
*/

-- ---------- profiles ----------
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  age int NOT NULL,
  gender text NOT NULL DEFAULT 'Other',
  id_status text NOT NULL DEFAULT 'not_verified',
  is_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON profiles TO authenticated;

DROP POLICY IF EXISTS "select_profiles" ON profiles;
CREATE POLICY "select_profiles" ON profiles FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ---------- drivers ----------
CREATE TABLE IF NOT EXISTS drivers (
  user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  vehicle text NOT NULL,
  plate text NOT NULL,
  seats int NOT NULL DEFAULT 3 CHECK (seats >= 0 AND seats <= 6),
  social text,
  rating_sum numeric NOT NULL DEFAULT 0,
  rating_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON drivers TO authenticated;

DROP POLICY IF EXISTS "select_drivers" ON drivers;
CREATE POLICY "select_drivers" ON drivers FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_own_driver" ON drivers;
CREATE POLICY "insert_own_driver" ON drivers FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_driver" ON drivers;
CREATE POLICY "update_own_driver" ON drivers FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ---------- offers ----------
CREATE TABLE IF NOT EXISTS offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  path text[] NOT NULL,
  idx int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'available',
  taken int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE offers ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON offers TO authenticated;

DROP POLICY IF EXISTS "select_offers" ON offers;
CREATE POLICY "select_offers" ON offers FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_own_offer" ON offers;
CREATE POLICY "insert_own_offer" ON offers FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = driver_id);

DROP POLICY IF EXISTS "update_own_offer" ON offers;
CREATE POLICY "update_own_offer" ON offers FOR UPDATE
  TO authenticated
  USING (auth.uid() = driver_id)
  WITH CHECK (auth.uid() = driver_id);

-- ---------- requests ----------
CREATE TABLE IF NOT EXISTS requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  rider_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  from_node text NOT NULL,
  to_node text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE requests ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON requests TO authenticated;

DROP POLICY IF EXISTS "select_requests" ON requests;
CREATE POLICY "select_requests" ON requests FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_own_request" ON requests;
CREATE POLICY "insert_own_request" ON requests FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = rider_id);

DROP POLICY IF EXISTS "update_request" ON requests;
CREATE POLICY "update_request" ON requests FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = rider_id
    OR auth.uid() = (SELECT driver_id FROM offers WHERE offers.id = requests.offer_id)
  )
  WITH CHECK (
    auth.uid() = rider_id
    OR auth.uid() = (SELECT driver_id FROM offers WHERE offers.id = requests.offer_id)
  );

-- ---------- trips ----------
CREATE TABLE IF NOT EXISTS trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rider_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  from_node text NOT NULL,
  to_node text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE trips ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON trips TO authenticated;

DROP POLICY IF EXISTS "select_trips" ON trips;
CREATE POLICY "select_trips" ON trips FOR SELECT
  TO authenticated
  USING (
    auth.uid() = driver_id
    OR auth.uid() = rider_id
    OR EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.is_admin = true)
  );

DROP POLICY IF EXISTS "insert_trip" ON trips;
CREATE POLICY "insert_trip" ON trips FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = driver_id
    OR auth.uid() = rider_id
  );

-- ---------- ratings ----------
CREATE TABLE IF NOT EXISTS ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  rider_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  driver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  stars int NOT NULL CHECK (stars >= 1 AND stars <= 5),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE ratings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON ratings TO authenticated;

DROP POLICY IF EXISTS "select_ratings" ON ratings;
CREATE POLICY "select_ratings" ON ratings FOR SELECT
  TO authenticated
  USING (
    auth.uid() = rider_id
    OR auth.uid() = driver_id
  );

DROP POLICY IF EXISTS "insert_own_rating" ON ratings;
CREATE POLICY "insert_own_rating" ON ratings FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = rider_id);

-- ---------- storage bucket ----------
INSERT INTO storage.buckets (id, name, public) VALUES ('verification', 'verification', false)
  ON CONFLICT (id) DO NOTHING;
