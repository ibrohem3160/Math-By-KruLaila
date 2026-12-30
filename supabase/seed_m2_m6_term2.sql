-- ============================================================================
-- คณิตศาสตร์ Byครูลัยลา — Seed หลักสูตรนำร่อง สสวท. เทอม 2/2569 (ม.2 & ม.6)
-- รันไฟล์นี้หลังรัน supabase/schema.sql ใน Supabase Dashboard -> SQL Editor
-- ออกแบบให้รันซ้ำได้ปลอดภัย (Idempotent) โดยไม่สร้างข้อมูลซ้ำ
-- ============================================================================

do $$
declare
  v_m2_basic_id uuid;
  v_m2_add_id uuid;
  v_m6_basic_id uuid;
  v_m6_add_id uuid;

  v_ind_m2_stat uuid;
  v_ind_m2_cong uuid;
  v_ind_m2_para uuid;
  v_ind_m2_reas uuid;
  v_ind_m2_poly uuid;

  v_ind_m2_add_1 uuid;
  v_ind_m2_add_2 uuid;
  v_ind_m2_add_3 uuid;

  v_ind_m6_stat uuid;
  v_ind_m6_add_1 uuid;
  v_ind_m6_add_2 uuid;
  v_ind_m6_add_3 uuid;
  v_ind_m6_add_4 uuid;
begin
  -- --------------------------------------------------------------------------
  -- 0. ปีการศึกษาตั้งต้น เทอม 2/2569 (ตั้งเป็น Active หากยังไม่มีภาคเรียน Active)
  -- --------------------------------------------------------------------------
  if not exists (
    select 1 from public.academic_terms where year = 2569 and semester = 2
  ) then
    insert into public.academic_terms (year, semester, is_active)
    values (
      2569,
      2,
      not exists (select 1 from public.academic_terms where is_active = true)
    );
  end if;

  -- --------------------------------------------------------------------------
  -- 1. รายวิชา ม.2 พื้นฐาน (ค22102) & ตัวชี้วัด สพฐ. ครบ 5 บท
  -- --------------------------------------------------------------------------
  insert into public.subjects (grade_level, subject_type, code, name)
  values (2, 'basic', 'ค22102', 'คณิตศาสตร์พื้นฐาน ม.2 เล่ม 2')
  on conflict (grade_level, code)
  do update set name = excluded.name, subject_type = excluded.subject_type
  returning id into v_m2_basic_id;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m2_basic_id,
    'ค 3.1 ม.2/1',
    'เข้าใจและใช้ความรู้ทางสถิติในการนำเสนอข้อมูลและวิเคราะห์ข้อมูลจากแผนภาพจุด แผนภาพต้น-ใบ ฮิสโทแกรม และค่ากลางของข้อมูล และแปลความหมายผลลัพธ์ รวมทั้งนำสถิติไปใช้ในชีวิตจริงโดยใช้เทคโนโลยีที่เหมาะสม'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m2_stat;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m2_basic_id,
    'ค 2.2 ม.2/4',
    'เข้าใจและใช้สมบัติของรูปสามเหลี่ยมที่เท่ากันทุกประการในการแก้ปัญหาคณิตศาสตร์และปัญหาในชีวิตจริง'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m2_cong;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m2_basic_id,
    'ค 2.2 ม.2/2',
    'นำความรู้เกี่ยวกับสมบัติของเส้นขนานและรูปสามเหลี่ยมไปใช้ในการแก้ปัญหาคณิตศาสตร์'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m2_para;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m2_basic_id,
    'ค 2.2 ม.2/1',
    'ใช้ความรู้ทางเรขาคณิตและเครื่องมือ เช่น วงเวียนและสันตรง รวมทั้งโปรแกรมเรขาคณิตพลวัต เพื่อสร้างรูปเรขาคณิต ตลอดจนนำความรู้เกี่ยวกับการสร้างนี้ไปประยุกต์ใช้ในการแก้ปัญหาในชีวิตจริง'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m2_reas;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m2_basic_id,
    'ค 1.2 ม.2/2',
    'เข้าใจและใช้การแยกตัวประกอบของพหุนามดีกรีสองในการแก้ปัญหาคณิตศาสตร์'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m2_poly;

  -- บทที่ 1–5 ของ ม.2 พื้นฐาน (ค22102)
  if not exists (
    select 1 from public.lessons where subject_id = v_m2_basic_id and chapter_no = 1
  ) then
    insert into public.lessons (
      subject_id, indicator_id, chapter_no, title, checkpoints_json, is_published
    ) values (
      v_m2_basic_id,
      v_ind_m2_stat,
      1,
      'บทที่ 1 สถิติ (2)',
      '[
        {
          "id": "m2-c1-q1",
          "time_sec": 60,
          "question_latex": "ข้อมูลชุดหนึ่งคือ $4, 6, 8, 10, 12$ ค่าเฉลี่ยเลขคณิต $\\bar{x}$ เท่ากับข้อใด",
          "choices": ["$6$", "$8$", "$9$", "$10$"],
          "correct_index": 1,
          "explanation_latex": "$\\bar{x} = \\frac{4+6+8+10+12}{5} = \\frac{40}{5} = 8$",
          "exp_reward": 10
        }
      ]'::jsonb,
      true
    );
  end if;

  if not exists (
    select 1 from public.lessons where subject_id = v_m2_basic_id and chapter_no = 2
  ) then
    insert into public.lessons (
      subject_id, indicator_id, chapter_no, title, checkpoints_json, is_published
    ) values (
      v_m2_basic_id,
      v_ind_m2_cong,
      2,
      'บทที่ 2 ความเท่ากันทุกประการ',
      '[
        {
          "id": "m2-c2-q1",
          "time_sec": 75,
          "question_latex": "ข้อใดไม่ใช่เงื่อนไขที่ทำให้รูปสามเหลี่ยมสองรูปเท่ากันทุกประการ ($\\triangle ABC \\cong \\triangle DEF$)",
          "choices": ["ด.ม.ด.", "ม.ด.ม.", "ด.ด.ด.", "ม.ม.ม."],
          "correct_index": 3,
          "explanation_latex": "มุม-มุม-มุม (ม.ม.ม.) ทำให้รูปสามเหลี่ยมคล้ายกัน แต่ไม่จำเป็นต้องเท่ากันทุกประการ",
          "exp_reward": 10
        }
      ]'::jsonb,
      true
    );
  end if;

  if not exists (
    select 1 from public.lessons where subject_id = v_m2_basic_id and chapter_no = 3
  ) then
    insert into public.lessons (
      subject_id, indicator_id, chapter_no, title, checkpoints_json, is_published
    ) values (
      v_m2_basic_id,
      v_ind_m2_para,
      3,
      'บทที่ 3 เส้นขนาน',
      '[
        {
          "id": "m2-c3-q1",
          "time_sec": 60,
          "question_latex": "เมื่อเส้นตรงเส้นหนึ่งตัดเส้นขนานคู่หนึ่ง มุมภายในที่อยู่บนข้างเดียวกันของเส้นตัดรวมกันเท่ากับกี่องศา",
          "choices": ["$90^\\circ$", "$120^\\circ$", "$180^\\circ$", "$360^\\circ$"],
          "correct_index": 2,
          "explanation_latex": "สมบัติของเส้นขนานระบุว่ามุมภายในบนข้างเดียวกันของเส้นตัดรวมกันได้ $180^\\circ$",
          "exp_reward": 10
        }
      ]'::jsonb,
      true
    );
  end if;

  if not exists (
    select 1 from public.lessons where subject_id = v_m2_basic_id and chapter_no = 4
  ) then
    insert into public.lessons (
      subject_id, indicator_id, chapter_no, title, checkpoints_json, is_published
    ) values (
      v_m2_basic_id,
      v_ind_m2_reas,
      4,
      'บทที่ 4 การให้เหตุผลทางเรขาคณิต',
      '[
        {
          "id": "m2-c4-q1",
          "time_sec": 90,
          "question_latex": "ประโยคเงื่อนไข \"ถ้า $x = 3$ แล้ว $x^2 = 9$\" มีบทกลับคือข้อใด",
          "choices": [
            "ถ้า $x^2 = 9$ แล้ว $x = 3$",
            "ถ้า $x \\neq 3$ แล้ว $x^2 \\neq 9$",
            "ถ้า $x^2 \\neq 9$ แล้ว $x \\neq 3$",
            "ถ้า $x = -3$ แล้ว $x^2 = 9$"
          ],
          "correct_index": 0,
          "explanation_latex": "บทกลับของ \"ถ้า $P$ แล้ว $Q$\" คือ \"ถ้า $Q$ แล้ว $P$\"",
          "exp_reward": 10
        }
      ]'::jsonb,
      true
    );
  end if;

  if not exists (
    select 1 from public.lessons where subject_id = v_m2_basic_id and chapter_no = 5
  ) then
    insert into public.lessons (
      subject_id, indicator_id, chapter_no, title, desmos_url, checkpoints_json, is_published
    ) values (
      v_m2_basic_id,
      v_ind_m2_poly,
      5,
      'บทที่ 5 การแยกตัวประกอบของพหุนามดีกรีสอง',
      'https://www.desmos.com/calculator',
      '[
        {
          "id": "m2-c5-q1",
          "time_sec": 60,
          "question_latex": "จงแยกตัวประกอบของ $x^2 - 5x + 6$",
          "choices": [
            "$(x - 2)(x - 3)$",
            "$(x + 2)(x + 3)$",
            "$(x - 1)(x - 6)$",
            "$(x + 1)(x - 6)$"
          ],
          "correct_index": 0,
          "explanation_latex": "หาสองจำนวนที่บวกกันได้ $-5$ และคูณกันได้ $6$ คือ $-2$ และ $-3$ ดังนั้น $(x - 2)(x - 3)$",
          "exp_reward": 15
        }
      ]'::jsonb,
      true
    );
  end if;

  -- --------------------------------------------------------------------------
  -- 2. โครงรายวิชา ม.2 เพิ่มเติม (ปรับแก้เพิ่มเติมได้ในหน้า Admin)
  -- --------------------------------------------------------------------------
  insert into public.subjects (grade_level, subject_type, code, name)
  values (2, 'additional', 'ค22202', 'คณิตศาสตร์เพิ่มเติม ม.2 เล่ม 2')
  on conflict (grade_level, code)
  do update set name = excluded.name, subject_type = excluded.subject_type
  returning id into v_m2_add_id;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m2_add_id,
    'ผลการเรียนรู้ ม.2 เพิ่มเติม 1',
    'แยกตัวประกอบของพหุนามดีกรีสองที่มีสัมประสิทธิ์ของ $x^2$ ไม่เท่ากับ 1 และกำลังสองสมบูรณ์/ผลต่างกำลังสองได้'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m2_add_1;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m2_add_id,
    'ผลการเรียนรู้ ม.2 เพิ่มเติม 2',
    'แก้สมการกำลังสองตัวแปรเดียวและนำไปประยุกต์ใช้แก้โจทย์ปัญหาได้'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m2_add_2;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m2_add_id,
    'ผลการเรียนรู้ ม.2 เพิ่มเติม 3',
    'เข้าใจและแก้โจทย์ปัญหาเกี่ยวกับการแปรผันตรง การแปรผกผัน และการแปรผันเกี่ยวเนื่องได้'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m2_add_3;

  if not exists (
    select 1 from public.lessons where subject_id = v_m2_add_id and chapter_no = 1
  ) then
    insert into public.lessons (subject_id, indicator_id, chapter_no, title, is_published)
    values (v_m2_add_id, v_ind_m2_add_1, 1, 'บทที่ 1 การแยกตัวประกอบพหุนามขั้นสูง', true);
  end if;

  if not exists (
    select 1 from public.lessons where subject_id = v_m2_add_id and chapter_no = 2
  ) then
    insert into public.lessons (subject_id, indicator_id, chapter_no, title, is_published)
    values (v_m2_add_id, v_ind_m2_add_2, 2, 'บทที่ 2 สมการกำลังสองตัวแปรเดียว', true);
  end if;

  if not exists (
    select 1 from public.lessons where subject_id = v_m2_add_id and chapter_no = 3
  ) then
    insert into public.lessons (subject_id, indicator_id, chapter_no, title, is_published)
    values (v_m2_add_id, v_ind_m2_add_3, 3, 'บทที่ 3 การแปรผัน', true);
  end if;

  -- --------------------------------------------------------------------------
  -- 3. รายวิชา ม.6 พื้นฐาน (ค33102) & ตัวชี้วัด ค 3.1 ม.6/1 ครบ 3 บท
  -- --------------------------------------------------------------------------
  insert into public.subjects (grade_level, subject_type, code, name)
  values (6, 'basic', 'ค33102', 'คณิตศาสตร์พื้นฐาน ม.6 เล่ม 2')
  on conflict (grade_level, code)
  do update set name = excluded.name, subject_type = excluded.subject_type
  returning id into v_m6_basic_id;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m6_basic_id,
    'ค 3.1 ม.6/1',
    'เข้าใจและใช้ความรู้ทางสถิติในการนำเสนอข้อมูล และแปลความหมายของค่าสถิติเพื่อประกอบการตัดสินใจ'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m6_stat;

  if not exists (
    select 1 from public.lessons where subject_id = v_m6_basic_id and chapter_no = 1
  ) then
    insert into public.lessons (subject_id, indicator_id, chapter_no, title, is_published)
    values (v_m6_basic_id, v_ind_m6_stat, 1, 'บทที่ 1 ความหมายของสถิติศาสตร์และข้อมูล', true);
  end if;

  if not exists (
    select 1 from public.lessons where subject_id = v_m6_basic_id and chapter_no = 2
  ) then
    insert into public.lessons (subject_id, indicator_id, chapter_no, title, is_published)
    values (v_m6_basic_id, v_ind_m6_stat, 2, 'บทที่ 2 การวิเคราะห์และนำเสนอข้อมูลเชิงคุณภาพ', true);
  end if;

  if not exists (
    select 1 from public.lessons where subject_id = v_m6_basic_id and chapter_no = 3
  ) then
    insert into public.lessons (
      subject_id, indicator_id, chapter_no, title, checkpoints_json, is_published
    ) values (
      v_m6_basic_id,
      v_ind_m6_stat,
      3,
      'บทที่ 3 การวิเคราะห์และนำเสนอข้อมูลเชิงปริมาณ',
      '[
        {
          "id": "m6-b3-q1",
          "time_sec": 70,
          "question_latex": "ค่าสถิติใดเหมาะสำหรับวัดการกระจายของข้อมูลเมื่อมีค่านอกเกณฑ์ (Outlier) สูงมาก",
          "choices": [
            "พิสัย (Range)",
            "พิสัยระหว่างควอร์ไทล์ ($IQR = Q_3 - Q_1$)",
            "ความแปรปรวน ($s^2$)",
            "ส่วนเบี่ยงเบนมาตรฐาน ($s$)"
          ],
          "correct_index": 1,
          "explanation_latex": "$IQR = Q_3 - Q_1$ ใช้เฉพาะข้อมูลช่วงกลาง $50\\%$ จึงทนต่อค่านอกเกณฑ์ได้ดีที่สุด",
          "exp_reward": 15
        }
      ]'::jsonb,
      true
    );
  end if;

  -- --------------------------------------------------------------------------
  -- 4. รายวิชา ม.6 เพิ่มเติม (ค33202) ครบ 4 บท
  -- --------------------------------------------------------------------------
  insert into public.subjects (grade_level, subject_type, code, name)
  values (6, 'additional', 'ค33202', 'คณิตศาสตร์เพิ่มเติม ม.6 เล่ม 2')
  on conflict (grade_level, code)
  do update set name = excluded.name, subject_type = excluded.subject_type
  returning id into v_m6_add_id;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m6_add_id,
    'ผลการเรียนรู้ ค33202 ข้อ 1',
    'เข้าใจความหมายของสถิติศาสตร์ ประชากร ตัวอย่าง ตัวแปร และจำแนกประเภทของข้อมูลได้'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m6_add_1;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m6_add_id,
    'ผลการเรียนรู้ ค33202 ข้อ 2',
    'วิเคราะห์และนำเสนอข้อมูลเชิงคุณภาพด้วยตารางความถี่และแผนภาพต่าง ๆ พร้อมแปลความหมายได้'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m6_add_2;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m6_add_id,
    'ผลการเรียนรู้ ค33202 ข้อ 3',
    'วิเคราะห์และนำเสนอข้อมูลเชิงปริมาณ คำนวณค่ากลาง ค่าวัดตำแหน่ง และค่าวัดการกระจายเพื่อตัดสินใจได้'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m6_add_3;

  insert into public.obec_indicators (subject_id, indicator_code, description)
  values (
    v_m6_add_id,
    'ผลการเรียนรู้ ค33202 ข้อ 4',
    'หาความน่าจะเป็นของเหตุการณ์ที่เกิดจากตัวแปรสุ่มที่มีการแจกแจงเอกรูปไม่ต่อเนื่อง การแจกแจงทวินาม และการแจกแจงปกติ และนำไปใช้แก้ปัญหาได้'
  )
  on conflict (subject_id, indicator_code)
  do update set description = excluded.description
  returning id into v_ind_m6_add_4;

  if not exists (
    select 1 from public.lessons where subject_id = v_m6_add_id and chapter_no = 1
  ) then
    insert into public.lessons (subject_id, indicator_id, chapter_no, title, is_published)
    values (v_m6_add_id, v_ind_m6_add_1, 1, 'บทที่ 1 ความหมายของสถิติศาสตร์และข้อมูล', true);
  end if;

  if not exists (
    select 1 from public.lessons where subject_id = v_m6_add_id and chapter_no = 2
  ) then
    insert into public.lessons (subject_id, indicator_id, chapter_no, title, is_published)
    values (v_m6_add_id, v_ind_m6_add_2, 2, 'บทที่ 2 การวิเคราะห์และนำเสนอข้อมูลเชิงคุณภาพ', true);
  end if;

  if not exists (
    select 1 from public.lessons where subject_id = v_m6_add_id and chapter_no = 3
  ) then
    insert into public.lessons (subject_id, indicator_id, chapter_no, title, is_published)
    values (v_m6_add_id, v_ind_m6_add_3, 3, 'บทที่ 3 การวิเคราะห์และนำเสนอข้อมูลเชิงปริมาณ', true);
  end if;

  if not exists (
    select 1 from public.lessons where subject_id = v_m6_add_id and chapter_no = 4
  ) then
    insert into public.lessons (
      subject_id, indicator_id, chapter_no, title, desmos_url, checkpoints_json, is_published
    ) values (
      v_m6_add_id,
      v_ind_m6_add_4,
      4,
      'บทที่ 4 ตัวแปรสุ่มและการแจกแจงความน่าจะเป็น',
      'https://www.desmos.com/calculator',
      '[
        {
          "id": "m6-a4-q1",
          "time_sec": 80,
          "question_latex": "ถ้า $X \\sim B(n, p)$ เมื่อ $n = 10$ และ $p = 0.4$ ค่าคาดหมาย $\\mu_X = E(X)$ เท่ากับเท่าใด",
          "choices": ["$2.4$", "$4.0$", "$6.0$", "$0.4$"],
          "correct_index": 1,
          "explanation_latex": "สำหรับการแจกแจงทวินาม $\\mu_X = np = 10 \\times 0.4 = 4.0$",
          "exp_reward": 15
        }
      ]'::jsonb,
      true
    );
  end if;
end $$;
