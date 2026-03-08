package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"

	"github.com/joho/godotenv"
	_ "github.com/snowflakedb/gosnowflake"
)

// APIResponse represents the expected response from the AI Store APIs
type APIResponse struct {
	Data []map[string]interface{} `json:"data"`
}

func main() {
	log.Println("Loading environment variables...")
	godotenv.Load()

	// 1. Setup temporary directory for NDJSON files
	tmpDir := "./tmp_data"
	os.MkdirAll(tmpDir, os.ModePerm)

	// endpoints to extract
	endpoints := []string{"customers", "products", "orders"}

	// 2. Extract and Transform
	for _, ep := range endpoints {
		err := extractAndTransform(ep, tmpDir)
		if err != nil {
			log.Fatalf("Failed to extract %s: %v", ep, err)
		}
	}

	// 3. Connect to Snowflake using the provided connection string format
	// Format: USER:PASSWORD@ACCOUNT/DATABASE/SCHEMA?warehouse=WH&role=ROLE
	dsn := fmt.Sprintf("%s:%s@%s/%s/%s?warehouse=%s&role=%s",
		os.Getenv("SNOWFLAKE_USER"),
		os.Getenv("SNOWFLAKE_PASSWORD"),
		os.Getenv("SNOWFLAKE_ACCOUNT"),
		os.Getenv("SNOWFLAKE_DATABASE"),
		os.Getenv("SNOWFLAKE_SCHEMA"),
		os.Getenv("SNOWFLAKE_WAREHOUSE"),
		os.Getenv("SNOWFLAKE_ROLE"),
	)

	log.Println("Connecting to Snowflake natively using username and password...")
	db, err := sql.Open("snowflake", dsn)
	if err != nil {
		log.Fatalf("Error opening Snowflake connection: %v", err)
	}
	defer db.Close()

	// 4. Load Data into Snowflake
	for _, ep := range endpoints {
		err := loadToSnowflake(db, ep, tmpDir)
		if err != nil {
			log.Fatalf("Failed to load %s to Snowflake: %v", ep, err)
		}
	}

	log.Println("Data Pipeline Execution Completed Successfully! 🎉")
}

func extractAndTransform(endpoint, tmpDir string) error {
	log.Printf("Extracting data from /api/%s...", endpoint)

	// Fetch data from local API (increase limit to fetch more records if needed)
	resp, err := http.Get(fmt.Sprintf("http://localhost:3000/api/%s?limit=100", endpoint))
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return err
	}

	var apiResp APIResponse
	if err := json.Unmarshal(body, &apiResp); err != nil {
		return err
	}

	// Transform to NDJSON (Line-delimited JSON)
	filePath := filepath.Join(tmpDir, endpoint+".json")
	file, err := os.Create(filePath)
	if err != nil {
		return err
	}
	defer file.Close()

	for _, record := range apiResp.Data {
		recordJSON, err := json.Marshal(record)
		if err != nil {
			return err
		}
		file.Write(recordJSON)
		file.WriteString("\n")
	}

	log.Printf("Saved %d records to %s", len(apiResp.Data), filePath)
	return nil
}

func loadToSnowflake(db *sql.DB, endpoint, tmpDir string) error {
	tableName := "AI_STORE_RAW_" + endpoint // e.g. AI_STORE_RAW_CUSTOMERS
	filePath := filepath.Join(tmpDir, endpoint+".json")

	log.Printf("Loading %s into Snowflake table %s...", filePath, tableName)

	// 1. Create or Replace Table (VARIANT column to hold JSON)
	createTableSQL := fmt.Sprintf("CREATE OR REPLACE TABLE %s (raw_data VARIANT);", tableName)
	if _, err := db.Exec(createTableSQL); err != nil {
		return fmt.Errorf("failed to create table %s: %v", tableName, err)
	}

	// 2. Create Stage
	stageName := "AI_STORE_STAGE"
	createStageSQL := fmt.Sprintf("CREATE STAGE IF NOT EXISTS %s FILE_FORMAT = (TYPE = JSON);", stageName)
	if _, err := db.Exec(createStageSQL); err != nil {
		return fmt.Errorf("failed to create stage: %v", err)
	}

	// 3. PUT file to Stage
	pwd, _ := os.Getwd()
	absPath := filepath.Join(pwd, filePath)
	// Snowflake PUT requires filepath with forward slashes even on Windows, or properly escaped
	putSQL := fmt.Sprintf("PUT 'file://%s' @%s AUTO_COMPRESS=TRUE;", filepath.ToSlash(absPath), stageName)
	if _, err := db.Exec(putSQL); err != nil {
		return fmt.Errorf("failed to PUT file: %v", err)
	}

	// 4. COPY INTO Table
	// We use $1 to select the entire parsed JSON object from the file
	copySQL := fmt.Sprintf("COPY INTO %s FROM (SELECT $1 FROM @%s/%s.json.gz) FILE_FORMAT=(TYPE=JSON);", tableName, stageName, endpoint)
	if _, err := db.Exec(copySQL); err != nil {
		return fmt.Errorf("failed to COPY INTO %s: %v", tableName, err)
	}

	log.Printf("Successfully loaded %s into Snowflake!", tableName)
	return nil
}
