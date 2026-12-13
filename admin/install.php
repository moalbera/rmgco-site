<?php
/* التركيب لأول مرة: ينشئ الجداول، يعبّيها بمحتوى الموقع الحالي، وينشئ حساب المدير.
   بعد أول تركيب ناجح تتقفل الصفحة هذه تلقائياً. */
declare(strict_types=1);
require __DIR__ . '/../api/lib.php';

$msg = '';
$done = false;
$installed = false;

try {
    $installed = admin_count() > 0;
} catch (Throwable $e) {
    $msg = 'ما قدرناش نوصلوا لقاعدة البيانات. تأكد من بيانات api/config.php';
}

if (!$installed && !$msg && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    $user = trim((string)($_POST['username'] ?? ''));
    $pass = (string)($_POST['password'] ?? '');
    $pass2 = (string)($_POST['password2'] ?? '');
    if (!preg_match('/^[A-Za-z0-9_.\-]{3,32}$/', $user)) {
        $msg = 'اسم المستخدم: حروف إنجليزية أو أرقام، من 3 إلى 32 حرف.';
    } elseif (mb_strlen($pass) < 8) {
        $msg = 'كلمة السر لازم 8 حروف على الأقل.';
    } elseif ($pass !== $pass2) {
        $msg = 'كلمتي السر مش متطابقتين.';
    } else {
        try {
            create_schema();
            $pdo = db();
            $pdo->beginTransaction();
            $seed = json_decode((string)file_get_contents(__DIR__ . '/../api/seed.json'), true);
            foreach (TABLES as $t => $cols) {
                if ((int)$pdo->query("SELECT COUNT(*) FROM $t")->fetchColumn() > 0) continue;
                foreach ($seed[$t] ?? [] as $i => $row) {
                    $data = [];
                    foreach ($cols as $c => $type) $data[$c] = clean_value($type, $row[$c] ?? (in_array($type, ['int', 'float'], true) ? 0 : ''));
                    $data['sort'] = $i + 1;
                    $data['visible'] = 1;
                    $pdo->prepare('INSERT INTO ' . $t . ' (' . implode(', ', array_keys($data)) . ') VALUES (' . implode(', ', array_fill(0, count($data), '?')) . ')')
                        ->execute(array_values($data));
                }
            }
            if ((int)$pdo->query('SELECT COUNT(*) FROM settings')->fetchColumn() === 0) {
                $ins = $pdo->prepare('INSERT INTO settings (skey, svalue) VALUES (?, ?)');
                foreach ($seed['texts'] ?? [] as $k => $v) if (in_array($k, TEXT_KEYS, true)) $ins->execute([$k, $v]);
            }
            $pdo->prepare('INSERT INTO admins (username, pass_hash, created_at) VALUES (?, ?, ?)')
                ->execute([$user, password_hash($pass, PASSWORD_DEFAULT), time()]);
            $pdo->commit();
            $done = true;
        } catch (Throwable $e) {
            if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
            error_log('[rmgco install] ' . $e->getMessage());
            $msg = 'صار خطأ أثناء التركيب. تأكد من بيانات قاعدة البيانات وصلاحيات المستخدم.';
        }
    }
}
$h = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
?>
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>تركيب لوحة التحكم | RMGCO</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="admin.css">
</head>
<body class="auth">
  <main class="auth__card">
    <img src="../assets/img/logo-h-dark.png" alt="الرواد الحديثة العالمية" class="auth__logo">
    <?php if ($done): ?>
      <h1>تم التركيب ✅</h1>
      <p>قاعدة البيانات جاهزة، وفيها محتوى الموقع الحالي.</p>
      <a class="btn" href="./">ادخل للوحة التحكم</a>
    <?php elseif ($installed): ?>
      <h1>اللوحة مركّبة من قبل</h1>
      <p>الصفحة هذه مقفولة بعد أول تركيب.</p>
      <a class="btn" href="./">ادخل للوحة التحكم</a>
    <?php else: ?>
      <h1>تركيب لوحة التحكم</h1>
      <p>اختار اسم مستخدم وكلمة سر للمدير. الخطوة هذه تصير مرة وحدة بس.</p>
      <?php if ($msg): ?><p class="alert"><?= $h($msg) ?></p><?php endif; ?>
      <form method="post" class="form">
        <label>اسم المستخدم (إنجليزي)<input name="username" dir="ltr" required autocomplete="username" value="<?= $h($_POST['username'] ?? '') ?>"></label>
        <label>كلمة السر (8 حروف على الأقل)<input name="password" type="password" dir="ltr" required minlength="8" autocomplete="new-password"></label>
        <label>أعد كلمة السر<input name="password2" type="password" dir="ltr" required minlength="8" autocomplete="new-password"></label>
        <button class="btn" type="submit">تركيب</button>
      </form>
    <?php endif; ?>
  </main>
</body>
</html>
