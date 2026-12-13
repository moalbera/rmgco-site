<?php
/* المحتوى العام للموقع (يقرأه الموقع عند الفتح) */
declare(strict_types=1);
require __DIR__ . '/lib.php';

header('Cache-Control: no-cache');
try {
    json_out(all_content(true));
} catch (Throwable $e) {
    json_out(['error' => 'تعذّر قراءة قاعدة البيانات'], 500);
}
