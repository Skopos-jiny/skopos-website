-- 2026-12-22 funnel_events 허용 목록에 sample_view 추가
-- 무료 검사를 내리고 "샘플 결과지 → 결제" 흐름으로 바꾸면서, 샘플 결과지 열람을 운영 DB에서 볼 수 있게 한다.
--   sample_view  (skopos_sample_result 열람, 세션당 1회)
-- 2026-12-09 파일의 free_quiz_start, free_quiz_questions_done 도 그대로 포함한다(무료 검사 화면을 되돌릴 경우 대비).
-- 이 SQL을 적용하기 전에 사이트가 먼저 배포되면 sample_view 는 DB에서 거절되어 기록되지 않는다(화면 동작에는 영향 없음).
-- 운영 적용 기록: 2026-12-23 에 sample_view 만 추가해 적용했다(마이그레이션 이름 allow_sample_view_in_funnel_events).
--   free_quiz_start, free_quiz_questions_done 는 운영 DB 허용 목록에 넣지 않았다. 무료 검사 화면은 샘플 결과지로 넘어가므로 이 두 이벤트는 더 이상 보내지지 않는다.
alter table public.funnel_events drop constraint if exists funnel_events_event_check;
alter table public.funnel_events add constraint funnel_events_event_check check (event = any (array[
  'sample_view',
  'free_quiz_start','free_quiz_questions_done',
  'free_quiz_complete','premium_quiz_complete','checkout_view','purchase','free_redeem',
  'couple_join','couple_report_view','couple_send','couple_check_fail',
  'interior_q_answered','interior_q_partial','interior_q_timeout',
  'interior_start','interior_complete','interior_pdf_customer','interior_pdf_consultant',
  'landing_view','signup','password_reset_request']::text[])) not valid;
alter table public.funnel_events validate constraint funnel_events_event_check;
