<?php
/* مكتبة مشتركة: الاتصال بقاعدة البيانات + تعريف الجداول + أدوات مساعدة */
declare(strict_types=1);

const ROOT = __DIR__ . '/..';

/* تعريف الأقسام القابلة للتعديل: اسم العمود => نوعه
   str = نص قصير، text = نص طويل، int = رقم صحيح، float = رقم عشري، img = مسار صورة */
const TABLES = [
    'stats' => [
        'value' => 'int', 'suffix' => 'str', 'label_ar' => 'str', 'label_en' => 'str',
    ],
    'projects' => [
        'title_ar' => 'str', 'title_en' => 'str',
        'category_ar' => 'str', 'category_en' => 'str',
        'city_ar' => 'str', 'city_en' => 'str',
        'kind_ar' => 'str', 'kind_en' => 'str',
        'year' => 'str',
        'desc_ar' => 'text', 'desc_en' => 'text',
        'image' => 'img',
    ],
    'cities' => [
        'name_ar' => 'str', 'name_en' => 'str', 'tag_ar' => 'str', 'tag_en' => 'str',
        'lat' => 'float', 'lng' => 'float', 'is_hq' => 'int',
        'photo' => 'img', 'streets' => 'img',
        'list_ar' => 'text', 'list_en' => 'text',
    ],
    'clients' => [
        'name' => 'str', 'logo' => 'img',
    ],
    'gallery' => [
        'image' => 'img', 'caption_ar' => 'str', 'caption_en' => 'str',
    ],
];

/* النصوص المسموح تعديلها */
const TEXT_KEYS = ['projects_note_ar', 'projects_note_en', 'presence_note_ar', 'presence_note_en'];

function cfg(): array
{
    static $c = null;
    if ($c === null) {
        $f = __DIR__ . '/config.php';
        if (!is_file($f)) {
            json_out(['error' => 'config.php غير موجود. انسخ config.sample.php إلى config.php وعبّي بيانات قاعدة البيانات.'], 500);
        }
        $c = require $f;
    }
    return $c;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    $c = cfg();
    $opt = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];
    if (($c['driver'] ?? 'mysql') === 'sqlite') {
        $dir = dirname($c['sqlite_path']);
        if (!is_dir($dir)) mkdir($dir, 0775, true);
        $pdo = new PDO('sqlite:' . $c['sqlite_path'], null, null, $opt);
    } else {
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['host'], (int)($c['port'] ?? 3306), $c['database']);
        $pdo = new PDO($dsn, $c['username'], $c['password'], $opt);
    }
    return $pdo;
}

function is_sqlite(): bool
{
    return (cfg()['driver'] ?? 'mysql') === 'sqlite';
}

/* إنشاء الجداول إذا ما كانتش موجودة */
function create_schema(): void
{
    $sq = is_sqlite();
    $id = $sq ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY';
    $tail = $sq ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    $types = [
        'str' => $sq ? "TEXT NOT NULL DEFAULT ''" : "VARCHAR(255) NOT NULL DEFAULT ''",
        'img' => $sq ? "TEXT NOT NULL DEFAULT ''" : "VARCHAR(255) NOT NULL DEFAULT ''",
        'text' => $sq ? "TEXT NOT NULL DEFAULT ''" : 'TEXT NOT NULL',
        'int' => 'INT NOT NULL DEFAULT 0',
        'float' => $sq ? 'REAL NOT NULL DEFAULT 0' : 'DOUBLE NOT NULL DEFAULT 0',
    ];
    $pdo = db();
    foreach (TABLES as $t => $cols) {
        $defs = ["id $id"];
        foreach ($cols as $name => $type) $defs[] = "$name {$types[$type]}";
        $defs[] = 'sort INT NOT NULL DEFAULT 0';
        $defs[] = 'visible INT NOT NULL DEFAULT 1';
        $pdo->exec("CREATE TABLE IF NOT EXISTS $t (" . implode(', ', $defs) . ")$tail");
    }
    $key = $sq ? 'TEXT PRIMARY KEY' : 'VARCHAR(64) NOT NULL PRIMARY KEY';
    $pdo->exec("CREATE TABLE IF NOT EXISTS settings (skey $key, svalue TEXT NOT NULL)$tail");
    $user = $sq ? 'TEXT NOT NULL UNIQUE' : 'VARCHAR(64) NOT NULL UNIQUE';
    $pdo->exec("CREATE TABLE IF NOT EXISTS admins (id $id, username $user, pass_hash VARCHAR(255) NOT NULL, created_at INT NOT NULL DEFAULT 0)$tail");
    $ip = $sq ? 'TEXT NOT NULL' : 'VARCHAR(64) NOT NULL';
    $pdo->exec("CREATE TABLE IF NOT EXISTS login_attempts (id $id, ip $ip, at INT NOT NULL)$tail");
}

function json_out($data, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/* يقبل فقط صور الموقع نفسه (assets/img أو uploads) — يمنع أي رابط غريب */
function clean_img(string $v): string
{
    $v = trim($v);
    if ($v === '') return '';
    if (!preg_match('#^(assets/img|uploads)/[A-Za-z0-9/_.\-]+\.(jpe?g|png|webp)$#i', $v) || strpos($v, '..') !== false) {
        throw new InvalidArgumentException('مسار صورة غير مقبول');
    }
    return $v;
}

function clean_value(string $type, $v)
{
    switch ($type) {
        case 'int':   return (int)$v;
        case 'float': return round((float)$v, 4);
        case 'img':   return clean_img((string)$v);
        case 'text':  return mb_substr(trim((string)$v), 0, 5000);
        default:      return mb_substr(trim((string)$v), 0, 255);
    }
}

/* كل المحتوى (للموقع: الظاهر فقط، للوحة التحكم: الكل) */
function all_content(bool $onlyVisible): array
{
    $pdo = db();
    $out = [];
    foreach (TABLES as $t => $cols) {
        $where = $onlyVisible ? 'WHERE visible = 1' : '';
        $rows = $pdo->query("SELECT * FROM $t $where ORDER BY sort ASC, id ASC")->fetchAll();
        foreach ($rows as &$r) {
            $r['id'] = (int)$r['id'];
            $r['sort'] = (int)$r['sort'];
            $r['visible'] = (int)$r['visible'];
            foreach ($cols as $c => $type) {
                if ($type === 'int') $r[$c] = (int)$r[$c];
                if ($type === 'float') $r[$c] = (float)$r[$c];
            }
        }
        unset($r);
        $out[$t] = $rows;
    }
    $texts = [];
    foreach ($pdo->query('SELECT skey, svalue FROM settings')->fetchAll() as $s) {
        if (in_array($s['skey'], TEXT_KEYS, true)) $texts[$s['skey']] = $s['svalue'];
    }
    $out['texts'] = $texts;
    return $out;
}

function client_ip(): string
{
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? '0'), 0, 64);
}

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    session_name('rmg_admin');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
    session_start();
}

function admin_count(): int
{
    try {
        return (int)db()->query('SELECT COUNT(*) FROM admins')->fetchColumn();
    } catch (PDOException $e) {
        return 0; // الجداول مش منشأة بعد
    }
}
