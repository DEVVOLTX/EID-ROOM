/* ============================================================
   eid-room · config.js
   ============================================================ */

/* ====== عدّل السطرين الجايين بس ====== */
window.EID_SUPABASE_URL = 'https://imogigcsqdmzmaizbejq.supabase.co';
window.EID_SUPABASE_KEY = 'sb_publishable__Ydp_NMAnWieYQNoo_owaw_HNWNiWQn';
/* =================================== */

/* من Supabase → Settings → API:
   السطر الأول = Project URL   ·   السطر التاني = anon public key
   المفتاح ده عام بطبيعته وبيبان في الصفحة عادي — الصلاحيات محكومة
   بالجداول والدوال في السيرفر، مش بالمفتاح.
   لو سيبتهم فاضيين، التطبيق بيرجع يشتغل محلي على الجهاز بس. */

window.EID_CONFIG = {
  url: window.EID_SUPABASE_URL,
  key: window.EID_SUPABASE_KEY,
  timeoutMs: 7000
};
