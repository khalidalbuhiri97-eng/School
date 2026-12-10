# تشغيل School كتطبيق Android وكتطبيق ويب قابل للتثبيت

## نسخة الويب
بعد نشر الموقع عبر الاستضافة، افتحه في Chrome على الهاتف ثم اختر **تثبيت التطبيق** أو **إضافة إلى الشاشة الرئيسية**. سيعمل بواجهة مستقلة عن تبويبات المتصفح، مع تخزين غلاف التطبيق والملفات الثابتة لدعم فتح الواجهة عند انقطاع الاتصال. تحتاج عمليات تسجيل الدخول والبيانات والرسائل إلى اتصال بالإنترنت.

## بناء تطبيق Android
يحتوي المستودع على إعداد Capacitor وسير عمل GitHub Actions لبناء APK تجريبي تلقائياً عند تحديث ملفات التطبيق على فرع `main`.

1. افتح تبويب **Actions** في مستودع GitHub.
2. اختر **Build School Android APK**.
3. افتح آخر تشغيل مكتمل.
4. من قسم **Artifacts** نزّل `school-android-debug`.
5. فك ضغط الملف وثبّت `app-debug.apk` على جهاز Android. قد تحتاج إلى السماح بالتثبيت من هذا المصدر.

يمكن تشغيل البناء يدوياً من زر **Run workflow** في تبويب Actions.

## البناء محلياً
يتطلب Node.js 22 أو أحدث وAndroid Studio مع Android SDK وJava 21.

```bash
npm install
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

لبناء APK تجريبي من الطرفية بعد إنشاء مجلد android:

```bash
npm run android:debug
```

## معلومات التطبيق
- اسم التطبيق: School
- Android application ID: `com.school.platform`
- مجلد ملفات الويب: `dist`
- قاعدة البيانات والمصادقة: Supabase الحالي نفسه.

## ملاحظات النشر
ملف APK الذي ينشئه GitHub Actions هو إصدار Debug للاختبار. نشر Google Play يحتاج إعداد مفتاح توقيع Android (keystore) وأسرار التوقيع في GitHub Actions، ثم بناء AAB موقّع. لا تضع مفاتيح التوقيع أو كلمات المرور في ملفات المستودع.
