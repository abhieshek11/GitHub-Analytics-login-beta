const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors()); // Allows cross-origin requests
app.use(bodyParser.json()); // Parses JSON request bodies

// Path to our simple JSON database file
const DB_FILE = path.join(__dirname, 'db.json');

// Helper function to read data from db.json
function readDb() {
    if (!fs.existsSync(DB_FILE)) {
        return { users: [], profiles: {} };
    }
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
}

// Helper function to write data to db.json
function writeDb(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// Initialize db.json if it doesn't exist
if (!fs.existsSync(DB_FILE)) {
    writeDb({ users: [], profiles: {} });
}

// --- API Routes ---

// Signup
app.post('/api/signup', async (req, res) => {
    const { username, password } = req.body;
    const db = readDb();

    if (db.users.find(u => u.username === username)) {
        return res.status(400).json({ message: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    db.users.push({ username, password: hashedPassword });
    writeDb(db);

    res.status(201).json({ message: 'User registered successfully' });
});

// Login
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    const db = readDb();

    const user = db.users.find(u => u.username === username);
    if (!user) {
        return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
        return res.status(400).json({ message: 'Invalid credentials' });
    }

    // In a real app, you'd generate a JWT or session token here
    res.status(200).json({ message: 'Logged in successfully', token: 'fake-jwt-token', username: user.username });
});

// Middleware to protect routes (very basic, for demonstration)
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (token == null || token !== 'fake-jwt-token') { // Check against our fake token
        return res.sendStatus(401); // Unauthorized
    }
    // In a real app, you'd verify the JWT and attach user info to req
    req.user = { username: 'authenticated_user' }; // Placeholder user
    next();
}

// Save Profile (requires authentication)
app.post('/api/save-profile', authenticateToken, (req, res) => {
    const { githubUsername, profileData } = req.body;
    const currentUser = req.user.username; // Get username from authenticated user

    const db = readDb();
    if (!db.profiles[currentUser]) {
        db.profiles[currentUser] = [];
    }
    // Prevent duplicates, or update if already exists
    const existingIndex = db.profiles[currentUser].findIndex(p => p.githubUsername === githubUsername);
    if (existingIndex > -1) {
        db.profiles[currentUser][existingIndex] = { githubUsername, profileData };
    } else {
        db.profiles[currentUser].push({ githubUsername, profileData });
    }
    writeDb(db);

    res.status(200).json({ message: 'Profile saved successfully' });
});

// Load Profiles (requires authentication)
app.get('/api/load-profiles', authenticateToken, (req, res) => {
    const currentUser = req.user.username;
    const db = readDb();
    const savedProfiles = db.profiles[currentUser] || [];
    res.status(200).json({ profiles: savedProfiles });
});

// Delete a saved profile
app.post('/api/delete-profile', authenticateToken, (req, res) => {
    const { githubUsername } = req.body;
    const currentUser = req.user.username;
    const db = readDb();

    if (db.profiles[currentUser]) {
        db.profiles[currentUser] = db.profiles[currentUser].filter(p => p.githubUsername !== githubUsername);
        writeDb(db);
        res.status(200).json({ message: 'Profile deleted successfully' });
    } else {
        res.status(404).json({ message: 'User has no saved profiles' });
    }
});

// Clear all saved profiles for a user
app.post('/api/clear-profiles', authenticateToken, (req, res) => {
    const currentUser = req.user.username;
    const db = readDb();

    if (db.profiles[currentUser]) {
        db.profiles[currentUser] = [];
        writeDb(db);
        res.status(200).json({ message: 'All profiles cleared successfully' });
    } else {
        res.status(404).json({ message: 'User has no saved profiles to clear' });
    }
});

// Serve static files (for the frontend) - This will be handled by the main index.html
// app.use(express.static(path.join(__dirname, 'public'))); 

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
