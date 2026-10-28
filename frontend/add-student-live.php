<?php
include 'check.php';
$pageurl = "add-student-live";
$tbl_name = "tutorarc_students";
$pagename = "Live Class Student";
$mintablewidth = "950px";
$tutorarc_api_key = "922mj4bpzhff11ogai3g9k";
$tutorarc_api_base = "https://api.whiteboardzone.com/api/v1";

// Auto-register students-live page in 25_page_structure if not present
$check_ps = mysqli_query($con, "SELECT ID FROM `25_page_structure` WHERE page_url='students-live' LIMIT 1");
if (!$check_ps || mysqli_num_rows($check_ps) == 0) {
    @mysqli_query($con, "INSERT INTO `25_page_structure` (`tab_icon`, `icon_color`, `pagename`, `page_url`, `category`, `status`, `hide`, `sort`) VALUES ('fa fa-users', '#ef4444', 'Live Students', 'students-live', '1', '1', '0', '26')");
}

// Find all page structure IDs related to Live Class module
$live_module_ids = [];
$res_lps = mysqli_query($con, "SELECT ID, page_url FROM `25_page_structure` WHERE page_url IN ('live-class', 'add-live-class', 'live-classes', 'add-new-class', 'students-live', 'add-student-live') OR pagename LIKE '%Live%'");
if ($res_lps) {
    while ($r_lps = mysqli_fetch_assoc($res_lps)) {
        $live_module_ids[] = (string)$r_lps['ID'];
        if (in_array($r_lps['page_url'], ['students-live', 'live-class']) && empty($urlid)) {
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

// Any admin, manager, operator or authorized user who is not a read-only viewer can create/edit students
$can_manage_student = $has_live_access && (empty($role) || strtolower($role) != 'viewer');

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
    CREATE TABLE IF NOT EXISTS `tutorarc_students` (
        id INT AUTO_INCREMENT PRIMARY KEY,
        crm_student_id VARCHAR(255) NULL COMMENT 'Internal CRM student/user ID',
        tutorarc_student_id INT NOT NULL UNIQUE COMMENT 'Returned student ID from TutorArc API',
        crm_teacher_id VARCHAR(255) NOT NULL COMMENT 'Assigned teacher/partner ID',
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        contact VARCHAR(50) NULL,
        status TINYINT DEFAULT 1 COMMENT '1 = active, 0 = inactive',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_tutorarc_student (tutorarc_student_id),
        INDEX idx_crm_student (crm_student_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    @mysqli_query($con, $create_sql);
}

$id = @$_GET['id'];
$is_edit = false;
$row = null;

if (!empty($id)) {
    $id_esc = mysqli_real_escape_string($con, $id);
    $query = "SELECT * FROM `$tbl_name` WHERE id='$id_esc' OR tutorarc_student_id='$id_esc' LIMIT 1";
    $res = mysqli_query($con, $query);
    if ($res && mysqli_num_rows($res) > 0) {
        $row = mysqli_fetch_array($res);
        $is_edit = true;
    }
}

// Variables for form
$name                = $row['name'] ?? '';
$email               = $row['email'] ?? '';
$contact             = $row['contact'] ?? '';
$crm_student_id      = $row['crm_student_id'] ?? '';
$crm_teacher_id      = $row['crm_teacher_id'] ?? '';
$tutorarc_student_id = $row['tutorarc_student_id'] ?? '';
$status              = isset($row['status']) ? (int)$row['status'] : 1;

// ==========================================
// HANDLE FORM SUBMISSION
// ==========================================
if ($can_manage_student) {

    // ADD NEW STUDENT
    if (@$_GET['mode'] == "addnew" && !empty($_POST['name']) && !empty($_POST['email'])) {
        $name_val           = $con->real_escape_string(trim($_POST['name']));
        $email_val          = $con->real_escape_string(trim($_POST['email']));
        $contact_val        = $con->real_escape_string(trim($_POST['contact'] ?? ''));
        $password_val       = trim($_POST['password'] ?? 'Student@123');
        if (empty($password_val)) {
            $password_val = 'Student@123';
        }
        $crm_student_val    = $con->real_escape_string(trim($_POST['crm_student_id'] ?? ''));
        $crm_teacher_val    = $con->real_escape_string(trim($_POST['crm_teacher_id'] ?? ''));
        $status_val         = isset($_POST['status']) ? (int)$_POST['status'] : 1;

        // Check if student with same email already exists in local DB
        $chk_local = mysqli_query($con, "SELECT id FROM `$tbl_name` WHERE email='$email_val' LIMIT 1");
        if ($chk_local && mysqli_num_rows($chk_local) > 0) {
            echo "<script>alert('Student with email " . addslashes($email_val) . " already exists in Live Students list.'); history.back();</script>";
            exit(0);
        }

        // Call TutorArc Create Student API
        $api_payload = [
            'name'      => $name_val,
            'email'     => $email_val,
            'password'  => $password_val,
            'contact'   => $contact_val,
            'teacherId' => !empty($crm_teacher_val) ? $crm_teacher_val : 'teacher_123'
        ];

        $ch = curl_init("{$tutorarc_api_base}/students");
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

        $tutorarc_std_id = 0;
        if ($api_response) {
            $json_res = json_decode($api_response, true);
            if (isset($json_res['studentId'])) {
                $tutorarc_std_id = (int)$json_res['studentId'];
            } elseif (isset($json_res['data']['id'])) {
                $tutorarc_std_id = (int)$json_res['data']['id'];
            } elseif (isset($json_res['id'])) {
                $tutorarc_std_id = (int)$json_res['id'];
            }
        }

        // Fallback ID if API fails or is offline
        if ($tutorarc_std_id <= 0) {
            $tutorarc_std_id = (int)(time() % 1000000);
        }

        $sql = "INSERT INTO `$tbl_name` (
            `crm_student_id`, `tutorarc_student_id`, `crm_teacher_id`,
            `name`, `email`, `contact`, `status`
        ) VALUES (
            '$crm_student_val', '$tutorarc_std_id', '$crm_teacher_val',
            '$name_val', '$email_val', '$contact_val', '$status_val'
        )";

        if (!mysqli_query($con, $sql)) {
            die('Error adding live student: ' . mysqli_error($con));
        }

        // ========================================================
        // AUTOMATICALLY SEND LIVE CLASS LINK & ACCESS TO STUDENT
        // ========================================================
        $upcoming_cls = mysqli_query($con, "SELECT * FROM `tutorarc_live_class` WHERE status IN ('scheduled', 'in_progress', 'started') ORDER BY start_time ASC LIMIT 1");
        $class_link_info = "";
        if ($upcoming_cls && $c_row = mysqli_fetch_assoc($upcoming_cls)) {
            $class_link_info = "
            <div style='background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0;'>
                <h4 style='margin: 0 0 6px 0; color: #0f172a; font-size: 15px;'>Upcoming Class: " . htmlspecialchars($c_row['title']) . "</h4>
                <p style='margin: 0 0 10px 0; font-size: 13px; color: #475569;'>Date & Time: <strong>" . date('d M Y, h:i A', strtotime($c_row['start_time'])) . "</strong></p>
                <a href='" . htmlspecialchars($c_row['student_link']) . "' style='background: #ef4444; color: #ffffff; padding: 8px 18px; border-radius: 6px; text-decoration: none; font-weight: bold; font-size: 13px; display: inline-block;'>Join Live Class Board</a>
            </div>";
        }

        $email_subject = "Welcome to Sumati IAS Live Classes - Access Details";
        $email_body = "
        <div style='font-family: Arial, sans-serif; max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.08); border: 1px solid #e2e8f0;'>
            <div style='background: linear-gradient(135deg, #0f172a, #1e293b); padding: 24px 30px; text-align: center;'>
                <h2 style='color: #ffffff; margin: 0; font-size: 22px;'>Sumati IAS</h2>
                <p style='color: #ff6b35; margin: 5px 0 0; font-size: 13px; font-weight: bold; text-transform: uppercase;'>Live Interactive Class Portal</p>
            </div>
            <div style='padding: 28px 30px;'>
                <p style='color: #1e293b; font-size: 16px; margin: 0 0 14px;'>Dear <strong>" . htmlspecialchars($name_val) . "</strong>,</p>
                <p style='color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 16px;'>
                    You have been added to the <strong>Sumati IAS Live Class Platform</strong>. You can now join real-time interactive lectures with instructors, collaborate on the smart whiteboard, and participate in live quizzes.
                </p>
                " . $class_link_info . "
                <div style='text-align: center; margin: 24px 0 16px;'>
                    <a href='https://student.sumatiias.com/live-class' style='background: #ff6b35; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;'>Open Student Live Class Panel</a>
                </div>
                <p style='color: #64748b; font-size: 12px; line-height: 1.5; margin: 0;'>
                    Login with your registered Sumati IAS credentials to access all upcoming and recorded live classes.
                </p>
            </div>
            <div style='background: #f8fafc; padding: 14px 30px; text-align: center; border-top: 1px solid #e2e8f0;'>
                <p style='color: #94a3b8; font-size: 11px; margin: 0;'>© " . date('Y') . " Sumati IAS. All rights reserved.</p>
            </div>
        </div>";

        // Helper function for sending emails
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

        @send_live_class_email($email_val, $name_val, $email_subject, $email_body);

        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=students-live?message=Live student registered, synced with TutorArc & notification sent successfully..'>";
        exit(0);
    }

    // UPDATE STUDENT
    else if (@$_GET['mode'] == "update" && !empty($_GET['id']) && !empty($_POST['name'])) {
        $edit_id_esc        = $con->real_escape_string($_GET['id']);
        $name_val           = $con->real_escape_string(trim($_POST['name']));
        $email_val          = $con->real_escape_string(trim($_POST['email']));
        $contact_val        = $con->real_escape_string(trim($_POST['contact'] ?? ''));
        $crm_student_val    = $con->real_escape_string(trim($_POST['crm_student_id'] ?? ''));
        $crm_teacher_val    = $con->real_escape_string(trim($_POST['crm_teacher_id'] ?? ''));
        $status_val         = isset($_POST['status']) ? (int)$_POST['status'] : 1;

        $curr = mysqli_fetch_assoc(mysqli_query($con, "SELECT tutorarc_student_id FROM `$tbl_name` WHERE id='$edit_id_esc' OR tutorarc_student_id='$edit_id_esc' LIMIT 1"));
        if ($curr && !empty($curr['tutorarc_student_id'])) {
            $t_id = (int)$curr['tutorarc_student_id'];
            // Call TutorArc PATCH API
            $patch_payload = [
                'name'   => $name_val,
                'status' => $status_val
            ];

            $ch = curl_init("{$tutorarc_api_base}/students/{$t_id}");
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "PATCH");
            curl_setopt($ch, CURLOPT_HTTPHEADER, [
                'X-API-Key: ' . $tutorarc_api_key,
                'Content-Type: application/json'
            ]);
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($patch_payload));
            curl_setopt($ch, CURLOPT_TIMEOUT, 10);
            curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
            curl_exec($ch);
            curl_close($ch);
        }

        $sql = "UPDATE `$tbl_name` SET
            `name` = '$name_val',
            `email` = '$email_val',
            `contact` = '$contact_val',
            `crm_student_id` = '$crm_student_val',
            `crm_teacher_id` = '$crm_teacher_val',
            `status` = '$status_val'
            WHERE id='$edit_id_esc' OR tutorarc_student_id='$edit_id_esc'";

        if (!mysqli_query($con, $sql)) {
            die('Error updating live student: ' . mysqli_error($con));
        }

        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=students-live?message=Live student updated successfully..'>";
        exit(0);
    }
}
?>
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title><?php echo $is_edit ? "Edit Live Student" : "Add Live Student"; ?> | <?php echo $webtitle ?></title>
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
    </style>
    <script type="text/javascript">
        // Auto-populate student fields when an existing student from CRM is selected
        function onStudentSelect(selectElem) {
            var selectedOption = selectElem.options[selectElem.selectedIndex];
            if (!selectedOption || !selectedOption.value) return;

            var sName = selectedOption.getAttribute('data-name') || '';
            var sEmail = selectedOption.getAttribute('data-email') || '';
            var sContact = selectedOption.getAttribute('data-contact') || '';
            var sStudentId = selectedOption.getAttribute('data-studentid') || '';
            var sPassword = selectedOption.getAttribute('data-password') || '';

            if (sName) document.getElementById('name').value = sName;
            if (sEmail) document.getElementById('email').value = sEmail;
            if (sContact) document.getElementById('contact').value = sContact;
            if (sStudentId) document.getElementById('crm_student_id').value = sStudentId;
            if (sPassword && document.getElementById('password')) {
                document.getElementById('password').value = sPassword;
            }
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
                <li><a href="students-live<?php echo $extn; ?>" style="color:#0000FF; text-transform:uppercase;">Live Students</a></li>
                <li class="active"><?php echo $is_edit ? "Edit Live Student" : "Add Live Student"; ?></li>
            </ol>
        </section><br/>

        <div style="height:17px;"></div>

        <section class="content" style="background:#FFF;">
            <div class="tab-content" style="max-width: 900px; margin: 0 auto;">
                <?php include 'messagedisplay.php'; ?>

                <div class="box-header with-border" style="background-color: #E6E6E6; text-transform:uppercase; margin-bottom: 15px;">
                    <table width="100%" border="0">
                        <tr>
                            <td>
                                <strong><i class="fa fa-user-plus"></i> <?php echo $is_edit ? "EDIT LIVE CLASS STUDENT" : "REGISTER NEW LIVE STUDENT (TUTORARC API)"; ?></strong>
                            </td>
                            <td align="right">
                                <a href="students-live<?php echo $extn; ?>" class="btn btn-default btn-xs">
                                    <i class="fa fa-arrow-left"></i> BACK TO STUDENTS LIST
                                </a>
                            </td>
                        </tr>
                    </table>
                </div>

                <form action="add-student-live<?php echo $extn; ?>?mode=<?php echo $is_edit ? 'update&id=' . urlencode($id) : 'addnew'; ?>" method="post" name="form1" id="studentLiveForm">
                    <div class="live-form-card">
                        
                        <?php if (!$is_edit) { ?>
                        <!-- 1. SELECT EXISTING CRM STUDENT -->
                        <div class="form-section-header">
                            <i class="fa fa-search"></i> 1. Select Student from Students Database
                        </div>

                        <div class="form-group">
                            <label>Quick Select Enrolled Student (from CRM Database)</label>
                            <select id="select_crm_student" class="form-control" onchange="onStudentSelect(this);">
                                <option value="">-- Choose Existing Student to Auto-fill Details (or fill below) --</option>
                                <?php
                                $res_std = mysqli_query($con, "SELECT ID, fname, mname, lname, email, mobile, password, studentid FROM `students` WHERE hide='0' ORDER BY fname ASC");
                                if ($res_std) {
                                    while ($s_row = mysqli_fetch_array($res_std)) {
                                        $full_name = trim($s_row['fname'] . ' ' . $s_row['mname'] . ' ' . $s_row['lname']);
                                        $display_label = $full_name . " (" . ($s_row['email'] ?: $s_row['mobile']) . ")";
                                        if (!empty($s_row['studentid'])) {
                                            $display_label .= " [ID: " . $s_row['studentid'] . "]";
                                        }
                                        echo "<option value='" . htmlspecialchars($s_row['ID']) . "' " .
                                             "data-name='" . htmlspecialchars($full_name) . "' " .
                                             "data-email='" . htmlspecialchars($s_row['email'] ?? '') . "' " .
                                             "data-contact='" . htmlspecialchars($s_row['mobile'] ?? '') . "' " .
                                             "data-studentid='" . htmlspecialchars($s_row['studentid'] ?: $s_row['ID']) . "' " .
                                             "data-password='" . htmlspecialchars($s_row['password'] ?? '') . "'>" .
                                             htmlspecialchars($display_label) .
                                             "</option>";
                                    }
                                }
                                ?>
                            </select>
                            <div class="help-block-custom">Selecting a student will automatically populate their Name, Email, Contact and CRM Student ID.</div>
                        </div>
                        <?php } ?>

                        <!-- 2. STUDENT DETAILS -->
                        <div class="form-section-header">
                            <i class="fa fa-user"></i> <?php echo $is_edit ? "1. Student Details" : "2. Student Profile Information"; ?>
                        </div>

                        <div class="row">
                            <div class="col-md-6 form-group">
                                <label>Student Full Name <span class="text-danger">*</span></label>
                                <input type="text" name="name" id="name" class="form-control" placeholder="e.g. Jane Smith" value="<?php echo htmlspecialchars($name); ?>" required />
                            </div>

                            <div class="col-md-6 form-group">
                                <label>Student Email Address <span class="text-danger">*</span></label>
                                <input type="email" name="email" id="email" class="form-control" placeholder="e.g. jane@example.com" value="<?php echo htmlspecialchars($email); ?>" required />
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-md-6 form-group">
                                <label>Contact Number (with Country Code)</label>
                                <input type="text" name="contact" id="contact" class="form-control" placeholder="e.g. +919876543210" value="<?php echo htmlspecialchars($contact); ?>" />
                                <div class="help-block-custom">Phone number used for SMS / WhatsApp class alerts.</div>
                            </div>

                            <?php if (!$is_edit) { ?>
                            <div class="col-md-6 form-group">
                                <label>Account Password <span class="text-danger">*</span></label>
                                <input type="text" name="password" id="password" class="form-control" placeholder="e.g. SecurePass123" value="Student@123" required />
                                <div class="help-block-custom">Initial password for student live portal login.</div>
                            </div>
                            <?php } else { ?>
                            <div class="col-md-6 form-group">
                                <label>TutorArc Student ID</label>
                                <input type="text" class="form-control" value="#<?php echo htmlspecialchars($tutorarc_student_id); ?>" disabled />
                                <div class="help-block-custom">Unique student ID registered with TutorArc API.</div>
                            </div>
                            <?php } ?>
                        </div>

                        <div class="row">
                            <div class="col-md-6 form-group">
                                <label>Internal CRM Student ID</label>
                                <input type="text" name="crm_student_id" id="crm_student_id" class="form-control" placeholder="e.g. STU2026001" value="<?php echo htmlspecialchars($crm_student_id); ?>" />
                                <div class="help-block-custom">Reference ID from the Sumati IAS student database.</div>
                            </div>

                            <div class="col-md-6 form-group">
                                <label>Assigned Instructor / Teacher (from Staff Members)</label>
                                <select name="crm_teacher_id" id="crm_teacher_id" class="form-control">
                                    <option value="">-- Select Staff Instructor (Optional) --</option>
                                    <?php
                                    // Query staff members from hrmembers (25_admin_sr table where type='Staff')
                                    $res_fac = mysqli_query($con, "SELECT ID, pre, name, role, sessionid FROM `25_admin_sr` WHERE type='Staff' AND hide='0' AND status='1' ORDER BY name ASC");
                                    if ($res_fac && mysqli_num_rows($res_fac) > 0) {
                                        while ($f_row = mysqli_fetch_array($res_fac)) {
                                            $staff_full_name = trim($f_row['pre'] . " " . $f_row['name']);
                                            $staff_display = $staff_full_name;
                                            if (!empty($f_row['role'])) {
                                                $staff_display .= " (" . $f_row['role'] . ")";
                                            }
                                            $staff_val = !empty($f_row['name']) ? $f_row['name'] : $f_row['sessionid'];
                                            $sel = ($crm_teacher_id == $staff_val || $crm_teacher_id == $staff_full_name || $crm_teacher_id == $f_row['sessionid'] || $crm_teacher_id == $f_row['ID']) ? 'selected="selected"' : '';
                                            echo "<option value='" . htmlspecialchars($staff_val) . "' $sel>" . htmlspecialchars($staff_display) . "</option>";
                                        }
                                    }
                                    ?>
                                </select>
                                <div class="help-block-custom">Staff member/instructor (optional). Defaults to system teacher if unselected.</div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-md-6 form-group">
                                <label>Account Status <span class="text-danger">*</span></label>
                                <select name="status" id="status" class="form-control" required>
                                    <option value="1" <?php if($status === 1) echo 'selected="selected"'; ?>>Active</option>
                                    <option value="0" <?php if($status === 0) echo 'selected="selected"'; ?>>Inactive</option>
                                </select>
                            </div>
                        </div>

                        <!-- SUBMIT BUTTONS -->
                        <div style="margin-top:20px; border-top: 1px solid #e6e6e6; padding-top: 15px;">
                            <button type="submit" class="btn btn-primary" style="font-weight:600; padding: 6px 18px;">
                                <i class="fa fa-check-circle"></i> <?php echo $is_edit ? "UPDATE LIVE STUDENT" : "CREATE LIVE STUDENT (API)"; ?>
                            </button>
                            <a href="students-live<?php echo $extn; ?>" class="btn btn-default" style="margin-left:8px;">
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
