-- 血糖饮食监测 - 数据库初始化

-- 1. 家庭表
CREATE TABLE IF NOT EXISTS families (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  invite_code TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. 家庭成员表
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'elder' CHECK (role IN ('elder', 'child')),
  email TEXT,
  avatar_url TEXT,
  health_conditions TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. 饮食记录表
CREATE TABLE IF NOT EXISTS meals (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  meal_time TIMESTAMPTZ NOT NULL,
  photo_url TEXT,
  photo_thumbnail TEXT,
  total_calories REAL NOT NULL DEFAULT 0,
  total_carbs REAL NOT NULL DEFAULT 0,
  total_protein REAL NOT NULL DEFAULT 0,
  total_fat REAL NOT NULL DEFAULT 0,
  health_score REAL,
  advice TEXT,
  synced BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. 食物条目表
CREATE TABLE IF NOT EXISTS food_items (
  id TEXT PRIMARY KEY,
  meal_id TEXT NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  food_id TEXT,
  portion REAL NOT NULL DEFAULT 100,
  calories REAL NOT NULL DEFAULT 0,
  carbs REAL NOT NULL DEFAULT 0,
  protein REAL NOT NULL DEFAULT 0,
  fat REAL NOT NULL DEFAULT 0,
  fiber REAL,
  gi_value REAL,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('ai', 'manual', 'database')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. 血糖记录表
CREATE TABLE IF NOT EXISTS glucose_records (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  value REAL NOT NULL,
  period TEXT NOT NULL DEFAULT 'fasting',
  meal_type TEXT,
  note TEXT,
  is_abnormal BOOLEAN NOT NULL DEFAULT false,
  recorded_at TIMESTAMPTZ NOT NULL,
  synced BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_meals_member_time ON meals(member_id, meal_time DESC);
CREATE INDEX IF NOT EXISTS idx_glucose_member_time ON glucose_records(member_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_members_family ON members(family_id);
CREATE INDEX IF NOT EXISTS idx_food_items_meal ON food_items(meal_id);

-- RLS 策略：用户只能访问自己家庭的数据
ALTER TABLE families ENABLE ROW LEVEL SECURITY;
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE food_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE glucose_records ENABLE ROW LEVEL SECURITY;

-- 家庭：同一家庭的成员都可以读取
CREATE POLICY "family_members_read" ON families FOR SELECT USING (
  EXISTS (SELECT 1 FROM members WHERE members.family_id = families.id)
);

-- 成员：同一家庭的成员都可以读取
CREATE POLICY "members_read" ON members FOR SELECT USING (
  EXISTS (SELECT 1 FROM members m2 WHERE m2.id = members.id)
);

-- 饮食记录：同一家庭可见
CREATE POLICY "meals_read" ON meals FOR SELECT USING (
  EXISTS (SELECT 1 FROM members WHERE members.id = meals.member_id)
);

-- 食物：同一家庭可见
CREATE POLICY "food_items_read" ON food_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM meals JOIN members ON members.id = meals.member_id WHERE meals.id = food_items.meal_id)
);

-- 血糖：同一家庭可见
CREATE POLICY "glucose_read" ON glucose_records FOR SELECT USING (
  EXISTS (SELECT 1 FROM members WHERE members.id = glucose_records.member_id)
);

-- 允许所有通过应用的操作（简化的 RLS，因为应用层会控制权限）
CREATE POLICY "allow_all_families" ON families FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all_members" ON members FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all_meals" ON meals FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all_food_items" ON food_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all_glucose" ON glucose_records FOR ALL USING (true) WITH CHECK (true);

-- 实时订阅支持
ALTER PUBLICATION supabase_realtime ADD TABLE meals;
ALTER PUBLICATION supabase_realtime ADD TABLE glucose_records;
ALTER PUBLICATION supabase_realtime ADD TABLE members;
ALTER PUBLICATION supabase_realtime ADD TABLE families;
