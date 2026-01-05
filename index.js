const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: "50mb" }));
app.use(bodyParser.urlencoded({ limit: "50mb", extended: true }));
app.use(express.static("public"));

// PostgreSQL connection
const pool = new Pool({
  connectionString:
    "postgresql://neondb_owner:npg_zqLrKv0hbH8p@ep-steep-pine-a1p2xf10-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
});

// === Helper functions ===
function floatArrayToBuffer(arr) {
  const buf = Buffer.alloc(arr.length * 4);
  arr.forEach((v, i) => buf.writeFloatLE(v, i * 4));
  return buf;
}

function bufferToFloatArray(buf) {
  const arr = [];
  for (let i = 0; i < buf.length; i += 4) arr.push(buf.readFloatLE(i));
  return arr;
}

// ADDED: Normalize embedding to unit vector
function normalizeEmbedding(embedding) {
  const norm = Math.sqrt(embedding.reduce((sum, x) => sum + x * x, 0));
  if (norm === 0) return embedding;
  return embedding.map(x => x / norm);
}

function cosineSimilarity(a, b) {
  if (a.length !== b.length) return 0;
  let dot = 0,
    normA = 0,
    normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

// === Logging middleware ===
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// === Enroll new face ===
app.post("/enroll_face", async (req, res) => {
  try {
    let { embedding, name } = req.body;
    if (!embedding?.length)
      return res.status(400).json({ error: "No embedding provided" });

    // ADDED: Normalize incoming embedding
    embedding = normalizeEmbedding(embedding);

    console.log(`\n📝 ENROLL: Incoming embedding length: ${embedding.length}`);
    console.log(`📝 ENROLL: First 5 values: [${embedding.slice(0, 5).map(x => x.toFixed(6)).join(", ")}]`);
    console.log(`📝 ENROLL: Norm after normalization: ${Math.sqrt(embedding.reduce((s, x) => s + x*x, 0)).toFixed(6)}`);

    const MATCH_THRESHOLD = 0.55;
    const rows = await pool.query(
      "SELECT id, embedding, name FROM enroll_faces"
    );
    let bestMatch = { id: null, similarity: 0, name: null };

    for (const row of rows.rows) {
      const dbEmb = bufferToFloatArray(row.embedding);
      const dbEmbNorm = normalizeEmbedding(dbEmb);
      const sim = cosineSimilarity(embedding, dbEmbNorm);
      console.log(`   ${row.name} (ID ${row.id}) - Similarity: ${sim.toFixed(6)}`);
      if (sim > bestMatch.similarity)
        bestMatch = { id: row.id, similarity: sim, name: row.name };
    }

    if (bestMatch.similarity > MATCH_THRESHOLD) {
      console.log(`✅ Already enrolled: ${bestMatch.name} (similarity: ${bestMatch.similarity.toFixed(6)})\n`);
      return res.json({
        status: "already_enrolled",
        id: bestMatch.id,
        name: bestMatch.name,
        similarity: parseFloat(bestMatch.similarity.toFixed(4)),
      });
    }

    const binary = floatArrayToBuffer(embedding);
    const nameLabel = name || `Face_${Date.now()}`;
    const insert = await pool.query(
      "INSERT INTO enroll_faces (embedding, name) VALUES ($1, $2) RETURNING id, name",
      [binary, nameLabel]
    );

    console.log(`✨ New face enrolled! ${insert.rows[0].name}\n`);
    res.json({ status: "enrolled", ...insert.rows[0] });
  } catch (err) {
    console.error("Enroll error:", err);
    res.status(500).json({ error: "Failed to enroll" });
  }
});

// === Recognize single face ===
app.post("/recognize_face", async (req, res) => {
  try {
    let { embedding } = req.body;
    if (!embedding?.length)
      return res.status(400).json({ error: "No embedding provided" });

    // ADDED: Normalize incoming embedding
    embedding = normalizeEmbedding(embedding);

    console.log(`\n🔍 RECOGNIZE: Incoming embedding length: ${embedding.length}`);
    console.log(`🔍 RECOGNIZE: First 5 values: [${embedding.slice(0, 5).map(x => x.toFixed(6)).join(", ")}]`);
    console.log(`🔍 RECOGNIZE: Norm after normalization: ${Math.sqrt(embedding.reduce((s, x) => s + x*x, 0)).toFixed(6)}`);

    const MATCH_THRESHOLD = 0.55;
    const rows = await pool.query(
      "SELECT id, embedding, name FROM enroll_faces"
    );

    console.log(`🔍 Comparing against ${rows.rows.length} enrolled faces:`);

    let bestMatch = { id: -1, name: "Unknown", similarity: 0 };
    for (const row of rows.rows) {
      const dbEmb = bufferToFloatArray(row.embedding);
      const dbEmbNorm = normalizeEmbedding(dbEmb);
      const sim = cosineSimilarity(embedding, dbEmbNorm);
      
      console.log(`   ${row.name} (ID ${row.id}) - Similarity: ${sim.toFixed(6)}`);
      
      if (sim > bestMatch.similarity)
        bestMatch = { id: row.id, name: row.name, similarity: sim };
    }

    const recognized = bestMatch.similarity > MATCH_THRESHOLD;
    console.log(`\n🔍 Best match: ${bestMatch.name} (${bestMatch.similarity.toFixed(6)})`);
    console.log(`🔍 Threshold: ${MATCH_THRESHOLD}`);
    console.log(`🔍 Result: ${recognized ? '✅ RECOGNIZED' : '❌ UNKNOWN'}\n`);

    res.json({
      recognized,
      id: recognized ? bestMatch.id : -1,
      name: recognized ? bestMatch.name : "Unknown",
      similarity: parseFloat(bestMatch.similarity.toFixed(4)),
      threshold: MATCH_THRESHOLD
    });
  } catch (err) {
    console.error("Recognize error:", err);
    res.status(500).json({ error: "Failed to recognize face" });
  }
});

// === Misc routes ===
app.get("/enrolled_faces", async (req, res) => {
  try {
    const rows = await pool.query(
      "SELECT id, name FROM enroll_faces ORDER BY id"
    );
    res.json({ faces: rows.rows });
  } catch (err) {
    res.status(500).json({ error: "Failed to get faces" });
  }
});

app.get("/health", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT COUNT(*) AS count FROM enroll_faces"
    );
    res.json({
      status: "healthy",
      enrolled_faces: parseInt(result.rows[0].count),
    });
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

const axios = require('axios');

// Store latest sensor data
let latestSensorData = {
    temperature: 0,
    humidity: 0,
    gasLevel: 0,
    motionDetected: false,
    timestamp: new Date()
};

// === Receive sensor data from ESP ===
app.post("/sensor_data", (req, res) => {
  try {
    const { temperature, humidity, gasLevel, motionDetected } = req.body;
    
    // Update latest sensor data
    latestSensorData = {
      temperature: parseFloat(temperature) || 0,
      humidity: parseFloat(humidity) || 0,
      gasLevel: parseInt(gasLevel) || 0,
      motionDetected: Boolean(motionDetected),
      timestamp: new Date()
    };
    
    console.log(`📊 Sensor Data Received:`);
    console.log(`   🌡️  Temperature: ${latestSensorData.temperature}°C`);
    console.log(`   💧 Humidity: ${latestSensorData.humidity}%`);
    console.log(`   💨 Gas Level: ${latestSensorData.gasLevel}`);
    console.log(`   🚨 Motion: ${latestSensorData.motionDetected ? 'Detected' : 'None'}`);
    
    res.json({ status: "received", timestamp: latestSensorData.timestamp });
  } catch (err) {
    console.error("Sensor data error:", err);
    res.status(500).json({ error: "Failed to receive sensor data" });
  }
});

// === Get latest sensor data ===
app.get("/sensor_data", (req, res) => {
  try {
    res.json({
      status: "success",
      data: latestSensorData
    });
  } catch (err) {
    console.error("Get sensor data error:", err);
    res.status(500).json({ error: "Failed to get sensor data" });
  }
});

app.get('/open_door', async (req, res) => {
  try {
    const ESP_DOOR_IP = "172.27.136.4";
    const url = `http://${ESP_DOOR_IP}/open_door`;

    console.log(`🚪 Attempting to reach door ESP at ${url}...`);

    const response = await axios.get(url, { 
      timeout: 5000,  // Increased from 3000
      validateStatus: () => true  // Accept any status code
    });

    console.log(`🚪 Door ESP responded with status ${response.status}`);
    res.json({ status: "door_triggered", esp2_response: response.data || response.status });
  } catch (err) {
    console.error(`❌ Failed to trigger door: ${err.message}`);
    
    // Still return 200 so door logic completes on camera ESP side
    res.status(500).json({ 
      status: "error", 
      error: err.message,
      hint: "Make sure door ESP (192.168.0.105) is online and reachable"
    });
  }
});

// === Update enrolled face name ===
app.put("/enroll_face/:id", async (req, res) => {
  try {
    const faceId = parseInt(req.params.id);
    const { name } = req.body;
    
    if (isNaN(faceId)) return res.status(400).json({ error: "Invalid ID" });
    if (!name || typeof name !== "string") return res.status(400).json({ error: "Name required" });

    const result = await pool.query(
      "UPDATE enroll_faces SET name = $1 WHERE id = $2 RETURNING id, name",
      [name.trim(), faceId]
    );

    if (result.rowCount === 0)
      return res.status(404).json({ status: "not_found" });

    console.log(`✏️ Updated face: ${result.rows[0].name} (ID: ${result.rows[0].id})`);
    res.json({ status: "updated", ...result.rows[0] });
  } catch (err) {
    console.error("Update error:", err);
    res.status(500).json({ error: "Failed to update face" });
  }
});

// === Delete enrolled face by ID ===
app.delete("/enroll_face/:id", async (req, res) => {
  try {
    const faceId = parseInt(req.params.id);
    if (isNaN(faceId)) return res.status(400).json({ error: "Invalid ID" });

    const result = await pool.query(
      "DELETE FROM enroll_faces WHERE id = $1 RETURNING id, name",
      [faceId]
    );

    if (result.rowCount === 0)
      return res.status(404).json({ status: "not_found" });

    console.log(`🗑️ Deleted face: ${result.rows[0].name} (ID: ${result.rows[0].id})`);
    res.json({ status: "deleted", ...result.rows[0] });
  } catch (err) {
    console.error("Delete error:", err);
    res.status(500).json({ error: "Failed to delete face" });
  }
});

// === Start server ===
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 Server running on port ${PORT}`);
  console.log(`   POST /enroll_face`);
  console.log(`   POST /recognize_face`);
  console.log(`   GET  /enrolled_faces`);
  console.log(`   GET  /health`);
  console.log(`   GET  /open_door`);
  console.log(`   POST /sensor_data`);
  console.log(`   GET  /sensor_data`);
  console.log(`   DELETE /enroll_face/:id\n`);
});