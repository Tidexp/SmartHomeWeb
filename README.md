# Smart Home Web - Face Recognition Door Lock

A web-based smart home system with face recognition door lock and sensor monitoring, powered by ESP32-CAM and Node.js.

## 🚀 Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/Tidexp/SmartHomeWeb.git
cd SmartHomeWeb

# 2. Install dependencies
npm install

# 3. Start the server
node index.js

# 4. Open your browser
# Navigate to: http://localhost:3000
```

That's it! The web interface should now be running.

> **Note**: The application includes a pre-configured database connection for testing. For production use, please configure your own PostgreSQL database (see [Configuration](#3-configure-database) section).

## Features

- 🔐 **Face Recognition Door Lock**: Enroll and recognize faces to control door access
- 📊 **Sensor Monitoring**: Real-time monitoring of temperature, humidity, gas level, and motion detection
- 📹 **Live Camera Stream**: View live stream from ESP32-CAM
- 🎯 **Face Management**: Enroll, edit, and delete enrolled faces
- 🚪 **Manual Door Control**: Manually unlock the door when needed
- 💾 **PostgreSQL Database**: Store face embeddings securely

## Prerequisites

Before running this application, ensure you have:

- **Node.js** (v14 or higher) - [Download here](https://nodejs.org/)
- **npm** (comes with Node.js)
- **PostgreSQL Database** (or access to a PostgreSQL instance like Neon)
- **ESP32-CAM** (optional, for hardware integration)

## Installation

### 1. Clone the Repository

```bash
git clone https://github.com/Tidexp/SmartHomeWeb.git
cd SmartHomeWeb
```

### 2. Install Dependencies

```bash
npm install
```

This will install all required packages:
- `express` - Web server framework
- `body-parser` - Parse incoming request bodies
- `cors` - Enable Cross-Origin Resource Sharing
- `pg` - PostgreSQL client
- `axios` - HTTP client for making requests

### 3. Configure Database

The application uses PostgreSQL to store face embeddings. You have two options:

#### Option A: Use the existing Neon database (for testing)
The code already includes a connection string. No changes needed.

#### Option B: Use your own PostgreSQL database
1. Set up a PostgreSQL database
2. Create the required table:

```sql
CREATE TABLE enroll_faces (
    id SERIAL PRIMARY KEY,
    embedding BYTEA NOT NULL,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

3. Update the connection string in `index.js` (line 13-14):

```javascript
const pool = new Pool({
  connectionString: "your_postgresql_connection_string_here",
});
```

### 4. Configure ESP32 Settings (Optional)

If you have ESP32 hardware, update the IP addresses in `public/index.html` (lines 747-752):

```javascript
const ESP_CAM_IP = "172.27.136.16";        // Your ESP32-CAM IP
const ESP_DOOR_IP = "172.27.136.4";        // Your ESP32 door controller IP
```

## Running the Application

### 1. Start the Server

```bash
node index.js
```

You should see output like:
```
🚀 Server running on port 3000
   POST /enroll_face
   POST /recognize_face
   GET  /enrolled_faces
   GET  /health
   GET  /open_door
   POST /sensor_data
   GET  /sensor_data
   DELETE /enroll_face/:id
```

### 2. Access the Web Interface

Open your web browser and navigate to:
```
http://localhost:3000
```

The web interface will load automatically, showing the Face Recognition Door Lock dashboard.

## Usage

### Face Recognition Tab

1. **Enroll a Face**:
   - Face the camera
   - (Optional) Enter a name in the input field
   - Click "Enroll Face"
   - The system will detect and save your face

2. **Check Face**:
   - Face the camera
   - Click "Check Face"
   - If recognized, the door will automatically unlock

3. **Manual Unlock**:
   - Click "Manual Unlock" to open the door without face recognition

4. **Manage Enrolled Faces**:
   - View all enrolled faces in the list
   - Click "Edit" to rename a face
   - Click "Delete" to remove a face
   - Click "Refresh" to reload the list

### Sensors Tab

- View real-time sensor data:
  - Temperature (°C)
  - Humidity (%)
  - Gas Level
  - Motion Detection
- Data updates automatically every 2 seconds
- Click "Refresh Data Now" for immediate update

## API Endpoints

The server provides the following REST API endpoints:

### Face Recognition
- `POST /enroll_face` - Enroll a new face with embedding and optional name
- `POST /recognize_face` - Recognize a face from embedding
- `GET /enrolled_faces` - Get list of all enrolled faces
- `PUT /enroll_face/:id` - Update enrolled face name
- `DELETE /enroll_face/:id` - Delete enrolled face

### Sensors
- `POST /sensor_data` - Receive sensor data from ESP32
- `GET /sensor_data` - Get latest sensor readings

### Door Control
- `GET /open_door` - Trigger door unlock

### Health Check
- `GET /health` - Check server status and enrolled faces count

## Troubleshooting

### Server won't start
- Check if port 3000 is already in use
- Verify PostgreSQL database connection
- Ensure all dependencies are installed: `npm install`

### Cannot see camera stream
- Verify ESP32-CAM IP address in `public/index.html`
- Ensure ESP32-CAM is powered on and connected to the network
- Check that ESP32-CAM is running the camera stream server on port 81

### Face recognition not working
- Ensure PostgreSQL database is running and accessible
- Check server logs for errors
- Verify ESP32-CAM is providing face embeddings

### Sensor data not updating
- Verify ESP32 sensor device is sending data to `/sensor_data`
- Check network connectivity between ESP32 and server
- Ensure server is running and accessible

## Technology Stack

- **Backend**: Node.js, Express.js
- **Database**: PostgreSQL
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Hardware**: ESP32-CAM, ESP32 (with sensors)
- **Libraries**: 
  - axios (HTTP requests)
  - body-parser (request parsing)
  - cors (CORS handling)
  - pg (PostgreSQL client)

## Project Structure

```
SmartHomeWeb/
├── index.js              # Main server file with API endpoints
├── public/
│   └── index.html       # Web interface
├── package.json         # Project dependencies
├── package-lock.json    # Dependency lock file
└── README.md           # This file
```

## License

ISC

## Author

Tran Duy Thai

## Contributing

Feel free to submit issues or pull requests to improve the application.
