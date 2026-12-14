<?php
// Executed only as the hosting account, from its Laravel project.
ini_set('display_errors', '0');
ob_start();
$out = ['ok' => false];
try {
    require getcwd() . '/vendor/autoload.php';
    $app = require getcwd() . '/bootstrap/app.php';
    $kernel = $app->make(\Illuminate\Contracts\Console\Kernel::class);
    $kernel->bootstrap();
    $connection = $argv[1] ?: config('queue.default');
    $queue = $argv[2];
    $driver = config("queue.connections.{$connection}.driver");
    $workable = in_array($driver, ['database', 'redis', 'sqs', 'beanstalkd'], true);
    $out = ['ok' => true, 'workable' => $workable, 'connection' => $connection, 'driver' => $driver, 'php' => PHP_VERSION];
    if (($argv[3] ?? '') === 'check') {
        $out['commands'] = array_values(array_intersect(
            ['queue:work', 'schedule:run', 'schedule:work', 'horizon', 'reverb:start', 'claude:voice-relay-serve'],
            array_keys($kernel->all())
        ));
    }
    if (($argv[3] ?? '') === 'sample') {
        $heartbeat = static function (string $store, string $key) use ($app): ?int {
            try {
                $value = $app['cache']->store($store === '' ? null : $store)->get($key);
                return filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) ?: null;
            } catch (\Throwable) {
                return null;
            }
        };
        $worker = $heartbeat($argv[4] ?? '', ($argv[5] ?? '') ?: "resman.queue.{$connection}.{$queue}.heartbeat");
        $scheduler = $heartbeat($argv[6] ?? '', ($argv[7] ?? '') ?: 'resman.scheduler.heartbeat');
        if ($worker !== null) {
            $out['worker_heartbeat'] = $worker;
        }
        if ($scheduler !== null) {
            $out['scheduler_heartbeat'] = $scheduler;
        }
        if ($workable) {
            $out['pending'] = $app['queue']->connection($connection)->size($queue);
        }
        if ($driver === 'database') {
            $queueConfig = config("queue.connections.{$connection}");
            $oldest = $app['db']->connection($queueConfig['connection'] ?? null)
                ->table($queueConfig['table'] ?? 'jobs')->where('queue', $queue)
                ->whereNull('reserved_at')->where('available_at', '<=', time())->min('created_at');
            $out['oldest_seconds'] = $oldest === null ? 0 : max(0, time() - (int) $oldest);
        }
    }
} catch (\Throwable $error) {
    $out['ok'] = false;
    $out['probe_error'] = 'Laravel boot, cache or queue probe failed';
}
ob_end_clean();
echo json_encode($out, JSON_THROW_ON_ERROR), PHP_EOL;
