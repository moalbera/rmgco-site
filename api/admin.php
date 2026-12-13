<?php
/* واجهة لوحة التحكم: دخول، حفظ، حذف، ترتيب، رفع صور */
declare(strict_types=1);
require __DIR__ . '/lib.php';

header('Cache-Control: no-store');
start_session();

$action = (string)($_GET['action'] ?? '');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    /* ---- عمليات بدون تسجيل دخول ---- */
    if ($action === 'me') {
        json_out([
            'installed' => admin_count() > 0,
            'user' => $_SESSION['admin_user'] ?? null,
            'csrf' => $_SESSION['csrf'] ?? null,
        ]);
    }

    if ($method !== 'POST') json_out(['error' => 'طريقة غير مسموحة'], 405);

    if ($action === 'login') {
        $in = json_input();
        $pdo = db();
        $ip = client_ip();
        $since = time() - 15 * 60;
        $pdo->prepare('DELETE FROM login_attempts WHERE at < ?')->execute([$since]);
        $st = $pdo->prepare('SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND at >= ?');
        $st->execute([$ip, $since]);
        if ((int)$st->fetchColumn() >= 5) json_out(['error' => 'محاولات كثيرة. حاول بعد 15 دقيقة.'], 429);

        $st = $pdo->prepare('SELECT * FROM admins WHERE username = ?');
        $st->execute([trim((string)($in['username'] ?? ''))]);
        $u = $st->fetch();
        if (!$u || !password_verify((string)($in['password'] ?? ''), $u['pass_hash'])) {
            $pdo->prepare('INSERT INTO login_attempts (ip, at) VALUES (?, ?)')->execute([$ip, time()]);
            usleep(600000);
            json_out(['error' => 'اسم المستخدم أو كلمة السر غير صحيحة'], 401);
        }
        $pdo->prepare('DELETE FROM login_attempts WHERE ip = ?')->execute([$ip]);
        session_regenerate_id(true);
        $_SESSION['admin_id'] = (int)$u['id'];
        $_SESSION['admin_user'] = $u['username'];
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        json_out(['ok' => true, 'user' => $u['username'], 'csrf' => $_SESSION['csrf']]);
    }

    /* ---- كل ما بعد هذا يحتاج تسجيل دخول + رمز الحماية ---- */
    if (empty($_SESSION['admin_id'])) json_out(['error' => 'سجّل الدخول أولاً'], 401);
    $sent = (string)($_SERVER['HTTP_X_CSRF'] ?? '');
    if (!hash_equals((string)($_SESSION['csrf'] ?? ''), $sent)) json_out(['error' => 'انتهت الجلسة، حدّث الصفحة'], 403);

    switch ($action) {
        case 'logout':
            $_SESSION = [];
            session_destroy();
            json_out(['ok' => true]);

        case 'all':
            json_out(all_content(false));

        case 'save': {
            $in = json_input();
            $t = table_name($in['table'] ?? '');
            $row = (array)($in['row'] ?? []);
            $cols = TABLES[$t];
            $data = [];
            foreach ($cols as $c => $type) {
                if (array_key_exists($c, $row)) $data[$c] = clean_value($type, $row[$c]);
            }
            if (array_key_exists('visible', $row)) $data['visible'] = $row['visible'] ? 1 : 0;
            if ($t === 'cities' && isset($data['lat'], $data['lng'])) {
                if ($data['lat'] < 18 || $data['lat'] > 35 || $data['lng'] < 8 || $data['lng'] > 27) {
                    json_out(['error' => 'مكان المدينة لازم يكون داخل ليبيا'], 422);
                }
            }
            $pdo = db();
            $id = (int)($row['id'] ?? 0);
            if ($id > 0) {
                if (!$data) json_out(['ok' => true, 'id' => $id]);
                $set = implode(', ', array_map(fn($c) => "$c = ?", array_keys($data)));
                $pdo->prepare("UPDATE $t SET $set WHERE id = ?")->execute([...array_values($data), $id]);
            } else {
                foreach ($cols as $c => $type) {
                    if (!array_key_exists($c, $data)) $data[$c] = in_array($type, ['int', 'float'], true) ? 0 : '';
                }
                $data['sort'] = (int)$pdo->query("SELECT COALESCE(MAX(sort), 0) + 1 FROM $t")->fetchColumn();
                $names = implode(', ', array_keys($data));
                $qs = implode(', ', array_fill(0, count($data), '?'));
                $pdo->prepare("INSERT INTO $t ($names) VALUES ($qs)")->execute(array_values($data));
                $id = (int)$pdo->lastInsertId();
            }
            if ($t === 'cities' && !empty($data['is_hq'])) {
                $pdo->prepare('UPDATE cities SET is_hq = 0 WHERE id <> ?')->execute([$id]);
            }
            json_out(['ok' => true, 'id' => $id]);
        }

        case 'delete': {
            $in = json_input();
            $t = table_name($in['table'] ?? '');
            db()->prepare("DELETE FROM $t WHERE id = ?")->execute([(int)($in['id'] ?? 0)]);
            json_out(['ok' => true]);
        }

        case 'reorder': {
            $in = json_input();
            $t = table_name($in['table'] ?? '');
            $pdo = db();
            $pdo->beginTransaction();
            $st = $pdo->prepare("UPDATE $t SET sort = ? WHERE id = ?");
            foreach (array_values((array)($in['ids'] ?? [])) as $i => $id) $st->execute([$i + 1, (int)$id]);
            $pdo->commit();
            json_out(['ok' => true]);
        }

        case 'texts': {
            $in = json_input();
            $pdo = db();
            $pdo->beginTransaction();
            $del = $pdo->prepare('DELETE FROM settings WHERE skey = ?');
            $ins = $pdo->prepare('INSERT INTO settings (skey, svalue) VALUES (?, ?)');
            foreach (TEXT_KEYS as $k) {
                if (!array_key_exists($k, (array)($in['texts'] ?? []))) continue;
                $del->execute([$k]);
                $ins->execute([$k, mb_substr(trim((string)$in['texts'][$k]), 0, 1000)]);
            }
            $pdo->commit();
            json_out(['ok' => true]);
        }

        case 'upload':
            json_out(['ok' => true, 'path' => save_upload()]);

        case 'password': {
            $in = json_input();
            $new = (string)($in['new'] ?? '');
            if (mb_strlen($new) < 8) json_out(['error' => 'كلمة السر الجديدة لازم 8 حروف على الأقل'], 422);
            $st = db()->prepare('SELECT pass_hash FROM admins WHERE id = ?');
            $st->execute([$_SESSION['admin_id']]);
            if (!password_verify((string)($in['old'] ?? ''), (string)$st->fetchColumn())) json_out(['error' => 'كلمة السر الحالية غير صحيحة'], 422);
            db()->prepare('UPDATE admins SET pass_hash = ? WHERE id = ?')->execute([password_hash($new, PASSWORD_DEFAULT), $_SESSION['admin_id']]);
            json_out(['ok' => true]);
        }
    }
    json_out(['error' => 'عملية غير معروفة'], 400);
} catch (InvalidArgumentException $e) {
    json_out(['error' => $e->getMessage()], 422);
} catch (Throwable $e) {
    error_log('[rmgco admin] ' . $e->getMessage());
    json_out(['error' => 'صار خطأ في السيرفر'], 500);
}

/* ---------------- أدوات ---------------- */

function json_input(): array
{
    $d = json_decode((string)file_get_contents('php://input'), true);
    return is_array($d) ? $d : [];
}

function table_name($t): string
{
    $t = (string)$t;
    if (!isset(TABLES[$t])) throw new InvalidArgumentException('قسم غير معروف');
    return $t;
}

/* يحفظ صورة مرفوعة بعد التأكد إنها صورة فعلاً، باسم عشوائي */
function save_upload(): string
{
    $f = $_FILES['file'] ?? null;
    if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) throw new InvalidArgumentException('ما وصلتش الصورة');
    if ($f['size'] > 8 * 1024 * 1024) throw new InvalidArgumentException('الصورة أكبر من 8 ميقا');
    $info = @getimagesize($f['tmp_name']);
    $ext = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'][$info[2] ?? 0] ?? null;
    if (!$info || !$ext) throw new InvalidArgumentException('نوع الملف لازم يكون JPG أو PNG أو WEBP');
    $sub = date('Y-m');
    $dir = ROOT . '/uploads/' . $sub;
    if (!is_dir($dir) && !mkdir($dir, 0755, true)) throw new RuntimeException('cannot create upload dir');
    $name = bin2hex(random_bytes(10)) . '.' . $ext;
    if (!move_uploaded_file($f['tmp_name'], "$dir/$name")) throw new RuntimeException('move failed');
    @chmod("$dir/$name", 0644);
    return "uploads/$sub/$name";
}
