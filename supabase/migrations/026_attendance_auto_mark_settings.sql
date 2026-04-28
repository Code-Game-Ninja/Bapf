-- 026_attendance_auto_mark_settings.sql
-- Make attendance auto-marking honor holiday and working-day settings.

CREATE OR REPLACE FUNCTION job_auto_mark_absent()
RETURNS void AS $$
DECLARE
  usr RECORD;
  is_holiday BOOLEAN := FALSE;
  auto_mark_holiday BOOLEAN := FALSE;
  working_days_raw TEXT := 'Mon,Tue,Wed,Thu,Fri,Sat';
  today_short TEXT;
  is_working_day BOOLEAN := TRUE;
  retention_days INTEGER;
BEGIN
  -- Check if today is a holiday (supports recurring holidays)
  SELECT EXISTS(
    SELECT 1 FROM holidays
    WHERE date = CURRENT_DATE
      OR (
        is_recurring
        AND EXTRACT(MONTH FROM date) = EXTRACT(MONTH FROM CURRENT_DATE)
        AND EXTRACT(DAY FROM date) = EXTRACT(DAY FROM CURRENT_DATE)
      )
  ) INTO is_holiday;

  -- Read holiday auto-mark toggle
  SELECT COALESCE((value #>> '{}')::BOOLEAN, FALSE)
  INTO auto_mark_holiday
  FROM system_config
  WHERE key = 'auto_mark_holiday_absent';

  -- Read working days (e.g. Mon,Tue,Wed,Thu,Fri,Sat)
  SELECT COALESCE(value #>> '{}', working_days_raw)
  INTO working_days_raw
  FROM system_config
  WHERE key = 'working_days';

  today_short := INITCAP(TRIM(TO_CHAR(CURRENT_DATE, 'Dy')));
  is_working_day := today_short = ANY(string_to_array(replace(working_days_raw, ' ', ''), ','));

  -- Auto-checkout users still checked in
  UPDATE attendance
  SET check_out = NOW(), updated_at = NOW()
  WHERE date = CURRENT_DATE
    AND check_in IS NOT NULL
    AND check_out IS NULL;

  -- Missing attendance behavior:
  -- 1) Working day and not holiday => absent
  -- 2) Holiday with auto-mark enabled => leave
  -- 3) Non-working day or holiday with auto-mark disabled => skip
  IF (is_working_day AND NOT is_holiday) OR (is_holiday AND auto_mark_holiday) THEN
    FOR usr IN
      SELECT id, name FROM users WHERE status = 'active'
    LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM attendance
        WHERE user_id = usr.id
          AND date = CURRENT_DATE
      ) THEN
        INSERT INTO attendance (user_id, user_name, date, status, source)
        VALUES (
          usr.id,
          usr.name,
          CURRENT_DATE,
          CASE WHEN is_holiday THEN 'leave' ELSE 'absent' END,
          'system'
        );
      END IF;
    END LOOP;
  END IF;

  -- Clean old notifications
  SELECT COALESCE((value #>> '{}')::INTEGER, 90)
  INTO retention_days
  FROM system_config
  WHERE key = 'notification_retention_days';

  IF retention_days IS NULL THEN
    retention_days := 90;
  END IF;

  DELETE FROM notifications
  WHERE created_at < NOW() - (retention_days || ' days')::INTERVAL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
