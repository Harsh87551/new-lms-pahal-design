<?php include 'check.php'; $tbl_name = "classesschedule"; $pageurl = "addclasses"; $pagename = "Lecture";  $nowex= date("Y-m-d, H:i:s"); $sessionid= date("ymdHis");
    
// error_reporting(E_ALL); ini_set('display_errors', 1);
$batch1="";

// Auto-add AI script columns if not exist
$checkCol = mysqli_query($con, "SHOW COLUMNS FROM `classesschedule` LIKE 'ai_script'");
if (mysqli_num_rows($checkCol) == 0) {
    mysqli_query($con, "ALTER TABLE `classesschedule` ADD COLUMN `ai_script` LONGTEXT NULL");
    mysqli_query($con, "ALTER TABLE `classesschedule` ADD COLUMN `script_status` VARCHAR(20) DEFAULT 'none'");
}

        if($_GET['id']!= ""){$result = mysqli_query($con, "SELECT * FROM `$tbl_name` WHERE sessionid='$_GET[id]'"); 
		if ($row = mysqli_fetch_array($result)) {
			$headline1    = $row['headline'];
			$subject1     = $row['subject'];
			$batch1 = $row['batch'];
			$noofq1 = $row['noofq'];
			$pdffileurl = $row['pdffileurl'];
			$audiofileurl = $row['audiofileurl'];
			$videourl = $row['videourl'];
			$ai_script1 = isset($row['ai_script']) ? $row['ai_script'] : '';
			$script_status1 = isset($row['script_status']) ? $row['script_status'] : 'none';   } } else { $noofq1="0"; $ai_script1=''; $script_status1='none';} 
			
			$checkseries1 = explode(',', $batch1);
		

if (@$_GET['mode'] == "addnew" && $_POST['headline']!="") {
	$headline   = $con->real_escape_string($_POST['headline']);
	$duration   = $con->real_escape_string($_POST['duration']);
	
if(isset($_POST['batch'])){for ($i=0; $i < count($_POST['batch']);$i++) {
  	$lists =@$_POST['batch'][$i].",".@$lists;  } 
    $batchid=trim($lists, ",");}
	
				  
$ai_script_val = $con->real_escape_string($_POST['ai_script'] ?? '');
$script_status_val = $con->real_escape_string($_POST['script_status'] ?? 'none');
$sql = "INSERT INTO `$tbl_name`(`status`,`headline`,`subject`, `sessionid`, `date`, `time`, `batch`,`pdffileurl`, `audiofileurl`, `videourl`, `noofq`, `ai_script`, `script_status`) VALUES ('1','$headline', '$_POST[subject]', '$sessionid', '$rd','$dt', '$batchid','$_POST[pdffileurl]', '$_POST[audiofileurl]', '$_POST[videourl]', '$_POST[noofq]', '$ai_script_val', '$script_status_val')";
	if (!mysqli_query($con, $sql)) {die('Error: ' . mysqli_error($con));} 
	echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?message=$pagename Created..'>"; exit(0);

} if (@$_GET['mode'] == "update" && $_GET['id']!="") {

    $headline   = $con->real_escape_string($_POST['headline']);

if(isset($_POST['batch'])){for ($i=0; $i < count($_POST['batch']);$i++) {
  	$lists =@$_POST['batch'][$i].",".@$lists;  } 
    $batchid=trim($lists, ",");}
	
$ai_script_val = $con->real_escape_string($_POST['ai_script'] ?? '');
$script_status_val = $con->real_escape_string($_POST['script_status'] ?? 'none');
$sql= "UPDATE `$tbl_name` SET headline='$headline', subject='$_POST[subject]', batch='$batchid', pdffileurl='$_POST[pdffileurl]', audiofileurl='$_POST[audiofileurl]', videourl='$_POST[videourl]', noofq = '$_POST[noofq]', ai_script='$ai_script_val', script_status='$script_status_val' WHERE sessionid='$_GET[id]'";
if (!mysqli_query($con, $sql)) {die('Error: ' . mysqli_error()); }  

   echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?message=$pagename updated..'>"; exit(0);

} else if (@$_GET['mode'] == "delete" && $_GET['id']!= "") {
 
  $sql= "DELETE FROM `$tbl_name` WHERE sessionid='$_GET[id]'"; if (!mysqli_query($con, $sql)) {die('Error: ' . mysqli_error()); } 
  echo "<META HTTP-EQUIV='REFRESH' CONTENT='0; URL=$pageurl?message=$pagename deleted..'>"; 	exit(0);
  
  
} else { ?>

<!DOCTYPE html>
<html>
<head>
<meta style="height:100%" http-equiv="Content-Type" content="text/html; charset=utf-8" />
	<title><?php echo $webtitle ?></title>
    <script src="https://code.jquery.com/jquery-3.6.0.min.js"></script>
    <?php include 'bootstrap.php'; ?>

<?php if (@$_GET['message'] != "") { ?>
<script type="text/javascript">
            window.opener.location.reload(true);
            window.close();
</script>
<?php
	} ?>
<style type="text/css">
.cbox{width:98%; height:30px; border:1px solid #CCC; padding-left:5px;}

/* Draft Restore Banner Styles */
.draft-restore-banner {
    background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
    border: 1.5px solid #10b981;
    border-radius: 10px;
    padding: 12px 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    box-shadow: 0 4px 12px rgba(16, 185, 129, 0.12);
    animation: fadeInDraft 0.4s ease-out;
}
@keyframes fadeInDraft {
    from { opacity: 0; transform: translateY(-8px); }
    to { opacity: 1; transform: translateY(0); }
}
.btn-discard-draft {
    background: #ffffff;
    border: 1px solid #f87171;
    color: #dc2626;
    padding: 6px 14px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.2s;
}
.btn-discard-draft:hover {
    background: #fef2f2;
    border-color: #ef4444;
}

/* AI Script Generator Styles */
.ai-script-section {
    background: #ffffff;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    padding: 20px;
    margin: 15px 5px;
    position: relative;
    box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}
.ai-script-header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 18px;
    position: relative;
    z-index: 1;
}
.ai-script-header .ai-icon {
    width: 44px;
    height: 44px;
    background: #eef2ff;
    color: #4f46e5;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    box-shadow: 0 2px 6px rgba(79, 70, 229, 0.15);
}
.ai-script-header h3 {
    color: #1f2937;
    font-size: 18px;
    font-weight: 700;
    margin: 0;
    font-family: 'Segoe UI', sans-serif;
}
.ai-script-header p {
    color: #6b7280;
    font-size: 12px;
    margin: 2px 0 0 0;
}
.btn-generate-ai {
    background: #4f46e5;
    color: #fff;
    border: none;
    padding: 10px 24px;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    transition: all 0.2s ease;
    font-family: 'Segoe UI', sans-serif;
}
.btn-generate-ai:hover {
    background: #4338ca;
    box-shadow: 0 4px 12px rgba(79, 70, 229, 0.2);
}
.btn-generate-ai:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    box-shadow: none;
}
.btn-generate-ai .spinner {
    display: none;
    width: 16px;
    height: 16px;
    border: 2px solid rgba(255,255,255,0.3);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.btn-generate-ai.loading .spinner { display: inline-block; }
.btn-generate-ai.loading .btn-text { display: none; }

/* Processing Status */
.ai-processing-status {
    display: none;
    margin-top: 16px;
    position: relative;
    z-index: 1;
}
.ai-status-steps {
    display: flex;
    gap: 6px;
    align-items: center;
    flex-wrap: wrap;
}
.ai-step {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    background: #f3f4f6;
    border-radius: 20px;
    color: #9ca3af;
    font-size: 12px;
    transition: all 0.3s ease;
    font-family: 'Segoe UI', sans-serif;
}
.ai-step.active {
    background: #eef2ff;
    color: #4f46e5;
    border: 1px solid #c7d2fe;
}
.ai-step.done {
    background: #d1fae5;
    color: #059669;
    border: 1px solid #a7f3d0;
}
.ai-step-arrow {
    color: #d1d5db;
    font-size: 14px;
}

/* Script Editor */
.ai-script-editor-wrap {
    display: none;
    margin-top: 18px;
    position: relative;
    z-index: 1;
}
.script-status-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
    flex-wrap: wrap;
    gap: 8px;
}
.script-badge {
    padding: 4px 14px;
    border-radius: 20px;
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    font-family: 'Segoe UI', sans-serif;
}
.script-badge.draft {
    background: #fef3c7;
    color: #d97706;
    border: 1px solid #fde68a;
}
.script-badge.approved {
    background: #d1fae5;
    color: #059669;
    border: 1px solid #a7f3d0;
}
.script-actions {
    display: flex;
    gap: 8px;
}
.btn-script-action {
    padding: 6px 14px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    border: 1px solid transparent;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    transition: all 0.2s ease;
    font-family: 'Segoe UI', sans-serif;
}
.btn-edit-script {
    background: #fff;
    color: #3b82f6;
    border-color: #bfdbfe;
}
.btn-edit-script:hover {
    background: #eff6ff;
}
.btn-approve-script {
    background: #fff;
    color: #10b981;
    border-color: #a7f3d0;
}
.btn-approve-script:hover {
    background: #ecfdf5;
}
.btn-regenerate {
    background: #fff;
    color: #ef4444;
    border-color: #fecaca;
}
.btn-regenerate:hover {
    background: #fef2f2;
}
.ai-script-textarea {
    width: 100%;
    min-height: 350px;
    background: #f9fafb;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    color: #374151;
    padding: 16px;
    font-size: 14px;
    line-height: 1.7;
    font-family: 'Segoe UI', sans-serif;
    resize: vertical;
    transition: border-color 0.3s ease;
    box-sizing: border-box;
}
.ai-script-textarea:focus {
    outline: none;
    border-color: #6366f1;
    box-shadow: 0 0 0 3px rgba(99,102,241,0.1);
    background: #fff;
}
.ai-script-textarea:read-only {
    background: #f3f4f6;
    cursor: default;
}
.ai-script-textarea:read-only:focus {
    border-color: #d1d5db;
    box-shadow: none;
}
.ai-error-msg {
    display: none;
    background: #fee2e2;
    border: 1px solid #fecaca;
    color: #b91c1c;
    padding: 10px 16px;
    border-radius: 6px;
    margin-top: 12px;
    font-size: 13px;
    position: relative;
    z-index: 1;
}
.ai-success-msg {
    display: none;
    background: #d1fae5;
    border: 1px solid #a7f3d0;
    color: #047857;
    padding: 10px 16px;
    border-radius: 6px;
    margin-top: 12px;
    font-size: 13px;
    position: relative;
    z-index: 1;
}
.word-count {
    color: #9ca3af;
    font-size: 11px;
    margin-top: 6px;
    text-align: right;
    font-family: 'Segoe UI', sans-serif;
}

/* ====== AI Audio Generator Styles ====== */
.ai-audio-section {
    background: #ffffff;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    padding: 20px;
    margin: 0px 5px 15px 5px;
    position: relative;
    box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}
.ai-audio-header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 18px;
}
.ai-audio-header .audio-icon {
    width: 44px;
    height: 44px;
    background: #fef3c7;
    color: #d97706;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    box-shadow: 0 2px 6px rgba(217, 119, 6, 0.15);
}
.ai-audio-header h3 {
    color: #1f2937;
    font-size: 18px;
    font-weight: 700;
    margin: 0;
    font-family: 'Segoe UI', sans-serif;
}
.ai-audio-header p {
    color: #6b7280;
    font-size: 12px;
    margin: 2px 0 0 0;
}
.btn-generate-audio {
    background: linear-gradient(135deg, #d97706 0%, #b45309 100%);
    color: #fff;
    border: none;
    padding: 10px 24px;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    transition: all 0.2s ease;
    font-family: 'Segoe UI', sans-serif;
}
.btn-generate-audio:hover {
    background: linear-gradient(135deg, #b45309 0%, #92400e 100%);
    box-shadow: 0 4px 12px rgba(217, 119, 6, 0.3);
    transform: translateY(-1px);
}
.btn-generate-audio:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    box-shadow: none;
    transform: none;
}
.btn-generate-audio .spinner {
    display: none;
    width: 16px;
    height: 16px;
    border: 2px solid rgba(255,255,255,0.3);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}
.btn-generate-audio.loading .spinner { display: inline-block; }
.btn-generate-audio.loading .btn-text { display: none; }

/* Audio Progress */
.audio-progress-wrap {
    display: none;
    margin-top: 18px;
    background: #f9fafb;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 16px;
}
.audio-progress-label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
    font-family: 'Segoe UI', sans-serif;
}
.audio-progress-label .label-text {
    font-size: 13px;
    color: #374151;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 8px;
}
.audio-progress-label .label-text .pulse-dot {
    width: 8px;
    height: 8px;
    background: #d97706;
    border-radius: 50%;
    animation: pulse 1.5s ease-in-out infinite;
}
@keyframes pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.5; transform: scale(1.3); }
}
.audio-progress-label .percent-text {
    font-size: 12px;
    color: #6b7280;
    font-weight: 600;
}
.audio-progress-bar {
    width: 100%;
    height: 8px;
    background: #e5e7eb;
    border-radius: 4px;
    overflow: hidden;
}
.audio-progress-bar .bar-fill {
    height: 100%;
    background: linear-gradient(90deg, #d97706, #f59e0b);
    border-radius: 4px;
    transition: width 0.3s ease;
    width: 0%;
}
.audio-progress-steps {
    display: flex;
    gap: 6px;
    margin-top: 12px;
    flex-wrap: wrap;
}
.audio-step {
    padding: 4px 12px;
    background: #f3f4f6;
    border-radius: 16px;
    color: #9ca3af;
    font-size: 11px;
    font-family: 'Segoe UI', sans-serif;
    transition: all 0.3s ease;
}
.audio-step.active {
    background: #fef3c7;
    color: #d97706;
    border: 1px solid #fde68a;
}
.audio-step.done {
    background: #d1fae5;
    color: #059669;
    border: 1px solid #a7f3d0;
}

/* Audio Player Result */
.audio-result-wrap {
    display: none;
    margin-top: 18px;
    background: #f0fdf4;
    border: 1px solid #a7f3d0;
    border-radius: 8px;
    padding: 18px;
}
.audio-result-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
    flex-wrap: wrap;
    gap: 10px;
}
.audio-result-header .result-title {
    font-size: 14px;
    font-weight: 700;
    color: #047857;
    font-family: 'Segoe UI', sans-serif;
    display: flex;
    align-items: center;
    gap: 6px;
}
.audio-result-header .result-size {
    font-size: 12px;
    color: #6b7280;
    background: #fff;
    padding: 3px 10px;
    border-radius: 12px;
    border: 1px solid #e5e7eb;
}
.audio-player-container {
    width: 100%;
    margin-bottom: 12px;
}
.audio-player-container audio {
    width: 100%;
    border-radius: 8px;
    outline: none;
}
.audio-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
}
.btn-audio-action {
    padding: 6px 14px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    border: 1px solid transparent;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    transition: all 0.2s ease;
    font-family: 'Segoe UI', sans-serif;
    text-decoration: none;
}
.btn-download-audio {
    background: #047857;
    color: #fff;
    border-color: #047857;
}
.btn-download-audio:hover {
    background: #065f46;
    color: #fff;
    text-decoration: none;
}
.btn-regenerate-audio {
    background: #fff;
    color: #d97706;
    border-color: #fde68a;
}
.btn-regenerate-audio:hover {
    background: #fffbeb;
}

/* Audio Error/Success */
.audio-error-msg {
    display: none;
    background: #fee2e2;
    border: 1px solid #fecaca;
    color: #b91c1c;
    padding: 10px 16px;
    border-radius: 6px;
    margin-top: 12px;
    font-size: 13px;
}
.audio-success-msg {
    display: none;
    background: #d1fae5;
    border: 1px solid #a7f3d0;
    color: #047857;
    padding: 10px 16px;
    border-radius: 6px;
    margin-top: 12px;
    font-size: 13px;
}
/* Audio info note */
.audio-info-note {
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    border-radius: 6px;
    padding: 10px 14px;
    font-size: 12px;
    color: #1e40af;
    margin-top: 12px;
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-family: 'Segoe UI', sans-serif;
}
.audio-info-note .info-icon {
    font-size: 16px;
    flex-shrink: 0;
}
/* Delete Audio Button */
.btn-delete-audio {
    background: #fff;
    color: #dc2626;
    border-color: #fecaca;
}
.btn-delete-audio:hover {
    background: #fef2f2;
    border-color: #f87171;
}
.btn-delete-audio-inline {
    background: #dc2626;
    color: #fff;
    border: none;
    padding: 4px 12px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    margin-left: 8px;
    transition: all 0.2s ease;
    font-family: 'Segoe UI', sans-serif;
}
.btn-delete-audio-inline:hover {
    background: #b91c1c;
}
/* ====== AI Video Generator Styles ====== */
.ai-video-section {
    background: #ffffff;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    padding: 20px;
    margin: 0px 5px 15px 5px;
    position: relative;
    box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}
.ai-video-header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 18px;
}
.ai-video-header .video-icon {
    width: 44px;
    height: 44px;
    background: #fee2e2;
    color: #ef4444;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    box-shadow: 0 2px 6px rgba(239, 68, 68, 0.15);
}
.ai-video-header h3 {
    color: #1f2937;
    font-size: 18px;
    font-weight: 700;
    margin: 0;
    font-family: 'Segoe UI', sans-serif;
}
.ai-video-header p {
    color: #6b7280;
    font-size: 12px;
    margin: 2px 0 0 0;
}
.video-script-inputs {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 16px;
}
.video-script-inputs label {
    font-size: 13px;
    font-weight: 600;
    color: #374151;
    margin-bottom: 4px;
    display: block;
}
.video-script-inputs textarea {
    width: 100%;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    padding: 10px;
    font-size: 13px;
    font-family: 'Segoe UI', sans-serif;
    resize: vertical;
    box-sizing: border-box;
}
.btn-generate-video {
    background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%);
    color: #fff;
    border: none;
    padding: 10px 24px;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    transition: all 0.2s ease;
    font-family: 'Segoe UI', sans-serif;
}
.btn-generate-video:hover {
    background: linear-gradient(135deg, #4338ca 0%, #312e81 100%);
    box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3);
    transform: translateY(-1px);
}
.btn-generate-video:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    box-shadow: none;
    transform: none;
}
.btn-generate-video .spinner {
    display: none;
    width: 16px;
    height: 16px;
    border: 2px solid rgba(255,255,255,0.3);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}
.btn-generate-video.loading .spinner { display: inline-block; }
.btn-generate-video.loading .btn-text { display: none; }

/* Video Upload Dropzone */
.video-upload-dropzone {
    border: 2px dashed #cbd5e1;
    border-radius: 10px;
    background: #f8fafc;
    padding: 24px 20px;
    text-align: center;
    cursor: pointer;
    transition: all 0.25s ease;
    margin-bottom: 12px;
}
.video-upload-dropzone:hover, .video-upload-dropzone.dragover {
    border-color: #4f46e5;
    background: #eef2ff;
    box-shadow: 0 4px 14px rgba(79, 70, 229, 0.1);
}
.video-upload-dropzone .dropzone-icon {
    font-size: 32px;
    margin-bottom: 6px;
}
.video-upload-dropzone .dropzone-text {
    font-size: 14px;
    color: #1e293b;
    margin-bottom: 4px;
}
.video-upload-dropzone .dropzone-subtext {
    font-size: 12px;
    color: #64748b;
}

/* Video Progress */
.video-progress-wrap {
    display: none;
    margin-top: 16px;
    background: #f9fafb;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 16px;
}

/* Video Player Result */
.video-result-wrap {
    display: none;
    margin-top: 18px;
    background: #f0fdf4;
    border: 1px solid #a7f3d0;
    border-radius: 8px;
    padding: 18px;
}
.video-player-container {
    width: 100%;
    margin-bottom: 12px;
}
.video-player-container video {
    width: 100%;
    border-radius: 8px;
    outline: none;
    background: #000;
}
.btn-delete-video {
    background: #fff;
    color: #dc2626;
    border-color: #fecaca;
}
.btn-delete-video:hover {
    background: #fef2f2;
    border-color: #f87171;
}
</style>
<script>
function confirmDelete() {
var agree=confirm("Are you sure to delete this class");
if (agree) return true ; else return false ; }
</script>


 <script>
$('document').ready(function(){
$("#selectall1").click(function () {
$('.td1').attr('checked', this.checked);
});
$(".td1").click(function(){
if($(".td1").length == $(".td1:checked").length) {
$("#selectall1").attr("checked", "checked");
} else {
$("#selectall1").removeAttr("checked");
}
});
});
</script> 
 
<style>
    .progress-container {
        position: relative;
        margin-top: 10px;
    }
    .progress {
        height: 7px;
    }
    .delete-upload {
        cursor: pointer;
        color: red;
        position: absolute;
        right: -25px;
        top: -5px;
    }
    .uploaded-url img {
        width: 20px; /* Adjust size as necessary */
        vertical-align: middle;
    }
</style>  
</head>
<body>
<?php if (@$_GET['id'] != "") { ?>
<form name="form1" id="form1" method="post" action="<?php echo $pageurl ?>?mode=update&id=<?php echo $_GET['id'] ?>"><?php } else { ?>
<form name="form1" id="form1" method="post" action="<?php echo $pageurl ?>?mode=addnew">
<input type="hidden" name="zoomcode" value="<?php echo @$_GET['code'] ?>" /> <?php } ?>	


<table width="100%" border="0" cellspacing="0" cellpadding="0" align="center" style="font-family:Arial, Helvetica, sans-serif; font-size:13px; padding:10px;">
   <tr height="40" bgcolor="#006699">
	 <td align="center" colspan="2"><b style="font-size:16px; color:#fff; text-transform:uppercase;">Add/Edit <?php echo $pagename ?></td>
	 </tr>
 
   <?php if (@$_GET['message1']!=""){?>
   <tr><td colspan="2"><div style="padding:4px;">
<div style="background:#FFDDCC; color:#000000; border:1px solid #FF5C0F; font-size:13px; padding:10px;">
<b style="color:#BB0000;"><i class="icon fa fa-warning"></i> ALERT :</b> <?php echo $_GET['message1'] ?> </div>
</div></td></tr>   <?php } ?>  

   <!-- Unsaved Draft Auto-Restored Alert Banner -->
   <tr id="draftRestoreNotice" style="display:none;">
     <td colspan="2" style="padding:8px 4px;">
       <div class="draft-restore-banner">
         <div style="display:flex; align-items:center; gap:12px; color:#065f46; font-size:13px;">
           <span style="font-size:24px; line-height:1;">💾</span>
           <div>
             <strong style="color:#047857; font-size:14px;">Previous Unsaved Draft Auto-Restored!</strong><br/>
             <span style="color:#065f46;">Your uploaded PDF, generated AI Script, and Audio have been preserved. No extra AI credits will be consumed.</span>
           </div>
         </div>
         <button type="button" class="btn-discard-draft" onclick="clearLectureDraft(true)">
           🗑️ Discard Draft & Start Fresh
         </button>
       </div>
     </td>
   </tr>  

  <tr height="40">
   <td width="175" align="right" style="padding-right:10px;">Subject<span style="color:#FF0000">*</span> :</td>
   <td><select name="subject" class="cbox" required>
		 <option value="">Select Subject</option>
		 <?php $results = mysqli_query($con,"SELECT * FROM `coursesubject` WHERE status='1' ORDER BY sortorder ASC"); 
		      while($rows = mysqli_fetch_array($results)) { ?>
        <option value="<?php echo $rows['ID'] ?>" <?php if(@$subject1==$rows['ID']){?> selected="selected"<?php } ?>>
        <?php echo $rows['subject'] ?></option><?php } ?></select></td>
</tr>

  <tr height="40">
   <td width="175" align="right" style="padding-right:10px;">Lecture Name<span style="color:#FF0000">*</span> :</td>
   <td><input type="text" name="headline" class="cbox" value="<?php echo $headline1 ?>" required /></td>
</tr>

  
 

 <tr height="40">
        <td align="right" style="padding-right:10px;">Test Question :</td>
        <td><input type="text" name="noofq" class="cbox" value="<?php echo $noofq1 ?>" required /></td>
 </tr>
 
		 
		 		 <tr height="10" bgcolor="#F2F4F7"><td colspan="2"></td></tr>
		 <tr bgcolor="#F2F4F7">
		   <td align="right" style="padding-right:10px;" valign="top">Upload PDF :</td>
		   <td> <input type="file" class="form-control-file" id="file-1" data-branch-id="1"></td>
		</tr> 
		
		 <tr height="40" bgcolor="#F2F4F7">
		   <td align="right" style="padding-right:10px;">PDF File :</td>
		   <td><input type="text" name="pdffileurl" id="upfile1" class="cbox" value="<?php echo $pdffileurl ?>" /></td>
		</tr> 
		<tr bgcolor="#F2F4F7">
		   <td></td>
		   <td><div class="form-group file-upload" id="file-upload-1">
                <div class="progress-container" style="display: flex; align-items: center; margin-top: 5px;">
                    <div class="progress" id="progress-1" style="flex: 1; display: none;">
                        <div class="progress-bar progress-bar-success" role="progressbar" style="width: 0%; border-radius: 5px;" aria-valuemin="0" aria-valuemax="100"></div>
                    </div>
                   <button class="delete-button" id="delete-1" style="background: none; border: none; cursor: pointer; display: none; margin-left: 10px; margin-top:-20px;"><img src="images/delete.png" class="delete-icon" alt="Delete"></button>
                </div>
                <div class="uploaded-url" id="uploaded-url-1" style="margin-top: 10px;"></div>
                <div class="error-message" id="error-message-1" style="color: red; margin-top: 10px; display: none;"></div> <!-- Error message div -->
            </div></td>
		</tr> 
		<tr height="10" bgcolor="#F2F4F7"><td colspan="2"></td></tr>

		<!-- AI SCRIPT GENERATOR SECTION -->
		<tr><td colspan="2">
		<div class="ai-script-section">
			<div class="ai-script-header">
				<div class="ai-icon">🤖</div>
				<div>
					<h3>AI Lecture Script Generator</h3>
					<p>Upload PDF → Generate Teacher-Style English Script</p>
				</div>
			</div>

			<button type="button" class="btn-generate-ai" id="btnGenerateScript" onclick="generateAIScript()">
				<span class="btn-text">⚡ Generate AI Lecture Script</span>
				<span class="spinner"></span>
			</button>

			<!-- Processing Steps -->
			<div class="ai-processing-status" id="aiProcessingStatus">
				<div class="ai-status-steps">
					<div class="ai-step" id="step1">📄 Reading PDF</div>
					<span class="ai-step-arrow">→</span>
					<div class="ai-step" id="step2">🧠 GPT-5 Mini Processing</div>
					<span class="ai-step-arrow">→</span>
					<div class="ai-step" id="step3">✍️ Generating Script</div>
				</div>
			</div>

			<!-- Error/Success Messages -->
			<div class="ai-error-msg" id="aiErrorMsg"></div>
			<div class="ai-success-msg" id="aiSuccessMsg"></div>

			<!-- Script Editor -->
			<div class="ai-script-editor-wrap" id="aiScriptEditorWrap">
				<div class="script-status-bar">
					<span class="script-badge draft" id="scriptBadge">📝 Draft</span>
					<div class="script-actions">
						<button type="button" class="btn-script-action btn-edit-script" id="btnEditScript" onclick="toggleEditScript()">
							✏️ Edit
						</button>
						<button type="button" class="btn-script-action btn-approve-script" id="btnApproveScript" onclick="approveScript()">
							✅ Approve
						</button>
						<button type="button" class="btn-script-action btn-regenerate" id="btnRegenerate" onclick="generateAIScript()">
							🔄 Regenerate
						</button>
					</div>
				</div>
				<textarea class="ai-script-textarea" id="aiScriptTextarea" readonly placeholder="AI generated script will appear here..."></textarea>
				<div class="word-count" id="wordCount"></div>
			</div>
		</div>
		<input type="hidden" name="ai_script" id="aiScriptHidden" value="" />
		<input type="hidden" name="script_status" id="scriptStatusHidden" value="<?php echo @$script_status1 ?>" />
		</td></tr>
		<!-- END AI SCRIPT GENERATOR -->

		<!-- AI AUDIO GENERATOR SECTION -->
		<tr><td colspan="2">
		<div class="ai-audio-section">
			<div class="ai-audio-header">
				<div class="audio-icon">🔊</div>
				<div>
					<h3>AI Audio Generator</h3>
					<p>Generate Audio from Script — ElevenLabs AI Voice</p>
				</div>
			</div>

			<button type="button" class="btn-generate-audio" id="btnGenerateAudio" onclick="generateAIAudio()">
				<span class="btn-text">🎙️ Generate Audio from Script</span>
				<span class="spinner"></span>
			</button>

			<!-- Audio Progress -->
			<div class="audio-progress-wrap" id="audioProgressWrap">
				<div class="audio-progress-label">
					<span class="label-text"><span class="pulse-dot"></span> Generating audio...</span>
					<span class="percent-text" id="audioPercentText">0%</span>
				</div>
				<div class="audio-progress-bar">
					<div class="bar-fill" id="audioBarFill"></div>
				</div>
				<div class="audio-progress-steps">
					<span class="audio-step" id="audioStep1">📝 Script Clean</span>
					<span class="audio-step" id="audioStep2">🔗 ElevenLabs API</span>
					<span class="audio-step" id="audioStep3">🎵 Audio Merge</span>
					<span class="audio-step" id="audioStep4">💾 Saving File</span>
				</div>
			</div>

			<!-- Audio Error/Success -->
			<div class="audio-error-msg" id="audioErrorMsg"></div>
			<div class="audio-success-msg" id="audioSuccessMsg"></div>

			<!-- Audio Result Player -->
			<div class="audio-result-wrap" id="audioResultWrap">
				<div class="audio-result-header">
					<span class="result-title">✅ Audio Generated Successfully!</span>
					<span class="result-size" id="audioFileSize"></span>
				</div>
				<div class="audio-player-container">
					<audio controls id="audioPlayer" preload="metadata">
						<source id="audioSource" src="" type="audio/mpeg">
						Your browser does not support the audio element.
					</audio>
				</div>
				<div class="audio-actions">
					<a href="#" class="btn-audio-action btn-download-audio" id="btnDownloadAudio" target="_blank" download>
						⬇️ Download MP3
					</a>
					<button type="button" class="btn-audio-action btn-regenerate-audio" onclick="generateAIAudio()">
						🔄 Regenerate Audio
					</button>
					<button type="button" class="btn-audio-action btn-delete-audio" id="btnDeleteAudio" onclick="deleteAIAudio()">
						🗑️ Delete Audio
					</button>
				</div>
			</div>

			<!-- Info Note -->
			<div class="audio-info-note">
				<span class="info-icon">ℹ️</span>
				<span>First generate AI Script or write manually, then click "Generate Audio" button. Audio will be generated by ElevenLabs AI Voice and automatically saved in the audio field.</span>
			</div>
		</div>
		</td></tr>
		<!-- END AI AUDIO GENERATOR -->

	

		 <tr bgcolor="#F2F4F7">
		   <td align="right" style="padding-right:10px;" valign="top">Upload Audio :</td>
		   <td><input type="file" class="form-control-file" id="file-2" data-branch-id="2"></td>
		</tr> 
		
		 <tr height="40" bgcolor="#F2F4F7">
		   <td align="right" style="padding-right:10px;">Audio File :</td>
		   <td style="display:flex; align-items:center;">
		   	<input type="text" name="audiofileurl" id="upfile2" class="cbox" value="<?php echo $audiofileurl ?>" style="flex:1;" />
		   	<button type="button" class="btn-delete-audio-inline" id="btnDeleteAudioInline" onclick="deleteAIAudio()" title="Delete audio file from server" style="display:<?php echo (!empty($audiofileurl) ? 'inline-block' : 'none'); ?>;">🗑️ Delete</button>
		   </td>
		</tr> 
		<tr bgcolor="#F2F4F7">
		   <td align="right" style="padding-right:10px;" valign="top"></td>
		   <td><div class="form-group file-upload" id="file-upload-2">
                <div class="progress-container" style="display: flex; align-items: center; margin-top: 5px;">
                    <div class="progress" id="progress-2" style="flex: 1; display: none;">
                        <div class="progress-bar progress-bar-success" role="progressbar" style="width: 0%; border-radius: 5px;" aria-valuemin="0" aria-valuemax="100"></div>
                    </div>
                   <button class="delete-button" id="delete-2" style="background: none; border: none; cursor: pointer; display: none; margin-left: 10px; margin-top:-20px;"><img src="images/delete.png" class="delete-icon" alt="Delete"></button>
                </div>
                <div class="uploaded-url" id="uploaded-url-2" style="margin-top: 10px;"></div>
                <div class="error-message" id="error-message-2" style="color: red; margin-top: 10px; display: none;"></div> <!-- Error message div -->
            </div></td>
		</tr> 
		<tr height="10" bgcolor="#F2F4F7"><td colspan="2"></td></tr>
		
		
		
		 <tr height="40" bgcolor="#F2F4F7">
		   <td align="right" style="padding-right:10px;">Video / S3 Stream URL :</td>
		   <td>
		       <div style="display: flex; gap: 8px; align-items: center;">
		           <input type="text" name="videourl" id="lectureVideoUrlInput" class="cbox" value="<?php echo $videourl ?>" style="flex:1;" placeholder="S3 streaming URL or direct video URL.." />
		       </div>
		   </td>
		</tr> 
  
  		<tr height="10" bgcolor="#F2F4F7"><td colspan="2"></td></tr>

		<!-- DIRECT AWS S3 VIDEO UPLOADER SECTION -->
		<tr><td colspan="2">
		<div class="ai-video-section">
			<div class="ai-video-header">
				<div class="video-icon">🎬</div>
				<div>
					<h3>Lecture Video (Direct AWS S3 Upload)</h3>
					<p>Upload your externally created lecture video (.mp4, .mov, .mkv) directly to secure AWS S3 cloud storage.</p>
				</div>
			</div>

            <!-- Hidden Video File Input -->
            <input type="file" id="videoFileInput" accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.mov,.mkv,.webm" style="display:none;" onchange="onVideoFileSelected(this)">

            <!-- Drag & Drop / Selection Area -->
            <div class="video-upload-dropzone" id="videoDropZone" onclick="$('#videoFileInput').click()">
                <div class="dropzone-icon">☁️</div>
                <div class="dropzone-text">
                    <strong id="videoSelectedFileName">Click to Choose Video File</strong> or drag and drop here
                </div>
                <div class="dropzone-subtext" id="videoSelectedFileSize">MP4, MOV, MKV, WEBM (High-Speed Direct S3 Upload)</div>
            </div>

			<div style="margin-top: 14px; display: flex; gap: 10px; align-items: center;">
				<button type="button" class="btn-generate-video" id="btnUploadVideo" onclick="uploadLectureVideo()" disabled>
					<span class="btn-text">⚡ Upload Video to S3</span>
					<span class="spinner"></span>
				</button>
				<button type="button" class="btn-audio-action" onclick="$('#videoFileInput').click()" style="padding: 10px 16px;">
					📁 Choose File
				</button>
			</div>

			<!-- Real-Time Upload Progress -->
			<div class="video-progress-wrap" id="videoProgressWrap">
				<div style="display:flex; justify-content:space-between; font-size:13px; font-weight:600; color:#374151; margin-bottom:8px;">
					<span id="videoUploadStatusText">⏳ Uploading video to AWS S3...</span>
					<span id="videoUploadPercentText" style="color: #4f46e5;">0%</span>
				</div>
				<div style="width: 100%; height: 12px; background: #e5e7eb; border-radius: 6px; overflow: hidden;">
					<div id="videoUploadBarFill" style="width: 0%; height: 100%; background: linear-gradient(90deg, #4f46e5, #06b6d4); transition: width 0.15s ease;"></div>
				</div>
				<div style="display:flex; justify-content:space-between; font-size:12px; color:#6b7280; margin-top:6px;">
					<span id="videoUploadBytesText">0 MB / 0 MB</span>
					<span id="videoUploadSpeedText"></span>
				</div>
			</div>

			<!-- Video Error/Success Alerts -->
			<div class="audio-error-msg" id="videoErrorMsg" style="display:none; margin-top:14px;"></div>
			<div class="audio-success-msg" id="videoSuccessMsg" style="display:none; margin-top:14px;"></div>

			<!-- Video Player Result -->
			<div class="video-result-wrap" id="videoResultWrap">
				<div class="audio-result-header">
					<span class="result-title">✅ Video Uploaded to S3 Successfully!</span>
					<span class="result-size" id="videoFileSize"></span>
				</div>
				<div class="video-player-container">
					<video controls id="videoPlayer" preload="metadata" style="width:100%; border-radius:8px; background:#000;">
						<source id="videoSource" src="" type="video/mp4">
						Your browser does not support the video element.
					</video>
				</div>
				<div class="audio-actions">
					<a href="#" class="btn-audio-action btn-download-audio" id="btnDownloadVideo" target="_blank" download>
						⬇️ Download MP4
					</a>
					<button type="button" class="btn-audio-action btn-delete-video" id="btnDeleteVideoAction" onclick="deleteLectureVideo()">
						🗑️ Delete Video
					</button>
				</div>
			</div>
		</div>
		</td></tr>
		<!-- END S3 VIDEO UPLOADER -->

  		<tr height="10" bgcolor="#F2F4F7"><td colspan="2"></td></tr>
  <?php /*?> <tr height="40">
        <td align="right" style="padding-right:10px;">Optional Subject :</td>
        <td><select name="optional" class="cbox">
<option value="">Select Optional</option>
<?php $resultopt = mysqli_query($con,"SELECT currentbatchid, coursename FROM `courses` WHERE hide='0' AND tabname = 'optional' and status='1' ORDER BY sortorder ASC"); 
	while($rowopt = mysqli_fetch_array($resultopt)) {?>
	<option value="<?php echo $rowopt['currentbatchid'] ?>" <?php if($optional1==$rowopt['currentbatchid']){?> selected="selected"<?php } ?>>[<?php echo $rowopt['currentbatchid'] ?>] <?php echo $rowopt['coursename'] ?></option><?php } ?>
</select>   </td>
 </tr> <?php */?>
 

 
  <tr height="40">
        <td colspan="2" style="padding:10px;">
		<div class="row"> 
		<div class="col-lg-12 col-xs-12"><input type="checkbox" id="selectall1" title="Select All" style="cursor:pointer;" value="1" /> <b>SELECT ALL BATCH</b></div>
		<?php $resultbm = mysqli_query($con, "SELECT t1.ID,t1.batchname,t2.coursename FROM `batchnew` t1 INNER JOIN `courses` t2 ON t2.ID=t1.classname WHERE t1.hide='0' and t1.status='1' ORDER BY t1.classname ASC, t1.batchname ASC"); 
while($rowbm = mysqli_fetch_array($resultbm)) { if (in_array($rowbm['ID'], $checkseries1)) {$idx="checked";} else {$idx="idx";} ?>	
		<div class="col-lg-12 col-xs-12"><input type="checkbox" style='cursor:pointer;' class="td1" name="batch[]" value="<?php echo $rowbm['ID'] ?>" <?php echo $idx ?>="<?php echo $idx ?>" /> &nbsp; <?php echo $rowbm['batchname'] ?> <b><?php echo $rowbm['coursename'] ?></b></div><?php } ?>
		
		
		
		
		
		</div>
		</td>
 </tr> 

  
  
  
  
<tr height="30"><td colspan="2" align="center"></td></tr>		    
<tr height="40">
		<td colspan="2" align="center"><button type="submit" class="btn btn-primary btn-block" style="width:200px;"><i class="fa fa-fw fa-save"></i>&nbsp;Save</button></td>
		</tr>


</table> </form> 
 <div style="height:20px;">&nbsp;</div>
 

<script>
$(document).ready(function() {
    $('.branch-checkbox').change(function() {
        const branchId = $(this).attr('id').split('-')[1];
        if ($(this).is(':checked')) {
            $('#file-upload-' + branchId).show();
        } else {
            $('#file-upload-' + branchId).hide();
            resetUpload(branchId);
        }
    });

    $('input[type="file"]').change(function() {
        const branchId = $(this).data('branch-id');
        uploadFile(branchId);
    });

    function uploadFile(branchId) {
        const fileInput = $('#file-' + branchId)[0];
        const progressBar = $('#progress-' + branchId);
        const deleteButton = $('#delete-' + branchId);
        const uploadedUrlDiv = $('#uploaded-url-' + branchId);
        const errorMessageDiv = $('#error-message-' + branchId); // Error message div

        // Reset error message
        errorMessageDiv.hide();
        progressBar.show();
        const progressBarElement = progressBar.find('.progress-bar');
        progressBarElement.css('width', '0%');

        // Check if a file is selected
        if (fileInput.files.length === 0) {
            errorMessageDiv.text('Please select a file to upload.').show();
            return; // Stop execution if no file is selected
        }

        const formData = new FormData();
        formData.append('file', fileInput.files[0]);
        formData.append('branch_id', branchId);
        formData.append('type', 'lecture');
        formData.append('is_lecture', '1');
        //const branchName = $("label[for='checkbox-" + branchId + "']").text().trim().toLowerCase();
		const branchName = $("label[for='checkbox-" + branchId + "']").text().trim().toLowerCase().replace(/\s+/g, '_'); 
        formData.append('branch_name', branchName);

        const xhr = new XMLHttpRequest();
        xhr.open('POST', 'upload-files.php?id=<?php echo $sessionid ?>&type=lecture&is_lecture=1', true);

        xhr.upload.addEventListener('progress', function(e) {
            if (e.lengthComputable) {
                const percentComplete = (e.loaded / e.total) * 100;
                progressBarElement.css('width', percentComplete + '%');
            }
        });

        xhr.onload = function() {
            if (xhr.status === 200) {
                const response = JSON.parse(xhr.responseText);
                if (response.success) {
				    $(`#${response.fileid}`).val(response.url);
                    uploadedUrlDiv.html(`<a href="${response.url}" target="_blank"><i class='fa fa-file' style='font-size:20px; color:#FF0000;'></i>  ${response.file}</a>`);
                    deleteButton.show();
                    if (typeof saveLectureDraft === 'function') { saveLectureDraft(); }
                } else {
                    errorMessageDiv.text('Upload failed: ' + response.message).show(); // Show upload failure message
                }
            } else {
                errorMessageDiv.text('Upload failed. Please try again.').show();
            }
        };

        xhr.send(formData);
    }

    function resetUpload(branchId) {
        $('#uploaded-url-' + branchId).empty();
        $('#file-' + branchId).val('');
        $('#progress-' + branchId).hide();
        $('#delete-' + branchId).hide();
        $('#error-message-' + branchId).hide(); // Reset error message
    }

    $('.delete-button').click(function(event) {
        event.preventDefault(); // Prevent default behavior
        const branchId = $(this).attr('id').split('-')[1];
        resetUpload(branchId);
    });
});
</script>

<script>
// ============ AI SCRIPT GENERATOR FUNCTIONS ============

var isScriptEditable = false;
var currentScriptStatus = '<?php echo @$script_status1 ?>';

// Load existing script if in edit mode
$(document).ready(function() {
    <?php if(!empty($ai_script1)) { ?>
    var existingScript = <?php echo json_encode($ai_script1); ?>;
    if (existingScript && existingScript.trim() !== '') {
        $('#aiScriptTextarea').val(existingScript);
        $('#aiScriptHidden').val(existingScript);
        $('#aiScriptEditorWrap').show();
        updateWordCount();
        updateScriptBadge(currentScriptStatus);
    }
    <?php } ?>

    // Sync textarea to hidden field on form submit
    $('#form1').on('submit', function() {
        $('#aiScriptHidden').val($('#aiScriptTextarea').val());
    });

    // Update word count on input
    $('#aiScriptTextarea').on('input', function() {
        updateWordCount();
        $('#aiScriptHidden').val($(this).val());
    });
});

function generateAIScript() {
    var pdfUrl = $('#upfile1').val();
    var lectureName = $('input[name="headline"]').val();

    if (!pdfUrl || pdfUrl.trim() === '') {
        showAIError('⚠️ Pehle PDF upload karein! PDF URL field empty hai.');
        return;
    }

    // Start loading state
    var btn = $('#btnGenerateScript');
    btn.addClass('loading').prop('disabled', true);
    $('#aiErrorMsg').hide();
    $('#aiSuccessMsg').hide();
    $('#aiProcessingStatus').show();

    // Animate steps
    animateStep('step1');
    
    setTimeout(function() {
        animateStep('step2');
        markStepDone('step1');
    }, 1500);

    // Make AJAX call
    $.ajax({
        url: 'generate-script.php',
        type: 'POST',
        data: {
            action: 'generate',
            pdf_url: pdfUrl,
            lecture_name: lectureName
        },
        timeout: 120000,
        beforeSend: function() {
            setTimeout(function() {
                animateStep('step3');
                markStepDone('step2');
            }, 5000);
        },
        success: function(response) {
            if (typeof response === 'string') {
                try { response = JSON.parse(response); } catch(e) {
                    showAIError('Invalid response from server.');
                    resetGenerateBtn();
                    return;
                }
            }

            if (response.success) {
                markStepDone('step3');
                
                // Show script in editor
                $('#aiScriptTextarea').val(response.script);
                $('#aiScriptHidden').val(response.script);
                $('#scriptStatusHidden').val('draft');
                currentScriptStatus = 'draft';

                setTimeout(function() {
                    $('#aiScriptEditorWrap').slideDown(400);
                    updateWordCount();
                    updateScriptBadge('draft');
                    if (typeof saveLectureDraft === 'function') { saveLectureDraft(); }
                    showAISuccess('✅ Script successfully generate ho gaya! Edit karke Approve karein.');
                }, 500);
            } else {
                showAIError('❌ ' + response.message);
            }
            resetGenerateBtn();
        },
        error: function(xhr, status, error) {
            if (status === 'timeout') {
                showAIError('⏰ Request timeout ho gaya. Please dubara try karein.');
            } else {
                showAIError('❌ Server error: ' + error);
            }
            resetGenerateBtn();
        }
    });
}

function toggleEditScript() {
    var textarea = $('#aiScriptTextarea');
    var btn = $('#btnEditScript');
    
    if (isScriptEditable) {
        textarea.prop('readonly', true);
        btn.html('✏️ Edit');
        isScriptEditable = false;
        $('#aiScriptHidden').val(textarea.val());
        if (typeof saveLectureDraft === 'function') { saveLectureDraft(); }
    } else {
        textarea.prop('readonly', false);
        textarea.focus();
        btn.html('🔒 Lock');
        isScriptEditable = true;
    }
}

function approveScript() {
    var script = $('#aiScriptTextarea').val();
    if (!script || script.trim() === '') {
        showAIError('Script is empty! Please generate first.');
        return;
    }

    if (confirm('Do you want to Approve the script?')) {
        currentScriptStatus = 'approved';
        $('#scriptStatusHidden').val('approved');
        updateScriptBadge('approved');
        
        // Lock editing
        $('#aiScriptTextarea').prop('readonly', true);
        $('#btnEditScript').html('✏️ Edit');
        isScriptEditable = false;
        
        if (typeof saveLectureDraft === 'function') { saveLectureDraft(); }
        showAISuccess('✅ Script approved! Click the Save button to save.');
    }
}

function animateStep(stepId) {
    $('#' + stepId).addClass('active');
}

function markStepDone(stepId) {
    $('#' + stepId).removeClass('active').addClass('done');
}

function resetGenerateBtn() {
    $('#btnGenerateScript').removeClass('loading').prop('disabled', false);
    setTimeout(function() {
        $('#aiProcessingStatus').fadeOut(300, function() {
            $('.ai-step').removeClass('active done');
        });
    }, 2000);
}

function showAIError(msg) {
    $('#aiErrorMsg').html(msg).show();
    setTimeout(function() { $('#aiErrorMsg').fadeOut(500); }, 6000);
}

function showAISuccess(msg) {
    $('#aiSuccessMsg').html(msg).show();
    setTimeout(function() { $('#aiSuccessMsg').fadeOut(500); }, 5000);
}

function updateWordCount() {
    var text = $('#aiScriptTextarea').val();
    var words = text.trim() ? text.trim().split(/\s+/).length : 0;
    var chars = text.length;
    $('#wordCount').text(words + ' words | ' + chars + ' characters');
}

function updateScriptBadge(status) {
    var badge = $('#scriptBadge');
    if (status === 'approved') {
        badge.removeClass('draft').addClass('approved').html('✅ Approved');
    } else {
        badge.removeClass('approved').addClass('draft').html('📝 Draft');
    }
}

// ============ AI AUDIO GENERATOR FUNCTIONS ============

var audioProgressInterval = null;

function generateAIAudio() {
    var script = $('#aiScriptTextarea').val();
    var lectureName = $('input[name="headline"]').val();
    var sessionId = '<?php echo @$_GET['id'] ? $_GET['id'] : $sessionid; ?>';

    // Validate script exists
    if (!script || script.trim() === '' || script.trim().length < 50) {
        showAudioError('⚠️ Script is empty or too short! First generate AI Script or write manually (minimum 50 characters).');
        return;
    }

    // Confirm before generating (it uses API credits)
    if (!confirm('Do you want to generate audio?\n\nThis will use ElevenLabs API credits.\nScript length: ' + script.length + ' characters\n\nContinue?')) {
        return;
    }

    // Start loading state
    var btn = $('#btnGenerateAudio');
    btn.addClass('loading').prop('disabled', true);
    $('#audioErrorMsg').hide();
    $('#audioSuccessMsg').hide();
    $('#audioResultWrap').hide();
    $('#audioProgressWrap').show();

    // Reset progress
    $('#audioBarFill').css('width', '0%');
    $('#audioPercentText').text('0%');
    $('.audio-step').removeClass('active done');

    // Animate progress
    animateAudioStep('audioStep1');
    var progress = 0;
    audioProgressInterval = setInterval(function() {
        if (progress < 90) {
            progress += Math.random() * 3;
            if (progress > 90) progress = 90;
            $('#audioBarFill').css('width', progress + '%');
            $('#audioPercentText').text(Math.round(progress) + '%');
        }

        // Step transitions based on progress
        if (progress > 15 && !$('#audioStep1').hasClass('done')) {
            markAudioStepDone('audioStep1');
            animateAudioStep('audioStep2');
        }
        if (progress > 50 && !$('#audioStep2').hasClass('done')) {
            markAudioStepDone('audioStep2');
            animateAudioStep('audioStep3');
        }
        if (progress > 75 && !$('#audioStep3').hasClass('done')) {
            markAudioStepDone('audioStep3');
            animateAudioStep('audioStep4');
        }
    }, 1000);

    // Make AJAX call to generate audio
    $.ajax({
        url: 'generate-audio.php',
        type: 'POST',
        data: {
            action: 'generate_audio',
            script: script,
            session_id: sessionId,
            lecture_name: lectureName
        },
        timeout: 600000, // 10 min timeout for long scripts
        success: function(response) {
            clearInterval(audioProgressInterval);

            if (typeof response === 'string') {
                try { response = JSON.parse(response); } catch(e) {
                    showAudioError('❌ Invalid response from server.');
                    resetAudioBtn();
                    return;
                }
            }

            if (response.success) {
                // Complete progress bar
                $('#audioBarFill').css('width', '100%');
                $('#audioPercentText').text('100%');
                markAudioStepDone('audioStep4');

                setTimeout(function() {
                    // Hide progress
                    $('#audioProgressWrap').slideUp(300);

                    // Show audio player
                    var audioUrl = response.audio_url;
                    // Add cache-busting to prevent 412 Precondition Failed
                    var audioUrlWithCache = audioUrl + (audioUrl.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now();
                    $('#audioSource').attr('src', audioUrlWithCache);
                    $('#audioPlayer')[0].load();
                    $('#audioFileSize').text(response.file_size);
                    $('#btnDownloadAudio').attr('href', audioUrl);
                    $('#audioResultWrap').slideDown(400);

                    // Auto-fill the audio URL field
                    $('#upfile2').val(audioUrl);
                    if (typeof saveLectureDraft === 'function') { saveLectureDraft(); }

                    showAudioSuccess('✅ ' + response.message);
                }, 800);
            } else {
                showAudioError('❌ ' + response.message);
                $('#audioProgressWrap').slideUp(300);
            }
            resetAudioBtn();
        },
        error: function(xhr, status, error) {
            clearInterval(audioProgressInterval);
            $('#audioProgressWrap').slideUp(300);

            if (status === 'timeout') {
                showAudioError('⏰ Request timeout. The script might be too long. Please try with a shorter script.');
            } else {
                showAudioError('❌ Server error: ' + error);
            }
            resetAudioBtn();
        }
    });
}

function animateAudioStep(stepId) {
    $('#' + stepId).addClass('active');
}

function markAudioStepDone(stepId) {
    $('#' + stepId).removeClass('active').addClass('done');
}

function resetAudioBtn() {
    $('#btnGenerateAudio').removeClass('loading').prop('disabled', false);
}

function showAudioError(msg) {
    $('#audioErrorMsg').html(msg).show();
    setTimeout(function() { $('#audioErrorMsg').fadeOut(500); }, 8000);
}

function showAudioSuccess(msg) {
    $('#audioSuccessMsg').html(msg).show();
    setTimeout(function() { $('#audioSuccessMsg').fadeOut(500); }, 8000);
}

function deleteAIAudio() {
    var audioUrl = $('#upfile2').val();
    var sessionId = '<?php echo @$_GET['id'] ? $_GET['id'] : ''; ?>';

    if ((!audioUrl || audioUrl.trim() === '') && !sessionId) {
        showAudioError('⚠️ No audio file to delete.');
        return;
    }

    if (!confirm('Are you sure?\n\nThe audio file will be permanently deleted from the server.\nThis action cannot be undone!')) {
        return;
    }

    // Show loading
    $('#btnDeleteAudio').prop('disabled', true).html('⏳ Deleting...');
    $('#btnDeleteAudioInline').prop('disabled', true).html('⏳...');

    $.ajax({
        url: 'generate-audio.php',
        type: 'POST',
        data: {
            action: 'delete_audio',
            session_id: sessionId,
            audio_url: audioUrl
        },
        timeout: 30000,
        success: function(response) {
            if (typeof response === 'string') {
                try { response = JSON.parse(response); } catch(e) {
                    showAudioError('❌ Invalid response from server.');
                    resetDeleteBtn();
                    return;
                }
            }

            if (response.success) {
                // Clear audio URL field
                $('#upfile2').val('');

                // Hide audio player
                $('#audioResultWrap').slideUp(300);

                // Stop audio if playing
                var audioPlayer = $('#audioPlayer')[0];
                if (audioPlayer) {
                    audioPlayer.pause();
                    audioPlayer.currentTime = 0;
                }

                // Hide inline delete button
                $('#btnDeleteAudioInline').hide();
                if (typeof saveLectureDraft === 'function') { saveLectureDraft(); }

                showAudioSuccess('✅ ' + response.message);
            } else {
                showAudioError('❌ ' + response.message);
            }
            resetDeleteBtn();
        },
        error: function(xhr, status, error) {
            showAudioError('❌ Server error: ' + error);
            resetDeleteBtn();
        }
    });
}

function resetDeleteBtn() {
    $('#btnDeleteAudio').prop('disabled', false).html('🗑️ Delete Audio');
    $('#btnDeleteAudioInline').prop('disabled', false).html('🗑️ Delete');
}

// Show/hide inline delete button based on audio URL field
$('#upfile2').on('input change', function() {
    if ($(this).val().trim() !== '') {
        $('#btnDeleteAudioInline').show();
    } else {
        $('#btnDeleteAudioInline').hide();
    }
});

// ============ AUTO-LOAD EXISTING AUDIO/VIDEO ON PAGE LOAD ============
$(document).ready(function() {
    // Auto-load audio player if audio URL exists
    var existingAudioUrl = $('#upfile2').val();
    if (existingAudioUrl && existingAudioUrl.trim() !== '') {
        var audioUrlWithCache = existingAudioUrl + (existingAudioUrl.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now();
        $('#audioSource').attr('src', audioUrlWithCache);
        var audioEl = $('#audioPlayer')[0];
        audioEl.load();
        // Add error handler for debugging
        audioEl.onerror = function() {
            console.error('Audio load error:', audioEl.error);
        };
        $('#btnDownloadAudio').attr('href', existingAudioUrl);
        $('#audioResultWrap').show();
    }

    // Auto-load video player if video URL exists (S3 or any URL)
    var existingVideoUrl = $('input[name="videourl"]').val();
    if (existingVideoUrl && existingVideoUrl.trim() !== '' && existingVideoUrl.indexOf('http') === 0) {
        var videoUrlWithCache = existingVideoUrl + (existingVideoUrl.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now();
        $('#videoSource').attr('src', videoUrlWithCache);
        var videoEl = $('#videoPlayer')[0];
        videoEl.load();
        // Add error handler for debugging
        videoEl.onerror = function() {
            console.error('Video load error:', videoEl.error);
        };
        $('#btnDownloadVideo').attr('href', existingVideoUrl);
        $('#videoResultWrap').show();
    }
});

// ============ DIRECT S3 VIDEO UPLOADER FUNCTIONS ============

var selectedVideoFile = null;

function onVideoFileSelected(input) {
    if (input.files && input.files[0]) {
        var file = input.files[0];
        var ext = file.name.split('.').pop().toLowerCase();
        var allowed = ['mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v'];

        if (allowed.indexOf(ext) === -1) {
            showVideoError('❌ Invalid file format. Please choose an MP4, MOV, WEBM, or MKV file.');
            input.value = '';
            selectedVideoFile = null;
            $('#btnUploadVideo').prop('disabled', true);
            return;
        }

        selectedVideoFile = file;
        var sizeMB = (file.size / (1024 * 1024)).toFixed(2);
        $('#videoSelectedFileName').text(file.name);
        $('#videoSelectedFileSize').text(sizeMB + ' MB — Ready to upload directly to S3');
        $('#videoDropZone').css('border-color', '#4f46e5').css('background', '#eef2ff');
        $('#btnUploadVideo').prop('disabled', false);
        $('#videoErrorMsg').hide();
    }
}

// Drag & drop handlers for Video Dropzone
$(document).ready(function() {
    var dropZone = $('#videoDropZone');
    
    dropZone.on('dragover dragenter', function(e) {
        e.preventDefault();
        e.stopPropagation();
        $(this).addClass('dragover');
    });

    dropZone.on('dragleave dragend drop', function(e) {
        e.preventDefault();
        e.stopPropagation();
        $(this).removeClass('dragover');
    });

    dropZone.on('drop', function(e) {
        var dt = e.originalEvent.dataTransfer;
        if (dt && dt.files && dt.files.length) {
            var file = dt.files[0];
            var input = document.getElementById('videoFileInput');
            input.files = dt.files;
            onVideoFileSelected(input);
        }
    });
});

function uploadLectureVideo() {
    if (!selectedVideoFile) {
        showVideoError('⚠️ Please select a video file first.');
        return;
    }

    var sessionId = '<?php echo @$_GET['id'] ? $_GET['id'] : $sessionid; ?>';
    var lectureName = $('input[name="headline"]').val() || 'Lecture';

    var formData = new FormData();
    formData.append('action', 'upload_video');
    formData.append('video_file', selectedVideoFile);
    formData.append('session_id', sessionId);
    formData.append('lecture_name', lectureName);

    // UI Loading state
    var btn = $('#btnUploadVideo');
    btn.addClass('loading').prop('disabled', true);
    $('#videoErrorMsg, #videoSuccessMsg, #videoResultWrap').hide();
    $('#videoProgressWrap').show();
    $('#videoUploadBarFill').css('width', '0%');
    $('#videoUploadPercentText').text('0%');
    $('#videoUploadStatusText').text('⏳ Uploading video directly to AWS S3...');

    var startTime = Date.now();

    $.ajax({
        url: 'upload-video.php',
        type: 'POST',
        data: formData,
        contentType: false,
        processData: false,
        xhr: function() {
            var xhr = new window.XMLHttpRequest();
            xhr.upload.addEventListener('progress', function(e) {
                if (e.lengthComputable) {
                    var percent = Math.round((e.loaded / e.total) * 100);
                    $('#videoUploadBarFill').css('width', percent + '%');
                    $('#videoUploadPercentText').text(percent + '%');

                    var loadedMB = (e.loaded / (1024 * 1024)).toFixed(1);
                    var totalMB = (e.total / (1024 * 1024)).toFixed(1);
                    $('#videoUploadBytesText').text(loadedMB + ' MB / ' + totalMB + ' MB');

                    var elapsedSec = (Date.now() - startTime) / 1000;
                    if (elapsedSec > 0.5) {
                        var speedMBs = ((e.loaded / (1024 * 1024)) / elapsedSec).toFixed(1);
                        $('#videoUploadSpeedText').text('Speed: ' + speedMBs + ' MB/s');
                    }
                }
            }, false);
            return xhr;
        },
        success: function(response) {
            btn.removeClass('loading').prop('disabled', false);

            if (typeof response === 'string') {
                try { response = JSON.parse(response); } catch(e) {
                    showVideoError('❌ Invalid response from server.');
                    return;
                }
            }

            if (response.success) {
                $('#videoUploadBarFill').css('width', '100%');
                $('#videoUploadPercentText').text('100%');
                $('#videoUploadStatusText').text('✅ S3 Upload Complete!');

                setTimeout(function() {
                    $('#videoProgressWrap').slideUp(300);

                    var videoUrl = response.video_url;
                    var videoUrlWithCache = videoUrl + (videoUrl.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now();
                    $('#videoSource').attr('src', videoUrlWithCache);
                    var videoEl = $('#videoPlayer')[0];
                    if (videoEl) videoEl.load();

                    $('#videoFileSize').text(response.file_size || '');
                    $('#btnDownloadVideo').attr('href', videoUrl);
                    $('input[name="videourl"]').val(videoUrl);
                    $('#videoResultWrap').slideDown(400);

                    if (typeof saveLectureDraft === 'function') { saveLectureDraft(); }
                    showVideoSuccess('✅ ' + response.message);
                }, 600);
            } else {
                $('#videoProgressWrap').slideUp(300);
                showVideoError('❌ ' + response.message);
            }
        },
        error: function(xhr, status, error) {
            btn.removeClass('loading').prop('disabled', false);
            $('#videoProgressWrap').slideUp(300);
            showVideoError('❌ Upload failed: ' + error + ' (Please check file size and connection).');
        }
    });
}

function deleteLectureVideo() {
    var videoUrl = $('input[name="videourl"]').val();
    var sessionId = '<?php echo @$_GET['id'] ? $_GET['id'] : ''; ?>';

    if ((!videoUrl || videoUrl.trim() === '') && !sessionId) {
        showVideoError('⚠️ No video file to delete.');
        return;
    }

    if (!confirm('Are you sure?\n\nThe video will be permanently deleted from AWS S3.\nThis action cannot be undone!')) {
        return;
    }

    var btn = $('#btnDeleteVideoAction');
    btn.prop('disabled', true).html('⏳ Deleting...');

    $.ajax({
        url: 'upload-video.php',
        type: 'POST',
        data: {
            action: 'delete_video',
            session_id: sessionId,
            video_url: videoUrl
        },
        success: function(response) {
            if (typeof response === 'string') {
                try { response = JSON.parse(response); } catch(e) {}
            }
            if (response.success) {
                $('input[name="videourl"]').val('');
                $('#videoResultWrap').slideUp(300);
                var vp = $('#videoPlayer')[0];
                if (vp) { vp.pause(); vp.currentTime = 0; }
                
                // Reset dropzone
                $('#videoSelectedFileName').text('Click to Choose Video File');
                $('#videoSelectedFileSize').text('MP4, MOV, MKV, WEBM (High-Speed Direct S3 Upload)');
                $('#videoDropZone').css('border-color', '#cbd5e1').css('background', '#f8fafc');
                $('#btnUploadVideo').prop('disabled', true);
                selectedVideoFile = null;
                $('#videoFileInput').val('');

                if (typeof saveLectureDraft === 'function') { saveLectureDraft(); }
                showVideoSuccess('✅ ' + response.message);
            } else {
                showVideoError('❌ ' + response.message);
            }
            btn.prop('disabled', false).html('🗑️ Delete Video');
        },
        error: function(xhr, status, error) {
            showVideoError('❌ Server error: ' + error);
            btn.prop('disabled', false).html('🗑️ Delete Video');
        }
    });
}

function showVideoError(msg) {
    $('#videoErrorMsg').html(msg).show();
    setTimeout(function() { $('#videoErrorMsg').fadeOut(500); }, 8000);
}
function showVideoSuccess(msg) {
    $('#videoSuccessMsg').html(msg).show();
    setTimeout(function() { $('#videoSuccessMsg').fadeOut(500); }, 8000);
}

// =================================================================
// ============ AUTO-DRAFT PERSISTENCE ENGINE (AI CREDITS SAVER) ===
// =================================================================
// Automatically preserves PDF URL, AI Script, Audio URL, and Video URL
// in localStorage so page reloads or errors NEVER waste AI credits!

var isEditMode = <?php echo (!empty($_GET['id']) ? 'true' : 'false'); ?>;

function saveLectureDraft() {
    if (isEditMode) return;

    var selectedBatches = [];
    $('input[name="batch[]"]:checked').each(function() {
        selectedBatches.push($(this).val());
    });

    var draft = {
        headline: $('input[name="headline"]').val() || '',
        subject: $('select[name="subject"]').val() || '',
        batches: selectedBatches,
        noofq: $('input[name="noofq"]').val() || '0',
        pdffileurl: $('#upfile1').val() || '',
        pdf_filename: $('#uploaded-url-1 a').text().trim() || '',
        ai_script: $('#aiScriptTextarea').val() || '',
        script_status: $('#scriptStatusHidden').val() || 'none',
        audiofileurl: $('#upfile2').val() || '',
        audio_filesize: $('#audioFileSize').text() || '',
        videourl: $('input[name="videourl"]').val() || '',
        video_filesize: $('#videoFileSize').text() || '',
        saved_at: Date.now()
    };

    if (draft.headline || draft.pdffileurl || draft.ai_script || draft.audiofileurl || draft.videourl || (draft.batches && draft.batches.length > 0)) {
        try {
            localStorage.setItem('sumati_lecture_draft', JSON.stringify(draft));
        } catch (e) {
            console.error('Failed to save draft:', e);
        }
    }
}

function restoreLectureDraft() {
    if (isEditMode) return;

    var rawDraft = localStorage.getItem('sumati_lecture_draft');
    if (!rawDraft) return;

    try {
        var draft = JSON.parse(rawDraft);
        if (!draft) return;

        var restoredSomething = false;

        // Restore Headline
        if (draft.headline && !$('input[name="headline"]').val()) {
            $('input[name="headline"]').val(draft.headline);
            restoredSomething = true;
        }

        // Restore Subject
        if (draft.subject && !$('select[name="subject"]').val()) {
            $('select[name="subject"]').val(draft.subject);
            restoredSomething = true;
        }

        // Restore Batches
        if (draft.batches && draft.batches.length > 0) {
            $('input[name="batch[]"]').prop('checked', false);
            draft.batches.forEach(function(bId) {
                $('input[name="batch[]"][value="' + bId + '"]').prop('checked', true);
            });
            restoredSomething = true;
        }

        // Restore No of Questions
        if (draft.noofq && ($('input[name="noofq"]').val() === '0' || !$('input[name="noofq"]').val())) {
            $('input[name="noofq"]').val(draft.noofq);
        }

        // Restore PDF
        if (draft.pdffileurl && draft.pdffileurl.trim() !== '') {
            $('#upfile1').val(draft.pdffileurl);
            var pName = draft.pdf_filename || draft.pdffileurl.split('/').pop();
            $('#uploaded-url-1').html('<a href="' + draft.pdffileurl + '" target="_blank"><i class="fa fa-file" style="font-size:20px; color:#FF0000;"></i>  ' + pName + '</a>');
            $('#delete-1').show();
            restoredSomething = true;
        }

        // Restore AI Script
        if (draft.ai_script && draft.ai_script.trim() !== '') {
            $('#aiScriptTextarea').val(draft.ai_script);
            $('#aiScriptHidden').val(draft.ai_script);
            currentScriptStatus = draft.script_status || 'draft';
            $('#scriptStatusHidden').val(currentScriptStatus);
            $('#aiScriptEditorWrap').show();
            if (typeof updateWordCount === 'function') updateWordCount();
            if (typeof updateScriptBadge === 'function') updateScriptBadge(currentScriptStatus);
            restoredSomething = true;
        }

        // Restore Audio
        if (draft.audiofileurl && draft.audiofileurl.trim() !== '') {
            $('#upfile2').val(draft.audiofileurl);
            var audioUrlWithCache = draft.audiofileurl + (draft.audiofileurl.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now();
            $('#audioSource').attr('src', audioUrlWithCache);
            var audioEl = $('#audioPlayer')[0];
            if (audioEl) { audioEl.load(); }
            if (draft.audio_filesize) {
                $('#audioFileSize').text(draft.audio_filesize);
            }
            $('#btnDownloadAudio').attr('href', draft.audiofileurl);
            $('#btnDeleteAudioInline').show();
            $('#audioResultWrap').show();
            restoredSomething = true;
        }

        // Restore Video
        if (draft.videourl && draft.videourl.trim() !== '') {
            $('input[name="videourl"]').val(draft.videourl);
            var videoUrlWithCache = draft.videourl + (draft.videourl.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now();
            $('#videoSource').attr('src', videoUrlWithCache);
            var videoEl = $('#videoPlayer')[0];
            if (videoEl) { videoEl.load(); }
            if (draft.video_filesize) {
                $('#videoFileSize').text(draft.video_filesize);
            }
            $('#btnDownloadVideo').attr('href', draft.videourl);
            $('#videoResultWrap').show();
            restoredSomething = true;
        }

        if (restoredSomething) {
            $('#draftRestoreNotice').fadeIn(400);
        }
    } catch (e) {
        console.error('Error restoring draft:', e);
    }
}

function clearLectureDraft(confirmFirst) {
    if (confirmFirst) {
        if (!confirm('Are you sure you want to discard this unsaved draft and start fresh?\n\nThis will clear the restored form inputs.')) {
            return;
        }
    }
    localStorage.removeItem('sumati_lecture_draft');
    $('#draftRestoreNotice').slideUp(300);
    if (confirmFirst) {
        location.reload();
    }
}

// Auto-save listeners on form change
$(document).ready(function() {
    restoreLectureDraft();

    // Auto-save on user input
    $(document).on('input change keyup', 'input[name="headline"], select[name="subject"], input[name="batch[]"], input[name="noofq"], input[name="videourl"], #aiScriptTextarea, #upfile1, #upfile2', function() {
        saveLectureDraft();
    });

    // Clear draft on successful form submit
    $('#form1').on('submit', function() {
        $('#aiScriptHidden').val($('#aiScriptTextarea').val());
        localStorage.removeItem('sumati_lecture_draft');
    });
});

</script>
</body>
</html>
<?php } ?>