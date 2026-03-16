require('dotenv').config();

const express = require('express'); 
const mongoose = require('mongoose');
const path = require('path'); 
const session = require('express-session');
const plannerRoutes = require('./routes/plannerRoutes'); // Import routes
const { exposeUser } = require('./middleware/auth');

const app = express();

const PORT = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true })); // Body-parser for form data
app.use(express.json()); // Body-parser for JSON data
app.use(express.static(path.join(__dirname, 'public'))); // Serve static files from public folder

// Session configuration
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'smart-study-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 4 // 4 hours
    }
  })
);

// Make current user available in all views
app.use(exposeUser);

// EJS View Engine Setup
app.set('view engine', 'ejs'); 
app.set('views', path.join(__dirname, 'views')); 

app.use('/', plannerRoutes); // Connect routes to Express app

// 404 handler (must have 4 params so Express doesn't treat it as error handler)
app.use((req, res, next) => {
    try {
        res.status(404).render('error', {
            title: '404 - Page Not Found',
            message: 'The page you are looking for does not exist.'
        });
    } catch (err) {
        next(err);
    }
});

app.use((error, req, res, next) => {
    console.error('Application error:', error);
    try {
        res.status(500).render('error', {
            title: '500 - Server Error',
            message: 'Something went wrong on our end. Please try again later.'
        });
    } catch (renderErr) {
        console.error('Error view failed:', renderErr);
        res.status(500).send('Something went wrong on our end. Please try again later.');
    }
});

// Start server only after MongoDB is connected (prevents 500s from DB not ready)
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/smart-study-planner')
    .then(() => {
        console.log("MongoDB Connected Successfully");
        app.listen(PORT, () => {
            console.log(`Smart Study Planner server is running on port ${PORT}`);
            console.log(`Visit http://localhost:${PORT} to access the application`);
        });
    })
    .catch((error) => {
        console.error("MongoDB connection error:", error);
        process.exit(1);
    });

// Export app for testing purposes
module.exports = app;
