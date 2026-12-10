# تهيئة مسؤول منصة التعليم الأول

جدول `public.platform_admins` لا يمنح أي حساب صلاحية تلقائياً. هذه الصلاحية منفصلة عن مدير المدرسة، ولا يجوز منحها لحساب طالب أو معلم لمجرد أنه مستخدم في مدرسة.

بعد إنشاء حساب مستقل لصاحب المنصة وتفعيله في Supabase Auth، نفّذ من SQL Editor في مشروع Supabase:

```sql
insert into public.platform_admins (user_id, note)
select id, 'Initial platform owner'
from auth.users
where lower(email) = lower('PUT_PLATFORM_OWNER_EMAIL_HERE')
on conflict (user_id) do nothing;
```

استبدل النص بعنوان البريد للحساب المستقل الذي سيملك المنصة. بعد ذلك سجّل الدخول بذلك الحساب؛ ستظهر له أدوات إدارة المكتبة، بينما تبقى القراءة متاحة للمستخدمين المسجلين.
