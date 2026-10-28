<?php
include 'check.php';
$pageurl = "live-class";
$tbl_name = "tutorarc_live_class";
$pagename = "Live Class";
$mintablewidth = "950px";
$color3 = "#F7F7F7";
$page = @$_GET['page'];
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

// Function to Sync Live Classes from TutorArc GET API (Clears old data and populates fresh data)
function sync_tutorarc_classes($con, $tbl_name, $api_base, $api_key, $teacher_id = '', $filter = '') {
    $all_items = [];
    $page_num = 1;
    $limit_num = 100;
    $has_error = false;
    $api_success = false;

    // Fetch all pages from TutorArc GET API
    while (true) {
        $url = "{$api_base}/class?page=" . (int)$page_num . "&limit=" . (int)$limit_num;
        if (!empty($teacher_id)) {
            $url .= "&teacherId=" . urlencode($teacher_id);
        }
        if (!empty($filter)) {
            $url .= "&filter=" . urlencode($filter);
        }

        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'X-API-Key: ' . $api_key,
            'Content-Type: application/json'
        ]);
        curl_setopt($ch, CURLOPT_TIMEOUT, 20);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);

        $response = curl_exec($ch);
        $http_code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($http_code == 200 && !empty($response)) {
            $api_success = true;
            $res = json_decode($response, true);
            $items = $res['data'] ?? [];
            if (is_array($items)) {
                foreach ($items as $item) {
                    $all_items[] = $item;
                }
                // If fewer items than limit, we reached the end of list
                if (count($items) < $limit_num) {
                    break;
                }
                $page_num++;
            } else {
                break;
            }
        } else {
            if ($page_num == 1) {
                $has_error = true;
            }
            break;
        }
    }

    if (!$api_success || $has_error) {
        return -1; // Indicates API error
    }

    // Remove all old data as requested
    mysqli_query($con, "TRUNCATE TABLE `$tbl_name`");

    $synced_count = 0;
    foreach ($all_items as $item) {
        $session_id = $con->real_escape_string($item['sessionId'] ?? '');
        if (empty($session_id)) continue;

        $tutorarc_class_id = (int)($item['id'] ?? 0);
        $title = $con->real_escape_string($item['name'] ?? 'Live Class');
        $crm_class_id = $con->real_escape_string($item['description'] ?? '');
        $crm_teacher_id = !empty($teacher_id) ? $con->real_escape_string($teacher_id) : 'Teacher';
        $start_time = !empty($item['startTime']) ? date('Y-m-d H:i:s', strtotime($item['startTime'])) : date('Y-m-d H:i:s');
        $duration = (int)($item['duration'] ?? 60);
        $status = in_array($item['status'] ?? '', ['scheduled', 'in_progress', 'completed', 'cancelled']) ? $item['status'] : 'scheduled';
        $teacher_link = $con->real_escape_string($item['teacherLink'] ?? '');
        $student_link = $con->real_escape_string($item['studentLink'] ?? '');
        $recording_url = !empty($item['recordingUrl']) ? $con->real_escape_string($item['recordingUrl']) : null;
        $is_restricted = !empty($item['isRestricted']) ? 1 : 0;
        $max_students = (int)($item['maxStudents'] ?? 20);
        $allow_audio = isset($item['allowAudio']) ? (int)$item['allowAudio'] : 1;
        $allow_video = isset($item['allowVideo']) ? (int)$item['allowVideo'] : 1;
        $allow_recording = isset($item['allowRecording']) ? (int)$item['allowRecording'] : 1;
        $allow_polls = isset($item['allowPolls']) ? (int)$item['allowPolls'] : 1;
        $allow_quiz = isset($item['allowQuiz']) ? (int)$item['allowQuiz'] : 1;
        $allow_chats = isset($item['allowChats']) ? (int)$item['allowChats'] : 1;
        $allow_screen_sharing = isset($item['allowScreenSharing']) ? (int)$item['allowScreenSharing'] : 1;
        $ended_at = !empty($item['endedAt']) ? date('Y-m-d H:i:s', strtotime($item['endedAt'])) : null;

        $rec_sql = $recording_url !== null ? "'$recording_url'" : "NULL";
        $ended_sql = $ended_at !== null ? "'$ended_at'" : "NULL";

        $ins_sql = "INSERT INTO `$tbl_name` (
            `crm_class_id`, `crm_teacher_id`, `tutorarc_class_id`, `session_id`,
            `teacher_link`, `student_link`, `title`, `start_time`,
            `duration_minutes`, `is_restricted`, `status`, `max_students`,
            `allow_audio`, `allow_video`, `allow_recording`, `allow_polls`,
            `allow_quiz`, `allow_chats`, `allow_screen_sharing`, `recording_url`, `ended_at`
        ) VALUES (
            '$crm_class_id', '$crm_teacher_id', '$tutorarc_class_id', '$session_id',
            '$teacher_link', '$student_link', '$title', '$start_time',
            '$duration', '$is_restricted', '$status', '$max_students',
            '$allow_audio', '$allow_video', '$allow_recording', '$allow_polls',
            '$allow_quiz', '$allow_chats', '$allow_screen_sharing', $rec_sql, $ended_sql
        )";
        mysqli_query($con, $ins_sql);
        $synced_count++;
    }

    return $synced_count;
}

if ($has_live_access) {

    // ==========================================
    // ACTION: SYNC FROM TUTORARC API
    // ==========================================
    if (@$_GET['mode'] == "sync_api") {
        $teacher_param = @$_GET['teacher'] ?? '';
        $filter_param  = @$_GET['filter_time'] ?? '';
        $synced = sync_tutorarc_classes($con, $tbl_name, $tutorarc_api_base, $tutorarc_api_key, $teacher_param, $filter_param);
        mysqli_close($con);
        if ($synced >= 0) {
            $msg = "Old data removed. $synced live classes synced from TutorArc API successfully..";
        } else {
            $msg = "Error connecting to TutorArc API. Please check your API key or network connection..";
        }
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?status=" . urlencode(@$_GET['status'] ?? '') . "&search=" . urlencode(@$_GET['search'] ?? '') . "&message=" . urlencode($msg) . "'>";
        exit(0);
    }

    // ==========================================
    // ACTION: BULK DELETE
    // ==========================================
    else if (@$_POST['action'] == 'Delete' && !empty($_POST['ids'])) {
        $clean_ids = array_map(function($id) use ($con) {
            return "'" . mysqli_real_escape_string($con, $id) . "'";
        }, $_POST['ids']);
        $id_list = implode(",", $clean_ids);

        $sql = "DELETE FROM `$tbl_name` WHERE id IN ($id_list)";
        if (!mysqli_query($con, $sql)) {
            die('Error: ' . mysqli_error($con));
        }
        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?status=" . urlencode(@$_GET['status'] ?? '') . "&is_restricted=" . urlencode(@$_GET['is_restricted'] ?? '') . "&search=" . urlencode(@$_GET['search'] ?? '') . "&page=$page&message=$pagename deleted..'>";
        exit(0);
    }

    // ==========================================
    // ACTION: BULK ACTIVE (ON)
    // ==========================================
    else if (@$_POST['action'] == 'ON' && !empty($_POST['ids'])) {
        $clean_ids = array_map(function($id) use ($con) {
            return "'" . mysqli_real_escape_string($con, $id) . "'";
        }, $_POST['ids']);
        $id_list = implode(",", $clean_ids);

        $sql = "UPDATE `$tbl_name` SET status='in_progress' WHERE id IN ($id_list)";
        if (!mysqli_query($con, $sql)) {
            die('Error: ' . mysqli_error($con));
        }
        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?status=" . urlencode(@$_GET['status'] ?? '') . "&is_restricted=" . urlencode(@$_GET['is_restricted'] ?? '') . "&search=" . urlencode(@$_GET['search'] ?? '') . "&page=$page&message=$pagename Status Updated..'>";
        exit(0);
    }

    // ==========================================
    // ACTION: BULK INACTIVE (OFF)
    // ==========================================
    else if (@$_POST['action'] == 'OFF' && !empty($_POST['ids'])) {
        $clean_ids = array_map(function($id) use ($con) {
            return "'" . mysqli_real_escape_string($con, $id) . "'";
        }, $_POST['ids']);
        $id_list = implode(",", $clean_ids);

        $sql = "UPDATE `$tbl_name` SET status='cancelled' WHERE id IN ($id_list)";
        if (!mysqli_query($con, $sql)) {
            die('Error: ' . mysqli_error($con));
        }
        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?status=" . urlencode(@$_GET['status'] ?? '') . "&is_restricted=" . urlencode(@$_GET['is_restricted'] ?? '') . "&search=" . urlencode(@$_GET['search'] ?? '') . "&page=$page&message=$pagename Status Updated...'>";
        exit(0);
    }

    // ==========================================
    // ACTION: SINGLE ROW QUICK STATUS CHANGE
    // ==========================================
    else if (@$_GET['mode'] == "change_status" && !empty($_GET['id']) && !empty($_GET['to'])) {
        $to_status = mysqli_real_escape_string($con, $_GET['to']);
        $row_id    = (int)$_GET['id'];

        $sql = "UPDATE `$tbl_name` SET status='$to_status' WHERE id='$row_id'";
        if ($to_status == 'completed') {
            $sql = "UPDATE `$tbl_name` SET status='$to_status', ended_at=NOW() WHERE id='$row_id'";
        }
        if (!mysqli_query($con, $sql)) {
            die('Error: ' . mysqli_error($con));
        }
        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?status=" . urlencode(@$_GET['status'] ?? '') . "&is_restricted=" . urlencode(@$_GET['is_restricted'] ?? '') . "&search=" . urlencode(@$_GET['search'] ?? '') . "&page=$page&message=Class status updated to " . ucfirst($to_status) . "...'>";
        exit(0);
    }

    // ==========================================
    // ACTION: SINGLE ROW DELETE
    // ==========================================
    else if (@$_GET['mode'] == "delete" && !empty($_GET['id'])) {
        $row_id = (int)$_GET['id'];
        $sql = "DELETE FROM `$tbl_name` WHERE id='$row_id'";
        if (!mysqli_query($con, $sql)) {
            die('Error: ' . mysqli_error($con));
        }
        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?status=" . urlencode(@$_GET['status'] ?? '') . "&is_restricted=" . urlencode(@$_GET['is_restricted'] ?? '') . "&search=" . urlencode(@$_GET['search'] ?? '') . "&page=$page&message=$pagename deleted successfully...'>";
        exit(0);
    }

    else {
?>
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title><?php echo $pagename ?></title>
    <?php include 'bootstrap.php'; ?>
    <script type="text/javascript">
        function copyToClipboard(text, btnElement) {
            if (!text || text.trim() === '') {
                alert('No link available to copy.');
                return;
            }
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(text).then(function() {
                    alert('Link copied to clipboard!');
                }).catch(function() {
                    copyFallback(text);
                });
            } else {
                copyFallback(text);
            }
        }
        function copyFallback(text) {
            var tempInput = document.createElement("input");
            tempInput.value = text;
            document.body.appendChild(tempInput);
            tempInput.select();
            document.execCommand("copy");
            document.body.removeChild(tempInput);
            alert('Link copied to clipboard!');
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
                <li class="active"><a href="<?php echo $pageurl ?>" style="color:#0000FF; text-transform:uppercase;"><?php echo $pagename ?> <i class="fa fa-refresh"></i></a></li>
            </ol>
        </section><br/>

        <div style="height:17px;"></div>

        <section class="content" style="background:#FFF;">
            <div class="tab-content">
                <?php include 'messagedisplay.php'; ?>

                <!-- TOP CONTROLS & ADD NEW CLASS BUTTON -->
                <form name="find" action="" method="get">
                    <input type="hidden" name="status" value="<?php echo htmlspecialchars(@$_GET['status'] ?? ''); ?>">
                    <input type="hidden" name="is_restricted" value="<?php echo htmlspecialchars(@$_GET['is_restricted'] ?? ''); ?>">
                    <input type="hidden" name="teacher" value="<?php echo htmlspecialchars(@$_GET['teacher'] ?? ''); ?>">
                    <input type="hidden" name="filter_time" value="<?php echo htmlspecialchars(@$_GET['filter_time'] ?? ''); ?>">

                    <div class="box-header with-border" style="background-color: #E6E6E6; text-transform:uppercase;">
                        <table width="100%" border="0">
                            <tr>
                                <td>
                                    <?php if ($can_manage_class) { ?>
                                        <a href="add-live-class<?php echo $extn; ?>" style="text-decoration:none;">
                                            <button type="button" class="btn btn-primary btn-sm" style="text-transform:uppercase;">
                                                <i class="fa fa-plus-square"></i> ADD NEW <?php echo $pagename ?>
                                            </button>
                                        </a>
                                        <a href="<?php echo $pageurl; ?>?mode=sync_api<?php echo !empty($_GET['teacher']) ? '&teacher='.urlencode($_GET['teacher']) : ''; ?><?php echo !empty($_GET['filter_time']) ? '&filter_time='.urlencode($_GET['filter_time']) : ''; ?>" style="text-decoration:none; margin-left:6px;">
                                            <button type="button" class="btn btn-success btn-sm" style="text-transform:uppercase;" title="Sync live classes directly from TutorArc API">
                                                <i class="fa fa-cloud-download"></i> SYNC FROM TUTORARC
                                            </button>
                                        </a>
                                    <?php } ?>
                                </td>
                                <td align="right">
                                    <input type="text" name="search" id="search" style="width:220px; height:32px;border-radius:0px; border:1px solid #CCC; padding-left:5px;background: #FFF url('images/searchbg.gif') right no-repeat;" placeholder="Search" onKeyDown="if (event.keyCode == 13) { this.form.submit(); return false; }" value="<?php echo htmlspecialchars(@$_GET['search'] ?? '') ?>" />
                                </td>
                            </tr>
                        </table>
                    </div>
                </form>
                  
                <div style="width:100%; height:5px;">&nbsp;</div>        

                <!-- STATS SUMMARY CARDS -->
                <?php
                $qstats = mysqli_fetch_array(mysqli_query($con, "
                    SELECT 
                        COUNT(CASE WHEN status='scheduled' THEN id END) AS scheduled_count,
                        COUNT(CASE WHEN status='in_progress' THEN id END) AS live_count,
                        COUNT(CASE WHEN status='completed' THEN id END) AS completed_count,
                        COUNT(CASE WHEN status='cancelled' THEN id END) AS cancelled_count
                    FROM `$tbl_name`
                "));
                $stat_sched = $qstats['scheduled_count'] ?? 0;
                $stat_live  = $qstats['live_count'] ?? 0;
                $stat_comp  = $qstats['completed_count'] ?? 0;
                $stat_canc  = $qstats['cancelled_count'] ?? 0;
                ?>
                <div class="row">
                    <a href="<?php echo $pageurl ?>?status=scheduled">
                        <div class="col-lg-3 col-xs-6">
                            <div class="small-box bg-aqua">
                                <div class="inner">Scheduled <span class="hidem">Classes</span> : <b style="font-size:15px;"><?php echo $stat_sched ?></b></div>
                            </div>
                        </div>
                    </a>
                    <a href="<?php echo $pageurl ?>?status=in_progress">
                        <div class="col-lg-3 col-xs-6">
                            <div class="small-box bg-green-gradient">
                                <div class="inner">Live Now <span class="hidem">Classes</span> : <b style="font-size:15px;"><?php echo $stat_live ?></b></div>
                            </div>
                        </div>
                    </a>
                    <a href="<?php echo $pageurl ?>?status=completed">
                        <div class="col-lg-3 col-xs-6">
                            <div class="small-box bg-yellow-gradient">
                                <div class="inner">Completed <span class="hidem">Classes</span> : <b style="font-size:15px;"><?php echo $stat_comp ?></b></div>
                            </div>
                        </div>
                    </a>
                    <a href="<?php echo $pageurl ?>?status=cancelled">
                        <div class="col-lg-3 col-xs-6">
                            <div class="small-box bg-red-active">
                                <div class="inner">Cancelled <span class="hidem">Classes</span> : <b style="font-size:15px;"><?php echo $stat_canc ?></b></div>
                            </div>
                        </div>
                    </a>
                </div>
                        
                <!-- FILTER BAR (WITH TEACHER FROM HRMEMBERS AND TIME FILTERS) -->
                <form action="" method="get" name="form2">
                    <div class="row hidem">
                        <div class="box-body">
                            <div class="box-header with-border" style="background-color: #E6E6E6;"> 
                                
                                <!-- Teacher / Staff Filter from HRMembers -->
                                <icon class="btn bg-white margin">
                                    <select name="teacher" class="form-control" style="width:190px;">
                                        <option value="">All Staff Instructors</option>
                                        <?php
                                        $res_fac_filt = mysqli_query($con, "SELECT ID, pre, name, role, sessionid FROM `25_admin_sr` WHERE type='Staff' AND hide='0' AND status='1' ORDER BY name ASC");
                                        if ($res_fac_filt) {
                                            while ($tf_row = mysqli_fetch_array($res_fac_filt)) {
                                                $t_display = trim($tf_row['pre'] . " " . $tf_row['name']);
                                                $t_val = !empty($tf_row['name']) ? $tf_row['name'] : $tf_row['sessionid'];
                                                $sel = (@$_GET['teacher'] == $t_val || @$_GET['teacher'] == $t_display) ? 'selected="selected"' : '';
                                                echo "<option value='" . htmlspecialchars($t_val) . "' $sel>" . htmlspecialchars($t_display) . "</option>";
                                            }
                                        }
                                        ?>
                                    </select>
                                </icon>

                                <!-- Time / Date Filter (Today, Upcoming, Past) -->
                                <icon class="btn bg-white margin">
                                    <select name="filter_time" class="form-control" style="width:140px;">
                                        <option value="">All Dates</option>
                                        <option value="today" <?php if(@$_GET['filter_time'] == "today") echo 'selected="selected"'; ?>>Today's Classes</option>
                                        <option value="upcoming" <?php if(@$_GET['filter_time'] == "upcoming") echo 'selected="selected"'; ?>>Upcoming</option>
                                        <option value="past" <?php if(@$_GET['filter_time'] == "past") echo 'selected="selected"'; ?>>Past Classes</option>
                                    </select>
                                </icon>

                                <!-- Status Filter -->
                                <icon class="btn bg-white margin">
                                    <select name="status" class="form-control" style="width:150px;">
                                        <option value="">All Statuses</option>
                                        <option value="scheduled" <?php if(@$_GET['status'] == "scheduled") echo 'selected="selected"'; ?>>Scheduled</option>
                                        <option value="in_progress" <?php if(@$_GET['status'] == "in_progress") echo 'selected="selected"'; ?>>Live Now (In Progress)</option>
                                        <option value="completed" <?php if(@$_GET['status'] == "completed") echo 'selected="selected"'; ?>>Completed</option>
                                        <option value="cancelled" <?php if(@$_GET['status'] == "cancelled") echo 'selected="selected"'; ?>>Cancelled</option>
                                    </select>
                                </icon>

                                <!-- Access Level Filter -->
                                <icon class="btn bg-white margin">
                                    <select name="is_restricted" class="form-control" style="width:160px;">
                                        <option value="">All Access Levels</option>
                                        <option value="0" <?php if(@$_GET['is_restricted'] === "0") echo 'selected="selected"'; ?>>Public (All Students)</option>
                                        <option value="1" <?php if(@$_GET['is_restricted'] === "1") echo 'selected="selected"'; ?>>Restricted Access</option>
                                    </select>
                                </icon>
                                     
                                <icon class="btn bg-white margin">
                                    <button type="submit" class="btn btn-primary"><i class="fa fa-fw fa-search"></i> VIEW</button>
                                    <?php if(!empty($_GET['status']) || (isset($_GET['is_restricted']) && $_GET['is_restricted'] !== '') || !empty($_GET['teacher']) || !empty($_GET['filter_time']) || !empty($_GET['search'])) { ?>
                                        <a href="<?php echo $pageurl; ?>" class="btn btn-default"><i class="fa fa-times"></i> RESET</a>
                                    <?php } ?>
                                </icon>
                            </div>
                        </div>
                    </div>
                </form>
         
                <!-- DATA TABLE QUERY & RENDERING -->
                <div class="row">
                    <div class="col-xs-12">            
                        <div class="box-body table-responsive no-padding">                
                        <?php
                        $search = @$_GET['search']; 
                        $adjacents = 10;
                        
                        $conditions = [];
                        if (!empty($_GET['status'])) {
                            $st = mysqli_real_escape_string($con, $_GET['status']);
                            $conditions[] = "`status`='$st'";
                        }
                        if (isset($_GET['is_restricted']) && $_GET['is_restricted'] !== '') {
                            $res_val = (int)$_GET['is_restricted'];
                            $conditions[] = "`is_restricted`='$res_val'";
                        }
                        if (!empty($_GET['teacher'])) {
                            $tc_val = mysqli_real_escape_string($con, $_GET['teacher']);
                            $conditions[] = "`crm_teacher_id`='$tc_val'";
                        }
                        if (!empty($_GET['filter_time'])) {
                            if ($_GET['filter_time'] == 'today') {
                                $conditions[] = "DATE(`start_time`) = CURDATE()";
                            } elseif ($_GET['filter_time'] == 'upcoming') {
                                $conditions[] = "`start_time` >= NOW()";
                            } elseif ($_GET['filter_time'] == 'past') {
                                $conditions[] = "`start_time` < NOW()";
                            }
                        }

                        if (!empty($search)) {
                            $search_esc = mysqli_real_escape_string($con, $search);
                            $conditions[] = "(`title` LIKE '%$search_esc%' OR `crm_teacher_id` LIKE '%$search_esc%' OR `session_id` LIKE '%$search_esc%' OR `crm_class_id` LIKE '%$search_esc%')";
                        }

                        $where_clause = "";
                        if (count($conditions) > 0) {
                            $where_clause = " WHERE " . implode(' AND ', $conditions);
                        }

                        $query_count = "SELECT COUNT(*) as num FROM `$tbl_name`" . $where_clause;
                        $total_pages_res = mysqli_query($con, $query_count);
                        $total_pages = 0;
                        if ($total_pages_res) {
                            $row_count = mysqli_fetch_array($total_pages_res);
                            $total_pages = (int)($row_count['num'] ?? 0);
                        }
                        $tnum = $total_pages;
                        
                        $targetpage = "$pageurl?status=" . urlencode(@$_GET['status'] ?? '') . "&is_restricted=" . urlencode(@$_GET['is_restricted'] ?? '') . "&teacher=" . urlencode(@$_GET['teacher'] ?? '') . "&filter_time=" . urlencode(@$_GET['filter_time'] ?? '') . "&search=" . urlencode($search ?? '');
                        $limit = 50;

                        if ($page == "" || $page == "0" || $page == "1") {
                            $tnum = $total_pages;
                        } else {
                            $tnum = $total_pages - ($limit * ($page - 1));
                        }

                        $start = ($page) ? (($page - 1) * $limit) : 0;
                        
                        $sql = "SELECT * FROM `$tbl_name`" . $where_clause . " ORDER BY start_time DESC, id DESC LIMIT $start, $limit";
                        $result = mysqli_query($con, $sql);
                        
                        if ($page == 0 || $page == "") $page = 1;
                        $prev = $page - 1;
                        $next = $page + 1;
                        $lastpage = ceil($total_pages / $limit);
                        
                        $pagination = "";
                        if ($lastpage > 1) {    
                            $pagination .= "<div class=\"pagination\">";
                            if ($page > 1) 
                                $pagination .= "<a href=\"$targetpage&page=$prev\">Previous</a>";
                            else
                                $pagination .= "<span class=\"disabled\">Previous</span>";    
                            
                            for ($counter = 1; $counter <= $lastpage; $counter++) {
                                if ($counter == $page)
                                    $pagination .= "<span class=\"current\">$counter</span>";
                                else
                                    $pagination .= "<a href=\"$targetpage&page=$counter\">$counter</a>";                    
                            }
                            
                            if ($page < $lastpage) 
                                $pagination .= "<a href=\"$targetpage&page=$next\">Next</a>";
                            else
                                $pagination .= "<span class=\"disabled\">Next</span>";
                            $pagination .= "</div>\n";        
                        }
                        ?>

                        <?php if ($total_pages >= 1) { ?> 
                        <form name="delete" id="frmCompare" class="frmCompare" action="<?php echo $pageurl ?>?status=<?php echo urlencode(@$_GET['status'] ?? '') ?>&is_restricted=<?php echo urlencode(@$_GET['is_restricted'] ?? '') ?>&teacher=<?php echo urlencode(@$_GET['teacher'] ?? '') ?>&filter_time=<?php echo urlencode(@$_GET['filter_time'] ?? '') ?>&search=<?php echo urlencode($search ?? '') ?>&page=<?php echo $page ?>" method="post"> 
                            <?php include 'controltable.php'; ?>
                              
                            <?php
                            echo "<TABLE width=100% border=1 cellpadding=1 cellspacing=1 bgcolor='#CCC' align='center' id='tblData' style='min-width:$mintablewidth; border:1px solid #CCC; border-collapse:collapse'> 
                            <tr height='33' align='center' class='theader' bgcolor='#CCC' style='font-weight:bold;'>";
                            echo "<td width='50'>SN</td>";
                            if ($can_manage_class) { echo "<td width='40'>#</td>"; }
                            echo "<td width='100' align='left' style='padding-left:5px;'>Status</td>";
                            echo "<td align='left' style='padding-left:5px;'>Class Details & Permissions</td>";
                            echo "<td width='140' align='left' style='padding-left:5px;'>Staff Instructor</td>";
                            echo "<td width='140'>Scheduled Time</td>";
                            echo "<td width='85'>Duration & Cap</td>";
                            echo "<td width='100'>Teacher Link</td>";
                            echo "<td width='100'>Student Link</td>";
                            echo "<td width='65'>Record</td>";
                            echo "<td width='70'>Action</td>";
                            echo "</tr>";
                            ?>

                            <?php
                            $bgcolor = "$color3";
                            while ($row = mysqli_fetch_array($result)) {
                                if ($bgcolor == '#F8F8FF' || $bgcolor == "$color3") {
                                    $bgcolor = '#ffffff';
                                } else {
                                    $bgcolor = '#F8F8FF';
                                }

                                $status = $row['status'] ?? 'scheduled';
                                if ($status == 'in_progress') {
                                    $status_badge = "<img src='images/green.png' width='14'> <span style='color:#009966; font-weight:bold;'>Live Now</span>";
                                } elseif ($status == 'scheduled') {
                                    $status_badge = "<img src='images/green.png' width='14'> <span style='color:#0000FF; font-weight:bold;'>Scheduled</span>";
                                } elseif ($status == 'completed') {
                                    $status_badge = "<span style='color:#666666; font-weight:bold;'>Completed</span>";
                                } elseif ($status == 'cancelled') {
                                    $status_badge = "<img src='images/red.png' width='14'> <span style='color:#FF0000; font-weight:bold;'>Cancelled</span>";
                                } else {
                                    $status_badge = htmlspecialchars($status);
                                }

                                $formatted_time = date('d/m/Y, h:i A', strtotime($row['start_time']));
                                $t_link = htmlspecialchars($row['teacher_link'] ?? '');
                                $s_link = htmlspecialchars($row['student_link'] ?? '');
                                $rec_link = htmlspecialchars($row['recording_url'] ?? '');
                            ?>
                            <tr bgcolor="<?php echo $bgcolor; ?>" height="32" align="center" class="tcontent">
                                <td style="padding:2px;"><b><?php echo $tnum; ?></b></td>
                                <?php if ($can_manage_class) { ?>
                                    <td style="padding:2px;"><input type="checkbox" class="td" name="ids[]" value="<?php echo $row['id']; ?>" style="cursor:pointer;"></td>
                                <?php } ?>

                                <td align="left" style="padding:5px;">
                                    <?php echo $status_badge; ?>
                                    <?php if (!empty($row['is_restricted'])) { ?>
                                        <br/><span class="label label-warning" style="font-size:9px;">Restricted</span>
                                    <?php } ?>
                                </td>

                                <td align="left" style="padding:5px;">
                                    <b><?php echo htmlspecialchars($row['title']); ?></b>
                                    <?php if ($can_manage_class) { ?>
                                        <a href="add-live-class<?php echo $extn; ?>?id=<?php echo urlencode($row['session_id']); ?>">
                                            <img src="images/edit.png" title="Edit">
                                        </a>
                                    <?php } ?>
                                    <div style="font-size:11px; color:#666; margin-top:2px;">
                                        <span>Session: <strong><?php echo htmlspecialchars($row['session_id']); ?></strong></span>
                                        <?php if (!empty($row['crm_class_id'])) { ?>
                                            | <span>Course: <?php echo htmlspecialchars($row['crm_class_id']); ?></span>
                                        <?php } ?>
                                    </div>
                                    <div style="margin-top:3px; font-size:11px;" title="TutorArc Plan Permissions">
                                        <span title="<?php echo !empty($row['allow_audio']) ? 'Audio Enabled' : 'Audio Disabled'; ?>" style="margin-right:4px; color:<?php echo !empty($row['allow_audio']) ? '#009966' : '#ccc'; ?>;"><i class="fa fa-microphone"></i></span>
                                        <span title="<?php echo !empty($row['allow_video']) ? 'Video Enabled' : 'Video Disabled'; ?>" style="margin-right:4px; color:<?php echo !empty($row['allow_video']) ? '#009966' : '#ccc'; ?>;"><i class="fa fa-video-camera"></i></span>
                                        <span title="<?php echo !empty($row['allow_recording']) ? 'Recording Enabled' : 'Recording Disabled'; ?>" style="margin-right:4px; color:<?php echo !empty($row['allow_recording']) ? '#e74c3c' : '#ccc'; ?>;"><i class="fa fa-circle"></i></span>
                                        <span title="<?php echo !empty($row['allow_chats']) ? 'Chat Enabled' : 'Chat Disabled'; ?>" style="margin-right:4px; color:<?php echo !empty($row['allow_chats']) ? '#3c8dbc' : '#ccc'; ?>;"><i class="fa fa-comments"></i></span>
                                        <span title="<?php echo !empty($row['allow_polls']) ? 'Polls Enabled' : 'Polls Disabled'; ?>" style="margin-right:4px; color:<?php echo !empty($row['allow_polls']) ? '#f39c12' : '#ccc'; ?>;"><i class="fa fa-bar-chart"></i></span>
                                        <span title="<?php echo !empty($row['allow_quiz']) ? 'Quiz Enabled' : 'Quiz Disabled'; ?>" style="margin-right:4px; color:<?php echo !empty($row['allow_quiz']) ? '#00c0ef' : '#ccc'; ?>;"><i class="fa fa-question-circle"></i></span>
                                        <span title="<?php echo !empty($row['allow_screen_sharing']) ? 'Screen Sharing Enabled' : 'Screen Sharing Disabled'; ?>" style="margin-right:4px; color:<?php echo !empty($row['allow_screen_sharing']) ? '#605ca8' : '#ccc'; ?>;"><i class="fa fa-desktop"></i></span>
                                    </div>
                                </td>

                                <td align="left" style="padding:5px;">
                                    <b><?php echo htmlspecialchars($row['crm_teacher_id']); ?></b>
                                </td>

                                <td style="padding:5px; font-size:12px;">
                                    <?php echo $formatted_time; ?>
                                </td>

                                <td style="padding:5px; font-size:12px;">
                                    <strong><?php echo (int)($row['duration_minutes'] ?? 60); ?> min</strong>
                                    <div style="font-size:11px; color:#555; margin-top:2px;" title="Max Students Capacity">
                                        <i class="fa fa-users text-primary"></i> Max: <?php echo (int)($row['max_students'] ?? 20); ?>
                                    </div>
                                </td>

                                <!-- TEACHER LIVE BOARD BUTTON -->
                                <td style="padding:5px;">
                                    <?php if (!empty($t_link)) { ?>
                                        <a href="<?php echo $t_link; ?>" target="_blank" onclick="return confirm('Are you sure you want to go live with this class?');" class="btn btn-primary btn-xs" style="font-size:11px;" title="Open Teacher Live Board">
                                            <i class="fa fa-external-link"></i> Host
                                        </a>
                                        <a href="javascript:void(0);" onclick="copyToClipboard('<?php echo addslashes($t_link); ?>', this);" title="Copy Teacher Board Link" style="color:#333; margin-left:2px;">
                                            <i class="fa fa-copy"></i>
                                        </a>
                                    <?php } else { ?>
                                        -
                                    <?php } ?>
                                </td>

                                <!-- STUDENT LIVE BOARD BUTTON -->
                                <td style="padding:5px;">
                                    <?php if (!empty($s_link)) { ?>
                                        <a href="<?php echo $s_link; ?>" target="_blank" class="btn btn-info btn-xs" style="font-size:11px;" title="Open Student Live Board">
                                            <i class="fa fa-user"></i> Join
                                        </a>
                                        <a href="javascript:void(0);" onclick="copyToClipboard('<?php echo addslashes($s_link); ?>', this);" title="Copy Student Link" style="color:#333; margin-left:2px;">
                                            <i class="fa fa-copy"></i>
                                        </a>
                                    <?php } else { ?>
                                        -
                                    <?php } ?>
                                </td>

                                <!-- RECORDING -->
                                <td style="padding:5px;">
                                    <?php if (!empty($rec_link)) { ?>
                                        <a href="<?php echo $rec_link; ?>" target="_blank" style="color:#FF0000;" title="Watch Recording"><i class="fa fa-youtube-play fa-1x" style="font-size:16px;"></i></a>
                                    <?php } else { ?>
                                        -
                                    <?php } ?>
                                </td>

                                <!-- ACTIONS -->
                                <td align="center" style="padding:5px;">
                                    <?php if ($can_manage_class) { ?>
                                        <a href="add-live-class<?php echo $extn; ?>?id=<?php echo urlencode($row['session_id']); ?>" title="Edit">
                                            <img src="images/edit.png">
                                        </a>
                                    <?php } ?>
                                    <?php if ($can_manage_class) { ?>
                                        <a href="<?php echo $pageurl; ?>?mode=delete&id=<?php echo $row['id']; ?>" onclick="return confirm('Are you sure to delete this live class?');" title="Delete" style="margin-left:3px;">
                                            <img src="images/delete.png" width="16">
                                        </a>
                                    <?php } ?>
                                </td>
                            </tr>
                            <?php
                                $tnum = $tnum - 1;     
                            }
                            echo "</TABLE>";
                            ?>
                        </form>
                        <script type='text/javascript'>
                            var selected = $('#frmCompare :checkbox:checked').length;
                            function verifCompare() {
                                var agree = confirm("Are you sure to take the action...");
                                if (agree)
                                    return true;
                                else
                                    return false;
                            }

                            $(document).ready(function() {
                                $('#frmCompare :checkbox').change(function() {
                                    selected = $('#frmCompare :checkbox:checked').length;
                                    if (selected >= 1) {
                                        $('div#btnCompare').show();
                                    } else {
                                        $('div#btnCompare').hide();
                                    }
                                });
                            });
                        </script>
                        <br/><br/>
                        <?php } else { ?>
                            <div align="center" class="nodata" style="padding-top:100px; padding-bottom:50px;"><img src="images/nodata.gif" /></div>
                        <?php } ?>

                        </div>
                    </div>
                </div>

            </div>
        </section>
    </div>
    
    <?php include 'footer.php'; ?>
</div>

<?php include 'plugin.php'; ?>

<script type="text/javascript">
$(document).ready(function() {
    $('#search').keyup(function() {
        searchdiv($(this).val());
    });
});

function searchdiv(inputVal) {
    var table = $('#tblData');
    table.find('tr').each(function(index, row) {
        var allCells = $(row).find('td');
        if (allCells.length > 0) {
            var found = false;
            allCells.each(function(index, td) {
                var regExp = new RegExp(inputVal, 'i');
                if (regExp.test($(td).text())) {
                    found = true;
                    return false;
                }
            });
            if (found == true) $(row).show();
            else $(row).hide();
        }
    });
}
</script>
</body>
</html>
<?php 
    mysqli_close($con);
    } 
} else {
    mysqli_close($con);
    echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=error'>";
    exit(0);
}
?>