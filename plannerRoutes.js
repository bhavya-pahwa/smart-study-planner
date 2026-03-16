const express = require('express');
const bcrypt = require('bcrypt');
const router = express.Router();
const Subject = require('../models/Subject');
const User = require('../models/User');
const { buildWeightedTimetable } = require('../utils/weightedTimetable');
const { requireLogin } = require('../middleware/auth');

// GET - Home page
router.get('/', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect('/dashboard');
  }
  res.render('index', { title: 'Smart Study Planner' });
});

// AUTH ROUTES

// GET - Signup
router.get('/signup', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect('/dashboard');
  }
  res.render('signup', { title: 'Sign Up - Smart Study Planner' });
});

// POST - Signup
router.post('/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).render('error', {
        title: 'Signup Error',
        message: 'Name, email and password are required.'
      });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).render('error', {
        title: 'Signup Error',
        message: 'An account with that email already exists. Please log in instead.'
      });
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashed
    });

    req.session.userId = user._id;
    req.session.user = { id: user._id, name: user.name, email: user.email };
    res.redirect('/dashboard');
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).render('error', {
      title: 'Signup Error',
      message: 'Failed to create account. Please try again.'
    });
  }
});

// GET - Login
router.get('/login', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect('/dashboard');
  }
  res.render('login', { title: 'Login - Smart Study Planner' });
});

// POST - Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).render('error', {
        title: 'Login Error',
        message: 'Email and password are required.'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(400).render('error', {
        title: 'Login Error',
        message: 'Invalid email or password.'
      });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(400).render('error', {
        title: 'Login Error',
        message: 'Invalid email or password.'
      });
    }

    req.session.userId = user._id;
    req.session.user = { id: user._id, name: user.name, email: user.email };
    res.redirect('/dashboard');
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).render('error', {
      title: 'Login Error',
      message: 'Failed to log in. Please try again.'
    });
  }
});

// GET - Logout
router.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

// GET - Dashboard (protected)
router.get('/dashboard', requireLogin, async (req, res) => {
    try {
        const subjects = await Subject.find({ userId: req.session.userId }).sort({ createdAt: -1 });
        res.render('dashboard', {  //tell express to render dashboard.ejs and add title and subjects mentioned in dashboard.ejs
            title: 'Dashboard - Smart Study Planner',
            subjects: subjects
        });
    } catch (error) {
        console.error('Error fetching subjects:', error);
        res.status(500).render('error', { //instead of crashing user sees error page
            title: 'Error',
            message: 'Failed to load dashboard'
        });
    }
});

// GET - Timetable (weighted by difficulty/priority, protected)
router.get('/timetable', requireLogin, async (req, res) => {
  try {
    const subjects = await Subject.find({ userId: req.session.userId }).lean();
    const { timeSlotLabels, timetable, allocationSummary, totalDailyHours } = buildWeightedTimetable(subjects);

    res.render('timetable', {
      title: 'Timetable - Smart Study Planner',
      subjects,
      timetable,
      times: timeSlotLabels,
      allocationSummary,
      totalDailyHours,
      message: undefined
    });
  } catch (err) {
    console.error('Timetable Error:', err);
    res.status(500).render('error', { title: 'Error', message: 'Error loading timetable' });
  }
});

// GET - Add Subject Form (protected)
router.get('/add', requireLogin, (req, res) => {
    res.render('index', { title: 'Add Subject - Smart Study Planner' });
});

// POST - Add new subject (protected)
router.post('/add', requireLogin, async (req, res) => {
    try {
        const { name, difficulty, examDate, dailyStudyHours } = req.body;
        
        // Validate required fields
        if (!name || !difficulty || !examDate || !dailyStudyHours) {
            return res.status(400).render('error', { 
                title: 'Validation Error',
                message: 'All fields are required'
            });
        }
        
        // Validate difficulty range (1-5)
        const difficultyNum = Number(difficulty);
        if (isNaN(difficultyNum) || difficultyNum < 1 || difficultyNum > 5) {
            return res.status(400).render('error', { 
                title: 'Validation Error',
                message: 'Difficulty must be between 1 and 5'
            });
        }
        
        const newSubject = new Subject({
            userId: req.session.userId,
            name: name.trim(),
            difficulty: difficultyNum,
            examDate: new Date(examDate),
            dailyStudyHours: Number(dailyStudyHours)
        });

        await newSubject.save();
        res.redirect('/dashboard');
    } catch (error) {
        console.error('Error creating subject:', error);
        res.status(500).render('error', { 
            title: 'Error',
            message: 'Failed to create subject'
        });
    }
});

// POST - Delete subject (protected)
router.post('/delete/:id', requireLogin, async (req, res) => {
    try {
        const subject = await Subject.findOneAndDelete({
            _id: req.params.id,
            userId: req.session.userId
        });
        
        if (!subject) {
            return res.status(404).render('error', { 
                title: 'Not Found',
                message: 'Subject not found'
            });
        }
        
        res.redirect('/dashboard');
    } catch (error) {
        console.error('Error deleting subject:', error);
        res.status(500).render('error', { 
            title: 'Error',
            message: 'Failed to delete subject'
        });
    }
});

// GET - Generate weighted timetable (priority-based allocation, protected)
router.get('/generate', requireLogin, async (req, res) => {
  try {
    const subjects = await Subject.find({ userId: req.session.userId }).lean();

    if (subjects.length === 0) {
      return res.render('timetable', {
        title: 'Generated Timetable - Smart Study Planner',
        subjects: [],
        timetable: {},
        times: [],
        allocationSummary: [],
        totalDailyHours: 0,
        isGenerated: true,
        message: 'No subjects available. Add subjects first to generate a timetable.'
      });
    }

    const { timeSlotLabels, timetable, allocationSummary, totalDailyHours } = buildWeightedTimetable(subjects);

    res.render('timetable', {
      title: 'Generated Timetable - Smart Study Planner',
      subjects,
      timetable,
      times: timeSlotLabels,
      allocationSummary,
      totalDailyHours,
      isGenerated: true,
      message: undefined
    });
  } catch (err) {
    console.error('Timetable generation error:', err);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to generate timetable. Please try again.'
    });
  }
});

module.exports = router; 
//allows other files (like app.js) to use this router i.e. 
// const routes = require('./routes/index');
