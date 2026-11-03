<?php

// ===============================
// DATABASE CONFIGURATION
// ===============================
$host = "localhost";
$username = "paha_crm2025";
$password = "2sp#b!h3zTThLZ68";
$database = "paha_crm2025";

// ===============================
// CONNECT TO DATABASE
// ===============================
$conn = new mysqli($host, $username, $password, $database);

if ($conn->connect_error) {
    die("Database Connection Failed: " . $conn->connect_error);
}

$conn->set_charset("utf8mb4");

// ===============================
// DOWNLOAD FILE NAME
// ===============================
$filename = $database . "_backup_" . date("Y-m-d_H-i-s") . ".sql";

// ===============================
// START OUTPUT
// ===============================
$sql = "-- CRM DATABASE BACKUP\n";
$sql .= "-- Database: " . $database . "\n";
$sql .= "-- Generated: " . date("Y-m-d H:i:s") . "\n\n";

$sql .= "SET FOREIGN_KEY_CHECKS=0;\n";
$sql .= "SET SQL_MODE = \"NO_AUTO_VALUE_ON_ZERO\";\n";
$sql .= "SET AUTOCOMMIT = 0;\n";
$sql .= "START TRANSACTION;\n\n";

// ===============================
// GET ALL TABLES
// ===============================
$tablesResult = $conn->query("SHOW TABLES");

if (!$tablesResult) {
    die("Unable to fetch tables: " . $conn->error);
}

while ($tableRow = $tablesResult->fetch_array()) {

    $table = $tableRow[0];

    // ===============================
    // TABLE STRUCTURE
    // ===============================
    $sql .= "-- ----------------------------------------\n";
    $sql .= "-- Table: `$table`\n";
    $sql .= "-- ----------------------------------------\n\n";

    $createResult = $conn->query("SHOW CREATE TABLE `$table`");

    if ($createResult) {

        $createRow = $createResult->fetch_assoc();

        $createTable = $createRow['Create Table'];

        $sql .= "DROP TABLE IF EXISTS `$table`;\n";
        $sql .= $createTable . ";\n\n";
    }

    // ===============================
    // TABLE DATA
    // ===============================
    $dataResult = $conn->query("SELECT * FROM `$table`");

    if ($dataResult && $dataResult->num_rows > 0) {

        $columns = [];

        while ($field = $dataResult->fetch_field()) {
            $columns[] = "`" . $field->name . "`";
        }

        $columnString = implode(", ", $columns);

        $sql .= "-- Data for table `$table`\n";

        $batchSize = 100;

        $rows = [];
        $counter = 0;

        while ($row = $dataResult->fetch_assoc()) {

            $values = [];

            foreach ($row as $value) {

                if ($value === null) {

                    $values[] = "NULL";

                } else {

                    $values[] = "'" . $conn->real_escape_string($value) . "'";
                }
            }

            $rows[] = "(" . implode(", ", $values) . ")";
            $counter++;

            // Insert in batches to keep SQL manageable
            if ($counter >= $batchSize) {

                $sql .= "INSERT INTO `$table` ($columnString) VALUES\n";
                $sql .= implode(",\n", $rows);
                $sql .= ";\n\n";

                $rows = [];
                $counter = 0;
            }
        }

        // Remaining rows
        if (!empty($rows)) {

            $sql .= "INSERT INTO `$table` ($columnString) VALUES\n";
            $sql .= implode(",\n", $rows);
            $sql .= ";\n\n";
        }
    }
}

// ===============================
// FINISH SQL
// ===============================
$sql .= "SET FOREIGN_KEY_CHECKS=1;\n";
$sql .= "COMMIT;\n";

// ===============================
// DOWNLOAD SQL FILE
// ===============================
header("Content-Type: application/sql");
header("Content-Disposition: attachment; filename=\"$filename\"");
header("Content-Length: " . strlen($sql));
header("Pragma: no-cache");
header("Expires: 0");

echo $sql;

$conn->close();

exit;
?>