<?php
/*
 * إعدادات قاعدة البيانات
 * ---------------------------------------------
 * 1) انسخ هذا الملف بنفس المكان باسم config.php
 * 2) عبّي بيانات قاعدة MySQL من لوحة الاستضافة (cPanel → MySQL Databases)
 * 3) افتح في المتصفح: https://موقعك/admin/install.php
 *
 * ملف config.php ما يترفعش على GitHub (فيه كلمة سر قاعدة البيانات).
 */
return [
    // 'mysql' (الاستضافة) أو 'sqlite' (تجربة على الجهاز بدون MySQL)
    'driver'   => 'mysql',

    'host'     => 'localhost',
    'port'     => 3306,
    'database' => 'اسم_قاعدة_البيانات',
    'username' => 'اسم_المستخدم',
    'password' => 'كلمة_السر',

    // مسار ملف SQLite (يُستخدم فقط إذا driver = sqlite)
    'sqlite_path' => __DIR__ . '/../data/site.sqlite',
];
