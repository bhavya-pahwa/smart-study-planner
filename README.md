# Smart Study Planner

A full-stack Node.js application for managing study schedules and tracking academic progress.

## Features

- **Subject Management**: Add, organize, and manage study subjects with difficulty levels and credit hours
- **Interactive Dashboard**: View statistics and manage all subjects in one place
- **Timetable System**: Visual weekly timetable with drag-and-drop functionality
- **Responsive Design**: Mobile-friendly interface that works on all devices
- **Modern UI**: Clean, professional design with smooth animations

## Tech Stack

- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose ODM
- **Frontend**: EJS templating engine
- **Styling**: Custom CSS with responsive design
- **Environment**: dotenv for configuration management

## Project Structure

```
smart-study-planner/
│
├── models/
│     └── Subject.js              # MongoDB schema for subjects
│
├── routes/
│     └── plannerRoutes.js        # Express routes and controllers
│
├── views/
│     ├── index.ejs               # Home page
│     ├── dashboard.ejs           # Main dashboard
│     ├── timetable.ejs           # Weekly timetable view
│     └── error.ejs               # Error page
│
├── public/
│     └── styles.css              # Application styles
│
├── app.js                        # Main application file
├── .env                          # Environment variables
├── package.json                  # Dependencies and scripts
└── README.md                     # This file
```

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd smart-study-planner
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   - Copy the `.env` file and update the MongoDB URI if needed
   - Default: `mongodb://localhost:27017/smart-study-planner`

4. **Start MongoDB**
   - Make sure MongoDB is running on your system
   - For local development: `mongod`

5. **Run the application**
   ```bash
   # Development mode (with nodemon)
   npm run dev
   
   # Production mode
   npm start
   ```

6. **Access the application**
   - Open your browser and navigate to `http://localhost:3000`

## Usage

### Adding Subjects
1. Navigate to the Dashboard
2. Click "Add New Subject"
3. Fill in the subject details (name, description, color, credits, difficulty, study hours)
4. Click "Add Subject"

### Managing Timetable
1. Go to the Timetable page
2. Click on any time slot to add a study session
3. View your weekly schedule at a glance

### Viewing Statistics
- The Dashboard shows:
  - Total number of subjects
  - Total credits
  - Weekly study hours
  - Individual subject details

## API Endpoints

### GET Routes
- `/` - Home page
- `/dashboard` - Main dashboard with subjects
- `/timetable` - Weekly timetable view

### POST Routes
- `/subjects` - Create a new subject
- `/subjects/delete/:id` - Delete a subject

## Database Schema

### Subject Model
```javascript
{
    name: String (required),
    description: String,
    color: String (default: '#007bff'),
    credits: Number (default: 1),
    difficulty: String (enum: ['easy', 'medium', 'hard']),
    studyHours: Number (default: 0),
    createdAt: Date,
    updatedAt: Date
}
```

## Environment Variables

```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/smart-study-planner
SESSION_SECRET=your-secret-key-here
APP_NAME=Smart Study Planner
APP_VERSION=1.0.0
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the ISC License.

## Future Enhancements

- User authentication and authorization
- Study session tracking
- Progress analytics and charts
- Export timetable functionality
- Mobile app version
- Integration with calendar applications
- Study reminders and notifications
- Collaborative study groups
