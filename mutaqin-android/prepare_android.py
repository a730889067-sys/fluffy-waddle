from pathlib import Path
import shutil

root = Path(__file__).resolve().parent
source = root.parent / "extracted" / "mutaqin"
target = root / "app" / "src" / "main" / "assets" / "www"

if not (source / "index.html").is_file():
    raise SystemExit("Mutaqin web app archive did not contain index.html")

js_path = source / "app.js"
js = js_path.read_text(encoding="utf-8")
old_export = """function exportData() {
  const backup = { ...data, exportedAt: nowISO(), app: 'Mutaqin', version: 1 };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = `mutaqin-backup-${todayISO()}.json`; link.click();
  URL.revokeObjectURL(url);
  toast('تم تجهيز النسخة الاحتياطية للتنزيل.');
}
"""
new_export = """function exportData() {
  const backup = { ...data, exportedAt: nowISO(), app: 'Mutaqin', version: 1 };
  const json = JSON.stringify(backup, null, 2);
  if (window.MutaqinAndroid && typeof window.MutaqinAndroid.saveFile === 'function') {
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    window.MutaqinAndroid.saveFile(`mutaqin-backup-${todayISO()}.json`, 'application/json', btoa(binary));
    toast('اختر مكان حفظ النسخة الاحتياطية.');
    return;
  }
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = `mutaqin-backup-${todayISO()}.json`; link.click();
  URL.revokeObjectURL(url);
  toast('تم تجهيز النسخة الاحتياطية للتنزيل.');
}
"""
if old_export in js:
    js = js.replace(old_export, new_export)
elif "MutaqinAndroid.saveFile" not in js:
    raise SystemExit("Android backup bridge is missing from app.js")

old_back = """window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); installPrompt = event; });
window.addEventListener('appinstalled', () => toast('تم تثبيت مُتقِن بنجاح.'));
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
"""
new_back = """window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); installPrompt = event; });
window.addEventListener('appinstalled', () => toast('تم تثبيت مُتقِن بنجاح.'));
window.addEventListener('mutaqin-android-back', () => {
  if (!$('#modalBackdrop').hidden) { closeModal(); return; }
  if ($('#sidebar').classList.contains('open')) { $('#sidebar').classList.remove('open'); return; }
  if (currentView !== 'dashboard') { setView('dashboard'); return; }
  if (window.MutaqinAndroid && typeof window.MutaqinAndroid.closeApp === 'function') window.MutaqinAndroid.closeApp();
});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
"""
if old_back in js:
    js = js.replace(old_back, new_back)
elif "mutaqin-android-back" not in js:
    raise SystemExit("Android Back handler is missing from app.js")

old_install = '<section class="panel"><div class="panel-head"><div><h3>التثبيت على الهاتف</h3><p>أضف مُتقِن إلى الشاشة الرئيسية لفتحه مثل التطبيقات.</p></div></div><div class="backup-row"><div><b>تثبيت التطبيق</b><small>يتوفر التثبيت من قائمة المتصفح عند نشر التطبيق عبر HTTPS.</small></div><button class="secondary-btn small-btn" data-action="install-app">تثبيت</button></div><p class="muted" style="font-size:10px;margin:10px 0 0">على أندرويد: افتح رابط التطبيق في Chrome، ثم قائمة ⋮، ثم «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق» إن ظهرت.</p></section>'
new_install = '<section class="panel"><div class="panel-head"><div><h3>تطبيق أندرويد</h3><p>أنت تستخدم نسخة مُتقِن المثبتة كتطبيق مستقل على هاتفك.</p></div><span class="tag green">APK</span></div><div class="backup-row"><div><b>العمل دون إنترنت</b><small>ملفات التطبيق مدمجة على الهاتف، وتبقى بياناتك محفوظة محلياً.</small></div><span class="muted">مفعّل</span></div></section>'
if old_install in js:
    js = js.replace(old_install, new_install)

target.mkdir(parents=True, exist_ok=True)
shutil.copytree(source, target, dirs_exist_ok=True)
(target / "app.js").write_text(js, encoding="utf-8")
for required in ("index.html", "styles.css", "app.js", "yemen-content.js", "assets/icon-192.png"):
    if not (target / required).is_file():
        raise SystemExit(f"Required bundled file missing: {required}")
print(f"Prepared Android web assets: {target}")
