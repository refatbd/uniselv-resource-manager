<?php
/*
Plugin Name: UNISELV Resource Manager
Version: 1.9.3
Description: Enterprise Resource Management, Cgroups v2 Isolation, Real-Time Monitoring & Telemetry for Webuzo.
Author: Refat Rahman
Author URI: https://refat.ovh
*/

if (!defined('SOFTACULOUS')) {
    // Prevent direct execution outside framework
}

require_once(__DIR__ . '/api_client.php');

function uniselv_get_i18n_dict() {
    return [
        'en' => [
            'dashboard' => 'Dashboard',
            'current_usage' => 'Current usage',
            'historical_charts' => 'Historical charts',
            'snapshots_tab' => 'Snapshots',
            'notifications_tab' => 'Notifications and events',
            'retry' => 'Retry',
            'chart_vmem' => 'Virtual memory (RAM + Swap)',
            'chart_ep' => 'Entry processes',
            'chart_faults' => 'Faults',
            'section' => 'Section',
            'more_sections' => 'More sections',
            'help_language' => 'Help and language',
            'telemetry_live' => 'Live telemetry',
            'telemetry_stale' => 'Stale telemetry',
            'telemetry_offline' => 'Telemetry offline',
            'telemetry_waiting' => 'Waiting for live data',
            'telemetry_last_sample' => 'Last sample',
            'chart_sample' => 'Inspect sample',
            'chart_cpu' => 'CPU usage',
            'chart_mem' => 'Memory usage',
            'chart_tasks' => 'Active tasks and threads',
            'chart_io' => 'Disk throughput',
            'load_elevated' => 'Elevated',
            'load_below' => 'Below capacity',
            'load_queue_throttled_note' => 'Queue load from CPU-throttled accounts; cores not saturated',
            'unavailable' => 'Unavailable',
            'brand_title' => 'UNISELV Resource Manager',
            'brand_subtitle' => 'Server telemetry and resource limits',
            'server_overview' => 'Server Overview',
            'all_accounts' => 'All Accounts',
            'user_analytics' => 'Account Usage',
            'audit' => 'Limits Check',
            'golden_shield' => 'Server Protection',
            'system_health' => 'System Health',
            'settings_tab' => 'Settings',
            'simple_view' => 'Simple view',
            'full_view' => 'Full view',
            'capacity_planning' => 'Capacity Planning',
            'scheduled_reports' => 'Scheduled Reports',
            'branding_locale' => 'Branding & Billing',
            'package_mappings' => 'Package Mappings',
            'permissions_governance' => 'Role & Account Permissions',
            'audit_log' => 'Audit Log',
            'help_about' => 'Help & About',
            'documentation' => 'Docs',
            'bulk_sync' => 'Bulk Sync All Plans',
            'save_changes' => 'Save Changes',
            'status' => 'Status',
            'active' => 'Active',
            'disabled' => 'Disabled',
            'apply_boost' => 'Apply Boost',
            'cancel' => 'Cancel',
            'restore' => 'Restore',
            'refresh' => 'Refresh',
            'reconfigure_golden' => 'Reconfigure Golden Shield',
            'restore_backup' => 'Restore Backup',
            'verify_limits' => 'Verify Limits',
            'auto_prune' => 'Prune Database Now',
            'maintenance_mode' => 'Maintenance Mode',
            'enable_maintenance' => 'Enable Maintenance Mode',
            'disable_maintenance' => 'Disable Maintenance Mode',
            'schedule_automation' => 'Report Schedule',
            'export_report' => 'Export Support Report',
            'quick_stats' => 'Quick Telemetry',
            'cpu_usage' => 'CPU Quota & Usage',
            'memory_usage' => 'RAM Memory Usage',
            'tasks_usage' => 'Process & Task Count',
            'io_usage' => 'Disk I/O Bandwidth',
            'php_pools' => 'PHP-FPM Engine Pools',
            'kill_process' => 'Terminate Process',
            'confirm_kill' => 'Are you sure you want to terminate this process?',
            'confirm_maintenance_enable' => 'Are you sure you want to enable Maintenance Mode? This will restrict non-admin interactions.',
            'confirm_maintenance_disable' => 'Are you sure you want to disable Maintenance Mode and restore normal operations?',
            'success_saved' => 'Settings saved successfully.',
            'operation_failed' => 'Operation failed:',
            'loading' => 'Loading...',
            'no_data' => 'No data available.',
            'account_detail' => 'Account Telemetry Detail',
            'upgrade_recommendations' => 'Upgrade Recommendations',
            'optimization_tips' => 'Optimization Guidance',
            'audit_trail' => 'Administrative Audit Trail',
            'reseller_scope' => 'Reseller Scope',
            'all_owners' => 'All Owners',
            'filter_by_reseller' => 'Filter by Reseller',
            'role_permissions' => 'Role Baseline Permissions',
            'account_permissions' => 'Granular Account Overrides',
            'permission_name' => 'Permission Name',
            'granted' => 'Granted / Allowed',
            'restricted' => 'Restricted / Denied',
            'action' => 'Action',
            'save_permission' => 'Save Permission'
        ],
        'bn' => [
            'dashboard' => 'ড্যাশবোর্ড',
            'current_usage' => 'বর্তমান ব্যবহার',
            'historical_charts' => 'ব্যবহারের ইতিহাস',
            'snapshots_tab' => 'স্ন্যাপশট',
            'notifications_tab' => 'নোটিফিকেশন ও ইভেন্ট',
            'retry' => 'আবার চেষ্টা করুন',
            'chart_vmem' => 'ভার্চুয়াল মেমরি (RAM + Swap)',
            'chart_ep' => 'এন্ট্রি প্রসেস',
            'chart_faults' => 'ত্রুটি',
            'section' => 'বিভাগ',
            'more_sections' => 'আরও বিভাগ',
            'help_language' => 'সহায়তা ও ভাষা',
            'telemetry_live' => 'লাইভ টেলিমেট্রি',
            'telemetry_stale' => 'পুরোনো টেলিমেট্রি',
            'telemetry_offline' => 'টেলিমেট্রি অফলাইন',
            'telemetry_waiting' => 'টেলিমেট্রির অপেক্ষায়',
            'telemetry_last_sample' => 'শেষ নমুনা',
            'chart_sample' => 'নমুনা দেখুন',
            'chart_cpu' => 'CPU ব্যবহার',
            'chart_mem' => 'মেমরি ব্যবহার',
            'chart_tasks' => 'সক্রিয় টাস্ক ও থ্রেড',
            'chart_io' => 'ডিস্ক থ্রুপুট',
            'load_elevated' => 'বেশি লোড',
            'load_below' => 'ক্ষমতার নিচে',
            'load_queue_throttled_note' => 'Queue load from CPU-throttled accounts; cores not saturated',
            'unavailable' => 'তথ্য নেই',
            'brand_title' => 'ইউনিসেলভ রিসোর্স ম্যানেজার',
            'brand_subtitle' => 'সার্ভারের ব্যবহার ও রিসোর্স সীমা',
            'server_overview' => 'সার্ভার ওভারভিউ',
            'all_accounts' => 'সকল একাউন্ট',
            'user_analytics' => 'একাউন্টের ব্যবহার',
            'audit' => 'সীমা যাচাই',
            'golden_shield' => 'সার্ভার সুরক্ষা',
            'system_health' => 'সিস্টেমের অবস্থা',
            'settings_tab' => 'সেটিংস',
            'simple_view' => 'সহজ ভিউ',
            'full_view' => 'সম্পূর্ণ ভিউ',
            'capacity_planning' => 'ক্যাপাসিটি পরিকল্পনা',
            'scheduled_reports' => 'শিডিউলড রিপোর্ট',
            'branding_locale' => 'ব্র্যান্ডিং ও বিলিং',
            'package_mappings' => 'প্যাকেজ ম্যাপিং',
            'permissions_governance' => 'রোল ও একাউন্ট পারমিশন',
            'audit_log' => 'অডিট লগ',
            'help_about' => 'সহায়তা ও পরিচিতি',
            'documentation' => 'ডকুমেন্টেশন',
            'bulk_sync' => 'সকল প্ল্যান সিঙ্ক করুন',
            'save_changes' => 'পরিবর্তন সংরক্ষণ করুন',
            'status' => 'স্ট্যাটাস',
            'active' => 'সক্রিয়',
            'disabled' => 'নিষ্ক্রিয়',
            'apply_boost' => 'বুস্ট প্রয়োগ করুন',
            'cancel' => 'বাতিল',
            'restore' => 'রিস্টোর করুন',
            'refresh' => 'রিফ্রেশ',
            'reconfigure_golden' => 'গোল্ডেন শিল্ড পুনঃকনফিগার',
            'restore_backup' => 'ব্যাকআপ রিস্টোর',
            'verify_limits' => 'লিমিট যাচাই করুন',
            'auto_prune' => 'ডাটাবেজ প্রুন করুন',
            'maintenance_mode' => 'রক্ষণাবেক্ষণ মোড',
            'enable_maintenance' => 'রক্ষণাবেক্ষণ মোড সক্রিয় করুন',
            'disable_maintenance' => 'রক্ষণাবেক্ষণ মোড নিষ্ক্রিয় করুন',
            'schedule_automation' => 'স্বয়ংক্রিয় শিডিউল কনফিগারেশন ও পুনরাবৃত্তি',
            'export_report' => 'সাপোর্ট রিপোর্ট এক্সপোর্ট',
            'quick_stats' => 'কুইক টেলিমেট্রি',
            'cpu_usage' => 'সিপিইউ ব্যবহার ও কোটা',
            'memory_usage' => 'র‍্যাম মেমরি ব্যবহার',
            'tasks_usage' => 'প্রসেস ও টাস্ক সংখ্যা',
            'io_usage' => 'ডিস্ক আই/ও ব্যান্ডউইডথ',
            'php_pools' => 'পিএইচপি-এফপিএম ইঞ্জিন পুল',
            'kill_process' => 'প্রসেস বন্ধ করুন',
            'confirm_kill' => 'আপনি কি নিশ্চিতভাবে এই প্রসেসটি বন্ধ করতে চান?',
            'confirm_maintenance_enable' => 'আপনি কি নিশ্চিতভাবে রক্ষণাবেক্ষণ মোড সক্রিয় করতে চান? এটি নন-অ্যাডমিন কার্যকলাপ সীমাবদ্ধ করবে।',
            'confirm_maintenance_disable' => 'আপনি কি নিশ্চিতভাবে রক্ষণাবেক্ষণ মোড নিষ্ক্রিয় করতে চান এবং সাধারণ কার্যক্রম চালু করতে চান?',
            'success_saved' => 'সেটিংস সফলভাবে সংরক্ষিত হয়েছে।',
            'operation_failed' => 'অপারেশন ব্যর্থ হয়েছে:',
            'loading' => 'লোড হচ্ছে...',
            'no_data' => 'কোনো ডাটা পাওয়া যায়নি।',
            'account_detail' => 'একাউন্ট টেলিমেট্রি বিস্তারিত',
            'upgrade_recommendations' => 'আপগ্রেড সুপারিশ',
            'optimization_tips' => 'অপটিমাইজেশন পরামর্শ',
            'audit_trail' => 'অ্যাডমিনিস্ট্রেটিভ অডিট ট্রেইল',
            'reseller_scope' => 'রিসেলার আওতাভুক্ত',
            'all_owners' => 'সকল ওনার',
            'filter_by_reseller' => 'রিসেলার অনুযায়ী ফিল্টার',
            'role_permissions' => 'রোল বেসলাইন পারমিশন',
            'account_permissions' => 'গ্র্যানুলার একাউন্ট ওভাররাইড',
            'permission_name' => 'পারমিশনের নাম',
            'granted' => 'অনুমোদিত',
            'restricted' => 'সীমাবদ্ধ / অননুমোদিত',
            'action' => 'অ্যাকশন',
            'save_permission' => 'পারমিশন সংরক্ষণ করুন'
        ]
    ];
}

function __u($key, $locale = 'en') {
    $dict = uniselv_get_i18n_dict();
    if (isset($dict[$locale][$key])) {
        return $dict[$locale][$key];
    }
    if (isset($dict['en'][$key])) {
        return $dict['en'][$key];
    }
    return $key;
}

/**
 * Determine whether high 1m load average is CPU-throttled queue wait under unsaturated host cores.
 */
function uniselv_queue_load_note_state($host) {
    $note = 'Queue load from CPU-throttled accounts; cores not saturated';
    if (!is_array($host)) {
        return ['active' => false, 'note' => ''];
    }
    if (array_key_exists('throttled_queue_load_active', $host)) {
        $active = !empty($host['throttled_queue_load_active']);
        $msg = !empty($host['throttled_queue_load_note']) ? (string)$host['throttled_queue_load_note'] : $note;
        return ['active' => $active, 'note' => $active ? $msg : ''];
    }
    $telemetry_ok = !empty($host['telemetry_available']);
    $enabled = !array_key_exists('queue_load_note_enabled', $host) || !empty($host['queue_load_note_enabled']);
    $min_load = isset($host['queue_load_min_load1']) && is_numeric($host['queue_load_min_load1']) ? (float)$host['queue_load_min_load1'] : 4.0;
    $max_cpu = isset($host['queue_load_max_cpu_percent']) && is_numeric($host['queue_load_max_cpu_percent']) ? (float)$host['queue_load_max_cpu_percent'] : 80.0;
    $load1 = isset($host['load1']) && is_numeric($host['load1']) ? (float)$host['load1'] : null;
    $cpu = isset($host['cpu_percent']) && is_numeric($host['cpu_percent']) ? (float)$host['cpu_percent'] : null;
    $active = ($telemetry_ok && $enabled && $load1 !== null && $cpu !== null && $load1 > $min_load && $cpu >= 0.0 && $cpu < $max_cpu);
    return ['active' => $active, 'note' => $active ? $note : ''];
}

// ==================== LIFECYCLE HOOKS ====================

if (function_exists('register_activation_hook')) {
    register_activation_hook(__FILE__, 'uniselv_resman_activation');
}
function uniselv_resman_activation() {
    global $error;

    // Direct execution is supported only from an already privileged CLI.
    if (PHP_SAPI === 'cli' && function_exists('posix_geteuid') && posix_geteuid() === 0) {
        include_once(__DIR__ . '/install.php');
        return true;
    }

    // Use Webuzo's privileged background dispatcher. Invoke the real installer
    // directly: the inactive plugin's cli_end hook may not yet be available.
    // Dispatch is not proof of completed installation.
    if (function_exists('root_bg_exec')) {
        $log = '/root/resman-panel-activation.log';
        $script = 'umask 077; printf "UNISELV_PANEL_INSTALL_STARTED\\n" > ' . escapeshellarg($log) .
            '; /usr/local/emps/bin/php ' . escapeshellarg(__DIR__ . '/install.php') .
            ' >> ' . escapeshellarg($log) . ' 2>&1; uniselv_rc=$?; ' .
            'printf "\\nUNISELV_PANEL_INSTALL_EXIT=%s\\n" "$uniselv_rc" >> ' . escapeshellarg($log) .
            '; exit "$uniselv_rc"';
        $command = '/bin/sh -c ' . escapeshellarg($script);
        if (root_bg_exec($command) !== false) return true;
        $error['uniselv_activation'] = 'UNISELV root installation dispatch failed. Existing services were retained.';
        return false;
    }

    $error['uniselv_activation'] = 'UNISELV activation requires Webuzo root_bg_exec. Installer was not run in the panel worker; existing services were retained.';
    return false;
}

if (function_exists('register_deactivation_hook')) {
    register_deactivation_hook(__FILE__, 'uniselv_resman_deactivation');
}
function uniselv_resman_deactivation() {
    global $error;

    // Direct execution is supported only from an already privileged CLI.
    if (PHP_SAPI === 'cli' && function_exists('posix_geteuid') && posix_geteuid() === 0) {
        include_once(__DIR__ . '/deactivate.php');
        return true;
    }

    // Use Webuzo's privileged background dispatcher. Invoke the real deactivator
    // directly as root, avoiding unprivileged panel worker execution.
    if (function_exists('root_bg_exec')) {
        $log = '/root/resman-panel-deactivation.log';
        $script = 'umask 077; printf "UNISELV_PANEL_DEACTIVATE_STARTED\n" > ' . escapeshellarg($log) .
            '; /usr/local/emps/bin/php ' . escapeshellarg(__DIR__ . '/deactivate.php') .
            ' >> ' . escapeshellarg($log) . ' 2>&1; uniselv_rc=$?; ' .
            'printf "\nUNISELV_PANEL_DEACTIVATE_EXIT=%s\n" "$uniselv_rc" >> ' . escapeshellarg($log) .
            '; exit "$uniselv_rc"';
        $command = '/bin/sh -c ' . escapeshellarg($script);
        if (root_bg_exec($command) !== false) return true;
        $error['uniselv_deactivation'] = 'UNISELV root deactivation dispatch failed.';
        return false;
    }

    $error['uniselv_deactivation'] = 'UNISELV deactivation requires Webuzo root_bg_exec. Deactivator was not run in the panel worker; existing services were retained.';
    return false;
}

// CLI Hook
if (function_exists('add_filter')) {
    add_filter('cli_end', 'uniselv_resman_cli');
}
function uniselv_resman_cli($args) {
    global $globals;

    if (isset($args['uniselv-resman-install'])) {
        include_once(__DIR__ . '/install.php');
        exit(0);
    }

    if (isset($args['uniselv-resman-deactivate'])) {
        include_once(__DIR__ . '/deactivate.php');
        exit(0);
    }

    if (isset($args['uniselv-resman-uninstall'])) {
        include_once(__DIR__ . '/uninstall.php');
        exit(0);
    }
}

function uniselv_render_developer_footer() {
    return '<div class="uniselv-developer-footer" style="margin-top: 36px; padding: 18px 24px; background: var(--uniselv-bg-card); border: 1px solid var(--uniselv-border, #e2e8f0); border-radius: 12px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; box-shadow: 0 1px 3px rgba(0,0,0,0.03);">
        <div style="display: flex; align-items: center; gap: 12px;">
            <div style="width: 38px; height: 38px; border-radius: 50%; background: linear-gradient(135deg, var(--uniselv-primary, #176B5B), var(--uniselv-primary-hover, #13584b)); display: flex; align-items: center; justify-content: center; color: #ffffff; font-weight: 700; font-size: 0.95rem; box-shadow: 0 2px 6px rgba(23,107,91,0.25); letter-spacing: 0.5px;">RR</div>
            <div>
                <div style="font-weight: 700; font-size: 0.95rem; color: var(--uniselv-text-main);">
                    Developed by <a href="https://refat.ovh" target="_blank" style="color: var(--uniselv-primary, #176B5B); text-decoration: none; font-weight: 700;">Refat Rahman</a>
                </div>
                <div style="font-size: 0.8rem; color: var(--uniselv-text-muted); margin-top: 2px;">
                    Systems Architect & Full-Stack Engineer • <a href="https://refat.ovh" target="_blank" style="color: var(--uniselv-text-muted); text-decoration: underline;">refat.ovh</a>
                </div>
            </div>
        </div>
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <a href="https://github.com/refatbd" target="_blank" class="uniselv-social-btn" title="GitHub: refatbd" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 8px; background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); color: var(--uniselv-text-main); font-size: 0.82rem; font-weight: 600; text-decoration: none; transition: all 0.2s ease;">
                <svg width="15" height="15" fill="currentColor" viewBox="0 0 24 24"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg> GitHub
            </a>
            <a href="https://t.me/refatbd" target="_blank" class="uniselv-social-btn" title="Telegram: @refatbd" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 8px; background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); color: #0284c7; font-size: 0.82rem; font-weight: 600; text-decoration: none; transition: all 0.2s ease;">
                <svg width="15" height="15" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.75-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .37z"/></svg> Telegram
            </a>
            <a href="https://www.facebook.com/rjrefat/" target="_blank" class="uniselv-social-btn" title="Facebook: rjrefat" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 8px; background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); color: #1877f2; font-size: 0.82rem; font-weight: 600; text-decoration: none; transition: all 0.2s ease;">
                <svg width="15" height="15" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg> Facebook
            </a>
            <a href="https://www.instagram.com/refat_official" target="_blank" class="uniselv-social-btn" title="Instagram: @refat_official" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 8px; background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); color: #e1306c; font-size: 0.82rem; font-weight: 600; text-decoration: none; transition: all 0.2s ease;">
                <svg width="15" height="15" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg> Instagram
            </a>
        </div>
    </div>';
}

// ==================== ADMIN PANEL INTEGRATION ====================

if (function_exists('add_filter')) {
    add_filter('admin_menu', 'uniselv_resman_admin_menu', 10, 1);
}
function uniselv_resman_admin_menu($menu) {
    global $globals;
    $menu['uniselv-resman'] = [
        'name' => 'UNISELV Resources',
        'href' => $globals['ind'] . 'act=uniselv-resman',
        'icon' => 'fas fa-chart-line',
        'attr' => 'title="UNISELV Resource Manager"'
    ];
    return $menu;
}

function uniselv_safe_brand_url($value) {
    $value = trim((string)$value);
    $scheme = strtolower((string)parse_url($value, PHP_URL_SCHEME));
    if (!filter_var($value, FILTER_VALIDATE_URL) || !in_array($scheme, ['http', 'https']) ||
        parse_url($value, PHP_URL_USER) !== null || parse_url($value, PHP_URL_PASS) !== null) return '';
    return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
}

function uniselv_csrf_token($user) {
    global $SESS;
    $sess_key = isset($SESS['self_sess_key']) ? (string)$SESS['self_sess_key'] : '';
    if ($sess_key === '' && preg_match('~/((?:sess)[A-Za-z0-9]{8,})/~', $_SERVER['REQUEST_URI'] ?? '', $match)) $sess_key = $match[1];
    if ($sess_key === '') return ''; // Never issue a predictable shared fallback token.
    return hash_hmac('sha256', $user . ':' . $sess_key, 'uniselv_resman_secret_salt_2026');
}

function uniselv_verify_csrf($user) {
    $token = isset($_POST['csrf_token']) ? $_POST['csrf_token'] : (isset($_SERVER['HTTP_X_CSRF_TOKEN']) ? $_SERVER['HTTP_X_CSRF_TOKEN'] : '');
    $expected = uniselv_csrf_token($user);
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || !is_string($token) || $token === '' || !hash_equals($expected, $token)) {
        header('Content-Type: application/json', true, 403);
        echo json_encode(['error' => 'Security Refusal: Invalid or missing CSRF token']);
        exit(0);
    }
}

if (function_exists('admin_act')) {
    admin_act('uniselv-resman', 'uniselv_resman_admin');
}
function uniselv_resman_admin() {
    global $globals, $SESS;

    if (isset($_REQUEST['api']) && $_REQUEST['api'] === 'json') {
        header('Content-Type: application/json');
        $subact = isset($_REQUEST['subact']) ? $_REQUEST['subact'] : '';
        $params = $_POST;
        $current_user = isset($SESS['user']) ? $SESS['user'] : 'root';

        $is_webhook = ($subact === 'webhook');
        if ($is_webhook) {
            $raw_input = file_get_contents('php://input');
            if (!empty($raw_input)) {
                $decoded = json_decode($raw_input, true);
                if (is_array($decoded)) {
                    $params = array_merge($params, $decoded);
                }
                $params['raw_body'] = $raw_input;
            }
            if (!empty($_SERVER['HTTP_AUTHORIZATION'])) {
                $params['bearer_token'] = preg_replace('/^Bearer\s+/i', '', $_SERVER['HTTP_AUTHORIZATION']);
            }
            if (!empty($_SERVER['HTTP_X_UNISELV_SIGNATURE'])) {
                $params['x_uniselv_signature'] = $_SERVER['HTTP_X_UNISELV_SIGNATURE'];
            }
        }

        $mutation_actions = [
            'set_override', 'cancel_override', 'cancel_temporary_override', 'sync_plans', 'save_plan',
            'set_maintenance', 'save_storage_settings', 'prune_database',
            'golden_reconfigure', 'golden_disable', 'golden_restore', 'golden_enable',
            'save_feature_settings', 'adapter_sync', 'delete_plan', 'dispatch_report',
            'save_report_schedule', 'branding_save', 'mark_notification',
            'save_package_mapping', 'delete_package_mapping', 'webhook',
            'save_account_permission', 'save_role_permission',
            'clear_audit_logs', 'purge_snapshots', 'onboard_php', 'retire_php', 'run_governance',
            'openswoole_save_settings', 'openswoole_php_action', 'openswoole_save_policy', 'openswoole_enforce',
            'openswoole_selftest', 'stop_process',
            'platform_save_settings', 'platform_install_deps', 'install_build_dependencies', 'platform_selftest_laravel',
            'platform_redis_action', 'platform_enforce_runtimes', 'platform_import_policy',
            'platform_supervisor_action', 'save_user_platform_permissions',
            'save_laravel_service', 'control_laravel_service', 'truncate_app_log', 'laravel_site_profile',
            'sync_laravel_workers', 'manage_laravel_scheduler_cron', 'manage_reverb_vhost_proxy', 'kill_stuck_cli_processes',
            'install_chrome_engine', 'uninstall_chrome_engine', 'set_chrome_global_toggle', 'sync_chrome_permissions', 'run_admin_chrome_test', 'save_user_chrome_permissions',
            'install_warp_engine', 'uninstall_warp_engine', 'set_warp_global_toggle', 'save_warp_settings', 'sync_warp_permissions', 'run_admin_warp_test', 'save_user_warp_permissions', 'test_warp_csf_and_connect',
            'set_wsrelay_global_toggle', 'check_wsrelay_server', 'apply_wsrelays', 'admin_wsrelay_route', 'install_tlsclient_tools', 'uninstall_tlsclient_tools', 'set_tlsclient_global_toggle', 'save_tlsclient_paths', 'sync_tlsclient_permissions', 'run_admin_tlsclient_test', 'install_modern_curl', 'uninstall_modern_curl', 'set_openssl_unit_override'
        ];
        
        if (in_array($subact, $mutation_actions)) {
            // Strictly enforce CSRF for all browser mutation actions including adapter_sync.
            // Only external webhook requests (subact === 'webhook') are exempt from browser session CSRF,
            // as they are cryptographically authenticated via HMAC-SHA256 / Bearer token in process_webhook.
            if (!$is_webhook) {
                uniselv_verify_csrf($current_user);
            }
        }

        $action_map = [
            'overview' => 'get_admin_overview',
            'accounts' => 'get_admin_accounts',
            'account_detail' => 'get_admin_account_detail',
            'audit' => 'get_admin_audit_limits',
            'out_of_bounds' => 'get_admin_out_of_boundary',
            'set_override' => 'set_temporary_override',
            'cancel_override' => 'cancel_temporary_override',
            'cancel_temporary_override' => 'cancel_temporary_override',
            'sync_plans' => 'sync_native_plans',
            'save_plan' => 'save_native_plan',
            'delete_plan' => 'delete_native_plan',
            'capacity' => 'get_capacity_planning',
            'scheduled_reports' => 'get_scheduled_reports',
            'dispatch_report' => 'dispatch_scheduled_report',
            'get_report_schedule' => 'get_report_schedule',
            'save_report_schedule' => 'save_report_schedule',
            'package_mappings' => 'get_package_mappings',
            'save_package_mapping' => 'save_package_mapping',
            'delete_package_mapping' => 'delete_package_mapping',
            'get_permissions' => 'get_permissions',
            'feature_matrix' => 'get_feature_matrix',
            'save_account_permission' => 'save_account_permission',
            'save_role_permission' => 'save_role_permission',
            'branding_get' => 'get_branding_settings',
            'branding_save' => 'save_branding_settings',
            'audit_log' => 'get_audit_log',
            'clear_audit_logs' => 'clear_audit_logs',
            'purge_snapshots' => 'purge_snapshots',
            'mark_notification' => 'mark_notification',
            'set_maintenance' => 'set_maintenance_mode',
            'agent_health' => 'get_agent_health',
            'get_feature_settings' => 'get_feature_settings',
            'save_feature_settings' => 'save_feature_settings',
            'get_storage_settings' => 'get_storage_settings',
            'save_storage_settings' => 'save_storage_settings',
            'prune_database' => 'prune_database_now',
            'adapter_sync' => 'run_adapter_sync',
            'webhook' => 'process_webhook',
            'history' => 'get_enduser_history',
            'dashboard' => 'get_enduser_dashboard',
            'processes' => 'get_enduser_processes',
            'service_usage' => 'get_enduser_service_usage',
            'stop_process' => 'stop_enduser_process',
            'golden_status' => 'get_golden_shield_status',
            'golden_enable' => 'enable_golden_shield',
            'golden_reconfigure' => 'reconfigure_golden_shield',
            'golden_verify' => 'verify_golden_shield',
            'golden_disable' => 'disable_golden_shield',
            'golden_restore' => 'restore_golden_shield_config',
            'golden_list_backups' => 'list_golden_shield_backups',
            'snapshots_index' => 'get_snapshots_index',
            'snapshot_detail' => 'get_snapshot_detail',
            'onboard_php' => 'onboard_php_version',
            'retire_php' => 'retire_php_version',
            'php_lifecycle' => 'get_php_lifecycle',
            'runtime_governance' => 'get_runtime_governance',
            'run_governance' => 'run_runtime_governance',
            'export_governance' => 'export_runtime_governance',
            'openswoole_status' => 'get_openswoole_status',
            'openswoole_save_settings' => 'save_openswoole_settings',
            'openswoole_php_action' => 'openswoole_php_action',
            'openswoole_save_policy' => 'save_openswoole_policy',
            'openswoole_enforce' => 'enforce_openswoole_now',
            'openswoole_diagnostics' => 'openswoole_diagnostics',
            'openswoole_selftest' => 'openswoole_selftest',
            'platform_status' => 'get_platform_status',
            'platform_dep_status' => 'get_platform_dep_status',
            'platform_save_settings' => 'save_platform_settings',
            'platform_install_deps' => 'platform_install_deps',
            'install_build_dependencies' => 'platform_install_deps',
            'platform_selftest_laravel' => 'platform_selftest_laravel',
            'platform_redis_action' => 'platform_redis_action',
            'platform_scan_logs' => 'platform_scan_logs',
            'platform_enforce_runtimes' => 'platform_enforce_runtimes',
            'platform_export_policy' => 'platform_export_policy',
            'platform_import_policy' => 'platform_import_policy',
            'platform_supervisor_action' => 'platform_supervisor_action',
            'save_user_platform_permissions' => 'save_user_platform_permissions',
            'save_laravel_service' => 'save_laravel_service',
            'laravel_site_profile' => 'laravel_site_profile',
            'control_laravel_service' => 'control_laravel_service',
            'truncate_app_log' => 'truncate_app_log',
            'sync_laravel_workers' => 'sync_laravel_workers',
            'manage_laravel_scheduler_cron' => 'manage_laravel_scheduler_cron',
            'manage_reverb_vhost_proxy' => 'manage_reverb_vhost_proxy',
            'get_active_resource_boosts' => 'get_active_resource_boosts',
            'kill_stuck_cli_processes' => 'kill_stuck_cli_processes',
            'get_chrome_status' => 'get_chrome_status',
            'install_chrome_engine' => 'install_chrome_engine',
            'uninstall_chrome_engine' => 'uninstall_chrome_engine',
            'set_chrome_global_toggle' => 'set_chrome_global_toggle',
            'sync_chrome_permissions' => 'sync_chrome_permissions',
            'run_admin_chrome_test' => 'run_admin_chrome_test',
            'save_user_chrome_permissions' => 'save_user_chrome_permissions',
            'get_warp_status' => 'get_warp_status',
            'install_warp_engine' => 'install_warp_engine',
            'uninstall_warp_engine' => 'uninstall_warp_engine',
            'set_warp_global_toggle' => 'set_warp_global_toggle',
            'save_warp_settings' => 'save_warp_settings',
            'sync_warp_permissions' => 'sync_warp_permissions',
            'run_admin_warp_test' => 'run_admin_warp_test',
            'save_user_warp_permissions' => 'save_user_warp_permissions',
            'test_warp_csf_and_connect' => 'test_warp_csf_and_connect',
            'get_wsrelay_status' => 'get_wsrelay_status',
            'set_wsrelay_global_toggle' => 'set_wsrelay_global_toggle',
            'check_wsrelay_server' => 'check_wsrelay_server',
            'apply_wsrelays' => 'apply_wsrelays',
            'admin_wsrelay_route' => 'admin_wsrelay_route',
            'get_openssl_manager' => 'get_openssl_manager',
            'set_openssl_unit_override' => 'set_openssl_unit_override',
            'install_modern_curl' => 'install_modern_curl',
            'uninstall_modern_curl' => 'uninstall_modern_curl',
            'install_tlsclient_tools' => 'install_tlsclient_tools',
            'uninstall_tlsclient_tools' => 'uninstall_tlsclient_tools',
            'get_tlsclient_status' => 'get_tlsclient_status',
            'set_tlsclient_global_toggle' => 'set_tlsclient_global_toggle',
            'save_tlsclient_paths' => 'save_tlsclient_paths',
            'sync_tlsclient_permissions' => 'sync_tlsclient_permissions',
            'run_admin_tlsclient_test' => 'run_admin_tlsclient_test',
            'get_server_port_inventory' => 'get_server_port_inventory'
        ];

        if (isset($action_map[$subact])) {
            $long_ops = [
                'set_override', 'cancel_override', 'cancel_temporary_override',
                'sync_plans', 'save_plan', 'delete_plan', 'adapter_sync',
                'golden_enable', 'golden_reconfigure', 'golden_disable', 'golden_restore',
                'onboard_php', 'retire_php', 'run_governance',
                'openswoole_php_action', 'openswoole_enforce', 'openswoole_selftest',
                'platform_import_policy', 'platform_selftest_laravel', 'platform_install_deps', 'install_build_dependencies',
                'platform_redis_action', 'platform_enforce_runtimes', 'platform_supervisor_action',
                'save_user_platform_permissions', 'control_laravel_service', 'save_laravel_service', 'laravel_site_profile',
                'sync_laravel_workers', 'manage_laravel_scheduler_cron', 'manage_reverb_vhost_proxy',
                'kill_stuck_cli_processes', 'install_chrome_engine', 'uninstall_chrome_engine', 'run_admin_chrome_test',
                'install_warp_engine', 'uninstall_warp_engine', 'set_warp_global_toggle', 'save_warp_settings',
                'sync_warp_permissions', 'save_user_warp_permissions', 'run_admin_warp_test', 'test_warp_csf_and_connect',
                'set_wsrelay_global_toggle', 'check_wsrelay_server', 'apply_wsrelays', 'admin_wsrelay_route', 'install_tlsclient_tools', 'uninstall_tlsclient_tools', 'set_tlsclient_global_toggle', 'save_tlsclient_paths', 'sync_tlsclient_permissions', 'run_admin_tlsclient_test', 'install_modern_curl', 'uninstall_modern_curl', 'set_openssl_unit_override'
            ];
            $is_long = in_array($subact, $long_ops, true);
            $is_pkg_op = in_array($subact, ['install_warp_engine', 'uninstall_warp_engine', 'install_chrome_engine', 'uninstall_chrome_engine', 'install_tlsclient_tools', 'uninstall_tlsclient_tools', 'install_modern_curl', 'uninstall_modern_curl'], true);
            $ipc_timeout = $is_pkg_op ? 120 : ($is_long ? 90 : 20);
            if ($is_long && function_exists('set_time_limit')) {
                @set_time_limit(max(90, $ipc_timeout + 15));
            }
            $resp = UniselvApiClient::call($action_map[$subact], $params, $current_user, true, $ipc_timeout);
            echo json_encode($resp);
        } else {
            echo json_encode(['error' => 'Unknown admin subaction']);
        }
        exit(0);
    }

    if (function_exists('theme_for_act')) {
        theme_for_act('uniselv_resman_admin_theme', 'uniselv-resman');
    }
}

function uniselv_brand_locale(array $branding): string {
    return ($branding['locale'] ?? 'en') === 'bn' ? 'bn' : 'en';
}

function uniselv_resman_admin_theme() {
    global $globals, $SESS;

    $overview = UniselvApiClient::call('get_admin_overview', [], $SESS['user'], true);
    $native_plan_data = UniselvApiClient::call('get_package_mappings', [], $SESS['user'], true);
    $native_plan_options = '';
    foreach (($native_plan_data['native_plans'] ?? []) as $native_plan) {
        $native_plan_options .= '<option value="' . htmlspecialchars($native_plan['name'], ENT_QUOTES, 'UTF-8') . '">' . htmlspecialchars($native_plan['label'], ENT_QUOTES, 'UTF-8') . '</option>';
    }
    if (!$native_plan_options) $native_plan_options = '<option value="">No verified native plans available</option>';

    $accounts = UniselvApiClient::call('get_admin_accounts', [], $SESS['user'], true);
    $audit = UniselvApiClient::call('get_admin_audit_limits', [], $SESS['user'], true);
    $sync_rows = $audit['audit'] ?? [];
    $sync_count = count(array_filter($sync_rows, function($row) { return !empty($row['is_synchronized']); }));
    $sync_summary = $sync_rows ? $sync_count . ' / ' . count($sync_rows) . ' verified at page load' : 'Unavailable';
    $health = UniselvApiClient::call('get_agent_health', [], $SESS['user'], true);
    $golden = UniselvApiClient::call('get_golden_shield_status', [], $SESS['user'], true);

    $branding = UniselvApiClient::call('get_branding_settings', [], $SESS['user'], true);
    $locale = uniselv_brand_locale($branding);
    $brand_name = !empty($branding['brand_name']) ? htmlspecialchars($branding['brand_name']) : __u('brand_title', $locale);
    $brand_logo = !empty($branding['brand_logo_url']) ? uniselv_safe_brand_url($branding['brand_logo_url']) : '';
    $brand_color = !empty($branding['brand_primary_color']) && preg_match('/^#[0-9a-fA-F]{6}$/', $branding['brand_primary_color']) ? $branding['brand_primary_color'] : '#176B5B';
    $brand_support = !empty($branding['brand_support_url']) ? uniselv_safe_brand_url($branding['brand_support_url']) : 'https://uniselv.com/support';
    $brand_docs = !empty($branding['brand_docs_url']) ? uniselv_safe_brand_url($branding['brand_docs_url']) : '';
    if (rtrim($brand_docs, '/') === 'https://docs.uniselv.com') $brand_docs = ''; // Historical placeholder; use bundled local Help.

    $panel_url = !empty($globals['panel_url']) ? rtrim($globals['panel_url'], '/') : '';
    $i18n_dict = uniselv_get_i18n_dict();

    echo '<link rel="stylesheet" href="' . $panel_url . '/uniselv-resman/assets/style.css?v=' . filemtime(__DIR__ . '/assets/style.css') . '-1.9.3' . '">';
    echo '<link rel="stylesheet" href="' . $panel_url . '/uniselv-resman/assets/ui.css?v=' . filemtime(__DIR__ . '/assets/ui.css') . '">';
    echo '<style>.uniselv-container { --uniselv-primary: ' . $brand_color . '; }</style>';
    echo '<script>
window.UNISELV_LOCALE = ' . json_encode($locale) . ';
window.UNISELV_TRANSLATIONS = ' . json_encode($i18n_dict[$locale] ?? $i18n_dict['en']) . ';
</script>';
    echo '<script src="' . $panel_url . '/uniselv-resman/assets/app.js?v=' . filemtime(__DIR__ . '/assets/app.js') . '-1.9.3' . '"></script>';
    foreach (['app-features', 'app-usage', 'app-admin', 'app-openswoole', 'app-platform', 'app-services', 'app-extras', 'app-profiles'] as $uniselv_js) {
        echo '<script src="' . $panel_url . '/uniselv-resman/assets/' . $uniselv_js . '.js?v=' . filemtime(__DIR__ . '/assets/' . $uniselv_js . '.js') . '"></script>';
    }
    echo '<script src="' . $panel_url . '/uniselv-resman/assets/ui.js?v=' . filemtime(__DIR__ . '/assets/ui.js') . '"></script>';
    echo '<script src="' . $panel_url . '/uniselv-resman/assets/i18n-bn.js?v=' . filemtime(__DIR__ . '/assets/i18n-bn.js') . '"></script>';
    echo '<script src="' . $panel_url . '/uniselv-resman/assets/ux.js?v=' . filemtime(__DIR__ . '/assets/ux.js') . '"></script>';

    echo '<div class="uniselv-container" id="uniselv-main-container">';
    echo '<script>(function(){try{var t=localStorage.getItem("uniselv_theme")||"light";document.getElementById("uniselv-main-container").setAttribute("data-theme",t);}catch(e){}})();</script>';
    
    // Header
    echo '<div class="uniselv-header">
        <div class="uniselv-brand">
            <div class="uniselv-logo-icon">
                ' . (!empty($brand_logo) ? '<img src="' . $brand_logo . '" alt="' . $brand_name . '" style="max-height: 38px; max-width: 38px; object-fit: contain;">' : '<svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z"/></svg>') . '
            </div>
            <div>
                <h2 class="uniselv-brand-title">' . $brand_name . '</h2>
                <p class="uniselv-brand-subtitle">' . __u('brand_subtitle', $locale) . '</p>
            </div>
        </div>
        <div class="uniselv-header-tools" style="display: flex; align-items: center; gap: 10px;">
            <button type="button" id="uniselv-theme-toggle" class="uniselv-theme-toggle" aria-label="Toggle Light/Dark Theme" onclick="UniselvResMan.toggleTheme()" title="Toggle Light/Dark Theme">
                <svg class="uniselv-theme-icon uniselv-theme-sun" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
                <svg class="uniselv-theme-icon uniselv-theme-moon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
                <span class="uniselv-theme-label">Theme</span>
            </button>
            <details class="uniselv-header-menu">
                <summary>' . __u('help_language', $locale) . '</summary>
                <div class="uniselv-header-menu-items">
            <select aria-label="Language" id="uniselv-locale-selector" class="uniselv-select" style="padding: 4px 8px; font-size: 0.82rem; border-radius: 6px; background: var(--uniselv-bg-card); border: 1px solid var(--uniselv-border);" onchange="UniselvResMan.setLocale(this.value)">
                <option value="en"' . ($locale === 'en' ? ' selected' : '') . '>English (US)</option>
                <option value="bn"' . ($locale === 'bn' ? ' selected' : '') . '>বাংলা (Bengali)</option>
            </select>
            <a href="' . ($brand_docs ?: '#help') . '" ' . ($brand_docs ? 'target="_blank" rel="noopener noreferrer"' : 'onclick="UniselvResMan.openHelpTopic(&quot;quickstart&quot;); return false;"') . ' class="uniselv-help-pill" style="text-decoration: none;">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg> ' . __u('documentation', $locale) . '
            </a>
            <button class="uniselv-help-pill" onclick="UniselvResMan.openHelpTopic(\'quickstart\')">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> ' . __u('help_about', $locale) . '
            </button>
                </div>
            </details>
        </div>
    </div>';

    // Tabs
    echo '<div class="uniselv-tabs" role="tablist" aria-label="Resource Manager sections">
        <button type="button" class="uniselv-tab-btn active" data-tab="overview">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg> ' . __u('server_overview', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="accounts">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/></svg> ' . __u('all_accounts', $locale) . ' (' . (isset($accounts['count']) ? $accounts['count'] : 0) . ')
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="analytics">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg> ' . __u('user_analytics', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="audit">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> ' . __u('audit', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="goldenshield">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg> ' . __u('golden_shield', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="capacity">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg> ' . __u('capacity_planning', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="reports">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg> ' . __u('scheduled_reports', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="integrations">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z"/></svg> ' . __u('branding_locale', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="auditlog">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> ' . __u('audit_log', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="openswoole">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg> OpenSwoole
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="platform">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01"/></svg> Apps &amp; Tools
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="health">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg> ' . __u('system_health', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="settings">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"/></svg> ' . __u('settings_tab', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="help">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> ' . __u('help_about', $locale) . '
        </button>
    </div>';

    // TAB 1: SERVER OVERVIEW
    $host = !empty($overview['host']) ? $overview['host'] : (!empty($overview['server']) ? $overview['server'] : []);
    $shield = !empty($overview['golden_shield']) ? $overview['golden_shield'] : [];
    $calc_policy = !empty($shield['configured_policy']) ? $shield['configured_policy'] : [];

    $cpu_cores = isset($host['cpu_cores']) ? $host['cpu_cores'] : (isset($host['cpu_count']) ? $host['cpu_count'] : 'Unavailable');
    $total_ram = isset($host['total_ram_formatted']) ? $host['total_ram_formatted'] : (isset($host['mem_total_formatted']) ? $host['mem_total_formatted'] : 'Unavailable');
    $customer_cpu = isset($shield['customer_cpu_percent']) ? $shield['customer_cpu_percent'] : (isset($calc_policy['customerCpuPercent']) ? $calc_policy['customerCpuPercent'] : 'Unavailable');
    $reserved_cpu = isset($shield['reserved_cpu_percent']) ? $shield['reserved_cpu_percent'] : (isset($calc_policy['reservedCpuPercent']) ? $calc_policy['reservedCpuPercent'] : 'Unavailable');

    $golden_mem_cur = isset($shield['golden_mem_current_formatted']) ? $shield['golden_mem_current_formatted'] : 'Unavailable';
    $golden_mem_cap = isset($shield['golden_mem_max_formatted']) ? $shield['golden_mem_max_formatted'] : (isset($calc_policy['hostingMemoryMaxMiB']) ? round($calc_policy['hostingMemoryMaxMiB']/1024, 2) . ' GiB' : 'Unavailable');
    $headroom_mib = isset($shield['headroom_mib']) ? $shield['headroom_mib'] : (isset($calc_policy['headroomMiB']) ? $calc_policy['headroomMiB'] : 'Unavailable');

    $l1 = isset($host['load1']) && !empty($host['telemetry_available']) ? number_format((float)$host['load1'], 2) : '—';
    $l5 = isset($host['load5']) && !empty($host['telemetry_available']) ? number_format((float)$host['load5'], 2) : '—';
    $l15 = isset($host['load15']) && !empty($host['telemetry_available']) ? number_format((float)$host['load15'], 2) : '—';
    $load_note_state = uniselv_queue_load_note_state($host);

    echo '<div id="tab-overview" class="uniselv-tab-content active">
        <div id="uniselv-active-boosts-banner"></div>
        <div class="uniselv-status-row" style="display:flex; align-items:center; justify-content:space-between; margin-bottom:16px;">
            <div class="uniselv-live-badge" id="admin-telemetry-freshness" role="status">
                <span class="uniselv-live-dot"></span>
                <span>' . __u('telemetry_waiting', $locale) . '</span>
            </div>
            <button class="uniselv-btn btn-sm btn-outline" onclick="UniselvResMan.loadAdminOverview()" title="Refresh telemetry immediately" style="display:inline-flex; align-items:center; gap:6px; font-size:0.78rem; padding:5px 12px; border-radius:9999px;">
                <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Refresh Now
            </button>
        </div>';
    echo '<div class="uniselv-hardware-banner">
        <div class="uniselv-hardware-item">
            <span class="uniselv-hardware-label">Processor</span>
            <span class="uniselv-hardware-value">' . htmlspecialchars((string)$cpu_cores) . ' Cores</span>
        </div>
        <div class="uniselv-hardware-sep"></div>
        <div class="uniselv-hardware-item">
            <span class="uniselv-hardware-label">Physical Memory</span>
            <span class="uniselv-hardware-value">' . htmlspecialchars((string)$total_ram) . '</span>
        </div>
        <div class="uniselv-hardware-sep"></div>
        <div class="uniselv-hardware-item">
            <span class="uniselv-hardware-label">Load Averages</span>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span class="uniselv-hardware-value tabular" id="admin-banner-load-values">' . $l1 . ', ' . $l5 . ', ' . $l15 . '</span>
                <span id="admin-banner-load-note" class="uniselv-queue-load-note' . ($load_note_state['active'] ? ' is-active' : '') . '"' . ($load_note_state['active'] ? '' : ' hidden') . ' title="' . htmlspecialchars($load_note_state['active'] ? $load_note_state['note'] : '', ENT_QUOTES, 'UTF-8') . '">' . htmlspecialchars($load_note_state['active'] ? $load_note_state['note'] : '', ENT_QUOTES, 'UTF-8') . '</span>
            </div>
        </div>
        <div class="uniselv-hardware-sep"></div>
        <div class="uniselv-hardware-item">
            <span class="uniselv-hardware-label">Golden Shield Headroom</span>
            <span class="uniselv-hardware-value" style="color: var(--uniselv-success);">' . ($headroom_mib !== 'Unavailable' ? round($headroom_mib/1024, 2) . ' GiB Reserve' : 'Safe Capacity') . '</span>
        </div>
    </div>';
    echo '<div class="uniselv-grid">
        <!-- 1. Admin Hardware Detection -->
        <div class="uniselv-card uniselv-gauge-card theme-cpu">
            <div class="uniselv-card-header">
                <div class="uniselv-card-title-wrap">
                    <div class="uniselv-card-icon icon-cpu">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none"><rect x="4" y="4" width="16" height="16" rx="2" stroke-width="2"/><rect x="9" y="9" width="6" height="6" stroke-width="2"/><path stroke-linecap="round" stroke-width="2" d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 15h3M1 9h3M1 15h3"/></svg>
                    </div>
                    <div>
                        <span class="uniselv-card-title">HOST CPU USAGE</span>
                        <div class="uniselv-card-desc">Live usage across all vCPUs</div>
                    </div>
                </div>
                <span class="uniselv-badge badge-normal">ACTIVE</span>
            </div>
            <div class="uniselv-gauge-wrap">
                <svg class="uniselv-gauge-svg" viewBox="0 0 200 200">
                    <defs>
                        <linearGradient id="gauge-grad-admin-hw" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#10b981"/>
                            <stop offset="100%" stop-color="#059669"/>
                        </linearGradient>
                    </defs>
                    <circle class="uniselv-gauge-ticks" fill="none" cx="100" cy="100" r="86" />
                    <circle class="uniselv-gauge-track" fill="none" cx="100" cy="100" r="76" />
                    <circle class="uniselv-gauge-arc arc-cpu" id="uniselv-arc-admin-hw" fill="none" cx="100" cy="100" r="76" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 100 100)" />
                    <g class="uniselv-gauge-thumb-rot" id="uniselv-thumb-rot-admin-hw" style="opacity:0; transform: rotate(0deg);">
                        <circle cx="100" cy="24" r="5" fill="#10b981"/>
                    </g>
                </svg>
                <div class="uniselv-particles"><span class="particle p-1"></span><span class="particle p-2"></span><span class="particle p-3"></span></div>
                <div class="uniselv-liquid-circle">
                    <div class="uniselv-wave-container" id="uniselv-wave-admin-hw" style="height: 0%;">
                        <div class="uniselv-wave wave-back"></div>
                        <div class="uniselv-wave wave-front"></div>
                    </div>
                    <div class="uniselv-gauge-center">
                        <span class="uniselv-metric-big" id="admin-host-cpu-usage">' . (!empty($host['telemetry_available']) ? number_format((float)($host['cpu_percent'] ?? 0), 1) . '%' : '—') . '</span>
                        <span class="uniselv-metric-core">Host CPU usage</span>
                    </div>
                </div>
            </div>
            <div class="uniselv-card-footer">
                <div class="uniselv-sparkline-wrap" id="admin-sparkline-hw" aria-hidden="true" title="Live host CPU utilization history">
                    <svg class="uniselv-sparkline-svg" viewBox="0 0 100 40">
                        <defs><linearGradient id="spark-grad-admin-hw" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#10b981" stop-opacity="0.35"/><stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/></linearGradient></defs>
                        <path d="M0,25 Q25,12 50,22 T100,16 L100,40 L0,40 Z" fill="url(#spark-grad-admin-hw)"/>
                        <path d="M0,25 Q25,12 50,22 T100,16" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                </div>
                <div class="uniselv-card-sub" id="admin-card-hw-ram"><span id="admin-card-hw-cpu">' . (is_numeric($cpu_cores) ? $cpu_cores . ' vCPUs' : 'vCPU count unavailable') . '</span><br>Physical RAM: <strong id="admin-host-ram-value">' . $total_ram . '</strong><br><span class="sub-muted">Kernel: ' . php_uname('r') . '</span></div>
            </div>
        </div>

        <!-- 2. Admin Shared CPU Headroom -->
        <div class="uniselv-card uniselv-gauge-card theme-mem">
            <div class="uniselv-card-header">
                <div class="uniselv-card-title-wrap">
                    <div class="uniselv-card-icon icon-mem">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                    </div>
                    <div>
                        <span class="uniselv-card-title">HOSTING CPU ALLOCATION</span>
                        <div class="uniselv-card-desc">Dynamic aggregate quota</div>
                    </div>
                </div>
                <span class="uniselv-badge badge-normal">NORMAL</span>
            </div>
            <div class="uniselv-gauge-wrap">
                <svg class="uniselv-gauge-svg" viewBox="0 0 200 200">
                    <defs>
                        <linearGradient id="gauge-grad-admin-cpu" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#8b5cf6"/>
                            <stop offset="100%" stop-color="#c084fc"/>
                        </linearGradient>
                    </defs>
                    <circle class="uniselv-gauge-ticks" fill="none" cx="100" cy="100" r="86" />
                    <circle class="uniselv-gauge-track" fill="none" cx="100" cy="100" r="76" />
                    <circle class="uniselv-gauge-arc arc-mem" id="uniselv-arc-admin-cpu" fill="none" cx="100" cy="100" r="76" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 100 100)" />
                    <g class="uniselv-gauge-thumb-rot" id="uniselv-thumb-rot-admin-cpu" style="opacity:0; transform: rotate(0deg);">
                        <circle cx="100" cy="24" r="5" fill="#8b5cf6"/>
                    </g>
                </svg>
                <div class="uniselv-particles"><span class="particle p-1"></span><span class="particle p-2"></span><span class="particle p-3"></span></div>
                <div class="uniselv-liquid-circle">
                    <div class="uniselv-wave-container" id="uniselv-wave-admin-cpu" style="height: 0%;">
                        <div class="uniselv-wave wave-back"></div>
                        <div class="uniselv-wave wave-front"></div>
                    </div>
                    <div class="uniselv-gauge-center">
                        <span class="uniselv-metric-big" id="admin-card-cpu-headroom">' . (is_numeric($customer_cpu) && is_numeric($cpu_cores) && $cpu_cores > 0 ? rtrim(rtrim(number_format($customer_cpu / 100, 2, '.', ''), '0'), '.') . ' / ' . $cpu_cores : '—') . '</span>
                        <span class="uniselv-metric-core">vCPU equivalent</span>
                    </div>
                </div>
            </div>
            <div class="uniselv-card-footer">
                <div class="uniselv-sparkline-wrap" id="admin-sparkline-cpu" aria-hidden="true" title="Dynamic customer quota headroom">
                    <svg class="uniselv-sparkline-svg" viewBox="0 0 100 40">
                        <defs><linearGradient id="spark-grad-admin-cpu" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.35"/><stop offset="100%" stop-color="#8b5cf6" stop-opacity="0.0"/></linearGradient></defs>
                        <path d="M0,22 Q25,14 50,26 T100,18 L100,40 L0,40 Z" fill="url(#spark-grad-admin-cpu)"/>
                        <path d="M0,22 Q25,14 50,26 T100,18" fill="none" stroke="#8b5cf6" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                </div>
                <div class="uniselv-card-sub" id="admin-card-cpu-sub">' . (is_numeric($reserved_cpu) ? 'System reserve: ' . rtrim(rtrim(number_format($reserved_cpu / 100, 2, '.', ''), '0'), '.') . ' vCPU equivalent' : 'System reserve unavailable') . '</div>
            </div>
        </div>

        <!-- 3. Admin RAM Safety Budget -->
        <div class="uniselv-card uniselv-gauge-card theme-io">
            <div class="uniselv-card-header">
                <div class="uniselv-card-title-wrap">
                    <div class="uniselv-card-icon icon-io">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
                    </div>
                    <div>
                        <span class="uniselv-card-title">RAM SAFETY BUDGET</span>
                        <div class="uniselv-card-desc">Physical memory guard</div>
                    </div>
                </div>
                <span class="uniselv-badge badge-normal">NORMAL</span>
            </div>
            <div class="uniselv-gauge-wrap">
                <svg class="uniselv-gauge-svg" viewBox="0 0 200 200">
                    <defs>
                        <linearGradient id="gauge-grad-admin-ram" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#10b981"/>
                            <stop offset="100%" stop-color="#34d399"/>
                        </linearGradient>
                    </defs>
                    <circle class="uniselv-gauge-ticks" fill="none" cx="100" cy="100" r="86" />
                    <circle class="uniselv-gauge-track" fill="none" cx="100" cy="100" r="76" />
                    <circle class="uniselv-gauge-arc arc-io" id="uniselv-arc-admin-ram" fill="none" cx="100" cy="100" r="76" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 100 100)" />
                    <g class="uniselv-gauge-thumb-rot" id="uniselv-thumb-rot-admin-ram" style="opacity:0; transform: rotate(0deg);">
                        <circle cx="100" cy="24" r="5" fill="#10b981"/>
                    </g>
                </svg>
                <div class="uniselv-particles"><span class="particle p-1"></span><span class="particle p-2"></span><span class="particle p-3"></span></div>
                <div class="uniselv-liquid-circle">
                    <div class="uniselv-wave-container" id="uniselv-wave-admin-ram" style="height: 0%;">
                        <div class="uniselv-wave wave-back"></div>
                        <div class="uniselv-wave wave-front"></div>
                    </div>
                    <div class="uniselv-gauge-center">
                        <span class="uniselv-metric-big" id="admin-card-ram-curr">' . $golden_mem_cur . '</span>
                        <span class="uniselv-metric-core">Hosting Used</span>
                    </div>
                </div>
            </div>
                        <div class="uniselv-card-footer">
                <div class="uniselv-footer-chart">
                    <div class="uniselv-eq-bars" id="admin-eq-ram" title="Memory budget allocation">
                        <span class="eq-bar bar-1"></span>
                        <span class="eq-bar bar-2"></span>
                        <span class="eq-bar bar-3"></span>
                        <span class="eq-bar bar-4"></span>
                        <span class="eq-bar bar-5"></span>
                        <span class="eq-bar bar-6"></span>
                        <span class="eq-bar bar-7"></span>
                    </div>
                </div>
                <div class="uniselv-card-sub" id="admin-card-ram-cap">Hosting Cap: <strong>' . $golden_mem_cap . '</strong><br><span class="sub-muted">Reserve: ' . $headroom_mib . ' MiB</span></div>
            </div>
        </div>

        <!-- 4. Admin System Load -->
        <div class="uniselv-card uniselv-gauge-card theme-tasks">
            <div class="uniselv-card-header">
                <div class="uniselv-card-title-wrap">
                    <div class="uniselv-card-icon icon-tasks">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg>
                    </div>
                    <div>
                        <span class="uniselv-card-title">SYSTEM LOAD</span>
                        <div class="uniselv-card-desc">1m, 5m, 15m load average</div>
                    </div>
                </div>
                <span id="admin-load-status" class="uniselv-badge">' . __u('telemetry_waiting', $locale) . '</span>
            </div>
            <div class="uniselv-gauge-wrap">
                <svg class="uniselv-gauge-svg" viewBox="0 0 200 200">
                    <defs>
                        <linearGradient id="gauge-grad-admin-load" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#f59e0b"/>
                            <stop offset="100%" stop-color="#fbbf24"/>
                        </linearGradient>
                    </defs>
                    <circle class="uniselv-gauge-ticks" fill="none" cx="100" cy="100" r="86" />
                    <circle class="uniselv-gauge-track" fill="none" cx="100" cy="100" r="76" />
                    <circle class="uniselv-gauge-arc arc-tasks" id="uniselv-arc-admin-load" fill="none" cx="100" cy="100" r="76" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 100 100)" />
                    <g class="uniselv-gauge-thumb-rot" id="uniselv-thumb-rot-admin-load" style="opacity:0; transform: rotate(0deg);">
                        <circle cx="100" cy="24" r="5" fill="#f59e0b"/>
                    </g>
                </svg>
                <div class="uniselv-particles"><span class="particle p-1"></span><span class="particle p-2"></span><span class="particle p-3"></span></div>
                <div class="uniselv-liquid-circle">
                    <div class="uniselv-wave-container" id="uniselv-wave-admin-load" style="height: 0%;">
                        <div class="uniselv-wave wave-back"></div>
                        <div class="uniselv-wave wave-front"></div>
                    </div>
                    <div class="uniselv-gauge-center">
                        <span class="uniselv-metric-big" id="admin-card-load-1">' . $l1 . '</span>
                        <span class="uniselv-metric-core">1m Load Avg</span>
                    </div>
                </div>
            </div>
            <div class="uniselv-card-footer">
                <div class="uniselv-footer-chart">
                    <div class="uniselv-eq-bars" id="admin-eq-load" title="Real-time multi-core system load">
                        <span class="eq-bar bar-1"></span>
                        <span class="eq-bar bar-2"></span>
                        <span class="eq-bar bar-3"></span>
                        <span class="eq-bar bar-4"></span>
                        <span class="eq-bar bar-5"></span>
                        <span class="eq-bar bar-6"></span>
                        <span class="eq-bar bar-7"></span>
                    </div>
                </div>
                <div class="uniselv-card-sub" id="admin-card-load-sub"><span id="admin-card-load-sub-values">5m: ' . $l5 . ' | 15m: ' . $l15 . '</span><br><span class="' . ($load_note_state['active'] ? 'uniselv-queue-load-note is-active' : 'sub-muted') . '" id="admin-card-load-note">' . htmlspecialchars($load_note_state['active'] ? $load_note_state['note'] : 'Runnable tasks and uninterruptible waits', ENT_QUOTES, 'UTF-8') . '</span></div>
            </div>
        </div>
    </div>';

    // Top consumers
    echo '<div class="uniselv-card mb-4">
        <h5 style="margin-bottom: 14px; font-weight: 700;">Top Resource Consumers</h5>
        <p class="uniselv-sample-note">Live account telemetry. Updates automatically on Refresh Now.</p>
        <div class="uniselv-table-wrap">
            <table class="uniselv-table">
                <thead>
                    <tr>
                        <th>Account</th>
                        <th>Plan</th>
                        <th>CPU % (Core Eq.)</th>
                        <th>Allowance Used</th>
                        <th>Memory Used</th>
                        <th>Active Tasks</th>
                        <th>Throttling Events</th>
                        <th>Sample time</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody id="uniselv-top-consumers-tbody">';
    if (!empty($accounts['accounts'])) {
        $consumers = $accounts['accounts'];
        usort($consumers, function($a, $b) { return ($b['cpu_percent'] <=> $a['cpu_percent']) ?: ($b['mem_used_bytes'] <=> $a['mem_used_bytes']); });
        foreach (array_slice($consumers, 0, 5) as $acc) {
            $badge = ($acc['cpu_allowance_percent'] > 90) ? 'badge-critical' : (($acc['cpu_allowance_percent'] > 60) ? 'badge-warning' : 'badge-normal');
            $status_txt = ($acc['cpu_allowance_percent'] > 90) ? 'CRITICAL' : (($acc['cpu_allowance_percent'] > 60) ? 'ELEVATED' : 'NORMAL');
            echo '<tr>
                <td><strong>' . htmlspecialchars($acc['username']) . '</strong><br><small style="color: var(--uniselv-text-muted);">' . htmlspecialchars($acc['domain']) . '</small></td>
                <td><span class="uniselv-badge badge-normal">' . htmlspecialchars(strtoupper($acc['plan_name'])) . '</span></td>
                <td>' . $acc['cpu_percent'] . '%</td>
                <td><span class="uniselv-badge ' . $badge . '">' . $acc['cpu_allowance_percent'] . '% (' . $status_txt . ')</span></td>
                <td>' . $acc['mem_formatted'] . '</td>
                <td>' . $acc['tasks_current'] . ' / ' . $acc['tasks_max'] . '</td>
                <td>' . $acc['throttled_events'] . '</td>
                <td>' . (!empty($acc['last_sample_epoch']) ? date('j M H:i:s T', (int)$acc['last_sample_epoch']) : 'Unavailable') . '</td>
                <td>
                    <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.openOverrideModal(\'' . htmlspecialchars($acc['username']) . '\', \'' . htmlspecialchars($acc['plan_name']) . '\')">Grant Boost</button>
                </td>
            </tr>';
        }
    }
    echo '      </tbody>
            </table>
        </div>
    </div>';
    echo '</div>'; // End Tab 1

    // TAB 2: ALL ACCOUNTS
    echo '<div id="tab-accounts" class="uniselv-tab-content">
        <div class="uniselv-card mb-4">
            <div style="margin-bottom: 16px; display: flex; gap: 12px; align-items: center;">
                <input type="text" id="uniselv-account-search" placeholder="Search accounts by username or domain..." class="uniselv-form-input" style="width: 340px; max-width: 100%;">
            </div>
            <div class="uniselv-table-wrap" style="box-shadow: none; margin-bottom: 0;">
                <table class="uniselv-table">
                    <thead>
                        <tr>
                            <th>User</th>
                            <th>Domain</th>
                            <th>Plan</th>
                            <th>CPU %</th>
                            <th>Allowance %</th>
                            <th>Memory Used</th>
                            <th>Tasks</th>
                            <th>Throttling</th>
                            <th>OOM Kills</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>';
    if (!empty($accounts['accounts'])) {
        foreach ($accounts['accounts'] as $acc) {
            $badge = ($acc['cpu_allowance_percent'] > 90) ? 'badge-critical' : (($acc['cpu_allowance_percent'] > 60) ? 'badge-warning' : 'badge-normal');
            echo '<tr class="uniselv-account-row" data-user="' . htmlspecialchars($acc['username']) . '" data-domain="' . htmlspecialchars($acc['domain']) . '">
                <td><strong>' . htmlspecialchars($acc['username']) . '</strong></td>
                <td>' . htmlspecialchars($acc['domain']) . '</td>
                <td><span class="uniselv-badge badge-normal">' . htmlspecialchars(strtoupper($acc['plan_name'])) . '</span></td>
                <td>' . $acc['cpu_percent'] . '%</td>
                <td><span class="uniselv-badge ' . $badge . '">' . $acc['cpu_allowance_percent'] . '%</span></td>
                <td>' . $acc['mem_formatted'] . '</td>
                <td>' . $acc['tasks_current'] . '</td>
                <td>' . $acc['throttled_events'] . '</td>
                <td>' . ($acc['oom_events'] > 0 ? '<span class="uniselv-badge badge-critical">' . $acc['oom_events'] . ' OOM</span>' : '0') . '</td>
                <td>
                    <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.openOverrideModal(\'' . htmlspecialchars($acc['username']) . '\', \'' . htmlspecialchars($acc['plan_name']) . '\')">Boost</button>
                    <button class="uniselv-btn btn-outline btn-sm" style="margin-left: 4px;" onclick="UniselvResMan.inspectUserUsage(\'' . htmlspecialchars($acc['username']) . '\')" title="Inspect Current Usage & 8 Resource Charts">Current Usage</button>
                    <button class="uniselv-btn btn-outline btn-sm" style="margin-left: 4px;" onclick="UniselvResMan.inspectUserSnapshots(\'' . htmlspecialchars($acc['username']) . '\')" title="Browse Point-in-time Forensic Snapshots">Snapshots</button>
                </td>
            </tr>';
        }
    }
    echo '      </tbody>
                </table>
            </div>
            <div id="uniselv-accounts-pagination" class="uniselv-pagination-wrap" style="margin-top: 16px;"></div>
        </div>

        <!-- Side-by-Side Management Grid in All Accounts -->
        <div class="uniselv-grid" style="grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 20px; margin-top: 24px;">
            <!-- Column 1: Grant Temporary Resource Boost -->
            <div class="uniselv-card" id="card-temporary-boost">
                <div class="uniselv-card-header" style="margin-bottom: 12px;">
                    <h5 style="margin: 0; font-weight: 700; display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-primary);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                        Grant Temporary Resource Boost
                    </h5>
                </div>
                <p style="font-size: 0.86rem; color: var(--uniselv-text-muted); margin-bottom: 14px;">Temporarily elevate an account limits for high-traffic events. The boost automatically expires and cleanly restores the original plan.</p>
                
                <div class="uniselv-form-group" style="margin-bottom: 12px;">
                    <label class="uniselv-form-label">Target Account</label>
                    <select id="quick-override-username" class="uniselv-form-input" style="width: 100%;">
                        <option value="">-- Select an account --</option>';
    if (!empty($accounts['accounts'])) {
        foreach ($accounts['accounts'] as $acc) {
            echo '<option value="' . htmlspecialchars($acc['username']) . '">' . htmlspecialchars($acc['username']) . ' (' . htmlspecialchars($acc['domain']) . ' - ' . htmlspecialchars(strtoupper($acc['plan_name'])) . ')</option>';
        }
    }
    echo '          </select>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
                    <div>
                        <label class="uniselv-form-label">Boosted Plan</label>
                        <select id="quick-override-plan" class="uniselv-form-input" style="width: 100%;">' . $native_plan_options . '</select>
                    </div>
                    <div>
                        <label class="uniselv-form-label">Duration (Minutes)</label>
                        <input type="number" id="quick-override-duration" value="60" min="5" max="1440" class="uniselv-form-input" style="width: 100%;">
                    </div>
                </div>
                <div class="uniselv-form-group" style="margin-bottom: 16px;">
                    <label class="uniselv-form-label">Reason</label>
                    <input type="text" id="quick-override-reason" value="Temporary high-traffic event" class="uniselv-form-input" style="width: 100%;">
                </div>
                <button type="button" id="btn-apply-quick-boost" class="uniselv-btn btn-primary" onclick="UniselvResMan.submitQuickOverride(this)">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg> Apply Temporary Boost
                </button>
            </div>

            <!-- Column 2: Apply Plans to All Accounts Actions -->
            <div class="uniselv-card">
                <div class="uniselv-card-header" style="margin-bottom: 12px;">
                    <h5 style="margin: 0; font-weight: 700; display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: #10b981;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                        Apply Plans to All Accounts
                    </h5>
                </div>
                <p style="font-size: 0.86rem; color: var(--uniselv-text-muted); margin-bottom: 14px;">Re-apply the plan limits of every account in one go. Use this after you change plans.</p>
                <div style="background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); border-radius: 8px; padding: 14px; margin-bottom: 16px;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 0.85rem;">
                        <span style="color: var(--uniselv-text-muted);">Total Provisioned Accounts:</span>
                        <strong>' . count(isset($accounts['accounts']) ? $accounts['accounts'] : []) . '</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 0.85rem;">
                        <span style="color: var(--uniselv-text-muted);">Accounts with Limits Applied:</span>
                        <strong>' . htmlspecialchars($sync_summary) . '</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.85rem;">
                        <span style="color: var(--uniselv-text-muted);">Active Overrides:</span>
                        <strong id="quick-overrides-count">0</strong>
                    </div>
                </div>
                <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                    <button class="uniselv-btn btn-outline" onclick="UniselvResMan.syncNativePlans()">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Bulk Sync All Plans
                    </button>
                    <button class="uniselv-btn btn-outline" onclick="UniselvResMan.switchTab(\'audit\')">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> Check Limits
                    </button>
                </div>
            </div>
        </div>
    </div>';

    // TAB: USER HISTORICAL ANALYTICS & SNAPSHOTS
    echo '<div id="tab-analytics" class="uniselv-tab-content">
        <div class="uniselv-card mb-4 uniselv-hero-header-card" style="border-left: 4px solid var(--uniselv-primary);">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
                <div>
                    <h5 style="margin: 0 0 4px 0; font-weight: 700;">Account Usage & Snapshots</h5>
                    <p style="margin: 0; font-size: 0.88rem;">Pick an account to see its usage, charts, running processes and saved snapshots.</p>
                </div>
                <div style="display: flex; gap: 10px; align-items: center;">
                    <label style="font-weight: 600; font-size: 0.88rem;">Select Account:</label>
                    <select id="admin-user-selector" class="uniselv-form-select" style="min-width: 260px; font-weight: 600; padding: 8px 12px; border-radius: 6px;" onchange="UniselvResMan.onAdminUserSelected(this.value)">';
    if (!empty($accounts['accounts'])) {
        foreach ($accounts['accounts'] as $acc) {
            echo '<option value="' . htmlspecialchars($acc['username']) . '">' . htmlspecialchars($acc['username']) . ' (' . htmlspecialchars($acc['domain']) . ' - ' . htmlspecialchars(strtoupper($acc['plan_name'])) . ')</option>';
        }
    }
    echo '          </select>
                </div>
            </div>
        </div>

        <!-- Sub-navigation: Current Usage vs Diagnostic Snapshots -->
        <div class="uniselv-cpanel-subtabs mb-4" style="border-bottom: 2px solid var(--uniselv-border); margin-bottom: 20px;">
            <button class="uniselv-cpanel-subtab active" id="admin-subtab-usage" onclick="UniselvResMan.switchAdminUserSubtab(\'usage\')">
                <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="vertical-align: middle; margin-right: 4px;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg> Current Usage
            </button>
            <button class="uniselv-cpanel-subtab" id="admin-subtab-snapshots" onclick="UniselvResMan.switchAdminUserSubtab(\'snapshots\')">
                <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="vertical-align: middle; margin-right: 4px;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg> Diagnostic Snapshots
            </button>
        </div>

        <!-- VIEW 1: CURRENT USAGE FOR SELECTED USER -->
        <div id="admin-view-usage">
            <!-- Top Toolbar: Timeframe & Time unit -->
            <div class="uniselv-card mb-4" style="padding: 16px 22px;">
                <div class="uniselv-cpanel-header" style="margin-bottom: 0; border-bottom: none; padding-bottom: 0;">
                    <div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <label for="admin-usage-timeframe" class="uniselv-form-label" style="margin: 0; font-weight: 600;">Timeframe</label>
                            <select id="admin-usage-timeframe" class="uniselv-cpanel-select" onchange="UniselvResMan.loadAdminUserUsage(this.value)">
                                <option value="today" selected>Today</option>
                                <option value="yesterday">Yesterday</option>
                                <option value="24h">Last 24 Hours</option>
                                <option value="7d">Last 7 Days</option>
                                <option value="30d">Last 30 Days</option>
                            </select>
                        </div>
                        <button class="uniselv-cpanel-btn" onclick="UniselvResMan.refreshAdminUserUsage()" title="Refresh Telemetry">
                            <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="vertical-align: middle; margin-right: 4px;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Refresh
                        </button>
                        <span style="font-size: 0.88rem; color: var(--uniselv-text-muted); font-weight: 600;">Account: <span id="admin-usage-selected-user" style="color: var(--uniselv-primary);">--</span></span>
                    </div>
                    <div style="font-size: 0.84rem; color: var(--uniselv-text-muted);">
                        Server Time: <strong>' . date('Y-m-d H:i') . '</strong>
                    </div>
                </div>
            </div>

            <!-- 1. Account Total Card -->
            <div class="uniselv-card mb-4" id="admin-account-total-card">
                <h5 style="margin-bottom: 12px; font-weight: 700; font-size: 1.05rem; color: var(--uniselv-text-main);">Account Total</h5>
                <div class="uniselv-table-wrap">
                    <table class="uniselv-table" style="margin-bottom: 0;">
                        <thead>
                            <tr style="background: var(--uniselv-bg-subtle); font-size:0.82rem; text-transform:uppercase; color: var(--uniselv-text-muted);">
                                <th>Description</th>
                                <th>Usage</th>
                                <th>Limit</th>
                                <th>Fault</th>
                            </tr>
                        </thead>
                        <tbody id="admin-account-total-tbody">
                            <tr><td colspan="4" style="text-align:center; color: var(--uniselv-text-muted); padding:20px;">Loading account totals...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- 2. 8 Interactive Charts Grid -->
            <div class="uniselv-card mb-4">
                <h5 style="margin-bottom: 16px; font-weight: 700; font-size: 1.05rem; color: var(--uniselv-text-main);">Resource Charts</h5>
                <div id="admin-usage-8charts-grid" class="uniselv-charts-8grid">
                    <div style="grid-column: 1 / -1; text-align: center; color: var(--uniselv-text-muted); padding: 40px; background: var(--uniselv-bg-card); border: 1px solid var(--uniselv-border); border-radius: 8px;">
                        Loading 8 interactive resource telemetry charts...
                    </div>
                </div>
            </div>

            <!-- 3. Usage Historical Rollup Table -->
            <div class="uniselv-card mb-4" id="admin-usage-rollup-card">
                <h5 style="margin-bottom: 12px; font-weight: 700; font-size: 1.05rem; color: var(--uniselv-text-main);">Usage</h5>
                <div class="uniselv-table-wrap">
                    <table class="uniselv-table uniselv-cpanel-usage-table" style="margin-bottom: 0;">
                        <thead>
                            <tr style="background: var(--uniselv-bg-subtle); font-size:0.8rem; text-transform:uppercase; color: var(--uniselv-text-muted);">
                                <th rowspan="2" style="vertical-align:middle;">From</th>
                                <th rowspan="2" style="vertical-align:middle;">To</th>
                                <th colspan="3" style="text-align:center; border-left: 1px solid var(--uniselv-border);">SPEED</th>
                                <th colspan="3" style="text-align:center; border-left: 1px solid var(--uniselv-border);">PMEM</th>
                                <th colspan="3" style="text-align:center; border-left: 1px solid var(--uniselv-border);">IO</th>
                                <th colspan="3" style="text-align:center; border-left: 1px solid var(--uniselv-border);">EP</th>
                                <th colspan="3" style="text-align:center; border-left: 1px solid var(--uniselv-border);">NPROC</th>
                                <th colspan="3" style="text-align:center; border-left: 1px solid var(--uniselv-border);">IOPS</th>
                            </tr>
                            <tr style="background: var(--uniselv-bg-subtle); font-size:0.75rem; color: var(--uniselv-text-muted); text-align:center;">
                                <th style="border-left: 1px solid var(--uniselv-border);">a</th><th>l</th><th>f</th>
                                <th style="border-left: 1px solid var(--uniselv-border);">a</th><th>l</th><th>f</th>
                                <th style="border-left: 1px solid var(--uniselv-border);">a</th><th>l</th><th>f</th>
                                <th style="border-left: 1px solid var(--uniselv-border);">a</th><th>l</th><th>f</th>
                                <th style="border-left: 1px solid var(--uniselv-border);">a</th><th>l</th><th>f</th>
                                <th style="border-left: 1px solid var(--uniselv-border);">a</th><th>l</th><th>f</th>
                            </tr>
                        </thead>
                        <tbody id="admin-usage-rollup-tbody">
                            <tr><td colspan="20" style="text-align:center; color: var(--uniselv-text-muted); padding:24px;">Loading hourly usage records...</td></tr>
                        </tbody>
                    </table>
                </div>
                <div id="admin-usage-rollup-pagination" class="uniselv-pagination-wrap"></div>
            </div>

            <!-- Usage by service -->
            <div class="uniselv-card mb-4" id="admin-service-usage-card">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                    <h5 style="margin:0; font-weight:700; font-size:1.05rem; color: var(--uniselv-text-main);">Usage by service</h5>
                    <button class="uniselv-cpanel-btn" onclick="UniselvResMan.loadServiceUsage(&#39;admin&#39;)" title="Refresh usage by service">Refresh</button>
                </div>
                <div id="admin-service-usage" aria-live="polite"><p class="uniselv-svc-usage-note">Select an account to see its usage by service.</p></div>
            </div>

            <!-- 4. Active Account Processes -->
            <div class="uniselv-card mb-4" id="admin-active-processes-card">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                    <h5 style="margin:0; font-weight:700; font-size:1.05rem; color: var(--uniselv-text-main);">Active Processes</h5>
                    <button class="uniselv-cpanel-btn" onclick="UniselvResMan.loadAdminUserProcesses()" title="Refresh Processes">Refresh Processes</button>
                </div>
                <div class="uniselv-table-wrap">
                    <table class="uniselv-table" style="margin-bottom:0;">
                        <thead>
                            <tr style="background: var(--uniselv-bg-subtle); font-size:0.8rem; text-transform:uppercase; color: var(--uniselv-text-muted);">
                                <th style="width:100px;">PID</th>
                                <th>CMD</th>
                                <th style="width:110px; text-align:right;">CPU</th>
                                <th style="width:110px; text-align:right;">MEM</th>
                                <th style="width:100px; text-align:right;">Actions</th>
                            </tr>
                        </thead>
                        <tbody id="admin-live-processes-tbody">
                            <tr><td colspan="5" style="text-align:center; color: var(--uniselv-text-muted); padding:24px;">Loading active processes...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- VIEW 2: SNAPSHOTS INSPECTOR -->
        <div id="admin-view-snapshots" style="display: none;">
            <div class="uniselv-card mb-4" id="admin-snapshots-section">
                <div class="uniselv-cpanel-header" style="margin-bottom: 16px;">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <h5 style="margin: 0; font-weight: 700; font-size: 1.15rem; color: var(--uniselv-text-main);">Snapshots</h5>
                        <div class="uniselv-cpanel-arrows">
                            <button class="uniselv-cpanel-btn" id="admin-snap-prev-btn" onclick="UniselvResMan.adminPrevSnapshot()" title="Previous Snapshot">&laquo;</button>
                            <button class="uniselv-cpanel-btn" id="admin-snap-next-btn" onclick="UniselvResMan.adminNextSnapshot()" title="Next Snapshot">&raquo;</button>
                        </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-text-muted);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                            <select id="admin-snap-date-select" class="uniselv-cpanel-select" onchange="UniselvResMan.onAdminSnapshotDateChange(this.value)">
                                <option value="">Loading dates...</option>
                            </select>
                        </div>
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <span style="font-size: 0.85rem; color: var(--uniselv-text-muted);">Choose snapshot:</span>
                            <select id="admin-snap-time-select" class="uniselv-cpanel-select" onchange="UniselvResMan.onAdminSnapshotTimeChange(this.value)">
                                <option value="">Loading snapshots...</option>
                            </select>
                        </div>
                        <span id="admin-snap-trigger-badge" class="uniselv-badge badge-normal" style="font-size: 0.75rem;">READY</span>
                    </div>
                </div>

                <!-- Subtabs bar: Process list / Database Queries / HTTP Queries -->
                <div class="uniselv-cpanel-subtabs">
                    <button class="uniselv-cpanel-subtab active" data-subtab="procs" onclick="UniselvResMan.setAdminSnapshotSubtab(\'procs\')">Process list</button>
                    <button class="uniselv-cpanel-subtab" data-subtab="db" onclick="UniselvResMan.setAdminSnapshotSubtab(\'db\')">Database Queries</button>
                    <button class="uniselv-cpanel-subtab" data-subtab="http" onclick="UniselvResMan.setAdminSnapshotSubtab(\'http\')">HTTP Queries</button>
                </div>

                <div id="admin-snap-content" style="padding-top: 14px;">
                    <div style="text-align: center; color: var(--uniselv-text-muted); padding: 30px;">Loading snapshot records...</div>
                </div>
            </div>
        </div>
    </div>';

    // TAB 3: AUDIT
    echo '<div id="tab-audit" class="uniselv-tab-content">
        <div class="uniselv-card mb-3">
            <h5 style="margin-bottom: 8px; font-weight: 700;">Limits Check: Saved vs Applied</h5>
            <p style="color: var(--uniselv-text-muted); font-size: 0.88rem; margin-bottom: 14px;">Checks that the plan limits saved for each account are really active on the server.</p>
            <div class="uniselv-table-wrap">
                <table class="uniselv-table">
                    <thead>
                        <tr>
                            <th>Account</th>
                            <th>Plan</th>
                            <th>Configured CPU</th>
                            <th>Effective Cgroup CPU</th>
                            <th>Configured RAM</th>
                            <th>Effective Cgroup RAM</th>
                            <th>Configured I/O (R/W, MB/s)</th>
                            <th>Effective I/O (R/W, MiB/s)</th>
                            <th>Sync Health</th>
                        </tr>
                    </thead>
                    <tbody>';
    if (!empty($audit['audit'])) {
        foreach ($audit['audit'] as $row) {
            $is_sync = $row['is_synchronized'];
            $status_badge = !empty($is_sync) ? '<span class="uniselv-badge badge-normal">IN SYNC</span>' : '<span class="uniselv-badge badge-warning">DRIFT DETECTED</span>';
            $raw_rbw = isset($row['configured_read_bw']) ? $row['configured_read_bw'] : '0M';
            $raw_wbw = isset($row['configured_write_bw']) ? $row['configured_write_bw'] : '0M';
            $cfg_r_str = is_numeric($raw_rbw) ? round($raw_rbw / 1024 / 1024) . 'M' : $raw_rbw;
            $cfg_w_str = is_numeric($raw_wbw) ? round($raw_wbw / 1024 / 1024) . 'M' : $raw_wbw;
            $cfg_io = $cfg_r_str . ' / ' . $cfg_w_str;
            $eff_rbps = isset($row['effective_rbps']) ? $row['effective_rbps'] : 'max';
            $eff_wbps = isset($row['effective_wbps']) ? $row['effective_wbps'] : 'max';
            $eff_io = (is_numeric($eff_rbps) ? round($eff_rbps / 1024 / 1024) . 'M' : $eff_rbps) . ' / ' . (is_numeric($eff_wbps) ? round($eff_wbps / 1024 / 1024) . 'M' : $eff_wbps);

            echo '<tr>
                <td><strong>' . htmlspecialchars($row['username']) . '</strong> (UID ' . $row['uid'] . ')</td>
                <td>' . htmlspecialchars(strtoupper($row['plan_name'])) . '</td>
                <td>' . $row['configured_cpuquota'] . '%</td>
                <td>' . htmlspecialchars($row['effective_cpu_max']) . '</td>
                <td>' . round($row['configured_mem_max'] / 1024 / 1024) . ' MiB</td>
                <td>' . (is_numeric($row['effective_mem_max']) ? round($row['effective_mem_max'] / 1024 / 1024) . ' MiB' : htmlspecialchars($row['effective_mem_max'])) . '</td>
                <td>' . htmlspecialchars($cfg_io) . '</td>
                <td>' . htmlspecialchars($eff_io) . '</td>
                <td>' . $status_badge . '</td>
            </tr>';
        }
    }
    echo '          </tbody>
                </table>
            </div>
        </div>';
    echo '<div class="uniselv-card mb-3"><h3>PHP Capacity per Account</h3><p>How many PHP workers each account may run right now, based on its plan and the free server memory. Idle accounts reserve nothing. This is an estimate, not a guarantee for visitors.</p><div style="overflow-x:auto"><table class="uniselv-table"><thead><tr><th>Account</th><th>PHP</th><th>Native ceiling</th><th>Private FPM ceiling</th><th>Concurrent grant</th><th>Enforcement</th><th>Reserved MiB</th><th>Lease state</th><th>Source</th></tr></thead><tbody>';
    foreach (($audit['php_runtime'] ?? []) as $runtime) {
        echo '<tr>';
        foreach (['user','version','native_max_children','managed_max_children','concurrency_grant','enforcement','reserved_mib','state','source'] as $field) {
            echo '<td>' . htmlspecialchars((string)($runtime[$field] ?? 'Unknown'), ENT_QUOTES, 'UTF-8') . '</td>';
        }
        echo '</tr>';
    }
    echo '</tbody></table></div></div></div>';

    // TAB 4: GOLDEN SHIELD GOVERNANCE & CAPACITY
    $g_state = isset($golden['state']) ? $golden['state'] : 'Not installed';
    $g_badge = ($g_state === 'Active') ? 'badge-normal' : (($g_state === 'Degraded') ? 'badge-warning' : 'badge-critical');
    $g_msg = isset($golden['message']) ? $golden['message'] : 'Golden Shield governance is ready for configuration.';
    $g_mode = isset($golden['mode']) ? strtoupper($golden['mode']) : 'AUTO';
    if (isset($golden['hardware']) && is_array($golden['hardware']) && !empty($golden['hardware']['cpu_count'])) {
        $hw = $golden['hardware'];
    } else {
        // Dynamic detection from Linux procfs if agent hardware telemetry is pending
        $detected_cpu = 0;
        $detected_ram = 0;
        $detected_swap = 0;
        if (@file_exists('/proc/cpuinfo')) {
            $cpuinfo = @file_get_contents('/proc/cpuinfo');
            if ($cpuinfo) {
                $detected_cpu = substr_count($cpuinfo, 'processor');
            }
        }
        if (@file_exists('/proc/meminfo')) {
            $meminfo = @file_get_contents('/proc/meminfo');
            if ($meminfo) {
                if (preg_match('/MemTotal:\s+(\d+)\s+kB/i', $meminfo, $m)) {
                    $detected_ram = (int)round($m[1] / 1024);
                }
                if (preg_match('/SwapTotal:\s+(\d+)\s+kB/i', $meminfo, $m)) {
                    $detected_swap = (int)round($m[1] / 1024);
                }
            }
        }
        $hw = [
            'cpu_count' => $detected_cpu > 0 ? $detected_cpu : null,
            'ram_total_mib' => $detected_ram > 0 ? $detected_ram : null,
            'swap_total_mib' => $detected_swap,
            'fingerprint' => 'telemetry-pending'
        ];
    }
    $calc = isset($golden['calculated_policy']) ? $golden['calculated_policy'] : [];
    $cfg = isset($golden['configured_policy']) ? $golden['configured_policy'] : [];
    $eff = isset($golden['effective_values']) ? $golden['effective_values'] : [];
    $outside = isset($golden['outside_processes']) ? $golden['outside_processes'] : [];

    echo '<div id="tab-goldenshield" class="uniselv-tab-content">
        <!-- Golden Shield Governance Banner Card -->
        <div class="uniselv-card mb-3" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;">
            <div>
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px;">
                    <h5 style="margin: 0; font-weight: 700;">Server Protection (Golden Shield)</h5>
                    <span class="uniselv-badge ' . $g_badge . '">' . htmlspecialchars(strtoupper($g_state)) . '</span>
                    <span class="uniselv-badge badge-outline">MODE: ' . htmlspecialchars($g_mode) . '</span>
                </div>
                <p style="margin: 0; color: var(--uniselv-text-muted); font-size: 0.88rem;">' . htmlspecialchars($g_msg) . '</p>
            </div>
            <div style="display: flex; gap: 8px;">
                ' . (($g_state === 'disabled' || $g_state === 'inactive') ? '
                <button class="uniselv-btn btn-success btn-sm" onclick="UniselvResMan.enableGoldenShield()">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg> Enable Governor
                </button>' : '
                <button class="uniselv-btn btn-danger btn-sm" onclick="UniselvResMan.disableGoldenShield()">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"/></svg> Disable Governor
                </button>') . '
                <button class="uniselv-btn btn-primary btn-sm" onclick="UniselvResMan.openGoldenModal()">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"/></svg> Reconfigure
                </button>
                <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.openRestoreBackupModal()">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Restore Backup
                </button>
                <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.verifyGoldenShield()">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> Run Verification
                </button>
            </div>
        </div>

        <!-- 4-Tier Governance Comparison Grid -->
        <div class="uniselv-grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 20px;">
            <div class="uniselv-card">
                <div class="uniselv-card-header"><span class="uniselv-card-title">1. Detected Hardware</span></div>
                <div class="uniselv-card-value">' . (!empty($hw['cpu_count']) ? htmlspecialchars($hw['cpu_count']) . ' vCPUs' : 'N/A') . '</div>
                <div class="uniselv-card-sub">
                    Visible RAM: <strong>' . (!empty($hw['ram_total_mib']) ? round($hw['ram_total_mib'] / 1024, 2) . ' GiB' : 'N/A') . '</strong><br>
                    Swap Available: ' . (isset($hw['swap_total_mib']) ? $hw['swap_total_mib'] . ' MiB' : '0 MiB') . '<br>
                    <small style="color: var(--uniselv-text-subtle);">Hash: ' . substr(isset($hw['fingerprint']) ? $hw['fingerprint'] : '', 0, 12) . '...</small>
                </div>
            </div>
            <div class="uniselv-card">
                <div class="uniselv-card-header"><span class="uniselv-card-title">2. Calculated Policy (Auto)</span></div>
                <div class="uniselv-card-value">' . (isset($calc['customerCpuPercent']) ? $calc['customerCpuPercent'] : '') . '% Hosting</div>
                <div class="uniselv-card-sub">
                    Shared System: <strong>' . (isset($calc['reservedCpuPercent']) ? $calc['reservedCpuPercent'] : '') . '%</strong><br>
                    Hosting RAM Cap: <strong>' . (isset($calc['hostingMemoryMaxMiB']) ? $calc['hostingMemoryMaxMiB'] : '') . ' MiB</strong><br>
                    Reserve Headroom: ' . (isset($calc['headroomMiB']) ? $calc['headroomMiB'] : '') . ' MiB
                </div>
            </div>
            <div class="uniselv-card">
                <div class="uniselv-card-header"><span class="uniselv-card-title">3. Configured Policy</span></div>
                <div class="uniselv-card-value">' . (isset($cfg['customerCpuPercent']) ? $cfg['customerCpuPercent'] : '') . '% Quota</div>
                <div class="uniselv-card-sub">
                    System Headroom: <strong>' . (isset($cfg['reservedCpuPercent']) ? $cfg['reservedCpuPercent'] : '') . '%</strong><br>
                    Configured Memory: <strong>' . (isset($cfg['hostingMemoryMaxMiB']) ? $cfg['hostingMemoryMaxMiB'] : '') . ' MiB</strong><br>
                    Recovery Margin: ' . (isset($cfg['recoveryMarginMiB']) ? $cfg['recoveryMarginMiB'] : '') . ' MiB
                </div>
            </div>
            <div class="uniselv-card">
                <div class="uniselv-card-header"><span class="uniselv-card-title">4. Active Kernel Limits</span></div>
                <div class="uniselv-card-value">' . (isset($eff['aggregate_cpu_max']) ? $eff['aggregate_cpu_max'] : 'n/a') . '</div>
                <div class="uniselv-card-sub">
                    Memory Max: <strong>' . (isset($eff['aggregate_mem_max']) && is_numeric($eff['aggregate_mem_max']) ? round($eff['aggregate_mem_max'] / 1024 / 1024) . ' MiB' : 'n/a') . '</strong><br>
                    Swap Max: <strong>' . (isset($eff['aggregate_swap_max']) ? $eff['aggregate_swap_max'] : '0') . ' (Blocked)</strong><br>
                    Webuzo Admin: System.slice (Protected)
                </div>
            </div>
        </div>

        <!-- Escaped Process Audit & Coverage -->
        <div class="uniselv-card mb-3">
            <h5 style="font-weight: 700; margin-bottom: 10px;">Protection Coverage Check</h5>';
    if (!empty($outside)) {
        echo '<div class="uniselv-alert-box alert-danger">
            <strong>Warning: ' . count($outside) . ' customer process(es) detected running outside golden.slice!</strong> Workloads must run strictly inside their assigned boundaries.
        </div>
        <div class="uniselv-table-wrap">
            <table class="uniselv-table">
                <thead>
                    <tr><th>PID</th><th>Executable</th><th>Current Cgroup</th></tr>
                </thead>
                <tbody>';
        foreach ($outside as $op) {
            echo '<tr>
                <td>' . $op['pid'] . '</td>
                <td><code>' . htmlspecialchars($op['exe']) . '</code></td>
                <td><code>' . htmlspecialchars($op['cgroup']) . '</code></td>
            </tr>';
        }
        echo '  </tbody>
            </table>
        </div>';
    } else {
        echo '<div class="uniselv-alert-box alert-success" style="display: flex; align-items: center; gap: 8px;">
            <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
            <span><strong>Observed Process Coverage.</strong> ' . ($g_state === 'active' ? 'No escaped customer process was observed in the latest scan. This is a point-in-time check; use Run Verification to check effective limits and services.' : 'Containment is not verified while the governor is inactive, degraded, or unavailable. Use Run Verification and inspect the reported status.') . '</span>
        </div>';
    }
    echo '</div>

        <!-- Side-by-Side 2-Column Governance & Backup Restoration Grid -->
        <div class="uniselv-grid" style="grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 20px; margin-top: 24px;">
            <!-- Column 1: Change Server Protection Limits -->
            <div class="uniselv-card" id="card-golden-reconfigure">
                <div class="uniselv-card-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <h5 style="margin: 0; font-weight: 700; display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-primary);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"/></svg>
                        Change Server Protection Limits
                    </h5>
                    <span class="uniselv-badge badge-outline">MODE: ' . htmlspecialchars($g_mode) . '</span>
                </div>
                <p style="font-size: 0.86rem; color: var(--uniselv-text-muted); margin-bottom: 14px;">Set how much CPU and memory customer sites may use in total. Manual values can lower capacity but never take the safety reserve of the system.</p>
                <div class="uniselv-form-group" style="margin-bottom: 12px;">
                    <label class="uniselv-form-label">Governance Mode</label>
                    <select id="golden-mode-select" class="uniselv-form-input" style="width: 100%;" onchange="UniselvResMan.onGoldenModeChange(this.value)">
                        <option value="AUTO" ' . ($g_mode === 'AUTO' ? 'selected' : '') . '>Auto (Hardware-Scaled 85% Hosting / 15% Headroom)</option>
                        <option value="MANUAL" ' . ($g_mode === 'MANUAL' ? 'selected' : '') . '>Advanced Manual Mode (Custom Overrides)</option>
                    </select>
                </div>
                <div id="golden-manual-fields" style="display: ' . ($g_mode === 'MANUAL' ? 'block' : 'none') . '; margin-bottom: 12px;">
                    <div style="margin-bottom: 12px;">
                        <label class="uniselv-form-label">Hosting Pool CPU Quota (%)</label>
                        <input type="number" id="golden-cpu-pct" value="' . (isset($cfg['customerCpuPercent']) ? $cfg['customerCpuPercent'] : '') . '" min="50" class="uniselv-form-input" style="width: 100%;">
                        <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">E.g. 340% for 4 vCPUs (leaving 60% shared system headroom).</small>
                    </div>
                    <div>
                        <label class="uniselv-form-label">Hosting Memory Cap (MiB)</label>
                        <input type="number" id="golden-mem-mib" value="' . (isset($cfg['hostingMemoryMaxMiB']) ? $cfg['hostingMemoryMaxMiB'] : '') . '" min="512" class="uniselv-form-input" style="width: 100%;">
                        <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">Enforces physical RAM safety boundary across all customer slices.</small>
                    </div>
                </div>
                <button class="uniselv-btn btn-primary" onclick="UniselvResMan.submitGoldenReconfigure()">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg> Save & Apply Policy
                </button>
            </div>

            <!-- Column 2: Restore a Saved Protection Setting -->
            <div class="uniselv-card" id="card-golden-restore">
                <div class="uniselv-card-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <h5 style="margin: 0; font-weight: 700; display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: #8b5cf6;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                        Restore a Saved Protection Setting
                    </h5>
                    <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.refreshBackupsList()">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Refresh List
                    </button>
                </div>
                <p style="font-size: 0.86rem; color: var(--uniselv-text-muted); margin-bottom: 14px;">Select a verified configuration checkpoint to restore with automatic rollback protection.</p>
                <div id="uniselv-backups-container" style="max-height: 240px; overflow-y: auto; margin-bottom: 16px;">
                    <div style="text-align: center; padding: 20px; color: var(--uniselv-text-muted);">Loading configuration backups...</div>
                </div>
                <button class="uniselv-btn btn-primary" onclick="UniselvResMan.submitRestoreBackup()">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Restore Selected Backup
                </button>
            </div>
        </div>
    </div>';

    // TAB: CAPACITY PLANNING & OVERSELL
    echo '<div id="tab-capacity" class="uniselv-tab-content">
        <div class="uniselv-card mb-4">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
                <div>
                    <h5 style="font-weight: 700; margin: 0 0 4px 0;"><svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-primary);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg> Server Capacity & Overselling</h5>
                    <p style="font-size: 0.88rem; color: var(--uniselv-text-muted); margin: 0;">Compares what you have sold to accounts with what the server really has, and with the busiest moments of the last 24 hours.</p>
                </div>
                <button class="uniselv-btn btn-outline" onclick="UniselvResMan.loadCapacityPlanning()">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Refresh Assessment
                </button>
            </div>

            <div id="capacity-loading" style="text-align: center; padding: 30px; color: var(--uniselv-text-muted);">Loading hardware capacity metrics...</div>
            <div id="capacity-content" style="display: none;">
                <!-- Key Metrics Grid -->
                <div class="uniselv-grid" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 20px;">
                    <div class="uniselv-card" style="background: var(--uniselv-bg-subtle);">
                        <div class="uniselv-card-title">Capacity Risk Level</div>
                        <div id="cap-risk-badge" class="uniselv-badge badge-normal" style="font-size: 1rem; margin-top: 6px;">LOW</div>
                        <div class="uniselv-card-sub" id="cap-summary-desc" style="margin-top: 6px;">Safe operating margins</div>
                    </div>
                    <div class="uniselv-card" style="background: var(--uniselv-bg-subtle);">
                        <div class="uniselv-card-title">CPU Commit Ratio</div>
                        <div id="cap-cpu-commit" class="uniselv-card-value" style="font-size: 1.4rem;">--</div>
                        <div class="uniselv-card-sub" id="cap-cpu-sold-sub">Total sold vs Physical</div>
                    </div>
                    <div class="uniselv-card" style="background: var(--uniselv-bg-subtle);">
                        <div class="uniselv-card-title">Memory Commit Ratio</div>
                        <div id="cap-mem-commit" class="uniselv-card-value" style="font-size: 1.4rem;">--</div>
                        <div class="uniselv-card-sub" id="cap-mem-sold-sub">Total sold RAM vs Physical</div>
                    </div>
                    <div class="uniselv-card" style="background: var(--uniselv-bg-subtle);">
                        <div class="uniselv-card-title">Physical Server Boundary</div>
                        <div id="cap-physical-desc" class="uniselv-card-value" style="font-size: 1.2rem;">--</div>
                        <div class="uniselv-card-sub" id="cap-golden-pool-desc">Shared Headroom Pool</div>
                    </div>
                </div>

                <!-- Observed Decoupled Peaks Card (Finding 8 / A11) -->
                <div style="background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); border-radius: 12px; padding: 20px; margin-bottom: 20px;">
                    <h6 style="font-weight: 700; color: var(--uniselv-text-main); margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-primary);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
                        Observed 24-Hour Concurrent Demand Peaks (Independent Historical Maxima)
                    </h6>
                    <p style="font-size: 0.85rem; color: var(--uniselv-text-muted); margin-bottom: 16px;">CPU and memory peaks are measured separately, each with its own time.</p>
                    <div class="uniselv-grid" style="grid-template-columns: repeat(2, 1fr); gap: 20px;">
                        <div style="background: var(--uniselv-bg-card); border: 1px solid var(--uniselv-border); border-radius: 8px; padding: 16px;">
                            <span style="font-size: 0.82rem; font-weight: 600; color: var(--uniselv-text-muted); text-transform: uppercase;">Peak Concurrent CPU Usage</span>
                            <div id="cap-peak-cpu-val" style="font-size: 1.5rem; font-weight: 700; color: var(--uniselv-primary); margin: 4px 0;">-- %</div>
                            <div id="cap-peak-cpu-time" style="font-size: 0.8rem; color: var(--uniselv-text-muted);">Timestamp: Recorded UTC</div>
                        </div>
                        <div style="background: var(--uniselv-bg-card); border: 1px solid var(--uniselv-border); border-radius: 8px; padding: 16px;">
                            <span style="font-size: 0.82rem; font-weight: 600; color: var(--uniselv-text-muted); text-transform: uppercase;">Peak Concurrent Memory Usage</span>
                            <div id="cap-peak-mem-val" style="font-size: 1.5rem; font-weight: 700; color: #059669; margin: 4px 0;">-- MiB</div>
                            <div id="cap-peak-mem-time" style="font-size: 0.8rem; color: var(--uniselv-text-muted);">Timestamp: Recorded UTC</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>';

    // TAB: SCHEDULED REPORTS
    echo '<div id="tab-reports" class="uniselv-tab-content">
        <div class="uniselv-card mb-4">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
                <div>
                    <h5 style="font-weight: 700; margin: 0 0 4px 0;"><svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-primary);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg> Automatic Reports</h5>
                    <p style="font-size: 0.88rem; color: var(--uniselv-text-muted); margin: 0;">Background daemon generates and stores periodic infrastructure reports on daily/weekly cadence.</p>
                </div>
                <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                    <select id="scheduled-report-type" class="uniselv-form-input" style="width: auto; padding: 6px 12px;">
                        <option value="daily">Daily Report</option>
                        <option value="weekly">Weekly Report</option>
                    </select>
                    <button class="uniselv-btn btn-primary" onclick="UniselvResMan.dispatchReportNow()">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg> Generate Report Now
                    </button>
                    <button class="uniselv-btn btn-outline" onclick="UniselvResMan.loadScheduledReports()">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Refresh
                    </button>
                </div>
            </div>

            <!-- Schedule Automation Configuration Card -->
            <div style="background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); border-radius: 12px; padding: 18px; margin-bottom: 20px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 10px;">
                    <h6 style="font-weight: 700; color: var(--uniselv-text-main); margin: 0; display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-primary);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                        ' . __u('schedule_automation', $locale) . '
                    </h6>
                    <span id="report-schedule-status-badge" class="uniselv-badge badge-normal">Schedule: Daily Active</span>
                </div>
                <p style="font-size: 0.85rem; color: var(--uniselv-text-muted); margin-bottom: 16px;">Reports are generated on the selected schedule and stored here.</p>
                <div class="uniselv-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; align-items: end;">
                    <div class="uniselv-form-group" style="margin-bottom: 0;">
                        <label class="uniselv-form-label">Recurrence Cadence</label>
                        <select id="report-schedule-cadence" class="uniselv-select" style="width: 100%;">
                            <option value="daily">Daily (Every 24 Hours)</option>
                            <option value="weekly">Weekly (Every 7 Days)</option>
                            <option value="disabled">Disabled (Manual Only)</option>
                        </select>
                    </div>
                    <div class="uniselv-form-group" style="margin-bottom: 0;">
                        <label class="uniselv-form-label">Next Scheduled Report</label>
                        <div id="report-schedule-next-due" style="font-weight: 600; font-size: 0.88rem; color: var(--uniselv-text-main); padding: 7px 0;">Calculating...</div>
                    </div>
                    <div style="margin-bottom: 0;">
                        <button class="uniselv-btn btn-primary" onclick="UniselvResMan.saveReportSchedule()" style="width: 100%;">
                            Save Schedule Settings
                        </button>
                    </div>
                </div>
            </div>

            <div class="uniselv-table-wrap">
                <table class="uniselv-table" id="reports-table">
                    <thead>
                        <tr>
                            <th>Report ID</th>
                            <th>Generated Time (UTC)</th>
                            <th>Period</th>
                            <th>Total Accounts</th>
                            <th>System Load</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody id="reports-table-body">
                        <tr><td colspan="7" style="text-align: center; color: var(--uniselv-text-muted); padding: 25px;">Loading scheduled reports...</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    </div>';

    // TAB: BRANDING & BILLING INTEGRATIONS
    echo '<div id="tab-integrations" class="uniselv-tab-content">
        <div class="uniselv-grid" style="grid-template-columns: repeat(auto-fit, minmax(460px, 1fr)); gap: 20px;">
            <!-- Subcard 1: Branding & Localization -->
            <div class="uniselv-card">
                <div class="uniselv-card-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <h5 style="margin: 0; font-weight: 700; display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-primary);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01"/></svg>
                        Branding & Language
                    </h5>
                </div>
                <p style="font-size: 0.86rem; color: var(--uniselv-text-muted); margin-bottom: 16px;">Customize plugin portal name, brand logo URL, primary accent color, and interface locale.</p>

                <div class="uniselv-form-group">
                    <label class="uniselv-form-label">Brand / Product Title</label>
                    <input type="text" id="brand-name-input" class="uniselv-form-input" style="max-width: 100%;" value="' . $brand_name . '">
                </div>
                <div class="uniselv-form-group">
                    <label class="uniselv-form-label">Brand Logo Image URL (Optional)</label>
                    <input type="text" id="brand-logo-input" class="uniselv-form-input" style="max-width: 100%;" placeholder="https://yourdomain.com/logo.png" value="' . $brand_logo . '">
                    <small style="color: var(--uniselv-text-muted);">Leave blank to use default UNISELV SVG icon.</small>
                </div>
                <div class="uniselv-form-group">
                    <label class="uniselv-form-label">Primary Theme Accent Color</label>
                    <div style="display: flex; gap: 10px; align-items: center;">
                        <input type="color" id="brand-color-picker" value="' . $brand_color . '" style="width: 44px; height: 38px; border-radius: 6px; border: 1px solid var(--uniselv-border); cursor: pointer;" onchange="document.getElementById(\'brand-color-input\').value = this.value">
                        <input type="text" id="brand-color-input" class="uniselv-form-input" style="max-width: 120px;" value="' . $brand_color . '" onchange="document.getElementById(\'brand-color-picker\').value = this.value">
                    </div>
                </div>
                <div class="uniselv-form-group">
                    <label class="uniselv-form-label">Support Portal Link</label>
                    <input type="text" id="brand-support-input" class="uniselv-form-input" style="max-width: 100%;" value="' . $brand_support . '">
                </div>
                <div class="uniselv-form-group">
                    <label class="uniselv-form-label">Documentation URL</label>
                    <input type="text" id="brand-docs-input" class="uniselv-form-input" style="max-width: 100%;" value="' . $brand_docs . '">
                </div>
                <div class="uniselv-form-group">
                    <label class="uniselv-form-label">Default UI Language Locale</label>
                    <select id="brand-locale-select" class="uniselv-form-input" style="max-width: 100%;">
                        <option value="en"' . ($locale === 'en' ? ' selected' : '') . '>English (Default)</option>
                        <option value="bn"' . ($locale === 'bn' ? ' selected' : '') . '>বাংলা (Bengali)</option>
                    </select>
                </div>
                <button class="uniselv-btn btn-primary" onclick="UniselvResMan.saveBrandingSettings()">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg> Save Branding & Theme
                </button>
            </div>

            <!-- Subcard 2: Package Mappings CRUD -->
            <div class="uniselv-card">
                <div class="uniselv-card-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <h5 style="margin: 0; font-weight: 700; display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: #059669;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/></svg>
                        Billing Package Links
                    </h5>
                    <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.loadPackageMappings()">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Refresh
                    </button>
                </div>
                <p style="font-size: 0.86rem; color: var(--uniselv-text-muted); margin-bottom: 16px;">Link package names from WHMCS, Blesta or another billing system to your Webuzo plans.</p>

                <!-- Mapping Table -->
                <div style="max-height: 220px; overflow-y: auto; margin-bottom: 16px;">
                    <table class="uniselv-table" style="font-size: 0.84rem;">
                        <thead>
                            <tr><th>Billing Package</th><th>Webuzo Plan</th><th>Action</th></tr>
                        </thead>
                        <tbody id="package-mappings-body">
                            <tr><td colspan="3" style="text-align: center; color: var(--uniselv-text-muted); padding: 15px;">Loading mappings...</td></tr>
                        </tbody>
                    </table>
                </div>

                <!-- Add/Edit Mapping Form -->
                <div style="background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); border-radius: 8px; padding: 14px;">
                    <h6 style="font-weight: 600; margin-bottom: 10px; font-size: 0.88rem;">Add / Update Mapping</h6>
                    <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                        <input type="text" id="map-billing-pkg" class="uniselv-form-input" placeholder="e.g. Bronze Plan" style="flex: 1; min-width: 140px;">
                        <select id="map-target-plan" class="uniselv-form-input" style="flex: 1; min-width: 130px;">' . $native_plan_options . '</select>
                        <button class="uniselv-btn btn-primary" onclick="UniselvResMan.savePackageMapping()">Save</button>
                    </div>
                </div>

                <!-- Subcard 3: External Webhook Documentation -->
                <div style="margin-top: 20px; border-top: 1px solid var(--uniselv-border); padding-top: 16px;">
                    <h6 style="font-weight: 700; color: var(--uniselv-text-main); margin-bottom: 8px;">Billing System Connection (Webhook)</h6>
                    <p style="font-size: 0.84rem; color: var(--uniselv-text-muted); margin-bottom: 8px;">External billing systems (WHMCS post-provisioning hooks, Blesta events) can synchronize user plans securely with transactional rollback:</p>
                    <div style="background: #0f172a; color: #f8fafc; padding: 12px; border-radius: 8px; font-size: 0.78rem; font-family: monospace; overflow-x: auto; margin-bottom: 8px;">
Admin session required: port 2005, subact=adapter_sync, POST form data and the current CSRF token.<br>
External integrations POST to <code>/uniselv-resman/webhook.php</code> on the Admin HTTPS port with configured Bearer/HMAC authentication.<br>
Do not use the customer port (2003). An unattended external provider route has not been validated by this release; verify it with a dedicated test account before connecting billing.
                    </div>
                </div>

            </div>
        </div>

        <!-- Subcard 4: Who Can Use Which Feature - FULL WIDTH DEDICATED CARD -->
        <div class="uniselv-card" style="margin-top: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 10px;">
                <h5 style="font-weight: 700; color: var(--uniselv-text-main); margin: 0; display: flex; align-items: center; gap: 8px;">
                    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: #6366f1;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
                    Who Can Use Which Feature
                </h5>
                <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.loadPermissions()">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Refresh Permissions
                </button>
            </div>
            <p style="font-size: 0.84rem; color: var(--uniselv-text-muted); margin-bottom: 16px;">Choose which features customers and resellers can use, for everyone or for one account.</p>

            <div class="uniselv-grid" style="grid-template-columns: repeat(auto-fit, minmax(580px, 1fr)); gap: 24px;">
                <!-- Role Baselines -->
                <div style="background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); border-radius: 8px; padding: 18px;">
                    <h6 style="font-size: 0.92rem; font-weight: 700; color: var(--uniselv-text-main); margin-bottom: 14px;">Role-Level Baselines</h6>
                    <div class="uniselv-table-wrap" style="box-shadow: none; margin-bottom: 0; overflow-x: auto;">
                        <table class="uniselv-table" style="font-size: 0.84rem; min-width: 480px;">
                            <thead><tr><th style="width: 100px;">Role</th><th>Permission</th><th style="width: 110px; text-align: center;">Granted</th><th style="width: 90px; text-align: right;">Action</th></tr></thead>
                            <tbody id="role-permissions-body"><tr><td colspan="4" style="text-align:center; color: var(--uniselv-text-muted); padding:10px;">Loading...</td></tr></tbody>
                        </table>
                    </div>
                </div>

                <!-- Account Granular Overrides -->
                <div style="background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); border-radius: 8px; padding: 18px;">
                    <h6 style="font-size: 0.92rem; font-weight: 700; color: var(--uniselv-text-main); margin-bottom: 14px;">Granular Account Overrides</h6>
                    <div style="display: flex; gap: 8px; margin-bottom: 14px; flex-wrap: wrap;">
                        <input type="text" id="perm-user-input" class="uniselv-form-input" placeholder="Username (e.g. ub1)" style="flex: 1; min-width: 130px; font-size: 0.84rem;">
                        <select id="perm-key-select" class="uniselv-form-input" style="flex: 1.5; min-width: 180px; font-size: 0.84rem;">
                            <option value="can_stop_processes">can_stop_processes</option>
                            <option value="can_export_diagnostics">can_export_diagnostics</option>
                            <option value="can_view_history">can_view_history</option>
                            <option value="platform_laravel_queue">platform_laravel_queue</option>
                            <option value="platform_laravel_horizon">platform_laravel_horizon</option>
                            <option value="platform_laravel_reverb">platform_laravel_reverb</option>
                            <option value="platform_laravel_scheduler">platform_laravel_scheduler</option>
                            <option value="platform_supervisor">platform_supervisor</option>
                            <option value="platform_chrome">platform_chrome</option>
                            <option value="platform_warp">platform_warp</option>
                        </select>
                        <select id="perm-grant-select" class="uniselv-form-input" style="width: 110px; font-size: 0.84rem;">
                            <option value="1">Allow</option>
                            <option value="0">Deny</option>
                        </select>
                        <button class="uniselv-btn btn-primary btn-sm" onclick="UniselvResMan.saveAccountPermission()">Apply Override</button>
                    </div>
                    <div class="uniselv-table-wrap" style="box-shadow: none; margin-bottom: 0; overflow-x: auto;">
                        <table class="uniselv-table" style="font-size: 0.84rem; min-width: 520px;">
                            <thead><tr><th style="width: 110px;">Account</th><th>Permission</th><th style="width: 110px; text-align: center;">Status</th><th style="width: 100px; text-align: right;">Updated By</th></tr></thead>
                            <tbody id="account-permissions-body"><tr><td colspan="4" style="text-align:center; color: var(--uniselv-text-muted); padding:10px;">No overrides configured.</td></tr></tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>

        <div class="uniselv-card mb-4" id="uniselv-feature-matrix-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
                <h5 style="font-weight:700;margin:0;">Customer Feature Switches</h5>
                <button class="uniselv-btn btn-outline btn-sm" type="button" onclick="UniselvResMan.loadFeatureMatrix()">Refresh</button>
            </div>
            <p style="font-size:0.84rem;color:var(--uniselv-text-muted);margin:0 0 12px;">A feature works only when you allow it <strong>and</strong> the customer switches it on in their panel. Click a cell to allow or block that feature for that account.</p>
            <div class="uniselv-fm-legend"><span><i class="uniselv-fm-dot is-on"></i> On</span><span><i class="uniselv-fm-dot is-waiting"></i> Allowed, customer has it off</span><span><i class="uniselv-fm-dot is-blocked"></i> Not allowed</span></div>
            <div id="uniselv-feature-matrix-body">Open this tab to load the table.</div>
        </div>
    </div>';

    // TAB: ADMINISTRATIVE AUDIT LOG
    echo '<div id="tab-auditlog" class="uniselv-tab-content">
        <div class="uniselv-card mb-4">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
                <div>
                    <h5 style="font-weight: 700; margin: 0 0 4px 0;"><svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-primary);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> Admin Activity History</h5>
                    <p style="font-size: 0.88rem; color: var(--uniselv-text-muted); margin: 0;">Every admin change (boosts, plan and policy changes, rollbacks) in one searchable list.</p>
                </div>
                <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                    <input type="text" id="audit-search-input" class="uniselv-form-input" placeholder="Search actor, action, account..." style="width: 220px;" onkeyup="if(event.key===\'Enter\') UniselvResMan.loadAuditLogs()">
                    <select id="audit-action-filter" class="uniselv-form-input" style="width: auto;" onchange="UniselvResMan.loadAuditLogs()">
                        <option value="">All Actions</option>
                        <option value="set_override">set_override</option>
                        <option value="cancel_override">cancel_override</option>
                        <option value="save_native_plan">save_native_plan</option>
                        <option value="save_package_mapping">save_package_mapping</option>
                        <option value="adapter_sync">adapter_sync</option>
                        <option value="dispatch_report">dispatch_report</option>
                        <option value="golden_reconfigure">golden_reconfigure</option>
                        <option value="save_branding">save_branding</option>
                    </select>
                    <button class="uniselv-btn btn-primary" onclick="UniselvResMan.loadAuditLogs()">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg> Filter
                    </button>
                    <button class="uniselv-btn btn-outline" style="color: #ef4444; border-color: #fca5a5;" onclick="UniselvResMan.clearAuditLogs()" title="Clear administrative audit records">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg> Clear Log
                    </button>
                </div>
            </div>

            <div class="uniselv-table-wrap">
                <table class="uniselv-table" id="audit-log-table">
                    <thead>
                        <tr>
                            <th>Timestamp (UTC)</th>
                            <th>Actor</th>
                            <th>Action</th>
                            <th>Target</th>
                            <th>Details</th>
                        </tr>
                    </thead>
                    <tbody id="audit-log-body">
                        <tr><td colspan="5" style="text-align: center; color: var(--uniselv-text-muted); padding: 25px;">Loading administrative audit logs...</td></tr>
                    </tbody>
                </table>
            </div>
            <div id="uniselv-audit-pagination" class="uniselv-pagination-wrap"></div>
        </div>
    </div>';

    // TAB 5: HEALTH, FEATURE GOVERNANCE & RETENTION SETTINGS
    echo '<div id="tab-openswoole" class="uniselv-tab-content">
        <div class="uniselv-card mb-4" id="uniselv-openswoole-admin-card">
            <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
                <div>
                    <h5 style="margin:0 0 4px 0;">OpenSwoole (fast PHP app server)</h5>
                    <p style="margin:0;font-size:0.86rem;color: var(--uniselv-text-muted);">Turn OpenSwoole on for your PHP versions, test it, and choose how many workers each plan or account may run.</p>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button class="uniselv-btn btn-outline" id="osw-refresh-btn" onclick="UniselvResMan.loadOpenSwooleGovernance()">Refresh</button>
                    <button class="uniselv-btn btn-outline" id="osw-diag-btn" onclick="UniselvResMan.runOpenSwooleDiagnostics()">Check PHP &amp; Build Readiness</button>
                    <button class="uniselv-btn btn-outline" id="osw-enforce-now-btn" onclick="UniselvResMan.enforceOpenSwooleNow()">Apply Limits Now</button>
                    <button class="uniselv-btn btn-primary" id="osw-sync-all-btn" onclick="UniselvResMan.triggerOpenSwoolePhpAction(\'sync_all\')">Scan &amp; Enable All PHP Versions</button>
                </div>
            </div>
            <p id="uniselv-openswoole-job" role="status" aria-live="polite" style="font-size:0.86rem;color:var(--uniselv-primary);font-weight:600;margin:6px 0;"></p>
            <div id="uniselv-openswoole-admin-body" role="region" aria-live="polite">Open the OpenSwoole tab to load automation status, diagnostics, and live self-tests.</div>
        </div>
    </div>

    <div id="tab-platform" class="uniselv-tab-content">
        <div class="uniselv-card mb-4">
            <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;">
                <div>
                    <h5 style="margin:0 0 4px 0;">Apps &amp; Tools (Laravel, Chrome, Redis, WARP)</h5>
                    <p style="margin:0;font-size:0.86rem;color: var(--uniselv-text-muted);">Install build tools, give accounts access to Chrome, WARP, Laravel workers and Redis, and keep heavy programs and big log files under control.</p>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button class="uniselv-btn btn-outline" id="plt-refresh-btn" onclick="UniselvResMan.loadPlatformAdmin()">Refresh</button>
                    <button class="uniselv-btn btn-outline" id="plt-sync-btn" onclick="UniselvResMan.syncLaravelWorkersAdmin()">🔄 Auto-Detect &amp; Sync Workers</button>
                    <button class="uniselv-btn btn-outline" id="plt-scan-logs-btn" onclick="UniselvResMan.scanPlatformLogs()">Scan Logs &amp; Inodes</button>
                    <button class="uniselv-btn btn-outline" id="plt-enforce-btn" onclick="UniselvResMan.enforcePlatformRuntimes()">Apply App Limits Now</button>
                    <button class="uniselv-btn btn-primary" id="plt-export-btn" onclick="UniselvResMan.exportPlatformPolicy()">Export Policy JSON</button>
                </div>
            </div>
            <p id="uniselv-platform-job" role="status" aria-live="polite" style="font-size:0.86rem;color:var(--uniselv-primary);font-weight:600;margin:6px 0;"></p>
            <div id="uniselv-platform-admin-body" role="region" aria-live="polite">Open the Apps &amp; Tools tab to load build preflight, managed services, Redis ACL isolation, ports, logs, and migration tools.</div>
        </div>
    </div>';

    echo '<div id="tab-health" class="uniselv-tab-content">
        <div class="uniselv-card mb-4">
            <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
                <h5>PHP Versions</h5>
                <button class="uniselv-btn btn-outline" onclick="UniselvResMan.loadPhpLifecycle()">Refresh PHP Status</button>
            </div>
            <p>Every installed PHP version and whether the plugin manages it. Check a stopped service before you move a site to that version.</p>
            <div id="uniselv-php-lifecycle" class="uniselv-table-wrap" role="status" aria-live="polite">Open this section to load PHP status.</div>
        </div>
        <div class="uniselv-card mb-4">
            <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
                <div>
                    <h5 style="margin:0 0 4px 0;">OpenSwoole</h5>
                    <p style="margin:0;font-size:0.86rem;color: var(--uniselv-text-muted);">OpenSwoole settings, tests and limits are in the OpenSwoole tab.</p>
                </div>
                <button class="uniselv-btn btn-primary" onclick="UniselvResMan.switchTab(\'openswoole\')">Open OpenSwoole Console</button>
            </div>
        </div>
        <div class="uniselv-card mb-4" id="uniselv-governance-card" data-ux-advanced="1">
            <h5>PHP Auto-Management Details</h5>
            <p>The plugin checks PHP installations every minute and sets up or repairs them automatically when it is safe. These are the details for experts.</p>
            <div class="uniselv-governance-actions">
                <button class="uniselv-btn btn-outline" id="governance-refresh">Refresh Evidence</button>
                <button class="uniselv-btn btn-primary" id="governance-scan">Check PHP Now</button>
                <button class="uniselv-btn btn-outline" id="governance-recover">Recover Pending Operation</button>
                <button class="uniselv-btn btn-outline" id="governance-export">Download Report</button>
            </div>
            <p id="governance-job" role="status" aria-live="polite"></p>
            <div id="uniselv-runtime-governance">Open this section to load evidence.</div>
            <p class="uniselv-governance-note">Before uninstalling PHP, move its sites to another registered version, then use Retire Runtime below. Missing installation files block automatic retirement. Exports contain account paths; share only with your administrator.</p>
        </div>
        <!-- Side-by-Side 2-Column Storage & Health Grid -->
        <div class="uniselv-grid" style="grid-template-columns: repeat(auto-fit, minmax(460px, 1fr)); gap: 20px;">
            <!-- Card 3: Background Daemon Health & Maintenance Mode -->
            <div class="uniselv-card">
                <h5 style="font-weight: 700; margin-bottom: 12px;">Background Service Status</h5>
                <p style="font-size: 0.88rem; color: var(--uniselv-text-muted); margin-bottom: 16px;">Status of the background service of the plugin, and maintenance mode.</p>
                <div class="uniselv-grid" style="grid-template-columns: repeat(3, 1fr); margin-bottom: 16px;">
                    <div>
                        <label style="font-size: 0.85rem; color: var(--uniselv-text-muted);">Agent PID</label>
                        <div style="font-weight: 700; font-size: 1.1rem;">' . (isset($health['agent_pid']) ? $health['agent_pid'] : 'Unavailable') . '</div>
                    </div>
                    <div>
                        <label style="font-size: 0.85rem; color: var(--uniselv-text-muted);">Agent Memory (RSS)</label>
                        <div style="font-weight: 700; font-size: 1.1rem;">' . (isset($health['agent_rss_formatted']) ? $health['agent_rss_formatted'] : 'Unavailable') . '</div>
                    </div>
                    <div>
                        <label style="font-size: 0.85rem; color: var(--uniselv-text-muted);">Systemd Memory Constraint</label>
                        <div style="font-weight: 700; font-size: 1.1rem; color: var(--uniselv-success);">' . (isset($health['memory_cap_formatted']) ? htmlspecialchars($health['memory_cap_formatted']) : 'Unavailable') . '</div>
                    </div>
                </div>

                <div style="margin-top:16px;padding:14px;border:1px solid #cbd5e1;border-radius:10px;">
                    <strong>Account cgroup placement: ' . htmlspecialchars($health['cgroup_integrity']['status'] ?? 'UNAVAILABLE') . '</strong>
                    <div>Accounts checked: ' . intval($health['cgroup_integrity']['accounts_checked'] ?? 0) . ' · Native coexistence guard: ' . htmlspecialchars($health['cgroup_integrity']['native_guard'] ?? 'unavailable') . '</div>
                    <small>Checked when this page loaded. DRIFT means some accounts are not inside their limits and need a look.</small>
                    <div>' . htmlspecialchars(implode(', ', $health['cgroup_integrity']['drift_accounts'] ?? [])) . '</div>
                    <div style="margin-top:8px;"><strong>Temporary boost recovery: ' . htmlspecialchars($health['override_recovery']['status'] ?? 'UNAVAILABLE') . '</strong> · Pending: ' . htmlspecialchars(strval($health['override_recovery']['pending'] ?? 'Unavailable')) . ' · Failed restorations: ' . htmlspecialchars(strval($health['override_recovery']['failed'] ?? 'Unavailable')) . '</div>
                    <small>Failed restorations remain visible and retryable; inspect Audit Log before changing a conflicting account plan.</small>
                </div>

                <div style="display: flex; gap: 14px; align-items: center; flex-wrap: wrap; margin-top: 20px;">
                    <button class="uniselv-btn btn-outline" onclick="UniselvResMan.toggleMaintenanceMode(' . (empty($health['maintenance_mode']) ? 'true' : 'false') . ')">
                        ' . (empty($health['maintenance_mode']) ? 'Enable Maintenance Mode' : 'Disable Maintenance Mode') . '
                    </button>
                    <small style="color: var(--uniselv-text-muted);">Pauses automated telemetry changes and background events during maintenance work.</small>
                </div>
            </div>
        </div>
    </div>';

    echo '<div id="tab-settings" class="uniselv-tab-content">
        <!-- Card 1: Feature Controls & Self-Service Governance -->
        <div class="uniselv-card mb-4">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
                <div>
                    <h5 style="font-weight: 700; margin: 0 0 4px 0;"><i class="fas fa-sliders-h"></i> General Settings</h5>
                    <p style="font-size: 0.88rem; color: var(--uniselv-text-muted); margin: 0;">How often usage is measured, when snapshots are saved, when warnings show, and what customers may do themselves.</p>
                </div>
                <button class="uniselv-btn btn-primary" id="btn-save-features" onclick="UniselvResMan.saveFeatureSettings()">
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg> Save Feature Settings
                </button>
            </div>

            <div class="uniselv-grid" style="grid-template-columns: repeat(2, 1fr); gap: 20px;">
                
                <!-- Section A: Telemetry & Engine Frequency -->
                <div style="background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); border-radius: 12px; padding: 18px;">
                    <h6 style="font-weight: 700; color: var(--uniselv-text-main); margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-primary);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                        Telemetry & Sampling Engine
                    </h6>
                    
                    <div class="uniselv-switch-container">
                        <div class="uniselv-switch-text">
                            <div class="uniselv-switch-title">Telemetry Collection Engine</div>
                            <div class="uniselv-switch-desc">Continuously sample cgroups v2 metrics and account CPU/RAM usage.</div>
                        </div>
                        <label class="uniselv-switch">
                            <input type="checkbox" id="setting-telemetry-enabled" checked>
                            <span class="uniselv-slider"></span>
                        </label>
                    </div>

                    <div class="uniselv-form-group" style="margin-top: 12px;">
                        <label class="uniselv-form-label">Telemetry Sampling Frequency</label>
                        <select id="setting-telemetry-interval" class="uniselv-form-input" style="max-width: 100%;">
                            <option value="5">5 Seconds — Ultra Responsive (Default / Recommended)</option>
                            <option value="10">10 Seconds — Balanced Production</option>
                            <option value="15">15 Seconds — Low CPU Overhead</option>
                            <option value="30">30 Seconds — Minimal Headroom</option>
                        </select>
                        <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">Controls the background sampling frequency across all customer cgroup slices.</small>
                    </div>

                    <div class="uniselv-switch-container" style="margin-top: 12px; margin-bottom: 0;">
                        <div class="uniselv-switch-text">
                            <div class="uniselv-switch-title">Hourly Auto-Pruning & WAL Truncate</div>
                            <div class="uniselv-switch-desc">Automatically purge expired samples and reclaim disk space every hour.</div>
                        </div>
                        <label class="uniselv-switch">
                            <input type="checkbox" id="setting-auto-prune" checked>
                            <span class="uniselv-slider"></span>
                        </label>
                    </div>
                </div>

                <!-- Section B: Automated Forensic Diagnostics -->
                <div style="background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); border-radius: 12px; padding: 18px;">
                    <h6 style="font-weight: 700; color: var(--uniselv-text-main); margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: #8b5cf6;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                        Automated Incident Snapshots
                    </h6>

                    <div class="uniselv-switch-container">
                        <div class="uniselv-switch-text">
                            <div class="uniselv-switch-title">Capture on CPU Throttling</div>
                            <div class="uniselv-switch-desc">Save process tree and active HTTP traces when quota is exhausted.</div>
                        </div>
                        <label class="uniselv-switch">
                            <input type="checkbox" id="setting-snap-throttle" checked>
                            <span class="uniselv-slider"></span>
                        </label>
                    </div>

                    <div class="uniselv-switch-container">
                        <div class="uniselv-switch-text">
                            <div class="uniselv-switch-title">Capture on OOM (Out Of Memory) Kill</div>
                            <div class="uniselv-switch-desc">Capture forensic state when kernel terminates an account worker.</div>
                        </div>
                        <label class="uniselv-switch">
                            <input type="checkbox" id="setting-snap-oom" checked>
                            <span class="uniselv-slider"></span>
                        </label>
                    </div>

                    <div class="uniselv-switch-container">
                        <div class="uniselv-switch-text">
                            <div class="uniselv-switch-title">Capture on Task / PID Max Ceiling</div>
                            <div class="uniselv-switch-desc">Record snapshots when an account hits thread ceiling or fork limits.</div>
                        </div>
                        <label class="uniselv-switch">
                            <input type="checkbox" id="setting-snap-task" checked>
                            <span class="uniselv-slider"></span>
                        </label>
                    </div>

                    <div class="uniselv-form-group" style="margin-top: 10px; margin-bottom: 0;">
                        <label class="uniselv-form-label">Incident Snapshot Cooldown (Seconds)</label>
                        <input type="number" id="setting-snap-cooldown" min="5" max="600" class="uniselv-form-input" style="max-width: 100%;" value="60">
                        <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">Minimum interval between snapshots per tenant to guard against burst storage flood.</small>
                    </div>
                </div>

                <!-- Section C: Visual Warning Thresholds -->
                <div style="background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); border-radius: 12px; padding: 18px;">
                    <h6 style="font-weight: 700; color: var(--uniselv-text-main); margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-warning);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
                        Warning Alert Thresholds
                    </h6>
                    <p style="font-size: 0.8rem; color: var(--uniselv-text-muted); margin-bottom: 14px;">Controls when dashboard progress bars and status badges switch to ELEVATED / WARNING states.</p>

                    <div class="uniselv-form-group">
                        <label class="uniselv-form-label">CPU Warning Threshold (% of Assigned Allowance)</label>
                        <input type="number" id="setting-thresh-cpu" min="10" max="99" class="uniselv-form-input" style="max-width: 100%;" value="75">
                        <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">Default: 75%. Displays orange warning badge when exceeded.</small>
                    </div>

                    <div class="uniselv-form-group">
                        <label class="uniselv-form-label">Memory Warning Threshold (% of Assigned RAM)</label>
                        <input type="number" id="setting-thresh-mem" min="10" max="99" class="uniselv-form-input" style="max-width: 100%;" value="80">
                        <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">Default: 80%. Displays moderate pressure warning badge.</small>
                    </div>

                    <div class="uniselv-form-group">
                        <label class="uniselv-form-label">Active Tasks / PIDs Warning Threshold (% of Limit)</label>
                        <input type="number" id="setting-thresh-tasks" min="10" max="99" class="uniselv-form-input" style="max-width: 100%;" value="80">
                        <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">Default: 80%. Warns when worker threads approach ceiling.</small>
                    </div>

                    <div class="uniselv-switch-container" style="margin-top: 12px;">
                        <div class="uniselv-switch-text">
                            <div class="uniselv-switch-title">Show Throttled Queue-Load Note</div>
                            <div class="uniselv-switch-desc">Clarifies on Server Overview when high Load Avg reflects CPU-throttled account queues rather than saturated cores.</div>
                        </div>
                        <label class="uniselv-switch">
                            <input type="checkbox" id="setting-queue-load-note-enabled" checked>
                            <span class="uniselv-slider"></span>
                        </label>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px;">
                        <div class="uniselv-form-group" style="margin-bottom: 0;">
                            <label class="uniselv-form-label">Queue-Load Min 1m Load</label>
                            <input type="number" id="setting-queue-load-min-load1" min="1" max="128" step="0.5" class="uniselv-form-input" style="max-width: 100%;" value="4">
                            <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">Default: 4.0 (&gt; threshold triggers note).</small>
                        </div>
                        <div class="uniselv-form-group" style="margin-bottom: 0;">
                            <label class="uniselv-form-label">Queue-Load Max Host CPU (%)</label>
                            <input type="number" id="setting-queue-load-max-cpu" min="10" max="99" class="uniselv-form-input" style="max-width: 100%;" value="80">
                            <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">Default: 80% (&lt; threshold shows note).</small>
                        </div>
                    </div>
                </div>

                <!-- Section D: Enduser Self-Service Permissions -->
                <div style="background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); border-radius: 12px; padding: 18px;">
                    <h6 style="font-weight: 700; color: var(--uniselv-text-main); margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-success);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/></svg>
                        Enduser Self-Service Permissions
                    </h6>
                    <p style="font-size: 0.8rem; color: var(--uniselv-text-muted); margin-bottom: 14px;">Govern capabilities and troubleshooting actions available in customer control panels.</p>

                    <div class="uniselv-switch-container">
                        <div class="uniselv-switch-text">
                            <div class="uniselv-switch-title">Allow Process Termination</div>
                            <div class="uniselv-switch-desc">Tenants can safely terminate their own runaway PHP workers via PIDFD identity checks.</div>
                        </div>
                        <label class="uniselv-switch">
                            <input type="checkbox" id="setting-allow-kill" checked>
                            <span class="uniselv-slider"></span>
                        </label>
                    </div>

                    <div class="uniselv-switch-container">
                        <div class="uniselv-switch-text">
                            <div class="uniselv-switch-title">Allow Support Report Export</div>
                            <div class="uniselv-switch-desc">Tenants can download 24h JSON telemetry & incident traces for technical support.</div>
                        </div>
                        <label class="uniselv-switch">
                            <input type="checkbox" id="setting-allow-export" checked>
                            <span class="uniselv-slider"></span>
                        </label>
                    </div>

                    <div class="uniselv-switch-container" style="margin-bottom: 0;">
                        <div class="uniselv-switch-text">
                            <div class="uniselv-switch-title">Allow MySQL Query Forensics</div>
                            <div class="uniselv-switch-desc">Tenants can inspect active slow queries belonging to their database in incident snapshots.</div>
                        </div>
                        <label class="uniselv-switch">
                            <input type="checkbox" id="setting-allow-db-trace" checked>
                            <span class="uniselv-slider"></span>
                        </label>
                    </div>
                </div>

            </div>
        </div>

        <div class="uniselv-card mb-4" data-ux-card="storage">
            <!-- Card 2: Data Storage & Cleanup -->
            <div>
                <h5 style="font-weight: 700; margin-bottom: 12px;"><i class="fas fa-database"></i> Data Storage & Cleanup</h5>
                <p style="font-size: 0.88rem; color: var(--uniselv-text-muted); margin-bottom: 16px;">How many days of data to keep. Old data is removed automatically every hour, or you can clean up now.</p>
                
                <div style="background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); border-radius: 8px; padding: 16px; margin-bottom: 20px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.9rem; font-weight: 600;">
                        <span>Current Database Footprint: <strong id="storage-total-display">Loading...</strong> of <span id="storage-limit-display">100 MiB</span> storage target</span>
                        <span id="storage-used-pct" class="uniselv-badge badge-normal">0%</span>
                    </div>
                    <div class="uniselv-storage-bar-bg">
                        <div id="storage-bar-fill" class="uniselv-storage-bar-fill" style="width: 0%;"></div>
                    </div>
                    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 14px; font-size: 0.82rem; color: var(--uniselv-text-muted);">
                        <div><strong>Samples:</strong> <span id="storage-samples-count">--</span></div>
                        <div><strong>Snapshots:</strong> <span id="storage-snapshots-count">--</span></div>
                        <div><strong>Incident Events:</strong> <span id="storage-events-count">--</span></div>
                        <div><strong>Audit Logs:</strong> <span id="storage-audit-count">--</span></div>
                    </div>
                </div>

                <div class="uniselv-grid" style="grid-template-columns: repeat(2, 1fr); gap: 18px; margin-bottom: 20px;">
                    <div class="uniselv-form-group">
                        <label class="uniselv-form-label">Telemetry Samples Retention (Days)</label>
                        <input type="number" id="retention-samples" min="1" max="365" class="uniselv-form-input" value="30">
                        <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">High-resolution CPU, memory, and I/O records.</small>
                    </div>
                    <div class="uniselv-form-group">
                        <label class="uniselv-form-label">Diagnostic Snapshots Retention (Days)</label>
                        <input type="number" id="retention-snapshots" min="1" max="90" class="uniselv-form-input" value="14">
                        <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">Process hierarchy, HTTP traces, and slow SQL query snapshots.</small>
                    </div>
                    <div class="uniselv-form-group">
                        <label class="uniselv-form-label">Resource Events & Throttling Incidents (Days)</label>
                        <input type="number" id="retention-events" min="1" max="180" class="uniselv-form-input" value="30">
                        <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">CPU throttling events, OOM terminations, and task exhaustion alerts.</small>
                    </div>
                    <div class="uniselv-form-group">
                        <label class="uniselv-form-label">Audit Trail Logs Retention (Days)</label>
                        <input type="number" id="retention-audit" min="7" max="365" class="uniselv-form-input" value="90">
                        <small style="color: var(--uniselv-text-muted); display: block; margin-top: 4px;">Administrative plan mutations, overrides, and billing webhook entries.</small>
                    </div>
                </div>

                <div class="uniselv-form-group">
                    <label class="uniselv-form-label" for="retention-max-storage">Storage Warning Threshold (MiB)</label>
                    <input type="number" id="retention-max-storage" min="10" max="102400" class="uniselv-form-input" value="100">
                    <small>Usage indicator only, not a hard disk quota. Retention pruning follows the days above.</small>
                </div>
                <div style="display: flex; gap: 12px; align-items: center; margin-bottom: 10px; flex-wrap: wrap;">
                    <button id="btn-save-retention" class="uniselv-btn btn-primary" onclick="UniselvResMan.saveStorageSettings()">
                        Save Retention Policy
                    </button>
                    <button id="btn-prune-db" class="uniselv-btn btn-danger" onclick="UniselvResMan.pruneDatabaseNow()">
                        Prune & Optimize Database Now
                    </button>
                    <button id="btn-purge-snapshots" class="uniselv-btn btn-outline" style="color: #ef4444; border-color: #fca5a5;" onclick="UniselvResMan.openPurgeSnapshotsModal()">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg> Purge Snapshots...
                    </button>
                </div>
            </div>

        </div>
        <!-- Advanced Tuning: every operational number, rendered from agent metadata -->
        <div class="uniselv-card mb-4" id="uniselv-advanced-tuning-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px;">
                <div>
                    <h5 style="font-weight:700;margin:0 0 4px 0;"><i class="fas fa-cogs"></i> Advanced Tuning</h5>
                    <p style="font-size:0.88rem;color:var(--uniselv-text-muted);margin:0;">Fine-tuning for experts. Invalid values are ignored and the default is used. LIVE items apply without restarting any site. Expert items appear only in Full view.</p>
                </div>
                <button class="uniselv-btn btn-primary" onclick="UniselvResMan.saveFeatureSettings()">Save Tuning</button>
            </div>
            <div id="uniselv-advanced-tuning" class="uniselv-table-wrap">Open this section to load tuning values.</div>
        </div>
    </div>';

    // TAB 6: HELP & ABOUT (ADMIN)
    if (file_exists(__DIR__ . '/views/admin_help.php')) {
        include __DIR__ . '/views/admin_help.php';
    }

    // Temporary Override Modal
    echo '<div id="uniselv-override-modal" class="uniselv-modal-overlay" style="display: none;">
        <div class="uniselv-modal">
            <h4 style="font-weight: 700; margin-bottom: 14px;">Grant Temporary Resource Boost</h4>
            <p style="font-size: 0.88rem; color: var(--uniselv-text-muted); margin-bottom: 16px;">Temporarily boost account <strong id="override-target-display"></strong>. The boost automatically expires and cleanly restores the original plan.</p>
            <input type="hidden" id="override-username">
            <div style="margin-bottom: 14px;">
                <label style="font-weight: 600; font-size: 0.85rem; display: block; margin-bottom: 6px;">Select Boosted Plan:</label>
                <select id="override-plan" class="form-select" style="width: 100%; padding: 8px; border-radius: 6px; border: 1px solid var(--uniselv-border);">' . $native_plan_options . '</select>
            </div>
            <div style="margin-bottom: 14px;">
                <label style="font-weight: 600; font-size: 0.85rem; display: block; margin-bottom: 6px;">Duration (Minutes):</label>
                <input type="number" id="override-duration" value="60" style="width: 100%; padding: 8px; border-radius: 6px; border: 1px solid var(--uniselv-border);">
            </div>
            <div style="margin-bottom: 18px;">
                <label style="font-weight: 600; font-size: 0.85rem; display: block; margin-bottom: 6px;">Reason:</label>
                <input type="text" id="override-reason" value="Temporary high-traffic event" style="width: 100%; padding: 8px; border-radius: 6px; border: 1px solid var(--uniselv-border);">
            </div>
            <div style="display: flex; justify-content: flex-end; gap: 10px;">
                <button class="uniselv-btn btn-outline" onclick="UniselvResMan.closeModal(\'uniselv-override-modal\')">Cancel</button>
                <button class="uniselv-btn btn-primary" onclick="UniselvResMan.submitOverride()">Apply Boost</button>
            </div>
        </div>
    </div>';

    // Golden Shield Reconfigure Modal
    echo '<div id="uniselv-golden-modal" class="uniselv-modal-overlay" style="display: none;">
        <div class="uniselv-modal">
            <h4 style="font-weight: 700; margin-bottom: 14px;">Change Server Protection Limits</h4>
            <p style="font-size: 0.88rem; color: var(--uniselv-text-muted); margin-bottom: 16px;">Set how much CPU and memory customer sites may use in total. Manual values can lower capacity but never take the safety reserve of the system.</p>
            <div style="margin-bottom: 14px;">
                <label style="font-weight: 600; font-size: 0.85rem; display: block; margin-bottom: 6px;">Governance Mode:</label>
                <select id="golden-mode" class="form-select" style="width: 100%; padding: 8px; border-radius: 6px; border: 1px solid var(--uniselv-border);" onchange="UniselvResMan.onGoldenModeChange(this.value)">
                    <option value="auto" ' . ($g_mode === 'AUTO' ? 'selected' : '') . '>Auto (Hardware-Scaled 85% Hosting / 15% Headroom)</option>
                    <option value="manual" ' . ($g_mode === 'MANUAL' ? 'selected' : '') . '>Advanced Manual Mode (Custom Overrides)</option>
                </select>
            </div>
            <div id="golden-manual-fields-modal" style="display: ' . ($g_mode === 'MANUAL' ? 'block' : 'none') . ';">
                <div style="margin-bottom: 14px;">
                    <label style="font-weight: 600; font-size: 0.85rem; display: block; margin-bottom: 6px;">Hosting Pool CPU Quota (%):</label>
                    <input type="number" id="golden-cpu-pct-modal" value="' . (isset($cfg['customerCpuPercent']) ? $cfg['customerCpuPercent'] : '') . '" min="50" style="width: 100%; padding: 8px; border-radius: 6px; border: 1px solid var(--uniselv-border);">
                    <small style="color: var(--uniselv-text-muted);">E.g. 340% for 4 vCPUs (leaving 60% system headroom).</small>
                </div>
                <div style="margin-bottom: 14px;">
                    <label style="font-weight: 600; font-size: 0.85rem; display: block; margin-bottom: 6px;">Hosting Memory Cap (MiB):</label>
                    <input type="number" id="golden-mem-mib-modal" value="' . (isset($cfg['hostingMemoryMaxMiB']) ? $cfg['hostingMemoryMaxMiB'] : '') . '" min="512" style="width: 100%; padding: 8px; border-radius: 6px; border: 1px solid var(--uniselv-border);">
                </div>
            </div>
            <div style="display: flex; justify-content: flex-end; gap: 10px;">
                <button class="uniselv-btn btn-outline" onclick="UniselvResMan.closeModal(\'uniselv-golden-modal\')">Cancel</button>
                <button class="uniselv-btn btn-primary" onclick="UniselvResMan.submitGoldenReconfigure()">Save & Apply</button>
            </div>
        </div>
    </div>';

    // Golden Shield Restore Backup Modal
    echo '<div id="uniselv-restore-modal" class="uniselv-modal-overlay" style="display: none;">
        <div class="uniselv-modal" style="max-width: 600px;">
            <h4 style="font-weight: 700; margin-bottom: 8px;">Restore a Saved Protection Setting</h4>
            <p style="font-size: 0.88rem; color: var(--uniselv-text-muted); margin-bottom: 16px;">Select a verified configuration checkpoint to restore. The system validates the schema, checks path traversal safety, applies kernel memory caps and CPU quotas, and automatically creates a rollback checkpoint.</p>
            <div id="uniselv-backups-container-modal" style="max-height: 280px; overflow-y: auto; margin-bottom: 20px;">
                <div style="text-align: center; padding: 20px; color: var(--uniselv-text-muted);">Loading configuration backups...</div>
            </div>
            <div style="display: flex; justify-content: flex-end; gap: 10px;">
                <button class="uniselv-btn btn-outline" onclick="UniselvResMan.closeModal(\'uniselv-restore-modal\')">Cancel</button>
                <button class="uniselv-btn btn-primary" onclick="UniselvResMan.submitRestoreBackup()">Restore Selected Backup</button>
            </div>
        </div>
    </div>';

    echo uniselv_render_developer_footer();
    echo '</div>'; // End container
    echo '<script>UniselvResMan.init(window.location.href, true, "' . htmlspecialchars($SESS['user']) . '", "' . uniselv_csrf_token($SESS['user']) . '");</script>';
}

// ==================== ENDUSER PANEL INTEGRATION ====================

if (function_exists('add_filter')) {
    add_filter('enduser_cats_icons', 'uniselv_resman_enduser_cats_icons', 10, 1);
}
function uniselv_resman_enduser_cats_icons($icons) {
    global $globals;
    $icons['apps']['icons']['uniselv-resman'] = [
        'name' => 'Resource Usage',
        'icon' => $globals['panel_url'] . '/uniselv-resman/images/logo.png',
        'href' => $globals['index'] . 'act=uniselv-resman',
    ];
    return $icons;
}

if (function_exists('enduser_act')) {
    enduser_act('uniselv-resman', 'uniselv_resman_enduser');
}
function uniselv_resman_enduser() {
    global $globals, $SESS;

    $current_user = isset($SESS['user']) ? $SESS['user'] : '';
    if ($current_user === '') {
        http_response_code(403);
        return;
    }

    if (isset($_REQUEST['api']) && $_REQUEST['api'] === 'json') {
        header('Content-Type: application/json');
        $subact = isset($_REQUEST['subact']) ? $_REQUEST['subact'] : '';
        $params = $_POST;

        if ($subact === 'reseller_accounts') {
            // The agent checks the authenticated identity against Webuzo's
            // reseller inventory and enforces ownership on every account.
            $response = $current_user === 'root'
                ? ['error' => 'Reseller account required', 'status_code' => 403]
                : UniselvApiClient::call('get_admin_accounts', [], $current_user, true);
            if (!empty($response['status_code'])) http_response_code((int)$response['status_code']);
            echo json_encode($response);
            exit(0);
        }

        if (in_array($subact, ['stop_process', 'mark_notification', 'save_laravel_service', 'control_laravel_service', 'laravel_site_profile',
            'enduser_redis_action', 'truncate_app_log', 'sync_laravel_workers',
            'manage_laravel_scheduler_cron', 'manage_reverb_vhost_proxy', 'kill_stuck_cli_processes',
            'enduser_chrome_test', 'enduser_chrome_kill', 'enduser_warp_test', 'service_test', 'save_feature', 'wsrelay', 'tlsclient', 'openssl_mgr'])) {
            uniselv_verify_csrf($current_user);
        }

        $action_map = [
            'dashboard' => 'get_enduser_dashboard',
            'history' => 'get_enduser_history',
            'processes' => 'get_enduser_processes',
            'service_usage' => 'get_enduser_service_usage',
            'stop_process' => 'stop_enduser_process',
            'snapshots' => 'get_enduser_snapshots',
            'snapshots_index' => 'get_snapshots_index',
            'snapshot_detail' => 'get_snapshot_detail',
            'notifications' => 'get_enduser_notifications',
            'mark_notification' => 'mark_notification',
            'export_report' => 'get_enduser_support_export',
            'openswoole_status' => 'get_enduser_openswoole',
            'platform_services' => 'get_enduser_platform_services',
            'laravel_site_profile' => 'laravel_site_profile',
            'save_laravel_service' => 'save_laravel_service',
            'control_laravel_service' => 'control_laravel_service',
            'enduser_redis_action' => 'enduser_redis_action',
            'scan_app_logs' => 'scan_app_logs',
            'truncate_app_log' => 'truncate_app_log',
            'sync_laravel_workers' => 'sync_laravel_workers',
            'manage_laravel_scheduler_cron' => 'manage_laravel_scheduler_cron',
            'manage_reverb_vhost_proxy' => 'manage_reverb_vhost_proxy',
            'kill_stuck_cli_processes' => 'kill_stuck_cli_processes',
            'enduser_chrome_test' => 'enduser_chrome_test',
            'enduser_chrome_kill' => 'enduser_chrome_kill',
            'enduser_warp_test' => 'enduser_warp_test',
            'service_test' => 'enduser_service_test',
            'features' => 'get_enduser_features',
            'save_feature' => 'save_enduser_feature',
            'wsrelay' => 'enduser_wsrelay',
            'tlsclient' => 'enduser_tlsclient',
            'openssl_mgr' => 'enduser_openssl_mgr'
        ];

        if (isset($action_map[$subact])) {
            $long_ops = ['save_laravel_service', 'control_laravel_service', 'enduser_redis_action', 'sync_laravel_workers', 'manage_laravel_scheduler_cron', 'manage_reverb_vhost_proxy', 'kill_stuck_cli_processes', 'enduser_chrome_test', 'enduser_chrome_kill', 'enduser_warp_test', 'service_test', 'save_feature', 'wsrelay', 'tlsclient', 'openssl_mgr'];
            $is_long = $subact === 'laravel_site_profile' || in_array($subact, $long_ops, true);
            $ipc_timeout = $is_long ? 60 : 20;
            if ($is_long && function_exists('set_time_limit')) {
                @set_time_limit(max(60, $ipc_timeout + 15));
            }
            $resp = UniselvApiClient::call($action_map[$subact], $params, $current_user, false, $ipc_timeout);
            echo json_encode($resp);
        } else {
            echo json_encode(['error' => 'Unknown enduser subaction']);
        }
        exit(0);
    }

    if (function_exists('theme_for_act')) {
        theme_for_act('uniselv_resman_enduser_theme', 'uniselv-resman');
    }
}

function uniselv_resman_enduser_theme() {
    global $globals, $SESS;

    $current_user = isset($SESS['user']) ? $SESS['user'] : '';
    $reseller_accounts = !empty($SESS['is_reseller']) && $current_user !== 'root'
        ? UniselvApiClient::call('get_admin_accounts', [], $current_user, true)
        : [];
    $dash = UniselvApiClient::call('get_enduser_dashboard', [], $current_user, false);
    $procs = UniselvApiClient::call('get_enduser_processes', [], $current_user, false);
    $notifs = UniselvApiClient::call('get_enduser_notifications', [], $current_user, false);
    $snaps = UniselvApiClient::call('get_enduser_snapshots', ['limit' => 10], $current_user, false);
    $branding = UniselvApiClient::call('get_branding_settings', [], $current_user, false);

    $locale = uniselv_brand_locale($branding);
    $brand_name = !empty($branding['brand_name']) ? htmlspecialchars($branding['brand_name']) : '';
    $brand_is_custom = $brand_name !== '' && !in_array($branding['brand_name'], ['UNISELV Resource Manager', 'UNISELV Cloud Governance'], true);
    $page_title = $locale === 'bn' ? 'রিসোর্স ব্যবহার' : 'Resource Usage';
    $brand_logo = !empty($branding['brand_logo_url']) ? uniselv_safe_brand_url($branding['brand_logo_url']) : '';
    $brand_color = !empty($branding['brand_primary_color']) && preg_match('/^#[0-9a-fA-F]{6}$/', $branding['brand_primary_color']) ? $branding['brand_primary_color'] : '#176B5B';
    $brand_support = !empty($branding['brand_support_url']) ? uniselv_safe_brand_url($branding['brand_support_url']) : 'https://uniselv.com/support';
    $brand_docs = !empty($branding['brand_docs_url']) ? uniselv_safe_brand_url($branding['brand_docs_url']) : '';
    if (rtrim($brand_docs, '/') === 'https://docs.uniselv.com') $brand_docs = ''; // Historical placeholder; use bundled local Help.

    $cur = isset($dash['current']) ? $dash['current'] : [];
    $limits = isset($dash['limits']) ? $dash['limits'] : [];

    $panel_url = !empty($globals['panel_url']) ? rtrim($globals['panel_url'], '/') : '';
    $i18n_dict = uniselv_get_i18n_dict();

    echo '<link rel="stylesheet" href="' . $panel_url . '/uniselv-resman/assets/style.css?v=' . filemtime(__DIR__ . '/assets/style.css') . '-1.9.3' . '">';
    echo '<link rel="stylesheet" href="' . $panel_url . '/uniselv-resman/assets/ui.css?v=' . filemtime(__DIR__ . '/assets/ui.css') . '">';
    echo '<style>.uniselv-container { --uniselv-primary: ' . $brand_color . '; }</style>';
    echo '<script>
window.UNISELV_LOCALE = ' . json_encode($locale) . ';
window.UNISELV_TRANSLATIONS = ' . json_encode($i18n_dict[$locale] ?? $i18n_dict['en']) . ';
window.UNISELV_PAGE = "enduser";
</script>';
    echo '<script src="' . $panel_url . '/uniselv-resman/assets/app.js?v=' . filemtime(__DIR__ . '/assets/app.js') . '-1.9.3' . '"></script>';
    foreach (['app-features', 'app-usage', 'app-admin', 'app-openswoole', 'app-platform', 'app-services', 'app-extras', 'app-profiles'] as $uniselv_js) {
        echo '<script src="' . $panel_url . '/uniselv-resman/assets/' . $uniselv_js . '.js?v=' . filemtime(__DIR__ . '/assets/' . $uniselv_js . '.js') . '"></script>';
    }
    echo '<script src="' . $panel_url . '/uniselv-resman/assets/ui.js?v=' . filemtime(__DIR__ . '/assets/ui.js') . '"></script>';
    echo '<script src="' . $panel_url . '/uniselv-resman/assets/i18n-bn.js?v=' . filemtime(__DIR__ . '/assets/i18n-bn.js') . '"></script>';
    echo '<script src="' . $panel_url . '/uniselv-resman/assets/ux.js?v=' . filemtime(__DIR__ . '/assets/ux.js') . '"></script>';

    echo '<div class="uniselv-container" id="uniselv-main-container">';
    echo '<script>(function(){try{var t=localStorage.getItem("uniselv_theme")||"light";document.getElementById("uniselv-main-container").setAttribute("data-theme",t);}catch(e){}})();</script>';

    // Header
    echo '<div class="uniselv-header">
        <div class="uniselv-brand">
            <div class="uniselv-logo-icon">
                ' . (!empty($brand_logo) ? '<img src="' . $brand_logo . '" alt="' . $brand_name . '" style="max-height: 38px; max-width: 38px; object-fit: contain;">' : '<svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z"/></svg>') . '
            </div>
            <div>
                ' . ($brand_is_custom ? '<div class="uniselv-brand-eyebrow">' . $brand_name . '</div>' : '') . '
                <h2 class="uniselv-brand-title">' . $page_title . '</h2>
                <p class="uniselv-brand-subtitle">Account: <strong>' . htmlspecialchars($current_user) . '</strong> (' . htmlspecialchars(isset($dash['domain']) ? $dash['domain'] : '') . ') &bull; Assigned Plan: <strong>' . htmlspecialchars(strtoupper(isset($dash['plan_name']) ? $dash['plan_name'] : 'DEFAULT')) . '</strong></p>
            </div>
        </div>
        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
            <button type="button" id="uniselv-theme-toggle" class="uniselv-theme-toggle" aria-label="Toggle Light/Dark Theme" onclick="UniselvResMan.toggleTheme()" title="Toggle Light/Dark Theme">
                <svg class="uniselv-theme-icon uniselv-theme-sun" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
                <svg class="uniselv-theme-icon uniselv-theme-moon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
                <span class="uniselv-theme-label">Theme</span>
            </button>
            <a href="' . $brand_support . '" target="_blank" class="uniselv-help-pill" style="text-decoration: none;">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z"/></svg> Support
            </a>
            <button class="uniselv-help-pill" onclick="UniselvResMan.openHelpTopic(\'quickstart\')">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> Help Guide
            </button>
            <div class="uniselv-live-badge" id="uniselv-telemetry-freshness" role="status">' . __u('telemetry_waiting', $locale) . '</div>
            <button class="uniselv-btn btn-outline" id="uniselv-export-btn" onclick="UniselvResMan.exportReport()">
                <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg> Export Support Report
            </button>
        </div>
    </div>';

    // Tabs
    echo '<div class="uniselv-tabs" role="tablist" aria-label="Resource Manager sections">
        <button type="button" class="uniselv-tab-btn active" data-tab="dashboard" id="tab-btn-dashboard">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg> ' . __u('dashboard', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="processes" id="tab-btn-processes">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg> ' . __u('current_usage', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="history" id="tab-btn-history">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg> ' . __u('historical_charts', $locale) . '
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="snapshots" id="tab-btn-snapshots">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg> ' . __u('snapshots_tab', $locale) . ' (<span id="uniselv-snaps-count-badge">' . (isset($snaps['count']) ? $snaps['count'] : 0) . '</span>)
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="notifications" id="tab-btn-notifications">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg> ' . __u('notifications_tab', $locale) . ' (<span id="uniselv-notif-count-badge">' . count(isset($notifs['events']) ? $notifs['events'] : []) . '</span>)
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="services" id="tab-btn-services">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01"/></svg> App Services &amp; Tools
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="features" id="tab-btn-features">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"/></svg> Feature Switches
        </button>
        <button type="button" class="uniselv-tab-btn" data-tab="help" id="tab-btn-help">
            <svg class="uniselv-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> ' . __u('help_about', $locale) . '
        </button>
    </div>';

    // TAB 1: DASHBOARD
    $cpu_val = isset($cur['cpu_used_percent_core']) ? $cur['cpu_used_percent_core'] : (isset($cur['cpu_percent']) ? $cur['cpu_percent'] : 0);
    $cpu_allowance = isset($cur['cpu_allowance_percent']) ? $cur['cpu_allowance_percent'] : 0;
    $cpu_quota = isset($limits['cpu_quota_percent']) ? $limits['cpu_quota_percent'] : (isset($limits['cpuquota']) ? $limits['cpuquota'] : 100);
    $cpu_badge = ($cpu_allowance > 90) ? 'badge-critical' : (($cpu_allowance > 60) ? 'badge-warning' : 'badge-normal');
    $cpu_status = ($cpu_allowance > 90) ? 'LIMIT EXCEEDED' : (($cpu_allowance > 60) ? 'ELEVATED' : 'NORMAL');

    $mem_val = isset($cur['mem_current_formatted']) ? $cur['mem_current_formatted'] : '0 B';
    $mem_pct = isset($cur['mem_percent']) ? $cur['mem_percent'] : 0;
    $mem_limit = isset($limits['mem_max_formatted']) ? $limits['mem_max_formatted'] : '1 GiB';
    $mem_badge = ($mem_pct > 90) ? 'badge-critical' : (($mem_pct > 65) ? 'badge-warning' : 'badge-normal');
    $mem_status = ($mem_pct > 90) ? 'HIGH PRESSURE' : (($mem_pct > 65) ? 'MODERATE' : 'NORMAL');

    $task_val = isset($cur['tasks_current']) ? $cur['tasks_current'] : 0;
    $task_limit = isset($limits['tasks_max']) ? $limits['tasks_max'] : (isset($limits['maxtask']) ? $limits['maxtask'] : 64);
    $task_pct = isset($cur['tasks_percent']) ? $cur['tasks_percent'] : 0;
    $io_limit_str = (!empty($limits['read_bw_formatted']) && !empty($limits['write_bw_formatted'])) ? ' | Limit: ' . $limits['read_bw_formatted'] . ' R / ' . $limits['write_bw_formatted'] . ' W' : '';
    $io_pct = isset($cur['io_percent']) ? floatval($cur['io_percent']) : 0;
    $io_badge = ($io_pct > 90) ? 'badge-critical' : (($io_pct > 65) ? 'badge-warning' : 'badge-normal');
    $io_status = ($io_pct > 90) ? 'THROTTLED' : (($io_pct > 65) ? 'ELEVATED' : 'NORMAL');

    echo '<div id="tab-dashboard" class="uniselv-tab-content active">';
    echo '<div class="uniselv-grid">
        <!-- 1. CPU Card -->
        <div class="uniselv-card uniselv-gauge-card theme-cpu" id="uniselv-card-cpu">
            <div class="uniselv-card-header">
                <div class="uniselv-card-title-wrap">
                    <div class="uniselv-card-icon icon-cpu">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none"><rect x="4" y="4" width="16" height="16" rx="2" stroke-width="2"/><rect x="9" y="9" width="6" height="6" stroke-width="2"/><path stroke-linecap="round" stroke-width="2" d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 15h3M1 9h3M1 15h3"/></svg>
                    </div>
                    <div>
                        <span class="uniselv-card-title">CPU USAGE</span>
                        <div class="uniselv-card-desc">Total processor load</div>
                    </div>
                </div>
                <span class="uniselv-badge ' . $cpu_badge . '" id="uniselv-badge-cpu">' . $cpu_status . '</span>
            </div>
            <div class="uniselv-gauge-wrap">
                <svg class="uniselv-gauge-svg" viewBox="0 0 200 200">
                    <defs>
                        <linearGradient id="gauge-grad-cpu" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#10b981"/>
                            <stop offset="100%" stop-color="#059669"/>
                        </linearGradient>
                        <filter id="glow-cpu" x="-20%" y="-20%" width="140%" height="140%">
                            <feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#10b981" flood-opacity="0.6"/>
                        </filter>
                    </defs>
                    <circle class="uniselv-gauge-ticks" fill="none" cx="100" cy="100" r="86" />
                    <circle class="uniselv-gauge-track" fill="none" cx="100" cy="100" r="76" />
                    <circle class="uniselv-gauge-arc arc-cpu" id="uniselv-arc-cpu" fill="none" cx="100" cy="100" r="76" pathLength="100" stroke-dasharray="100" stroke-dashoffset="' . (100 * (1 - min(100, max(0, $cpu_allowance)) / 100)) . '" transform="rotate(-90 100 100)" />
                    <g class="uniselv-gauge-thumb-rot" id="uniselv-thumb-rot-cpu" style="transform: rotate(' . (min(100, max(0, $cpu_allowance)) * 3.6) . 'deg);">
                        <circle cx="100" cy="24" r="5" fill="#10b981" filter="url(#glow-cpu)"/>
                    </g>
                </svg>
                <div class="uniselv-particles">
                    <span class="particle p-1"></span><span class="particle p-2"></span><span class="particle p-3"></span><span class="particle p-4"></span><span class="particle p-5"></span>
                </div>
                <div class="uniselv-liquid-circle">
                    <div class="uniselv-wave-container" id="uniselv-wave-cpu" style="height: ' . max(0, min(100, $cpu_allowance)) . '%;">
                        <div class="uniselv-wave wave-back"></div>
                        <div class="uniselv-wave wave-front"></div>
                    </div>
                    <div class="uniselv-gauge-center">
                        <span class="uniselv-metric-big" id="uniselv-val-cpu">' . $cpu_val . '%</span>
                        <span class="uniselv-metric-core" id="uniselv-core-cpu">(' . round($cpu_val / 100, 2) . ' Core)</span>
                    </div>
                </div>
            </div>
            <div class="uniselv-progress-bg" style="display:none;">
                <div class="uniselv-progress-bar bar-cpu" id="uniselv-bar-cpu" style="width: ' . min(100, $cpu_allowance) . '%;"></div>
            </div>
            <div class="uniselv-card-footer">
                <div class="uniselv-sparkline-wrap" aria-hidden="true" title="Dynamic measured history">
                    <svg class="uniselv-sparkline-svg" viewBox="0 0 100 40">
                        <defs>
                            <linearGradient id="cpu-grad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stop-color="#10b981" stop-opacity="0.35"/>
                                <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
                            </linearGradient>
                        </defs>
                        <path d="M0,25 Q25,10 50,22 T100,16 L100,40 L0,40 Z" fill="url(#cpu-grad)"/>
                        <path d="M0,25 Q25,10 50,22 T100,16" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                </div>
                <div class="uniselv-card-sub" id="uniselv-sub-cpu">Allowance: <strong>' . $cpu_allowance . '%</strong> used of ' . $cpu_quota . '% limit<br><span class="sub-muted">(100% = 1 CPU Core)</span></div>
            </div>
        </div>

        <!-- 2. Memory Card -->
        <div class="uniselv-card uniselv-gauge-card theme-mem" id="uniselv-card-mem">
            <div class="uniselv-card-header">
                <div class="uniselv-card-title-wrap">
                    <div class="uniselv-card-icon icon-mem">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4"/></svg>
                    </div>
                    <div>
                        <span class="uniselv-card-title">ACCOUNT MEMORY</span>
                        <div class="uniselv-card-desc">RAM usage (real time)</div>
                    </div>
                </div>
                <span class="uniselv-badge ' . $mem_badge . '" id="uniselv-badge-mem">' . $mem_status . '</span>
            </div>
            <div class="uniselv-gauge-wrap">
                <svg class="uniselv-gauge-svg" viewBox="0 0 200 200">
                    <defs>
                        <linearGradient id="gauge-grad-mem" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#8b5cf6"/>
                            <stop offset="100%" stop-color="#c084fc"/>
                        </linearGradient>
                        <filter id="glow-mem" x="-20%" y="-20%" width="140%" height="140%">
                            <feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#8b5cf6" flood-opacity="0.6"/>
                        </filter>
                    </defs>
                    <circle class="uniselv-gauge-ticks" fill="none" cx="100" cy="100" r="86" />
                    <circle class="uniselv-gauge-track" fill="none" cx="100" cy="100" r="76" />
                    <circle class="uniselv-gauge-arc arc-mem" id="uniselv-arc-mem" fill="none" cx="100" cy="100" r="76" pathLength="100" stroke-dasharray="100" stroke-dashoffset="' . (100 * (1 - min(100, max(0, $mem_pct)) / 100)) . '" transform="rotate(-90 100 100)" />
                    <g class="uniselv-gauge-thumb-rot" id="uniselv-thumb-rot-mem" style="transform: rotate(' . (min(100, max(0, $mem_pct)) * 3.6) . 'deg);">
                        <circle cx="100" cy="24" r="5" fill="#8b5cf6" filter="url(#glow-mem)"/>
                    </g>
                </svg>
                <div class="uniselv-particles">
                    <span class="particle p-1"></span><span class="particle p-2"></span><span class="particle p-3"></span><span class="particle p-4"></span><span class="particle p-5"></span>
                </div>
                <div class="uniselv-liquid-circle">
                    <div class="uniselv-wave-container" id="uniselv-wave-mem" style="height: ' . max(0, min(100, $mem_pct)) . '%;">
                        <div class="uniselv-wave wave-back"></div>
                        <div class="uniselv-wave wave-front"></div>
                    </div>
                    <div class="uniselv-gauge-center">
                        <span class="uniselv-metric-big" id="uniselv-val-mem">' . $mem_val . '</span>
                    </div>
                </div>
            </div>
            <div class="uniselv-progress-bg" style="display:none;">
                <div class="uniselv-progress-bar bar-mem" id="uniselv-bar-mem" style="width: ' . min(100, $mem_pct) . '%;"></div>
            </div>
            <div class="uniselv-card-footer">
                <div class="uniselv-sparkline-wrap" aria-hidden="true" title="Dynamic measured history">
                    <svg class="uniselv-sparkline-svg" viewBox="0 0 100 40">
                        <defs>
                            <linearGradient id="mem-grad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.35"/>
                                <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0.0"/>
                            </linearGradient>
                        </defs>
                        <path d="M0,22 Q25,14 50,26 T100,18 L100,40 L0,40 Z" fill="url(#mem-grad)"/>
                        <path d="M0,22 Q25,14 50,26 T100,18" fill="none" stroke="#8b5cf6" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                </div>
                <div class="uniselv-card-sub" id="uniselv-sub-mem">Limit: <strong>' . $mem_limit . '</strong><br><span class="sub-muted">(App: ' . (isset($cur['mem_anon_formatted']) ? $cur['mem_anon_formatted'] : '0 B') . ' | Cache: ' . (isset($cur['mem_file_cache_formatted']) ? $cur['mem_file_cache_formatted'] : '0 B') . ')</span></div>
            </div>
        </div>

        <!-- 3. I/O Throughput Card -->
        <div class="uniselv-card uniselv-gauge-card theme-io" id="uniselv-card-io">
            <div class="uniselv-card-header">
                <div class="uniselv-card-title-wrap">
                    <div class="uniselv-card-icon icon-io">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"/></svg>
                    </div>
                    <div>
                        <span class="uniselv-card-title">I/O THROUGHPUT</span>
                        <div class="uniselv-card-desc">Disk read/write activity</div>
                    </div>
                </div>
                <span class="uniselv-badge ' . $io_badge . '" id="uniselv-badge-io">' . $io_status . '</span>
            </div>
            <div class="uniselv-gauge-wrap">
                <svg class="uniselv-gauge-svg" viewBox="0 0 200 200">
                    <defs>
                        <linearGradient id="gauge-grad-io" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#10b981"/>
                            <stop offset="100%" stop-color="#34d399"/>
                        </linearGradient>
                        <filter id="glow-io" x="-20%" y="-20%" width="140%" height="140%">
                            <feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#10b981" flood-opacity="0.6"/>
                        </filter>
                    </defs>
                    <circle class="uniselv-gauge-ticks" fill="none" cx="100" cy="100" r="86" />
                    <circle class="uniselv-gauge-track" fill="none" cx="100" cy="100" r="76" />
                    <circle class="uniselv-gauge-arc arc-io" id="uniselv-arc-io" fill="none" cx="100" cy="100" r="76" pathLength="100" stroke-dasharray="100" stroke-dashoffset="' . (100 * (1 - min(100, max(0, $io_pct)) / 100)) . '" transform="rotate(-90 100 100)" />
                    <g class="uniselv-gauge-thumb-rot" id="uniselv-thumb-rot-io" style="transform: rotate(' . (min(100, max(0, $io_pct)) * 3.6) . 'deg);">
                        <circle cx="100" cy="24" r="5" fill="#10b981" filter="url(#glow-io)"/>
                    </g>
                </svg>
                <div class="uniselv-particles">
                    <span class="particle p-1"></span><span class="particle p-2"></span><span class="particle p-3"></span><span class="particle p-4"></span><span class="particle p-5"></span>
                </div>
                <div class="uniselv-liquid-circle">
                    <div class="uniselv-wave-container" id="uniselv-wave-io" style="height: ' . max(0, min(100, $io_pct)) . '%;">
                        <div class="uniselv-wave wave-back"></div>
                        <div class="uniselv-wave wave-front"></div>
                    </div>
                    <div class="uniselv-gauge-center">
                        <span class="uniselv-metric-big" id="uniselv-val-io">' . (isset($cur['total_bw_formatted']) ? $cur['total_bw_formatted'] : (isset($cur['read_bw_formatted']) ? $cur['read_bw_formatted'] : '0.0 MiB/s')) . '</span>
                        <span class="uniselv-metric-core" id="uniselv-unit-io">Total</span>
                    </div>
                </div>
            </div>
            <div class="uniselv-progress-bg" style="display:none;">
                <div class="uniselv-progress-bar bar-io" id="uniselv-bar-io" style="width: ' . min(100, $io_pct) . '%;"></div>
            </div>
            <div class="uniselv-card-footer">
                <div class="uniselv-footer-chart">
                    <div class="uniselv-eq-bars" id="uniselv-eq-io" title="Disk read/write activity">
                        <span class="eq-bar bar-1"></span>
                        <span class="eq-bar bar-2"></span>
                        <span class="eq-bar bar-3"></span>
                        <span class="eq-bar bar-4"></span>
                        <span class="eq-bar bar-5"></span>
                        <span class="eq-bar bar-6"></span>
                        <span class="eq-bar bar-7"></span>
                    </div>
                </div>
                <div class="uniselv-card-sub" id="uniselv-sub-io">Total<br><span class="sub-muted">Read: ' . (isset($cur['read_bw_formatted']) ? $cur['read_bw_formatted'] : '0.0 MiB/s') . ' | Write: ' . (isset($cur['write_bw_formatted']) ? $cur['write_bw_formatted'] : '0.0 MiB/s') . '<br>IOPS: ' . (isset($cur['read_iops']) ? $cur['read_iops'] : 0) . ' R / ' . (isset($cur['write_iops']) ? $cur['write_iops'] : 0) . ' W' . $io_limit_str . '</span></div>
            </div>
        </div>

        <!-- 4. Tasks Card -->
        <div class="uniselv-card uniselv-gauge-card theme-tasks" id="uniselv-card-tasks">
            <div class="uniselv-card-header">
                <div class="uniselv-card-title-wrap">
                    <div class="uniselv-card-icon icon-tasks">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                    </div>
                    <div>
                        <span class="uniselv-card-title">TASKS & THREADS</span>
                        <div class="uniselv-card-desc">Process and thread count</div>
                    </div>
                </div>
                <span class="uniselv-badge badge-normal" id="uniselv-badge-tasks">NORMAL</span>
            </div>
            <div class="uniselv-gauge-wrap">
                <svg class="uniselv-gauge-svg" viewBox="0 0 200 200">
                    <defs>
                        <linearGradient id="gauge-grad-tasks" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#f59e0b"/>
                            <stop offset="100%" stop-color="#fbbf24"/>
                        </linearGradient>
                        <filter id="glow-tasks" x="-20%" y="-20%" width="140%" height="140%">
                            <feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#f59e0b" flood-opacity="0.6"/>
                        </filter>
                    </defs>
                    <circle class="uniselv-gauge-ticks" fill="none" cx="100" cy="100" r="86" />
                    <circle class="uniselv-gauge-track" fill="none" cx="100" cy="100" r="76" />
                    <circle class="uniselv-gauge-arc arc-tasks" id="uniselv-arc-tasks" fill="none" cx="100" cy="100" r="76" pathLength="100" stroke-dasharray="100" stroke-dashoffset="' . (100 * (1 - min(100, max(0, $task_pct)) / 100)) . '" transform="rotate(-90 100 100)" />
                    <g class="uniselv-gauge-thumb-rot" id="uniselv-thumb-rot-tasks" style="transform: rotate(' . (min(100, max(0, $task_pct)) * 3.6) . 'deg);">
                        <circle cx="100" cy="24" r="5" fill="#f59e0b" filter="url(#glow-tasks)"/>
                    </g>
                </svg>
                <div class="uniselv-particles">
                    <span class="particle p-1"></span><span class="particle p-2"></span><span class="particle p-3"></span><span class="particle p-4"></span><span class="particle p-5"></span>
                </div>
                <div class="uniselv-liquid-circle">
                    <div class="uniselv-wave-container" id="uniselv-wave-tasks" style="height: ' . min(100, max(0, $task_pct)) . '%;">
                        <div class="uniselv-wave wave-back"></div>
                        <div class="uniselv-wave wave-front"></div>
                    </div>
                    <div class="uniselv-gauge-center">
                        <span class="uniselv-metric-big" id="uniselv-val-tasks">' . $task_val . '</span>
                        <span class="uniselv-metric-core" id="uniselv-max-tasks">/ ' . $task_limit . '</span>
                    </div>
                </div>
            </div>
            <div class="uniselv-progress-bg" style="display:none;">
                <div class="uniselv-progress-bar bar-tasks" id="uniselv-bar-tasks" style="width: ' . min(100, $task_pct) . '%;"></div>
            </div>
            <div class="uniselv-card-footer">
                <div class="uniselv-footer-chart">
                    <div class="uniselv-eq-bars" id="admin-eq-ram" title="Memory budget allocation">
                        <span class="eq-bar bar-1"></span>
                        <span class="eq-bar bar-2"></span>
                        <span class="eq-bar bar-3"></span>
                        <span class="eq-bar bar-4"></span>
                        <span class="eq-bar bar-5"></span>
                        <span class="eq-bar bar-6"></span>
                        <span class="eq-bar bar-7"></span>
                    </div>
                </div>
                <div class="uniselv-card-sub" id="uniselv-sub-tasks">Includes Linux process threads<br><span class="sub-muted">Limit: <strong>' . $task_limit . '</strong> max</span></div>
            </div>
        </div>
    </div>';

    echo '<div id="uniselv-enduser-dashboard-suite" class="uniselv-stack-suite-mount" style="margin-top: 24px;"></div>';

    // Summary alert if pressure
    if (($cur['cpu_throttled_events'] ?? 0) > 0 || ($cur['oom_kill_events'] ?? 0) > 0) {
        echo '<div class="uniselv-card mb-4" style="border-left: 4px solid var(--uniselv-danger); background: var(--uniselv-danger-bg); margin-top: 20px;">';
        echo '<h6 style="color: var(--uniselv-danger); font-weight: 700; margin-bottom: 4px;">Recent Resource Pressure Detected</h6>';
        echo '<p style="color: #7f1d1d; font-size: 0.9rem; margin: 0;">Your account recently hit resource ceilings ('  . ($cur['cpu_throttled_events'] ?? 0) . ' CPU throttling periods, '  . ($cur['oom_kill_events'] ?? 0) . ' OOM terminations). Review the Notifications and Snapshots tabs for diagnostic traces.</p>';
        echo '</div>';
    }

    $php_workers = isset($dash['php_workers']) ? $dash['php_workers'] : ['total_workers' => 0, 'total_busy' => 0, 'total_idle' => 0, 'by_version' => []];
    $upgrade = isset($dash['upgrade_recommendation']) ? $dash['upgrade_recommendation'] : [];
    $opt = isset($dash['optimization_guidance']) ? $dash['optimization_guidance'] : [];
    $chrome_info = isset($dash['chrome']) ? $dash['chrome'] : [];
    $chrome_ok = !empty($chrome_info['effective_allowed']);
    $chrome_running = !empty($chrome_info['running_count']) ? (int)$chrome_info['running_count'] : 0;
    $chrome_procs = isset($chrome_info['running_processes']) ? (array)$chrome_info['running_processes'] : [];
    $chrome_rss = 0.0;
    $chrome_max_age = 0;
    foreach ($chrome_procs as $cp) {
        $chrome_rss += (float)($cp['rss_mib'] ?? 0);
        if (($cp['age_sec'] ?? 0) > $chrome_max_age) {
            $chrome_max_age = (int)$cp['age_sec'];
        }
    }
    $chrome_age_formatted = $chrome_max_age > 0 ? (floor($chrome_max_age / 60) . 'm ' . ($chrome_max_age % 60) . 's') : 'Idle on-demand';
    $warp_info = isset($dash['warp']) ? $dash['warp'] : [];
    $warp_installed = !empty($warp_info['installed']);
    $warp_ok = $warp_installed && !empty($warp_info['effective_allowed']);
    $warp_connected = $warp_installed && !empty($warp_info['connected']);
    $warp_proxy_url = htmlspecialchars((string)($warp_info['proxy_url'] ?? 'socks5h://127.0.0.1:40000'), ENT_QUOTES, 'UTF-8');
    $warp_port = (int)($warp_info['proxy_port'] ?? 40000);
    $warp_tier = htmlspecialchars((string)($warp_info['account_type'] ?? 'Free WARP'), ENT_QUOTES, 'UTF-8');

    echo '<!-- PHP Workers & Optimization Guidance -->
    <div class="uniselv-grid" style="grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 20px; margin-top: 20px;">
        <!-- Column 1: PHP Pool Worker Status -->
        <div class="uniselv-card">
            <div class="uniselv-card-header" style="margin-bottom: 12px;">
                <h5 style="margin: 0; font-weight: 700; display: flex; align-items: center; gap: 8px;">
                    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-primary);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>
                    PHP Workers
                </h5>
                <span class="uniselv-badge badge-normal">' . $php_workers['total_workers'] . ' Total</span>
            </div>
            <p style="font-size: 0.86rem; color: var(--uniselv-text-muted); margin-bottom: 14px;">Active worker pools, concurrency state, and process queues running for this account.</p>
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 16px; text-align: center;">
                <div style="background: var(--uniselv-bg-subtle); padding: 10px; border-radius: 8px; border: 1px solid var(--uniselv-border);">
                    <div style="font-size: 0.8rem; color: var(--uniselv-text-muted);">Active Workers</div>
                    <div style="font-size: 1.2rem; font-weight: 700; color: var(--uniselv-text-main);">' . $php_workers['total_workers'] . '</div>
                </div>
                <div style="background: var(--uniselv-bg-subtle); padding: 10px; border-radius: 8px; border: 1px solid var(--uniselv-border);">
                    <div style="font-size: 0.8rem; color: var(--uniselv-text-muted);">Busy (Executing)</div>
                    <div style="font-size: 1.2rem; font-weight: 700; color: var(--uniselv-primary);">' . $php_workers['total_busy'] . '</div>
                </div>
                <div style="background: var(--uniselv-bg-subtle); padding: 10px; border-radius: 8px; border: 1px solid var(--uniselv-border);">
                    <div style="font-size: 0.8rem; color: var(--uniselv-text-muted);">Idle (Waiting)</div>
                    <div style="font-size: 1.2rem; font-weight: 700; color: #10b981;">' . $php_workers['total_idle'] . '</div>
                </div>
            </div>';

    if (!empty($php_workers['by_version'])) {
        echo '<div class="uniselv-table-wrap">
            <table class="uniselv-table">
                <thead><tr><th>Engine Version</th><th>Active</th><th>Busy</th><th>Idle</th><th>Queue</th></tr></thead>
                <tbody>';
        foreach ($php_workers['by_version'] as $pw) {
            echo '<tr>
                <td><strong>' . htmlspecialchars($pw['version']) . '</strong></td>
                <td>' . $pw['active'] . '</td>
                <td><span style="color:var(--uniselv-primary); font-weight:600;">' . $pw['busy'] . '</span></td>
                <td><span style="color:#10b981; font-weight:600;">' . $pw['idle'] . '</span></td>
                <td>' . $pw['queue_length'] . '</td>
            </tr>';
        }
        echo '</tbody></table></div>';
    } else {
        echo '<div style="font-size: 0.86rem; color: var(--uniselv-text-muted); text-align: center; padding: 12px;">No active PHP worker pools currently spawned. Workers scale dynamically on inbound HTTP traffic.</div>';
    }
    echo '</div>

        <!-- Column 2: Growth & Optimization Recommendations -->
        <div class="uniselv-card">
            <div class="uniselv-card-header" style="margin-bottom: 12px;">
                <h5 style="margin: 0; font-weight: 700; display: flex; align-items: center; gap: 8px;">
                    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: #10b981;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg>
                    Capacity & Optimization Guidance
                </h5>
                <span class="uniselv-badge ' . ((isset($upgrade['status']) && $upgrade['status'] === 'UPGRADE_RECOMMENDED') ? 'badge-warning' : 'badge-normal') . '">' . (isset($upgrade['status']) ? htmlspecialchars($upgrade['status']) : 'OPTIMAL') . '</span>
            </div>
            <p style="font-size: 0.86rem; color: var(--uniselv-text-muted); margin-bottom: 14px;">' . (isset($upgrade['summary']) ? htmlspecialchars($upgrade['summary']) : 'Resource profile is balanced.') . '</p>
            
            <div style="background: var(--uniselv-bg-subtle); border: 1px solid var(--uniselv-border); border-radius: 8px; padding: 14px; margin-bottom: 14px;">
                <div style="font-weight: 600; font-size: 0.85rem; color: var(--uniselv-text-main); margin-bottom: 6px;">Measured Primary Bottleneck:</div>
                <div style="font-size: 0.88rem; color: var(--uniselv-text-muted);">' . (isset($opt['primary_bottleneck']) ? htmlspecialchars($opt['primary_bottleneck']) : 'No active bottleneck detected') . '</div>
            </div>';

    if (!empty($opt['recommendations'])) {
        echo '<div style="font-size: 0.84rem; color: var(--uniselv-text-main);"><strong>Actionable Recommendations:</strong><ul style="margin: 6px 0 0 16px; padding: 0;">';
        foreach (array_slice($opt['recommendations'], 0, 3) as $rec) {
            echo '<li style="margin-bottom: 4px;">' . htmlspecialchars($rec) . '</li>';
        }
        echo '</ul></div>';
    }
    echo '</div>';

    // Column 3: Headless Chrome & Automation Telemetry Hub (U-Hub)
    echo '<div class="uniselv-card" id="uniselv-card-chrome-summary">
        <div class="uniselv-card-header" style="margin-bottom: 12px;">
            <h5 style="margin: 0; font-weight: 700; display: flex; align-items: center; gap: 8px;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="color: #0284c7;"><circle cx="12" cy="12" r="10" stroke-width="2"/><circle cx="12" cy="12" r="4" stroke-width="2"/><line x1="21.17" y1="8" x2="12" y2="8" stroke-width="2"/><line x1="3.95" y1="6.06" x2="8.54" y2="14" stroke-width="2"/><line x1="10.88" y1="21.94" x2="15.46" y2="14" stroke-width="2"/></svg>
                Chrome &amp; Automation Hub
            </h5>
            <span class="uniselv-badge ' . ($chrome_ok ? 'badge-normal' : 'badge-warning') . '" id="uniselv-badge-chrome-status">
                ' . ($chrome_ok ? 'ACTIVE &amp; PERMITTED' : 'RESTRICTED') . '
            </span>
        </div>
        <p style="font-size: 0.86rem; color: var(--uniselv-text-muted); margin-bottom: 14px;">Headless browser runtime, live task duration, and dedicated sandbox memory usage.</p>
        
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 16px; text-align: center;">
            <div style="background: var(--uniselv-bg-subtle); padding: 10px; border-radius: 8px; border: 1px solid var(--uniselv-border);">
                <div style="font-size: 0.8rem; color: var(--uniselv-text-muted);">Active Tasks</div>
                <div style="font-size: 1.2rem; font-weight: 700; color: var(--uniselv-text-main);" id="uniselv-val-chrome-procs">' . $chrome_running . '</div>
            </div>
            <div style="background: var(--uniselv-bg-subtle); padding: 10px; border-radius: 8px; border: 1px solid var(--uniselv-border);">
                <div style="font-size: 0.8rem; color: var(--uniselv-text-muted);">Chrome RAM</div>
                <div style="font-size: 1.2rem; font-weight: 700; color: #0284c7;" id="uniselv-val-chrome-rss">' . round($chrome_rss, 1) . ' MiB</div>
            </div>
            <div style="background: var(--uniselv-bg-subtle); padding: 10px; border-radius: 8px; border: 1px solid var(--uniselv-border);">
                <div style="font-size: 0.8rem; color: var(--uniselv-text-muted);">Runtime State</div>
                <div style="font-size: 0.88rem; font-weight: 700; color: ' . ($chrome_running > 0 ? '#16a34a' : '#64748b') . '; margin-top: 4px;" id="uniselv-val-chrome-state">' . ($chrome_running > 0 ? $chrome_age_formatted : 'IDLE') . '</div>
            </div>
        </div>
        
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.runEnduserChromeTest(this)" ' . ($chrome_ok ? '' : 'disabled') . '>🧪 Test Health</button>
            <button class="uniselv-btn btn-danger btn-sm" onclick="UniselvResMan.killEnduserChromeProcesses()">🧹 Free RAM</button>
            <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.switchTab(\'services\')">⚙️ Advanced Hub</button>
        </div>
        <div id="eu-chrome-test-output-dash" style="margin-top: 10px;"></div>
    </div>

    <!-- Column 4: Cloudflare WARP Local Proxy Hub -->
    <div class="uniselv-card" id="uniselv-card-warp-summary">
        <div class="uniselv-card-header" style="margin-bottom: 12px;">
            <h5 style="margin: 0; font-weight: 700; display: flex; align-items: center; gap: 8px;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="color: #f97316;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"/></svg>
                Cloudflare WARP Proxy Hub
            </h5>
            <span class="uniselv-badge ' . ($warp_ok ? 'badge-normal' : 'badge-warning') . '" id="uniselv-badge-warp-status">
                ' . ($warp_ok ? 'ACTIVE &amp; PERMITTED' : ($warp_installed ? 'RESTRICTED' : 'NOT INSTALLED')) . '
            </span>
        </div>
        <p style="font-size: 0.86rem; color: var(--uniselv-text-muted); margin-bottom: 14px;">Dedicated UID-firewalled Cloudflare WARP SOCKS5 proxy for outbound API, scraping, and headless browser requests without needing a VPS.</p>

        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 16px; text-align: center;">
            <div style="background: var(--uniselv-bg-subtle); padding: 10px; border-radius: 8px; border: 1px solid var(--uniselv-border);">
                <div style="font-size: 0.8rem; color: var(--uniselv-text-muted);">Tunnel State</div>
                <div style="font-size: 0.95rem; font-weight: 700; color: ' . ($warp_connected ? '#16a34a' : '#64748b') . '; margin-top: 2px;" id="uniselv-val-warp-conn">' . ($warp_connected ? 'CONNECTED' : ($warp_installed ? 'STANDBY' : 'OFFLINE')) . '</div>
            </div>
            <div style="background: var(--uniselv-bg-subtle); padding: 10px; border-radius: 8px; border: 1px solid var(--uniselv-border);">
                <div style="font-size: 0.8rem; color: var(--uniselv-text-muted);">SOCKS5 Port</div>
                <div style="font-size: 1.05rem; font-weight: 700; color: #ea580c; font-family: monospace;" id="uniselv-val-warp-port">127.0.0.1:' . $warp_port . '</div>
            </div>
            <div style="background: var(--uniselv-bg-subtle); padding: 10px; border-radius: 8px; border: 1px solid var(--uniselv-border);">
                <div style="font-size: 0.8rem; color: var(--uniselv-text-muted);">Account Tier</div>
                <div style="font-size: 0.88rem; font-weight: 700; color: var(--uniselv-text-main); margin-top: 4px;" id="uniselv-val-warp-tier">' . $warp_tier . '</div>
            </div>
        </div>

        <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
            <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.runEnduserWarpTest(this)" ' . ($warp_ok ? '' : 'disabled') . '>🧪 Test WARP</button>
            <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.copyToClipboard(\'' . $warp_proxy_url . '\', this, \'Copied! ✓\')" ' . ($warp_ok ? '' : 'disabled') . '>📋 Copy Proxy URL</button>
            <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.switchTab(\'services\')">⚙️ Snippets &amp; Setup</button>
        </div>
        <div id="eu-warp-test-output-dash" style="margin-top: 10px;"></div>
    </div>
    </div>';

    echo '</div>'; // End Tab 1

    // TAB 2: CURRENT USAGE (cPanel CloudLinux Parity)
    echo '<div id="tab-processes" class="uniselv-tab-content">
        <!-- Top Toolbar: Timeframe & Time unit -->
        <div class="uniselv-card mb-4" style="padding: 16px 22px;">
            <div class="uniselv-cpanel-header" style="margin-bottom: 0; border-bottom: none; padding-bottom: 0;">
                <div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <label for="uniselv-usage-timeframe" class="uniselv-form-label" style="margin: 0; font-weight: 600;">Timeframe</label>
                        <select id="uniselv-usage-timeframe" class="uniselv-cpanel-select" onchange="UniselvResMan.loadCurrentUsage(this.value)">
                            <option value="today" selected>Today</option>
                            <option value="yesterday">Yesterday</option>
                            <option value="24h">Last 24 Hours</option>
                            <option value="7d">Last 7 Days</option>
                            <option value="30d">Last 30 Days</option>
                        </select>
                    </div>
                    <button class="uniselv-cpanel-btn" onclick="UniselvResMan.refreshCurrentUsage()" title="Refresh">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="vertical-align: middle; margin-right: 4px;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Refresh
                    </button>
                </div>
                <div style="font-size: 0.84rem; color: var(--uniselv-text-muted);">
                    Server Time: <strong>' . date('Y-m-d H:i') . '</strong>
                </div>
            </div>
        </div>

        <!-- 1. Account Total Card (cPanel Parity) -->
        <div class="uniselv-card mb-4" id="uniselv-account-total-card">
            <h5 style="margin-bottom: 12px; font-weight: 700; font-size: 1.05rem; color: var(--uniselv-text-main);">Account Total</h5>
            <div class="uniselv-table-wrap">
                <table class="uniselv-table" style="margin-bottom: 0;">
                    <thead>
                        <tr style="background: var(--uniselv-bg-subtle); font-size:0.82rem; text-transform:uppercase; color: var(--uniselv-text-muted);">
                            <th>Description</th>
                            <th>Usage</th>
                            <th>Limit</th>
                            <th>Fault</th>
                        </tr>
                    </thead>
                    <tbody id="uniselv-account-total-tbody">
                        <tr><td colspan="4" style="text-align:center; color: var(--uniselv-text-muted); padding:20px;">Loading account totals...</td></tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- 2. 8 Interactive Charts Grid (cPanel Parity) -->
        <div class="uniselv-card mb-4">
            <h5 style="margin-bottom: 16px; font-weight: 700; font-size: 1.05rem; color: var(--uniselv-text-main);">Resource Charts</h5>
            <div id="uniselv-usage-8charts-grid" class="uniselv-charts-8grid">
                <div style="grid-column: 1 / -1; text-align: center; color: var(--uniselv-text-muted); padding: 40px; background: var(--uniselv-bg-card); border: 1px solid var(--uniselv-border); border-radius: 8px;">
                    Loading usage charts...
                </div>
            </div>
        </div>

        <!-- 3. Usage Historical Rollup Table (cPanel Parity) -->
        <div class="uniselv-card mb-4" id="uniselv-usage-rollup-card">
            <h5 style="margin-bottom: 12px; font-weight: 700; font-size: 1.05rem; color: var(--uniselv-text-main);">Usage</h5>
            <div class="uniselv-table-wrap">
                <table class="uniselv-table uniselv-cpanel-usage-table" style="margin-bottom: 0;">
                    <thead>
                        <tr style="background: var(--uniselv-bg-subtle); font-size:0.8rem; text-transform:uppercase; color: var(--uniselv-text-muted);">
                            <th rowspan="2" style="vertical-align:middle;">From</th>
                            <th rowspan="2" style="vertical-align:middle;">To</th>
                            <th colspan="3" style="text-align:center; border-left: 1px solid var(--uniselv-border);">SPEED</th>
                            <th colspan="3" style="text-align:center; border-left: 1px solid var(--uniselv-border);">PMEM</th>
                            <th colspan="3" style="text-align:center; border-left: 1px solid var(--uniselv-border);">IO</th>
                            <th colspan="3" style="text-align:center; border-left: 1px solid var(--uniselv-border);">EP</th>
                            <th colspan="3" style="text-align:center; border-left: 1px solid var(--uniselv-border);">NPROC</th>
                            <th colspan="3" style="text-align:center; border-left: 1px solid var(--uniselv-border);">IOPS</th>
                        </tr>
                        <tr style="background: var(--uniselv-bg-subtle); font-size:0.75rem; color: var(--uniselv-text-muted); text-align:center;">
                            <th style="border-left: 1px solid var(--uniselv-border);">a</th><th>l</th><th>f</th>
                            <th style="border-left: 1px solid var(--uniselv-border);">a</th><th>l</th><th>f</th>
                            <th style="border-left: 1px solid var(--uniselv-border);">a</th><th>l</th><th>f</th>
                            <th style="border-left: 1px solid var(--uniselv-border);">a</th><th>l</th><th>f</th>
                            <th style="border-left: 1px solid var(--uniselv-border);">a</th><th>l</th><th>f</th>
                            <th style="border-left: 1px solid var(--uniselv-border);">a</th><th>l</th><th>f</th>
                        </tr>
                    </thead>
                    <tbody id="uniselv-usage-rollup-tbody">
                        <tr><td colspan="20" style="text-align:center; color: var(--uniselv-text-muted); padding:24px;">Loading hourly usage records...</td></tr>
                    </tbody>
                </table>
            </div>
            <div id="uniselv-usage-rollup-pagination" class="uniselv-pagination-wrap"></div>
        </div>

        <!-- Usage by service: everything below runs inside the plan -->
        <div class="uniselv-card mb-4" id="uniselv-service-usage-card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
                <h5 style="margin:0; font-weight:700; font-size:1.05rem; color: var(--uniselv-text-main);">Usage by service</h5>
                <button class="uniselv-cpanel-btn" onclick="UniselvResMan.loadServiceUsage(&#39;enduser&#39;)" title="Refresh usage by service">Refresh</button>
            </div>
            <div id="uniselv-service-usage" aria-live="polite"><p class="uniselv-svc-usage-note">Loading usage by service...</p></div>
        </div>

        <!-- 4. Active Account Processes (cPanel Parity) -->
        <div class="uniselv-card mb-4" id="uniselv-active-processes-card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
                <h5 style="margin:0; font-weight:700; font-size:1.05rem; color: var(--uniselv-text-main);">Active Processes</h5>
                <div style="display:flex; gap:8px; align-items:center;">
                    <button class="uniselv-cpanel-btn" onclick="UniselvResMan.loadLiveProcesses()" title="Refresh Processes">Refresh Processes</button>
                    <button class="uniselv-cpanel-btn uniselv-btn-danger-cpanel" onclick="UniselvResMan.killStuckCliTasks()" title="Safely terminate hanging CLI/queue processes without affecting web traffic">⚡ Kill Stuck CLI Tasks</button>
                </div>
            </div>
            <div class="uniselv-table-wrap">
                <table class="uniselv-table" style="margin-bottom:0;">
                    <thead>
                        <tr style="background: var(--uniselv-bg-subtle); font-size:0.8rem; text-transform:uppercase; color: var(--uniselv-text-muted);">
                            <th style="width:100px;">PID</th>
                            <th>CMD</th>
                            <th style="width:110px; text-align:right;">CPU</th>
                            <th style="width:110px; text-align:right;">MEM</th>
                            <th style="width:100px; text-align:right;">Actions</th>
                        </tr>
                    </thead>
                    <tbody id="uniselv-live-processes-tbody">';
    if (!empty($procs['processes'])) {
        foreach ($procs['processes'] as $p) {
            $cpu_c = ($p['cpu_percent'] > 50) ? '#dc2626' : (($p['cpu_percent'] > 15) ? '#d97706' : '#1e293b');
            echo '<tr>
                <td><strong>' . $p['pid'] . '</strong></td>
                <td><span class="uniselv-cmd-text" title="' . htmlspecialchars($p['tooltip'] ?? $p['cmdline']) . '">' . htmlspecialchars($p['cmdline']) . '</span></td>
                <td style="text-align:right; font-weight:700; color:' . $cpu_c . ';">' . $p['cpu_formatted'] . '</td>
                <td style="text-align:right; font-weight:600; color:#059669;" title="' . htmlspecialchars($p['rss_formatted']) . '">' . $p['mem_formatted'] . '</td>
                <td style="text-align:right;">
                    <button class="uniselv-btn btn-danger btn-sm uniselv-stop-proc-btn" onclick="UniselvResMan.stopProcess(' . $p['pid'] . ', ' . $p['start_time'] . ')">Stop</button>
                </td>
            </tr>';
        }
    } else {
        echo '<tr><td colspan="5" style="text-align:center; color: var(--uniselv-text-muted); padding:24px;">No active background processes currently running for this account.</td></tr>';
    }
    echo '          </tbody>
                </table>
            </div>
        </div>
        <div class="uniselv-card mb-4" id="uniselv-enduser-openswoole-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px;">
                <div>
                    <h5 style="margin:0 0 4px 0;font-weight:700;font-size:1.05rem;color: var(--uniselv-text-main);">OpenSwoole Assigned Resource Budget &amp; Runtime</h5>
                    <p style="margin:0;font-size:0.84rem;color: var(--uniselv-text-muted);">Shows whether OpenSwoole is enabled on your plan, the most workers your account limit can safely run, and active OpenSwoole workers.</p>
                </div>
                <button class="uniselv-cpanel-btn" onclick="UniselvResMan.loadEnduserOpenSwoole()">Refresh OpenSwoole</button>
            </div>
            <div id="uniselv-enduser-openswoole-body">Open Current Usage to view your OpenSwoole resource limits.</div>
        </div>
    </div>';

    // TAB 3: HISTORY
    echo '<div id="tab-history" class="uniselv-tab-content">
        <div class="uniselv-card mb-4" style="padding: 14px 20px;">
            <div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center;">
                <span style="font-size: 0.85rem; font-weight: 600; color: var(--uniselv-text-muted); margin-right: 6px;">Range Presets:</span>
                <button class="uniselv-btn btn-outline uniselv-range-btn active" data-range="1h">Last Hour</button>
                <button class="uniselv-btn btn-outline uniselv-range-btn" data-range="today">Today</button>
                <button class="uniselv-btn btn-outline uniselv-range-btn" data-range="yesterday">Yesterday</button>
                <button class="uniselv-btn btn-outline uniselv-range-btn" data-range="7d">Last 7 Days</button>
                <button class="uniselv-btn btn-outline uniselv-range-btn" data-range="30d">Last 30 Days</button>
            </div>
        </div>
        <div id="uniselv-history-charts">
            <div class="uniselv-card" style="text-align: center; color: var(--uniselv-text-muted); padding: 40px;">Pick a time range above to see your past usage.</div>
        </div>
    </div>';

    // TAB 4: SNAPSHOTS (cPanel Parity)
    echo '<div id="tab-snapshots" class="uniselv-tab-content">
        <div class="uniselv-card mb-4">
            <div class="uniselv-cpanel-header" style="margin-bottom: 16px;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <h5 style="margin: 0; font-weight: 700; font-size: 1.15rem; color: var(--uniselv-text-main);">Snapshots</h5>
                    <div class="uniselv-cpanel-arrows">
                        <button class="uniselv-cpanel-btn" id="enduser-snap-prev-btn" onclick="UniselvResMan.enduserPrevSnapshot()" title="Previous Snapshot">&laquo;</button>
                        <button class="uniselv-cpanel-btn" id="enduser-snap-next-btn" onclick="UniselvResMan.enduserNextSnapshot()" title="Next Snapshot">&raquo;</button>
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="color: var(--uniselv-text-muted);"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                        <select id="enduser-snap-date-select" class="uniselv-cpanel-select" onchange="UniselvResMan.onEnduserSnapshotDateChange(this.value)">
                            <option value="">Loading dates...</option>
                        </select>
                    </div>
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <span style="font-size: 0.85rem; color: var(--uniselv-text-muted);">Choose snapshot:</span>
                        <select id="enduser-snap-time-select" class="uniselv-cpanel-select" onchange="UniselvResMan.onEnduserSnapshotTimeChange(this.value)">
                            <option value="">Loading snapshots...</option>
                        </select>
                    </div>
                    <span id="enduser-snap-trigger-badge" class="uniselv-badge badge-normal" style="font-size: 0.75rem;">READY</span>
                </div>
            </div>

            <!-- Subtabs bar: Process list / Database Queries / HTTP Queries -->
            <div class="uniselv-cpanel-subtabs">
                <button class="uniselv-cpanel-subtab active" data-subtab="procs" onclick="UniselvResMan.setEnduserSnapshotSubtab(\'procs\')">Process list</button>
                <button class="uniselv-cpanel-subtab" data-subtab="db" onclick="UniselvResMan.setEnduserSnapshotSubtab(\'db\')">Database Queries</button>
                <button class="uniselv-cpanel-subtab" data-subtab="http" onclick="UniselvResMan.setEnduserSnapshotSubtab(\'http\')">HTTP Queries</button>
            </div>

            <div id="enduser-snap-content" style="padding-top: 14px;">
                <div style="text-align: center; color: var(--uniselv-text-muted); padding: 30px;">Loading snapshot records...</div>
            </div>
        </div>
    </div>';

    // TAB 5: NOTIFICATIONS
    echo '<div id="tab-notifications" class="uniselv-tab-content">
        <div class="uniselv-card mb-3">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; flex-wrap:wrap; gap:12px;">
                <div>
                    <h5 style="margin:0 0 4px 0; font-weight:700;">Resource Events & Incident Log</h5>
                    <p style="margin:0; font-size:0.86rem; color: var(--uniselv-text-muted);">Automated logs of resource thresholds, throttle incidents, and memory warnings.</p>
                </div>
                <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
                    <select id="uniselv-notif-status-filter" class="uniselv-cpanel-select" onchange="UniselvResMan.filterNotifications(this.value)">
                        <option value="all" selected>All Events</option>
                        <option value="unread">Unread Only</option>
                        <option value="read">Read Only</option>
                        <option value="dismissed">Dismissed</option>
                    </select>
                    <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.markAllNotifications(\'read\')">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg> Mark All Read
                    </button>
                    <button class="uniselv-btn btn-outline btn-sm" style="color:#ef4444; border-color:#fca5a5;" onclick="UniselvResMan.clearAllNotifications()">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg> Clear All
                    </button>
                    <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.loadEnduserNotifications()" title="Refresh Notifications">
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Refresh
                    </button>
                </div>
            </div>
            <div class="uniselv-table-wrap">
                <table class="uniselv-table">
                    <thead>
                        <tr>
                            <th>Time</th>
                            <th>Type</th>
                            <th>Severity</th>
                            <th>Status</th>
                            <th>Message</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody id="uniselv-notifs-tbody">';
    if (!empty($notifs['events'])) {
        foreach ($notifs['events'] as $e) {
            $badge = ($e['severity'] === 'critical') ? 'badge-critical' : (($e['severity'] === 'warning') ? 'badge-warning' : 'badge-normal');
            $st = isset($e['status']) ? $e['status'] : 'unread';
            $status_badge = ($st === 'unread') ? '<span class="uniselv-badge badge-unread">UNREAD</span>' : (($st === 'dismissed') ? '<span class="uniselv-badge badge-outline">DISMISSED</span>' : '<span class="uniselv-badge badge-outline">READ</span>');
            
            $actions_html = '';
            if ($st === 'unread') {
                $actions_html = '<button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.markNotification(' . $e['id'] . ', \'read\')">Mark Read</button> ' .
                                '<button class="uniselv-btn btn-outline btn-sm" style="color:#ef4444;" onclick="UniselvResMan.markNotification(' . $e['id'] . ', \'dismissed\')">Dismiss</button>';
            } elseif ($st === 'read') {
                $actions_html = '<button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.markNotification(' . $e['id'] . ', \'unread\')">Mark Unread</button> ' .
                                '<button class="uniselv-btn btn-outline btn-sm" style="color:#ef4444;" onclick="UniselvResMan.markNotification(' . $e['id'] . ', \'dismissed\')">Dismiss</button>';
            } else {
                $actions_html = '<span style="color: var(--uniselv-text-subtle); font-size:0.8rem;">Dismissed</span>';
            }

            echo '<tr class="uniselv-notif-row" data-status="' . htmlspecialchars($st) . '">
                <td>' . date('j M Y, H:i:s T', $e['timestamp']) . '</td>
                <td>' . htmlspecialchars($e['event_type']) . '</td>
                <td><span class="uniselv-badge ' . $badge . '">' . htmlspecialchars(strtoupper($e['severity'])) . '</span></td>
                <td>' . $status_badge . '</td>
                <td>' . htmlspecialchars($e['message']) . '</td>
                <td>' . $actions_html . '</td>
            </tr>';
        }
    } else {
        echo '<tr><td colspan="6" style="text-align:center; color: var(--uniselv-text-muted); padding:24px;">No resource limit events recorded. System running smoothly.</td></tr>';
    }
    echo '          </tbody>
                </table>
            </div>
            <div id="uniselv-notif-pagination" class="uniselv-pagination-wrap"></div>
        </div>
    </div>

    <div id="tab-features" class="uniselv-tab-content">
        <div class="uniselv-card mb-4">
            <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:6px;">
                <div>
                    <h5 style="margin:0 0 4px 0;">Feature Switches</h5>
                    <p style="margin:0;font-size:0.86rem;color: var(--uniselv-text-muted);">Turn on only what your sites need. A feature works when your hosting provider allows it <strong>and</strong> you switch it on here. Changes apply right away.</p>
                </div>
                <button class="uniselv-btn btn-outline" type="button" onclick="UniselvResMan.loadEnduserFeatures()">Refresh</button>
            </div>
            <div id="uniselv-features-body" role="region" aria-live="polite">Loading your features...</div>
        </div>
    </div>

    <div id="tab-services" class="uniselv-tab-content">
        <div class="uniselv-card mb-4">
            <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;">
                <div>
                    <h5 style="margin:0 0 4px 0;">App Services, Laravel Workers, Dedicated Ports &amp; Redis Isolation</h5>
                    <p style="margin:0;font-size:0.86rem;color: var(--uniselv-text-muted);">Install and control Laravel Queue Workers, Horizon, Reverb WebSocket, and Scheduler with one click (no terminal commands needed), inspect assigned ports &amp; sockets, generate your isolated Redis ACL credentials, and trim large application logs safely.</p>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button class="uniselv-btn btn-outline" onclick="UniselvResMan.loadEnduserServices()">Refresh Services</button>
                    <button class="uniselv-btn btn-primary" onclick="UniselvResMan.syncLaravelWorkers()">🔄 Auto-Detect &amp; Sync Workers</button>
                    <button class="uniselv-btn btn-outline" onclick="UniselvResMan.scanEnduserLogs()">Scan App Logs</button>
                </div>
            </div>
            <p id="uniselv-enduser-services-msg" role="status" aria-live="polite" style="font-size:0.86rem;color:var(--uniselv-primary);font-weight:600;margin:6px 0;"></p>
            <div id="uniselv-enduser-services-body" role="region" aria-live="polite">Open App Services &amp; Tools to manage Laravel workers, ports, Redis ACL, and logs.</div>
        </div>
    </div>';

    // TAB 6: HELP & ABOUT (ENDUSER)
    if (file_exists(__DIR__ . '/views/enduser_help.php')) {
        include __DIR__ . '/views/enduser_help.php';
    }

    echo uniselv_render_developer_footer();
    echo '</div>'; // End container
    if (($reseller_accounts['reseller_scope'] ?? null) === $current_user) {
        echo '<section class="uniselv-card" aria-labelledby="resman-reseller-heading">';
        echo '<h3 id="resman-reseller-heading">Reseller accounts</h3>';
        echo '<div class="uniselv-table-wrap"><table class="uniselv-table"><thead><tr>';
        echo '<th scope="col">Account</th><th scope="col">Domain</th><th scope="col">Plan</th>';
        echo '<th scope="col">CPU</th><th scope="col">Memory</th></tr></thead><tbody>';
        foreach ($reseller_accounts['accounts'] ?? [] as $account) {
            echo '<tr>';
            foreach (['username', 'domain', 'plan_name', 'cpu_percent', 'mem_formatted'] as $field) {
                $value = (string)($account[$field] ?? '');
                echo '<td>' . htmlspecialchars($value, ENT_QUOTES, 'UTF-8') . ($field === 'cpu_percent' ? '%' : '') . '</td>';
            }
            echo '</tr>';
        }
        echo '</tbody></table></div></section>';
    }
    echo '<script>UniselvResMan.init(window.location.href, false, "' . htmlspecialchars($current_user) . '", "' . uniselv_csrf_token($current_user) . '");</script>';
}

