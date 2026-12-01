# Suivi VRD Atalayoun — Elite Études

تطبيق ويب متكامل لتتبع أشغال التهيئة والطرقات والشبكات المختلفة (**VRD**) لمشروع **Cité d'Atalayoun – Province de Nador** (Marché N°12/MM/26).  
Application web de suivi de chantier VRD destinée aux techniciens de suivi des travaux en bureau d'études (100% côté navigateur avec sauvegarde `localStorage` et Export/Import JSON).

---

## المميزات الرئيسية | Fonctionnalités principales

- **ثنائي اللغة (العربية RTL / الفرنسية LTR)** مع تبديل فوري وتنسيق مغربي للأرقام والتواريخ.
- **الوضع الليلي والنهاري (Dark / Light Mode)** وتصميم متجاوب للهاتف والميدان.
- **لوحة القيادة (Dashboard)**: مؤشرات الأداء المالي والزمني، منحنى S-Curve، وتنبيهات الآجال.
- **جدول الأثمان (Bordereau des Prix)** و**المرفقات الشهرية (Attachements)** وتقارير قابلة للطباعة بصيغة PDF.
- **البرنامج الزمني (Gantt)**، **دفتر الورش اليومي (Journal de Chantier)** مع خريطة المواقع الجغرافية وملف الصور PDF.
- **التجارب المخبرية (Essais)**، **عدم المطابقة (Non-conformités)**، **محاضر الاجتماعات (Réunions)**، و**ملف الجرد النهائي (Récolement)**.
- **بحث شامل (Global Search)** و**نسخ احتياطي JSON** كامل.

---

## النشر المباشر على GitHub Pages | Déploiement sur GitHub Pages

تم تجهيز المشروع بملف نشر تلقائي في `.github/workflows/deploy.yml` وإعداد المسار النسبي في `vite.config.ts` ليعمل مباشرة عبر **GitHub Pages** دون الحاجة لخادم خلفي:

1. أنشئ مستودعاً جديداً على GitHub (مثلاً `suivi-vrd-atalayoun`).
2. ارفع الملفات إليه:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Suivi VRD Atalayoun"
   git branch -M main
   git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
   git push -u origin main
   ```
3. داخل المستودع على GitHub انتقل إلى:
   **Settings → Pages → Build and deployment → Source** واختر **GitHub Actions**.
4. سيعمل البناء تلقائياً وخلال دقيقة سيظهر رابط الموقع المباشر:
   `https://<USERNAME>.github.io/<REPO_NAME>/`

---

## التشغيل المحلي | Développement local

```bash
npm install
npm run dev
```

لإنشاء نسخة الإنتاج:

```bash
npm run build
npm run preview
```
