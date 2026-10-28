<?php
include 'check.php';
$pageurl = "add-live-class";
$tbl_name = "tutorarc_live_class";
$pagename = "Live Class";
$mintablewidth = "950px";
$tutorarc_api_key = "922mj4bpzhff11ogai3g9k";
$tutorarc_api_base = "https://api.whiteboardzone.com/api/v1";

// Auto-register live-class page in 25_page_structure if not present
$check_ps = mysqli_query($con, "SELECT ID FROM `25_page_structure` WHERE page_url='live-class' LIMIT 1");
if (!$check_ps || mysqli_num_rows($check_ps) == 0) {
    @mysqli_query($con, "INSERT INTO `25_page_structure` (`tab_icon`, `icon_color`, `pagename`, `page_url`, `category`, `status`, `hide`, `sort`) VALUES ('fa fa-video-camera', '#ef4444', 'Live Class', 'live-class', '1', '1', '0', '25')");
}

// Find all page structure IDs related to Live Class module
$live_module_ids = [];
$res_lps = mysqli_query($con, "SELECT ID, page_url FROM `25_page_structure` WHERE page_url IN ('live-class', 'add-live-class', 'live-classes', 'add-new-class', 'students-live', 'add-student-live') OR pagename LIKE '%Live%'");
if ($res_lps) {
    while ($r_lps = mysqli_fetch_assoc($res_lps)) {
        $live_module_ids[] = (string)$r_lps['ID'];
        if (in_array($r_lps['page_url'], ['live-class', 'live-classes']) && empty($urlid)) {
            $urlid = $r_lps['ID'];
        }
    }
}
if (empty($urlid) && !empty($live_module_ids)) {
    $urlid = $live_module_ids[0];
}

// Check live module permission for current user
$has_live_access = false;
if (!empty($admin) && $admin == "1") {
    $has_live_access = true;
} else if (!empty($type) && strtolower($type) == 'admin') {
    if (empty($permissions) || $permissions == "*" || $permissions == "all") {
        $has_live_access = true;
    } else {
        if (!empty($urlid) && (in_array((string)$urlid, $checkpermission) || in_array((int)$urlid, $checkpermission))) {
            $has_live_access = true;
        } else if (!empty($live_module_ids)) {
            foreach ($live_module_ids as $lid) {
                if (in_array((string)$lid, $checkpermission) || in_array((int)$lid, $checkpermission)) {
                    $has_live_access = true;
                    break;
                }
            }
        }
        if (!$has_live_access && empty($live_module_ids)) {
            $has_live_access = true;
        }
    }
} else if (!empty($checkpermission)) {
    if (!empty($urlid) && (in_array((string)$urlid, $checkpermission) || in_array((int)$urlid, $checkpermission))) {
        $has_live_access = true;
    } else if (!empty($live_module_ids)) {
        foreach ($live_module_ids as $lid) {
            if (in_array((string)$lid, $checkpermission) || in_array((int)$lid, $checkpermission)) {
                $has_live_access = true;
                break;
            }
        }
    }
}

// Any admin, manager, operator or authorized user who is not a read-only viewer can create/edit classes
$can_manage_class = $has_live_access && (empty($role) || strtolower($role) != 'viewer');

// Security: If user does not have permission for the live module, deny access
if (!$has_live_access) {
    mysqli_close($con);
    echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=error'>";
    exit(0);
}

// Auto-create table if not exists
$check_table = mysqli_query($con, "SHOW TABLES LIKE '$tbl_name'");
if (!$check_table || mysqli_num_rows($check_table) == 0) {
    $create_sql = "
    CREATE TABLE IF NOT EXISTS `tutorarc_live_class` (
        id INT AUTO_INCREMENT PRIMARY KEY,
        crm_class_id VARCHAR(255) NULL COMMENT 'Reference to internal CRM course/schedule ID',
        crm_teacher_id VARCHAR(255) NOT NULL COMMENT 'Internal CRM teacher ID',
        tutorarc_class_id INT NOT NULL COMMENT 'Returned class ID from TutorArc',
        session_id VARCHAR(255) NOT NULL UNIQUE COMMENT 'TutorArc session ID',
        teacher_link TEXT NOT NULL COMMENT 'Live teacher board URL',
        student_link TEXT NOT NULL COMMENT 'Live student board URL',
        title VARCHAR(255) NOT NULL,
        start_time DATETIME NOT NULL,
        duration_minutes INT NOT NULL DEFAULT 60,
        is_restricted TINYINT(1) NOT NULL DEFAULT 0,
        status ENUM('scheduled', 'in_progress', 'completed', 'cancelled') DEFAULT 'scheduled',
        max_students INT NOT NULL DEFAULT 20 COMMENT 'Max capacity assigned from TutorArc plan',
        allow_audio TINYINT(1) NOT NULL DEFAULT 1,
        allow_video TINYINT(1) NOT NULL DEFAULT 1,
        allow_recording TINYINT(1) NOT NULL DEFAULT 1,
        allow_polls TINYINT(1) NOT NULL DEFAULT 1,
        allow_quiz TINYINT(1) NOT NULL DEFAULT 1,
        allow_chats TINYINT(1) NOT NULL DEFAULT 1,
        allow_screen_sharing TINYINT(1) NOT NULL DEFAULT 1,
        recording_url TEXT NULL COMMENT 'Recording URL when session ends',
        ended_at DATETIME NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_session_id (session_id),
        INDEX idx_crm_teacher (crm_teacher_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    @mysqli_query($con, $create_sql);
}

// Generate unique fallback session ID for new classes
$default_session_id = "live_" . date("ymdHis") . "_" . substr(md5(uniqid(rand(), true)), 0, 6);
$default_class_id   = (int)date("ymdHis");
$default_start_time = date("Y-m-d\TH:i", strtotime("+30 minutes"));

$id = @$_GET['id'];
$is_edit = false;

$row = null;
if (!empty($id)) {
    $id_esc = mysqli_real_escape_string($con, $id);
    $query = "SELECT * FROM `$tbl_name` WHERE session_id='$id_esc' OR id='$id_esc' LIMIT 1";
    $res = mysqli_query($con, $query);
    if ($res && mysqli_num_rows($res) > 0) {
        $row = mysqli_fetch_array($res);
        $is_edit = true;
    }
}

// Variables for form
$title               = $row['title'] ?? '';
$crm_class_id        = $row['crm_class_id'] ?? '';
$crm_teacher_id      = $row['crm_teacher_id'] ?? '';
$tutorarc_class_id   = $row['tutorarc_class_id'] ?? $default_class_id;
$session_id          = $row['session_id'] ?? $default_session_id;
$start_time          = !empty($row['start_time']) ? date("Y-m-d\TH:i", strtotime($row['start_time'])) : $default_start_time;
$duration_minutes    = $row['duration_minutes'] ?? 60;
$is_restricted       = $row['is_restricted'] ?? 0;
$status              = $row['status'] ?? 'scheduled';
$max_students        = isset($row['max_students']) ? (int)$row['max_students'] : 20;
$allow_audio         = isset($row['allow_audio']) ? (int)$row['allow_audio'] : 1;
$allow_video         = isset($row['allow_video']) ? (int)$row['allow_video'] : 1;
$allow_recording     = isset($row['allow_recording']) ? (int)$row['allow_recording'] : 1;
$allow_polls         = isset($row['allow_polls']) ? (int)$row['allow_polls'] : 1;
$allow_quiz          = isset($row['allow_quiz']) ? (int)$row['allow_quiz'] : 1;
$allow_chats         = isset($row['allow_chats']) ? (int)$row['allow_chats'] : 1;
$allow_screen_sharing = isset($row['allow_screen_sharing']) ? (int)$row['allow_screen_sharing'] : 1;
$teacher_link        = $row['teacher_link'] ?? "https://board.whiteboardzone.com/teacher/" . $session_id;
$student_link        = $row['student_link'] ?? "https://board.whiteboardzone.com/student/" . $session_id;
$recording_url       = $row['recording_url'] ?? '';

// ==========================================
// HANDLE FORM SUBMISSION WITH TUTORARC API
// ==========================================
if ($can_manage_class) {

    if (@$_GET['mode'] == "addnew" && !empty($_POST['title'])) {
        $title_val          = $con->real_escape_string(trim($_POST['title']));
        $crm_class_val      = $con->real_escape_string(trim($_POST['crm_class_id'] ?? ''));
        $crm_teacher_val    = $con->real_escape_string(trim($_POST['crm_teacher_id'] ?? ''));
        $start_time_raw     = trim($_POST['start_time'] ?? date('Y-m-d H:i:s'));
        $start_time_val     = $con->real_escape_string($start_time_raw);
        $duration_val       = (int)($_POST['duration_minutes'] ?? 60);
        $is_restricted_val  = isset($_POST['is_restricted']) ? (int)$_POST['is_restricted'] : 0;
        $status_val         = $con->real_escape_string(trim($_POST['status'] ?? 'scheduled'));
        $max_students_val   = (int)($_POST['max_students'] ?? 20);
        $allow_audio_val    = isset($_POST['allow_audio']) ? 1 : 0;
        $allow_video_val    = isset($_POST['allow_video']) ? 1 : 0;
        $allow_rec_val      = isset($_POST['allow_recording']) ? 1 : 0;
        $allow_polls_val    = isset($_POST['allow_polls']) ? 1 : 0;
        $allow_quiz_val     = isset($_POST['allow_quiz']) ? 1 : 0;
        $allow_chats_val    = isset($_POST['allow_chats']) ? 1 : 0;
        $allow_screen_val   = isset($_POST['allow_screen_sharing']) ? 1 : 0;
        $recording_url_val  = $con->real_escape_string(trim($_POST['recording_url'] ?? ''));

        // Prepare TutorArc POST API Payload
        $start_time_iso = gmdate('Y-m-d\TH:i:s\Z', strtotime($start_time_raw));
        $teacher_api_id = !empty($crm_teacher_val) ? $crm_teacher_val : (!empty($username) ? $username : 'teacher_' . time());
        
        $api_payload = [
            'name'         => $title_val,
            'description'  => !empty($crm_class_val) ? $crm_class_val : $title_val,
            'startTime'    => $start_time_iso,
            'duration'     => $duration_val,
            'isRestricted' => ($is_restricted_val == 1),
            'teacherId'    => $teacher_api_id
        ];

        $session_id_val   = $con->real_escape_string(trim($_POST['session_id'] ?? $default_session_id));
        $teacher_link_val = $con->real_escape_string(trim($_POST['teacher_link'] ?? ''));
        $student_link_val = $con->real_escape_string(trim($_POST['student_link'] ?? ''));
        $tutorarc_cls_val = (int)($_POST['tutorarc_class_id'] ?? $default_class_id);

        // Call TutorArc Class API
        $ch = curl_init("{$tutorarc_api_base}/class");
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'X-API-Key: ' . $tutorarc_api_key,
            'Content-Type: application/json'
        ]);
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($api_payload));
        curl_setopt($ch, CURLOPT_TIMEOUT, 15);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);

        $api_response = curl_exec($ch);
        $http_code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($api_response) {
            $json_res = json_decode($api_response, true);
            if (isset($json_res['data']) && is_array($json_res['data'])) {
                if (!empty($json_res['data']['sessionId'])) {
                    $session_id_val = $con->real_escape_string($json_res['data']['sessionId']);
                }
                if (!empty($json_res['data']['teacherLink'])) {
                    $teacher_link_val = $con->real_escape_string($json_res['data']['teacherLink']);
                }
                if (!empty($json_res['data']['studentLink'])) {
                    $student_link_val = $con->real_escape_string($json_res['data']['studentLink']);
                }
                if (!empty($json_res['data']['id'])) {
                    $tutorarc_cls_val = (int)$json_res['data']['id'];
                }
            }
        }

        // Fallback links if not returned by API
        if (empty($teacher_link_val)) {
            $teacher_link_val = "https://board.whiteboardzone.com/teacher/" . $session_id_val;
        }
        if (empty($student_link_val)) {
            $student_link_val = "https://board.whiteboardzone.com/student/" . $session_id_val;
        }

        $sql = "INSERT INTO `$tbl_name` (
            `crm_class_id`, `crm_teacher_id`, `tutorarc_class_id`, `session_id`,
            `teacher_link`, `student_link`, `title`, `start_time`,
            `duration_minutes`, `is_restricted`, `status`, `max_students`,
            `allow_audio`, `allow_video`, `allow_recording`, `allow_polls`,
            `allow_quiz`, `allow_chats`, `allow_screen_sharing`, `recording_url`
        ) VALUES (
            '$crm_class_val', '$crm_teacher_val', '$tutorarc_cls_val', '$session_id_val',
            '$teacher_link_val', '$student_link_val', '$title_val', '$start_time_val',
            '$duration_val', '$is_restricted_val', '$status_val', '$max_students_val',
            '$allow_audio_val', '$allow_video_val', '$allow_rec_val', '$allow_polls_val',
            '$allow_quiz_val', '$allow_chats_val', '$allow_screen_val', '$recording_url_val'
        )";

        if (!mysqli_query($con, $sql)) {
            die('Error creating live class: ' . mysqli_error($con));
        }

        // ========================================================
        // AUTOMATICALLY SEND CLASS LINK EMAIL TO REGISTERED STUDENTS
        // ========================================================
        if (!function_exists('send_live_class_email')) {
            function send_live_class_email($to_email, $to_name, $subject, $html_body) {
                if (empty($to_email)) return false;
                $smtp_dir = dirname(__DIR__) . '/emailsmtp';
                if (!file_exists($smtp_dir . '/PHPMailer/PHPMailer.php')) {
                    $smtp_dir = __DIR__ . '/emailsmtp';
                }
                if (file_exists($smtp_dir . '/PHPMailer/PHPMailer.php')) {
                    require_once $smtp_dir . '/PHPMailer/PHPMailer.php';
                    require_once $smtp_dir . '/PHPMailer/SMTP.php';
                    require_once $smtp_dir . '/PHPMailer/Exception.php';
                    try {
                        $mail = new \PHPMailer\PHPMailer\PHPMailer(true);
                        $mail->isSMTP();
                        $mail->Host = "smtp.zeptomail.com";
                        $mail->SMTPAuth = true;
                        $mail->SMTPSecure = \PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_STARTTLS;
                        $mail->Port = 587;
                        $mail->Username = "emailapikey";
                        $mail->Password = "wSsVR611+hL4Dap1yT38I7xsyFsEVVz3QU4s3lX1vSf6F/GQ/cc/xUfNUASvFKNKRDQ7RWEXoL4gmRoD2mcOjNV+yAwGXiiF9mqRe1U4J3x17qnvhDzOWGRZkRaJJIkJwQ5in2dgEcEh+g==";
                        $mail->setFrom("info@sumatiias.com", "Sumati IAS Live Class");
                        $mail->addAddress($to_email, $to_name);
                        $mail->isHTML(true);
                        $mail->Subject = $subject;
                        $mail->Body = $html_body;
                        $mail->send();
                        return true;
                    } catch (\Exception $e) {
                        return false;
                    }
                }
                return false;
            }
        }

        $students_res = mysqli_query($con, "SELECT name, email FROM `tutorarc_students` WHERE status='1'");
        if ($students_res && mysqli_num_rows($students_res) > 0) {
            while ($std_row = mysqli_fetch_assoc($students_res)) {
                if (!empty($std_row['email'])) {
                    $c_subj = "New Live Class Scheduled: " . $title_val . " - Sumati IAS";
                    $c_body = "
                    <div style='font-family: Arial, sans-serif; max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.08); border: 1px solid #e2e8f0;'>
                        <div style='background: linear-gradient(135deg, #0f172a, #1e293b); padding: 24px 30px; text-align: center;'>
                            <h2 style='color: #ffffff; margin: 0; font-size: 22px;'>Sumati IAS</h2>
                            <p style='color: #ef4444; margin: 5px 0 0; font-size: 13px; font-weight: bold; text-transform: uppercase;'>Live Class Notification</p>
                        </div>
                        <div style='padding: 28px 30px;'>
                            <p style='color: #1e293b; font-size: 16px; margin: 0 0 14px;'>Dear <strong>" . htmlspecialchars($std_row['name']) . "</strong>,</p>
                            <p style='color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 16px;'>
                                A new live interactive class has been scheduled for you:
                            </p>
                            <div style='background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px; margin: 15px 0;'>
                                <h3 style='margin: 0 0 10px 0; color: #0f172a; font-size: 16px;'>" . htmlspecialchars($title_val) . "</h3>
                                <p style='margin: 0 0 6px 0; font-size: 13px; color: #475569;'>📅 Start Date & Time: <strong>" . date('d M Y, h:i A', strtotime($start_time_raw)) . "</strong></p>
                                <p style='margin: 0 0 6px 0; font-size: 13px; color: #475569;'>⏱ Duration: <strong>" . (int)$duration_val . " Minutes</strong></p>
                                " . (!empty($crm_class_val) ? "<p style='margin: 0 0 12px 0; font-size: 13px; color: #475569;'>📚 Course/Batch: <strong>" . htmlspecialchars($crm_class_val) . "</strong></p>" : "") . "
                                <div style='text-align: center; margin-top: 15px;'>
                                    <a href='" . htmlspecialchars($student_link_val) . "' style='background: #ef4444; color: #ffffff; padding: 10px 24px; border-radius: 6px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;'>🔴 Join Live Class Board</a>
                                </div>
                            </div>
                            <div style='text-align: center; margin: 20px 0 10px;'>
                                <a href='https://student.sumatiias.com/live-class' style='color: #ff6b35; font-size: 13px; font-weight: bold; text-decoration: none;'>View in Student Portal &rarr;</a>
                            </div>
                        </div>
                        <div style='background: #f8fafc; padding: 14px 30px; text-align: center; border-top: 1px solid #e2e8f0;'>
                            <p style='color: #94a3b8; font-size: 11px; margin: 0;'>© " . date('Y') . " Sumati IAS. All rights reserved.</p>
                        </div>
                    </div>";
                    @send_live_class_email($std_row['email'], $std_row['name'], $c_subj, $c_body);
                }
            }
        }

        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=live-class?message=Live class scheduled, synced with TutorArc & notifications sent successfully..'>";
        exit(0);
    }

    else if (@$_GET['mode'] == "update" && !empty($_GET['id']) && !empty($_POST['title'])) {
        $edit_id_esc        = $con->real_escape_string($_GET['id']);
        $title_val          = $con->real_escape_string(trim($_POST['title']));
        $crm_class_val      = $con->real_escape_string(trim($_POST['crm_class_id'] ?? ''));
        $crm_teacher_val    = $con->real_escape_string(trim($_POST['crm_teacher_id'] ?? ''));
        $tutorarc_cls_val   = (int)($_POST['tutorarc_class_id'] ?? $default_class_id);
        $session_id_val     = $con->real_escape_string(trim($_POST['session_id'] ?? ''));
        $start_time_val     = $con->real_escape_string(trim($_POST['start_time'] ?? date('Y-m-d H:i:s')));
        $duration_val       = (int)($_POST['duration_minutes'] ?? 60);
        $is_restricted_val  = isset($_POST['is_restricted']) ? (int)$_POST['is_restricted'] : 0;
        $status_val         = $con->real_escape_string(trim($_POST['status'] ?? 'scheduled'));
        $max_students_val   = (int)($_POST['max_students'] ?? 20);
        $allow_audio_val    = isset($_POST['allow_audio']) ? 1 : 0;
        $allow_video_val    = isset($_POST['allow_video']) ? 1 : 0;
        $allow_rec_val      = isset($_POST['allow_recording']) ? 1 : 0;
        $allow_polls_val    = isset($_POST['allow_polls']) ? 1 : 0;
        $allow_quiz_val     = isset($_POST['allow_quiz']) ? 1 : 0;
        $allow_chats_val    = isset($_POST['allow_chats']) ? 1 : 0;
        $allow_screen_val   = isset($_POST['allow_screen_sharing']) ? 1 : 0;
        $teacher_link_val   = $con->real_escape_string(trim($_POST['teacher_link'] ?? ''));
        $student_link_val   = $con->real_escape_string(trim($_POST['student_link'] ?? ''));
        $recording_url_val  = $con->real_escape_string(trim($_POST['recording_url'] ?? ''));

        $sql = "UPDATE `$tbl_name` SET
            `title` = '$title_val',
            `crm_class_id` = '$crm_class_val',
            `crm_teacher_id` = '$crm_teacher_val',
            `tutorarc_class_id` = '$tutorarc_cls_val',
            `session_id` = '$session_id_val',
            `start_time` = '$start_time_val',
            `duration_minutes` = '$duration_val',
            `is_restricted` = '$is_restricted_val',
            `status` = '$status_val',
            `max_students` = '$max_students_val',
            `allow_audio` = '$allow_audio_val',
            `allow_video` = '$allow_video_val',
            `allow_recording` = '$allow_rec_val',
            `allow_polls` = '$allow_polls_val',
            `allow_quiz` = '$allow_quiz_val',
            `allow_chats` = '$allow_chats_val',
            `allow_screen_sharing` = '$allow_screen_val',
            `teacher_link` = '$teacher_link_val',
            `student_link` = '$student_link_val',
            `recording_url` = '$recording_url_val'
            WHERE session_id='$edit_id_esc' OR id='$edit_id_esc'";

        if (!mysqli_query($con, $sql)) {
            die('Error updating live class: ' . mysqli_error($con));
        }

        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=live-class?message=Live class updated successfully..'>";
        exit(0);
    }
}
?>
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title><?php echo $is_edit ? "Edit Live Class" : "Create New Live Class"; ?> | <?php echo $webtitle ?></title>
    <?php include 'bootstrap.php'; ?>
    <style type="text/css">
        .live-form-card {
            background: #ffffff;
            border-radius: 4px;
            border: 1px solid #d2d6de;
            padding: 20px;
            margin-bottom: 20px;
        }
        .form-section-header {
            font-size: 14px;
            font-weight: 700;
            color: #333333;
            background-color: #f4f4f4;
            border-left: 3px solid #3c8dbc;
            padding: 8px 12px;
            margin-bottom: 16px;
            margin-top: 10px;
        }
        .form-group label {
            font-weight: 600;
            color: #333333;
            font-size: 12px;
        }
        .help-block-custom {
            font-size: 11px;
            color: #777777;
            margin-top: 3px;
        }
        .perm-checkbox-item {
            background: #fafafa;
            border: 1px solid #e5e5e5;
            padding: 8px 12px;
            border-radius: 3px;
            margin-bottom: 8px;
            display: flex;
            align-items: center;
            gap: 8px;
            cursor: pointer;
        }
        .perm-checkbox-item:hover {
            background: #f0f7fd;
            border-color: #3c8dbc;
        }
        .perm-checkbox-item input[type="checkbox"] {
            margin: 0;
            cursor: pointer;
        }
    </style>
    <script type="text/javascript">
        function copyInputVal(inputId, btn) {
            var input = document.getElementById(inputId);
            if (!input || !input.value) return;
            navigator.clipboard.writeText(input.value).then(function() {
                var org = btn.innerHTML;
                btn.innerHTML = '<i class="fa fa-check text-success"></i> Copied!';
                setTimeout(function() { btn.innerHTML = org; }, 2000);
            });
        }

        function regenerateSession() {
            var rand = Math.random().toString(36).substring(2, 8);
            var now = new Date();
            var timeStr = now.getFullYear().toString().substr(-2) +
                ("0" + (now.getMonth() + 1)).slice(-2) +
                ("0" + now.getDate()).slice(-2) +
                ("0" + now.getHours()).slice(-2) +
                ("0" + now.getMinutes()).slice(-2) +
                ("0" + now.getSeconds()).slice(-2);
            
            var newSession = "live_" + timeStr + "_" + rand;
            document.getElementById('session_id').value = newSession;
            document.getElementById('teacher_link').value = "https://board.whiteboardzone.com/teacher/" + newSession;
            document.getElementById('student_link').value = "https://board.whiteboardzone.com/student/" + newSession;
        }
    </script>
</head>
<body class="<?php echo $skincolor ?>">
<div class="wrapper">
    <?php include 'header.php'; ?> 
    <?php include 'leftmenu.php'; ?>     
     
    <div class="content-wrapper">
        <section class="content-header">
            <ol class="breadcrumb">
                <li style="color:#EC0000;"><i class="fa fa-list"></i> <?php echo $headertext ?></li>
                <li><a href="live-class<?php echo $extn; ?>" style="color:#0000FF; text-transform:uppercase;">Live Class</a></li>
                <li class="active"><?php echo $is_edit ? "Edit Live Class" : "Add New Live Class"; ?></li>
            </ol>
        </section><br/>

        <div style="height:17px;"></div>

        <section class="content" style="background:#FFF;">
            <div class="tab-content" style="max-width: 950px; margin: 0 auto;">
                <?php include 'messagedisplay.php'; ?>

                <div class="box-header with-border" style="background-color: #E6E6E6; text-transform:uppercase; margin-bottom: 15px;">
                    <table width="100%" border="0">
                        <tr>
                            <td>
                                <strong><i class="fa fa-pencil-square-o"></i> <?php echo $is_edit ? "EDIT LIVE CLASS" : "SCHEDULE NEW LIVE CLASS"; ?></strong>
                            </td>
                            <td align="right">
                                <a href="live-class<?php echo $extn; ?>" class="btn btn-default btn-xs">
                                    <i class="fa fa-arrow-left"></i> BACK TO LIST
                                </a>
                            </td>
                        </tr>
                    </table>
                </div>

                <form action="add-live-class<?php echo $extn; ?>?mode=<?php echo $is_edit ? 'update&id=' . urlencode($id) : 'addnew'; ?>" method="post" name="form1" id="liveClassForm">
                    <div class="live-form-card">
                        
                        <!-- 1. GENERAL INFORMATION -->
                        <div class="form-section-header">
                            <i class="fa fa-info-circle"></i> 1. Basic Class Information
                        </div>

                        <div class="form-group">
                            <label>Class / Lecture Title <span class="text-danger">*</span></label>
                            <input type="text" name="title" id="title" class="form-control" placeholder="e.g. Introduction to Calculus" value="<?php echo htmlspecialchars($title); ?>" required />
                        </div>

                        <div class="row">
                            <div class="col-md-6 form-group">
                                <label>Associated Course / Batch</label>
                                <select name="crm_class_id" id="crm_class_id" class="form-control">
                                    <option value="">-- Select Course / Batch (Optional) --</option>
                                    <?php
                                    $res_courses = mysqli_query($con, "SELECT ID, coursename FROM `courses` WHERE status='1' ORDER BY coursename ASC");
                                    if ($res_courses) {
                                        while ($c_row = mysqli_fetch_array($res_courses)) {
                                            $sel = ($crm_class_id == $c_row['ID'] || $crm_class_id == $c_row['coursename']) ? 'selected="selected"' : '';
                                            echo "<option value='" . htmlspecialchars($c_row['coursename']) . "' $sel>" . htmlspecialchars($c_row['coursename']) . "</option>";
                                        }
                                    }
                                    ?>
                                </select>
                                <div class="help-block-custom">Select the enrolled course associated with this live lecture.</div>
                            </div>

                            <div class="col-md-6 form-group">
                                <label>Assigned Instructor / Teacher (from Staff / Admin)</label>
                                <select name="crm_teacher_id" id="crm_teacher_id" class="form-control">
                                    <option value="">-- Select Instructor (Optional) --</option>
                                    <?php
                                    // Query instructors from 25_admin_sr table (Staff, Admin, Faculty)
                                    $res_fac = mysqli_query($con, "SELECT ID, pre, name, role, type, contact, email, sessionid FROM `25_admin_sr` WHERE (type='Staff' OR type='Admin' OR type='Faculty' OR admin='1') AND hide='0' AND status='1' ORDER BY name ASC");
                                    if ($res_fac && mysqli_num_rows($res_fac) > 0) {
                                        while ($f_row = mysqli_fetch_array($res_fac)) {
                                            $staff_full_name = trim($f_row['pre'] . " " . $f_row['name']);
                                            $staff_display = $staff_full_name;
                                            if (!empty($f_row['type']) && $f_row['type'] != 'Staff') {
                                                $staff_display .= " (" . $f_row['type'] . (!empty($f_row['role']) ? " - " . $f_row['role'] : "") . ")";
                                            } else if (!empty($f_row['role'])) {
                                                $staff_display .= " (" . $f_row['role'] . ")";
                                            }
                                            $staff_val = !empty($f_row['name']) ? $f_row['name'] : $f_row['sessionid'];
                                            $sel = ($crm_teacher_id == $staff_val || $crm_teacher_id == $staff_full_name || $crm_teacher_id == $f_row['sessionid'] || $crm_teacher_id == $f_row['ID']) ? 'selected="selected"' : '';
                                            echo "<option value='" . htmlspecialchars($staff_val) . "' $sel>" . htmlspecialchars($staff_display) . "</option>";
                                        }
                                    } else {
                                        // Fallback if no specific type found
                                        $res_fac_all = mysqli_query($con, "SELECT ID, name, username, role, sessionid FROM `25_admin_sr` WHERE hide='0' AND status='1' ORDER BY name ASC");
                                        if ($res_fac_all) {
                                            while ($f_row = mysqli_fetch_array($res_fac_all)) {
                                                $staff_display = !empty($f_row['name']) ? $f_row['name'] : $f_row['username'];
                                                $staff_val = $staff_display;
                                                $sel = ($crm_teacher_id == $staff_val || $crm_teacher_id == $f_row['sessionid'] || $crm_teacher_id == $f_row['ID']) ? 'selected="selected"' : '';
                                                echo "<option value='" . htmlspecialchars($staff_val) . "' $sel>" . htmlspecialchars($staff_display) . "</option>";
                                            }
                                        }
                                    }
                                    ?>
                                </select>
                                <div class="help-block-custom">Select staff instructor (optional). Defaults to current user if unselected.</div>
                            </div>
                        </div>

                        <!-- 2. SCHEDULE & TIMINGS -->
                        <div class="form-section-header">
                            <i class="fa fa-calendar"></i> 2. Schedule & Timing
                        </div>

                        <div class="row">
                            <div class="col-md-4 form-group">
                                <label>Start Date & Time <span class="text-danger">*</span></label>
                                <input type="datetime-local" name="start_time" id="start_time" class="form-control" value="<?php echo htmlspecialchars($start_time); ?>" required />
                            </div>

                            <div class="col-md-4 form-group">
                                <label>Duration (Minutes) <span class="text-danger">*</span></label>
                                <input type="number" name="duration_minutes" id="duration_minutes" class="form-control" min="15" max="300" step="5" value="<?php echo htmlspecialchars($duration_minutes); ?>" required />
                            </div>

                            <div class="col-md-4 form-group">
                                <label>Status <span class="text-danger">*</span></label>
                                <select name="status" id="status" class="form-control" required>
                                    <option value="scheduled" <?php if($status == 'scheduled') echo 'selected="selected"'; ?>>Scheduled</option>
                                    <option value="in_progress" <?php if($status == 'in_progress') echo 'selected="selected"'; ?>>In Progress (Live Now)</option>
                                    <option value="completed" <?php if($status == 'completed') echo 'selected="selected"'; ?>>Completed</option>
                                    <option value="cancelled" <?php if($status == 'cancelled') echo 'selected="selected"'; ?>>Cancelled</option>
                                </select>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-md-6 form-group">
                                <label>Access Restriction</label>
                                <select name="is_restricted" id="is_restricted" class="form-control">
                                    <option value="0" <?php if($is_restricted == 0) echo 'selected="selected"'; ?>>Public (All Enrolled Students)</option>
                                    <option value="1" <?php if($is_restricted == 1) echo 'selected="selected"'; ?>>Restricted (Selected Students Only)</option>
                                </select>
                                <div class="help-block-custom">Define whether access is restricted to authorized students only.</div>
                            </div>

                            <div class="col-md-6 form-group">
                                <label>TutorArc Class ID (Auto-Assigned from API)</label>
                                <input type="number" name="tutorarc_class_id" id="tutorarc_class_id" class="form-control" value="<?php echo htmlspecialchars($tutorarc_class_id); ?>" />
                                <div class="help-block-custom">Unique class identifier generated by the TutorArc engine.</div>
                            </div>
                        </div>

                        <!-- 3. TUTORARC PLAN & PERMISSIONS -->
                        <div class="form-section-header">
                            <i class="fa fa-sliders"></i> 3. Capacity & Class Feature Permissions
                        </div>

                        <div class="row">
                            <div class="col-md-4 form-group">
                                <label>Max Students Capacity <span class="text-danger">*</span></label>
                                <input type="number" name="max_students" id="max_students" class="form-control" min="1" max="1000" value="<?php echo htmlspecialchars($max_students); ?>" required />
                                <div class="help-block-custom">Maximum concurrent students permitted for this class.</div>
                            </div>
                        </div>

                        <div class="row" style="margin-top: 10px;">
                            <div class="col-md-12">
                                <label style="display:block; margin-bottom:8px; font-weight:600;">Interactive Features & Tools Allowed:</label>
                            </div>

                            <div class="col-md-3 col-sm-6">
                                <label class="perm-checkbox-item">
                                    <input type="checkbox" name="allow_audio" value="1" <?php if(!empty($allow_audio)) echo 'checked="checked"'; ?>>
                                    <span><i class="fa fa-microphone text-success"></i> Allow Audio</span>
                                </label>
                            </div>

                            <div class="col-md-3 col-sm-6">
                                <label class="perm-checkbox-item">
                                    <input type="checkbox" name="allow_video" value="1" <?php if(!empty($allow_video)) echo 'checked="checked"'; ?>>
                                    <span><i class="fa fa-video-camera text-success"></i> Allow Video</span>
                                </label>
                            </div>

                            <div class="col-md-3 col-sm-6">
                                <label class="perm-checkbox-item">
                                    <input type="checkbox" name="allow_recording" value="1" <?php if(!empty($allow_recording)) echo 'checked="checked"'; ?>>
                                    <span><i class="fa fa-dot-circle-o text-danger"></i> Allow Recording</span>
                                </label>
                            </div>

                            <div class="col-md-3 col-sm-6">
                                <label class="perm-checkbox-item">
                                    <input type="checkbox" name="allow_chats" value="1" <?php if(!empty($allow_chats)) echo 'checked="checked"'; ?>>
                                    <span><i class="fa fa-comments text-primary"></i> Allow Chat</span>
                                </label>
                            </div>

                            <div class="col-md-3 col-sm-6">
                                <label class="perm-checkbox-item">
                                    <input type="checkbox" name="allow_polls" value="1" <?php if(!empty($allow_polls)) echo 'checked="checked"'; ?>>
                                    <span><i class="fa fa-bar-chart text-warning"></i> Allow Polls</span>
                                </label>
                            </div>

                            <div class="col-md-3 col-sm-6">
                                <label class="perm-checkbox-item">
                                    <input type="checkbox" name="allow_quiz" value="1" <?php if(!empty($allow_quiz)) echo 'checked="checked"'; ?>>
                                    <span><i class="fa fa-question-circle text-info"></i> Allow Quiz</span>
                                </label>
                            </div>

                            <div class="col-md-3 col-sm-6">
                                <label class="perm-checkbox-item">
                                    <input type="checkbox" name="allow_screen_sharing" value="1" <?php if(!empty($allow_screen_sharing)) echo 'checked="checked"'; ?>>
                                    <span><i class="fa fa-desktop text-purple"></i> Screen Sharing</span>
                                </label>
                            </div>
                        </div>

                        <!-- 4. LIVE BOARD LINKS -->
                        <!-- <div class="form-section-header" style="margin-top:15px;">
                            <i class="fa fa-link"></i> 4. TutorArc Live Whiteboard Links
                        </div>

                        <div class="form-group">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                                <label style="margin:0;">Session ID (Auto-Created by API) <span class="text-danger">*</span></label>
                                <button type="button" class="btn btn-xs btn-default" onclick="regenerateSession();" title="Generate New Session ID & Links">
                                    <i class="fa fa-refresh"></i> Regenerate
                                </button>
                            </div>
                            <input type="text" name="session_id" id="session_id" class="form-control" value="<?php echo htmlspecialchars($session_id); ?>" required />
                        </div>

                        <div class="form-group">
                            <label>Teacher Live Board URL <span class="text-danger">*</span></label>
                            <div class="input-group">
                                <input type="url" name="teacher_link" id="teacher_link" class="form-control" value="<?php echo htmlspecialchars($teacher_link); ?>" required />
                                <span class="input-group-btn">
                                    <button type="button" class="btn btn-default" onclick="copyInputVal('teacher_link', this)"><i class="fa fa-copy"></i> Copy</button>
                                </span>
                            </div>
                            <div class="help-block-custom">Instructor board URL returned by TutorArc for presenting and whiteboard controls.</div>
                        </div>

                        <div class="form-group">
                            <label>Student Live Board URL <span class="text-danger">*</span></label>
                            <div class="input-group">
                                <input type="url" name="student_link" id="student_link" class="form-control" value="<?php echo htmlspecialchars($student_link); ?>" required />
                                <span class="input-group-btn">
                                    <button type="button" class="btn btn-default" onclick="copyInputVal('student_link', this)"><i class="fa fa-copy"></i> Copy</button>
                                </span>
                            </div>
                            <div class="help-block-custom">Interactive student whiteboard board URL returned by TutorArc.</div>
                        </div>

                        <div class="form-group">
                            <label>Lecture Recording URL (Optional)</label>
                            <input type="url" name="recording_url" id="recording_url" class="form-control" placeholder="https://..." value="<?php echo htmlspecialchars($recording_url); ?>" />
                            <div class="help-block-custom">Video stream or S3 recording available after lecture is finished.</div>
                        </div> -->

                        <!-- SUBMIT BUTTONS -->
                        <div style="margin-top:20px; border-top: 1px solid #e6e6e6; padding-top: 15px;">
                            <button type="submit" class="btn btn-primary" style="font-weight:600; padding: 6px 18px;">
                                <i class="fa fa-check-circle"></i> <?php echo $is_edit ? "UPDATE LIVE CLASS" : "SCHEDULE LIVE CLASS (API)"; ?>
                            </button>
                            <a href="live-class<?php echo $extn; ?>" class="btn btn-default" style="margin-left:8px;">
                                Cancel
                            </a>
                        </div>

                    </div>
                </form>

            </div>
        </section>
    </div>

    <?php include 'footer.php'; ?>
</div>

<?php include 'plugin.php'; ?>
</body>
</html>
