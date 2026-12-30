-- ============================================================================
-- คณิตศาสตร์ Byครูลัยลา — เพิ่มเนื้อหา Checkpoints (ครบ 15 บท) และคลังข้อสอบ ม.2 & ม.6 (8 ชุด / 40 ข้อ)
-- รันไฟล์นี้หลังรัน schema.sql และ seed_m2_m6_term2.sql ใน Supabase SQL Editor
-- ออกแบบให้รันซ้ำได้ปลอดภัย (Idempotent) โดยไม่สร้างข้อสอบหรือข้อคำถามซ้ำ
-- หมายเหตุ: ไม่ใส่ลิงก์ YouTube/Drive PDF ปลอม เพื่อให้คุณครูลัยลาใส่ลิงก์จริงผ่าน /admin/curriculum
-- ============================================================================

do $$
declare
  v_m2_b1 uuid;
  v_m2_b2 uuid;
  v_m2_b3 uuid;
  v_m2_b4 uuid;
  v_m2_b5 uuid;
  v_m2_a1 uuid;
  v_m2_a2 uuid;
  v_m2_a3 uuid;

  v_m6_b1 uuid;
  v_m6_b2 uuid;
  v_m6_b3 uuid;
  v_m6_a1 uuid;
  v_m6_a2 uuid;
  v_m6_a3 uuid;
  v_m6_a4 uuid;

  v_ind_m2_stat uuid;
  v_ind_m2_poly uuid;
  v_ind_m2_a2 uuid;
  v_ind_m6_stat uuid;
  v_ind_m6_a4 uuid;

  v_exam_id uuid;
begin
  -- --------------------------------------------------------------------------
  -- ค้นหา ID ของบทเรียนและตัวชี้วัดทั้งหมด (ม.2 & ม.6)
  -- --------------------------------------------------------------------------
  select l.id, l.indicator_id into v_m2_b1, v_ind_m2_stat
    from public.lessons l join public.subjects s on s.id = l.subject_id
   where s.code = 'ค22102' and l.chapter_no = 1;
  select l.id into v_m2_b2 from public.lessons l join public.subjects s on s.id = l.subject_id where s.code = 'ค22102' and l.chapter_no = 2;
  select l.id into v_m2_b3 from public.lessons l join public.subjects s on s.id = l.subject_id where s.code = 'ค22102' and l.chapter_no = 3;
  select l.id into v_m2_b4 from public.lessons l join public.subjects s on s.id = l.subject_id where s.code = 'ค22102' and l.chapter_no = 4;
  select l.id, l.indicator_id into v_m2_b5, v_ind_m2_poly
    from public.lessons l join public.subjects s on s.id = l.subject_id
   where s.code = 'ค22102' and l.chapter_no = 5;

  select l.id into v_m2_a1 from public.lessons l join public.subjects s on s.id = l.subject_id where s.code = 'ค22202' and l.chapter_no = 1;
  select l.id, l.indicator_id into v_m2_a2, v_ind_m2_a2
    from public.lessons l join public.subjects s on s.id = l.subject_id
   where s.code = 'ค22202' and l.chapter_no = 2;
  select l.id into v_m2_a3 from public.lessons l join public.subjects s on s.id = l.subject_id where s.code = 'ค22202' and l.chapter_no = 3;

  select l.id into v_m6_b1 from public.lessons l join public.subjects s on s.id = l.subject_id where s.code = 'ค33102' and l.chapter_no = 1;
  select l.id into v_m6_b2 from public.lessons l join public.subjects s on s.id = l.subject_id where s.code = 'ค33102' and l.chapter_no = 2;
  select l.id, l.indicator_id into v_m6_b3, v_ind_m6_stat
    from public.lessons l join public.subjects s on s.id = l.subject_id
   where s.code = 'ค33102' and l.chapter_no = 3;

  select l.id into v_m6_a1 from public.lessons l join public.subjects s on s.id = l.subject_id where s.code = 'ค33202' and l.chapter_no = 1;
  select l.id into v_m6_a2 from public.lessons l join public.subjects s on s.id = l.subject_id where s.code = 'ค33202' and l.chapter_no = 2;
  select l.id into v_m6_a3 from public.lessons l join public.subjects s on s.id = l.subject_id where s.code = 'ค33202' and l.chapter_no = 3;
  select l.id, l.indicator_id into v_m6_a4, v_ind_m6_a4
    from public.lessons l join public.subjects s on s.id = l.subject_id
   where s.code = 'ค33202' and l.chapter_no = 4;

  -- ==========================================================================
  -- ส่วนที่ 1: เพิ่ม Checkpoints (บทละ 2 ข้อ) และเครื่องมือกราฟ Desmos/GeoGebra
  -- ==========================================================================

  -- ม.2 พื้นฐาน (ค22102)
  if v_m2_b1 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.desmos.com/calculator'),
           checkpoints_json = '[
             {"id":"m2-c1-q1","time_sec":60,"question_latex":"ข้อมูลชุดหนึ่งคือ $4, 6, 8, 10, 12$ ค่าเฉลี่ยเลขคณิต $\\bar{x}$ เท่ากับข้อใด","choices":["$6$","$8$","$9$","$10$"],"correct_index":1,"explanation_latex":"$\\bar{x} = \\frac{4+6+8+10+12}{5} = \\frac{40}{5} = 8$","exp_reward":10},
             {"id":"m2-c1-q2","time_sec":120,"question_latex":"ข้อมูล $3, 5, 5, 7, 10, 12$ มีมัธยฐานเท่ากับข้อใด","choices":["$5$","$6$","$7$","$8$"],"correct_index":1,"explanation_latex":"ข้อมูลมี 6 จำนวน เรียงลำดับแล้ว คู่กลางคือ $5$ และ $7$ ดังนั้นมัธยฐาน $= \\frac{5+7}{2} = 6$","exp_reward":10}
           ]'::jsonb
     where id = v_m2_b1;
  end if;

  if v_m2_b2 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.geogebra.org/geometry'),
           checkpoints_json = '[
             {"id":"m2-c2-q1","time_sec":75,"question_latex":"ข้อใดไม่ใช่เงื่อนไขที่ทำให้รูปสามเหลี่ยมสองรูปเท่ากันทุกประการ ($\\triangle ABC \\cong \\triangle DEF$)","choices":["ด.ม.ด.","ม.ด.ม.","ด.ด.ด.","ม.ม.ม."],"correct_index":3,"explanation_latex":"มุม-มุม-มุม (ม.ม.ม.) ทำให้รูปสามเหลี่ยมคล้ายกัน แต่ไม่จำเป็นต้องเท่ากันทุกประการ","exp_reward":10},
             {"id":"m2-c2-q2","time_sec":150,"question_latex":"ถ้า $\\triangle ABC \\cong \\triangle PQR$ แล้วด้าน $BC$ ยาวเท่ากับด้านใด","choices":["$PQ$","$QR$","$PR$","$AB$"],"correct_index":1,"explanation_latex":"จุดยอดที่สมนัยกันคือ $A \\leftrightarrow P, B \\leftrightarrow Q, C \\leftrightarrow R$ ดังนั้น $BC = QR$","exp_reward":10}
           ]'::jsonb
     where id = v_m2_b2;
  end if;

  if v_m2_b3 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.geogebra.org/geometry'),
           checkpoints_json = '[
             {"id":"m2-c3-q1","time_sec":60,"question_latex":"เมื่อเส้นตรงเส้นหนึ่งตัดเส้นขนานคู่หนึ่ง มุมภายในที่อยู่บนข้างเดียวกันของเส้นตัดรวมกันเท่ากับกี่องศา","choices":["$90^\\circ$","$120^\\circ$","$180^\\circ$","$360^\\circ$"],"correct_index":2,"explanation_latex":"สมบัติของเส้นขนานระบุว่ามุมภายในบนข้างเดียวกันของเส้นตัดรวมกันได้ $180^\\circ$","exp_reward":10},
             {"id":"m2-c3-q2","time_sec":120,"question_latex":"ถ้าเส้นตรง $L_1 \\parallel L_2$ และมุมแย้งหนึ่งมีขนาด $65^\\circ$ มุมแย้งอีกมุมหนึ่งมีขนาดกี่องศา","choices":["$25^\\circ$","$65^\\circ$","$115^\\circ$","$130^\\circ$"],"correct_index":1,"explanation_latex":"มุมแย้งที่เกิดจากเส้นตัดเส้นขนานจะมีขนาดเท่ากันเสมอ คือ $65^\\circ$","exp_reward":10}
           ]'::jsonb
     where id = v_m2_b3;
  end if;

  if v_m2_b4 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.geogebra.org/geometry'),
           checkpoints_json = '[
             {"id":"m2-c4-q1","time_sec":90,"question_latex":"ประโยคเงื่อนไข \"ถ้า $x = 3$ แล้ว $x^2 = 9$\" มีบทกลับคือข้อใด","choices":["ถ้า $x^2 = 9$ แล้ว $x = 3$","ถ้า $x \\neq 3$ แล้ว $x^2 \\neq 9$","ถ้า $x^2 \\neq 9$ แล้ว $x \\neq 3$","ถ้า $x = -3$ แล้ว $x^2 = 9$"],"correct_index":0,"explanation_latex":"บทกลับของ \"ถ้า $P$ แล้ว $Q$\" คือ \"ถ้า $Q$ แล้ว $P$\"","exp_reward":10},
             {"id":"m2-c4-q2","time_sec":150,"question_latex":"ผลรวมของขนาดมุมภายในของรูปสี่เหลี่ยมใด ๆ เท่ากับกี่องศา","choices":["$180^\\circ$","$270^\\circ$","$360^\\circ$","$540^\\circ$"],"correct_index":2,"explanation_latex":"จากสูตร $(n-2) \\times 180^\\circ$ เมื่อ $n = 4$ จะได้ $2 \\times 180^\\circ = 360^\\circ$","exp_reward":10}
           ]'::jsonb
     where id = v_m2_b4;
  end if;

  if v_m2_b5 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.desmos.com/calculator'),
           checkpoints_json = '[
             {"id":"m2-c5-q1","time_sec":60,"question_latex":"จงแยกตัวประกอบของ $x^2 - 5x + 6$","choices":["$(x - 2)(x - 3)$","$(x + 2)(x + 3)$","$(x - 1)(x - 6)$","$(x + 1)(x - 6)$"],"correct_index":0,"explanation_latex":"หาสองจำนวนที่บวกกันได้ $-5$ และคูณกันได้ $6$ คือ $-2$ และ $-3$ ดังนั้น $(x - 2)(x - 3)$","exp_reward":15},
             {"id":"m2-c5-q2","time_sec":130,"question_latex":"จงแยกตัวประกอบของ $x^2 - 49$","choices":["$(x - 7)^2$","$(x + 7)^2$","$(x - 7)(x + 7)$","$(x - 1)(x + 49)$"],"correct_index":2,"explanation_latex":"ใช้สูตรผลต่างกำลังสอง $A^2 - B^2 = (A - B)(A + B)$ จะได้ $(x - 7)(x + 7)$","exp_reward":15}
           ]'::jsonb
     where id = v_m2_b5;
  end if;

  -- ม.2 เพิ่มเติม (ค22202)
  if v_m2_a1 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.desmos.com/calculator'),
           checkpoints_json = '[
             {"id":"m2-a1-q1","time_sec":60,"question_latex":"ข้อใดเป็นการแยกตัวประกอบของ $2x^2 + 7x + 3$","choices":["$(2x + 1)(x + 3)$","$(2x + 3)(x + 1)$","$(2x - 1)(x - 3)$","$(x + 2)(x + 3)$"],"correct_index":0,"explanation_latex":"$(2x + 1)(x + 3) = 2x^2 + 6x + x + 3 = 2x^2 + 7x + 3$","exp_reward":15},
             {"id":"m2-a1-q2","time_sec":120,"question_latex":"จงแยกตัวประกอบของ $9x^2 - 16$","choices":["$(3x - 4)^2$","$(3x - 4)(3x + 4)$","$(9x - 4)(x + 4)$","$(3x + 8)(3x - 2)$"],"correct_index":1,"explanation_latex":"$9x^2 - 16 = (3x)^2 - 4^2 = (3x - 4)(3x + 4)$","exp_reward":15}
           ]'::jsonb
     where id = v_m2_a1;
  end if;

  if v_m2_a2 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.desmos.com/calculator'),
           checkpoints_json = '[
             {"id":"m2-a2-q1","time_sec":60,"question_latex":"คำตอบของสมการ $x^2 - 7x + 12 = 0$ คือข้อใด","choices":["$x = -3, -4$","$x = 3, 4$","$x = 2, 6$","$x = -2, 6$"],"correct_index":1,"explanation_latex":"$(x - 3)(x - 4) = 0$ ดังนั้น $x = 3$ หรือ $x = 4$","exp_reward":15},
             {"id":"m2-a2-q2","time_sec":130,"question_latex":"หาก $b^2 - 4ac < 0$ สมการกำลังสอง $ax^2 + bx + c = 0$ มีคำตอบที่เป็นจำนวนจริงกี่คำตอบ","choices":["0 คำตอบ (ไม่มีคำตอบจริง)","1 คำตอบ","2 คำตอบ","นับไม่ถ้วน"],"correct_index":0,"explanation_latex":"ค่าดิสคริมิแนนต์ติดลบทำให้ไม่มีรากที่สองที่เป็นจำนวนจริง จึงไม่มีคำตอบจริง","exp_reward":15}
           ]'::jsonb
     where id = v_m2_a2;
  end if;

  if v_m2_a3 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.desmos.com/calculator'),
           checkpoints_json = '[
             {"id":"m2-a3-q1","time_sec":60,"question_latex":"ถ้า $y$ แปรผันตรงกับ $x$ และ $y = 12$ เมื่อ $x = 3$ ค่าคงตัวของการแปรผัน $k$ เท่ากับเท่าใด","choices":["$3$","$4$","$9$","$36$"],"correct_index":1,"explanation_latex":"$y = kx \\Rightarrow 12 = 3k \\Rightarrow k = 4$","exp_reward":10},
             {"id":"m2-a3-q2","time_sec":120,"question_latex":"ถ้า $y$ แปรผกผันกับ $x$ และ $y = 6$ เมื่อ $x = 4$ แล้วเมื่อ $x = 8$ ค่า $y$ เท่ากับเท่าใด","choices":["$2$","$3$","$12$","$24$"],"correct_index":1,"explanation_latex":"$xy = k \\Rightarrow k = 6 \\times 4 = 24$ ดังนั้นเมื่อ $x = 8$ จะได้ $y = \\frac{24}{8} = 3$","exp_reward":15}
           ]'::jsonb
     where id = v_m2_a3;
  end if;

  -- ม.6 พื้นฐาน (ค33102)
  if v_m6_b1 is not null then
    update public.lessons
       set checkpoints_json = '[
             {"id":"m6-b1-q1","time_sec":60,"question_latex":"ข้อใดเป็นข้อมูลเชิงคุณภาพ (Qualitative Data)","choices":["น้ำหนักนักเรียน (กิโลกรัม)","ส่วนสูงนักเรียน (เซนติเมตร)","หมู่เลือดของนักเรียน (A, B, AB, O)","คะแนนสอบคณิตศาสตร์"],"correct_index":2,"explanation_latex":"หมู่เลือดเป็นข้อมูลประเภทหมวดหมู่ ไม่สามารถนำมาบวกลบเชิงปริมาณได้","exp_reward":10},
             {"id":"m6-b1-q2","time_sec":120,"question_latex":"การเก็บข้อมูลจากประชากรทุกหน่วยเรียกว่าอะไร","choices":["การสุ่มตัวอย่าง","สำมะโน (Census)","การประมาณค่า","การทดลอง"],"correct_index":1,"explanation_latex":"สำมะโน (Census) คือการเก็บรวบรวมข้อมูลจากทุกหน่วยของประชากรที่สนใจ","exp_reward":10}
           ]'::jsonb
     where id = v_m6_b1;
  end if;

  if v_m6_b2 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.desmos.com/calculator'),
           checkpoints_json = '[
             {"id":"m6-b2-q1","time_sec":60,"question_latex":"หากมีนักเรียนเลือกชมรมกีฬา 12 คน จากทั้งหมด 40 คน ความถี่สัมพัทธ์ในรูปร้อยละเท่ากับเท่าใด","choices":["$12\\%$","$24\\%$","$30\\%$","$40\\%$"],"correct_index":2,"explanation_latex":"$\\frac{12}{40} \\times 100\\% = 30\\%$","exp_reward":10},
             {"id":"m6-b2-q2","time_sec":120,"question_latex":"แผนภาพใดเหมาะที่สุดสำหรับเปรียบเทียบสัดส่วนของข้อมูลเชิงคุณภาพเมื่อรวมกันเป็น $100\\%$","choices":["แผนภูมิรูปวงกลม","ฮิสโทแกรม","แผนภาพจุด","แผนภาพการกระจาย"],"correct_index":0,"explanation_latex":"แผนภูมิรูปวงกลมแสดงสัดส่วนของแต่ละหมวดหมู่เทียบกับทั้งหมดได้อย่างชัดเจน","exp_reward":10}
           ]'::jsonb
     where id = v_m6_b2;
  end if;

  if v_m6_b3 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.desmos.com/calculator'),
           checkpoints_json = '[
             {"id":"m6-b3-q1","time_sec":70,"question_latex":"ค่าสถิติใดเหมาะสำหรับวัดการกระจายของข้อมูลเมื่อมีค่านอกเกณฑ์ (Outlier) สูงมาก","choices":["พิสัย (Range)","พิสัยระหว่างควอร์ไทล์ ($IQR = Q_3 - Q_1$)","ความแปรปรวน ($s^2$)","ส่วนเบี่ยงเบนมาตรฐาน ($s$)"],"correct_index":1,"explanation_latex":"$IQR = Q_3 - Q_1$ ใช้เฉพาะข้อมูลช่วงกลาง $50\\%$ จึงทนต่อค่านอกเกณฑ์ได้ดีที่สุด","exp_reward":15},
             {"id":"m6-b3-q2","time_sec":140,"question_latex":"ถ้าค่าเฉลี่ย $\\bar{x} = 60$ และส่วนเบี่ยงเบนมาตรฐาน $s = 5$ คะแนน $70$ มีค่ามาตรฐาน $z$ เท่ากับเท่าใด","choices":["$1$","$2$","$2.5$","$-2$"],"correct_index":1,"explanation_latex":"$z = \\frac{x - \\bar{x}}{s} = \\frac{70 - 60}{5} = 2$","exp_reward":15}
           ]'::jsonb
     where id = v_m6_b3;
  end if;

  -- ม.6 เพิ่มเติม (ค33202)
  if v_m6_a1 is not null then
    update public.lessons
       set checkpoints_json = '[
             {"id":"m6-a1-q1","time_sec":60,"question_latex":"ค่าที่คำนวณได้จากกลุ่มตัวอย่างเพื่อนำไปประมาณค่าพารามิเตอร์เรียกว่าอะไร","choices":["พารามิเตอร์","ค่าสถิติ (Statistic)","ประชากร","ความน่าจะเป็น"],"correct_index":1,"explanation_latex":"ค่าที่คำนวณจากประชากรเรียกว่าพารามิเตอร์ ส่วนค่าจากตัวอย่างเรียกว่าค่าสถิติ","exp_reward":10},
             {"id":"m6-a1-q2","time_sec":120,"question_latex":"\"อุณหภูมิห้องเป็นองศาเซลเซียส\" จัดเป็นข้อมูลประเภทใด","choices":["ข้อมูลเชิงคุณภาพ","ข้อมูลเชิงปริมาณ (ต่อเนื่อง)","ข้อมูลเชิงปริมาณ (ไม่ต่อเนื่อง)","ข้อมูลอนุกรมเวลาเท่านั้น"],"correct_index":1,"explanation_latex":"อุณหภูมิวัดค่าเป็นช่วงทศนิยมต่อเนื่องได้ จึงเป็นข้อมูลเชิงปริมาณแบบต่อเนื่อง","exp_reward":10}
           ]'::jsonb
     where id = v_m6_a1;
  end if;

  if v_m6_a2 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.desmos.com/calculator'),
           checkpoints_json = '[
             {"id":"m6-a2-q1","time_sec":60,"question_latex":"ผลรวมของความถี่สัมพัทธ์ของทุกค่าสังเกตในตารางความถี่มีค่าเท่ากับเท่าใด","choices":["$0$","$0.5$","$1$","$10$"],"correct_index":2,"explanation_latex":"ความถี่สัมพัทธ์ทั้งหมดรวมกันได้ $1$ (หรือ $100\\%$)","exp_reward":10},
             {"id":"m6-a2-q2","time_sec":120,"question_latex":"ถ้าข้อมูลเชิงคุณภาพมีความถี่ $15$ จากทั้งหมด $60$ ความถี่สัมพัทธ์เท่ากับเท่าใด","choices":["$0.15$","$0.20$","$0.25$","$0.40$"],"correct_index":2,"explanation_latex":"$\\frac{15}{60} = 0.25$","exp_reward":10}
           ]'::jsonb
     where id = v_m6_a2;
  end if;

  if v_m6_a3 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.desmos.com/calculator'),
           checkpoints_json = '[
             {"id":"m6-a3-q1","time_sec":70,"question_latex":"หากข้อมูลชุดหนึ่งมีความแปรปรวน $s^2 = 25$ ส่วนเบี่ยงเบนมาตรฐาน $s$ เท่ากับเท่าใด","choices":["$5$","$12.5$","$50$","$625$"],"correct_index":0,"explanation_latex":"$s = \\sqrt{s^2} = \\sqrt{25} = 5$","exp_reward":15},
             {"id":"m6-a3-q2","time_sec":140,"question_latex":"สัมประสิทธิ์การแปรผัน ($CV$) ใช้เพื่อวัตถุประสงค์ใด","choices":["หาฐานนิยม","เปรียบเทียบการกระจายสัมพัทธ์ของข้อมูลคนละหน่วย/คนละค่าเฉลี่ย","หาควอร์ไทล์","นับจำนวนข้อมูล"],"correct_index":1,"explanation_latex":"$CV = \\frac{s}{|\\bar{x}|}$ ไม่มีหน่วย จึงเหมาะสำหรับเปรียบเทียบการกระจายระหว่างชุดข้อมูลที่มีค่าเฉลี่ยหรือหน่วยต่างกัน","exp_reward":15}
           ]'::jsonb
     where id = v_m6_a3;
  end if;

  if v_m6_a4 is not null then
    update public.lessons
       set desmos_url = coalesce(desmos_url, 'https://www.desmos.com/calculator'),
           checkpoints_json = '[
             {"id":"m6-a4-q1","time_sec":80,"question_latex":"ถ้า $X \\sim B(n, p)$ เมื่อ $n = 10$ และ $p = 0.4$ ค่าคาดหมาย $\\mu_X = E(X)$ เท่ากับเท่าใด","choices":["$2.4$","$4.0$","$6.0$","$0.4$"],"correct_index":1,"explanation_latex":"สำหรับการแจกแจงทวินาม $\\mu_X = np = 10 \\times 0.4 = 4.0$","exp_reward":15},
             {"id":"m6-a4-q2","time_sec":150,"question_latex":"ถ้า $X \\sim B(10, 0.4)$ ความแปรปรวน $\\text{Var}(X) = np(1-p)$ เท่ากับเท่าใด","choices":["$1.6$","$2.4$","$4.0$","$6.0$"],"correct_index":1,"explanation_latex":"$\\text{Var}(X) = 10 \\times 0.4 \\times 0.6 = 2.4$","exp_reward":15}
           ]'::jsonb
     where id = v_m6_a4;
  end if;

  -- ==========================================================================
  -- ส่วนที่ 2: สร้างชุดข้อสอบ ม.2 & ม.6 (8 ชุด ชุดละ 5 ข้อ = 40 ข้อ)
  -- รองรับ Dynamic Math Parameters + MC / Fill / Step / Photo (พร้อม Rubric AI)
  -- ==========================================================================

  -- 1) ม.2 พื้นฐาน ค22102 บทที่ 1 สถิติ (2) — Pre-test
  if v_m2_b1 is not null and not exists (
    select 1 from public.exams where lesson_id = v_m2_b1 and title = 'แบบทดสอบก่อนเรียน (Pre-test) บทที่ 1 สถิติ (2)'
  ) then
    insert into public.exams (lesson_id, indicator_id, exam_type, title, time_limit_min, max_attempts, questions_count)
    values (v_m2_b1, v_ind_m2_stat, 'pre', 'แบบทดสอบก่อนเรียน (Pre-test) บทที่ 1 สถิติ (2)', 20, 1, 5)
    returning id into v_exam_id;

    insert into public.questions (exam_id, q_type, prompt_latex, param_template_json, choices_json, answer_key_json, points, sort_order) values
      (v_exam_id, 'mc',
       'ข้อมูลชุดหนึ่งประกอบด้วย ${{a}}, {{2*a}}, {{3*a}}, {{4*a}}, {{5*a}}$ ค่าเฉลี่ยเลขคณิต ($\bar{x}$) เท่ากับข้อใด',
       '{"vars":{"a":{"min":2,"max":8,"step":1}}}'::jsonb,
       '[{"id":"A","label_latex":"${{2*a}}$"},{"id":"B","label_latex":"${{3*a}}$"},{"id":"C","label_latex":"${{4*a}}$"},{"id":"D","label_latex":"${{3*a+1}}$"}]'::jsonb,
       '{"correct_choice_id":"B","explanation_latex":"$\\bar{x} = \\frac{{{15*a}}}{5} = {{3*a}}$"}'::jsonb,
       1, 1),
      (v_exam_id, 'fill',
       'จงหาค่าเฉลี่ยเลขคณิตของข้อมูล ${{x1}}, {{x1+2}}, {{x1+4}}, {{x1+6}}, {{x1+8}}$ (ตอบเป็นตัวเลข)',
       '{"vars":{"x1":{"min":4,"max":12,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"expression":"x1+4","tolerance":0.01,"explanation_latex":"เนื่องจากข้อมูลเรียงห่างกันเท่า ๆ กัน ค่าเฉลี่ยจึงเท่ากับค่าตรงกลางคือ ${{x1+4}}$"}'::jsonb,
       2, 2),
      (v_exam_id, 'mc',
       'ข้อมูลชุดหนึ่งคือ $3, 5, 7, 7, 9, 12, 15$ มัธยฐานของข้อมูลชุดนี้คือข้อใด',
       '{}'::jsonb,
       '[{"id":"A","label_latex":"$5$"},{"id":"B","label_latex":"$7$"},{"id":"C","label_latex":"$9$"},{"id":"D","label_latex":"$12$"}]'::jsonb,
       '{"correct_choice_id":"B","explanation_latex":"มี 7 จำนวน ตำแหน่งตรงกลางคือตัวที่ 4 ซึ่งเท่ากับ $7$"}'::jsonb,
       1, 3),
      (v_exam_id, 'step',
       'กำหนดข้อมูลที่เรียงจากน้อยไปมากแล้ว: ${{m}}, {{m+step}}, {{m+2*step}}, {{m+3*step}}, {{m+4*step}}$',
       '{"vars":{"m":{"min":10,"max":20,"step":1},"step":{"min":2,"max":5,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"steps":[{"id":"s1","label_latex":"ขั้นที่ 1: หาพิสัย (ค่าสูงสุด − ค่าต่ำสุด)","expression":"4*step","tolerance":0.01},{"id":"s2","label_latex":"ขั้นที่ 2: หามัธยฐานของข้อมูลชุดนี้","expression":"m+2*step","tolerance":0.01}],"explanation_latex":"พิสัย $= {{4*step}}$ และมัธยฐานคือตัวที่ 3 $= {{m+2*step}}$"}'::jsonb,
       2, 4),
      (v_exam_id, 'photo',
       'กำหนดข้อมูลคะแนนสอบนักเรียน 5 คน คือ ${{k*2}}, {{k*3}}, {{k*3}}, {{k*4}}, {{k*8}}$ คะแนน จงแสดงวิธีทำหาค่าเฉลี่ยเลขคณิต มัธยฐาน ฐานนิยม และพิสัยลงในกระดาษแล้วถ่ายรูปอัปโหลด',
       '{"vars":{"k":{"min":2,"max":5,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"rubric":"ให้ 4 คะแนน (ข้อละ 1 คะแนน): 1) ค่าเฉลี่ย = {{4*k}} 2) มัธยฐาน = {{3*k}} 3) ฐานนิยม = {{3*k}} 4) พิสัย = {{6*k}} ต้องแสดงขั้นตอนการคำนวณชัดเจนและตรงกับรหัสกระดาษ","explanation_latex":"เฉลี่ย ${{4*k}}$, มัธยฐาน ${{3*k}}$, ฐานนิยม ${{3*k}}$, พิสัย ${{6*k}}$"}'::jsonb,
       4, 5);
  end if;

  -- 2) ม.2 พื้นฐาน ค22102 บทที่ 1 สถิติ (2) — Post-test
  if v_m2_b1 is not null and not exists (
    select 1 from public.exams where lesson_id = v_m2_b1 and title = 'แบบทดสอบหลังเรียน (Post-test) บทที่ 1 สถิติ (2)'
  ) then
    insert into public.exams (lesson_id, indicator_id, exam_type, title, time_limit_min, max_attempts, questions_count)
    values (v_m2_b1, v_ind_m2_stat, 'post', 'แบบทดสอบหลังเรียน (Post-test) บทที่ 1 สถิติ (2)', 25, 2, 5)
    returning id into v_exam_id;

    insert into public.questions (exam_id, q_type, prompt_latex, param_template_json, choices_json, answer_key_json, points, sort_order) values
      (v_exam_id, 'mc',
       'ข้อมูลเรียงลำดับ ${{n}}, {{n+d}}, {{n+2*d}}, {{n+3*d}}, {{n+4*d}}$ มีพิสัยเท่ากับข้อใด',
       '{"vars":{"n":{"min":3,"max":7,"step":1},"d":{"min":2,"max":6,"step":1}}}'::jsonb,
       '[{"id":"A","label_latex":"${{2*d}}$"},{"id":"B","label_latex":"${{3*d}}$"},{"id":"C","label_latex":"${{4*d}}$"},{"id":"D","label_latex":"${{5*d}}$"}]'::jsonb,
       '{"correct_choice_id":"C","explanation_latex":"พิสัย $= ({{n+4*d}}) - {{n}} = {{4*d}}$"}'::jsonb,
       1, 1),
      (v_exam_id, 'fill',
       'ข้อมูล 5 จำนวนมีค่าเฉลี่ยเท่ากับ ${{a+2*d}}$ โดย 4 จำนวนแรกคือ ${{a}}, {{a+d}}, {{a+2*d}}, {{a+3*d}}$ จงหาจำนวนที่ 5',
       '{"vars":{"a":{"min":5,"max":15,"step":1},"d":{"min":2,"max":4,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"expression":"a+4*d","tolerance":0.01,"explanation_latex":"ผลรวมทั้งหมด $= 5 \\times {{a+2*d}} = {{5*a+10*d}}$ หักผลรวม 4 ตัวแรก $= {{4*a+6*d}}$ เหลือ ${{a+4*d}}$"}'::jsonb,
       2, 2),
      (v_exam_id, 'mc',
       'จากแผนภาพกล่อง (Box Plot) ข้อมูลที่อยู่ในช่วงระหว่าง $Q_1$ ถึง $Q_3$ คิดเป็นประมาณร้อยละเท่าใดของข้อมูลทั้งหมด',
       '{}'::jsonb,
       '[{"id":"A","label_latex":"$25\\%$"},{"id":"B","label_latex":"$50\\%$"},{"id":"C","label_latex":"$75\\%$"},{"id":"D","label_latex":"$100\\%$"}]'::jsonb,
       '{"correct_choice_id":"B","explanation_latex":"ควอร์ไทล์แบ่งข้อมูลออกเป็น 4 ส่วนเท่า ๆ กัน ส่วนละ $25\\%$ ดังนั้น $Q_1$ ถึง $Q_3$ คิดเป็น $50\\%$"}'::jsonb,
       1, 3),
      (v_exam_id, 'step',
       'กำหนดข้อมูล 6 จำนวน: ${{a}}, {{a+2}}, {{a+2}}, {{a+b+4}}, {{a+b+6}}, {{a+b+10}}$',
       '{"vars":{"a":{"min":6,"max":12,"step":1},"b":{"min":2,"max":5,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"steps":[{"id":"s1","label_latex":"ขั้นที่ 1: หาฐานนิยม (Mode)","expression":"a+2","tolerance":0.01},{"id":"s2","label_latex":"ขั้นที่ 2: หาพิสัย (Range)","expression":"b+10","tolerance":0.01}],"explanation_latex":"ฐานนิยมคือ ${{a+2}}$ (ซ้ำ 2 ครั้ง) และพิสัย $= ({{a+b+10}}) - {{a}} = {{b+10}}$"}'::jsonb,
       2, 4),
      (v_exam_id, 'photo',
       'นักเรียน 5 คนได้คะแนนสอบ ${{x}}, {{x+2}}, {{x+4}}, {{x+4}}, {{x+10}}$ คะแนน จงแสดงวิธีทำหา (1) ค่าเฉลี่ย (2) มัธยฐาน (3) ฐานนิยม และ (4) สรุปว่าค่ากลางใดเหมาะที่สุดพร้อมเหตุผล',
       '{"vars":{"x":{"min":10,"max":16,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"rubric":"ให้ 4 คะแนน: 1) ค่าเฉลี่ย = {{x+4}} (1 คะแนน) 2) มัธยฐาน = {{x+4}} (1 คะแนน) 3) ฐานนิยม = {{x+4}} (1 คะแนน) 4) เหตุผลสรุปชัดเจนว่าค่ากลางทั้งสามเท่ากันหรือกล่าวถึงผลกระทบของคะแนนสูงสุด (1 คะแนน)","explanation_latex":"ค่าเฉลี่ย มัธยฐาน และฐานนิยม เท่ากับ ${{x+4}}$ คะแนน"}'::jsonb,
       4, 5);
  end if;

  -- 3) ม.2 พื้นฐาน ค22102 บทที่ 5 การแยกตัวประกอบพหุนามดีกรีสอง — Pre-test
  if v_m2_b5 is not null and not exists (
    select 1 from public.exams where lesson_id = v_m2_b5 and title = 'แบบทดสอบก่อนเรียน (Pre-test) บทที่ 5 พหุนามดีกรีสอง'
  ) then
    insert into public.exams (lesson_id, indicator_id, exam_type, title, time_limit_min, max_attempts, questions_count)
    values (v_m2_b5, v_ind_m2_poly, 'pre', 'แบบทดสอบก่อนเรียน (Pre-test) บทที่ 5 พหุนามดีกรีสอง', 20, 1, 5)
    returning id into v_exam_id;

    insert into public.questions (exam_id, q_type, prompt_latex, param_template_json, choices_json, answer_key_json, points, sort_order) values
      (v_exam_id, 'mc',
       'จงแยกตัวประกอบของ $x^2 + {{p+q}}x + {{p*q}}$',
       '{"vars":{"p":{"min":1,"max":4,"step":1},"q":{"min":5,"max":8,"step":1}}}'::jsonb,
       '[{"id":"A","label_latex":"$(x + {{p}})(x + {{q}})$"},{"id":"B","label_latex":"$(x - {{p}})(x - {{q}})$"},{"id":"C","label_latex":"$(x + {{p}})(x - {{q}})$"},{"id":"D","label_latex":"$(x - {{p}})(x + {{q}})$"}]'::jsonb,
       '{"correct_choice_id":"A","explanation_latex":"สองจำนวนที่บวกกันได้ ${{p+q}}$ และคูณกันได้ ${{p*q}}$ คือ ${{p}}$ และ ${{q}}$"}'::jsonb,
       1, 1),
      (v_exam_id, 'fill',
       'ถ้า $(x + {{p}})(x + {{q}}) = x^2 + bx + c$ จงหาค่า $b + c$',
       '{"vars":{"p":{"min":2,"max":6,"step":1},"q":{"min":2,"max":6,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"expression":"p+q+p*q","tolerance":0.01,"explanation_latex":"$b = {{p+q}}$ และ $c = {{p*q}}$ ดังนั้น $b + c = {{p+q+p*q}}$"}'::jsonb,
       2, 2),
      (v_exam_id, 'mc',
       'จงแยกตัวประกอบของ $x^2 - {{k*k}}$',
       '{"vars":{"k":{"min":3,"max":9,"step":1}}}'::jsonb,
       '[{"id":"A","label_latex":"$(x - {{k}})^2$"},{"id":"B","label_latex":"$(x + {{k}})^2$"},{"id":"C","label_latex":"$(x - {{k}})(x + {{k}})$"},{"id":"D","label_latex":"$(x - {{k*k}})(x + 1)$"}]'::jsonb,
       '{"correct_choice_id":"C","explanation_latex":"ผลต่างกำลังสอง $x^2 - {{k*k}} = (x - {{k}})(x + {{k}})$"}'::jsonb,
       1, 3),
      (v_exam_id, 'step',
       'กำหนดให้ $x^2 + {{2*k}}x + {{k*k}} = (x + a)^2$ และ $x^2 - {{k*k}} = (x - b)(x + b)$ (โดย $a, b > 0$)',
       '{"vars":{"k":{"min":2,"max":7,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"steps":[{"id":"s1","label_latex":"ขั้นที่ 1: หาค่า $a$","expression":"k","tolerance":0.01},{"id":"s2","label_latex":"ขั้นที่ 2: หาค่า $b$","expression":"k","tolerance":0.01}],"explanation_latex":"ทั้งกำลังสองสมบูรณ์และผลต่างกำลังสองใช้ค่า $a = b = {{k}}$"}'::jsonb,
       2, 4),
      (v_exam_id, 'photo',
       'จงแสดงวิธีแยกตัวประกอบของ $x^2 + {{p+q}}x + {{p*q}}$ พร้อมตรวจคำตอบด้วยการคูณกระจายกลับลงในกระดาษ',
       '{"vars":{"p":{"min":2,"max":5,"step":1},"q":{"min":3,"max":6,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"rubric":"ให้ 4 คะแนน: 1) แสดงคู่ตัวประกอบที่คูณได้ {{p*q}} และบวกได้ {{p+q}} (1 คะแนน) 2) เขียนคำตอบ (x + {{p}})(x + {{q}}) ถูกต้อง (1.5 คะแนน) 3) แสดงการคูณกระจายกลับตรวจคำตอบได้ตรงโจทย์ (1.5 คะแนน)","explanation_latex":"$(x + {{p}})(x + {{q}}) = x^2 + {{p+q}}x + {{p*q}}$"}'::jsonb,
       4, 5);
  end if;

  -- 4) ม.2 พื้นฐาน ค22102 บทที่ 5 การแยกตัวประกอบพหุนามดีกรีสอง — Post-test
  if v_m2_b5 is not null and not exists (
    select 1 from public.exams where lesson_id = v_m2_b5 and title = 'แบบทดสอบหลังเรียน (Post-test) บทที่ 5 พหุนามดีกรีสอง'
  ) then
    insert into public.exams (lesson_id, indicator_id, exam_type, title, time_limit_min, max_attempts, questions_count)
    values (v_m2_b5, v_ind_m2_poly, 'post', 'แบบทดสอบหลังเรียน (Post-test) บทที่ 5 พหุนามดีกรีสอง', 25, 2, 5)
    returning id into v_exam_id;

    insert into public.questions (exam_id, q_type, prompt_latex, param_template_json, choices_json, answer_key_json, points, sort_order) values
      (v_exam_id, 'mc',
       'จงแยกตัวประกอบของ $x^2 - {{p+q}}x + {{p*q}}$',
       '{"vars":{"p":{"min":2,"max":4,"step":1},"q":{"min":5,"max":8,"step":1}}}'::jsonb,
       '[{"id":"A","label_latex":"$(x - {{p}})(x - {{q}})$"},{"id":"B","label_latex":"$(x + {{p}})(x + {{q}})$"},{"id":"C","label_latex":"$(x - {{p}})(x + {{q}})$"},{"id":"D","label_latex":"$(x + {{p}})(x - {{q}})$"}]'::jsonb,
       '{"correct_choice_id":"A","explanation_latex":"$(-{{p}}) + (-{{q}}) = -{{p+q}}$ และ $(-{{p}})(-{{q}}) = {{p*q}}$"}'::jsonb,
       1, 1),
      (v_exam_id, 'fill',
       'หากพหุนาม $x^2 + {{2*a}}x + c$ เป็นกำลังสองสมบูรณ์ จงหาค่า $c$',
       '{"vars":{"a":{"min":2,"max":6,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"expression":"a*a","tolerance":0.01,"explanation_latex":"$c = (\\frac{{{2*a}}}{2})^2 = {{a}}^2 = {{a*a}}$"}'::jsonb,
       2, 2),
      (v_exam_id, 'mc',
       'จงแยกตัวประกอบของ $4x^2 - {{k*k}}$',
       '{"vars":{"k":{"min":3,"max":9,"step":2}}}'::jsonb,
       '[{"id":"A","label_latex":"$(2x - {{k}})^2$"},{"id":"B","label_latex":"$(2x - {{k}})(2x + {{k}})$"},{"id":"C","label_latex":"$(4x - {{k}})(x + {{k}})$"},{"id":"D","label_latex":"$(2x + {{k}})^2$"}]'::jsonb,
       '{"correct_choice_id":"B","explanation_latex":"$4x^2 - {{k*k}} = (2x)^2 - {{k}}^2 = (2x - {{k}})(2x + {{k}})$"}'::jsonb,
       1, 3),
      (v_exam_id, 'step',
       'แยกตัวประกอบ $x^2 + {{p+q}}x + {{p*q}} = (x + m)(x + n)$ โดยกำหนดให้ $m < n$',
       '{"vars":{"p":{"min":2,"max":4,"step":1},"q":{"min":5,"max":8,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"steps":[{"id":"s1","label_latex":"ขั้นที่ 1: ค่า $m$ (จำนวนที่น้อยกว่า)","expression":"p","tolerance":0.01},{"id":"s2","label_latex":"ขั้นที่ 2: ค่า $n$ (จำนวนที่มากกว่า)","expression":"q","tolerance":0.01}],"explanation_latex":"จะได้ $(x + {{p}})(x + {{q}})$ ดังนั้น $m = {{p}}, n = {{q}}$"}'::jsonb,
       2, 4),
      (v_exam_id, 'photo',
       'จงแสดงวิธีแยกตัวประกอบของ ${{a}}x^2 + {{a*c+b}}x + {{b*c}}$ พร้อมแสดงวิธีตรวจคำตอบด้วยการคูณกระจายกลับ',
       '{"vars":{"a":{"min":2,"max":3,"step":1},"b":{"min":1,"max":4,"step":1},"c":{"min":2,"max":5,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"rubric":"ให้ 4 คะแนน: 1) แยกพจน์กลางหรือใช้ตาราง/ลองคูณถูกต้อง (1.5 คะแนน) 2) ได้ตัวประกอบ ({{a}}x + {{b}})(x + {{c}}) ถูกต้อง (1.5 คะแนน) 3) คูณกระจายกลับตรวจคำตอบได้ตรงโจทย์ (1 คะแนน)","explanation_latex":"$({{a}}x + {{b}})(x + {{c}}) = {{a}}x^2 + {{a*c+b}}x + {{b*c}}$"}'::jsonb,
       4, 5);
  end if;

  -- 5) ม.2 เพิ่มเติม ค22202 บทที่ 2 สมการกำลังสองตัวแปรเดียว — Post-test
  if v_m2_a2 is not null and not exists (
    select 1 from public.exams where lesson_id = v_m2_a2 and title = 'แบบทดสอบหลังเรียน (Post-test) สมการกำลังสองตัวแปรเดียว'
  ) then
    insert into public.exams (lesson_id, indicator_id, exam_type, title, time_limit_min, max_attempts, questions_count)
    values (v_m2_a2, v_ind_m2_a2, 'post', 'แบบทดสอบหลังเรียน (Post-test) สมการกำลังสองตัวแปรเดียว', 25, 2, 5)
    returning id into v_exam_id;

    insert into public.questions (exam_id, q_type, prompt_latex, param_template_json, choices_json, answer_key_json, points, sort_order) values
      (v_exam_id, 'mc',
       'ถ้าสมการกำลังสอง $ax^2 + bx + c = 0$ มีค่า $b^2 - 4ac = 0$ จะมีคำตอบที่เป็นจำนวนจริงกี่คำตอบ',
       '{}'::jsonb,
       '[{"id":"A","label_latex":"ไม่มีคำตอบจริง"},{"id":"B","label_latex":"$1$ คำตอบจริง"},{"id":"C","label_latex":"$2$ คำตอบจริงที่ต่างกัน"},{"id":"D","label_latex":"มีคำตอบนับไม่ถ้วน"}]'::jsonb,
       '{"correct_choice_id":"B","explanation_latex":"เมื่อ $b^2 - 4ac = 0$ จะได้ $x = -\\frac{b}{2a}$ เพียง 1 คำตอบจริง"}'::jsonb,
       1, 1),
      (v_exam_id, 'fill',
       'จงหาค่าดิสคริมิแนนต์ $b^2 - 4ac$ ของสมการ ${{a}}x^2 + {{b}}x + {{c}} = 0$',
       '{"vars":{"a":{"min":1,"max":3,"step":1},"b":{"min":7,"max":11,"step":1},"c":{"min":1,"max":3,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"expression":"b*b-4*a*c","tolerance":0.01,"explanation_latex":"$b^2 - 4ac = ({{b}})^2 - 4({{a}})({{c}}) = {{b*b-4*a*c}}$"}'::jsonb,
       2, 2),
      (v_exam_id, 'mc',
       'คำตอบของสมการ $(x - {{r1}})(x - {{r2}}) = 0$ คือข้อใด',
       '{"vars":{"r1":{"min":1,"max":4,"step":1},"r2":{"min":5,"max":8,"step":1}}}'::jsonb,
       '[{"id":"A","label_latex":"$x = {{r1}}$ หรือ $x = {{r2}}$"},{"id":"B","label_latex":"$x = -{{r1}}$ หรือ $x = -{{r2}}$"},{"id":"C","label_latex":"$x = {{r1}}$ หรือ $x = -{{r2}}$"},{"id":"D","label_latex":"$x = -{{r1}}$ หรือ $x = {{r2}}$"}]'::jsonb,
       '{"correct_choice_id":"A","explanation_latex":"ใช้สมบัติผลคูณเป็นศูนย์ จะได้ $x - {{r1}} = 0$ หรือ $x - {{r2}} = 0$"}'::jsonb,
       1, 3),
      (v_exam_id, 'step',
       'จงแก้สมการ $x^2 - {{r1+r2}}x + {{r1*r2}} = 0$ (ให้ $x_1 < x_2$)',
       '{"vars":{"r1":{"min":1,"max":4,"step":1},"r2":{"min":5,"max":8,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"steps":[{"id":"s1","label_latex":"ขั้นที่ 1: คำตอบที่น้อยกว่า ($x_1$)","expression":"r1","tolerance":0.01},{"id":"s2","label_latex":"ขั้นที่ 2: คำตอบที่มากกว่า ($x_2$)","expression":"r2","tolerance":0.01}],"explanation_latex":"$(x - {{r1}})(x - {{r2}}) = 0 \\Rightarrow x_1 = {{r1}}, x_2 = {{r2}}$"}'::jsonb,
       2, 4),
      (v_exam_id, 'photo',
       'จงแสดงวิธีแก้สมการ $x^2 - {{r1+r2}}x + {{r1*r2}} = 0$ โดยการแยกตัวประกอบหรือใช้สูตร พร้อมแทนค่าตรวจคำตอบทั้งสองค่า',
       '{"vars":{"r1":{"min":2,"max":5,"step":1},"r2":{"min":6,"max":9,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"rubric":"ให้ 4 คะแนน: 1) แยกตัวประกอบหรือแทนสูตรกำลังสองถูกต้อง (1.5 คะแนน) 2) ได้คำตอบ x = {{r1}} และ x = {{r2}} ครบ (1.5 คะแนน) 3) แทนค่าตรวจคำตอบทั้งสองค่าได้เท่ากับ 0 (1 คะแนน)","explanation_latex":"คำตอบคือ $x = {{r1}}$ และ $x = {{r2}}$"}'::jsonb,
       4, 5);
  end if;

  -- 6) ม.6 พื้นฐาน ค33102 บทที่ 3 การวิเคราะห์และนำเสนอข้อมูลเชิงปริมาณ — Pre-test
  if v_m6_b3 is not null and not exists (
    select 1 from public.exams where lesson_id = v_m6_b3 and title = 'แบบทดสอบก่อนเรียน (Pre-test) บทที่ 3 ข้อมูลเชิงปริมาณ'
  ) then
    insert into public.exams (lesson_id, indicator_id, exam_type, title, time_limit_min, max_attempts, questions_count)
    values (v_m6_b3, v_ind_m6_stat, 'pre', 'แบบทดสอบก่อนเรียน (Pre-test) บทที่ 3 ข้อมูลเชิงปริมาณ', 25, 1, 5)
    returning id into v_exam_id;

    insert into public.questions (exam_id, q_type, prompt_latex, param_template_json, choices_json, answer_key_json, points, sort_order) values
      (v_exam_id, 'mc',
       'ค่าวัดการกระจายใดได้รับผลกระทบจากค่านอกเกณฑ์ (Outlier) น้อยที่สุด',
       '{}'::jsonb,
       '[{"id":"A","label_latex":"พิสัย (Range)"},{"id":"B","label_latex":"พิสัยระหว่างควอร์ไทล์ ($IQR$)"},{"id":"C","label_latex":"ความแปรปรวน ($s^2$)"},{"id":"D","label_latex":"ส่วนเบี่ยงเบนมาตรฐาน ($s$)"}]'::jsonb,
       '{"correct_choice_id":"B","explanation_latex":"$IQR = Q_3 - Q_1$ คำนวณจากข้อมูลช่วงกลาง $50\\%$ จึงไม่ถูกดึงด้วยค่าสุดโต่ง"}'::jsonb,
       1, 1),
      (v_exam_id, 'fill',
       'ข้อมูลชุดหนึ่งมี $Q_1 = {{q1}}$ และ $Q_3 = {{q1+gap}}$ จงหาพิสัยระหว่างควอร์ไทล์ ($IQR$)',
       '{"vars":{"q1":{"min":12,"max":24,"step":2},"gap":{"min":8,"max":20,"step":2}}}'::jsonb,
       '[]'::jsonb,
       '{"expression":"gap","tolerance":0.01,"explanation_latex":"$IQR = Q_3 - Q_1 = {{q1+gap}} - {{q1}} = {{gap}}$"}'::jsonb,
       2, 2),
      (v_exam_id, 'mc',
       'หากข้อมูลกลุ่มตัวอย่างมีความแปรปรวน $s^2 = 16$ ส่วนเบี่ยงเบนมาตรฐาน $s$ มีค่าเท่ากับข้อใด',
       '{}'::jsonb,
       '[{"id":"A","label_latex":"$2$"},{"id":"B","label_latex":"$4$"},{"id":"C","label_latex":"$8$"},{"id":"D","label_latex":"$256$"}]'::jsonb,
       '{"correct_choice_id":"B","explanation_latex":"$s = \\sqrt{s^2} = \\sqrt{16} = 4$"}'::jsonb,
       1, 3),
      (v_exam_id, 'step',
       'กำหนดข้อมูลกลุ่มตัวอย่าง 3 ค่า คือ ${{m-d}}, {{m}}, {{m+d}}$',
       '{"vars":{"m":{"min":10,"max":20,"step":1},"d":{"min":2,"max":5,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"steps":[{"id":"s1","label_latex":"ขั้นที่ 1: ค่าเฉลี่ยเลขคณิต ($\\bar{x}$)","expression":"m","tolerance":0.01},{"id":"s2","label_latex":"ขั้นที่ 2: ความแปรปรวนกลุ่มตัวอย่าง ($s^2$)","expression":"d*d","tolerance":0.01}],"explanation_latex":"$\\bar{x} = {{m}}$ และ $s^2 = \\frac{(-{{d}})^2 + 0^2 + ({{d}})^2}{3-1} = {{d*d}}$"}'::jsonb,
       2, 4),
      (v_exam_id, 'photo',
       'กำหนดข้อมูลกลุ่มตัวอย่าง 3 ค่า คือ ${{m-d}}, {{m}}, {{m+d}}$ จงแสดงวิธีทำหา $\bar{x}$, ความแปรปรวนตัวอย่าง ($s^2$) และส่วนเบี่ยงเบนมาตรฐาน ($s$) อย่างละเอียด',
       '{"vars":{"m":{"min":20,"max":30,"step":1},"d":{"min":3,"max":6,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"rubric":"ให้ 4 คะแนน: 1) แสดงการหาค่าเฉลี่ย = {{m}} (1 คะแนน) 2) แสดงการหาผลรวมกำลังสองส่วนเบี่ยงเบน = {{2*d*d}} (1 คะแนน) 3) หารด้วย n - 1 = 2 ได้ s^2 = {{d*d}} (1 คะแนน) 4) สรุป s = {{d}} ถูกต้อง (1 คะแนน)","explanation_latex":"$\\bar{x} = {{m}}, s^2 = {{d*d}}, s = {{d}}$"}'::jsonb,
       4, 5);
  end if;

  -- 7) ม.6 พื้นฐาน ค33102 บทที่ 3 การวิเคราะห์และนำเสนอข้อมูลเชิงปริมาณ — Post-test
  if v_m6_b3 is not null and not exists (
    select 1 from public.exams where lesson_id = v_m6_b3 and title = 'แบบทดสอบหลังเรียน (Post-test) บทที่ 3 ข้อมูลเชิงปริมาณ'
  ) then
    insert into public.exams (lesson_id, indicator_id, exam_type, title, time_limit_min, max_attempts, questions_count)
    values (v_m6_b3, v_ind_m6_stat, 'post', 'แบบทดสอบหลังเรียน (Post-test) บทที่ 3 ข้อมูลเชิงปริมาณ', 30, 2, 5)
    returning id into v_exam_id;

    insert into public.questions (exam_id, q_type, prompt_latex, param_template_json, choices_json, answer_key_json, points, sort_order) values
      (v_exam_id, 'mc',
       'ถ้าคะแนนสอบมี $\bar{x} = {{mu}}$ และ $s = {{sd}}$ คะแนนสอบของนักเรียนที่ได้ ${{mu+2*sd}}$ คะแนน มีค่ามาตรฐาน ($z$) เท่ากับข้อใด',
       '{"vars":{"mu":{"min":50,"max":70,"step":5},"sd":{"min":4,"max":10,"step":2}}}'::jsonb,
       '[{"id":"A","label_latex":"$1$"},{"id":"B","label_latex":"$1.5$"},{"id":"C","label_latex":"$2$"},{"id":"D","label_latex":"$-2$"}]'::jsonb,
       '{"correct_choice_id":"C","explanation_latex":"$z = \\frac{{{mu+2*sd}} - {{mu}}}{{{sd}}} = 2$"}'::jsonb,
       1, 1),
      (v_exam_id, 'fill',
       'กำหนดให้ $Q_1 = {{q1}}$ และ $Q_3 = {{q3}}$ จงหาขอบเขตบนสำหรับตรวจค่านอกเกณฑ์ $Q_3 + 1.5(IQR)$',
       '{"vars":{"q1":{"min":20,"max":32,"step":2},"q3":{"min":40,"max":56,"step":2}}}'::jsonb,
       '[]'::jsonb,
       '{"expression":"q3+1.5*(q3-q1)","tolerance":0.01,"explanation_latex":"$IQR = {{q3-q1}}$ ดังนั้น $Q_3 + 1.5(IQR) = {{q3+1.5*(q3-q1)}}$"}'::jsonb,
       2, 2),
      (v_exam_id, 'mc',
       'หากชุดข้อมูล A มีสัมประสิทธิ์การแปรผัน $CV_A = 12\%$ และชุดข้อมูล B มี $CV_B = 20\%$ ข้อใดสรุปได้ถูกต้อง',
       '{}'::jsonb,
       '[{"id":"A","label_latex":"ชุดข้อมูล A มีการกระจายสัมพัทธ์สูงกว่า B"},{"id":"B","label_latex":"ชุดข้อมูล B มีการกระจายสัมพัทธ์สูงกว่า A"},{"id":"C","label_latex":"ชุดข้อมูล A มีค่าเฉลี่ยสูงกว่า B เสมอ"},{"id":"D","label_latex":"ไม่สามารถเปรียบเทียบได้"}]'::jsonb,
       '{"correct_choice_id":"B","explanation_latex":"ค่า $CV$ ยิ่งสูงแสดงว่าข้อมูลมีการกระจายเมื่อเทียบกับค่าเฉลี่ยมากกว่า"}'::jsonb,
       1, 3),
      (v_exam_id, 'step',
       'กำหนดให้ $Q_1 = {{q1}}$ และ $Q_3 = {{q3}}$ จงหาค่าต่อไปนี้',
       '{"vars":{"q1":{"min":15,"max":25,"step":2},"q3":{"min":35,"max":47,"step":2}}}'::jsonb,
       '[]'::jsonb,
       '{"steps":[{"id":"s1","label_latex":"ขั้นที่ 1: พิสัยระหว่างควอร์ไทล์ ($IQR$)","expression":"q3-q1","tolerance":0.01},{"id":"s2","label_latex":"ขั้นที่ 2: ขอบเขตล่าง $Q_1 - 1.5(IQR)$","expression":"q1-1.5*(q3-q1)","tolerance":0.01}],"explanation_latex":"$IQR = {{q3-q1}}$ และขอบเขตล่าง $= {{q1-1.5*(q3-q1)}}$"}'::jsonb,
       2, 4),
      (v_exam_id, 'photo',
       'กำหนดข้อมูลกลุ่มตัวอย่าง 5 ค่า คือ ${{m-2*d}}, {{m-d}}, {{m}}, {{m+d}}, {{m+2*d}}$ จงแสดงวิธีทำหา $\bar{x}$ และความแปรปรวนกลุ่มตัวอย่าง $s^2$ พร้อมอธิบายความหมายของค่าที่ได้',
       '{"vars":{"m":{"min":12,"max":20,"step":1},"d":{"min":2,"max":5,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"rubric":"ให้ 4 คะแนน: 1) ค่าเฉลี่ย = {{m}} (1 คะแนน) 2) คำนวณผลรวม (x_i - x̄)^2 = {{10*d*d}} (1 คะแนน) 3) หารด้วย n-1 = 4 ได้ s^2 = {{2.5*d*d}} (1 คะแนน) 4) อธิบายการกระจายของข้อมูลได้เหมาะสม (1 คะแนน)","explanation_latex":"$\\bar{x} = {{m}}$ และ $s^2 = \\frac{10 \\times {{d*d}}}{4} = {{2.5*d*d}}$"}'::jsonb,
       4, 5);
  end if;

  -- 8) ม.6 เพิ่มเติม ค33202 บทที่ 4 ตัวแปรสุ่มและการแจกแจงความน่าจะเป็น — Post-test
  if v_m6_a4 is not null and not exists (
    select 1 from public.exams where lesson_id = v_m6_a4 and title = 'แบบทดสอบหลังเรียน (Post-test) ตัวแปรสุ่มและการแจกแจงความน่าจะเป็น'
  ) then
    insert into public.exams (lesson_id, indicator_id, exam_type, title, time_limit_min, max_attempts, questions_count)
    values (v_m6_a4, v_ind_m6_a4, 'post', 'แบบทดสอบหลังเรียน (Post-test) ตัวแปรสุ่มและการแจกแจงความน่าจะเป็น', 30, 2, 5)
    returning id into v_exam_id;

    insert into public.questions (exam_id, q_type, prompt_latex, param_template_json, choices_json, answer_key_json, points, sort_order) values
      (v_exam_id, 'mc',
       'กำหนดให้ $X \sim B({{n}}, {{p10/10}})$ ค่าคาดหมาย $E(X)$ เท่ากับข้อใด',
       '{"vars":{"n":{"min":10,"max":40,"step":10},"p10":{"min":2,"max":6,"step":1,"exclude":[5]}}}'::jsonb,
       '[{"id":"A","label_latex":"${{n*p10/10}}$"},{"id":"B","label_latex":"${{n*p10/10+3}}$"},{"id":"C","label_latex":"${{n-(n*p10/10)}}$"},{"id":"D","label_latex":"${{n*p10/10+1}}$"}]'::jsonb,
       '{"correct_choice_id":"A","explanation_latex":"$E(X) = np = {{n}} \\times {{p10/10}} = {{n*p10/10}}$"}'::jsonb,
       1, 1),
      (v_exam_id, 'fill',
       'กำหนดให้ $X \sim B({{n}}, {{p10/10}})$ จงหาความแปรปรวน $\text{Var}(X) = np(1-p)$',
       '{"vars":{"n":{"min":10,"max":50,"step":10},"p10":{"min":2,"max":8,"step":2}}}'::jsonb,
       '[]'::jsonb,
       '{"expression":"n*(p10/10)*(1-p10/10)","tolerance":0.01,"explanation_latex":"$\\text{Var}(X) = {{n}} \\times {{p10/10}} \\times {{1-p10/10}} = {{n*(p10/10)*(1-p10/10)}}$"}'::jsonb,
       2, 2),
      (v_exam_id, 'mc',
       'สำหรับตัวแปรสุ่มปกติมาตรฐาน $Z \sim N(0, 1)$ ความน่าจะเป็น $P(Z > 0)$ เท่ากับข้อใด',
       '{}'::jsonb,
       '[{"id":"A","label_latex":"$0$"},{"id":"B","label_latex":"$0.25$"},{"id":"C","label_latex":"$0.5$"},{"id":"D","label_latex":"$1$"}]'::jsonb,
       '{"correct_choice_id":"C","explanation_latex":"โค้งปกติมาตรฐานสมมาตรรอบ $z = 0$ ดังนั้นพื้นที่ทางขวา $P(Z > 0) = 0.5$"}'::jsonb,
       1, 3),
      (v_exam_id, 'step',
       'กำหนดให้คะแนนสอบมีการแจกแจงปกติโดยมี $\mu = {{mu}}$ และ $\sigma = {{sd}}$',
       '{"vars":{"mu":{"min":50,"max":70,"step":5},"sd":{"min":4,"max":8,"step":2},"k":{"min":1,"max":3,"step":1}}}'::jsonb,
       '[]'::jsonb,
       '{"steps":[{"id":"s1","label_latex":"ขั้นที่ 1: ค่ามาตรฐาน $z$ ของคะแนน ${{mu+k*sd}}$","expression":"k","tolerance":0.01},{"id":"s2","label_latex":"ขั้นที่ 2: คะแนนที่ตรงกับค่า $z = -1$","expression":"mu-sd","tolerance":0.01}],"explanation_latex":"$z = \\frac{{{mu+k*sd}}-{{mu}}}{{{sd}}} = {{k}}$ และคะแนนที่ $z=-1$ คือ ${{mu-sd}}$"}'::jsonb,
       2, 4),
      (v_exam_id, 'photo',
       'กำหนดให้ $X \sim B({{n}}, {{p10/10}})$ จงแสดงวิธีทำหา (1) ค่าคาดหมาย $E(X)$ (2) ความแปรปรวน $\text{Var}(X)$ และ (3) ส่วนเบี่ยงเบนมาตรฐาน $\sigma_X$ พร้อมแปลความหมายของค่าคาดหมาย',
       '{"vars":{"n":{"min":20,"max":40,"step":10},"p10":{"min":2,"max":4,"step":2}}}'::jsonb,
       '[]'::jsonb,
       '{"rubric":"ให้ 4 คะแนน: 1) แสดง E(X) = np = {{n*p10/10}} (1 คะแนน) 2) แสดง Var(X) = np(1-p) = {{n*(p10/10)*(1-p10/10)}} (1 คะแนน) 3) แสดงส่วนเบี่ยงเบนมาตรฐาน sqrt(Var(X)) ถูกต้อง (1 คะแนน) 4) แปลความหมายค่าคาดหมายได้ชัดเจน (1 คะแนน)","explanation_latex":"$E(X) = {{n*p10/10}}, \\text{Var}(X) = {{n*(p10/10)*(1-p10/10)}}$"}'::jsonb,
       4, 5);
  end if;
end $$;
