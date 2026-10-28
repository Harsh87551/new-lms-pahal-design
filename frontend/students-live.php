<?php
include 'check.php';
$pageurl = "students-live";
$tbl_name = "tutorarc_students";
$pagename = "Live Class Students";
$mintablewidth = "950px";
$color3 = "#F7F7F7";
$page = @$_GET['page'];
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

// Function to sync students from TutorArc API (Clears old data and populates fresh data)
function sync_tutorarc_students($con, $tbl_name, $api_base, $api_key, $teacher_id = '') {
    $all_items = [];
    $page_num = 1;
    $limit_num = 100;
    $has_error = false;
    $api_success = false;

    // Fetch all pages from TutorArc GET API
    while (true) {
        $url = "{$api_base}/students?page=" . (int)$page_num . "&limit=" . (int)$limit_num;
        if (!empty($teacher_id)) {
            $url .= "&teacherId=" . urlencode($teacher_id);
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
        $tutorarc_student_id = (int)($item['id'] ?? 0);
        if ($tutorarc_student_id <= 0) continue;

        $name = $con->real_escape_string($item['name'] ?? 'Student');
        $email = $con->real_escape_string($item['email'] ?? '');
        $contact = $con->real_escape_string($item['contact'] ?? ($item['phone'] ?? ''));
        $teacher_val = $con->real_escape_string($item['teacherId'] ?? (!empty($teacher_id) ? $teacher_id : 'Default'));
        $status = isset($item['status']) ? (int)$item['status'] : 1;

        $ins = "INSERT INTO `$tbl_name` (
            `tutorarc_student_id`, `crm_teacher_id`, `name`, `email`, `contact`, `status`
        ) VALUES (
            '$tutorarc_student_id', '$teacher_val', '$name', '$email', '$contact', '$status'
        )";
        mysqli_query($con, $ins);
        $synced_count++;
    }

    return $synced_count;
}

if ($has_live_access) {

    // ==========================================
    // ACTION: SYNC FROM TUTORARC STUDENTS API
    // ==========================================
    if (@$_GET['mode'] == "sync_api") {
        $teacher_param = @$_GET['teacher'] ?? '';
        $synced = sync_tutorarc_students($con, $tbl_name, $tutorarc_api_base, $tutorarc_api_key, $teacher_param);
        mysqli_close($con);
        if ($synced >= 0) {
            $msg = "Old data removed. $synced live students synced from TutorArc API successfully..";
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
        foreach ($_POST['ids'] as $row_id) {
            $row_id = (int)$row_id;
            $r = mysqli_fetch_assoc(mysqli_query($con, "SELECT tutorarc_student_id FROM `$tbl_name` WHERE id='$row_id' LIMIT 1"));
            if ($r && !empty($r['tutorarc_student_id'])) {
                $t_id = (int)$r['tutorarc_student_id'];
                // Call TutorArc DELETE API
                $ch = curl_init("{$tutorarc_api_base}/students/{$t_id}");
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "DELETE");
                curl_setopt($ch, CURLOPT_HTTPHEADER, [
                    'X-API-Key: ' . $tutorarc_api_key
                ]);
                curl_setopt($ch, CURLOPT_TIMEOUT, 10);
                curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
                curl_exec($ch);
                curl_close($ch);
            }
            mysqli_query($con, "DELETE FROM `$tbl_name` WHERE id='$row_id'");
        }
        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?status=" . urlencode(@$_GET['status'] ?? '') . "&search=" . urlencode(@$_GET['search'] ?? '') . "&page=$page&message=Selected live students deleted..'>";
        exit(0);
    }

    // ==========================================
    // ACTION: BULK ACTIVE (ON)
    // ==========================================
    else if (@$_POST['action'] == 'ON' && !empty($_POST['ids'])) {
        foreach ($_POST['ids'] as $row_id) {
            $row_id = (int)$row_id;
            $r = mysqli_fetch_assoc(mysqli_query($con, "SELECT tutorarc_student_id FROM `$tbl_name` WHERE id='$row_id' LIMIT 1"));
            if ($r && !empty($r['tutorarc_student_id'])) {
                $t_id = (int)$r['tutorarc_student_id'];
                $ch = curl_init("{$tutorarc_api_base}/students/{$t_id}");
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "PATCH");
                curl_setopt($ch, CURLOPT_HTTPHEADER, [
                    'X-API-Key: ' . $tutorarc_api_key,
                    'Content-Type: application/json'
                ]);
                curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode(['status' => 1]));
                curl_setopt($ch, CURLOPT_TIMEOUT, 10);
                curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
                curl_exec($ch);
                curl_close($ch);
            }
            mysqli_query($con, "UPDATE `$tbl_name` SET status='1' WHERE id='$row_id'");
        }
        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?status=" . urlencode(@$_GET['status'] ?? '') . "&search=" . urlencode(@$_GET['search'] ?? '') . "&page=$page&message=Live students status updated to Active..'>";
        exit(0);
    }

    // ==========================================
    // ACTION: BULK INACTIVE (OFF)
    // ==========================================
    else if (@$_POST['action'] == 'OFF' && !empty($_POST['ids'])) {
        foreach ($_POST['ids'] as $row_id) {
            $row_id = (int)$row_id;
            $r = mysqli_fetch_assoc(mysqli_query($con, "SELECT tutorarc_student_id FROM `$tbl_name` WHERE id='$row_id' LIMIT 1"));
            if ($r && !empty($r['tutorarc_student_id'])) {
                $t_id = (int)$r['tutorarc_student_id'];
                $ch = curl_init("{$tutorarc_api_base}/students/{$t_id}");
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "PATCH");
                curl_setopt($ch, CURLOPT_HTTPHEADER, [
                    'X-API-Key: ' . $tutorarc_api_key,
                    'Content-Type: application/json'
                ]);
                curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode(['status' => 0]));
                curl_setopt($ch, CURLOPT_TIMEOUT, 10);
                curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
                curl_exec($ch);
                curl_close($ch);
            }
            mysqli_query($con, "UPDATE `$tbl_name` SET status='0' WHERE id='$row_id'");
        }
        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?status=" . urlencode(@$_GET['status'] ?? '') . "&search=" . urlencode(@$_GET['search'] ?? '') . "&page=$page&message=Live students status updated to Inactive..'>";
        exit(0);
    }

    // ==========================================
    // ACTION: SINGLE ROW DELETE
    // ==========================================
    else if (@$_GET['mode'] == "delete" && !empty($_GET['id'])) {
        $row_id = (int)$_GET['id'];
        $r = mysqli_fetch_assoc(mysqli_query($con, "SELECT tutorarc_student_id FROM `$tbl_name` WHERE id='$row_id' LIMIT 1"));
        if ($r && !empty($r['tutorarc_student_id'])) {
            $t_id = (int)$r['tutorarc_student_id'];
            $ch = curl_init("{$tutorarc_api_base}/students/{$t_id}");
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "DELETE");
            curl_setopt($ch, CURLOPT_HTTPHEADER, [
                'X-API-Key: ' . $tutorarc_api_key
            ]);
            curl_setopt($ch, CURLOPT_TIMEOUT, 10);
            curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
            curl_exec($ch);
            curl_close($ch);
        }
        mysqli_query($con, "DELETE FROM `$tbl_name` WHERE id='$row_id'");
        mysqli_close($con);
        echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?status=" . urlencode(@$_GET['status'] ?? '') . "&search=" . urlencode(@$_GET['search'] ?? '') . "&page=$page&message=Live student deleted successfully...'>";
        exit(0);
    }

    else {
?>
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title><?php echo $pagename ?> | <?php echo $webtitle ?></title>
    <?php include 'bootstrap.php'; ?>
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

                <!-- TOP CONTROLS & ADD NEW STUDENT BUTTON -->
                <form name="find" action="" method="get">
                    <input type="hidden" name="status" value="<?php echo htmlspecialchars(@$_GET['status'] ?? ''); ?>">
                    <input type="hidden" name="teacher" value="<?php echo htmlspecialchars(@$_GET['teacher'] ?? ''); ?>">

                    <div class="box-header with-border" style="background-color: #E6E6E6; text-transform:uppercase;">
                        <table width="100%" border="0">
                            <tr>
                                <td>
                                    <?php if ($can_manage_student) { ?>
                                        <a href="add-student-live<?php echo $extn; ?>" style="text-decoration:none;">
                                            <button type="button" class="btn btn-primary btn-sm" style="text-transform:uppercase;">
                                                <i class="fa fa-plus-square"></i> ADD NEW LIVE STUDENT
                                            </button>
                                        </a>
                                        <a href="<?php echo $pageurl; ?>?mode=sync_api<?php echo !empty($_GET['teacher']) ? '&teacher='.urlencode($_GET['teacher']) : ''; ?>" style="text-decoration:none; margin-left:6px;">
                                            <button type="button" class="btn btn-success btn-sm" style="text-transform:uppercase;" title="Sync students directly from TutorArc API">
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
                        COUNT(CASE WHEN status='1' THEN id END) AS active_count,
                        COUNT(CASE WHEN status='0' THEN id END) AS inactive_count,
                        COUNT(id) AS total_count
                    FROM `$tbl_name`
                "));
                $stat_act = $qstats['active_count'] ?? 0;
                $stat_inact = $qstats['inactive_count'] ?? 0;
                $stat_total = $qstats['total_count'] ?? 0;
                ?>
                <div class="row">
                    <a href="<?php echo $pageurl ?>?status=1">
                        <div class="col-lg-4 col-xs-6">
                            <div class="small-box bg-green-gradient">
                                <div class="inner">Active Live Students : <b style="font-size:15px;"><?php echo $stat_act ?></b></div>
                            </div>
                        </div>
                    </a>
                    <a href="<?php echo $pageurl ?>?status=0">
                        <div class="col-lg-4 col-xs-6">
                            <div class="small-box bg-yellow-gradient">
                                <div class="inner">Inactive Live Students : <b style="font-size:15px;"><?php echo $stat_inact ?></b></div>
                            </div>
                        </div>
                    </a>
                    <a href="<?php echo $pageurl ?>">
                        <div class="col-lg-4 col-xs-6">
                            <div class="small-box bg-aqua">
                                <div class="inner">Total Registered Students : <b style="font-size:15px;"><?php echo $stat_total ?></b></div>
                            </div>
                        </div>
                    </a>
                </div>
                        
                <!-- FILTER BAR -->
                <form action="" method="get" name="form2">
                    <div class="row hidem">
                        <div class="box-body">
                            <div class="box-header with-border" style="background-color: #E6E6E6;"> 
                                
                                <!-- Staff / Instructor Filter from HRMembers -->
                                <icon class="btn bg-white margin">
                                    <select name="teacher" class="form-control" style="width:220px;">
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

                                <!-- Status Filter -->
                                <icon class="btn bg-white margin">
                                    <select name="status" class="form-control" style="width:160px;">
                                        <option value="">All Statuses</option>
                                        <option value="1" <?php if(@$_GET['status'] === "1") echo 'selected="selected"'; ?>>Active</option>
                                        <option value="0" <?php if(@$_GET['status'] === "0") echo 'selected="selected"'; ?>>Inactive</option>
                                    </select>
                                </icon>
                                     
                                <icon class="btn bg-white margin">
                                    <button type="submit" class="btn btn-primary"><i class="fa fa-fw fa-search"></i> VIEW</button>
                                    <?php if(isset($_GET['status']) && $_GET['status'] !== '' || !empty($_GET['teacher']) || !empty($_GET['search'])) { ?>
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
                        if (isset($_GET['status']) && $_GET['status'] !== '') {
                            $st = (int)$_GET['status'];
                            $conditions[] = "`status`='$st'";
                        }
                        if (!empty($_GET['teacher'])) {
                            $tc_val = mysqli_real_escape_string($con, $_GET['teacher']);
                            $conditions[] = "`crm_teacher_id`='$tc_val'";
                        }

                        if (!empty($search)) {
                            $search_esc = mysqli_real_escape_string($con, $search);
                            $conditions[] = "(`name` LIKE '%$search_esc%' OR `email` LIKE '%$search_esc%' OR `contact` LIKE '%$search_esc%' OR `crm_student_id` LIKE '%$search_esc%' OR `tutorarc_student_id` LIKE '%$search_esc%')";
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
                        
                        $targetpage = "$pageurl?status=" . urlencode(@$_GET['status'] ?? '') . "&teacher=" . urlencode(@$_GET['teacher'] ?? '') . "&search=" . urlencode($search ?? '');
                        $limit = 50;

                        if ($page == "" || $page == "0" || $page == "1") {
                            $tnum = $total_pages;
                        } else {
                            $tnum = $total_pages - ($limit * ($page - 1));
                        }

                        $start = ($page) ? (($page - 1) * $limit) : 0;
                        
                        $sql = "SELECT * FROM `$tbl_name`" . $where_clause . " ORDER BY id DESC LIMIT $start, $limit";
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
                        <form name="delete" id="frmCompare" class="frmCompare" action="<?php echo $pageurl ?>?status=<?php echo urlencode(@$_GET['status'] ?? '') ?>&teacher=<?php echo urlencode(@$_GET['teacher'] ?? '') ?>&search=<?php echo urlencode($search ?? '') ?>&page=<?php echo $page ?>" method="post"> 
                            <?php include 'controltable.php'; ?>
                              
                            <?php
                            echo "<TABLE width=100% border=1 cellpadding=1 cellspacing=1 bgcolor='#CCC' align='center' id='tblData' style='min-width:$mintablewidth; border:1px solid #CCC; border-collapse:collapse'> 
                            <tr height='33' align='center' class='theader' bgcolor='#CCC' style='font-weight:bold;'>";
                            echo "<td width='50'>SN</td>";
                            if ($admin == "1" || $role != "Viewer") { echo "<td width='40'>#</td>"; }
                            echo "<td width='90' align='left' style='padding-left:5px;'>Status</td>";
                            echo "<td align='left' style='padding-left:5px;'>Student Name & IDs</td>";
                            echo "<td width='180' align='left' style='padding-left:5px;'>Email Address</td>";
                            echo "<td width='130' align='left' style='padding-left:5px;'>Contact No</td>";
                            echo "<td width='160' align='left' style='padding-left:5px;'>Assigned Instructor</td>";
                            echo "<td width='110'>Registered On</td>";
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

                                $status_badge = ($row['status'] == 1) 
                                    ? "<img src='images/green.png' width='14'> <span style='color:#009966; font-weight:bold;'>Active</span>" 
                                    : "<img src='images/red.png' width='14'> <span style='color:#FF0000; font-weight:bold;'>Inactive</span>";

                                $formatted_time = !empty($row['created_at']) ? date('d/m/Y', strtotime($row['created_at'])) : '-';
                            ?>
                            <tr bgcolor="<?php echo $bgcolor; ?>" height="32" align="center" class="tcontent">
                                <td style="padding:2px;"><b><?php echo $tnum; ?></b></td>
                                <?php if ($admin == "1" || $role != "Viewer") { ?>
                                    <td style="padding:2px;"><input type="checkbox" class="td" name="ids[]" value="<?php echo $row['id']; ?>" style="cursor:pointer;"></td>
                                <?php } ?>

                                <td align="left" style="padding:5px;">
                                    <?php echo $status_badge; ?>
                                </td>

                                <td align="left" style="padding:5px;">
                                    <b><?php echo htmlspecialchars($row['name']); ?></b>
                                    <?php if ($admin == "1" || $role == "Manager") { ?>
                                        <a href="add-student-live<?php echo $extn; ?>?id=<?php echo urlencode($row['id']); ?>">
                                            <img src="images/edit.png" title="Edit">
                                        </a>
                                    <?php } ?>
                                    <div style="font-size:11px; color:#666; margin-top:2px;">
                                        <span>TutorArc ID: <strong>#<?php echo htmlspecialchars($row['tutorarc_student_id']); ?></strong></span>
                                        <?php if (!empty($row['crm_student_id'])) { ?>
                                            | <span>CRM Student ID: <?php echo htmlspecialchars($row['crm_student_id']); ?></span>
                                        <?php } ?>
                                    </div>
                                </td>

                                <td align="left" style="padding:5px; font-size:12px;">
                                    <?php echo htmlspecialchars($row['email']); ?>
                                </td>

                                <td align="left" style="padding:5px; font-size:12px;">
                                    <?php echo htmlspecialchars($row['contact'] ?? '-'); ?>
                                </td>

                                <td align="left" style="padding:5px;">
                                    <b><?php echo htmlspecialchars($row['crm_teacher_id']); ?></b>
                                </td>

                                <td style="padding:5px; font-size:12px;">
                                    <?php echo $formatted_time; ?>
                                </td>

                                <!-- ACTIONS -->
                                <td align="center" style="padding:5px;">
                                    <?php if ($can_manage_student) { ?>
                                        <a href="add-student-live<?php echo $extn; ?>?id=<?php echo urlencode($row['id']); ?>" title="Edit">
                                            <img src="images/edit.png">
                                        </a>
                                    <?php } ?>
                                    <?php if ($can_manage_student) { ?>
                                        <a href="<?php echo $pageurl; ?>?mode=delete&id=<?php echo $row['id']; ?>" onclick="return confirm('Are you sure to delete this live student?');" title="Delete" style="margin-left:3px;">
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
