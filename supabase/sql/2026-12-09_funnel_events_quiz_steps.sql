-- 2026-12-09 funnel_events 허용 목록에 무료 검사 단계 이벤트 2개 추가
-- 광고 유입이 어디서 이탈하는지(랜딩 → 시작 → 22문항 완료 → 로그인 후 결과) 운영 DB에서 볼 수 있게 한다.
--   free_quiz_start           (skopos_quiz 검사 시작 버튼)
--   free_quiz_questions_done  (22문항 응답 완료, 로그인 전)
-- 이 SQL을 적용하기 전에 사이트가 먼저 배포되면 두 이벤트는 DB에서 거절되어 기록되지 않는다(화면 동작에는 영향 없음).
alter table public.funnel_events drop constraint if exists funnel_events_event_check;
alter table public.funnel_events add constraint funnel_events_event_check check (event = any (array[
  'free_quiz_start','free_quiz_questions_done',
  'free_quiz_complete','premium_quiz_complete','checkout_view','purchase','free_redeem',
  'couple_join','couple_report_view','couple_send','couple_check_fail',
  'interior_q_answered','interior_q_partial','interior_q_timeout',
  'interior_start','interior_complete','interior_pdf_customer','interior_pdf_consultant',
  'landing_view','signup','password_reset_request']::text[])) not valid;
alter table public.funnel_events validate constraint funnel_events_event_check;
