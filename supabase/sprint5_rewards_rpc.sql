-- ============================================================================
-- คณิตศาสตร์ Byครูลัยลา — Sprint 5 Rewards Atomic Transaction RPC & Default Items
-- รันไฟล์นี้ใน Supabase Dashboard -> SQL Editor (ต่อจาก schema.sql)
-- ============================================================================

-- ฟังก์ชันอนุมัติคำขอแลกสิทธิ์แบบ Atomic Transaction พร้อม Row Lock (FOR UPDATE)
-- ป้องกันปัญหา Race Condition และรับประกันว่า exp_points ของนักเรียนจะไม่ติดลบเด็ดขาด
create or replace function public.approve_reward_redemption(
  p_redemption_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_redemption record;
  v_student_exp integer;
  v_new_exp integer;
begin
  -- 1) ตรวจสอบว่าเรียกจากคุณครู Admin หรือ service_role เท่านั้น
  if current_user <> 'service_role' and not (select private.is_admin()) then
    return jsonb_build_object('ok', false, 'error', 'ไม่มีสิทธิ์อนุมัติคำขอแลกสิทธิ์');
  end if;

  -- 2) ล็อกแถวคำขอแลกสิทธิ์เพื่อป้องกันการกดอนุมัติซ้ำซ้อนพร้อมกัน
  select id, student_id, cost_points, status
    into v_redemption
    from public.reward_redemptions
   where id = p_redemption_id
     for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบคำขอแลกสิทธิ์นี้');
  end if;

  if v_redemption.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'คำขอนี้ได้รับการดำเนินการไปแล้ว');
  end if;

  -- 3) ล็อกแถวนักเรียนและตรวจสอบแต้มคงเหลือ
  select exp_points
    into v_student_exp
    from public.students
   where id = v_redemption.student_id
     for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบข้อมูลนักเรียน');
  end if;

  if v_student_exp < v_redemption.cost_points then
    return jsonb_build_object(
      'ok', false,
      'error', format('แต้ม EXP ของนักเรียนไม่เพียงพอ (คงเหลือ %s ต้องใช้ %s)', v_student_exp, v_redemption.cost_points)
    );
  end if;

  -- 4) หักแต้มและเปลี่ยนสถานะเป็น approved ภายใน transaction เดียวกัน
  v_new_exp := v_student_exp - v_redemption.cost_points;

  update public.students
     set exp_points = v_new_exp
   where id = v_redemption.student_id;

  update public.reward_redemptions
     set status = 'approved',
         resolved_at = now()
   where id = p_redemption_id;

  return jsonb_build_object(
    'ok', true,
    'new_exp_points', v_new_exp,
    'deducted_points', v_redemption.cost_points
  );
end;
$$;

revoke execute on function public.approve_reward_redemption(uuid) from public, anon;
grant execute on function public.approve_reward_redemption(uuid) to authenticated, service_role;

-- รายการของรางวัลตัวอย่าง (รันซ้ำได้ปลอดภัย)
insert into public.reward_items (title, description, cost_points, is_active)
select v.title, v.description, v.cost_points, true
from (
  values
    ('สิทธิ์ส่งงานช้าได้ 1 วัน', 'ใช้แลกขยายเวลาส่งใบงานหรือแบบฝึกหัดได้เพิ่ม 1 วัน โดยไม่ถูกหักคะแนน', 50),
    ('คะแนนพิเศษ +1 คะแนน', 'บวกคะแนนเก็บเพิ่มเติม +1 คะแนน (คุณครูลัยลาจะนำไปลงใน ปพ.5 เมื่ออนุมัติ)', 100),
    ('สิทธิ์ข้ามข้อถามปากเปล่า 1 ครั้ง', 'ใช้ขอผ่านการสุ่มตอบคำถามหน้าชั้นเรียนได้ 1 ครั้งต่อเทอม', 80),
    ('เกียรติบัตรคนขยันประจำเดือน', 'รับเกียรติบัตรออนไลน์แสดงความชื่นชมจากคุณครูลัยลา', 150)
) as v(title, description, cost_points)
where not exists (
  select 1 from public.reward_items r where r.title = v.title
);
