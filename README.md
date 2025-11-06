# TaskNexus - AI-Powered Task Management

TaskNexus is a full-stack MERN application that combines Kanban-style workflow visualization, real-time collaboration, and AI insights to predict project deadlines and optimize workload distribution.

## ✨ Features

- 🤖 **AI Chat Assistant**: Ask questions about your tasks, projects, and workload in natural language (powered by Google Gemini)
- 🧠 **AI-Enhanced Planning**: Predicts task completion time and overall project deadlines based on historical patterns
- ⚖️ **Workload Optimization**: AI suggests fair distribution of tasks among team members to prevent burnout
- 🗂️ **Drag-and-Drop Kanban Board**: Interactive board (like Trello) for managing tasks across stages
- 🔔 **Real-Time Notifications**: WebSocket-powered updates for task changes, mentions, and new assignments
- 📊 **Analytics Dashboard**: Displays project health, velocity, time accuracy, and workload metrics with charts
- 👥 **Multi-User Collaboration**: Multiple team members can view, comment, and update tasks simultaneously

## 🧰 Tech Stack

### Backend
- Node.js + Express.js
- MongoDB (Mongoose)
- Socket.io (Real-time updates)
- Google Gemini API (AI Assistant)
- OpenAI API (AI predictions - optional)
- JWT Authentication
- Google OAuth

### Frontend
- React.js
- Redux Toolkit
- TailwindCSS
- Framer Motion
- Recharts (Analytics)
- React Beautiful DnD (Kanban board)
- Socket.io Client

## 🚀 Getting Started

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (local or Atlas)
- **Google Gemini API key** (required for AI Assistant) - [Get it here](https://makersuite.google.com/app/apikey)
- OpenAI API key (optional, for advanced AI predictions)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd Task\ Nexus
   ```

2. **Backend Setup**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Frontend Setup**
   ```bash
   cd ../frontend
   npm install
   ```

4. **Environment Variables**

   Create a `.env` file in the `backend` directory:
   ```env
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=mongodb://localhost:27017/tasknexus
   JWT_SECRET=your_jwt_secret_key_here
   JWT_EXPIRE=7d
   GOOGLE_CLIENT_ID=your_google_client_id
   GOOGLE_CLIENT_SECRET=your_google_client_secret
   OPENAI_API_KEY=your_openai_api_key
   GEMINI_API_KEY=your_gemini_api_key
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   CLIENT_URL=http://localhost:3000
   ```

5. **Start the Application**

   **Backend:**
   ```bash
   cd backend
   npm run dev
   ```

   **Frontend:**
   ```bash
   cd frontend
   npm run dev
   ```

   The application will be available at:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000

## 📁 Project Structure

```
Task Nexus/
├── backend/
│   ├── controllers/     # Route controllers
│   ├── models/          # MongoDB models
│   ├── routes/          # API routes
│   ├── middleware/      # Auth middleware
│   ├── services/        # AI service
│   └── server.js        # Entry point
├── frontend/
│   ├── src/
│   │   ├── components/  # React components
│   │   ├── pages/       # Page components
│   │   ├── store/       # Redux store
│   │   ├── utils/       # Utilities
│   │   └── App.jsx      # Main app component
│   └── package.json
└── README.md
```

## 🔑 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/google` - Google OAuth

### Projects
- `GET /api/projects` - Get all projects
- `GET /api/projects/:id` - Get single project
- `POST /api/projects` - Create project
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project

### Tasks
- `GET /api/tasks` - Get all tasks
- `GET /api/tasks/:id` - Get single task
- `POST /api/tasks` - Create task
- `PUT /api/tasks/:id` - Update task
- `PUT /api/tasks/:id/status` - Update task status
- `POST /api/tasks/:id/comments` - Add comment
- `PUT /api/tasks/:id/assign` - Assign task

### Teams
- `GET /api/teams` - Get all teams
- `GET /api/teams/:id` - Get single team
- `POST /api/teams` - Create team
- `POST /api/teams/:id/invite` - Invite member

### Analytics
- `GET /api/analytics/project/:id` - Project analytics
- `GET /api/analytics/team/:id` - Team analytics
- `GET /api/analytics/user` - User analytics
- `GET /api/analytics/workload` - Workload analytics

### AI
- `POST /api/ai/predict-task` - Predict task completion
- `POST /api/ai/suggest-assignment` - Suggest task assignment
- `POST /api/ai/predict-project` - Predict project end date
- `POST /api/ai/chat` - AI Assistant chat (answer questions about tasks)

## 🧠 AI Features

The AI engine analyzes:
- Task complexity (from title/description keywords)
- Assigned member's historical completion time
- Project workload trends

It then:
- Predicts probable completion dates
- Recommends optimal task distribution among team members
- **AI Assistant Chat**: Powered by Google Gemini, answers questions about your tasks, projects, deadlines, and workload

### AI Assistant (Powered by Google Gemini 2.5)

The AI Assistant is a chat interface accessible from anywhere in the app via a floating button in the bottom-right corner.

**Capabilities:**
- Answer questions about your tasks and projects
- Provide insights about deadlines and workload
- Help you understand your task status and priorities
- Give recommendations based on your task history
- Understand natural language queries

**Example Questions:**
- "What tasks do I have due this week?"
- "What's the status of my projects?"
- "Which tasks have the highest priority?"
- "How many tasks am I currently working on?"
- "What's my workload looking like?"

**Setup:**
1. Get your free API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Add `GEMINI_API_KEY=your_api_key_here` to your backend `.env` file
3. Restart the backend server
4. The AI Assistant will appear as a floating button in the bottom-right corner

**Model Used:** Google Gemini 2.5 Flash (latest, fast, and cost-effective)

For MVP: AI features use Gemini/OpenAI prompt-based predictions and can be replaced with fine-tuned ML models later.

## 📊 Workflow Example

1. Manager creates a project and invites team members
2. Tasks are added with estimated durations
3. AI predicts task completion dates and suggests optimal assignees
4. Team manages work via drag-and-drop Kanban board
5. Real-time updates and notifications keep everyone in sync
6. Analytics dashboard visualizes progress and predicted completion timeline

## 🔒 Authentication

The application uses JWT tokens for authentication. Tokens are stored in localStorage and sent with each API request.

## 🐛 Troubleshooting

### AI Assistant Not Responding

If the AI Assistant shows "Failed to get AI response":

1. **Check API Key**: Ensure `GEMINI_API_KEY` is correctly set in `backend/.env`
   ```bash
   cd backend
   grep GEMINI_API_KEY .env
   ```

2. **Verify API Key**: Test your API key at [Google AI Studio](https://makersuite.google.com/app/apikey)

3. **Check Server Logs**: Look for error messages in the backend console:
   ```bash
   cd backend
   npm run dev
   # Watch for [AI Assistant] logs
   ```

4. **Restart Backend**: Environment variable changes require a server restart
   ```bash
   # Stop the server (Ctrl+C) and restart
   npm run dev
   ```

5. **Check Network**: Ensure your server can reach `generativelanguage.googleapis.com`

### Analytics Showing Zero Time Accuracy

Time accuracy requires completed tasks with both `estimatedHours` and `actualHours` set. If you have no completed tasks or tasks without time tracking, it will show 0%.

### MongoDB Connection Issues

If you see MongoDB connection errors:
1. Ensure MongoDB is running (local) or Atlas connection string is correct
2. Check network connectivity
3. Verify credentials in the connection string

## 📝 License

This project is open source and available under the MIT License.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📧 Support

For support, email support@tasknexus.com or create an issue in the repository.

